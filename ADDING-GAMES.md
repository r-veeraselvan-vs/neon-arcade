# Adding New Games to NEON ARCADE

NEON ARCADE is designed so every new mini-game plugs into the portal with **zero changes** to `index.html`, `style.css`, or `app.js`.

## Step-by-Step Procedure

1. **Create a game folder** inside `common/games/`:
   ```text
   common/games/<game-id>/
   ├── index.html
   ├── style.css
   ├── game.js
   └── assets/
   ```
2. **Keep all paths relative** inside your game's `index.html` (for example `href="style.css"`, `src="game.js"`, `src="assets/..."`) so the game works both standalone and inside `/games/<game-id>/`.
3. **Add a Back to Arcade link** inside your game's header or menu pointing back to the portal:
   ```html
   <a href="../../index.html" class="back-arcade-link">&larr; Arcade</a>
   ```
4. **Add a thumbnail image** (recommended 16:9 PNG/JPG/SVG) to `common/assets/images/<game-id>.png`. If omitted or missing, the portal automatically displays `assets/images/placeholder.svg`.
5. **Register the game in `common/games.json`** by appending an object to the JSON array:
   ```json
   {
     "id": "cyber-pong",
     "title": "Cyber Pong",
     "description": "Fast-paced neon paddle duel with power-up multipliers.",
     "category": "Arcade",
     "difficulty": "Easy",
     "thumbnail": "assets/images/cyber-pong.png",
     "path": "games/cyber-pong/index.html",
     "featured": false,
     "status": "available"
   }
   ```

## Supported Fields in `games.json`

| Field | Type | Description |
| :--- | :--- | :--- |
| `id` | string | Unique slug matching the folder name |
| `title` | string | Display name on cards |
| `description` | string | Short 1–2 line summary |
| `category` | string | `Arcade`, `Action`, `Puzzle`, `Adventure`, `Racing`, `Strategy`, or `Casual` |
| `difficulty` | string | `Easy`, `Medium`, or `Hard` |
| `thumbnail` | string | Path relative to `common/` (e.g. `assets/images/cyber-pong.png`) |
| `path` | string | Entry HTML relative to `common/` (e.g. `games/cyber-pong/index.html`) |
| `featured` | boolean | `true` to show in the Featured Games section |
| `status` | string | `"available"` (playable) or `"coming-soon"` |
