"""OPPC: plain-language explanations under Python errors.

Python loads this file by itself every time it starts. It keeps Python's own
error message (learners should learn to read those) and adds a short note
underneath that says what the error usually means and where to look.

Turn it off with:  export OPPC_EXPLAIN=0
"""
import os
import sys
import traceback

DIM = "\033[38;5;245m"
HEAD = "\033[38;5;179m"
RESET = "\033[0m"

EXPLAIN = {
    "SyntaxError": (
        "Python could not read this line. Something about how it is written does "
        "not follow Python's rules.",
        "Look for a missing ) or \" or :, or a typo. The ^ marks show roughly "
        "where Python got confused; the real mistake is often just before it."),
    "IndentationError": (
        "The spaces at the start of a line do not line up the way Python expects.",
        "Lines inside an if, for, while or def need to be pushed in by the same "
        "amount (4 spaces is usual). Lines after them go back out."),
    "TabError": (
        "This file mixes tabs and spaces at the start of lines.",
        "Use only spaces. The editor's Tab key already inserts spaces."),
    "NameError": (
        "Python met a name it does not know yet.",
        "Check the spelling (Python cares about capitals: Name and name are "
        "different). If it is a variable, make sure you gave it a value on an "
        "earlier line. If it is text, put it in quotes."),
    "UnboundLocalError": (
        "Inside a function, a variable was used before it got a value.",
        "Give it a value first, or pass it into the function as a parameter."),
    "TypeError": (
        "Two things were combined that do not go together, like adding text and a number.",
        "If you meant to join text and a number, wrap the number with str(...). "
        "If you read a number with input(), turn it into a number with int(...)."),
    "ValueError": (
        "The kind of thing was right, but its value did not make sense here.",
        "A common one: int(\"hello\") fails because hello is not a number. "
        "Check what was typed in."),
    "ZeroDivisionError": (
        "The program tried to divide by zero, which has no answer.",
        "Check the number you divide by before dividing, with an if."),
    "IndexError": (
        "The program asked for a position in a list that does not exist.",
        "Lists count from 0, so a list of 3 things has positions 0, 1 and 2. "
        "len(my_list) tells you how many things it has."),
    "KeyError": (
        "The program looked up a key in a dictionary, and that key is not there.",
        "Check the spelling of the key, or use my_dict.get(key) to get None "
        "instead of an error."),
    "AttributeError": (
        "The program asked a thing for a part (an attribute or method) that it does not have.",
        "Check the spelling after the dot. dir(thing) lists what a thing has."),
    "ModuleNotFoundError": (
        "Python could not find a module you tried to import.",
        "Check the spelling. Some modules from the internet are not on this "
        "computer; the ones that come with Python are."),
    "ImportError": (
        "Python found the module but not the name you asked for from it.",
        "Check the spelling of the name after import."),
    "FileNotFoundError": (
        "The program tried to open a file that is not there.",
        "Check the file name and the folder. In the shell, ls shows what is in "
        "the folder you are in."),
    "PermissionError": (
        "The computer would not let the program read or change that file.",
        "Keep your files inside your home folder (~)."),
    "RecursionError": (
        "A function kept calling itself and never stopped.",
        "A function that calls itself needs a case where it stops and returns."),
    "EOFError": (
        "The program asked for input, but no more input was coming.",
        "This often happens when a program runs without a keyboard attached to it."),
    "KeyboardInterrupt": (
        "You stopped the program with Ctrl+C. Nothing is broken.",
        None),
    "AssertionError": (
        "An assert line found that something the program expected was not true.",
        "Read the assert line and check the values it tests."),
    "OverflowError": (
        "A number got too big for Python to handle in this place.",
        None),
}


def _user_frame(tb):
    """The last line in the learner's own files (not inside Python itself)."""
    prefix = os.environ.get("PREFIX", "/nonexistent")
    found = None
    for frame in traceback.extract_tb(tb):
        if not frame.filename.startswith(prefix) and not frame.filename.startswith("<frozen"):
            found = frame
    return found


def _explain(exc_type, exc, tb):
    name = exc_type.__name__
    entry = None
    for cls in exc_type.__mro__:
        entry = EXPLAIN.get(cls.__name__)
        if entry:
            break
    if not entry:
        return
    what, fix = entry
    lines = []
    where = None
    if isinstance(exc, SyntaxError) and exc.lineno:
        where = (os.path.basename(exc.filename or "your program"), exc.lineno)
    else:
        f = _user_frame(tb)
        if f:
            where = (os.path.basename(f.filename), f.lineno)
    lines.append(f"{HEAD}What happened{RESET} {DIM}({name}){RESET}")
    lines.append(f"  {what}")
    if where and where[0] not in ("<stdin>", "<python-input-0>") and not where[0].startswith("<"):
        lines.append(f"  {DIM}Look at line {where[1]} of {where[0]}.{RESET}")
    if fix:
        lines.append(f"{HEAD}What to try{RESET}")
        lines.append(f"  {fix}")
    sys.stderr.write("\n" + "\n".join(_wrap(l) for l in lines) + "\n")


def _wrap(line, width=None):
    import shutil
    import textwrap
    width = width or max(30, min(shutil.get_terminal_size((72, 24)).columns, 90))
    indent = "  " if line.startswith("  ") else ""
    return "\n".join(textwrap.wrap(line, width=width, subsequent_indent=indent,
                                   break_long_words=False)) or line


def _hook(exc_type, exc, tb):
    sys.__excepthook__(exc_type, exc, tb)
    try:
        _explain(exc_type, exc, tb)
    except Exception:
        pass


if os.environ.get("OPPC_EXPLAIN", "1") != "0":
    sys.excepthook = _hook
