// Lessons. Coding comes first; the shell and files come in when a program
// needs them. Each lesson has a short reading, one goal, a starter file, and
// checks the desk runs against the learner's own program.
//
// body uses a tiny markup: blank line = new paragraph, lines indented by four
// spaces = code, `x` = inline code, *x* = bold.
//
// check kinds:
//   { run: "input text", has: ["words", ...], lacks: [...], minLines: n }
//   { source: ["text the program must contain", ...] }
//   { exists: "path inside home" }

export const LESSONS = [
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
    hint: "Each print goes on its own line. Keep the quotes around the words.",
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
    hint: "You can multiply more than two numbers at once: 60 * 60 * 24.",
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
    hint: 'print("I am " + str(age) + " years old")',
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
    hint: "Use input twice, with two different variables.",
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
      { run: "3\n", has: ["small"] },
    ],
    hint: "Put the biggest test first. Python stops at the first one that is true.",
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
    hint: 'for i in range(1, 11):\n    print("7 x " + str(i) + " = " + str(7 * i))',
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
    hint: "print(len(things)) goes after the loop, not inside it (no spaces in front).",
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
    hint: "def area(width, height):\n    return width * height",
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
    hint: "Type mkdir projects and press Enter. If it says the folder exists already, you are done.",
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
    hint: "The file has to be saved (Ctrl+S) inside ~/projects.",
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
    hint: "Use elif guess < secret: and else:, inside the while loop (four spaces in), after the if.",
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
    hint: "Use range(1, 9) or more for 8 rows.",
  },
];

/** Renders the tiny lesson markup into HTML. */
export function renderBody(src) {
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inline = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*([^*\n]+)\*/g, "<b>$1</b>");
  const out = [];
  const lines = src.replace(/^\n+|\n+$/g, "").split("\n");
  let para = [], code = [];
  const flushPara = () => { if (para.length) out.push("<p>" + inline(para.join(" ")) + "</p>"); para = []; };
  const flushCode = () => { if (code.length) out.push("<pre>" + esc(code.join("\n").replace(/\n+$/, "")) + "</pre>"); code = []; };
  for (const line of lines) {
    if (line.startsWith("    ")) { flushPara(); code.push(line.slice(4)); }
    else if (!line.trim()) { if (code.length) code.push(""); else flushPara(); }
    else { flushCode(); para.push(line.trim()); }
  }
  flushPara(); flushCode();
  return out.join("\n");
}
