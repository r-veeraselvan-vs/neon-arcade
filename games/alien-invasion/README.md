# Alien Invasion – Neon Space Defender

A fixed-timestep neon space defender shooter built with HTML5 Canvas, CSS3, and Vanilla JavaScript for **NEON ARCADE**.

## How to Run Locally

Open `common/games/alien-invasion/index.html` through a static server (e.g., `py -m http.server 5500 --directory common` and visit `http://localhost:5500/games/alien-invasion/index.html`).

## Controls

- **Desktop:** `Arrow Keys` or `A / D` to move, hold `Space` to auto-fire, `P` to pause/resume, `R` to restart.
- **Mobile:** Drag on the arena to move & auto-fire, or enable on-screen `Left` / `Right` / `Fire` buttons in Settings.

## Enemy Types, Bosses & Power-Ups

- **Aliens:** Drone, Weaver (zig-zag), Shielder (2 hits), Bomber (plasma bombs), Splitter (splits into 2 mini-drones), and Mothership (bonus UFO).
- **Bosses:** Every 5th wave features a multi-phase Boss with spread shots, sweeping laser beams, and drone summons.
- **Power-Ups:** Rapid Fire, Triple Shot, Pierce Beam, Shield Bubble, Slow Time, Extra Life, and Nova Bomb.

## Integration API

```js
const instance = window.createAlienInvasionGame(container, {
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
