# NEON RUSH – LASER ESCAPE

**Neon Rush – Laser Escape** is a fast-paced cyberpunk HTML5 Canvas survival game built with Vanilla ES6+ JavaScript, Web Audio API synthesis, and LocalStorage persistence.

## Features

- **3 Game Modes:** Classic, Survival, and Endless — each with independent high-score tracking.
- **5 Hazard Types:** Warning Laser Beams, Falling Energy Blocks, Moving Barriers, Energy Mines, and Rotating Lasers.
- **6 Power-Ups:** Shield (`SHD`), Speed Boost (`SPD`), Slow Motion (`SLW`), Magnet (`MAG`), Double Score (`2X`), and Invincibility (`INV`).
- **Combo & Skill Scoring:** Survival points (`+1/s`), Coins (`+10`/`+25`/`+50`), Near Miss (`+5`), Wave Clear (`+20`), and up to `5x` combo multiplier.
- **Responsive Controls:** `ArrowLeft`/`ArrowRight` or `A`/`D`, `Space` (Pause), `R` (Restart), pointer drag/swipe, and mobile Left/Right touch buttons.

## How to Run

Serve `common/` via HTTP:

```powershell
py -m http.server 5500 --directory common
```

Open `http://localhost:5500/` and select **Neon Rush**, or open `http://localhost:5500/games/neon-rush/index.html` directly.

## Public Integration API

```javascript
import { createNeonRushGame } from "./games/neon-rush/game.js";

const game = createNeonRushGame(document.getElementById("mount"), {
  soundEnabled: true,
  onScoreChange(score) {},
  onGameOver(stats) {},
  onExit() {
    game.destroy();
  }
});
```

Returned instance methods: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
