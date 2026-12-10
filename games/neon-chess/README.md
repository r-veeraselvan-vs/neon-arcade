# Neon Chess – Neon Chess Arena

A complete, full-rules HTML5 chess game with a custom Minimax + Alpha-Beta AI, 20 tactical puzzles, local 2-player mode, practice mode, chess clocks, PGN/FEN import/export, and Neon Cyber / Classic Wood themes.

## Modules
- `chess-engine.js`: Full legal chess rules (castling, en passant, promotion, check, checkmate, stalemate, threefold repetition, 50-move rule, insufficient material, SAN, FEN, PGN).
- `chess-ai.js`: Local Minimax + Alpha-Beta pruning + quiescence search + piece-square tables across 5 difficulty levels (`beginner`, `easy`, `medium`, `hard`, `expert`).
- `puzzles.js`: 20 curated Mate-in-1, Mate-in-2, Best Move, and Save-the-King puzzles.
- `game.js`: Interactive SVG chessboard UI, click & drag-and-drop, chess clocks, Web Audio SFX, LocalStorage stats/achievements, and `window.createNeonChessGame`.

## Controls
- **Desktop**: Click or drag pieces to legal destinations; `Z` Undo, `Y` Redo, `F` Flip board, `Escape` Menu.
- **Mobile**: Tap a piece, then tap a highlighted legal destination square.

## Integration API
```js
const game = window.createNeonChessGame(container, {
  mode: 'ai',
  difficulty: 'medium',
  onGameOver: (result) => {},
  onScoreChange: (score) => {},
  onMove: (move) => {},
  onExit: () => {}
});
```
Returned controls: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
