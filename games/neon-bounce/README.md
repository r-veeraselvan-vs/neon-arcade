# Neon Bounce – Sky Jumper

An endless vertical neon platform-jumping game built with HTML5 Canvas, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage.

## Features
- **7 Platform Types**: Normal, Moving, Breakable, Spring, Disappearing, Boost, and Dangerous hazard platforms.
- **6 Power-Ups**: Jet Boost, Shield, Magnet, Slow Motion, Double Score, and Hover Thrusters.
- **6 Unlockable Characters**: Volt Orb, Nova Fox, Pulse Bot, Prism Star, Neon Specter, and Zenith Core.
- **5 Game Modes**: Endless Climb, Time Attack, Coin Rush, Challenge Mode, and seeded Daily Challenge.
- **Obstacles & Collectibles**: Moving lasers, patrol drones, rotating spikes, falling shards, coins, energy crystals, and bonus tokens.
- **Audio & Persistence**: Synthesized Web Audio SFX + synthwave BGM with mute/volume controls and LocalStorage high scores, coins, characters, and achievements.

## Controls
- **Desktop**: `A` / `D` or `←` / `→` to steer, optional mouse-hover steering in Settings, `Escape` to pause.
- **Mobile**: Drag left/right on the arena or use the on-screen `←` / `→` touch buttons.

## Integration API
```js
const game = window.createNeonBounceGame(container, {
  soundEnabled: true,
  onGameOver: (result) => {},
  onScoreChange: (score) => {},
  onHeightChange: (height) => {},
  onExit: () => {}
});
```
Returned controls: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
