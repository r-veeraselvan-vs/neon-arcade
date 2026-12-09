# METEOR BLASTER – SPACE SURVIVAL

**Meteor Blaster – Space Survival** is an HTML5 Canvas arcade space shooter built with Vanilla ES6+ JavaScript, Web Audio API synthesis, and LocalStorage persistence.

## Features

- **Weapons & Upgrades:** Single Laser, Double Laser, Triple Laser, Spread Shot, Plasma Cannon, Rapid Fire boost, and Mega Bomb special weapon.
- **7 Power-Ups:** Shield (`SHD`), Repair Health (`HP+`), Weapon Upgrade (`UPG`), Rapid Fire (`RPD`), Magnet (`MAG`), Mega Bomb (`BMB`), and Invincibility (`INV`).
- **6 Enemy & Meteor Types:** Small, Medium, Large Armored (splits on death), Fast, Explosive (chain damage), and Enemy Spacecraft.
- **Boss Encounters (Every 3 Waves):** Giant Meteor Core, Alien Destroyer, Mechanical Asteroid, and Cosmic Energy Beast.
- **Scoring & Combos:** Small `+10`, Medium `+25`, Large `+50`, Spacecraft `+75`, Boss `+500`, Energy Orb `+20`, Wave `+100`, with up to `5x` combo multiplier.

## Controls

- **Desktop:** `WASD` or Arrow Keys to move (auto-fire), `Space` for Mega Bomb, `P` to Pause/Resume, `M` to Mute.
- **Mobile:** Drag anywhere on the space canvas to pilot; tap **MEGA BOMB** to clear hazards.

## Run Locally

```powershell
py -m http.server 5500 --directory common
```

Open `http://localhost:5500/` and select **Meteor Blaster**, or open `http://localhost:5500/games/meteor-blaster/index.html` directly.

## Public Integration API

```javascript
import { createMeteorBlasterGame } from "./games/meteor-blaster/game.js";

const game = createMeteorBlasterGame(document.getElementById("mount"), {
  soundEnabled: true,
  onScoreChange(score) {},
  onGameOver(stats) {},
  onExit() {
    game.destroy();
  }
});
```

Returned methods: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
