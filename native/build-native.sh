#!/usr/bin/env bash
# Builds the native pieces of OPPC for 64-bit ARM phones (arm64-v8a):
#   - ptybridge  (gives each terminal a real pseudo-terminal)
#   - python3    (CPython, static, with curses, zlib, and most of the stdlib built in)
#   - python313.zip (the Python standard library)
#
# Everything is linked statically against musl with the Zig toolchain, so the
# binaries run on any arm64 Android version without touching the system libc.
#
# Needs: git, python3.13 on the host (for the cross build), and pip.
# Output goes to app/jniLibs/arm64-v8a and app/assets/runtime.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="${OPPC_WORK:-$ROOT/.native-build}"
PY_TAG="${PY_TAG:-v3.13.18}"
ZLIB_TAG="v1.3.1"
mkdir -p "$WORK"
cd "$WORK"

python3 -m pip install --quiet --break-system-packages ziglang==0.13.0 || python3 -m pip install --quiet ziglang==0.13.0

mkdir -p tc
for tool in cc ar ranlib; do
  case $tool in
    cc) cmd='exec python3 -m ziglang cc -target aarch64-linux-musl "$@"' ;;
    *)  cmd="exec python3 -m ziglang $tool \"\$@\"" ;;
  esac
  printf '#!/bin/sh\n%s\n' "$cmd" > tc/$tool
  chmod +x tc/$tool
done
export PATH="$WORK/tc:$PATH"
SYS="$WORK/sysroot"

# --- ptybridge ---------------------------------------------------------------
cc -static -O2 -Wall "$ROOT/native/ptybridge.c" -o ptybridge
python3 -m ziglang objcopy --strip-all ptybridge ptybridge.stripped

# --- zlib --------------------------------------------------------------------
if [ ! -f "$SYS/lib/libz.a" ]; then
  [ -d zlib ] || git clone -q --depth 1 --branch "$ZLIB_TAG" https://github.com/madler/zlib.git zlib
  (cd zlib && CC=cc AR=ar RANLIB=ranlib CFLAGS="-O2 -fPIC" ./configure --static --prefix="$SYS" >/dev/null && make -j"$(nproc)" libz.a >/dev/null && make install >/dev/null)
fi

# --- ncurses (wide chars, terminal definitions compiled in) -------------------
if [ ! -f "$SYS/lib/libncursesw.a" ]; then
  [ -d ncurses ] || git clone -q --depth 1 https://github.com/mirror/ncurses.git ncurses
  (cd ncurses && CC=cc AR=ar RANLIB=ranlib CFLAGS="-O2 -fPIC" ./configure \
      --host=aarch64-linux-musl --build=x86_64-linux-gnu --prefix="$SYS" \
      --enable-widec --without-shared --without-debug --without-ada --without-cxx \
      --without-cxx-binding --without-manpages --without-progs --without-tests \
      --disable-database --with-fallbacks=xterm-256color,xterm,vt100,linux,dumb \
      --enable-pc-files=no --disable-stripping --with-build-cc=gcc >/dev/null \
    && make -j"$(nproc)" >/dev/null && make install >/dev/null)
fi

# --- CPython -----------------------------------------------------------------
if [ ! -f cpython/python ]; then
  [ -d cpython ] || git clone -q --depth 1 --branch "$PY_TAG" https://github.com/python/cpython.git cpython
  cat > config.site <<'EOF'
ac_cv_file__dev_ptmx=yes
ac_cv_file__dev_ptc=no
ac_cv_buggy_getaddrinfo=no
EOF
  (cd cpython && CONFIG_SITE="$WORK/config.site" CC=cc AR=ar RANLIB=ranlib READELF=true \
    CFLAGS="-O2" CPPFLAGS="-I$SYS/include -I$SYS/include/ncursesw" LDFLAGS="-L$SYS/lib -static" \
    ZLIB_CFLAGS="-I$SYS/include" ZLIB_LIBS="-L$SYS/lib -lz" \
    CURSES_CFLAGS="-I$SYS/include/ncursesw -DNCURSES_WIDECHAR=1" CURSES_LIBS="-L$SYS/lib -lncursesw" \
    PANEL_CFLAGS="-I$SYS/include/ncursesw" PANEL_LIBS="-L$SYS/lib -lpanelw" \
    ./configure --host=aarch64-linux-musl --build=x86_64-linux-gnu --with-build-python=python3.13 \
      --prefix=/oppc --disable-shared --disable-test-modules --without-ensurepip --disable-ipv6 >/dev/null
    # Link every extension module into the one binary; drop the ones whose
    # libraries we do not ship.
    sed -i -E 's/^(_ctypes|_lzma|readline|_uuid) /#\1 /; s/^\*shared\*/*static*/' Modules/Setup.stdlib
    sh Modules/makesetup -c Modules/config.c.in -s Modules -m Makefile.pre \
      Modules/Setup.local Modules/Setup.stdlib Modules/Setup.bootstrap Modules/Setup >/dev/null
    make -j"$(nproc)" python >/dev/null 2>&1
    make pybuilddir.txt >/dev/null 2>&1 || true)
fi
python3 -m ziglang objcopy --strip-all cpython/python python.stripped

# --- standard library zip ------------------------------------------------------
python3 "$ROOT/native/pack_stdlib.py" "$WORK/cpython" "$WORK/python313.zip"

# --- install into the app tree ---------------------------------------------
# Executables ride along as "native libraries" so Android unpacks them into a
# directory it allows programs to run from, on every Android version.
mkdir -p "$ROOT/app/jniLibs/arm64-v8a" "$ROOT/app/assets/runtime"
cp ptybridge.stripped "$ROOT/app/jniLibs/arm64-v8a/libptybridge.so"
cp python.stripped "$ROOT/app/jniLibs/arm64-v8a/libpython3.so"
cp python313.zip "$ROOT/app/assets/runtime/python313.zip"
echo "native build done"
