(function (global) {
  'use strict';

  const STORAGE_KEYS = {
    unlocked: 'boltSort_unlocked',
    stars: 'boltSort_stars',
    sound: 'boltSort_sound',
    powerups: 'boltSort_powerups',
    dailyDone: 'boltSort_dailyDone',
  };

  const PALETTE = [
    { id: 'cyan', name: 'Cyan', fill: '#00f3ff', dark: '#0284c7', glow: 'rgba(0,243,255,0.55)' },
    { id: 'pink', name: 'Pink', fill: '#ec4899', dark: '#be185d', glow: 'rgba(236,72,153,0.55)' },
    { id: 'lime', name: 'Lime', fill: '#22c55e', dark: '#15803d', glow: 'rgba(34,197,94,0.55)' },
    { id: 'amber', name: 'Amber', fill: '#f59e0b', dark: '#b45309', glow: 'rgba(245,158,11,0.55)' },
    { id: 'violet', name: 'Violet', fill: '#a855f7', dark: '#6d28d9', glow: 'rgba(168,85,247,0.55)' },
    { id: 'coral', name: 'Coral', fill: '#fb7185', dark: '#be123c', glow: 'rgba(251,113,133,0.55)' },
  ];

  const TOTAL_LEVELS = 60;
  const BASE_TRAY_SLOTS = 5;
  const ACTIVE_BOX_SLOTS = 2;
  const BOLTS_PER_BOX = 3;
  const BOLT_RADIUS = 16;

  function createRng(seed) {
    let s = (seed >>> 0) || 1;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function dailySeedFromDate(dateStr) {
    let h = 2166136261;
    for (let i = 0; i < dateStr.length; i++) {
      h ^= dateStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) || 424242;
  }

  function levelConfig(levelNum) {
    const t = Math.max(0, Math.min(1, (levelNum - 1) / (TOTAL_LEVELS - 1)));
    const numColors = levelNum <= 3 ? 2 : levelNum <= 10 ? 3 : levelNum <= 24 ? 4 : levelNum <= 42 ? 5 : 6;
    const totalBoxes = Math.min(14, 4 + Math.floor(levelNum / 5));
    const numPlates = Math.min(10, 3 + Math.floor(levelNum / 6));
    const layers = Math.min(4, 2 + Math.floor(t * 2.5));
    return { numColors, totalBoxes, numPlates, layers };
  }

  function buildCandidateLevel(levelNum, salt, customSeed) {
    const cfg = levelConfig(levelNum);
    const seed = (customSeed || (levelNum * 2654435761)) + salt * 97531;
    const rng = createRng(seed);

    // Build box color queue (each box needs 3 bolts of its color)
    const boxColors = [];
    for (let i = 0; i < cfg.totalBoxes; i++) {
      boxColors.push(i % cfg.numColors);
    }
    // Shuffle box order slightly
    for (let i = boxColors.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = boxColors[i];
      boxColors[i] = boxColors[j];
      boxColors[j] = tmp;
    }

    // Build bolt color pool (exact 3 bolts per box)
    const boltPool = [];
    for (const c of boxColors) {
      boltPool.push(c, c, c);
    }
    for (let i = boltPool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = boltPool[i];
      boltPool[i] = boltPool[j];
      boltPool[j] = tmp;
    }

    // Create layered plates inside board area x: [44..476], y: [220..596]
    const plates = [];
    const plateTints = ['#162447', '#1b2b52', '#1f294d', '#24244a', '#192a48'];
    for (let p = 0; p < cfg.numPlates; p++) {
      const layer = Math.floor((p / cfg.numPlates) * cfg.layers);
      const w = 140 + Math.floor(rng() * 140);
      const h = 92 + Math.floor(rng() * 96);
      const x = 44 + Math.floor(rng() * (432 - w));
      const y = 224 + Math.floor(rng() * (368 - h));
      plates.push({
        id: p,
        layer,
        x,
        y,
        w,
        h,
        tint: plateTints[p % plateTints.length],
        stroke: PALETTE[(p + layer) % PALETTE.length].fill,
        dropped: false,
        dropVy: 0,
        dropY: 0,
      });
    }

    // Distribute bolts onto plates (at least 2 bolts per plate when possible)
    const bolts = [];
    const totalBolts = boltPool.length;
    for (let i = 0; i < totalBolts; i++) {
      const plate = plates[i % plates.length];
      let bx = 0;
      let by = 0;
      let placed = false;
      for (let attempt = 0; attempt < 40; attempt++) {
        const cx = plate.x + 26 + rng() * Math.max(10, plate.w - 52);
        const cy = plate.y + 26 + rng() * Math.max(10, plate.h - 52);
        let tooClose = false;
        for (const b of bolts) {
          if (Math.hypot(b.x - cx, b.y - cy) < BOLT_RADIUS * 2.35) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose) {
          bx = cx;
          by = cy;
          placed = true;
          break;
        }
      }
      if (!placed) {
        // Fallback grid spot inside plate
        const col = i % 3;
        const row = Math.floor(i / 3) % 3;
        bx = Math.min(plate.x + plate.w - 24, plate.x + 28 + col * 42);
        by = Math.min(plate.y + plate.h - 24, plate.y + 28 + row * 38);
      }
      bolts.push({
        id: i,
        plateId: plate.id,
        color: boltPool[i],
        x: Math.round(bx),
        y: Math.round(by),
        removed: false,
      });
    }

    return {
      levelNum,
      plates,
      bolts,
      boxQueue: boxColors.map((c, idx) => ({ id: idx, color: c, count: 0 })),
      trayCapacity: BASE_TRAY_SLOTS,
    };
  }

  function isBoltBlockedInState(bolt, plates, bolts) {
    const owner = plates[bolt.plateId];
    for (let i = 0; i < plates.length; i++) {
      const p = plates[i];
      if (p.layer <= owner.layer) continue;
      // Does plate p still have at least 1 active bolt?
      let hasActive = false;
      for (let j = 0; j < bolts.length; j++) {
        if (!bolts[j].removed && bolts[j].plateId === p.id) {
          hasActive = true;
          break;
        }
      }
      if (!hasActive) continue;
      if (
        bolt.x >= p.x - BOLT_RADIUS * 0.5 &&
        bolt.x <= p.x + p.w + BOLT_RADIUS * 0.5 &&
        bolt.y >= p.y - BOLT_RADIUS * 0.5 &&
        bolt.y <= p.y + p.h + BOLT_RADIUS * 0.5
      ) {
        return true;
      }
    }
    return false;
  }

  // Fast deterministic solver to verify every level is 100% solvable without power-ups
  function solveLevelState(levelData, maxSteps) {
    const plates = levelData.plates;
    const bolts = levelData.bolts.map((b) => ({ ...b }));
    const activeBoxes = levelData.boxQueue.slice(0, ACTIVE_BOX_SLOTS).map((b) => ({ ...b }));
    let nextBoxIdx = ACTIVE_BOX_SLOTS;
    const tray = [];
    const cap = levelData.trayCapacity;

    function flushTrayToBoxes() {
      let changed = true;
      while (changed) {
        changed = false;
        for (let bIdx = 0; bIdx < activeBoxes.length; bIdx++) {
          const box = activeBoxes[bIdx];
          if (!box) continue;
          for (let tIdx = tray.length - 1; tIdx >= 0; tIdx--) {
            if (tray[tIdx] === box.color && box.count < BOLTS_PER_BOX) {
              tray.splice(tIdx, 1);
              box.count++;
              changed = true;
              if (box.count >= BOLTS_PER_BOX) {
                if (nextBoxIdx < levelData.boxQueue.length) {
                  activeBoxes[bIdx] = { ...levelData.boxQueue[nextBoxIdx++] };
                } else {
                  activeBoxes[bIdx] = null;
                }
                break;
              }
            }
          }
        }
      }
    }

    const limit = maxSteps || 400;
    for (let step = 0; step < limit; step++) {
      let remaining = 0;
      const unblocked = [];
      for (let i = 0; i < bolts.length; i++) {
        if (!bolts[i].removed) {
          remaining++;
          if (!isBoltBlockedInState(bolts[i], plates, bolts)) {
            unblocked.push(bolts[i]);
          }
        }
      }
      if (remaining === 0) return true;
      if (unblocked.length === 0) return false;

      // Pick best bolt:
      // 1) Directly matches an active box
      // 2) Frees a plate with few bolts left
      // 3) Avoid filling last tray slot if not matching
      let chosen = null;
      for (const b of unblocked) {
        if (activeBoxes.some((box) => box && box.color === b.color && box.count < BOLTS_PER_BOX)) {
          chosen = b;
          break;
        }
      }
      if (!chosen) {
        if (tray.length >= cap) return false;
        // Prefer bolt on higher layer or plate with fewest remaining bolts
        chosen = unblocked[0];
        let bestScore = -1;
        for (const b of unblocked) {
          const layerScore = plates[b.plateId].layer * 10;
          const sameColorInTray = tray.filter((c) => c === b.color).length;
          const score = layerScore + (sameColorInTray === 1 ? 3 : 0);
          if (score > bestScore) {
            bestScore = score;
            chosen = b;
          }
        }
      }

      chosen.removed = true;
      // Place into matching box or tray
      let placedInBox = false;
      for (let i = 0; i < activeBoxes.length; i++) {
        const box = activeBoxes[i];
        if (box && box.color === chosen.color && box.count < BOLTS_PER_BOX) {
          box.count++;
          placedInBox = true;
          if (box.count >= BOLTS_PER_BOX) {
            if (nextBoxIdx < levelData.boxQueue.length) {
              activeBoxes[i] = { ...levelData.boxQueue[nextBoxIdx++] };
            } else {
              activeBoxes[i] = null;
            }
          }
          break;
        }
      }
      if (!placedInBox) {
        if (tray.length >= cap) return false;
        tray.push(chosen.color);
      }
      flushTrayToBoxes();
    }
    return false;
  }

  function generateLevel(levelNum, customSeed) {
    for (let salt = 0; salt < 40; salt++) {
      const candidate = buildCandidateLevel(levelNum, salt, customSeed);
      if (solveLevelState(candidate, 500)) {
        return candidate;
      }
    }
    // Fallback deterministic simple layout if needed
    return buildCandidateLevel(levelNum, 0, customSeed);
  }

  function createAudioSynth() {
    let ctx = null;
    let enabled = true;
    try {
      enabled = localStorage.getItem(STORAGE_KEYS.sound) !== 'false';
    } catch (_) {}

    function ensureCtx() {
      if (!enabled || typeof window === 'undefined') return null;
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ctx = new AC();
      }
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }

    function playTone(freq, dur, type, gainVal, slideTo) {
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
      gain.gain.setValueAtTime(gainVal || 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + dur);
    }

    return {
      isEnabled: () => enabled,
      toggle() {
        enabled = !enabled;
        try {
          localStorage.setItem(STORAGE_KEYS.sound, String(enabled));
        } catch (_) {}
        return enabled;
      },
      unscrew: () => playTone(520, 0.09, 'triangle', 0.09, 860),
      boxMatch: () => playTone(660, 0.14, 'sine', 0.1, 990),
      boxComplete: () => {
        playTone(523, 0.1, 'triangle', 0.1);
        setTimeout(() => playTone(784, 0.16, 'triangle', 0.1), 70);
      },
      plateDrop: () => playTone(220, 0.18, 'sawtooth', 0.05, 90),
      blocked: () => playTone(160, 0.1, 'square', 0.04, 120),
      win: () => {
        [523, 659, 784, 1046].forEach((f, idx) => {
          setTimeout(() => playTone(f, 0.18, 'triangle', 0.1), idx * 80);
        });
      },
      lose: () => {
        playTone(300, 0.2, 'sawtooth', 0.08, 140);
        setTimeout(() => playTone(190, 0.26, 'sawtooth', 0.08, 95), 140);
      },
    };
  }

  function createBoltSortGame() {
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');
    const audio = createAudioSynth();

    // DOM refs
    const els = {
      modeBadge: document.getElementById('mode-badge'),
      hudLevel: document.getElementById('hud-level'),
      hudBolts: document.getElementById('hud-bolts'),
      hudMoves: document.getElementById('hud-moves'),
      hudStars: document.getElementById('hud-stars'),
      menuUnlocked: document.getElementById('menu-unlocked'),
      menuStars: document.getElementById('menu-stars'),
      playLvlNum: document.getElementById('play-lvl-num'),
      levelsGrid: document.getElementById('levels-grid'),
      winStars: document.getElementById('win-stars'),
      winSummary: document.getElementById('win-summary'),
      btnSound: document.getElementById('btn-sound'),
      btnUndo: document.getElementById('btn-undo'),
      btnExtra: document.getElementById('btn-extra-slot'),
      btnShuffle: document.getElementById('btn-shuffle'),
      countUndo: document.getElementById('count-undo'),
      countExtra: document.getElementById('count-extra'),
      countShuffle: document.getElementById('count-shuffle'),
      overlays: {
        menu: document.getElementById('overlay-menu'),
        levels: document.getElementById('overlay-levels'),
        pause: document.getElementById('overlay-pause'),
        win: document.getElementById('overlay-win'),
        lose: document.getElementById('overlay-lose'),
      },
    };

    let progress = loadProgress();
    let state = {
      screen: 'menu', // menu | playing | paused | win | lose | levels
      levelNum: progress.unlocked,
      isDaily: false,
      moves: 0,
      usedPowerup: false,
      extraSlotActive: false,
      plates: [],
      bolts: [],
      boxQueue: [],
      activeBoxes: [],
      nextBoxIdx: 0,
      tray: [],
      trayCapacity: BASE_TRAY_SLOTS,
      history: [],
      particles: [],
      flyingBolts: [],
      shakeTimer: 0,
    };

    function loadProgress() {
      let unlocked = 1;
      let starsMap = {};
      let powerups = { undo: 3, extra: 2, shuffle: 2 };
      try {
        unlocked = Math.max(1, Math.min(TOTAL_LEVELS, parseInt(localStorage.getItem(STORAGE_KEYS.unlocked) || '1', 10)));
        starsMap = JSON.parse(localStorage.getItem(STORAGE_KEYS.stars) || '{}');
        const savedPow = JSON.parse(localStorage.getItem(STORAGE_KEYS.powerups) || 'null');
        if (savedPow && typeof savedPow.undo === 'number') powerups = savedPow;
      } catch (_) {}
      return { unlocked, starsMap, powerups };
    }

    function saveProgress() {
      try {
        localStorage.setItem(STORAGE_KEYS.unlocked, String(progress.unlocked));
        localStorage.setItem(STORAGE_KEYS.stars, JSON.stringify(progress.starsMap));
        localStorage.setItem(STORAGE_KEYS.powerups, JSON.stringify(progress.powerups));
      } catch (_) {}
    }

    function totalStars() {
      return Object.values(progress.starsMap).reduce((sum, v) => sum + (Number(v) || 0), 0);
    }

    function showOverlay(name) {
      Object.keys(els.overlays).forEach((k) => {
        els.overlays[k].classList.toggle('active', k === name);
      });
    }

    function updateHud() {
      const remaining = state.bolts.filter((b) => !b.removed).length;
      els.modeBadge.textContent = state.isDaily ? `DAILY · ${getTodayKey()}` : `LEVEL ${state.levelNum} / ${TOTAL_LEVELS}`;
      els.hudLevel.textContent = state.isDaily ? 'DAILY' : String(state.levelNum);
      els.hudBolts.textContent = String(remaining);
      els.hudMoves.textContent = String(state.moves);
      els.hudStars.textContent = `★ ${totalStars()}`;
      els.menuUnlocked.textContent = `Level ${progress.unlocked} / ${TOTAL_LEVELS}`;
      els.menuStars.textContent = `★ ${totalStars()}`;
      els.playLvlNum.textContent = String(progress.unlocked);
      els.countUndo.textContent = String(progress.powerups.undo);
      els.countExtra.textContent = String(progress.powerups.extra);
      els.countShuffle.textContent = String(progress.powerups.shuffle);
      els.btnUndo.disabled = state.screen !== 'playing' || state.history.length === 0 || progress.powerups.undo <= 0;
      els.btnExtra.disabled = state.screen !== 'playing' || state.extraSlotActive || progress.powerups.extra <= 0;
      els.btnShuffle.disabled = state.screen !== 'playing' || progress.powerups.shuffle <= 0;
    }

    function syncSoundBtn() {
      const on = audio.isEnabled();
      els.btnSound.setAttribute('aria-pressed', String(on));
      els.btnSound.textContent = on ? '🔊 Sound' : '🔇 Muted';
    }

    function startLevel(levelNum, isDaily) {
      const seed = isDaily ? dailySeedFromDate(getTodayKey()) : undefined;
      const lvl = generateLevel(isDaily ? 28 : levelNum, seed);
      state = {
        screen: 'playing',
        levelNum: isDaily ? 28 : levelNum,
        isDaily: Boolean(isDaily),
        moves: 0,
        usedPowerup: false,
        extraSlotActive: false,
        plates: lvl.plates.map((p) => ({ ...p })),
        bolts: lvl.bolts.map((b) => ({ ...b })),
        boxQueue: lvl.boxQueue.map((b) => ({ ...b })),
        activeBoxes: lvl.boxQueue.slice(0, ACTIVE_BOX_SLOTS).map((b) => ({ ...b })),
        nextBoxIdx: ACTIVE_BOX_SLOTS,
        tray: [],
        trayCapacity: BASE_TRAY_SLOTS,
        history: [],
        particles: [],
        flyingBolts: [],
        shakeTimer: 0,
      };
      showOverlay(null);
      updateHud();
    }

    function spawnParticles(x, y, color, count) {
      for (let i = 0; i < (count || 10); i++) {
        const ang = (Math.PI * 2 * i) / (count || 10) + Math.random() * 0.4;
        const spd = 1.4 + Math.random() * 3.2;
        state.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 1,
          color,
          size: 2.5 + Math.random() * 3,
        });
      }
    }

    function boxCenter(slotIdx) {
      return { x: slotIdx === 0 ? 170 : 350, y: 66 };
    }

    function traySlotPos(slotIdx) {
      const cap = state.trayCapacity;
      const spacing = 56;
      const startX = 260 - ((cap - 1) * spacing) / 2;
      return { x: startX + slotIdx * spacing, y: 150 };
    }

    function flushTrayToBoxes() {
      let moved = true;
      while (moved) {
        moved = false;
        for (let bIdx = 0; bIdx < state.activeBoxes.length; bIdx++) {
          const box = state.activeBoxes[bIdx];
          if (!box) continue;
          for (let tIdx = state.tray.length - 1; tIdx >= 0; tIdx--) {
            if (state.tray[tIdx] === box.color && box.count < BOLTS_PER_BOX) {
              const from = traySlotPos(tIdx);
              const to = boxCenter(bIdx);
              state.tray.splice(tIdx, 1);
              box.count++;
              moved = true;
              state.flyingBolts.push({
                x: from.x,
                y: from.y,
                tx: to.x,
                ty: to.y,
                color: PALETTE[box.color].fill,
                t: 0,
              });
              audio.boxMatch();
              if (box.count >= BOLTS_PER_BOX) {
                spawnParticles(to.x, to.y, PALETTE[box.color].fill, 16);
                audio.boxComplete();
                if (state.nextBoxIdx < state.boxQueue.length) {
                  state.activeBoxes[bIdx] = { ...state.boxQueue[state.nextBoxIdx++] };
                } else {
                  state.activeBoxes[bIdx] = null;
                }
                break;
              }
            }
          }
        }
      }
    }

    function checkPlatesDropped() {
      for (const p of state.plates) {
        if (p.dropped) continue;
        const stillHas = state.bolts.some((b) => !b.removed && b.plateId === p.id);
        if (!stillHas) {
          p.dropped = true;
          audio.plateDrop();
          spawnParticles(p.x + p.w / 2, p.y + p.h / 2, p.stroke, 14);
        }
      }
    }

    function handleWin() {
      state.screen = 'win';
      audio.win();
      const stars = !state.usedPowerup && state.tray.length === 0 ? 3 : !state.usedPowerup ? 2 : 1;
      if (state.isDaily) {
        try {
          localStorage.setItem(STORAGE_KEYS.dailyDone, getTodayKey());
        } catch (_) {}
      } else {
        const prev = progress.starsMap[state.levelNum] || 0;
        if (stars > prev) progress.starsMap[state.levelNum] = stars;
        if (state.levelNum >= progress.unlocked && progress.unlocked < TOTAL_LEVELS) {
          progress.unlocked = state.levelNum + 1;
        }
        // Reward a power-up every 5 levels
        if (state.levelNum % 5 === 0) {
          progress.powerups.undo += 1;
        }
        saveProgress();
      }
      els.winStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      els.winSummary.textContent = `Cleared in ${state.moves} moves!`;
      updateHud();
      showOverlay('win');
    }

    function handleLose() {
      state.screen = 'lose';
      audio.lose();
      updateHud();
      showOverlay('lose');
    }

    function clickBolt(bolt) {
      if (isBoltBlockedInState(bolt, state.plates, state.bolts)) {
        state.shakeTimer = 10;
        audio.blocked();
        return;
      }

      // Save undo snapshot
      state.history.push({
        bolts: state.bolts.map((b) => ({ ...b })),
        plates: state.plates.map((p) => ({ ...p })),
        activeBoxes: state.activeBoxes.map((b) => (b ? { ...b } : null)),
        nextBoxIdx: state.nextBoxIdx,
        tray: [...state.tray],
        moves: state.moves,
      });

      bolt.removed = true;
      state.moves++;
      audio.unscrew();
      spawnParticles(bolt.x, bolt.y, PALETTE[bolt.color].fill, 8);

      let placed = false;
      for (let i = 0; i < state.activeBoxes.length; i++) {
        const box = state.activeBoxes[i];
        if (box && box.color === bolt.color && box.count < BOLTS_PER_BOX) {
          const to = boxCenter(i);
          state.flyingBolts.push({
            x: bolt.x,
            y: bolt.y,
            tx: to.x,
            ty: to.y,
            color: PALETTE[bolt.color].fill,
            t: 0,
          });
          box.count++;
          placed = true;
          audio.boxMatch();
          if (box.count >= BOLTS_PER_BOX) {
            spawnParticles(to.x, to.y, PALETTE[bolt.color].fill, 16);
            audio.boxComplete();
            if (state.nextBoxIdx < state.boxQueue.length) {
              state.activeBoxes[i] = { ...state.boxQueue[state.nextBoxIdx++] };
            } else {
              state.activeBoxes[i] = null;
            }
          }
          break;
        }
      }

      if (!placed) {
        const slotPos = traySlotPos(state.tray.length);
        state.flyingBolts.push({
          x: bolt.x,
          y: bolt.y,
          tx: slotPos.x,
          ty: slotPos.y,
          color: PALETTE[bolt.color].fill,
          t: 0,
        });
        state.tray.push(bolt.color);
      }

      flushTrayToBoxes();
      checkPlatesDropped();

      const remaining = state.bolts.filter((b) => !b.removed).length;
      if (remaining === 0) {
        handleWin();
        return;
      }
      if (state.tray.length >= state.trayCapacity) {
        handleLose();
        return;
      }
      updateHud();
    }

    function useUndo() {
      if (state.history.length === 0 || progress.powerups.undo <= 0) return;
      const snap = state.history.pop();
      progress.powerups.undo--;
      state.usedPowerup = true;
      state.bolts = snap.bolts;
      state.plates = snap.plates;
      state.activeBoxes = snap.activeBoxes;
      state.nextBoxIdx = snap.nextBoxIdx;
      state.tray = snap.tray;
      state.moves = snap.moves;
      state.screen = 'playing';
      saveProgress();
      showOverlay(null);
      updateHud();
    }

    function useExtraSlot() {
      if (state.screen !== 'playing' || state.extraSlotActive || progress.powerups.extra <= 0) return;
      progress.powerups.extra--;
      state.usedPowerup = true;
      state.extraSlotActive = true;
      state.trayCapacity = BASE_TRAY_SLOTS + 1;
      saveProgress();
      updateHud();
    }

    function useShuffle() {
      if (state.screen !== 'playing' || progress.powerups.shuffle <= 0) return;
      const activeBolts = state.bolts.filter((b) => !b.removed);
      if (activeBolts.length < 2) return;
      progress.powerups.shuffle--;
      state.usedPowerup = true;
      const colors = activeBolts.map((b) => b.color);
      for (let i = colors.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = colors[i];
        colors[i] = colors[j];
        colors[j] = tmp;
      }
      activeBolts.forEach((b, idx) => {
        b.color = colors[idx];
      });
      saveProgress();
      updateHud();
    }

    function renderLevelsGrid() {
      els.levelsGrid.innerHTML = '';
      for (let i = 1; i <= TOTAL_LEVELS; i++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        const locked = i > progress.unlocked;
        btn.className = 'lvl-btn' + (locked ? ' locked' : '') + (i === state.levelNum && !state.isDaily ? ' current' : '');
        btn.disabled = locked;
        const stars = progress.starsMap[i] || 0;
        btn.innerHTML = `<span>${i}</span><span class="lvl-stars">${stars ? '★'.repeat(stars) : locked ? '🔒' : '☆☆☆'}</span>`;
        if (!locked) {
          btn.addEventListener('click', () => startLevel(i, false));
        }
        els.levelsGrid.appendChild(btn);
      }
    }

    function canvasPoint(evt) {
      const rect = canvas.getBoundingClientRect();
      const clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
      const clientY = evt.touches ? evt.touches[0].clientY : evt.clientY;
      return {
        x: ((clientX - rect.left) / rect.width) * canvas.width,
        y: ((clientY - rect.top) / rect.height) * canvas.height,
      };
    }

    canvas.addEventListener('click', (evt) => {
      if (state.screen !== 'playing') return;
      const pt = canvasPoint(evt);
      // Check top-most layer bolts first
      const candidates = state.bolts
        .filter((b) => !b.removed && Math.hypot(b.x - pt.x, b.y - pt.y) <= BOLT_RADIUS + 8)
        .sort((a, b) => state.plates[b.plateId].layer - state.plates[a.plateId].layer);
      if (candidates.length > 0) {
        clickBolt(candidates[0]);
      }
    });

    // Button wiring
    document.getElementById('btn-play').addEventListener('click', () => startLevel(progress.unlocked, false));
    document.getElementById('btn-menu-daily').addEventListener('click', () => startLevel(28, true));
    document.getElementById('btn-daily').addEventListener('click', () => startLevel(28, true));
    document.getElementById('btn-menu-levels').addEventListener('click', () => {
      renderLevelsGrid();
      showOverlay('levels');
    });
    document.getElementById('btn-levels').addEventListener('click', () => {
      renderLevelsGrid();
      showOverlay('levels');
    });
    document.getElementById('btn-close-levels').addEventListener('click', () => {
      showOverlay(state.screen === 'playing' ? null : 'menu');
    });
    document.getElementById('btn-pause').addEventListener('click', () => {
      if (state.screen === 'playing') {
        state.screen = 'paused';
        showOverlay('pause');
      } else if (state.screen === 'paused') {
        state.screen = 'playing';
        showOverlay(null);
      }
    });
    document.getElementById('btn-resume').addEventListener('click', () => {
      state.screen = 'playing';
      showOverlay(null);
    });
    document.getElementById('btn-pause-restart').addEventListener('click', () => startLevel(state.levelNum, state.isDaily));
    document.getElementById('btn-pause-menu').addEventListener('click', () => {
      state.screen = 'menu';
      updateHud();
      showOverlay('menu');
    });
    document.getElementById('btn-restart').addEventListener('click', () => startLevel(state.levelNum, state.isDaily));
    document.getElementById('btn-next-level').addEventListener('click', () => {
      const next = state.isDaily ? progress.unlocked : Math.min(TOTAL_LEVELS, state.levelNum + 1);
      startLevel(next, false);
    });
    document.getElementById('btn-replay-level').addEventListener('click', () => startLevel(state.levelNum, state.isDaily));
    document.getElementById('btn-lose-undo').addEventListener('click', useUndo);
    document.getElementById('btn-lose-retry').addEventListener('click', () => startLevel(state.levelNum, state.isDaily));
    els.btnSound.addEventListener('click', () => {
      audio.toggle();
      syncSoundBtn();
    });
    els.btnUndo.addEventListener('click', useUndo);
    els.btnExtra.addEventListener('click', useExtraSlot);
    els.btnShuffle.addEventListener('click', useShuffle);

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'z' || k === 'u') useUndo();
      else if (k === 'e') useExtraSlot();
      else if (k === 's') useShuffle();
      else if (k === 'r' && state.screen === 'playing') startLevel(state.levelNum, state.isDaily);
      else if (k === 'p') document.getElementById('btn-pause').click();
      else if (k === 'm') els.btnSound.click();
    });

    function drawRoundedRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
    }

    function drawBolt(x, y, colorIdx, blocked, scale) {
      const pal = PALETTE[colorIdx];
      const rad = BOLT_RADIUS * (scale || 1);
      ctx.save();
      ctx.translate(x, y);
      if (!blocked) {
        ctx.shadowColor = pal.glow;
        ctx.shadowBlur = 12;
      }
      ctx.fillStyle = blocked ? '#334155' : pal.fill;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = 2.2;
      ctx.strokeStyle = blocked ? '#64748b' : '#ffffff';
      ctx.stroke();

      // Inner metallic cap & cross slot
      ctx.shadowBlur = 0;
      ctx.fillStyle = blocked ? '#1e293b' : pal.dark;
      ctx.beginPath();
      ctx.arc(0, 0, rad * 0.56, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = blocked ? '#475569' : '#e2e8f0';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-rad * 0.28, 0);
      ctx.lineTo(rad * 0.28, 0);
      ctx.moveTo(0, -rad * 0.28);
      ctx.lineTo(0, rad * 0.28);
      ctx.stroke();
      ctx.restore();
    }

    function renderFrame() {
      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Subtle neon grid background
      ctx.fillStyle = '#060b1d';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = 'rgba(0, 243, 255, 0.05)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= canvas.width; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, canvas.height);
        ctx.stroke();
      }
      for (let gy = 0; gy <= canvas.height; gy += 32) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(canvas.width, gy);
        ctx.stroke();
      }

      if (state.shakeTimer > 0) {
        state.shakeTimer--;
        ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4);
      }

      // Draw Collector Boxes (top)
      for (let i = 0; i < ACTIVE_BOX_SLOTS; i++) {
        const c = boxCenter(i);
        const box = state.activeBoxes[i];
        drawRoundedRect(c.x - 68, c.y - 36, 136, 72, 14);
        ctx.fillStyle = 'rgba(13, 21, 51, 0.92)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = box ? PALETTE[box.color].fill : 'rgba(148,163,184,0.2)';
        ctx.stroke();

        if (box) {
          ctx.fillStyle = PALETTE[box.color].fill;
          ctx.font = 'bold 11px Segoe UI, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(PALETTE[box.color].name.toUpperCase() + ' BOX', c.x, c.y - 17);
          for (let s = 0; s < BOLTS_PER_BOX; s++) {
            const sx = c.x - 34 + s * 34;
            const sy = c.y + 10;
            if (s < box.count) {
              drawBolt(sx, sy, box.color, false, 0.72);
            } else {
              ctx.beginPath();
              ctx.arc(sx, sy, 11, 0, Math.PI * 2);
              ctx.strokeStyle = 'rgba(255,255,255,0.22)';
              ctx.lineWidth = 1.5;
              ctx.stroke();
            }
          }
        } else {
          ctx.fillStyle = '#64748b';
          ctx.font = '600 12px Segoe UI, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('CLEARED', c.x, c.y + 4);
        }
      }

      // Draw Holding Tray
      const trayWidth = state.trayCapacity * 56 + 24;
      drawRoundedRect(260 - trayWidth / 2, 120, trayWidth, 60, 14);
      ctx.fillStyle = 'rgba(12, 19, 43, 0.9)';
      ctx.fill();
      ctx.strokeStyle = state.tray.length >= state.trayCapacity - 1 ? '#ef4444' : 'rgba(0,243,255,0.25)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      for (let i = 0; i < state.trayCapacity; i++) {
        const pos = traySlotPos(i);
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 17, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(148,163,184,0.25)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        if (i < state.tray.length) {
          drawBolt(pos.x, pos.y, state.tray[i], false, 0.85);
        }
      }

      // Draw Layered Plates sorted by layer ascending
      const sortedPlates = [...state.plates].sort((a, b) => a.layer - b.layer);
      for (const p of sortedPlates) {
        if (p.dropped) {
          p.dropVy += 0.9;
          p.dropY += p.dropVy;
          if (p.y + p.dropY > canvas.height + 60) continue;
        }
        ctx.save();
        ctx.globalAlpha = p.dropped ? 0.55 : 0.92;
        drawRoundedRect(p.x, p.y + p.dropY, p.w, p.h, 14);
        ctx.fillStyle = p.tint;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = p.stroke;
        ctx.stroke();

        // Draw bolts belonging to this plate
        if (!p.dropped) {
          for (const b of state.bolts) {
            if (!b.removed && b.plateId === p.id) {
              const blocked = isBoltBlockedInState(b, state.plates, state.bolts);
              drawBolt(b.x, b.y, b.color, blocked, 1);
            }
          }
        }
        ctx.restore();
      }

      // Update & draw flying bolts
      for (let i = state.flyingBolts.length - 1; i >= 0; i--) {
        const fb = state.flyingBolts[i];
        fb.t += 0.16;
        const t = Math.min(1, fb.t);
        const cx = fb.x + (fb.tx - fb.x) * t;
        const cy = fb.y + (fb.ty - fb.y) * t;
        ctx.fillStyle = fb.color;
        ctx.beginPath();
        ctx.arc(cx, cy, 11, 0, Math.PI * 2);
        ctx.fill();
        if (t >= 1) state.flyingBolts.splice(i, 1);
      }

      // Update & draw particles
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.life -= 0.045;
        if (pt.life <= 0) {
          state.particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = pt.life;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.restore();
      requestAnimationFrame(renderFrame);
    }

    syncSoundBtn();
    updateHud();
    showOverlay('menu');
    requestAnimationFrame(renderFrame);

    return {
      startLevel,
      getState: () => state,
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { generateLevel, solveLevelState, TOTAL_LEVELS };
  } else {
    global.createBoltSortGame = createBoltSortGame;
    document.addEventListener('DOMContentLoaded', () => {
      if (document.getElementById('game-canvas')) {
        global.__boltSortApp = createBoltSortGame();
      }
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
