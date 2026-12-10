# Neon Pop Defense

A neon tower defense strategy & competitive battle game built with HTML5 Canvas, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage.

## Architecture
- `js/maps.js`: `10` original maps (single, twin, split, spiral, and crossfire paths) + `30` progressive wave generator.
- `js/towers.js`: `8` unique towers (`Pulse Cannon`, `Rapid Blaster`, `Frost Tower`, `Plasma Tower`, `Splash Tower`, `Sniper Tower`, `Tesla Tower`, `Support Tower`), each with 3 upgrade levels.
- `js/enemies.js`: `8` enemy types (`basic`, `fast`, `armored`, `shielded`, `regen`, `flying`, `splitter`, `boss`).
- `js/sound.js` & `js/save.js`: Web Audio SFX/BGM and LocalStorage save manager.
- `game.js`: Tower placement preview, upgrade/sell inspector, `1x`/`2x` speed control, Competitive Battle send-enemy system, and `window.createNeonPopDefenseGame`.

## Integration API
```js
const game = window.createNeonPopDefenseGame(container, {
  sound: true,
  onGameOver: (result) => {},
  onScoreChange: (score) => {},
  onWaveComplete: (wave) => {},
  onTowerPlaced: (tower) => {},
  onEnemyDefeated: (enemy) => {},
  onExit: () => {}
});
```
Returned controls: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.

## Known Limitations
- Competitive Battle mode runs locally against an AI opponent; online server-based multiplayer is not included.
