"""Pack the CPython standard library into python313.zip for the phone.

Usage: python3 pack_stdlib.py CPYTHON_SOURCE_DIR OUTPUT_ZIP

Skips test suites and modules that need things the phone build lacks
(tkinter, sqlite3, ensurepip). Each module ships as source plus bytecode, so
kids can read the stdlib and the phone starts Python quickly.
"""
import glob
import os
import py_compile
import sys
import tempfile
import zipfile

src, out = sys.argv[1], sys.argv[2]
lib = os.path.join(src, "Lib")
SKIP_TOP = {"test", "idlelib", "tkinter", "turtledemo", "ensurepip", "venv",
            "lib2to3", "__phello__", "sqlite3", "dbm", "turtle.py"}

tmp = tempfile.mkdtemp()
count = 0
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for root, dirs, files in os.walk(lib):
        rel = os.path.relpath(root, lib)
        parts = [] if rel == "." else rel.split(os.sep)
        if parts and (parts[0] in SKIP_TOP or "tests" in parts or "test" in parts):
            dirs[:] = []
            continue
        dirs[:] = [d for d in dirs if d != "__pycache__"]
        for f in files:
            if not f.endswith(".py"):
                continue
            arc = os.path.normpath(os.path.join(rel, f))
            if arc in SKIP_TOP:
                continue
            full = os.path.join(root, f)
            z.write(full, arc)
            pyc = os.path.join(tmp, "m.pyc")
            if py_compile.compile(full, cfile=pyc, dfile=arc, doraise=False):
                z.write(pyc, arc[:-3] + ".pyc")
            count += 1
    for f in glob.glob(os.path.join(src, "build", "lib.*", "_sysconfigdata_*.py")):
        z.write(f, os.path.basename(f))
print(f"packed {count} modules into {out}")
