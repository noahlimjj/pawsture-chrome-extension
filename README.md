# Pawsture — Desk Cat Posture Breaks

Stretch to feed your desk cat. A minimal, local-first Chrome extension (Manifest V3) featuring an animated cat that works at a tiny laptop alongside you, meows and dances when it's time for a posture break, and reacts to whether you feed him.

## Features
- **Work together mode:** While you're working, your cat types on a tiny laptop right next to your timer — zero exercise clutter until break time.
- **Meow & dance breaks:** When the timer goes off, the cat meows (even when the popup is closed, via MV3 Offscreen Audio) and dances to remind you to stretch.
- **Guided posture resets with rep targets:** Animated cat demonstrates easy desk exercises with clear rep counts and a live 30-second rep pacer:
  - Chin Tucks (`10 slow reps · 30s`)
  - Wall Angels (`8 slow reps · 30s`)
  - Shoulder Rolls (`10 smooth rolls · 30s`)
  - Chest Opener (`5 deep breaths · 30s`)
  - Seated Cat-Cow (`6 slow reps · 30s`)
  - Gentle Neck Tilt (`3 each side · 30s`)
  - Optional 20-20-20 Eye Rest (`10 slow blinks · 30s`)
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
5. Pin **Pawsture** to your Chrome toolbar and click **Start working**.
