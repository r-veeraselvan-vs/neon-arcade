# Neon Slingshot – Physics Battle

A 2D physics slingshot destruction game built with HTML5 Canvas, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage.

## Architecture
- `js/physics.js`: Self-contained 2D rigid-body physics engine (`NeonPhysicsWorld`) supporting gravity, velocity, angular rotation, friction, bounce, structural collapse, moving/bouncy platforms, wind/gravity zones, and radial explosions.
- `js/characters.js`: 6 original energy heroes (`Spark`, `Thunder`, `Nova`, `Frost`, `Plasma`, `Titan`), each with a functional mid-air ability.
- `js/levels.js`: 4 original worlds (`Neon Valley`, `Crystal Factory`, `Frozen Reactor`, `Metal Fortress`) × 10 levels (`40` total levels, including 4 Boss stages).
- `js/sound.js` & `js/save.js`: Web Audio API SFX/BGM and LocalStorage save manager.
- `game.js`: Slingshot aiming, trajectory prediction, screen shake, HUD, Level Map, and `window.createNeonSlingshotGame`.

## Controls
- **Desktop**: Drag backward from the slingshot to aim and release to launch; `Space` to trigger hero ability; `Escape` to pause.
- **Mobile**: Touch-drag from the slingshot and release to launch; tap `⚡ Ability` mid-air.

## Integration API
```js
const game = window.createNeonSlingshotGame(container, {
  startingLevel: 1,
  sound: true,
  music: false,
  onGameOver: (result) => {},
  onScoreChange: (score) => {},
  onLevelComplete: (level, result) => {},
  onProjectileLaunched: (projectile) => {},
  onEnemyDefeated: (enemy) => {},
  onExit: () => {}
});
```
Returned controls: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.

## Known Limitations
- Uses a custom lightweight 2D rigid-body physics engine (`js/physics.js`) with no external dependencies.
