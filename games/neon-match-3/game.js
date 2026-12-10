(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_match3_save_v1';

  const GEM_ICONS = {
    ruby: '◆',
    sapphire: '●',
    emerald: '▲',
    amber: '★',
    amethyst: '⬡',
    diamond: '✦',
    key: '🔑'
  };

  const SPECIAL_BADGES = {
    row: '↔',
    col: '↕',
    bomb: '💣',
    rainbow: '🌈',
    cross: '✚',
    mega: '✴'
  };

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function loadSave() {
    const defaults = {
      unlockedLevel: 1,
      bestScore: 0,
      stars: {},
      boosters: { hammer: 3, shuffle: 3 },
      dailyRewardDate: '',
      settings: { sfx: true, highContrast: false, volume: 0.65 }
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const p = JSON.parse(raw);
      return {
        ...defaults,
        ...p,
        stars: p.stars || {},
        boosters: { ...defaults.boosters, ...(p.boosters || {}) },
        settings: { ...defaults.settings, ...(p.settings || {}) }
      };
    } catch {
      return defaults;
    }
  }

  function persistSave(save) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(save)); } catch {}
  }

  class MatchAudio {
    constructor(settings) {
      this.settings = settings;
      this.ctx = null;
    }
    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    }
    tone(f1, f2, dur, type = 'sine', gainVal = 0.13) {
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
        case 'match': this.tone(480, 880, 0.12, 'triangle', 0.14); break;
        case 'bad': this.tone(240, 140, 0.12, 'sawtooth', 0.12); break;
        case 'win': this.tone(440, 1040, 0.35, 'triangle', 0.18); break;
        case 'click': this.tone(520, 640, 0.05, 'sine', 0.08); break;
      }
    }
  }

  function createNeonMatch3Game(container, options = {}) {
    if (!container) throw new Error('Container element is required');
    const LEVELS = global.NEON_MATCH3_LEVELS || [];
    const Engine = global.NeonMatch3Engine;
    const save = loadSave();
    const audio = new MatchAudio(save.settings);

    const state = {
      engine: new Engine(),
      mode: 'campaign', // campaign, endless, timetrial, daily, move
      levelIdx: 0,
      selected: null,
      hintPair: null,
      hammerActive: false,
      timeLeft: 60,
      idleSec: 0,
      paused: false,
      modal: 'MENU', // MENU, LEVELS, MODES, SETTINGS, PAUSE, LEVEL_WIN, GAMEOVER, NONE
      timerId: null,
      destroyed: false
    };

    container.innerHTML = `
      <header class="neon-m3-header">
        <div class="neon-m3-brand">
          <button type="button" class="neon-m3-back-btn" data-nm3="back" title="Back to Arcade">
            <span>←</span><span class="neon-m3-btn-label">Arcade</span>
          </button>
          <div>
            <div class="neon-m3-logo">NEON MATCH-3</div>
            <div class="neon-m3-subtitle">CRYSTAL CASCADE</div>
          </div>
        </div>
        <div class="neon-m3-actions">
          <button type="button" class="neon-m3-icon-btn" data-nm3="levels"><span>🗺</span><span class="neon-m3-btn-label">Levels</span></button>
          <button type="button" class="neon-m3-icon-btn" data-nm3="sound"><span data-nm3="soundIcon">${save.settings.sfx ? '🔊' : '🔇'}</span><span class="neon-m3-btn-label">Sound</span></button>
          <button type="button" class="neon-m3-icon-btn" data-nm3="pause"><span>⏸</span><span class="neon-m3-btn-label">Pause</span></button>
          <button type="button" class="neon-m3-icon-btn" data-nm3="restart"><span>↻</span><span class="neon-m3-btn-label">Restart</span></button>
          <button type="button" class="neon-m3-icon-btn" data-nm3="settings"><span>⚙</span><span class="neon-m3-btn-label">Settings</span></button>
        </div>
      </header>

      <div class="neon-m3-hud">
        <div class="neon-m3-stat"><span>Score</span><strong data-nm3="score">0</strong></div>
        <div class="neon-m3-stat"><span data-nm3="movesLbl">Moves</span><strong data-nm3="moves">20</strong></div>
        <div class="neon-m3-stat"><span>Level</span><strong data-nm3="level">1</strong></div>
        <div class="neon-m3-stat"><span data-nm3="objLbl">Goal</span><strong data-nm3="objVal">0%</strong></div>
      </div>

      <div class="neon-m3-progress-wrap"><div class="neon-m3-progress-bar" data-nm3="progBar"></div></div>

      <main class="neon-m3-board-wrap">
        <div class="neon-m3-board" data-nm3="board"></div>
      </main>

      <div class="neon-m3-boosters">
        <button type="button" class="neon-m3-btn" data-nm3="hammer">🔨 Hammer (<span data-nm3="hamCnt">${save.boosters.hammer}</span>)</button>
        <button type="button" class="neon-m3-btn" data-nm3="shuffle">🔀 Shuffle (<span data-nm3="shufCnt">${save.boosters.shuffle}</span>)</button>
        <button type="button" class="neon-m3-btn" data-nm3="undo">↶ Undo</button>
        <button type="button" class="neon-m3-btn" data-nm3="hint">💡 Hint</button>
      </div>

      <div class="neon-m3-overlay" data-nm3="overlay">
        <div class="neon-m3-modal" data-nm3="modal"></div>
      </div>
    `;

    const el = {
      score: container.querySelector('[data-nm3="score"]'),
      movesLbl: container.querySelector('[data-nm3="movesLbl"]'),
      moves: container.querySelector('[data-nm3="moves"]'),
      level: container.querySelector('[data-nm3="level"]'),
      objLbl: container.querySelector('[data-nm3="objLbl"]'),
      objVal: container.querySelector('[data-nm3="objVal"]'),
      progBar: container.querySelector('[data-nm3="progBar"]'),
      board: container.querySelector('[data-nm3="board"]'),
      hamCnt: container.querySelector('[data-nm3="hamCnt"]'),
      shufCnt: container.querySelector('[data-nm3="shufCnt"]'),
      hammerBtn: container.querySelector('[data-nm3="hammer"]'),
      overlay: container.querySelector('[data-nm3="overlay"]'),
      modal: container.querySelector('[data-nm3="modal"]'),
      soundIcon: container.querySelector('[data-nm3="soundIcon"]')
    };

    function startLevel(idx, mode = state.mode) {
      state.mode = mode;
      state.levelIdx = idx % LEVELS.length;
      state.engine.initLevel(LEVELS[state.levelIdx], mode);
      state.selected = null;
      state.hintPair = null;
      state.hammerActive = false;
      state.timeLeft = 60;
      state.idleSec = 0;
      state.paused = false;
      state.modal = 'NONE';
      renderAll();
      renderModal();
    }

    function renderAll() {
      const eng = state.engine;
      const prog = eng.getObjectiveProgress();

      el.score.textContent = String(eng.score);
      el.movesLbl.textContent = state.mode === 'timetrial' ? 'Time' : state.mode === 'endless' ? 'Mode' : 'Moves';
      el.moves.textContent = state.mode === 'timetrial' ? `${Math.max(0, Math.ceil(state.timeLeft))}s` : state.mode === 'endless' ? '∞' : String(eng.movesLeft);
      el.level.textContent = String(eng.level?.id || 1);
      el.objLbl.textContent = eng.level?.objective?.label || 'Goal';
      el.objVal.textContent = prog.text;
      el.progBar.style.width = `${prog.pct}%`;
      el.hamCnt.textContent = String(save.boosters.hammer);
      el.shufCnt.textContent = String(save.boosters.shuffle);
      el.hammerBtn.classList.toggle('active', state.hammerActive);

      el.board.innerHTML = '';
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const cell = eng.grid[r][c];
          const div = document.createElement('button');
          div.type = 'button';
          const cls = ['neon-m3-tile'];
          if (cell?.gem) cls.push(cell.gem);
          if (cell?.obstacle) cls.push(`obs-${cell.obstacle}`);
          if (state.selected && state.selected.r === r && state.selected.c === c) cls.push('selected');
          if (state.hintPair && ((state.hintPair.r1 === r && state.hintPair.c1 === c) || (state.hintPair.r2 === r && state.hintPair.c2 === c))) {
            cls.push('hint');
          }
          div.className = cls.join(' ');
          div.dataset.r = r;
          div.dataset.c = c;

          if (cell?.obstacle === 'stone') {
            div.textContent = cell.hp > 1 ? '🪨2' : '🪨';
          } else if (cell?.gem) {
            div.textContent = GEM_ICONS[cell.gem] || '◆';
            if (cell.special) {
              const sp = document.createElement('span');
              sp.className = 'neon-m3-special-badge';
              sp.textContent = SPECIAL_BADGES[cell.special] || '✦';
              div.appendChild(sp);
            }
          }
          el.board.appendChild(div);
        }
      }
    }

    function checkEndState() {
      const eng = state.engine;
      const prog = eng.getObjectiveProgress();
      if (state.mode !== 'endless' && prog.done) {
        audio.play('win');
        const bonus = (state.mode === 'campaign' || state.mode === 'move') ? eng.movesLeft * 25 : 0;
        eng.score += bonus;
        if (eng.score > save.bestScore) save.bestScore = eng.score;
        const stars = eng.score >= eng.level.targetScore * 1.4 ? 3 : eng.score >= eng.level.targetScore ? 2 : 1;
        save.stars[eng.level.id] = Math.max(save.stars[eng.level.id] || 0, stars);
        if (eng.level.id + 1 > save.unlockedLevel && eng.level.id < LEVELS.length) {
          save.unlockedLevel = eng.level.id + 1;
        }
        persistSave(save);
        state.modal = 'LEVEL_WIN';
        renderAll();
        renderModal();
        if (typeof options.onLevelComplete === 'function') options.onLevelComplete(eng.level.id);
        return;
      }

      if ((state.mode === 'campaign' || state.mode === 'move') && eng.movesLeft <= 0) {
        state.modal = 'GAMEOVER';
        renderAll();
        renderModal();
        if (typeof options.onGameOver === 'function') options.onGameOver({ score: eng.score, level: eng.level.id });
      }
    }

    function attemptSwap(r1, c1, r2, c2) {
      const res = state.engine.swap(r1, c1, r2, c2);
      state.selected = null;
      state.hintPair = null;
      state.idleSec = 0;

      if (!res.valid) {
        audio.play('bad');
        renderAll();
        return;
      }

      audio.play('match');
      if (typeof options.onScoreChange === 'function') options.onScoreChange(state.engine.score);
      if (typeof options.onMoveComplete === 'function') options.onMoveComplete(res);
      renderAll();
      checkEndState();
    }

    function renderModal() {
      const m = el.modal;
      if (state.modal === 'NONE') {
        el.overlay.classList.add('hidden');
        return;
      }
      el.overlay.classList.remove('hidden');

      if (state.modal === 'MENU') {
        const canDaily = save.dailyRewardDate !== getTodayKey();
        m.innerHTML = `
          <h1 class="neon-m3-modal-title">NEON MATCH-3</h1>
          <p class="neon-m3-modal-sub">30 Handcrafted Levels • Special Crystals • Best Score: ${save.bestScore}</p>
          <div class="neon-m3-btn-row">
            <button type="button" class="neon-m3-btn primary" data-nm3-act="play">▶ PLAY LEVEL ${save.unlockedLevel}</button>
            ${canDaily ? '<button type="button" class="neon-m3-btn" data-nm3-act="dailyReward">🎁 Claim Daily Boosters</button>' : ''}
          </div>
          <div class="neon-m3-btn-row">
            <button type="button" class="neon-m3-btn" data-nm3-act="levels">30 Levels Map</button>
            <button type="button" class="neon-m3-btn" data-nm3-act="modes">Game Modes</button>
            <button type="button" class="neon-m3-btn" data-nm3-act="settings">Settings</button>
          </div>
        `;
      } else if (state.modal === 'LEVELS') {
        m.innerHTML = `
          <h2 class="neon-m3-modal-title">LEVEL MAP (30)</h2>
          <div class="neon-m3-grid">
            ${LEVELS.map((lv, idx) => {
              const unlocked = lv.id <= save.unlockedLevel;
              const st = save.stars[lv.id] || 0;
              return `
                <button type="button" class="neon-m3-select-card ${unlocked ? 'selected' : ''}" data-nm3-lv="${idx}" ${unlocked ? '' : 'disabled'}>
                  <strong>Lv ${lv.id}</strong>
                  <div style="font-size:10px;color:var(--nm3-muted)">${lv.objective.label}</div>
                  <div>${'★'.repeat(st)}${'☆'.repeat(3 - st)}</div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="neon-m3-btn-row">
            <button type="button" class="neon-m3-btn" data-nm3-act="menu">Back</button>
          </div>
        `;
      } else if (state.modal === 'MODES') {
        m.innerHTML = `
          <h2 class="neon-m3-modal-title">GAME MODES</h2>
          <div class="neon-m3-btn-row">
            <button type="button" class="neon-m3-btn primary" data-nm3-mode="campaign">Campaign (30 Levels)</button>
            <button type="button" class="neon-m3-btn" data-nm3-mode="endless">Endless Chill</button>
            <button type="button" class="neon-m3-btn" data-nm3-mode="timetrial">Time Attack (60s)</button>
            <button type="button" class="neon-m3-btn" data-nm3-mode="daily">Daily Challenge</button>
            <button type="button" class="neon-m3-btn" data-nm3-mode="move">Move Challenge</button>
          </div>
          <div class="neon-m3-btn-row">
            <button type="button" class="neon-m3-btn" data-nm3-act="menu">Back</button>
          </div>
        `;
      } else if (state.modal === 'SETTINGS') {
        m.innerHTML = `
          <h2 class="neon-m3-modal-title">SETTINGS</h2>
          <div class="neon-m3-btn-row">
            <button type="button" class="neon-m3-btn" data-nm3-set="sfx">SFX: ${save.settings.sfx ? 'ON' : 'OFF'}</button>
            <button type="button" class="neon-m3-btn" data-nm3-set="hc">High-Contrast Shapes: ${save.settings.highContrast ? 'ON' : 'OFF'}</button>
          </div>
          <div class="neon-m3-btn-row">
            <button type="button" class="neon-m3-btn" data-nm3-act="close">Done</button>
          </div>
        `;
      } else if (state.modal === 'PAUSE') {
        m.innerHTML = `
          <h2 class="neon-m3-modal-title">PAUSED</h2>
          <div class="neon-m3-btn-row">
            <button type="button" class="neon-m3-btn primary" data-nm3-act="close">▶ RESUME</button>
            <button type="button" class="neon-m3-btn" data-nm3-act="restart">↻ RESTART</button>
            <button type="button" class="neon-m3-btn" data-nm3-act="menu">Main Menu</button>
          </div>
        `;
      } else if (state.modal === 'LEVEL_WIN') {
        const st = save.stars[state.engine.level.id] || 1;
        m.innerHTML = `
          <h2 class="neon-m3-modal-title">LEVEL COMPLETE!</h2>
          <p class="neon-m3-modal-sub">${'★'.repeat(st)} • Score: ${state.engine.score}</p>
          <div class="neon-m3-btn-row">
            <button type="button" class="neon-m3-btn primary" data-nm3-act="nextLv">▶ NEXT LEVEL</button>
            <button type="button" class="neon-m3-btn" data-nm3-act="levels">Level Map</button>
          </div>
        `;
      } else if (state.modal === 'GAMEOVER') {
        m.innerHTML = `
          <h2 class="neon-m3-modal-title">OUT OF MOVES!</h2>
          <p class="neon-m3-modal-sub">Final Score: ${state.engine.score}</p>
          <div class="neon-m3-btn-row">
            <button type="button" class="neon-m3-btn primary" data-nm3-act="restart">↻ TRY AGAIN</button>
            <button type="button" class="neon-m3-btn" data-nm3-act="menu">Main Menu</button>
          </div>
        `;
      }
    }

    // Tile tap & swipe swap
    let dragStart = null;
    el.board.addEventListener('pointerdown', (e) => {
      const tile = e.target.closest('.neon-m3-tile');
      if (!tile || state.modal !== 'NONE' || state.paused) return;
      const r = Number(tile.dataset.r);
      const c = Number(tile.dataset.c);

      if (state.hammerActive) {
        state.hammerActive = false;
        if (save.boosters.hammer > 0) {
          save.boosters.hammer--;
          persistSave(save);
          state.engine.useHammer(r, c);
          audio.play('match');
          renderAll();
          checkEndState();
        }
        return;
      }

      dragStart = { r, c, x: e.clientX, y: e.clientY };

      if (state.selected) {
        if (state.selected.r === r && state.selected.c === c) {
          state.selected = null;
          renderAll();
        } else if (Math.abs(state.selected.r - r) + Math.abs(state.selected.c - c) === 1) {
          attemptSwap(state.selected.r, state.selected.c, r, c);
        } else {
          state.selected = { r, c };
          renderAll();
        }
      } else {
        state.selected = { r, c };
        renderAll();
      }
    });

    el.board.addEventListener('pointerup', (e) => {
      if (!dragStart) return;
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;
      const { r, c } = dragStart;
      dragStart = null;
      if (Math.hypot(dx, dy) > 22) {
        const nr = Math.abs(dy) > Math.abs(dx) ? r + Math.sign(dy) : r;
        const nc = Math.abs(dx) >= Math.abs(dy) ? c + Math.sign(dx) : c;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          attemptSwap(r, c, nr, nc);
        }
      }
    });

    container.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-nm3]');
      if (!btn) return;
      const a = btn.getAttribute('data-nm3');
      if (a === 'back') {
        if (typeof options.onExit === 'function') options.onExit();
        else window.location.href = '../../index.html';
      } else if (a === 'levels') { state.modal = 'LEVELS'; renderModal(); }
      else if (a === 'sound') {
        save.settings.sfx = !save.settings.sfx;
        el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇';
        persistSave(save);
      } else if (a === 'pause') { state.paused = true; state.modal = 'PAUSE'; renderModal(); }
      else if (a === 'restart') { startLevel(state.levelIdx, state.mode); }
      else if (a === 'settings') { state.modal = 'SETTINGS'; renderModal(); }
      else if (a === 'hammer' && save.boosters.hammer > 0) {
        state.hammerActive = !state.hammerActive;
        renderAll();
      } else if (a === 'shuffle' && save.boosters.shuffle > 0) {
        save.boosters.shuffle--;
        persistSave(save);
        state.engine.shuffleBoard();
        renderAll();
      } else if (a === 'undo') {
        if (state.engine.undo()) renderAll();
      } else if (a === 'hint') {
        const moves = state.engine.findValidMoves();
        state.hintPair = moves[0] || null;
        renderAll();
      }
    });

    el.modal.addEventListener('click', (e) => {
      const act = e.target.closest('[data-nm3-act]')?.getAttribute('data-nm3-act');
      if (act) {
        audio.play('click');
        if (act === 'play') startLevel(save.unlockedLevel - 1, 'campaign');
        else if (act === 'dailyReward') {
          save.dailyRewardDate = getTodayKey();
          save.boosters.hammer += 1;
          save.boosters.shuffle += 1;
          persistSave(save);
          renderModal();
        } else if (act === 'levels') { state.modal = 'LEVELS'; renderModal(); }
        else if (act === 'modes') { state.modal = 'MODES'; renderModal(); }
        else if (act === 'settings') { state.modal = 'SETTINGS'; renderModal(); }
        else if (act === 'menu') { state.modal = 'MENU'; renderModal(); }
        else if (act === 'restart') startLevel(state.levelIdx, state.mode);
        else if (act === 'nextLv') startLevel(state.levelIdx + 1, state.mode);
        else if (act === 'close') { state.paused = false; state.modal = 'NONE'; renderModal(); renderAll(); }
        return;
      }

      const lv = e.target.closest('[data-nm3-lv]')?.getAttribute('data-nm3-lv');
      if (lv !== undefined && lv !== null) { startLevel(Number(lv), 'campaign'); return; }

      const md = e.target.closest('[data-nm3-mode]')?.getAttribute('data-nm3-mode');
      if (md) {
        const startIdx = md === 'daily' ? (parseInt(getTodayKey().replace(/-/g, ''), 10) % LEVELS.length) : 0;
        startLevel(startIdx, md);
        return;
      }

      const st = e.target.closest('[data-nm3-set]')?.getAttribute('data-nm3-set');
      if (st === 'sfx') { save.settings.sfx = !save.settings.sfx; el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇'; persistSave(save); renderModal(); }
      else if (st === 'hc') { save.settings.highContrast = !save.settings.highContrast; persistSave(save); renderModal(); }
    });

    state.timerId = window.setInterval(() => {
      if (state.paused || state.modal !== 'NONE') return;
      state.idleSec++;
      if (state.idleSec === 6 && !state.hintPair) {
        const mv = state.engine.findValidMoves();
        if (mv.length) { state.hintPair = mv[0]; renderAll(); }
      }
      if (state.mode === 'timetrial') {
        state.timeLeft = Math.max(0, state.timeLeft - 1);
        el.moves.textContent = `${state.timeLeft}s`;
        if (state.timeLeft <= 0) {
          state.modal = 'GAMEOVER';
          renderModal();
        }
      }
    }, 1000);

    startLevel(0, 'campaign');
    state.modal = 'MENU';
    renderModal();

    return {
      start: () => startLevel(0, state.mode),
      pause: () => { state.paused = true; state.modal = 'PAUSE'; renderModal(); },
      resume: () => { state.paused = false; state.modal = 'NONE'; renderModal(); renderAll(); },
      restart: () => startLevel(state.levelIdx, state.mode),
      destroy: () => {
        state.destroyed = true;
        clearInterval(state.timerId);
        container.innerHTML = '';
      }
    };
  }

  global.createNeonMatch3Game = createNeonMatch3Game;
})(window);
