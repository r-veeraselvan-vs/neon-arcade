(function (global) {
  'use strict';

  function createNeonKnifeMasterGame(container, options = {}) {
    const DATA = global.NEON_KNIFE_DATA;
    const SAVE = global.NEON_KNIFE_SAVE;
    const AUDIO = global.NEON_KNIFE_AUDIO;
    const ROTATION = global.NEON_KNIFE_ROTATION;
    const COLLISION = global.NEON_KNIFE_COLLISION;
    const STAGES = global.NEON_KNIFE_STAGES;
    const EFFECTS = global.NEON_KNIFE_EFFECTS;

    const save = SAVE.loadSave();
    const audio = AUDIO.createAudio(save);
    const effects = EFFECTS.createEffects();

    container.innerHTML = `
      <div class="nkm-header">
        <div class="nkm-brand">NEON KNIFE MASTER</div>
        <div class="nkm-hud">
          <span>STAGE <strong data-nkm="stage">1</strong></span>
          <span>SCORE <strong data-nkm="score">0</strong></span>
          <span>BEST <strong data-nkm="best">0</strong></span>
          <span>COMBO <strong data-nkm="combo">0x</strong></span>
          <span>COINS <strong data-nkm="coins">${save.coins}</strong></span>
        </div>
        <div class="nkm-controls">
          <button type="button" class="nkm-icon-btn" data-nkm-btn="mute" title="Toggle Sound">${save.settings.muted ? '🔇' : '🔊'}</button>
          <button type="button" class="nkm-icon-btn" data-nkm-btn="pause" title="Pause">⏸</button>
          <button type="button" class="nkm-icon-btn" data-nkm-btn="exit" title="Exit">✕</button>
        </div>
      </div>
      <div class="nkm-stage-wrap">
        <canvas class="nkm-canvas"></canvas>
        <div class="nkm-overlay">
          <div class="nkm-modal"></div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('.nkm-canvas');
    const ctx = canvas.getContext('2d');
    const overlay = container.querySelector('.nkm-overlay');
    const modal = container.querySelector('.nkm-modal');
    const elStage = container.querySelector('[data-nkm="stage"]');
    const elScore = container.querySelector('[data-nkm="score"]');
    const elBest = container.querySelector('[data-nkm="best"]');
    const elCombo = container.querySelector('[data-nkm="combo"]');
    const elCoins = container.querySelector('[data-nkm="coins"]');
    const btnMute = container.querySelector('[data-nkm-btn="mute"]');

    const state = {
      screen: 'MENU', // MENU | PLAYING | PAUSED | GAMEOVER | SHOP | ACHIEVEMENTS
      stageNum: 1,
      stageCfg: null,
      rot: { angle: 0, ringAngle: 0, t: 0, baseSpeed: 1.5, pattern: 'cw', hasRing: false, currentSpeed: 1.5 },
      score: 0,
      combo: 0,
      bladesLeft: 6,
      embedded: [],
      hazards: [],
      coins: [],
      activeBlade: null,
      throwCooldown: 0,
      targetPulse: 0,
      stageBannerTimer: 0,
      width: 800,
      height: 560,
      rafId: 0,
      lastTs: 0,
      destroyed: false
    };

    function resize() {
      const rect = canvas.parentElement.getBoundingClientRect();
      state.width = Math.max(320, Math.floor(rect.width || 800));
      state.height = Math.max(340, Math.floor(rect.height || 560));
      canvas.width = state.width;
      canvas.height = state.height;
    }

    function updateHud() {
      elStage.textContent = state.stageCfg?.isBoss ? `${state.stageNum} (BOSS)` : state.stageNum;
      elScore.textContent = state.score;
      elBest.textContent = save.bestScore;
      elCombo.textContent = `${state.combo}x`;
      elCoins.textContent = save.coins;
    }

    function checkAchievements() {
      for (const a of DATA.ACHIEVEMENTS) {
        if (!save.achievements.includes(a.id) && a.check(save)) {
          save.achievements.push(a.id);
          effects.addPopup(state.width * 0.5, 80, `🏆 ${a.name}!`, '#facc15');
        }
      }
    }

    function loadStage(num) {
      state.stageNum = num;
      const cfg = STAGES.createStage(num, DATA);
      state.stageCfg = cfg;
      state.bladesLeft = cfg.bladesRequired;
      state.activeBlade = null;
      state.throwCooldown = 0.15;
      state.stageBannerTimer = 1.4;
      state.rot = {
        angle: 0,
        ringAngle: 0,
        t: 0,
        baseSpeed: cfg.baseSpeed,
        pattern: cfg.pattern,
        hasRing: cfg.hasRing,
        ringSpeed: -cfg.baseSpeed * 0.72,
        currentSpeed: cfg.baseSpeed
      };
      state.embedded = cfg.preEmbedded.map((ang) => ({ localAngle: ang, isPreset: true }));
      state.hazards = [...cfg.hazards];
      state.coins = cfg.coins.map((ang) => ({ localAngle: ang, collected: false }));
      if (num > save.highestStage) save.highestStage = num;
      updateHud();
    }

    function startRun() {
      state.score = 0;
      state.combo = 0;
      loadStage(1);
      state.screen = 'PLAYING';
      overlay.classList.add('hidden');
      if (options.onScoreChange) options.onScoreChange(0);
    }

    function getTargetCenter() {
      const cx = state.width * 0.5 + (state.stageCfg?.moving ? Math.sin(state.rot.t * 1.35) * Math.min(85, state.width * 0.16) : 0);
      const cy = Math.max(125, state.height * 0.34);
      return { cx, cy };
    }

    function throwBlade() {
      if (state.screen !== 'PLAYING' || state.activeBlade || state.bladesLeft <= 0 || state.throwCooldown > 0) return;
      const startX = state.width * 0.5;
      const startY = state.height - 76;
      state.activeBlade = { x: startX, y: startY, vy: -1800, deflected: false, vx: 0, vr: 0 };
      state.bladesLeft -= 1;
      state.throwCooldown = 0.12;
      audio.launch();
      if (options.onBladeThrown) options.onBladeThrown({ stage: state.stageNum, remaining: state.bladesLeft });
    }

    function endGame(reason) {
      if (state.screen === 'GAMEOVER') return;
      state.screen = 'GAMEOVER';
      audio.fail();
      if (state.score > save.bestScore) save.bestScore = state.score;
      checkAchievements();
      SAVE.persistSave(save);
      renderModal(reason);
      if (options.onGameOver) {
        options.onGameOver({
          score: state.score,
          best: save.bestScore,
          stage: state.stageNum,
          reason
        });
      }
    }

    function handleBladeImpact() {
      const cfg = state.stageCfg;
      const { cx, cy } = getTargetCenter();
      const worldHitAngle = Math.PI / 2; // bottom of target

      // Check outer ring if present
      if (cfg.hasRing && COLLISION.checkOuterRingBlocked(worldHitAngle, state.rot.ringAngle, cfg.ringGaps)) {
        state.activeBlade.deflected = true;
        state.activeBlade.vy = 420;
        state.activeBlade.vx = (Math.random() - 0.5) * 420;
        state.activeBlade.vr = 12;
        effects.addSparks(cx, cy + cfg.target.radius + 22, '#ff2a85', 16);
        effects.addShake(14);
        state.combo = 0;
        endGame('Hit the armored outer ring!');
        return;
      }

      // Check hazard arcs
      if (COLLISION.checkHazardCollision(worldHitAngle, state.rot.angle, state.hazards, 0.24)) {
        effects.addSparks(cx, cy + cfg.target.radius, '#ef4444', 20);
        effects.addShake(16);
        endGame('Struck a hazard core!');
        return;
      }

      // Check existing embedded blades
      const bladeHit = COLLISION.checkBladeCollision(worldHitAngle, state.rot.angle, state.embedded, 0.21);
      if (bladeHit.hit) {
        state.activeBlade.deflected = true;
        state.activeBlade.vy = 480;
        state.activeBlade.vx = (Math.random() > 0.5 ? 1 : -1) * 280;
        state.activeBlade.vr = 14;
        effects.addSparks(cx, cy + cfg.target.radius, '#facc15', 18);
        effects.addShake(15);
        endGame('Blade collided with another blade!');
        return;
      }

      // Check rim coins
      for (const c of state.coins) {
        if (!c.collected && COLLISION.angularDiff(bladeHit.localAngle, c.localAngle) < 0.28) {
          c.collected = true;
          save.coins += 10;
          effects.addPopup(cx, cy + cfg.target.radius + 10, '+10 COINS', '#facc15');
        }
      }

      // Successful embed!
      state.embedded.push({ localAngle: bladeHit.localAngle, isPreset: false });
      state.activeBlade = null;
      state.targetPulse = 1;
      state.combo += 1;
      save.totalHits += 1;
      save.daily.hits += 1;
      if (!save.daily.completed && save.daily.hits >= save.daily.target) {
        save.daily.completed = true;
        save.coins += 50;
        effects.addPopup(state.width * 0.5, 110, '🎯 DAILY COMPLETE +50 COINS!', '#22c55e');
      }

      const pts = 100 + Math.min(state.combo - 1, 8) * 25;
      state.score += pts;
      effects.addSparks(cx, cy + cfg.target.radius, cfg.target.rim, 14);
      effects.addPopup(cx, cy + cfg.target.radius + 18, state.combo >= 3 ? `+${pts} (${state.combo}x)` : `+${pts}`, '#00f3ff');
      effects.addShake(cfg.isBoss ? 7 : 4);

      if (cfg.isBoss) {
        audio.bossHit();
        if (cfg.phases.length > 1 && state.bladesLeft <= Math.ceil(cfg.bladesRequired * 0.5)) {
          state.rot.pattern = cfg.phases[1];
        }
      } else {
        audio.impact(state.combo);
      }
      if (state.combo >= 3) audio.combo(state.combo);
      if (options.onScoreChange) options.onScoreChange(state.score);

      checkAchievements();
      updateHud();

      if (state.bladesLeft <= 0) {
        const bonus = cfg.isBoss ? cfg.target.reward : 200 + state.stageNum * 30;
        state.score += bonus;
        save.coins += cfg.isBoss ? 35 : 10;
        if (cfg.isBoss) {
          audio.bossDefeat();
          effects.addSparks(cx, cy, '#ff2a85', 36);
          effects.addPopup(cx, cy, `BOSS DEFEATED +${bonus}!`, '#facc15');
          if (options.onBossDefeated) options.onBossDefeated(cfg.target);
        } else {
          audio.stageComplete();
          effects.addPopup(cx, cy, `STAGE CLEAR +${bonus}!`, '#22c55e');
        }
        if (options.onStageComplete) options.onStageComplete(state.stageNum);
        if (options.onScoreChange) options.onScoreChange(state.score);
        SAVE.persistSave(save);
        loadStage(state.stageNum + 1);
      }
    }

    function update(dt) {
      effects.update(dt);
      if (state.targetPulse > 0) state.targetPulse = Math.max(0, state.targetPulse - dt * 6);
      if (state.throwCooldown > 0) state.throwCooldown = Math.max(0, state.throwCooldown - dt);
      if (state.stageBannerTimer > 0) state.stageBannerTimer = Math.max(0, state.stageBannerTimer - dt);

      if (state.screen !== 'PLAYING' || !state.stageCfg) return;

      ROTATION.updateRotation(state.rot, dt);

      if (state.activeBlade) {
        const b = state.activeBlade;
        if (b.deflected) {
          b.vy += 1400 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.y > state.height + 100) state.activeBlade = null;
        } else {
          b.y += b.vy * dt;
          const { cy } = getTargetCenter();
          if (b.y <= cy + state.stageCfg.target.radius + 6) {
            handleBladeImpact();
          }
        }
      }
    }

    function drawBladeShape(x, y, angle, skin, scale) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale || 1, scale || 1);
      ctx.shadowBlur = 14;
      ctx.shadowColor = skin.color;

      // Blade tip
      ctx.fillStyle = skin.color;
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(7, -6);
      ctx.lineTo(4, 14);
      ctx.lineTo(-4, 14);
      ctx.lineTo(-7, -6);
      ctx.closePath();
      ctx.fill();

      // Inner edge
      ctx.fillStyle = skin.accent;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(3, -5);
      ctx.lineTo(0, 10);
      ctx.lineTo(-3, -5);
      ctx.closePath();
      ctx.fill();

      // Hilt
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-6, 13, 12, 4);
      ctx.fillStyle = skin.color;
      ctx.fillRect(-2.5, 17, 5, 11);
      ctx.restore();
    }

    function render() {
      const skin = DATA.BLADE_SKINS.find((s) => s.id === save.selectedBlade) || DATA.BLADE_SKINS[0];
      const sh = effects.getShake();

      ctx.save();
      ctx.translate(sh.x, sh.y);

      const bg = ctx.createLinearGradient(0, 0, 0, state.height);
      bg.addColorStop(0, '#050818');
      bg.addColorStop(1, '#101638');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, state.width, state.height);

      if (state.stageCfg) {
        const cfg = state.stageCfg;
        const { cx, cy } = getTargetCenter();
        const r = cfg.target.radius + state.targetPulse * 5;

        // Embedded blades behind target
        for (const emb of state.embedded) {
          const worldA = state.rot.angle + emb.localAngle;
          const bx = cx + Math.cos(worldA) * (r + 18);
          const by = cy + Math.sin(worldA) * (r + 18);
          drawBladeShape(bx, by, worldA - Math.PI / 2, emb.isPreset ? { color: '#94a3b8', accent: '#e2e8f0' } : skin, 0.9);
        }

        // Rim coins
        for (const c of state.coins) {
          if (c.collected) continue;
          const ca = state.rot.angle + c.localAngle;
          const rx = cx + Math.cos(ca) * (r + 16);
          const ry = cy + Math.sin(ca) * (r + 16);
          ctx.fillStyle = '#facc15';
          ctx.shadowBlur = 12;
          ctx.shadowColor = '#facc15';
          ctx.beginPath();
          ctx.arc(rx, ry, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        // Outer ring if multiring
        if (cfg.hasRing) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(state.rot.ringAngle);
          ctx.strokeStyle = '#ff2a85';
          ctx.lineWidth = 8;
          ctx.shadowBlur = 14;
          ctx.shadowColor = '#ff2a85';
          // Draw solid arcs between gaps
          for (let i = 0; i < cfg.ringGaps.length; i++) {
            const g1 = cfg.ringGaps[i];
            const g2 = cfg.ringGaps[(i + 1) % cfg.ringGaps.length];
            const start = g1.center + g1.halfWidth;
            let end = g2.center - g2.halfWidth;
            if (end <= start) end += Math.PI * 2;
            ctx.beginPath();
            ctx.arc(0, 0, r + 24, start, end);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Target body
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(state.rot.angle);
        ctx.shadowBlur = 24;
        ctx.shadowColor = cfg.target.rim;
        ctx.fillStyle = cfg.target.core;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = cfg.target.rim;
        ctx.stroke();

        // Inner pattern & cracks
        ctx.fillStyle = cfg.target.color;
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // Hazard arcs
        for (const hz of state.hazards) {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.arc(0, 0, r, hz - 0.22, hz + 0.22);
          ctx.stroke();
        }
        ctx.restore();

        // Active flying blade
        if (state.activeBlade) {
          drawBladeShape(state.activeBlade.x, state.activeBlade.y, state.activeBlade.deflected ? state.rot.t * 14 : 0, skin, 1);
        } else if (state.bladesLeft > 0) {
          drawBladeShape(state.width * 0.5, state.height - 76, 0, skin, 1);
        }

        // Remaining blade queue indicator (left side)
        for (let i = 0; i < state.bladesLeft; i++) {
          const qy = state.height - 36 - i * 18;
          ctx.fillStyle = skin.color;
          ctx.fillRect(22, qy, 26, 6);
        }

        // Target name & hit progress
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 14px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${cfg.target.name} • ${state.bladesLeft} LEFT`, state.width * 0.5, 34);
      }

      effects.render(ctx);
      ctx.restore();
    }

    function renderModal(reason) {
      overlay.classList.remove('hidden');
      if (state.screen === 'MENU') {
        modal.innerHTML = `
          <div class="nkm-pill">Daily: ${Math.min(save.daily.hits, save.daily.target)}/${save.daily.target} Hits ${save.daily.completed ? '✓' : ''}</div>
          <h1 class="nkm-title">NEON KNIFE MASTER</h1>
          <p class="nkm-sub">Tap or click to throw energy blades. Never hit an embedded blade or red hazard!</p>
          <p class="nkm-sub">Best Score: <strong>${save.bestScore}</strong> • Highest Stage: <strong>${save.highestStage}</strong> • Coins: <strong>${save.coins}</strong></p>
          <div class="nkm-btn-row">
            <button type="button" class="nkm-btn primary" data-nkm-act="start">▶ START THROWING</button>
            <button type="button" class="nkm-btn" data-nkm-act="shop">Blades (${save.unlockedBlades.length}/${DATA.BLADE_SKINS.length})</button>
            <button type="button" class="nkm-btn" data-nkm-act="achievements">Achievements (${save.achievements.length}/${DATA.ACHIEVEMENTS.length})</button>
          </div>
        `;
      } else if (state.screen === 'PAUSED') {
        modal.innerHTML = `
          <h2 class="nkm-title">PAUSED</h2>
          <p class="nkm-sub">Stage ${state.stageNum} • Score ${state.score}</p>
          <div class="nkm-btn-row">
            <button type="button" class="nkm-btn primary" data-nkm-act="resume">Resume</button>
            <button type="button" class="nkm-btn" data-nkm-act="restart">Restart</button>
            <button type="button" class="nkm-btn" data-nkm-act="menu">Menu</button>
          </div>
        `;
      } else if (state.screen === 'GAMEOVER') {
        modal.innerHTML = `
          <h2 class="nkm-title">BLADE DEFLECTED</h2>
          <p class="nkm-sub">${reason || 'Try again!'} • Stage ${state.stageNum}</p>
          <p class="nkm-sub">Score: <strong>${state.score}</strong> • Best: <strong>${save.bestScore}</strong></p>
          <div class="nkm-btn-row">
            <button type="button" class="nkm-btn primary" data-nkm-act="restart">Retry</button>
            <button type="button" class="nkm-btn" data-nkm-act="menu">Menu</button>
          </div>
        `;
      } else if (state.screen === 'SHOP') {
        modal.innerHTML = `
          <h2 class="nkm-title">BLADE ARMORY (🪙 ${save.coins})</h2>
          <div class="nkm-grid">
            ${DATA.BLADE_SKINS.map((b) => {
              const owned = save.unlockedBlades.includes(b.id);
              const sel = save.selectedBlade === b.id;
              return `
                <button type="button" class="nkm-card ${sel ? 'selected' : ''}" data-nkm-blade="${b.id}">
                  <div style="font-family:Orbitron,sans-serif;font-size:0.84rem;color:${b.color}">${b.name}</div>
                  <div style="font-size:0.75rem;color:var(--nkm-muted)">${sel ? 'EQUIPPED' : owned ? 'OWNED' : `🪙 ${b.cost}`}</div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="nkm-btn-row"><button type="button" class="nkm-btn primary" data-nkm-act="menu">Back</button></div>
        `;
      } else if (state.screen === 'ACHIEVEMENTS') {
        modal.innerHTML = `
          <h2 class="nkm-title">ACHIEVEMENTS</h2>
          <div class="nkm-grid">
            ${DATA.ACHIEVEMENTS.map((a) => {
              const done = save.achievements.includes(a.id);
              return `
                <div class="nkm-card ${done ? 'selected' : ''}">
                  <div style="font-family:Orbitron,sans-serif;font-size:0.82rem">${done ? '🏆 ' : '🔒 '}${a.name}</div>
                  <div style="font-size:0.75rem;color:var(--nkm-muted)">${a.desc}</div>
                </div>
              `;
            }).join('')}
          </div>
          <div class="nkm-btn-row"><button type="button" class="nkm-btn primary" data-nkm-act="menu">Back</button></div>
        `;
      }
    }

    function onCanvasPointerDown(e) {
      if (state.screen !== 'PLAYING') return;
      if (e.cancelable) e.preventDefault();
      throwBlade();
    }

    function onKeyDown(e) {
      if (e.code === 'Space' && state.screen === 'PLAYING') {
        e.preventDefault();
        throwBlade();
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; renderModal(); }
        else if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; overlay.classList.add('hidden'); }
      }
    }

    canvas.addEventListener('pointerdown', onCanvasPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', resize);

    container.addEventListener('click', (e) => {
      const hBtn = e.target.closest('[data-nkm-btn]')?.getAttribute('data-nkm-btn');
      if (hBtn === 'mute') {
        save.settings.muted = !save.settings.muted;
        btnMute.textContent = save.settings.muted ? '🔇' : '🔊';
        SAVE.persistSave(save);
        return;
      }
      if (hBtn === 'pause') {
        if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; renderModal(); }
        else if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; overlay.classList.add('hidden'); }
        return;
      }
      if (hBtn === 'exit') {
        if (options.onExit) options.onExit();
        return;
      }

      const bId = e.target.closest('[data-nkm-blade]')?.getAttribute('data-nkm-blade');
      if (bId) {
        const b = DATA.BLADE_SKINS.find((x) => x.id === bId);
        if (b) {
          if (save.unlockedBlades.includes(b.id)) {
            save.selectedBlade = b.id;
          } else if (save.coins >= b.cost) {
            save.coins -= b.cost;
            save.unlockedBlades.push(b.id);
            save.selectedBlade = b.id;
          }
          SAVE.persistSave(save);
          audio.click();
          updateHud();
          renderModal();
        }
        return;
      }

      const act = e.target.closest('[data-nkm-act]')?.getAttribute('data-nkm-act');
      if (!act) return;
      audio.click();
      if (act === 'start' || act === 'restart') startRun();
      else if (act === 'resume') { state.screen = 'PLAYING'; overlay.classList.add('hidden'); }
      else if (act === 'menu') { state.screen = 'MENU'; renderModal(); }
      else if (act === 'shop') { state.screen = 'SHOP'; renderModal(); }
      else if (act === 'achievements') { state.screen = 'ACHIEVEMENTS'; renderModal(); }
    });

    function loop(ts) {
      if (state.destroyed) return;
      if (!state.lastTs) state.lastTs = ts;
      const dt = Math.min(0.05, (ts - state.lastTs) / 1000);
      state.lastTs = ts;
      update(dt);
      render();
      state.rafId = requestAnimationFrame(loop);
    }

    resize();
    updateHud();
    renderModal();
    state.rafId = requestAnimationFrame(loop);

    return {
      start: () => startRun(),
      pause: () => { if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; renderModal(); } },
      resume: () => { if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; overlay.classList.add('hidden'); } },
      restart: () => startRun(),
      destroy: () => {
        state.destroyed = true;
        cancelAnimationFrame(state.rafId);
        canvas.removeEventListener('pointerdown', onCanvasPointerDown);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('resize', resize);
        container.innerHTML = '';
      }
    };
  }

  global.createNeonKnifeMasterGame = createNeonKnifeMasterGame;
})(window);
