(function (global) {
  'use strict';

  const ACHIEVEMENTS = [
    { id: 'firstClear', name: 'Garden Sprout', desc: 'Complete your first word puzzle.' },
    { id: 'longWord',   name: 'Wordsmith', desc: 'Find a 6+ letter word.' },
    { id: 'noHint',     name: 'Pure Insight', desc: 'Solve a puzzle without using hints.' },
    { id: 'dailyWin',   name: 'Daily Gardener', desc: 'Complete a Daily Puzzle.' }
  ];

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function createNeonWordGardenGame(container, options = {}) {
    if (!container) throw new Error('Container element is required');
    const DICT = global.NEON_WORD_DICT || new Set();
    const STAGES = global.NEON_WORD_STAGES || [];
    const PUZZLES = global.NEON_WORD_PUZZLES || [];
    const { loadSave, persistSave } = global.NeonWordSave;
    const Sound = global.NeonWordSound;

    const save = loadSave();
    const audio = new Sound(save.settings);

    const state = {
      puzzleIdx: 0,
      isDaily: false,
      wheelLetters: [],
      selectedIndices: [],
      dragging: false,
      foundWords: new Set(),
      bonusFound: new Set(),
      revealedCells: new Set(),
      hintsUsedInPuzzle: 0,
      score: 0,
      statusMsg: 'Connect letters to fill the crossword!',
      paused: false,
      modal: 'MENU', // MENU, STAGES, BONUS, AWARDS, SETTINGS, PAUSE, WIN, NONE
      destroyed: false
    };

    container.innerHTML = `
      <header class="neon-wg-header">
        <div class="neon-wg-brand">
          <button type="button" class="neon-wg-back-btn" data-nwg="back" title="Back to Arcade">
            <span>←</span><span class="neon-wg-btn-label">Arcade</span>
          </button>
          <div>
            <div class="neon-wg-logo">NEON WORD GARDEN</div>
            <div class="neon-wg-subtitle" data-nwg="stageSub">Sunrise Garden</div>
          </div>
        </div>
        <div class="neon-wg-actions">
          <button type="button" class="neon-wg-icon-btn" data-nwg="stages"><span>🗺</span><span class="neon-wg-btn-label">Stages</span></button>
          <button type="button" class="neon-wg-icon-btn" data-nwg="sound"><span data-nwg-snd>${save.settings.sfx ? '🔊' : '🔇'}</span></button>
          <button type="button" class="neon-wg-icon-btn" data-nwg="pause"><span>⏸</span></button>
          <button type="button" class="neon-wg-icon-btn" data-nwg="settings"><span>⚙</span></button>
        </div>
      </header>

      <div class="neon-wg-hud">
        <div class="neon-wg-stat"><span>Puzzle</span><strong data-nwg="puzLbl">1 / 100</strong></div>
        <div class="neon-wg-stat"><span>Words</span><strong data-nwg="wordsLbl">0 / 0</strong></div>
        <div class="neon-wg-stat"><span>Score</span><strong data-nwg="score">0</strong></div>
        <div class="neon-wg-stat"><span>Coins</span><strong data-nwg="coins">${save.coins}</strong></div>
      </div>

      <div class="neon-wg-workspace">
        <section class="neon-wg-board-box">
          <div style="font-size:12px;color:var(--nwg-cyan);font-weight:700;" data-nwg="status">${state.statusMsg}</div>
          <div class="neon-wg-grid" data-nwg="grid"></div>
        </section>

        <section class="neon-wg-wheel-panel">
          <div class="neon-wg-preview" data-nwg="preview">...</div>
          <div class="neon-wg-wheel" data-nwg="wheel">
            <svg class="neon-wg-wheel-svg" viewBox="0 0 220 220" data-nwg="wheelSvg"></svg>
          </div>
          <div class="neon-wg-btn-row">
            <button type="button" class="neon-wg-btn primary" data-nwg="submit">✓ Submit</button>
            <button type="button" class="neon-wg-btn" data-nwg="clear">⌫ Undo</button>
            <button type="button" class="neon-wg-btn" data-nwg="shuffle">🔀 Shuffle</button>
            <button type="button" class="neon-wg-btn" data-nwg="hint">💡 Hint (<span data-nwg-hcnt>${save.hints}</span>)</button>
            <button type="button" class="neon-wg-btn" data-nwg="bonus">★ Bonus (<span data-nwg-bcnt>0</span>)</button>
          </div>
        </section>
      </div>

      <div class="neon-wg-overlay" data-nwg="overlay">
        <div class="neon-wg-modal" data-nwg="modal"></div>
      </div>
    `;

    const el = {
      stageSub: container.querySelector('[data-nwg="stageSub"]'),
      puzLbl: container.querySelector('[data-nwg="puzLbl"]'),
      wordsLbl: container.querySelector('[data-nwg="wordsLbl"]'),
      score: container.querySelector('[data-nwg="score"]'),
      coins: container.querySelector('[data-nwg="coins"]'),
      status: container.querySelector('[data-nwg="status"]'),
      grid: container.querySelector('[data-nwg="grid"]'),
      preview: container.querySelector('[data-nwg="preview"]'),
      wheel: container.querySelector('[data-nwg="wheel"]'),
      wheelSvg: container.querySelector('[data-nwg="wheelSvg"]'),
      hcnt: container.querySelector('[data-nwg-hcnt]'),
      bcnt: container.querySelector('[data-nwg-bcnt]'),
      snd: container.querySelector('[data-nwg-snd]'),
      overlay: container.querySelector('[data-nwg="overlay"]'),
      modal: container.querySelector('[data-nwg="modal"]')
    };

    function currentPuzzle() {
      return PUZZLES[state.puzzleIdx] || PUZZLES[0];
    }

    function unlockAchievement(id) {
      if (!save.achievements.includes(id)) {
        save.achievements.push(id);
        persistSave(save);
      }
    }

    function loadPuzzle(idx, daily = false) {
      state.puzzleIdx = idx % PUZZLES.length;
      state.isDaily = daily;
      const pz = currentPuzzle();
      state.wheelLetters = [...pz.letters];
      state.selectedIndices = [];
      state.foundWords = new Set();
      state.bonusFound = new Set();
      state.revealedCells = new Set();
      state.hintsUsedInPuzzle = 0;
      state.statusMsg = daily ? 'Daily Garden Puzzle!' : `${STAGES[pz.stageIdx].name} — Puzzle #${pz.id}`;
      renderAll();
    }

    function letterCoords(idx, total) {
      const ang = (Math.PI * 2 * idx) / total - Math.PI / 2;
      const r = 74;
      return { x: 110 + Math.cos(ang) * r, y: 110 + Math.sin(ang) * r };
    }

    function renderGrid() {
      const pz = currentPuzzle();
      const cw = pz.crossword;
      el.grid.style.gridTemplateColumns = `repeat(${cw.cols}, auto)`;
      el.grid.innerHTML = '';

      for (let r = 0; r < cw.rows; r++) {
        for (let c = 0; c < cw.cols; c++) {
          const key = `${r},${c}`;
          const ch = cw.cells[key];
          const div = document.createElement('div');
          if (!ch) {
            div.className = 'neon-wg-cell empty';
          } else {
            const rev = state.revealedCells.has(key);
            div.className = `neon-wg-cell ${rev ? 'revealed' : 'slot'}`;
            div.textContent = rev ? ch : '';
          }
          el.grid.appendChild(div);
        }
      }
    }

    function renderWheel() {
      el.wheel.querySelectorAll('.neon-wg-letter').forEach((n) => n.remove());
      const n = state.wheelLetters.length;

      state.wheelLetters.forEach((ch, idx) => {
        const pos = letterCoords(idx, n);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `neon-wg-letter ${state.selectedIndices.includes(idx) ? 'active' : ''}`;
        btn.style.left = `${pos.x}px`;
        btn.style.top = `${pos.y}px`;
        btn.dataset.lidx = idx;
        btn.textContent = ch;
        el.wheel.appendChild(btn);
      });

      // Connecting SVG line
      if (state.selectedIndices.length >= 2) {
        const pts = state.selectedIndices.map((idx) => {
          const p = letterCoords(idx, n);
          return `${p.x},${p.y}`;
        }).join(' ');
        el.wheelSvg.innerHTML = `<polyline points="${pts}" fill="none" stroke="#ec4899" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;
      } else {
        el.wheelSvg.innerHTML = '';
      }

      const word = state.selectedIndices.map((i) => state.wheelLetters[i]).join('');
      el.preview.textContent = word || '...';
    }

    function renderAll() {
      const pz = currentPuzzle();
      container.classList.toggle('high-contrast', !!save.settings.highContrast);
      el.stageSub.textContent = STAGES[pz.stageIdx].name;
      el.puzLbl.textContent = state.isDaily ? 'DAILY' : `${pz.id} / ${PUZZLES.length}`;
      el.wordsLbl.textContent = `${state.foundWords.size} / ${pz.requiredWords.length}`;
      el.score.textContent = String(state.score);
      el.coins.textContent = String(save.coins);
      el.status.textContent = state.statusMsg;
      el.hcnt.textContent = String(save.hints);
      el.bcnt.textContent = String(state.bonusFound.size);

      renderGrid();
      renderWheel();
    }

    function revealWordOnGrid(word) {
      const pz = currentPuzzle();
      const placement = pz.crossword.placed.find((p) => p.word === word);
      if (!placement) return;
      for (let i = 0; i < placement.word.length; i++) {
        const rr = placement.dir === 'V' ? placement.r + i : placement.r;
        const cc = placement.dir === 'H' ? placement.c + i : placement.c;
        state.revealedCells.add(`${rr},${cc}`);
      }
    }

    function submitWord() {
      const word = state.selectedIndices.map((i) => state.wheelLetters[i]).join('');
      state.selectedIndices = [];
      if (word.length < 3) {
        renderWheel();
        return;
      }

      const pz = currentPuzzle();
      if (state.foundWords.has(word) || state.bonusFound.has(word)) {
        audio.play('bad');
        state.statusMsg = `"${word}" already found!`;
        renderAll();
        return;
      }

      if (pz.requiredWords.includes(word)) {
        state.foundWords.add(word);
        revealWordOnGrid(word);
        const pts = word.length * 25;
        state.score += pts;
        save.coins += word.length * 2;
        if (word.length >= 6) unlockAchievement('longWord');
        if (word.length > save.longestWord.length) save.longestWord = word;
        audio.play('word');
        state.statusMsg = `Found ${word}! (+${pts} pts)`;
        if (typeof options.onWordFound === 'function') options.onWordFound(word);
        if (typeof options.onScoreChange === 'function') options.onScoreChange(state.score);
        persistSave(save);
        renderAll();

        if (state.foundWords.size >= pz.requiredWords.length) {
          audio.play('complete');
          save.coins += state.isDaily ? 50 : 25;
          save.consecutive++;
          if (state.hintsUsedInPuzzle === 0) unlockAchievement('noHint');
          unlockAchievement('firstClear');
          if (state.isDaily) {
            const today = getTodayKey();
            if (save.dailyDate !== today) {
              save.dailyDate = today;
              save.dailyStreak++;
              unlockAchievement('dailyWin');
            }
          } else {
            if (!save.completedPuzzles.includes(pz.id)) save.completedPuzzles.push(pz.id);
            if (pz.id + 1 > save.unlockedPuzzle && pz.id < PUZZLES.length) save.unlockedPuzzle = pz.id + 1;
          }
          if (state.score > save.bestScore) save.bestScore = state.score;
          persistSave(save);
          state.modal = 'WIN';
          renderModal();
          if (typeof options.onPuzzleComplete === 'function') options.onPuzzleComplete(pz.id, { score: state.score });
        }
        return;
      }

      if (DICT.has(word)) {
        state.bonusFound.add(word);
        save.coins += 10;
        state.score += 15;
        audio.play('bonus');
        state.statusMsg = `Bonus Word: ${word} (+10 🪙)!`;
        persistSave(save);
        renderAll();
        return;
      }

      audio.play('bad');
      state.statusMsg = `"${word}" not in garden dictionary.`;
      renderAll();
    }

    function useHint() {
      const pz = currentPuzzle();
      const unrevealed = Object.keys(pz.crossword.cells).filter((k) => !state.revealedCells.has(k));
      if (unrevealed.length === 0) return;

      if (save.hints > 0) {
        save.hints--;
      } else if (save.coins >= 25) {
        save.coins -= 25;
      } else {
        state.statusMsg = 'Need 1 Hint or 25 Coins!';
        renderAll();
        return;
      }

      const pick = unrevealed[Math.floor(Math.random() * unrevealed.length)];
      state.revealedCells.add(pick);
      state.hintsUsedInPuzzle++;
      audio.play('hint');
      persistSave(save);
      renderAll();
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
          <h1 class="neon-wg-modal-title">NEON WORD GARDEN</h1>
          <p class="neon-wg-modal-sub">5 Garden Stages • 100 Crossword Puzzles • Daily Streak: ${save.dailyStreak}</p>
          <div class="neon-wg-btn-row">
            <button type="button" class="neon-wg-btn primary" data-nwg-act="play">▶ PLAY PUZZLE ${save.unlockedPuzzle}</button>
            <button type="button" class="neon-wg-btn" data-nwg-act="daily">☀ Daily Puzzle</button>
          </div>
          <div class="neon-wg-btn-row">
            <button type="button" class="neon-wg-btn" data-nwg-act="stages">100 Puzzles Map</button>
            <button type="button" class="neon-wg-btn" data-nwg-act="awards">Achievements</button>
            <button type="button" class="neon-wg-btn" data-nwg-act="settings">Settings</button>
          </div>
        `;
      } else if (state.modal === 'STAGES') {
        m.innerHTML = `
          <h2 class="neon-wg-modal-title">GARDEN STAGES (100 PUZZLES)</h2>
          <div class="neon-wg-map-grid">
            ${PUZZLES.slice(0, 40).map((pz, idx) => `
              <button type="button" class="neon-wg-card ${pz.id <= save.unlockedPuzzle ? 'selected' : ''}" data-nwg-pz="${idx}" ${pz.id > save.unlockedPuzzle ? 'disabled' : ''}>
                <strong>#${pz.id}</strong>
                <div style="font-size:10px;color:var(--nwg-muted)">${STAGES[pz.stageIdx].name}</div>
              </button>
            `).join('')}
          </div>
          <p class="neon-wg-modal-sub">Showing Puzzles 1–40 (All 100 unlock progressively)</p>
          <div class="neon-wg-btn-row">
            <button type="button" class="neon-wg-btn" data-nwg-act="menu">Back</button>
          </div>
        `;
      } else if (state.modal === 'BONUS') {
        const pz = currentPuzzle();
        m.innerHTML = `
          <h2 class="neon-wg-modal-title">BONUS WORDS (${state.bonusFound.size})</h2>
          <p class="neon-wg-modal-sub">${[...state.bonusFound].join(', ') || 'Connect extra valid words not on the board for +10 coins each!'}</p>
          <p class="neon-wg-modal-sub">Total possible bonus words this puzzle: ${pz.bonusWords.length}</p>
          <div class="neon-wg-btn-row">
            <button type="button" class="neon-wg-btn" data-nwg-act="close">Close</button>
          </div>
        `;
      } else if (state.modal === 'AWARDS') {
        m.innerHTML = `
          <h2 class="neon-wg-modal-title">ACHIEVEMENTS</h2>
          <p class="neon-wg-modal-sub">Completed: ${save.completedPuzzles.length}/100 • Longest Word: ${save.longestWord || '-'}</p>
          <div class="neon-wg-map-grid" style="grid-template-columns:repeat(2,minmax(0,1fr));">
            ${ACHIEVEMENTS.map((a) => {
              const ok = save.achievements.includes(a.id);
              return `<div class="neon-wg-card ${ok ? 'selected' : ''}"><strong>${ok ? '🏆' : '🔒'} ${a.name}</strong><div style="font-size:11px;color:var(--nwg-muted)">${a.desc}</div></div>`;
            }).join('')}
          </div>
          <div class="neon-wg-btn-row">
            <button type="button" class="neon-wg-btn" data-nwg-act="menu">Back</button>
          </div>
        `;
      } else if (state.modal === 'SETTINGS') {
        m.innerHTML = `
          <h2 class="neon-wg-modal-title">SETTINGS</h2>
          <div class="neon-wg-btn-row">
            <button type="button" class="neon-wg-btn" data-nwg-set="sfx">SFX: ${save.settings.sfx ? 'ON' : 'OFF'}</button>
            <button type="button" class="neon-wg-btn" data-nwg-set="hc">High Contrast: ${save.settings.highContrast ? 'ON' : 'OFF'}</button>
          </div>
          <div class="neon-wg-btn-row">
            <button type="button" class="neon-wg-btn" data-nwg-act="close">Done</button>
          </div>
        `;
      } else if (state.modal === 'PAUSE') {
        m.innerHTML = `
          <h2 class="neon-wg-modal-title">PAUSED</h2>
          <div class="neon-wg-btn-row">
            <button type="button" class="neon-wg-btn primary" data-nwg-act="close">▶ RESUME</button>
            <button type="button" class="neon-wg-btn" data-nwg-act="restart">↻ RESTART</button>
            <button type="button" class="neon-wg-btn" data-nwg-act="menu">Main Menu</button>
          </div>
        `;
      } else if (state.modal === 'WIN') {
        m.innerHTML = `
          <h2 class="neon-wg-modal-title">PUZZLE COMPLETE!</h2>
          <p class="neon-wg-modal-sub">Total Score: ${state.score} • Coins: ${save.coins}</p>
          <div class="neon-wg-btn-row">
            <button type="button" class="neon-wg-btn primary" data-nwg-act="next">▶ NEXT PUZZLE</button>
            <button type="button" class="neon-wg-btn" data-nwg-act="menu">Main Menu</button>
          </div>
        `;
      }
    }

    // Wheel tap + drag-to-connect
    el.wheel.addEventListener('pointerdown', (e) => {
      const lBtn = e.target.closest('.neon-wg-letter');
      if (!lBtn || state.modal !== 'NONE' || state.paused) return;
      const idx = Number(lBtn.dataset.lidx);
      state.dragging = true;
      if (!state.selectedIndices.includes(idx)) {
        state.selectedIndices.push(idx);
        audio.play('select');
        renderWheel();
      }
    });

    el.wheel.addEventListener('pointermove', (e) => {
      if (!state.dragging) return;
      const target = document.elementFromPoint(e.clientX, e.clientY);
      const lBtn = target?.closest?.('.neon-wg-letter');
      if (lBtn) {
        const idx = Number(lBtn.dataset.lidx);
        if (!state.selectedIndices.includes(idx)) {
          state.selectedIndices.push(idx);
          audio.play('select');
          renderWheel();
        }
      }
    });

    window.addEventListener('pointerup', () => {
      if (!state.dragging) return;
      state.dragging = false;
      if (state.selectedIndices.length >= 3) {
        submitWord();
      }
    });

    container.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-nwg]');
      if (!btn) return;
      const a = btn.getAttribute('data-nwg');
      if (a === 'back') {
        if (typeof options.onExit === 'function') options.onExit();
        else window.location.href = '../../index.html';
      } else if (a === 'stages') { state.modal = 'STAGES'; renderModal(); }
      else if (a === 'sound') {
        save.settings.sfx = !save.settings.sfx;
        el.snd.textContent = save.settings.sfx ? '🔊' : '🔇';
        persistSave(save);
      } else if (a === 'pause') { state.paused = true; state.modal = 'PAUSE'; renderModal(); }
      else if (a === 'settings') { state.modal = 'SETTINGS'; renderModal(); }
      else if (a === 'submit') { submitWord(); }
      else if (a === 'clear') { state.selectedIndices.pop(); renderWheel(); }
      else if (a === 'shuffle') {
        state.selectedIndices = [];
        for (let i = state.wheelLetters.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [state.wheelLetters[i], state.wheelLetters[j]] = [state.wheelLetters[j], state.wheelLetters[i]];
        }
        audio.play('shuffle');
        renderWheel();
      } else if (a === 'hint') { useHint(); }
      else if (a === 'bonus') { state.modal = 'BONUS'; renderModal(); }
    });

    el.modal.addEventListener('click', (e) => {
      const act = e.target.closest('[data-nwg-act]')?.getAttribute('data-nwg-act');
      if (act) {
        audio.play('click');
        if (act === 'play') { loadPuzzle(save.unlockedPuzzle - 1, false); state.modal = 'NONE'; renderModal(); }
        else if (act === 'daily') {
          const dIdx = parseInt(getTodayKey().replace(/-/g, ''), 10) % PUZZLES.length;
          loadPuzzle(dIdx, true);
          state.modal = 'NONE';
          renderModal();
        } else if (act === 'stages') { state.modal = 'STAGES'; renderModal(); }
        else if (act === 'awards') { state.modal = 'AWARDS'; renderModal(); }
        else if (act === 'settings') { state.modal = 'SETTINGS'; renderModal(); }
        else if (act === 'menu') { state.modal = 'MENU'; renderModal(); }
        else if (act === 'restart') { loadPuzzle(state.puzzleIdx, state.isDaily); state.modal = 'NONE'; renderModal(); }
        else if (act === 'next') { loadPuzzle((state.puzzleIdx + 1) % PUZZLES.length, false); state.modal = 'NONE'; renderModal(); }
        else if (act === 'close') { state.paused = false; state.modal = 'NONE'; renderModal(); renderAll(); }
        return;
      }

      const pz = e.target.closest('[data-nwg-pz]')?.getAttribute('data-nwg-pz');
      if (pz !== undefined && pz !== null) {
        loadPuzzle(Number(pz), false);
        state.modal = 'NONE';
        renderModal();
        return;
      }

      const st = e.target.closest('[data-nwg-set]')?.getAttribute('data-nwg-set');
      if (st === 'sfx') { save.settings.sfx = !save.settings.sfx; el.snd.textContent = save.settings.sfx ? '🔊' : '🔇'; persistSave(save); renderModal(); }
      else if (st === 'hc') { save.settings.highContrast = !save.settings.highContrast; persistSave(save); renderAll(); renderModal(); }
    });

    loadPuzzle(save.unlockedPuzzle - 1, false);
    renderModal();

    return {
      start: () => { loadPuzzle(save.unlockedPuzzle - 1, false); state.modal = 'NONE'; renderModal(); },
      pause: () => { state.paused = true; state.modal = 'PAUSE'; renderModal(); },
      resume: () => { state.paused = false; state.modal = 'NONE'; renderModal(); },
      restart: () => { loadPuzzle(state.puzzleIdx, state.isDaily); state.modal = 'NONE'; renderModal(); },
      destroy: () => {
        state.destroyed = true;
        container.innerHTML = '';
      }
    };
  }

  global.createNeonWordGardenGame = createNeonWordGardenGame;
})(window);
