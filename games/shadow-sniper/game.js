(function (global) {
  'use strict';

  const STORAGE_KEYS = {
    unlocked: 'shadowSniper_unlocked',
    stars: 'shadowSniper_stars',
    coins: 'shadowSniper_coins',
    rounds: 'shadowSniper_rounds',
    activeRound: 'shadowSniper_activeRound',
    sound: 'shadowSniper_sound',
    dailyDone: 'shadowSniper_dailyDone',
  };

  const W = 880;
  const H = 500;
  const FIXED_DT = 1 / 60;
  const BULLET_SPEED = 780;
  const WORLDS = ['Neon City', 'Reactor', 'Sky Dock', 'Data Vault'];

  const ROUND_TYPES = [
    { id: 'standard', name: 'Standard Rifle', maxBounces: 2, pierce: 0, blast: 0, cost: 0 },
    { id: 'piercing', name: 'Piercing Round', maxBounces: 2, pierce: 1, blast: 0, cost: 70 },
    { id: 'explosive', name: 'Explosive Round', maxBounces: 2, pierce: 0, blast: 68, cost: 95 },
    { id: 'ricochet', name: 'Ricochet Pro', maxBounces: 5, pierce: 0, blast: 0, cost: 110 },
  ];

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

  function safeJsonParse(str, fallback) {
    try {
      const p = JSON.parse(str);
      return p !== null && typeof p === 'object' ? p : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function segCircleHit(x1, y1, x2, y2, cx, cy, r) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return Math.hypot(cx - x1, cy - y1) <= r;
    let t = ((cx - x1) * dx + (cy - y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = x1 + t * dx;
    const py = y1 + t * dy;
    return Math.hypot(cx - px, cy - py) <= r;
  }

  function segSegIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
    const rdx = bx - ax;
    const rdy = by - ay;
    const sdx = dx - cx;
    const sdy = dy - cy;
    const denom = rdx * sdy - rdy * sdx;
    if (Math.abs(denom) < 1e-6) return null;
    const t = ((cx - ax) * sdy - (cy - ay) * sdx) / denom;
    const u = ((cx - ax) * rdy - (cy - ay) * rdx) / denom;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
      const len = Math.hypot(sdx, sdy) || 1;
      let nx = -sdy / len;
      let ny = sdx / len;
      if (rdx * nx + rdy * ny > 0) {
        nx = -nx;
        ny = -ny;
      }
      return { t, x: ax + t * rdx, y: ay + t * rdy, nx, ny };
    }
    return null;
  }

  function cloneLevel(lvl) {
    return {
      ...lvl,
      player: { ...lvl.player },
      enemies: lvl.enemies.map((e) => ({ ...e, alive: true })),
      friendlies: lvl.friendlies.map((f) => ({ ...f, alive: true })),
      walls: lvl.walls.map((w) => ({ ...w })),
      barrels: lvl.barrels.map((b) => ({ ...b, alive: true })),
      crates: lvl.crates.map((c) => ({ ...c, vy: 0, falling: false, settled: false })),
      platforms: lvl.platforms.map((p) => ({ ...p, t: 0 })),
      switches: lvl.switches.map((s) => ({ ...s, triggered: false })),
      gates: lvl.gates.map((g) => ({ ...g, open: false })),
    };
  }

  function stepWorldObjects(simState, dt) {
    simState.platforms.forEach((p) => {
      p.t += dt * (p.speed || 1.8);
      p.x = p.baseX + Math.sin(p.t) * (p.ampX || 0);
      p.y = p.baseY + Math.cos(p.t) * (p.ampY || 0);
    });
    simState.crates.forEach((c) => {
      if (!c.falling || c.settled) return;
      c.vy += 650 * dt;
      c.y += c.vy * dt;
      simState.enemies.forEach((e) => {
        if (e.alive && Math.hypot(e.x - c.x, e.y - c.y) < (c.r || 18) + (e.r || 16)) {
          e.alive = false;
        }
      });
      if (c.y >= H - 24) {
        c.y = H - 24;
        c.settled = true;
      }
    });
  }

  function triggerBarrel(simState, barrel) {
    if (!barrel.alive) return;
    barrel.alive = false;
    const rad = barrel.blast || 85;
    simState.enemies.forEach((e) => {
      if (e.alive && Math.hypot(e.x - barrel.x, e.y - barrel.y) <= rad) e.alive = false;
    });
    simState.crates.forEach((c) => {
      if (!c.falling && Math.hypot(c.x - barrel.x, c.y - barrel.y) <= rad) c.falling = true;
    });
  }

  // Deterministic shot simulator used by both gameplay and solver/QA tests
  function simulateSingleShot(simState, angleDeg, roundType, dt) {
    const rad = (angleDeg * Math.PI) / 180;
    const rt = roundType || ROUND_TYPES[0];
    let x = simState.player.x + Math.cos(rad) * 24;
    let y = simState.player.y + Math.sin(rad) * 24;
    let vx = Math.cos(rad) * BULLET_SPEED;
    let vy = Math.sin(rad) * BULLET_SPEED;
    let bounces = rt.maxBounces;
    let pierceLeft = rt.pierce || 0;
    let friendlyHit = false;
    const stepDt = dt || FIXED_DT;

    for (let tick = 0; tick < 180; tick++) {
      stepWorldObjects(simState, stepDt);
      const sub = 3;
      const sdt = stepDt / sub;
      for (let s = 0; s < sub; s++) {
        const nx = x + vx * sdt;
        const ny = y + vy * sdt;

        // Check friendly bots first
        for (const f of simState.friendlies) {
          if (f.alive && segCircleHit(x, y, nx, ny, f.x, f.y, f.r || 15)) {
            f.alive = false;
            friendlyHit = true;
            return { friendlyHit: true, done: true };
          }
        }

        // Check enemy bots
        for (const e of simState.enemies) {
          if (e.alive && segCircleHit(x, y, nx, ny, e.x, e.y, e.r || 16)) {
            e.alive = false;
            if (rt.blast > 0) {
              simState.enemies.forEach((oe) => {
                if (oe.alive && Math.hypot(oe.x - e.x, oe.y - e.y) <= rt.blast) oe.alive = false;
              });
            }
            if (pierceLeft > 0) {
              pierceLeft--;
            } else {
              return { friendlyHit: false, done: true };
            }
          }
        }

        // Check barrels
        for (const b of simState.barrels) {
          if (b.alive && segCircleHit(x, y, nx, ny, b.x, b.y, b.r || 16)) {
            triggerBarrel(simState, b);
            return { friendlyHit: false, done: true };
          }
        }

        // Check crates
        for (const c of simState.crates) {
          if (!c.falling && segCircleHit(x, y, nx, ny, c.x, c.y, c.r || 18)) {
            c.falling = true;
            return { friendlyHit: false, done: true };
          }
        }

        // Check switches
        for (const sw of simState.switches) {
          if (!sw.triggered && segCircleHit(x, y, nx, ny, sw.x, sw.y, sw.r || 14)) {
            sw.triggered = true;
            simState.gates.forEach((g) => {
              if (g.id === sw.gateId) g.open = true;
            });
          }
        }

        // Check closed laser gates
        for (const g of simState.gates) {
          if (!g.open && segSegIntersect(x, y, nx, ny, g.x1, g.y1, g.x2, g.y2)) {
            return { friendlyHit: false, done: true };
          }
        }

        // Check mirror walls + outer arena bounds
        const allWalls = [
          ...simState.walls,
          ...simState.platforms.map((p) => ({ x1: p.x - p.w / 2, y1: p.y, x2: p.x + p.w / 2, y2: p.y })),
          { x1: 12, y1: 12, x2: W - 12, y2: 12 },
          { x1: W - 12, y1: 12, x2: W - 12, y2: H - 12 },
          { x1: W - 12, y1: H - 12, x2: 12, y2: H - 12 },
          { x1: 12, y1: H - 12, x2: 12, y2: 12 },
        ];

        let bestHit = null;
        for (const w of allWalls) {
          const hit = segSegIntersect(x, y, nx, ny, w.x1, w.y1, w.x2, w.y2);
          if (hit && (!bestHit || hit.t < bestHit.t)) bestHit = hit;
        }

        if (bestHit) {
          if (bounces > 0) {
            bounces--;
            const dot = vx * bestHit.nx + vy * bestHit.ny;
            vx = vx - 2 * dot * bestHit.nx;
            vy = vy - 2 * dot * bestHit.ny;
            x = bestHit.x + bestHit.nx * 2;
            y = bestHit.y + bestHit.ny * 2;
          } else {
            return { friendlyHit: false, done: true };
          }
        } else {
          x = nx;
          y = ny;
        }
      }
    }
    // Let crates finish falling
    for (let k = 0; k < 60; k++) stepWorldObjects(simState, stepDt);
    return { friendlyHit, done: true };
  }

  function findWorkingShot(simState) {
    const startAlive = simState.enemies.filter((e) => e.alive).length;
    if (startAlive === 0) return null;
    for (let deg = -85; deg <= 85; deg += 2) {
      const test = cloneLevel({
        ...simState,
        enemies: simState.enemies.filter((e) => e.alive),
        friendlies: simState.friendlies.filter((f) => f.alive),
        barrels: simState.barrels.filter((b) => b.alive),
      });
      const res = simulateSingleShot(test, deg, ROUND_TYPES[0]);
      if (!res.friendlyHit) {
        const afterAlive = test.enemies.filter((e) => e.alive).length;
        if (afterAlive < startAlive || test.gates.some((g, i) => g.open && !simState.gates[i].open)) {
          return { angle: deg, power: 100 };
        }
      }
    }
    return null;
  }

  function replaySolution(lvl, shots) {
    const sim = cloneLevel(lvl);
    for (const s of shots) {
      const res = simulateSingleShot(sim, s.angle, ROUND_TYPES[0]);
      if (res.friendlyHit) return false;
      for (let k = 0; k < 70; k++) stepWorldObjects(sim, FIXED_DT);
      if (sim.enemies.every((e) => !e.alive)) return true;
    }
    return sim.enemies.every((e) => !e.alive);
  }

  function buildCampaignLevel(num, customSeed) {
    const worldIdx = Math.floor((num - 1) / 10);
    const rng = createRng(customSeed || num * 1299709);
    const player = { x: 86, y: 250 + Math.round((rng() - 0.5) * 140) };
    const enemyCount = num <= 8 ? 1 : num <= 24 ? 2 : 3;
    const bullets = Math.min(6, enemyCount + 2);

    const enemies = [];
    for (let i = 0; i < enemyCount; i++) {
      enemies.push({
        x: 420 + Math.round(rng() * 340),
        y: 90 + Math.round(rng() * 310),
        r: 17,
      });
    }

    const friendlies = num >= 5 ? [{ x: 260 + Math.round(rng() * 140), y: 120 + Math.round(rng() * 250), r: 15 }] : [];
    const walls = [];
    if (num >= 3) {
      walls.push({ x1: 300, y1: 110 + Math.round(rng() * 60), x2: 300, y2: 240 + Math.round(rng() * 80) });
    }
    if (num >= 12) {
      walls.push({ x1: 480, y1: 60, x2: 680, y2: 60 });
    }
    const barrels = num % 4 === 0 ? [{ x: enemies[0].x - 36, y: enemies[0].y + 12, r: 16, blast: 90 }] : [];
    const crates = num % 6 === 0 && enemies[0].y > 180 ? [{ x: enemies[0].x, y: enemies[0].y - 90, r: 18 }] : [];
    const platforms = num >= 21 ? [{ baseX: 520, baseY: 260, x: 520, y: 260, w: 90, ampX: 0, ampY: 50, speed: 1.6 }] : [];
    const switches = num >= 31 ? [{ x: 240, y: 95, r: 14, gateId: 'g1' }] : [];
    const gates = num >= 31 ? [{ id: 'g1', x1: 370, y1: 70, x2: 370, y2: 430 }] : [];

    return {
      num,
      world: WORLDS[worldIdx] || WORLDS[0],
      player,
      enemies,
      friendlies,
      walls,
      barrels,
      crates,
      platforms,
      switches,
      gates,
      bullets,
    };
  }

  function computeSolutionForLevel(lvl) {
    const sim = cloneLevel(lvl);
    const shots = [];
    for (let b = 0; b < lvl.bullets; b++) {
      if (sim.enemies.every((e) => !e.alive)) break;
      const startAlive = sim.enemies.filter((e) => e.alive).length;
      let picked = null;
      for (let deg = -85; deg <= 85; deg += 1) {
        const probe = cloneLevel({
          ...sim,
          enemies: sim.enemies.filter((e) => e.alive),
          friendlies: sim.friendlies.filter((f) => f.alive),
          barrels: sim.barrels.filter((br) => br.alive),
          gates: sim.gates.map((g) => ({ ...g })),
          switches: sim.switches.map((s) => ({ ...s })),
        });
        const res = simulateSingleShot(probe, deg, ROUND_TYPES[0]);
        for (let k = 0; k < 70; k++) stepWorldObjects(probe, FIXED_DT);
        if (res.friendlyHit) continue;
        const afterAlive = probe.enemies.filter((e) => e.alive).length;
        const openedGate = probe.gates.some((g, idx) => g.open && !sim.gates[idx].open);
        if (afterAlive < startAlive || openedGate) {
          picked = { angle: deg, power: 100 };
          break;
        }
      }
      if (!picked) return null;
      shots.push(picked);
      simulateSingleShot(sim, picked.angle, ROUND_TYPES[0]);
      for (let k = 0; k < 70; k++) stepWorldObjects(sim, FIXED_DT);
    }
    return sim.enemies.every((e) => !e.alive) ? shots : null;
  }

  function generateSolvableLevel(num, baseSeed) {
    for (let salt = 0; salt < 60; salt++) {
      const candidate = buildCampaignLevel(num, (baseSeed || num * 1299709) + salt * 7919);
      const sol = computeSolutionForLevel(candidate);
      if (sol && replaySolution(candidate, sol)) {
        candidate.solution = sol;
        return candidate;
      }
    }
    // Guaranteed clean fallback if needed
    const fallback = {
      num,
      world: WORLDS[Math.floor((num - 1) / 10)] || WORLDS[0],
      player: { x: 86, y: 250 },
      enemies: [{ x: 640, y: 250, r: 17 }],
      friendlies: [],
      walls: [],
      barrels: [],
      crates: [],
      platforms: [],
      switches: [],
      gates: [],
      bullets: 4,
      solution: [{ angle: 0, power: 100 }],
    };
    return fallback;
  }

  function buildAll40Levels() {
    const levels = [];
    for (let i = 1; i <= 40; i++) {
      levels.push(generateSolvableLevel(i));
    }
    return levels;
  }

  function generateDailyLevel(seed) {
    return generateSolvableLevel(15, seed);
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

    function tone(freq, dur, type, vol, endFreq) {
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
      gain.gain.setValueAtTime(vol || 0.08, now);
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
      shoot: () => tone(780, 0.12, 'sawtooth', 0.08, 180),
      bounce: () => tone(540, 0.06, 'sine', 0.06),
      hit: () => tone(440, 0.14, 'triangle', 0.1, 880),
      boom: () => tone(130, 0.25, 'sawtooth', 0.1, 45),
      win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.15, 'triangle', 0.09), i * 75)),
      lose: () => tone(210, 0.25, 'sawtooth', 0.08, 90),
    };
  }

  function createShadowSniperGame(container, options) {
    const opts = options || {};
    const audio = createAudioSynth();
    const LEVELS = buildAll40Levels();
    const reducedMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let unlocked = 1;
    let starsMap = {};
    let coins = 90;
    let ownedRounds = ['standard'];
    let activeRound = 'standard';
    try {
      const u = parseInt(localStorage.getItem(STORAGE_KEYS.unlocked) || '1', 10);
      if (!Number.isNaN(u) && u >= 1 && u <= 40) unlocked = u;
      starsMap = safeJsonParse(localStorage.getItem(STORAGE_KEYS.stars), {});
      const c = parseInt(localStorage.getItem(STORAGE_KEYS.coins) || '90', 10);
      if (!Number.isNaN(c) && c >= 0) coins = c;
      const rArr = safeJsonParse(localStorage.getItem(STORAGE_KEYS.rounds), ['standard']);
      if (Array.isArray(rArr) && rArr.length) ownedRounds = rArr;
      const ar = localStorage.getItem(STORAGE_KEYS.activeRound);
      if (ar && ownedRounds.includes(ar)) activeRound = ar;
    } catch (_) {}

    function saveData() {
      try {
        localStorage.setItem(STORAGE_KEYS.unlocked, String(unlocked));
        localStorage.setItem(STORAGE_KEYS.stars, JSON.stringify(starsMap));
        localStorage.setItem(STORAGE_KEYS.coins, String(coins));
        localStorage.setItem(STORAGE_KEYS.rounds, JSON.stringify(ownedRounds));
        localStorage.setItem(STORAGE_KEYS.activeRound, activeRound);
      } catch (_) {}
    }

    container.innerHTML = `
      <div class="ss-shell">
        <div class="ss-topbar">
          <div class="ss-title-block">
            <h2>SHADOW SNIPER</h2>
            <span class="ss-sub" id="ss-world-lbl">NEON CITY · LEVEL 1</span>
          </div>
          <div class="ss-actions">
            <button type="button" class="ss-btn" id="ss-btn-levels">40 Levels</button>
            <button type="button" class="ss-btn" id="ss-btn-armory">Armory</button>
            <button type="button" class="ss-btn" id="ss-btn-howto">How to Play</button>
            <button type="button" class="ss-btn" id="ss-btn-sound" aria-pressed="true">🔊 Sound</button>
            <button type="button" class="ss-btn" id="ss-btn-pause">⏸ Pause</button>
            <button type="button" class="ss-btn" id="ss-btn-restart">↻ Restart</button>
            <button type="button" class="ss-btn" id="ss-btn-exit">Exit</button>
          </div>
        </div>
        <div class="ss-hud">
          <div class="ss-hud-card"><span class="ss-hud-label">LEVEL</span><span class="ss-hud-val" id="ss-lvl">1</span></div>
          <div class="ss-hud-card"><span class="ss-hud-label">BULLETS</span><span class="ss-hud-val" id="ss-bullets">4</span></div>
          <div class="ss-hud-card"><span class="ss-hud-label">TARGETS</span><span class="ss-hud-val" id="ss-targets">1</span></div>
          <div class="ss-hud-card"><span class="ss-hud-label">STARS</span><span class="ss-hud-val" id="ss-stars">★ 0</span></div>
          <div class="ss-hud-card"><span class="ss-hud-label">COINS</span><span class="ss-hud-val" id="ss-coins">${coins}</span></div>
        </div>
        <div class="ss-stage">
          <canvas class="ss-canvas" id="ss-canvas" width="${W}" height="${H}"></canvas>
          <div class="ss-overlay active" id="ss-ov-menu">
            <div class="ss-card">
              <h3>SHADOW SNIPER</h3>
              <p>Aim slow-motion ricochet shots across 40 stages in 4 neon worlds. Eliminate red drones without hitting green ally bots!</p>
              <div class="ss-stack">
                <button type="button" class="ss-btn primary" id="ss-play">Play Level ${unlocked}</button>
                <button type="button" class="ss-btn" id="ss-daily">Daily Challenge (${getTodayKey()})</button>
                <button type="button" class="ss-btn" id="ss-menu-levels">Select Level (1–40)</button>
              </div>
            </div>
          </div>
          <div class="ss-overlay" id="ss-ov-levels">
            <div class="ss-card">
              <h3>SELECT STAGE (1–40)</h3>
              <div class="ss-levels-grid" id="ss-levels-grid"></div>
              <button type="button" class="ss-btn primary" id="ss-close-levels">Back</button>
            </div>
          </div>
          <div class="ss-overlay" id="ss-ov-armory">
            <div class="ss-card">
              <h3>ROUND ARMORY (<span id="ss-arm-coins">${coins}</span> Coins)</h3>
              <div class="ss-stack" id="ss-armory-list" style="margin-bottom:10px;"></div>
              <button type="button" class="ss-btn primary" id="ss-close-armory">Back</button>
            </div>
          </div>
          <div class="ss-overlay" id="ss-ov-howto">
            <div class="ss-card">
              <h3>HOW TO PLAY</h3>
              <p>Drag anywhere on the arena to aim in slow motion and preview your first bounce. Release to fire. Shoot barrels, crates, and switches—never hit green ally bots!</p>
              <button type="button" class="ss-btn primary" id="ss-close-howto">Got It</button>
            </div>
          </div>
          <div class="ss-overlay" id="ss-ov-pause">
            <div class="ss-card">
              <h3>PAUSED</h3>
              <p>Mission paused.</p>
              <div class="ss-stack">
                <button type="button" class="ss-btn primary" id="ss-resume">Resume</button>
                <button type="button" class="ss-btn" id="ss-pause-menu">Main Menu</button>
              </div>
            </div>
          </div>
          <div class="ss-overlay" id="ss-ov-end">
            <div class="ss-card">
              <h3 id="ss-end-title">STAGE CLEARED!</h3>
              <p id="ss-end-msg">★★★ Earned!</p>
              <div class="ss-stack">
                <button type="button" class="ss-btn primary" id="ss-end-next">Next Level →</button>
                <button type="button" class="ss-btn" id="ss-end-retry">Replay</button>
              </div>
            </div>
          </div>
        </div>
        <div class="ss-controls">
          <label style="font-size:0.8rem;font-weight:700;color:var(--muted);">Round:
            <select id="ss-round-sel"></select>
          </label>
          <div style="display:flex;gap:8px;align-items:center;">
            <button type="button" class="ss-btn" id="ss-btn-hint">💡 Hint</button>
            <span id="ss-hint-msg" style="font-size:0.78rem;color:#facc15;"></span>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#ss-canvas');
    const ctx = canvas.getContext('2d');
    const els = {
      worldLbl: container.querySelector('#ss-world-lbl'),
      lvl: container.querySelector('#ss-lvl'),
      bullets: container.querySelector('#ss-bullets'),
      targets: container.querySelector('#ss-targets'),
      stars: container.querySelector('#ss-stars'),
      coins: container.querySelector('#ss-coins'),
      armCoins: container.querySelector('#ss-arm-coins'),
      roundSel: container.querySelector('#ss-round-sel'),
      hintBtn: container.querySelector('#ss-btn-hint'),
      hintMsg: container.querySelector('#ss-hint-msg'),
      soundBtn: container.querySelector('#ss-btn-sound'),
      levelsGrid: container.querySelector('#ss-levels-grid'),
      armoryList: container.querySelector('#ss-armory-list'),
      ovMenu: container.querySelector('#ss-ov-menu'),
      ovLevels: container.querySelector('#ss-ov-levels'),
      ovArmory: container.querySelector('#ss-ov-armory'),
      ovHowto: container.querySelector('#ss-ov-howto'),
      ovPause: container.querySelector('#ss-ov-pause'),
      ovEnd: container.querySelector('#ss-ov-end'),
      endTitle: container.querySelector('#ss-end-title'),
      endMsg: container.querySelector('#ss-end-msg'),
      endNext: container.querySelector('#ss-end-next'),
    };

    let state = {
      screen: 'menu',
      isDaily: false,
      levelNum: unlocked,
      levelData: null,
      sim: null,
      bulletsLeft: 0,
      failsOnLevel: 0,
      hintAngle: null,
      aiming: false,
      aimAngle: 0,
      activeBullet: null,
      particles: [],
      won: false,
      destroyed: false,
    };

    function showOverlay(ov) {
      [els.ovMenu, els.ovLevels, els.ovArmory, els.ovHowto, els.ovPause, els.ovEnd].forEach((el) => el.classList.toggle('active', el === ov));
    }

    function syncSoundBtn() {
      const on = audio.isEnabled();
      els.soundBtn.setAttribute('aria-pressed', String(on));
      els.soundBtn.textContent = on ? '🔊 Sound' : '🔇 Muted';
    }

    function populateRoundSelect() {
      els.roundSel.innerHTML = '';
      ROUND_TYPES.forEach((rt) => {
        if (!ownedRounds.includes(rt.id)) return;
        const opt = document.createElement('option');
        opt.value = rt.id;
        opt.textContent = rt.name;
        els.roundSel.appendChild(opt);
      });
      els.roundSel.value = activeRound;
    }

    function totalStars() {
      return Object.values(starsMap).reduce((s, v) => s + (Number(v) || 0), 0);
    }

    function updateHud() {
      const aliveEnemies = state.sim ? state.sim.enemies.filter((e) => e.alive).length : 0;
      els.lvl.textContent = state.isDaily ? 'DAILY' : String(state.levelNum);
      els.bullets.textContent = String(state.bulletsLeft);
      els.targets.textContent = String(aliveEnemies);
      els.stars.textContent = `★ ${totalStars()}`;
      els.coins.textContent = String(coins);
      els.worldLbl.textContent = state.levelData ? `${state.levelData.world.toUpperCase()} · ${state.isDaily ? 'DAILY' : 'LEVEL ' + state.levelNum}` : 'SHADOW SNIPER';
    }

    function loadLevel(num, isDaily) {
      state.isDaily = Boolean(isDaily);
      state.levelNum = num;
      const seed = isDaily ? getTodayKey().split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 13) : 0;
      state.levelData = isDaily ? generateDailyLevel(seed) : LEVELS[num - 1];
      state.sim = cloneLevel(state.levelData);
      state.bulletsLeft = state.levelData.bullets;
      state.activeBullet = null;
      state.particles = [];
      state.hintAngle = null;
      state.won = false;
      state.screen = 'playing';
      els.hintMsg.textContent = '';
      showOverlay(null);
      populateRoundSelect();
      updateHud();
    }

    function finishLevel(won, reason) {
      state.won = won;
      state.screen = 'end';
      if (won) {
        audio.win();
        const used = state.levelData.bullets - state.bulletsLeft;
        const stars = used <= state.levelData.enemies.length ? 3 : used <= state.levelData.bullets - 1 ? 2 : 1;
        const reward = 25 + stars * 10;
        coins += reward;
        if (state.isDaily) {
          try {
            localStorage.setItem(STORAGE_KEYS.dailyDone, getTodayKey());
          } catch (_) {}
        } else {
          if ((starsMap[state.levelNum] || 0) < stars) starsMap[state.levelNum] = stars;
          if (state.levelNum === unlocked && unlocked < 40) unlocked++;
        }
        saveData();
        els.endTitle.textContent = 'STAGE CLEARED!';
        els.endMsg.textContent = `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} · +${reward} virtual coins!`;
        els.endNext.hidden = state.isDaily || state.levelNum >= 40;
      } else {
        audio.lose();
        state.failsOnLevel++;
        els.endTitle.textContent = 'MISSION FAILED';
        els.endMsg.textContent = reason || 'Out of bullets!';
        els.endNext.hidden = true;
      }
      if (opts.onGameOver) opts.onGameOver({ won, level: state.levelNum, coins });
      if (opts.onScoreChange) opts.onScoreChange(coins);
      updateHud();
      showOverlay(els.ovEnd);
    }

    function fireBullet(angleDeg) {
      if (state.screen !== 'playing' || state.activeBullet || state.bulletsLeft <= 0) return;
      state.bulletsLeft--;
      const rt = ROUND_TYPES.find((r) => r.id === activeRound) || ROUND_TYPES[0];
      const rad = (angleDeg * Math.PI) / 180;
      state.activeBullet = {
        x: state.sim.player.x + Math.cos(rad) * 24,
        y: state.sim.player.y + Math.sin(rad) * 24,
        vx: Math.cos(rad) * BULLET_SPEED,
        vy: Math.sin(rad) * BULLET_SPEED,
        bouncesLeft: rt.maxBounces,
        pierceLeft: rt.pierce,
        blast: rt.blast,
        trail: [],
      };
      audio.shoot();
      updateHud();
    }

    function stepBullet(dt) {
      const b = state.activeBullet;
      if (!b) return;
      const sub = 3;
      const sdt = dt / sub;
      for (let s = 0; s < sub; s++) {
        const nx = b.x + b.vx * sdt;
        const ny = b.y + b.vy * sdt;
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 16) b.trail.shift();

        for (const f of state.sim.friendlies) {
          if (f.alive && segCircleHit(b.x, b.y, nx, ny, f.x, f.y, f.r || 15)) {
            f.alive = false;
            state.activeBullet = null;
            finishLevel(false, 'Friendly bot hit!');
            return;
          }
        }
        for (const e of state.sim.enemies) {
          if (e.alive && segCircleHit(b.x, b.y, nx, ny, e.x, e.y, e.r || 16)) {
            e.alive = false;
            audio.hit();
            for (let k = 0; k < 10; k++) state.particles.push({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160, life: 1, color: '#ef4444' });
            if (b.blast > 0) {
              state.sim.enemies.forEach((oe) => {
                if (oe.alive && Math.hypot(oe.x - e.x, oe.y - e.y) <= b.blast) oe.alive = false;
              });
            }
            if (b.pierceLeft > 0) b.pierceLeft--;
            else {
              state.activeBullet = null;
              checkPostShot();
              return;
            }
          }
        }
        for (const br of state.sim.barrels) {
          if (br.alive && segCircleHit(b.x, b.y, nx, ny, br.x, br.y, br.r || 16)) {
            triggerBarrel(state.sim, br);
            audio.boom();
            for (let k = 0; k < 14; k++) state.particles.push({ x: br.x, y: br.y, vx: (Math.random() - 0.5) * 200, vy: (Math.random() - 0.5) * 200, life: 1, color: '#facc15' });
            state.activeBullet = null;
            checkPostShot();
            return;
          }
        }
        for (const c of state.sim.crates) {
          if (!c.falling && segCircleHit(b.x, b.y, nx, ny, c.x, c.y, c.r || 18)) {
            c.falling = true;
            state.activeBullet = null;
            checkPostShot();
            return;
          }
        }
        for (const sw of state.sim.switches) {
          if (!sw.triggered && segCircleHit(b.x, b.y, nx, ny, sw.x, sw.y, sw.r || 14)) {
            sw.triggered = true;
            state.sim.gates.forEach((g) => {
              if (g.id === sw.gateId) g.open = true;
            });
            audio.hit();
          }
        }
        for (const g of state.sim.gates) {
          if (!g.open && segSegIntersect(b.x, b.y, nx, ny, g.x1, g.y1, g.x2, g.y2)) {
            state.activeBullet = null;
            checkPostShot();
            return;
          }
        }
        const allWalls = [
          ...state.sim.walls,
          ...state.sim.platforms.map((p) => ({ x1: p.x - p.w / 2, y1: p.y, x2: p.x + p.w / 2, y2: p.y })),
          { x1: 12, y1: 12, x2: W - 12, y2: 12 },
          { x1: W - 12, y1: 12, x2: W - 12, y2: H - 12 },
          { x1: W - 12, y1: H - 12, x2: 12, y2: H - 12 },
          { x1: 12, y1: H - 12, x2: 12, y2: 12 },
        ];
        let bestHit = null;
        for (const w of allWalls) {
          const hit = segSegIntersect(b.x, b.y, nx, ny, w.x1, w.y1, w.x2, w.y2);
          if (hit && (!bestHit || hit.t < bestHit.t)) bestHit = hit;
        }
        if (bestHit) {
          if (b.bouncesLeft > 0) {
            b.bouncesLeft--;
            audio.bounce();
            const dot = b.vx * bestHit.nx + b.vy * bestHit.ny;
            b.vx = b.vx - 2 * dot * bestHit.nx;
            b.vy = b.vy - 2 * dot * bestHit.ny;
            b.x = bestHit.x + bestHit.nx * 2;
            b.y = bestHit.y + bestHit.ny * 2;
          } else {
            state.activeBullet = null;
            checkPostShot();
            return;
          }
        } else {
          b.x = nx;
          b.y = ny;
        }
      }
    }

    function checkPostShot() {
      updateHud();
      if (state.sim.enemies.every((e) => !e.alive)) {
        finishLevel(true);
      } else if (state.bulletsLeft <= 0) {
        finishLevel(false, 'Out of bullets!');
      }
    }

    function draw() {
      ctx.fillStyle = '#060b1d';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(0, 243, 255, 0.12)';
      ctx.lineWidth = 3;
      ctx.strokeRect(12, 12, W - 24, H - 24);

      if (!state.sim) return;

      // Walls
      ctx.strokeStyle = '#00f3ff';
      ctx.lineWidth = 5;
      state.sim.walls.forEach((w) => {
        ctx.beginPath();
        ctx.moveTo(w.x1, w.y1);
        ctx.lineTo(w.x2, w.y2);
        ctx.stroke();
      });

      // Platforms
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 7;
      state.sim.platforms.forEach((p) => {
        ctx.beginPath();
        ctx.moveTo(p.x - p.w / 2, p.y);
        ctx.lineTo(p.x + p.w / 2, p.y);
        ctx.stroke();
      });

      // Laser gates
      state.sim.gates.forEach((g) => {
        if (g.open) return;
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(g.x1, g.y1);
        ctx.lineTo(g.x2, g.y2);
        ctx.stroke();
      });

      // Switches
      state.sim.switches.forEach((sw) => {
        ctx.fillStyle = sw.triggered ? '#22c55e' : '#facc15';
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r || 14, 0, Math.PI * 2);
        ctx.fill();
      });

      // Barrels & Crates
      state.sim.barrels.forEach((br) => {
        if (!br.alive) return;
        ctx.fillStyle = '#f97316';
        ctx.fillRect(br.x - 13, br.y - 16, 26, 32);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.strokeRect(br.x - 13, br.y - 16, 26, 32);
      });
      state.sim.crates.forEach((c) => {
        ctx.fillStyle = '#64748b';
        ctx.fillRect(c.x - 16, c.y - 16, 32, 32);
        ctx.strokeStyle = '#00f3ff';
        ctx.lineWidth = 2;
        ctx.strokeRect(c.x - 16, c.y - 16, 32, 32);
      });

      // Enemies (Red Neon Drones) & Friendlies (Green Bots)
      state.sim.enemies.forEach((e) => {
        if (!e.alive) return;
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r || 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(e.x - 6, e.y - 3, 12, 5);
      });
      state.sim.friendlies.forEach((f) => {
        if (!f.alive) return;
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r || 15, 0, Math.PI * 2);
        ctx.fill();
      });

      // Player Sniper Agent
      const pl = state.sim.player;
      ctx.fillStyle = '#00f3ff';
      ctx.beginPath();
      ctx.arc(pl.x, pl.y, 18, 0, Math.PI * 2);
      ctx.fill();

      // Aiming laser + first bounce preview
      if (state.aiming || state.hintAngle !== null) {
        const deg = state.aiming ? state.aimAngle : state.hintAngle;
        const rad = (deg * Math.PI) / 180;
        ctx.strokeStyle = state.aiming ? 'rgba(0,243,255,0.75)' : 'rgba(250,204,21,0.85)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pl.x, pl.y);
        ctx.lineTo(pl.x + Math.cos(rad) * 320, pl.y + Math.sin(rad) * 320);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Active bullet
      if (state.activeBullet) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.beginPath();
        state.activeBullet.trail.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(state.activeBullet.x, state.activeBullet.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      state.particles.forEach((pt) => {
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      });
    }

    function canvasPt(e) {
      const r = canvas.getBoundingClientRect();
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      const cy = e.touches ? e.touches[0].clientY : e.clientY;
      return { x: ((cx - r.left) / r.width) * W, y: ((cy - r.top) / r.height) * H };
    }
    function onAimStart(e) {
      if (state.screen !== 'playing' || state.activeBullet) return;
      state.aiming = true;
      const pt = canvasPt(e);
      state.aimAngle = (Math.atan2(pt.y - state.sim.player.y, pt.x - state.sim.player.x) * 180) / Math.PI;
    }
    function onAimMove(e) {
      if (!state.aiming) return;
      const pt = canvasPt(e);
      state.aimAngle = (Math.atan2(pt.y - state.sim.player.y, pt.x - state.sim.player.x) * 180) / Math.PI;
    }
    function onAimEnd() {
      if (!state.aiming) return;
      state.aiming = false;
      fireBullet(state.aimAngle);
    }
    canvas.addEventListener('mousedown', onAimStart);
    canvas.addEventListener('mousemove', onAimMove);
    window.addEventListener('mouseup', onAimEnd);
    canvas.addEventListener('touchstart', onAimStart, { passive: true });
    canvas.addEventListener('touchmove', onAimMove, { passive: true });
    window.addEventListener('touchend', onAimEnd);

    function renderLevelsGrid() {
      els.levelsGrid.innerHTML = '';
      for (let i = 1; i <= 40; i++) {
        const b = document.createElement('button');
        b.type = 'button';
        const locked = i > unlocked;
        b.className = 'ss-lvl-btn' + (locked ? ' locked' : '');
        b.disabled = locked;
        b.textContent = locked ? `${i}🔒` : `${i}${'★'.repeat(starsMap[i] || 0)}`;
        if (!locked) b.addEventListener('click', () => loadLevel(i, false));
        els.levelsGrid.appendChild(b);
      }
    }

    function renderArmory() {
      els.armCoins.textContent = String(coins);
      els.coins.textContent = String(coins);
      els.armoryList.innerHTML = '';
      ROUND_TYPES.forEach((rt) => {
        const owned = ownedRounds.includes(rt.id);
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;background:rgba(255,255,255,0.04);padding:8px 10px;border-radius:8px;';
        row.innerHTML = `<span style="font-size:0.82rem;font-weight:700;">${rt.name}</span>`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ss-btn';
        btn.textContent = activeRound === rt.id ? 'Equipped' : owned ? 'Equip' : `Buy (${rt.cost}c)`;
        btn.disabled = !owned && coins < rt.cost;
        btn.addEventListener('click', () => {
          if (!owned && coins >= rt.cost) {
            coins -= rt.cost;
            ownedRounds.push(rt.id);
          }
          if (ownedRounds.includes(rt.id)) activeRound = rt.id;
          saveData();
          populateRoundSelect();
          renderArmory();
        });
        row.appendChild(btn);
        els.armoryList.appendChild(row);
      });
    }

    container.querySelector('#ss-play').addEventListener('click', () => loadLevel(unlocked, false));
    container.querySelector('#ss-daily').addEventListener('click', () => loadLevel(15, true));
    container.querySelector('#ss-menu-levels').addEventListener('click', () => {
      renderLevelsGrid();
      showOverlay(els.ovLevels);
    });
    container.querySelector('#ss-btn-levels').addEventListener('click', () => {
      renderLevelsGrid();
      showOverlay(els.ovLevels);
    });
    container.querySelector('#ss-close-levels').addEventListener('click', () => showOverlay(state.screen === 'playing' ? null : els.ovMenu));
    container.querySelector('#ss-btn-armory').addEventListener('click', () => {
      renderArmory();
      showOverlay(els.ovArmory);
    });
    container.querySelector('#ss-close-armory').addEventListener('click', () => showOverlay(state.screen === 'playing' ? null : els.ovMenu));
    container.querySelector('#ss-btn-howto').addEventListener('click', () => showOverlay(els.ovHowto));
    container.querySelector('#ss-close-howto').addEventListener('click', () => showOverlay(state.screen === 'playing' ? null : els.ovMenu));
    els.soundBtn.addEventListener('click', () => {
      audio.toggle();
      syncSoundBtn();
    });
    container.querySelector('#ss-btn-pause').addEventListener('click', () => {
      if (state.screen === 'playing') {
        state.screen = 'paused';
        showOverlay(els.ovPause);
      } else if (state.screen === 'paused') {
        state.screen = 'playing';
        showOverlay(null);
      }
    });
    container.querySelector('#ss-resume').addEventListener('click', () => {
      state.screen = 'playing';
      showOverlay(null);
    });
    container.querySelector('#ss-pause-menu').addEventListener('click', () => {
      state.screen = 'menu';
      showOverlay(els.ovMenu);
    });
    container.querySelector('#ss-btn-restart').addEventListener('click', () => loadLevel(state.levelNum, state.isDaily));
    container.querySelector('#ss-end-retry').addEventListener('click', () => loadLevel(state.levelNum, state.isDaily));
    els.endNext.addEventListener('click', () => loadLevel(Math.min(40, state.levelNum + 1), false));
    container.querySelector('#ss-btn-exit').addEventListener('click', () => {
      if (opts.onExit) opts.onExit();
    });
    els.roundSel.addEventListener('change', () => {
      activeRound = els.roundSel.value;
      saveData();
    });
    els.hintBtn.addEventListener('click', () => {
      if (!state.sim) return;
      const working = findWorkingShot(state.sim);
      if (working) {
        state.hintAngle = working.angle;
        els.hintMsg.textContent = `Hint: Aim ~${working.angle}°`;
      } else {
        els.hintMsg.textContent = 'Restart stage for a clean shot!';
      }
    });

    function onKeyDown(e) {
      if (state.screen !== 'playing') return;
      if (e.key.toLowerCase() === 'r') loadLevel(state.levelNum, state.isDaily);
      else if (e.key.toLowerCase() === 'p') container.querySelector('#ss-btn-pause').click();
      else if (e.key.toLowerCase() === 'm') els.soundBtn.click();
    }
    window.addEventListener('keydown', onKeyDown);
    function onVisChange() {
      if (document.hidden && state.screen === 'playing') {
        state.screen = 'paused';
        showOverlay(els.ovPause);
      }
    }
    document.addEventListener('visibilitychange', onVisChange);

    let lastTs = performance.now();
    let acc = 0;
    let rafId = 0;
    function loop(ts) {
      if (state.destroyed) return;
      const elapsed = Math.min(0.1, (ts - lastTs) / 1000);
      lastTs = ts;
      if (state.screen === 'playing') {
        const timeScale = state.aiming && !reducedMotion ? 0.28 : 1;
        acc += elapsed * timeScale;
        while (acc >= FIXED_DT) {
          stepWorldObjects(state.sim, FIXED_DT);
          stepBullet(FIXED_DT);
          for (let i = state.particles.length - 1; i >= 0; i--) {
            const pt = state.particles[i];
            pt.x += pt.vx * FIXED_DT;
            pt.y += pt.vy * FIXED_DT;
            pt.life -= FIXED_DT * 2;
            if (pt.life <= 0) state.particles.splice(i, 1);
          }
          acc -= FIXED_DT;
        }
      }
      draw();
      rafId = requestAnimationFrame(loop);
    }
    syncSoundBtn();
    populateRoundSelect();
    rafId = requestAnimationFrame(loop);

    return {
      start: () => loadLevel(unlocked, false),
      pause: () => {
        if (state.screen === 'playing') {
          state.screen = 'paused';
          showOverlay(els.ovPause);
        }
      },
      resume: () => {
        if (state.screen === 'paused') {
          state.screen = 'playing';
          showOverlay(null);
        }
      },
      restart: () => loadLevel(state.levelNum, state.isDaily),
      destroy: () => {
        state.destroyed = true;
        cancelAnimationFrame(rafId);
        window.removeEventListener('mouseup', onAimEnd);
        window.removeEventListener('touchend', onAimEnd);
        window.removeEventListener('keydown', onKeyDown);
        document.removeEventListener('visibilitychange', onVisChange);
      },
      getState: () => state,
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { buildAll40Levels, replaySolution, generateDailyLevel, ROUND_TYPES };
  } else {
    global.createShadowSniperGame = createShadowSniperGame;
  }
})(typeof window !== 'undefined' ? window : globalThis);
