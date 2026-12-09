# NEON DROP

**NEON DROP** is a fast-paced futuristic HTML5 Canvas vertical survival arcade game built with pure HTML5, CSS3, Vanilla JavaScript (ES6+), and the Web Audio API.

No frameworks, no build tools, and no backend required — open `index.html` in any modern browser to play.

---

## How to Run

1. Open `neon-drop/index.html` directly in a modern browser (Chrome, Edge, Firefox, Safari).
2. *(Optional)* Serve locally with any static HTTP server:
   ```bash
   npx serve neon-drop
   ```
   or
   ```bash
   python -m http.server 8080 --directory neon-drop
   ```

---

## Project Structure

```text
neon-drop/
│
├── index.html          # Main layout, HUD, and state overlays
├── style.css           # Futuristic neon styling and responsive layout
├── game.js             # Canvas engine, physics, procedural obstacles, scoring
├── audio.js            # Web Audio API programmatic sound synthesizer
├── README.md           # Documentation
└── assets/
    └── favicon.svg     # Neon orb SVG icon
```

---

## Controls

### Desktop
- **Move Left:** `←` (Arrow Left) or `A`
- **Move Right:** `→` (Arrow Right) or `D`
- **Pause / Resume:** `Space`
- **Start / Restart:** `Enter`

### Mobile / Touch
- **Move Left:** Touch and hold the **left half** of the gameplay area
- **Move Right:** Touch and hold the **right half** of the gameplay area
- Supports `pointerdown`, `pointermove`, `pointerup`, and touch prevention to avoid accidental scrolling.

---

## Scoring System

- **Survival:** `+1` point per second survived.
- **Gems:** `+10` base points per collected gem (scaled by active combo multiplier).
- **Combo Bonus:** `+5` bonus points every `5` consecutive gems.
- **Section Clear:** `+25` bonus points for passing narrow/gauntlet obstacle sections.
- **Combo Multiplier:**
  - `1x` initially
  - `2x` at `5` consecutive gems
  - `3x` at `10+` consecutive gems
  - Resets to `1x` if a gem scrolls off-screen uncollected or the 5-second combo window expires.
- **Best Score:** Persisted automatically in `localStorage`.

---

## Difficulty Progression

- **Every 15 seconds:**
  - World scroll speed increases by ~10% (capped at `2.1x` for fairness).
  - Safe passage widths narrow gradually (capped at a passable minimum).
  - Moving obstacle speed and wave frequency increase.
- **Every 60 seconds:**
  - Unlocks advanced gauntlet obstacle combinations (barriers paired with spike hazards).

---

## Power-Ups

- **Shield (`S`):** Absorbs one obstacle collision; lasts `5` seconds.
- **Slow Motion (`T`):** Reduces world scroll speed; lasts `4` seconds.
- **Magnet (`M`):** Pulls nearby gems toward the player; lasts `6` seconds.

---

## Sound Controls

All sound effects (start, gem chime, combo arpeggio, power-up, collision, game over, UI click) are synthesized live using the **Web Audio API**.

- Click the **speaker icon** in the top-right HUD or the **SOUND: ON / OFF** button on the main menu to mute or unmute at any time.
- Audio initializes safely after your first interaction and never blocks gameplay if muted or unsupported.
