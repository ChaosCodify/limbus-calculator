> **Archived.** I stopped work on this on 14 December 2026. The code stays
> readable and the history stays; I do not plan changes. My current projects are
> on [my profile](https://github.com/ChaosCodify?tab=repositories).

System.Object[]

[![Ko-fi](https://img.shields.io/badge/Ko--fi-Support%20Me-ff5e5b?logo=ko-fi&logoColor=white)](https://ko-fi.com/chaoscodify)


Desktop calculator (Electron) for Limbus Company. First tool in what's meant to
become a small toolkit — the sidebar already has placeholder slots for more.

## Setup (Windows)

1. Install [Node.js](https://nodejs.org/) if you don't have it (any recent LTS).
2. Double-click **`build.bat`**. It installs dependencies and builds a portable
   `.exe` into the `dist` folder — no installer, just a single file you can run
   anywhere or move to a USB stick.
3. For quick testing while you tweak things without rebuilding the exe every
   time, use **`dev.bat`** instead — it just launches the app via `npm start`.

## What it does

**Shard Calculator** — Egoshard crates give a random 1–3 shards each (avg 2).
Enter what you currently have and a target total, and it works out:
- Expected crates to open (at average yield)
- Best case / worst case crate counts
- A recommended count with a 15% buffer for bad luck

The min/max yield per crate is editable under "Adjust crate yield range" in
case you're calculating something with a different drop range.

## Theming

Gear icon (bottom of sidebar) → set a custom background wallpaper (e.g. Limbus
splash art), adjust how dark the overlay is so text stays readable, and pick
an accent color. Settings persist between launches (stored in your Electron
userData folder, not inside this project folder).

## Ideas for future calculators

Based on how shards/threads actually work in-game, worth considering next:

- **Uptie / Threadspin cost planner** — thread costs scale with rarity and
  target Uptie tier; a planner could total up thread needed across multiple
  IDs/EGOs at once.
- **Egoshard → Thread converter** — thread comes from egoshards 1:1, plus 50%
  auto-conversion of leftover shards at season end. Could help decide how much
  to manually convert vs. hold.
- **Mirror Dungeon shard tracker** — dungeons offer a choice of 5 random
  egoshards or 3 of one character; a running tracker could help decide which
  to pick based on what you're saving toward.
- **Dispenser exchange calculator** — shards needed to redeem an Identity/EGO
  outright from the Dispenser, factoring in what you already have.

Let me know which of these (if any) sounds most useful and I'll build it out
next — I didn't want to guess at exact in-game thread/shard costs since they
vary by rarity and shift with balance patches.
