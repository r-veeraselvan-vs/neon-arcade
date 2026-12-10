# Neon Tetris

A neon cyberpunk falling-block puzzle game built with HTML5 Canvas, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage.

## Features

- **10×20 Matrix Playfield** with all 7 classic tetrominoes (`I`, `O`, `T`, `S`, `Z`, `J`, `L`) and a fair **7-bag randomizer**.
- **SRS Rotation & Wall Kicks** (clockwise and counterclockwise), **Ghost Piece**, **Hold Piece**, and **Next 5** preview.
- **5 Game Modes**: Classic, Sprint (40 lines), Ultra (120s), Endless, and Challenge.
- **Scoring & Effects**: Multi-line clears, back-to-back 1.5× bonus, combo bonuses, soft/hard drop points, line-clear particle bursts, screen shake, and achievements.
- **Audio & Persistence**: Procedural Web Audio API sound effects with mute support and LocalStorage records.

## Launch

Open `games/neon-tetris/index.html` directly in any modern browser, or serve `common/` over HTTP.

## Controls

- **Desktop**: `←`/`→` Move, `↓` Soft Drop, `↑`/`X` Rotate CW, `Z` Rotate CCW, `Space` Hard Drop, `C`/`Shift` Hold, `P`/`Esc` Pause, `Enter` Start/Restart.
- **Mobile**: On-screen directional/action buttons plus swipe/tap gestures on the board.

## Arcade Integration API

```js
const game = window.createNeonTetrisGame(containerElement, {
  mode: 'classic',
  onGameOver: (result) => {},
  onScoreChange: (score) => {},
  onLevelChange: (level) => {},
  onLinesCleared: (cleared, totalLines) => {},
  onExit: () => {}
});

game.start();
game.pause();
game.resume();
game.restart();
game.destroy();
```
