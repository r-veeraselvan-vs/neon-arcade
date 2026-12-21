# Neon Carrom – Neon Carrom Board

A neon tabletop carrom game built with HTML5 Canvas, CSS3, and custom sub-stepped 2D circle-collision physics in Vanilla JavaScript for **NEON ARCADE**.

## How to Run Locally

Open `common/games/neon-carrom/index.html` through a static server (e.g., `py -m http.server 5500 --directory common` and visit `http://localhost:5500/games/neon-carrom/index.html`).

## Controls

- **Mouse / Touch:** Slide the striker along your baseline (or use the **Striker** slider), drag backwards from the striker to aim with first-bounce prediction, and release to shoot.
- **Keyboard:** `Left / Right` to slide striker, `Up / Down` to aim, hold & release `Space` to shoot, `P` to pause/resume, `R` to restart.

## Rules & Scoring

- **Light / Dark Coins:** 1 virtual point per pocketed coin of your color; pocketing your own coin keeps your turn.
- **Queen (3 Points):** Must be covered by pocketing one of your coins on the same or next shot; otherwise it returns to the center.
- **Striker Foul:** Pocketing the striker returns one of your pocketed coins to the center and ends your turn.

## Modes & Difficulty

- **Vs Computer:** Easy, Medium, and Hard AI opponents.
- **Local 2-Player:** Pass-and-play on one device.
- **Practice:** 120-second solo score challenge.
- **Freestyle:** Clear all coins with no turn restrictions.

## Integration API

```js
const instance = window.createNeonCarromGame(container, {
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
