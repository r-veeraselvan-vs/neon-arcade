(function (global) {
  'use strict';

  const STORAGE_KEYS = {
    coins: 'neonTankDuel_coins',
    campaign: 'neonTankDuel_campaign',
    skins: 'neonTankDuel_skins',
    activeSkin: 'neonTankDuel_activeSkin',
    upgrades: 'neonTankDuel_upgrades',
    ammo: 'neonTankDuel_ammo',
    sound: 'neonTankDuel_sound',
    dailyDone: 'neonTankDuel_dailyDone',
  };

  const W = 880;
  const H = 500;
  const GRAVITY = 420;
  const FIXED_DT = 1 / 60;
  const TANK_RADIUS = 16;

  const WEAPONS = [
    { id: 'standard', name: 'Standard Shell', dmg: 26, radius: 28, count: 1, bounces: 0, cost: 0, unlimited: true },
    { id: 'heavy', name: 'Heavy Shell', dmg: 42, radius: 42, count: 1, bounces: 0, cost: 35 },
    { id: 'triple', name: 'Triple Shot', dmg: 16, radius: 22, count: 3, bounces: 0, cost: 40 },
    { id: 'bouncer', name: 'Bouncer', dmg: 30, radius: 28, count: 1, bounces: 1, cost: 30 },
    { id: 'plasma', name: 'Plasma Burst', dmg: 34, radius: 56, count: 1, bounces: 0, cost: 55 },
    { id: 'teleport', name: 'Teleport', dmg: 0, radius: 14, count: 1, bounces: 0, cost: 45, special: 'teleport' },
    { id: 'shield', name: 'Shield (+50% Def)', dmg: 0, radius: 0, count: 0, bounces: 0, cost: 35, special: 'shield' },
    { id: 'repair', name: 'Repair Kit (+35 HP)', dmg: 0, radius: 0, count: 0, bounces: 0, cost: 40, special: 'repair' },
  ];

  const SKINS = [
    { id: 'cyan', name: 'Cyber Cyan', color: '#00f3ff', accent: '#0284c7', cost: 0 },
    { id: 'crimson', name: 'Crimson Pulse', color: '#fb7185', accent: '#be123c', cost: 80 },
    { id: 'gold', name: 'Solar Gold', color: '#facc15', accent: '#b45309', cost: 120 },
    { id: 'violet', name: 'Phantom Violet', color: '#a855f7', accent: '#6d28d9', cost: 150 },
    { id: 'lime', name: 'Toxic Lime', color: '#22c55e', accent: '#15803d', cost: 180 },
    { id: 'titanium', name: 'Titanium White', color: '#f8fafc', accent: '#64748b', cost: 240 },
  ];

  function createRng(seed) {
    let s = (seed >>> 0) || 1;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function generateTerrain(seed) {
    const rng = createRng(seed);
    const heights = new Float32Array(W);
    const base = 315 + (rng() - 0.5) * 40;
    const a1 = 42 + rng() * 35;
    const f1 = 0.006 + rng() * 0.005;
    const p1 = rng() * Math.PI * 2;
    const a2 = 18 + rng() * 20;
    const f2 = 0.016 + rng() * 0.01;
    const p2 = rng() * Math.PI * 2;
    for (let x = 0; x < W; x++) {
      let y = base + Math.sin(x * f1 + p1) * a1 + Math.cos(x * f2 + p2) * a2;
      // Flatten tank spawn platforms slightly
      if (x > 80 && x < 190) y = y * 0.35 + 325 * 0.65;
      if (x > W - 190 && x < W - 80) y = y * 0.35 + 325 * 0.65;
      heights[x] = Math.max(175, Math.min(H - 36, y));
    }
    return heights;
  }

  function carveCrater(heights, cx, cy, radius) {
    const startX = Math.max(0, Math.floor(cx - radius));
    const endX = Math.min(W - 1, Math.ceil(cx + radius));
    for (let x = startX; x <= endX; x++) {
      const dx = x - cx;
      const maxDy = Math.sqrt(Math.max(0, radius * radius - dx * dx));
      const bottomY = cy + maxDy;
      if (bottomY > heights[x]) {
        heights[x] = Math.min(H - 18, bottomY);
      }
    }
  }

  function stepProjectile(proj, wind, heights, dt) {
    const subSteps = 4;
    const sdt = dt / subSteps;
    for (let s = 0; s < subSteps; s++) {
      proj.vx += wind * sdt;
      proj.vy += GRAVITY * sdt;
      proj.x += proj.vx * sdt;
      proj.y += proj.vy * sdt;
      if (proj.x < 0 || proj.x >= W || proj.y > H) {
        return { hit: true, outOfBounds: true, x: proj.x, y: proj.y };
      }
      const gx = Math.max(0, Math.min(W - 1, Math.round(proj.x)));
      if (proj.y >= heights[gx]) {
        if (proj.bouncesLeft > 0) {
          proj.bouncesLeft--;
          proj.y = heights[gx] - 3;
          proj.vy = -Math.abs(proj.vy) * 0.62;
          proj.vx *= 0.8;
        } else {
          return { hit: true, outOfBounds: false, x: proj.x, y: heights[gx] };
        }
      }
    }
    return { hit: false };
  }

  function solveAiShot(aiTank, targetTank, wind, heights, difficulty) {
    const dir = targetTank.x < aiTank.x ? -1 : 1;
    let bestAngle = dir < 0 ? 135 : 45;
    let bestPower = 65;
    let bestDist = Infinity;

    for (let deg = 20; deg <= 75; deg += 5) {
      const angle = dir < 0 ? 180 - deg : deg;
      for (let pwr = 35; pwr <= 100; pwr += 5) {
        const rad = (angle * Math.PI) / 180;
        const speed = 260 + pwr * 4.5;
        const proj = {
          x: aiTank.x + Math.cos(rad) * 20,
          y: aiTank.y - 12 - Math.sin(rad) * 20,
          vx: Math.cos(rad) * speed,
          vy: -Math.sin(rad) * speed,
          bouncesLeft: 0,
        };
        for (let step = 0; step < 260; step++) {
          const res = stepProjectile(proj, wind, heights, FIXED_DT);
          const d = Math.hypot(proj.x - targetTank.x, proj.y - (targetTank.y - 10));
          if (d < bestDist) {
            bestDist = d;
            bestAngle = angle;
            bestPower = pwr;
          }
          if (res.hit) break;
        }
      }
    }
    const err = difficulty === 'Easy' ? 14 : difficulty === 'Medium' ? 6 : 1.5;
    return {
      angle: Math.max(5, Math.min(175, Math.round(bestAngle + (Math.random() - 0.5) * err))),
      power: Math.max(15, Math.min(100, Math.round(bestPower + (Math.random() - 0.5) * err))),
    };
  }

  function safeJsonParse(str, fallback) {
    try {
      const parsed = JSON.parse(str);
      return parsed !== null && typeof parsed === 'object' ? parsed : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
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
      fire: () => tone(380, 0.14, 'sawtooth', 0.08, 120),
      boom: () => tone(120, 0.3, 'sawtooth', 0.12, 42),
      hit: () => tone(520, 0.1, 'triangle', 0.09, 780),
      win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.15, 'triangle', 0.09), i * 80)),
      lose: () => tone(220, 0.28, 'sawtooth', 0.09, 95),
    };
  }

  function createNeonTankDuelGame(container, options) {
    const opts = options || {};
    const audio = createAudioSynth();

    // Load persisted data safely
    let coins = 120;
    let campaignLevel = 1;
    let ownedSkins = ['cyan'];
    let activeSkin = 'cyan';
    let upgrades = { armor: 0, power: 0, fuel: 0 };
    let ammo = { heavy: 2, triple: 2, bouncer: 2, plasma: 1, teleport: 1, shield: 1, repair: 1 };
    try {
      const cVal = parseInt(localStorage.getItem(STORAGE_KEYS.coins) || '120', 10);
      if (!Number.isNaN(cVal) && cVal >= 0) coins = cVal;
      const campVal = parseInt(localStorage.getItem(STORAGE_KEYS.campaign) || '1', 10);
      if (!Number.isNaN(campVal) && campVal >= 1 && campVal <= 15) campaignLevel = campVal;
      const sArr = safeJsonParse(localStorage.getItem(STORAGE_KEYS.skins), ['cyan']);
      if (Array.isArray(sArr) && sArr.length) ownedSkins = sArr;
      const aSkin = localStorage.getItem(STORAGE_KEYS.activeSkin);
      if (aSkin && SKINS.some((s) => s.id === aSkin)) activeSkin = aSkin;
      const up = safeJsonParse(localStorage.getItem(STORAGE_KEYS.upgrades), null);
      if (up && typeof up.armor === 'number') upgrades = up;
      const am = safeJsonParse(localStorage.getItem(STORAGE_KEYS.ammo), null);
      if (am && typeof am.heavy === 'number') ammo = am;
    } catch (_) {}

    function saveData() {
      try {
        localStorage.setItem(STORAGE_KEYS.coins, String(coins));
        localStorage.setItem(STORAGE_KEYS.campaign, String(campaignLevel));
        localStorage.setItem(STORAGE_KEYS.skins, JSON.stringify(ownedSkins));
        localStorage.setItem(STORAGE_KEYS.activeSkin, activeSkin);
        localStorage.setItem(STORAGE_KEYS.upgrades, JSON.stringify(upgrades));
        localStorage.setItem(STORAGE_KEYS.ammo, JSON.stringify(ammo));
      } catch (_) {}
    }

    container.innerHTML = `
      <div class="ntd-shell">
        <div class="ntd-topbar">
          <div class="ntd-title-block">
            <h2>NEON TANK DUEL</h2>
            <span class="ntd-sub" id="ntd-mode-label">READY FOR BATTLE</span>
          </div>
          <div class="ntd-actions">
            <button type="button" class="ntd-btn" id="ntd-btn-garage">Garage</button>
            <button type="button" class="ntd-btn" id="ntd-btn-howto">How to Play</button>
            <button type="button" class="ntd-btn" id="ntd-btn-sound" aria-pressed="true">🔊 Sound</button>
            <button type="button" class="ntd-btn" id="ntd-btn-pause">⏸ Pause</button>
            <button type="button" class="ntd-btn" id="ntd-btn-restart">↻ Restart</button>
            <button type="button" class="ntd-btn" id="ntd-btn-exit">Exit</button>
          </div>
        </div>
        <div class="ntd-hud">
          <div class="ntd-hud-card"><span class="ntd-hud-label">P1 HP</span><span class="ntd-hud-val" id="ntd-p1-hp">100</span></div>
          <div class="ntd-hud-card"><span class="ntd-hud-label" id="ntd-p2-lbl">AI HP</span><span class="ntd-hud-val" id="ntd-p2-hp">100</span></div>
          <div class="ntd-hud-card"><span class="ntd-hud-label">WIND</span><span class="ntd-hud-val" id="ntd-wind">0</span></div>
          <div class="ntd-hud-card"><span class="ntd-hud-label">TURN</span><span class="ntd-hud-val" id="ntd-turn">P1</span></div>
          <div class="ntd-hud-card"><span class="ntd-hud-label">COINS</span><span class="ntd-hud-val" id="ntd-coins">${coins}</span></div>
        </div>
        <div class="ntd-stage">
          <canvas class="ntd-canvas" id="ntd-canvas" width="${W}" height="${H}"></canvas>
          <div class="ntd-overlay active" id="ntd-ov-menu">
            <div class="ntd-card">
              <h3>NEON TANK DUEL</h3>
              <p>Destructible neon terrain, wind ballistics, 8 tactical weapons, and 15-stage Campaign with Boss Tanks.</p>
              <div class="ntd-grid-2">
                <select id="ntd-ai-diff" aria-label="AI Difficulty">
                  <option value="Easy">Vs AI: Easy</option>
                  <option value="Medium" selected>Vs AI: Medium</option>
                  <option value="Hard">Vs AI: Hard</option>
                </select>
                <button type="button" class="ntd-btn primary" id="ntd-start-ai">Play Vs AI</button>
              </div>
              <div class="ntd-stack">
                <button type="button" class="ntd-btn" id="ntd-start-campaign">Campaign (Stage ${campaignLevel} / 15)</button>
                <button type="button" class="ntd-btn" id="ntd-start-2p">Local 2-Player (Pass &amp; Play)</button>
                <button type="button" class="ntd-btn" id="ntd-start-daily">Daily Battle (${getTodayKey()})</button>
              </div>
            </div>
          </div>
          <div class="ntd-overlay" id="ntd-ov-garage">
            <div class="ntd-card">
              <h3>GARAGE &amp; ARMORY (<span id="ntd-gar-coins">${coins}</span> Coins)</h3>
              <div class="ntd-shop-list" id="ntd-shop-list"></div>
              <button type="button" class="ntd-btn primary" id="ntd-close-garage">Back</button>
            </div>
          </div>
          <div class="ntd-overlay" id="ntd-ov-howto">
            <div class="ntd-card">
              <h3>HOW TO PLAY</h3>
              <p>Drag back on the arena like a slingshot or adjust Angle &amp; Power sliders. Compensate for Wind each turn. Carve craters under enemy tanks for fall damage!</p>
              <button type="button" class="ntd-btn primary" id="ntd-close-howto">Got It</button>
            </div>
          </div>
          <div class="ntd-overlay" id="ntd-ov-pause">
            <div class="ntd-card">
              <h3>PAUSED</h3>
              <p>Artillery duel paused.</p>
              <div class="ntd-stack">
                <button type="button" class="ntd-btn primary" id="ntd-resume">Resume</button>
                <button type="button" class="ntd-btn" id="ntd-pause-menu">Main Menu</button>
              </div>
            </div>
          </div>
          <div class="ntd-overlay" id="ntd-ov-end">
            <div class="ntd-card">
              <h3 id="ntd-end-title">VICTORY!</h3>
              <p id="ntd-end-msg">Enemy tank destroyed!</p>
              <div class="ntd-stack">
                <button type="button" class="ntd-btn primary" id="ntd-end-again">Play Again</button>
                <button type="button" class="ntd-btn" id="ntd-end-menu">Main Menu</button>
              </div>
            </div>
          </div>
        </div>
        <div class="ntd-controls">
          <div class="ntd-ctrl-group">
            <button type="button" class="ntd-btn" id="ntd-move-l">◀ Move</button>
            <button type="button" class="ntd-btn" id="ntd-move-r">Move ▶</button>
            <label>Angle <span id="ntd-ang-val">45°</span> <input type="range" id="ntd-ang" min="5" max="175" value="45"></label>
            <label>Power <span id="ntd-pwr-val">65%</span> <input type="range" id="ntd-pwr" min="15" max="100" value="65"></label>
          </div>
          <div class="ntd-ctrl-group">
            <select id="ntd-weapon"></select>
            <button type="button" class="ntd-btn primary ntd-fire-btn" id="ntd-fire">FIRE!</button>
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#ntd-canvas');
    const ctx = canvas.getContext('2d');
    const els = {
      modeLabel: container.querySelector('#ntd-mode-label'),
      p1Hp: container.querySelector('#ntd-p1-hp'),
      p2Lbl: container.querySelector('#ntd-p2-lbl'),
      p2Hp: container.querySelector('#ntd-p2-hp'),
      wind: container.querySelector('#ntd-wind'),
      turn: container.querySelector('#ntd-turn'),
      coins: container.querySelector('#ntd-coins'),
      garCoins: container.querySelector('#ntd-gar-coins'),
      angSlider: container.querySelector('#ntd-ang'),
      pwrSlider: container.querySelector('#ntd-pwr'),
      angVal: container.querySelector('#ntd-ang-val'),
      pwrVal: container.querySelector('#ntd-pwr-val'),
      weaponSel: container.querySelector('#ntd-weapon'),
      fireBtn: container.querySelector('#ntd-fire'),
      soundBtn: container.querySelector('#ntd-btn-sound'),
      shopList: container.querySelector('#ntd-shop-list'),
      ovMenu: container.querySelector('#ntd-ov-menu'),
      ovGarage: container.querySelector('#ntd-ov-garage'),
      ovHowto: container.querySelector('#ntd-ov-howto'),
      ovPause: container.querySelector('#ntd-ov-pause'),
      ovEnd: container.querySelector('#ntd-ov-end'),
      endTitle: container.querySelector('#ntd-end-title'),
      endMsg: container.querySelector('#ntd-end-msg'),
    };

    let state = {
      screen: 'menu', // menu | playing | paused | end
      mode: 'ai', // ai | 2p | campaign | daily
      difficulty: 'Medium',
      stageNum: 1,
      heights: generateTerrain(101),
      wind: 0,
      turn: 0, // 0 = P1, 1 = P2/AI
      turnTimer: 30,
      tanks: [],
      projectiles: [],
      particles: [],
      floatTexts: [],
      dragStart: null,
      dragCurrent: null,
      aiThinkTimer: 0,
      destroyed: false,
    };

    function showOverlay(ov) {
      [els.ovMenu, els.ovGarage, els.ovHowto, els.ovPause, els.ovEnd].forEach((el) => {
        el.classList.toggle('active', el === ov);
      });
    }

    function syncSoundBtn() {
      const on = audio.isEnabled();
      els.soundBtn.setAttribute('aria-pressed', String(on));
      els.soundBtn.textContent = on ? '🔊 Sound' : '🔇 Muted';
    }

    function populateWeapons() {
      const prev = els.weaponSel.value || 'standard';
      els.weaponSel.innerHTML = '';
      WEAPONS.forEach((w) => {
        const cnt = w.unlimited ? '∞' : ammo[w.id] || 0;
        const opt = document.createElement('option');
        opt.value = w.id;
        opt.textContent = `${w.name} (${cnt})`;
        if (!w.unlimited && cnt <= 0) opt.disabled = true;
        els.weaponSel.appendChild(opt);
      });
      els.weaponSel.value = els.weaponSel.querySelector(`option[value="${prev}"]:not(:disabled)`) ? prev : 'standard';
    }

    function renderShop() {
      els.garCoins.textContent = String(coins);
      els.coins.textContent = String(coins);
      let html = '';
      ['armor', 'power', 'fuel'].forEach((u) => {
        const lvl = upgrades[u] || 0;
        const cost = 60 + lvl * 50;
        html += `<div class="ntd-shop-item"><span>Upgrade ${u.toUpperCase()} (Lv ${lvl}/5)</span><button type="button" class="ntd-btn" data-up="${u}" ${lvl >= 5 || coins < cost ? 'disabled' : ''}>${lvl >= 5 ? 'MAX' : cost + 'c'}</button></div>`;
      });
      WEAPONS.filter((w) => !w.unlimited).forEach((w) => {
        html += `<div class="ntd-shop-item"><span>${w.name} (Owned: ${ammo[w.id] || 0})</span><button type="button" class="ntd-btn" data-wep="${w.id}" ${coins < w.cost ? 'disabled' : ''}>+1 (${w.cost}c)</button></div>`;
      });
      SKINS.forEach((sk) => {
        const owned = ownedSkins.includes(sk.id);
        const eq = activeSkin === sk.id;
        html += `<div class="ntd-shop-item"><span>Skin: ${sk.name}</span><button type="button" class="ntd-btn" data-skin="${sk.id}" ${!owned && coins < sk.cost ? 'disabled' : ''}>${eq ? 'Equipped' : owned ? 'Equip' : sk.cost + 'c'}</button></div>`;
      });
      els.shopList.innerHTML = html;
      els.shopList.querySelectorAll('[data-up]').forEach((b) =>
        b.addEventListener('click', () => {
          const u = b.dataset.up;
          const cost = 60 + (upgrades[u] || 0) * 50;
          if (coins >= cost && (upgrades[u] || 0) < 5) {
            coins -= cost;
            upgrades[u] = (upgrades[u] || 0) + 1;
            saveData();
            renderShop();
          }
        })
      );
      els.shopList.querySelectorAll('[data-wep]').forEach((b) =>
        b.addEventListener('click', () => {
          const w = WEAPONS.find((x) => x.id === b.dataset.wep);
          if (w && coins >= w.cost) {
            coins -= w.cost;
            ammo[w.id] = (ammo[w.id] || 0) + 1;
            saveData();
            populateWeapons();
            renderShop();
          }
        })
      );
      els.shopList.querySelectorAll('[data-skin]').forEach((b) =>
        b.addEventListener('click', () => {
          const sk = SKINS.find((x) => x.id === b.dataset.skin);
          if (!sk) return;
          if (ownedSkins.includes(sk.id)) {
            activeSkin = sk.id;
          } else if (coins >= sk.cost) {
            coins -= sk.cost;
            ownedSkins.push(sk.id);
            activeSkin = sk.id;
          }
          saveData();
          renderShop();
        })
      );
    }

    function startBattle(mode, diff, stageNum) {
      state.mode = mode || 'ai';
      state.difficulty = diff || els.aiDiff?.value || 'Medium';
      state.stageNum = stageNum || campaignLevel;
      let seed = Date.now() & 0xffff;
      if (state.mode === 'daily') {
        seed = getTodayKey().split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
      } else if (state.mode === 'campaign') {
        seed = state.stageNum * 9973;
      }
      state.heights = generateTerrain(seed);
      const isBoss = state.mode === 'campaign' && state.stageNum % 5 === 0;
      const p1MaxHp = 100 + (upgrades.armor || 0) * 15;
      const p2MaxHp = state.mode === 'campaign' ? 90 + state.stageNum * 8 + (isBoss ? 50 : 0) : 100;
      const p1Skin = SKINS.find((s) => s.id === activeSkin) || SKINS[0];

      state.tanks = [
        { x: 130, y: state.heights[130], vy: 0, hp: p1MaxHp, maxHp: p1MaxHp, angle: 45, power: 65, fuel: 70 + (upgrades.fuel || 0) * 15, shield: 0, color: p1Skin.color, name: 'P1' },
        { x: W - 130, y: state.heights[W - 130], vy: 0, hp: p2MaxHp, maxHp: p2MaxHp, angle: 135, power: 65, fuel: 70, shield: 0, color: isBoss ? '#facc15' : '#ec4899', name: isBoss ? 'BOSS' : state.mode === '2p' ? 'P2' : 'AI' },
      ];
      state.turn = 0;
      state.wind = Math.round((Math.random() - 0.5) * 90);
      state.projectiles = [];
      state.particles = [];
      state.floatTexts = [];
      state.screen = 'playing';
      state.aiThinkTimer = 0;
      els.angSlider.value = '45';
      els.pwrSlider.value = '65';
      els.angVal.textContent = '45°';
      els.pwrVal.textContent = '65%';
      showOverlay(null);
      populateWeapons();
      updateHud();
    }

    function updateHud() {
      if (!state.tanks.length) return;
      els.p1Hp.textContent = String(Math.max(0, Math.round(state.tanks[0].hp)));
      els.p2Lbl.textContent = state.tanks[1].name + ' HP';
      els.p2Hp.textContent = String(Math.max(0, Math.round(state.tanks[1].hp)));
      els.wind.textContent = state.wind === 0 ? '0' : (state.wind > 0 ? `→ ${state.wind}` : `← ${Math.abs(state.wind)}`);
      els.turn.textContent = state.tanks[state.turn].name;
      els.coins.textContent = String(coins);
      els.modeLabel.textContent =
        state.mode === 'campaign'
          ? `CAMPAIGN STAGE ${state.stageNum}/15`
          : state.mode === '2p'
          ? 'LOCAL 2-PLAYER'
          : state.mode === 'daily'
          ? `DAILY · ${getTodayKey()}`
          : `VS AI (${state.difficulty.toUpperCase()})`;
      const canAct = state.screen === 'playing' && state.projectiles.length === 0 && (state.turn === 0 || state.mode === '2p');
      els.fireBtn.disabled = !canAct;
    }

    function nextTurn() {
      if (state.screen !== 'playing') return;
      if (state.tanks[0].hp <= 0 || state.tanks[1].hp <= 0) {
        const won = state.tanks[1].hp <= 0;
        state.screen = 'end';
        const reward = won ? 45 + (state.mode === 'campaign' ? state.stageNum * 8 : 0) : 10;
        coins += reward;
        if (won && state.mode === 'campaign' && state.stageNum === campaignLevel && campaignLevel < 15) {
          campaignLevel++;
        }
        if (won && state.mode === 'daily') {
          try {
            localStorage.setItem(STORAGE_KEYS.dailyDone, getTodayKey());
          } catch (_) {}
        }
        saveData();
        if (won) audio.win();
        else audio.lose();
        els.endTitle.textContent = state.mode === '2p' ? `${won ? 'PLAYER 1' : 'PLAYER 2'} WINS!` : won ? 'VICTORY!' : 'DEFEATED!';
        els.endMsg.textContent = `Earned +${reward} virtual coins!`;
        if (opts.onGameOver) opts.onGameOver({ won, coins, mode: state.mode });
        if (opts.onScoreChange) opts.onScoreChange(coins);
        showOverlay(els.ovEnd);
        updateHud();
        return;
      }
      state.turn = state.turn === 0 ? 1 : 0;
      state.tanks[state.turn].fuel = 70 + (state.turn === 0 ? (upgrades.fuel || 0) * 15 : 0);
      if (state.tanks[state.turn].shield > 0) state.tanks[state.turn].shield--;
      state.wind = Math.round((Math.random() - 0.5) * 90);
      els.angSlider.value = String(state.tanks[state.turn].angle);
      els.pwrSlider.value = String(state.tanks[state.turn].power);
      els.angVal.textContent = `${state.tanks[state.turn].angle}°`;
      els.pwrVal.textContent = `${state.tanks[state.turn].power}%`;
      if (state.turn === 1 && state.mode !== '2p') {
        state.aiThinkTimer = 0.65;
      }
      updateHud();
    }

    function fireWeapon(tank, weaponId) {
      const wep = WEAPONS.find((w) => w.id === weaponId) || WEAPONS[0];
      if (!wep.unlimited) {
        if ((ammo[wep.id] || 0) <= 0) return;
        ammo[wep.id]--;
        saveData();
        populateWeapons();
      }
      if (wep.special === 'shield') {
        tank.shield = 2;
        state.floatTexts.push({ x: tank.x, y: tank.y - 30, text: 'SHIELD ON!', color: '#00f3ff', life: 1 });
        audio.hit();
        nextTurn();
        return;
      }
      if (wep.special === 'repair') {
        tank.hp = Math.min(tank.maxHp, tank.hp + 35);
        state.floatTexts.push({ x: tank.x, y: tank.y - 30, text: '+35 HP', color: '#22c55e', life: 1 });
        audio.hit();
        nextTurn();
        return;
      }

      audio.fire();
      const powerMult = state.turn === 0 ? 1 + (upgrades.power || 0) * 0.05 : 1;
      const rad = (tank.angle * Math.PI) / 180;
      const speed = (260 + tank.power * 4.5) * powerMult;
      const count = wep.count || 1;
      for (let i = 0; i < count; i++) {
        const spread = count === 1 ? 0 : (i - 1) * 0.08;
        state.projectiles.push({
          x: tank.x + Math.cos(rad) * 20,
          y: tank.y - 12 - Math.sin(rad) * 20,
          vx: Math.cos(rad + spread) * speed,
          vy: -Math.sin(rad + spread) * speed,
          dmg: wep.dmg,
          radius: wep.radius,
          bouncesLeft: wep.bounces,
          special: wep.special,
          owner: state.turn,
        });
      }
      updateHud();
    }

    function explodeAt(x, y, proj) {
      audio.boom();
      if (proj.special === 'teleport') {
        const t = state.tanks[proj.owner];
        t.x = Math.max(24, Math.min(W - 24, x));
        t.y = state.heights[Math.round(t.x)];
        state.floatTexts.push({ x: t.x, y: t.y - 30, text: 'WARPED!', color: '#a855f7', life: 1 });
        return;
      }
      carveCrater(state.heights, x, y, proj.radius);
      for (let i = 0; i < 18; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 40 + Math.random() * 140;
        state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color: i % 2 ? '#facc15' : '#ec4899' });
      }
      state.tanks.forEach((t) => {
        const d = Math.hypot(t.x - x, t.y - 10 - y);
        if (d <= proj.radius + TANK_RADIUS) {
          const factor = Math.max(0.25, 1 - d / (proj.radius + TANK_RADIUS + 10));
          let dmg = Math.round(proj.dmg * factor);
          if (t.shield > 0) dmg = Math.round(dmg * 0.5);
          t.hp = Math.max(0, t.hp - dmg);
          state.floatTexts.push({ x: t.x, y: t.y - 32, text: `-${dmg}`, color: '#ef4444', life: 1 });
        }
      });
    }

    function updatePhysics(dt) {
      // Tank gravity & falling damage when cratered beneath
      state.tanks.forEach((t) => {
        const gx = Math.max(0, Math.min(W - 1, Math.round(t.x)));
        const groundY = state.heights[gx];
        if (t.y < groundY - 1) {
          t.vy += GRAVITY * dt;
          t.y += t.vy * dt;
          if (t.y >= groundY) {
            if (t.vy > 190) {
              const fallDmg = Math.round((t.vy - 180) * 0.08);
              t.hp = Math.max(0, t.hp - fallDmg);
              state.floatTexts.push({ x: t.x, y: t.y - 34, text: `FALL -${fallDmg}`, color: '#f59e0b', life: 1 });
            }
            t.y = groundY;
            t.vy = 0;
          }
        } else {
          t.y = groundY;
          t.vy = 0;
        }
      });

      // Projectiles
      for (let i = state.projectiles.length - 1; i >= 0; i--) {
        const p = state.projectiles[i];
        const res = stepProjectile(p, state.wind, state.heights, dt);
        // Check direct tank hit
        let tankHit = false;
        for (const t of state.tanks) {
          if (Math.hypot(p.x - t.x, p.y - (t.y - 10)) <= TANK_RADIUS + 4) {
            tankHit = true;
            break;
          }
        }
        if (res.hit || tankHit) {
          if (!res.outOfBounds) explodeAt(p.x, p.y, p);
          state.projectiles.splice(i, 1);
          if (state.projectiles.length === 0) nextTurn();
        }
      }

      // AI turn
      if (state.screen === 'playing' && state.turn === 1 && state.mode !== '2p' && state.projectiles.length === 0) {
        state.aiThinkTimer -= dt;
        if (state.aiThinkTimer <= 0) {
          const aiDiff = state.mode === 'campaign' ? (state.stageNum < 5 ? 'Easy' : state.stageNum < 11 ? 'Medium' : 'Hard') : state.difficulty;
          const shot = solveAiShot(state.tanks[1], state.tanks[0], state.wind, state.heights, aiDiff);
          state.tanks[1].angle = shot.angle;
          state.tanks[1].power = shot.power;
          fireWeapon(state.tanks[1], 'standard');
        }
      }

      // Particles & float texts
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 200 * dt;
        pt.life -= dt * 1.8;
        if (pt.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.floatTexts.length - 1; i >= 0; i--) {
        const ft = state.floatTexts[i];
        ft.y -= 28 * dt;
        ft.life -= dt * 0.9;
        if (ft.life <= 0) state.floatTexts.splice(i, 1);
      }
    }

    function draw() {
      ctx.fillStyle = '#060b1d';
      ctx.fillRect(0, 0, W, H);

      // Grid
      ctx.strokeStyle = 'rgba(0, 243, 255, 0.05)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }

      // Terrain
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x < W; x++) ctx.lineTo(x, state.heights[x]);
      ctx.lineTo(W - 1, H);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, 180, 0, H);
      grad.addColorStop(0, '#132756');
      grad.addColorStop(1, '#091129');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#00f3ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x < W; x++) {
        if (x === 0) ctx.moveTo(0, state.heights[0]);
        else ctx.lineTo(x, state.heights[x]);
      }
      ctx.stroke();

      // Trajectory preview for active human player
      if (state.screen === 'playing' && state.projectiles.length === 0 && (state.turn === 0 || state.mode === '2p')) {
        const t = state.tanks[state.turn];
        const rad = (t.angle * Math.PI) / 180;
        const speed = 260 + t.power * 4.5;
        const sim = { x: t.x + Math.cos(rad) * 20, y: t.y - 12 - Math.sin(rad) * 20, vx: Math.cos(rad) * speed, vy: -Math.sin(rad) * speed, bouncesLeft: 0 };
        const steps = state.difficulty === 'Hard' ? 12 : state.difficulty === 'Medium' ? 20 : 30;
        ctx.fillStyle = 'rgba(0, 243, 255, 0.55)';
        for (let i = 0; i < steps; i++) {
          stepProjectile(sim, state.wind, state.heights, FIXED_DT * 2);
          if (i % 2 === 0) {
            ctx.beginPath();
            ctx.arc(sim.x, sim.y, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Tanks
      state.tanks.forEach((t) => {
        ctx.save();
        ctx.translate(t.x, t.y);
        // Barrel
        const rad = (t.angle * Math.PI) / 180;
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(Math.cos(rad) * 22, -12 - Math.sin(rad) * 22);
        ctx.stroke();
        // Hull
        ctx.fillStyle = t.color;
        ctx.beginPath();
        ctx.roundRect(-16, -12, 32, 12, 5);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -13, 8, Math.PI, 0);
        ctx.fill();
        if (t.shield > 0) {
          ctx.strokeStyle = '#00f3ff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, -10, 22, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      });

      // Projectiles & particles
      ctx.fillStyle = '#facc15';
      state.projectiles.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });
      state.particles.forEach((pt) => {
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      });
      ctx.font = 'bold 13px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      state.floatTexts.forEach((ft) => {
        ctx.globalAlpha = Math.max(0, ft.life);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.globalAlpha = 1;
      });
    }

    // Slingshot drag on canvas
    function canvasPt(e) {
      const r = canvas.getBoundingClientRect();
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      const cy = e.touches ? e.touches[0].clientY : e.clientY;
      return { x: ((cx - r.left) / r.width) * W, y: ((cy - r.top) / r.height) * H };
    }
    function onDragStart(e) {
      if (state.screen !== 'playing' || state.projectiles.length > 0 || (state.turn === 1 && state.mode !== '2p')) return;
      state.dragStart = canvasPt(e);
    }
    function onDragMove(e) {
      if (!state.dragStart) return;
      const pt = canvasPt(e);
      const dx = state.dragStart.x - pt.x;
      const dy = state.dragStart.y - pt.y;
      if (Math.hypot(dx, dy) > 8) {
        let deg = Math.round((Math.atan2(-dy, dx) * 180) / Math.PI);
        if (deg < 5) deg = 5;
        if (deg > 175) deg = 175;
        const pwr = Math.max(15, Math.min(100, Math.round(Math.hypot(dx, dy) * 0.7)));
        state.tanks[state.turn].angle = deg;
        state.tanks[state.turn].power = pwr;
        els.angSlider.value = String(deg);
        els.pwrSlider.value = String(pwr);
        els.angVal.textContent = `${deg}°`;
        els.pwrVal.textContent = `${pwr}%`;
      }
    }
    function onDragEnd() {
      state.dragStart = null;
    }
    canvas.addEventListener('mousedown', onDragStart);
    canvas.addEventListener('mousemove', onDragMove);
    window.addEventListener('mouseup', onDragEnd);
    canvas.addEventListener('touchstart', onDragStart, { passive: true });
    canvas.addEventListener('touchmove', onDragMove, { passive: true });
    window.addEventListener('touchend', onDragEnd);

    // Controls wiring
    els.angSlider.addEventListener('input', () => {
      if (!state.tanks.length) return;
      state.tanks[state.turn].angle = Number(els.angSlider.value);
      els.angVal.textContent = `${els.angSlider.value}°`;
    });
    els.pwrSlider.addEventListener('input', () => {
      if (!state.tanks.length) return;
      state.tanks[state.turn].power = Number(els.pwrSlider.value);
      els.pwrVal.textContent = `${els.pwrSlider.value}%`;
    });
    function moveTank(dir) {
      if (state.screen !== 'playing' || state.projectiles.length > 0 || (state.turn === 1 && state.mode !== '2p')) return;
      const t = state.tanks[state.turn];
      if (t.fuel <= 0) return;
      t.x = Math.max(24, Math.min(W - 24, t.x + dir * 12));
      t.y = state.heights[Math.round(t.x)];
      t.fuel = Math.max(0, t.fuel - 10);
    }
    container.querySelector('#ntd-move-l').addEventListener('click', () => moveTank(-1));
    container.querySelector('#ntd-move-r').addEventListener('click', () => moveTank(1));
    els.fireBtn.addEventListener('click', () => {
      if (state.screen === 'playing' && state.projectiles.length === 0 && (state.turn === 0 || state.mode === '2p')) {
        fireWeapon(state.tanks[state.turn], els.weaponSel.value);
      }
    });
    container.querySelector('#ntd-start-ai').addEventListener('click', () => startBattle('ai', container.querySelector('#ntd-ai-diff').value));
    container.querySelector('#ntd-start-campaign').addEventListener('click', () => startBattle('campaign', 'Medium', campaignLevel));
    container.querySelector('#ntd-start-2p').addEventListener('click', () => startBattle('2p'));
    container.querySelector('#ntd-start-daily').addEventListener('click', () => startBattle('daily'));
    container.querySelector('#ntd-btn-garage').addEventListener('click', () => {
      renderShop();
      showOverlay(els.ovGarage);
    });
    container.querySelector('#ntd-close-garage').addEventListener('click', () => showOverlay(state.screen === 'playing' ? null : els.ovMenu));
    container.querySelector('#ntd-btn-howto').addEventListener('click', () => showOverlay(els.ovHowto));
    container.querySelector('#ntd-close-howto').addEventListener('click', () => showOverlay(state.screen === 'playing' ? null : els.ovMenu));
    els.soundBtn.addEventListener('click', () => {
      audio.toggle();
      syncSoundBtn();
    });
    container.querySelector('#ntd-btn-pause').addEventListener('click', () => {
      if (state.screen === 'playing') {
        state.screen = 'paused';
        showOverlay(els.ovPause);
      } else if (state.screen === 'paused') {
        state.screen = 'playing';
        showOverlay(null);
      }
    });
    container.querySelector('#ntd-resume').addEventListener('click', () => {
      state.screen = 'playing';
      showOverlay(null);
    });
    container.querySelector('#ntd-pause-menu').addEventListener('click', () => {
      state.screen = 'menu';
      showOverlay(els.ovMenu);
    });
    container.querySelector('#ntd-btn-restart').addEventListener('click', () => startBattle(state.mode, state.difficulty, state.stageNum));
    container.querySelector('#ntd-end-again').addEventListener('click', () => startBattle(state.mode, state.difficulty, state.mode === 'campaign' ? campaignLevel : state.stageNum));
    container.querySelector('#ntd-end-menu').addEventListener('click', () => {
      state.screen = 'menu';
      showOverlay(els.ovMenu);
    });
    container.querySelector('#ntd-btn-exit').addEventListener('click', () => {
      if (opts.onExit) opts.onExit();
    });

    function onKeyDown(e) {
      if (state.screen !== 'playing') return;
      if (e.key === 'ArrowLeft' || e.key === 'a') moveTank(-1);
      else if (e.key === 'ArrowRight' || e.key === 'd') moveTank(1);
      else if (e.key === 'ArrowUp') {
        els.angSlider.value = String(Math.min(175, Number(els.angSlider.value) + 3));
        els.angSlider.dispatchEvent(new Event('input'));
      } else if (e.key === 'ArrowDown') {
        els.angSlider.value = String(Math.max(5, Number(els.angSlider.value) - 3));
        els.angSlider.dispatchEvent(new Event('input'));
      } else if (e.key === ' ') {
        e.preventDefault();
        els.fireBtn.click();
      } else if (e.key.toLowerCase() === 'p') container.querySelector('#ntd-btn-pause').click();
      else if (e.key.toLowerCase() === 'r') container.querySelector('#ntd-btn-restart').click();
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
        acc += elapsed;
        while (acc >= FIXED_DT) {
          updatePhysics(FIXED_DT);
          acc -= FIXED_DT;
        }
      }
      draw();
      rafId = requestAnimationFrame(loop);
    }
    syncSoundBtn();
    populateWeapons();
    rafId = requestAnimationFrame(loop);

    return {
      start: () => startBattle(state.mode, state.difficulty),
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
      restart: () => startBattle(state.mode, state.difficulty, state.stageNum),
      destroy: () => {
        state.destroyed = true;
        cancelAnimationFrame(rafId);
        window.removeEventListener('mouseup', onDragEnd);
        window.removeEventListener('touchend', onDragEnd);
        window.removeEventListener('keydown', onKeyDown);
        document.removeEventListener('visibilitychange', onVisChange);
      },
      getState: () => state,
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { generateTerrain, carveCrater, stepProjectile, solveAiShot, WEAPONS, SKINS };
  } else {
    global.createNeonTankDuelGame = createNeonTankDuelGame;
  }
})(typeof window !== 'undefined' ? window : globalThis);
