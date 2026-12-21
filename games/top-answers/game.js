(function (global) {
  'use strict';

  const STORAGE_KEYS = {
    best: 'topAnswers_best',
    sound: 'topAnswers_sound',
    dailyDone: 'topAnswers_dailyDone',
    played: 'topAnswers_played',
  };

  function normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function singularize(word) {
    if (word.length > 4 && word.endsWith('ies')) return word.slice(0, -3) + 'y';
    if (word.length > 3 && word.endsWith('es')) return word.slice(0, -2);
    if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
    return word;
  }

  function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      }
    }
    return dp[m][n];
  }

  function isMatch(guessRaw, answerObj) {
    const g = normalizeText(guessRaw);
    if (!g) return false;
    const candidates = [answerObj.text, ...(answerObj.aliases || [])].map(normalizeText);
    const gSing = singularize(g);

    for (const cand of candidates) {
      if (!cand) continue;
      if (g === cand || gSing === singularize(cand)) return true;
      const maxDist = cand.length >= 7 ? 2 : cand.length >= 4 ? 1 : 0;
      if (maxDist > 0 && levenshtein(g, cand) <= maxDist) return true;
      // Multi-word partial match if guess is a core word >= 4 chars
      const words = cand.split(' ');
      if (words.length > 1 && g.length >= 4 && words.some((w) => singularize(w) === gSing)) {
        return true;
      }
    }
    return false;
  }

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function createRng(seed) {
    let s = (seed >>> 0) || 1;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function pickQuestions(bank, count, seed, categoryFilter) {
    const pool = categoryFilter ? bank.filter((q) => q.category === categoryFilter) : [...bank];
    const rng = seed ? createRng(seed) : Math.random;
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    return pool.slice(0, Math.min(count, pool.length));
  }

  function createAudioSynth() {
    let ctx = null;
    let enabled = true;
    try {
      enabled = localStorage.getItem(STORAGE_KEYS.sound) !== 'false';
    } catch (_) {}

    function ensureCtx() {
      if (!enabled || typeof window === 'undefined') return null;
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ctx = new AC();
      }
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }

    function tone(freq, dur, type, vol) {
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(vol || 0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + dur);
    }

    return {
      isEnabled: () => enabled,
      toggle() {
        enabled = !enabled;
        try {
          localStorage.setItem(STORAGE_KEYS.sound, String(enabled));
        } catch (_) {}
        return enabled;
      },
      correct: () => {
        tone(587, 0.1, 'triangle', 0.1);
        setTimeout(() => tone(880, 0.16, 'triangle', 0.1), 70);
      },
      strike: () => tone(175, 0.22, 'sawtooth', 0.08),
      win: () => {
        [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.1), i * 75));
      },
    };
  }

  function createTopAnswersGame() {
    const bank = global.TOP_ANSWERS_BANK;
    const audio = createAudioSynth();

    const els = {
      modeBadge: document.getElementById('mode-badge'),
      p1Label: document.getElementById('p1-label'),
      p2Label: document.getElementById('p2-label'),
      hudScore: document.getElementById('hud-score'),
      hudBest: document.getElementById('hud-best'),
      hudRound: document.getElementById('hud-round'),
      hudStrikes: document.getElementById('hud-strikes'),
      catBadge: document.getElementById('cat-badge'),
      turnBadge: document.getElementById('turn-badge'),
      promptText: document.getElementById('prompt-text'),
      answersGrid: document.getElementById('answers-grid'),
      guessForm: document.getElementById('guess-form'),
      guessInput: document.getElementById('guess-input'),
      btnSubmit: document.getElementById('btn-submit'),
      btnHint: document.getElementById('btn-hint'),
      hintCount: document.getElementById('hint-count'),
      btnNextQ: document.getElementById('btn-next-q'),
      feedback: document.getElementById('feedback-msg'),
      catSelect: document.getElementById('cat-select'),
      btnSound: document.getElementById('btn-sound'),
      endTitle: document.getElementById('end-title'),
      endSummary: document.getElementById('end-summary'),
      overlays: {
        menu: document.getElementById('overlay-menu'),
        pause: document.getElementById('overlay-pause'),
        end: document.getElementById('overlay-end'),
      },
    };

    // Populate category select
    bank.CATEGORIES.forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = cat;
      opt.textContent = cat;
      els.catSelect.appendChild(opt);
    });

    let bestScore = 0;
    try {
      bestScore = parseInt(localStorage.getItem(STORAGE_KEYS.best) || '0', 10) || 0;
    } catch (_) {}

    let state = {
      screen: 'menu',
      mode: 'classic', // classic | daily | category | 2p
      category: null,
      questions: [],
      qIdx: 0,
      revealed: [],
      roundEnded: false,
      strikes: 0,
      hints: 3,
      scoreP1: 0,
      scoreP2: 0,
      activePlayer: 1,
    };

    function showOverlay(name) {
      Object.keys(els.overlays).forEach((k) => {
        els.overlays[k].classList.toggle('active', k === name);
      });
    }

    function syncSoundBtn() {
      const on = audio.isEnabled();
      els.btnSound.setAttribute('aria-pressed', String(on));
      els.btnSound.textContent = on ? '🔊 Sound' : '🔇 Muted';
    }

    function updateHud() {
      if (state.mode === '2p') {
        els.p1Label.textContent = 'PLAYER 1';
        els.p2Label.textContent = 'PLAYER 2';
        els.hudScore.textContent = String(state.scoreP1);
        els.hudBest.textContent = String(state.scoreP2);
        els.turnBadge.hidden = false;
        els.turnBadge.textContent = `PLAYER ${state.activePlayer} TURN`;
      } else {
        els.p1Label.textContent = 'SCORE';
        els.p2Label.textContent = 'BEST';
        els.hudScore.textContent = String(state.scoreP1);
        els.hudBest.textContent = String(bestScore);
        els.turnBadge.hidden = true;
      }
      els.hudRound.textContent = `${Math.min(state.qIdx + 1, state.questions.length || 5)} / ${state.questions.length || 5}`;
      els.hudStrikes.textContent = `✕ ${state.strikes} / 3`;
      els.hintCount.textContent = String(state.hints);
      els.btnHint.disabled = state.hints <= 0 || state.roundEnded || state.screen !== 'playing';
      els.modeBadge.textContent =
        state.mode === 'daily'
          ? `DAILY · ${getTodayKey()}`
          : state.mode === '2p'
          ? '2-PLAYER PASS & PLAY'
          : state.mode === 'category'
          ? `CATEGORY · ${state.category}`
          : 'CLASSIC · 5 ROUNDS';
    }

    function renderBoard() {
      const q = state.questions[state.qIdx];
      if (!q) return;
      els.catBadge.textContent = q.category.toUpperCase();
      els.promptText.textContent = q.prompt;
      els.answersGrid.innerHTML = '';

      q.answers.forEach((ans, idx) => {
        const isRev = state.revealed[idx];
        const slot = document.createElement('div');
        slot.className = 'answer-slot' + (isRev ? ' revealed' : state.roundEnded ? ' missed' : '');
        const rank = document.createElement('span');
        rank.className = 'slot-rank';
        rank.textContent = `#${idx + 1}`;
        const txt = document.createElement('span');
        txt.className = 'slot-text';
        txt.textContent = isRev || state.roundEnded ? ans.text : '••••••••';
        const pts = document.createElement('span');
        pts.className = 'slot-pts';
        pts.textContent = isRev || state.roundEnded ? `+${ans.points}` : `${ans.points} pts`;
        slot.append(rank, txt, pts);
        els.answersGrid.appendChild(slot);
      });

      els.btnNextQ.hidden = !state.roundEnded;
      els.guessInput.disabled = state.roundEnded;
      els.btnSubmit.disabled = state.roundEnded;
      updateHud();
    }

    function startMatch(mode, category) {
      let seed = null;
      if (mode === 'daily') {
        const d = getTodayKey();
        seed = d.split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 17);
      }
      const qs = pickQuestions(bank.QUESTIONS, 5, seed, mode === 'category' ? category : null);
      state = {
        screen: 'playing',
        mode,
        category: category || null,
        questions: qs,
        qIdx: 0,
        revealed: new Array(qs[0].answers.length).fill(false),
        roundEnded: false,
        strikes: 0,
        hints: 3,
        scoreP1: 0,
        scoreP2: 0,
        activePlayer: 1,
      };
      els.feedback.textContent = '';
      showOverlay(null);
      renderBoard();
      els.guessInput.focus();
    }

    function finishQuestion(msg) {
      state.roundEnded = true;
      els.feedback.textContent = msg;
      els.btnNextQ.textContent = state.qIdx + 1 >= state.questions.length ? 'See Final Score →' : 'Next Question →';
      renderBoard();
    }

    function submitGuess(raw) {
      if (state.screen !== 'playing' || state.roundEnded) return;
      const guess = String(raw || '').trim();
      if (!guess) return;
      const q = state.questions[state.qIdx];

      let matchedIdx = -1;
      let alreadyFound = false;
      for (let i = 0; i < q.answers.length; i++) {
        if (isMatch(guess, q.answers[i])) {
          if (state.revealed[i]) {
            alreadyFound = true;
          } else {
            matchedIdx = i;
            break;
          }
        }
      }

      if (alreadyFound && matchedIdx === -1) {
        els.feedback.textContent = 'Already revealed! Try another answer.';
        return;
      }

      if (matchedIdx !== -1) {
        state.revealed[matchedIdx] = true;
        const pts = q.answers[matchedIdx].points;
        if (state.mode === '2p' && state.activePlayer === 2) {
          state.scoreP2 += pts;
        } else {
          state.scoreP1 += pts;
        }
        if (state.mode !== '2p' && state.scoreP1 > bestScore) {
          bestScore = state.scoreP1;
          try {
            localStorage.setItem(STORAGE_KEYS.best, String(bestScore));
          } catch (_) {}
        }
        audio.correct();
        els.feedback.textContent = `Nice! "${q.answers[matchedIdx].text}" (+${pts} pts)`;
        if (state.revealed.every(Boolean)) {
          finishQuestion('Board cleared! All top answers found!');
        } else {
          if (state.mode === '2p') state.activePlayer = state.activePlayer === 1 ? 2 : 1;
          renderBoard();
        }
      } else {
        state.strikes++;
        audio.strike();
        if (state.strikes >= 3) {
          finishQuestion('3 Strikes! Revealing remaining answers.');
        } else {
          if (state.mode === '2p') state.activePlayer = state.activePlayer === 1 ? 2 : 1;
          els.feedback.textContent = `Strike ${state.strikes} / 3 — not on the board!`;
          renderBoard();
        }
      }
    }

    function useHint() {
      if (state.hints <= 0 || state.roundEnded || state.screen !== 'playing') return;
      const q = state.questions[state.qIdx];
      const idx = state.revealed.findIndex((r) => !r);
      if (idx === -1) return;
      state.hints--;
      const ans = q.answers[idx].text;
      els.feedback.textContent = `Hint (#${idx + 1}): Starts with "${ans.slice(0, 2).toUpperCase()}..." (${ans.length} chars)`;
      updateHud();
    }

    function nextQuestion() {
      if (state.qIdx + 1 >= state.questions.length) {
        state.screen = 'end';
        audio.win();
        try {
          const played = parseInt(localStorage.getItem(STORAGE_KEYS.played) || '0', 10) + 1;
          localStorage.setItem(STORAGE_KEYS.played, String(played));
          if (state.mode === 'daily') localStorage.setItem(STORAGE_KEYS.dailyDone, getTodayKey());
        } catch (_) {}
        if (state.mode === '2p') {
          els.endTitle.textContent =
            state.scoreP1 > state.scoreP2 ? 'PLAYER 1 WINS!' : state.scoreP2 > state.scoreP1 ? 'PLAYER 2 WINS!' : 'TIE MATCH!';
          els.endSummary.textContent = `Player 1: ${state.scoreP1} pts · Player 2: ${state.scoreP2} pts`;
        } else {
          els.endTitle.textContent = 'FINAL SCORE';
          els.endSummary.textContent = `You scored ${state.scoreP1} points! Best: ${bestScore}`;
        }
        showOverlay('end');
        return;
      }
      state.qIdx++;
      state.revealed = new Array(state.questions[state.qIdx].answers.length).fill(false);
      state.roundEnded = false;
      state.strikes = 0;
      els.feedback.textContent = '';
      renderBoard();
      els.guessInput.focus();
    }

    els.guessForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = els.guessInput.value;
      els.guessInput.value = '';
      submitGuess(val);
    });

    document.getElementById('btn-mode-classic').addEventListener('click', () => startMatch('classic'));
    document.getElementById('btn-mode-daily').addEventListener('click', () => startMatch('daily'));
    document.getElementById('btn-mode-2p').addEventListener('click', () => startMatch('2p'));
    document.getElementById('btn-mode-cat').addEventListener('click', () => startMatch('category', els.catSelect.value));
    document.getElementById('btn-menu').addEventListener('click', () => {
      state.screen = 'menu';
      showOverlay('menu');
    });
    document.getElementById('btn-pause').addEventListener('click', () => {
      if (state.screen === 'playing') {
        state.screen = 'paused';
        showOverlay('pause');
      } else if (state.screen === 'paused') {
        state.screen = 'playing';
        showOverlay(null);
      }
    });
    document.getElementById('btn-resume').addEventListener('click', () => {
      state.screen = 'playing';
      showOverlay(null);
    });
    document.getElementById('btn-pause-menu').addEventListener('click', () => {
      state.screen = 'menu';
      showOverlay('menu');
    });
    document.getElementById('btn-restart').addEventListener('click', () => startMatch(state.mode, state.category));
    document.getElementById('btn-play-again').addEventListener('click', () => startMatch(state.mode, state.category));
    document.getElementById('btn-end-menu').addEventListener('click', () => {
      state.screen = 'menu';
      showOverlay('menu');
    });
    els.btnHint.addEventListener('click', useHint);
    els.btnNextQ.addEventListener('click', nextQuestion);
    els.btnSound.addEventListener('click', () => {
      audio.toggle();
      syncSoundBtn();
    });

    syncSoundBtn();
    updateHud();
    showOverlay('menu');

    return { startMatch, submitGuess, getState: () => state };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { normalizeText, isMatch };
  } else {
    global.createTopAnswersGame = createTopAnswersGame;
    document.addEventListener('DOMContentLoaded', () => {
      if (document.getElementById('answers-grid')) {
        global.__topAnswersApp = createTopAnswersGame();
      }
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
