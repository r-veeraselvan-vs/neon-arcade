# Neon Gambit – No-Limit Texas Hold’em

A virtual-chip No-Limit Texas Hold’em browser poker game built with HTML5, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage. (Entertainment only — no real-money gambling.)

## Features
- **Complete Texas Hold’em Rules**: 2–6 players, `crypto.getRandomValues` Fisher-Yates shuffle, Small/Big Blinds, Heads-Up rules, Fold/Check/Call/Raise/All-In, Side Pots, Split Pots, and 7-card best-5 evaluator for all 10 hand rankings (`Royal Flush` to `High Card`).
- **6 Game Modes**: Practice vs AI, Single-Player Table, Local Pass-and-Play (privacy screen), Heads-Up (1v1), Sit & Go Tournament (escalating blinds), and Free-Play Tournament.
- **4 AI Personalities**: Beginner, Balanced, Aggressive, and Strategic (using only own hole cards and public table state).
- **Progression & Customization**: XP & Levels, Achievements, 3 Table Themes (`Blue`, `Purple`, `Emerald`), Hand Rankings guide, and Hand History.

## Integration API
```js
const game = window.createNeonGambitGame(container, {
  difficulty: 'balanced',
  players: 4,
  startingChips: 1000,
  smallBlind: 10,
  bigBlind: 20,
  sound: true,
  onGameOver: (result) => {},
  onScoreChange: (chips) => {},
  onHandComplete: (result) => {},
  onPlayerAction: (action) => {},
  onExit: () => {}
});
```
Returned controls: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.

## Known Limitations
- All chips and progression are strictly virtual and stored locally in `LocalStorage`.
