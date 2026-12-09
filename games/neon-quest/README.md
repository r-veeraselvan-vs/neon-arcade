# NEON QUEST – CYBER RUNNER

**Neon Quest – Cyber Runner** is a 2D cyberpunk adventure platformer built with HTML5 Canvas, Vanilla ES6+ JavaScript, Web Audio API synthesis, and LocalStorage persistence.

## Features

- **4 Playable Worlds (20 Levels):** Cyber City, Neon Jungle, Lava Core, and Digital Fortress — each ending in a unique World Boss fight.
- **4 Game Modes:** Story Mode, Time Challenge, Survival Challenge, and Boss Rush.
- **Character Abilities & Upgrades:** Double-jump, dash, energy blaster, temporary shield, plus permanent Crystal upgrades (Max HP, Blaster Power, Dash Recharge, Speed).
- **Audio:** Synthesized SFX + toggleable synthwave bassline music.

## Controls

- **Desktop:** `A`/`D` or `ArrowLeft`/`ArrowRight` Move, `Space`/`W`/`ArrowUp` Jump & Double Jump, `Shift` Dash, `J` Energy Attack, `Esc` Pause.
- **Mobile:** Large touch-friendly `←`, `→`, `DASH`, `FIRE`, and `JUMP` buttons below the arena.

## Run Locally

```powershell
py -m http.server 5500 --directory common
```

Open `http://localhost:5500/` and select **Neon Quest**, or open `http://localhost:5500/games/neon-quest/index.html` directly.

## Public Integration API

```javascript
const game = window.createNeonQuestGame(document.getElementById("mount"), {
  soundEnabled: true,
  onScoreChange(score) {},
  onLevelComplete(result) {},
  onGameOver(result) {},
  onExit() {
    game.destroy();
  }
});
```

Returned methods: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
