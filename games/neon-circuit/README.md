# NEON CIRCUIT – CONNECT THE ENERGY

**Neon Circuit – Connect the Energy** is an HTML5 Canvas circuit connection puzzle game built with Vanilla ES6+ JavaScript, Web Audio API synthesis, and LocalStorage persistence.

## Features

- **50+ Guaranteed-Solvable Levels:** Scales from `4x4` intro grids up to `8x8` multi-source, multi-target, locked-tile, and timed/move-limited puzzles.
- **4 Game Modes:** Classic Campaign, Time Attack, Move Challenge, and Daily Puzzle.
- **Hint Solver:** Reveals one valid tile rotation (`H` or Hint button) without auto-completing the board.
- **Star Ratings & Scoring:** `+100` level clear, `+50` per target, `+100` perfect moves, `+50` no-hint bonus, `+10` per unused move, and `1–3 ★` rating saved in LocalStorage.

## Controls

- **Desktop:** Left-click to rotate CW, Right-click or `Shift`+Click to rotate CCW, `R` Restart, `H` Hint, `P` Pause, `M` Mute.
- **Mobile:** Tap tiles to rotate; toggle `REV: ON` for counterclockwise rotation.

## Run Locally

```powershell
py -m http.server 5500 --directory common
```

Open `http://localhost:5500/` and select **Neon Circuit**, or open `http://localhost:5500/games/neon-circuit/index.html` directly.

## Public Integration API

```javascript
import { createNeonCircuitGame } from "./games/neon-circuit/game.js";

const game = createNeonCircuitGame(document.getElementById("mount"), {
  soundEnabled: true,
  onScoreChange(score) {},
  onLevelComplete(level, stats) {},
  onGameOver(stats) {},
  onExit() {
    game.destroy();
  }
});
```

Returned methods: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
