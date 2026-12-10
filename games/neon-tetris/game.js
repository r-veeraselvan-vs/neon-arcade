(function (global) {
  'use strict';

  function createNeonTetrisGame(container, options = {}) {
    const PIECES = global.NEON_TETRIS_PIECES;
    const BOARD = global.NEON_TETRIS_BOARD;
    const SCORING = global.NEON_TETRIS_SCORING;
    const STORAGE = global.NEON_TETRIS_STORAGE;
    const EFFECTS = global.NEON_TETRIS_EFFECTS;
    const AUDIO = global.NEON_TETRIS_AUDIO;
    const CONTROLS = global.NEON_TETRIS_CONTROLS;

    const save = STORAGE.loadSave();
    const audio = AUDIO.createAudio(save);
    const effects = EFFECTS.createEffects();
    const bag = PIECES.createBagGenerator();

    container.innerHTML = `
      <div class="nt-header">
        <div class="nt-brand">NEON TETRIS</div>
        <div class="nt-hud">
          <span>SCORE <strong data-nt="score">0</strong></span>
          <span>BEST <strong data-nt="best">0</strong></span>
          <span>LEVEL <strong data-nt="level">1</strong></span>
          <span>LINES <strong data-nt="lines">0</strong></span>
          <span>TIME <strong data-nt="time">0:00</strong></span>
        </div>
        <div class="nt-actions">
          <button type="button" class="nt-icon-btn" data-nt-btn="mute" title="Toggle Sound">${save.settings.muted ? '🔇' : '🔊'}</button>
          <button type="button" class="nt-icon-btn" data-nt-btn="pause" title="Pause">⏸</button>
          <button type="button" class="nt-icon-btn" data-nt-btn="exit" title="Exit">✕</button>
        </div>
      </div>
      <div class="nt-main">
        <div class="nt-side nt-left">
          <div class="nt-box">
            <div class="nt-box-title">HOLD</div>
            <canvas class="nt-mini-canvas" data-nt-canvas="hold" width="96" height="80"></canvas>
          </div>
          <div class="nt-box nt-stats-box">
            <div class="nt-box-title">MODE</div>
            <div class="nt-mode-label" data-nt="mode">Classic</div>
            <div class="nt-box-title" style="margin-top:8px">COMBO</div>
            <div class="nt-mode-label" data-nt="combo">0x</div>
          </div>
        </div>
        <div class="nt-board-wrap">
          <canvas class="nt-board-canvas" width="300" height="600"></canvas>
          <div class="nt-overlay">
            <div class="nt-modal"></div>
          </div>
        </div>
        <div class="nt-side nt-right">
          <div class="nt-box">
            <div class="nt-box-title">NEXT 5</div>
            <canvas class="nt-next-canvas" data-nt-canvas="next" width="96" height="320"></canvas>
          </div>
        </div>
      </div>
      <div class="nt-mobile-controls">
        <button type="button" class="nt-mbtn" data-nt-ctrl="left">◀</button>
        <button type="button" class="nt-mbtn" data-nt-ctrl="down">▼</button>
        <button type="button" class="nt-mbtn" data-nt-ctrl="right">▶</button>
        <button type="button" class="nt-mbtn" data-nt-ctrl="rotccw">↺</button>
        <button type="button" class="nt-mbtn" data-nt-ctrl="rotcw">↻</button>
        <button type="button" class="nt-mbtn accent" data-nt-ctrl="drop">DROP</button>
        <button type="button" class="nt-mbtn" data-nt-ctrl="hold">HOLD</button>
      </div>
    `;

    const boardCanvas = container.querySelector('.nt-board-canvas');
    const bCtx = boardCanvas.getContext('2d');
    const holdCanvas = container.querySelector('[data-nt-canvas="hold"]');
    const hCtx = holdCanvas.getContext('2d');
    const nextCanvas = container.querySelector('[data-nt-canvas="next"]');
    const nCtx = nextCanvas.getContext('2d');
    const overlay = container.querySelector('.nt-overlay');
    const modal = container.querySelector('.nt-modal');

    const elScore = container.querySelector('[data-nt="score"]');
    const elBest = container.querySelector('[data-nt="best"]');
    const elLevel = container.querySelector('[data-nt="level"]');
    const elLines = container.querySelector('[data-nt="lines"]');
    const elTime = container.querySelector('[data-nt="time"]');
    const elMode = container.querySelector('[data-nt="mode"]');
    const elCombo = container.querySelector('[data-nt="combo"]');
    const btnMute = container.querySelector('[data-nt-btn="mute"]');

    const CELL = 30;
    const state = {
      screen: 'MENU', // MENU | PLAYING | PAUSED | GAMEOVER | HELP
      mode: SCORING.GAME_MODES.find((m) => m.id === (options.mode || 'classic')) || SCORING.GAME_MODES[0],
      grid: BOARD.createGrid(),
      scoreState: SCORING.createScoringState('classic'),
      current: null,
      holdType: null,
      canHold: true,
      elapsedSec: 0,
      timeLeftSec: 0,
      dropAccMs: 0,
      rafId: 0,
      lastTs: 0,
      destroyed: false
    };

    function formatTime(sec) {
      const s = Math.max(0, Math.floor(sec));
      const m = Math.floor(s / 60);
      const rem = s % 60;
      return `${m}:${String(rem).padStart(2, '0')}`;
    }

    function updateHud() {
      elScore.textContent = state.scoreState.score;
      elBest.textContent = save.bestScores[state.mode.id] || 0;
      elLevel.textContent = state.scoreState.level;
      elLines.textContent = state.mode.targetLines > 0
        ? `${state.scoreState.lines}/${state.mode.targetLines}`
        : state.scoreState.lines;
      elTime.textContent = state.mode.timeLimit > 0
        ? formatTime(state.timeLeftSec)
        : formatTime(state.elapsedSec);
      elMode.textContent = state.mode.name;
      elCombo.textContent = `${Math.max(0, state.scoreState.combo)}x`;
    }

    function checkAchievements() {
      for (const a of SCORING.ACHIEVEMENTS) {
        if (!save.achievements.includes(a.id) && a.check(save)) {
          save.achievements.push(a.id);
          effects.addPopup(boardCanvas.width * 0.5, 80, `🏆 ${a.name}!`, '#facc15');
        }
      }
    }

    function spawnNextPiece() {
      const type = bag.nextType();
      const piece = PIECES.spawnPiece(type);
      state.current = piece;
      state.canHold = true;
      if (!BOARD.isValidPosition(state.grid, piece.matrix, piece.x, piece.y)) {
        endRun(false, 'Matrix Overflow!');
      }
    }

    function startRun(modeObj) {
      if (modeObj) state.mode = modeObj;
      state.grid = BOARD.createGrid();
      state.scoreState = SCORING.createScoringState(state.mode.id);
      state.holdType = null;
      state.canHold = true;
      state.elapsedSec = 0;
      state.timeLeftSec = state.mode.timeLimit || 0;
      state.dropAccMs = 0;
      bag.reset();
      state.screen = 'PLAYING';
      overlay.classList.add('hidden');
      spawnNextPiece();
      updateHud();
      if (options.onScoreChange) options.onScoreChange(0);
    }

    function endRun(victory, reason) {
      if (state.screen === 'GAMEOVER') return;
      state.screen = 'GAMEOVER';
      if (!victory) audio.gameOver();
      else audio.levelUp();

      if (state.scoreState.score > (save.bestScores[state.mode.id] || 0)) {
        save.bestScores[state.mode.id] = state.scoreState.score;
      }
      if (victory && state.mode.id === 'sprint') {
        const ms = Math.floor(state.elapsedSec * 1000);
        if (!save.bestSprintTimeMs || ms < save.bestSprintTimeMs) save.bestSprintTimeMs = ms;
      }
      checkAchievements();
      STORAGE.persistSave(save);
      renderModal(victory, reason);

      if (options.onGameOver) {
        options.onGameOver({
          mode: state.mode.id,
          score: state.scoreState.score,
          lines: state.scoreState.lines,
          level: state.scoreState.level,
          victory,
          reason
        });
      }
    }

    function movePiece(dx) {
      if (state.screen !== 'PLAYING' || !state.current) return false;
      const p = state.current;
      if (BOARD.isValidPosition(state.grid, p.matrix, p.x + dx, p.y)) {
        p.x += dx;
        audio.move();
        return true;
      }
      return false;
    }

    function rotatePiece(dir) {
      if (state.screen !== 'PLAYING' || !state.current) return false;
      const p = state.current;
      const rotated = PIECES.rotateMatrix(p.matrix, dir);
      const kicks = PIECES.getWallKicks(p.type, dir);
      for (const [kx, ky] of kicks) {
        if (BOARD.isValidPosition(state.grid, rotated, p.x + kx, p.y + ky)) {
          p.matrix = rotated;
          p.x += kx;
          p.y += ky;
          audio.rotate();
          return true;
        }
      }
      return false;
    }

    function lockAndAdvance() {
      const p = state.current;
      const toppedOut = BOARD.lockPiece(state.grid, p);
      if (toppedOut) {
        endRun(false, 'Matrix Overflow!');
        return;
      }
      const full = BOARD.findFullLines(state.grid);
      if (full.length > 0) {
        effects.addLineBurst(full, CELL, BOARD.COLS);
        BOARD.clearLines(state.grid, full);
        const res = SCORING.applyLineClear(state.scoreState, full.length);
        save.totalLines += full.length;
        if (full.length === 4) save.bestQuad += 1;
        if (res.combo > save.highestCombo) save.highestCombo = res.combo;

        effects.addPopup(boardCanvas.width * 0.5, full[0] * CELL + 15, res.isBackToBack ? `B2B +${res.points}!` : `+${res.points}`, '#00f3ff');
        audio.lineClear(full.length);
        if (res.combo >= 2) audio.combo(res.combo);
        if (res.leveledUp) {
          audio.levelUp();
          effects.addPopup(boardCanvas.width * 0.5, 160, `LEVEL ${state.scoreState.level}!`, '#facc15');
          if (options.onLevelChange) options.onLevelChange(state.scoreState.level);
        }
        if (options.onLinesCleared) options.onLinesCleared(full.length, state.scoreState.lines);
        if (options.onScoreChange) options.onScoreChange(state.scoreState.score);
        checkAchievements();

        if (state.mode.id === 'sprint' && state.scoreState.lines >= state.mode.targetLines) {
          updateHud();
          endRun(true, `40 Lines in ${formatTime(state.elapsedSec)}!`);
          return;
        }
        if (state.mode.id === 'challenge' && state.scoreState.lines >= state.mode.targetLines && state.scoreState.level >= (state.mode.targetLevel || 5)) {
          updateHud();
          endRun(true, 'Challenge Objective Complete!');
          return;
        }
      } else {
        SCORING.applyLineClear(state.scoreState, 0);
      }

      updateHud();
      spawnNextPiece();
    }

    function softDrop() {
      if (state.screen !== 'PLAYING' || !state.current) return;
      const p = state.current;
      if (BOARD.isValidPosition(state.grid, p.matrix, p.x, p.y + 1)) {
        p.y += 1;
        state.scoreState.score += 1;
        state.dropAccMs = 0;
        audio.softDrop();
        updateHud();
        if (options.onScoreChange) options.onScoreChange(state.scoreState.score);
      } else {
        lockAndAdvance();
      }
    }

    function hardDrop() {
      if (state.screen !== 'PLAYING' || !state.current) return;
      const p = state.current;
      const gy = BOARD.getGhostY(state.grid, p);
      const dist = Math.max(0, gy - p.y);
      p.y = gy;
      state.scoreState.score += dist * 2;
      effects.addShake(4);
      audio.hardDrop();
      if (options.onScoreChange) options.onScoreChange(state.scoreState.score);
      lockAndAdvance();
    }

    function holdPiece() {
      if (state.screen !== 'PLAYING' || !state.current || !state.canHold) return;
      const curType = state.current.type;
      if (state.holdType) {
        const swapType = state.holdType;
        state.holdType = curType;
        state.current = PIECES.spawnPiece(swapType);
      } else {
        state.holdType = curType;
        spawnNextPiece();
      }
      state.canHold = false;
      audio.rotate();
    }

    function togglePause() {
      if (state.screen === 'PLAYING') {
        state.screen = 'PAUSED';
        renderModal();
      } else if (state.screen === 'PAUSED') {
        state.screen = 'PLAYING';
        overlay.classList.add('hidden');
      }
    }

    function drawCell(cCtx, x, y, size, color, glow, alpha) {
      cCtx.save();
      cCtx.globalAlpha = alpha ?? 1;
      cCtx.fillStyle = color;
      cCtx.shadowBlur = 10;
      cCtx.shadowColor = glow || color;
      cCtx.fillRect(x + 1.5, y + 1.5, size - 3, size - 3);
      cCtx.strokeStyle = 'rgba(255,255,255,0.45)';
      cCtx.lineWidth = 1;
      cCtx.strokeRect(x + 2.5, y + 2.5, size - 5, size - 5);
      cCtx.restore();
    }

    function drawPreview(pCtx, typeList, boxH) {
      pCtx.clearRect(0, 0, pCtx.canvas.width, pCtx.canvas.height);
      const mini = 16;
      typeList.forEach((type, idx) => {
        if (!type) return;
        const def = PIECES.SHAPES[type];
        const m = def.matrix;
        const w = m[0].length * mini;
        const h = m.length * mini;
        const ox = (pCtx.canvas.width - w) * 0.5;
        const oy = idx * boxH + (boxH - h) * 0.5;
        for (let r = 0; r < m.length; r++) {
          for (let c = 0; c < m[r].length; c++) {
            if (m[r][c]) drawCell(pCtx, ox + c * mini, oy + r * mini, mini, def.color, def.glow, 1);
          }
        }
      });
    }

    function render() {
      const sh = effects.getShake();
      bCtx.save();
      bCtx.translate(sh.x, sh.y);

      bCtx.fillStyle = '#06091a';
      bCtx.fillRect(0, 0, boardCanvas.width, boardCanvas.height);

      // Grid lines
      bCtx.strokeStyle = 'rgba(0, 243, 255, 0.08)';
      bCtx.lineWidth = 1;
      for (let c = 0; c <= BOARD.COLS; c++) {
        bCtx.beginPath(); bCtx.moveTo(c * CELL, 0); bCtx.lineTo(c * CELL, boardCanvas.height); bCtx.stroke();
      }
      for (let r = 0; r <= BOARD.ROWS; r++) {
        bCtx.beginPath(); bCtx.moveTo(0, r * CELL); bCtx.lineTo(boardCanvas.width, r * CELL); bCtx.stroke();
      }

      // Locked cells
      for (let r = 0; r < BOARD.ROWS; r++) {
        for (let c = 0; c < BOARD.COLS; c++) {
          const cell = state.grid[r][c];
          if (cell) drawCell(bCtx, c * CELL, r * CELL, CELL, cell.color, cell.glow, 1);
        }
      }

      // Ghost & active piece
      if (state.current) {
        const p = state.current;
        const gy = BOARD.getGhostY(state.grid, p);
        for (let r = 0; r < p.matrix.length; r++) {
          for (let c = 0; c < p.matrix[r].length; c++) {
            if (!p.matrix[r][c]) continue;
            if (gy + r >= 0) drawCell(bCtx, (p.x + c) * CELL, (gy + r) * CELL, CELL, p.color, p.glow, 0.22);
            if (p.y + r >= 0) drawCell(bCtx, (p.x + c) * CELL, (p.y + r) * CELL, CELL, p.color, p.glow, 1);
          }
        }
      }

      effects.render(bCtx, boardCanvas.width, CELL);
      bCtx.restore();

      drawPreview(hCtx, state.holdType ? [state.holdType] : [], 80);
      drawPreview(nCtx, bag.peek(5), 62);
    }

    function renderModal(victory, reason) {
      overlay.classList.remove('hidden');
      if (state.screen === 'MENU') {
        modal.innerHTML = `
          <h1 class="nt-title">NEON TETRIS</h1>
          <p class="nt-sub">7-Bag Matrix • Wall Kicks • Ghost Piece • Best: <strong>${save.bestScores[state.mode.id] || 0}</strong></p>
          <div class="nt-grid">
            ${SCORING.GAME_MODES.map((m) => `
              <button type="button" class="nt-card ${state.mode.id === m.id ? 'selected' : ''}" data-nt-mode="${m.id}">
                <div class="nt-card-title">${m.name}</div>
                <div class="nt-card-desc">${m.desc}</div>
              </button>
            `).join('')}
          </div>
          <div class="nt-btn-row">
            <button type="button" class="nt-btn primary" data-nt-act="start">▶ PLAY NOW</button>
            <button type="button" class="nt-btn" data-nt-act="help">Controls & Info</button>
          </div>
        `;
      } else if (state.screen === 'PAUSED') {
        modal.innerHTML = `
          <h2 class="nt-title">PAUSED</h2>
          <p class="nt-sub">${state.mode.name} • Score: ${state.scoreState.score} • Lines: ${state.scoreState.lines}</p>
          <div class="nt-btn-row">
            <button type="button" class="nt-btn primary" data-nt-act="resume">Resume</button>
            <button type="button" class="nt-btn" data-nt-act="restart">Restart</button>
            <button type="button" class="nt-btn" data-nt-act="menu">Menu</button>
          </div>
        `;
      } else if (state.screen === 'GAMEOVER') {
        modal.innerHTML = `
          <h2 class="nt-title">${victory ? 'VICTORY!' : 'GAME OVER'}</h2>
          <p class="nt-sub">${reason || ''} • Score: <strong>${state.scoreState.score}</strong> • Best: <strong>${save.bestScores[state.mode.id] || 0}</strong></p>
          <p class="nt-sub">Lines: ${state.scoreState.lines} • Level: ${state.scoreState.level}</p>
          <div class="nt-btn-row">
            <button type="button" class="nt-btn primary" data-nt-act="restart">Play Again</button>
            <button type="button" class="nt-btn" data-nt-act="menu">Main Menu</button>
          </div>
        `;
      } else if (state.screen === 'HELP') {
        modal.innerHTML = `
          <h2 class="nt-title">CONTROLS</h2>
          <p class="nt-sub">
            <strong>← / →</strong> Move • <strong>↓</strong> Soft Drop • <strong>↑ / X</strong> Rotate CW<br/>
            <strong>Z</strong> Rotate CCW • <strong>Space</strong> Hard Drop • <strong>C / Shift</strong> Hold • <strong>P / Esc</strong> Pause
          </p>
          <div class="nt-btn-row">
            <button type="button" class="nt-btn primary" data-nt-act="menu">Back</button>
          </div>
        `;
      }
    }

    function update(dt) {
      effects.update(dt);
      if (state.screen !== 'PLAYING') return;

      state.elapsedSec += dt;
      if (state.mode.timeLimit > 0) {
        state.timeLeftSec -= dt;
        if (state.timeLeftSec <= 0) {
          state.timeLeftSec = 0;
          updateHud();
          const won = state.mode.id === 'ultra' || (state.mode.id === 'challenge' && state.scoreState.lines >= state.mode.targetLines && state.scoreState.level >= (state.mode.targetLevel || 5));
          endRun(won, won ? 'Time Complete!' : 'Time Up — Objective Missed!');
          return;
        }
      }

      const interval = SCORING.getDropIntervalMs(state.scoreState.level, state.mode.id);
      state.dropAccMs += dt * 1000;
      if (state.dropAccMs >= interval) {
        state.dropAccMs = 0;
        if (state.current && BOARD.isValidPosition(state.grid, state.current.matrix, state.current.x, state.current.y + 1)) {
          state.current.y += 1;
        } else if (state.current) {
          lockAndAdvance();
        }
      }
      updateHud();
    }

    const unbindControls = CONTROLS.bindControls(container, boardCanvas, {
      move: movePiece,
      rotate: rotatePiece,
      softDrop,
      hardDrop,
      hold: holdPiece,
      togglePause,
      enterAction: () => {
        if (state.screen === 'MENU' || state.screen === 'GAMEOVER') startRun();
      }
    });

    function onClick(e) {
      const hBtn = e.target.closest('[data-nt-btn]')?.getAttribute('data-nt-btn');
      if (hBtn === 'mute') {
        save.settings.muted = !save.settings.muted;
        btnMute.textContent = save.settings.muted ? '🔇' : '🔊';
        STORAGE.persistSave(save);
        return;
      }
      if (hBtn === 'pause') {
        togglePause();
        return;
      }
      if (hBtn === 'exit') {
        if (options.onExit) options.onExit();
        return;
      }

      const mId = e.target.closest('[data-nt-mode]')?.getAttribute('data-nt-mode');
      if (mId) {
        const found = SCORING.GAME_MODES.find((m) => m.id === mId);
        if (found) { state.mode = found; audio.click(); renderModal(); updateHud(); }
        return;
      }

      const act = e.target.closest('[data-nt-act]')?.getAttribute('data-nt-act');
      if (!act) return;
      audio.click();
      if (act === 'start' || act === 'restart') startRun();
      else if (act === 'resume') { state.screen = 'PLAYING'; overlay.classList.add('hidden'); }
      else if (act === 'menu') { state.screen = 'MENU'; renderModal(); }
      else if (act === 'help') { state.screen = 'HELP'; renderModal(); }
    }

    container.addEventListener('click', onClick);

    function loop(ts) {
      if (state.destroyed) return;
      if (!state.lastTs) state.lastTs = ts;
      const dt = Math.min(0.05, (ts - state.lastTs) / 1000);
      state.lastTs = ts;
      update(dt);
      render();
      state.rafId = requestAnimationFrame(loop);
    }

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
        unbindControls();
        container.removeEventListener('click', onClick);
        container.innerHTML = '';
      }
    };
  }

  global.createNeonTetrisGame = createNeonTetrisGame;
})(window);
