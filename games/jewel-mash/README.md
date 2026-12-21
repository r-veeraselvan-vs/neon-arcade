# Jewel Mash – Neon Gem Match

An 8x8 neon gem-swapping match-3 puzzle game built with HTML5 Canvas, CSS3, and Vanilla JavaScript for **NEON ARCADE**.

## How to Run Locally

Open `common/games/jewel-mash/index.html` through a static server (e.g., `py -m http.server 5500 --directory common` and open `http://localhost:5500/games/jewel-mash/index.html`).

## Controls

- **Mouse / Touch:** Drag/swipe between adjacent gems or tap two neighboring gems to swap.
- **Keyboard:** `Arrow Keys` to move the cursor, `Space` to select and swap, `H` for Hint, `P` to pause/resume, `R` to restart.

## Scoring & Special Gems

- **Base Score:** `50` points per gem + rising cascade bonus (`cascade × 25` per gem).
- **Line Gem (Match 4):** Clears an entire row or column depending on swap direction.
- **Blast Gem (L or T shape):** Triggers a 3x3 neon explosion.
- **Prism Gem (Match 5 in a line):** Swap with any gem to clear every gem of that type.
- **Combined Specials:** Swapping two special gems together triggers mega combinations (cross blasts, 5x5 super explosions, or full-board Prism clears).

## Modes & Levels

- **30 Levels:** Target score, color collection, crystal tile clearing, and crystal orb drops (with 7th gem type starting at Level 16).
- **Endless Mode:** 90-second timed rush.
- **Daily Challenge:** Fixed-seed board per calendar date (`YYYY-MM-DD`).

## Integration API

```js
const instance = window.createJewelMashGame(container, {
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
