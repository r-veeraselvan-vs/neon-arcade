# Neon Jungle Run

A 2.5D 3-lane endless temple runner built with HTML5 Canvas, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage for **NEON ARCADE**.

## Features

- **3-Lane 2.5D Perspective Runner**: Smooth lane switching, jumping, and sliding with camera shake and speed progression.
- **5 Playable Environments**:
  1. Ancient Jungle Temple
  2. Underground Crystal Caves
  3. Lava Ruins
  4. Frozen Mountain Temple
  5. Futuristic Lost City
- **10 Distinct Obstacle Types**: Fallen Tree, Ancient Stone Wall, Fire Trap, Rolling Boulder, Broken Bridge, Spiked Barrier, Moving Gate, Falling Rocks, Water Hazard, and Laser Barrier — spawned with fairness guarantees so at least one lane remains clear.
- **5 Unlockable Explorers**: Distinct visual designs, trails, and accessories unlocked via coins or distance milestones.
- **6 Power-Ups**: Coin Magnet, Shield, Speed Boost, Double Coins, Temporary Invincibility, and Energy Dash, each with an active HUD timer.
- **Collectibles & Missions**: Energy Coins, Rare Crystals, Treasure Tokens, distance/coin/dodge missions, and near-miss bonuses.
- **Procedural Audio**: Web Audio API synthesized sound effects and background music with mute/volume controls.

## Controls

- **Desktop**:
  - `Left` / `Right` Arrow or `A` / `D`: Change lane
  - `Up` Arrow, `W`, or `Space`: Jump
  - `Down` Arrow or `S`: Slide
  - `Escape` or `P`: Pause / Resume
- **Mobile**:
  - Swipe Left / Right / Up / Down

## Standalone & Arcade Integration

- Open `index.html` directly in any modern browser to play standalone.
- Also exposes `window.createNeonJungleRunGame(container, options)` for arcade integration.
