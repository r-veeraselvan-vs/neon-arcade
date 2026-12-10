# Neon Knife Master

A precision timing blade-throwing arcade game built with HTML5 Canvas, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage for **NEON ARCADE**.

## Features

- **8 Original Target Types**: Wooden Core, Crystal Sphere, Metal Reactor, Frozen Core, Lava Wheel, Energy Planet, Armoured Boss Core, and Multi-Ring Target.
- **8 Rotation Patterns**: Clockwise, Counter-Clockwise, Reverse Direction, Stop-and-Go, Acceleration, Deceleration, Irregular, and Multi-Ring.
- **5 Multi-Phase Bosses**: Every 5th stage introduces a Boss Target with phase transitions, hazard arcs, and bonus coin rewards.
- **7 Unlockable Virtual Blade Skins**: Neon, Crystal, Plasma, Shadow, Lightning, Golden, and Cosmic.
- **Progression & Rewards**: Combo scoring, rim coins, achievements, daily hit challenge, and LocalStorage persistence.
- **Procedural Audio**: Web Audio API synthesized launch, impact, combo, boss hit/defeat, stage clear, and deflection sound effects.

## Controls

- **Desktop**: Left-click on the arena or press `Space` to throw a blade. `P` or `Escape` pauses.
- **Mobile**: Tap anywhere on the arena to throw a blade.

## Rules

1. Embed all required blades into the rotating target to clear the stage.
2. Avoid hitting previously embedded blades, red hazard arcs, or the armored outer ring on Multi-Ring stages.
3. Consecutive hits build your combo multiplier; hitting rim coins awards +10 coins.

## Arcade Integration API

Exposes `window.createNeonKnifeMasterGame(container, options = {})` returning `{ start, pause, resume, restart, destroy }` with callbacks `onGameOver`, `onScoreChange`, `onExit`, `onBladeThrown`, `onStageComplete`, and `onBossDefeated`.
