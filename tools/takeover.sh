#!/usr/bin/env bash
# Hands a freshly reset Android phone to OPPC Desk.
#
# Before running: factory-reset the phone, skip adding a Google account
# during setup, turn on USB debugging, and plug the phone into this
# computer. Full steps: docs/SETUP.md
#
#   tools/takeover.sh [path/to/oppc-desk.apk]
set -euo pipefail
APK="${1:-$(dirname "$0")/../dist/oppc-desk.apk}"
command -v adb >/dev/null || { echo "adb is missing. Install Android platform-tools first."; exit 1; }
[ -f "$APK" ] || { echo "No APK at $APK"; exit 1; }

echo "Waiting for the phone (accept the USB debugging prompt on its screen)..."
adb wait-for-device

accounts=$(adb shell dumpsys account 2>/dev/null | grep -c 'Account {' || true)
if [ "${accounts:-0}" -gt 0 ]; then
  echo "This phone has $accounts account(s) signed in. Android only allows a device"
  echo "owner on a phone with no accounts. Remove them in Settings > Accounts, or"
  echo "factory-reset and skip the Google sign-in, then run this again."
  exit 1
fi

echo "Installing $(basename "$APK")..."
adb install -r "$APK"

echo "Making the desk the device owner..."
adb shell dpm set-device-owner org.oppc.desk/.AdminReceiver

echo "Starting the desk..."
adb shell am start -n org.oppc.desk/.MainActivity >/dev/null
echo "Done. The phone now starts into the desk. To undo: Setup (F7) > This phone >"
echo "Give the phone back, or factory-reset the phone."
