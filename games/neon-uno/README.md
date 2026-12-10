# Neon UNO – Neon UNO Showdown

A complete 108-card UNO-style browser card game built with HTML5, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage.

## Features
- **Standard 108-Card Deck**: 4 colors (`red`, `blue`, `green`, `yellow`) with `0`, pairs of `1–9`, `Skip`, `Reverse`, `Draw Two`, plus `Wild` and `Wild Draw Four`.
- **Full Rules**: Color/number/symbol matching, 2-player Reverse-as-Skip, Wild color picker, Wild Draw Four challenge (`+4` vs `+6`), UNO call & Catch penalty (`+2`), and automatic discard-to-draw reshuffle.
- **Game Modes**: Quick Match (`1v1` AI), Player vs AI (`1–3` AI opponents at `Easy`, `Medium`, `Hard`), and Local Multiplayer (`2–4` players with Pass-Device privacy screen).
- **Optional House Rules**: Draw penalty stacking, Seven-O swap/rotation, Jump-In play, and configurable target score (`250`, `500`, `1000`).

## Integration API
```js
const game = window.createNeonUnoGame(container, {
  onGameOver: (result) => {},
  onScoreChange: (score) => {},
  onRoundComplete: (result) => {},
  onTurnChange: (player) => {},
  onExit: () => {}
});
```
Returned controls: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
