# SNAKE REACTOR – SURVIVAL SNAKE

**Snake Reactor – Survival Snake** is a cyberpunk HTML5 Canvas survival arcade game built with Vanilla ES6+ modules, Web Audio API synthesis, and LocalStorage persistence.

## Features

- **3 Game Modes:** Classic Mode, Survival Mode, and Endless Reactor — each with independent high-score tracking.
- **Dynamic Hazards:** Reactor Blocks, Moving Energy Mines, Laser Walls, Plasma Zones, Magnetic Fields, and Rare Reactor Cores.
- **5 Power-Ups:** Shield (`SHD`), Speed Boost (`SPD`), Slow Motion (`SLW`), Double Score (`2X`), and Ghost Mode (`GHT`).
- **60 FPS Engine:** Fixed-timestep simulation with smooth visual interpolation, DPR-aware Canvas scaling, and object-pooled particles.
- **Responsive Controls:** Keyboard (`WASD` / Arrows / `Space` / `R` / `Esc`), mobile swipe gestures, and an on-screen touch D-pad.

## How to Launch

### Standalone Mode
Serve `common/` via a local HTTP server (required for ES modules):

```powershell
py -m http.server 5500 --directory common
```

Open `http://localhost:5500/games/snake-reactor/index.html` or launch **Snake Reactor** directly from the **NEON ARCADE** homepage at `http://localhost:5500/`.

## Folder Structure

```text
common/games/snake-reactor/
├── index.html
├── README.md
├── css/
│   ├── style.css
│   ├── animations.css
│   └── responsive.css
├── js/
│   ├── main.js
│   ├── game.js
│   ├── snake.js
│   ├── renderer.js
│   ├── input.js
│   ├── obstacles.js
│   ├── powerups.js
│   ├── particles.js
│   ├── audio.js
│   ├── storage.js
│   └── ui.js
└── assets/
    ├── images/
    ├── sounds/
    └── icons/
        └── favicon.svg
```

## Public Integration API

All CSS classes are namespaced with `.snake-reactor-*` so the game can be embedded into any parent portal container without style collisions.

```javascript
import { createSnakeReactorGame } from "./games/snake-reactor/js/main.js";

const container = document.getElementById("game-mount");
const game = createSnakeReactorGame(container, {
  soundEnabled: true,
  onScoreChange(score) {
    console.log("Score:", score);
  },
  onGameOver(stats) {
    console.log("Game Over:", stats);
  },
  onExit() {
    game.destroy();
  }
});

// Lifecycle methods:
// game.start();
// game.pause();
// game.resume();
// game.restart();
// game.destroy();
```

## Troubleshooting

- **Blank page or CORS error on `file://`:** ES6 modules require HTTP. Always run through `py -m http.server 5500 --directory common` or a web host.
- **No sound:** Audio initializes on the first user click/keypress per browser autoplay policy. Check that `SOUND: ON` is active in the header.
