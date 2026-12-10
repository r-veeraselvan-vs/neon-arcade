(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_snakes_ladders_save_v1';
  const BOARD_PX = 600;
  const CELL_PX = BOARD_PX / 10;

  const LADDERS = {
    4: 25,
    13: 46,
    33: 49,
    42: 63,
    50: 69,
    62: 81,
    74: 92,
    84: 98
  };

  const SNAKES = {
    27: 5,
    40: 3,
    43: 18,
    54: 31,
    66: 45,
    76: 58,
    89: 53,
    99: 41
  };

  const THEMES = {
    cyber: {
      name: 'Neon Cyber City',
      cellA: '#13204a',
      cellB: '#0b122c',
      grid: 'rgba(0, 243, 255, 0.25)',
      num: 'rgba(226, 232, 240, 0.8)',
      ladder: '#22c55e',
      snake: '#ec4899'
    },
    space: {
      name: 'Space Adventure',
      cellA: '#1d113a',
      cellB: '#09071a',
      grid: 'rgba(168, 85, 247, 0.28)',
      num: 'rgba(216, 180, 254, 0.85)',
      ladder: '#38bdf8',
      snake: '#f97316'
    },
    classic: {
      name: 'Classic Board',
      cellA: '#f5e6c8',
      cellB: '#d9b98b',
      grid: 'rgba(92, 61, 30, 0.35)',
      num: 'rgba(40, 25, 10, 0.85)',
      ladder: '#15803d',
      snake: '#b91c1c'
    }
  };

  const TOKEN_COLORS = ['#00f3ff', '#ec4899', '#facc15', '#22c55e'];

  const ACHIEVEMENTS = [
    { id: 'firstWin', name: 'First Win', desc: 'Win your first match.' },
    { id: 'ladderMaster', name: 'Ladder Master', desc: 'Climb 10 ladders total.' },
    { id: 'luckySix', name: 'Lucky Six', desc: 'Roll a 6 on the neon dice.' },
    { id: 'snakeSurvivor', name: 'Snake Survivor', desc: 'Win a game after being bitten by a snake.' },
    { id: 'tenWins', name: 'Ten Victories', desc: 'Win 10 matches total.' }
  ];

  const DICE_PIPS = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8]
  };

  function squareToRowCol(sq) {
    if (sq <= 0) return { row: 9, col: -0.45 };
    const idx = sq - 1;
    const rowFromBottom = Math.floor(idx / 10);
    const row = 9 - rowFromBottom;
    const rem = idx % 10;
    const col = rowFromBottom % 2 === 0 ? rem : 9 - rem;
    return { row, col };
  }

  function squareCenter(sq) {
    const { row, col } = squareToRowCol(sq);
    return {
      x: (col + 0.5) * CELL_PX,
      y: (row + 0.5) * CELL_PX
    };
  }

  function loadSave() {
    const defaults = {
      stats: {
        gamesPlayed: 0,
        gamesWon: 0,
        fastestVictory: null,
        laddersClimbed: 0,
        snakeBites: 0,
        diceRolls: 0,
        winStreak: 0,
        bestStreak: 0
      },
      achievements: [],
      settings: {
        sfx: true,
        music: false,
        volume: 0.65,
        theme: 'cyber',
        snakeStyle: 'neon',
        diceStyle: 'neon',
        extraTurnOnSix: true
      }
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const p = JSON.parse(raw);
      return {
        ...defaults,
        stats: { ...defaults.stats, ...(p.stats || {}) },
        achievements: Array.isArray(p.achievements) ? p.achievements : [],
        settings: { ...defaults.settings, ...(p.settings || {}) }
      };
    } catch {
      return defaults;
    }
  }

  function persistSave(save) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(save)); } catch {}
  }

  class SoundFX {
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
    tone(f1, f2, dur, type = 'sine', gainVal = 0.14) {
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
        case 'dice': this.tone(360, 580, 0.12, 'triangle', 0.14); break;
        case 'step': this.tone(440, 520, 0.05, 'sine', 0.09); break;
        case 'ladder': this.tone(320, 960, 0.28, 'triangle', 0.16); break;
        case 'snake': this.tone(520, 130, 0.34, 'sawtooth', 0.15); break;
        case 'extra': this.tone(580, 880, 0.18, 'sine', 0.15); break;
        case 'victory': this.tone(440, 1040, 0.45, 'triangle', 0.2); break;
        case 'click': this.tone(520, 660, 0.05, 'sine', 0.08); break;
      }
    }
    startBgm() {
      this.stopBgm();
      if (!this.settings.music || this.settings.volume <= 0) return;
      const notes = [261.63, 329.63, 392, 523.25];
      this.bgmTimer = window.setInterval(() => {
        if (!this.settings.music || !this.ctx || this.ctx.state !== 'running') return;
        const n = notes[this.step % notes.length];
        this.step++;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n, now);
        g.gain.setValueAtTime(Math.max(0.001, 0.025 * this.settings.volume), now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.25);
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(now); osc.stop(now + 0.26);
      }, 360);
    }
    stopBgm() {
      if (this.bgmTimer) { clearInterval(this.bgmTimer); this.bgmTimer = null; }
    }
  }

  function createNeonSnakesLaddersGame(container, options = {}) {
    if (!container) throw new Error('Container element is required');
    const save = loadSave();
    const audio = new SoundFX(save.settings);

    const state = {
      mode: 'ai', // 'ai', 'local', 'team'
      aiCount: 1,
      localCount: 2,
      aiPersonality: 'normal', // 'beginner', 'normal', 'fast'
      playerNames: ['Player 1', 'Neon Bot', 'Cyber Bot', 'Pulse Bot'],
      playerColors: [...TOKEN_COLORS],
      players: [],
      turnIdx: 0,
      turnCount: 0,
      diceVal: 1,
      busy: false,
      paused: false,
      winner: null,
      modal: 'MENU', // MENU, MODE, PLAYERS, THEME, PAUSE, WINNER, STATS, SETTINGS, NONE
      confetti: [],
      rafId: 0,
      destroyed: false
    };

    container.innerHTML = `
      <header class="neon-snakes-header">
        <div class="neon-snakes-brand">
          <button type="button" class="neon-snakes-back-btn" data-ns="back" title="Back to Arcade">
            <span>←</span><span class="neon-snakes-btn-label">Arcade</span>
          </button>
          <div>
            <div class="neon-snakes-logo">SNAKE &amp; LADDERS</div>
            <div class="neon-snakes-subtitle">NEON BOARD ADVENTURE</div>
          </div>
        </div>
        <div class="neon-snakes-actions">
          <button type="button" class="neon-snakes-icon-btn" data-ns="menu"><span>☰</span><span class="neon-snakes-btn-label">Menu</span></button>
          <button type="button" class="neon-snakes-icon-btn" data-ns="sound"><span data-ns="soundIcon">${save.settings.sfx ? '🔊' : '🔇'}</span><span class="neon-snakes-btn-label">Sound</span></button>
          <button type="button" class="neon-snakes-icon-btn" data-ns="pause"><span>⏸</span><span class="neon-snakes-btn-label">Pause</span></button>
          <button type="button" class="neon-snakes-icon-btn" data-ns="restart"><span>↻</span><span class="neon-snakes-btn-label">Restart</span></button>
          <button type="button" class="neon-snakes-icon-btn" data-ns="settings"><span>⚙</span><span class="neon-snakes-btn-label">Settings</span></button>
        </div>
      </header>

      <div class="neon-snakes-workspace">
        <div class="neon-snakes-board-wrap">
          <canvas class="neon-snakes-canvas" width="${BOARD_PX}" height="${BOARD_PX}"></canvas>
        </div>

        <aside class="neon-snakes-side">
          <div class="neon-snakes-banner" data-ns="banner">Welcome to Neon Board Adventure!</div>
          <div class="neon-snakes-dice-panel">
            <div class="neon-snakes-dice-box" data-ns="diceBox"></div>
            <button type="button" class="neon-snakes-roll-btn" data-ns="rollBtn">🎲 ROLL DICE</button>
          </div>
          <div class="neon-snakes-players-list" data-ns="playersList"></div>
          <div style="font-size:11px;color:var(--ns-muted);display:flex;justify-content:space-between;">
            <span>Turn History</span>
            <span data-ns="ruleBadge">${save.settings.extraTurnOnSix ? '6 = Extra Turn' : 'Standard Turn'}</span>
          </div>
          <div class="neon-snakes-log" data-ns="log"></div>
        </aside>
      </div>

      <div class="neon-snakes-overlay" data-ns="overlay">
        <div class="neon-snakes-modal" data-ns="modal"></div>
      </div>
    `;

    const el = {
      canvas: container.querySelector('.neon-snakes-canvas'),
      banner: container.querySelector('[data-ns="banner"]'),
      diceBox: container.querySelector('[data-ns="diceBox"]'),
      rollBtn: container.querySelector('[data-ns="rollBtn"]'),
      playersList: container.querySelector('[data-ns="playersList"]'),
      log: container.querySelector('[data-ns="log"]'),
      ruleBadge: container.querySelector('[data-ns="ruleBadge"]'),
      overlay: container.querySelector('[data-ns="overlay"]'),
      modal: container.querySelector('[data-ns="modal"]'),
      soundIcon: container.querySelector('[data-ns="soundIcon"]')
    };

    const ctx = el.canvas.getContext('2d');

    function unlockAchievement(id) {
      if (!save.achievements.includes(id)) {
        save.achievements.push(id);
        persistSave(save);
      }
    }

    function addLog(msg) {
      const div = document.createElement('div');
      div.textContent = msg;
      el.log.prepend(div);
      while (el.log.children.length > 30) el.log.removeChild(el.log.lastChild);
    }

    function renderDice(val, rolling = false) {
      const styleCls = save.settings.diceStyle === 'gold' ? 'gold' : save.settings.diceStyle === 'classic' ? 'classic' : '';
      el.diceBox.className = `neon-snakes-dice-box ${styleCls} ${rolling ? 'rolling' : ''}`;
      const on = DICE_PIPS[val] || DICE_PIPS[1];
      let html = '';
      for (let i = 0; i < 9; i++) {
        html += `<div class="neon-snakes-pip ${on.includes(i) ? 'on' : ''}"></div>`;
      }
      el.diceBox.innerHTML = html;
    }

    function buildPlayers() {
      const list = [];
      if (state.mode === 'local') {
        for (let i = 0; i < state.localCount; i++) {
          list.push({ id: i, name: state.playerNames[i] || `Player ${i + 1}`, color: state.playerColors[i], pos: 0, visualX: -20, visualY: BOARD_PX - 20, isAI: false, bitten: false, team: null });
        }
      } else if (state.mode === 'team') {
        for (let i = 0; i < 4; i++) {
          const teamName = i % 2 === 0 ? 'Team Cyan' : 'Team Pink';
          list.push({ id: i, name: `${state.playerNames[i] || `P${i + 1}`} (${teamName})`, color: i % 2 === 0 ? '#00f3ff' : '#ec4899', pos: 0, visualX: -20, visualY: BOARD_PX - 20, isAI: false, bitten: false, team: teamName });
        }
      } else {
        list.push({ id: 0, name: state.playerNames[0] || 'You', color: state.playerColors[0], pos: 0, visualX: -20, visualY: BOARD_PX - 20, isAI: false, bitten: false, team: null });
        for (let i = 1; i <= state.aiCount; i++) {
          list.push({ id: i, name: state.playerNames[i] || `AI Bot ${i}`, color: state.playerColors[i], pos: 0, visualX: -20, visualY: BOARD_PX - 20, isAI: true, bitten: false, team: null });
        }
      }
      list.forEach((p, idx) => {
        const c = squareCenter(0);
        p.visualX = c.x + (idx % 2) * 10;
        p.visualY = c.y - Math.floor(idx / 2) * 10;
      });
      state.players = list;
    }

    function updateSideUI() {
      const cur = state.players[state.turnIdx];
      el.playersList.innerHTML = state.players.map((p, idx) => `
        <div class="neon-snakes-player-row ${idx === state.turnIdx && !state.winner ? 'active' : ''}">
          <span><span class="neon-snakes-dot" style="background:${p.color};box-shadow:0 0 8px ${p.color}"></span>${p.name}</span>
          <strong>Sq ${p.pos}</strong>
        </div>
      `).join('');

      el.ruleBadge.textContent = save.settings.extraTurnOnSix ? '6 = Extra Turn' : 'Standard Turn';
      el.rollBtn.disabled = state.busy || state.paused || !!state.winner || (cur && cur.isAI) || state.modal !== 'NONE';
    }

    function drawBoard() {
      const th = THEMES[save.settings.theme] || THEMES.cyber;
      ctx.clearRect(0, 0, BOARD_PX, BOARD_PX);

      // Squares 1..100
      for (let sq = 1; sq <= 100; sq++) {
        const { row, col } = squareToRowCol(sq);
        const x = col * CELL_PX;
        const y = row * CELL_PX;
        ctx.fillStyle = (row + col) % 2 === 0 ? th.cellA : th.cellB;
        ctx.fillRect(x, y, CELL_PX, CELL_PX);
        ctx.strokeStyle = th.grid;
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, CELL_PX, CELL_PX);

        ctx.fillStyle = sq === 100 ? '#facc15' : th.num;
        ctx.font = sq === 100 ? 'bold 13px sans-serif' : 'bold 11px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(String(sq), x + 4, y + 4);
      }

      // Ladders
      Object.entries(LADDERS).forEach(([startStr, end]) => {
        const a = squareCenter(Number(startStr));
        const b = squareCenter(end);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        const nx = (-dy / len) * 9;
        const ny = (dx / len) * 9;

        ctx.save();
        ctx.strokeStyle = th.ladder;
        ctx.shadowColor = th.ladder;
        ctx.shadowBlur = 10;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(a.x + nx, a.y + ny);
        ctx.lineTo(b.x + nx, b.y + ny);
        ctx.moveTo(a.x - nx, a.y - ny);
        ctx.lineTo(b.x - nx, b.y - ny);
        ctx.stroke();

        const rungs = Math.max(4, Math.floor(len / 22));
        ctx.lineWidth = 3;
        for (let i = 1; i < rungs; i++) {
          const t = i / rungs;
          const rx = a.x + dx * t;
          const ry = a.y + dy * t;
          ctx.beginPath();
          ctx.moveTo(rx + nx, ry + ny);
          ctx.lineTo(rx - nx, ry - ny);
          ctx.stroke();
        }
        ctx.restore();
      });

      // Snakes
      Object.entries(SNAKES).forEach(([headStr, tail]) => {
        const h = squareCenter(Number(headStr));
        const t = squareCenter(tail);
        const mx = (h.x + t.x) / 2;
        const my = (h.y + t.y) / 2;
        const cp1x = mx + 36;
        const cp1y = (h.y + my) / 2;
        const cp2x = mx - 36;
        const cp2y = (my + t.y) / 2;

        ctx.save();
        const sColor = save.settings.snakeStyle === 'circuit' ? '#a855f7' : save.settings.snakeStyle === 'classic' ? '#dc2626' : th.snake;
        ctx.strokeStyle = sColor;
        ctx.shadowColor = sColor;
        ctx.shadowBlur = 10;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(h.x, h.y);
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, t.x, t.y);
        ctx.stroke();

        // Snake head
        ctx.fillStyle = sColor;
        ctx.beginPath();
        ctx.arc(h.x, h.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(h.x - 3, h.y - 2, 2, 0, Math.PI * 2);
        ctx.arc(h.x + 3, h.y - 2, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Tokens
      state.players.forEach((p, idx) => {
        const samePosPlayers = state.players.filter((o) => o.pos === p.pos && !state.busy);
        const sameIdx = samePosPlayers.indexOf(p);
        let ox = 0, oy = 0;
        if (!state.busy && samePosPlayers.length > 1) {
          const ang = (Math.PI * 2 * sameIdx) / samePosPlayers.length;
          ox = Math.cos(ang) * 9;
          oy = Math.sin(ang) * 9;
        }
        ctx.save();
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.visualX + ox, p.visualY + oy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#050714';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(idx + 1), p.visualX + ox, p.visualY + oy);
        ctx.restore();
      });

      // Confetti
      state.confetti.forEach((c) => {
        ctx.fillStyle = c.color;
        ctx.fillRect(c.x, c.y, c.size, c.size);
      });
    }

    function animateValue(durationMs, onFrame) {
      return new Promise((resolve) => {
        const start = performance.now();
        function step(now) {
          if (state.destroyed) { resolve(); return; }
          const t = Math.min(1, (now - start) / durationMs);
          onFrame(t);
          if (t < 1) requestAnimationFrame(step);
          else resolve();
        }
        requestAnimationFrame(step);
      });
    }

    async function movePlayerAnimated(player, targetSq, duration = 220) {
      const startX = player.visualX;
      const startY = player.visualY;
      const end = squareCenter(targetSq);
      await animateValue(duration, (t) => {
        player.visualX = startX + (end.x - startX) * t;
        player.visualY = startY + (end.y - startY) * t;
      });
      player.pos = targetSq;
      player.visualX = end.x;
      player.visualY = end.y;
    }

    async function handleRoll() {
      if (state.busy || state.paused || state.winner || state.modal !== 'NONE') return;
      const player = state.players[state.turnIdx];
      if (!player) return;

      state.busy = true;
      updateSideUI();
      audio.ensure();
      audio.play('dice');

      const rollTicks = state.aiPersonality === 'fast' && player.isAI ? 4 : 7;
      for (let i = 0; i < rollTicks; i++) {
        renderDice(1 + Math.floor(Math.random() * 6), true);
        await new Promise((r) => setTimeout(r, 55));
      }

      const roll = 1 + Math.floor(Math.random() * 6);
      state.diceVal = roll;
      renderDice(roll, false);
      state.turnCount++;
      save.stats.diceRolls++;
      if (roll === 6) unlockAchievement('luckySix');
      persistSave(save);

      el.banner.textContent = `${player.name} rolled a ${roll}!`;
      addLog(`${player.name} rolled ${roll}`);

      const stepMs = player.isAI && state.aiPersonality === 'fast' ? 110 : 175;
      if (player.pos + roll > 100) {
        el.banner.textContent = `${player.name} overshot 100! Stay at ${player.pos}.`;
        addLog(`${player.name} overshot 100 (needs ${100 - player.pos})`);
        await new Promise((r) => setTimeout(r, 420));
      } else {
        for (let s = 1; s <= roll; s++) {
          audio.play('step');
          await movePlayerAnimated(player, player.pos + 1, stepMs);
          updateSideUI();
        }

        if (LADDERS[player.pos]) {
          const dest = LADDERS[player.pos];
          el.banner.textContent = `🪜 ${player.name} climbs ladder ${player.pos} → ${dest}!`;
          addLog(`Ladder: ${player.pos} → ${dest}`);
          audio.play('ladder');
          save.stats.laddersClimbed++;
          if (save.stats.laddersClimbed >= 10) unlockAchievement('ladderMaster');
          persistSave(save);
          await movePlayerAnimated(player, dest, 440);
        } else if (SNAKES[player.pos]) {
          const dest = SNAKES[player.pos];
          el.banner.textContent = `🐍 Snake bite! ${player.name} slides ${player.pos} → ${dest}!`;
          addLog(`Snake: ${player.pos} → ${dest}`);
          audio.play('snake');
          player.bitten = true;
          save.stats.snakeBites++;
          persistSave(save);
          await movePlayerAnimated(player, dest, 480);
        }
      }

      updateSideUI();

      // Victory check
      if (player.pos === 100) {
        state.winner = player;
        audio.play('victory');
        el.banner.textContent = `🏆 ${player.team ? `${player.team} (${player.name})` : player.name} WINS!`;
        addLog(`🏆 ${player.name} reached Square 100!`);

        save.stats.gamesPlayed++;
        if (!player.isAI) {
          save.stats.gamesWon++;
          save.stats.winStreak++;
          if (save.stats.winStreak > save.stats.bestStreak) save.stats.bestStreak = save.stats.winStreak;
          if (!save.stats.fastestVictory || state.turnCount < save.stats.fastestVictory) {
            save.stats.fastestVictory = state.turnCount;
          }
          unlockAchievement('firstWin');
          if (player.bitten) unlockAchievement('snakeSurvivor');
          if (save.stats.gamesWon >= 10) unlockAchievement('tenWins');
        } else {
          save.stats.winStreak = 0;
        }
        persistSave(save);

        for (let i = 0; i < 80; i++) {
          state.confetti.push({
            x: Math.random() * BOARD_PX,
            y: Math.random() * BOARD_PX * 0.4,
            vy: 80 + Math.random() * 140,
            vx: (Math.random() - 0.5) * 90,
            size: 5 + Math.random() * 6,
            color: TOKEN_COLORS[i % TOKEN_COLORS.length]
          });
        }

        state.busy = false;
        state.modal = 'WINNER';
        renderModal();
        updateSideUI();

        if (typeof options.onGameOver === 'function') {
          options.onGameOver({ winner: player.name, turns: state.turnCount });
        }
        if (typeof options.onScoreChange === 'function') {
          options.onScoreChange(save.stats.gamesWon);
        }
        return;
      }

      // Extra turn on 6
      if (roll === 6 && save.settings.extraTurnOnSix) {
        audio.play('extra');
        el.banner.textContent = `⚡ Lucky 6! ${player.name} gets an Extra Turn!`;
        addLog(`${player.name} earned an Extra Turn!`);
      } else {
        state.turnIdx = (state.turnIdx + 1) % state.players.length;
        if (typeof options.onTurnChange === 'function') options.onTurnChange(state.players[state.turnIdx]);
      }

      state.busy = false;
      updateSideUI();

      const nextP = state.players[state.turnIdx];
      if (nextP && nextP.isAI && !state.paused && state.modal === 'NONE') {
        const delay = state.aiPersonality === 'fast' ? 260 : state.aiPersonality === 'beginner' ? 700 : 480;
        setTimeout(() => {
          if (!state.destroyed && !state.paused && state.modal === 'NONE') handleRoll();
        }, delay);
      }
    }

    function startMatch() {
      state.winner = null;
      state.turnIdx = 0;
      state.turnCount = 0;
      state.busy = false;
      state.paused = false;
      state.confetti = [];
      el.log.innerHTML = '';
      buildPlayers();
      renderDice(1, false);
      state.modal = 'NONE';
      el.banner.textContent = `${state.players[0].name}'s turn! Roll the dice.`;
      renderModal();
      updateSideUI();
      if (save.settings.music) audio.startBgm();
    }

    function renderModal() {
      if (state.modal === 'NONE') {
        el.overlay.classList.add('hidden');
        return;
      }
      el.overlay.classList.remove('hidden');
      const m = el.modal;

      if (state.modal === 'MENU') {
        m.innerHTML = `
          <h1 class="neon-snakes-modal-title">SNAKE &amp; LADDERS</h1>
          <p class="neon-snakes-modal-sub">Neon Board Adventure • Race to Square 100</p>
          <div class="neon-snakes-btn-row">
            <button type="button" class="neon-snakes-btn primary" data-ns-act="quick">⚡ Quick Game (1v1 AI)</button>
          </div>
          <div class="neon-snakes-btn-row">
            <button type="button" class="neon-snakes-btn" data-ns-act="modes">Game Modes</button>
            <button type="button" class="neon-snakes-btn" data-ns-act="players">Player Setup</button>
            <button type="button" class="neon-snakes-btn" data-ns-act="themes">Themes</button>
            <button type="button" class="neon-snakes-btn" data-ns-act="stats">Statistics</button>
            <button type="button" class="neon-snakes-btn" data-ns-act="settings">Settings</button>
          </div>
        `;
      } else if (state.modal === 'MODE') {
        m.innerHTML = `
          <h2 class="neon-snakes-modal-title">GAME MODE</h2>
          <div class="neon-snakes-grid">
            <button type="button" class="neon-snakes-card ${state.mode === 'ai' ? 'selected' : ''}" data-ns-mode="ai"><strong>Play vs AI</strong><span style="font-size:11px;color:var(--ns-muted)">1 Human vs 1–3 AI Bots</span></button>
            <button type="button" class="neon-snakes-card ${state.mode === 'local' ? 'selected' : ''}" data-ns-mode="local"><strong>Local Multiplayer</strong><span style="font-size:11px;color:var(--ns-muted)">2–4 Players on one device</span></button>
            <button type="button" class="neon-snakes-card ${state.mode === 'team' ? 'selected' : ''}" data-ns-mode="team"><strong>Team Mode (2v2)</strong><span style="font-size:11px;color:var(--ns-muted)">Team Cyan vs Team Pink</span></button>
          </div>
          ${state.mode === 'ai' ? `
            <div class="neon-snakes-btn-row">
              ${[1, 2, 3].map((n) => `<button type="button" class="neon-snakes-btn ${state.aiCount === n ? 'primary' : ''}" data-ns-aic="${n}">${n} AI</button>`).join('')}
            </div>
            <div class="neon-snakes-btn-row">
              ${['beginner', 'normal', 'fast'].map((p) => `<button type="button" class="neon-snakes-btn ${state.aiPersonality === p ? 'primary' : ''}" data-ns-aip="${p}">${p.toUpperCase()} AI</button>`).join('')}
            </div>
          ` : state.mode === 'local' ? `
            <div class="neon-snakes-btn-row">
              ${[2, 3, 4].map((n) => `<button type="button" class="neon-snakes-btn ${state.localCount === n ? 'primary' : ''}" data-ns-loc="${n}">${n} Players</button>`).join('')}
            </div>
          ` : ''}
          <div class="neon-snakes-btn-row">
            <button type="button" class="neon-snakes-btn primary" data-ns-act="start">▶ START MATCH</button>
            <button type="button" class="neon-snakes-btn" data-ns-act="menu">Back</button>
          </div>
        `;
      } else if (state.modal === 'PLAYERS') {
        m.innerHTML = `
          <h2 class="neon-snakes-modal-title">PLAYER SETUP</h2>
          ${[0, 1, 2, 3].map((i) => `
            <div style="display:flex;gap:8px;align-items:center;">
              <span class="neon-snakes-dot" style="background:${state.playerColors[i]}"></span>
              <input type="text" class="neon-snakes-input" data-ns-pname="${i}" value="${state.playerNames[i]}" maxlength="16" />
            </div>
          `).join('')}
          <div class="neon-snakes-btn-row">
            <button type="button" class="neon-snakes-btn primary" data-ns-act="start">▶ START MATCH</button>
            <button type="button" class="neon-snakes-btn" data-ns-act="menu">Back</button>
          </div>
        `;
      } else if (state.modal === 'THEME') {
        m.innerHTML = `
          <h2 class="neon-snakes-modal-title">BOARD &amp; STYLE</h2>
          <div class="neon-snakes-grid">
            ${Object.entries(THEMES).map(([k, t]) => `<button type="button" class="neon-snakes-card ${save.settings.theme === k ? 'selected' : ''}" data-ns-th="${k}"><strong>${t.name}</strong></button>`).join('')}
          </div>
          <div class="neon-snakes-btn-row">
            ${['neon', 'circuit', 'classic'].map((s) => `<button type="button" class="neon-snakes-btn ${save.settings.snakeStyle === s ? 'primary' : ''}" data-ns-snk="${s}">Snakes: ${s.toUpperCase()}</button>`).join('')}
          </div>
          <div class="neon-snakes-btn-row">
            ${['neon', 'gold', 'classic'].map((d) => `<button type="button" class="neon-snakes-btn ${save.settings.diceStyle === d ? 'primary' : ''}" data-ns-dic="${d}">Dice: ${d.toUpperCase()}</button>`).join('')}
          </div>
          <div class="neon-snakes-btn-row">
            <button type="button" class="neon-snakes-btn" data-ns-act="menu">Back</button>
          </div>
        `;
      } else if (state.modal === 'STATS') {
        m.innerHTML = `
          <h2 class="neon-snakes-modal-title">STATISTICS</h2>
          <p class="neon-snakes-modal-sub">Played: ${save.stats.gamesPlayed} • Won: ${save.stats.gamesWon} • Ladders: ${save.stats.laddersClimbed} • Snakes: ${save.stats.snakeBites} • Rolls: ${save.stats.diceRolls}</p>
          <div class="neon-snakes-grid">
            ${ACHIEVEMENTS.map((a) => {
              const ok = save.achievements.includes(a.id);
              return `<div class="neon-snakes-card ${ok ? 'selected' : ''}"><strong>${ok ? '🏆' : '🔒'} ${a.name}</strong><span style="font-size:11px;color:var(--ns-muted)">${a.desc}</span></div>`;
            }).join('')}
          </div>
          <div class="neon-snakes-btn-row">
            <button type="button" class="neon-snakes-btn" data-ns-act="menu">Back</button>
          </div>
        `;
      } else if (state.modal === 'SETTINGS') {
        m.innerHTML = `
          <h2 class="neon-snakes-modal-title">SETTINGS</h2>
          <div class="neon-snakes-btn-row">
            <button type="button" class="neon-snakes-btn" data-ns-set="sfx">SFX: ${save.settings.sfx ? 'ON' : 'OFF'}</button>
            <button type="button" class="neon-snakes-btn" data-ns-set="music">Music: ${save.settings.music ? 'ON' : 'OFF'}</button>
            <button type="button" class="neon-snakes-btn" data-ns-set="extra6">Extra Turn on 6: ${save.settings.extraTurnOnSix ? 'ON' : 'OFF'}</button>
          </div>
          <div class="neon-snakes-btn-row">
            <button type="button" class="neon-snakes-btn" data-ns-act="close">Done</button>
          </div>
        `;
      } else if (state.modal === 'PAUSE') {
        m.innerHTML = `
          <h2 class="neon-snakes-modal-title">PAUSED</h2>
          <div class="neon-snakes-btn-row">
            <button type="button" class="neon-snakes-btn primary" data-ns-act="resume">▶ RESUME</button>
            <button type="button" class="neon-snakes-btn" data-ns-act="start">↻ RESTART</button>
            <button type="button" class="neon-snakes-btn" data-ns-act="menu">Main Menu</button>
          </div>
        `;
      } else if (state.modal === 'WINNER') {
        m.innerHTML = `
          <h2 class="neon-snakes-modal-title">VICTORY!</h2>
          <p class="neon-snakes-modal-sub">${state.winner?.name} reached Square 100 in ${state.turnCount} total rolls!</p>
          <div class="neon-snakes-btn-row">
            <button type="button" class="neon-snakes-btn primary" data-ns-act="start">↻ PLAY AGAIN</button>
            <button type="button" class="neon-snakes-btn" data-ns-act="menu">Main Menu</button>
          </div>
        `;
      }
    }

    container.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ns]');
      if (!btn) return;
      const a = btn.getAttribute('data-ns');
      if (a === 'back') {
        if (typeof options.onExit === 'function') options.onExit();
        else window.location.href = '../../index.html';
      } else if (a === 'menu') { state.modal = 'MENU'; renderModal(); }
      else if (a === 'sound') {
        save.settings.sfx = !save.settings.sfx;
        el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇';
        if (!save.settings.sfx) audio.stopBgm();
        persistSave(save);
      } else if (a === 'pause') {
        state.paused = true;
        state.modal = 'PAUSE';
        renderModal();
        updateSideUI();
      } else if (a === 'restart') { startMatch(); }
      else if (a === 'settings') { state.modal = 'SETTINGS'; renderModal(); }
      else if (a === 'rollBtn') { handleRoll(); }
    });

    el.modal.addEventListener('click', (e) => {
      const act = e.target.closest('[data-ns-act]')?.getAttribute('data-ns-act');
      if (act) {
        audio.play('click');
        if (act === 'quick') { state.mode = 'ai'; state.aiCount = 1; startMatch(); }
        else if (act === 'start') { startMatch(); }
        else if (act === 'modes') { state.modal = 'MODE'; renderModal(); }
        else if (act === 'players') { state.modal = 'PLAYERS'; renderModal(); }
        else if (act === 'themes') { state.modal = 'THEME'; renderModal(); }
        else if (act === 'stats') { state.modal = 'STATS'; renderModal(); }
        else if (act === 'settings') { state.modal = 'SETTINGS'; renderModal(); }
        else if (act === 'menu') { state.modal = 'MENU'; renderModal(); }
        else if (act === 'resume' || act === 'close') { state.paused = false; state.modal = 'NONE'; renderModal(); updateSideUI(); }
        return;
      }

      const md = e.target.closest('[data-ns-mode]')?.getAttribute('data-ns-mode');
      if (md) { state.mode = md; renderModal(); return; }
      const aic = e.target.closest('[data-ns-aic]')?.getAttribute('data-ns-aic');
      if (aic) { state.aiCount = Number(aic); renderModal(); return; }
      const aip = e.target.closest('[data-ns-aip]')?.getAttribute('data-ns-aip');
      if (aip) { state.aiPersonality = aip; renderModal(); return; }
      const loc = e.target.closest('[data-ns-loc]')?.getAttribute('data-ns-loc');
      if (loc) { state.localCount = Number(loc); renderModal(); return; }
      const th = e.target.closest('[data-ns-th]')?.getAttribute('data-ns-th');
      if (th) { save.settings.theme = th; persistSave(save); renderModal(); return; }
      const snk = e.target.closest('[data-ns-snk]')?.getAttribute('data-ns-snk');
      if (snk) { save.settings.snakeStyle = snk; persistSave(save); renderModal(); return; }
      const dic = e.target.closest('[data-ns-dic]')?.getAttribute('data-ns-dic');
      if (dic) { save.settings.diceStyle = dic; renderDice(state.diceVal); persistSave(save); renderModal(); return; }
      const st = e.target.closest('[data-ns-set]')?.getAttribute('data-ns-set');
      if (st) {
        if (st === 'sfx') { save.settings.sfx = !save.settings.sfx; el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇'; }
        else if (st === 'music') { save.settings.music = !save.settings.music; if (save.settings.music) audio.startBgm(); else audio.stopBgm(); }
        else if (st === 'extra6') { save.settings.extraTurnOnSix = !save.settings.extraTurnOnSix; updateSideUI(); }
        persistSave(save);
        renderModal();
      }
    });

    el.modal.addEventListener('input', (e) => {
      if (e.target.matches('[data-ns-pname]')) {
        const idx = Number(e.target.getAttribute('data-ns-pname'));
        state.playerNames[idx] = e.target.value;
      }
    });

    let lastTs = 0;
    function frame(ts) {
      if (state.destroyed) return;
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0;
      lastTs = ts;
      state.confetti.forEach((c) => {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        if (c.y > BOARD_PX) c.y = -10;
      });
      drawBoard();
      state.rafId = requestAnimationFrame(frame);
    }

    buildPlayers();
    renderDice(1, false);
    updateSideUI();
    renderModal();
    state.rafId = requestAnimationFrame(frame);

    return {
      start: startMatch,
      pause: () => { state.paused = true; state.modal = 'PAUSE'; renderModal(); updateSideUI(); },
      resume: () => { state.paused = false; state.modal = 'NONE'; renderModal(); updateSideUI(); },
      restart: startMatch,
      destroy: () => {
        state.destroyed = true;
        cancelAnimationFrame(state.rafId);
        audio.stopBgm();
        container.innerHTML = '';
      }
    };
  }

  global.createNeonSnakesLaddersGame = createNeonSnakesLaddersGame;
})(window);
