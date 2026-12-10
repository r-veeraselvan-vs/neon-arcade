(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_ttt_save_v1';
  const WIN_LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];

  const ACHIEVEMENTS = [
    { id: 'firstWin', name: 'First Victory', desc: 'Win your first Tic Tac Toe round.' },
    { id: 'drawHard', name: 'Equal Match', desc: 'Draw or win against Hard Minimax AI.' },
    { id: 'seriesWin', name: 'Series Champion', desc: 'Win a Best of 3, Best of 5, or Tournament.' },
    { id: 'streak5', name: 'Hot Streak', desc: 'Win 5 consecutive rounds.' },
    { id: 'ultimateWin', name: 'Ultimate Tactician', desc: 'Win an Ultimate 9-Board match.' }
  ];

  const MARK_STYLES = {
    classic: { X: 'X', O: 'O' },
    cyber: { X: '⚡', O: '◎' },
    royal: { X: '⚔', O: '🛡' }
  };

  function checkWinner3x3(board) {
    for (const line of WIN_LINES) {
      const [a, b, c] = line;
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return { winner: board[a], line };
      }
    }
    if (board.every((v) => v !== null)) return { winner: 'DRAW', line: null };
    return null;
  }

  function minimax(board, depth, isMax, aiMark, humanMark) {
    const res = checkWinner3x3(board);
    if (res) {
      if (res.winner === aiMark) return 10 - depth;
      if (res.winner === humanMark) return depth - 10;
      return 0;
    }

    if (isMax) {
      let best = -Infinity;
      for (let i = 0; i < 9; i++) {
        if (!board[i]) {
          board[i] = aiMark;
          best = Math.max(best, minimax(board, depth + 1, false, aiMark, humanMark));
          board[i] = null;
        }
      }
      return best;
    } else {
      let best = Infinity;
      for (let i = 0; i < 9; i++) {
        if (!board[i]) {
          board[i] = humanMark;
          best = Math.min(best, minimax(board, depth + 1, true, aiMark, humanMark));
          board[i] = null;
        }
      }
      return best;
    }
  }

  function chooseAIMove3x3(board, difficulty, aiMark = 'O') {
    const humanMark = aiMark === 'O' ? 'X' : 'O';
    const empty = [];
    for (let i = 0; i < 9; i++) if (!board[i]) empty.push(i);
    if (empty.length === 0) return -1;

    if (difficulty === 'easy') {
      return empty[Math.floor(Math.random() * empty.length)];
    }

    if (difficulty === 'medium') {
      // 1. Take immediate win
      for (const idx of empty) {
        board[idx] = aiMark;
        if (checkWinner3x3(board)?.winner === aiMark) { board[idx] = null; return idx; }
        board[idx] = null;
      }
      // 2. Block human win
      for (const idx of empty) {
        board[idx] = humanMark;
        if (checkWinner3x3(board)?.winner === humanMark) { board[idx] = null; return idx; }
        board[idx] = null;
      }
      if (!board[4]) return 4;
      return empty[Math.floor(Math.random() * empty.length)];
    }

    // Hard: Optimal Minimax
    let bestScore = -Infinity;
    let bestMove = empty[0];
    for (const idx of empty) {
      board[idx] = aiMark;
      const score = minimax(board, 0, false, aiMark, humanMark);
      board[idx] = null;
      if (score > bestScore) {
        bestScore = score;
        bestMove = idx;
      }
    }
    return bestMove;
  }

  function loadSave() {
    const defaults = {
      names: { X: 'Player X', O: 'Player O' },
      stats: { wins: 0, losses: 0, draws: 0, streak: 0, bestStreak: 0 },
      achievements: [],
      settings: { sfx: true, volume: 0.65, theme: 'cyber', marks: 'classic' }
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const p = JSON.parse(raw);
      return {
        ...defaults,
        names: { ...defaults.names, ...(p.names || {}) },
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

  class TttAudio {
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
        case 'x': this.tone(420, 620, 0.08, 'triangle', 0.14); break;
        case 'o': this.tone(340, 480, 0.08, 'sine', 0.14); break;
        case 'win': this.tone(440, 980, 0.32, 'triangle', 0.18); break;
        case 'draw': this.tone(300, 260, 0.22, 'sine', 0.12); break;
        case 'click': this.tone(520, 640, 0.05, 'sine', 0.08); break;
      }
    }
  }

  function createNeonTicTacToeGame(container, options = {}) {
    if (!container) throw new Error('Container element is required');
    const save = loadSave();
    if (options.boardTheme) save.settings.theme = options.boardTheme;
    if (typeof options.sound === 'boolean') save.settings.sfx = options.sound;
    const audio = new TttAudio(save.settings);

    const state = {
      mode: options.gameMode || 'pvc', // pvp, pvc, bo3, bo5, tournament, ultimate
      difficulty: options.aiDifficulty || 'medium', // easy, medium, hard
      turn: 'X',
      board: Array(9).fill(null),
      winResult: null,
      seriesScore: { X: 0, O: 0, draws: 0 },
      round: 1,
      paused: false,
      modal: 'MENU', // MENU, MODES, ULTIMATE_RULES, STATS, SETTINGS, PAUSE, SERIES_OVER, NONE
      // Ultimate TTT state
      ultBoards: Array.from({ length: 9 }, () => Array(9).fill(null)),
      ultMacro: Array(9).fill(null), // 'X', 'O', 'DRAW', null
      ultActiveBoard: -1, // -1 means free choice
      ultWinner: null,
      aiTimer: null,
      destroyed: false
    };

    container.innerHTML = `
      <header class="neon-ttt-header">
        <div class="neon-ttt-brand">
          <button type="button" class="neon-ttt-back-btn" data-nt="back" title="Back to Arcade">
            <span>←</span><span class="neon-ttt-btn-label">Arcade</span>
          </button>
          <div>
            <div class="neon-ttt-logo">NEON TIC TAC TOE</div>
            <div class="neon-ttt-subtitle">STRATEGIC GRID</div>
          </div>
        </div>
        <div class="neon-ttt-actions">
          <button type="button" class="neon-ttt-icon-btn" data-nt="modes"><span>🎮</span><span class="neon-ttt-btn-label">Modes</span></button>
          <button type="button" class="neon-ttt-icon-btn" data-nt="sound"><span data-nt="soundIcon">${save.settings.sfx ? '🔊' : '🔇'}</span><span class="neon-ttt-btn-label">Sound</span></button>
          <button type="button" class="neon-ttt-icon-btn" data-nt="pause"><span>⏸</span><span class="neon-ttt-btn-label">Pause</span></button>
          <button type="button" class="neon-ttt-icon-btn" data-nt="restart"><span>↻</span><span class="neon-ttt-btn-label">Restart</span></button>
          <button type="button" class="neon-ttt-icon-btn" data-nt="settings"><span>⚙</span><span class="neon-ttt-btn-label">Settings</span></button>
        </div>
      </header>

      <div class="neon-ttt-scoreboard">
        <div class="neon-ttt-score-card" data-nt="cardX">
          <span data-nt="nameX">${save.names.X}</span>
          <strong style="color:var(--nt-cyan)" data-nt="scoreX">0</strong>
        </div>
        <div class="neon-ttt-score-card">
          <span data-nt="roundLbl">Round 1 • Draws</span>
          <strong style="color:var(--nt-gold)" data-nt="scoreD">0</strong>
        </div>
        <div class="neon-ttt-score-card" data-nt="cardO">
          <span data-nt="nameO">${save.names.O}</span>
          <strong style="color:var(--nt-pink)" data-nt="scoreO">0</strong>
        </div>
      </div>

      <div class="neon-ttt-status" data-nt="status">Player X's Turn</div>

      <main class="neon-ttt-arena" data-nt="arena"></main>

      <div class="neon-ttt-overlay" data-nt="overlay">
        <div class="neon-ttt-modal" data-nt="modal"></div>
      </div>
    `;

    const el = {
      cardX: container.querySelector('[data-nt="cardX"]'),
      cardO: container.querySelector('[data-nt="cardO"]'),
      nameX: container.querySelector('[data-nt="nameX"]'),
      nameO: container.querySelector('[data-nt="nameO"]'),
      scoreX: container.querySelector('[data-nt="scoreX"]'),
      scoreD: container.querySelector('[data-nt="scoreD"]'),
      scoreO: container.querySelector('[data-nt="scoreO"]'),
      roundLbl: container.querySelector('[data-nt="roundLbl"]'),
      status: container.querySelector('[data-nt="status"]'),
      arena: container.querySelector('[data-nt="arena"]'),
      overlay: container.querySelector('[data-nt="overlay"]'),
      modal: container.querySelector('[data-nt="modal"]'),
      soundIcon: container.querySelector('[data-nt="soundIcon"]')
    };

    function unlockAchievement(id) {
      if (!save.achievements.includes(id)) {
        save.achievements.push(id);
        persistSave(save);
      }
    }

    function isAIOpponent() {
      return state.mode === 'pvc' || state.mode === 'bo3' || state.mode === 'bo5' || state.mode === 'tournament';
    }

    function activeDifficulty() {
      if (state.mode === 'tournament') {
        if (state.round === 1) return 'easy';
        if (state.round === 2) return 'medium';
        return 'hard';
      }
      return state.difficulty;
    }

    function markSymbol(m) {
      if (!m) return '';
      return (MARK_STYLES[save.settings.marks] || MARK_STYLES.classic)[m];
    }

    function renderArena() {
      const nameO = isAIOpponent() ? `AI (${activeDifficulty()})` : save.names.O;
      el.nameX.textContent = save.names.X;
      el.nameO.textContent = nameO;
      el.scoreX.textContent = String(state.seriesScore.X);
      el.scoreD.textContent = String(state.seriesScore.draws);
      el.scoreO.textContent = String(state.seriesScore.O);
      el.roundLbl.textContent = `Round ${state.round} • Draws`;

      el.cardX.classList.toggle('active-x', state.turn === 'X' && !state.winResult && !state.ultWinner);
      el.cardO.classList.toggle('active-o', state.turn === 'O' && !state.winResult && !state.ultWinner);

      if (state.mode === 'ultimate') {
        if (state.ultWinner) {
          el.status.textContent = state.ultWinner === 'DRAW' ? 'Ultimate Draw!' : `${state.ultWinner === 'X' ? save.names.X : nameO} Wins Ultimate!`;
        } else {
          const bTxt = state.ultActiveBoard === -1 ? 'Any Open Board' : `Board #${state.ultActiveBoard + 1}`;
          el.status.textContent = `${state.turn === 'X' ? save.names.X : nameO}'s Turn • ${bTxt}`;
        }

        el.arena.innerHTML = `
          <div class="neon-ttt-ultimate-wrap">
            ${state.ultBoards.map((micro, bIdx) => {
              const mState = state.ultMacro[bIdx];
              const isAct = !state.ultWinner && !mState && (state.ultActiveBoard === -1 || state.ultActiveBoard === bIdx);
              const cls = mState === 'X' ? 'won-x' : mState === 'O' ? 'won-o' : '';
              return `
                <div class="neon-ttt-micro ${isAct ? 'active-board' : ''} ${cls}">
                  ${micro.map((val, cIdx) => `
                    <button type="button" class="neon-ttt-micro-cell ${val === 'X' ? 'x' : val === 'O' ? 'o' : ''}" data-ult-b="${bIdx}" data-ult-c="${cIdx}" ${val || mState || !isAct || state.ultWinner ? 'disabled' : ''}>
                      ${markSymbol(val)}
                    </button>
                  `).join('')}
                </div>
              `;
            }).join('')}
          </div>
          <div class="neon-ttt-btn-row">
            <button type="button" class="neon-ttt-btn" data-nt="ultHelp">Ultimate Rules</button>
            <button type="button" class="neon-ttt-btn primary" data-nt="nextRound">New Ultimate Match</button>
          </div>
        `;
        return;
      }

      // Standard 3x3 render
      if (state.winResult) {
        if (state.winResult.winner === 'DRAW') el.status.textContent = 'Round Draw!';
        else el.status.textContent = `${state.winResult.winner === 'X' ? save.names.X : nameO} Wins Round ${state.round}!`;
      } else {
        el.status.textContent = `${state.turn === 'X' ? save.names.X : nameO}'s Turn (${markSymbol(state.turn)})`;
      }

      let svgLine = '';
      if (state.winResult && state.winResult.line) {
        const [a, , c] = state.winResult.line;
        const coords = (idx) => ({ x: (idx % 3) * 100 + 50, y: Math.floor(idx / 3) * 100 + 50 });
        const p1 = coords(a), p2 = coords(c);
        svgLine = `<svg class="neon-ttt-win-svg" viewBox="0 0 300 300"><line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="#facc15" stroke-width="10" stroke-linecap="round"/></svg>`;
      }

      el.arena.innerHTML = `
        <div class="neon-ttt-board-wrap theme-${save.settings.theme}">
          <div class="neon-ttt-board">
            ${state.board.map((val, idx) => {
              const isWin = state.winResult?.line?.includes(idx);
              return `
                <button type="button" class="neon-ttt-cell ${val === 'X' ? 'x' : val === 'O' ? 'o' : ''} ${isWin ? 'win-cell' : ''}" data-cell="${idx}" ${val || state.winResult ? 'disabled' : ''}>
                  ${markSymbol(val)}
                </button>
              `;
            }).join('')}
          </div>
          ${svgLine}
        </div>
        <div class="neon-ttt-btn-row">
          ${state.winResult ? '<button type="button" class="neon-ttt-btn primary" data-nt="nextRound">▶ Next Round</button>' : ''}
          <button type="button" class="neon-ttt-btn" data-nt="resetSeries">Reset Series</button>
        </div>
      `;
    }

    function handleRoundEnd(winner) {
      if (winner === 'X') {
        audio.play('win');
        state.seriesScore.X++;
        save.stats.wins++;
        save.stats.streak++;
        if (save.stats.streak > save.stats.bestStreak) save.stats.bestStreak = save.stats.streak;
        unlockAchievement('firstWin');
        if (save.stats.streak >= 5) unlockAchievement('streak5');
        if (activeDifficulty() === 'hard') unlockAchievement('drawHard');
      } else if (winner === 'O') {
        audio.play('win');
        state.seriesScore.O++;
        if (isAIOpponent()) {
          save.stats.losses++;
          save.stats.streak = 0;
        }
      } else {
        audio.play('draw');
        state.seriesScore.draws++;
        save.stats.draws++;
        if (activeDifficulty() === 'hard') unlockAchievement('drawHard');
      }
      persistSave(save);
      if (typeof options.onScoreChange === 'function') options.onScoreChange(state.seriesScore.X);
      if (typeof options.onGameOver === 'function') options.onGameOver({ winner, round: state.round, series: state.seriesScore });

      // Check Best of 3 / Best of 5 / Tournament completion
      const target = state.mode === 'bo3' ? 2 : state.mode === 'bo5' ? 3 : state.mode === 'tournament' ? 4 : 0;
      if (target > 0 && (state.seriesScore.X >= target || state.seriesScore.O >= target || (state.mode === 'tournament' && state.round >= 4))) {
        if (state.seriesScore.X > state.seriesScore.O) unlockAchievement('seriesWin');
        state.modal = 'SERIES_OVER';
        renderModal();
      }
    }

    function playMove3x3(idx) {
      if (state.paused || state.modal !== 'NONE' || state.winResult || state.board[idx]) return;
      state.board[idx] = state.turn;
      audio.play(state.turn === 'X' ? 'x' : 'o');
      if (typeof options.onMove === 'function') options.onMove(state.turn, idx);

      const res = checkWinner3x3(state.board);
      if (res) {
        state.winResult = res;
        renderArena();
        handleRoundEnd(res.winner);
        return;
      }

      state.turn = state.turn === 'X' ? 'O' : 'X';
      renderArena();

      if (isAIOpponent() && state.turn === 'O' && !state.paused && !state.destroyed) {
        clearTimeout(state.aiTimer);
        state.aiTimer = setTimeout(() => {
          const mv = chooseAIMove3x3([...state.board], activeDifficulty(), 'O');
          if (mv >= 0) playMove3x3(mv);
        }, 280);
      }
    }

    function playUltimateMove(bIdx, cIdx) {
      if (state.paused || state.modal !== 'NONE' || state.ultWinner) return;
      if (state.ultActiveBoard !== -1 && state.ultActiveBoard !== bIdx) return;
      if (state.ultMacro[bIdx] || state.ultBoards[bIdx][cIdx]) return;

      state.ultBoards[bIdx][cIdx] = state.turn;
      audio.play(state.turn === 'X' ? 'x' : 'o');

      const microRes = checkWinner3x3(state.ultBoards[bIdx]);
      if (microRes) {
        state.ultMacro[bIdx] = microRes.winner;
      }

      const macroCheck = checkWinner3x3(state.ultMacro.map((v) => (v === 'DRAW' ? null : v)));
      if (macroCheck && macroCheck.winner !== 'DRAW') {
        state.ultWinner = macroCheck.winner;
        unlockAchievement('ultimateWin');
        handleRoundEnd(state.ultWinner);
        renderArena();
        return;
      } else if (state.ultMacro.every((v) => v !== null)) {
        state.ultWinner = 'DRAW';
        handleRoundEnd('DRAW');
        renderArena();
        return;
      }

      state.ultActiveBoard = state.ultMacro[cIdx] === null ? cIdx : -1;
      state.turn = state.turn === 'X' ? 'O' : 'X';
      renderArena();
    }

    function resetRound(advanceRound = false) {
      clearTimeout(state.aiTimer);
      if (advanceRound) state.round++;
      state.turn = 'X';
      state.board = Array(9).fill(null);
      state.winResult = null;
      state.ultBoards = Array.from({ length: 9 }, () => Array(9).fill(null));
      state.ultMacro = Array(9).fill(null);
      state.ultActiveBoard = -1;
      state.ultWinner = null;
      renderArena();
    }

    function startMatch(mode = state.mode, diff = state.difficulty) {
      state.mode = mode;
      state.difficulty = diff;
      state.seriesScore = { X: 0, O: 0, draws: 0 };
      state.round = 1;
      state.paused = false;
      state.modal = 'NONE';
      resetRound(false);
      renderModal();
    }

    function renderModal() {
      const m = el.modal;
      if (state.modal === 'NONE') {
        el.overlay.classList.add('hidden');
        return;
      }
      el.overlay.classList.remove('hidden');

      if (state.modal === 'MENU') {
        m.innerHTML = `
          <h1 class="neon-ttt-modal-title">NEON TIC TAC TOE</h1>
          <p class="neon-ttt-modal-sub">Minimax AI • Best-of Series • Ultimate 9×9 Mode</p>
          <div class="neon-ttt-btn-row">
            <button type="button" class="neon-ttt-btn primary" data-nt-act="quick">▶ Play vs AI</button>
          </div>
          <div class="neon-ttt-btn-row">
            <button type="button" class="neon-ttt-btn" data-nt-act="modes">All Modes</button>
            <button type="button" class="neon-ttt-btn" data-nt-act="ultimate">Ultimate 9×9</button>
            <button type="button" class="neon-ttt-btn" data-nt-act="stats">Stats &amp; Awards</button>
            <button type="button" class="neon-ttt-btn" data-nt-act="settings">Settings</button>
          </div>
        `;
      } else if (state.modal === 'MODES') {
        m.innerHTML = `
          <h2 class="neon-ttt-modal-title">GAME MODES</h2>
          <div class="neon-ttt-grid">
            <button type="button" class="neon-ttt-select-card ${state.mode === 'pvc' ? 'selected' : ''}" data-nt-mode="pvc"><strong>Player vs Computer</strong><span style="font-size:11px;color:var(--nt-muted)">Single-player vs AI</span></button>
            <button type="button" class="neon-ttt-select-card ${state.mode === 'pvp' ? 'selected' : ''}" data-nt-mode="pvp"><strong>Player vs Player</strong><span style="font-size:11px;color:var(--nt-muted)">2 players on one device</span></button>
            <button type="button" class="neon-ttt-select-card ${state.mode === 'bo3' ? 'selected' : ''}" data-nt-mode="bo3"><strong>Best of 3</strong><span style="font-size:11px;color:var(--nt-muted)">First to 2 round wins</span></button>
            <button type="button" class="neon-ttt-select-card ${state.mode === 'bo5' ? 'selected' : ''}" data-nt-mode="bo5"><strong>Best of 5</strong><span style="font-size:11px;color:var(--nt-muted)">First to 3 round wins</span></button>
            <button type="button" class="neon-ttt-select-card ${state.mode === 'tournament' ? 'selected' : ''}" data-nt-mode="tournament"><strong>Tournament Gauntlet</strong><span style="font-size:11px;color:var(--nt-muted)">4 escalating AI rounds</span></button>
            <button type="button" class="neon-ttt-select-card ${state.mode === 'ultimate' ? 'selected' : ''}" data-nt-mode="ultimate"><strong>Ultimate Tic Tac Toe</strong><span style="font-size:11px;color:var(--nt-muted)">9 nested 3×3 boards</span></button>
          </div>
          <div class="neon-ttt-btn-row">
            ${['easy', 'medium', 'hard'].map((d) => `<button type="button" class="neon-ttt-btn ${state.difficulty === d ? 'primary' : ''}" data-nt-diff="${d}">AI: ${d.toUpperCase()}</button>`).join('')}
          </div>
          <div class="neon-ttt-btn-row">
            <button type="button" class="neon-ttt-btn primary" data-nt-act="start">▶ START MATCH</button>
            <button type="button" class="neon-ttt-btn" data-nt-act="menu">Back</button>
          </div>
        `;
      } else if (state.modal === 'ULTIMATE_RULES') {
        m.innerHTML = `
          <h2 class="neon-ttt-modal-title">ULTIMATE TIC TAC TOE</h2>
          <p class="neon-ttt-modal-sub" style="text-align:left;line-height:1.5;">
            • The grid contains 9 micro 3×3 boards inside one macro 3×3 board.<br/>
            • The cell you choose inside a micro-board sends your opponent to that corresponding micro-board on their next turn.<br/>
            • If sent to an already-won or full board, the opponent gets a free choice anywhere!<br/>
            • Win 3 micro-boards in a row to claim victory.
          </p>
          <div class="neon-ttt-btn-row">
            <button type="button" class="neon-ttt-btn" data-nt-act="close">Got It</button>
          </div>
        `;
      } else if (state.modal === 'STATS') {
        m.innerHTML = `
          <h2 class="neon-ttt-modal-title">STATISTICS</h2>
          <p class="neon-ttt-modal-sub">Wins: ${save.stats.wins} • Losses: ${save.stats.losses} • Draws: ${save.stats.draws} • Best Streak: ${save.stats.bestStreak}</p>
          <div class="neon-ttt-grid">
            ${ACHIEVEMENTS.map((a) => {
              const ok = save.achievements.includes(a.id);
              return `<div class="neon-ttt-select-card ${ok ? 'selected' : ''}"><strong>${ok ? '🏆' : '🔒'} ${a.name}</strong><span style="font-size:11px;color:var(--nt-muted)">${a.desc}</span></div>`;
            }).join('')}
          </div>
          <div class="neon-ttt-btn-row">
            <button type="button" class="neon-ttt-btn" data-nt-act="menu">Back</button>
          </div>
        `;
      } else if (state.modal === 'SETTINGS') {
        m.innerHTML = `
          <h2 class="neon-ttt-modal-title">SETTINGS</h2>
          <input type="text" class="neon-ttt-input" data-nt-name="X" value="${save.names.X}" maxlength="14" placeholder="Player X Name" />
          <input type="text" class="neon-ttt-input" data-nt-name="O" value="${save.names.O}" maxlength="14" placeholder="Player O Name" />
          <div class="neon-ttt-btn-row">
            <button type="button" class="neon-ttt-btn" data-nt-set="sfx">SFX: ${save.settings.sfx ? 'ON' : 'OFF'}</button>
            ${['cyber', 'violet', 'emerald'].map((t) => `<button type="button" class="neon-ttt-btn ${save.settings.theme === t ? 'primary' : ''}" data-nt-th="${t}">${t.toUpperCase()}</button>`).join('')}
            ${['classic', 'cyber', 'royal'].map((mk) => `<button type="button" class="neon-ttt-btn ${save.settings.marks === mk ? 'primary' : ''}" data-nt-mk="${mk}">${MARK_STYLES[mk].X}/${MARK_STYLES[mk].O}</button>`).join('')}
          </div>
          <div class="neon-ttt-btn-row">
            <button type="button" class="neon-ttt-btn" data-nt-act="close">Done</button>
          </div>
        `;
      } else if (state.modal === 'PAUSE') {
        m.innerHTML = `
          <h2 class="neon-ttt-modal-title">PAUSED</h2>
          <div class="neon-ttt-btn-row">
            <button type="button" class="neon-ttt-btn primary" data-nt-act="close">▶ RESUME</button>
            <button type="button" class="neon-ttt-btn" data-nt-act="start">↻ RESTART</button>
            <button type="button" class="neon-ttt-btn" data-nt-act="menu">Main Menu</button>
          </div>
        `;
      } else if (state.modal === 'SERIES_OVER') {
        const xWon = state.seriesScore.X >= state.seriesScore.O;
        m.innerHTML = `
          <h2 class="neon-ttt-modal-title">SERIES COMPLETE!</h2>
          <p class="neon-ttt-modal-sub">${xWon ? save.names.X : 'Opponent'} takes the series (${state.seriesScore.X} – ${state.seriesScore.O})!</p>
          <div class="neon-ttt-btn-row">
            <button type="button" class="neon-ttt-btn primary" data-nt-act="start">↻ NEW SERIES</button>
            <button type="button" class="neon-ttt-btn" data-nt-act="menu">Main Menu</button>
          </div>
        `;
      }
    }

    container.addEventListener('click', (e) => {
      const cell = e.target.closest('[data-cell]');
      if (cell) { playMove3x3(Number(cell.getAttribute('data-cell'))); return; }

      const ult = e.target.closest('[data-ult-b]');
      if (ult) {
        playUltimateMove(Number(ult.getAttribute('data-ult-b')), Number(ult.getAttribute('data-ult-c')));
        return;
      }

      const btn = e.target.closest('[data-nt]');
      if (!btn) return;
      const a = btn.getAttribute('data-nt');
      if (a === 'back') {
        if (typeof options.onExit === 'function') options.onExit();
        else window.location.href = '../../index.html';
      } else if (a === 'modes') { state.modal = 'MODES'; renderModal(); }
      else if (a === 'sound') {
        save.settings.sfx = !save.settings.sfx;
        el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇';
        persistSave(save);
      } else if (a === 'pause') { state.paused = true; state.modal = 'PAUSE'; renderModal(); }
      else if (a === 'restart' || a === 'resetSeries') { startMatch(state.mode, state.difficulty); }
      else if (a === 'settings') { state.modal = 'SETTINGS'; renderModal(); }
      else if (a === 'nextRound') { resetRound(true); }
      else if (a === 'ultHelp') { state.modal = 'ULTIMATE_RULES'; renderModal(); }
    });

    el.modal.addEventListener('click', (e) => {
      const act = e.target.closest('[data-nt-act]')?.getAttribute('data-nt-act');
      if (act) {
        audio.play('click');
        if (act === 'quick') startMatch('pvc', state.difficulty);
        else if (act === 'start') startMatch(state.mode, state.difficulty);
        else if (act === 'ultimate') startMatch('ultimate', state.difficulty);
        else if (act === 'modes') { state.modal = 'MODES'; renderModal(); }
        else if (act === 'stats') { state.modal = 'STATS'; renderModal(); }
        else if (act === 'settings') { state.modal = 'SETTINGS'; renderModal(); }
        else if (act === 'menu') { state.modal = 'MENU'; renderModal(); }
        else if (act === 'close') { state.paused = false; state.modal = 'NONE'; renderModal(); renderArena(); }
        return;
      }

      const md = e.target.closest('[data-nt-mode]')?.getAttribute('data-nt-mode');
      if (md) { state.mode = md; renderModal(); return; }
      const df = e.target.closest('[data-nt-diff]')?.getAttribute('data-nt-diff');
      if (df) { state.difficulty = df; renderModal(); return; }
      const th = e.target.closest('[data-nt-th]')?.getAttribute('data-nt-th');
      if (th) { save.settings.theme = th; persistSave(save); renderArena(); renderModal(); return; }
      const mk = e.target.closest('[data-nt-mk]')?.getAttribute('data-nt-mk');
      if (mk) { save.settings.marks = mk; persistSave(save); renderArena(); renderModal(); return; }
      const st = e.target.closest('[data-nt-set]')?.getAttribute('data-nt-set');
      if (st === 'sfx') {
        save.settings.sfx = !save.settings.sfx;
        el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇';
        persistSave(save);
        renderModal();
      }
    });

    el.modal.addEventListener('input', (e) => {
      if (e.target.matches('[data-nt-name]')) {
        save.names[e.target.getAttribute('data-nt-name')] = e.target.value || 'Player';
        persistSave(save);
      }
    });

    renderArena();
    renderModal();

    return {
      start: () => startMatch(state.mode, state.difficulty),
      pause: () => { state.paused = true; state.modal = 'PAUSE'; renderModal(); },
      resume: () => { state.paused = false; state.modal = 'NONE'; renderModal(); renderArena(); },
      restart: () => startMatch(state.mode, state.difficulty),
      destroy: () => {
        state.destroyed = true;
        clearTimeout(state.aiTimer);
        container.innerHTML = '';
      }
    };
  }

  global.NeonTttLogic = { checkWinner3x3, chooseAIMove3x3, WIN_LINES };
  global.createNeonTicTacToeGame = createNeonTicTacToeGame;
})(window);
