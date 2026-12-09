# COLOR REACTOR – MATCH OR DIE

**Color Reactor – Match or Die** is a fast-paced HTML5 Canvas arcade reflex game built with Vanilla ES6+ JavaScript, Web Audio API synthesis, and LocalStorage persistence.

## Features

- **Accessible 4-Color Reactor:** Cyan (`◆`), Magenta (`▲`), Yellow (`●`), and Green (`★`) quadrants with smooth spring rotation.
- **3 Game Modes:** Classic (3 lives), Survival (1 life, fast ramp), and Challenge (patterns & sequences).
- **6 Special Energy Balls:** Golden Orb (`+50`), Slow Mo, Shield, Freeze, 2X Score, and Chaos (temporary reverse rotation).
- **Combos & Scoring:** `+10` match, `+15` perfect timing bonus, streak bonuses (`+25` at 3, `+50` at 5, `+100` at 10), `+100` wave complete, and up to `5x` combo multiplier.

## Controls

- **Desktop:** `A` / `ArrowLeft` (rotate left), `D` / `ArrowRight` (rotate right), `Space` (180° flip), `P` (Pause), `M` (Mute).
- **Mobile:** Tap left/right side of the arena, swipe left/right, or use the on-screen rotation buttons.

## Run Locally

```powershell
py -m http.server 5500 --directory common
```

Open `http://localhost:5500/` and select **Color Reactor**, or open `http://localhost:5500/games/color-reactor/index.html` directly.

## Public Integration API

```javascript
import { createColorReactorGame } from "./games/color-reactor/game.js";

const game = createColorReactorGame(document.getElementById("mount"), {
  soundEnabled: true,
  onScoreChange(score) {},
  onGameOver(stats) {},
  onExit() {
    game.destroy();
  }
});
```

Returned methods: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
