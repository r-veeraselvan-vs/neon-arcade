# NEON DRIFT – HIGHWAY RUSH

**Neon Drift – Highway Rush** is an HTML5 Canvas cyberpunk highway racing game built with Vanilla ES6+ JavaScript, Web Audio API synthesis, and LocalStorage persistence.

## Features

- **8 Unlockable Vehicles:** Spectre GT, Cyber Viper, Pulse Coupé, Nova Interceptor, Apex Phantom, Volt Striker, Hyperion X, and Omega Hypercar.
- **5 Upgrades:** Engine, Handling, Brakes, Nitro Tank, and Durability.
- **5 Game Modes:** Endless Highway, Time Trial, Traffic Challenge, Police Escape, and Daily Challenge.
- **Near-Miss & Police Pursuit:** Thread close passes for up to `5x` combo multipliers and outrun flashing police interceptors.

## Controls

- **Desktop:** `W`/`↑` Accelerate, `S`/`↓` Brake, `A`/`←` & `D`/`→` Steer, `Shift` Nitro, `Space` Drift, `Esc` Pause.
- **Mobile:** Touch buttons (`←`, `→`, `BRAKE`, `DRIFT`, `NITRO`, `GAS`).

## Run Locally

```powershell
py -m http.server 5500 --directory common
```

Open `http://localhost:5500/` and select **Neon Drift**, or open `http://localhost:5500/games/neon-drift/index.html` directly.

## Public Integration API

```javascript
const game = window.createNeonDriftGame(document.getElementById("mount"), {
  soundEnabled: true,
  onScoreChange(score) {},
  onDistanceChange(distance) {},
  onGameOver(result) {},
  onExit() {
    game.destroy();
  }
});
```

Returned methods: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
