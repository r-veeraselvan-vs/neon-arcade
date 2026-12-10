# Neon Maze Chase

An original neon maze-chase arcade game built with HTML5 Canvas, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage.

## Features
- **20 Solvable Mazes**: 19×19 neon labyrinths with tunnel wraps, energy dots (`+10`), power orbs (`+50`), and bonus power-ups.
- **4 BFS AI Hunters**: Hunter (targets player), Ambusher (predicts player direction), Patrol (guards sector corners), and Random (unpredictable turns), with frightened & return-home states.
- **5 Power-Ups**: Energy Orb (weakens enemies), Speed Boost, Freeze Pulse, Shield, and 2× Score Multiplier.
- **5 Game Modes**: Classic, Endless Survival, Time Attack, Challenge Mode, and Daily Maze.

## Controls
- **Desktop**: `Arrow` keys or `WASD` with buffered intersection turns, `Escape` to pause.
- **Mobile**: Swipe gestures or on-screen D-pad (`↑`, `↓`, `←`, `→`).

## Integration API
```js
const game = window.createNeonMazeChaseGame(container, {
  onGameOver: (result) => {},
  onScoreChange: (score) => {},
  onLevelComplete: (level) => {},
  onLifeLost: (lives) => {},
  onExit: () => {}
});
```
Returned controls: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
