// Help topics, in the same tiny markup as the lessons.

export const HELP = [
  {
    id: "start",
    title: "Start here",
    body: `
This phone is now a small computer. It has the same kinds of parts as a big one:

*Files* keeps your work. *Code* is where you write programs. *Shell* is where you type commands. *Learn* has lessons that start from nothing.

Move between them with the keys *F1* to *F7*, or *Alt+1* to *Alt+7*, or by tapping their names at the top.

The bottom line of the screen always shows the keys that work right now. You can tap those too.`,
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

No keyboard? The row of keys above the bottom line gives you Esc, Tab, Ctrl and the arrows.`,
  },
  {
    id: "files",
    title: "Files and folders",
    body: `
Everything you make is a *file*. Files have names, like \`game.py\`. The part after the dot tells you the kind: *.py* is Python, *.txt* is plain text.

*Folders* hold files and other folders. Your *home folder* holds all of your work. Its short name is *~*.

A *path* says where something is, folder by folder:

    ~/projects/game.py

In Files: *N* makes a file, *F* makes a folder, *R* renames, *C* copies, *D* deletes. Deleted things go to the *Trash* folder first, so you can get them back.`,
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

This shell is a real Linux shell. Android, the system on this phone, is built on Linux, the same system that runs most of the world's servers. What you learn here works on them too.`,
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
*TypeError*: text and a number got mixed. Use str() or int().`,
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
    random.randint(1, 6)      roll a die`,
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

*Offline.* Nothing here needs the internet.`,
  },
];
