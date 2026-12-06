// OPPC Desk: a keyboard-driven text desktop for a phone that has become a
// small Linux computer. Seven apps share one screen: Home, Files, Code,
// Shell, Learn, Help and Settings. Every action has a key, shown on the
// bottom line, and every key on that line can also be tapped.

import { bridge } from "./bridge.js";
import { LESSONS, renderBody } from "./lessons.js";
import { HELP } from "./helpdocs.js";

const V = window.Vendor;

// ---------------------------------------------------------------------------
// small helpers

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "html") el.innerHTML = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const basename = (p) => p.replace(/\/+$/, "").split("/").pop();
const dirname = (p) => p.replace(/\/+$/, "").split("/").slice(0, -1).join("/") || "/";
const join = (a, b) => (b.startsWith("/") ? b : a.replace(/\/+$/, "") + "/" + b);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

function humanSize(n) {
  if (n < 1024) return n + " B";
  if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + " KB";
  return (n / 1024 / 1024).toFixed(1) + " MB";
}
function humanDate(ms) {
  const d = new Date(ms), now = new Date();
  const pad = (x) => String(x).padStart(2, "0");
  if (d.toDateString() === now.toDateString()) return "today " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}
const TEXT_EXT = /\.(py|txt|md|sh|json|csv|html?|css|js|c|h|cfg|ini|toml|ya?ml|log|xml|rc|shellrc)$/i;
function isText(name) {
  return TEXT_EXT.test(name) || !name.includes(".") || name.startsWith(".");
}

let toastTimer;
function toast(msg, ms = 2600) {
  const t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), ms);
}
window.toast = toast;

// ---------------------------------------------------------------------------
// modal dialogs (keyboard first: Enter = yes, Esc = no)

const modal = {
  open: null,
  show(build) {
    return new Promise((resolve) => {
      const wrap = $("#modal"), box = $(".box", wrap);
      box.innerHTML = "";
      const close = (v) => {
        wrap.hidden = true;
        modal.open = null;
        resolve(v);
        setTimeout(focusCurrent, 0);
      };
      const ctl = build(box, close);
      modal.open = { close, ...ctl };
      wrap.hidden = false;
      const f = box.querySelector("input, button");
      if (f) f.focus();
    });
  },
  confirm(title, text, yes = "Yes", no = "Cancel") {
    return modal.show((box, close) => {
      box.append(h("div", { class: "title" }, title));
      if (text) box.append(h("div", { class: "text" }, text));
      const b = h("div", { class: "btns" },
        h("button", { class: "btn", onclick: () => close(false) }, no),
        h("button", { class: "btn primary", onclick: () => close(true) }, yes));
      box.append(b);
      setTimeout(() => b.lastChild.focus(), 0);
      return { enter: () => close(true), cancel: () => close(false) };
    });
  },
  prompt(title, value = "", text = "", opts = {}) {
    return modal.show((box, close) => {
      box.append(h("div", { class: "title" }, title));
      if (text) box.append(h("div", { class: "text" }, text));
      const input = h("input", {
        value, autocomplete: "off", autocapitalize: "off", spellcheck: "false",
        type: opts.password ? "password" : "text", inputmode: opts.numeric ? "numeric" : null,
      });
      box.append(input);
      box.append(h("div", { class: "btns" },
        opts.noCancel ? null : h("button", { class: "btn", onclick: () => close(null) }, "Cancel"),
        h("button", { class: "btn primary", onclick: () => close(input.value) }, opts.ok || "OK")));
      setTimeout(() => {
        input.focus();
        const dot = value.lastIndexOf(".");
        input.setSelectionRange(0, opts.selectAll || dot <= 0 ? value.length : dot);
      }, 0);
      return { enter: () => close(input.value), cancel: () => (opts.noCancel ? null : close(null)) };
    });
  },
  choose(title, options, text = "") {
    return modal.show((box, close) => {
      box.append(h("div", { class: "title" }, title));
      if (text) box.append(h("div", { class: "text" }, text));
      let sel = 0;
      const ul = h("ul", { class: "list" });
      const draw = () => {
        ul.innerHTML = "";
        options.forEach((o, i) => ul.append(h("li", { class: i === sel ? "sel" : "", onclick: () => close(o.value) },
          h("span", { class: "grow" }, o.label), o.note ? h("span", { class: "dim" }, o.note) : null)));
      };
      draw();
      box.append(ul, h("div", { class: "btns" }, h("button", { class: "btn", onclick: () => close(null) }, "Cancel")));
      return {
        enter: () => close(options[sel].value), cancel: () => close(null),
        key: (e) => {
          if (e.key === "ArrowDown") { sel = (sel + 1) % options.length; draw(); return true; }
          if (e.key === "ArrowUp") { sel = (sel - 1 + options.length) % options.length; draw(); return true; }
          return false;
        },
      };
    });
  },
};

// ---------------------------------------------------------------------------
// state

const INFO = bridge.info();
const S = {
  settings: Object.assign({ size: 0, theme: "chalk", explain: true, extraKeys: "auto", fullscreen: true }, bridge.pref("settings", {})),
  profiles: bridge.pref("profiles", []),
  current: bridge.pref("current", null),
  hardKeyboard: !!INFO.hardKeyboard,
  ctrlSticky: false,
};
const progressKey = () => "progress." + (S.current || "anon");
const recentKey = () => "recent." + (S.current || "anon");
function user() {
  return S.profiles.find((p) => p.slug === S.current) || null;
}
function home() {
  return INFO.homes + "/" + (S.current || "anon");
}
function prettyPath(p) {
  const hm = home();
  if (p === hm) return "~";
  if (p.startsWith(hm + "/")) return "~" + p.slice(hm.length);
  return p;
}
function saveSettings() {
  bridge.setPref("settings", S.settings);
}
function sessionEnv() {
  const u = user();
  return { HOME: home(), OPPC_USER: u ? u.name : "you", OPPC_EXPLAIN: S.settings.explain ? "1" : "0" };
}
function addRecent(path) {
  const list = bridge.pref(recentKey(), []).filter((p) => p !== path);
  list.unshift(path);
  bridge.setPref(recentKey(), list.slice(0, 8));
}

// ---------------------------------------------------------------------------
// terminals

const SESS = {};
let sessCounter = 0;
const PALETTES = {
  chalk: ["#2c323c", "#e47d74", "#91cb8c", "#e8c46a", "#82b4dc", "#c39ad9", "#7ccbc6", "#d9dce1",
    "#5c6570", "#f09a92", "#acdca7", "#f2d58d", "#a5cbea", "#d6b6e6", "#9edcd7", "#ffffff"],
  paper: ["#2a2622", "#ae3a2d", "#3d7a37", "#94650a", "#2c6491", "#7a4796", "#2a7a74", "#d3ccbf",
    "#81796e", "#c9503f", "#4f9447", "#b07d14", "#3b7cb0", "#9259b0", "#36948c", "#f5f2eb"],
  night: ["#000000", "#ff6b6b", "#6dff8a", "#ffd400", "#6cc4ff", "#e3a6ff", "#5ff2ec", "#ffffff",
    "#808080", "#ff8f8f", "#9affaf", "#ffe566", "#9ad7ff", "#efc6ff", "#9ffaf6", "#ffffff"],
};
const PAL_NAMES = ["black", "red", "green", "yellow", "blue", "magenta", "cyan", "white",
  "brightBlack", "brightRed", "brightGreen", "brightYellow", "brightBlue", "brightMagenta", "brightCyan", "brightWhite"];
function termTheme() {
  const cs = getComputedStyle(document.body);
  const v = (n) => cs.getPropertyValue(n).trim();
  const t = { background: v("--bg"), foreground: v("--text"), cursor: v("--cursor"), cursorAccent: v("--bg"), selectionBackground: v("--sel") };
  PALETTES[S.settings.theme].forEach((c, i) => (t[PAL_NAMES[i]] = c));
  return t;
}
function fontPx() {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--size")) || 15;
}

class Term {
  constructor(host, { argv, cwd, env, onExit, onOsc }) {
    this.id = "t" + ++sessCounter;
    this.host = host;
    this.argv = argv;
    this.cwd = cwd;
    this.env = env;
    this.onExit = onExit;
    this.onOsc = onOsc;
    this.running = false;
    this.started = false;
    this.term = new V.Terminal({
      fontFamily: '"Cousine", "Droid Sans Mono", monospace',
      fontSize: fontPx(),
      lineHeight: 1.15,
      cursorBlink: true,
      scrollback: 3000,
      theme: termTheme(),
      allowProposedApi: true,
      macOptionIsMeta: true,
      convertEol: false,
    });
    this.fit = new V.FitAddon();
    this.term.loadAddon(this.fit);
    this.term.open(host);
    const ta = host.querySelector("textarea");
    if (ta) {
      ta.setAttribute("autocorrect", "off");
      ta.setAttribute("autocapitalize", "off");
      ta.setAttribute("spellcheck", "false");
    }
    this.term.parser.registerOscHandler(7777, (data) => {
      const [verb, ...rest] = data.split(";");
      if (this.onOsc) this.onOsc(verb, rest.join(";"));
      return true;
    });
    this.term.onData((d) => {
      if (S.ctrlSticky && d.length === 1) {
        const c = d.toLowerCase().charCodeAt(0);
        if (c >= 97 && c <= 122) d = String.fromCharCode(c - 96);
        else if (d === " ") d = "\x00";
        setCtrlSticky(false);
      }
      if (this.running) bridge.send(this.id, d);
      else if (this.onDeadKey) this.onDeadKey(d);
    });
    this.term.onResize(({ rows, cols }) => {
      if (this.running) bridge.resize(this.id, rows, cols);
    });
    SESS[this.id] = this;
  }
  start() {
    this.resize();
    const res = bridge.start(this.id, this.argv, this.cwd, this.term.rows, this.term.cols, this.env);
    if (res.error) {
      this.term.write("\r\n\x1b[31mCould not start: " + res.error + "\x1b[0m\r\n");
      return;
    }
    this.running = true;
    this.started = true;
  }
  resize() {
    if (!this.host.offsetWidth || !this.host.offsetHeight) return;
    try { this.fit.fit(); } catch (e) { /* hidden */ }
  }
  exited(code) {
    this.running = false;
    if (this.onExit) this.onExit(code);
  }
  focus() {
    this.term.focus();
  }
  restyle() {
    this.term.options.theme = termTheme();
    this.term.options.fontSize = fontPx();
    this.resize();
  }
  dispose() {
    if (this.running) bridge.close(this.id);
    delete SESS[this.id];
    this.term.dispose();
  }
}

window.OPPC_onData = (id, b64) => {
  const t = SESS[id];
  if (!t) return;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  t.term.write(bytes);
};
window.OPPC_onExit = (id, code) => {
  const t = SESS[id];
  if (t) t.exited(code);
};
const CHECKS = {};
window.OPPC_onCheck = (cb, res) => {
  const f = CHECKS[cb];
  delete CHECKS[cb];
  if (f) f(res);
};
function runCheck(file, input) {
  return new Promise((resolve) => {
    const cb = "c" + Math.random().toString(36).slice(2);
    CHECKS[cb] = resolve;
    bridge.runCheck(cb, file, input, 8000, sessionEnv());
  });
}

// Commands that programs in the shell send to the desk (see usr/bin/edit etc.)
function handleOsc(verb, arg, from) {
  if (verb === "edit") { switchTo("code"); APPS.code.open(arg); }
  else if (verb === "files") { switchTo("files"); APPS.files.go(arg); }
  else if (verb === "learn") switchTo("learn");
  else if (verb === "cwd" && from) from.cwd = arg;
}

// ---------------------------------------------------------------------------
// shared list behaviour (Home, Files, Learn, Help, Settings)

function listKeys(e, sel, count, page = 10) {
  switch (e.key) {
    case "ArrowDown": return clamp(sel + 1, 0, count - 1);
    case "ArrowUp": return clamp(sel - 1, 0, count - 1);
    case "PageDown": return clamp(sel + page, 0, count - 1);
    case "PageUp": return clamp(sel - page, 0, count - 1);
    case "Home": return 0;
    case "End": return count - 1;
  }
  return null;
}
function scrollIntoView(el) {
  if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
}

// ---------------------------------------------------------------------------
// Home

const home_ = {
  id: "home", label: "Home", sel: 0, items: [],
  el: null,
  init(el) { this.el = el; },
  show() { this.render(); },
  render() {
    const u = user();
    const hr = new Date().getHours();
    const greet = hr < 5 ? "Still up" : hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
    const prog = bridge.pref(progressKey(), {});
    const done = LESSONS.filter((l) => prog[l.id]).length;
    const next = LESSONS.find((l) => !prog[l.id]);
    const recent = bridge.pref(recentKey(), []).filter((p) => bridge.exists(p)).slice(0, 5);
    this.items = [];
    if (next) this.items.push({ k: "C", label: (done ? "Continue: " : "Start: ") + next.title, note: "lesson " + (LESSONS.indexOf(next) + 1), fn: () => { switchTo("learn"); APPS.learn.openLesson(LESSONS.indexOf(next)); } });
    this.items.push({ k: "N", label: "Write a new program", fn: () => { switchTo("code"); APPS.code.newFile(); } });
    this.items.push({ k: "F", label: "Your files", note: "~", fn: () => switchTo("files") });
    this.items.push({ k: "S", label: "The shell", note: "type commands", fn: () => switchTo("shell") });
    this.items.push({ k: "L", label: "Lessons", note: done + " of " + LESSONS.length + " done", fn: () => switchTo("learn") });
    this.items.push({ k: "H", label: "Help", fn: () => switchTo("help") });
    recent.forEach((p, i) => this.items.push({ k: String(i + 1), label: basename(p), note: prettyPath(dirname(p)), recent: true, fn: () => { switchTo("code"); APPS.code.open(p); } }));
    this.sel = clamp(this.sel, 0, this.items.length - 1);

    const tips = [
      "Every key that works right now is on the bottom line. You can tap them too.",
      "In the shell, press Tab to finish a file name, and the up arrow to bring back a command.",
      "Errors are normal. Read them from the bottom up.",
      "Ctrl+= makes the text bigger. Ctrl+- makes it smaller.",
      "Type about in the shell to see what is inside this phone.",
      "Python counts from 0. The first thing in a list is thing[0].",
      "Save often: Ctrl+S.",
    ];
    const tip = tips[new Date().getDate() % tips.length];
    const ul = h("ul", { class: "list menu" });
    let sawRecent = false;
    this.items.forEach((it, i) => {
      if (it.recent && !sawRecent) {
        sawRecent = true;
        ul.append(h("li", { class: "dim", style: "cursor:default;margin-top:.8em" }, "Recent files"));
      }
      ul.append(h("li", { class: i === this.sel ? "sel" : "", onclick: () => { this.sel = i; it.fn(); } },
        h("span", { class: "k" }, it.k), h("span", { class: "grow" }, it.label), it.note ? h("span", { class: "dim" }, it.note) : null));
    });
    this.el.innerHTML = "";
    this.el.append(h("div", { class: "scroll pad" }, h("div", { class: "wrap" },
      h("div", { class: "hello" }, greet + (u ? ", " + u.name : "") + "."),
      h("p", { class: "dim" }, "This phone is your computer. What do you want to do?"),
      ul,
      h("hr", { class: "rule" }),
      h("p", { class: "tip" }, "Tip: " + tip))));
  },
  key(e) {
    const n = listKeys(e, this.sel, this.items.length);
    if (n != null) { this.sel = n; this.render(); return true; }
    if (e.key === "Enter") { this.items[this.sel].fn(); return true; }
    const k = e.key.length === 1 ? e.key.toUpperCase() : "";
    const it = this.items.find((x) => x.k === k);
    if (it && !e.ctrlKey && !e.altKey) { it.fn(); return true; }
    return false;
  },
  hints() {
    return [["↑↓", "Move"], ["Enter", "Open", () => this.items[this.sel].fn()], ["F7", "Settings", () => switchTo("settings")]];
  },
};

// ---------------------------------------------------------------------------
// Files

const files = {
  id: "files", label: "Files", cwd: null, entries: [], sel: 0, showHidden: false, el: null,
  init(el) {
    this.el = el;
    this.path = h("div", { class: "pathbar" });
    this.listEl = h("ul", { class: "list files-list scroll" });
    this.preview = h("div", { class: "files-preview" });
    el.append(this.path, h("div", { class: "files-body" }, this.listEl, this.preview));
  },
  show(opts) {
    if (!this.cwd || !this.cwd.startsWith(INFO.files)) this.cwd = home();
    this.load();
  },
  go(path, selectName) {
    this.cwd = path;
    this.sel = 0;
    this.load(selectName);
  },
  load(selectName) {
    const res = bridge.list(this.cwd);
    if (res.error) {
      toast(res.error);
      if (this.cwd !== home()) { this.cwd = home(); return this.load(); }
      this.entries = [];
    } else {
      this.entries = res.entries.filter((e) => this.showHidden || !e.name.startsWith("."));
    }
    if (selectName) {
      const i = this.entries.findIndex((e) => e.name === selectName);
      if (i >= 0) this.sel = i;
    }
    this.sel = clamp(this.sel, 0, Math.max(0, this.entries.length - 1));
    this.render();
  },
  render() {
    // path as tappable pieces
    this.path.innerHTML = "";
    const hm = home();
    const inHome = this.cwd === hm || this.cwd.startsWith(hm + "/");
    let base = inHome ? hm : INFO.files;
    const rest = this.cwd.slice(base.length).split("/").filter(Boolean);
    this.path.append(h("button", { onclick: () => this.go(base) }, inHome ? "~" : "(computer)"));
    let acc = base;
    for (const part of rest) {
      acc += "/" + part;
      const target = acc;
      this.path.append(h("span", { class: "dim" }, " / "), h("button", { onclick: () => this.go(target) }, part));
    }
    if (basename(this.cwd) === ".Trash") this.path.append(h("span", { class: "dim" }, "   (things here can come back: R to rename and move them)"));

    this.listEl.innerHTML = "";
    if (!this.entries.length) {
      this.listEl.append(h("li", { class: "empty" }, "This folder is empty. N makes a file, F makes a folder."));
    }
    this.entries.forEach((e, i) => {
      const li = h("li", {
        class: (i === this.sel ? "sel " : "") + (e.dir ? "dir" : ""),
        onclick: () => { if (this.sel === i) this.open(); else { this.sel = i; this.render(); } },
      },
        h("span", { class: "grow" }, e.name + (e.dir ? "/" : "")),
        h("span", { class: "size" }, e.dir ? "" : humanSize(e.size)),
        h("span", { class: "date" }, humanDate(e.mtime)));
      this.listEl.append(li);
    });
    scrollIntoView(this.listEl.children[this.sel]);
    this.renderPreview();
    renderHints();
  },
  renderPreview() {
    const e = this.entries[this.sel];
    this.preview.textContent = "";
    if (!e) return;
    const p = join(this.cwd, e.name);
    if (e.dir) {
      const r = bridge.list(p);
      const names = (r.entries || []).filter((x) => !x.name.startsWith(".")).map((x) => x.name + (x.dir ? "/" : ""));
      this.preview.textContent = names.length ? names.slice(0, 40).join("\n") : "(empty folder)";
    } else if (isText(e.name) && e.size < 200000) {
      const r = bridge.read(p);
      this.preview.textContent = r.error ? r.error : r.text.split("\n").slice(0, 60).join("\n");
    } else {
      this.preview.textContent = "(this kind of file cannot be shown here)";
    }
  },
  selected() {
    const e = this.entries[this.sel];
    return e ? { ...e, path: join(this.cwd, e.name) } : null;
  },
  open() {
    const e = this.selected();
    if (!e) return;
    if (e.dir) return this.go(e.path);
    if (!isText(e.name)) return toast("This kind of file cannot be opened here yet.");
    switchTo("code");
    APPS.code.open(e.path);
  },
  up() {
    // Backspace stops at the home folder; the rest of the system is reachable from the shell.
    if (this.cwd === home() || this.cwd === INFO.files) return false;
    const name = basename(this.cwd);
    this.go(dirname(this.cwd), name);
    return true;
  },
  async newFile() {
    const name = await modal.prompt("New file", "untitled.py", "Name it. Python programs end in .py");
    if (!name) return;
    const p = join(this.cwd, name.trim());
    if (bridge.exists(p)) return toast("Something called " + name + " is already here.");
    const r = bridge.write(p, name.endsWith(".py") ? "# " + name + "\n\n" : "");
    if (r.error) return toast(r.error);
    this.load(basename(p));
    switchTo("code");
    APPS.code.open(p);
  },
  async newFolder() {
    const name = await modal.prompt("New folder", "", "What should the folder be called?");
    if (!name) return;
    const r = bridge.mkdir(join(this.cwd, name.trim()));
    if (r.error) return toast(r.error);
    this.load(name.trim());
  },
  async rename() {
    const e = this.selected();
    if (!e) return;
    const to = await modal.prompt("Rename or move", e.name, "Type a new name. To move it, type a path like ../" + e.name + " or ~/projects/" + e.name);
    if (!to || to === e.name) return;
    let target = to.trim().replace(/^~(?=\/|$)/, home());
    target = join(this.cwd, target);
    if (bridge.exists(target) && bridge.list(target).entries) target = join(target, e.name);
    const r = bridge.rename(e.path, normalize(target));
    if (r.error) return toast(r.error);
    this.load(basename(target));
  },
  async copy() {
    const e = this.selected();
    if (!e) return;
    const dot = e.name.lastIndexOf(".");
    const guess = dot > 0 ? e.name.slice(0, dot) + " copy" + e.name.slice(dot) : e.name + " copy";
    const to = await modal.prompt("Copy", guess, "Name for the copy (or a path to copy it somewhere else)");
    if (!to) return;
    const target = normalize(join(this.cwd, to.trim().replace(/^~(?=\/|$)/, home())));
    const r = bridge.copy(e.path, target);
    if (r.error) return toast(r.error);
    this.load(basename(target));
  },
  async remove() {
    const e = this.selected();
    if (!e) return;
    const trash = home() + "/.Trash";
    if (this.cwd === trash || !e.path.startsWith(home() + "/")) {
      const ok = await modal.confirm("Delete " + e.name + " forever?", "This cannot be undone.", "Delete forever");
      if (!ok) return;
      const r = bridge.removeForever(e.path);
      if (r.error) return toast(r.error);
      return this.load();
    }
    const ok = await modal.confirm("Move " + e.name + " to the Trash?", "You can get it back from the Trash folder (press T).", "Move to Trash");
    if (!ok) return;
    if (!bridge.exists(trash)) bridge.mkdir(trash);
    let target = join(trash, e.name), n = 2;
    while (bridge.exists(target)) target = join(trash, e.name + "." + n++);
    const r = bridge.rename(e.path, target);
    if (r.error) return toast(r.error);
    APPS.code.forget(e.path);
    toast(e.name + " moved to the Trash.");
    this.load();
  },
  key(e) {
    if (e.ctrlKey || e.altKey) return false;
    const n = listKeys(e, this.sel, this.entries.length, 12);
    if (n != null) { this.sel = n; this.render(); return true; }
    switch (e.key) {
      case "Enter": case "ArrowRight": this.open(); return true;
      case "Backspace": case "ArrowLeft": this.up(); return true;
      case "Delete": this.remove(); return true;
    }
    switch (e.key.toLowerCase()) {
      case "n": this.newFile(); return true;
      case "f": this.newFolder(); return true;
      case "r": this.rename(); return true;
      case "c": this.copy(); return true;
      case "d": this.remove(); return true;
      case "h": this.showHidden = !this.showHidden; toast(this.showHidden ? "Showing hidden files (names starting with a dot)." : "Hiding hidden files."); this.load(); return true;
      case "t": { const t = home() + "/.Trash"; if (!bridge.exists(t)) bridge.mkdir(t); this.go(t); return true; }
      case "s": switchTo("shell"); APPS.shell.newTab(this.cwd); return true;
      case "~": this.go(home()); return true;
    }
    return false;
  },
  back() { return this.up(); },
  hints() {
    return [["Enter", "Open", () => this.open()], ["⌫", "Up", () => this.up()], ["N", "New file", () => this.newFile()],
      ["F", "New folder", () => this.newFolder()], ["R", "Rename", () => this.rename()], ["C", "Copy", () => this.copy()],
      ["D", "Delete", () => this.remove()], ["T", "Trash", () => this.key({ key: "t" })], ["S", "Shell here", () => this.key({ key: "s" })],
      ["H", "Hidden", () => this.key({ key: "h" })]];
  },
};

function normalize(p) {
  const out = [];
  for (const part of p.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") out.pop();
    else out.push(part);
  }
  return "/" + out.join("/");
}

// ---------------------------------------------------------------------------
// Code editor

const code = {
  id: "code", label: "Code", docs: [], cur: -1, el: null, view: null, run: null,
  init(el) {
    this.el = el;
    this.tabs = h("div", { class: "ed-tabs" });
    this.host = h("div", { class: "ed-host" });
    this.welcome = h("div", { class: "ed-welcome scroll" });
    this.status = h("div", { class: "ed-status" });
    this.main = h("div", { class: "ed-main" }, this.host, this.welcome);
    el.append(this.tabs, this.main, this.status);
    this.lang = new V.Compartment();
    this.themeC = new V.Compartment();
    const self = this;
    this.extraKeys = V.keymap.of([
      { key: "Mod-s", run: () => (self.save(), true) },
      { key: "Mod-r", run: () => (self.runFile(), true) },
      { key: "Mod-n", run: () => (self.newFile(), true) },
      { key: "Mod-w", run: () => (self.close(), true) },
      { key: "Mod-j", run: () => (self.focusRun(), true) },
      V.indentWithTab,
    ]);
    this.view = new V.EditorView({ parent: this.host, state: this.makeState("", "") });
  },
  makeState(text, path) {
    return V.EditorState.create({
      doc: text,
      extensions: [
        this.extraKeys,
        V.basicSetup,
        this.lang.of(path.endsWith(".py") ? V.python() : []),
        this.themeC.of(S.settings.theme === "paper" ? [] : V.oneDark),
        V.EditorState.tabSize.of(4),
        V.EditorView.lineWrapping,
        V.EditorView.updateListener.of((u) => {
          if (u.docChanged) this.markDirty();
          if (u.selectionSet || u.docChanged) this.renderStatus();
        }),
        V.EditorView.contentAttributes.of({ autocorrect: "off", autocapitalize: "off", spellcheck: "false" }),
      ],
    });
  },
  show() {
    this.renderAll();
  },
  focus() {
    if (this.run && this.run.focused) this.run.term.focus();
    else if (this.cur >= 0) this.view.focus();
  },
  doc() { return this.docs[this.cur]; },
  open(path) {
    let i = this.docs.findIndex((d) => d.path === path);
    if (i < 0) {
      const r = bridge.read(path);
      if (r.error) return toast(r.error);
      this.stash();
      this.docs.push({ path, state: this.makeState(r.text, path), saved: r.text, dirty: false });
      i = this.docs.length - 1;
    }
    this.select(i);
    addRecent(path);
  },
  stash() {
    const d = this.doc();
    if (d) d.state = this.view.state;
  },
  select(i) {
    this.stash();
    this.cur = i;
    const d = this.doc();
    if (d) {
      this.view.setState(d.state);
      this.applyTheme();
    }
    this.renderAll();
    setTimeout(() => this.view.focus(), 0);
  },
  forget(path) {
    const i = this.docs.findIndex((d) => d.path === path || d.path.startsWith(path + "/"));
    if (i >= 0) { this.docs.splice(i, 1); this.cur = Math.min(this.cur, this.docs.length - 1); if (this.cur >= 0) this.select(this.cur); else this.renderAll(); }
  },
  markDirty() {
    const d = this.doc();
    if (!d) return;
    const dirty = this.view.state.doc.toString() !== d.saved;
    if (dirty !== d.dirty) { d.dirty = dirty; this.renderTabs(); }
  },
  save() {
    const d = this.doc();
    if (!d) return false;
    const text = this.view.state.doc.toString();
    const r = bridge.write(d.path, text);
    if (r.error) { toast("Could not save: " + r.error); return false; }
    d.saved = text;
    d.dirty = false;
    this.renderTabs();
    this.renderStatus("saved");
    return true;
  },
  async close() {
    const d = this.doc();
    if (!d) return;
    if (d.dirty) {
      const choice = await modal.choose(basename(d.path) + " has changes that are not saved.", [
        { label: "Save, then close", value: "save" }, { label: "Close without saving", value: "drop" }]);
      if (!choice) return;
      if (choice === "save" && !this.save()) return;
    }
    this.docs.splice(this.cur, 1);
    this.cur = Math.min(this.cur, this.docs.length - 1);
    if (this.cur >= 0) this.select(this.cur);
    else this.renderAll();
  },
  async newFile() {
    const dir = bridge.exists(home() + "/projects") ? home() + "/projects" : home();
    const name = await modal.prompt("New program", "my_program.py", "Name your file. It goes in " + prettyPath(dir) + ".");
    if (!name) return;
    let n = name.trim().replace(/^~(?=\/|$)/, home());
    if (!/\.[a-z0-9]+$/i.test(n)) n += ".py";
    const p = normalize(join(dir, n));
    if (!bridge.exists(p)) {
      const r = bridge.write(p, p.endsWith(".py") ? "# " + basename(p) + "\n\n" : "");
      if (r.error) return toast(r.error);
    }
    this.open(p);
  },
  runFile() {
    const d = this.doc();
    if (!d) return;
    if (!this.save()) return;
    if (!d.path.endsWith(".py") && !d.path.endsWith(".sh")) return toast("Only Python (.py) and shell (.sh) files can run.");
    if (this.run) { this.run.dispose(); this.runPane.remove(); this.run = null; }
    this.runBar = h("div", { class: "bar" });
    const host = h("div", { class: "term-host" });
    this.runPane = h("div", { class: "ed-run" }, this.runBar, host);
    this.main.append(this.runPane);
    const t = new Term(host, {
      argv: ["/system/bin/sh", INFO.prefix + "/bin/run", d.path],
      cwd: dirname(d.path),
      env: Object.assign(sessionEnv(), { OPPC_QUIET: "1" }),
      onExit: (c) => { t.exitCode = c; this.renderRunBar(); renderHints(); },
      onOsc: (v, a) => handleOsc(v, a, null),
    });
    t.focused = true;
    t.onDeadKey = (k) => { if (k === "\r" || k === "\x1b") this.closeRun(); };
    host.addEventListener("focusin", () => { t.focused = true; renderHints(); });
    this.run = t;
    this.renderRunBar(basename(d.path));
    setTimeout(() => { this.view.requestMeasure(); t.start(); this.renderRunBar(); t.focus(); renderHints(); }, 30);
  },
  renderRunBar() {
    if (!this.run) return;
    const t = this.run;
    const d = this.doc();
    this.runBar.innerHTML = "";
    const name = d ? basename(d.path) : "";
    if (t.running || !t.started) this.runBar.append(h("span", { class: "grow" }, "Running " + name + "  (type here when it asks)"), h("button", { class: "btn", onclick: () => bridge.signal(t.id, 2) }, "Stop"));
    else this.runBar.append(h("span", { class: "grow" }, t.exitCode === 0 ? "Finished." : "Stopped."),
      h("button", { class: "btn", onclick: () => this.runFile() }, "Run again"), h("button", { class: "btn", onclick: () => this.closeRun() }, "Close"));
  },
  closeRun() {
    if (!this.run) return;
    this.run.dispose();
    this.runPane.remove();
    this.run = null;
    this.view.requestMeasure();
    this.view.focus();
    renderHints();
  },
  focusRun() {
    if (!this.run) return;
    if (this.run.focused) { this.run.focused = false; this.view.focus(); }
    else { this.run.focused = true; this.run.focus(); }
    renderHints();
  },
  applyTheme() {
    this.view.dispatch({ effects: this.themeC.reconfigure(S.settings.theme === "paper" ? [] : V.oneDark) });
  },
  renderAll() {
    this.renderTabs();
    const has = this.cur >= 0;
    this.host.hidden = !has;
    this.welcome.hidden = has;
    if (!has) this.renderWelcome();
    this.renderStatus();
    renderHints();
  },
  renderTabs() {
    this.tabs.innerHTML = "";
    this.docs.forEach((d, i) => this.tabs.append(h("button", { class: i === this.cur ? "on" : "", onclick: () => this.select(i) },
      basename(d.path), d.dirty ? h("span", { class: "dot" }, " *") : null)));
  },
  renderWelcome() {
    const recent = bridge.pref(recentKey(), []).filter((p) => bridge.exists(p)).slice(0, 6);
    this.welcome.innerHTML = "";
    this.welcome.append(
      h("h1", null, "Code"),
      h("p", null, "Write programs here. Nothing is open yet."),
      h("div", { class: "btns" },
        h("button", { class: "btn primary", onclick: () => this.newFile() }, h("span", { class: "k" }, "Ctrl+N"), " New program"),
        h("button", { class: "btn", onclick: () => switchTo("files") }, h("span", { class: "k" }, "F2"), " Open from Files")),
      recent.length ? h("h2", null, "Recent") : null,
      recent.length ? h("ul", { class: "list" }, recent.map((p) => h("li", { onclick: () => this.open(p) }, h("span", { class: "grow" }, basename(p)), h("span", { class: "dim" }, prettyPath(dirname(p)))))) : null);
  },
  renderStatus(flash) {
    const d = this.doc();
    this.status.innerHTML = "";
    if (!d) return;
    const st = this.view.state, pos = st.selection.main.head, line = st.doc.lineAt(pos);
    this.status.append(
      h("span", { class: "grow" }, prettyPath(d.path)),
      h("span", null, "line " + line.number + ", col " + (pos - line.from + 1)),
      h("span", { class: d.dirty ? "accent" : "ok" }, flash === "saved" ? "saved ✓" : d.dirty ? "not saved" : "saved"),
      h("span", null, d.path.endsWith(".py") ? "Python" : "text"));
  },
  key(e) {
    if (this.cur < 0 && !e.ctrlKey && !e.altKey) {
      if (e.key.toLowerCase() === "n") { this.newFile(); return true; }
    }
    if (e.ctrlKey && e.key.toLowerCase() === "n") { this.newFile(); return true; }
    if (e.ctrlKey && e.key.toLowerCase() === "o") { switchTo("files"); return true; }
    if (e.ctrlKey && e.key === "Tab" && this.docs.length > 1) { this.select((this.cur + (e.shiftKey ? -1 : 1) + this.docs.length) % this.docs.length); return true; }
    if (e.key === "Escape" && this.run && !this.run.running) { this.closeRun(); return true; }
    return false;
  },
  back() {
    if (this.run && !this.run.running) { this.closeRun(); return true; }
    return false;
  },
  hints() {
    if (this.cur < 0) return [["Ctrl+N", "New program", () => this.newFile()], ["F2", "Files", () => switchTo("files")]];
    const out = [["Ctrl+R", "Run", () => this.runFile()], ["Ctrl+S", "Save", () => this.save()], ["Ctrl+N", "New", () => this.newFile()],
      ["Ctrl+W", "Close", () => this.close()], ["Ctrl+F", "Find"], ["Ctrl+Z", "Undo"], ["Ctrl+/", "Note"]];
    if (this.run) {
      out.unshift(["Ctrl+J", this.run.focused ? "To code" : "To output", () => this.focusRun()]);
      if (this.run.running) out.unshift(["Ctrl+C", "Stop", () => bridge.signal(this.run.id, 2)]);
      else out.unshift(["Esc", "Close output", () => this.closeRun()]);
    }
    return out;
  },
  restyle() {
    this.applyTheme();
    if (this.run) this.run.restyle();
    this.view.requestMeasure();
  },
};

// ---------------------------------------------------------------------------
// Shell

const shell = {
  id: "shell", label: "Shell", tabsList: [], cur: -1, el: null,
  init(el) {
    this.el = el;
    this.tabsEl = h("div", { class: "sh-tabs" });
    this.stack = h("div", { class: "sh-stack" });
    el.append(this.tabsEl, this.stack);
  },
  show() {
    if (!this.tabsList.length) this.newTab(home());
    else this.select(this.cur);
  },
  focus() {
    const t = this.tabsList[this.cur];
    if (t) t.focus();
  },
  newTab(cwd) {
    const host = h("div", { class: "term-host" });
    this.stack.append(host);
    const t = new Term(host, {
      argv: ["/system/bin/sh"],
      cwd: cwd || home(),
      env: sessionEnv(),
      onExit: () => {
        t.term.write("\r\n\x1b[38;5;245m[This shell has ended. Press Enter for a new one.]\x1b[0m\r\n");
        renderHints();
      },
      onOsc: (v, a) => handleOsc(v, a, t),
    });
    t.cwd = cwd || home();
    t.onDeadKey = (k) => { if (k === "\r") { t.term.reset(); t.start(); } };
    this.tabsList.push(t);
    this.select(this.tabsList.length - 1);
    setTimeout(() => { t.start(); t.focus(); }, 20);
  },
  select(i) {
    this.cur = i;
    this.tabsList.forEach((t, j) => t.host.classList.toggle("on", j === i));
    this.renderTabs();
    const t = this.tabsList[i];
    if (t) setTimeout(() => { t.resize(); t.focus(); }, 0);
    renderHints();
  },
  closeTab() {
    const t = this.tabsList[this.cur];
    if (!t) return;
    t.dispose();
    t.host.remove();
    this.tabsList.splice(this.cur, 1);
    if (!this.tabsList.length) { switchTo("home"); return; }
    this.select(Math.min(this.cur, this.tabsList.length - 1));
  },
  renderTabs() {
    this.tabsEl.innerHTML = "";
    this.tabsList.forEach((t, i) => this.tabsEl.append(h("button", { class: i === this.cur ? "on" : "", onclick: () => this.select(i) }, "shell " + (i + 1))));
    this.tabsEl.append(h("button", { onclick: () => this.newTab(this.tabsList[this.cur] ? this.tabsList[this.cur].cwd : home()) }, "+"));
  },
  key(e) {
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "t") { this.newTab(this.tabsList[this.cur] ? this.tabsList[this.cur].cwd : home()); return true; }
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "w") { this.closeTab(); return true; }
    if (e.ctrlKey && (e.key === "PageDown" || e.key === "PageUp") && this.tabsList.length > 1) {
      this.select((this.cur + (e.key === "PageDown" ? 1 : -1) + this.tabsList.length) % this.tabsList.length);
      return true;
    }
    return false;
  },
  hints() {
    const t = this.tabsList[this.cur];
    const send = (s) => () => { if (t && t.running) bridge.send(t.id, s); if (t) t.focus(); };
    return [["Ctrl+C", "Stop", send("\x03")], ["Tab", "Finish name", send("\t")], ["↑", "Last command", send("\x1b[A")],
      ["Ctrl+L", "Clear", send("\x0c")], ["Ctrl+Shift+T", "New shell", () => this.key({ ctrlKey: true, shiftKey: true, key: "t" })],
      ["help", "Commands", send("help\r")]];
  },
  restyle() { this.tabsList.forEach((t) => t.restyle()); },
};

// ---------------------------------------------------------------------------
// Learn

const learn = {
  id: "learn", label: "Learn", sel: 0, reading: false, el: null,
  init(el) {
    this.el = el;
    this.side = h("div", { class: "side scroll" });
    this.body = h("div", { class: "body scroll" });
    this.split = h("div", { class: "split" }, this.side, this.body);
    el.append(this.split);
  },
  show() {
    const prog = bridge.pref(progressKey(), {});
    if (!this.touched) {
      const next = LESSONS.findIndex((l) => !prog[l.id]);
      this.sel = next < 0 ? 0 : next;
      this.touched = true;
    }
    this.render();
  },
  lesson() { return LESSONS[this.sel]; },
  openLesson(i) {
    this.sel = i;
    this.touched = true;
    this.reading = true;
    this.output = null;
    this.render();
  },
  render() {
    const prog = bridge.pref(progressKey(), {});
    const done = LESSONS.filter((l) => prog[l.id]).length;
    this.split.classList.toggle("reading", this.reading);
    this.side.innerHTML = "";
    const bar = "█".repeat(Math.round((done / LESSONS.length) * 12)).padEnd(12, "░");
    this.side.append(h("div", { class: "progress" }, h("span", { class: "bar" }, bar), " " + done + "/" + LESSONS.length));
    const ul = h("ul", { class: "list" });
    LESSONS.forEach((l, i) => ul.append(h("li", { class: (i === this.sel ? "sel " : "") + (prog[l.id] ? "done" : ""), onclick: () => this.openLesson(i) },
      h("span", { class: "mark" }, prog[l.id] ? "✓" : String(i + 1)), h("span", { class: "grow" }, l.title))));
    this.side.append(ul);
    scrollIntoView(ul.children[this.sel]);
    this.renderBody(prog);
    renderHints();
  },
  renderBody(prog) {
    const l = this.lesson();
    this.body.innerHTML = "";
    const pad = h("div", { class: "pad" });
    pad.append(
      h("div", { class: "dim" }, "Lesson " + (this.sel + 1) + " of " + LESSONS.length + (prog[l.id] ? "  ✓ done" : "")),
      h("h1", null, l.title),
      h("div", { html: renderBody(l.body) }),
      h("div", { class: "goal" }, h("b", null, "Your goal: "), l.goal),
      h("div", { class: "btns" },
        l.shell
          ? h("button", { class: "btn primary", onclick: () => this.openWork() }, h("span", { class: "k" }, "O"), " Open the shell")
          : h("button", { class: "btn primary", onclick: () => this.openWork() }, h("span", { class: "k" }, "O"), " Open in Code"),
        h("button", { class: "btn", onclick: () => this.check() }, h("span", { class: "k" }, "K"), " Check my work"),
        h("button", { class: "btn", onclick: () => this.showHint() }, h("span", { class: "k" }, "I"), " Hint"),
        this.sel < LESSONS.length - 1 ? h("button", { class: "btn", onclick: () => this.openLesson(this.sel + 1) }, h("span", { class: "k" }, "X"), " Next lesson") : null));
    if (this.output) pad.append(this.output);
    this.body.append(pad);
  },
  file() { return home() + "/" + (this.lesson().file || ""); },
  openWork() {
    const l = this.lesson();
    if (l.shell) {
      switchTo("shell");
      return;
    }
    const p = this.file();
    if (!bridge.exists(dirname(p))) bridge.mkdir(dirname(p));
    if (!bridge.exists(p)) bridge.write(p, "# " + l.title + "\n# Goal: " + l.goal + "\n\n" + l.starter);
    switchTo("code");
    APPS.code.open(p);
  },
  showHint() {
    const l = this.lesson();
    this.output = h("div", { class: "check-out" }, h("b", { class: "accent" }, "Hint\n"), l.hint);
    this.render();
  },
  async check() {
    const l = this.lesson();
    if (!l.shell && !bridge.exists(this.file())) {
      this.output = h("div", { class: "check-out fail" }, "There is no program yet. Press O to open it in Code first.");
      return this.render();
    }
    if (APPS.code.docs.some((d) => d.dirty && d.path === this.file())) APPS.code.select(APPS.code.docs.findIndex((d) => d.path === this.file())), APPS.code.save(), switchTo("learn");
    this.output = h("div", { class: "check-out" }, "Checking...");
    this.render();
    const problems = [];
    let shown = "";
    for (const c of l.checks) {
      if (c.exists) {
        if (!bridge.exists(home() + "/" + c.exists)) problems.push("I cannot find ~/" + c.exists + " yet.");
      } else if (c.source) {
        const f = c.file ? home() + "/" + c.file : this.file();
        const r = bridge.read(f);
        if (r.error) { problems.push("I cannot open " + prettyPath(f) + "."); continue; }
        const src = r.text.split("\n").filter((x) => !x.trim().startsWith("#")).join("\n");
        const missing = c.source.filter((s) => !src.toLowerCase().includes(s.toLowerCase()));
        if (missing.length) problems.push("The program does not use " + missing.map((m) => '"' + m + '"').join(" or ") + " yet.");
      } else if (c.run !== undefined) {
        const res = await runCheck(this.file(), c.run);
        if (res.error) { problems.push("Could not run the program: " + res.error); continue; }
        const out = res.output || "";
        if (c.run) shown += "When someone types: " + c.run.trim().replace(/\n/g, ", ") + "\n";
        shown += out.trimEnd() + "\n\n";
        if (res.timedOut) { problems.push("The program did not finish. Is it waiting for more input, or looping forever?"); continue; }
        if (res.code !== 0) { problems.push("The program stopped with an error. Run it with Ctrl+R in Code to see what happened."); continue; }
        const low = out.toLowerCase();
        const missing = (c.has || []).filter((s) => !low.includes(s.toLowerCase()));
        if (missing.length) problems.push("The output should include " + missing.map((m) => '"' + m + '"').join(" and ") + (c.run ? " when someone types " + c.run.trim().replace(/\n/g, ", ") : "") + ".");
        const extra = (c.lacks || []).filter((s) => low.includes(s.toLowerCase()));
        if (extra.length) problems.push("The output should not include " + extra.map((m) => '"' + m + '"').join(" or ") + (c.run ? " when someone types " + c.run.trim() : "") + ".");
        const lines = out.split("\n").filter((x) => x.trim()).length;
        if (c.minLines && lines < c.minLines) problems.push("The program printed " + lines + " line" + (lines === 1 ? "" : "s") + "; the goal needs at least " + c.minLines + ".");
      }
    }
    const pass = !problems.length;
    if (pass) {
      const prog = bridge.pref(progressKey(), {});
      prog[l.id] = Date.now();
      bridge.setPref(progressKey(), prog);
    }
    this.output = h("div", { class: "check-out " + (pass ? "pass" : "fail") },
      h("b", { class: pass ? "ok" : "accent" }, pass ? "Well done. That works.\n" : "Not yet.\n"),
      pass ? (this.sel < LESSONS.length - 1 ? "Press X for the next lesson.\n" : "That was the last lesson. Now make something of your own.\n") : problems.join("\n") + "\n",
      shown ? h("span", { class: "dim" }, "\n" + shown) : null);
    this.render();
  },
  key(e) {
    if (e.ctrlKey || e.altKey) return false;
    const n = listKeys(e, this.sel, LESSONS.length);
    if (n != null && !(this.reading && window.innerWidth < 640)) { this.sel = n; this.output = null; this.render(); return true; }
    switch (e.key.toLowerCase()) {
      case "enter": this.openLesson(this.sel); return true;
      case "o": this.openWork(); return true;
      case "k": this.check(); return true;
      case "i": this.showHint(); return true;
      case "x": if (this.sel < LESSONS.length - 1) this.openLesson(this.sel + 1); return true;
      case "arrowdown": this.body.scrollTop += 40; return true;
      case "arrowup": this.body.scrollTop -= 40; return true;
    }
    return false;
  },
  back() {
    if (this.reading && window.innerWidth < 640) { this.reading = false; this.render(); return true; }
    return false;
  },
  hints() {
    return [["↑↓", "Choose"], ["O", this.lesson().shell ? "Shell" : "Open in Code", () => this.openWork()], ["K", "Check", () => this.check()],
      ["I", "Hint", () => this.showHint()], ["X", "Next", () => this.key({ key: "x" })]];
  },
};

// ---------------------------------------------------------------------------
// Help

const help = {
  id: "help", label: "Help", sel: 0, reading: false, el: null,
  init(el) {
    this.el = el;
    this.side = h("div", { class: "side scroll" });
    this.body = h("div", { class: "body scroll" });
    this.split = h("div", { class: "split" }, this.side, this.body);
    el.append(this.split);
  },
  show() { this.render(); },
  topics() {
    return HELP.concat([{ id: "about", title: "About this computer", body: null }]);
  },
  render() {
    const topics = this.topics();
    this.split.classList.toggle("reading", this.reading);
    this.side.innerHTML = "";
    const ul = h("ul", { class: "list" });
    topics.forEach((t, i) => ul.append(h("li", { class: i === this.sel ? "sel" : "", onclick: () => { this.sel = i; this.reading = true; this.render(); } }, h("span", { class: "grow" }, t.title))));
    this.side.append(ul);
    const t = topics[this.sel];
    this.body.innerHTML = "";
    const pad = h("div", { class: "pad" }, h("h1", null, t.title));
    if (t.body) pad.append(h("div", { html: renderBody(t.body) }));
    else {
      const st = bridge.status();
      pad.append(h("pre", null,
        "OPPC Desk        " + INFO.version + "\n" +
        "Phone            " + INFO.device + "\n" +
        "Android          " + INFO.android + " (API " + INFO.sdk + ")\n" +
        "Python           3.13\n" +
        "Free space       " + (st.freeMB != null ? (st.freeMB / 1024).toFixed(1) + " GB" : "?") + "\n" +
        "Desk mode        " + (INFO.deviceOwner ? (INFO.kiosk ? "on" : "off") : "not set up") + "\n" +
        "Your home        " + home()),
        h("p", null, "OPPC means One Phone Per Child. It is free software under the MIT license: you may read it, change it and share it."));
    }
    this.body.append(pad);
    renderHints();
  },
  key(e) {
    if (e.ctrlKey || e.altKey) return false;
    const n = listKeys(e, this.sel, this.topics().length);
    if (n != null && !(this.reading && window.innerWidth < 640)) { this.sel = n; this.render(); return true; }
    if (e.key === "Enter") { this.reading = true; this.render(); return true; }
    if (e.key === "ArrowDown") { this.body.scrollTop += 40; return true; }
    if (e.key === "ArrowUp") { this.body.scrollTop -= 40; return true; }
    return false;
  },
  back() {
    if (this.reading && window.innerWidth < 640) { this.reading = false; this.render(); return true; }
    return false;
  },
  hints() { return [["↑↓", "Choose"], ["Enter", "Read"]]; },
};

// ---------------------------------------------------------------------------
// Settings

const THEMES = [["chalk", "Chalk (dark)"], ["paper", "Paper (light)"], ["night", "Night (high contrast)"]];
const EXTRA = [["auto", "When no keyboard is plugged in"], ["on", "Always"], ["off", "Never"]];

const settings = {
  id: "settings", label: "Setup", sel: 0, rows: [], el: null,
  init(el) { this.el = el; },
  show() { this.render(); },
  async ownerGate() {
    const pin = bridge.pref("ownerPin", null);
    if (!pin) return true;
    const got = await modal.prompt("Owner PIN", "", "These settings belong to the phone's owner.", { password: true, numeric: true });
    if (got == null) return false;
    if (got !== pin) { toast("That PIN is not right."); return false; }
    return true;
  },
  build() {
    const s = S.settings;
    const u = user();
    const R = [];
    R.push({ section: "You" });
    R.push({ label: "Person using this", value: u ? u.name : "?", note: S.profiles.length > 1 ? S.profiles.length + " people on this phone" : "", act: () => choosePerson() });
    R.push({ section: "Screen" });
    R.push({ label: "Text size", value: fontPx() + " px", note: "← → or Ctrl+= / Ctrl+-", act: (d) => setSize(fontPx() + (d || 1)), adjust: true });
    R.push({ label: "Colors", value: THEMES.find((t) => t[0] === s.theme)[1], act: (d) => { const i = THEMES.findIndex((t) => t[0] === s.theme); setTheme(THEMES[(i + (d || 1) + THEMES.length) % THEMES.length][0]); }, adjust: true });
    R.push({ label: "Touch keys row", value: EXTRA.find((t) => t[0] === s.extraKeys)[1], note: "Esc, Tab, Ctrl and arrows above the bottom line", act: (d) => { const i = EXTRA.findIndex((t) => t[0] === s.extraKeys); s.extraKeys = EXTRA[(i + (d || 1) + EXTRA.length) % EXTRA.length][0]; saveSettings(); updateExtraKeys(); }, adjust: true });
    R.push({ label: "Full screen", value: s.fullscreen ? "On" : "Off", act: () => { s.fullscreen = !s.fullscreen; saveSettings(); bridge.setFullscreen(s.fullscreen); }, adjust: true });
    R.push({ section: "Python" });
    R.push({ label: "Explain errors", value: s.explain ? "On" : "Off", note: "adds plain words under Python errors (new runs and shells)", act: () => { s.explain = !s.explain; saveSettings(); }, adjust: true });
    R.push({ section: "This phone" });
    if (INFO.deviceOwner) {
      R.push({ label: "Desk mode", value: INFO.kiosk ? "On" : "Off", note: INFO.kiosk ? "the phone stays in the desk" : "other apps can open", act: async () => { if (!(await this.ownerGate())) return; INFO.kiosk = !INFO.kiosk; bridge.setKiosk(INFO.kiosk); toast(INFO.kiosk ? "Desk mode is on." : "Desk mode is off. Home and recent apps work again."); } });
      R.push({ label: "Owner PIN", value: bridge.pref("ownerPin", null) ? "Set" : "Not set", note: "protects these phone settings", act: () => this.setPin() });
      R.push({ label: "Wi-Fi", value: "Open Android settings", note: INFO.kiosk ? "turn desk mode off first" : "", act: async () => { if (INFO.kiosk) return toast("Turn desk mode off first, then come back."); if (await this.ownerGate()) bridge.androidSettings("wifi"); } });
      R.push({ label: "Give the phone back", value: "Remove desk mode for good", note: "the desk stays as a normal app", act: () => this.release() });
    } else {
      R.push({ label: "Desk mode", value: "Not set up", note: "see Help → For teachers and owners", act: () => { switchTo("help"); APPS.help.sel = HELP.findIndex((x) => x.id === "teachers"); APPS.help.reading = true; APPS.help.render(); } });
      R.push({ label: "Home screen", value: "Use the desk as home", note: "opens Android's home app setting", act: () => bridge.androidSettings("home") });
      R.push({ label: "Wi-Fi", value: "Open Android settings", act: () => bridge.androidSettings("wifi") });
    }
    R.push({ label: "Version", value: INFO.version, note: INFO.device + ", Android " + INFO.android });
    return R;
  },
  render() {
    this.rows = this.build();
    const pickable = this.rows.map((r, i) => (r.section ? -1 : i)).filter((i) => i >= 0);
    if (!pickable.includes(this.sel)) this.sel = pickable[0];
    const box = h("div", { class: "scroll", style: "flex:1;padding-bottom:1em" });
    this.rows.forEach((r, i) => {
      if (r.section) return box.append(h("div", { class: "section-title" }, r.section));
      box.append(h("div", { class: "form-row" + (i === this.sel ? " sel" : ""), onclick: () => { this.sel = i; this.render(); if (r.act) r.act(); } },
        h("span", { class: "label" }, r.label), h("span", { class: "value" }, r.value), r.note ? h("span", { class: "note" }, r.note) : null));
    });
    this.el.innerHTML = "";
    this.el.append(box);
    scrollIntoView(box.querySelector(".sel"));
    renderHints();
  },
  async setPin() {
    if (!(await this.ownerGate())) return;
    const pin = await modal.prompt("Owner PIN", "", "Type a new PIN, or leave it empty to remove the PIN.", { password: true, numeric: true });
    if (pin == null) return;
    bridge.setPref("ownerPin", pin.trim() ? pin.trim() : null);
    toast(pin.trim() ? "PIN set." : "PIN removed.");
    this.render();
  },
  async release() {
    if (!(await this.ownerGate())) return;
    const ok = await modal.confirm("Give the phone back to Android?",
      "Desk mode ends for good and the phone works like a normal Android phone again. The desk and everyone's files stay. To set up desk mode again later, the phone needs a factory reset.", "Give it back");
    if (!ok) return;
    const r = bridge.releasePhone();
    if (r.error) return toast(r.error);
    INFO.deviceOwner = false;
    INFO.kiosk = false;
    toast("Done. This is a normal Android phone again.");
    this.render();
  },
  key(e) {
    if (e.ctrlKey || e.altKey) return false;
    const pickable = this.rows.map((r, i) => (r.section ? -1 : i)).filter((i) => i >= 0);
    const at = pickable.indexOf(this.sel);
    if (e.key === "ArrowDown") { this.sel = pickable[clamp(at + 1, 0, pickable.length - 1)]; this.render(); return true; }
    if (e.key === "ArrowUp") { this.sel = pickable[clamp(at - 1, 0, pickable.length - 1)]; this.render(); return true; }
    const r = this.rows[this.sel];
    if (!r || !r.act) return false;
    if (e.key === "Enter") { r.act(1); this.render(); return true; }
    if (r.adjust && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { r.act(e.key === "ArrowRight" ? 1 : -1); this.render(); return true; }
    return false;
  },
  hints() { return [["↑↓", "Move"], ["Enter", "Change", () => this.key({ key: "Enter" })], ["←→", "Adjust"]]; },
};

// ---------------------------------------------------------------------------
// people (profiles)

function slugify(name) {
  const s = name.toLowerCase().normalize("NFKD").replace(/[^\w]+/g, "-").replace(/^-+|-+$/g, "") || "person";
  let slug = s, n = 2;
  while (S.profiles.some((p) => p.slug === slug)) slug = s + "-" + n++;
  return slug;
}

function makeHome(slug) {
  const hm = INFO.homes + "/" + slug;
  if (!bridge.exists(hm)) bridge.mkdir(hm);
  for (const d of ["lessons"]) if (!bridge.exists(hm + "/" + d)) bridge.mkdir(hm + "/" + d);
  const hello = bridge.read(INFO.prefix + "/share/oppc/welcome/hello.py");
  if (!hello.error && !bridge.exists(hm + "/hello.py")) bridge.write(hm + "/hello.py", hello.text);
}

async function addPerson(first) {
  let name = null;
  while (!name) {
    name = await modal.prompt(first ? "Hello." : "Add a person",
      "", first ? "This phone is now a computer. What should it call you?" : "What is their name? They get their own home folder.", { noCancel: first, ok: first ? "Start" : "Add" });
    if (name == null && !first) return null;
    name = (name || "").trim().slice(0, 32);
  }
  const p = { name, slug: slugify(name) };
  S.profiles.push(p);
  bridge.setPref("profiles", S.profiles);
  makeHome(p.slug);
  return p;
}

async function choosePerson() {
  const opts = S.profiles.map((p) => ({ label: p.name, value: p.slug, note: p.slug === S.current ? "now" : "" }));
  opts.push({ label: "Add a person...", value: "+" });
  const v = await modal.choose("Who is using this phone?", opts);
  if (!v) return;
  let slug = v;
  if (v === "+") {
    const p = await addPerson(false);
    if (!p) return;
    slug = p.slug;
  }
  if (slug === S.current) return;
  if (APPS.code.docs.some((d) => d.dirty)) {
    const ok = await modal.confirm("Some files are not saved.", "Switching person closes them without saving.", "Switch anyway");
    if (!ok) return;
  }
  setPerson(slug);
}

function setPerson(slug) {
  S.current = slug;
  bridge.setPref("current", slug);
  // close everything that belongs to the last person
  APPS.shell.tabsList.forEach((t) => { t.dispose(); t.host.remove(); });
  APPS.shell.tabsList = [];
  APPS.shell.cur = -1;
  APPS.code.docs = [];
  APPS.code.cur = -1;
  APPS.code.closeRun();
  APPS.files.cwd = null;
  APPS.learn.touched = false;
  updateStatus();
  switchTo("home");
}

// ---------------------------------------------------------------------------
// app switching, keys, hints

const APPS = { home: home_, files, code, shell, learn, help, settings };
const ORDER = ["home", "files", "code", "shell", "learn", "help", "settings"];
let current = null;

function switchTo(id, opts) {
  const app = APPS[id];
  if (!app) return;
  if (current && current !== id) {
    APPS[current].el.classList.remove("on");
  }
  current = id;
  app.el.classList.add("on");
  app.show(opts);
  renderTabs();
  renderHints();
  updateExtraKeys();
  setTimeout(() => {
    focusCurrent();
    if (id === "shell" || id === "code") Object.values(SESS).forEach((t) => t.resize());
  }, 0);
}

function focusCurrent() {
  if (modal.open) return;
  const app = APPS[current];
  if (app && app.focus) app.focus();
  else {
    const ae = document.activeElement;
    if (ae && ae.blur && ae !== document.body) ae.blur();
  }
}

function renderTabs() {
  const tabs = $("#tabs");
  tabs.innerHTML = "";
  ORDER.forEach((id, i) => tabs.append(h("button", { class: id === current ? "on" : "", onclick: () => switchTo(id) },
    h("span", { class: "k" }, String(i + 1)), h("span", { class: "label" }, APPS[id].label))));
}

function renderHints() {
  const el = $("#hints");
  if (!el || !current) return;
  el.innerHTML = "";
  const list = APPS[current].hints ? APPS[current].hints() : [];
  for (const [k, label, fn] of list) {
    el.append(h("button", { onclick: fn ? (e) => { e.preventDefault(); fn(); } : null }, h("b", null, k), label));
  }
}

function setSize(px) {
  px = clamp(Math.round(px), 10, 30);
  S.settings.size = px;
  saveSettings();
  applySize();
}
function applySize() {
  let px = S.settings.size;
  if (!px) {
    // default: about 44 columns on a phone held upright, more on wider screens
    const w = Math.min(window.innerWidth, window.innerHeight);
    px = w < 380 ? 13 : w < 520 ? 15 : 16;
  }
  document.documentElement.style.setProperty("--size", px + "px");
  APPS.shell.restyle();
  APPS.code.restyle();
  if (current === "settings") APPS.settings.render();
}
function setTheme(t) {
  S.settings.theme = t;
  saveSettings();
  document.body.className = "theme-" + t;
  APPS.shell.restyle();
  APPS.code.restyle();
}

document.addEventListener("keydown", (e) => {
  // dialogs first
  if (modal.open) {
    if (modal.open.key && modal.open.key(e)) { e.preventDefault(); return; }
    if (e.key === "Escape") { e.preventDefault(); modal.open.cancel(); }
    else if (e.key === "Enter" && modal.open.enter && !(document.activeElement && document.activeElement.tagName === "BUTTON")) { e.preventDefault(); modal.open.enter(); }
    return;
  }
  // app switching: F1..F7 or Alt+1..7
  const fn = /^F([1-7])$/.exec(e.key);
  const alt = e.altKey && !e.ctrlKey && /^[1-7]$/.test(e.key) ? e.key : null;
  if (fn || alt) {
    e.preventDefault();
    e.stopPropagation();
    switchTo(ORDER[Number(fn ? fn[1] : alt) - 1]);
    return;
  }
  // text size
  if (e.ctrlKey && !e.altKey && (e.key === "=" || e.key === "+" || e.key === "-")) {
    e.preventDefault();
    e.stopPropagation();
    setSize(fontPx() + (e.key === "-" ? -1 : 1));
    return;
  }
  const app = APPS[current];
  const inTerm = e.target && e.target.closest && e.target.closest(".xterm");
  const inEditor = e.target && e.target.closest && e.target.closest(".cm-editor");
  // Inside a terminal, only the app's own shortcuts (with Ctrl+Shift) are taken.
  if (inTerm && !(e.ctrlKey && (e.shiftKey || e.key === "j" || e.key === "PageUp" || e.key === "PageDown"))) {
    if (e.key === "Escape" && current === "code" && APPS.code.run && !APPS.code.run.running) { e.preventDefault(); APPS.code.closeRun(); }
    return;
  }
  if (inEditor && !e.ctrlKey && e.key !== "Escape") return;
  if (app && app.key && app.key(e)) {
    e.preventDefault();
    e.stopPropagation();
    return;
  }
  if (e.key === "Escape" && !inTerm) {
    if (!(app.back && app.back()) && current !== "home") switchTo("home");
    e.preventDefault();
  }
}, true);

window.OPPC_onBack = () => {
  if (modal.open) return modal.open.cancel();
  const app = APPS[current];
  if (app.back && app.back()) return;
  if (current !== "home") switchTo("home");
};
window.OPPC_onKeyboard = (hard) => {
  S.hardKeyboard = !!hard;
  updateExtraKeys();
};

// ---------------------------------------------------------------------------
// touch keys row (for phones with no keyboard plugged in)

const EXTRA_KEYS = [
  ["Esc", "\x1b", "Escape"], ["Tab", "\t", "Tab"], ["Ctrl", null, null], ["←", "\x1b[D", "ArrowLeft"], ["↓", "\x1b[B", "ArrowDown"],
  ["↑", "\x1b[A", "ArrowUp"], ["→", "\x1b[C", "ArrowRight"], ["/", "/", null], ["-", "-", null], ["|", "|", null],
];
function setCtrlSticky(on) {
  S.ctrlSticky = on;
  const b = $("#extra-keys button[data-ctrl]");
  if (b) b.classList.toggle("on", on);
}
function buildExtraKeys() {
  const row = $("#extra-keys");
  for (const [label, seq, key] of EXTRA_KEYS) {
    const b = h("button", { "data-ctrl": seq == null && key == null ? "1" : null }, label);
    b.addEventListener("mousedown", (e) => e.preventDefault()); // keep focus where it is
    b.addEventListener("click", () => pressExtra(label, seq, key));
    row.append(b);
  }
}
function activeTerm() {
  if (current === "shell") return APPS.shell.tabsList[APPS.shell.cur];
  if (current === "code" && APPS.code.run && APPS.code.run.focused) return APPS.code.run;
  return null;
}
function pressExtra(label, seq, key) {
  if (label === "Ctrl") return setCtrlSticky(!S.ctrlSticky);
  const t = activeTerm();
  if (t && t.running) {
    bridge.send(t.id, seq);
    t.focus();
    return;
  }
  if (current === "code" && APPS.code.cur >= 0 && key) {
    const v = APPS.code.view;
    const move = { ArrowLeft: "ArrowLeft", ArrowRight: "ArrowRight", ArrowUp: "ArrowUp", ArrowDown: "ArrowDown" }[key];
    if (move) {
      const sel = v.state.selection.main.head;
      const line = v.state.doc.lineAt(sel);
      let pos = sel;
      if (move === "ArrowLeft") pos = Math.max(0, sel - 1);
      else if (move === "ArrowRight") pos = Math.min(v.state.doc.length, sel + 1);
      else {
        const target = move === "ArrowUp" ? line.number - 1 : line.number + 1;
        if (target >= 1 && target <= v.state.doc.lines) {
          const tl = v.state.doc.line(target);
          pos = Math.min(tl.to, tl.from + (sel - line.from));
        }
      }
      v.dispatch({ selection: { anchor: pos }, scrollIntoView: true });
      v.focus();
      return;
    }
    if (key === "Tab") { v.dispatch(v.state.replaceSelection("    ")); v.focus(); return; }
  }
  if (seq && seq.length === 1 && current === "code" && APPS.code.cur >= 0) {
    const v = APPS.code.view;
    v.dispatch(v.state.replaceSelection(seq));
    v.focus();
    return;
  }
  if (key) document.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
}
function updateExtraKeys() {
  const mode = S.settings.extraKeys;
  const show = mode === "on" || (mode === "auto" && !S.hardKeyboard);
  $("#extra-keys").hidden = !show;
  setTimeout(() => Object.values(SESS).forEach((t) => t.resize()), 0);
}

// ---------------------------------------------------------------------------
// status line

function updateStatus() {
  const u = user();
  $("#st-user").textContent = u ? u.name : "";
  const st = bridge.status();
  const b = $("#st-batt");
  if (st.battery >= 0) {
    b.textContent = (st.charging ? "+" : "") + st.battery + "%";
    b.classList.toggle("low", st.battery <= 15 && !st.charging);
  }
  const d = new Date();
  $("#st-clock").textContent = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

// ---------------------------------------------------------------------------
// start

async function boot() {
  document.body.className = "theme-" + S.settings.theme;
  for (const id of ORDER) APPS[id].init($("#app-" + id));
  buildExtraKeys();
  applySize();
  updateStatus();
  setInterval(updateStatus, 20000);
  window.addEventListener("resize", () => {
    if (!S.settings.size) applySize();
    Object.values(SESS).forEach((t) => t.resize());
  });
  if (INFO.installError) toast("Setup problem: " + INFO.installError + "\nReinstalling the app usually fixes it.", 10000);

  if (!S.profiles.length || !user()) {
    switchTo("home");
    const p = S.profiles.length ? S.profiles[0] : await addPerson(true);
    setPerson(p.slug);
    if (S.profiles.length === 1) toast("Welcome, " + p.name + ". Your home folder is ready.", 3500);
  } else {
    switchTo("home");
  }
}

boot();
