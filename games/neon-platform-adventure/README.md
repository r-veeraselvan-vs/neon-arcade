# Neon Platform Adventure

An original 2D side-scrolling neon platformer built with HTML5 Canvas, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage.

## Features
- **4 Original Worlds × 5 Levels (20 Levels)**: Cyber Forest, Lava Reactor, Frozen Neon City, and Alien Core, culminating in 4 unique Boss battles.
- **Abilities & Power-Ups**: Variable jump, double jump, dash, melee/energy attack, moving platforms, breakable blocks, secret coin caches, checkpoints, and 6 power-ups (`speed`, `doubleCoins`, `shield`, `heal`, `invincible`, `powerAttack`).
- **4 Game Modes**: Story Mode (World & Level Select), Time Trial, Survival Mode, and Boss Rush.
- **Skins & Progression**: 3 unlockable skins (`Kael-7`, `Solar Striker`, `Phantom Violet`) and LocalStorage save data.

## Controls
- **Desktop**: `ArrowLeft` / `ArrowRight` or `A` / `D` to move, `Space` / `W` / `↑` to jump & double jump, `Shift` to dash, `X` to attack, `Escape` to pause.
- **Mobile**: On-screen `←`, `→`, `Dash`, `Atk`, and `Jump` touch buttons.

## Integration API
```js
const game = window.createNeonPlatformAdventureGame(container, {
  onGameOver: (result) => {},
  onScoreChange: (score) => {},
  onLevelComplete: (level) => {},
  onLifeLost: (lives) => {},
  onExit: () => {}
});
```
Returned controls: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
