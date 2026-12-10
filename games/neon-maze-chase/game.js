(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_maze_chase_save_v1';
  const GRID_N = 19;
  const TILE = 30;
  const CANVAS_PX = GRID_N * TILE; // 570x570

  const DIRS = {
    up: { dr: -1, dc: 0 },
    down: { dr: 1, dc: 0 },
    left: { dr: 0, dc: -1 },
    right: { dr: 0, dc: 1 }
  };

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function loadSave() {
    const defaults = {
      bestScore: 0,
      unlockedLevel: 1,
      bestTime: null,
      settings: { sfx: true, music: false, volume: 0.65 }
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const p = JSON.parse(raw);
      return { ...defaults, ...p, settings: { ...defaults.settings, ...(p.settings || {}) } };
    } catch {
      return defaults;
    }
  }

  function persistSave(save) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(save)); } catch {}
  }

  class MazeAudio {
    constructor(settings) {
      this.settings = settings;
      this.ctx = null;
      this.bgmTimer = null;
      this.step = 0;
    }
    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    }
    tone(f1, f2, dur, type = 'sine', gainVal = 0.12) {
      if (!this.settings.sfx || this.settings.volume <= 0) return;
      this.ensure();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
      g.gain.setValueAtTime(Math.max(0.001, gainVal * this.settings.volume), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g); g.connect(this.ctx.destination);
      osc.start(now); osc.stop(now + dur);
    }
    play(name) {
      switch (name) {
        case 'dot': this.tone(540, 660, 0.04, 'sine', 0.08); break;
        case 'orb': this.tone(440, 980, 0.22, 'triangle', 0.16); break;
        case 'powerup': this.tone(520, 1280, 0.2, 'sine', 0.15); break;
        case 'eatEnemy': this.tone(360, 1080, 0.2, 'square', 0.14); break;
        case 'hit': this.tone(240, 80, 0.3, 'sawtooth', 0.16); break;
        case 'win': this.tone(440, 1120, 0.36, 'triangle', 0.18); break;
      }
    }
    startBgm() {
      this.stopBgm();
      if (!this.settings.music || this.settings.volume <= 0) return;
      const notes = [196, 246.94, 293.66, 392];
      this.bgmTimer = window.setInterval(() => {
        if (!this.settings.music || !this.ctx || this.ctx.state !== 'running') return;
        const n = notes[this.step % notes.length];
        this.step++;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n, now);
        g.gain.setValueAtTime(Math.max(0.001, 0.022 * this.settings.volume), now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(now); osc.stop(now + 0.24);
      }, 280);
    }
    stopBgm() {
      if (this.bgmTimer) { clearInterval(this.bgmTimer); this.bgmTimer = null; }
    }
  }

  function createNeonMazeChaseGame(container, options = {}) {
    if (!container) throw new Error('Container element is required');
    const LEVELS = global.NEON_MAZE_LEVELS || [];
    const save = loadSave();
    const audio = new MazeAudio(save.settings);

    const state = {
      screen: 'MENU', // MENU, MODES, SETTINGS, PLAYING, PAUSED, LEVEL_CLEAR, GAMEOVER, VICTORY
      mode: 'classic', // classic, endless, timetrial, challenge, daily
      levelIdx: 0,
      score: 0,
      lives: 3,
      dotsRemaining: 0,
      elapsed: 0,
      timeLimit: 75,
      frightTimer: 0,
      eatCombo: 0,
      buffs: { speed: 0, freeze: 0, shield: 0, mult: 0 },
      grid: [],
      player: null,
      enemies: [],
      particles: [],
      rafId: 0,
      lastTs: 0,
      destroyed: false
    };

    container.innerHTML = `
      <header class="neon-maze-header">
        <div class="neon-maze-brand">
          <button type="button" class="neon-maze-back-btn" data-nm="back" title="Back to Arcade">
            <span>←</span><span class="neon-maze-btn-label">Arcade</span>
          </button>
          <div>
            <div class="neon-maze-logo">NEON MAZE CHASE</div>
            <div class="neon-maze-subtitle">CYBER LABYRINTH</div>
          </div>
        </div>
        <div class="neon-maze-actions">
          <button type="button" class="neon-maze-icon-btn" data-nm="modes"><span>🎮</span><span class="neon-maze-btn-label">Modes</span></button>
          <button type="button" class="neon-maze-icon-btn" data-nm="sound"><span data-nm="soundIcon">${save.settings.sfx ? '🔊' : '🔇'}</span><span class="neon-maze-btn-label">Sound</span></button>
          <button type="button" class="neon-maze-icon-btn" data-nm="pause"><span>⏸</span><span class="neon-maze-btn-label">Pause</span></button>
          <button type="button" class="neon-maze-icon-btn" data-nm="restart"><span>↻</span><span class="neon-maze-btn-label">Restart</span></button>
          <button type="button" class="neon-maze-icon-btn" data-nm="settings"><span>⚙</span><span class="neon-maze-btn-label">Settings</span></button>
        </div>
      </header>

      <div class="neon-maze-hud">
        <div class="neon-maze-stat"><span>Score</span><strong data-nm="score">0</strong></div>
        <div class="neon-maze-stat"><span>Best</span><strong data-nm="best">${save.bestScore}</strong></div>
        <div class="neon-maze-stat"><span>Lives</span><strong data-nm="lives">3</strong></div>
        <div class="neon-maze-stat"><span>Level</span><strong data-nm="level">1</strong></div>
        <div class="neon-maze-stat"><span>Dots</span><strong data-nm="dots">0</strong></div>
        <div class="neon-maze-stat"><span>Power</span><strong data-nm="power">NONE</strong></div>
      </div>

      <main class="neon-maze-stage">
        <canvas class="neon-maze-canvas" width="${CANVAS_PX}" height="${CANVAS_PX}"></canvas>
      </main>

      <div class="neon-maze-dpad">
        <div></div>
        <button type="button" class="neon-maze-dpad-btn" data-nm-dir="up">↑</button>
        <div></div>
        <button type="button" class="neon-maze-dpad-btn" data-nm-dir="left">←</button>
        <button type="button" class="neon-maze-dpad-btn" data-nm-dir="down">↓</button>
        <button type="button" class="neon-maze-dpad-btn" data-nm-dir="right">→</button>
      </div>

      <div class="neon-maze-overlay" data-nm="overlay">
        <div class="neon-maze-modal" data-nm="modal"></div>
      </div>
    `;

    const el = {
      canvas: container.querySelector('.neon-maze-canvas'),
      score: container.querySelector('[data-nm="score"]'),
      best: container.querySelector('[data-nm="best"]'),
      lives: container.querySelector('[data-nm="lives"]'),
      level: container.querySelector('[data-nm="level"]'),
      dots: container.querySelector('[data-nm="dots"]'),
      power: container.querySelector('[data-nm="power"]'),
      overlay: container.querySelector('[data-nm="overlay"]'),
      modal: container.querySelector('[data-nm="modal"]'),
      soundIcon: container.querySelector('[data-nm="soundIcon"]')
    };

    const ctx = el.canvas.getContext('2d');

    function isWalkable(r, c) {
      if (r < 0 || r >= GRID_N) return false;
      const wc = (c + GRID_N) % GRID_N;
      return state.grid[r][wc] !== '#';
    }

    function bfsNextDir(startR, startC, targetR, targetC) {
      if (startR === targetR && startC === targetC) return null;
      const visited = Array.from({ length: GRID_N }, () => Array(GRID_N).fill(false));
      const queue = [];
      visited[startR][startC] = true;

      for (const [dName, d] of Object.entries(DIRS)) {
        const nr = startR + d.dr;
        const nc = (startC + d.dc + GRID_N) % GRID_N;
        if (nr >= 0 && nr < GRID_N && !visited[nr][nc] && state.grid[nr][nc] !== '#') {
          visited[nr][nc] = true;
          queue.push({ r: nr, c: nc, firstDir: dName });
        }
      }

      while (queue.length) {
        const cur = queue.shift();
        if (cur.r === targetR && cur.c === targetC) return cur.firstDir;
        for (const d of Object.values(DIRS)) {
          const nr = cur.r + d.dr;
          const nc = (cur.c + d.dc + GRID_N) % GRID_N;
          if (nr >= 0 && nr < GRID_N && !visited[nr][nc] && state.grid[nr][nc] !== '#') {
            visited[nr][nc] = true;
            queue.push({ r: nr, c: nc, firstDir: cur.firstDir });
          }
        }
      }
      return null;
    }

    function loadMaze(idx) {
      const src = LEVELS[idx % LEVELS.length] || LEVELS[0];
      state.levelIdx = idx;
      state.grid = src.grid.map((row) => row.split(''));
      state.dotsRemaining = 0;
      state.elapsed = 0;
      state.frightTimer = 0;
      state.eatCombo = 0;
      state.buffs = { speed: 0, freeze: 0, shield: 0, mult: 0 };

      let pR = 15, pC = 9;
      const homes = [];
      for (let r = 0; r < GRID_N; r++) {
        for (let c = 0; c < GRID_N; c++) {
          const ch = state.grid[r][c];
          if (ch === '.' || ch === 'O') state.dotsRemaining++;
          else if (ch === 'P') { pR = r; pC = c; state.grid[r][c] = ' '; }
          else if (ch === 'H') { homes.push({ r, c }); state.grid[r][c] = ' '; }
        }
      }

      const h0 = homes[0] || { r: 9, c: 9 };
      state.player = { r: pR, c: pC, x: pC, y: pR, dir: 'left', nextDir: 'left', spawnR: pR, spawnC: pC };

      const defs = [
        { type: 'hunter', color: '#ef4444', corner: { r: 1, c: 1 } },
        { type: 'ambusher', color: '#ec4899', corner: { r: 1, c: 17 } },
        { type: 'patrol', color: '#a855f7', corner: { r: 17, c: 1 } },
        { type: 'random', color: '#f97316', corner: { r: 17, c: 17 } }
      ];

      state.enemies = defs.map((d, i) => {
        const sp = homes[i % homes.length] || h0;
        return {
          ...d,
          r: sp.r,
          c: sp.c,
          x: sp.c,
          y: sp.r,
          homeR: sp.r,
          homeC: sp.c,
          dir: 'up',
          returning: false,
          speed: src.enemySpeed
        };
      });

      updateHud();
    }

    function startMode(mode = 'classic', lvl = 0) {
      state.mode = mode;
      state.score = 0;
      state.lives = mode === 'endless' ? 1 : 3;
      const startLv = mode === 'daily'
        ? (parseInt(getTodayKey().replace(/-/g, ''), 10) % LEVELS.length)
        : lvl;
      loadMaze(startLv);
      state.screen = 'PLAYING';
      if (save.settings.music) audio.startBgm();
      renderModal();
    }

    function updateHud() {
      el.score.textContent = String(state.score);
      el.best.textContent = String(Math.max(save.bestScore, state.score));
      el.lives.textContent = String(state.lives);
      el.level.textContent = String(state.levelIdx + 1);
      el.dots.textContent = String(state.dotsRemaining);

      if (state.mode === 'timetrial') {
        el.power.textContent = `${Math.max(0, Math.ceil(state.timeLimit - state.elapsed))}s`;
      } else if (state.frightTimer > 0) {
        el.power.textContent = `ORB ${Math.ceil(state.frightTimer)}s`;
      } else {
        const active = Object.entries(state.buffs).find(([, v]) => v > 0);
        el.power.textContent = active ? `${active[0].toUpperCase()} ${Math.ceil(active[1])}s` : 'NONE';
      }
    }

    function moveEntity(ent, speed, dt, onTileCenter) {
      let rem = speed * dt;
      while (rem > 0) {
        const atCenter = Math.abs(ent.x - ent.c) < 0.001 && Math.abs(ent.y - ent.r) < 0.001;
        if (atCenter) {
          ent.x = ent.c;
          ent.y = ent.r;
          onTileCenter(ent);
          const nd = DIRS[ent.dir] || DIRS.left;
          if (!isWalkable(ent.r + nd.dr, ent.c + nd.dc)) break;
        }

        const d = DIRS[ent.dir] || DIRS.left;
        if (!isWalkable(ent.r + d.dr, ent.c + d.dc)) {
          ent.x = ent.c;
          ent.y = ent.r;
          break;
        }

        const targetX = ent.c + d.dc;
        const targetY = ent.r + d.dr;
        const dist = Math.hypot(targetX - ent.x, targetY - ent.y);
        if (rem >= dist) {
          ent.x = targetCWrap(targetX);
          ent.y = targetY;
          ent.r = targetY;
          ent.c = targetCWrap(targetX);
          rem -= dist;
        } else {
          ent.x += d.dc * rem;
          ent.y += d.dr * rem;
          rem = 0;
        }
      }
    }

    function targetCWrap(c) {
      return (c + GRID_N) % GRID_N;
    }

    function updateGame(dt) {
      if (state.screen !== 'PLAYING' || !state.player) return;

      state.elapsed += dt;
      if (state.mode === 'timetrial' && state.elapsed >= state.timeLimit) {
        state.screen = 'GAMEOVER';
        audio.stopBgm();
        renderModal();
        return;
      }

      if (state.frightTimer > 0) state.frightTimer = Math.max(0, state.frightTimer - dt);
      Object.keys(state.buffs).forEach((k) => {
        if (state.buffs[k] > 0) state.buffs[k] = Math.max(0, state.buffs[k] - dt);
      });

      const p = state.player;
      const pSpeed = state.buffs.speed > 0 ? 7.2 : 5.4;

      // Immediate 180-degree reverse when mid-segment between two walkable tiles
      const opp = { up: 'down', down: 'up', left: 'right', right: 'left' };
      const atCenter = Math.abs(p.x - p.c) < 0.001 && Math.abs(p.y - p.r) < 0.001;
      if (!atCenter && p.nextDir === opp[p.dir]) {
        const oldD = DIRS[p.dir];
        p.r = p.r + oldD.dr;
        p.c = targetCWrap(p.c + oldD.dc);
        p.dir = p.nextDir;
      }

      moveEntity(p, pSpeed, dt, (ent) => {
        const nd = DIRS[ent.nextDir];
        if (nd && isWalkable(ent.r + nd.dr, ent.c + nd.dc)) {
          ent.dir = ent.nextDir;
        }
      });

      // Collectibles at player's current tile
      const pr = Math.round(p.y);
      const pc = targetCWrap(Math.round(p.x));
      const tile = state.grid[pr]?.[pc];
      const mult = state.buffs.mult > 0 ? 2 : 1;

      if (tile === '.') {
        state.grid[pr][pc] = ' ';
        state.dotsRemaining--;
        state.score += 10 * mult;
        audio.play('dot');
      } else if (tile === 'O') {
        state.grid[pr][pc] = ' ';
        state.dotsRemaining--;
        state.score += 50 * mult;
        state.frightTimer = (LEVELS[state.levelIdx % LEVELS.length]?.frightDuration) || 7;
        state.eatCombo = 0;
        audio.play('orb');
      } else if (tile === 'B') {
        state.grid[pr][pc] = ' ';
        const keys = ['speed', 'freeze', 'shield', 'mult'];
        const chosen = keys[Math.floor(Math.random() * keys.length)];
        state.buffs[chosen] = 8;
        state.score += 50;
        audio.play('powerup');
      }

      if (state.score > save.bestScore) {
        save.bestScore = state.score;
        persistSave(save);
      }
      if (typeof options.onScoreChange === 'function') options.onScoreChange(state.score);

      // Level complete check
      if (state.dotsRemaining <= 0) {
        audio.play('win');
        const timeBonus = Math.max(0, Math.floor((60 - state.elapsed) * 5));
        state.score += 200 + timeBonus;
        if (state.score > save.bestScore) save.bestScore = state.score;
        if (state.levelIdx + 2 > save.unlockedLevel && state.levelIdx + 1 < LEVELS.length) {
          save.unlockedLevel = state.levelIdx + 2;
        }
        persistSave(save);
        if (typeof options.onLevelComplete === 'function') options.onLevelComplete(state.levelIdx + 1);

        if (state.mode === 'classic' && state.levelIdx + 1 >= LEVELS.length) {
          state.screen = 'VICTORY';
        } else {
          state.screen = 'LEVEL_CLEAR';
        }
        renderModal();
        return;
      }

      // Enemies
      if (state.buffs.freeze <= 0) {
        state.enemies.forEach((en) => {
          const spd = en.returning ? en.speed * 1.45 : state.frightTimer > 0 ? en.speed * 0.65 : en.speed;
          moveEntity(en, spd, dt, (e) => {
            if (e.returning && e.r === e.homeR && e.c === e.homeC) {
              e.returning = false;
            }
            const validDirs = Object.keys(DIRS).filter((dn) => {
              const d = DIRS[dn];
              return isWalkable(e.r + d.dr, e.c + d.dc);
            });
            if (validDirs.length === 0) return;

            let chosen = validDirs[0];
            if (e.returning) {
              chosen = bfsNextDir(e.r, e.c, e.homeR, e.homeC) || chosen;
            } else if (state.frightTimer > 0 || e.type === 'random') {
              const nonRev = validDirs.filter((dn) => dn !== opp[e.dir]);
              const pool = nonRev.length ? nonRev : validDirs;
              chosen = pool[Math.floor(Math.random() * pool.length)];
            } else if (e.type === 'hunter') {
              chosen = bfsNextDir(e.r, e.c, pr, pc) || chosen;
            } else if (e.type === 'ambusher') {
              const pd = DIRS[p.dir];
              const tr = Math.max(1, Math.min(GRID_N - 2, pr + pd.dr * 3));
              const tc = Math.max(1, Math.min(GRID_N - 2, pc + pd.dc * 3));
              chosen = bfsNextDir(e.r, e.c, isWalkable(tr, tc) ? tr : pr, isWalkable(tr, tc) ? tc : pc) || chosen;
            } else if (e.type === 'patrol') {
              const distP = Math.hypot(e.r - pr, e.c - pc);
              const t = distP < 5 ? { r: pr, c: pc } : e.corner;
              chosen = bfsNextDir(e.r, e.c, t.r, t.c) || chosen;
            }
            e.dir = chosen;
          });

          // Player-Enemy Collision
          if (!en.returning && Math.hypot(en.x - p.x, en.y - p.y) < 0.65) {
            if (state.frightTimer > 0) {
              en.returning = true;
              state.eatCombo++;
              state.score += 200 * state.eatCombo * mult;
              audio.play('eatEnemy');
            } else if (state.buffs.shield > 0) {
              state.buffs.shield = 0;
              en.returning = true;
              audio.play('powerup');
            } else {
              state.lives--;
              audio.play('hit');
              if (typeof options.onLifeLost === 'function') options.onLifeLost(state.lives);
              if (state.lives <= 0) {
                state.screen = 'GAMEOVER';
                audio.stopBgm();
                renderModal();
                if (typeof options.onGameOver === 'function') options.onGameOver({ score: state.score, level: state.levelIdx + 1 });
              } else {
                p.r = p.spawnR; p.c = p.spawnC; p.x = p.spawnC; p.y = p.spawnR;
                state.enemies.forEach((x) => { x.r = x.homeR; x.c = x.homeC; x.x = x.homeC; x.y = x.homeR; x.returning = false; });
              }
            }
          }
        });
      }

      updateHud();
    }

    function renderGame() {
      ctx.fillStyle = '#040714';
      ctx.fillRect(0, 0, CANVAS_PX, CANVAS_PX);

      for (let r = 0; r < GRID_N; r++) {
        for (let c = 0; c < GRID_N; c++) {
          const ch = state.grid[r]?.[c];
          const x = c * TILE;
          const y = r * TILE;
          if (ch === '#') {
            ctx.fillStyle = '#0e1b44';
            ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
            ctx.strokeStyle = '#00f3ff';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
          } else if (ch === '.') {
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.arc(x + TILE / 2, y + TILE / 2, 3.2, 0, Math.PI * 2);
            ctx.fill();
          } else if (ch === 'O') {
            ctx.fillStyle = '#ec4899';
            ctx.beginPath();
            ctx.arc(x + TILE / 2, y + TILE / 2, 7.5, 0, Math.PI * 2);
            ctx.fill();
          } else if (ch === 'B') {
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(x + 9, y + 9, 12, 12);
          }
        }
      }

      // Enemies
      state.enemies.forEach((en) => {
        const cx = en.x * TILE + TILE / 2;
        const cy = en.y * TILE + TILE / 2;
        ctx.fillStyle = en.returning ? 'rgba(148,163,184,0.45)' : state.frightTimer > 0 ? '#3b82f6' : en.color;
        ctx.beginPath();
        ctx.roundRect(cx - 10, cy - 10, 20, 20, 6);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 5, cy - 3, 3, 3);
        ctx.fillRect(cx + 2, cy - 3, 3, 3);
      });

      // Player
      if (state.player) {
        const p = state.player;
        const cx = p.x * TILE + TILE / 2;
        const cy = p.y * TILE + TILE / 2;
        if (state.buffs.shield > 0) {
          ctx.strokeStyle = '#22c55e';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, 14, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#00f3ff';
        ctx.beginPath();
        ctx.arc(cx, cy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#040714';
        const d = DIRS[p.dir];
        ctx.beginPath();
        ctx.arc(cx + d.dc * 4, cy + d.dr * 4, 3, 0, Math.PI * 2);
        ctx.fill();
      }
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
          <h1 class="neon-maze-modal-title">NEON MAZE CHASE</h1>
          <p class="neon-maze-modal-sub">20 Solvable Mazes • 4 BFS AI Hunters • High Score: ${save.bestScore}</p>
          <div class="neon-maze-btn-row">
            <button type="button" class="neon-maze-btn primary" data-nm-act="classic">▶ START CLASSIC</button>
          </div>
          <div class="neon-maze-btn-row">
            <button type="button" class="neon-maze-btn" data-nm-act="modes">Game Modes</button>
            <button type="button" class="neon-maze-btn" data-nm-act="settings">Settings</button>
          </div>
        `;
      } else if (state.screen === 'MODES') {
        m.innerHTML = `
          <h2 class="neon-maze-modal-title">SELECT MODE</h2>
          <div class="neon-maze-btn-row">
            <button type="button" class="neon-maze-btn primary" data-nm-mode="classic">Classic (20 Levels)</button>
            <button type="button" class="neon-maze-btn" data-nm-mode="endless">Endless Survival (1 Life)</button>
            <button type="button" class="neon-maze-btn" data-nm-mode="timetrial">Time Attack (75s)</button>
            <button type="button" class="neon-maze-btn" data-nm-mode="challenge">Challenge (Lv 10+)</button>
            <button type="button" class="neon-maze-btn" data-nm-mode="daily">Daily Maze</button>
          </div>
          <div class="neon-maze-btn-row">
            <button type="button" class="neon-maze-btn" data-nm-act="menu">Back</button>
          </div>
        `;
      } else if (state.screen === 'SETTINGS') {
        m.innerHTML = `
          <h2 class="neon-maze-modal-title">SETTINGS</h2>
          <div class="neon-maze-btn-row">
            <button type="button" class="neon-maze-btn" data-nm-set="sfx">SFX: ${save.settings.sfx ? 'ON' : 'OFF'}</button>
            <button type="button" class="neon-maze-btn" data-nm-set="music">Music: ${save.settings.music ? 'ON' : 'OFF'}</button>
          </div>
          <div class="neon-maze-btn-row">
            <button type="button" class="neon-maze-btn" data-nm-act="resumeOrMenu">Done</button>
          </div>
        `;
      } else if (state.screen === 'PAUSED') {
        m.innerHTML = `
          <h2 class="neon-maze-modal-title">PAUSED</h2>
          <div class="neon-maze-btn-row">
            <button type="button" class="neon-maze-btn primary" data-nm-act="resume">▶ RESUME</button>
            <button type="button" class="neon-maze-btn" data-nm-act="restart">↻ RESTART</button>
            <button type="button" class="neon-maze-btn" data-nm-act="menu">Main Menu</button>
          </div>
        `;
      } else if (state.screen === 'LEVEL_CLEAR') {
        m.innerHTML = `
          <h2 class="neon-maze-modal-title">MAZE CLEARED!</h2>
          <p class="neon-maze-modal-sub">Score: ${state.score} • Next: Sector ${state.levelIdx + 2}</p>
          <div class="neon-maze-btn-row">
            <button type="button" class="neon-maze-btn primary" data-nm-act="nextMaze">▶ NEXT MAZE</button>
          </div>
        `;
      } else if (state.screen === 'GAMEOVER' || state.screen === 'VICTORY') {
        m.innerHTML = `
          <h2 class="neon-maze-modal-title">${state.screen === 'VICTORY' ? 'ALL SECTORS CLEARED!' : 'GAME OVER'}</h2>
          <p class="neon-maze-modal-sub">Final Score: ${state.score} • Best: ${save.bestScore}</p>
          <div class="neon-maze-btn-row">
            <button type="button" class="neon-maze-btn primary" data-nm-act="restart">↻ PLAY AGAIN</button>
            <button type="button" class="neon-maze-btn" data-nm-act="menu">Main Menu</button>
          </div>
        `;
      }
    }

    container.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-nm]');
      if (!btn) return;
      const a = btn.getAttribute('data-nm');
      if (a === 'back') {
        if (typeof options.onExit === 'function') options.onExit();
        else window.location.href = '../../index.html';
      } else if (a === 'modes') { state.screen = 'MODES'; renderModal(); }
      else if (a === 'sound') {
        save.settings.sfx = !save.settings.sfx;
        el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇';
        if (!save.settings.sfx) audio.stopBgm();
        persistSave(save);
      } else if (a === 'pause') {
        if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; audio.stopBgm(); renderModal(); }
        else if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; renderModal(); }
      } else if (a === 'restart') { startMode(state.mode, state.levelIdx); }
      else if (a === 'settings') { state.screen = 'SETTINGS'; renderModal(); }
    });

    el.modal.addEventListener('click', (e) => {
      const act = e.target.closest('[data-nm-act]')?.getAttribute('data-nm-act');
      if (act) {
        if (act === 'classic') startMode('classic', 0);
        else if (act === 'modes') { state.screen = 'MODES'; renderModal(); }
        else if (act === 'settings') { state.screen = 'SETTINGS'; renderModal(); }
        else if (act === 'menu') { state.screen = 'MENU'; renderModal(); }
        else if (act === 'resume' || act === 'resumeOrMenu') { state.screen = state.grid.length ? 'PLAYING' : 'MENU'; renderModal(); }
        else if (act === 'restart') startMode(state.mode, 0);
        else if (act === 'nextMaze') { loadMaze(state.levelIdx + 1); state.screen = 'PLAYING'; renderModal(); }
        return;
      }

      const md = e.target.closest('[data-nm-mode]')?.getAttribute('data-nm-mode');
      if (md) { startMode(md, md === 'challenge' ? 9 : 0); return; }

      const st = e.target.closest('[data-nm-set]')?.getAttribute('data-nm-set');
      if (st === 'sfx') { save.settings.sfx = !save.settings.sfx; el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇'; persistSave(save); renderModal(); }
      else if (st === 'music') { save.settings.music = !save.settings.music; if (save.settings.music) audio.startBgm(); else audio.stopBgm(); persistSave(save); renderModal(); }
    });

    function setDirection(dir) {
      if (state.player) state.player.nextDir = dir;
    }

    function onKeyDown(e) {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') setDirection('up');
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') setDirection('down');
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') setDirection('left');
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') setDirection('right');
      else if (e.key === 'Escape') {
        if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; renderModal(); }
        else if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; renderModal(); }
      }
    }

    container.querySelectorAll('[data-nm-dir]').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        setDirection(btn.getAttribute('data-nm-dir'));
      });
    });

    let swipeStart = null;
    el.canvas.addEventListener('pointerdown', (e) => { swipeStart = { x: e.clientX, y: e.clientY }; });
    el.canvas.addEventListener('pointerup', (e) => {
      if (!swipeStart) return;
      const dx = e.clientX - swipeStart.x;
      const dy = e.clientY - swipeStart.y;
      swipeStart = null;
      if (Math.hypot(dx, dy) < 18) return;
      if (Math.abs(dx) > Math.abs(dy)) setDirection(dx > 0 ? 'right' : 'left');
      else setDirection(dy > 0 ? 'down' : 'up');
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

    loadMaze(0);
    renderModal();
    state.rafId = requestAnimationFrame(loop);

    return {
      start: () => startMode(state.mode, 0),
      pause: () => { if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; renderModal(); } },
      resume: () => { if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; renderModal(); } },
      restart: () => startMode(state.mode, state.levelIdx),
      destroy: () => {
        state.destroyed = true;
        cancelAnimationFrame(state.rafId);
        audio.stopBgm();
        window.removeEventListener('keydown', onKeyDown);
        container.innerHTML = '';
      }
    };
  }

  global.createNeonMazeChaseGame = createNeonMazeChaseGame;
})(window);
