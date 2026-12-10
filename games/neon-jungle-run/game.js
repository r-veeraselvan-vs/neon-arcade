(function (global) {
  'use strict';

  const VIEW_W = 860;
  const VIEW_H = 520;
  const HORIZON_Y = 170;
  const PLAYER_Y = 445;

  function project(laneFloat, z) {
    // z = 1 (horizon) -> z = 0 (player)
    const t = 1 - z;
    const scale = 0.22 + t * 0.78;
    const y = HORIZON_Y + t * (PLAYER_Y - HORIZON_Y);
    const laneSpacing = 175 * scale;
    const x = VIEW_W / 2 + laneFloat * laneSpacing;
    return { x, y, scale };
  }

  function createNeonJungleRunGame(container, options = {}) {
    if (!container) throw new Error('Container element is required');
    const ENVS = global.NEON_JUNGLE_ENVS || [];
    const CHARS = global.NEON_JUNGLE_CHARS || [];
    const OBSTACLES = global.NEON_JUNGLE_OBSTACLES || [];
    const POWERUPS = global.NEON_JUNGLE_POWERUPS || {};
    const MISSIONS = global.NEON_JUNGLE_MISSIONS || [];
    const { loadSave, persistSave } = global.NeonJungleSave;
    const Sound = global.NeonJungleSound;

    const save = loadSave();
    const audio = new Sound(save.settings);

    const state = {
      screen: 'MENU', // MENU, CHARS, ENVS, MISSIONS, SETTINGS, PAUSED, GAMEOVER, PLAYING
      distance: 0,
      score: 0,
      runCoins: 0,
      nearMisses: 0,
      speed: 0.48, // z-units per second
      lane: 0, // -1, 0, 1
      laneFloat: 0,
      jumpY: 0,
      jumpVy: 0,
      slideTimer: 0,
      buffs: { magnet: 0, shield: 0, speed: 0, doubleCoins: 0, invincible: 0, dash: 0 },
      entities: [],
      spawnTimer: 0,
      particles: [],
      rafId: 0,
      lastTs: 0,
      destroyed: false
    };

    container.innerHTML = `
      <header class="neon-jungle-header">
        <div class="neon-jungle-brand">
          <button type="button" class="neon-jungle-back-btn" data-nj="back" title="Back to Arcade">
            <span>←</span><span class="neon-jungle-btn-label">Arcade</span>
          </button>
          <div>
            <div class="neon-jungle-logo">NEON JUNGLE RUN</div>
            <div class="neon-jungle-subtitle">TEMPLE ESCAPE</div>
          </div>
        </div>
        <div class="neon-jungle-actions">
          <button type="button" class="neon-jungle-icon-btn" data-nj="menu"><span>☰</span></button>
          <button type="button" class="neon-jungle-icon-btn" data-nj="sound"><span data-nj-snd>${save.settings.sfx ? '🔊' : '🔇'}</span></button>
          <button type="button" class="neon-jungle-icon-btn" data-nj="pause"><span>⏸</span></button>
          <button type="button" class="neon-jungle-icon-btn" data-nj="restart"><span>↻</span></button>
          <button type="button" class="neon-jungle-icon-btn" data-nj="settings"><span>⚙</span></button>
        </div>
      </header>

      <div class="neon-jungle-hud">
        <div class="neon-jungle-stat"><span>Score</span><strong data-nj="score">0</strong></div>
        <div class="neon-jungle-stat"><span>Distance</span><strong data-nj="dist">0m</strong></div>
        <div class="neon-jungle-stat"><span>Best</span><strong data-nj="best">${save.bestDistance}m</strong></div>
        <div class="neon-jungle-stat"><span>Coins</span><strong data-nj="coins">${save.totalCoins}</strong></div>
        <div class="neon-jungle-stat"><span>Power</span><strong data-nj="power">NONE</strong></div>
        <div class="neon-jungle-stat"><span>Speed</span><strong data-nj="spd">1.0x</strong></div>
      </div>

      <main class="neon-jungle-stage">
        <canvas class="neon-jungle-canvas" width="${VIEW_W}" height="${VIEW_H}"></canvas>
      </main>

      <div class="neon-jungle-overlay" data-nj="overlay">
        <div class="neon-jungle-modal" data-nj="modal"></div>
      </div>
    `;

    const el = {
      canvas: container.querySelector('.neon-jungle-canvas'),
      score: container.querySelector('[data-nj="score"]'),
      dist: container.querySelector('[data-nj="dist"]'),
      best: container.querySelector('[data-nj="best"]'),
      coins: container.querySelector('[data-nj="coins"]'),
      power: container.querySelector('[data-nj="power"]'),
      spd: container.querySelector('[data-nj="spd"]'),
      snd: container.querySelector('[data-nj-snd]'),
      overlay: container.querySelector('[data-nj="overlay"]'),
      modal: container.querySelector('[data-nj="modal"]')
    };

    const ctx = el.canvas.getContext('2d');

    function resetRun() {
      state.distance = 0;
      state.score = 0;
      state.runCoins = 0;
      state.nearMisses = 0;
      state.speed = 0.48;
      state.lane = 0;
      state.laneFloat = 0;
      state.jumpY = 0;
      state.jumpVy = 0;
      state.slideTimer = 0;
      Object.keys(state.buffs).forEach((k) => (state.buffs[k] = 0));
      state.entities = [];
      state.spawnTimer = 0.6;
      state.particles = [];
      updateHud();
    }

    function updateHud() {
      el.score.textContent = String(Math.floor(state.score));
      el.dist.textContent = `${Math.floor(state.distance)}m`;
      el.best.textContent = `${Math.max(save.bestDistance, Math.floor(state.distance))}m`;
      el.coins.textContent = String(save.totalCoins + state.runCoins);
      el.spd.textContent = `${(state.speed / 0.48).toFixed(1)}x`;

      const active = Object.entries(state.buffs).find(([, v]) => v > 0);
      el.power.textContent = active ? `${POWERUPS[active[0]].label} ${Math.ceil(active[1])}s` : 'NONE';
    }

    function spawnRow() {
      // Fair spawning: at most 2 blocked lanes so at least 1 lane is ALWAYS clear or dodgeable
      const lanes = [-1, 0, 1].sort(() => Math.random() - 0.5);
      const numObs = Math.random() < 0.45 ? 2 : 1;

      for (let i = 0; i < numObs; i++) {
        const obs = OBSTACLES[Math.floor(Math.random() * OBSTACLES.length)];
        state.entities.push({
          kind: 'obstacle',
          obs,
          lane: lanes[i],
          z: 1.0,
          passed: false
        });
      }

      // Coin/crystal/powerup in guaranteed safe lane
      const safeLane = lanes[numObs];
      if (Math.random() < 0.14) {
        const pKeys = Object.keys(POWERUPS);
        const pType = pKeys[Math.floor(Math.random() * pKeys.length)];
        state.entities.push({ kind: 'powerup', pType, lane: safeLane, z: 1.0 });
      } else {
        const r = Math.random();
        const cType = r < 0.08 ? 'token' : r < 0.25 ? 'crystal' : 'coin';
        for (let k = 0; k < 3; k++) {
          state.entities.push({ kind: 'collectible', cType, lane: safeLane, z: 1.0 + k * 0.06 });
        }
      }
    }

    function finishRun() {
      state.screen = 'GAMEOVER';
      audio.stopBgm();
      audio.play('hit');

      save.totalCoins += state.runCoins;
      const distInt = Math.floor(state.distance);
      const scoreInt = Math.floor(state.score);
      if (distInt > save.bestDistance) save.bestDistance = distInt;
      if (scoreInt > save.bestScore) save.bestScore = scoreInt;

      MISSIONS.forEach((m) => {
        if (save.missionsCompleted.includes(m.id)) return;
        const ok = (m.type === 'distance' && distInt >= m.target) ||
                   (m.type === 'coins' && state.runCoins >= m.target) ||
                   (m.type === 'nearmiss' && state.nearMisses >= m.target);
        if (ok) {
          save.missionsCompleted.push(m.id);
          save.totalCoins += m.reward;
        }
      });

      persistSave(save);
      updateHud();
      renderModal();
      if (typeof options.onGameOver === 'function') options.onGameOver({ score: scoreInt, distance: distInt, coins: state.runCoins });
    }

    function updateGame(dt) {
      if (state.screen !== 'PLAYING') return;

      Object.keys(state.buffs).forEach((k) => {
        if (state.buffs[k] > 0) state.buffs[k] = Math.max(0, state.buffs[k] - dt);
      });

      const spdMult = state.buffs.dash > 0 ? 1.75 : state.buffs.speed > 0 ? 1.35 : 1;
      const curSpd = state.speed * spdMult;
      state.speed = Math.min(1.15, state.speed + dt * 0.008);

      const distGain = curSpd * 38 * dt;
      state.distance += distGain;
      state.score += distGain * 1.5;
      if (typeof options.onDistanceChange === 'function') options.onDistanceChange(Math.floor(state.distance));
      if (typeof options.onScoreChange === 'function') options.onScoreChange(Math.floor(state.score));

      // Smooth lane, jump, slide
      state.laneFloat += (state.lane - state.laneFloat) * Math.min(1, dt * 14);
      if (state.jumpY > 0 || state.jumpVy > 0) {
        state.jumpY += state.jumpVy * dt;
        state.jumpVy -= 1550 * dt;
        if (state.jumpY <= 0) { state.jumpY = 0; state.jumpVy = 0; }
      }
      if (state.slideTimer > 0) state.slideTimer = Math.max(0, state.slideTimer - dt);

      state.spawnTimer -= dt * spdMult;
      if (state.spawnTimer <= 0) {
        spawnRow();
        state.spawnTimer = Math.max(0.55, 1.15 - (state.speed - 0.48) * 0.7);
      }

      for (let i = state.entities.length - 1; i >= 0; i--) {
        const ent = state.entities[i];
        const moveZ = curSpd * (ent.obs?.movingZ ? 1.35 : 1) * dt;
        ent.z -= moveZ;

        if (ent.obs?.movingLane) {
          ent.lane = Math.sin(performance.now() * 0.003) > 0 ? 1 : -1;
        }

        // Magnet pull
        if (state.buffs.magnet > 0 && ent.kind === 'collectible' && ent.z < 0.35) {
          ent.lane += (state.laneFloat - ent.lane) * Math.min(1, dt * 10);
        }

        // Collision window around z = 0.04..0.11
        if (ent.z <= 0.11 && ent.z >= 0.01 && Math.abs(ent.lane - state.laneFloat) < 0.45) {
          if (ent.kind === 'collectible') {
            const mult = state.buffs.doubleCoins > 0 ? 2 : 1;
            const cGain = (ent.cType === 'token' ? 15 : ent.cType === 'crystal' ? 5 : 1) * mult;
            state.runCoins += cGain;
            state.score += cGain * 15;
            audio.play(ent.cType === 'coin' ? 'coin' : 'crystal');
            if (typeof options.onCoinCollected === 'function') options.onCoinCollected(state.runCoins);
            state.entities.splice(i, 1);
            continue;
          } else if (ent.kind === 'powerup') {
            state.buffs[ent.pType] = POWERUPS[ent.pType].duration;
            state.score += 50;
            audio.play('powerup');
            if (typeof options.onPowerUpCollected === 'function') options.onPowerUpCollected(ent.pType);
            state.entities.splice(i, 1);
            continue;
          } else if (ent.kind === 'obstacle') {
            const dodged = (ent.obs.dodge === 'jump' && state.jumpY > 36) ||
                           (ent.obs.dodge === 'slide' && state.slideTimer > 0);
            if (!dodged) {
              if (state.buffs.invincible > 0 || state.buffs.dash > 0) {
                state.score += 40;
                state.entities.splice(i, 1);
                continue;
              } else if (state.buffs.shield > 0) {
                state.buffs.shield = 0;
                audio.play('nearmiss');
                state.entities.splice(i, 1);
                continue;
              } else {
                finishRun();
                return;
              }
            }
          }
        }

        // Near-miss bonus
        if (ent.kind === 'obstacle' && !ent.passed && ent.z < 0.01) {
          ent.passed = true;
          if (Math.abs(ent.lane - state.laneFloat) < 1.15) {
            state.nearMisses++;
            state.score += 35;
          }
        }

        if (ent.z < -0.05) state.entities.splice(i, 1);
      }

      updateHud();
    }

    function renderGame() {
      const env = ENVS.find((e) => e.id === save.selectedEnv) || ENVS[0];
      const ch = CHARS.find((c) => c.id === save.selectedChar) || CHARS[0];

      const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      grad.addColorStop(0, env.skyTop);
      grad.addColorStop(1, env.skyBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Perspective 3-lane track trapezoid
      const topL = project(-1.5, 1), topR = project(1.5, 1);
      const botL = project(-1.5, 0), botR = project(1.5, 0);
      ctx.fillStyle = env.track;
      ctx.beginPath();
      ctx.moveTo(topL.x, topL.y);
      ctx.lineTo(topR.x, topR.y);
      ctx.lineTo(botR.x, botR.y);
      ctx.lineTo(botL.x, botL.y);
      ctx.closePath();
      ctx.fill();

      // Lane dividers
      ctx.strokeStyle = env.rail;
      ctx.lineWidth = 2.5;
      [-1.5, -0.5, 0.5, 1.5].forEach((ln) => {
        const a = project(ln, 1);
        const b = project(ln, 0);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      });

      // Depth-sorted entities (far to near)
      const sorted = [...state.entities].sort((a, b) => b.z - a.z);
      sorted.forEach((ent) => {
        if (ent.z > 1) return;
        const p = project(ent.lane, ent.z);
        if (ent.kind === 'collectible') {
          ctx.fillStyle = ent.cType === 'token' ? '#ec4899' : ent.cType === 'crystal' ? '#38bdf8' : '#facc15';
          ctx.beginPath();
          ctx.arc(p.x, p.y - 16 * p.scale, 11 * p.scale, 0, Math.PI * 2);
          ctx.fill();
        } else if (ent.kind === 'powerup') {
          ctx.fillStyle = POWERUPS[ent.pType].color;
          ctx.fillRect(p.x - 14 * p.scale, p.y - 28 * p.scale, 28 * p.scale, 28 * p.scale);
        } else if (ent.kind === 'obstacle') {
          const w = 68 * p.scale;
          const h = 56 * ent.obs.height * p.scale;
          const yOff = ent.obs.high ? 34 * p.scale : 0;
          ctx.fillStyle = ent.obs.color;
          ctx.fillRect(p.x - w / 2, p.y - h - yOff, w, h);
        }
      });

      // Explorer character
      const pl = project(state.laneFloat, 0.05);
      const isSlide = state.slideTimer > 0;
      const bodyH = isSlide ? 26 : 50;
      const py = pl.y - state.jumpY;

      if (state.buffs.shield > 0) {
        ctx.strokeStyle = '#00f3ff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pl.x, py - bodyH / 2, 34, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = ch.color;
      ctx.beginPath();
      ctx.roundRect(pl.x - 18, py - bodyH, 36, bodyH, 10);
      ctx.fill();
      ctx.fillStyle = ch.accent;
      ctx.fillRect(pl.x - 10, py - bodyH + 8, 20, 8);
    }

    function renderModal() {
      const m = el.modal;
      if (state.screen === 'PLAYING') {
        el.overlay.classList.add('hidden');
        return;
      }
      el.overlay.classList.remove('hidden');

      if (state.screen === 'MENU') {
        m.innerHTML = `
          <h1 class="neon-jungle-modal-title">NEON JUNGLE RUN</h1>
          <p class="neon-jungle-modal-sub">3-Lane 2.5D Temple Runner • 5 Worlds • 10 Trap Types • Best: ${save.bestDistance}m</p>
          <div class="neon-jungle-btn-row">
            <button type="button" class="neon-jungle-btn primary" data-nj-act="play">▶ START RUN</button>
          </div>
          <div class="neon-jungle-btn-row">
            <button type="button" class="neon-jungle-btn" data-nj-act="chars">Explorers (5)</button>
            <button type="button" class="neon-jungle-btn" data-nj-act="envs">Environments (5)</button>
            <button type="button" class="neon-jungle-btn" data-nj-act="missions">Missions</button>
            <button type="button" class="neon-jungle-btn" data-nj-act="settings">Settings</button>
          </div>
        `;
      } else if (state.screen === 'CHARS') {
        m.innerHTML = `
          <h2 class="neon-jungle-modal-title">EXPLORERS (🪙 ${save.totalCoins})</h2>
          <div class="neon-jungle-grid">
            ${CHARS.map((c) => {
              const own = save.unlockedChars.includes(c.id);
              const eq = save.selectedChar === c.id;
              return `
                <button type="button" class="neon-jungle-card ${eq ? 'selected' : ''}" data-nj-char="${c.id}">
                  <strong style="color:${c.color}">${c.name}</strong>
                  <div style="font-size:11px;color:var(--nj-muted)">${eq ? 'EQUIPPED' : own ? 'OWNED' : `🪙 ${c.cost}`}</div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="neon-jungle-btn-row"><button type="button" class="neon-jungle-btn" data-nj-act="menu">Back</button></div>
        `;
      } else if (state.screen === 'ENVS') {
        m.innerHTML = `
          <h2 class="neon-jungle-modal-title">ENVIRONMENTS (🪙 ${save.totalCoins})</h2>
          <div class="neon-jungle-grid">
            ${ENVS.map((e) => {
              const own = save.unlockedEnvs.includes(e.id);
              const eq = save.selectedEnv === e.id;
              return `
                <button type="button" class="neon-jungle-card ${eq ? 'selected' : ''}" data-nj-env="${e.id}">
                  <strong>${e.name}</strong>
                  <div style="font-size:11px;color:var(--nj-muted)">${eq ? 'SELECTED' : own ? 'UNLOCKED' : `🪙 ${e.cost}`}</div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="neon-jungle-btn-row"><button type="button" class="neon-jungle-btn" data-nj-act="menu">Back</button></div>
        `;
      } else if (state.screen === 'MISSIONS') {
        m.innerHTML = `
          <h2 class="neon-jungle-modal-title">MISSIONS</h2>
          <div class="neon-jungle-grid">
            ${MISSIONS.map((ms) => {
              const done = save.missionsCompleted.includes(ms.id);
              return `<div class="neon-jungle-card ${done ? 'selected' : ''}"><strong>${done ? '✓' : '🎯'} ${ms.name}</strong><div style="font-size:11px;color:var(--nj-muted)">${ms.desc} (+${ms.reward} 🪙)</div></div>`;
            }).join('')}
          </div>
          <div class="neon-jungle-btn-row"><button type="button" class="neon-jungle-btn" data-nj-act="menu">Back</button></div>
        `;
      } else if (state.screen === 'SETTINGS') {
        m.innerHTML = `
          <h2 class="neon-jungle-modal-title">SETTINGS</h2>
          <div class="neon-jungle-btn-row">
            <button type="button" class="neon-jungle-btn" data-nj-set="sfx">SFX: ${save.settings.sfx ? 'ON' : 'OFF'}</button>
            <button type="button" class="neon-jungle-btn" data-nj-set="music">Music: ${save.settings.music ? 'ON' : 'OFF'}</button>
          </div>
          <div class="neon-jungle-btn-row"><button type="button" class="neon-jungle-btn" data-nj-act="close">Done</button></div>
        `;
      } else if (state.screen === 'PAUSED') {
        m.innerHTML = `
          <h2 class="neon-jungle-modal-title">PAUSED</h2>
          <div class="neon-jungle-btn-row">
            <button type="button" class="neon-jungle-btn primary" data-nj-act="close">▶ RESUME</button>
            <button type="button" class="neon-jungle-btn" data-nj-act="restart">↻ RESTART</button>
            <button type="button" class="neon-jungle-btn" data-nj-act="menu">Main Menu</button>
          </div>
        `;
      } else if (state.screen === 'GAMEOVER') {
        m.innerHTML = `
          <h2 class="neon-jungle-modal-title">RUN ENDED!</h2>
          <p class="neon-jungle-modal-sub">Distance: ${Math.floor(state.distance)}m • Score: ${Math.floor(state.score)} • Coins: +${state.runCoins}</p>
          <div class="neon-jungle-btn-row">
            <button type="button" class="neon-jungle-btn primary" data-nj-act="restart">↻ RUN AGAIN</button>
            <button type="button" class="neon-jungle-btn" data-nj-act="menu">Main Menu</button>
          </div>
        `;
      }
    }

    function moveLeft() { if (state.screen === 'PLAYING' && state.lane > -1) { state.lane--; audio.play('lane'); } }
    function moveRight() { if (state.screen === 'PLAYING' && state.lane < 1) { state.lane++; audio.play('lane'); } }
    function doJump() { if (state.screen === 'PLAYING' && state.jumpY === 0) { state.jumpVy = 610; state.slideTimer = 0; audio.play('jump'); } }
    function doSlide() { if (state.screen === 'PLAYING') { state.slideTimer = 0.65; if (state.jumpY > 0) state.jumpVy = -500; audio.play('slide'); } }

    function onKeyDown(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') moveLeft();
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') moveRight();
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') doJump();
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') doSlide();
      else if (e.key === 'Escape') {
        if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; renderModal(); }
        else if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; renderModal(); }
      }
    }

    let swipeStart = null;
    el.canvas.addEventListener('pointerdown', (e) => { swipeStart = { x: e.clientX, y: e.clientY }; });
    el.canvas.addEventListener('pointerup', (e) => {
      if (!swipeStart) return;
      const dx = e.clientX - swipeStart.x;
      const dy = e.clientY - swipeStart.y;
      swipeStart = null;
      if (Math.hypot(dx, dy) < 18) return;
      if (Math.abs(dx) > Math.abs(dy)) { if (dx > 0) moveRight(); else moveLeft(); }
      else { if (dy < 0) doJump(); else doSlide(); }
    });

    container.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-nj]');
      if (!btn) return;
      const a = btn.getAttribute('data-nj');
      if (a === 'back') {
        if (typeof options.onExit === 'function') options.onExit();
        else window.location.href = '../../index.html';
      } else if (a === 'menu') { state.screen = 'MENU'; renderModal(); }
      else if (a === 'sound') { save.settings.sfx = !save.settings.sfx; el.snd.textContent = save.settings.sfx ? '🔊' : '🔇'; persistSave(save); }
      else if (a === 'pause') { state.screen = 'PAUSED'; audio.stopBgm(); renderModal(); }
      else if (a === 'restart') { resetRun(); state.screen = 'PLAYING'; renderModal(); }
      else if (a === 'settings') { state.screen = 'SETTINGS'; renderModal(); }
    });

    el.modal.addEventListener('click', (e) => {
      const act = e.target.closest('[data-nj-act]')?.getAttribute('data-nj-act');
      if (act) {
        audio.play('click');
        if (act === 'play' || act === 'restart') { resetRun(); state.screen = 'PLAYING'; if (save.settings.music) audio.startBgm(); renderModal(); }
        else if (act === 'chars') { state.screen = 'CHARS'; renderModal(); }
        else if (act === 'envs') { state.screen = 'ENVS'; renderModal(); }
        else if (act === 'missions') { state.screen = 'MISSIONS'; renderModal(); }
        else if (act === 'settings') { state.screen = 'SETTINGS'; renderModal(); }
        else if (act === 'menu') { state.screen = 'MENU'; renderModal(); }
        else if (act === 'close') { state.screen = state.distance > 0 ? 'PLAYING' : 'MENU'; renderModal(); }
        return;
      }

      const chId = e.target.closest('[data-nj-char]')?.getAttribute('data-nj-char');
      if (chId) {
        const ch = CHARS.find((c) => c.id === chId);
        if (save.unlockedChars.includes(chId)) save.selectedChar = chId;
        else if (ch && save.totalCoins >= ch.cost) { save.totalCoins -= ch.cost; save.unlockedChars.push(chId); save.selectedChar = chId; }
        persistSave(save);
        renderModal();
        return;
      }

      const envId = e.target.closest('[data-nj-env]')?.getAttribute('data-nj-env');
      if (envId) {
        const ev = ENVS.find((x) => x.id === envId);
        if (save.unlockedEnvs.includes(envId)) save.selectedEnv = envId;
        else if (ev && save.totalCoins >= ev.cost) { save.totalCoins -= ev.cost; save.unlockedEnvs.push(envId); save.selectedEnv = envId; }
        persistSave(save);
        renderModal();
        return;
      }

      const st = e.target.closest('[data-nj-set]')?.getAttribute('data-nj-set');
      if (st === 'sfx') { save.settings.sfx = !save.settings.sfx; el.snd.textContent = save.settings.sfx ? '🔊' : '🔇'; persistSave(save); renderModal(); }
      else if (st === 'music') { save.settings.music = !save.settings.music; if (save.settings.music) audio.startBgm(); else audio.stopBgm(); persistSave(save); renderModal(); }
    });

    window.addEventListener('keydown', onKeyDown);

    function loop(ts) {
      if (state.destroyed) return;
      if (!state.lastTs) state.lastTs = ts;
      const dt = Math.min(0.05, (ts - state.lastTs) / 1000);
      state.lastTs = ts;
      updateGame(dt);
      renderGame();
      state.rafId = requestAnimationFrame(loop);
    }

    resetRun();
    renderModal();
    state.rafId = requestAnimationFrame(loop);

    return {
      start: () => { resetRun(); state.screen = 'PLAYING'; renderModal(); },
      pause: () => { if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; renderModal(); } },
      resume: () => { if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; renderModal(); } },
      restart: () => { resetRun(); state.screen = 'PLAYING'; renderModal(); },
      destroy: () => {
        state.destroyed = true;
        cancelAnimationFrame(state.rafId);
        audio.stopBgm();
        window.removeEventListener('keydown', onKeyDown);
        container.innerHTML = '';
      }
    };
  }

  global.createNeonJungleRunGame = createNeonJungleRunGame;
})(window);
