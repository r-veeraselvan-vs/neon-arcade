# Trap Tower – Neon Trick Platformer

A 30-stage neon trick-platformer built with HTML5 Canvas, CSS3, and Vanilla JavaScript for **NEON ARCADE**.

## How to Run Locally

Open `common/games/trap-tower/index.html` through a static server (e.g., `py -m http.server 5500 --directory common` and visit `http://localhost:5500/games/trap-tower/index.html`).

## Controls

- **Desktop:** `A / D` or `Left / Right` to move, `W / Up / Space` to jump (hold for higher jump), `P` to pause, `R` to restart.
- **Mobile:** Use the on-screen Left, Right, and Jump buttons.

## Trap Types & Modes

- **14 Trap Types:** Vanishing floor, pop-up spikes, wall spikes, falling ceiling blocks, fake platforms, moving exit door, fake exit, reverse-controls zone, gravity-flip tile, trigger button, hidden jump pad, trick coin, shrinking platform, and wind zone.
- **Modes:** Story (30 levels), Daily Trick Level (date-seeded), Speedrun timer, Hint (after 10 deaths), and Skip (after 15 deaths).

## Integration API

```js
const instance = window.createTrapTowerGame(container, {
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
