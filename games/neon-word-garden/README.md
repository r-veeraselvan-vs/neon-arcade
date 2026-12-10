# Neon Word Garden

An original word-connect and crossword puzzle game built with HTML5, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage.

## Features
- **5 Themed Garden Stages × 20 Puzzles (100 Puzzles)**: Sunrise Garden, Crystal Forest, Ocean Garden, Sky Temple, and Cosmic Garden.
- **Offline Dictionary**: Bundled public-domain English word list (`data/dictionary.js`) for 100% offline word validation and bonus word rewards.
- **Circular Letter Wheel**: Supports both drag-to-connect (with live SVG connector line) and tap-to-select, plus Shuffle, Undo, and Hint cell reveals.
- **Daily Puzzle & Progression**: Daily streak, bonus words drawer, achievements, and LocalStorage persistence.

## Integration API
```js
const game = window.createNeonWordGardenGame(container, {
  onGameOver: (result) => {},
  onScoreChange: (score) => {},
  onWordFound: (word) => {},
  onPuzzleComplete: (puzzleId, result) => {},
  onExit: () => {}
});
```
Returned controls: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
