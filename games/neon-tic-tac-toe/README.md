# Neon Tic Tac Toe

A futuristic Tic Tac Toe arcade game with unbeatable Minimax AI, Best-of-3/5, Tournament Gauntlet, and Ultimate 9×9 Tic Tac Toe.

## Features
- **6 Game Modes**: Player vs Computer, Player vs Player, Best of 3, Best of 5, Tournament Gauntlet, and Ultimate Tic Tac Toe (9 nested 3×3 boards with forced-board rules).
- **3 AI Levels**: Easy (random), Medium (win/block), and Hard (full depth-scored Minimax).
- **Customization & Stats**: Custom player names, 3 board themes (`Cyber`, `Violet`, `Emerald`), 3 mark styles (`X/O`, `⚡/◎`, `⚔/🛡`), Web Audio SFX, and LocalStorage persistence.

## Integration API
```js
const game = window.createNeonTicTacToeGame(container, {
  aiDifficulty: 'hard',
  gameMode: 'pvc',
  boardTheme: 'cyber',
  sound: true,
  onGameOver: (result) => {},
  onScoreChange: (score) => {},
  onMove: (player, position) => {},
  onExit: () => {}
});
```
Returned controls: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
