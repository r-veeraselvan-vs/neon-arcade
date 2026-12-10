# Neon Kart Rush

A futuristic top-down arcade kart racer built with HTML5 Canvas, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage for **NEON ARCADE**.

## Features

- **8 Characters & 8 Unlockable Karts** with speed, acceleration, handling, drift, nitro, and weight stats.
- **10 Original Tracks**: Neon City, Cyber Desert, Crystal Valley, Space Station, Lava Circuit, Jungle Runway, Ice Speedway, Sky Highway, Robot Factory, and Night Carnival.
- **7 Power-Ups**: Nitro Orb, Energy Shield, Pulse Wave, Turbo Mine, Magnet Field, Lightning Dash, and Repair Core.
- **6 Game Modes**: Quick Race, Grand Prix, Time Trial, Elimination, Championship, and Practice across Easy/Medium/Hard AI.
- **Drift-Charge Boost & Waypoint AI**: Controlled drifting charges a mini-turbo boost on release; AI opponents navigate corners, drift, and deploy items.

## Controls

- **Desktop**: `W`/Up Accelerate, `S`/Down Brake/Reverse, `A`/`D` or Left/Right Steer, `Shift` Drift, `X` Nitro, `Space` Use Power-up, `P`/`Esc` Pause.
- **Mobile**: On-screen steering, gas, brake, drift, nitro, and item buttons.

## Arcade Integration API

```js
const game = window.createNeonKartRushGame(containerElement, {
  mode: 'quick',
  onGameOver: (result) => {},
  onScoreChange: (coins) => {},
  onRaceComplete: (info) => {},
  onPositionChange: (pos) => {},
  onLapComplete: (lap, timeMs) => {},
  onProgressChange: (save) => {},
  onExit: () => {}
});

game.start();
game.pause();
game.resume();
game.restart();
game.destroy();
```
