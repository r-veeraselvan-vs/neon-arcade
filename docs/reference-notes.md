# Phase 0 — Poki.com Reference Notes (`https://poki.com/`)

Captured via headless Chromium at `1920x1080`, `1440x900`, `1024x768`, `768x1024`, `390x844`, and `360x640`.

---

## 1. Multi-Viewport Grid & Navigation Measurements

| Viewport | Grid Cols | `1x1` Tile (px) | `2x2` Tile (px) | Gap (px) | Side Padding (px) | Nav Pill |
|---|---|---|---|---|---|---|
| `1920x1080` | **13** | `127.84 x 127.84` | `271.70 x 271.70` | `16` | `25.5` | `343 x 56` @ `y=16` |
| `1440x900` | **9** | `130.67 x 130.67` | `277.33 x 277.33` | `16` | `60.5` | `343 x 56` @ `y=16` |
| `1024x768` | **9** | `94.66 x 94.66` | `205.33 x 205.33` | `16` | `14.5` | `343 x 56` @ `y=16` |
| `768x1024` | **6** | `94 x 94` | `204 x 204` | `16` | `54.5` | `343 x 56` @ `y=16` |
| `390x844` | **6** (2 center cols visible) | `94 x 94` | `204 x 204` | `16` | centered | `343 x 56` @ `y=16` |
| `360x640` | **6** (2 center cols visible) | `94 x 94` | `204 x 204` | `16` | centered | `343 x 56` @ `y=16` |

---

## 2. Tile Design & Hover Behavior
- **Shape:** Pure `1:1` square image tiles (`border-radius: 16px`, `object-fit: cover`), zero text bar below the tile.
- **Featured Span:** `2x2` tiles placed inside the dense grid (`grid-auto-flow: dense`).
- **Hover State (`1440x900`):**
  - Rest: `130.67 x 130.67px`
  - Hover: `135.81 x 135.81px` (`~1.04x` scale) + `~4px` upward `translateY` lift + deeper drop shadow + bottom dark-to-transparent gradient scrim revealing centered bold white title text.

---

## 3. Carousels, Category Pages, Game Pages & Footer
- **Carousels:** `28px` section heading + `36x36px` circular `<` / `>` arrow buttons (`8px` apart) + horizontal snap-scroll row (`12px`–`16px` gap) + `"Show more"` link.
- **Category Page (`/en/action`):** Top `<h1>` banner card integrated directly with the dense square tile grid, followed below by editorial SEO text and footer.
- **Game Page (`/en/g/war-the-knights`):** Centered `16:9` game player + attached bottom toolbar (title + action buttons), flanked/followed by dense square related-game tiles, reserved `728x90` / `300x250` ad slots clearly separated from controls, and `About` / `How to play` / `FAQ` below.
- **Footer:** Brand + tagline on left, 3 link columns (`248px` pitch on desktop, stacked on mobile).

---

## 4. NEON ARCADE Token Mapping (Brand Preserved)
- **Background:** `#050816` (deep navy)
- **Surface / Panel:** `#0b1030`
- **Accents:** `#00e5ff` (cyan), `#ff2bd6` (magenta), `#8a5cff` (purple), `#7dff6a` (lime), `#ffd23f` (yellow)
- **Reference Screenshots:** `C:\Users\Infovenz\.gemini\antigravity\brain\157c9e56-b08f-49fe-9688-a7c80f836a48\browser_sandbox\screenshots\` (steps 32, 34, 36, 38, 40, 68, 73).
