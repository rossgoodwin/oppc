#!/usr/bin/env bash
# Builds dist/oppc-desk.apk without Gradle, from the plain Android SDK tools.
#
# Needs (Ubuntu/Debian): aapt android-sdk-platform-23 dalvik-exchange
#                         apksigner zipalign openjdk (javac)
#   sudo apt install aapt android-sdk-platform-23 dalvik-exchange apksigner zipalign default-jdk
#
# Run native/build-native.sh first (Python + pty helper) and, if you changed
# the UI libraries, `npm install && npm run build` in ui-src/.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
SDK="${ANDROID_SDK:-/usr/lib/android-sdk}"
ANDROID_JAR="${ANDROID_JAR:-$SDK/platforms/android-23/android.jar}"
DX="${DX:-$(command -v dalvik-exchange || echo "$SDK/build-tools/debian/dx")}"
OUT="$ROOT/build"
DIST="$ROOT/dist"
APP="$ROOT/app"

for f in "$APP/jniLibs/arm64-v8a/libpython3.so" "$APP/jniLibs/arm64-v8a/libptybridge.so" \
         "$APP/assets/runtime/python313.zip" "$APP/assets/ui/vendor.js"; do
  [ -f "$f" ] || { echo "missing $f (run native/build-native.sh and the ui-src build)"; exit 1; }
done

rm -rf "$OUT" && mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/apk" "$DIST"

echo "1/6 resources"
aapt package -f -m -J "$OUT/gen" -M "$APP/AndroidManifest.xml" -S "$APP/res" \
  -I "$ANDROID_JAR" -F "$OUT/apk/base.apk" -A "$APP/assets" -0 zip

echo "2/6 java"
find "$APP/src" "$OUT/gen" -name '*.java' > "$OUT/sources.txt"
javac -nowarn -Xlint:-options -source 8 -target 8 -encoding UTF-8 \
  -bootclasspath "$ANDROID_JAR" -d "$OUT/classes" @"$OUT/sources.txt"

echo "3/6 dex"
"$DX" --dex --min-sdk-version=24 --output="$OUT/apk/classes.dex" "$OUT/classes"

echo "4/6 assemble"
( cd "$OUT/apk" && zip -q -u base.apk classes.dex )
mkdir -p "$OUT/apk/lib"
cp -r "$APP/jniLibs/." "$OUT/apk/lib/"
( cd "$OUT/apk" && zip -q -r -u base.apk lib )

echo "5/6 align"
zipalign -f -p 4 "$OUT/apk/base.apk" "$OUT/aligned.apk"

echo "6/6 sign"
KEY="${OPPC_KEYSTORE:-$ROOT/.keys/oppc-dev.jks}"
if [ ! -f "$KEY" ]; then
  mkdir -p "$(dirname "$KEY")"
  keytool -genkeypair -keystore "$KEY" -storepass oppc-dev -keypass oppc-dev -alias oppc \
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=OPPC Development" >/dev/null 2>&1
fi
apksigner sign --ks "$KEY" --ks-pass pass:"${OPPC_KEYPASS:-oppc-dev}" --ks-key-alias oppc \
  --min-sdk-version 24 --out "$DIST/oppc-desk.apk" "$OUT/aligned.apk"
apksigner verify "$DIST/oppc-desk.apk"
ls -la "$DIST/oppc-desk.apk"
