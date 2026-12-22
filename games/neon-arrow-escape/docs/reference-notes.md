# Step 0 — Reference Arrow-Maze Study Notes

Studied via Google Play listing, Apple App Store listing, official publisher site, and gameplay walkthroughs (no blocks encountered).

---

## 1. Visual Look & Board Style
- **Background:** Crisp white / cool off-white (`#FFFFFF`–`#F8FAFC`) with a faint light gray-blue dot matrix at grid intersections and no enclosing border box.
- **Lines & Corners:** Thin uniform charcoal/black lines (`#111827`, ~2–3px at normal zoom), sharp 90° corners, and compact solid black triangular arrowheads (`~2.2x` stroke width). Zero glow/neon in the default Classic theme.
- **Dense Maze Packing:** Arrow-lines cover the board shape densely side by side with thin gaps between parallel paths.
- **Board Shapes:** Square, rectangle, triangle/tree, heart, star, house, cat/animal outline, and multi-block clusters.
- **Moving / Hint / Blocked State:** Moving or hinted lines turn red (`#EF4444`) while sliding head-first along their path; blocked lines move forward to touch the blocker, bounce back, trigger a short screen shake, and cost 1 life.

---

## 2. HUD & Screen Layout
- **Phone-style Centered Column (`max-width: 480–520px` on desktop, full screen on mobile):**
  - **Top Bar (1 row of compact rounded light-grey/white pills):**
    1. `<` Back button (round circle)
    2. `Level` pill (small label over level number)
    3. Lives pill (3 small upward arrow icons; active in red/orange, lost in grey)
    4. Progress pill (slim green fill bar + `%` cleared)
    5. `↻` Restart button (round circle)
  - **Center:** Dot-grid board filling screen width with clean margin.
  - **Bottom Center:** Two round icon buttons — Palette (Theme) and Lightbulb (Hint with count badge).
  - **Tutorial (Level 1):** Animated hand pointer tapping the first free line.
  - **Win / Fail Cards:** `"Level Complete"` card with stars + `"Next Level"` CTA; `"Out of Lives"` card with `"Retry"`.
