# Neon Kart Rush (2.5D Chase-Camera Upgrade)

A 2.5D pseudo-3D chase-camera arcade kart racer built with HTML5 Canvas, CSS3, Vanilla JavaScript, Web Audio API, and LocalStorage for **NEON ARCADE**.

## Features

- **2.5D Perspective Chase-Camera Engine**: Road curves, S-bends, hairpins, elevation hills, alternating neon kerbs, dashed lane lines, parallax horizon mountains, trackside buildings, trees, billboards, spectator stands, and start/finish checkered strip.
- **Detailed 4-Wheel Racing Karts**: Front steering wheels, aerodynamic chassis, bumpers, spoilers, helmeted driver, brake lights, drift tilt, nitro exhaust flames, and speed lines.
- **10 Themed Circuits**: Neon City Circuit, Tropical Island Speedway, Cyber Desert Rally, Frozen Mountain Track, Lava Volcano Circuit, Space Station Raceway, Jungle Adventure Track, Sunset Coastal Highway, Robot Factory, and Night Carnival.
- **6 Modes, 8 Karts, 8 Characters & 7 Power-Ups** with live Garage kart preview and LocalStorage persistence.

## Controls

- **Desktop**: `W`/Up Accelerate, `S`/Down Brake/Reverse, `A`/`D` or Left/Right Steer, `Shift` Drift (release for mini-turbo), `X` Nitro, `Space` Power-up, `P`/`Esc` Pause.
- **Mobile**: On-screen steering, gas, brake, drift, nitro, and item buttons.

## Arcade Integration API

`window.createNeonKartRushGame(container, options = {})` returns `{ start, pause, resume, restart, destroy }` with `onGameOver`, `onScoreChange`, `onExit`, `onRaceComplete`, `onPositionChange`, `onLapComplete`, and `onProgressChange`.
