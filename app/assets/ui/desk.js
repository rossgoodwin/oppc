(() => {
  // desk/bridge.js
  var real = typeof window.OPPC !== "undefined";
  function parse(s) {
    try {
      return JSON.parse(s);
    } catch (e) {
      return { error: String(e) };
    }
  }
  function makeMock() {
    const now = Date.now();
    const H = "/data/user/0/org.oppc.desk/files/home/ama";
    const fs = /* @__PURE__ */ new Map([
      ["/data/user/0/org.oppc.desk/files", { dir: true }],
      ["/data/user/0/org.oppc.desk/files/home", { dir: true }],
      [H, { dir: true }],
      [H + "/projects", { dir: true }],
      [H + "/lessons", { dir: true }],
      [H + "/hello.py", { text: '# This is a Python program.\n\nname = input("What is your name? ")\nprint("Hello, " + name + "!")\nprint("This phone is now your computer.")\n' }],
      [H + "/projects/guess.py", { text: 'import random\n\nsecret = random.randint(1, 100)\ntries = 0\n\nwhile True:\n    guess = int(input("Guess a number from 1 to 100: "))\n    tries = tries + 1\n    if guess < secret:\n        print("Too small.")\n    elif guess > secret:\n        print("Too big.")\n    else:\n        print("Yes! You got it in", tries, "tries.")\n        break\n' }],
      [H + "/projects/stars.py", { text: 'for row in range(1, 6):\n    print("*" * row)\n' }],
      [H + "/notes.txt", { text: "Things to make:\n- a quiz about my town\n- a game with a dragon\n" }]
    ]);
    const prefs = /* @__PURE__ */ new Map();
    const sessions = /* @__PURE__ */ new Map();
    const write = (id, s) => {
      const b64 = btoa(unescape(encodeURIComponent(s)));
      setTimeout(() => window.OPPC_onData && window.OPPC_onData(id, b64), 5);
    };
    return {
      info: () => JSON.stringify({
        version: "0.1.0 (browser preview)",
        android: "10",
        sdk: 29,
        device: "Google Pixel",
        files: "/data/user/0/org.oppc.desk/files",
        prefix: "/data/user/0/org.oppc.desk/files/usr",
        homes: "/data/user/0/org.oppc.desk/files/home",
        python: "/python3",
        deviceOwner: false,
        kiosk: false,
        hardKeyboard: true,
        installError: null,
        mock: true
      }),
      status: () => JSON.stringify({ battery: 76, charging: false, freeMB: 18432 }),
      prefGet: (k) => prefs.has(k) ? prefs.get(k) : localStorage.getItem("oppc." + k),
      prefSet: (k, v) => {
        prefs.set(k, v);
        try {
          localStorage.setItem("oppc." + k, v);
        } catch (e) {
        }
      },
      listDir: (p) => {
        const kids = [];
        for (const [k, v] of fs) {
          if (k.startsWith(p + "/") && !k.slice(p.length + 1).includes("/"))
            kids.push({ name: k.slice(p.length + 1), dir: !!v.dir, size: v.text ? v.text.length : 0, mtime: now - kids.length * 36e5 });
        }
        kids.sort((a, b) => a.dir === b.dir ? a.name.localeCompare(b.name) : a.dir ? -1 : 1);
        return JSON.stringify({ entries: kids });
      },
      readFile: (p) => fs.has(p) ? JSON.stringify({ text: fs.get(p).text || "" }) : JSON.stringify({ error: "No such file" }),
      writeFile: (p, t) => {
        fs.set(p, { text: t });
        return "{}";
      },
      mkdir: (p) => {
        fs.set(p, { dir: true });
        return "{}";
      },
      rename: (a, b) => {
        for (const [k, v] of [...fs]) if (k === a || k.startsWith(a + "/")) {
          fs.delete(k);
          fs.set(b + k.slice(a.length), v);
        }
        return "{}";
      },
      copy: (a, b) => {
        for (const [k, v] of [...fs]) if (k === a || k.startsWith(a + "/")) fs.set(b + k.slice(a.length), { ...v });
        return "{}";
      },
      removeForever: (p) => {
        for (const k of [...fs.keys()]) if (k === p || k.startsWith(p + "/")) fs.delete(k);
        return "{}";
      },
      exists: (p) => fs.has(p),
      startSession: (id, argv, cwd) => {
        const a = JSON.parse(argv);
        sessions.set(id, { line: "" });
        if (a.some((x) => /\/bin\/run$/.test(x))) {
          write(id, "\x1B[38;5;245m-- running hello.py --\x1B[0m\r\nWhat is your name? ");
        } else {
          write(id, "\x1B[38;5;245mType \x1B[0mhelp\x1B[38;5;245m to see what you can do here.\x1B[0m\r\n\x1B[38;5;179mama\x1B[0m \x1B[38;5;110m~\x1B[0m $ ");
        }
        return "{}";
      },
      write: (id, d) => {
        const s = sessions.get(id);
        if (!s) return;
        for (const ch of d) {
          if (ch === "\r") {
            const line = s.line;
            s.line = "";
            let out = "\r\n";
            if (line === "ls") out += "\x1B[38;5;110mlessons\x1B[0m  \x1B[38;5;110mprojects\x1B[0m  hello.py  notes.txt\r\n";
            else if (line.trim()) out += `(browser preview: the real shell runs on the phone)\r
`;
            write(id, out + "\x1B[38;5;179mama\x1B[0m \x1B[38;5;110m~\x1B[0m $ ");
          } else if (ch === "\x7F") {
            if (s.line) {
              s.line = s.line.slice(0, -1);
              write(id, "\b \b");
            }
          } else {
            s.line += ch;
            write(id, ch);
          }
        }
      },
      resize: () => {
      },
      signal: () => {
      },
      close: (id) => sessions.delete(id),
      runCheck: (cb, file, input) => setTimeout(() => window.OPPC_onCheck(cb, { output: "Hi Amara\n", code: 0, timedOut: false }), 300),
      setKiosk: () => {
      },
      setFullscreen: () => {
      },
      releasePhone: () => "{}",
      openAndroidSettings: () => {
      },
      showSoftKeyboard: () => {
      }
    };
  }
  var raw = real ? window.OPPC : makeMock();
  var bridge = {
    mock: !real,
    info: () => parse(raw.info()),
    status: () => parse(raw.status()),
    pref(key, fallback) {
      const v = raw.prefGet(key);
      if (v == null) return fallback;
      try {
        return JSON.parse(v);
      } catch (e) {
        return fallback;
      }
    },
    setPref: (key, value) => raw.prefSet(key, value === void 0 ? null : JSON.stringify(value)),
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
    showKeyboard: () => raw.showSoftKeyboard()
  };

  // desk/lessons.js
  var LESSONS = [
    {
      id: "hello",
      title: "Make the computer talk",
      file: "lessons/01_hello.py",
      starter: 'print("Hello!")\n',
      body: `
A program is a list of instructions. The computer follows them from the top down, one line at a time.

*print* tells the computer to show something on the screen. The words go inside quotes, and the quotes go inside the brackets:

    print("Hello!")

Press *Ctrl+R* in the editor to run the program. A box opens underneath and shows what it printed.`,
      goal: "Change the program so it prints your own name, then add a second print line with anything you like.",
      checks: [{ run: "", minLines: 2, lacks: ["Error"] }],
      hint: "Each print goes on its own line. Keep the quotes around the words."
    },
    {
      id: "numbers",
      title: "Numbers and math",
      file: "lessons/02_numbers.py",
      starter: "print(2 + 3)\nprint(10 * 4)\n",
      body: `
Python does math. Numbers do not need quotes.

    print(2 + 3)     # adds: 5
    print(10 * 4)    # multiplies: 40
    print(20 / 4)    # divides: 5.0
    print(7 - 9)     # subtracts: -2

Everything after a *#* is a note for people. Python skips it.

Quotes change everything: \`print("2 + 3")\` shows the text *2 + 3*, because it is words, not math.`,
      goal: "Make the program work out how many seconds there are in one day (60 seconds, 60 minutes, 24 hours) and print the answer.",
      checks: [{ run: "", has: ["86400"] }],
      hint: "You can multiply more than two numbers at once: 60 * 60 * 24."
    },
    {
      id: "variables",
      title: "Giving things names",
      file: "lessons/03_names.py",
      starter: 'city = "Accra"\nprint("I live in " + city)\n',
      body: `
A *variable* is a name that holds a value, like a labeled box.

    city = "Accra"
    people = 2500000

The = sign means "put this value in the box with this name." After that, the name stands for the value:

    print("I live in " + city)

The + sign joins pieces of text. To join text and a number, turn the number into text first with *str*:

    print("People: " + str(people))`,
      goal: "Make a variable called age with a number in it, and print a sentence that uses it, like: I am 12 years old.",
      checks: [{ source: ["age"] }, { run: "", has: ["old"], lacks: ["Error"] }],
      hint: 'print("I am " + str(age) + " years old")'
    },
    {
      id: "input",
      title: "Asking questions",
      file: "lessons/04_ask.py",
      starter: 'name = input("What is your name? ")\nprint("Nice to meet you, " + name)\n',
      body: `
*input* asks a question and waits. Whatever the person types goes into a variable:

    name = input("What is your name? ")

Run it, type an answer, and press Enter.

Everything from input arrives as text, even digits. To do math with it, turn it into a number with *int*:

    age = int(input("How old are you? "))
    print(age + 1)`,
      goal: "Ask for a name and a favorite food, then print one sentence that uses both.",
      checks: [{ run: "Amara\nmangoes\n", has: ["Amara", "mangoes"] }],
      hint: "Use input twice, with two different variables."
    },
    {
      id: "choices",
      title: "Making choices",
      file: "lessons/05_choose.py",
      starter: 'n = int(input("Pick a number: "))\n\nif n > 10:\n    print("big")\nelse:\n    print("small")\n',
      body: `
*if* lets a program choose. The lines pushed in underneath only run when the test is true:

    if n > 10:
        print("big")
    else:
        print("small")

The colon *:* at the end of the if line matters, and so do the four spaces at the start of the lines inside. That is how Python knows which lines belong to the if.

Tests you can use: \`>\` bigger, \`<\` smaller, \`==\` the same as, \`!=\` not the same as.

*elif* adds more choices in between:

    if n > 100:
        print("huge")
    elif n > 10:
        print("big")
    else:
        print("small")`,
      goal: 'Ask for a number. Print "huge" for numbers over 100, "big" for over 10, and "small" for the rest.',
      checks: [
        { run: "500\n", has: ["huge"] },
        { run: "50\n", has: ["big"], lacks: ["huge"] },
        { run: "3\n", has: ["small"] }
      ],
      hint: "Put the biggest test first. Python stops at the first one that is true."
    },
    {
      id: "loops",
      title: "Doing things again",
      file: "lessons/06_loops.py",
      starter: "for i in range(5):\n    print(i)\n",
      body: `
A *loop* repeats lines. This prints 0, 1, 2, 3, 4:

    for i in range(5):
        print(i)

*range(5)* counts five numbers, starting at 0. *range(1, 11)* counts from 1 up to 10: it stops just before the second number.

Each time around the loop, *i* holds the next number.`,
      goal: "Print the 7 times table, from 7 x 1 = 7 down to 7 x 10 = 70.",
      checks: [{ run: "", has: ["7", "70"], minLines: 10 }],
      hint: 'for i in range(1, 11):\n    print("7 x " + str(i) + " = " + str(7 * i))'
    },
    {
      id: "lists",
      title: "Lists of things",
      file: "lessons/07_lists.py",
      starter: 'animals = ["goat", "lion", "parrot"]\n\nfor animal in animals:\n    print(animal)\n',
      body: `
A *list* holds many values in order, inside square brackets:

    animals = ["goat", "lion", "parrot"]

A for loop can walk through a list, one thing at a time.

Positions count from 0: \`animals[0]\` is "goat". \`len(animals)\` tells you how many there are. \`animals.append("zebra")\` adds one to the end.`,
      goal: "Make a list of at least four things you like. Print each one, then print how many there are.",
      checks: [{ run: "", minLines: 5 }, { source: ["[", "for", "len("] }],
      hint: "print(len(things)) goes after the loop, not inside it (no spaces in front)."
    },
    {
      id: "functions",
      title: "Making your own commands",
      file: "lessons/08_functions.py",
      starter: 'def greet(name):\n    print("Hello, " + name + "!")\n\ngreet("Kofi")\ngreet("Lina")\n',
      body: `
A *function* is a command you make yourself. *def* gives a name to some lines so you can use them again:

    def greet(name):
        print("Hello, " + name + "!")

    greet("Kofi")

*name* is a *parameter*: a variable that gets its value each time the function is used.

A function can also hand back an answer with *return*:

    def double(n):
        return n * 2

    print(double(21))   # 42`,
      goal: "Write a function called area that takes width and height and returns width times height. Print area(6, 7).",
      checks: [{ source: ["def area", "return"] }, { run: "", has: ["42"] }],
      hint: "def area(width, height):\n    return width * height"
    },
    {
      id: "shell",
      title: "Folders, and the shell",
      shell: true,
      body: `
Your programs live in *files*, and files live in *folders*. The *shell* is a way to move around folders and give the computer commands by typing. It is the oldest way to use a computer, and still one of the most powerful.

Open the Shell (*F4*) and try these, pressing Enter after each:

    pwd
    ls
    ls lessons

*pwd* shows where you are. *ls* lists what is there. Your home folder has a short name: *~*.

Now make a folder for your own projects and go into it:

    mkdir projects
    cd projects
    pwd

*cd ..* goes back out. *cd* alone takes you home.`,
      goal: "Use the shell to make a folder called projects in your home folder.",
      checks: [{ exists: "projects" }],
      hint: "Type mkdir projects and press Enter. If it says the folder exists already, you are done."
    },
    {
      id: "run-from-shell",
      title: "Run a program from the shell",
      shell: true,
      body: `
Programs do not need the editor. The shell can make, open and run them.

In the Shell, go to your projects folder and open a new file:

    cd ~/projects
    edit poem.py

*edit* opens the file in the code editor. Write a few print lines, save with *Ctrl+S*, then go back to the Shell (*F4*) and run it:

    python3 poem.py

Or use *run poem.py*, which also tells you when the program ends. Press the up arrow to bring back a command you typed before.`,
      goal: "Make poem.py in your projects folder and run it from the shell.",
      checks: [{ exists: "projects/poem.py" }, { source: ["print"], file: "projects/poem.py" }],
      hint: "The file has to be saved (Ctrl+S) inside ~/projects."
    },
    {
      id: "game",
      title: "A real game",
      file: "projects/guess.py",
      starter: 'import random\n\nsecret = random.randint(1, 100)\n\nwhile True:\n    guess = int(input("Guess my number (1 to 100): "))\n    if guess == secret:\n        print("You got it!")\n        break\n    # Tell the player if the guess is too small or too big here.\n',
      body: `
*import random* brings in Python's dice. \`random.randint(1, 100)\` picks a number from 1 to 100.

*while True:* repeats forever, until *break* jumps out of the loop.

This game works, but it is mean: it never gives a clue. Add two more choices inside the loop so the player hears "Too small" or "Too big".

When it works, make it yours: count the guesses, or let the player choose how big the number can be.`,
      goal: 'Add clues: print "Too small" and "Too big" when the guess is wrong.',
      checks: [{ source: ["Too small", "Too big", "while"] }],
      hint: "Use elif guess < secret: and else:, inside the while loop (four spaces in), after the if."
    },
    {
      id: "art",
      title: "Pictures made of text",
      file: "projects/art.py",
      starter: 'for row in range(1, 6):\n    print("*" * row)\n',
      body: `
Text times a number repeats it: \`"ab" * 3\` is \`"ababab"\`. With a loop, that draws shapes:

    for row in range(1, 6):
        print("*" * row)

draws a triangle, five lines tall. Spaces are characters too, so this centers it:

    for row in range(1, 6):
        print(" " * (5 - row) + "*" * (2 * row - 1))

Try other characters: #, @, or letters.`,
      goal: "Draw a shape at least 8 lines tall. A tree, a house, a mountain: your choice.",
      checks: [{ run: "", minLines: 8 }],
      hint: "Use range(1, 9) or more for 8 rows."
    }
  ];
  function renderBody(src) {
    const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const inline = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*([^*\n]+)\*/g, "<b>$1</b>");
    const out = [];
    const lines = src.replace(/^\n+|\n+$/g, "").split("\n");
    let para = [], code2 = [];
    const flushPara = () => {
      if (para.length) out.push("<p>" + inline(para.join(" ")) + "</p>");
      para = [];
    };
    const flushCode = () => {
      if (code2.length) out.push("<pre>" + esc(code2.join("\n").replace(/\n+$/, "")) + "</pre>");
      code2 = [];
    };
    for (const line of lines) {
      if (line.startsWith("    ")) {
        flushPara();
        code2.push(line.slice(4));
      } else if (!line.trim()) {
        if (code2.length) code2.push("");
        else flushPara();
      } else {
        flushCode();
        para.push(line.trim());
      }
    }
    flushPara();
    flushCode();
    return out.join("\n");
  }

  // desk/helpdocs.js
  var HELP = [
    {
      id: "start",
      title: "Start here",
      body: `
This phone is now a small computer. It has the same kinds of parts as a big one:

*Files* keeps your work. *Code* is where you write programs. *Shell* is where you type commands. *Learn* has lessons that start from nothing.

Move between them with the keys *F1* to *F7*, or *Alt+1* to *Alt+7*, or by tapping their names at the top.

The bottom line of the screen always shows the keys that work right now. You can tap those too.`
    },
    {
      id: "keys",
      title: "Keys",
      body: `
*Everywhere*

    F1 ... F7      switch apps (or Alt+1 ... Alt+7)
    Ctrl+=  Ctrl+- make text bigger or smaller
    Esc            go back, close a box

*In lists* (Files, Learn, Help, Home)

    Up / Down      move
    Enter          open
    Backspace      go up a folder

*In the code editor*

    Ctrl+S         save
    Ctrl+R         run the program
    Ctrl+N         new file
    Ctrl+W         close the file
    Ctrl+Z         undo         Ctrl+Y  redo
    Ctrl+F         find
    Ctrl+/         turn a line into a note (#) or back
    Tab            push lines in   Shift+Tab  pull them out

*In the shell*

    Ctrl+C         stop a running program
    Up             bring back the last command
    Tab            finish a file name

No keyboard? The row of keys above the bottom line gives you Esc, Tab, Ctrl and the arrows.`
    },
    {
      id: "files",
      title: "Files and folders",
      body: `
Everything you make is a *file*. Files have names, like \`game.py\`. The part after the dot tells you the kind: *.py* is Python, *.txt* is plain text.

*Folders* hold files and other folders. Your *home folder* holds all of your work. Its short name is *~*.

A *path* says where something is, folder by folder:

    ~/projects/game.py

In Files: *N* makes a file, *F* makes a folder, *R* renames, *C* copies, *D* deletes. Deleted things go to the *Trash* folder first, so you can get them back.`
    },
    {
      id: "shell",
      title: "The shell",
      body: `
The shell waits for a command, runs it, and waits again. The line that ends in *$* is the *prompt*: it shows your name and the folder you are in.

    pwd          where am I?
    ls           what is here?
    cd NAME      go into a folder
    cd ..        go back out
    mkdir NAME   make a folder
    edit NAME    open a file in the editor
    run NAME.py  run a program
    cat NAME     print a file
    cp A B       copy        mv A B   move or rename
    rm NAME      delete (no Trash here: it is gone)
    python3      talk to Python
    help         more commands

This shell is a real Linux shell. Android, the system on this phone, is built on Linux, the same system that runs most of the world's servers. What you learn here works on them too.`
    },
    {
      id: "errors",
      title: "When something goes wrong",
      body: `
Errors are normal. Every programmer sees them all day. An error does not break the computer; it is Python telling you what confused it.

Read an error from the *bottom up*. The last line names the kind of error and says what went wrong. The line above it shows the line of your program where it happened.

This computer adds a short note under each error, *What happened* and *What to try*, in plain words.

Common ones:

*SyntaxError*: something is missing, often a ) or a " or a :.
*IndentationError*: the spaces at the start of lines do not line up.
*NameError*: a name is spelled differently from where you made it.
*TypeError*: text and a number got mixed. Use str() or int().`
    },
    {
      id: "python",
      title: "Python quick sheet",
      body: `
    print("text")             show something
    x = 5                     put a value in a variable
    name = input("Name? ")    ask a question (gives text)
    n = int(input("Age? "))   ask for a whole number

    if x > 3:                 choose
        print("big")
    elif x == 3:
        print("three")
    else:
        print("small")

    for i in range(10):       repeat 10 times (0 to 9)
        print(i)

    while x > 0:              repeat while true
        x = x - 1

    things = ["a", "b"]       a list
    things.append("c")        add to it
    len(things)               how many

    def add(a, b):            make a function
        return a + b

    import random
    random.randint(1, 6)      roll a die`
    },
    {
      id: "teachers",
      title: "For teachers and owners",
      body: `
*Desk mode.* After a factory reset, this app can take over the phone as its *device owner*. The phone then starts straight into the desk, and the home and recent-apps buttons stay inside it. The steps are in the project's docs/SETUP.md.

*Leaving desk mode.* Settings (*F7*) has a section for the phone's owner. If you set an owner PIN, those settings ask for it. Without a PIN, anyone can switch desk mode off, which suits a phone that belongs to the learner.

*Giving the phone back to Android.* Settings, then *Give the phone back to Android*, removes the device-owner role. The desk stays installed as an ordinary app, and the learners' files stay where they are.

*Several learners on one phone.* Each person gets their own home folder. Switch person in Settings.

*Where files live.* Inside the app's private storage: files/home/NAME. Uninstalling the app deletes them, so copy work off the phone first.

*Offline.* Nothing here needs the internet.`
    }
  ];

  // desk/desk.js
  var V = window.Vendor;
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
  var $ = (sel, root = document) => root.querySelector(sel);
  var basename = (p) => p.replace(/\/+$/, "").split("/").pop();
  var dirname = (p) => p.replace(/\/+$/, "").split("/").slice(0, -1).join("/") || "/";
  var join = (a, b) => b.startsWith("/") ? b : a.replace(/\/+$/, "") + "/" + b;
  var clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  function humanSize(n) {
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + " KB";
    return (n / 1024 / 1024).toFixed(1) + " MB";
  }
  function humanDate(ms) {
    const d = new Date(ms), now = /* @__PURE__ */ new Date();
    const pad = (x) => String(x).padStart(2, "0");
    if (d.toDateString() === now.toDateString()) return "today " + pad(d.getHours()) + ":" + pad(d.getMinutes());
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  var TEXT_EXT = /\.(py|txt|md|sh|json|csv|html?|css|js|c|h|cfg|ini|toml|ya?ml|log|xml|rc|shellrc)$/i;
  function isText(name) {
    return TEXT_EXT.test(name) || !name.includes(".") || name.startsWith(".");
  }
  var toastTimer;
  function toast(msg, ms = 2600) {
    const t = $("#toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.hidden = true, ms);
  }
  window.toast = toast;
  var modal = {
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
        const b = h(
          "div",
          { class: "btns" },
          h("button", { class: "btn", onclick: () => close(false) }, no),
          h("button", { class: "btn primary", onclick: () => close(true) }, yes)
        );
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
          value,
          autocomplete: "off",
          autocapitalize: "off",
          spellcheck: "false",
          type: opts.password ? "password" : "text",
          inputmode: opts.numeric ? "numeric" : null
        });
        box.append(input);
        box.append(h(
          "div",
          { class: "btns" },
          opts.noCancel ? null : h("button", { class: "btn", onclick: () => close(null) }, "Cancel"),
          h("button", { class: "btn primary", onclick: () => close(input.value) }, opts.ok || "OK")
        ));
        setTimeout(() => {
          input.focus();
          const dot = value.lastIndexOf(".");
          input.setSelectionRange(0, opts.selectAll || dot <= 0 ? value.length : dot);
        }, 0);
        return { enter: () => close(input.value), cancel: () => opts.noCancel ? null : close(null) };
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
          options.forEach((o, i) => ul.append(h(
            "li",
            { class: i === sel ? "sel" : "", onclick: () => close(o.value) },
            h("span", { class: "grow" }, o.label),
            o.note ? h("span", { class: "dim" }, o.note) : null
          )));
        };
        draw();
        box.append(ul, h("div", { class: "btns" }, h("button", { class: "btn", onclick: () => close(null) }, "Cancel")));
        return {
          enter: () => close(options[sel].value),
          cancel: () => close(null),
          key: (e) => {
            if (e.key === "ArrowDown") {
              sel = (sel + 1) % options.length;
              draw();
              return true;
            }
            if (e.key === "ArrowUp") {
              sel = (sel - 1 + options.length) % options.length;
              draw();
              return true;
            }
            return false;
          }
        };
      });
    }
  };
  var INFO = bridge.info();
  var S = {
    settings: Object.assign({ size: 0, theme: "chalk", explain: true, extraKeys: "auto", fullscreen: true }, bridge.pref("settings", {})),
    profiles: bridge.pref("profiles", []),
    current: bridge.pref("current", null),
    hardKeyboard: !!INFO.hardKeyboard,
    ctrlSticky: false
  };
  var progressKey = () => "progress." + (S.current || "anon");
  var recentKey = () => "recent." + (S.current || "anon");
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
  var SESS = {};
  var sessCounter = 0;
  var PALETTES = {
    chalk: [
      "#2c323c",
      "#e47d74",
      "#91cb8c",
      "#e8c46a",
      "#82b4dc",
      "#c39ad9",
      "#7ccbc6",
      "#d9dce1",
      "#5c6570",
      "#f09a92",
      "#acdca7",
      "#f2d58d",
      "#a5cbea",
      "#d6b6e6",
      "#9edcd7",
      "#ffffff"
    ],
    paper: [
      "#2a2622",
      "#ae3a2d",
      "#3d7a37",
      "#94650a",
      "#2c6491",
      "#7a4796",
      "#2a7a74",
      "#d3ccbf",
      "#81796e",
      "#c9503f",
      "#4f9447",
      "#b07d14",
      "#3b7cb0",
      "#9259b0",
      "#36948c",
      "#f5f2eb"
    ],
    night: [
      "#000000",
      "#ff6b6b",
      "#6dff8a",
      "#ffd400",
      "#6cc4ff",
      "#e3a6ff",
      "#5ff2ec",
      "#ffffff",
      "#808080",
      "#ff8f8f",
      "#9affaf",
      "#ffe566",
      "#9ad7ff",
      "#efc6ff",
      "#9ffaf6",
      "#ffffff"
    ]
  };
  var PAL_NAMES = [
    "black",
    "red",
    "green",
    "yellow",
    "blue",
    "magenta",
    "cyan",
    "white",
    "brightBlack",
    "brightRed",
    "brightGreen",
    "brightYellow",
    "brightBlue",
    "brightMagenta",
    "brightCyan",
    "brightWhite"
  ];
  function termTheme() {
    const cs = getComputedStyle(document.body);
    const v = (n) => cs.getPropertyValue(n).trim();
    const t = { background: v("--bg"), foreground: v("--text"), cursor: v("--cursor"), cursorAccent: v("--bg"), selectionBackground: v("--sel") };
    PALETTES[S.settings.theme].forEach((c, i) => t[PAL_NAMES[i]] = c);
    return t;
  }
  function fontPx() {
    return parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--size")) || 15;
  }
  var Term = class {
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
        scrollback: 3e3,
        theme: termTheme(),
        allowProposedApi: true,
        macOptionIsMeta: true,
        convertEol: false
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
          else if (d === " ") d = "\0";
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
        this.term.write("\r\n\x1B[31mCould not start: " + res.error + "\x1B[0m\r\n");
        return;
      }
      this.running = true;
      this.started = true;
    }
    resize() {
      if (!this.host.offsetWidth || !this.host.offsetHeight) return;
      try {
        this.fit.fit();
      } catch (e) {
      }
    }
    exited(code2) {
      this.running = false;
      if (this.onExit) this.onExit(code2);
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
  };
  window.OPPC_onData = (id, b64) => {
    const t = SESS[id];
    if (!t) return;
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    t.term.write(bytes);
  };
  window.OPPC_onExit = (id, code2) => {
    const t = SESS[id];
    if (t) t.exited(code2);
  };
  var CHECKS = {};
  window.OPPC_onCheck = (cb, res) => {
    const f = CHECKS[cb];
    delete CHECKS[cb];
    if (f) f(res);
  };
  function runCheck(file, input) {
    return new Promise((resolve) => {
      const cb = "c" + Math.random().toString(36).slice(2);
      CHECKS[cb] = resolve;
      bridge.runCheck(cb, file, input, 8e3, sessionEnv());
    });
  }
  function handleOsc(verb, arg, from) {
    if (verb === "edit") {
      switchTo("code");
      APPS.code.open(arg);
    } else if (verb === "files") {
      switchTo("files");
      APPS.files.go(arg);
    } else if (verb === "learn") switchTo("learn");
    else if (verb === "cwd" && from) from.cwd = arg;
  }
  function listKeys(e, sel, count, page = 10) {
    switch (e.key) {
      case "ArrowDown":
        return clamp(sel + 1, 0, count - 1);
      case "ArrowUp":
        return clamp(sel - 1, 0, count - 1);
      case "PageDown":
        return clamp(sel + page, 0, count - 1);
      case "PageUp":
        return clamp(sel - page, 0, count - 1);
      case "Home":
        return 0;
      case "End":
        return count - 1;
    }
    return null;
  }
  function scrollIntoView(el) {
    if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
  }
  var home_ = {
    id: "home",
    label: "Home",
    sel: 0,
    items: [],
    el: null,
    init(el) {
      this.el = el;
    },
    show() {
      this.render();
    },
    render() {
      const u = user();
      const hr = (/* @__PURE__ */ new Date()).getHours();
      const greet = hr < 5 ? "Still up" : hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
      const prog = bridge.pref(progressKey(), {});
      const done = LESSONS.filter((l) => prog[l.id]).length;
      const next = LESSONS.find((l) => !prog[l.id]);
      const recent = bridge.pref(recentKey(), []).filter((p) => bridge.exists(p)).slice(0, 5);
      this.items = [];
      if (next) this.items.push({ k: "C", label: (done ? "Continue: " : "Start: ") + next.title, note: "lesson " + (LESSONS.indexOf(next) + 1), fn: () => {
        switchTo("learn");
        APPS.learn.openLesson(LESSONS.indexOf(next));
      } });
      this.items.push({ k: "N", label: "Write a new program", fn: () => {
        switchTo("code");
        APPS.code.newFile();
      } });
      this.items.push({ k: "F", label: "Your files", note: "~", fn: () => switchTo("files") });
      this.items.push({ k: "S", label: "The shell", note: "type commands", fn: () => switchTo("shell") });
      this.items.push({ k: "L", label: "Lessons", note: done + " of " + LESSONS.length + " done", fn: () => switchTo("learn") });
      this.items.push({ k: "H", label: "Help", fn: () => switchTo("help") });
      recent.forEach((p, i) => this.items.push({ k: String(i + 1), label: basename(p), note: prettyPath(dirname(p)), recent: true, fn: () => {
        switchTo("code");
        APPS.code.open(p);
      } }));
      this.sel = clamp(this.sel, 0, this.items.length - 1);
      const tips = [
        "Every key that works right now is on the bottom line. You can tap them too.",
        "In the shell, press Tab to finish a file name, and the up arrow to bring back a command.",
        "Errors are normal. Read them from the bottom up.",
        "Ctrl+= makes the text bigger. Ctrl+- makes it smaller.",
        "Type about in the shell to see what is inside this phone.",
        "Python counts from 0. The first thing in a list is thing[0].",
        "Save often: Ctrl+S."
      ];
      const tip = tips[(/* @__PURE__ */ new Date()).getDate() % tips.length];
      const ul = h("ul", { class: "list menu" });
      let sawRecent = false;
      this.items.forEach((it, i) => {
        if (it.recent && !sawRecent) {
          sawRecent = true;
          ul.append(h("li", { class: "dim", style: "cursor:default;margin-top:.8em" }, "Recent files"));
        }
        ul.append(h(
          "li",
          { class: i === this.sel ? "sel" : "", onclick: () => {
            this.sel = i;
            it.fn();
          } },
          h("span", { class: "k" }, it.k),
          h("span", { class: "grow" }, it.label),
          it.note ? h("span", { class: "dim" }, it.note) : null
        ));
      });
      this.el.innerHTML = "";
      this.el.append(h("div", { class: "scroll pad" }, h(
        "div",
        { class: "wrap" },
        h("div", { class: "hello" }, greet + (u ? ", " + u.name : "") + "."),
        h("p", { class: "dim" }, "This phone is your computer. What do you want to do?"),
        ul,
        h("hr", { class: "rule" }),
        h("p", { class: "tip" }, "Tip: " + tip)
      )));
    },
    key(e) {
      const n = listKeys(e, this.sel, this.items.length);
      if (n != null) {
        this.sel = n;
        this.render();
        return true;
      }
      if (e.key === "Enter") {
        this.items[this.sel].fn();
        return true;
      }
      const k = e.key.length === 1 ? e.key.toUpperCase() : "";
      const it = this.items.find((x) => x.k === k);
      if (it && !e.ctrlKey && !e.altKey) {
        it.fn();
        return true;
      }
      return false;
    },
    hints() {
      return [["\u2191\u2193", "Move"], ["Enter", "Open", () => this.items[this.sel].fn()], ["F7", "Settings", () => switchTo("settings")]];
    }
  };
  var files = {
    id: "files",
    label: "Files",
    cwd: null,
    entries: [],
    sel: 0,
    showHidden: false,
    el: null,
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
        if (this.cwd !== home()) {
          this.cwd = home();
          return this.load();
        }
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
        const li = h(
          "li",
          {
            class: (i === this.sel ? "sel " : "") + (e.dir ? "dir" : ""),
            onclick: () => {
              if (this.sel === i) this.open();
              else {
                this.sel = i;
                this.render();
              }
            }
          },
          h("span", { class: "grow" }, e.name + (e.dir ? "/" : "")),
          h("span", { class: "size" }, e.dir ? "" : humanSize(e.size)),
          h("span", { class: "date" }, humanDate(e.mtime))
        );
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
      } else if (isText(e.name) && e.size < 2e5) {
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
        const ok2 = await modal.confirm("Delete " + e.name + " forever?", "This cannot be undone.", "Delete forever");
        if (!ok2) return;
        const r2 = bridge.removeForever(e.path);
        if (r2.error) return toast(r2.error);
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
      if (n != null) {
        this.sel = n;
        this.render();
        return true;
      }
      switch (e.key) {
        case "Enter":
        case "ArrowRight":
          this.open();
          return true;
        case "Backspace":
        case "ArrowLeft":
          this.up();
          return true;
        case "Delete":
          this.remove();
          return true;
      }
      switch (e.key.toLowerCase()) {
        case "n":
          this.newFile();
          return true;
        case "f":
          this.newFolder();
          return true;
        case "r":
          this.rename();
          return true;
        case "c":
          this.copy();
          return true;
        case "d":
          this.remove();
          return true;
        case "h":
          this.showHidden = !this.showHidden;
          toast(this.showHidden ? "Showing hidden files (names starting with a dot)." : "Hiding hidden files.");
          this.load();
          return true;
        case "t": {
          const t = home() + "/.Trash";
          if (!bridge.exists(t)) bridge.mkdir(t);
          this.go(t);
          return true;
        }
        case "s":
          switchTo("shell");
          APPS.shell.newTab(this.cwd);
          return true;
        case "~":
          this.go(home());
          return true;
      }
      return false;
    },
    back() {
      return this.up();
    },
    hints() {
      return [
        ["Enter", "Open", () => this.open()],
        ["\u232B", "Up", () => this.up()],
        ["N", "New file", () => this.newFile()],
        ["F", "New folder", () => this.newFolder()],
        ["R", "Rename", () => this.rename()],
        ["C", "Copy", () => this.copy()],
        ["D", "Delete", () => this.remove()],
        ["T", "Trash", () => this.key({ key: "t" })],
        ["S", "Shell here", () => this.key({ key: "s" })],
        ["H", "Hidden", () => this.key({ key: "h" })]
      ];
    }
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
  var code = {
    id: "code",
    label: "Code",
    docs: [],
    cur: -1,
    el: null,
    view: null,
    run: null,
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
        V.indentWithTab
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
          V.EditorView.contentAttributes.of({ autocorrect: "off", autocapitalize: "off", spellcheck: "false" })
        ]
      });
    },
    show() {
      this.renderAll();
    },
    focus() {
      if (this.run && this.run.focused) this.run.term.focus();
      else if (this.cur >= 0) this.view.focus();
    },
    doc() {
      return this.docs[this.cur];
    },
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
      if (i >= 0) {
        this.docs.splice(i, 1);
        this.cur = Math.min(this.cur, this.docs.length - 1);
        if (this.cur >= 0) this.select(this.cur);
        else this.renderAll();
      }
    },
    markDirty() {
      const d = this.doc();
      if (!d) return;
      const dirty = this.view.state.doc.toString() !== d.saved;
      if (dirty !== d.dirty) {
        d.dirty = dirty;
        this.renderTabs();
      }
    },
    save() {
      const d = this.doc();
      if (!d) return false;
      const text = this.view.state.doc.toString();
      const r = bridge.write(d.path, text);
      if (r.error) {
        toast("Could not save: " + r.error);
        return false;
      }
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
          { label: "Save, then close", value: "save" },
          { label: "Close without saving", value: "drop" }
        ]);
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
      if (this.run) {
        this.run.dispose();
        this.runPane.remove();
        this.run = null;
      }
      this.runBar = h("div", { class: "bar" });
      const host = h("div", { class: "term-host" });
      this.runPane = h("div", { class: "ed-run" }, this.runBar, host);
      this.main.append(this.runPane);
      const t = new Term(host, {
        argv: ["/system/bin/sh", INFO.prefix + "/bin/run", d.path],
        cwd: dirname(d.path),
        env: Object.assign(sessionEnv(), { OPPC_QUIET: "1" }),
        onExit: (c) => {
          t.exitCode = c;
          this.renderRunBar();
          renderHints();
        },
        onOsc: (v, a) => handleOsc(v, a, null)
      });
      t.focused = true;
      t.onDeadKey = (k) => {
        if (k === "\r" || k === "\x1B") this.closeRun();
      };
      host.addEventListener("focusin", () => {
        t.focused = true;
        renderHints();
      });
      this.run = t;
      this.renderRunBar(basename(d.path));
      setTimeout(() => {
        this.view.requestMeasure();
        t.start();
        this.renderRunBar();
        t.focus();
        renderHints();
      }, 30);
    },
    renderRunBar() {
      if (!this.run) return;
      const t = this.run;
      const d = this.doc();
      this.runBar.innerHTML = "";
      const name = d ? basename(d.path) : "";
      if (t.running || !t.started) this.runBar.append(h("span", { class: "grow" }, "Running " + name + "  (type here when it asks)"), h("button", { class: "btn", onclick: () => bridge.signal(t.id, 2) }, "Stop"));
      else this.runBar.append(
        h("span", { class: "grow" }, t.exitCode === 0 ? "Finished." : "Stopped."),
        h("button", { class: "btn", onclick: () => this.runFile() }, "Run again"),
        h("button", { class: "btn", onclick: () => this.closeRun() }, "Close")
      );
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
      if (this.run.focused) {
        this.run.focused = false;
        this.view.focus();
      } else {
        this.run.focused = true;
        this.run.focus();
      }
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
      this.docs.forEach((d, i) => this.tabs.append(h(
        "button",
        { class: i === this.cur ? "on" : "", onclick: () => this.select(i) },
        basename(d.path),
        d.dirty ? h("span", { class: "dot" }, " *") : null
      )));
    },
    renderWelcome() {
      const recent = bridge.pref(recentKey(), []).filter((p) => bridge.exists(p)).slice(0, 6);
      this.welcome.innerHTML = "";
      this.welcome.append(
        h("h1", null, "Code"),
        h("p", null, "Write programs here. Nothing is open yet."),
        h(
          "div",
          { class: "btns" },
          h("button", { class: "btn primary", onclick: () => this.newFile() }, h("span", { class: "k" }, "Ctrl+N"), " New program"),
          h("button", { class: "btn", onclick: () => switchTo("files") }, h("span", { class: "k" }, "F2"), " Open from Files")
        ),
        recent.length ? h("h2", null, "Recent") : null,
        recent.length ? h("ul", { class: "list" }, recent.map((p) => h("li", { onclick: () => this.open(p) }, h("span", { class: "grow" }, basename(p)), h("span", { class: "dim" }, prettyPath(dirname(p)))))) : null
      );
    },
    renderStatus(flash) {
      const d = this.doc();
      this.status.innerHTML = "";
      if (!d) return;
      const st = this.view.state, pos = st.selection.main.head, line = st.doc.lineAt(pos);
      this.status.append(
        h("span", { class: "grow" }, prettyPath(d.path)),
        h("span", null, "line " + line.number + ", col " + (pos - line.from + 1)),
        h("span", { class: d.dirty ? "accent" : "ok" }, flash === "saved" ? "saved \u2713" : d.dirty ? "not saved" : "saved"),
        h("span", null, d.path.endsWith(".py") ? "Python" : "text")
      );
    },
    key(e) {
      if (this.cur < 0 && !e.ctrlKey && !e.altKey) {
        if (e.key.toLowerCase() === "n") {
          this.newFile();
          return true;
        }
      }
      if (e.ctrlKey && e.key.toLowerCase() === "n") {
        this.newFile();
        return true;
      }
      if (e.ctrlKey && e.key.toLowerCase() === "o") {
        switchTo("files");
        return true;
      }
      if (e.ctrlKey && e.key === "Tab" && this.docs.length > 1) {
        this.select((this.cur + (e.shiftKey ? -1 : 1) + this.docs.length) % this.docs.length);
        return true;
      }
      if (e.key === "Escape" && this.run && !this.run.running) {
        this.closeRun();
        return true;
      }
      return false;
    },
    back() {
      if (this.run && !this.run.running) {
        this.closeRun();
        return true;
      }
      return false;
    },
    hints() {
      if (this.cur < 0) return [["Ctrl+N", "New program", () => this.newFile()], ["F2", "Files", () => switchTo("files")]];
      const out = [
        ["Ctrl+R", "Run", () => this.runFile()],
        ["Ctrl+S", "Save", () => this.save()],
        ["Ctrl+N", "New", () => this.newFile()],
        ["Ctrl+W", "Close", () => this.close()],
        ["Ctrl+F", "Find"],
        ["Ctrl+Z", "Undo"],
        ["Ctrl+/", "Note"]
      ];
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
    }
  };
  var shell = {
    id: "shell",
    label: "Shell",
    tabsList: [],
    cur: -1,
    el: null,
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
          t.term.write("\r\n\x1B[38;5;245m[This shell has ended. Press Enter for a new one.]\x1B[0m\r\n");
          renderHints();
        },
        onOsc: (v, a) => handleOsc(v, a, t)
      });
      t.cwd = cwd || home();
      t.onDeadKey = (k) => {
        if (k === "\r") {
          t.term.reset();
          t.start();
        }
      };
      this.tabsList.push(t);
      this.select(this.tabsList.length - 1);
      setTimeout(() => {
        t.start();
        t.focus();
      }, 20);
    },
    select(i) {
      this.cur = i;
      this.tabsList.forEach((t2, j) => t2.host.classList.toggle("on", j === i));
      this.renderTabs();
      const t = this.tabsList[i];
      if (t) setTimeout(() => {
        t.resize();
        t.focus();
      }, 0);
      renderHints();
    },
    closeTab() {
      const t = this.tabsList[this.cur];
      if (!t) return;
      t.dispose();
      t.host.remove();
      this.tabsList.splice(this.cur, 1);
      if (!this.tabsList.length) {
        switchTo("home");
        return;
      }
      this.select(Math.min(this.cur, this.tabsList.length - 1));
    },
    renderTabs() {
      this.tabsEl.innerHTML = "";
      this.tabsList.forEach((t, i) => this.tabsEl.append(h("button", { class: i === this.cur ? "on" : "", onclick: () => this.select(i) }, "shell " + (i + 1))));
      this.tabsEl.append(h("button", { onclick: () => this.newTab(this.tabsList[this.cur] ? this.tabsList[this.cur].cwd : home()) }, "+"));
    },
    key(e) {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "t") {
        this.newTab(this.tabsList[this.cur] ? this.tabsList[this.cur].cwd : home());
        return true;
      }
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "w") {
        this.closeTab();
        return true;
      }
      if (e.ctrlKey && (e.key === "PageDown" || e.key === "PageUp") && this.tabsList.length > 1) {
        this.select((this.cur + (e.key === "PageDown" ? 1 : -1) + this.tabsList.length) % this.tabsList.length);
        return true;
      }
      return false;
    },
    hints() {
      const t = this.tabsList[this.cur];
      const send = (s) => () => {
        if (t && t.running) bridge.send(t.id, s);
        if (t) t.focus();
      };
      return [
        ["Ctrl+C", "Stop", send("")],
        ["Tab", "Finish name", send("	")],
        ["\u2191", "Last command", send("\x1B[A")],
        ["Ctrl+L", "Clear", send("\f")],
        ["Ctrl+Shift+T", "New shell", () => this.key({ ctrlKey: true, shiftKey: true, key: "t" })],
        ["help", "Commands", send("help\r")]
      ];
    },
    restyle() {
      this.tabsList.forEach((t) => t.restyle());
    }
  };
  var learn = {
    id: "learn",
    label: "Learn",
    sel: 0,
    reading: false,
    el: null,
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
    lesson() {
      return LESSONS[this.sel];
    },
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
      const bar = "\u2588".repeat(Math.round(done / LESSONS.length * 12)).padEnd(12, "\u2591");
      this.side.append(h("div", { class: "progress" }, h("span", { class: "bar" }, bar), " " + done + "/" + LESSONS.length));
      const ul = h("ul", { class: "list" });
      LESSONS.forEach((l, i) => ul.append(h(
        "li",
        { class: (i === this.sel ? "sel " : "") + (prog[l.id] ? "done" : ""), onclick: () => this.openLesson(i) },
        h("span", { class: "mark" }, prog[l.id] ? "\u2713" : String(i + 1)),
        h("span", { class: "grow" }, l.title)
      )));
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
        h("div", { class: "dim" }, "Lesson " + (this.sel + 1) + " of " + LESSONS.length + (prog[l.id] ? "  \u2713 done" : "")),
        h("h1", null, l.title),
        h("div", { html: renderBody(l.body) }),
        h("div", { class: "goal" }, h("b", null, "Your goal: "), l.goal),
        h(
          "div",
          { class: "btns" },
          l.shell ? h("button", { class: "btn primary", onclick: () => this.openWork() }, h("span", { class: "k" }, "O"), " Open the shell") : h("button", { class: "btn primary", onclick: () => this.openWork() }, h("span", { class: "k" }, "O"), " Open in Code"),
          h("button", { class: "btn", onclick: () => this.check() }, h("span", { class: "k" }, "K"), " Check my work"),
          h("button", { class: "btn", onclick: () => this.showHint() }, h("span", { class: "k" }, "I"), " Hint"),
          this.sel < LESSONS.length - 1 ? h("button", { class: "btn", onclick: () => this.openLesson(this.sel + 1) }, h("span", { class: "k" }, "X"), " Next lesson") : null
        )
      );
      if (this.output) pad.append(this.output);
      this.body.append(pad);
    },
    file() {
      return home() + "/" + (this.lesson().file || "");
    },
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
          if (r.error) {
            problems.push("I cannot open " + prettyPath(f) + ".");
            continue;
          }
          const src = r.text.split("\n").filter((x) => !x.trim().startsWith("#")).join("\n");
          const missing = c.source.filter((s) => !src.toLowerCase().includes(s.toLowerCase()));
          if (missing.length) problems.push("The program does not use " + missing.map((m) => '"' + m + '"').join(" or ") + " yet.");
        } else if (c.run !== void 0) {
          const res = await runCheck(this.file(), c.run);
          if (res.error) {
            problems.push("Could not run the program: " + res.error);
            continue;
          }
          const out = res.output || "";
          if (c.run) shown += "When someone types: " + c.run.trim().replace(/\n/g, ", ") + "\n";
          shown += out.trimEnd() + "\n\n";
          if (res.timedOut) {
            problems.push("The program did not finish. Is it waiting for more input, or looping forever?");
            continue;
          }
          if (res.code !== 0) {
            problems.push("The program stopped with an error. Run it with Ctrl+R in Code to see what happened.");
            continue;
          }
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
      this.output = h(
        "div",
        { class: "check-out " + (pass ? "pass" : "fail") },
        h("b", { class: pass ? "ok" : "accent" }, pass ? "Well done. That works.\n" : "Not yet.\n"),
        pass ? this.sel < LESSONS.length - 1 ? "Press X for the next lesson.\n" : "That was the last lesson. Now make something of your own.\n" : problems.join("\n") + "\n",
        shown ? h("span", { class: "dim" }, "\n" + shown) : null
      );
      this.render();
    },
    key(e) {
      if (e.ctrlKey || e.altKey) return false;
      const n = listKeys(e, this.sel, LESSONS.length);
      if (n != null && !(this.reading && window.innerWidth < 640)) {
        this.sel = n;
        this.output = null;
        this.render();
        return true;
      }
      switch (e.key.toLowerCase()) {
        case "enter":
          this.openLesson(this.sel);
          return true;
        case "o":
          this.openWork();
          return true;
        case "k":
          this.check();
          return true;
        case "i":
          this.showHint();
          return true;
        case "x":
          if (this.sel < LESSONS.length - 1) this.openLesson(this.sel + 1);
          return true;
        case "arrowdown":
          this.body.scrollTop += 40;
          return true;
        case "arrowup":
          this.body.scrollTop -= 40;
          return true;
      }
      return false;
    },
    back() {
      if (this.reading && window.innerWidth < 640) {
        this.reading = false;
        this.render();
        return true;
      }
      return false;
    },
    hints() {
      return [
        ["\u2191\u2193", "Choose"],
        ["O", this.lesson().shell ? "Shell" : "Open in Code", () => this.openWork()],
        ["K", "Check", () => this.check()],
        ["I", "Hint", () => this.showHint()],
        ["X", "Next", () => this.key({ key: "x" })]
      ];
    }
  };
  var help = {
    id: "help",
    label: "Help",
    sel: 0,
    reading: false,
    el: null,
    init(el) {
      this.el = el;
      this.side = h("div", { class: "side scroll" });
      this.body = h("div", { class: "body scroll" });
      this.split = h("div", { class: "split" }, this.side, this.body);
      el.append(this.split);
    },
    show() {
      this.render();
    },
    topics() {
      return HELP.concat([{ id: "about", title: "About this computer", body: null }]);
    },
    render() {
      const topics = this.topics();
      this.split.classList.toggle("reading", this.reading);
      this.side.innerHTML = "";
      const ul = h("ul", { class: "list" });
      topics.forEach((t2, i) => ul.append(h("li", { class: i === this.sel ? "sel" : "", onclick: () => {
        this.sel = i;
        this.reading = true;
        this.render();
      } }, h("span", { class: "grow" }, t2.title))));
      this.side.append(ul);
      const t = topics[this.sel];
      this.body.innerHTML = "";
      const pad = h("div", { class: "pad" }, h("h1", null, t.title));
      if (t.body) pad.append(h("div", { html: renderBody(t.body) }));
      else {
        const st = bridge.status();
        pad.append(
          h(
            "pre",
            null,
            "OPPC Desk        " + INFO.version + "\nPhone            " + INFO.device + "\nAndroid          " + INFO.android + " (API " + INFO.sdk + ")\nPython           3.13\nFree space       " + (st.freeMB != null ? (st.freeMB / 1024).toFixed(1) + " GB" : "?") + "\nDesk mode        " + (INFO.deviceOwner ? INFO.kiosk ? "on" : "off" : "not set up") + "\nYour home        " + home()
          ),
          h("p", null, "OPPC means One Phone Per Child. It is free software under the MIT license: you may read it, change it and share it.")
        );
      }
      this.body.append(pad);
      renderHints();
    },
    key(e) {
      if (e.ctrlKey || e.altKey) return false;
      const n = listKeys(e, this.sel, this.topics().length);
      if (n != null && !(this.reading && window.innerWidth < 640)) {
        this.sel = n;
        this.render();
        return true;
      }
      if (e.key === "Enter") {
        this.reading = true;
        this.render();
        return true;
      }
      if (e.key === "ArrowDown") {
        this.body.scrollTop += 40;
        return true;
      }
      if (e.key === "ArrowUp") {
        this.body.scrollTop -= 40;
        return true;
      }
      return false;
    },
    back() {
      if (this.reading && window.innerWidth < 640) {
        this.reading = false;
        this.render();
        return true;
      }
      return false;
    },
    hints() {
      return [["\u2191\u2193", "Choose"], ["Enter", "Read"]];
    }
  };
  var THEMES = [["chalk", "Chalk (dark)"], ["paper", "Paper (light)"], ["night", "Night (high contrast)"]];
  var EXTRA = [["auto", "When no keyboard is plugged in"], ["on", "Always"], ["off", "Never"]];
  var settings = {
    id: "settings",
    label: "Setup",
    sel: 0,
    rows: [],
    el: null,
    init(el) {
      this.el = el;
    },
    show() {
      this.render();
    },
    async ownerGate() {
      const pin = bridge.pref("ownerPin", null);
      if (!pin) return true;
      const got = await modal.prompt("Owner PIN", "", "These settings belong to the phone's owner.", { password: true, numeric: true });
      if (got == null) return false;
      if (got !== pin) {
        toast("That PIN is not right.");
        return false;
      }
      return true;
    },
    build() {
      const s = S.settings;
      const u = user();
      const R = [];
      R.push({ section: "You" });
      R.push({ label: "Person using this", value: u ? u.name : "?", note: S.profiles.length > 1 ? S.profiles.length + " people on this phone" : "", act: () => choosePerson() });
      R.push({ section: "Screen" });
      R.push({ label: "Text size", value: fontPx() + " px", note: "\u2190 \u2192 or Ctrl+= / Ctrl+-", act: (d) => setSize(fontPx() + (d || 1)), adjust: true });
      R.push({ label: "Colors", value: THEMES.find((t) => t[0] === s.theme)[1], act: (d) => {
        const i = THEMES.findIndex((t) => t[0] === s.theme);
        setTheme(THEMES[(i + (d || 1) + THEMES.length) % THEMES.length][0]);
      }, adjust: true });
      R.push({ label: "Touch keys row", value: EXTRA.find((t) => t[0] === s.extraKeys)[1], note: "Esc, Tab, Ctrl and arrows above the bottom line", act: (d) => {
        const i = EXTRA.findIndex((t) => t[0] === s.extraKeys);
        s.extraKeys = EXTRA[(i + (d || 1) + EXTRA.length) % EXTRA.length][0];
        saveSettings();
        updateExtraKeys();
      }, adjust: true });
      R.push({ label: "Full screen", value: s.fullscreen ? "On" : "Off", act: () => {
        s.fullscreen = !s.fullscreen;
        saveSettings();
        bridge.setFullscreen(s.fullscreen);
      }, adjust: true });
      R.push({ section: "Python" });
      R.push({ label: "Explain errors", value: s.explain ? "On" : "Off", note: "adds plain words under Python errors (new runs and shells)", act: () => {
        s.explain = !s.explain;
        saveSettings();
      }, adjust: true });
      R.push({ section: "This phone" });
      if (INFO.deviceOwner) {
        R.push({ label: "Desk mode", value: INFO.kiosk ? "On" : "Off", note: INFO.kiosk ? "the phone stays in the desk" : "other apps can open", act: async () => {
          if (!await this.ownerGate()) return;
          INFO.kiosk = !INFO.kiosk;
          bridge.setKiosk(INFO.kiosk);
          toast(INFO.kiosk ? "Desk mode is on." : "Desk mode is off. Home and recent apps work again.");
        } });
        R.push({ label: "Owner PIN", value: bridge.pref("ownerPin", null) ? "Set" : "Not set", note: "protects these phone settings", act: () => this.setPin() });
        R.push({ label: "Wi-Fi", value: "Open Android settings", note: INFO.kiosk ? "turn desk mode off first" : "", act: async () => {
          if (INFO.kiosk) return toast("Turn desk mode off first, then come back.");
          if (await this.ownerGate()) bridge.androidSettings("wifi");
        } });
        R.push({ label: "Give the phone back", value: "Remove desk mode for good", note: "the desk stays as a normal app", act: () => this.release() });
      } else {
        R.push({ label: "Desk mode", value: "Not set up", note: "see Help \u2192 For teachers and owners", act: () => {
          switchTo("help");
          APPS.help.sel = HELP.findIndex((x) => x.id === "teachers");
          APPS.help.reading = true;
          APPS.help.render();
        } });
        R.push({ label: "Home screen", value: "Use the desk as home", note: "opens Android's home app setting", act: () => bridge.androidSettings("home") });
        R.push({ label: "Wi-Fi", value: "Open Android settings", act: () => bridge.androidSettings("wifi") });
      }
      R.push({ label: "Version", value: INFO.version, note: INFO.device + ", Android " + INFO.android });
      return R;
    },
    render() {
      this.rows = this.build();
      const pickable = this.rows.map((r, i) => r.section ? -1 : i).filter((i) => i >= 0);
      if (!pickable.includes(this.sel)) this.sel = pickable[0];
      const box = h("div", { class: "scroll", style: "flex:1;padding-bottom:1em" });
      this.rows.forEach((r, i) => {
        if (r.section) return box.append(h("div", { class: "section-title" }, r.section));
        box.append(h(
          "div",
          { class: "form-row" + (i === this.sel ? " sel" : ""), onclick: () => {
            this.sel = i;
            this.render();
            if (r.act) r.act();
          } },
          h("span", { class: "label" }, r.label),
          h("span", { class: "value" }, r.value),
          r.note ? h("span", { class: "note" }, r.note) : null
        ));
      });
      this.el.innerHTML = "";
      this.el.append(box);
      scrollIntoView(box.querySelector(".sel"));
      renderHints();
    },
    async setPin() {
      if (!await this.ownerGate()) return;
      const pin = await modal.prompt("Owner PIN", "", "Type a new PIN, or leave it empty to remove the PIN.", { password: true, numeric: true });
      if (pin == null) return;
      bridge.setPref("ownerPin", pin.trim() ? pin.trim() : null);
      toast(pin.trim() ? "PIN set." : "PIN removed.");
      this.render();
    },
    async release() {
      if (!await this.ownerGate()) return;
      const ok = await modal.confirm(
        "Give the phone back to Android?",
        "Desk mode ends for good and the phone works like a normal Android phone again. The desk and everyone's files stay. To set up desk mode again later, the phone needs a factory reset.",
        "Give it back"
      );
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
      const pickable = this.rows.map((r2, i) => r2.section ? -1 : i).filter((i) => i >= 0);
      const at = pickable.indexOf(this.sel);
      if (e.key === "ArrowDown") {
        this.sel = pickable[clamp(at + 1, 0, pickable.length - 1)];
        this.render();
        return true;
      }
      if (e.key === "ArrowUp") {
        this.sel = pickable[clamp(at - 1, 0, pickable.length - 1)];
        this.render();
        return true;
      }
      const r = this.rows[this.sel];
      if (!r || !r.act) return false;
      if (e.key === "Enter") {
        r.act(1);
        this.render();
        return true;
      }
      if (r.adjust && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
        r.act(e.key === "ArrowRight" ? 1 : -1);
        this.render();
        return true;
      }
      return false;
    },
    hints() {
      return [["\u2191\u2193", "Move"], ["Enter", "Change", () => this.key({ key: "Enter" })], ["\u2190\u2192", "Adjust"]];
    }
  };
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
      name = await modal.prompt(
        first ? "Hello." : "Add a person",
        "",
        first ? "This phone is now a computer. What should it call you?" : "What is their name? They get their own home folder.",
        { noCancel: first, ok: first ? "Start" : "Add" }
      );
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
    APPS.shell.tabsList.forEach((t) => {
      t.dispose();
      t.host.remove();
    });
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
  var APPS = { home: home_, files, code, shell, learn, help, settings };
  var ORDER = ["home", "files", "code", "shell", "learn", "help", "settings"];
  var current = null;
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
    ORDER.forEach((id, i) => tabs.append(h(
      "button",
      { class: id === current ? "on" : "", onclick: () => switchTo(id) },
      h("span", { class: "k" }, String(i + 1)),
      h("span", { class: "label" }, APPS[id].label)
    )));
  }
  function renderHints() {
    const el = $("#hints");
    if (!el || !current) return;
    el.innerHTML = "";
    const list = APPS[current].hints ? APPS[current].hints() : [];
    for (const [k, label, fn] of list) {
      el.append(h("button", { onclick: fn ? (e) => {
        e.preventDefault();
        fn();
      } : null }, h("b", null, k), label));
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
    if (modal.open) {
      if (modal.open.key && modal.open.key(e)) {
        e.preventDefault();
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        modal.open.cancel();
      } else if (e.key === "Enter" && modal.open.enter && !(document.activeElement && document.activeElement.tagName === "BUTTON")) {
        e.preventDefault();
        modal.open.enter();
      }
      return;
    }
    const fn = /^F([1-7])$/.exec(e.key);
    const alt = e.altKey && !e.ctrlKey && /^[1-7]$/.test(e.key) ? e.key : null;
    if (fn || alt) {
      e.preventDefault();
      e.stopPropagation();
      switchTo(ORDER[Number(fn ? fn[1] : alt) - 1]);
      return;
    }
    if (e.ctrlKey && !e.altKey && (e.key === "=" || e.key === "+" || e.key === "-")) {
      e.preventDefault();
      e.stopPropagation();
      setSize(fontPx() + (e.key === "-" ? -1 : 1));
      return;
    }
    const app = APPS[current];
    const inTerm = e.target && e.target.closest && e.target.closest(".xterm");
    const inEditor = e.target && e.target.closest && e.target.closest(".cm-editor");
    if (inTerm && !(e.ctrlKey && (e.shiftKey || e.key === "j" || e.key === "PageUp" || e.key === "PageDown"))) {
      if (e.key === "Escape" && current === "code" && APPS.code.run && !APPS.code.run.running) {
        e.preventDefault();
        APPS.code.closeRun();
      }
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
  var EXTRA_KEYS = [
    ["Esc", "\x1B", "Escape"],
    ["Tab", "	", "Tab"],
    ["Ctrl", null, null],
    ["\u2190", "\x1B[D", "ArrowLeft"],
    ["\u2193", "\x1B[B", "ArrowDown"],
    ["\u2191", "\x1B[A", "ArrowUp"],
    ["\u2192", "\x1B[C", "ArrowRight"],
    ["/", "/", null],
    ["-", "-", null],
    ["|", "|", null]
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
      b.addEventListener("mousedown", (e) => e.preventDefault());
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
      if (key === "Tab") {
        v.dispatch(v.state.replaceSelection("    "));
        v.focus();
        return;
      }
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
    const show = mode === "on" || mode === "auto" && !S.hardKeyboard;
    $("#extra-keys").hidden = !show;
    setTimeout(() => Object.values(SESS).forEach((t) => t.resize()), 0);
  }
  function updateStatus() {
    const u = user();
    $("#st-user").textContent = u ? u.name : "";
    const st = bridge.status();
    const b = $("#st-batt");
    if (st.battery >= 0) {
      b.textContent = (st.charging ? "+" : "") + st.battery + "%";
      b.classList.toggle("low", st.battery <= 15 && !st.charging);
    }
    const d = /* @__PURE__ */ new Date();
    $("#st-clock").textContent = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }
  async function boot() {
    document.body.className = "theme-" + S.settings.theme;
    for (const id of ORDER) APPS[id].init($("#app-" + id));
    buildExtraKeys();
    applySize();
    updateStatus();
    setInterval(updateStatus, 2e4);
    window.addEventListener("resize", () => {
      if (!S.settings.size) applySize();
      Object.values(SESS).forEach((t) => t.resize());
    });
    if (INFO.installError) toast("Setup problem: " + INFO.installError + "\nReinstalling the app usually fixes it.", 1e4);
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
})();
