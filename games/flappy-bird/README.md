# Flappy Bird

An endless side-scrolling obstacle avoidance arcade game built with high-DPI HTML5 Canvas, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage for **NEON ARCADE**.

## Features

- **Animated Original Bird** with wing-flapping animation and velocity-based tilt.
- **Parallax World**: Gradient sky, moving clouds, distant city skyline, shaded green obstacle pipes with randomized gaps, and scrolling ground.
- **Progressive Difficulty**: Pipe speed increases and pipe gaps tighten as your score rises.
- **Audio & Persistence**: Synthesized Web Audio API SFX (flap, score, hit, game over, click) respecting global mute/volume settings, plus LocalStorage best score tracking.

## Controls

- **Desktop**: `Space`, `Up Arrow`, or Left-click to flap; `Escape` or `P` to pause/resume.
- **Mobile**: Tap anywhere on the playfield to flap.

## Arcade Integration API

`window.createFlappyBirdGame(container, options = {})` returns `{ start, pause, resume, restart, destroy }` and supports `onGameOver`, `onScoreChange`, and `onExit`.
