# Snake and Ladders – Neon Board Adventure

A neon-themed 10x10 serpentine Snake and Ladders board game built with HTML5 Canvas, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage.

## Features
- **10x10 Serpentine Board**: Numbered 1–100 with 8 non-overlapping ladders and 8 snakes, smooth token stepping, climbing, and sliding animations.
- **Game Modes**: Quick Game (1v1 AI), Play vs AI (1–3 AI opponents with Beginner / Normal / Fast personalities), Local Multiplayer (2–4 players), and Team Mode (2v2).
- **Rules**: Exact square 100 victory, overshoot protection, and optional Extra Turn on rolling 6.
- **Customization**: Player names, 3 board themes (`Neon Cyber City`, `Space Adventure`, `Classic Board`), snake styles, and dice styles.
- **Audio & Persistence**: Web Audio SFX + synth BGM, LocalStorage statistics, and 5 achievements.

## Integration API
```js
const game = window.createNeonSnakesLaddersGame(container, {
  onGameOver: (result) => {},
  onScoreChange: (score) => {},
  onTurnChange: (player) => {},
  onExit: () => {}
});
```
Returned controls: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
