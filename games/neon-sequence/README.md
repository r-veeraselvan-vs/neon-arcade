# NEON SEQUENCE – MEMORY REACTOR

**Neon Sequence – Memory Reactor** is an HTML5 Canvas memory sequence arcade game built with Vanilla ES6+ JavaScript, Web Audio API synthesis, and LocalStorage persistence.

## Features

- **4 Colored Reactor Pads:** Cyan (`1`), Magenta (`2`), Yellow (`3`), Green (`4`), each with its own Web Audio frequency.
- **4 Game Modes:** Classic (1 mistake ends run), Survival (3 lives), Time Attack (75s blitz), and Daily Challenge (deterministic daily seed).
- **Power-Ups:** `REPLAY` (`Space`), `SHIELD` (blocks 1 mistake), `SLOW` (slower playback), and `HINT` (flashes next expected pad).
- **Special Challenge Rounds:** Every 4th round triggers a **REVERSE** round where the sequence must be repeated backward!

## Controls

- **Desktop:** Click pads or press `1`, `2`, `3`, `4`. Press `Space` to Replay, `P` Pause, `M` Mute.
- **Mobile:** Tap the 4 large reactor pads directly.

## Run Locally

```powershell
py -m http.server 5500 --directory common
```

Open `http://localhost:5500/` and select **Neon Sequence**, or open `http://localhost:5500/games/neon-sequence/index.html` directly.

## Public Integration API

```javascript
import { createNeonSequenceGame } from "./games/neon-sequence/game.js";

const game = createNeonSequenceGame(document.getElementById("mount"), {
  soundEnabled: true,
  onScoreChange(score) {},
  onRoundComplete(round) {},
  onGameOver(stats) {},
  onExit() {
    game.destroy();
  }
});
```

Returned methods: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
