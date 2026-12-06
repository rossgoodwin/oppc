"""tree [FOLDER]: draw the folders and files under FOLDER as a tree."""
import os
import sys

BLUE, DIM, RESET = "\033[38;5;110m", "\033[38;5;245m", "\033[0m"
LIMIT = 400
shown = 0


def walk(path, prefix=""):
    global shown
    try:
        names = sorted(n for n in os.listdir(path) if not n.startswith("."))
    except OSError as e:
        print(prefix + DIM + f"(cannot open: {e.strerror})" + RESET)
        return
    names.sort(key=lambda n: not os.path.isdir(os.path.join(path, n)))
    for i, name in enumerate(names):
        if shown >= LIMIT:
            print(prefix + DIM + "... (stopping here, there is a lot)" + RESET)
            return
        shown += 1
        last = i == len(names) - 1
        full = os.path.join(path, name)
        branch = "└── " if last else "├── "
        if os.path.isdir(full) and not os.path.islink(full):
            print(prefix + branch + BLUE + name + "/" + RESET)
            walk(full, prefix + ("    " if last else "│   "))
        else:
            print(prefix + branch + name)


root = sys.argv[1] if len(sys.argv) > 1 else "."
if not os.path.isdir(root):
    print(f"There is no folder called {root}")
    sys.exit(1)
print(BLUE + (root if root != "." else os.path.basename(os.getcwd()) or "/") + "/" + RESET)
walk(root)
