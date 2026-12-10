(function (global) {
  'use strict';

  const W = 800;
  const H = 520;

  function distToSegment(px, py, x1, y1, x2, y2) {
    const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
  }

  function createNeonPopDefenseGame(container, options = {}) {
    if (!container) throw new Error('Container element is required');
    const MAPS = global.NEON_POP_MAPS || [];
    const TOWERS = global.NEON_POP_TOWERS || {};
    const ENEMIES = global.NEON_POP_ENEMIES || {};
    const genWave = global.generateNeonPopWave;
    const { loadSave, persistSave } = global.NeonPopSave;
    const Sound = global.NeonPopSound;

    const save = loadSave();
    if (typeof options.sound === 'boolean') save.settings.sfx = options.sound;
    const audio = new Sound(save.settings);

    const state = {
      screen: 'MENU', // MENU, MAPS, MODES, SETTINGS, PAUSED, VICTORY, DEFEAT, PLAYING
      mode: 'campaign', // campaign, endless, battle, challenge, bossrush, practice
      mapIdx: 0,
      energy: 260,
      lives: 20,
      wave: 0,
      maxWaves: 30,
      score: 0,
      speedMult: 1,
      selectedTowerType: 'pulse',
      selectedPlacedTower: null,
      hoverPos: null,
      towers: [],
      enemies: [],
      projectiles: [],
      effects: [],
      spawnQueue: [],
      spawnTimer: 0,
      waveActive: false,
      // Competitive Battle opponent state
      opp: { lives: 20, energy: 260, wave: 0, towerPower: 1, alert: '' },
      rafId: 0,
      lastTs: 0,
      destroyed: false
    };

    container.innerHTML = `
      <header class="neon-pop-header">
        <div class="neon-pop-brand">
          <button type="button" class="neon-pop-back-btn" data-np="back" title="Back to Arcade">
            <span>←</span><span class="neon-pop-btn-label">Arcade</span>
          </button>
          <div>
            <div class="neon-pop-logo">NEON POP DEFENSE</div>
            <div class="neon-pop-subtitle">TOWER BATTLE</div>
          </div>
        </div>
        <div class="neon-pop-actions">
          <button type="button" class="neon-pop-icon-btn" data-np="maps"><span>🗺</span><span class="neon-pop-btn-label">Maps</span></button>
          <button type="button" class="neon-pop-icon-btn" data-np="speed"><span data-np-speedlbl>1x</span></button>
          <button type="button" class="neon-pop-icon-btn" data-np="sound"><span data-np="soundIcon">${save.settings.sfx ? '🔊' : '🔇'}</span></button>
          <button type="button" class="neon-pop-icon-btn" data-np="pause"><span>⏸</span></button>
          <button type="button" class="neon-pop-icon-btn" data-np="settings"><span>⚙</span></button>
        </div>
      </header>

      <div class="neon-pop-hud">
        <div class="neon-pop-stat"><span>Energy</span><strong data-np="energy">260</strong></div>
        <div class="neon-pop-stat"><span>Lives</span><strong data-np="lives">20</strong></div>
        <div class="neon-pop-stat"><span>Wave</span><strong data-np="wave">0 / 30</strong></div>
        <div class="neon-pop-stat"><span>Score</span><strong data-np="score">0</strong></div>
        <div class="neon-pop-stat"><span>Map</span><strong data-np="mapName">Map 1</strong></div>
      </div>

      <div class="neon-pop-workspace">
        <main class="neon-pop-stage">
          <canvas class="neon-pop-canvas" width="${W}" height="${H}"></canvas>
        </main>

        <aside class="neon-pop-side">
          <button type="button" class="neon-pop-btn primary" data-np="startWave">▶ START WAVE 1</button>
          <div class="neon-pop-towers" data-np="towerPalette"></div>
          <div style="padding:8px;border-radius:10px;background:rgba(5,8,22,0.8);border:1px solid rgba(148,163,184,0.2);font-size:12px;" data-np="inspector">
            Select a tower type and click the map to build, or click an existing tower to upgrade/sell.
          </div>
          <div class="neon-pop-battle-bar" data-np="battleBar">
            <div style="display:flex;justify-content:space-between;font-weight:700;">
              <span>Opponent Lives: <strong data-np="oppLives">20</strong></span>
              <span>Wave: <strong data-np="oppWave">0</strong></span>
            </div>
            <div data-np="oppAlert" style="color:var(--np-gold);">Send Enemies to Opponent:</div>
            <div class="neon-pop-btn-row">
              <button type="button" class="neon-pop-btn" data-np-send="fast">Runner ($40)</button>
              <button type="button" class="neon-pop-btn" data-np-send="armored">Armor ($80)</button>
              <button type="button" class="neon-pop-btn danger" data-np-send="boss">Boss ($250)</button>
            </div>
          </div>
        </aside>
      </div>

      <div class="neon-pop-overlay" data-np="overlay">
        <div class="neon-pop-modal" data-np="modal"></div>
      </div>
    `;

    const el = {
      canvas: container.querySelector('.neon-pop-canvas'),
      energy: container.querySelector('[data-np="energy"]'),
      lives: container.querySelector('[data-np="lives"]'),
      wave: container.querySelector('[data-np="wave"]'),
      score: container.querySelector('[data-np="score"]'),
      mapName: container.querySelector('[data-np="mapName"]'),
      speedLbl: container.querySelector('[data-np-speedlbl]'),
      soundIcon: container.querySelector('[data-np="soundIcon"]'),
      startWaveBtn: container.querySelector('[data-np="startWave"]'),
      towerPalette: container.querySelector('[data-np="towerPalette"]'),
      inspector: container.querySelector('[data-np="inspector"]'),
      battleBar: container.querySelector('[data-np="battleBar"]'),
      oppLives: container.querySelector('[data-np="oppLives"]'),
      oppWave: container.querySelector('[data-np="oppWave"]'),
      oppAlert: container.querySelector('[data-np="oppAlert"]'),
      overlay: container.querySelector('[data-np="overlay"]'),
      modal: container.querySelector('[data-np="modal"]')
    };

    const ctx = el.canvas.getContext('2d');

    function currentMap() {
      return MAPS[state.mapIdx] || MAPS[0];
    }

    function isValidPlacement(x, y) {
      if (x < 24 || x > W - 24 || y < 24 || y > H - 24) return false;
      const map = currentMap();
      for (const path of map.paths) {
        for (let i = 0; i < path.length - 1; i++) {
          if (distToSegment(x, y, path[i].x, path[i].y, path[i + 1].x, path[i + 1].y) < 32) return false;
        }
      }
      for (const t of state.towers) {
        if (Math.hypot(t.x - x, t.y - y) < 34) return false;
      }
      return true;
    }

    function buildTowerPalette() {
      el.towerPalette.innerHTML = Object.values(TOWERS).map((t) => `
        <button type="button" class="neon-pop-tower-btn ${state.selectedTowerType === t.id ? 'selected' : ''}" data-np-t="${t.id}">
          <span style="color:${t.color}">${t.name}</span>
          <span style="color:var(--np-gold)">$${t.cost}</span>
        </button>
      `).join('');
    }

    function renderInspector() {
      const t = state.selectedPlacedTower;
      if (!t) {
        const def = TOWERS[state.selectedTowerType];
        el.inspector.innerHTML = `<strong style="color:${def.color}">${def.name} ($${def.cost})</strong><div style="color:var(--np-muted);margin-top:3px;">${def.desc}</div>`;
        return;
      }
      const upgCost = Math.floor(t.def.cost * 0.75 * t.level);
      const sellVal = Math.floor(t.totalSpent * 0.7);
      el.inspector.innerHTML = `
        <strong style="color:${t.def.color}">${t.def.name} (Lv ${t.level}/3)</strong>
        <div style="color:var(--np-muted);margin:4px 0;">Dmg: ${Math.round(t.damage)} • Range: ${Math.round(t.range)}</div>
        <div class="neon-pop-btn-row">
          ${t.level < 3 ? `<button type="button" class="neon-pop-btn primary" data-np-upg>Upgrade ($${upgCost})</button>` : '<span style="color:var(--np-green)">MAX LEVEL</span>'}
          <button type="button" class="neon-pop-btn danger" data-np-sell>Sell (+$${sellVal})</button>
        </div>
      `;
    }

    function updateHud() {
      el.energy.textContent = String(Math.floor(state.energy));
      el.lives.textContent = String(Math.max(0, state.lives));
      el.wave.textContent = state.mode === 'endless' ? `${state.wave} / ∞` : `${state.wave} / ${state.maxWaves}`;
      el.score.textContent = String(state.score);
      el.mapName.textContent = currentMap().name;
      el.speedLbl.textContent = `${state.speedMult}x`;
      el.startWaveBtn.disabled = state.waveActive || state.screen !== 'PLAYING';
      el.startWaveBtn.textContent = state.waveActive ? `Wave ${state.wave} Active...` : `▶ START WAVE ${state.wave + 1}`;
      el.battleBar.classList.toggle('visible', state.mode === 'battle');
      el.oppLives.textContent = String(state.opp.lives);
      el.oppWave.textContent = String(state.opp.wave);
      if (state.opp.alert) el.oppAlert.textContent = state.opp.alert;
    }

    function spawnEnemy(typeId, hpScale = 1) {
      const def = ENEMIES[typeId] || ENEMIES.basic;
      const map = currentMap();
      const path = map.paths[Math.floor(Math.random() * map.paths.length)];
      state.enemies.push({
        def,
        x: path[0].x,
        y: path[0].y,
        path,
        wpIdx: 1,
        hp: def.hp * hpScale,
        maxHp: def.hp * hpScale,
        shield: def.shield * hpScale,
        maxShield: def.shield * hpScale,
        slowTimer: 0,
        dead: false
      });
    }

    function startNextWave() {
      if (state.waveActive || state.screen !== 'PLAYING') return;
      state.wave++;
      state.waveActive = true;
      const groups = state.mode === 'bossrush'
        ? [{ type: 'boss', count: state.wave, interval: 1.8, hpScale: 1 + state.wave * 0.2 }]
        : genWave(state.wave);

      state.spawnQueue = [];
      groups.forEach((g) => {
        for (let i = 0; i < g.count; i++) {
          state.spawnQueue.push({ type: g.type, delay: g.interval, hpScale: g.hpScale });
        }
      });
      state.spawnTimer = 0;
      audio.play(state.wave % 10 === 0 ? 'boss' : 'wave');

      if (state.mode === 'battle') {
        state.opp.wave = state.wave;
        state.opp.energy += 90 + state.wave * 15;
        if (Math.random() < 0.45 && state.opp.energy >= 40) {
          state.opp.energy -= 40;
          state.opp.alert = '⚠ Opponent sent a Volt Runner!';
          spawnEnemy('fast', 1 + state.wave * 0.15);
        }
      }
      updateHud();
    }

    function damageEnemy(en, rawDmg, ignoreArmor = false) {
      if (en.dead) return;
      let dmg = ignoreArmor ? rawDmg : rawDmg * (1 - en.def.armor);
      if (en.shield > 0) {
        const absorbed = Math.min(en.shield, dmg);
        en.shield -= absorbed;
        dmg -= absorbed;
      }
      en.hp -= dmg;
      if (en.hp <= 0) {
        en.dead = true;
        state.energy += en.def.reward;
        state.score += en.def.reward * 5;
        audio.play('pop');
        state.effects.push({ type: 'burst', x: en.x, y: en.y, color: en.def.color, life: 0.28 });
        if (en.def.split) {
          for (let k = 0; k < 2; k++) {
            const child = {
              def: ENEMIES.fast,
              x: en.x + (k === 0 ? -8 : 8),
              y: en.y,
              path: en.path,
              wpIdx: en.wpIdx,
              hp: 24,
              maxHp: 24,
              shield: 0,
              maxShield: 0,
              slowTimer: 0,
              dead: false
            };
            state.enemies.push(child);
          }
        }
        if (typeof options.onEnemyDefeated === 'function') options.onEnemyDefeated(en);
        if (typeof options.onScoreChange === 'function') options.onScoreChange(state.score);
      }
    }

    function updateGame(dt) {
      if (state.screen !== 'PLAYING') return;
      const sdt = dt * state.speedMult;

      // Spawn queue
      if (state.waveActive && state.spawnQueue.length > 0) {
        state.spawnTimer -= sdt;
        if (state.spawnTimer <= 0) {
          const next = state.spawnQueue.shift();
          spawnEnemy(next.type, next.hpScale);
          state.spawnTimer = next.delay;
        }
      }

      // Enemies move + regen
      for (const en of state.enemies) {
        if (en.dead) continue;
        if (en.def.regen > 0 && en.hp < en.maxHp) {
          en.hp = Math.min(en.maxHp, en.hp + en.def.regen * sdt);
        }
        if (en.slowTimer > 0) en.slowTimer = Math.max(0, en.slowTimer - sdt);

        const spd = en.def.speed * (en.slowTimer > 0 ? 0.55 : 1);
        const target = en.path[en.wpIdx];
        if (target) {
          const dx = target.x - en.x;
          const dy = target.y - en.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= spd * sdt) {
            en.x = target.x;
            en.y = target.y;
            en.wpIdx++;
            if (en.wpIdx >= en.path.length) {
              en.dead = true;
              state.lives -= en.def.id === 'boss' ? 5 : 1;
              if (state.lives <= 0) {
                state.lives = 0;
                state.screen = 'DEFEAT';
                audio.play('fail');
                renderModal();
                if (typeof options.onGameOver === 'function') options.onGameOver({ score: state.score, wave: state.wave });
                return;
              }
            }
          } else {
            en.x += (dx / dist) * spd * sdt;
            en.y += (dy / dist) * spd * sdt;
          }
        }
      }
      state.enemies = state.enemies.filter((e) => !e.dead);

      // Towers attack
      for (const t of state.towers) {
        if (t.def.id === 'support') continue;
        let buff = 1;
        for (const sup of state.towers) {
          if (sup.def.id === 'support' && Math.hypot(sup.x - t.x, sup.y - t.y) <= sup.range) {
            buff = Math.max(buff, 1 + 0.25 * sup.level);
          }
        }
        t.cooldown = Math.max(0, t.cooldown - sdt * buff);
        if (t.cooldown > 0) continue;

        let target = null;
        let bestProg = -1;
        for (const en of state.enemies) {
          if (Math.hypot(en.x - t.x, en.y - t.y) <= t.range && en.wpIdx > bestProg) {
            bestProg = en.wpIdx;
            target = en;
          }
        }
        if (!target) continue;

        t.cooldown = t.fireRate;
        audio.play(t.def.sound);

        if (t.def.id === 'tesla') {
          let cur = target;
          const hitSet = new Set();
          for (let c = 0; c < (t.def.chainCount || 3) && cur; c++) {
            hitSet.add(cur);
            damageEnemy(cur, t.damage * buff);
            state.effects.push({ type: 'line', x1: c === 0 ? t.x : cur.x, y1: c === 0 ? t.y : cur.y, x2: cur.x, y2: cur.y, color: t.def.color, life: 0.14 });
            cur = state.enemies.find((e) => !e.dead && !hitSet.has(e) && Math.hypot(e.x - cur.x, e.y - cur.y) < 110);
          }
        } else {
          state.projectiles.push({
            x: t.x,
            y: t.y,
            target,
            speed: t.def.id === 'sniper' ? 750 : 420,
            damage: t.damage * buff,
            color: t.def.color,
            slow: t.def.slow || 0,
            splash: t.def.splashRadius || 0,
            ignoreArmor: t.def.id === 'plasma' || t.def.id === 'sniper'
          });
        }
      }

      // Projectiles
      for (let i = state.projectiles.length - 1; i >= 0; i--) {
        const pr = state.projectiles[i];
        if (!pr.target || pr.target.dead) {
          state.projectiles.splice(i, 1);
          continue;
        }
        const dx = pr.target.x - pr.x;
        const dy = pr.target.y - pr.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= pr.speed * sdt) {
          if (pr.splash > 0) {
            state.effects.push({ type: 'ring', x: pr.target.x, y: pr.target.y, r: pr.splash, color: pr.color, life: 0.2 });
            state.enemies.forEach((en) => {
              if (Math.hypot(en.x - pr.target.x, en.y - pr.target.y) <= pr.splash) damageEnemy(en, pr.damage, pr.ignoreArmor);
            });
          } else {
            damageEnemy(pr.target, pr.damage, pr.ignoreArmor);
            if (pr.slow > 0) pr.target.slowTimer = 2.5;
          }
          state.projectiles.splice(i, 1);
        } else {
          pr.x += (dx / dist) * pr.speed * sdt;
          pr.y += (dy / dist) * pr.speed * sdt;
        }
      }

      // Effects
      for (let i = state.effects.length - 1; i >= 0; i--) {
        state.effects[i].life -= dt;
        if (state.effects[i].life <= 0) state.effects.splice(i, 1);
      }

      // Wave complete
      if (state.waveActive && state.spawnQueue.length === 0 && state.enemies.length === 0) {
        state.waveActive = false;
        state.energy += 65 + state.wave * 10;
        state.score += 150 + state.lives * 5;
        if (state.wave > save.highestWave) save.highestWave = state.wave;
        if (state.score > save.bestScore) save.bestScore = state.score;
        persistSave(save);

        if (typeof options.onWaveComplete === 'function') options.onWaveComplete(state.wave);

        if (state.mode !== 'endless' && state.wave >= state.maxWaves) {
          state.screen = 'VICTORY';
          audio.play('victory');
          renderModal();
        }
      }

      updateHud();
    }

    function renderGame() {
      ctx.fillStyle = '#060a1e';
      ctx.fillRect(0, 0, W, H);

      // Subtle grid
      ctx.strokeStyle = 'rgba(0, 243, 255, 0.05)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

      // Paths
      const map = currentMap();
      map.paths.forEach((path) => {
        ctx.strokeStyle = '#172554';
        ctx.lineWidth = 34;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        path.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
        ctx.stroke();

        ctx.strokeStyle = 'rgba(0, 243, 255, 0.35)';
        ctx.lineWidth = 3;
        ctx.stroke();
      });

      // Placement preview
      if (state.hoverPos && state.screen === 'PLAYING') {
        const ok = isValidPlacement(state.hoverPos.x, state.hoverPos.y);
        const def = TOWERS[state.selectedTowerType];
        ctx.strokeStyle = ok ? 'rgba(34, 197, 94, 0.6)' : 'rgba(239, 68, 68, 0.6)';
        ctx.fillStyle = ok ? 'rgba(34, 197, 94, 0.12)' : 'rgba(239, 68, 68, 0.12)';
        ctx.beginPath();
        ctx.arc(state.hoverPos.x, state.hoverPos.y, def.range, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Towers
      state.towers.forEach((t) => {
        if (t === state.selectedPlacedTower) {
          ctx.strokeStyle = 'rgba(0, 243, 255, 0.45)';
          ctx.fillStyle = 'rgba(0, 243, 255, 0.08)';
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.range, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = t.def.color;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#050714';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(t.level), t.x, t.y);
      });

      // Enemies
      state.enemies.forEach((en) => {
        ctx.fillStyle = en.slowTimer > 0 ? '#7dd3fc' : en.def.color;
        ctx.beginPath();
        ctx.arc(en.x, en.y, en.def.radius, 0, Math.PI * 2);
        ctx.fill();
        if (en.shield > 0) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(en.x - 14, en.y - en.def.radius - 8, 28, 4);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(en.x - 14, en.y - en.def.radius - 8, 28 * Math.max(0, en.hp / en.maxHp), 4);
      });

      // Projectiles & Effects
      state.projectiles.forEach((pr) => {
        ctx.fillStyle = pr.color;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });

      state.effects.forEach((ef) => {
        ctx.strokeStyle = ef.color;
        ctx.fillStyle = ef.color;
        if (ef.type === 'ring') {
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, ef.r, 0, Math.PI * 2);
          ctx.stroke();
        } else if (ef.type === 'burst') {
          ctx.fillRect(ef.x - 6, ef.y - 6, 12, 12);
        }
      });
    }

    function resetGame(mode = state.mode, mapIdx = state.mapIdx) {
      state.mode = mode;
      state.mapIdx = mapIdx % MAPS.length;
      state.energy = mode === 'practice' ? 9999 : mode === 'challenge' ? 180 : 260;
      state.lives = mode === 'challenge' ? 5 : 20;
      state.wave = 0;
      state.maxWaves = mode === 'bossrush' ? 5 : 30;
      state.score = 0;
      state.towers = [];
      state.enemies = [];
      state.projectiles = [];
      state.effects = [];
      state.spawnQueue = [];
      state.waveActive = false;
      state.selectedPlacedTower = null;
      state.opp = { lives: 20, energy: 260, wave: 0, towerPower: 1, alert: '' };
      buildTowerPalette();
      renderInspector();
      updateHud();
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
          <h1 class="neon-pop-modal-title">NEON POP DEFENSE</h1>
          <p class="neon-pop-modal-sub">8 Upgradeable Towers • 10 Maps • 30 Waves • Competitive Battle</p>
          <div class="neon-pop-btn-row">
            <button type="button" class="neon-pop-btn primary" data-np-act="campaign">▶ CAMPAIGN (30 WAVES)</button>
          </div>
          <div class="neon-pop-btn-row">
            <button type="button" class="neon-pop-btn" data-np-act="battle">⚔ Competitive Battle</button>
            <button type="button" class="neon-pop-btn" data-np-act="endless">Endless</button>
            <button type="button" class="neon-pop-btn" data-np-act="bossrush">Boss Rush</button>
            <button type="button" class="neon-pop-btn" data-np-act="practice">Practice ($9999)</button>
            <button type="button" class="neon-pop-btn" data-np-act="maps">Select Map (10)</button>
          </div>
        `;
      } else if (state.screen === 'MAPS') {
        m.innerHTML = `
          <h2 class="neon-pop-modal-title">SELECT MAP (10)</h2>
          <div class="neon-pop-grid">
            ${MAPS.map((mp, idx) => `
              <button type="button" class="neon-pop-card ${state.mapIdx === idx ? 'selected' : ''}" data-np-map="${idx}">
                <strong>#${mp.id} ${mp.name}</strong>
                <div style="font-size:11px;color:var(--np-muted)">${mp.difficulty} • ${mp.paths.length} Path(s)</div>
              </button>
            `).join('')}
          </div>
          <div class="neon-pop-btn-row">
            <button type="button" class="neon-pop-btn" data-np-act="menu">Back</button>
          </div>
        `;
      } else if (state.screen === 'SETTINGS') {
        m.innerHTML = `
          <h2 class="neon-pop-modal-title">SETTINGS</h2>
          <div class="neon-pop-btn-row">
            <button type="button" class="neon-pop-btn" data-np-set="sfx">SFX: ${save.settings.sfx ? 'ON' : 'OFF'}</button>
            <button type="button" class="neon-pop-btn" data-np-set="music">Music: ${save.settings.music ? 'ON' : 'OFF'}</button>
          </div>
          <div class="neon-pop-btn-row">
            <button type="button" class="neon-pop-btn" data-np-act="close">Done</button>
          </div>
        `;
      } else if (state.screen === 'PAUSED') {
        m.innerHTML = `
          <h2 class="neon-pop-modal-title">PAUSED</h2>
          <div class="neon-pop-btn-row">
            <button type="button" class="neon-pop-btn primary" data-np-act="close">▶ RESUME</button>
            <button type="button" class="neon-pop-btn" data-np-act="restart">↻ RESTART</button>
            <button type="button" class="neon-pop-btn" data-np-act="menu">Main Menu</button>
          </div>
        `;
      } else if (state.screen === 'VICTORY' || state.screen === 'DEFEAT') {
        m.innerHTML = `
          <h2 class="neon-pop-modal-title">${state.screen === 'VICTORY' ? 'SECTOR DEFENDED!' : 'CORE BREACHED!'}</h2>
          <p class="neon-pop-modal-sub">Wave Reached: ${state.wave} • Final Score: ${state.score}</p>
          <div class="neon-pop-btn-row">
            <button type="button" class="neon-pop-btn primary" data-np-act="restart">↻ PLAY AGAIN</button>
            <button type="button" class="neon-pop-btn" data-np-act="menu">Main Menu</button>
          </div>
        `;
      }
    }

    function canvasPt(e) {
      const rect = el.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * W,
        y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * H
      };
    }

    el.canvas.addEventListener('pointermove', (e) => {
      state.hoverPos = canvasPt(e);
    });

    el.canvas.addEventListener('pointerdown', (e) => {
      if (state.screen !== 'PLAYING') return;
      const pt = canvasPt(e);
      const hit = state.towers.find((t) => Math.hypot(t.x - pt.x, t.y - pt.y) < 22);
      if (hit) {
        state.selectedPlacedTower = hit;
        renderInspector();
        return;
      }

      const def = TOWERS[state.selectedTowerType];
      if (def && state.energy >= def.cost && isValidPlacement(pt.x, pt.y)) {
        state.energy -= def.cost;
        const placed = {
          def,
          x: pt.x,
          y: pt.y,
          level: 1,
          totalSpent: def.cost,
          range: def.range,
          damage: def.damage,
          fireRate: def.fireRate,
          cooldown: 0
        };
        state.towers.push(placed);
        state.selectedPlacedTower = placed;
        audio.play('click');
        renderInspector();
        updateHud();
        if (typeof options.onTowerPlaced === 'function') options.onTowerPlaced(placed);
      }
    });

    container.addEventListener('click', (e) => {
      const tw = e.target.closest('[data-np-t]')?.getAttribute('data-np-t');
      if (tw) {
        state.selectedTowerType = tw;
        state.selectedPlacedTower = null;
        buildTowerPalette();
        renderInspector();
        return;
      }

      if (e.target.closest('[data-np-upg]') && state.selectedPlacedTower) {
        const t = state.selectedPlacedTower;
        const cost = Math.floor(t.def.cost * 0.75 * t.level);
        if (t.level < 3 && state.energy >= cost) {
          state.energy -= cost;
          t.totalSpent += cost;
          t.level++;
          t.damage *= 1.45;
          t.range += 15;
          t.fireRate *= 0.88;
          audio.play('upgrade');
          renderInspector();
          updateHud();
        }
        return;
      }

      if (e.target.closest('[data-np-sell]') && state.selectedPlacedTower) {
        const t = state.selectedPlacedTower;
        state.energy += Math.floor(t.totalSpent * 0.7);
        state.towers = state.towers.filter((x) => x !== t);
        state.selectedPlacedTower = null;
        audio.play('sell');
        renderInspector();
        updateHud();
        return;
      }

      const sendType = e.target.closest('[data-np-send]')?.getAttribute('data-np-send');
      if (sendType && state.mode === 'battle') {
        const cost = sendType === 'boss' ? 250 : sendType === 'armored' ? 80 : 40;
        if (state.energy >= cost) {
          state.energy -= cost;
          state.opp.lives = Math.max(0, state.opp.lives - (sendType === 'boss' ? 4 : 1));
          state.opp.alert = `Sent ${sendType.toUpperCase()} to Opponent!`;
          audio.play('wave');
          if (state.opp.lives <= 0) {
            state.screen = 'VICTORY';
            renderModal();
          }
          updateHud();
        }
        return;
      }

      const btn = e.target.closest('[data-np]');
      if (!btn) return;
      const a = btn.getAttribute('data-np');
      if (a === 'back') {
        if (typeof options.onExit === 'function') options.onExit();
        else window.location.href = '../../index.html';
      } else if (a === 'maps') { state.screen = 'MAPS'; renderModal(); }
      else if (a === 'speed') { state.speedMult = state.speedMult === 1 ? 2 : 1; updateHud(); }
      else if (a === 'sound') {
        save.settings.sfx = !save.settings.sfx;
        el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇';
        if (!save.settings.sfx) audio.stopBgm();
        persistSave(save);
      } else if (a === 'pause') { state.screen = 'PAUSED'; renderModal(); }
      else if (a === 'settings') { state.screen = 'SETTINGS'; renderModal(); }
      else if (a === 'startWave') { startNextWave(); }
    });

    el.modal.addEventListener('click', (e) => {
      const act = e.target.closest('[data-np-act]')?.getAttribute('data-np-act');
      if (act) {
        audio.play('click');
        if (['campaign', 'battle', 'endless', 'bossrush', 'practice'].includes(act)) {
          resetGame(act, state.mapIdx);
          state.screen = 'PLAYING';
          renderModal();
        } else if (act === 'maps') { state.screen = 'MAPS'; renderModal(); }
        else if (act === 'menu') { state.screen = 'MENU'; renderModal(); }
        else if (act === 'restart') { resetGame(state.mode, state.mapIdx); state.screen = 'PLAYING'; renderModal(); }
        else if (act === 'close') { state.screen = 'PLAYING'; renderModal(); }
        return;
      }

      const mp = e.target.closest('[data-np-map]')?.getAttribute('data-np-map');
      if (mp !== undefined && mp !== null) {
        resetGame(state.mode === 'MENU' ? 'campaign' : state.mode, Number(mp));
        state.screen = 'PLAYING';
        renderModal();
        return;
      }

      const st = e.target.closest('[data-np-set]')?.getAttribute('data-np-set');
      if (st === 'sfx') { save.settings.sfx = !save.settings.sfx; el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇'; persistSave(save); renderModal(); }
      else if (st === 'music') { save.settings.music = !save.settings.music; if (save.settings.music) audio.startBgm(); else audio.stopBgm(); persistSave(save); renderModal(); }
    });

    function loop(ts) {
      if (state.destroyed) return;
      if (!state.lastTs) state.lastTs = ts;
      const dt = Math.min(0.05, (ts - state.lastTs) / 1000);
      state.lastTs = ts;
      updateGame(dt);
      renderGame();
      state.rafId = requestAnimationFrame(loop);
    }

    resetGame('campaign', 0);
    renderModal();
    state.rafId = requestAnimationFrame(loop);

    return {
      start: () => { resetGame(state.mode, state.mapIdx); state.screen = 'PLAYING'; renderModal(); },
      pause: () => { if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; renderModal(); } },
      resume: () => { if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; renderModal(); } },
      restart: () => { resetGame(state.mode, state.mapIdx); state.screen = 'PLAYING'; renderModal(); },
      destroy: () => {
        state.destroyed = true;
        cancelAnimationFrame(state.rafId);
        audio.stopBgm();
        container.innerHTML = '';
      }
    };
  }

  global.createNeonPopDefenseGame = createNeonPopDefenseGame;
})(window);
