(function (global) {
  'use strict';

  const VIEW_W = 1040;
  const VIEW_H = 560;
  const ANCHOR_X = 185;
  const ANCHOR_Y = 390;
  const MAX_PULL = 115;

  function createNeonSlingshotGame(container, options = {}) {
    if (!container) throw new Error('Container element is required');
    const WORLDS = global.NEON_SLINGSHOT_WORLDS || [];
    const MATERIALS = global.NEON_SLINGSHOT_MATERIALS || {};
    const LEVELS = global.NEON_SLINGSHOT_LEVELS || [];
    const CHARS = global.NEON_SLINGSHOT_CHARS || [];
    const { loadSave, persistSave } = global.NeonSlingshotSave;
    const Sound = global.NeonSlingshotSound;
    const PhysicsWorld = global.NeonPhysicsWorld;

    const save = loadSave();
    if (typeof options.sound === 'boolean') save.settings.sfx = options.sound;
    if (typeof options.music === 'boolean') save.settings.music = options.music;
    const audio = new Sound(save.settings);

    const state = {
      screen: 'MENU', // MENU, LEVELS, CHARS, HELP, SETTINGS, PAUSED, VICTORY, DEFEAT, PLAYING
      mode: 'campaign', // campaign, endless, timetrial, boss, challenge
      levelIdx: Math.max(0, (options.startingLevel || 1) - 1),
      score: 0,
      timeLeft: 60,
      world: null,
      levelData: null,
      queue: [],
      activeProj: null,
      dragging: false,
      dragPos: { x: ANCHOR_X, y: ANCHOR_Y },
      abilityUsed: false,
      settleTimer: 0,
      shake: 0,
      particles: [],
      rafId: 0,
      lastTs: 0,
      destroyed: false
    };

    container.innerHTML = `
      <header class="neon-sling-header">
        <div class="neon-sling-brand">
          <button type="button" class="neon-sling-back-btn" data-nsl="back" title="Back to Arcade">
            <span>←</span><span class="neon-sling-btn-label">Arcade</span>
          </button>
          <div>
            <div class="neon-sling-logo">NEON SLINGSHOT</div>
            <div class="neon-sling-subtitle">PHYSICS BATTLE</div>
          </div>
        </div>
        <div class="neon-sling-actions">
          <button type="button" class="neon-sling-icon-btn" data-nsl="levels"><span>🗺</span><span class="neon-sling-btn-label">Levels</span></button>
          <button type="button" class="neon-sling-icon-btn" data-nsl="sound"><span data-nsl="soundIcon">${save.settings.sfx ? '🔊' : '🔇'}</span><span class="neon-sling-btn-label">Sound</span></button>
          <button type="button" class="neon-sling-icon-btn" data-nsl="pause"><span>⏸</span><span class="neon-sling-btn-label">Pause</span></button>
          <button type="button" class="neon-sling-icon-btn" data-nsl="restart"><span>↻</span><span class="neon-sling-btn-label">Restart</span></button>
          <button type="button" class="neon-sling-icon-btn" data-nsl="settings"><span>⚙</span><span class="neon-sling-btn-label">Settings</span></button>
        </div>
      </header>

      <div class="neon-sling-hud">
        <div class="neon-sling-stat"><span>Level</span><strong data-nsl="level">1 / 40</strong></div>
        <div class="neon-sling-stat"><span>Score</span><strong data-nsl="score">0</strong></div>
        <div class="neon-sling-stat"><span>Shots Left</span><strong data-nsl="shots">4</strong></div>
        <div class="neon-sling-stat"><span>Enemies</span><strong data-nsl="enemies">0</strong></div>
        <div class="neon-sling-stat"><span>Hero</span><strong data-nsl="hero">Spark</strong></div>
      </div>

      <main class="neon-sling-stage">
        <canvas class="neon-sling-canvas" width="${VIEW_W}" height="${VIEW_H}"></canvas>
        <button type="button" class="neon-sling-ability-btn" data-nsl="ability" disabled>⚡ Ability (Space)</button>
      </main>

      <div class="neon-sling-overlay" data-nsl="overlay">
        <div class="neon-sling-modal" data-nsl="modal"></div>
      </div>
    `;

    const el = {
      canvas: container.querySelector('.neon-sling-canvas'),
      level: container.querySelector('[data-nsl="level"]'),
      score: container.querySelector('[data-nsl="score"]'),
      shots: container.querySelector('[data-nsl="shots"]'),
      enemies: container.querySelector('[data-nsl="enemies"]'),
      hero: container.querySelector('[data-nsl="hero"]'),
      abilityBtn: container.querySelector('[data-nsl="ability"]'),
      overlay: container.querySelector('[data-nsl="overlay"]'),
      modal: container.querySelector('[data-nsl="modal"]'),
      soundIcon: container.querySelector('[data-nsl="soundIcon"]')
    };

    const ctx = el.canvas.getContext('2d');

    function spawnParticles(x, y, color, count = 12) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 70 + Math.random() * 180;
        state.particles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, color, life: 0.45 });
      }
      if (state.particles.length > 180) state.particles.splice(0, state.particles.length - 180);
    }

    function damageBody(b, dmg) {
      if (!b || b.dead || b.static) return;
      if (b.kind === 'enemy' && b.enemyType === 'shield' && dmg < 35) {
        dmg *= 0.45;
      }
      b.hp -= dmg;
      if (b.hp <= 0) {
        b.dead = true;
        if (b.kind === 'block') {
          const mat = MATERIALS[b.material] || MATERIALS.wood;
          state.score += mat.points;
          audio.play(b.material === 'glass' ? 'glass' : b.material === 'stone' ? 'stone' : b.material === 'metal' ? 'metal' : 'wood');
          spawnParticles(b.x, b.y, mat.color, 10);
          if (mat.explosive) {
            triggerExplosion(b.x, b.y, 130, 520, 95);
          }
        } else if (b.kind === 'enemy') {
          state.score += 500;
          audio.play('enemyDefeat');
          spawnParticles(b.x, b.y, '#ef4444', 18);
          if (typeof options.onEnemyDefeated === 'function') options.onEnemyDefeated(b);
          if (b.enemyType === 'explosive') {
            triggerExplosion(b.x, b.y, 140, 550, 100);
          }
        }
        if (typeof options.onScoreChange === 'function') options.onScoreChange(state.score);
      }
    }

    function triggerExplosion(x, y, radius, force, dmg) {
      audio.play('explosion');
      state.shake = 0.3;
      spawnParticles(x, y, '#f97316', 24);
      state.world.explode(x, y, radius, force, dmg, (body, d) => damageBody(body, d));
    }

    function loadLevel(idx, mode = state.mode) {
      state.mode = mode;
      state.levelIdx = idx % LEVELS.length;
      const lv = LEVELS[state.levelIdx];
      state.levelData = { ...lv, world: WORLDS[lv.worldIdx], bonusTargets: lv.bonusTargets.map((t) => ({ ...t, hit: false })) };
      state.world = new PhysicsWorld(lv.groundY);
      state.world.zones = lv.zones.map((z) => ({ ...z }));
      state.world.platforms = lv.platforms.map((p) => ({ ...p }));

      state.world.onImpact = (a, b, energy) => {
        const dmg = energy * 0.16;
        if (dmg < 10) return;
        const multA = a?.kind === 'projectile' ? (a.charDef.damageMult || 1) : 1;
        const multB = b?.kind === 'projectile' ? (b.charDef.damageMult || 1) : 1;
        if (a && a.kind !== 'projectile') damageBody(a, dmg * multB);
        if (b && b.kind !== 'projectile') damageBody(b, dmg * multA);
      };

      lv.blocks.forEach((bl) => {
        const mat = MATERIALS[bl.material] || MATERIALS.wood;
        state.world.addBody({
          kind: 'block',
          material: bl.material,
          shape: 'box',
          x: bl.x,
          y: bl.y,
          w: bl.w,
          h: bl.h,
          hp: mat.hp,
          maxHp: mat.hp,
          mass: mat.mass,
          friction: mat.friction
        });
      });

      lv.enemies.forEach((en) => {
        state.world.addBody({
          kind: 'enemy',
          enemyType: en.type,
          shape: 'circle',
          x: en.x,
          y: en.y,
          r: en.r,
          hp: en.hp,
          maxHp: en.hp,
          mass: en.type === 'boss' ? 2.8 : 1.0,
          flying: en.type === 'flying',
          vx: en.type === 'flying' ? 85 : 0,
          minX: en.x - 90,
          maxX: en.x + 90
        });
      });

      state.queue = mode === 'challenge' ? lv.projectiles.slice(0, 2) : [...lv.projectiles];
      state.score = 0;
      state.timeLeft = 75;
      state.activeProj = null;
      state.dragging = false;
      state.dragPos = { x: ANCHOR_X, y: ANCHOR_Y };
      state.abilityUsed = false;
      state.settleTimer = 0;
      state.particles = [];
      updateHud();
    }

    function updateHud() {
      if (!state.levelData || !state.world) return;
      const enemiesLeft = state.world.bodies.filter((b) => b.kind === 'enemy' && !b.dead).length;
      const curCharId = state.activeProj?.charDef?.id || state.queue[0] || 'spark';
      const curChar = CHARS.find((c) => c.id === curCharId) || CHARS[0];

      el.level.textContent = `${state.levelData.id} / ${LEVELS.length}`;
      el.score.textContent = String(state.score);
      el.shots.textContent = String(state.queue.length + (state.activeProj ? 1 : 0));
      el.enemies.textContent = String(enemiesLeft);
      el.hero.textContent = curChar.name;
      el.abilityBtn.disabled = !(state.activeProj && !state.abilityUsed && state.screen === 'PLAYING');
    }

    function activateAbility() {
      const p = state.activeProj;
      if (!p || p.dead || state.abilityUsed || state.screen !== 'PLAYING') return;
      state.abilityUsed = true;
      audio.play('ability');
      const id = p.charDef.id;

      if (id === 'spark') {
        p.vx *= 1.35;
        p.vy *= 0.8;
        spawnParticles(p.x, p.y, '#00f3ff', 14);
      } else if (id === 'thunder') {
        p.vx *= 1.9;
        p.vy *= 0.5;
        spawnParticles(p.x, p.y, '#facc15', 16);
      } else if (id === 'nova') {
        triggerExplosion(p.x, p.y, 155, 620, 120);
      } else if (id === 'frost') {
        spawnParticles(p.x, p.y, '#38bdf8', 22);
        state.world.bodies.forEach((b) => {
          if (b.kind !== 'projectile' && Math.hypot(b.x - p.x, b.y - p.y) < 180) {
            b.frozen = 5;
            b.hp *= 0.55;
            if (b.hp < 12) damageBody(b, 20);
          }
        });
      } else if (id === 'plasma') {
        for (const dy of [-95, 95]) {
          state.world.addBody({
            kind: 'projectile',
            charDef: p.charDef,
            shape: 'circle',
            x: p.x,
            y: p.y + dy * 0.15,
            r: 11,
            vx: p.vx * 1.05,
            vy: p.vy + dy,
            mass: 0.75
          });
        }
        spawnParticles(p.x, p.y, '#a855f7', 16);
      } else if (id === 'titan') {
        p.vx *= 0.35;
        p.vy = 760;
        spawnParticles(p.x, p.y, '#f97316', 18);
      }
      updateHud();
    }

    function launchProjectile(vx, vy) {
      const charId = state.queue.shift();
      const charDef = CHARS.find((c) => c.id === charId) || CHARS[0];
      audio.play('launch');
      state.abilityUsed = false;
      state.settleTimer = 0;

      state.activeProj = state.world.addBody({
        kind: 'projectile',
        charDef,
        shape: 'circle',
        x: state.dragPos.x,
        y: state.dragPos.y,
        r: charDef.radius,
        vx: vx * charDef.speedMult,
        vy: vy * charDef.speedMult,
        mass: charDef.mass,
        restitution: 0.42
      });
      if (typeof options.onProjectileLaunched === 'function') options.onProjectileLaunched(charDef);
      updateHud();
    }

    function updateGame(dt) {
      if (state.screen !== 'PLAYING' || !state.world) return;

      if (state.mode === 'timetrial') {
        state.timeLeft -= dt;
        if (state.timeLeft <= 0) {
          state.screen = 'DEFEAT';
          audio.play('fail');
          renderModal();
          return;
        }
      }

      state.world.step(dt);
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

      // Bonus targets check
      if (state.activeProj && !state.activeProj.dead) {
        state.levelData.bonusTargets.forEach((bt) => {
          if (!bt.hit && Math.hypot(state.activeProj.x - bt.x, state.activeProj.y - bt.y) < state.activeProj.r + bt.r) {
            bt.hit = true;
            state.score += 250;
            audio.play('ability');
            spawnParticles(bt.x, bt.y, '#facc15', 16);
          }
        });
      }

      // Particles
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) state.particles.splice(i, 1);
      }

      // Check win / next shot
      const enemiesLeft = state.world.bodies.filter((b) => b.kind === 'enemy' && !b.dead).length;
      if (enemiesLeft === 0) {
        state.score += 1000 + state.queue.length * 500;
        const lvId = state.levelData.id;
        const st = state.score >= 3200 ? 3 : state.score >= 2200 ? 2 : 1;
        save.stars[lvId] = Math.max(save.stars[lvId] || 0, st);
        save.bestScores[lvId] = Math.max(save.bestScores[lvId] || 0, state.score);
        if (!save.completedLevels.includes(lvId)) save.completedLevels.push(lvId);
        if (lvId + 1 > save.unlockedLevel && lvId < LEVELS.length) save.unlockedLevel = lvId + 1;
        persistSave(save);
        audio.play('victory');

        if (state.mode === 'endless') {
          loadLevel((state.levelIdx + 1) % LEVELS.length, 'endless');
          return;
        }

        state.screen = 'VICTORY';
        renderModal();
        if (typeof options.onLevelComplete === 'function') options.onLevelComplete(lvId, { score: state.score, stars: st });
        return;
      }

      if (state.activeProj) {
        state.settleTimer += dt;
        const speed = Math.hypot(state.activeProj.vx, state.activeProj.vy);
        const outOfBounds = state.activeProj.x > VIEW_W + 80 || state.activeProj.x < -80;
        if (outOfBounds || (speed < 22 && state.settleTimer > 1.2) || state.settleTimer > 7.5) {
          state.activeProj.dead = true;
          state.activeProj = null;
          if (state.queue.length === 0) {
            state.screen = 'DEFEAT';
            audio.play('fail');
            renderModal();
            if (typeof options.onGameOver === 'function') options.onGameOver({ score: state.score, level: state.levelData.id });
            return;
          }
        }
      }

      updateHud();
    }

    function renderGame() {
      ctx.clearRect(0, 0, VIEW_W, VIEW_H);
      const lv = state.levelData;
      if (!lv || !state.world) return;
      const w = lv.world;

      ctx.save();
      if (state.shake > 0) {
        ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
      }

      const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      grad.addColorStop(0, w.bgTop);
      grad.addColorStop(1, w.bgBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Zones
      state.world.zones.forEach((z) => {
        ctx.fillStyle = z.type === 'wind' ? 'rgba(56, 189, 248, 0.14)' : 'rgba(168, 85, 247, 0.14)';
        ctx.fillRect(z.x, z.y, z.w, z.h);
      });

      // Ground
      ctx.fillStyle = w.ground;
      ctx.fillRect(0, lv.groundY, VIEW_W, VIEW_H - lv.groundY);
      ctx.strokeStyle = w.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, lv.groundY);
      ctx.lineTo(VIEW_W, lv.groundY);
      ctx.stroke();

      // Moving platforms
      state.world.platforms.forEach((pl) => {
        ctx.fillStyle = pl.bouncy ? '#22c55e' : '#38bdf8';
        ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
      });

      // Bonus targets
      lv.bonusTargets.forEach((bt) => {
        if (bt.hit) return;
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(bt.x, bt.y, bt.r, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Slingshot fork
      ctx.strokeStyle = '#00f3ff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(ANCHOR_X, lv.groundY);
      ctx.lineTo(ANCHOR_X, ANCHOR_Y + 25);
      ctx.lineTo(ANCHOR_X - 18, ANCHOR_Y - 12);
      ctx.moveTo(ANCHOR_X, ANCHOR_Y + 25);
      ctx.lineTo(ANCHOR_X + 18, ANCHOR_Y - 12);
      ctx.stroke();

      // Waiting projectile in slingshot + trajectory dots
      if (!state.activeProj && state.queue.length > 0) {
        const curChar = CHARS.find((c) => c.id === state.queue[0]) || CHARS[0];
        const px = state.dragging ? state.dragPos.x : ANCHOR_X;
        const py = state.dragging ? state.dragPos.y : ANCHOR_Y;

        ctx.strokeStyle = '#ec4899';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ANCHOR_X - 16, ANCHOR_Y - 10);
        ctx.lineTo(px, py);
        ctx.lineTo(ANCHOR_X + 16, ANCHOR_Y - 10);
        ctx.stroke();

        if (state.dragging) {
          const vx = (ANCHOR_X - px) * 7.8 * curChar.speedMult;
          const vy = (ANCHOR_Y - py) * 7.8 * curChar.speedMult;
          ctx.fillStyle = 'rgba(250, 204, 21, 0.75)';
          for (let t = 0.08; t <= 0.72; t += 0.08) {
            const tx = px + vx * t;
            const ty = py + vy * t + 0.5 * 560 * t * t;
            ctx.beginPath();
            ctx.arc(tx, ty, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.fillStyle = curChar.color;
        ctx.beginPath();
        ctx.arc(px, py, curChar.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Physics bodies
      state.world.bodies.forEach((b) => {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);

        if (b.kind === 'block') {
          const mat = MATERIALS[b.material] || MATERIALS.wood;
          ctx.fillStyle = b.frozen > 0 ? '#7dd3fc' : mat.color;
          ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
          ctx.strokeStyle = 'rgba(255,255,255,0.3)';
          ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
        } else if (b.kind === 'enemy') {
          ctx.fillStyle = b.frozen > 0 ? '#38bdf8' : b.enemyType === 'boss' ? '#dc2626' : b.enemyType === 'shield' ? '#3b82f6' : '#ef4444';
          ctx.beginPath();
          ctx.arc(0, 0, b.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-6, -4, 4, 4);
          ctx.fillRect(2, -4, 4, 4);
          if (b.hp < b.maxHp) {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-b.r, -b.r - 9, b.r * 2, 5);
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(-b.r, -b.r - 9, (b.r * 2) * Math.max(0, b.hp / b.maxHp), 5);
          }
        } else if (b.kind === 'projectile') {
          ctx.fillStyle = b.charDef.color;
          ctx.beginPath();
          ctx.arc(0, 0, b.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      // Particles
      state.particles.forEach((pt) => {
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x, pt.y, 4, 4);
      });

      ctx.restore();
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
          <h1 class="neon-sling-modal-title">NEON SLINGSHOT</h1>
          <p class="neon-sling-modal-sub">Physics Battle • 4 Worlds • 40 Levels • 6 Energy Heroes</p>
          <div class="neon-sling-btn-row">
            <button type="button" class="neon-sling-btn primary" data-nsl-act="play">▶ PLAY LEVEL ${save.unlockedLevel}</button>
          </div>
          <div class="neon-sling-btn-row">
            <button type="button" class="neon-sling-btn" data-nsl-act="levels">Level Map (40)</button>
            <button type="button" class="neon-sling-btn" data-nsl-act="chars">Heroes (6)</button>
            <button type="button" class="neon-sling-btn" data-nsl-act="endless">Endless</button>
            <button type="button" class="neon-sling-btn" data-nsl-act="timetrial">Time Attack</button>
            <button type="button" class="neon-sling-btn" data-nsl-act="boss">Boss Rush</button>
            <button type="button" class="neon-sling-btn" data-nsl-act="help">How to Play</button>
          </div>
        `;
      } else if (state.screen === 'LEVELS') {
        m.innerHTML = `
          <h2 class="neon-sling-modal-title">CAMPAIGN LEVELS (40)</h2>
          <div class="neon-sling-grid">
            ${LEVELS.map((lv, idx) => {
              const unlocked = lv.id <= save.unlockedLevel;
              const st = save.stars[lv.id] || 0;
              return `
                <button type="button" class="neon-sling-card ${unlocked ? 'selected' : ''}" data-nsl-lv="${idx}" ${unlocked ? '' : 'disabled'}>
                  <strong>Lv ${lv.id}</strong>
                  <div style="font-size:10px;color:var(--nsl-muted)">${lv.isBoss ? 'BOSS' : WORLDS[lv.worldIdx].name}</div>
                  <div>${'★'.repeat(st)}${'☆'.repeat(3 - st)}</div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="neon-sling-btn-row">
            <button type="button" class="neon-sling-btn" data-nsl-act="menu">Back</button>
          </div>
        `;
      } else if (state.screen === 'CHARS') {
        m.innerHTML = `
          <h2 class="neon-sling-modal-title">6 ENERGY HEROES</h2>
          <div class="neon-sling-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));">
            ${CHARS.map((ch) => `
              <div class="neon-sling-card selected" style="text-align:left;">
                <strong style="color:${ch.color}">${ch.name} — ${ch.abilityName}</strong>
                <div style="font-size:11px;color:var(--nsl-muted)">${ch.desc}</div>
              </div>
            `).join('')}
          </div>
          <div class="neon-sling-btn-row">
            <button type="button" class="neon-sling-btn" data-nsl-act="menu">Back</button>
          </div>
        `;
      } else if (state.screen === 'HELP') {
        m.innerHTML = `
          <h2 class="neon-sling-modal-title">HOW TO PLAY</h2>
          <p class="neon-sling-modal-sub" style="text-align:left;line-height:1.5;">
            1. Drag backward from the slingshot to aim and set launch power.<br/>
            2. Release to launch your energy hero into the enemy fortress.<br/>
            3. Press <strong>Space</strong> or tap <strong>⚡ Ability</strong> mid-air to trigger unique hero powers.<br/>
            4. Defeat all enemy bots before running out of projectiles!
          </p>
          <div class="neon-sling-btn-row">
            <button type="button" class="neon-sling-btn" data-nsl-act="menu">Got It</button>
          </div>
        `;
      } else if (state.screen === 'SETTINGS') {
        m.innerHTML = `
          <h2 class="neon-sling-modal-title">SETTINGS</h2>
          <div class="neon-sling-btn-row">
            <button type="button" class="neon-sling-btn" data-nsl-set="sfx">SFX: ${save.settings.sfx ? 'ON' : 'OFF'}</button>
            <button type="button" class="neon-sling-btn" data-nsl-set="music">Music: ${save.settings.music ? 'ON' : 'OFF'}</button>
          </div>
          <div class="neon-sling-btn-row">
            <button type="button" class="neon-sling-btn" data-nsl-act="close">Done</button>
          </div>
        `;
      } else if (state.screen === 'PAUSED') {
        m.innerHTML = `
          <h2 class="neon-sling-modal-title">PAUSED</h2>
          <div class="neon-sling-btn-row">
            <button type="button" class="neon-sling-btn primary" data-nsl-act="close">▶ RESUME</button>
            <button type="button" class="neon-sling-btn" data-nsl-act="restart">↻ RESTART</button>
            <button type="button" class="neon-sling-btn" data-nsl-act="menu">Main Menu</button>
          </div>
        `;
      } else if (state.screen === 'VICTORY' || state.screen === 'DEFEAT') {
        const st = save.stars[state.levelData.id] || 0;
        m.innerHTML = `
          <h2 class="neon-sling-modal-title">${state.screen === 'VICTORY' ? 'FORTRESS CLEARED!' : 'OUT OF SHOTS!'}</h2>
          <p class="neon-sling-modal-sub">${state.screen === 'VICTORY' ? '★'.repeat(st) + ' • ' : ''}Score: ${state.score}</p>
          <div class="neon-sling-btn-row">
            ${state.screen === 'VICTORY' && state.levelIdx + 1 < LEVELS.length ? '<button type="button" class="neon-sling-btn primary" data-nsl-act="nextLv">▶ NEXT LEVEL</button>' : ''}
            <button type="button" class="neon-sling-btn" data-nsl-act="restart">↻ RETRY</button>
            <button type="button" class="neon-sling-btn" data-nsl-act="levels">Level Map</button>
          </div>
        `;
      }
    }

    function canvasPoint(clientX, clientY) {
      const rect = el.canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / Math.max(1, rect.width)) * VIEW_W,
        y: ((clientY - rect.top) / Math.max(1, rect.height)) * VIEW_H
      };
    }

    el.canvas.addEventListener('pointerdown', (e) => {
      if (state.screen !== 'PLAYING' || state.activeProj || state.queue.length === 0) return;
      const pt = canvasPoint(e.clientX, e.clientY);
      if (Math.hypot(pt.x - ANCHOR_X, pt.y - ANCHOR_Y) < 90) {
        state.dragging = true;
        state.dragPos = { x: pt.x, y: pt.y };
        audio.play('stretch');
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!state.dragging) return;
      const pt = canvasPoint(e.clientX, e.clientY);
      const dx = pt.x - ANCHOR_X;
      const dy = pt.y - ANCHOR_Y;
      const dist = Math.hypot(dx, dy);
      if (dist > MAX_PULL) {
        state.dragPos = { x: ANCHOR_X + (dx / dist) * MAX_PULL, y: ANCHOR_Y + (dy / dist) * MAX_PULL };
      } else {
        state.dragPos = pt;
      }
    });

    window.addEventListener('pointerup', () => {
      if (!state.dragging) return;
      state.dragging = false;
      const dx = ANCHOR_X - state.dragPos.x;
      const dy = ANCHOR_Y - state.dragPos.y;
      if (Math.hypot(dx, dy) > 18) {
        launchProjectile(dx * 7.8, dy * 7.8);
      } else {
        state.dragPos = { x: ANCHOR_X, y: ANCHOR_Y };
      }
    });

    container.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-nsl]');
      if (!btn) return;
      const a = btn.getAttribute('data-nsl');
      if (a === 'back') {
        if (typeof options.onExit === 'function') options.onExit();
        else window.location.href = '../../index.html';
      } else if (a === 'levels') { state.screen = 'LEVELS'; renderModal(); }
      else if (a === 'sound') {
        save.settings.sfx = !save.settings.sfx;
        el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇';
        if (!save.settings.sfx) audio.stopBgm();
        persistSave(save);
      } else if (a === 'pause') { state.screen = 'PAUSED'; audio.stopBgm(); renderModal(); }
      else if (a === 'restart') { loadLevel(state.levelIdx, state.mode); state.screen = 'PLAYING'; renderModal(); }
      else if (a === 'settings') { state.screen = 'SETTINGS'; renderModal(); }
      else if (a === 'ability') { activateAbility(); }
    });

    el.modal.addEventListener('click', (e) => {
      const act = e.target.closest('[data-nsl-act]')?.getAttribute('data-nsl-act');
      if (act) {
        audio.play('click');
        if (act === 'play') { loadLevel(save.unlockedLevel - 1, 'campaign'); state.screen = 'PLAYING'; renderModal(); }
        else if (act === 'endless') { loadLevel(0, 'endless'); state.screen = 'PLAYING'; renderModal(); }
        else if (act === 'timetrial') { loadLevel(0, 'timetrial'); state.screen = 'PLAYING'; renderModal(); }
        else if (act === 'boss') { loadLevel(9, 'boss'); state.screen = 'PLAYING'; renderModal(); }
        else if (act === 'levels') { state.screen = 'LEVELS'; renderModal(); }
        else if (act === 'chars') { state.screen = 'CHARS'; renderModal(); }
        else if (act === 'help') { state.screen = 'HELP'; renderModal(); }
        else if (act === 'menu') { state.screen = 'MENU'; renderModal(); }
        else if (act === 'restart') { loadLevel(state.levelIdx, state.mode); state.screen = 'PLAYING'; renderModal(); }
        else if (act === 'nextLv') { loadLevel(state.levelIdx + 1, state.mode); state.screen = 'PLAYING'; renderModal(); }
        else if (act === 'close') { state.screen = state.world ? 'PLAYING' : 'MENU'; renderModal(); }
        return;
      }

      const lv = e.target.closest('[data-nsl-lv]')?.getAttribute('data-nsl-lv');
      if (lv !== undefined && lv !== null) {
        loadLevel(Number(lv), 'campaign');
        state.screen = 'PLAYING';
        renderModal();
        return;
      }

      const st = e.target.closest('[data-nsl-set]')?.getAttribute('data-nsl-set');
      if (st === 'sfx') { save.settings.sfx = !save.settings.sfx; el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇'; persistSave(save); renderModal(); }
      else if (st === 'music') { save.settings.music = !save.settings.music; if (save.settings.music) audio.startBgm(); else audio.stopBgm(); persistSave(save); renderModal(); }
    });

    function onKeyDown(e) {
      if (e.key === ' ') { e.preventDefault(); activateAbility(); }
      else if (e.key === 'Escape') {
        if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; renderModal(); }
        else if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; renderModal(); }
      }
    }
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

    loadLevel(state.levelIdx, 'campaign');
    renderModal();
    state.rafId = requestAnimationFrame(loop);

    return {
      start: () => { loadLevel(state.levelIdx, state.mode); state.screen = 'PLAYING'; renderModal(); },
      pause: () => { if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; renderModal(); } },
      resume: () => { if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; renderModal(); } },
      restart: () => { loadLevel(state.levelIdx, state.mode); state.screen = 'PLAYING'; renderModal(); },
      destroy: () => {
        state.destroyed = true;
        cancelAnimationFrame(state.rafId);
        audio.stopBgm();
        window.removeEventListener('keydown', onKeyDown);
        container.innerHTML = '';
      }
    };
  }

  global.createNeonSlingshotGame = createNeonSlingshotGame;
})(window);
