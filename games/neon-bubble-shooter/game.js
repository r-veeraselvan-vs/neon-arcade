(function (global) {
  'use strict';

  function createNeonBubbleShooterGame(container, options = {}) {
    const DEF = global.NEON_BUBBLE_DEF;
    const GRID = global.NEON_BUBBLE_GRID;
    const COLLISION = global.NEON_BUBBLE_COLLISION;
    const MATCHING = global.NEON_BUBBLE_MATCHING;
    const LEVELS_API = global.NEON_BUBBLE_LEVELS;
    const SCORING = global.NEON_BUBBLE_SCORING;
    const STORAGE = global.NEON_BUBBLE_STORAGE;
    const EFFECTS = global.NEON_BUBBLE_EFFECTS;
    const AUDIO = global.NEON_BUBBLE_AUDIO;
    const CONTROLS = global.NEON_BUBBLE_CONTROLS;

    const LEVELS = LEVELS_API.buildLevels(DEF, GRID);
    const save = STORAGE.loadSave();
    const audio = AUDIO.createAudio(save);
    const effects = EFFECTS.createEffects();

    const BOARD_W = GRID.COLS * GRID.RADIUS * 2; // 440
    const BOARD_H = 620;
    const LAUNCHER_X = BOARD_W * 0.5;
    const LAUNCHER_Y = BOARD_H - 46;
    const DANGER_Y = LAUNCHER_Y - 44;

    container.innerHTML = `
      <div class="nbs-header">
        <div class="nbs-brand">NEON BUBBLE SHOOTER</div>
        <div class="nbs-hud">
          <span>LVL <strong data-nbs="level">1</strong></span>
          <span>SCORE <strong data-nbs="score">0</strong></span>
          <span>BEST <strong data-nbs="best">0</strong></span>
          <span>SHOTS <strong data-nbs="shots">40</strong></span>
          <span>TIME <strong data-nbs="time">--</strong></span>
        </div>
        <div class="nbs-actions">
          <button type="button" class="nbs-icon-btn" data-nbs-btn="swap" title="Swap Bubble (S)">⇄</button>
          <button type="button" class="nbs-icon-btn" data-nbs-btn="mute" title="Toggle Sound">${save.settings.muted ? '🔇' : '🔊'}</button>
          <button type="button" class="nbs-icon-btn" data-nbs-btn="music" title="Toggle Music">${save.settings.music ? '🎵' : '🎶'}</button>
          <button type="button" class="nbs-icon-btn" data-nbs-btn="pause" title="Pause">⏸</button>
          <button type="button" class="nbs-icon-btn" data-nbs-btn="exit" title="Exit">✕</button>
        </div>
      </div>
      <div class="nbs-stage-wrap">
        <canvas class="nbs-canvas" width="${BOARD_W}" height="${BOARD_H}"></canvas>
        <div class="nbs-overlay">
          <div class="nbs-modal"></div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('.nbs-canvas');
    const ctx = canvas.getContext('2d');
    const overlay = container.querySelector('.nbs-overlay');
    const modal = container.querySelector('.nbs-modal');

    const elLevel = container.querySelector('[data-nbs="level"]');
    const elScore = container.querySelector('[data-nbs="score"]');
    const elBest = container.querySelector('[data-nbs="best"]');
    const elShots = container.querySelector('[data-nbs="shots"]');
    const elTime = container.querySelector('[data-nbs="time"]');
    const btnMute = container.querySelector('[data-nbs-btn="mute"]');
    const btnMusic = container.querySelector('[data-nbs-btn="music"]');

    const state = {
      screen: 'MENU', // MENU | LEVELS | PLAYING | PAUSED | VICTORY | GAMEOVER
      mode: LEVELS_API.GAME_MODES.find((m) => m.id === (options.mode || 'classic')) || LEVELS_API.GAME_MODES[0],
      levelIdx: Math.max(0, Math.min(99, (options.level || save.unlockedLevel || 1) - 1)),
      grid: GRID.createGrid(),
      aimAngle: -Math.PI / 2,
      currentBubble: null,
      nextBubble: null,
      secondBubble: null,
      projectile: null,
      score: 0,
      shotsLeft: 40,
      timeLeft: 0,
      chain: 0,
      endlessPushTimer: 0,
      rafId: 0,
      lastTs: 0,
      destroyed: false
    };

    function pickNextBubble(level) {
      const active = GRID.getActiveColors(state.grid);
      const pool = active.length > 0 ? active : level.palette;
      const color = pool[Math.floor(Math.random() * pool.length)];
      const roll = Math.random();
      if (level.id >= 6 && roll > 0.92) {
        const specials = [DEF.SPECIALS.RAINBOW, DEF.SPECIALS.BOMB, DEF.SPECIALS.LIGHTNING, DEF.SPECIALS.WILD];
        return DEF.createBubble(color, specials[Math.floor(Math.random() * specials.length)]);
      }
      return DEF.createBubble(color, null);
    }

    function updateHud() {
      const lvl = LEVELS[state.levelIdx];
      elLevel.textContent = state.mode.id === 'endless' ? 'ENDLESS' : `${lvl.id}`;
      elScore.textContent = state.score;
      elBest.textContent = save.bestScores[state.mode.id] || 0;
      elShots.textContent = state.mode.id === 'endless' ? '∞' : state.shotsLeft;
      elTime.textContent = state.mode.id === 'timed' ? `${Math.ceil(Math.max(0, state.timeLeft))}s` : '--';
    }

    function loadLevel(idx) {
      state.levelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
      const lvl = LEVELS[state.levelIdx];
      state.grid = GRID.createGrid();
      for (const cell of lvl.cells) {
        if (cell.r < GRID.ROWS && cell.c < GRID.maxColsForRow(cell.r)) {
          state.grid[cell.r][cell.c] = DEF.createBubble(cell.color, cell.special);
        }
      }
      state.projectile = null;
      state.chain = 0;
      state.endlessPushTimer = 14;
      state.shotsLeft = state.mode.id === 'precision' ? Math.max(12, Math.floor(lvl.shots * 0.65)) : lvl.shots;
      state.timeLeft = state.mode.id === 'timed' ? 90 : 0;
      state.currentBubble = pickNextBubble(lvl);
      state.nextBubble = pickNextBubble(lvl);
      state.secondBubble = pickNextBubble(lvl);
      updateHud();
      if (options.onLevelChange) options.onLevelChange(lvl.id);
    }

    function startRun(levelIdx) {
      state.score = 0;
      loadLevel(levelIdx !== undefined ? levelIdx : state.levelIdx);
      state.screen = 'PLAYING';
      overlay.classList.add('hidden');
      audio.startMusic();
      if (options.onScoreChange) options.onScoreChange(0);
    }

    function pushEndlessRow() {
      const lvl = LEVELS[state.levelIdx];
      for (let r = GRID.ROWS - 1; r >= 1; r--) {
        for (let c = 0; c < GRID.maxColsForRow(r); c++) {
          state.grid[r][c] = c < GRID.maxColsForRow(r - 1) ? state.grid[r - 1][c] : null;
        }
      }
      for (let c = 0; c < GRID.maxColsForRow(0); c++) {
        const col = lvl.palette[Math.floor(Math.random() * lvl.palette.length)];
        state.grid[0][c] = DEF.createBubble(col, null);
      }
      checkOverflow();
    }

    function checkOverflow() {
      for (let r = 0; r < GRID.ROWS; r++) {
        for (let c = 0; c < GRID.maxColsForRow(r); c++) {
          if (state.grid[r][c]) {
            const pos = GRID.cellToWorld(r, c, 0, 0);
            if (pos.y + GRID.RADIUS >= DANGER_Y) {
              endGame(false, 'Bubbles crossed the danger line!');
              return true;
            }
          }
        }
      }
      return false;
    }

    function endGame(victory, reason) {
      if (state.screen === 'GAMEOVER' || state.screen === 'VICTORY') return;
      const lvl = LEVELS[state.levelIdx];
      if (victory) {
        const shotBonus = state.mode.id === 'endless' ? 0 : state.shotsLeft * 25;
        state.score += shotBonus;
        const stars = SCORING.calculateStars(state.score, lvl);
        save.levelStars[lvl.id] = Math.max(save.levelStars[lvl.id] || 0, stars);
        if (lvl.id + 1 > save.unlockedLevel && lvl.id < 100) {
          save.unlockedLevel = lvl.id + 1;
        }
        if (state.score > (save.bestScores[state.mode.id] || 0)) {
          save.bestScores[state.mode.id] = state.score;
        }
        STORAGE.persistSave(save);
        state.screen = 'VICTORY';
        audio.levelComplete();
        renderModal(reason, stars, shotBonus);
        if (options.onLevelComplete) options.onLevelComplete({ level: lvl.id, score: state.score, stars });
      } else {
        if (state.score > (save.bestScores[state.mode.id] || 0)) {
          save.bestScores[state.mode.id] = state.score;
        }
        STORAGE.persistSave(save);
        state.screen = 'GAMEOVER';
        audio.gameOver();
        renderModal(reason, 0, 0);
        if (options.onGameOver) options.onGameOver({ level: lvl.id, score: state.score, reason });
      }
      updateHud();
    }

    function shoot() {
      if (state.screen !== 'PLAYING' || state.projectile || !state.currentBubble) return;
      if (state.mode.id !== 'endless' && state.shotsLeft <= 0) return;

      const speed = 920;
      const b = state.currentBubble;
      if (b.special === DEF.SPECIALS.WILD) {
        const palette = LEVELS[state.levelIdx].palette;
        b.color = palette[Math.floor(Math.random() * palette.length)];
      }
      state.projectile = {
        x: LAUNCHER_X,
        y: LAUNCHER_Y,
        vx: Math.cos(state.aimAngle) * speed,
        vy: Math.sin(state.aimAngle) * speed,
        bubble: b
      };

      if (state.mode.id !== 'endless') state.shotsLeft -= 1;
      const lvl = LEVELS[state.levelIdx];
      state.currentBubble = state.nextBubble;
      state.nextBubble = state.secondBubble;
      state.secondBubble = pickNextBubble(lvl);
      audio.launch();
      updateHud();
    }

    function swapBubbles() {
      if (state.screen !== 'PLAYING' || state.projectile || !state.currentBubble || !state.nextBubble) return;
      const tmp = state.currentBubble;
      state.currentBubble = state.nextBubble;
      state.nextBubble = tmp;
      audio.click();
    }

    function aimAt(x, y) {
      const dx = x - LAUNCHER_X;
      const dy = y - LAUNCHER_Y;
      let ang = Math.atan2(dy, dx);
      if (ang > -0.18) ang = -0.18;
      if (ang < -Math.PI + 0.18) ang = -Math.PI + 0.18;
      state.aimAngle = ang;
    }

    function attachProjectile() {
      const p = state.projectile;
      state.projectile = null;
      const cell = GRID.findBestAttachCell(state.grid, p.x, p.y, 0, 0);
      if (!cell) {
        endGame(false, 'Grid full!');
        return;
      }
      state.grid[cell.r][cell.c] = p.bubble;
      audio.collide();

      const res = MATCHING.resolveShotAttachment(state.grid, GRID, DEF, cell.r, cell.c, p.bubble);
      if (res.popped.length > 0 || res.floating.length > 0) {
        state.chain += 1;
        if (state.chain > save.highestChain) save.highestChain = state.chain;
        const pts = SCORING.calculateMatchScore(res, state.chain, DEF);
        state.score += pts;
        save.totalPopped += res.popped.length + res.floating.length;

        for (const item of res.popped) {
          const w = GRID.cellToWorld(item.r, item.c, 0, 0);
          effects.addPop(w.x, w.y, DEF.getColorDef(item.bubble.color).hex, 10);
        }
        for (const fl of res.floating) {
          const w = GRID.cellToWorld(fl.r, fl.c, 0, 0);
          effects.addFallingBubble(w.x, w.y, fl.bubble);
        }
        effects.addPopup(cell.x, cell.y, state.chain > 1 ? `+${pts} (${state.chain}x)` : `+${pts}`, '#00f3ff');
        if (res.specialTriggered) {
          audio.special();
          effects.addShake(12);
        } else {
          audio.pop(res.popped.length);
          if (state.chain > 1) audio.chain(state.chain);
        }
        if (options.onScoreChange) options.onScoreChange(state.score);
      } else {
        state.chain = 0;
      }

      updateHud();

      const remaining = GRID.countBubbles(state.grid);
      if (remaining === 0) {
        if (state.mode.id === 'endless') {
          loadLevel((state.levelIdx + 1) % LEVELS.length);
        } else {
          endGame(true, 'Sector Cleared!');
        }
        return;
      }

      if (checkOverflow()) return;

      if (state.mode.id !== 'endless' && state.shotsLeft <= 0) {
        endGame(false, 'Out of shots!');
      }
    }

    function update(dt) {
      effects.update(dt, BOARD_H);
      if (state.screen !== 'PLAYING') return;

      if (state.mode.id === 'timed') {
        state.timeLeft -= dt;
        if (state.timeLeft <= 0) {
          state.timeLeft = 0;
          updateHud();
          endGame(false, 'Time expired!');
          return;
        }
      }

      if (state.mode.id === 'endless') {
        state.endlessPushTimer -= dt;
        if (state.endlessPushTimer <= 0) {
          state.endlessPushTimer = 14;
          pushEndlessRow();
        }
      }

      if (state.projectile) {
        const subSteps = 2;
        const subDt = dt / subSteps;
        for (let s = 0; s < subSteps; s++) {
          if (!state.projectile) break;
          COLLISION.stepProjectile(state.projectile, subDt, BOARD_W, GRID.RADIUS);
          const col = COLLISION.checkProjectileCollision(state.projectile, state.grid, GRID, BOARD_W, 0, 0);
          if (col.hit) {
            attachProjectile();
            break;
          }
        }
      }
      updateHud();
    }

    function render(ts) {
      const sh = effects.getShake();
      const timeSec = ts * 0.001;
      ctx.save();
      ctx.translate(sh.x, sh.y);

      const bg = ctx.createLinearGradient(0, 0, 0, BOARD_H);
      bg.addColorStop(0, '#050819');
      bg.addColorStop(1, '#101638');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, BOARD_W, BOARD_H);

      // Danger line
      ctx.strokeStyle = 'rgba(255, 42, 133, 0.45)';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, DANGER_Y);
      ctx.lineTo(BOARD_W, DANGER_Y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Grid bubbles
      for (let r = 0; r < GRID.ROWS; r++) {
        for (let c = 0; c < GRID.maxColsForRow(r); c++) {
          const b = state.grid[r][c];
          if (!b) continue;
          const pos = GRID.cellToWorld(r, c, 0, 0);
          DEF.drawBubble(ctx, pos.x, pos.y, GRID.RADIUS, b, timeSec);
        }
      }

      // Aim trajectory
      if (state.screen === 'PLAYING' && !state.projectile) {
        const pts = COLLISION.traceTrajectory(LAUNCHER_X, LAUNCHER_Y, state.aimAngle, state.grid, GRID, BOARD_W, 0, 0, 85);
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 243, 255, 0.55)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
        ctx.restore();
      }

      // Launcher & previews
      ctx.save();
      ctx.translate(LAUNCHER_X, LAUNCHER_Y);
      ctx.rotate(state.aimAngle + Math.PI / 2);
      ctx.strokeStyle = '#00f3ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -34);
      ctx.stroke();
      ctx.restore();

      if (state.currentBubble && !state.projectile) {
        DEF.drawBubble(ctx, LAUNCHER_X, LAUNCHER_Y, GRID.RADIUS, state.currentBubble, timeSec);
      }
      if (state.nextBubble) {
        DEF.drawBubble(ctx, LAUNCHER_X - 74, LAUNCHER_Y + 6, 14, state.nextBubble, timeSec);
      }
      if (state.secondBubble) {
        DEF.drawBubble(ctx, LAUNCHER_X - 110, LAUNCHER_Y + 8, 11, state.secondBubble, timeSec);
      }

      if (state.projectile) {
        DEF.drawBubble(ctx, state.projectile.x, state.projectile.y, GRID.RADIUS, state.projectile.bubble, timeSec);
      }

      effects.render(ctx, DEF, GRID.RADIUS, timeSec);
      ctx.restore();
    }

    function renderModal(reason, stars, shotBonus) {
      overlay.classList.remove('hidden');
      const lvl = LEVELS[state.levelIdx];

      if (state.screen === 'MENU') {
        modal.innerHTML = `
          <h1 class="nbs-title">NEON BUBBLE SHOOTER</h1>
          <p class="nbs-sub">Aim, bounce off walls, match 3+ neon bubbles, and drop floating clusters!</p>
          <div class="nbs-grid">
            ${LEVELS_API.GAME_MODES.map((m) => `
              <button type="button" class="nbs-card ${state.mode.id === m.id ? 'selected' : ''}" data-nbs-mode="${m.id}">
                <div class="nbs-card-title">${m.name}</div>
                <div class="nbs-card-desc">${m.desc}</div>
              </button>
            `).join('')}
          </div>
          <div class="nbs-btn-row">
            <button type="button" class="nbs-btn primary" data-nbs-act="start">▶ PLAY LEVEL ${lvl.id}</button>
            <button type="button" class="nbs-btn" data-nbs-act="levels">100 Levels (${save.unlockedLevel}/100)</button>
          </div>
        `;
      } else if (state.screen === 'LEVELS') {
        modal.innerHTML = `
          <h2 class="nbs-title">SELECT SECTOR (1–100)</h2>
          <div class="nbs-level-grid">
            ${LEVELS.map((l, idx) => {
              const unlocked = l.id <= save.unlockedLevel;
              const st = save.levelStars[l.id] || 0;
              return `
                <button type="button" class="nbs-lvl-btn ${unlocked ? '' : 'locked'} ${idx === state.levelIdx ? 'selected' : ''}" data-nbs-lvl="${idx}" ${unlocked ? '' : 'disabled'}>
                  <div>${l.id}</div>
                  <div style="font-size:10px;color:#facc15">${unlocked ? '★'.repeat(st) + '☆'.repeat(3 - st) : '🔒'}</div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="nbs-btn-row"><button type="button" class="nbs-btn primary" data-nbs-act="menu">Back</button></div>
        `;
      } else if (state.screen === 'PAUSED') {
        modal.innerHTML = `
          <h2 class="nbs-title">PAUSED</h2>
          <p class="nbs-sub">Level ${lvl.id} • Score: ${state.score}</p>
          <div class="nbs-btn-row">
            <button type="button" class="nbs-btn primary" data-nbs-act="resume">Resume</button>
            <button type="button" class="nbs-btn" data-nbs-act="restart">Restart</button>
            <button type="button" class="nbs-btn" data-nbs-act="menu">Menu</button>
          </div>
        `;
      } else if (state.screen === 'VICTORY') {
        modal.innerHTML = `
          <h2 class="nbs-title">SECTOR ${lvl.id} CLEARED!</h2>
          <p class="nbs-sub" style="font-size:1.3rem;color:#facc15">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</p>
          <p class="nbs-sub">Score: <strong>${state.score}</strong> (Shot Bonus: +${shotBonus})</p>
          <div class="nbs-btn-row">
            ${state.levelIdx < 99 ? '<button type="button" class="nbs-btn primary" data-nbs-act="next">Next Level ▶</button>' : ''}
            <button type="button" class="nbs-btn" data-nbs-act="restart">Replay</button>
            <button type="button" class="nbs-btn" data-nbs-act="menu">Menu</button>
          </div>
        `;
      } else if (state.screen === 'GAMEOVER') {
        modal.innerHTML = `
          <h2 class="nbs-title">GAME OVER</h2>
          <p class="nbs-sub">${reason || ''} • Score: <strong>${state.score}</strong></p>
          <div class="nbs-btn-row">
            <button type="button" class="nbs-btn primary" data-nbs-act="restart">Try Again</button>
            <button type="button" class="nbs-btn" data-nbs-act="menu">Menu</button>
          </div>
        `;
      }
    }

    const unbindControls = CONTROLS.bindControls(canvas, {
      aimAt,
      shoot,
      swap: swapBubbles,
      togglePause: () => {
        if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; renderModal(); }
        else if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; overlay.classList.add('hidden'); }
      },
      restart: () => startRun(state.levelIdx)
    });

    function onContainerClick(e) {
      const hBtn = e.target.closest('[data-nbs-btn]')?.getAttribute('data-nbs-btn');
      if (hBtn === 'swap') { swapBubbles(); return; }
      if (hBtn === 'mute') {
        save.settings.muted = !save.settings.muted;
        btnMute.textContent = save.settings.muted ? '🔇' : '🔊';
        if (save.settings.muted) audio.stopMusic(); else audio.startMusic();
        STORAGE.persistSave(save);
        return;
      }
      if (hBtn === 'music') {
        save.settings.music = !save.settings.music;
        btnMusic.textContent = save.settings.music ? '🎵' : '🎶';
        if (save.settings.music) audio.startMusic(); else audio.stopMusic();
        STORAGE.persistSave(save);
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

      const mId = e.target.closest('[data-nbs-mode]')?.getAttribute('data-nbs-mode');
      if (mId) {
        const found = LEVELS_API.GAME_MODES.find((m) => m.id === mId);
        if (found) { state.mode = found; audio.click(); renderModal(); updateHud(); }
        return;
      }

      const lIdx = e.target.closest('[data-nbs-lvl]')?.getAttribute('data-nbs-lvl');
      if (lIdx !== null && lIdx !== undefined) {
        audio.click();
        startRun(Number(lIdx));
        return;
      }

      const act = e.target.closest('[data-nbs-act]')?.getAttribute('data-nbs-act');
      if (!act) return;
      audio.click();
      if (act === 'start' || act === 'restart') startRun(state.levelIdx);
      else if (act === 'next') startRun(Math.min(99, state.levelIdx + 1));
      else if (act === 'resume') { state.screen = 'PLAYING'; overlay.classList.add('hidden'); }
      else if (act === 'menu') { state.screen = 'MENU'; renderModal(); }
      else if (act === 'levels') { state.screen = 'LEVELS'; renderModal(); }
    }

    container.addEventListener('click', onContainerClick);

    function loop(ts) {
      if (state.destroyed) return;
      if (!state.lastTs) state.lastTs = ts;
      const dt = Math.min(0.05, (ts - state.lastTs) / 1000);
      state.lastTs = ts;
      update(dt);
      render(ts);
      state.rafId = requestAnimationFrame(loop);
    }

    loadLevel(state.levelIdx);
    renderModal();
    state.rafId = requestAnimationFrame(loop);

    return {
      start: () => startRun(state.levelIdx),
      pause: () => { if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; renderModal(); } },
      resume: () => { if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; overlay.classList.add('hidden'); } },
      restart: () => startRun(state.levelIdx),
      destroy: () => {
        state.destroyed = true;
        cancelAnimationFrame(state.rafId);
        audio.stopMusic();
        unbindControls();
        container.removeEventListener('click', onContainerClick);
        container.innerHTML = '';
      }
    };
  }

  global.createNeonBubbleShooterGame = createNeonBubbleShooterGame;
})(window);
