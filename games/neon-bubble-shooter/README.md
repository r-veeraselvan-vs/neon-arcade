# Neon Bubble Shooter — Bubble Blast

A neon bubble-shooting puzzle game built with HTML5 Canvas, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage.

## Features

- **Staggered Hex Grid** with accurate attachment, wall-bounce trajectory preview, and match-3+ BFS clustering.
- **Floating Bubble Drops**: Disconnected clusters detach and fall with gravity animations for chain-reaction bonuses.
- **6 Special Bubbles**: Rainbow, Bomb, Lightning, Frozen (2-hit), Wild, and Bonus (+50).
- **100 Playable Levels** across 5 game modes (`Classic`, `Endless`, `Timed`, `Challenge`, `Precision`) with 3-star ratings and LocalStorage progression.
- **Audio**: Procedural Web Audio API SFX and synth background loop with mute/music toggles.

## Launch

Open `games/neon-bubble-shooter/index.html` directly in a browser, or serve `common/` over HTTP.

## Controls

- **Desktop**: Move mouse to aim, Left-click or `Space` to shoot, Right-click or `S` to swap next bubble, `P`/`Esc` to pause, `R` to restart.
- **Mobile**: Touch & drag to aim, release to shoot.

## Arcade Integration API

```js
const game = window.createNeonBubbleShooterGame(containerElement, {
  mode: 'classic',
  level: 1,
  onGameOver: (result) => {},
  onScoreChange: (score) => {},
  onLevelComplete: (info) => {},
  onLevelChange: (levelNum) => {},
  onExit: () => {}
});

game.start();
game.pause();
game.resume();
game.restart();
game.destroy();
```
