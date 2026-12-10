(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_platform_adv_save_v1';
  const VIEW_W = 900;
  const VIEW_H = 520;
  const GRAVITY = 1520;

  const SKINS = [
    { id: 'cyan', name: 'Kael-7 (Cyber Cyan)', cost: 0, primary: '#00f3ff', secondary: '#3b82f6' },
    { id: 'solar', name: 'Solar Striker', cost: 40, primary: '#facc15', secondary: '#f97316' },
    { id: 'phantom', name: 'Phantom Violet', cost: 100, primary: '#ec4899', secondary: '#a855f7' }
  ];

  function loadSave() {
    const defaults = {
      unlockedLevel: 1,
      bestScore: 0,
      totalCoins: 0,
      unlockedSkins: ['cyan'],
      selectedSkin: 'cyan',
      settings: { sfx: true, music: false, volume: 0.65 }
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const p = JSON.parse(raw);
      return {
        ...defaults,
        ...p,
        unlockedSkins: Array.isArray(p.unlockedSkins) ? p.unlockedSkins : ['cyan'],
        settings: { ...defaults.settings, ...(p.settings || {}) }
      };
    } catch {
      return defaults;
    }
  }

  function persistSave(save) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(save)); } catch {}
  }

  class AdvAudio {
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
    tone(f1, f2, dur, type = 'triangle', gainVal = 0.13) {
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
        case 'jump': this.tone(280, 560, 0.12, 'triangle', 0.14); break;
        case 'dash': this.tone(480, 220, 0.12, 'sawtooth', 0.12); break;
        case 'attack': this.tone(540, 180, 0.1, 'square', 0.12); break;
        case 'coin': this.tone(760, 1180, 0.09, 'sine', 0.13); break;
        case 'powerup': this.tone(440, 1320, 0.24, 'triangle', 0.16); break;
        case 'checkpoint': this.tone(520, 980, 0.2, 'sine', 0.14); break;
        case 'hit': this.tone(200, 80, 0.22, 'sawtooth', 0.16); break;
        case 'win': this.tone(440, 1040, 0.38, 'triangle', 0.18); break;
      }
    }
    startBgm() {
      this.stopBgm();
      if (!this.settings.music || this.settings.volume <= 0) return;
      const notes = [220, 277.18, 329.63, 440, 329.63, 277.18];
      this.bgmTimer = window.setInterval(() => {
        if (!this.settings.music || !this.ctx || this.ctx.state !== 'running') return;
        const n = notes[this.step % notes.length];
        this.step++;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n, now);
        g.gain.setValueAtTime(Math.max(0.001, 0.025 * this.settings.volume), now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.2);
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(now); osc.stop(now + 0.22);
      }, 240);
    }
    stopBgm() {
      if (this.bgmTimer) { clearInterval(this.bgmTimer); this.bgmTimer = null; }
    }
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function createNeonPlatformAdventureGame(container, options = {}) {
    if (!container) throw new Error('Container element is required');
    const WORLDS = global.NEON_ADVENTURE_WORLDS || [];
    const LEVELS = global.NEON_ADVENTURE_LEVELS || [];
    const save = loadSave();
    const audio = new AdvAudio(save.settings);

    const state = {
      screen: 'MENU', // MENU, WORLDS, SKINS, SETTINGS, PLAYING, PAUSED, LEVEL_CLEAR, GAMEOVER, VICTORY
      mode: 'story', // 'story', 'timetrial', 'survival', 'bossrush'
      levelIdx: 0,
      score: 0,
      lives: 3,
      coins: 0,
      timeLeft: 90,
      camX: 0,
      keys: { left: false, right: false, jump: false },
      player: null,
      levelData: null,
      particles: [],
      rafId: 0,
      lastTs: 0,
      destroyed: false
    };

    container.innerHTML = `
      <header class="neon-adv-header">
        <div class="neon-adv-brand">
          <button type="button" class="neon-adv-back-btn" data-na="back" title="Back to Arcade">
            <span>←</span><span class="neon-adv-btn-label">Arcade</span>
          </button>
          <div>
            <div class="neon-adv-logo">NEON PLATFORM</div>
            <div class="neon-adv-subtitle">CYBER ADVENTURE</div>
          </div>
        </div>
        <div class="neon-adv-actions">
          <button type="button" class="neon-adv-icon-btn" data-na="worlds"><span>🗺</span><span class="neon-adv-btn-label">Worlds</span></button>
          <button type="button" class="neon-adv-icon-btn" data-na="sound"><span data-na="soundIcon">${save.settings.sfx ? '🔊' : '🔇'}</span><span class="neon-adv-btn-label">Sound</span></button>
          <button type="button" class="neon-adv-icon-btn" data-na="pause"><span>⏸</span><span class="neon-adv-btn-label">Pause</span></button>
          <button type="button" class="neon-adv-icon-btn" data-na="restart"><span>↻</span><span class="neon-adv-btn-label">Restart</span></button>
          <button type="button" class="neon-adv-icon-btn" data-na="settings"><span>⚙</span><span class="neon-adv-btn-label">Settings</span></button>
        </div>
      </header>

      <div class="neon-adv-hud">
        <div class="neon-adv-stat"><span>Health</span><strong data-na="hp">100%</strong></div>
        <div class="neon-adv-stat"><span>Lives</span><strong data-na="lives">3</strong></div>
        <div class="neon-adv-stat"><span>Coins</span><strong data-na="coins">0</strong></div>
        <div class="neon-adv-stat"><span>Score</span><strong data-na="score">0</strong></div>
        <div class="neon-adv-stat"><span>Stage</span><strong data-na="stage">W1-1</strong></div>
        <div class="neon-adv-stat"><span>Progress</span><strong data-na="prog">0%</strong></div>
      </div>

      <main class="neon-adv-stage">
        <canvas class="neon-adv-canvas" width="${VIEW_W}" height="${VIEW_H}"></canvas>
        <div class="neon-adv-touch-controls">
          <div class="neon-adv-touch-group">
            <button type="button" class="neon-adv-touch-btn" data-na-touch="left">←</button>
            <button type="button" class="neon-adv-touch-btn" data-na-touch="right">→</button>
          </div>
          <div class="neon-adv-touch-group">
            <button type="button" class="neon-adv-touch-btn" data-na-touch="dash">Dash</button>
            <button type="button" class="neon-adv-touch-btn" data-na-touch="attack">Atk</button>
            <button type="button" class="neon-adv-touch-btn" data-na-touch="jump">Jump</button>
          </div>
        </div>
      </main>

      <div class="neon-adv-overlay" data-na="overlay">
        <div class="neon-adv-modal" data-na="modal"></div>
      </div>
    `;

    const el = {
      canvas: container.querySelector('.neon-adv-canvas'),
      hp: container.querySelector('[data-na="hp"]'),
      lives: container.querySelector('[data-na="lives"]'),
      coins: container.querySelector('[data-na="coins"]'),
      score: container.querySelector('[data-na="score"]'),
      stage: container.querySelector('[data-na="stage"]'),
      prog: container.querySelector('[data-na="prog"]'),
      overlay: container.querySelector('[data-na="overlay"]'),
      modal: container.querySelector('[data-na="modal"]'),
      soundIcon: container.querySelector('[data-na="soundIcon"]')
    };

    const ctx = el.canvas.getContext('2d');

    function spawnBurst(x, y, color, count = 10) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 80 + Math.random() * 140;
        state.particles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, color, life: 0.45 });
      }
    }

    function loadLevel(idx) {
      const src = LEVELS[idx] || LEVELS[0];
      state.levelIdx = LEVELS.indexOf(src);
      state.levelData = {
        ...src,
        world: WORLDS[src.worldIdx],
        movingPlatforms: src.movingPlatforms.map((m) => ({ ...m })),
        breakables: src.breakables.map((b) => ({ ...b })),
        coins: src.coins.map((c) => ({ ...c, collected: false })),
        powerups: src.powerups.map((p) => ({ ...p, collected: false })),
        enemies: src.enemies.map((e) => ({ ...e, w: 28, h: 28, vx: e.speed, dead: false })),
        boss: src.boss ? { ...src.boss, w: 68, h: 72, vx: src.boss.speed, dead: false, invuln: 0 } : null,
        checkpointReached: false
      };

      state.player = {
        x: 60,
        y: 360,
        w: 28,
        h: 36,
        vx: 0,
        vy: 0,
        facing: 1,
        onGround: false,
        jumpsLeft: 2,
        dashTimer: 0,
        dashCooldown: 0,
        attackTimer: 0,
        hp: 100,
        invuln: 0,
        spawnX: 60,
        spawnY: 360,
        buffs: { speed: 0, doubleCoins: 0, shield: 0, invincible: 0, powerAttack: 0 }
      };

      state.camX = 0;
      state.timeLeft = 90;
      state.particles = [];
      updateHud();
    }

    function startMode(mode = 'story', levelIndex = 0) {
      state.mode = mode;
      state.score = 0;
      state.coins = 0;
      state.lives = mode === 'survival' ? 1 : 3;
      const startIdx = mode === 'bossrush' ? 4 : levelIndex;
      loadLevel(startIdx);
      state.screen = 'PLAYING';
      if (save.settings.music) audio.startBgm();
      renderModal();
    }

    function updateHud() {
      if (!state.player || !state.levelData) return;
      el.hp.textContent = `${Math.max(0, state.player.hp)}%`;
      el.lives.textContent = String(state.lives);
      el.coins.textContent = String(state.coins);
      el.score.textContent = String(state.score);
      el.stage.textContent = `W${state.levelData.worldIdx + 1}-${state.levelData.stage}`;
      const pct = Math.min(100, Math.max(0, Math.round((state.player.x / state.levelData.exit.x) * 100)));
      el.prog.textContent = state.mode === 'timetrial' ? `${Math.ceil(state.timeLeft)}s` : `${pct}%`;
    }

    function triggerJump() {
      const p = state.player;
      if (!p || state.screen !== 'PLAYING') return;
      if (p.jumpsLeft > 0) {
        p.vy = -590;
        p.onGround = false;
        p.jumpsLeft--;
        audio.play('jump');
        spawnBurst(p.x + p.w / 2, p.y + p.h, '#00f3ff', 6);
      }
    }

    function triggerDash() {
      const p = state.player;
      if (!p || state.screen !== 'PLAYING' || p.dashCooldown > 0) return;
      p.dashTimer = 0.16;
      p.dashCooldown = 0.7;
      p.vy = 0;
      audio.play('dash');
      spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#a855f7', 8);
    }

    function triggerAttack() {
      const p = state.player;
      if (!p || state.screen !== 'PLAYING' || p.attackTimer > 0) return;
      p.attackTimer = 0.22;
      audio.play('attack');
    }

    function hurtPlayer(dmg) {
      const p = state.player;
      if (p.invuln > 0 || p.buffs.invincible > 0) return;
      if (p.buffs.shield > 0) {
        p.buffs.shield = 0;
        p.invuln = 0.8;
        spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#00f3ff', 12);
        return;
      }
      p.hp -= dmg;
      p.invuln = 1.0;
      audio.play('hit');
      spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#ef4444', 12);
      if (p.hp <= 0) {
        state.lives--;
        if (typeof options.onLifeLost === 'function') options.onLifeLost(state.lives);
        if (state.lives <= 0) {
          state.screen = 'GAMEOVER';
          audio.stopBgm();
          renderModal();
          if (typeof options.onGameOver === 'function') options.onGameOver({ score: state.score, level: state.levelData.id });
        } else {
          p.hp = 100;
          p.x = p.spawnX;
          p.y = p.spawnY;
          p.vx = 0;
          p.vy = 0;
        }
      }
    }

    function updateGame(dt) {
      if (state.screen !== 'PLAYING' || !state.player || !state.levelData) return;
      const p = state.player;
      const lv = state.levelData;

      if (state.mode === 'timetrial') {
        state.timeLeft -= dt;
        if (state.timeLeft <= 0) {
          state.lives = 0;
          hurtPlayer(999);
          return;
        }
      }

      Object.keys(p.buffs).forEach((k) => {
        if (p.buffs[k] > 0) p.buffs[k] = Math.max(0, p.buffs[k] - dt);
      });
      if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
      if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      if (p.attackTimer > 0) p.attackTimer = Math.max(0, p.attackTimer - dt);

      // Moving platforms
      lv.movingPlatforms.forEach((mp) => {
        mp.x += mp.vx * dt;
        if (mp.x < mp.minX) { mp.x = mp.minX; mp.vx = Math.abs(mp.vx); }
        if (mp.x > mp.maxX) { mp.x = mp.maxX; mp.vx = -Math.abs(mp.vx); }
      });

      const moveSpd = p.buffs.speed > 0 ? 390 : 280;
      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        p.vx = p.facing * 640;
      } else {
        let dir = 0;
        if (state.keys.left) dir -= 1;
        if (state.keys.right) dir += 1;
        if (dir !== 0) p.facing = dir;
        p.vx = dir * moveSpd;
        p.vy += GRAVITY * dt;
      }

      const solids = [...lv.platforms, ...lv.movingPlatforms, ...lv.breakables.filter((b) => b.hp > 0)];

      // Horizontal move
      p.x += p.vx * dt;
      p.x = Math.max(0, Math.min(lv.width - p.w, p.x));
      for (const s of solids) {
        if (rectsOverlap(p, s)) {
          if (p.vx > 0) p.x = s.x - p.w;
          else if (p.vx < 0) p.x = s.x + s.w;
        }
      }

      // Vertical move
      p.y += p.vy * dt;
      p.onGround = false;
      for (const s of solids) {
        if (rectsOverlap(p, s)) {
          if (p.vy > 0) {
            p.y = s.y - p.h;
            p.vy = 0;
            p.onGround = true;
            p.jumpsLeft = 2;
            if (s.vx) p.x += s.vx * dt;
          } else if (p.vy < 0) {
            p.y = s.y + s.h;
            p.vy = 0;
            if (s.hp !== undefined) {
              s.hp = 0;
              state.score += 30;
              spawnBurst(s.x + s.w / 2, s.y + s.h / 2, '#facc15', 10);
            }
          }
        }
      }

      // Fall pit
      if (p.y > VIEW_H + 40) {
        hurtPlayer(100);
        return;
      }

      // Attack hitbox
      const atkBox = p.attackTimer > 0 ? {
        x: p.facing > 0 ? p.x + p.w : p.x - 42,
        y: p.y,
        w: 42,
        h: p.h
      } : null;

      if (atkBox) {
        lv.breakables.forEach((b) => {
          if (b.hp > 0 && rectsOverlap(atkBox, b)) {
            b.hp = 0;
            state.score += 30;
            spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#facc15', 10);
          }
        });
      }

      // Coins
      lv.coins.forEach((c) => {
        if (!c.collected && rectsOverlap(p, { x: c.x - 10, y: c.y - 10, w: 20, h: 20 })) {
          c.collected = true;
          const val = p.buffs.doubleCoins > 0 ? 2 : 1;
          state.coins += val;
          state.score += (c.secret ? 50 : 15) * val;
          audio.play('coin');
          spawnBurst(c.x, c.y, '#facc15', 6);
        }
      });

      // Powerups
      lv.powerups.forEach((pu) => {
        if (!pu.collected && rectsOverlap(p, { x: pu.x - 12, y: pu.y - 12, w: 24, h: 24 })) {
          pu.collected = true;
          audio.play('powerup');
          if (pu.type === 'heal') p.hp = Math.min(100, p.hp + 40);
          else p.buffs[pu.type] = 9;
          state.score += 40;
          spawnBurst(pu.x, pu.y, '#22c55e', 12);
        }
      });

      // Hazards
      lv.hazards.forEach((hz) => {
        if (rectsOverlap(p, hz)) hurtPlayer(35);
      });

      // Enemies
      lv.enemies.forEach((en) => {
        if (en.dead) return;
        if (en.type === 'chaser' && Math.abs(en.x - p.x) < 220) {
          en.x += Math.sign(p.x - en.x) * en.speed * 1.15 * dt;
        } else {
          en.x += en.vx * dt;
          if (en.x < en.minX) { en.x = en.minX; en.vx = Math.abs(en.vx); }
          if (en.x > en.maxX) { en.x = en.maxX; en.vx = -Math.abs(en.vx); }
        }

        if (atkBox && rectsOverlap(atkBox, en)) {
          en.hp -= p.buffs.powerAttack > 0 ? 2 : 1;
          if (en.hp <= 0) {
            en.dead = true;
            state.score += 60;
            spawnBurst(en.x + en.w / 2, en.y + en.h / 2, '#ec4899', 12);
          }
        } else if (rectsOverlap(p, en)) {
          if (p.vy > 0 && p.y + p.h - 10 < en.y + en.h / 2) {
            en.dead = true;
            p.vy = -420;
            state.score += 60;
            spawnBurst(en.x + en.w / 2, en.y + en.h / 2, '#ec4899', 12);
          } else {
            hurtPlayer(30);
          }
        }
      });

      // Boss
      if (lv.boss && !lv.boss.dead) {
        const b = lv.boss;
        if (b.invuln > 0) b.invuln = Math.max(0, b.invuln - dt);
        b.x += b.vx * dt;
        if (b.x < 780) { b.x = 780; b.vx = Math.abs(b.vx); }
        if (b.x > 1280) { b.x = 1280; b.vx = -Math.abs(b.vx); }

        if (atkBox && b.invuln <= 0 && rectsOverlap(atkBox, b)) {
          b.hp -= p.buffs.powerAttack > 0 ? 2 : 1;
          b.invuln = 0.35;
          spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#f97316', 10);
          if (b.hp <= 0) {
            b.dead = true;
            state.score += 500;
            audio.play('win');
            spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#facc15', 24);
          }
        } else if (rectsOverlap(p, b)) {
          hurtPlayer(35);
        }
      }

      // Checkpoint
      if (!lv.checkpointReached && Math.abs(p.x - lv.checkpoint.x) < 40) {
        lv.checkpointReached = true;
        p.spawnX = lv.checkpoint.x;
        p.spawnY = lv.checkpoint.y - 20;
        audio.play('checkpoint');
        spawnBurst(lv.checkpoint.x, lv.checkpoint.y, '#22c55e', 14);
      }

      // Exit Gate
      const bossCleared = !lv.boss || lv.boss.dead;
      if (bossCleared && rectsOverlap(p, { x: lv.exit.x, y: lv.exit.y, w: 46, h: 80 })) {
        audio.play('win');
        state.score += 200;
        save.totalCoins += state.coins;
        if (state.score > save.bestScore) save.bestScore = state.score;
        if (lv.id + 1 > save.unlockedLevel && lv.id < LEVELS.length) save.unlockedLevel = lv.id + 1;
        persistSave(save);
        if (typeof options.onScoreChange === 'function') options.onScoreChange(state.score);
        if (typeof options.onLevelComplete === 'function') options.onLevelComplete(lv.id);

        if (state.mode === 'bossrush') {
          const nextBossIdx = state.levelIdx + 5;
          if (nextBossIdx < LEVELS.length) { loadLevel(nextBossIdx); return; }
          state.screen = 'VICTORY';
        } else if (state.levelIdx + 1 >= LEVELS.length) {
          state.screen = 'VICTORY';
        } else {
          state.screen = 'LEVEL_CLEAR';
        }
        renderModal();
        return;
      }

      // Particles
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) state.particles.splice(i, 1);
      }

      // Camera
      state.camX = Math.max(0, Math.min(lv.width - VIEW_W, p.x - VIEW_W * 0.35));
      updateHud();
    }

    function renderGame() {
      ctx.clearRect(0, 0, VIEW_W, VIEW_H);
      const lv = state.levelData;
      if (!lv) return;
      const w = lv.world;

      // Sky gradient + parallax hills
      const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      grad.addColorStop(0, w.bgTop);
      grad.addColorStop(1, w.bgBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      for (let i = 0; i < 10; i++) {
        const px = ((i * 220 - state.camX * 0.3) % (VIEW_W + 220) + (VIEW_W + 220)) % (VIEW_W + 220) - 110;
        ctx.fillRect(px, 160 + (i % 3) * 45, 90, 360);
      }

      ctx.save();
      ctx.translate(-state.camX, 0);

      // Platforms
      ctx.fillStyle = w.platform;
      lv.platforms.forEach((pl) => {
        ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
      });

      ctx.fillStyle = '#38bdf8';
      lv.movingPlatforms.forEach((mp) => {
        ctx.fillRect(mp.x, mp.y, mp.w, mp.h);
      });

      // Breakables
      ctx.fillStyle = '#f59e0b';
      lv.breakables.forEach((b) => {
        if (b.hp > 0) ctx.fillRect(b.x, b.y, b.w, b.h);
      });

      // Hazards
      ctx.fillStyle = '#ef4444';
      lv.hazards.forEach((hz) => {
        ctx.beginPath();
        ctx.moveTo(hz.x, hz.y + hz.h);
        ctx.lineTo(hz.x + hz.w / 2, hz.y);
        ctx.lineTo(hz.x + hz.w, hz.y + hz.h);
        ctx.fill();
      });

      // Coins
      lv.coins.forEach((c) => {
        if (c.collected) return;
        ctx.fillStyle = c.secret ? '#ec4899' : '#facc15';
        ctx.beginPath();
        ctx.arc(c.x, c.y, 9, 0, Math.PI * 2);
        ctx.fill();
      });

      // Powerups
      lv.powerups.forEach((pu) => {
        if (pu.collected) return;
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(pu.x - 10, pu.y - 10, 20, 20);
      });

      // Checkpoint
      ctx.fillStyle = lv.checkpointReached ? '#22c55e' : '#64748b';
      ctx.fillRect(lv.checkpoint.x, lv.checkpoint.y, 8, 70);
      ctx.fillRect(lv.checkpoint.x + 8, lv.checkpoint.y, 26, 18);

      // Exit Gate
      ctx.strokeStyle = !lv.boss || lv.boss.dead ? '#00f3ff' : '#475569';
      ctx.lineWidth = 4;
      ctx.strokeRect(lv.exit.x, lv.exit.y, 46, 80);

      // Enemies
      lv.enemies.forEach((en) => {
        if (en.dead) return;
        ctx.fillStyle = en.type === 'drone' ? '#ec4899' : '#f43f5e';
        ctx.fillRect(en.x, en.y, en.w, en.h);
      });

      // Boss
      if (lv.boss && !lv.boss.dead) {
        const b = lv.boss;
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(b.x, b.y - 14, b.w, 8);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(b.x, b.y - 14, b.w * (b.hp / b.maxHp), 8);
      }

      // Player
      if (state.player) {
        const p = state.player;
        const skin = SKINS.find((s) => s.id === save.selectedSkin) || SKINS[0];
        ctx.fillStyle = p.invuln > 0 && Math.floor(p.invuln * 15) % 2 === 0 ? '#ffffff' : skin.primary;
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.fillStyle = '#050714';
        ctx.fillRect(p.facing > 0 ? p.x + 18 : p.x + 4, p.y + 8, 6, 6);

        if (p.attackTimer > 0) {
          ctx.fillStyle = 'rgba(0, 243, 255, 0.55)';
          ctx.fillRect(p.facing > 0 ? p.x + p.w : p.x - 42, p.y + 6, 42, 22);
        }
      }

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
          <h1 class="neon-adv-modal-title">NEON PLATFORM ADVENTURE</h1>
          <p class="neon-adv-modal-sub">4 Worlds • 20 Levels • 4 Bosses • Best Score: ${save.bestScore}</p>
          <div class="neon-adv-btn-row">
            <button type="button" class="neon-adv-btn primary" data-na-act="story">▶ PLAY STORY</button>
          </div>
          <div class="neon-adv-btn-row">
            <button type="button" class="neon-adv-btn" data-na-act="worlds">World Map (20)</button>
            <button type="button" class="neon-adv-btn" data-na-act="timetrial">Time Trial</button>
            <button type="button" class="neon-adv-btn" data-na-act="survival">Survival</button>
            <button type="button" class="neon-adv-btn" data-na-act="bossrush">Boss Rush</button>
            <button type="button" class="neon-adv-btn" data-na-act="skins">Skins</button>
          </div>
        `;
      } else if (state.screen === 'WORLDS') {
        m.innerHTML = `
          <h2 class="neon-adv-modal-title">WORLD &amp; LEVEL SELECT</h2>
          <div class="neon-adv-grid">
            ${LEVELS.map((lv, idx) => `
              <button type="button" class="neon-adv-card ${lv.id <= save.unlockedLevel ? 'selected' : ''}" data-na-lv="${idx}" ${lv.id > save.unlockedLevel ? 'disabled' : ''}>
                <strong>W${lv.worldIdx + 1}-${lv.stage}: ${lv.name}</strong>
                <span style="font-size:11px;color:var(--na-muted)">${lv.id <= save.unlockedLevel ? (lv.isBoss ? 'Boss Battle' : 'Unlocked') : 'Locked'}</span>
              </button>
            `).join('')}
          </div>
          <div class="neon-adv-btn-row">
            <button type="button" class="neon-adv-btn" data-na-act="menu">Back</button>
          </div>
        `;
      } else if (state.screen === 'SKINS') {
        m.innerHTML = `
          <h2 class="neon-adv-modal-title">CHARACTER SKINS (${save.totalCoins} Coins)</h2>
          <div class="neon-adv-grid">
            ${SKINS.map((sk) => {
              const own = save.unlockedSkins.includes(sk.id);
              const eq = save.selectedSkin === sk.id;
              return `
                <button type="button" class="neon-adv-card ${eq ? 'selected' : ''}" data-na-skin="${sk.id}">
                  <strong style="color:${sk.primary}">${sk.name}</strong>
                  <span style="font-size:11px;color:var(--na-muted)">${eq ? 'EQUIPPED' : own ? 'OWNED' : `Unlock: ${sk.cost} Coins`}</span>
                </button>
              `;
            }).join('')}
          </div>
          <div class="neon-adv-btn-row">
            <button type="button" class="neon-adv-btn" data-na-act="menu">Back</button>
          </div>
        `;
      } else if (state.screen === 'SETTINGS') {
        m.innerHTML = `
          <h2 class="neon-adv-modal-title">SETTINGS</h2>
          <div class="neon-adv-btn-row">
            <button type="button" class="neon-adv-btn" data-na-set="sfx">SFX: ${save.settings.sfx ? 'ON' : 'OFF'}</button>
            <button type="button" class="neon-adv-btn" data-na-set="music">Music: ${save.settings.music ? 'ON' : 'OFF'}</button>
          </div>
          <div class="neon-adv-btn-row">
            <button type="button" class="neon-adv-btn" data-na-act="resumeOrMenu">Done</button>
          </div>
        `;
      } else if (state.screen === 'PAUSED') {
        m.innerHTML = `
          <h2 class="neon-adv-modal-title">PAUSED</h2>
          <div class="neon-adv-btn-row">
            <button type="button" class="neon-adv-btn primary" data-na-act="resume">▶ RESUME</button>
            <button type="button" class="neon-adv-btn" data-na-act="restart">↻ RESTART</button>
            <button type="button" class="neon-adv-btn" data-na-act="menu">Main Menu</button>
          </div>
        `;
      } else if (state.screen === 'LEVEL_CLEAR') {
        m.innerHTML = `
          <h2 class="neon-adv-modal-title">LEVEL CLEARED!</h2>
          <p class="neon-adv-modal-sub">Score: ${state.score} • Coins: ${state.coins}</p>
          <div class="neon-adv-btn-row">
            <button type="button" class="neon-adv-btn primary" data-na-act="nextLevel">▶ NEXT LEVEL</button>
            <button type="button" class="neon-adv-btn" data-na-act="menu">Menu</button>
          </div>
        `;
      } else if (state.screen === 'GAMEOVER' || state.screen === 'VICTORY') {
        m.innerHTML = `
          <h2 class="neon-adv-modal-title">${state.screen === 'VICTORY' ? 'ADVENTURE COMPLETE!' : 'SYSTEM OFFLINE'}</h2>
          <p class="neon-adv-modal-sub">Final Score: ${state.score} • Coins: ${state.coins}</p>
          <div class="neon-adv-btn-row">
            <button type="button" class="neon-adv-btn primary" data-na-act="restart">↻ PLAY AGAIN</button>
            <button type="button" class="neon-adv-btn" data-na-act="menu">Main Menu</button>
          </div>
        `;
      }
    }

    container.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-na]');
      if (!btn) return;
      const a = btn.getAttribute('data-na');
      if (a === 'back') {
        if (typeof options.onExit === 'function') options.onExit();
        else window.location.href = '../../index.html';
      } else if (a === 'worlds') { state.screen = 'WORLDS'; renderModal(); }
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
      const act = e.target.closest('[data-na-act]')?.getAttribute('data-na-act');
      if (act) {
        if (act === 'story') startMode('story', 0);
        else if (act === 'timetrial') startMode('timetrial', 0);
        else if (act === 'survival') startMode('survival', 0);
        else if (act === 'bossrush') startMode('bossrush', 4);
        else if (act === 'worlds') { state.screen = 'WORLDS'; renderModal(); }
        else if (act === 'skins') { state.screen = 'SKINS'; renderModal(); }
        else if (act === 'menu') { state.screen = 'MENU'; renderModal(); }
        else if (act === 'resume' || act === 'resumeOrMenu') {
          state.screen = state.levelData ? 'PLAYING' : 'MENU';
          renderModal();
        } else if (act === 'restart') startMode(state.mode, state.levelIdx);
        else if (act === 'nextLevel') {
          loadLevel(state.levelIdx + 1);
          state.screen = 'PLAYING';
          renderModal();
        }
        return;
      }

      const lvB = e.target.closest('[data-na-lv]')?.getAttribute('data-na-lv');
      if (lvB !== undefined && lvB !== null) { startMode('story', Number(lvB)); return; }

      const skB = e.target.closest('[data-na-skin]')?.getAttribute('data-na-skin');
      if (skB) {
        const sk = SKINS.find((s) => s.id === skB);
        if (save.unlockedSkins.includes(skB)) save.selectedSkin = skB;
        else if (sk && save.totalCoins >= sk.cost) {
          save.totalCoins -= sk.cost;
          save.unlockedSkins.push(skB);
          save.selectedSkin = skB;
        }
        persistSave(save);
        renderModal();
        return;
      }

      const st = e.target.closest('[data-na-set]')?.getAttribute('data-na-set');
      if (st === 'sfx') { save.settings.sfx = !save.settings.sfx; el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇'; persistSave(save); renderModal(); }
      else if (st === 'music') { save.settings.music = !save.settings.music; if (save.settings.music) audio.startBgm(); else audio.stopBgm(); persistSave(save); renderModal(); }
    });

    function onKeyDown(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') state.keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') state.keys.right = true;
      if (e.key === ' ' || e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        if (!state.keys.jump) triggerJump();
        state.keys.jump = true;
      }
      if (e.key === 'Shift') triggerDash();
      if (e.key === 'x' || e.key === 'X') triggerAttack();
      if (e.key === 'Escape') {
        if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; renderModal(); }
        else if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; renderModal(); }
      }
    }

    function onKeyUp(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') state.keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') state.keys.right = false;
      if (e.key === ' ' || e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        state.keys.jump = false;
        if (state.player && state.player.vy < -220) state.player.vy *= 0.55;
      }
    }

    container.querySelectorAll('[data-na-touch]').forEach((btn) => {
      const t = btn.getAttribute('data-na-touch');
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (t === 'left') state.keys.left = true;
        else if (t === 'right') state.keys.right = true;
        else if (t === 'jump') triggerJump();
        else if (t === 'dash') triggerDash();
        else if (t === 'attack') triggerAttack();
      });
      const stop = () => {
        if (t === 'left') state.keys.left = false;
        if (t === 'right') state.keys.right = false;
      };
      btn.addEventListener('pointerup', stop);
      btn.addEventListener('pointercancel', stop);
    });

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    function loop(ts) {
      if (state.destroyed) return;
      if (!state.lastTs) state.lastTs = ts;
      const dt = Math.min(0.05, (ts - state.lastTs) / 1000);
      state.lastTs = ts;
      updateGame(dt);
      renderGame();
      state.rafId = requestAnimationFrame(loop);
    }

    loadLevel(0);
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
        window.removeEventListener('keyup', onKeyUp);
        container.innerHTML = '';
      }
    };
  }

  global.createNeonPlatformAdventureGame = createNeonPlatformAdventureGame;
})(window);
