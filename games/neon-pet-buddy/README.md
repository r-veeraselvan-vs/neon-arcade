# Neon Pet Buddy – Zippy

An interactive neon virtual pet game featuring **Zippy**, built with HTML5 Canvas, CSS3, Vanilla JavaScript, Web Audio API, Speech Synthesis, and LocalStorage.

## Architecture
- `js/pet-renderer.js`: Procedural Canvas animation for Zippy (idle, blinking, jump, sleep, eat, happy/sad/surprised reactions, equipped hats/glasses/scarf, and room themes).
- `js/items.js`: `6` food/care items, `11` wardrobe/color/room customizations, and `5` achievements.
- `js/minigames.js`: `3` playable mini-games (`Pet Catch`, `Bubble Pop`, `Memory Match`) awarding virtual coins and XP.
- `js/sound.js` & `js/save.js`: Web Audio SFX, optional Speech Synthesis + explicit-click Microphone Recorder, and LocalStorage save manager with clamped offline decay.
- `game.js`: Pet room interactions (tap, pet, drag), 6 needs bars, shop, wardrobe, daily gift, and `window.createNeonPetBuddyGame`.

## Integration API
```js
const game = window.createNeonPetBuddyGame(container, {
  onScoreChange: (coins) => {},
  onPetLevelUp: (level) => {},
  onPetInteraction: (action) => {},
  onMiniGameComplete: (result) => {},
  onExit: () => {}
});
```
Returned controls: `start()`, `pause()`, `resume()`, `restart()`, `destroy()`.
