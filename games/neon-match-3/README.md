# Neon Match-3

A colourful neon tile-matching puzzle game with 30 handcrafted levels, special crystal blasters, obstacles, and 5 game modes.

## Features
- **8×8 Crystal Board**: 6 distinct gem types with unique shapes (`◆`, `●`, `▲`, `★`, `⬡`, `✦`), guaranteed no initial matches, valid-move detection, and automatic reshuffle.
- **6 Special Tiles & Combos**: Line Blaster, Column Blaster, Energy Bomb, Rainbow Crystal, Cross Blaster, and Mega Crystal, plus special-tile swap combinations.
- **30 Handcrafted Levels**: Score targets, gem collection, ice clearing, multi-hit stone breaking, and key-drop objectives, plus locked/sticky obstacles.
- **5 Game Modes**: Campaign, Endless Chill, Time Attack, Daily Challenge, and Move Challenge.
- **Boosters & Helpers**: Hammer, Shuffle, Undo, Inactivity Hint, and Daily Booster Rewards.

## Integration API
```js
const game = window.createNeonMatch3Game(container, {
  onGameOver: (result) => {},
  onScoreChange: (score) => {},
  onLevelComplete: (level) => {},
  onMoveComplete: (moveData) => {},
  onExit: () => {}
});
```
Returned controls: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
