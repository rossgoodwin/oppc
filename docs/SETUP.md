# Setting up a phone

There are two ways to run OPPC Desk.

**Try it** as an ordinary app on any phone with Android 7 or newer and a 64-bit
processor. Nothing gets wiped. Good for a phone you also use for other things.

**Hand the phone over** (desk mode). After a factory reset, the desk becomes
the phone's *device owner*: the phone starts straight into the desk, and the
home and recent-apps buttons stay inside it. Use this on a phone that will be
a learner's computer.

## Try it (no wipe)

1. Copy `oppc-desk.apk` to the phone, open it, and allow installing from that
   source when Android asks. Or, from a computer: `adb install oppc-desk.apk`.
2. Open **OPPC Desk**.
3. Optional: in the desk, Setup (F7) > This phone > Home screen, and pick
   OPPC Desk as the home app. Pick your old launcher there to switch back.

## Hand the phone over (desk mode)

You need a computer with Android's `adb` tool
([platform-tools](https://developer.android.com/tools/releases/platform-tools))
and a USB cable.

1. **Back up** anything you want from the phone. The next step erases it.
2. **Factory reset**: Settings > System > Reset options > Erase all data.
3. **Set up the phone without an account.** Go through the setup screens, but
   **skip signing in to Google** (and any other account). Android refuses a
   device owner on a phone that has accounts. Wi-Fi is optional.
4. **Turn on USB debugging**: Settings > About phone, tap *Build number* seven
   times. Then Settings > System > Developer options > USB debugging: on.
5. **Plug the phone into the computer** and accept the "Allow USB debugging?"
   prompt on the phone.
6. **Run** from the project folder:

   ```sh
   tools/takeover.sh path/to/oppc-desk.apk
   ```

   That installs the app and runs:

   ```sh
   adb shell dpm set-device-owner org.oppc.desk/.AdminReceiver
   ```

7. The desk opens and asks the learner's name. From now on the phone starts
   into the desk.

You can turn USB debugging off again afterwards.

### Owner controls

In the desk, Setup (F7) > This phone:

- **Desk mode** on/off. Off lets other apps open (for Wi-Fi settings, say).
- **Owner PIN** protects these switches. With no PIN, anyone can change them,
  which suits a phone that belongs to the learner.
- **Give the phone back** removes the device-owner role for good. The desk and
  everyone's files stay; the phone works like normal Android again. Setting up
  desk mode again needs another factory reset.

## Keyboard and mouse

Pixel phones from the Pixel 1 on have USB-C. A USB-C OTG adapter (or a small
USB-C hub) lets you plug in an ordinary USB keyboard and mouse. Bluetooth
keyboards work too. With a hub that has power pass-through, the phone can
charge at the same time.

Without a keyboard, the desk shows a row of touch keys (Esc, Tab, Ctrl,
arrows) above the bottom line.

## Phones tested and expected

| Phone | Android | Status |
| --- | --- | --- |
| Pixel (2016) | 7.1 to 10 | target floor, needs testing |
| Pixel 2 XL | 8 to 11 | needs testing |
| Pixel 8 Pro | 14+ | needs testing; use "Try it", not desk mode, on a phone you use daily |
| Galaxy S6 | 5 to 7 | 64-bit, but most S6 units stop at Android 7.0: should install, untested |

Phones with Android 6 or older, or 32-bit-only processors, are not supported
by this build.
