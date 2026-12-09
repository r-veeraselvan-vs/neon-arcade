# NEON COLLAPSE – COLOR BLAST

**Neon Collapse – Color Blast** is an HTML5 Canvas color-matching block puzzle game built with Vanilla ES6+ JavaScript, Web Audio API synthesis, and LocalStorage persistence.

## Features

- **BFS Group Matching:** Click or tap connected groups of 2+ matching blocks (horizontal/vertical) with live hover preview.
- **Special Blocks & Chain Reactions:** Bombs (`💣` 3x3), Row Blasters (`↔`), Column Blasters (`↕`), and Lightning (`⚡` clears all of one color).
- **5 Game Modes & 50+ Levels:** Classic, Move Challenge (50+ levels), Time Attack (75s), Endless (auto-refill), and Daily Challenge.
- **Power-Ups:** `BOMB`, `BLAST` (Color Blast), `ROW`, `SHUFFLE`, and `HINT`.

## Controls

- **Desktop:** Hover & click groups, or navigate with Arrow Keys + `Enter`/`Space`. `P` Pause, `R` Restart, `M` Mute.
- **Mobile:** Tap connected groups directly; use power-up buttons below the board.

## Run Locally

```powershell
py -m http.server 5500 --directory common
```

Open `http://localhost:5500/` and select **Neon Collapse**, or open `http://localhost:5500/games/neon-collapse/index.html` directly.

## Public Integration API

```javascript
import { createNeonCollapseGame } from "./games/neon-collapse/game.js";

const game = createNeonCollapseGame(document.getElementById("mount"), {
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
