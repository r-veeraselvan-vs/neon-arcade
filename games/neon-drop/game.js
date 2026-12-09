/**
 * NEON DROP — Core HTML5 Canvas Arcade Engine
 * Pure ES6+ Vanilla JavaScript with Delta-Time Loop, Procedural Generation,
 * Circle-vs-Rect & Circle-vs-Triangle Collision, Power-Ups, and Particle FX.
 */
(() => {
  'use strict';

  const STORAGE_KEY_BEST = 'neon_drop_best_score_v1';
  const STORAGE_KEY_SOUND = 'neon_drop_sound_enabled_v1';

  const STATES = Object.freeze({
    MENU: 'MENU',
    READY: 'READY',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    GAME_OVER: 'GAME_OVER'
  });

  const COLORS = Object.freeze({
    cyan: '#00f3ff',
    purple: '#b026ff',
    pink: '#ff2a85',
    blue: '#2979ff',
    gold: '#ffd166',
    green: '#00ff9d',
    white: '#ffffff',
    bgTop: '#050816',
    bgBottom: '#0b1130'
  });

  /* ========================================================================
     UTILITY & GEOMETRY HELPERS
     ======================================================================== */

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function circleVsRect(cx, cy, cr, rx, ry, rw, rh) {
    const closestX = clamp(cx, rx, rx + rw);
    const closestY = clamp(cy, ry, ry + rh);
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < cr * cr;
  }

  function distSqPointToSegment(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    if (lenSq === 0) {
      const dx = px - ax;
      const dy = py - ay;
      return dx * dx + dy * dy;
    }
    const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
    const projX = ax + t * abx;
    const projY = ay + t * aby;
    const dx = px - projX;
    const dy = py - projY;
    return dx * dx + dy * dy;
  }

  function pointInTriangle(px, py, ax, ay, bx, by, cx, cy) {
    const v0x = cx - ax;
    const v0y = cy - ay;
    const v1x = bx - ax;
    const v1y = by - ay;
    const v2x = px - ax;
    const v2y = py - ay;

    const dot00 = v0x * v0x + v0y * v0y;
    const dot01 = v0x * v1x + v0y * v1y;
    const dot02 = v0x * v2x + v0y * v2y;
    const dot11 = v1x * v1x + v1y * v1y;
    const dot12 = v1x * v2x + v1y * v2y;

    const denom = dot00 * dot11 - dot01 * dot01;
    if (denom === 0) return false;
    const invDenom = 1 / denom;
    const u = (dot11 * dot02 - dot01 * dot12) * invDenom;
    const v = (dot00 * dot12 - dot01 * dot02) * invDenom;
    return u >= 0 && v >= 0 && u + v <= 1;
  }

  function circleVsTriangle(cx, cy, cr, p1, p2, p3) {
    if (pointInTriangle(cx, cy, p1.x, p1.y, p2.x, p2.y, p3.x, p3.y)) {
      return true;
    }
    const rSq = cr * cr;
    return (
      distSqPointToSegment(cx, cy, p1.x, p1.y, p2.x, p2.y) < rSq ||
      distSqPointToSegment(cx, cy, p2.x, p2.y, p3.x, p3.y) < rSq ||
      distSqPointToSegment(cx, cy, p3.x, p3.y, p1.x, p1.y) < rSq
    );
  }

  function safeStorageGet(key, fallback) {
    try {
      const val = window.localStorage.getItem(key);
      return val !== null ? val : fallback;
    } catch (_err) {
      return fallback;
    }
  }

  function safeStorageSet(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
    } catch (_err) {
      // Ignore storage quota or private browsing errors
    }
  }

  /* ========================================================================
     ENTITY CLASSES
     ======================================================================== */

  class Player {
    constructor(worldWidth, worldHeight) {
      this.radius = 13;
      this.hitboxRadius = 10.5; // Slightly forgiving collision radius
      this.accel = 2350;
      this.maxSpeed = 430;
      this.friction = 10.5;
      this.trail = [];
      this.reset(worldWidth, worldHeight);
    }

    reset(worldWidth, worldHeight) {
      this.x = worldWidth * 0.5;
      this.y = clamp(worldHeight * 0.27, 115, 200);
      this.vx = 0;
      this.trail.length = 0;
      this.shieldTimer = 0;
      this.slowTimer = 0;
      this.magnetTimer = 0;
      this.invulnTimer = 0;
    }

    update(dt, inputDir, worldWidth, scrollSpeed) {
      if (inputDir !== 0) {
        this.vx += inputDir * this.accel * dt;
      } else {
        const damping = Math.exp(-this.friction * dt);
        this.vx *= damping;
        if (Math.abs(this.vx) < 4) this.vx = 0;
      }

      this.vx = clamp(this.vx, -this.maxSpeed, this.maxSpeed);
      this.x += this.vx * dt;

      const margin = this.radius + 8;
      if (this.x < margin) {
        this.x = margin;
        this.vx = 0;
      } else if (this.x > worldWidth - margin) {
        this.x = worldWidth - margin;
        this.vx = 0;
      }

      if (this.shieldTimer > 0) this.shieldTimer = Math.max(0, this.shieldTimer - dt);
      if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - dt);
      if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

      // Update trail points (drift upward with world scroll)
      this.trail.unshift({ x: this.x, y: this.y, alpha: 0.75 });
      for (let i = 0; i < this.trail.length; i++) {
        this.trail[i].y -= scrollSpeed * dt * 0.85;
        this.trail[i].alpha -= dt * 2.6;
      }
      while (this.trail.length > 18 || (this.trail.length > 0 && this.trail[this.trail.length - 1].alpha <= 0)) {
        this.trail.pop();
      }
    }

    draw(ctx, time) {
      // Draw glowing movement trail
      for (let i = this.trail.length - 1; i >= 0; i--) {
        const pt = this.trail[i];
        if (pt.alpha <= 0) continue;
        const ratio = 1 - i / this.trail.length;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, this.radius * 0.72 * ratio, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0, 243, 255, ${pt.alpha * 0.35})`;
        ctx.fill();
      }

      // Magnet field ring
      if (this.magnetTimer > 0) {
        const pulse = 1 + Math.sin(time * 8) * 0.08;
        ctx.save();
        ctx.beginPath();
        ctx.arc(this.x, this.y, (this.radius + 14) * pulse, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 42, 133, 0.55)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.stroke();
        ctx.restore();
      }

      // Shield bubble
      if (this.shieldTimer > 0) {
        const flicker = this.shieldTimer < 1.2 && Math.floor(time * 14) % 2 === 0 ? 0.35 : 0.85;
        ctx.save();
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius + 8, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(0, 243, 255, ${flicker})`;
        ctx.fillStyle = 'rgba(0, 243, 255, 0.12)';
        ctx.lineWidth = 2.5;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Invulnerability blink
      if (this.invulnTimer > 0 && Math.floor(time * 20) % 2 === 0) {
        return;
      }

      // Outer neon glow
      const halo = ctx.createRadialGradient(this.x, this.y, 2, this.x, this.y, this.radius * 2.2);
      halo.addColorStop(0, 'rgba(0, 243, 255, 0.7)');
      halo.addColorStop(0.5, 'rgba(176, 38, 255, 0.28)');
      halo.addColorStop(1, 'rgba(176, 38, 255, 0)');
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius * 2.2, 0, Math.PI * 2);
      ctx.fillStyle = halo;
      ctx.fill();

      // Core ball
      const grad = ctx.createRadialGradient(
        this.x - this.radius * 0.3,
        this.y - this.radius * 0.3,
        2,
        this.x,
        this.y,
        this.radius
      );
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, COLORS.cyan);
      grad.addColorStop(1, COLORS.purple);

      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }

  class Obstacle {
    constructor(opts) {
      this.kind = opts.kind; // 'static' | 'moving' | 'spike'
      this.x = opts.x;
      this.y = opts.y;
      this.w = opts.w;
      this.h = opts.h;
      this.baseX = opts.x;
      this.baseY = opts.y;
      this.moveAxis = opts.moveAxis || 'x';
      this.moveAmp = opts.moveAmp || 0;
      this.moveSpeed = opts.moveSpeed || 0;
      this.phase = opts.phase || 0;
      this.color = opts.color || COLORS.pink;
      this.spikeDir = opts.spikeDir || 'up'; // 'up' | 'left' | 'right'
      this.worldWidth = opts.worldWidth || 400;
    }

    update(dt, scrollSpeed, elapsed) {
      this.baseY -= scrollSpeed * dt;

      if (this.kind === 'moving') {
        const offset = Math.sin(elapsed * this.moveSpeed + this.phase) * this.moveAmp;
        if (this.moveAxis === 'x') {
          this.x = clamp(this.baseX + offset, 6, this.worldWidth - this.w - 6);
          this.y = this.baseY;
        } else {
          this.x = this.baseX;
          this.y = this.baseY + offset;
        }
      } else {
        this.y = this.baseY;
      }
    }

    getTriangleVertices() {
      if (this.spikeDir === 'left') {
        return [
          { x: this.x, y: this.y + this.h * 0.5 },
          { x: this.x + this.w, y: this.y },
          { x: this.x + this.w, y: this.y + this.h }
        ];
      }
      if (this.spikeDir === 'right') {
        return [
          { x: this.x + this.w, y: this.y + this.h * 0.5 },
          { x: this.x, y: this.y },
          { x: this.x, y: this.y + this.h }
        ];
      }
      // Default pointing up (toward descending player)
      return [
        { x: this.x + this.w * 0.5, y: this.y },
        { x: this.x + this.w, y: this.y + this.h },
        { x: this.x, y: this.y + this.h }
      ];
    }

    collidesWithPlayer(player) {
      if (this.kind === 'spike') {
        const [p1, p2, p3] = this.getTriangleVertices();
        return circleVsTriangle(player.x, player.y, player.hitboxRadius, p1, p2, p3);
      }
      return circleVsRect(player.x, player.y, player.hitboxRadius, this.x, this.y, this.w, this.h);
    }

    isOffscreen() {
      return this.y + this.h < -80;
    }

    draw(ctx) {
      ctx.save();
      if (this.kind === 'spike') {
        const [p1, p2, p3] = this.getTriangleVertices();
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.closePath();

        ctx.fillStyle = 'rgba(255, 42, 133, 0.24)';
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = COLORS.pink;
        ctx.shadowColor = COLORS.pink;
        ctx.shadowBlur = 10;
        ctx.stroke();
      } else {
        const strokeColor = this.kind === 'moving' ? COLORS.purple : this.color;
        const fillAlpha = this.kind === 'moving' ? 'rgba(176, 38, 255, 0.22)' : 'rgba(41, 121, 255, 0.2)';
        const r = Math.min(7, this.h * 0.4);

        ctx.beginPath();
        ctx.roundRect(this.x, this.y, this.w, this.h, r);
        ctx.fillStyle = fillAlpha;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = strokeColor;
        ctx.shadowColor = strokeColor;
        ctx.shadowBlur = 12;
        ctx.stroke();

        // Subtle inner highlight line
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.moveTo(this.x + 6, this.y + 4);
        ctx.lineTo(this.x + this.w - 6, this.y + 4);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  class Gem {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.radius = 9;
      this.phase = Math.random() * Math.PI * 2;
      this.collected = false;
    }

    update(dt, scrollSpeed, player) {
      this.y -= scrollSpeed * dt;
      this.phase += dt * 5;

      // Magnet attraction
      if (player.magnetTimer > 0) {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < 240) {
          const pull = 520 * dt;
          this.x += (dx / dist) * pull;
          this.y += (dy / dist) * pull;
        }
      }
    }

    draw(ctx) {
      const pulse = 1 + Math.sin(this.phase) * 0.12;
      const r = this.radius * pulse;

      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(Math.sin(this.phase * 0.5) * 0.15);

      ctx.shadowColor = COLORS.cyan;
      ctx.shadowBlur = 14;

      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.82, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.82, 0);
      ctx.closePath();

      const grad = ctx.createLinearGradient(-r, -r, r, r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, COLORS.cyan);
      grad.addColorStop(1, COLORS.blue);

      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.restore();
    }
  }

  class PowerUp {
    constructor(x, y, type) {
      this.x = x;
      this.y = y;
      this.type = type; // 'shield' | 'slow' | 'magnet'
      this.radius = 13;
      this.phase = Math.random() * Math.PI * 2;
      this.collected = false;
    }

    getColor() {
      if (this.type === 'shield') return COLORS.cyan;
      if (this.type === 'slow') return COLORS.purple;
      return COLORS.pink;
    }

    getSymbol() {
      if (this.type === 'shield') return 'S';
      if (this.type === 'slow') return 'T';
      return 'M';
    }

    update(dt, scrollSpeed) {
      this.y -= scrollSpeed * dt;
      this.phase += dt * 4.5;
    }

    draw(ctx) {
      const color = this.getColor();
      const pulse = 1 + Math.sin(this.phase) * 0.1;
      const r = this.radius * pulse;

      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(10, 16, 40, 0.9)';
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = color;
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = color;
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.getSymbol(), 0, 1);
      ctx.restore();
    }
  }

  class Particle {
    constructor(x, y, vx, vy, color, size, life) {
      this.x = x;
      this.y = y;
      this.vx = vx;
      this.vy = vy;
      this.color = color;
      this.size = size;
      this.life = life;
      this.maxLife = life;
    }

    update(dt) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vx *= 0.96;
      this.vy *= 0.96;
      this.life -= dt;
    }

    draw(ctx) {
      if (this.life <= 0) return;
      const alpha = clamp(this.life / this.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size * alpha + 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  class FloatingText {
    constructor(x, y, text, color) {
      this.x = x;
      this.y = y;
      this.text = text;
      this.color = color;
      this.life = 0.95;
      this.maxLife = 0.95;
    }

    update(dt) {
      this.y -= 48 * dt;
      this.life -= dt;
    }

    draw(ctx) {
      if (this.life <= 0) return;
      const alpha = clamp(this.life / this.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 13px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = this.color;
      ctx.shadowColor = this.color;
      ctx.shadowBlur = 8;
      ctx.fillText(this.text, this.x, this.y);
      ctx.restore();
    }
  }

  /* ========================================================================
     MAIN GAME CONTROLLER
     ======================================================================== */

  class Game {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.stage = document.getElementById('stage-wrapper');

      // UI references
      this.ui = {
        hudScore: document.getElementById('hud-score'),
        hudBest: document.getElementById('hud-best'),
        hudGems: document.getElementById('hud-gems'),
        hudMulti: document.getElementById('hud-multi'),
        hudTime: document.getElementById('hud-time'),
        subHud: document.getElementById('gameplay-subhud'),
        powerupHud: document.getElementById('powerup-hud'),
        menuBest: document.getElementById('menu-best'),
        menuSoundLabel: document.getElementById('menu-sound-label'),
        btnPause: document.getElementById('btn-pause'),
        btnSound: document.getElementById('btn-sound'),
        iconSoundOn: document.getElementById('icon-sound-on'),
        iconSoundOff: document.getElementById('icon-sound-off'),
        overlayMenu: document.getElementById('overlay-menu'),
        overlayReady: document.getElementById('overlay-ready'),
        overlayPause: document.getElementById('overlay-pause'),
        overlayGameOver: document.getElementById('overlay-gameover'),
        goScore: document.getElementById('go-score'),
        goBest: document.getElementById('go-best'),
        goTime: document.getElementById('go-time'),
        goGems: document.getElementById('go-gems'),
        newRecordBadge: document.getElementById('new-record-badge')
      };

      this.audio = new AudioManager();
      const savedSound = safeStorageGet(STORAGE_KEY_SOUND, 'true');
      this.audio.setEnabled(savedSound !== 'false');

      this.bestScore = parseInt(safeStorageGet(STORAGE_KEY_BEST, '0'), 10) || 0;

      this.worldWidth = 420;
      this.worldHeight = 680;
      this.dpr = 1;

      this.state = STATES.MENU;
      this.player = new Player(this.worldWidth, this.worldHeight);
      this.obstacles = [];
      this.gems = [];
      this.powerUps = [];
      this.particles = [];
      this.floatingTexts = [];
      this.sectionMarkers = [];
      this.stars = [];

      // Input state
      this.keys = { left: false, right: false };
      this.activePointers = new Map();

      // Gameplay metrics
      this.score = 0;
      this.survivalTime = 0;
      this.lastSecondAwarded = 0;
      this.gemsCollected = 0;
      this.consecutiveGems = 0;
      this.multiplier = 1;
      this.comboWindowTimer = 0;
      this.baseScrollSpeed = 195;
      this.currentScrollSpeed = 195;
      this.distanceToNextSpawn = 120;
      this.powerUpSpawnCooldown = 9;
      this.shakeTime = 0;
      this.shakeIntensity = 0;
      this.readyTimer = 0;
      this.isNewRecord = false;
      this.lastFrameTime = 0;
      this.rafId = null;

      this._initStars();
      this._resizeCanvas();
      this._bindEvents();
      this._syncSoundUI();
      this._updateScoreUI(false);
      this._showOverlay(STATES.MENU);

      this.lastFrameTime = performance.now();
      this.rafId = requestAnimationFrame((ts) => this._loop(ts));
    }

    _initStars() {
      this.stars = [];
      for (let i = 0; i < 65; i++) {
        const layer = Math.random();
        this.stars.push({
          x: Math.random() * this.worldWidth,
          y: Math.random() * this.worldHeight,
          size: 0.8 + layer * 1.8,
          speedFactor: 0.25 + layer * 0.75,
          alpha: 0.25 + layer * 0.65
        });
      }
    }

    _resizeCanvas() {
      const rect = this.stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.worldWidth = rect.width;
      this.worldHeight = rect.height;

      this.canvas.width = Math.round(this.worldWidth * this.dpr);
      this.canvas.height = Math.round(this.worldHeight * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // Keep player inside new bounds
      this.player.y = clamp(this.worldHeight * 0.27, 115, 200);
      this.player.x = clamp(this.player.x, this.player.radius + 8, this.worldWidth - this.player.radius - 8);
      for (const obs of this.obstacles) {
        obs.worldWidth = this.worldWidth;
      }
    }

    _bindEvents() {
      // Resize handling
      window.addEventListener('resize', () => this._resizeCanvas());

      // Auto-pause when tab loses visibility
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.state === STATES.PLAYING) {
          this.pauseGame();
        }
      });

      // Keyboard controls
      window.addEventListener('keydown', (e) => {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          this.keys.left = true;
          this._handleReadyInput();
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          this.keys.right = true;
          this._handleReadyInput();
        } else if (e.code === 'Space') {
          if (this.state === STATES.PLAYING) {
            e.preventDefault();
            this.pauseGame();
          } else if (this.state === STATES.PAUSED) {
            e.preventDefault();
            this.resumeGame();
          }
        } else if (e.code === 'Enter') {
          if (this.state === STATES.MENU || this.state === STATES.GAME_OVER) {
            e.preventDefault();
            this.startGame();
          } else if (this.state === STATES.READY) {
            e.preventDefault();
            this._beginActivePlay();
          }
        }
      });

      window.addEventListener('keyup', (e) => {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          this.keys.left = false;
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          this.keys.right = false;
        }
      });

      // Pointer Events for responsive mobile & mouse touch steering
      const getPointerSide = (clientX) => {
        const rect = this.stage.getBoundingClientRect();
        return clientX - rect.left < rect.width * 0.5 ? 'left' : 'right';
      };

      this.canvas.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        this.audio.init();
        const side = getPointerSide(e.clientX);
        this.activePointers.set(e.pointerId, side);
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch (_err) {
          // Ignore capture errors on synthetic events
        }
        this._handleReadyInput();
      });

      this.canvas.addEventListener('pointermove', (e) => {
        if (!this.activePointers.has(e.pointerId)) return;
        this.activePointers.set(e.pointerId, getPointerSide(e.clientX));
      });

      const releasePointer = (e) => {
        this.activePointers.delete(e.pointerId);
      };
      this.canvas.addEventListener('pointerup', releasePointer);
      this.canvas.addEventListener('pointercancel', releasePointer);

      // Prevent unwanted touch scrolling / rubber-banding on stage
      ['touchstart', 'touchmove', 'touchend'].forEach((evtName) => {
        this.stage.addEventListener(
          evtName,
          (e) => {
            if (this.state === STATES.PLAYING || this.state === STATES.READY) {
              e.preventDefault();
            }
          },
          { passive: false }
        );
      });

      // UI Button bindings
      document.getElementById('btn-play').addEventListener('click', () => {
        this.audio.init();
        this.audio.playClick();
        this.startGame();
      });

      document.getElementById('btn-menu-sound').addEventListener('click', () => {
        this._toggleSound();
      });

      this.ui.btnSound.addEventListener('click', () => {
        this._toggleSound();
      });

      this.ui.btnPause.addEventListener('click', () => {
        this.audio.init();
        this.audio.playClick();
        if (this.state === STATES.PLAYING) {
          this.pauseGame();
        } else if (this.state === STATES.PAUSED) {
          this.resumeGame();
        }
      });

      document.getElementById('btn-resume').addEventListener('click', () => {
        this.audio.playClick();
        this.resumeGame();
      });

      document.getElementById('btn-pause-restart').addEventListener('click', () => {
        this.audio.playClick();
        this.startGame();
      });

      document.getElementById('btn-pause-menu').addEventListener('click', () => {
        this.audio.playClick();
        this.returnToMenu();
      });

      document.getElementById('btn-restart').addEventListener('click', () => {
        this.audio.playClick();
        this.startGame();
      });

      document.getElementById('btn-gameover-menu').addEventListener('click', () => {
        this.audio.playClick();
        this.returnToMenu();
      });
    }

    _toggleSound() {
      const enabled = this.audio.toggle();
      safeStorageSet(STORAGE_KEY_SOUND, enabled);
      this._syncSoundUI();
    }

    _syncSoundUI() {
      const on = this.audio.enabled;
      this.ui.btnSound.setAttribute('aria-pressed', String(on));
      this.ui.iconSoundOn.classList.toggle('hidden', !on);
      this.ui.iconSoundOff.classList.toggle('hidden', on);
      this.ui.menuSoundLabel.textContent = on ? 'SOUND: ON' : 'SOUND: OFF';
    }

    _showOverlay(targetState) {
      this.ui.overlayMenu.classList.toggle('hidden', targetState !== STATES.MENU);
      this.ui.overlayReady.classList.toggle('hidden', targetState !== STATES.READY);
      this.ui.overlayPause.classList.toggle('hidden', targetState !== STATES.PAUSED);
      this.ui.overlayGameOver.classList.toggle('hidden', targetState !== STATES.GAME_OVER);

      const showSubHud = targetState === STATES.PLAYING || targetState === STATES.PAUSED || targetState === STATES.READY;
      this.ui.subHud.classList.toggle('hidden', !showSubHud);
      this.ui.btnPause.disabled = !(targetState === STATES.PLAYING || targetState === STATES.PAUSED);
    }

    resetRunState() {
      this.player.reset(this.worldWidth, this.worldHeight);
      this.obstacles.length = 0;
      this.gems.length = 0;
      this.powerUps.length = 0;
      this.particles.length = 0;
      this.floatingTexts.length = 0;
      this.sectionMarkers.length = 0;

      this.score = 0;
      this.survivalTime = 0;
      this.lastSecondAwarded = 0;
      this.gemsCollected = 0;
      this.consecutiveGems = 0;
      this.multiplier = 1;
      this.comboWindowTimer = 0;
      this.baseScrollSpeed = 195;
      this.currentScrollSpeed = 195;
      this.distanceToNextSpawn = 90;
      this.powerUpSpawnCooldown = 8;
      this.shakeTime = 0;
      this.shakeIntensity = 0;
      this.readyTimer = 0;
      this.isNewRecord = false;

      this.keys.left = false;
      this.keys.right = false;
      this.activePointers.clear();

      this._updateScoreUI(false);
      this._updatePowerUpHUD();
    }

    startGame() {
      this.audio.init();
      this.resetRunState();
      this.state = STATES.READY;
      this._showOverlay(STATES.READY);
      this.audio.playStart();
    }

    _handleReadyInput() {
      if (this.state === STATES.READY) {
        this._beginActivePlay();
      }
    }

    _beginActivePlay() {
      if (this.state !== STATES.READY) return;
      this.state = STATES.PLAYING;
      this._showOverlay(STATES.PLAYING);
    }

    pauseGame() {
      if (this.state !== STATES.PLAYING) return;
      this.state = STATES.PAUSED;
      this.keys.left = false;
      this.keys.right = false;
      this.activePointers.clear();
      this._showOverlay(STATES.PAUSED);
    }

    resumeGame() {
      if (this.state !== STATES.PAUSED) return;
      this.state = STATES.PLAYING;
      this.lastFrameTime = performance.now();
      this._showOverlay(STATES.PLAYING);
    }

    returnToMenu() {
      this.resetRunState();
      this.state = STATES.MENU;
      this._showOverlay(STATES.MENU);
    }

    triggerGameOver() {
      this.state = STATES.GAME_OVER;
      this.audio.playCollision();
      this.audio.playGameOver();
      this._triggerShake(0.42, 11);
      this._spawnBurst(this.player.x, this.player.y, COLORS.pink, 28, 280);
      this._spawnBurst(this.player.x, this.player.y, COLORS.cyan, 16, 200);

      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        this.isNewRecord = true;
        safeStorageSet(STORAGE_KEY_BEST, this.bestScore);
      }

      this.ui.goScore.textContent = this.score;
      this.ui.goBest.textContent = this.bestScore;
      this.ui.goTime.textContent = `${this.survivalTime.toFixed(1)}s`;
      this.ui.goGems.textContent = this.gemsCollected;
      this.ui.newRecordBadge.classList.toggle('hidden', !this.isNewRecord);

      this._updateScoreUI(false);
      this._showOverlay(STATES.GAME_OVER);
    }

    _triggerShake(duration, intensity) {
      this.shakeTime = Math.max(this.shakeTime, duration);
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    }

    _spawnBurst(x, y, color, count, maxSpeed) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = randRange(maxSpeed * 0.25, maxSpeed);
        this.particles.push(
          new Particle(
            x,
            y,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed,
            color,
            randRange(1.8, 4.2),
            randRange(0.32, 0.72)
          )
        );
      }
      // Cap particle array to prevent unbounded growth
      if (this.particles.length > 220) {
        this.particles.splice(0, this.particles.length - 220);
      }
    }

    _addScore(points, bump = true) {
      this.score += points;
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        this.isNewRecord = true;
        safeStorageSet(STORAGE_KEY_BEST, this.bestScore);
      }
      this._updateScoreUI(bump);
    }

    _updateScoreUI(bump) {
      this.ui.hudScore.textContent = this.score;
      this.ui.hudBest.textContent = this.bestScore;
      this.ui.menuBest.textContent = this.bestScore;
      this.ui.hudGems.textContent = this.gemsCollected;
      this.ui.hudMulti.textContent = `${this.multiplier}x`;
      this.ui.hudTime.textContent = `${this.survivalTime.toFixed(1)}s`;

      if (bump) {
        this.ui.hudScore.classList.remove('bump');
        void this.ui.hudScore.offsetWidth;
        this.ui.hudScore.classList.add('bump');
      }
    }

    _updatePowerUpHUD() {
      const chips = [];
      if (this.player.shieldTimer > 0) {
        chips.push(`<div class="powerup-chip shield">🛡 SHIELD ${this.player.shieldTimer.toFixed(1)}s</div>`);
      }
      if (this.player.slowTimer > 0) {
        chips.push(`<div class="powerup-chip slow">⏱ SLOW ${this.player.slowTimer.toFixed(1)}s</div>`);
      }
      if (this.player.magnetTimer > 0) {
        chips.push(`<div class="powerup-chip magnet">🧲 MAGNET ${this.player.magnetTimer.toFixed(1)}s</div>`);
      }
      this.ui.powerupHud.innerHTML = chips.join('');
    }

    _getInputDirection() {
      let dir = 0;
      if (this.keys.left) dir -= 1;
      if (this.keys.right) dir += 1;

      if (this.activePointers.size > 0) {
        for (const side of this.activePointers.values()) {
          if (side === 'left') dir -= 1;
          else if (side === 'right') dir += 1;
        }
      }
      return clamp(dir, -1, 1);
    }

    /* ======================================================================
       PROCEDURAL OBSTACLE, GEM & POWER-UP GENERATION
       ====================================================================== */

    _spawnWave() {
      const diffTier = Math.floor(this.survivalTime / 15); // Every 15s
      const majorPhase = Math.floor(this.survivalTime / 60); // Every 60s
      const w = this.worldWidth;
      const spawnY = this.worldHeight + 48;

      // Safe gap narrows progressively from ~160px down to a fair 94px minimum
      const safeGap = Math.max(94, 160 - diffTier * 7);
      const movingSpeed = Math.min(3.4, 1.35 + diffTier * 0.22);

      // Choose pattern weighted by progression
      const roll = Math.random();
      let pattern = 'static';
      if (majorPhase >= 1 && roll < 0.22) {
        pattern = 'gauntlet';
      } else if (roll < 0.42) {
        pattern = 'narrow';
      } else if (diffTier >= 1 && roll < 0.68) {
        pattern = 'moving';
      } else if (roll < 0.86) {
        pattern = 'spike';
      }

      if (pattern === 'static') {
        const blockW = randRange(w * 0.26, Math.min(w - safeGap - 24, w * 0.56));
        const blockX = randRange(10, w - blockW - 10);
        this.obstacles.push(
          new Obstacle({
            kind: 'static',
            x: blockX,
            y: spawnY,
            w: blockW,
            h: 20,
            worldWidth: w,
            color: COLORS.blue
          })
        );

        // Place gem in open lane
        const gemX = blockX > w * 0.45 ? randRange(28, blockX - 24) : randRange(blockX + blockW + 24, w - 28);
        this.gems.push(new Gem(gemX, spawnY + 10));
      } else if (pattern === 'moving') {
        const blockW = randRange(w * 0.22, w * 0.34);
        const moveAxis = diffTier >= 3 && Math.random() < 0.3 ? 'y' : 'x';
        const baseX = randRange(24, w - blockW - 24);
        const maxAmp = moveAxis === 'x' ? Math.min(95, (w - blockW) * 0.4) : 34;

        this.obstacles.push(
          new Obstacle({
            kind: 'moving',
            x: baseX,
            y: spawnY,
            w: blockW,
            h: 20,
            moveAxis,
            moveAmp: maxAmp,
            moveSpeed: movingSpeed,
            phase: Math.random() * Math.PI * 2,
            worldWidth: w
          })
        );

        if (Math.random() < 0.85) {
          this.gems.push(new Gem(randRange(32, w - 32), spawnY - 42));
        }
      } else if (pattern === 'spike') {
        const spikeCount = diffTier >= 2 && Math.random() < 0.5 ? 2 : 1;
        const spikeW = 34;
        const spikeH = 30;
        const firstX = randRange(20, w - spikeW - 20);
        this.obstacles.push(
          new Obstacle({
            kind: 'spike',
            x: firstX,
            y: spawnY,
            w: spikeW,
            h: spikeH,
            spikeDir: 'up',
            worldWidth: w
          })
        );

        if (spikeCount === 2) {
          const secondX = firstX > w * 0.5 ? randRange(18, firstX - spikeW - 38) : randRange(firstX + spikeW + 38, w - spikeW - 18);
          if (secondX > 12 && secondX + spikeW < w - 12) {
            this.obstacles.push(
              new Obstacle({
                kind: 'spike',
                x: secondX,
                y: spawnY + 18,
                w: spikeW,
                h: spikeH,
                spikeDir: 'up',
                worldWidth: w
              })
            );
          }
        }

        const gemX = firstX > w * 0.5 ? randRange(30, firstX - 24) : randRange(firstX + spikeW + 24, w - 30);
        this.gems.push(new Gem(gemX, spawnY + 14));
      } else if (pattern === 'narrow') {
        const gapCenter = randRange(safeGap * 0.5 + 24, w - safeGap * 0.5 - 24);
        const leftW = Math.max(24, gapCenter - safeGap * 0.5);
        const rightX = gapCenter + safeGap * 0.5;
        const rightW = Math.max(24, w - rightX);

        this.obstacles.push(
          new Obstacle({
            kind: 'static',
            x: 0,
            y: spawnY,
            w: leftW,
            h: 22,
            worldWidth: w,
            color: COLORS.cyan
          }),
          new Obstacle({
            kind: 'static',
            x: rightX,
            y: spawnY,
            w: rightW,
            h: 22,
            worldWidth: w,
            color: COLORS.cyan
          })
        );

        // Track difficult section for +25 bonus points
        this.sectionMarkers.push({ y: spawnY + 22, awarded: false });
        this.gems.push(new Gem(gapCenter, spawnY + 11));
      } else if (pattern === 'gauntlet') {
        // Unlocked after 60s: staggered barrier + spike combo
        const gapCenter = randRange(safeGap * 0.6 + 20, w - safeGap * 0.6 - 20);
        const leftW = Math.max(20, gapCenter - safeGap * 0.55);
        const rightX = gapCenter + safeGap * 0.55;

        this.obstacles.push(
          new Obstacle({
            kind: 'static',
            x: 0,
            y: spawnY,
            w: leftW,
            h: 18,
            worldWidth: w,
            color: COLORS.purple
          }),
          new Obstacle({
            kind: 'static',
            x: rightX,
            y: spawnY,
            w: Math.max(20, w - rightX),
            h: 18,
            worldWidth: w,
            color: COLORS.purple
          }),
          new Obstacle({
            kind: 'spike',
            x: clamp(gapCenter - 16, 20, w - 52),
            y: spawnY + 95,
            w: 32,
            h: 28,
            spikeDir: 'up',
            worldWidth: w
          })
        );

        this.sectionMarkers.push({ y: spawnY + 123, awarded: false });
        this.gems.push(new Gem(gapCenter, spawnY + 46));
      }

      // Occasional Power-Up spawn
      if (this.powerUpSpawnCooldown <= 0 && Math.random() < 0.35) {
        const types = ['shield', 'slow', 'magnet'];
        const chosen = types[Math.floor(Math.random() * types.length)];
        this.powerUps.push(new PowerUp(randRange(36, w - 36), spawnY - 56, chosen));
        this.powerUpSpawnCooldown = randRange(11, 17);
      }

      // Vertical spacing between waves (tightens slightly with difficulty, capped fairly)
      const baseSpacing = Math.max(132, 215 - diffTier * 9);
      this.distanceToNextSpawn = randRange(baseSpacing * 0.88, baseSpacing * 1.15);
    }

    /* ======================================================================
       UPDATE & RENDER LOOP
       ====================================================================== */

    _loop(timestamp) {
      const rawDt = (timestamp - this.lastFrameTime) / 1000;
      this.lastFrameTime = timestamp;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      this._update(dt, timestamp / 1000);
      this._render(timestamp / 1000);

      this.rafId = requestAnimationFrame((ts) => this._loop(ts));
    }

    _update(dt, timeSec) {
      // Background stars always animate subtly on Menu/Ready/Playing/GameOver (paused freezes them)
      if (this.state !== STATES.PAUSED) {
        const starScroll = this.state === STATES.PLAYING ? this.currentScrollSpeed : 55;
        for (const star of this.stars) {
          star.y -= starScroll * star.speedFactor * dt;
          if (star.y < -4) {
            star.y = this.worldHeight + 4;
            star.x = Math.random() * this.worldWidth;
          }
        }
      }

      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
      }

      // Update particles & floating texts even during Game Over for explosion finish
      if (this.state !== STATES.PAUSED) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
          this.particles[i].update(dt);
          if (this.particles[i].life <= 0) this.particles.splice(i, 1);
        }
        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
          this.floatingTexts[i].update(dt);
          if (this.floatingTexts[i].life <= 0) this.floatingTexts.splice(i, 1);
        }
      }

      if (this.state === STATES.READY) {
        this.readyTimer += dt;
        if (this.readyTimer >= 1.5) {
          this._beginActivePlay();
        }
        return;
      }

      if (this.state !== STATES.PLAYING) return;

      // Survival time & 1 point per second survived
      this.survivalTime += dt;
      const wholeSeconds = Math.floor(this.survivalTime);
      if (wholeSeconds > this.lastSecondAwarded) {
        const diffSec = wholeSeconds - this.lastSecondAwarded;
        this.lastSecondAwarded = wholeSeconds;
        this._addScore(diffSec, false);
      }

      // Difficulty progression: +10% speed every 15s, capped at 2.1x
      const diffTier = Math.floor(this.survivalTime / 15);
      const speedMult = Math.min(2.1, Math.pow(1.1, diffTier));
      const slowFactor = this.player.slowTimer > 0 ? 0.52 : 1;
      this.currentScrollSpeed = this.baseScrollSpeed * speedMult * slowFactor;

      if (this.powerUpSpawnCooldown > 0) {
        this.powerUpSpawnCooldown -= dt;
      }

      // Combo window expiration
      if (this.consecutiveGems > 0) {
        this.comboWindowTimer -= dt;
        if (this.comboWindowTimer <= 0) {
          this.consecutiveGems = 0;
          this.multiplier = 1;
        }
      }

      // Update player
      const inputDir = this._getInputDirection();
      this.player.update(dt, inputDir, this.worldWidth, this.currentScrollSpeed);

      // Procedural spawning based on distance scrolled
      this.distanceToNextSpawn -= this.currentScrollSpeed * dt;
      if (this.distanceToNextSpawn <= 0) {
        this._spawnWave();
      }

      // Update obstacles & check collisions
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const obs = this.obstacles[i];
        obs.update(dt, this.currentScrollSpeed, this.survivalTime);

        if (this.player.invulnTimer <= 0 && obs.collidesWithPlayer(this.player)) {
          if (this.player.shieldTimer > 0) {
            // Shield absorbs one collision
            this.player.shieldTimer = 0;
            this.player.invulnTimer = 0.85;
            this.audio.playCollision();
            this._triggerShake(0.22, 6);
            this._spawnBurst(this.player.x, this.player.y, COLORS.cyan, 18, 220);
            this.floatingTexts.push(new FloatingText(this.player.x, this.player.y - 18, 'SHIELD SAVED!', COLORS.cyan));
          } else {
            this.triggerGameOver();
            return;
          }
        }

        if (obs.isOffscreen()) {
          this.obstacles.splice(i, 1);
        }
      }

      // Check difficult section markers (+25 bonus points)
      for (let i = this.sectionMarkers.length - 1; i >= 0; i--) {
        const marker = this.sectionMarkers[i];
        marker.y -= this.currentScrollSpeed * dt;
        if (!marker.awarded && marker.y < this.player.y - this.player.radius - 6) {
          marker.awarded = true;
          this._addScore(25, true);
          this.floatingTexts.push(new FloatingText(this.player.x, this.player.y - 24, '+25 CLEAR!', COLORS.gold));
        }
        if (marker.y < -40) {
          this.sectionMarkers.splice(i, 1);
        }
      }

      // Update gems & check collection
      for (let i = this.gems.length - 1; i >= 0; i--) {
        const gem = this.gems[i];
        gem.update(dt, this.currentScrollSpeed, this.player);

        const dist = Math.hypot(gem.x - this.player.x, gem.y - this.player.y);
        if (dist < this.player.radius + gem.radius + 4) {
          this.gemsCollected += 1;
          this.consecutiveGems += 1;
          this.comboWindowTimer = 5.0;

          if (this.consecutiveGems >= 10) {
            this.multiplier = 3;
          } else if (this.consecutiveGems >= 5) {
            this.multiplier = 2;
          } else {
            this.multiplier = 1;
          }

          let points = 10 * this.multiplier;
          if (this.consecutiveGems % 5 === 0) {
            points += 5;
            this.audio.playCombo();
            this.floatingTexts.push(
              new FloatingText(gem.x, gem.y - 16, `+${points} (${this.multiplier}x COMBO!)`, COLORS.gold)
            );
          } else {
            this.audio.playGem(this.consecutiveGems);
            this.floatingTexts.push(new FloatingText(gem.x, gem.y - 8, `+${points}`, COLORS.cyan));
          }

          this._addScore(points, true);
          this._spawnBurst(gem.x, gem.y, COLORS.cyan, 14, 175);
          this.gems.splice(i, 1);
          continue;
        }

        // Reset consecutive gem counter if missed
        if (gem.y + gem.radius < -12) {
          this.consecutiveGems = 0;
          this.multiplier = 1;
          this.gems.splice(i, 1);
        }
      }

      // Update power-ups & check collection
      for (let i = this.powerUps.length - 1; i >= 0; i--) {
        const pu = this.powerUps[i];
        pu.update(dt, this.currentScrollSpeed);

        const dist = Math.hypot(pu.x - this.player.x, pu.y - this.player.y);
        if (dist < this.player.radius + pu.radius + 4) {
          this.audio.playPowerUp();
          const color = pu.getColor();
          this._spawnBurst(pu.x, pu.y, color, 20, 210);

          if (pu.type === 'shield') {
            this.player.shieldTimer = 5.0;
            this.floatingTexts.push(new FloatingText(pu.x, pu.y - 12, 'SHIELD 5s', color));
          } else if (pu.type === 'slow') {
            this.player.slowTimer = 4.0;
            this.floatingTexts.push(new FloatingText(pu.x, pu.y - 12, 'SLOW-MO 4s', color));
          } else if (pu.type === 'magnet') {
            this.player.magnetTimer = 6.0;
            this.floatingTexts.push(new FloatingText(pu.x, pu.y - 12, 'MAGNET 6s', color));
          }

          this.powerUps.splice(i, 1);
          continue;
        }

        if (pu.y + pu.radius < -20) {
          this.powerUps.splice(i, 1);
        }
      }

      this._updateScoreUI(false);
      this._updatePowerUpHUD();
    }

    _render(timeSec) {
      const ctx = this.ctx;
      const w = this.worldWidth;
      const h = this.worldHeight;

      ctx.save();

      // Screen shake
      if (this.shakeTime > 0) {
        const mag = this.shakeIntensity * (this.shakeTime / 0.42);
        const sx = (Math.random() * 2 - 1) * mag;
        const sy = (Math.random() * 2 - 1) * mag;
        ctx.translate(sx, sy);
      }

      // Background gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, COLORS.bgTop);
      bgGrad.addColorStop(1, COLORS.bgBottom);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Subtle vertical speed grid lines
      ctx.strokeStyle = 'rgba(0, 243, 255, 0.04)';
      ctx.lineWidth = 1;
      const cols = 6;
      for (let i = 1; i < cols; i++) {
        const gx = (w / cols) * i;
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }

      // Starfield
      for (const star of this.stars) {
        ctx.fillStyle = `rgba(210, 230, 255, ${star.alpha})`;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Slow-motion tint
      if (this.player.slowTimer > 0 && this.state === STATES.PLAYING) {
        ctx.fillStyle = 'rgba(176, 38, 255, 0.08)';
        ctx.fillRect(0, 0, w, h);
      }

      // Draw entities
      for (const gem of this.gems) gem.draw(ctx);
      for (const pu of this.powerUps) pu.draw(ctx);
      for (const obs of this.obstacles) obs.draw(ctx);

      if (this.state !== STATES.GAME_OVER) {
        this.player.draw(ctx, timeSec);
      }

      for (const p of this.particles) p.draw(ctx);
      for (const ft of this.floatingTexts) ft.draw(ctx);

      ctx.restore();
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.neonDropGame = new Game();
  });
})();
