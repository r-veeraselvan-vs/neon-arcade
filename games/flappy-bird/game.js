(function (global) {
  'use strict';

  const STORAGE_KEY = 'flappy_bird_save_v1';

  function loadSave() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { bestScore: 0, muted: false, volume: 0.75 };
      const p = JSON.parse(raw);
      return {
        bestScore: Number(p.bestScore) || 0,
        muted: Boolean(p.muted),
        volume: typeof p.volume === 'number' ? p.volume : 0.75
      };
    } catch (_) {
      return { bestScore: 0, muted: false, volume: 0.75 };
    }
  }

  function persistSave(save) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch (_) {}
  }

  function createFlappyBirdGame(container, options = {}) {
    const save = loadSave();
    const audio = global.FLAPPY_BIRD_AUDIO.createAudio(save);

    const W = 420;
    const H = 620;
    const GROUND_H = 84;
    const PLAY_H = H - GROUND_H;
    const BIRD_X = 112;
    const BIRD_R = 16;
    const GRAVITY = 1480;
    const FLAP_VEL = -435;
    const PIPE_W = 62;

    container.innerHTML = `
      <div class="fb-header">
        <div class="fb-brand">FLAPPY BIRD</div>
        <div class="fb-hud">
          <span>SCORE <strong data-fb="score">0</strong></span>
          <span>BEST <strong data-fb="best">${save.bestScore}</strong></span>
        </div>
        <div class="fb-actions">
          <button type="button" class="fb-icon-btn" data-fb-btn="mute" title="Toggle Sound">${save.muted ? '🔇' : '🔊'}</button>
          <button type="button" class="fb-icon-btn" data-fb-btn="pause" title="Pause">⏸</button>
          <button type="button" class="fb-icon-btn" data-fb-btn="exit" title="Back to Arcade">✕</button>
        </div>
      </div>
      <div class="fb-stage-wrap">
        <canvas class="fb-canvas"></canvas>
        <div class="fb-overlay">
          <div class="fb-modal"></div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('.fb-canvas');
    const ctx = canvas.getContext('2d');
    const overlay = container.querySelector('.fb-overlay');
    const modal = container.querySelector('.fb-modal');
    const elScore = container.querySelector('[data-fb="score"]');
    const elBest = container.querySelector('[data-fb="best"]');
    const btnMute = container.querySelector('[data-fb-btn="mute"]');

    const dpr = Math.min(2, global.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const state = {
      screen: 'START', // START | PLAYING | PAUSED | GAMEOVER
      birdY: PLAY_H * 0.46,
      birdVy: 0,
      wingPhase: 0,
      pipes: [],
      particles: [],
      clouds: [
        { x: 60, y: 85, s: 1.0 },
        { x: 210, y: 140, s: 0.8 },
        { x: 350, y: 70, s: 1.15 }
      ],
      groundOffset: 0,
      cityOffset: 0,
      spawnTimer: 0.9,
      score: 0,
      isNewRecord: false,
      flashAlpha: 0,
      rafId: 0,
      lastTs: 0,
      destroyed: false
    };

    function updateHud() {
      elScore.textContent = state.score;
      elBest.textContent = save.bestScore;
    }

    function addScoreParticles(x, y) {
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 140;
        state.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 2.5 + Math.random() * 3,
          color: i % 2 === 0 ? '#facc15' : '#00f3ff',
          life: 0.45,
          maxLife: 0.45
        });
      }
    }

    function resetGame(startImmediately) {
      state.birdY = PLAY_H * 0.46;
      state.birdVy = 0;
      state.pipes = [];
      state.particles = [];
      state.spawnTimer = 0.7;
      state.score = 0;
      state.isNewRecord = false;
      state.flashAlpha = 0;
      updateHud();
      if (startImmediately) {
        state.screen = 'PLAYING';
        overlay.classList.add('hidden');
        flap();
      } else {
        state.screen = 'START';
        renderModal();
      }
    }

    function flap() {
      if (state.screen === 'START') {
        resetGame(true);
        return;
      }
      if (state.screen !== 'PLAYING') return;
      state.birdVy = FLAP_VEL;
      state.wingPhase = Math.PI;
      audio.flap();
    }

    function spawnPipe() {
      const gap = Math.max(122, 162 - Math.min(40, state.score * 1.1));
      const minTop = 64;
      const maxTop = PLAY_H - gap - 64;
      const topH = minTop + Math.random() * Math.max(20, maxTop - minTop);
      state.pipes.push({ x: W + 20, topH, gap, passed: false });
    }

    function triggerGameOver() {
      if (state.screen === 'GAMEOVER') return;
      state.screen = 'GAMEOVER';
      state.flashAlpha = 0.7;
      audio.hit();
      setTimeout(() => audio.gameOver(), 110);
      if (state.score > save.bestScore) {
        save.bestScore = state.score;
        state.isNewRecord = true;
      }
      persistSave(save);
      updateHud();
      renderModal();
      if (options.onGameOver) {
        options.onGameOver({ score: state.score, bestScore: save.bestScore, isNewRecord: state.isNewRecord });
      }
    }

    function update(dt) {
      if (state.flashAlpha > 0) state.flashAlpha = Math.max(0, state.flashAlpha - dt * 2.5);

      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }

      if (state.screen === 'START') {
        state.wingPhase += dt * 7;
        state.birdY = PLAY_H * 0.46 + Math.sin(state.wingPhase * 0.5) * 8;
        state.groundOffset = (state.groundOffset + 80 * dt) % 48;
        return;
      }

      if (state.screen !== 'PLAYING') return;

      const pipeSpeed = Math.min(290, 165 + state.score * 2.4);
      state.groundOffset = (state.groundOffset + pipeSpeed * dt) % 48;
      state.cityOffset = (state.cityOffset + pipeSpeed * 0.22 * dt) % 210;
      for (const c of state.clouds) {
        c.x -= pipeSpeed * 0.14 * dt;
        if (c.x < -70) c.x = W + 70;
      }

      state.wingPhase += dt * 13;
      state.birdVy += GRAVITY * dt;
      state.birdY += state.birdVy * dt;
      if (state.birdY < BIRD_R) {
        state.birdY = BIRD_R;
        state.birdVy = 0;
      }

      // Ground collision
      if (state.birdY + BIRD_R >= PLAY_H) {
        state.birdY = PLAY_H - BIRD_R;
        triggerGameOver();
        return;
      }

      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        spawnPipe();
        state.spawnTimer = Math.max(1.15, 1.75 - state.score * 0.012);
      }

      for (let i = state.pipes.length - 1; i >= 0; i--) {
        const p = state.pipes[i];
        p.x -= pipeSpeed * dt;

        // Score when center passes pipe center
        if (!p.passed && p.x + PIPE_W * 0.5 < BIRD_X) {
          p.passed = true;
          state.score += 1;
          audio.score();
          addScoreParticles(BIRD_X, state.birdY);
          updateHud();
          if (options.onScoreChange) options.onScoreChange(state.score);
        }

        // Pipe AABB vs bird circle collision
        const hitX = BIRD_X + BIRD_R - 3 > p.x && BIRD_X - BIRD_R + 3 < p.x + PIPE_W;
        const hitY = state.birdY - BIRD_R + 3 < p.topH || state.birdY + BIRD_R - 3 > p.topH + p.gap;
        if (hitX && hitY) {
          triggerGameOver();
          return;
        }

        if (p.x + PIPE_W < -20) state.pipes.splice(i, 1);
      }
    }

    function drawCloud(x, y, s) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.arc(18, -5, 22, 0, Math.PI * 2);
      ctx.arc(38, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawPipe(x, y, w, h, capAtBottom) {
      const grad = ctx.createLinearGradient(x, 0, x + w, 0);
      grad.addColorStop(0, '#15803d');
      grad.addColorStop(0.3, '#4ade80');
      grad.addColorStop(0.75, '#22c55e');
      grad.addColorStop(1, '#14532d');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);

      // Lip cap
      const capY = capAtBottom ? y + h - 24 : y;
      ctx.fillRect(x - 5, capY, w + 10, 24);
      ctx.strokeRect(x - 5, capY, w + 10, 24);
    }

    function drawBird() {
      const tilt = state.screen === 'START' ? 0 : Math.max(-0.5, Math.min(1.1, state.birdVy / 520));
      ctx.save();
      ctx.translate(BIRD_X, state.birdY);
      ctx.rotate(tilt);

      // Body
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Animated wing
      const wingY = Math.sin(state.wingPhase) * 5;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.ellipse(-4, 2 + wingY * 0.5, 9, 5.5, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Eye
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(8, -4, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(9.5, -4, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Beak
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(15, -1);
      ctx.lineTo(26, 3);
      ctx.lineTo(15, 7);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    function render() {
      // Sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, PLAY_H);
      sky.addColorStop(0, '#0284c7');
      sky.addColorStop(0.65, '#38bdf8');
      sky.addColorStop(1, '#bae6fd');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, PLAY_H);

      // Parallax clouds
      for (const c of state.clouds) drawCloud(c.x, c.y, c.s);

      // Distant parallax skyline
      ctx.fillStyle = 'rgba(14, 116, 144, 0.35)';
      for (let bx = -state.cityOffset; bx < W + 210; bx += 70) {
        ctx.fillRect(bx, PLAY_H - 70, 52, 70);
        ctx.fillRect(bx + 26, PLAY_H - 105, 36, 105);
      }

      // Pipes
      for (const p of state.pipes) {
        drawPipe(p.x, 0, PIPE_W, p.topH, true);
        drawPipe(p.x, p.topH + p.gap, PIPE_W, PLAY_H - (p.topH + p.gap), false);
      }

      // Particles
      for (const pt of state.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Scrolling ground
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(0, PLAY_H, W, 16);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, PLAY_H + 16, W, GROUND_H - 16);
      ctx.fillStyle = '#84cc16';
      for (let gx = -state.groundOffset; gx < W + 48; gx += 48) {
        ctx.fillRect(gx, PLAY_H, 24, 16);
      }

      drawBird();

      // In-canvas score
      if (state.screen === 'PLAYING') {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 5;
        ctx.font = 'bold 42px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeText(String(state.score), W * 0.5, 68);
        ctx.fillText(String(state.score), W * 0.5, 68);
      }

      if (state.flashAlpha > 0) {
        ctx.fillStyle = `rgba(255, 255, 255, ${state.flashAlpha})`;
        ctx.fillRect(0, 0, W, H);
      }
    }

    function renderModal() {
      overlay.classList.remove('hidden');
      if (state.screen === 'START') {
        modal.innerHTML = `
          <h1 class="fb-title">FLAPPY BIRD</h1>
          <p class="fb-sub">Tap, Click, or press <strong>Space / ↑</strong> to flap through the pipes!</p>
          <p class="fb-sub">Best Score: <strong>${save.bestScore}</strong></p>
          <div class="fb-btn-row">
            <button type="button" class="fb-btn primary" data-fb-act="play">▶ PLAY NOW</button>
            <button type="button" class="fb-btn" data-fb-act="exit">Back to Arcade</button>
          </div>
        `;
      } else if (state.screen === 'PAUSED') {
        modal.innerHTML = `
          <h2 class="fb-title">PAUSED</h2>
          <p class="fb-sub">Current Score: <strong>${state.score}</strong></p>
          <div class="fb-btn-row">
            <button type="button" class="fb-btn primary" data-fb-act="resume">Resume</button>
            <button type="button" class="fb-btn" data-fb-act="restart">Restart</button>
            <button type="button" class="fb-btn" data-fb-act="mute">${save.muted ? 'Unmute 🔊' : 'Mute 🔇'}</button>
          </div>
        `;
      } else if (state.screen === 'GAMEOVER') {
        modal.innerHTML = `
          ${state.isNewRecord ? '<div class="fb-record-badge">★ NEW RECORD!</div>' : ''}
          <h2 class="fb-title">GAME OVER</h2>
          <p class="fb-sub">Score: <strong>${state.score}</strong> • Best: <strong>${save.bestScore}</strong></p>
          <div class="fb-btn-row">
            <button type="button" class="fb-btn primary" data-fb-act="restart">Play Again</button>
            <button type="button" class="fb-btn" data-fb-act="exit">Back to Arcade</button>
          </div>
        `;
      }
    }

    function onPointerDown(e) {
      if (e.button && e.button !== 0) return;
      if (state.screen === 'PLAYING' || state.screen === 'START') {
        if (e.cancelable) e.preventDefault();
        flap();
      }
    }

    function onKeyDown(e) {
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        if (state.screen === 'GAMEOVER') resetGame(true);
        else flap();
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; renderModal(); }
        else if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; overlay.classList.add('hidden'); }
      }
    }

    function onClick(e) {
      const hBtn = e.target.closest('[data-fb-btn]')?.getAttribute('data-fb-btn');
      if (hBtn === 'mute') {
        save.muted = !save.muted;
        btnMute.textContent = save.muted ? '🔇' : '🔊';
        persistSave(save);
        return;
      }
      if (hBtn === 'pause') {
        if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; renderModal(); }
        else if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; overlay.classList.add('hidden'); }
        return;
      }
      if (hBtn === 'exit') {
        audio.stop();
        if (options.onExit) options.onExit();
        return;
      }

      const act = e.target.closest('[data-fb-act]')?.getAttribute('data-fb-act');
      if (!act) return;
      audio.click();
      if (act === 'play' || act === 'restart') resetGame(true);
      else if (act === 'resume') { state.screen = 'PLAYING'; overlay.classList.add('hidden'); }
      else if (act === 'mute') {
        save.muted = !save.muted;
        btnMute.textContent = save.muted ? '🔇' : '🔊';
        persistSave(save);
        renderModal();
      } else if (act === 'exit') {
        audio.stop();
        if (options.onExit) options.onExit();
      }
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    global.addEventListener('keydown', onKeyDown);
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

    renderModal();
    state.rafId = requestAnimationFrame(loop);

    return {
      start: () => resetGame(true),
      pause: () => { if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; renderModal(); } },
      resume: () => { if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; overlay.classList.add('hidden'); } },
      restart: () => resetGame(true),
      destroy: () => {
        state.destroyed = true;
        cancelAnimationFrame(state.rafId);
        audio.stop();
        canvas.removeEventListener('pointerdown', onPointerDown);
        global.removeEventListener('keydown', onKeyDown);
        container.removeEventListener('click', onClick);
        container.innerHTML = '';
      }
    };
  }

  global.createFlappyBirdGame = createFlappyBirdGame;
})(window);
