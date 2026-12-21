# Gravity Flip – Neon Gravity Runner

A fixed-timestep neon corridor runner built with HTML5 Canvas, CSS3, and Vanilla JavaScript for **NEON ARCADE**.

## How to Run Locally

Open `common/games/gravity-flip/index.html` through a static server (e.g., `py -m http.server 5500 --directory common` and visit `http://localhost:5500/games/gravity-flip/index.html`).

## Controls

- **Desktop:** `Space`, `Up Arrow`, `Down Arrow`, or click anywhere on the corridor to flip gravity. `P` to pause, `R` to restart.
- **Mobile:** Tap anywhere on the corridor or press the **Flip Gravity** button.

## Obstacles, Power-Ups & Modes

- **32 Procedural Segments:** Floor/ceiling spikes, rotating saws, rhythmic laser gates, moving crushers, falling blocks, surface gaps, and narrow tunnels.
- **Power-Ups:** Shield, Magnet, Slow-Mo (3s), Double Score.
- **Modes:** Endless, Level Mode (20 levels with 1–3 stars), Daily Challenge (date-seeded), and 8 virtual runner skins unlocked with collected orbs.

## Integration API

```js
const instance = window.createGravityFlipGame(container, {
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
