"""about: what is this computer? Prints facts about the phone and its software."""
import os
import platform
import shutil
import sys

Y, D, R = "\033[38;5;179m", "\033[38;5;245m", "\033[0m"


def read(path):
    try:
        with open(path) as f:
            return f.read()
    except OSError:
        return ""


def memory():
    for line in read("/proc/meminfo").splitlines():
        if line.startswith("MemTotal:"):
            kb = int(line.split()[1])
            return f"{kb / 1024 / 1024:.1f} GB"
    return "unknown"


def cpus():
    n = os.cpu_count() or 0
    return f"{n} cores" if n else "unknown"


disk = shutil.disk_usage(os.environ.get("HOME", "/"))
art = [
    " .-------. ",
    " |  >_   | ",
    " |       | ",
    " |       | ",
    " |   o   | ",
    " '-------' ",
]
facts = [
    ("Computer", os.environ.get("OPPC_DEVICE", "a phone")),
    ("Android", os.environ.get("OPPC_ANDROID", "?")),
    ("Linux kernel", platform.release()),
    ("Processor", f"{platform.machine()}, {cpus()}"),
    ("Memory", memory()),
    ("Free space", f"{disk.free / 1e9:.1f} GB of {disk.total / 1e9:.1f} GB"),
    ("Python", platform.python_version()),
    ("You are", os.environ.get("OPPC_USER", "?")),
    ("Home folder", os.environ.get("HOME", "?")),
]
for i in range(max(len(art), len(facts))):
    left = art[i] if i < len(art) else " " * len(art[0])
    if i < len(facts):
        k, v = facts[i]
        print(f"{Y}{left}{R}  {D}{k + ':':<13}{R}{v}")
    else:
        print(f"{Y}{left}{R}")
print()
print(f"{D}This phone runs Android, which is built on Linux. The desk gives you a")
print(f"Linux shell and Python, so the phone works like a small computer.{R}")
