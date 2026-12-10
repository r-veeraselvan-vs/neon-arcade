(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_chess_save_v1';
  const PIECE_GLYPHS = { w: { q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' }, b: { q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' } };

  const ACHIEVEMENTS = [
    { id: 'firstWin', name: 'First Victory', desc: 'Win your first chess match.' },
    { id: 'checkmateMaster', name: 'Checkmate Master', desc: 'Deliver checkmate in a match.' },
    { id: 'flawlessWin', name: 'Untouchable', desc: 'Win a match without losing a single piece.' },
    { id: 'puzzleSolver', name: 'Puzzle Solver', desc: 'Solve at least 5 chess puzzles.' },
    { id: 'streak5', name: 'Grandmaster Streak', desc: 'Win 5 consecutive matches.' },
    { id: 'expertSlayer', name: 'Expert Slayer', desc: 'Defeat the Expert AI.' }
  ];

  const CLOCK_PRESETS = [
    { id: 'unlimited', label: 'Unlimited', seconds: 0 },
    { id: '1m', label: '1 min', seconds: 60 },
    { id: '3m', label: '3 min', seconds: 180 },
    { id: '5m', label: '5 min', seconds: 300 },
    { id: '10m', label: '10 min', seconds: 600 },
    { id: '15m', label: '15 min', seconds: 900 }
  ];

  function pieceSVG(type, color) {
    const fill = color === 'w' ? '#f8fafc' : '#111827';
    const stroke = color === 'w' ? '#00f3ff' : '#ec4899';
    const detail = color === 'w' ? '#1e293b' : '#f472b6';
    const shapes = {
      p: `<circle cx="22.5" cy="14" r="6" fill="${fill}" stroke="${stroke}" stroke-width="2"/><path d="M15 36c1-8 4-13 7.5-13s6.5 5 7.5 13H15z" fill="${fill}" stroke="${stroke}" stroke-width="2"/><rect x="11" y="36" width="23" height="4" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`,
      r: `<path d="M12 10h4v4h4v-4h5v4h4v-4h4v8l-3 3v13l3 3v3H12v-3l3-3V21l-3-3v-8z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`,
      n: `<path d="M13 38h20v-4l-3-3c1-7 1-14-5-19l-2-3-3 3c-5 1-8 5-9 10l5 1-2 4 6-1c1 4-2 7-7 8v4z" fill="${fill}" stroke="${stroke}" stroke-width="2"/><circle cx="20" cy="17" r="1.5" fill="${detail}"/>`,
      b: `<circle cx="22.5" cy="9" r="2.5" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/><path d="M22.5 12c-5 4-7 10-5 17l-3 5v4h16v-4l-3-5c2-7 0-13-5-17z" fill="${fill}" stroke="${stroke}" stroke-width="2"/><path d="M19 20l7 7M26 20l-7 7" stroke="${detail}" stroke-width="1.6"/>`,
      q: `<circle cx="9" cy="14" r="2.2" fill="${stroke}"/><circle cx="16" cy="10" r="2.2" fill="${stroke}"/><circle cx="22.5" cy="8" r="2.5" fill="${stroke}"/><circle cx="29" cy="10" r="2.2" fill="${stroke}"/><circle cx="36" cy="14" r="2.2" fill="${stroke}"/><path d="M10 17l5 12 1-16 6.5 13L29 13l1 16 5-12-3 17H13l-3-17z" fill="${fill}" stroke="${stroke}" stroke-width="2"/><rect x="11" y="35" width="23" height="4" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`,
      k: `<path d="M22.5 6v8M18.5 10h8" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round"/><path d="M12 34c-3-6-1-15 6-17 2 2 4.5 2 4.5 2s2.5 0 4.5-2c7 2 9 11 6 17H12z" fill="${fill}" stroke="${stroke}" stroke-width="2"/><rect x="11" y="35" width="23" height="4" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`
    };
    return `<svg viewBox="0 0 45 45" aria-hidden="true">${shapes[type]}</svg>`;
  }

  function loadSave() {
    const defaults = {
      stats: { wins: 0, losses: 0, draws: 0, streak: 0, bestStreak: 0, puzzlesSolved: [] },
      achievements: [],
      settings: { sfx: true, volume: 0.65, theme: 'neon', autoFlip2P: false },
      savedGame: null
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const p = JSON.parse(raw);
      return {
        ...defaults,
        ...p,
        stats: { ...defaults.stats, ...(p.stats || {}), puzzlesSolved: Array.isArray(p.stats?.puzzlesSolved) ? p.stats.puzzlesSolved : [] },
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

  class ChessAudio {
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
    tone(f1, f2, dur, type = 'triangle', gainVal = 0.14) {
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
        case 'move': this.tone(320, 220, 0.08, 'triangle', 0.14); break;
        case 'capture': this.tone(480, 140, 0.14, 'sawtooth', 0.16); break;
        case 'castle': this.tone(280, 440, 0.16, 'triangle', 0.15); break;
        case 'promote': this.tone(520, 1040, 0.22, 'sine', 0.16); break;
        case 'check': this.tone(660, 420, 0.2, 'square', 0.13); break;
        case 'victory': this.tone(440, 880, 0.35, 'sine', 0.18); break;
        case 'defeat': this.tone(260, 95, 0.38, 'sawtooth', 0.15); break;
        case 'click': this.tone(520, 640, 0.05, 'sine', 0.08); break;
      }
    }
  }

  function formatClock(sec) {
    if (sec <= 0) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function createNeonChessGame(container, options = {}) {
    if (!container) throw new Error('Container element is required');
    const Engine = global.NeonChessEngine;
    const AI = global.NeonChessAI;
    const Puzzles = global.NEON_CHESS_PUZZLES || [];
    const save = loadSave();
    const audio = new ChessAudio(save.settings);

    const state = {
      engine: new Engine(),
      mode: options.mode || 'ai', // 'ai', 'local', 'practice', 'puzzle'
      playerColor: 'w',
      difficulty: options.difficulty || 'medium',
      clockPreset: 'unlimited',
      incrementSec: 0,
      clocks: { w: 0, b: 0 },
      flipped: false,
      selected: null,
      legalForSelected: [],
      hintSquares: null,
      pendingPromotion: null,
      puzzleIndex: 0,
      puzzleStep: 0,
      paused: false,
      aiThinking: false,
      modal: 'MENU', // MENU, NEW_GAME, PUZZLES, PGN, STATS, SETTINGS, RESULT, PROMOTE, NONE
      destroyed: false,
      clockTimer: null
    };

    container.innerHTML = `
      <header class="neon-chess-header">
        <div class="neon-chess-brand">
          <button type="button" class="neon-chess-back-btn" data-nc="back" title="Back to Arcade">
            <span>←</span><span class="neon-chess-btn-label">Arcade</span>
          </button>
          <div>
            <div class="neon-chess-logo">NEON CHESS</div>
            <div class="neon-chess-subtitle">NEON CHESS ARENA</div>
          </div>
        </div>
        <div class="neon-chess-actions">
          <button type="button" class="neon-chess-icon-btn" data-nc="menu"><span>☰</span><span class="neon-chess-btn-label">Menu</span></button>
          <button type="button" class="neon-chess-icon-btn" data-nc="sound"><span data-nc="soundIcon">${save.settings.sfx ? '🔊' : '🔇'}</span><span class="neon-chess-btn-label">Sound</span></button>
          <button type="button" class="neon-chess-icon-btn" data-nc="theme"><span>🎨</span><span class="neon-chess-btn-label">Theme</span></button>
          <button type="button" class="neon-chess-icon-btn" data-nc="settings"><span>⚙</span><span class="neon-chess-btn-label">Settings</span></button>
        </div>
      </header>

      <div class="neon-chess-workspace">
        <div class="neon-chess-board-col">
          <div class="neon-chess-player-bar" data-nc="topBar">
            <div class="neon-chess-player-name" data-nc="topName">Black</div>
            <div class="neon-chess-captured" data-nc="topCap"></div>
            <div class="neon-chess-clock" data-nc="topClock">∞</div>
          </div>

          <div class="neon-chess-board-wrap">
            <div class="neon-chess-board theme-${save.settings.theme}" data-nc="board"></div>
          </div>

          <div class="neon-chess-player-bar" data-nc="botBar">
            <div class="neon-chess-player-name" data-nc="botName">White</div>
            <div class="neon-chess-captured" data-nc="botCap"></div>
            <div class="neon-chess-clock" data-nc="botClock">∞</div>
          </div>
        </div>

        <aside class="neon-chess-side">
          <div class="neon-chess-status-banner" data-nc="status">White to move</div>
          <div class="neon-chess-controls-grid">
            <button type="button" class="neon-chess-btn primary" data-nc="newGame">New Match</button>
            <button type="button" class="neon-chess-btn" data-nc="puzzles">Puzzles (20)</button>
            <button type="button" class="neon-chess-btn" data-nc="undo">↶ Undo</button>
            <button type="button" class="neon-chess-btn" data-nc="redo">↷ Redo</button>
            <button type="button" class="neon-chess-btn" data-nc="flip">⇅ Flip</button>
            <button type="button" class="neon-chess-btn" data-nc="hint">💡 Hint</button>
            <button type="button" class="neon-chess-btn" data-nc="pgn">PGN / FEN</button>
            <button type="button" class="neon-chess-btn" data-nc="resign">🏳 Resign</button>
            <button type="button" class="neon-chess-btn" data-nc="draw">🤝 Offer Draw</button>
            <button type="button" class="neon-chess-btn" data-nc="stats">📊 Stats</button>
          </div>
          <div style="font-size:11px;color:var(--nc-muted);display:flex;justify-content:space-between;">
            <span>Move History</span>
            <span data-nc="modeBadge">AI (Medium)</span>
          </div>
          <div class="neon-chess-moves-box" data-nc="moves"></div>
        </aside>
      </div>

      <div class="neon-chess-overlay" data-nc="overlay">
        <div class="neon-chess-modal" data-nc="modal"></div>
      </div>
    `;

    const el = {
      board: container.querySelector('[data-nc="board"]'),
      status: container.querySelector('[data-nc="status"]'),
      moves: container.querySelector('[data-nc="moves"]'),
      modeBadge: container.querySelector('[data-nc="modeBadge"]'),
      overlay: container.querySelector('[data-nc="overlay"]'),
      modal: container.querySelector('[data-nc="modal"]'),
      soundIcon: container.querySelector('[data-nc="soundIcon"]'),
      topBar: container.querySelector('[data-nc="topBar"]'),
      botBar: container.querySelector('[data-nc="botBar"]'),
      topName: container.querySelector('[data-nc="topName"]'),
      botName: container.querySelector('[data-nc="botName"]'),
      topCap: container.querySelector('[data-nc="topCap"]'),
      botCap: container.querySelector('[data-nc="botCap"]'),
      topClock: container.querySelector('[data-nc="topClock"]'),
      botClock: container.querySelector('[data-nc="botClock"]')
    };

    function unlockAchievement(id) {
      if (!save.achievements.includes(id)) {
        save.achievements.push(id);
        persistSave(save);
      }
    }

    function saveCurrentGame() {
      if (state.mode === 'puzzle') return;
      save.savedGame = {
        fen: state.engine.toFEN(),
        mode: state.mode,
        playerColor: state.playerColor,
        difficulty: state.difficulty,
        pgn: state.engine.toPGN()
      };
      persistSave(save);
    }

    function renderBoard() {
      el.board.className = `neon-chess-board theme-${save.settings.theme}`;
      el.board.innerHTML = '';

      const lastEntry = state.engine.history[state.engine.history.length - 1];
      const status = state.engine.getStatus();
      const kingSq = status.inCheck ? state.engine.findKing(state.engine.turn) : null;
      const threatened = state.mode === 'practice' ? state.engine.getThreatenedSquares(state.engine.turn) : [];

      for (let vr = 0; vr < 8; vr++) {
        for (let vc = 0; vc < 8; vc++) {
          const r = state.flipped ? 7 - vr : vr;
          const c = state.flipped ? 7 - vc : vc;
          const sq = document.createElement('div');
          const isLight = (r + c) % 2 === 0;
          sq.className = `neon-chess-sq ${isLight ? 'light' : 'dark'}`;
          sq.dataset.r = r;
          sq.dataset.c = c;

          if (state.selected && state.selected.r === r && state.selected.c === c) sq.classList.add('selected');
          if (lastEntry && ((lastEntry.move.from.r === r && lastEntry.move.from.c === c) || (lastEntry.move.to.r === r && lastEntry.move.to.c === c))) {
            sq.classList.add('last-move');
          }
          if (kingSq && kingSq.r === r && kingSq.c === c) sq.classList.add('in-check');
          if (state.hintSquares && ((state.hintSquares.from.r === r && state.hintSquares.from.c === c) || (state.hintSquares.to.r === r && state.hintSquares.to.c === c))) {
            sq.classList.add('hint-sq');
          }
          if (threatened.some((t) => t.r === r && t.c === c)) sq.classList.add('threat-sq');

          if (vc === 0) {
            const rk = document.createElement('span');
            rk.className = 'neon-chess-coord-rank';
            rk.textContent = String(8 - r);
            sq.appendChild(rk);
          }
          if (vr === 7) {
            const fl = document.createElement('span');
            fl.className = 'neon-chess-coord-file';
            fl.textContent = 'abcdefgh'[c];
            sq.appendChild(fl);
          }

          const legalTarget = state.legalForSelected.find((m) => m.to.r === r && m.to.c === c);
          const piece = state.engine.board[r][c];
          if (legalTarget) {
            const ind = document.createElement('div');
            ind.className = piece || legalTarget.enPassant ? 'neon-chess-legal-ring' : 'neon-chess-legal-dot';
            sq.appendChild(ind);
          }

          if (piece) {
            const pEl = document.createElement('div');
            pEl.className = 'neon-chess-piece';
            pEl.innerHTML = pieceSVG(piece.type, piece.color);
            sq.appendChild(pEl);
          }

          el.board.appendChild(sq);
        }
      }
    }

    function renderHud() {
      const st = state.engine.getStatus();
      const cap = state.engine.getCapturedPieces();
      const topColor = state.flipped ? 'w' : 'b';
      const botColor = state.flipped ? 'b' : 'w';

      const labelFor = (col) => {
        if (state.mode === 'ai') return col === state.playerColor ? 'You' : `Neon AI (${state.difficulty})`;
        if (state.mode === 'puzzle') return col === 'w' ? 'White' : 'Black';
        return col === 'w' ? 'Player 1 (White)' : 'Player 2 (Black)';
      };

      el.topName.textContent = labelFor(topColor);
      el.botName.textContent = labelFor(botColor);
      el.topCap.textContent = (topColor === 'w' ? cap.capturedByWhite : cap.capturedByBlack).map((t) => PIECE_GLYPHS[topColor === 'w' ? 'b' : 'w'][t]).join('');
      el.botCap.textContent = (botColor === 'w' ? cap.capturedByWhite : cap.capturedByBlack).map((t) => PIECE_GLYPHS[botColor === 'w' ? 'b' : 'w'][t]).join('');

      el.topBar.classList.toggle('active-turn', !st.isGameOver && state.engine.turn === topColor);
      el.botBar.classList.toggle('active-turn', !st.isGameOver && state.engine.turn === botColor);

      const useClock = state.clockPreset !== 'unlimited' && (state.mode === 'ai' || state.mode === 'local');
      el.topClock.textContent = useClock ? formatClock(state.clocks[topColor]) : '∞';
      el.botClock.textContent = useClock ? formatClock(state.clocks[botColor]) : '∞';

      el.status.classList.toggle('danger', st.inCheck || st.isGameOver);
      if (state.mode === 'puzzle') {
        const pz = Puzzles[state.puzzleIndex];
        el.modeBadge.textContent = `Puzzle #${pz.id}: ${pz.category}`;
        el.status.textContent = st.isGameOver ? `${st.reason} (${st.result})` : `${pz.title} • ${state.engine.turn === 'w' ? 'White' : 'Black'} to move`;
      } else {
        el.modeBadge.textContent = state.mode === 'ai' ? `AI (${state.difficulty})` : state.mode === 'local' ? 'Local 2P' : 'Practice';
        if (st.isGameOver) el.status.textContent = `${st.reason} — ${st.result}`;
        else if (state.aiThinking) el.status.textContent = 'AI is calculating...';
        else el.status.textContent = `${state.engine.turn === 'w' ? 'White' : 'Black'} to move${st.inCheck ? ' (CHECK!)' : ''}`;
      }

      el.moves.innerHTML = '';
      for (let i = 0; i < state.engine.history.length; i += 2) {
        const row = document.createElement('div');
        row.className = 'neon-chess-move-row';
        row.innerHTML = `<span>${i / 2 + 1}.</span><span>${state.engine.history[i].san}</span><span>${state.engine.history[i + 1]?.san || ''}</span>`;
        el.moves.appendChild(row);
      }
      el.moves.scrollTop = el.moves.scrollHeight;
    }

    function renderAll() {
      renderBoard();
      renderHud();
    }

    function handleMatchEnd(st) {
      if (state.mode === 'puzzle') return;
      const isWin = state.mode === 'ai' &&
        ((state.playerColor === 'w' && st.result === '1-0') || (state.playerColor === 'b' && st.result === '0-1'));
      const isLoss = state.mode === 'ai' &&
        ((state.playerColor === 'w' && st.result === '0-1') || (state.playerColor === 'b' && st.result === '1-0'));

      if (isWin) {
        audio.play('victory');
        save.stats.wins++;
        save.stats.streak++;
        if (save.stats.streak > save.stats.bestStreak) save.stats.bestStreak = save.stats.streak;
        unlockAchievement('firstWin');
        if (st.isCheckmate) unlockAchievement('checkmateMaster');
        if (save.stats.streak >= 5) unlockAchievement('streak5');
        if (state.difficulty === 'expert') unlockAchievement('expertSlayer');
        const cap = state.engine.getCapturedPieces();
        const lost = state.playerColor === 'w' ? cap.capturedByBlack : cap.capturedByWhite;
        if (lost.length === 0) unlockAchievement('flawlessWin');
      } else if (isLoss) {
        audio.play('defeat');
        save.stats.losses++;
        save.stats.streak = 0;
      } else {
        save.stats.draws++;
      }
      save.savedGame = null;
      persistSave(save);
      state.modal = 'RESULT';
      renderModal();

      if (typeof options.onGameOver === 'function') {
        options.onGameOver({ result: st.result, reason: st.reason, moves: state.engine.history.length });
      }
    }

    function executeMove(moveObj) {
      const entry = state.engine.makeMove(moveObj);
      if (!entry) return false;
      state.selected = null;
      state.legalForSelected = [];
      state.hintSquares = null;

      if (state.clockPreset !== 'unlimited' && (state.mode === 'ai' || state.mode === 'local')) {
        state.clocks[entry.prevState.turn] += state.incrementSec;
      }

      if (entry.move.promotion) audio.play('promote');
      else if (entry.move.castling) audio.play('castle');
      else if (entry.move.captured) audio.play('capture');
      else audio.play('move');

      const st = state.engine.getStatus();
      if (st.inCheck && !st.isGameOver) audio.play('check');

      if (typeof options.onMove === 'function') options.onMove(entry);
      if (typeof options.onScoreChange === 'function') options.onScoreChange(save.stats.wins);

      if (state.mode === 'local' && save.settings.autoFlip2P && !st.isGameOver) {
        state.flipped = state.engine.turn === 'b';
      }

      saveCurrentGame();
      renderAll();

      if (state.mode === 'puzzle') {
        const pz = Puzzles[state.puzzleIndex];
        const expected = pz.solution[state.puzzleStep];
        const played = entry.san.replace(/[+#]/g, '');
        if (played !== expected) {
          audio.play('defeat');
          state.engine.undo();
          renderAll();
          el.status.classList.add('danger');
          el.status.textContent = `Not quite! Try again (${pz.hint})`;
          return true;
        }
        state.puzzleStep++;
        if (state.puzzleStep >= pz.solution.length) {
          audio.play('victory');
          if (!save.stats.puzzlesSolved.includes(pz.id)) {
            save.stats.puzzlesSolved.push(pz.id);
            if (save.stats.puzzlesSolved.length >= 5) unlockAchievement('puzzleSolver');
            persistSave(save);
          }
          state.modal = 'PUZZLE_WIN';
          renderModal();
        } else {
          // Auto-play opponent forced reply
          const replySan = pz.solution[state.puzzleStep];
          const legal = state.engine.legalMoves();
          const replyMove = legal.find((m) => state.engine._buildSAN(m, legal) === replySan);
          if (replyMove) {
            setTimeout(() => {
              state.engine.makeMove(replyMove);
              state.puzzleStep++;
              renderAll();
            }, 320);
          }
        }
        return true;
      }

      if (st.isGameOver) {
        handleMatchEnd(st);
        return true;
      }

      if (state.mode === 'ai' && state.engine.turn !== state.playerColor) {
        triggerAI();
      }
      return true;
    }

    function triggerAI() {
      if (state.aiThinking || state.destroyed) return;
      state.aiThinking = true;
      renderHud();
      setTimeout(() => {
        if (state.destroyed) return;
        const best = AI.chooseBestMove(state.engine, state.difficulty);
        state.aiThinking = false;
        if (best) executeMove(best);
        else renderAll();
      }, 60);
    }

    function handleSquareInteraction(r, c) {
      if (state.paused || state.aiThinking || state.modal !== 'NONE') return;
      const st = state.engine.getStatus();
      if (st.isGameOver) return;
      if (state.mode === 'ai' && state.engine.turn !== state.playerColor) return;

      if (state.selected) {
        const matches = state.legalForSelected.filter((m) => m.to.r === r && m.to.c === c);
        if (matches.length > 0) {
          if (matches.some((m) => m.promotion)) {
            state.pendingPromotion = { from: state.selected, to: { r, c } };
            state.modal = 'PROMOTE';
            renderModal();
            return;
          }
          executeMove(matches[0]);
          return;
        }
      }

      const piece = state.engine.board[r][c];
      if (piece && piece.color === state.engine.turn) {
        state.selected = { r, c };
        state.legalForSelected = state.engine.legalMoves({ r, c });
        renderBoard();
      } else {
        state.selected = null;
        state.legalForSelected = [];
        renderBoard();
      }
    }

    function startNewMatch(mode = state.mode, color = state.playerColor, diff = state.difficulty, preset = state.clockPreset, inc = state.incrementSec) {
      state.mode = mode;
      state.playerColor = color;
      state.difficulty = diff;
      state.clockPreset = preset;
      state.incrementSec = inc;
      const pObj = CLOCK_PRESETS.find((x) => x.id === preset) || CLOCK_PRESETS[0];
      state.clocks = { w: pObj.seconds, b: pObj.seconds };
      state.engine.reset();
      state.flipped = mode === 'ai' && color === 'b';
      state.selected = null;
      state.legalForSelected = [];
      state.hintSquares = null;
      state.modal = 'NONE';
      renderAll();
      renderModal();
      if (mode === 'ai' && state.playerColor === 'b') triggerAI();
    }

    function startPuzzle(idx) {
      const pz = Puzzles[idx] || Puzzles[0];
      state.mode = 'puzzle';
      state.puzzleIndex = Puzzles.indexOf(pz);
      state.puzzleStep = 0;
      state.engine.loadFEN(pz.fen);
      state.flipped = state.engine.turn === 'b';
      state.selected = null;
      state.legalForSelected = [];
      state.hintSquares = null;
      state.modal = 'NONE';
      renderAll();
      renderModal();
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
          <h1 class="neon-chess-modal-title">NEON CHESS</h1>
          <p class="neon-chess-modal-sub">Full-rules chess arena • Alpha-Beta AI • 20 Tactical Puzzles</p>
          <div class="neon-chess-btn-row">
            <button type="button" class="neon-chess-btn primary" data-nc-act="quickAI">▶ Play vs AI</button>
            ${save.savedGame ? `<button type="button" class="neon-chess-btn" data-nc-act="resumeSaved">Resume Saved</button>` : ''}
          </div>
          <div class="neon-chess-btn-row">
            <button type="button" class="neon-chess-btn" data-nc-act="newSetup">Custom Match</button>
            <button type="button" class="neon-chess-btn" data-nc-act="openPuzzles">20 Puzzles</button>
            <button type="button" class="neon-chess-btn" data-nc-act="practice">Practice Mode</button>
            <button type="button" class="neon-chess-btn" data-nc-act="openStats">Stats & Awards</button>
            <button type="button" class="neon-chess-btn" data-nc-act="openSettings">Settings</button>
          </div>
        `;
      } else if (state.modal === 'NEW_GAME') {
        m.innerHTML = `
          <h2 class="neon-chess-modal-title">NEW MATCH</h2>
          <div class="neon-chess-grid">
            <button type="button" class="neon-chess-card ${state.mode === 'ai' ? 'selected' : ''}" data-nc-setmode="ai"><strong>Player vs AI</strong><span style="font-size:11px;color:var(--nc-muted)">5 Alpha-Beta difficulty levels</span></button>
            <button type="button" class="neon-chess-card ${state.mode === 'local' ? 'selected' : ''}" data-nc-setmode="local"><strong>Local 2 Player</strong><span style="font-size:11px;color:var(--nc-muted)">Pass & play on one device</span></button>
          </div>
          <div class="neon-chess-btn-row">
            <button type="button" class="neon-chess-btn ${state.playerColor === 'w' ? 'primary' : ''}" data-nc-color="w">Play White</button>
            <button type="button" class="neon-chess-btn ${state.playerColor === 'b' ? 'primary' : ''}" data-nc-color="b">Play Black</button>
          </div>
          <div class="neon-chess-btn-row">
            ${['beginner', 'easy', 'medium', 'hard', 'expert'].map((d) => `<button type="button" class="neon-chess-btn ${state.difficulty === d ? 'primary' : ''}" data-nc-diff="${d}">${d.toUpperCase()}</button>`).join('')}
          </div>
          <div class="neon-chess-btn-row">
            ${CLOCK_PRESETS.map((c) => `<button type="button" class="neon-chess-btn ${state.clockPreset === c.id ? 'primary' : ''}" data-nc-clk="${c.id}">${c.label}</button>`).join('')}
          </div>
          <div class="neon-chess-btn-row">
            ${[0, 2, 5, 10].map((inc) => `<button type="button" class="neon-chess-btn ${state.incrementSec === inc ? 'primary' : ''}" data-nc-inc="${inc}">+${inc}s inc</button>`).join('')}
          </div>
          <div class="neon-chess-btn-row">
            <button type="button" class="neon-chess-btn primary" data-nc-act="launchMatch">▶ START MATCH</button>
            <button type="button" class="neon-chess-btn" data-nc-act="closeModal">Cancel</button>
          </div>
        `;
      } else if (state.modal === 'PUZZLES') {
        m.innerHTML = `
          <h2 class="neon-chess-modal-title">CHESS PUZZLES (${save.stats.puzzlesSolved.length}/20)</h2>
          <div class="neon-chess-grid">
            ${Puzzles.map((p, idx) => `
              <button type="button" class="neon-chess-card ${save.stats.puzzlesSolved.includes(p.id) ? 'selected' : ''}" data-nc-pz="${idx}">
                <strong>#${p.id} ${p.title}</strong>
                <span style="font-size:11px;color:var(--nc-muted)">${p.category} ${save.stats.puzzlesSolved.includes(p.id) ? '✓ Solved' : ''}</span>
              </button>
            `).join('')}
          </div>
          <div class="neon-chess-btn-row">
            <button type="button" class="neon-chess-btn" data-nc-act="closeModal">Close</button>
          </div>
        `;
      } else if (state.modal === 'PROMOTE') {
        const col = state.engine.turn;
        m.innerHTML = `
          <h2 class="neon-chess-modal-title">PROMOTE PAWN</h2>
          <div class="neon-chess-btn-row">
            ${['q', 'r', 'b', 'n'].map((t) => `<button type="button" class="neon-chess-btn" style="width:64px;height:64px;padding:6px;" data-nc-promo="${t}">${pieceSVG(t, col)}</button>`).join('')}
          </div>
        `;
      } else if (state.modal === 'PGN') {
        m.innerHTML = `
          <h2 class="neon-chess-modal-title">PGN & FEN</h2>
          <p class="neon-chess-modal-sub">FEN: <code style="word-break:break-all;">${state.engine.toFEN()}</code></p>
          <textarea class="neon-chess-textarea" data-nc-pgntext>${state.engine.toPGN()}</textarea>
          <div class="neon-chess-btn-row">
            <button type="button" class="neon-chess-btn primary" data-nc-act="importPgn">Import PGN</button>
            <button type="button" class="neon-chess-btn" data-nc-act="copyFen">Copy FEN</button>
            <button type="button" class="neon-chess-btn" data-nc-act="closeModal">Close</button>
          </div>
        `;
      } else if (state.modal === 'STATS') {
        m.innerHTML = `
          <h2 class="neon-chess-modal-title">ARENA STATS</h2>
          <p class="neon-chess-modal-sub">Wins: ${save.stats.wins} • Losses: ${save.stats.losses} • Draws: ${save.stats.draws} • Best Streak: ${save.stats.bestStreak}</p>
          <div class="neon-chess-grid">
            ${ACHIEVEMENTS.map((a) => {
              const ok = save.achievements.includes(a.id);
              return `<div class="neon-chess-card ${ok ? 'selected' : ''}"><strong>${ok ? '🏆' : '🔒'} ${a.name}</strong><span style="font-size:11px;color:var(--nc-muted)">${a.desc}</span></div>`;
            }).join('')}
          </div>
          <div class="neon-chess-btn-row">
            <button type="button" class="neon-chess-btn" data-nc-act="closeModal">Close</button>
          </div>
        `;
      } else if (state.modal === 'SETTINGS') {
        m.innerHTML = `
          <h2 class="neon-chess-modal-title">SETTINGS</h2>
          <div class="neon-chess-btn-row">
            <button type="button" class="neon-chess-btn" data-nc-set="sfx">Sound: ${save.settings.sfx ? 'ON' : 'OFF'}</button>
            <button type="button" class="neon-chess-btn" data-nc-set="theme">Theme: ${save.settings.theme.toUpperCase()}</button>
            <button type="button" class="neon-chess-btn" data-nc-set="autoflip">2P Auto-Flip: ${save.settings.autoFlip2P ? 'ON' : 'OFF'}</button>
          </div>
          <div class="neon-chess-btn-row">
            <button type="button" class="neon-chess-btn" data-nc-act="closeModal">Done</button>
          </div>
        `;
      } else if (state.modal === 'RESULT') {
        const st = state.engine.getStatus();
        m.innerHTML = `
          <h2 class="neon-chess-modal-title">${st.reason.toUpperCase()}</h2>
          <p class="neon-chess-modal-sub">Result: ${st.result} • Moves: ${state.engine.history.length}</p>
          <div class="neon-chess-btn-row">
            <button type="button" class="neon-chess-btn primary" data-nc-act="launchMatch">↻ Rematch</button>
            <button type="button" class="neon-chess-btn" data-nc-act="newSetup">New Setup</button>
            <button type="button" class="neon-chess-btn" data-nc-act="closeModal">View Board</button>
          </div>
        `;
      } else if (state.modal === 'PUZZLE_WIN') {
        const pz = Puzzles[state.puzzleIndex];
        m.innerHTML = `
          <h2 class="neon-chess-modal-title">PUZZLE SOLVED!</h2>
          <p class="neon-chess-modal-sub">#${pz.id} ${pz.title} (${pz.category})</p>
          <div class="neon-chess-btn-row">
            <button type="button" class="neon-chess-btn primary" data-nc-act="nextPuzzle">Next Puzzle ▶</button>
            <button type="button" class="neon-chess-btn" data-nc-act="openPuzzles">All Puzzles</button>
          </div>
        `;
      }
    }

    // Board click & drag
    let dragFrom = null;
    el.board.addEventListener('pointerdown', (e) => {
      const sq = e.target.closest('.neon-chess-sq');
      if (!sq) return;
      const r = Number(sq.dataset.r);
      const c = Number(sq.dataset.c);
      dragFrom = { r, c };
      handleSquareInteraction(r, c);
    });
    el.board.addEventListener('pointerup', (e) => {
      if (!dragFrom) return;
      const targetEl = document.elementFromPoint(e.clientX, e.clientY);
      const sq = targetEl?.closest?.('.neon-chess-sq');
      if (sq) {
        const r = Number(sq.dataset.r);
        const c = Number(sq.dataset.c);
        if (r !== dragFrom.r || c !== dragFrom.c) {
          handleSquareInteraction(r, c);
        }
      }
      dragFrom = null;
    });

    // Header & Sidebar clicks
    container.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-nc]');
      if (!btn) return;
      const act = btn.getAttribute('data-nc');
      if (act === 'back') {
        if (typeof options.onExit === 'function') options.onExit();
        else window.location.href = '../../index.html';
      } else if (act === 'menu') { state.modal = 'MENU'; renderModal(); }
      else if (act === 'sound') {
        save.settings.sfx = !save.settings.sfx;
        el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇';
        persistSave(save);
      } else if (act === 'theme') {
        save.settings.theme = save.settings.theme === 'neon' ? 'wood' : 'neon';
        persistSave(save);
        renderBoard();
      } else if (act === 'settings') { state.modal = 'SETTINGS'; renderModal(); }
      else if (act === 'newGame') { state.modal = 'NEW_GAME'; renderModal(); }
      else if (act === 'puzzles') { state.modal = 'PUZZLES'; renderModal(); }
      else if (act === 'undo') {
        if (state.mode === 'ai' && state.engine.history.length >= 2) { state.engine.undo(); state.engine.undo(); }
        else state.engine.undo();
        state.selected = null; state.legalForSelected = [];
        renderAll();
      } else if (act === 'redo') { state.engine.redo(); renderAll(); }
      else if (act === 'flip') { state.flipped = !state.flipped; renderAll(); }
      else if (act === 'hint') {
        if (state.mode === 'puzzle') {
          const pz = Puzzles[state.puzzleIndex];
          const san = pz.solution[state.puzzleStep];
          const legal = state.engine.legalMoves();
          const mv = legal.find((m) => state.engine._buildSAN(m, legal) === san);
          if (mv) { state.hintSquares = mv; renderBoard(); }
        } else {
          const best = AI.chooseBestMove(state.engine, 'medium');
          if (best) { state.hintSquares = best; renderBoard(); }
        }
      } else if (act === 'pgn') { state.modal = 'PGN'; renderModal(); }
      else if (act === 'resign') {
        if (!state.engine.getStatus().isGameOver && state.mode !== 'puzzle') {
          state.engine.manualResult = { result: state.engine.turn === 'w' ? '0-1' : '1-0', reason: 'Resignation' };
          renderAll();
          handleMatchEnd(state.engine.getStatus());
        }
      } else if (act === 'draw') {
        if (state.mode === 'local' && !state.engine.getStatus().isGameOver) {
          state.engine.manualResult = { result: '1/2-1/2', reason: 'Draw by Agreement' };
          renderAll();
          handleMatchEnd(state.engine.getStatus());
        }
      } else if (act === 'stats') { state.modal = 'STATS'; renderModal(); }
    });

    el.modal.addEventListener('click', (e) => {
      const actBtn = e.target.closest('[data-nc-act]');
      if (actBtn) {
        const a = actBtn.getAttribute('data-nc-act');
        audio.play('click');
        if (a === 'quickAI') startNewMatch('ai', 'w', state.difficulty, 'unlimited', 0);
        else if (a === 'resumeSaved' && save.savedGame) {
          state.mode = save.savedGame.mode;
          state.playerColor = save.savedGame.playerColor;
          state.difficulty = save.savedGame.difficulty;
          state.engine.loadFEN(save.savedGame.fen);
          state.modal = 'NONE';
          renderAll(); renderModal();
        } else if (a === 'newSetup') { state.modal = 'NEW_GAME'; renderModal(); }
        else if (a === 'openPuzzles') { state.modal = 'PUZZLES'; renderModal(); }
        else if (a === 'practice') startNewMatch('practice', 'w', 'medium', 'unlimited', 0);
        else if (a === 'openStats') { state.modal = 'STATS'; renderModal(); }
        else if (a === 'openSettings') { state.modal = 'SETTINGS'; renderModal(); }
        else if (a === 'launchMatch') startNewMatch(state.mode, state.playerColor, state.difficulty, state.clockPreset, state.incrementSec);
        else if (a === 'closeModal') { state.modal = 'NONE'; renderModal(); }
        else if (a === 'nextPuzzle') startPuzzle((state.puzzleIndex + 1) % Puzzles.length);
        else if (a === 'copyFen') {
          navigator.clipboard?.writeText(state.engine.toFEN()).catch(() => {});
          el.status.textContent = 'FEN copied to clipboard!';
        } else if (a === 'importPgn') {
          const txt = el.modal.querySelector('[data-nc-pgntext]')?.value || '';
          try {
            state.engine.loadPGN(txt);
            state.modal = 'NONE';
            renderAll(); renderModal();
          } catch (err) {
            el.status.classList.add('danger');
            el.status.textContent = err.message;
          }
        }
        return;
      }

      const modeB = e.target.closest('[data-nc-setmode]');
      if (modeB) { state.mode = modeB.getAttribute('data-nc-setmode'); renderModal(); return; }
      const colB = e.target.closest('[data-nc-color]');
      if (colB) { state.playerColor = colB.getAttribute('data-nc-color'); renderModal(); return; }
      const diffB = e.target.closest('[data-nc-diff]');
      if (diffB) { state.difficulty = diffB.getAttribute('data-nc-diff'); renderModal(); return; }
      const clkB = e.target.closest('[data-nc-clk]');
      if (clkB) { state.clockPreset = clkB.getAttribute('data-nc-clk'); renderModal(); return; }
      const incB = e.target.closest('[data-nc-inc]');
      if (incB) { state.incrementSec = Number(incB.getAttribute('data-nc-inc')); renderModal(); return; }
      const pzB = e.target.closest('[data-nc-pz]');
      if (pzB) { startPuzzle(Number(pzB.getAttribute('data-nc-pz'))); return; }
      const promoB = e.target.closest('[data-nc-promo]');
      if (promoB && state.pendingPromotion) {
        const promo = promoB.getAttribute('data-nc-promo');
        const mv = { ...state.pendingPromotion, promotion: promo };
        state.pendingPromotion = null;
        state.modal = 'NONE';
        renderModal();
        executeMove(mv);
        return;
      }
      const setB = e.target.closest('[data-nc-set]');
      if (setB) {
        const k = setB.getAttribute('data-nc-set');
        if (k === 'sfx') { save.settings.sfx = !save.settings.sfx; el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇'; }
        else if (k === 'theme') { save.settings.theme = save.settings.theme === 'neon' ? 'wood' : 'neon'; renderBoard(); }
        else if (k === 'autoflip') save.settings.autoFlip2P = !save.settings.autoFlip2P;
        persistSave(save);
        renderModal();
      }
    });

    function onKeyDown(e) {
      if (e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'z' || e.key === 'Z') {
        if (state.mode === 'ai' && state.engine.history.length >= 2) { state.engine.undo(); state.engine.undo(); }
        else state.engine.undo();
        renderAll();
      } else if (e.key === 'y' || e.key === 'Y') {
        state.engine.redo(); renderAll();
      } else if (e.key === 'f' || e.key === 'F') {
        state.flipped = !state.flipped; renderAll();
      } else if (e.key === 'Escape') {
        state.modal = state.modal === 'NONE' ? 'MENU' : 'NONE';
        renderModal();
      }
    }
    window.addEventListener('keydown', onKeyDown);

    state.clockTimer = window.setInterval(() => {
      if (state.paused || state.modal !== 'NONE' || state.clockPreset === 'unlimited') return;
      if (state.mode !== 'ai' && state.mode !== 'local') return;
      const st = state.engine.getStatus();
      if (st.isGameOver) return;
      state.clocks[state.engine.turn] = Math.max(0, state.clocks[state.engine.turn] - 1);
      renderHud();
      if (state.clocks[state.engine.turn] <= 0) {
        state.engine.manualResult = { result: state.engine.turn === 'w' ? '0-1' : '1-0', reason: 'Time Out' };
        renderAll();
        handleMatchEnd(state.engine.getStatus());
      }
    }, 1000);

    renderAll();
    renderModal();

    return {
      start: () => startNewMatch(state.mode, state.playerColor, state.difficulty, state.clockPreset, state.incrementSec),
      pause: () => { state.paused = true; },
      resume: () => { state.paused = false; },
      restart: () => startNewMatch(state.mode, state.playerColor, state.difficulty, state.clockPreset, state.incrementSec),
      destroy: () => {
        state.destroyed = true;
        clearInterval(state.clockTimer);
        window.removeEventListener('keydown', onKeyDown);
        container.innerHTML = '';
      }
    };
  }

  global.createNeonChessGame = createNeonChessGame;
})(window);
