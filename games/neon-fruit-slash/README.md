# Neon Fruit Slash

A fast-paced neon fruit-slicing arcade game built with HTML5 Canvas, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage for **NEON ARCADE**.

## Features

- **8 Original Neon Fruits**: Neon Apple, Plasma Orange, Crystal Watermelon, Electric Banana, Cosmic Pineapple, Ruby Strawberry, Energy Kiwi, and Galaxy Dragon Fruit.
- **5 Special Objects**: Cyber Bomb, Golden Fruit, Frozen Fruit (multi-hit), Energy Fruit (2x multiplier), and Rainbow Fruit.
- **5 Game Modes**: Classic, Arcade (60s), Zen (90s, no bombs), Survival (1 life, accelerating waves), and Challenge (target score in 45s).
- **Physics & Visuals**: Gravity trajectories, angle-accurate fruit splitting into animated halves, juice splashes, slash flash lines, critical hits, combo popups, and screen shake.
- **Customization & Progression**: 5 unlockable blade designs, 3 background themes, daily slicing challenge, achievements, and LocalStorage persistence.
- **Procedural Audio**: Web Audio API synthesized slash, slice, critical, combo, freeze, special, and bomb sound effects with mute support.

## Controls

- **Desktop**: Click and drag the mouse across fruits to slice (hovering without pressing does not slice).
- **Mobile**: Touch and swipe across fruits (`touch-action: none` prevents page scrolling).

## Arcade Integration API

Exposes `window.createNeonFruitSlashGame(container, options = {})` returning `{ start, pause, resume, restart, destroy }` with callbacks `onGameOver`, `onScoreChange`, `onExit`, `onFruitSliced`, `onCombo`, and `onBombHit`.
