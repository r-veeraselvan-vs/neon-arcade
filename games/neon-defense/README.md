# NEON DEFENSE – TOWER WARS

**Neon Defense – Tower Wars** is a cyberpunk tower-defense strategy game built with HTML5 Canvas, Vanilla ES6+ JavaScript, Web Audio API synthesis, and LocalStorage persistence.

## Features

- **10 Handcrafted Maps:** Distinct tactical paths, spawn points, and blocked terrain.
- **6 Defensive Towers:** Pulse (`1`), Laser (`2`), Plasma (`3`), Frost (`4`), Tesla (`5`), and Missile (`6`) — each upgradeable to Lv.3 or sellable for 70% refund.
- **7 Enemy Types & 3 Bosses:** Drones, Runners, Tanks, Shielded, Flyers, Stealth, Elite Guards, plus Cyber Goliath, Apex Hydra, and Omega Titan.
- **5 Tactical Abilities:** EMP Blast, Energy Storm, Repair Pulse, Slow Field, and Mega Laser.
- **4 Game Modes:** Campaign (20 waves), Endless Survival, Challenge Mode, and Daily Tactical.

## Controls

- **Desktop:** Click tower button (or press `1`–`6`), click buildable grid tile to place, click existing tower to Upgrade/Sell, `Space` to start next wave, `Esc` Pause.
- **Mobile:** Tap tower buttons, tap grid tiles, and tap abilities below the battlefield.

## Run Locally

```powershell
py -m http.server 5500 --directory common
```

Open `http://localhost:5500/` and select **Neon Defense**, or open `http://localhost:5500/games/neon-defense/index.html` directly.

## Public Integration API

```javascript
const game = window.createNeonDefenseGame(document.getElementById("mount"), {
  soundEnabled: true,
  onScoreChange(score) {},
  onWaveComplete(wave) {},
  onGameOver(result) {},
  onExit() {
    game.destroy();
  }
});
```

Returned methods: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
