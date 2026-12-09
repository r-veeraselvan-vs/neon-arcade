# PULSE BREAKER – BRICK CHAOS

**Pulse Breaker – Brick Chaos** is an HTML5 Canvas neon brick-breaker arcade game built with Vanilla ES6+ JavaScript, Web Audio API synthesis, and LocalStorage persistence.

## Features

- **10+ Levels:** 10 handcrafted brick formations plus procedural levels for Level 11+ (with Bonus Stages every 5 levels).
- **7 Block Types:** Standard (`+10`), Strong (`+25`), Armored (`+40`), Moving (`+30`), Explosive (`+50` chain reaction), Bonus (`+100`), and Indestructible Steel obstacles.
- **9 Power-Ups:** Multi-Ball (`MUL`), Expand (`EXP`), Laser Paddle (`LSR`), Slow Ball (`SLW`), Fireball (`FIR`), Shield (`SHD`), Magnet (`MAG`), 2X Score (`2X`), and Extra Life (`+HP`).
- **Combo Multiplier:** Destroy consecutive bricks for up to `5x` multiplier.

## Controls

- **Desktop:** Move paddle with Mouse or `A`/`D` / `ArrowLeft`/`ArrowRight`, `Space` to launch ball, `P` Pause, `M` Mute.
- **Mobile:** Touch & drag paddle, tap arena or **LAUNCH BALL** button.

## Run Locally

```powershell
py -m http.server 5500 --directory common
```

Open `http://localhost:5500/` and select **Pulse Breaker**, or open `http://localhost:5500/games/pulse-breaker/index.html` directly.

## Public Integration API

```javascript
import { createPulseBreakerGame } from "./games/pulse-breaker/game.js";

const game = createPulseBreakerGame(document.getElementById("mount"), {
  soundEnabled: true,
  onScoreChange(score) {},
  onLevelChange(level) {},
  onGameOver(stats) {},
  onExit() {
    game.destroy();
  }
});
```

Returned methods: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
