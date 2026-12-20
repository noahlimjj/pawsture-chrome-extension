# PosturePal — Cute Cat Posture Breaks

A minimal, local-first Chrome extension (Manifest V3) featuring a cute animated cat that reminds you to take quick 30-second desk posture resets.

## Features
- **Animated minimalist cat** demonstrating easy posture exercises:
  - Chin Tucks
  - Wall Angels
  - Shoulder Rolls
  - Chest Opener
  - Seated Cat-Cow
  - Gentle Neck Tilt
  - Optional 20-20-20 Eye Rest
- **30-second guided reset** with live pacing cues and countdown progress bar.
- **Meow & dance alerts:** Synthesized Web Audio cat meow (works even when the popup is closed via MV3 Offscreen Audio) plus a dancing cat animation when it's time to move.
- **Custom reminder frequency:** Presets (`10m–60m`) or any custom interval (`1–180 min`), plus 5-minute snooze.
- **Toolbar status badge:** Shows `ON` while a work session is active and `DUE` when a break is ready.
- **100% local & private:** Uses only `chrome.storage.local`, `alarms`, `notifications`, and `offscreen`. No accounts, no tracking, no website access.

## Install locally in Chrome
1. Clone or download this repository.
2. Open `chrome://extensions`.
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select this folder.
5. Pin **PosturePal** to your Chrome toolbar and click **Start**.
