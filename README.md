# PosturePal — Cute Cat Posture Companion

A minimal, local-first Chrome extension (Manifest V3) featuring a cute animated cat that works at a tiny laptop alongside you, dances and meows when it's time for a 30-second posture break, and reacts to whether you feed him!

## Features
- **Work together mode:** While you're working, your cat types on a tiny laptop right next to your timer — zero exercise clutter until break time.
- **Meow & dance breaks:** When the timer goes off, the cat meows (even when the popup is closed, via MV3 Offscreen Audio) and dances to remind you to stretch.
- **30-second guided posture resets:** Animated cat demonstrates easy desk exercises (Chin Tucks, Wall Angels, Shoulder Rolls, Chest Opener, Seated Cat-Cow, Gentle Neck Tilt, plus optional 20-20-20 Eye Rest).
- **Feed & mood system:**
  - Complete a break → **feed the cat** a fish treat and he smiles happily (`yum~`).
  - Skip or ignore breaks → he gets **angry** (`hmph!`) and then **sad & hungry** (`hungry...`).
- **Custom reminder frequency:** Presets (`10m–60m`) or any custom interval (`1–180 min`).
- **100% local & private:** Uses only `chrome.storage.local`, `alarms`, `notifications`, and `offscreen`. No accounts, no tracking, no website access.

## Install locally in Chrome
1. Clone or download this repository.
2. Open `chrome://extensions`.
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select this folder.
5. Pin **PosturePal** to your Chrome toolbar and click **Start working**.
