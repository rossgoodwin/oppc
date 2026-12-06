// The desk talks to Android through window.OPPC (MainActivity.Bridge).
// In a plain browser (for design work and screenshots) a small stand-in
// keeps files in memory and fakes a shell, so the desk still runs.

const real = typeof window.OPPC !== "undefined";

function parse(s) {
  try { return JSON.parse(s); } catch (e) { return { error: String(e) }; }
}

function makeMock() {
  const now = Date.now();
  const H = "/data/user/0/org.oppc.desk/files/home/ama";
  const fs = new Map([
    ["/data/user/0/org.oppc.desk/files", { dir: true }],
    ["/data/user/0/org.oppc.desk/files/home", { dir: true }],
    [H, { dir: true }],
    [H + "/projects", { dir: true }],
    [H + "/lessons", { dir: true }],
    [H + "/hello.py", { text: '# This is a Python program.\n\nname = input("What is your name? ")\nprint("Hello, " + name + "!")\nprint("This phone is now your computer.")\n' }],
    [H + "/projects/guess.py", { text: 'import random\n\nsecret = random.randint(1, 100)\ntries = 0\n\nwhile True:\n    guess = int(input("Guess a number from 1 to 100: "))\n    tries = tries + 1\n    if guess < secret:\n        print("Too small.")\n    elif guess > secret:\n        print("Too big.")\n    else:\n        print("Yes! You got it in", tries, "tries.")\n        break\n' }],
    [H + "/projects/stars.py", { text: "for row in range(1, 6):\n    print(\"*\" * row)\n" }],
    [H + "/notes.txt", { text: "Things to make:\n- a quiz about my town\n- a game with a dragon\n" }],
  ]);
  const prefs = new Map();
  const sessions = new Map();
  const write = (id, s) => {
    const b64 = btoa(unescape(encodeURIComponent(s)));
    setTimeout(() => window.OPPC_onData && window.OPPC_onData(id, b64), 5);
  };
  return {
    info: () => JSON.stringify({
      version: "0.1.0 (browser preview)", android: "10", sdk: 29, device: "Google Pixel",
      files: "/data/user/0/org.oppc.desk/files", prefix: "/data/user/0/org.oppc.desk/files/usr",
      homes: "/data/user/0/org.oppc.desk/files/home", python: "/python3",
      deviceOwner: false, kiosk: false, hardKeyboard: true, installError: null, mock: true,
    }),
    status: () => JSON.stringify({ battery: 76, charging: false, freeMB: 18432 }),
    prefGet: (k) => (prefs.has(k) ? prefs.get(k) : (localStorage.getItem("oppc." + k))),
    prefSet: (k, v) => { prefs.set(k, v); try { localStorage.setItem("oppc." + k, v); } catch (e) {} },
    listDir: (p) => {
      const kids = [];
      for (const [k, v] of fs) {
        if (k.startsWith(p + "/") && !k.slice(p.length + 1).includes("/"))
          kids.push({ name: k.slice(p.length + 1), dir: !!v.dir, size: v.text ? v.text.length : 0, mtime: now - kids.length * 3.6e6 });
      }
      kids.sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name) : a.dir ? -1 : 1));
      return JSON.stringify({ entries: kids });
    },
    readFile: (p) => (fs.has(p) ? JSON.stringify({ text: fs.get(p).text || "" }) : JSON.stringify({ error: "No such file" })),
    writeFile: (p, t) => { fs.set(p, { text: t }); return "{}"; },
    mkdir: (p) => { fs.set(p, { dir: true }); return "{}"; },
    rename: (a, b) => {
      for (const [k, v] of [...fs]) if (k === a || k.startsWith(a + "/")) { fs.delete(k); fs.set(b + k.slice(a.length), v); }
      return "{}";
    },
    copy: (a, b) => { for (const [k, v] of [...fs]) if (k === a || k.startsWith(a + "/")) fs.set(b + k.slice(a.length), { ...v }); return "{}"; },
    removeForever: (p) => { for (const k of [...fs.keys()]) if (k === p || k.startsWith(p + "/")) fs.delete(k); return "{}"; },
    exists: (p) => fs.has(p),
    startSession: (id, argv, cwd) => {
      const a = JSON.parse(argv);
      sessions.set(id, { line: "" });
      if (a.some((x) => /\/bin\/run$/.test(x))) {
        write(id, "\x1b[38;5;245m-- running hello.py --\x1b[0m\r\nWhat is your name? ");
      } else {
        write(id, "\x1b[38;5;245mType \x1b[0mhelp\x1b[38;5;245m to see what you can do here.\x1b[0m\r\n\x1b[38;5;179mama\x1b[0m \x1b[38;5;110m~\x1b[0m $ ");
      }
      return "{}";
    },
    write: (id, d) => {
      const s = sessions.get(id); if (!s) return;
      for (const ch of d) {
        if (ch === "\r") {
          const line = s.line; s.line = "";
          let out = "\r\n";
          if (line === "ls") out += "\x1b[38;5;110mlessons\x1b[0m  \x1b[38;5;110mprojects\x1b[0m  hello.py  notes.txt\r\n";
          else if (line.trim()) out += `(browser preview: the real shell runs on the phone)\r\n`;
          write(id, out + "\x1b[38;5;179mama\x1b[0m \x1b[38;5;110m~\x1b[0m $ ");
        } else if (ch === "\x7f") { if (s.line) { s.line = s.line.slice(0, -1); write(id, "\b \b"); } }
        else { s.line += ch; write(id, ch); }
      }
    },
    resize: () => {}, signal: () => {}, close: (id) => sessions.delete(id),
    runCheck: (cb, file, input) => setTimeout(() => window.OPPC_onCheck(cb, { output: "Hi Amara\n", code: 0, timedOut: false }), 300),
    setKiosk: () => {}, setFullscreen: () => {}, releasePhone: () => "{}",
    openAndroidSettings: () => {}, showSoftKeyboard: () => {},
  };
}

const raw = real ? window.OPPC : makeMock();

export const bridge = {
  mock: !real,
  info: () => parse(raw.info()),
  status: () => parse(raw.status()),
  pref(key, fallback) {
    const v = raw.prefGet(key);
    if (v == null) return fallback;
    try { return JSON.parse(v); } catch (e) { return fallback; }
  },
  setPref: (key, value) => raw.prefSet(key, value === undefined ? null : JSON.stringify(value)),
  list: (p) => parse(raw.listDir(p)),
  read: (p) => parse(raw.readFile(p)),
  write: (p, text) => parse(raw.writeFile(p, text)),
  mkdir: (p) => parse(raw.mkdir(p)),
  rename: (a, b) => parse(raw.rename(a, b)),
  copy: (a, b) => parse(raw.copy(a, b)),
  removeForever: (p) => parse(raw.removeForever(p)),
  exists: (p) => !!raw.exists(p),
  start: (id, argv, cwd, rows, cols, env) => parse(raw.startSession(id, JSON.stringify(argv), cwd, rows, cols, JSON.stringify(env || {}))),
  send: (id, data) => raw.write(id, data),
  resize: (id, rows, cols) => raw.resize(id, rows, cols),
  signal: (id, sig) => raw.signal(id, sig),
  close: (id) => raw.close(id),
  runCheck: (cb, file, input, timeoutMs, env) => raw.runCheck(cb, file, input, timeoutMs, JSON.stringify(env || {})),
  setKiosk: (on) => raw.setKiosk(on),
  setFullscreen: (on) => raw.setFullscreen(on),
  releasePhone: () => parse(raw.releasePhone()),
  androidSettings: (which) => raw.openAndroidSettings(which || ""),
  showKeyboard: () => raw.showSoftKeyboard(),
};
