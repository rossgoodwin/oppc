package org.oppc.desk;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Base64;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/**
 * The whole desk lives in one WebView (assets/ui). This activity hosts it,
 * gives it a bridge to files and terminals, and, when the app is the phone's
 * device owner, turns the phone into a dedicated desk (kiosk mode).
 */
public class MainActivity extends Activity implements Session.Listener {
    private WebView web;
    private Userland rt;
    private SharedPreferences prefs;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Map<String, Session> sessions = Collections.synchronizedMap(new HashMap<String, Session>());
    private final Map<String, ByteArrayOutputStream> pending = new HashMap<String, ByteArrayOutputStream>();
    private boolean flushQueued;
    private String installError;
    private int versionCode = 1;
    private String versionName = "0";

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("desk", MODE_PRIVATE);
        rt = new Userland(this);
        try {
            PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
            versionCode = pi.versionCode;
            versionName = pi.versionName;
        } catch (Exception ignored) {
        }
        try {
            rt.ensureInstalled(versionCode);
        } catch (IOException e) {
            installError = e.getMessage();
        }

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(15, 17, 20));
        WebSettings ws = web.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setAllowFileAccess(true);
        ws.setMediaPlaybackRequiresUserGesture(true);
        ws.setTextZoom(100);
        ws.setSupportZoom(false);
        ws.setBuiltInZoomControls(false);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String url) {
                return !url.startsWith("file:///android_asset/");
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                android.util.Log.i("OPPC", m.message() + " @" + m.sourceId() + ":" + m.lineNumber());
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "OPPC");
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        setContentView(web);
        web.loadUrl("file:///android_asset/ui/index.html");
        web.requestFocus();
    }

    @Override
    protected void onResume() {
        super.onResume();
        applyKiosk();
        hideSystemBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        js("window.OPPC_onKeyboard && OPPC_onKeyboard(" + hasHardKeyboard() + ")");
    }

    @Override
    public void onBackPressed() {
        // The desk decides what "back" means (close a panel, go up a folder...).
        js("window.OPPC_onBack && OPPC_onBack()");
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        // Volume keys keep working; everything else goes to the desk.
        return super.dispatchKeyEvent(e);
    }

    @Override
    protected void onDestroy() {
        synchronized (sessions) {
            for (Session s : sessions.values()) s.close();
            sessions.clear();
        }
        super.onDestroy();
    }

    private void hideSystemBars() {
        if (!prefs.getBoolean("fullscreen", true)) return;
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    private boolean hasHardKeyboard() {
        Configuration c = getResources().getConfiguration();
        return c.keyboard == Configuration.KEYBOARD_QWERTY
                && c.hardKeyboardHidden != Configuration.HARDKEYBOARDHIDDEN_YES;
    }

    // --- device owner / kiosk --------------------------------------------------

    private DevicePolicyManager dpm() {
        return (DevicePolicyManager) getSystemService(Context.DEVICE_POLICY_SERVICE);
    }

    private boolean isDeviceOwner() {
        return dpm().isDeviceOwnerApp(getPackageName());
    }

    private boolean kioskWanted() {
        return prefs.getBoolean("kiosk", true);
    }

    /** As device owner, the desk becomes the home screen and the phone stays in it. */
    private void applyKiosk() {
        if (!isDeviceOwner()) return;
        DevicePolicyManager dpm = dpm();
        ComponentName admin = AdminReceiver.component(this);
        try {
            if (kioskWanted()) {
                dpm.setLockTaskPackages(admin, new String[]{getPackageName()});
                IntentFilter home = new IntentFilter(Intent.ACTION_MAIN);
                home.addCategory(Intent.CATEGORY_HOME);
                home.addCategory(Intent.CATEGORY_DEFAULT);
                dpm.addPersistentPreferredActivity(admin, home,
                        new ComponentName(this, MainActivity.class));
                dpm.setKeyguardDisabled(admin, true);
                dpm.setStatusBarDisabled(admin, true);
                ActivityManager am = (ActivityManager) getSystemService(Context.ACTIVITY_SERVICE);
                if (am.getLockTaskModeState() == ActivityManager.LOCK_TASK_MODE_NONE) startLockTask();
            } else {
                leaveKiosk();
            }
        } catch (Exception e) {
            android.util.Log.w("OPPC", "kiosk: " + e);
        }
    }

    private void leaveKiosk() {
        DevicePolicyManager dpm = dpm();
        ComponentName admin = AdminReceiver.component(this);
        try {
            ActivityManager am = (ActivityManager) getSystemService(Context.ACTIVITY_SERVICE);
            if (am.getLockTaskModeState() != ActivityManager.LOCK_TASK_MODE_NONE) stopLockTask();
            if (isDeviceOwner()) {
                dpm.setStatusBarDisabled(admin, false);
                dpm.setKeyguardDisabled(admin, false);
                dpm.clearPackagePersistentPreferredActivities(admin, getPackageName());
            }
        } catch (Exception e) {
            android.util.Log.w("OPPC", "leave kiosk: " + e);
        }
    }

    // --- terminal output, batched to keep the WebView responsive --------------

    @Override
    public void onOutput(Session s, byte[] data, int len) {
        synchronized (pending) {
            ByteArrayOutputStream b = pending.get(s.id);
            if (b == null) {
                b = new ByteArrayOutputStream();
                pending.put(s.id, b);
            }
            b.write(data, 0, len);
            if (!flushQueued) {
                flushQueued = true;
                ui.postDelayed(flush, 12);
            }
        }
    }

    private final java.lang.Runnable flush = new java.lang.Runnable() {
        public void run() {
            StringBuilder script = new StringBuilder();
            synchronized (pending) {
                flushQueued = false;
                for (Map.Entry<String, ByteArrayOutputStream> e : pending.entrySet()) {
                    byte[] bytes = e.getValue().toByteArray();
                    if (bytes.length == 0) continue;
                    script.append("OPPC_onData(").append(JSONObject.quote(e.getKey())).append(",'")
                            .append(Base64.encodeToString(bytes, Base64.NO_WRAP)).append("');");
                    e.getValue().reset();
                }
            }
            if (script.length() > 0) js(script.toString());
        }
    };

    @Override
    public void onExit(final Session s, final int code) {
        sessions.remove(s.id);
        ui.postDelayed(new java.lang.Runnable() {
            public void run() {
                flush.run();
                js("OPPC_onExit(" + JSONObject.quote(s.id) + "," + code + ")");
            }
        }, 30);
    }

    private void js(final String code) {
        if (Looper.myLooper() == Looper.getMainLooper()) {
            if (web != null) web.evaluateJavascript(code, null);
        } else {
            ui.post(new java.lang.Runnable() {
                public void run() {
                    if (web != null) web.evaluateJavascript(code, null);
                }
            });
        }
    }

    // --- the bridge the desk's JavaScript talks to ------------------------------

    final class Bridge {
        /** Everything the desk needs to know at start-up, as JSON. */
        @JavascriptInterface
        public String info() {
            JSONObject o = new JSONObject();
            try {
                o.put("version", versionName);
                o.put("android", Build.VERSION.RELEASE);
                o.put("sdk", Build.VERSION.SDK_INT);
                o.put("device", Build.MANUFACTURER + " " + Build.MODEL);
                o.put("files", rt.files.getAbsolutePath());
                o.put("prefix", rt.prefix.getAbsolutePath());
                o.put("homes", rt.homes.getAbsolutePath());
                o.put("python", rt.python().getAbsolutePath());
                o.put("deviceOwner", isDeviceOwner());
                o.put("kiosk", isDeviceOwner() && kioskWanted());
                o.put("hardKeyboard", hasHardKeyboard());
                o.put("installError", installError == null ? JSONObject.NULL : installError);
            } catch (JSONException ignored) {
            }
            return o.toString();
        }

        @JavascriptInterface
        public String status() {
            JSONObject o = new JSONObject();
            try {
                Intent b = registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
                if (b != null) {
                    int level = b.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
                    int scale = b.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
                    int plugged = b.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0);
                    o.put("battery", level < 0 ? -1 : Math.round(100f * level / scale));
                    o.put("charging", plugged != 0);
                }
                File f = rt.files;
                o.put("freeMB", f.getUsableSpace() / (1024 * 1024));
            } catch (Exception ignored) {
            }
            return o.toString();
        }

        @JavascriptInterface
        public String prefGet(String key) {
            return prefs.getString("js." + key, null);
        }

        @JavascriptInterface
        public void prefSet(String key, String value) {
            if (value == null) prefs.edit().remove("js." + key).apply();
            else prefs.edit().putString("js." + key, value).apply();
        }

        // files (limited to the app's own storage) ---------------------------

        private File safe(String path) throws IOException {
            File f = new File(path).getCanonicalFile();
            String root = rt.files.getCanonicalPath();
            if (!f.getPath().equals(root) && !f.getPath().startsWith(root + "/"))
                throw new IOException("That place is outside this computer's storage.");
            return f;
        }

        private String err(Exception e) {
            JSONObject o = new JSONObject();
            try {
                o.put("error", e.getMessage() == null ? e.toString() : e.getMessage());
            } catch (JSONException ignored) {
            }
            return o.toString();
        }

        @JavascriptInterface
        public String listDir(String path) {
            try {
                File d = safe(path);
                File[] kids = d.listFiles();
                if (kids == null) throw new IOException("Cannot open that folder.");
                Arrays.sort(kids, new Comparator<File>() {
                    public int compare(File a, File b) {
                        if (a.isDirectory() != b.isDirectory()) return a.isDirectory() ? -1 : 1;
                        return a.getName().compareToIgnoreCase(b.getName());
                    }
                });
                JSONArray arr = new JSONArray();
                for (File k : kids) {
                    if (k.getName().endsWith(".saving")) continue;
                    JSONObject o = new JSONObject();
                    o.put("name", k.getName());
                    o.put("dir", k.isDirectory());
                    o.put("size", k.isDirectory() ? 0 : k.length());
                    o.put("mtime", k.lastModified());
                    arr.put(o);
                }
                JSONObject res = new JSONObject();
                res.put("entries", arr);
                return res.toString();
            } catch (Exception e) {
                return err(e);
            }
        }

        @JavascriptInterface
        public String readFile(String path) {
            try {
                byte[] b = Files.read(safe(path), 4 * 1024 * 1024);
                JSONObject o = new JSONObject();
                o.put("text", new String(b, "UTF-8"));
                return o.toString();
            } catch (Exception e) {
                return err(e);
            }
        }

        @JavascriptInterface
        public String writeFile(String path, String text) {
            try {
                Files.write(safe(path), text.getBytes("UTF-8"));
                return "{}";
            } catch (Exception e) {
                return err(e);
            }
        }

        @JavascriptInterface
        public String mkdir(String path) {
            try {
                File f = safe(path);
                if (f.exists()) throw new IOException("Something with that name already exists.");
                if (!f.mkdirs()) throw new IOException("Could not make that folder.");
                return "{}";
            } catch (Exception e) {
                return err(e);
            }
        }

        @JavascriptInterface
        public String rename(String from, String to) {
            try {
                File a = safe(from), b = safe(to);
                if (b.exists()) throw new IOException("Something with that name already exists.");
                if (!a.renameTo(b)) throw new IOException("Could not move or rename that.");
                return "{}";
            } catch (Exception e) {
                return err(e);
            }
        }

        @JavascriptInterface
        public String copy(String from, String to) {
            try {
                File a = safe(from), b = safe(to);
                if (b.exists()) throw new IOException("Something with that name already exists.");
                Files.copyTree(a, b);
                return "{}";
            } catch (Exception e) {
                return err(e);
            }
        }

        @JavascriptInterface
        public String removeForever(String path) {
            try {
                File f = safe(path);
                if (f.equals(rt.files.getCanonicalFile()) || f.equals(rt.homes.getCanonicalFile()))
                    throw new IOException("That folder holds everything; it stays.");
                Userland.deleteTree(f);
                return "{}";
            } catch (Exception e) {
                return err(e);
            }
        }

        @JavascriptInterface
        public boolean exists(String path) {
            try {
                return safe(path).exists();
            } catch (Exception e) {
                return false;
            }
        }

        // terminals ----------------------------------------------------------

        /** argv: JSON array. env: JSON object of extra variables. */
        @JavascriptInterface
        public String startSession(String id, String argvJson, String cwd, int rows, int cols,
                                   String envJson) {
            try {
                JSONArray a = new JSONArray(argvJson);
                List<String> argv = new ArrayList<String>();
                for (int i = 0; i < a.length(); i++) argv.add(a.getString(i));
                JSONObject extra = new JSONObject(envJson);
                String home = extra.optString("HOME", rt.homes.getAbsolutePath());
                String user = extra.optString("OPPC_USER", "you");
                Map<String, String> env = rt.baseEnv(home, user);
                Iterator<String> keys = extra.keys();
                while (keys.hasNext()) {
                    String k = keys.next();
                    env.put(k, extra.getString(k));
                }
                Session old = sessions.remove(id);
                if (old != null) old.close();
                sessions.put(id, new Session(id, rt, argv, cwd, rows, cols, env, MainActivity.this));
                return "{}";
            } catch (Exception e) {
                return err(e);
            }
        }

        @JavascriptInterface
        public void write(String id, String data) {
            Session s = sessions.get(id);
            if (s == null) return;
            try {
                s.write(data.getBytes("UTF-8"));
            } catch (IOException ignored) {
            }
        }

        @JavascriptInterface
        public void resize(String id, int rows, int cols) {
            Session s = sessions.get(id);
            if (s != null) s.resize(rows, cols);
        }

        @JavascriptInterface
        public void signal(String id, int sig) {
            Session s = sessions.get(id);
            if (s != null) s.signal(sig);
        }

        @JavascriptInterface
        public void close(String id) {
            Session s = sessions.remove(id);
            if (s != null) s.close();
        }

        /**
         * Runs a Python file without a terminal, feeding it input, and reports
         * the output to OPPC_onCheck(callbackId, json). Lessons use this to
         * check a learner's program.
         */
        @JavascriptInterface
        public void runCheck(final String callbackId, final String file, final String input,
                             final int timeoutMs, final String envJson) {
            new Thread(new java.lang.Runnable() {
                public void run() {
                    JSONObject res = new JSONObject();
                    try {
                        JSONObject extra = new JSONObject(envJson);
                        Map<String, String> env = rt.baseEnv(
                                extra.optString("HOME", rt.homes.getAbsolutePath()),
                                extra.optString("OPPC_USER", "you"));
                        env.put("OPPC_EXPLAIN", "0");
                        env.put("PYTHONIOENCODING", "utf-8");
                        ProcessBuilder pb = new ProcessBuilder(rt.python().getAbsolutePath(), "-X", "utf8", file);
                        File f = safe(file);
                        pb.directory(f.getParentFile());
                        pb.redirectErrorStream(true);
                        pb.environment().clear();
                        pb.environment().putAll(env);
                        final Process p = pb.start();
                        OutputStream in = p.getOutputStream();
                        in.write(input.getBytes("UTF-8"));
                        in.close();
                        final ByteArrayOutputStream out = new ByteArrayOutputStream();
                        final InputStream is = p.getInputStream();
                        Thread t = new Thread(new java.lang.Runnable() {
                            public void run() {
                                byte[] buf = new byte[8192];
                                int n;
                                try {
                                    while ((n = is.read(buf)) > 0 && out.size() < 200000) out.write(buf, 0, n);
                                } catch (IOException ignored) {
                                }
                            }
                        });
                        t.start();
                        boolean done = waitFor(p, timeoutMs);
                        if (!done) p.destroy();
                        t.join(1000);
                        res.put("output", new String(out.toByteArray(), "UTF-8"));
                        res.put("code", done ? p.exitValue() : -1);
                        res.put("timedOut", !done);
                    } catch (Exception e) {
                        try {
                            res.put("error", e.toString());
                        } catch (JSONException ignored) {
                        }
                    }
                    js("OPPC_onCheck(" + JSONObject.quote(callbackId) + "," + res.toString() + ")");
                }
            }).start();
        }

        // the phone itself ---------------------------------------------------

        @JavascriptInterface
        public void setKiosk(final boolean on) {
            prefs.edit().putBoolean("kiosk", on).apply();
            ui.post(new java.lang.Runnable() {
                public void run() {
                    applyKiosk();
                }
            });
        }

        @JavascriptInterface
        public void setFullscreen(final boolean on) {
            prefs.edit().putBoolean("fullscreen", on).apply();
            ui.post(new java.lang.Runnable() {
                public void run() {
                    if (on) hideSystemBars();
                    else getWindow().getDecorView().setSystemUiVisibility(0);
                }
            });
        }

        /** Gives the phone back to ordinary Android. The desk stays installed. */
        @JavascriptInterface
        public String releasePhone() {
            try {
                leaveKiosk();
                if (isDeviceOwner()) dpm().clearDeviceOwnerApp(getPackageName());
                prefs.edit().putBoolean("kiosk", false).apply();
                return "{}";
            } catch (Exception e) {
                return err(e);
            }
        }

        @JavascriptInterface
        public void openAndroidSettings(final String which) {
            ui.post(new java.lang.Runnable() {
                public void run() {
                    String action = "wifi".equals(which) ? Settings.ACTION_WIFI_SETTINGS
                            : "bluetooth".equals(which) ? Settings.ACTION_BLUETOOTH_SETTINGS
                            : "home".equals(which) ? Settings.ACTION_HOME_SETTINGS
                            : Settings.ACTION_SETTINGS;
                    try {
                        startActivity(new Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    } catch (Exception e) {
                        js("window.toast && toast('Android settings are not available right now.')");
                    }
                }
            });
        }

        @JavascriptInterface
        public void showSoftKeyboard() {
            ui.post(new java.lang.Runnable() {
                public void run() {
                    web.requestFocus();
                    android.view.inputmethod.InputMethodManager imm =
                            (android.view.inputmethod.InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
                    imm.showSoftInput(web, 0);
                }
            });
        }
    }

    private static boolean waitFor(Process p, int timeoutMs) throws InterruptedException {
        long end = System.currentTimeMillis() + timeoutMs;
        while (true) {
            try {
                p.exitValue();
                return true;
            } catch (IllegalThreadStateException running) {
                if (System.currentTimeMillis() > end) return false;
                Thread.sleep(25);
            }
        }
    }
}
