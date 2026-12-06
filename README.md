# OPPC: One Phone Per Child

One Laptop Per Child, as software. OPPC Desk turns an old Android phone into a
small Linux computer for learning to code: plug in a keyboard, and the phone
runs a keyboard-driven text desktop with a real shell, Python 3.13, a code
editor, a file manager and lessons that start from nothing.

![The desk's home screen](docs/screenshots/home.png)

## What is in it

- **Home**: where you are and what to do next.
- **Files**: your home folder, with a Trash, so deleting is not forever.
- **Code**: a Python editor (CodeMirror). Ctrl+R runs the program in a pane
  underneath, where it can ask questions with `input()`.
- **Shell**: the phone's own Linux shell on a real terminal (xterm.js), with
  `python3`, `edit`, `run`, `files`, `tree`, `about` and `help` added.
- **Learn**: twelve lessons, coding first; the shell and folders come in when
  a program needs them. Each lesson checks the learner's own program.
- **Help** and **Setup**: keys, plain-language guides, text size, colors,
  several learners on one phone, and the owner's controls.

Every action has a key, the bottom line always shows the keys that work right
now, and every key on it can also be tapped. Python errors get a short plain
note underneath: what happened, and what to try.

![Running a program](docs/screenshots/code-run.png)

## Desk mode

After a factory reset, one `adb` command makes the desk the phone's *device
owner*. The phone then boots into the desk and stays there, a phone that has
become a computer. The owner can switch desk mode off, protect it with a PIN,
or give the phone back to ordinary Android. Steps: [docs/SETUP.md](docs/SETUP.md).

## Status

Version 0.1.0, built for 64-bit ARM phones with Android 7 or newer
(Pixel 1 and later). Not yet tested on hardware. English only.

## How it works

```
app/                     the Android app (no Gradle; see build.sh)
  src/org/oppc/desk/     MainActivity hosts a WebView and bridges it to files
                         and terminals; Userland lays out the Linux tree;
                         Session runs one program on a pseudo-terminal;
                         AdminReceiver is the device-owner hook
  assets/ui/             the desk (built from ui-src/)
  assets/runtime/usr/    shell start-up file, desk commands, Python helpers
native/
  ptybridge.c            gives each terminal a real pty, over plain pipes
  build-native.sh        builds ptybridge and a static CPython 3.13
                         (with curses and zlib) for arm64, using Zig + musl
ui-src/desk/             the desk's JavaScript: apps, lessons, help
tools/takeover.sh        installs the app and makes it device owner
```

The phone's Android stays underneath and keeps running the hardware. On first
start the app builds a small Linux tree in its private storage:
`files/usr` (commands and the Python standard library) and `files/home/NAME`
(one home folder per learner). Programs run as ordinary Android processes:
the phone's own `/system/bin/sh` and toybox, plus a static Python that ships
inside the APK as a "native library", which is how Android allows an app to
run its own programs on every version.

The app targets Android 9's rules (target SDK 28), like Termux, so scripts in
the app's own folders can still run on newer Android.

## Building

On Ubuntu or Debian:

```sh
sudo apt install aapt android-sdk-platform-23 dalvik-exchange apksigner zipalign default-jdk
native/build-native.sh        # Python + pty helper (needs python3.13 and git; ~10 min)
(cd ui-src && npm install && npm run build)   # only if you changed the desk
./build.sh                    # -> dist/oppc-desk.apk
```

`build.sh` signs with a development key it makes in `.keys/`. Set
`OPPC_KEYSTORE` and `OPPC_KEYPASS` to sign with your own.

## License

MIT. See [LICENSE](LICENSE). Bundled: CPython (PSF license), ncurses (MIT-style),
zlib (zlib license), xterm.js and CodeMirror (MIT), Cousine font (Apache 2.0).
