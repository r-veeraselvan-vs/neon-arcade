(function (global) {
  'use strict';

  const STORAGE_KEYS = {
    best: 'neonHangman_best',
    streak: 'neonHangman_streak',
    sound: 'neonHangman_sound',
    dailyDone: 'neonHangman_dailyDone',
  };

  const MAX_WRONG = 6;
  const KB_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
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
      gain.gain.setValueAtTime(vol || 0.08, now);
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
      hit: () => tone(640, 0.1, 'triangle', 0.09),
      miss: () => tone(170, 0.18, 'sawtooth', 0.07),
      win: () => {
        [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.09), i * 75));
      },
      lose: () => {
        tone(280, 0.2, 'sawtooth', 0.08);
        setTimeout(() => tone(150, 0.28, 'sawtooth', 0.08), 140);
      },
    };
  }

  function createNeonHangmanGame() {
    const bank = global.NEON_HANGMAN_BANK;
    const canvas = document.getElementById('reactor-canvas');
    const ctx = canvas.getContext('2d');
    const audio = createAudioSynth();

    const els = {
      modeBadge: document.getElementById('mode-badge'),
      hudScore: document.getElementById('hud-score'),
      hudStreak: document.getElementById('hud-streak'),
      hudShields: document.getElementById('hud-shields'),
      hudFourthLabel: document.getElementById('hud-fourth-label'),
      hudFourth: document.getElementById('hud-fourth'),
      catBadge: document.getElementById('cat-badge'),
      diffBadge: document.getElementById('diff-badge'),
      wordSlots: document.getElementById('word-slots'),
      hintBanner: document.getElementById('hint-banner'),
      hintCount: document.getElementById('hint-count'),
      btnHint: document.getElementById('btn-hint'),
      keyboard: document.getElementById('keyboard'),
      selCategory: document.getElementById('sel-category'),
      selDiff: document.getElementById('sel-diff'),
      btnSound: document.getElementById('btn-sound'),
      resultTag: document.getElementById('result-tag'),
      resultTitle: document.getElementById('result-title'),
      resultSummary: document.getElementById('result-summary'),
      overlays: {
        menu: document.getElementById('overlay-menu'),
        p2: document.getElementById('overlay-2p'),
        pause: document.getElementById('overlay-pause'),
        result: document.getElementById('overlay-result'),
      },
    };

    // Populate categories
    const allOpt = document.createElement('option');
    allOpt.value = 'All';
    allOpt.textContent = 'All Categories';
    els.selCategory.appendChild(allOpt);
    bank.CATEGORIES.forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = cat;
      opt.textContent = cat;
      els.selCategory.appendChild(opt);
    });

    let bestScore = 0;
    let bestStreak = 0;
    try {
      bestScore = parseInt(localStorage.getItem(STORAGE_KEYS.best) || '0', 10) || 0;
      bestStreak = parseInt(localStorage.getItem(STORAGE_KEYS.streak) || '0', 10) || 0;
    } catch (_) {}

    let timerId = null;
    let pulsePhase = 0;

    let state = {
      screen: 'menu', // menu | playing | paused | result | p2setup
      mode: 'single', // single | daily | streak | 2p
      category: 'All',
      difficulty: 'All',
      word: 'GALAXY',
      wordCat: 'Science',
      wordDiff: 'Medium',
      customClue: '',
      guessed: new Set(),
      wrongCount: 0,
      hintsLeft: 2,
      score: 0,
      streak: 0,
      timeLeft: 90,
      roundOver: false,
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

    function stopTimer() {
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
    }

    function startTimer() {
      stopTimer();
      timerId = setInterval(() => {
        if (state.screen !== 'playing' || state.mode !== 'streak') return;
        state.timeLeft--;
        updateHud();
        if (state.timeLeft <= 0) {
          stopTimer();
          endRound(false, 'Time expired!');
        }
      }, 1000);
    }

    function pickWord(mode, cat, diff) {
      if (mode === 'daily') {
        const d = getTodayKey();
        const hash = d.split('').reduce((acc, ch) => (acc * 33 + ch.charCodeAt(0)) >>> 0, 5381);
        return bank.WORDS[hash % bank.WORDS.length];
      }
      const pool = bank.WORDS.filter(
        (item) => (cat === 'All' || item.category === cat) && (diff === 'All' || item.difficulty === diff)
      );
      const list = pool.length ? pool : bank.WORDS;
      return list[Math.floor(Math.random() * list.length)];
    }

    function startGame(mode, customWordObj) {
      stopTimer();
      state.mode = mode;
      state.category = els.selCategory.value;
      state.difficulty = els.selDiff.value;
      if (mode !== 'streak' && state.screen === 'menu') {
        state.score = 0;
        state.streak = 0;
      }
      if (mode === 'streak' && state.screen === 'menu') {
        state.score = 0;
        state.streak = 0;
        state.timeLeft = 90;
      }

      const chosen = customWordObj || pickWord(mode, state.category, state.difficulty);
      state.word = chosen.word;
      state.wordCat = chosen.category;
      state.wordDiff = chosen.difficulty;
      state.customClue = chosen.clue || '';
      state.guessed = new Set();
      state.wrongCount = 0;
      state.hintsLeft = mode === '2p' ? 1 : 2;
      state.roundOver = false;
      state.screen = 'playing';

      els.hintBanner.textContent = state.customClue ? `Clue: ${state.customClue}` : '';
      showOverlay(null);
      if (mode === 'streak') startTimer();
      renderWord();
      renderKeyboard();
      updateHud();
    }

    function updateHud() {
      els.hudScore.textContent = String(state.score);
      els.hudStreak.textContent = String(state.streak);
      els.hudShields.textContent = `${MAX_WRONG - state.wrongCount} / ${MAX_WRONG}`;
      if (state.mode === 'streak') {
        els.hudFourthLabel.textContent = 'TIME';
        els.hudFourth.textContent = `${state.timeLeft}s`;
      } else {
        els.hudFourthLabel.textContent = 'BEST';
        els.hudFourth.textContent = String(bestScore);
      }
      els.catBadge.textContent = state.wordCat.toUpperCase();
      els.diffBadge.textContent = state.wordDiff.toUpperCase();
      els.hintCount.textContent = String(state.hintsLeft);
      els.btnHint.disabled = state.hintsLeft <= 0 || state.roundOver || state.screen !== 'playing';
      els.modeBadge.textContent =
        state.mode === 'daily'
          ? `DAILY · ${getTodayKey()}`
          : state.mode === 'streak'
          ? 'TIMED STREAK'
          : state.mode === '2p'
          ? '2-PLAYER PASS & PLAY'
          : 'SINGLE PLAYER';
    }

    function renderWord() {
      els.wordSlots.innerHTML = '';
      for (const ch of state.word) {
        const box = document.createElement('div');
        const found = state.guessed.has(ch);
        box.className = 'letter-box' + (found ? ' revealed' : state.roundOver ? ' missed' : '');
        box.textContent = found || state.roundOver ? ch : '';
        els.wordSlots.appendChild(box);
      }
    }

    function renderKeyboard() {
      els.keyboard.innerHTML = '';
      KB_ROWS.forEach((row) => {
        const rowEl = document.createElement('div');
        rowEl.className = 'kb-row';
        for (const ch of row) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'key-btn';
          btn.textContent = ch;
          btn.dataset.letter = ch;
          if (state.guessed.has(ch)) {
            btn.disabled = true;
            btn.classList.add(state.word.includes(ch) ? 'correct' : 'wrong');
          } else if (state.roundOver || state.screen !== 'playing') {
            btn.disabled = true;
          }
          btn.addEventListener('click', () => guessLetter(ch));
          rowEl.appendChild(btn);
        }
        els.keyboard.appendChild(rowEl);
      });
    }

    function endRound(won, reason) {
      state.roundOver = true;
      state.screen = 'result';
      renderWord();
      renderKeyboard();

      if (won) {
        audio.win();
        const pts = state.word.length * 10 + (MAX_WRONG - state.wrongCount) * 15;
        state.score += pts;
        state.streak++;
        if (state.score > bestScore) bestScore = state.score;
        if (state.streak > bestStreak) bestStreak = state.streak;
        try {
          localStorage.setItem(STORAGE_KEYS.best, String(bestScore));
          localStorage.setItem(STORAGE_KEYS.streak, String(bestStreak));
          if (state.mode === 'daily') localStorage.setItem(STORAGE_KEYS.dailyDone, getTodayKey());
        } catch (_) {}
        els.resultTag.textContent = 'CORE STABILIZED';
        els.resultTag.className = 'pill-tag success';
        els.resultTitle.textContent = 'YOU SOLVED IT!';
        els.resultSummary.textContent = `Solved "${state.word}" for +${pts} pts! Streak: ${state.streak}`;
      } else {
        audio.lose();
        state.streak = 0;
        els.resultTag.textContent = 'CORE OVERLOAD';
        els.resultTag.className = 'pill-tag danger';
        els.resultTitle.textContent = reason || 'SHIELDS DEPLETED';
        els.resultSummary.textContent = `The secret word was "${state.word}". Final score: ${state.score}`;
      }
      updateHud();
      showOverlay('result');
    }

    function guessLetter(raw) {
      if (state.screen !== 'playing' || state.roundOver) return;
      const ch = String(raw || '').toUpperCase();
      if (!/^[A-Z]$/.test(ch) || state.guessed.has(ch)) return;
      state.guessed.add(ch);

      if (state.word.includes(ch)) {
        audio.hit();
        const allFound = state.word.split('').every((c) => state.guessed.has(c));
        if (allFound) {
          endRound(true);
          return;
        }
      } else {
        state.wrongCount++;
        audio.miss();
        if (state.wrongCount >= MAX_WRONG) {
          endRound(false);
          return;
        }
      }
      renderWord();
      renderKeyboard();
      updateHud();
    }

    function useHint() {
      if (state.hintsLeft <= 0 || state.roundOver || state.screen !== 'playing') return;
      const unguessed = state.word.split('').filter((c) => !state.guessed.has(c));
      if (!unguessed.length) return;
      state.hintsLeft--;
      const reveal = unguessed[0];
      guessLetter(reveal);
    }

    function drawReactor() {
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      pulsePhase += 0.04;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#060b1d';
      ctx.fillRect(0, 0, w, h);

      const intact = MAX_WRONG - state.wrongCount;
      const danger = state.wrongCount / MAX_WRONG;

      // 6 concentric neon shield rings
      for (let i = 0; i < MAX_WRONG; i++) {
        const radius = 28 + i * 13;
        const alive = i < intact;
        ctx.save();
        ctx.beginPath();
        if (alive) {
          const rot = pulsePhase * (i % 2 === 0 ? 1 : -1) * 0.4;
          ctx.arc(cx, cy, radius, rot, rot + Math.PI * 1.65);
          ctx.strokeStyle = i < 2 ? '#ec4899' : i < 4 ? '#a855f7' : '#00f3ff';
          ctx.lineWidth = 4;
          ctx.shadowColor = ctx.strokeStyle;
          ctx.shadowBlur = 10;
        } else {
          ctx.setLineDash([4, 6]);
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.28)';
          ctx.lineWidth = 1.5;
        }
        ctx.stroke();
        ctx.restore();
      }

      // Central core
      const pulse = 14 + Math.sin(pulsePhase * (1 + danger * 3)) * (2 + danger * 4);
      ctx.save();
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, pulse + 8);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.5, intact <= 1 ? '#ef4444' : '#00f3ff');
      grad.addColorStop(1, 'rgba(0, 243, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, pulse + 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      requestAnimationFrame(drawReactor);
    }

    // Event bindings
    document.getElementById('btn-mode-single').addEventListener('click', () => startGame('single'));
    document.getElementById('btn-mode-daily').addEventListener('click', () => startGame('daily'));
    document.getElementById('btn-mode-streak').addEventListener('click', () => startGame('streak'));
    document.getElementById('btn-mode-2p').addEventListener('click', () => {
      state.screen = 'p2setup';
      showOverlay('p2');
    });
    document.getElementById('form-2p').addEventListener('submit', (e) => {
      e.preventDefault();
      const rawWord = document.getElementById('input-2p-word').value.replace(/[^a-zA-Z]/g, '').toUpperCase();
      const clue = document.getElementById('input-2p-hint').value.trim();
      if (rawWord.length < 3) return;
      document.getElementById('input-2p-word').value = '';
      document.getElementById('input-2p-hint').value = '';
      startGame('2p', { word: rawWord, category: 'Custom', difficulty: '2-Player', clue });
    });
    document.getElementById('btn-2p-cancel').addEventListener('click', () => {
      state.screen = 'menu';
      showOverlay('menu');
    });
    document.getElementById('btn-modes').addEventListener('click', () => {
      stopTimer();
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
      stopTimer();
      state.screen = 'menu';
      showOverlay('menu');
    });
    document.getElementById('btn-restart').addEventListener('click', () => startGame(state.mode === '2p' ? 'single' : state.mode));
    document.getElementById('btn-new-word').addEventListener('click', () => startGame(state.mode === '2p' ? 'single' : state.mode));
    document.getElementById('btn-next-round').addEventListener('click', () => {
      if (state.mode === '2p') {
        state.screen = 'p2setup';
        showOverlay('p2');
      } else {
        startGame(state.mode);
      }
    });
    document.getElementById('btn-result-menu').addEventListener('click', () => {
      stopTimer();
      state.screen = 'menu';
      showOverlay('menu');
    });
    els.btnHint.addEventListener('click', useHint);
    els.btnSound.addEventListener('click', () => {
      audio.toggle();
      syncSoundBtn();
    });

    window.addEventListener('keydown', (e) => {
      if (state.screen !== 'playing') return;
      if (/^[a-zA-Z]$/.test(e.key)) {
        guessLetter(e.key.toUpperCase());
      }
    });

    syncSoundBtn();
    renderWord();
    renderKeyboard();
    updateHud();
    showOverlay('menu');
    requestAnimationFrame(drawReactor);

    return { startGame, guessLetter, getState: () => state };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { MAX_WRONG };
  } else {
    global.createNeonHangmanGame = createNeonHangmanGame;
    document.addEventListener('DOMContentLoaded', () => {
      if (document.getElementById('reactor-canvas')) {
        global.__neonHangmanApp = createNeonHangmanGame();
      }
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
