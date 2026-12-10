# Neon Wild Arena

A top-down battle royale survival game built with HTML5 Canvas, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage for **NEON ARCADE**.

## Features

- **8 Original Heroes**: Blaze Fox, Tank Rhino, Shadow Cat, Volt Eagle, Frost Panda, Rocket Rabbit, Stone Bear, and Aqua Otter — each with unique HP, speed, and special ability.
- **5 Arena Maps**: Cyber Jungle, Neon Ruins, Lava Crater, Frost Basin, and Omega Dome with cover walls, stealth bushes, and hazards.
- **6 Weapons & Loot**: Energy Blaster, Plasma Bow, Rapid Fire Cannon, Shockwave Launcher, Burst Blaster, and Frost Projector, plus Health, Shield, and Damage Upgrade pickups.
- **Shrinking Safe Zone & 20-Survivor AI**: State-machine AI (`ZONE`, `RETREAT`, `COMBAT`, `ROAM`) competing against each other and the player.
- **5 Game Modes**: Solo Battle Royale, Practice Mode, Survival Challenge, Time Attack, and Custom AI Match.

## Controls

- **Desktop**: `WASD`/Arrows move, Mouse aim, Left-click fire, `Space` special ability, `E` pickup loot, `P`/`Esc` pause.
- **Mobile**: Virtual movement joystick + Loot & Ability buttons.

## Arcade Integration API

```js
const game = window.createNeonWildArenaGame(containerElement, {
  mode: 'royale',
  onGameOver: (result) => {},
  onScoreChange: (score) => {},
  onVictory: (info) => {},
  onDefeat: (info) => {},
  onElimination: (victim) => {},
  onProgressChange: (save) => {},
  onExit: () => {}
});

game.start();
game.pause();
game.resume();
game.restart();
game.destroy();
```
