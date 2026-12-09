# NEON MERGE – ENERGY FUSION

**Neon Merge – Energy Fusion** is an HTML5 Canvas number-merging puzzle game built with Vanilla ES6+ JavaScript, Web Audio API synthesis, and LocalStorage persistence.

## Features

- **3 Grid Sizes:** `4x4` Classic, `5x5` Extended, `6x6` Expert.
- **4 Game Modes:** Classic (reach 2048), Time Attack (90s Blitz), Move Limit (60 moves), and Endless.
- **Power-Ups & Undo:** `UNDO`, `REMOVE` (tap any tile), `SHUFFLE`, `UPGRADE` (doubles lowest tile), and `2X NEXT`.
- **Combo Multipliers:** Consecutive merge turns build up to a `5x` score multiplier with milestone bonuses (`128`, `512`, `2048`, new personal record).

## Controls

- **Desktop:** Arrow Keys or `WASD` to slide tiles, `P` Pause, `R` Restart, `M` Mute.
- **Mobile:** Swipe in any of the 4 directions.

## Run Locally

```powershell
py -m http.server 5500 --directory common
```

Open `http://localhost:5500/` and select **Neon Merge**, or open `http://localhost:5500/games/neon-merge/index.html` directly.

## Public Integration API

```javascript
import { createNeonMergeGame } from "./games/neon-merge/game.js";

const game = createNeonMergeGame(document.getElementById("mount"), {
  soundEnabled: true,
  onScoreChange(score) {},
  onTileMerge(value) {},
  onGameOver(stats) {},
  onExit() {
    game.destroy();
  }
});
```

Returned methods: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
