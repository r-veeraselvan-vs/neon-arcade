# Neon Zone Grab – Territory Capture

A 120×120 neon territory-capture arcade game built with HTML5 Canvas, CSS3, and Vanilla JavaScript for **NEON ARCADE**.

## How to Run Locally

Open `common/games/neon-zone-grab/index.html` through a static server (e.g., `py -m http.server 5500 --directory common` and open `http://localhost:5500/games/neon-zone-grab/index.html`).

## Controls

- **Desktop:** `Arrow Keys` or `WASD` to steer, `P` to pause/resume, `R` to restart.
- **Mobile:** Swipe on the arena or tap the on-screen directional pad.

## Rules, Modes & Power-Ups

- **Territory Capture:** Leave your territory to draw an energy trail and return to close the loop and flood-fill the enclosed space.
- **Eliminations:** Cross a computer bot's open trail to eliminate it. Hitting the arena wall or your own open trail eliminates you.
- **Modes:** Classic (3-minute match vs up to 6 bots), Survival (endless escalating bots), and Solo Challenge (claim 50% of the map as fast as possible).
- **Power-Ups:** Speed Boost, Shield, Freeze Bots (3s), and Territory Pulse.

## Integration API

```js
const instance = window.createNeonZoneGrabGame(container, {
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
