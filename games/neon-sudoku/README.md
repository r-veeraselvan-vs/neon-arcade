# Neon Sudoku – Classic Number Puzzle

A 9×9 unique-solution Sudoku puzzle game built with DOM + CSS3 and Vanilla JavaScript for **NEON ARCADE**.

## How to Run Locally

Open `common/games/neon-sudoku/index.html` through a static server (e.g., `py -m http.server 5500 --directory common` and visit `http://localhost:5500/games/neon-sudoku/index.html`).

## Controls

- **Mouse / Touch:** Tap any cell and select `1–9` from the digit pad, or use `Notes`, `Erase`, `Undo`, `Redo`, `Hint`, and `Pause`.
- **Keyboard:** `Arrow Keys` to move, `1–9` to enter digits, `Backspace`/`Delete` to erase, `N` to toggle Notes, `Ctrl+Z` / `Ctrl+Y` to Undo/Redo, `P` to pause/resume.

## Generator & Solver

Every puzzle is built from a shuffled backtracking solution and pruned cell-by-cell while verifying `countSolutions(board, 2) === 1` with an MRV bitmask solver so every generated board has a **single unique solution**.

- **Difficulties:** Easy (~40 givens), Medium (~34), Hard (~28), Expert (~24).
- **Modes:** Classic (3 mistakes), Daily Puzzle (date-seeded), Timed Challenge (10m), Practice (unlimited mistakes).

## Integration API

```js
const instance = window.createNeonSudokuGame(container, {
  onScoreChange: (score) => {},
  onGameOver: (stats) => {},
  onExit: () => {}
});

instance.start();
instance.pause();
instance.resume();
instance.restart();
instance.destroy();
```
