(function (global) {
  'use strict';

  function createNeonFruitSlashGame(container, options = {}) {
    const DATA = global.NEON_FRUIT_DATA;
    const SAVE = global.NEON_FRUIT_SAVE;
    const AUDIO = global.NEON_FRUIT_AUDIO;
    const PHYSICS = global.NEON_FRUIT_PHYSICS;
    const SLICER = global.NEON_FRUIT_SLICER;
    const PARTICLES = global.NEON_FRUIT_PARTICLES;

    const save = SAVE.loadSave();
    const audio = AUDIO.createAudio(save);
    const slicer = SLICER.createSlicer();
    const particles = PARTICLES.createParticleSystem();

    container.innerHTML = `
      <div class="nfs-header">
        <div class="nfs-brand">NEON FRUIT SLASH</div>
        <div class="nfs-hud">
          <span class="nfs-stat">SCORE <strong data-nfs="score">0</strong></span>
          <span class="nfs-stat">BEST <strong data-nfs="best">0</strong></span>
          <span class="nfs-stat" data-nfs-wrap="lives">LIVES <strong data-nfs="lives">3</strong></span>
          <span class="nfs-stat" data-nfs-wrap="timer">TIME <strong data-nfs="timer">--</strong></span>
          <span class="nfs-stat" data-nfs-wrap="mult">MULT <strong data-nfs="mult">1x</strong></span>
        </div>
        <div class="nfs-controls">
          <button type="button" class="nfs-icon-btn" data-nfs-btn="mute" title="Toggle Sound">${save.settings.muted ? '🔇' : '🔊'}</button>
          <button type="button" class="nfs-icon-btn" data-nfs-btn="pause" title="Pause">⏸</button>
          <button type="button" class="nfs-icon-btn" data-nfs-btn="exit" title="Exit">✕</button>
        </div>
      </div>
      <div class="nfs-stage">
        <canvas class="nfs-canvas"></canvas>
        <div class="nfs-overlay">
          <div class="nfs-modal"></div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('.nfs-canvas');
    const ctx = canvas.getContext('2d');
    const overlay = container.querySelector('.nfs-overlay');
    const modal = container.querySelector('.nfs-modal');
    const elScore = container.querySelector('[data-nfs="score"]');
    const elBest = container.querySelector('[data-nfs="best"]');
    const elLives = container.querySelector('[data-nfs="lives"]');
    const elTimer = container.querySelector('[data-nfs="timer"]');
    const elMult = container.querySelector('[data-nfs="mult"]');
    const btnMute = container.querySelector('[data-nfs-btn="mute"]');

    const state = {
      screen: 'MENU', // MENU | PLAYING | PAUSED | GAMEOVER | SHOP | ACHIEVEMENTS
      mode: DATA.GAME_MODES.find((m) => m.id === (options.mode || 'classic')) || DATA.GAME_MODES[0],
      score: 0,
      lives: 3,
      timeLeft: 0,
      elapsed: 0,
      spawnTimer: 0.4,
      energyTimer: 0,
      multiplier: 1,
      runSliced: 0,
      runMaxCombo: 0,
      entities: [],
      halves: [],
      width: 800,
      height: 540,
      rafId: 0,
      lastTs: 0,
      destroyed: false
    };

    function resize() {
      const rect = canvas.parentElement.getBoundingClientRect();
      state.width = Math.max(320, Math.floor(rect.width || 800));
      state.height = Math.max(300, Math.floor(rect.height || 540));
      canvas.width = state.width;
      canvas.height = state.height;
    }

    function updateHud() {
      elScore.textContent = state.score;
      elBest.textContent = save.bestScores[state.mode.id] || 0;
      elLives.textContent = state.mode.lives > 0 ? '❤'.repeat(Math.max(0, state.lives)) || '0' : '∞';
      elTimer.textContent = state.mode.duration > 0 ? `${Math.ceil(Math.max(0, state.timeLeft))}s` : `${Math.floor(state.elapsed)}s`;
      elMult.textContent = `${state.multiplier}x`;
    }

    function checkAchievements() {
      for (const a of DATA.ACHIEVEMENTS) {
        if (!save.achievements.includes(a.id) && a.check(save)) {
          save.achievements.push(a.id);
          particles.addPopup(state.width * 0.5, 90, `🏆 ${a.name}!`, '#facc15');
        }
      }
    }

    function startRun(modeObj) {
      if (modeObj) state.mode = modeObj;
      state.score = 0;
      state.lives = state.mode.lives;
      state.timeLeft = state.mode.duration;
      state.elapsed = 0;
      state.spawnTimer = 0.25;
      state.energyTimer = 0;
      state.multiplier = 1;
      state.runSliced = 0;
      state.runMaxCombo = 0;
      state.entities = [];
      state.halves = [];
      state.screen = 'PLAYING';
      overlay.classList.add('hidden');
      updateHud();
      if (options.onScoreChange) options.onScoreChange(0);
    }

    function endRun(reason) {
      if (state.screen === 'GAMEOVER') return;
      state.screen = 'GAMEOVER';
      audio.gameOver();
      if (state.score > (save.bestScores[state.mode.id] || 0)) {
        save.bestScores[state.mode.id] = state.score;
      }
      if (state.runMaxCombo > save.highestCombo) {
        save.highestCombo = state.runMaxCombo;
      }
      checkAchievements();
      SAVE.persistSave(save);
      renderModal(reason);
      if (options.onGameOver) {
        options.onGameOver({
          mode: state.mode.id,
          score: state.score,
          best: save.bestScores[state.mode.id],
          sliced: state.runSliced,
          maxCombo: state.runMaxCombo,
          reason
        });
      }
    }

    function handleSliceSegment(seg) {
      if (!seg || state.screen !== 'PLAYING') return;
      const isCrit = seg.speed > 38;

      for (let i = state.entities.length - 1; i >= 0; i--) {
        const ent = state.entities[i];
        if (ent.slicedByGesture === seg.gestureId || ent.hitCooldown > 0) continue;
        if (!SLICER.segmentCircleHit(seg.x1, seg.y1, seg.x2, seg.y2, ent.x, ent.y, ent.radius + 6)) continue;

        ent.slicedByGesture = seg.gestureId;

        if (ent.isBomb) {
          state.entities.splice(i, 1);
          particles.addJuice(ent.x, ent.y, '#ff3355', 28);
          particles.addShake(20);
          particles.addPopup(ent.x, ent.y, '💥 BOOM!', '#ff3355');
          audio.bomb();
          if (options.onBombHit) options.onBombHit();
          if (state.mode.id === 'arcade') {
            state.score = Math.max(0, state.score - 20);
            updateHud();
          } else {
            state.lives = 0;
            updateHud();
            endRun('Bomb hit!');
            return;
          }
          continue;
        }

        // Frozen fruit takes multiple hits
        if (ent.hp > 1) {
          ent.hp -= 1;
          ent.hitCooldown = 0.22;
          ent.slicedByGesture = null; // allow another gesture or after cooldown
          particles.addJuice(ent.x, ent.y, '#e0f2fe', 10);
          particles.addPopup(ent.x, ent.y, '❄ CRACK!', '#7dd3fc');
          audio.freeze();
          continue;
        }

        // Valid fruit slice
        state.entities.splice(i, 1);
        state.halves.push(...PHYSICS.splitFruit(ent, seg.angle));
        particles.addJuice(ent.x, ent.y, ent.color, 18);
        particles.addSlashFlash(ent.x, ent.y, seg.angle, isCrit ? '#facc15' : '#ffffff');

        const combo = slicer.recordHit(ent.x, ent.y);
        if (combo > state.runMaxCombo) state.runMaxCombo = combo;

        let pts = ent.points * state.multiplier;
        if (isCrit) pts += 15;
        if (combo >= 3) pts += combo * 10;

        if (ent.special === 'energy') {
          state.energyTimer = 7;
          state.multiplier = 2;
          audio.special();
          particles.addPopup(ent.x, ent.y - 22, '⚡ 2X ENERGY!', '#00f3ff');
        } else if (ent.special === 'rainbow' || ent.special === 'golden') {
          audio.special();
          particles.addShake(8);
        } else {
          audio.slice(isCrit);
        }

        state.score += pts;
        state.runSliced += 1;
        save.totalSliced += 1;
        save.daily.sliced += 1;
        if (!save.daily.completed && save.daily.sliced >= save.daily.target) {
          save.daily.completed = true;
          particles.addPopup(state.width * 0.5, 130, '🎯 DAILY CHALLENGE COMPLETE!', '#22c55e');
        }

        const label = isCrit ? `+${pts} CRIT!` : `+${pts}`;
        particles.addPopup(ent.x, ent.y, label, isCrit ? '#facc15' : ent.color);
        if (combo >= 3) {
          particles.addPopup(ent.x, ent.y - 26, `${combo}x COMBO!`, '#ff2a85');
          audio.combo(combo);
          if (options.onCombo) options.onCombo(combo);
        }

        if (options.onFruitSliced) options.onFruitSliced(ent);
        if (options.onScoreChange) options.onScoreChange(state.score);
        checkAchievements();
        updateHud();
      }
    }

    function update(dt) {
      slicer.update(dt);
      particles.update(dt);

      if (state.screen !== 'PLAYING') return;

      state.elapsed += dt;
      if (state.energyTimer > 0) {
        state.energyTimer -= dt;
        if (state.energyTimer <= 0) {
          state.multiplier = 1;
          updateHud();
        }
      }

      if (state.mode.duration > 0) {
        state.timeLeft -= dt;
        if (state.timeLeft <= 0) {
          state.timeLeft = 0;
          updateHud();
          const wonChallenge = state.mode.id !== 'challenge' || state.score >= (state.mode.targetScore || 500);
          endRun(wonChallenge ? 'Time Up!' : `Need ${state.mode.targetScore} pts!`);
          return;
        }
      }

      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        state.entities.push(...PHYSICS.spawnWave(state.width, state.height, state.mode, state.elapsed, DATA));
        const baseInterval = state.mode.id === 'survival' ? Math.max(0.65, 1.6 - state.elapsed * 0.015) : 1.45;
        state.spawnTimer = baseInterval + Math.random() * 0.5;
      }

      for (let i = state.entities.length - 1; i >= 0; i--) {
        const e = state.entities[i];
        PHYSICS.updateEntity(e, dt);
        if (e.y > state.height + 90 && e.vy > 0) {
          state.entities.splice(i, 1);
          if (!e.isBomb && state.mode.lives > 0 && e.enteredScreen) {
            state.lives -= 1;
            particles.addShake(8);
            updateHud();
            if (state.lives <= 0) {
              endRun('Missed too many fruits!');
              return;
            }
          }
        }
      }

      for (let i = state.halves.length - 1; i >= 0; i--) {
        const h = state.halves[i];
        PHYSICS.updateEntity(h, dt);
        h.alpha -= dt * 0.65;
        if (h.y > state.height + 100 || h.alpha <= 0) {
          state.halves.splice(i, 1);
        }
      }

      updateHud();
    }

    function render(ts) {
      const theme = DATA.THEMES.find((t) => t.id === save.selectedTheme) || DATA.THEMES[0];
      const blade = DATA.BLADES.find((b) => b.id === save.selectedBlade) || DATA.BLADES[0];
      const shake = particles.getShakeOffset();

      ctx.save();
      ctx.translate(shake.x, shake.y);

      const grad = ctx.createLinearGradient(0, 0, 0, state.height);
      grad.addColorStop(0, theme.bgTop);
      grad.addColorStop(1, theme.bgBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, state.width, state.height);

      // Subtle neon grid
      ctx.strokeStyle = theme.grid;
      ctx.lineWidth = 1;
      for (let x = 0; x < state.width; x += 48) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, state.height); ctx.stroke();
      }
      for (let y = 0; y < state.height; y += 48) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(state.width, y); ctx.stroke();
      }

      const timeSec = ts * 0.001;
      for (const h of state.halves) PHYSICS.drawHalf(ctx, h);
      for (const e of state.entities) PHYSICS.drawEntity(ctx, e, timeSec);
      particles.render(ctx);
      slicer.drawTrail(ctx, blade);

      ctx.restore();
    }

    function renderModal(reason) {
      overlay.classList.remove('hidden');

      if (state.screen === 'MENU') {
        modal.innerHTML = `
          <div class="nfs-pill">Daily: ${Math.min(save.daily.sliced, save.daily.target)}/${save.daily.target} Sliced ${save.daily.completed ? '✓' : ''}</div>
          <h1 class="nfs-title">NEON FRUIT SLASH</h1>
          <p class="nfs-sub">Drag or swipe to slice glowing fruits. Avoid Cyber Bombs!</p>
          <div class="nfs-grid">
            ${DATA.GAME_MODES.map((m) => `
              <button type="button" class="nfs-card ${state.mode.id === m.id ? 'selected' : ''}" data-nfs-mode="${m.id}">
                <div class="nfs-card-title">${m.name}</div>
                <div class="nfs-card-desc">${m.desc}</div>
              </button>
            `).join('')}
          </div>
          <div class="nfs-btn-row">
            <button type="button" class="nfs-btn primary" data-nfs-act="start">▶ SLASH NOW</button>
            <button type="button" class="nfs-btn" data-nfs-act="shop">Blades & Themes</button>
            <button type="button" class="nfs-btn" data-nfs-act="achievements">Achievements (${save.achievements.length}/${DATA.ACHIEVEMENTS.length})</button>
          </div>
        `;
      } else if (state.screen === 'PAUSED') {
        modal.innerHTML = `
          <h2 class="nfs-title">PAUSED</h2>
          <p class="nfs-sub">Mode: ${state.mode.name} • Score: ${state.score}</p>
          <div class="nfs-btn-row">
            <button type="button" class="nfs-btn primary" data-nfs-act="resume">Resume</button>
            <button type="button" class="nfs-btn" data-nfs-act="restart">Restart</button>
            <button type="button" class="nfs-btn" data-nfs-act="menu">Main Menu</button>
          </div>
        `;
      } else if (state.screen === 'GAMEOVER') {
        modal.innerHTML = `
          <h2 class="nfs-title">RUN OVER</h2>
          <p class="nfs-sub">${reason || 'Great slicing!'} • Score: <strong>${state.score}</strong> • Best: <strong>${save.bestScores[state.mode.id] || 0}</strong></p>
          <p class="nfs-sub">Fruits Sliced: ${state.runSliced} • Max Combo: ${state.runMaxCombo}x • Total Sliced: ${save.totalSliced}</p>
          <div class="nfs-btn-row">
            <button type="button" class="nfs-btn primary" data-nfs-act="restart">Play Again</button>
            <button type="button" class="nfs-btn" data-nfs-act="menu">Main Menu</button>
          </div>
        `;
      } else if (state.screen === 'SHOP') {
        modal.innerHTML = `
          <h2 class="nfs-title">BLADES & THEMES</h2>
          <p class="nfs-sub">Total Fruits Sliced: ${save.totalSliced} (unlocks blades)</p>
          <div class="nfs-grid">
            ${DATA.BLADES.map((b) => {
              const unlocked = save.unlockedBlades.includes(b.id) || save.totalSliced >= b.cost;
              if (unlocked && !save.unlockedBlades.includes(b.id)) save.unlockedBlades.push(b.id);
              const sel = save.selectedBlade === b.id;
              return `
                <button type="button" class="nfs-card ${sel ? 'selected' : ''}" data-nfs-blade="${b.id}">
                  <div class="nfs-card-title" style="color:${b.color}">${b.name}</div>
                  <div class="nfs-card-desc">${sel ? 'EQUIPPED' : unlocked ? 'Tap to Equip' : `Slice ${b.cost} fruits`}</div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="nfs-grid">
            ${DATA.THEMES.map((t) => `
              <button type="button" class="nfs-card ${save.selectedTheme === t.id ? 'selected' : ''}" data-nfs-theme="${t.id}">
                <div class="nfs-card-title">${t.name}</div>
                <div class="nfs-card-desc">${save.selectedTheme === t.id ? 'ACTIVE' : 'Select Theme'}</div>
              </button>
            `).join('')}
          </div>
          <div class="nfs-btn-row">
            <button type="button" class="nfs-btn primary" data-nfs-act="menu">Back</button>
          </div>
        `;
      } else if (state.screen === 'ACHIEVEMENTS') {
        modal.innerHTML = `
          <h2 class="nfs-title">ACHIEVEMENTS</h2>
          <div class="nfs-grid">
            ${DATA.ACHIEVEMENTS.map((a) => {
              const done = save.achievements.includes(a.id);
              return `
                <div class="nfs-card ${done ? 'selected' : ''}">
                  <div class="nfs-card-title">${done ? '🏆 ' : '🔒 '}${a.name}</div>
                  <div class="nfs-card-desc">${a.desc}</div>
                </div>
              `;
            }).join('')}
          </div>
          <div class="nfs-btn-row">
            <button type="button" class="nfs-btn primary" data-nfs-act="menu">Back</button>
          </div>
        `;
      }
    }

    function getCanvasPos(clientX, clientY) {
      const r = canvas.getBoundingClientRect();
      return { x: clientX - r.left, y: clientY - r.top };
    }

    function onMouseDown(e) {
      if (e.button !== 0 || state.screen !== 'PLAYING') return;
      const p = getCanvasPos(e.clientX, e.clientY);
      slicer.start(p.x, p.y);
      audio.slash();
    }

    function onMouseMove(e) {
      if (!slicer.state.isDown || state.screen !== 'PLAYING') return;
      const p = getCanvasPos(e.clientX, e.clientY);
      handleSliceSegment(slicer.move(p.x, p.y));
    }

    function onMouseUp() {
      slicer.end();
    }

    function onTouchStart(e) {
      if (state.screen !== 'PLAYING') return;
      e.preventDefault();
      const t = e.touches[0];
      if (!t) return;
      const p = getCanvasPos(t.clientX, t.clientY);
      slicer.start(p.x, p.y);
      audio.slash();
    }

    function onTouchMove(e) {
      if (!slicer.state.isDown || state.screen !== 'PLAYING') return;
      e.preventDefault();
      const t = e.touches[0];
      if (!t) return;
      const p = getCanvasPos(t.clientX, t.clientY);
      handleSliceSegment(slicer.move(p.x, p.y));
    }

    function onTouchEnd(e) {
      if (state.screen === 'PLAYING') e.preventDefault();
      slicer.end();
    }

    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: false });
    window.addEventListener('resize', resize);

    container.addEventListener('click', (e) => {
      const hBtn = e.target.closest('[data-nfs-btn]')?.getAttribute('data-nfs-btn');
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

      const mId = e.target.closest('[data-nfs-mode]')?.getAttribute('data-nfs-mode');
      if (mId) {
        const found = DATA.GAME_MODES.find((m) => m.id === mId);
        if (found) { state.mode = found; audio.click(); renderModal(); updateHud(); }
        return;
      }

      const bId = e.target.closest('[data-nfs-blade]')?.getAttribute('data-nfs-blade');
      if (bId) {
        const b = DATA.BLADES.find((x) => x.id === bId);
        if (b && (save.unlockedBlades.includes(b.id) || save.totalSliced >= b.cost)) {
          save.selectedBlade = b.id;
          SAVE.persistSave(save);
          audio.click();
          renderModal();
        }
        return;
      }

      const tId = e.target.closest('[data-nfs-theme]')?.getAttribute('data-nfs-theme');
      if (tId) {
        save.selectedTheme = tId;
        SAVE.persistSave(save);
        audio.click();
        renderModal();
        return;
      }

      const act = e.target.closest('[data-nfs-act]')?.getAttribute('data-nfs-act');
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
      render(ts);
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
        canvas.removeEventListener('mousedown', onMouseDown);
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        canvas.removeEventListener('touchstart', onTouchStart);
        canvas.removeEventListener('touchmove', onTouchMove);
        canvas.removeEventListener('touchend', onTouchEnd);
        window.removeEventListener('resize', resize);
        container.innerHTML = '';
      }
    };
  }

  global.createNeonFruitSlashGame = createNeonFruitSlashGame;
})(window);
