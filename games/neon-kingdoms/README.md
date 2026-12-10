# Neon Kingdoms — Build, Train and Conquer

A futuristic base-building and real-time strategy game built with HTML5 Canvas, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage for **NEON ARCADE**.

## Features

- **16×16 Grid Base-Building**: Place, move, and upgrade **15 unique building types** across Resource, Military, Defensive, and Special categories with timestamp-based construction timers.
- **Resources & Research**: Gold, Energy Crystals, and Research Points with storage caps and a **7-node Research Lab**.
- **8 Troops & 3 Heroes**: Train Neon Infantry, Plasma Archers, Heavy Guardians, Rocket Riders, Electric Mages, Shield Bots, Siege Walkers, and Shadow Assassins, plus command Solaris Knight, Cyber Valkyrie, or Volt Titan.
- **20 AI Enemy Bases & Real-Time Battles**: Deploy troops and heroes, watch automated targeting and tower defenses, earn 1–3 stars and loot rewards.

## Launch

Open `games/neon-kingdoms/index.html` directly or launch from `common/index.html`.

## Arcade Integration API

```js
const game = window.createNeonKingdomsGame(containerElement, {
  onGameOver: (result) => {},
  onScoreChange: (xp) => {},
  onKingdomLevelChange: (lvl) => {},
  onBuildingUpgrade: (uid, lvl) => {},
  onBattleComplete: (result) => {},
  onProgressChange: (save) => {},
  onExit: () => {}
});

game.start();
game.pause();
game.resume();
game.restart();
game.destroy();
```
