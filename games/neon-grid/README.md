# NEON GRID – LASER LOGIC

**Neon Grid – Laser Logic** is an HTML5 Canvas optical laser reflection puzzle game built with Vanilla ES6+ JavaScript, Web Audio API synthesis, and LocalStorage persistence.

## Features

- **50+ Solvable Optical Levels:** Scales from `4x4` mirror puzzles up to `8x8` multi-target, splitter, prism, and blocker networks.
- **Directional Raytracer:** Real-time beam tracing with loop detection across mirrors, splitters, prisms, and colored targets.
- **4 Game Modes:** Classic Campaign, Time Attack, Move Challenge, and Daily Puzzle.
- **Hint Solver & Star Ratings:** `H` reveals one valid mirror rotation; earn `1–3 ★` based on moves and hints used.

## Controls

- **Desktop:** Left-click to rotate CW, Right-click or `Shift`+Click to rotate CCW, `R` Restart, `H` Hint, `P` Pause, `M` Mute.
- **Mobile:** Tap mirrors to rotate; toggle `REV: ON` for counterclockwise rotation.

## Run Locally

```powershell
py -m http.server 5500 --directory common
```

Open `http://localhost:5500/` and select **Neon Grid**, or open `http://localhost:5500/games/neon-grid/index.html` directly.

## Public Integration API

```javascript
import { createNeonGridGame } from "./games/neon-grid/game.js";

const game = createNeonGridGame(document.getElementById("mount"), {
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
