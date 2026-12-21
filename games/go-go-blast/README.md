# Go Go Blast – Neon Chain Reaction

A fast-paced 9x9 neon tap-to-blast chain-reaction puzzle game built with HTML5 Canvas, CSS3, and Vanilla JavaScript for **NEON ARCADE**.

## How to Run Locally

Open `common/games/go-go-blast/index.html` via any local static server (e.g., `py -m http.server 5500 --directory common` and visit `http://localhost:5500/games/go-go-blast/index.html`).

## Controls

- **Mouse / Touch:** Click or tap any group of 2+ connected same-color cubes, or tap a Power Cube to detonate it.
- **Keyboard:** `Arrow Keys` to move the board cursor, `Enter` or `Space` to blast, `P` to pause/resume, `R` to restart.

## Scoring & Power Cubes

- **Base Score:** `(group size)^2 × 10`
- **Combo Multiplier:** Blasting within `1.5s` of the previous blast climbs the combo multiplier (`x2` up to `x5`).
- **Power Cubes:**
  - `5–6` cubes: **Row Blaster** (clears an entire row)
  - `7–8` cubes: **Neon Bomb** (clears a 3x3 area with screen shake)
  - `9+` cubes: **Color Nova** (clears all cubes of that color)
- **Chain Reactions:** Power Cubes caught in another blast or Power Cube explosion detonate automatically in sequence.
- **Leftover Moves:** Reaching the target score with moves remaining triggers automatic `"GO GO!"` bonus blasts (`+150` each).

## Levels & Blockers

- **30 Levels** with rising target scores and tighter move limits, plus **Endless Mode**.
- **Frozen Cubes** appear starting at Level 10 (thawed by adjacent blasts or Power Cubes).
- **Steel Cubes** appear starting at Level 20 (cleared only by Power Cubes).

## Integration API

```js
const instance = window.createGoGoBlastGame(container, {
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
