# Neon Rummy – 13-Card Indian Rummy

A complete 13-Card Indian Rummy browser game built with HTML5, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage.

## Features
- **Authentic 13-Card Rules**: Supports 2–6 players (2 decks + 2 printed Jokers for 2–4P, 3 decks + 3 Jokers for 5–6P), Wild Joker selection, Pure Sequences, Impure Sequences, Sets, First Drop (20 pts), Middle Drop (40 pts), and Wrong Show penalty (80 pts).
- **Live Validation & Auto-Group**: Automatic meld detection, detailed invalid-declaration explanations, and Sort by Suit / Sort by Rank / Auto-Group / Custom Group organization.
- **Game Modes**: Quick Match, Single vs AI (`Easy`, `Medium`, `Hard`), Practice vs AI, Local Pass-and-Play (with privacy screen), and Tournament Mode.

## Integration API
```js
const game = window.createNeonRummyGame(container, {
  difficulty: 'medium',
  playerCount: 2,
  sound: true,
  gameMode: 'quick',
  onGameOver: (result) => {},
  onScoreChange: (score) => {},
  onTurnChange: (player) => {},
  onDeclaration: (result) => {},
  onExit: () => {}
});
```
Returned controls: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.

## Known Limitations
- Drag-and-drop card reordering uses tap-to-select + tap-group-header or `+ Group` / `Auto-Group` for consistent desktop and mobile touch ergonomics.
