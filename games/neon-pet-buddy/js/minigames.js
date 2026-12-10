(function (global) {
  'use strict';

  function launchPetCatch(hostEl, onFinish) {
    hostEl.innerHTML = `
      <h2 class="neon-pet-modal-title">PET CATCH</h2>
      <p class="neon-pet-modal-sub">Drag or use ← / → to catch falling stars! (15s)</p>
      <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;">
        <span>Score: <strong id="pc-score">0</strong></span>
        <span>Time: <strong id="pc-time">15s</strong></span>
      </div>
      <canvas id="pc-canvas" width="440" height="280" style="width:100%;background:#050714;border:1px solid rgba(0,243,255,0.4);border-radius:12px;touch-action:none;"></canvas>
      <div class="neon-pet-btn-row"><button type="button" class="neon-pet-btn" id="pc-quit">Quit</button></div>
    `;

    const canvas = hostEl.querySelector('#pc-canvas');
    const ctx = canvas.getContext('2d');
    const scoreEl = hostEl.querySelector('#pc-score');
    const timeEl = hostEl.querySelector('#pc-time');
    let px = 220, score = 0, timeLeft = 15, active = true, raf = 0, last = 0;
    const stars = [];

    const onMove = (e) => {
      const r = canvas.getBoundingClientRect();
      px = Math.max(25, Math.min(415, ((e.clientX - r.left) / r.width) * 440));
    };
    const onKey = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') px = Math.max(25, px - 26);
      if (e.key === 'ArrowRight' || e.key === 'd') px = Math.min(415, px + 26);
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onMove);
    window.addEventListener('keydown', onKey);

    const cleanup = () => {
      active = false;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onMove);
      window.removeEventListener('keydown', onKey);
    };

    hostEl.querySelector('#pc-quit').onclick = () => { cleanup(); onFinish({ id: 'catch', coins: Math.max(10, score * 3), score }); };

    let spawnT = 0;
    function loop(ts) {
      if (!active) return;
      if (!last) last = ts;
      const dt = Math.min(0.05, (ts - last) / 1000);
      last = ts;
      timeLeft -= dt;
      if (timeLeft <= 0) {
        cleanup();
        onFinish({ id: 'catch', coins: Math.max(15, score * 4), score });
        return;
      }

      spawnT -= dt;
      if (spawnT <= 0) {
        stars.push({ x: 24 + Math.random() * 392, y: -10, vy: 130 + Math.random() * 90 });
        spawnT = 0.55;
      }

      ctx.fillStyle = '#050714';
      ctx.fillRect(0, 0, 440, 280);
      ctx.fillStyle = '#00f3ff';
      ctx.beginPath();
      ctx.arc(px, 248, 22, 0, Math.PI * 2);
      ctx.fill();

      for (let i = stars.length - 1; i >= 0; i--) {
        const s = stars[i];
        s.y += s.vy * dt;
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(s.x, s.y, 9, 0, Math.PI * 2);
        ctx.fill();
        if (Math.hypot(s.x - px, s.y - 248) < 28) {
          score++;
          scoreEl.textContent = String(score);
          stars.splice(i, 1);
        } else if (s.y > 290) {
          stars.splice(i, 1);
        }
      }

      timeEl.textContent = `${Math.ceil(timeLeft)}s`;
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);
  }

  function launchBubblePop(hostEl, onFinish) {
    const colors = ['#00f3ff', '#ec4899', '#facc15', '#22c55e'];
    const targetColor = colors[Math.floor(Math.random() * colors.length)];
    let score = 0, timeLeft = 15, timer = null;

    function renderGrid() {
      const cells = Array.from({ length: 16 }, () => colors[Math.floor(Math.random() * colors.length)]);
      cells[Math.floor(Math.random() * 16)] = targetColor;
      hostEl.innerHTML = `
        <h2 class="neon-pet-modal-title">BUBBLE POP</h2>
        <p class="neon-pet-modal-sub">Tap the <span style="color:${targetColor};font-weight:900;">TARGET COLOR</span> bubbles! Score: <strong id="bp-sc">${score}</strong> • Time: <strong id="bp-tm">${timeLeft}s</strong></p>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;max-width:280px;margin:0 auto;">
          ${cells.map((c) => `<button type="button" data-bc="${c}" style="height:54px;border-radius:50%;border:2px solid #fff;background:${c};cursor:pointer;"></button>`).join('')}
        </div>
        <div class="neon-pet-btn-row"><button type="button" class="neon-pet-btn" id="bp-quit">Finish</button></div>
      `;
      hostEl.querySelectorAll('[data-bc]').forEach((b) => {
        b.onclick = () => {
          if (b.getAttribute('data-bc') === targetColor) score += 10;
          else score = Math.max(0, score - 5);
          renderGrid();
        };
      });
      hostEl.querySelector('#bp-quit').onclick = () => {
        clearInterval(timer);
        onFinish({ id: 'bubble', coins: Math.max(15, Math.floor(score * 0.6)), score });
      };
    }

    renderGrid();
    timer = setInterval(() => {
      timeLeft--;
      const tm = hostEl.querySelector('#bp-tm');
      if (tm) tm.textContent = `${timeLeft}s`;
      if (timeLeft <= 0) {
        clearInterval(timer);
        onFinish({ id: 'bubble', coins: Math.max(15, Math.floor(score * 0.6)), score });
      }
    }, 1000);
  }

  function launchMemoryMatch(hostEl, onFinish) {
    const syms = ['⚡', '💎', '🌟', '🔥', '🎵', '🚀'];
    const deck = [...syms, ...syms].sort(() => Math.random() - 0.5);
    const flipped = [];
    const matched = new Set();
    let moves = 0;

    function draw() {
      hostEl.innerHTML = `
        <h2 class="neon-pet-modal-title">MEMORY MATCH</h2>
        <p class="neon-pet-modal-sub">Match all 6 pairs! Moves: ${moves}</p>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;max-width:300px;margin:0 auto;">
          ${deck.map((s, i) => {
            const open = matched.has(i) || flipped.includes(i);
            return `<button type="button" data-mi="${i}" style="height:58px;border-radius:10px;border:1px solid #00f3ff;background:${open ? 'rgba(0,243,255,0.2)' : '#0d1430'};color:#fff;font-size:22px;cursor:pointer;">${open ? s : '?'}</button>`;
          }).join('')}
        </div>
        <div class="neon-pet-btn-row"><button type="button" class="neon-pet-btn" id="mm-quit">Quit</button></div>
      `;
      hostEl.querySelector('#mm-quit').onclick = () => onFinish({ id: 'memory', coins: matched.size * 3, score: matched.size * 10 });
      hostEl.querySelectorAll('[data-mi]').forEach((b) => {
        b.onclick = () => {
          const idx = Number(b.getAttribute('data-mi'));
          if (matched.has(idx) || flipped.includes(idx) || flipped.length >= 2) return;
          flipped.push(idx);
          draw();
          if (flipped.length === 2) {
            moves++;
            const [a, c] = flipped;
            if (deck[a] === deck[c]) {
              matched.add(a);
              matched.add(c);
              flipped.length = 0;
              if (matched.size === deck.length) {
                setTimeout(() => onFinish({ id: 'memory', coins: Math.max(25, 60 - moves * 2), score: 120 }), 350);
              } else {
                draw();
              }
            } else {
              setTimeout(() => { flipped.length = 0; draw(); }, 550);
            }
          }
        };
      });
    }
    draw();
  }

  global.NeonPetMiniGames = { launchPetCatch, launchBubblePop, launchMemoryMatch };
})(window);
