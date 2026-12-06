package org.oppc.desk;

import android.content.Context;
import android.content.res.AssetManager;
import android.os.Build;
import android.system.Os;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * Lays out the little Linux system inside the app's private storage:
 *
 *   files/usr/bin      commands (python3, edit, files, help, ...)
 *   files/usr/lib      the Python standard library and OPPC's helpers
 *   files/usr/etc      shell start-up file
 *   files/usr/tmp      scratch space
 *   files/home/NAME    each person's home folder
 *
 * The programs themselves (Python, the pty helper) ship as "native
 * libraries", which Android unpacks into a folder it lets programs run from.
 * Everything under usr/ is rebuilt whenever the app version changes, so a
 * broken system can always be repaired by updating or reinstalling; homes are
 * never touched.
 */
public final class Userland {
    public final File files;
    public final File prefix;
    public final File homes;
    public final File tmp;
    public final String nativeDir;
    private final Context ctx;

    public Userland(Context ctx) {
        this.ctx = ctx;
        files = ctx.getFilesDir();
        prefix = new File(files, "usr");
        homes = new File(files, "home");
        tmp = new File(prefix, "tmp");
        nativeDir = ctx.getApplicationInfo().nativeLibraryDir;
    }

    public File ptyBridge() {
        return new File(nativeDir, "libptybridge.so");
    }

    public File python() {
        return new File(nativeDir, "libpython3.so");
    }

    /** Installs or repairs usr/ when the app version changed. */
    public void ensureInstalled(int versionCode) throws IOException {
        File stamp = new File(prefix, ".installed-version");
        String want = versionCode + ":" + new File(nativeDir).lastModified();
        if (stamp.exists() && want.equals(readSmall(stamp))) return;

        deleteTree(prefix);
        mkdirs(prefix);
        mkdirs(homes);
        mkdirs(tmp);
        AssetManager am = ctx.getAssets();
        copyAssetTree(am, "runtime/usr", prefix);
        File lib = new File(prefix, "lib");
        mkdirs(lib);
        copyAsset(am, "runtime/python313.zip", new File(lib, "python313.zip"));

        File bin = new File(prefix, "bin");
        mkdirs(bin);
        symlink(python().getAbsolutePath(), new File(bin, "python3"));
        symlink(python().getAbsolutePath(), new File(bin, "python"));
        File[] cmds = bin.listFiles();
        if (cmds != null) {
            for (File f : cmds) f.setExecutable(true, false);
        }
        writeSmall(stamp, want);
    }

    /** Environment shared by every program the desk starts. */
    public Map<String, String> baseEnv(String home, String user) {
        Map<String, String> env = new HashMap<String, String>();
        String p = prefix.getAbsolutePath();
        for (String k : new String[]{"ANDROID_ROOT", "ANDROID_DATA", "ANDROID_RUNTIME_ROOT",
                "ANDROID_ART_ROOT", "ANDROID_I18N_ROOT", "ANDROID_TZDATA_ROOT",
                "BOOTCLASSPATH", "EXTERNAL_STORAGE", "ANDROID_STORAGE"}) {
            String v = System.getenv(k);
            if (v != null) env.put(k, v);
        }
        env.put("HOME", home);
        env.put("USER", user);
        env.put("LOGNAME", user);
        env.put("OPPC_USER", user);
        env.put("PREFIX", p);
        env.put("PATH", p + "/bin:/system/bin:/system/xbin");
        env.put("SHELL", "/system/bin/sh");
        env.put("ENV", p + "/etc/mkshrc");
        env.put("TERM", "xterm-256color");
        env.put("COLORTERM", "truecolor");
        env.put("LANG", "en_US.UTF-8");
        env.put("LC_ALL", "en_US.UTF-8");
        env.put("TMPDIR", tmp.getAbsolutePath());
        env.put("PYTHONHOME", p);
        env.put("PYTHONPATH", p + "/lib/oppc");
        env.put("PYTHONPYCACHEPREFIX", tmp.getAbsolutePath() + "/pycache");
        env.put("TZ", posixTz());
        env.put("OPPC_DEVICE", Build.MANUFACTURER + " " + Build.MODEL);
        env.put("OPPC_ANDROID", Build.VERSION.RELEASE);
        return env;
    }

    /**
     * Python's C library cannot read Android's time zone database, so pass
     * the phone's current offset as a POSIX TZ string (east of UTC is
     * negative there: UTC+5:30 becomes LOC-05:30). Daylight saving changes
     * apply to programs started after the change.
     */
    static String posixTz() {
        int off = java.util.TimeZone.getDefault().getOffset(System.currentTimeMillis()) / 60000;
        int a = Math.abs(off);
        return String.format(java.util.Locale.US, "LOC%s%02d:%02d", off > 0 ? "-" : "+", a / 60, a % 60);
    }

    // --- helpers -------------------------------------------------------------

    private static void symlink(String target, File link) throws IOException {
        if (link.exists() || isSymlink(link)) link.delete();
        try {
            Os.symlink(target, link.getAbsolutePath());
        } catch (Exception e) {
            throw new IOException("symlink " + link + ": " + e.getMessage());
        }
    }

    private static boolean isSymlink(File f) {
        try {
            return !f.getCanonicalPath().equals(f.getAbsolutePath());
        } catch (IOException e) {
            return false;
        }
    }

    private static void copyAssetTree(AssetManager am, String path, File dest) throws IOException {
        String[] kids = am.list(path);
        if (kids == null || kids.length == 0) {
            copyAsset(am, path, dest);
            return;
        }
        mkdirs(dest);
        for (String k : kids) copyAssetTree(am, path + "/" + k, new File(dest, k));
    }

    private static void copyAsset(AssetManager am, String path, File dest) throws IOException {
        InputStream in = am.open(path, AssetManager.ACCESS_STREAMING);
        try {
            OutputStream out = new FileOutputStream(dest);
            try {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            } finally {
                out.close();
            }
        } finally {
            in.close();
        }
    }

    static void mkdirs(File d) throws IOException {
        if (!d.isDirectory() && !d.mkdirs()) throw new IOException("cannot create " + d);
    }

    static void deleteTree(File f) {
        if (isSymlink(f)) {
            f.delete();
            return;
        }
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) deleteTree(k);
        f.delete();
    }

    static String readSmall(File f) {
        try {
            byte[] b = Files.read(f, 4096);
            return new String(b, "UTF-8").trim();
        } catch (IOException e) {
            return "";
        }
    }

    static void writeSmall(File f, String s) throws IOException {
        Files.write(f, s.getBytes("UTF-8"));
    }
}
