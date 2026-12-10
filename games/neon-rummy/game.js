(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_rummy_save_v1';

  function loadSave() {
    const defaults = {
      stats: { gamesPlayed: 0, gamesWon: 0, validDeclarations: 0, drops: 0, bestStreak: 0, streak: 0 },
      achievements: [],
      settings: { sfx: true, volume: 0.65 }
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

  class RummyAudio {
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
        case 'draw': this.tone(280, 420, 0.08, 'sine', 0.12); break;
        case 'discard': this.tone(380, 240, 0.09, 'triangle', 0.13); break;
        case 'declare': this.tone(440, 980, 0.35, 'triangle', 0.18); break;
        case 'error': this.tone(240, 110, 0.25, 'sawtooth', 0.14); break;
        case 'click': this.tone(520, 640, 0.05, 'sine', 0.08); break;
      }
    }
  }

  function createNeonRummyGame(container, options = {}) {
    if (!container) throw new Error('Container element is required');
    const Engine = global.NeonRummyEngine;
    const save = loadSave();
    const audio = new RummyAudio(save.settings);

    const state = {
      engine: new Engine(),
      mode: options.gameMode || 'quick', // 'quick', 'multi-ai', 'local', 'practice', 'tournament'
      playerCount: options.playerCount || 2,
      difficulty: options.difficulty || 'medium',
      selectedCardId: null,
      turnTimer: 45,
      passPrivacy: false,
      paused: false,
      modal: 'MENU', // MENU, MODE, RULES, HISTORY, PASS_DEVICE, ROUND_OVER, STATS, SETTINGS, PAUSE, NONE
      statusMsg: 'Welcome to 13-Card Neon Rummy!',
      aiTimer: null,
      clockId: null,
      destroyed: false
    };

    if (typeof options.sound === 'boolean') save.settings.sfx = options.sound;

    container.innerHTML = `
      <header class="neon-rummy-header">
        <div class="neon-rummy-brand">
          <button type="button" class="neon-rummy-back-btn" data-nr="back" title="Back to Arcade">
            <span>←</span><span class="neon-rummy-btn-label">Arcade</span>
          </button>
          <div>
            <div class="neon-rummy-logo">NEON RUMMY</div>
            <div class="neon-rummy-subtitle">13-CARD INDIAN RUMMY</div>
          </div>
        </div>
        <div class="neon-rummy-actions">
          <button type="button" class="neon-rummy-icon-btn" data-nr="menu"><span>☰</span><span class="neon-rummy-btn-label">Menu</span></button>
          <button type="button" class="neon-rummy-icon-btn" data-nr="rules"><span>❓</span><span class="neon-rummy-btn-label">Rules</span></button>
          <button type="button" class="neon-rummy-icon-btn" data-nr="sound"><span data-nr="soundIcon">${save.settings.sfx ? '🔊' : '🔇'}</span><span class="neon-rummy-btn-label">Sound</span></button>
          <button type="button" class="neon-rummy-icon-btn" data-nr="pause"><span>⏸</span><span class="neon-rummy-btn-label">Pause</span></button>
          <button type="button" class="neon-rummy-icon-btn" data-nr="settings"><span>⚙</span><span class="neon-rummy-btn-label">Settings</span></button>
        </div>
      </header>

      <div class="neon-rummy-opponents" data-nr="playersBar"></div>

      <main class="neon-rummy-table">
        <div class="neon-rummy-status-row">
          <div class="neon-rummy-status" data-nr="status">${state.statusMsg}</div>
          <div class="neon-rummy-timer" data-nr="timer">45s</div>
        </div>
        <div class="neon-rummy-piles">
          <div class="neon-rummy-pile-col">
            <div class="neon-rummy-card back" data-nr="drawClosed">
              <div style="font-size:11px;">CLOSED</div>
              <div style="font-size:13px;" data-nr-count>0</div>
            </div>
            <span>Draw Closed</span>
          </div>
          <div class="neon-rummy-pile-col">
            <div data-nr="wildSlot"></div>
            <span>Wild Joker</span>
          </div>
          <div class="neon-rummy-pile-col">
            <div data-nr="openSlot"></div>
            <span>Discard Pile</span>
          </div>
        </div>
      </main>

      <section class="neon-rummy-hand-area">
        <div class="neon-rummy-toolbar">
          <div class="neon-rummy-btn-row">
            <button type="button" class="neon-rummy-btn" data-nr="sortSuit">Sort Suit</button>
            <button type="button" class="neon-rummy-btn" data-nr="sortRank">Sort Rank</button>
            <button type="button" class="neon-rummy-btn" data-nr="autoGroup">Auto-Group</button>
            <button type="button" class="neon-rummy-btn" data-nr="newGroup">+ Group</button>
          </div>
          <div class="neon-rummy-btn-row">
            <button type="button" class="neon-rummy-btn primary" data-nr="discardBtn">Discard</button>
            <button type="button" class="neon-rummy-btn success" data-nr="declareBtn">Declare Rummy</button>
            <button type="button" class="neon-rummy-btn danger" data-nr="dropBtn">Drop</button>
            <button type="button" class="neon-rummy-btn" data-nr="historyBtn">Log</button>
          </div>
        </div>
        <div class="neon-rummy-groups" data-nr="groupsArea"></div>
      </section>

      <div class="neon-rummy-overlay" data-nr="overlay">
        <div class="neon-rummy-modal" data-nr="modal"></div>
      </div>
    `;

    const el = {
      playersBar: container.querySelector('[data-nr="playersBar"]'),
      status: container.querySelector('[data-nr="status"]'),
      timer: container.querySelector('[data-nr="timer"]'),
      closedCount: container.querySelector('[data-nr-count]'),
      wildSlot: container.querySelector('[data-nr="wildSlot"]'),
      openSlot: container.querySelector('[data-nr="openSlot"]'),
      groupsArea: container.querySelector('[data-nr="groupsArea"]'),
      discardBtn: container.querySelector('[data-nr="discardBtn"]'),
      declareBtn: container.querySelector('[data-nr="declareBtn"]'),
      dropBtn: container.querySelector('[data-nr="dropBtn"]'),
      overlay: container.querySelector('[data-nr="overlay"]'),
      modal: container.querySelector('[data-nr="modal"]'),
      soundIcon: container.querySelector('[data-nr="soundIcon"]')
    };

    function cardHTML(card, isWild, selected = false) {
      const red = card.suit === '♥' || card.suit === '♦';
      const jokerCls = card.isPrintedJoker || isWild ? 'joker' : '';
      const selCls = selected ? 'selected' : '';
      return `
        <div class="neon-rummy-card ${red ? 'red-suit' : ''} ${jokerCls} ${selCls}" data-card-id="${card.id}">
          <div class="neon-rummy-card-top">${card.isPrintedJoker ? 'JKR' : card.rank + card.suit}</div>
          <div class="neon-rummy-card-mid">${card.isPrintedJoker ? '★' : card.suit}</div>
          <div class="neon-rummy-card-bot">${isWild ? 'WILD' : ''}</div>
        </div>
      `;
    }

    function activeHumanIdx() {
      if (state.mode === 'local') return state.engine.currentTurn;
      return 0;
    }

    function renderGame() {
      const eng = state.engine;
      if (!eng.players.length) return;

      el.playersBar.innerHTML = eng.players.map((p, idx) => `
        <div class="neon-rummy-player-chip ${idx === eng.currentTurn ? 'active' : ''}">
          <div>
            <strong>${p.name}</strong>
            <div style="font-size:11px;color:var(--nr-muted)">${p.dropped ? 'Dropped' : `${p.hand.length} cards`}</div>
          </div>
          <strong>${p.totalScore} pts</strong>
        </div>
      `).join('');

      el.status.textContent = state.statusMsg;
      el.timer.textContent = `${state.turnTimer}s`;
      el.closedCount.textContent = String(eng.drawPile.length);
      el.wildSlot.innerHTML = eng.wildCard ? cardHTML(eng.wildCard, true) : '';
      const topOpen = eng.discardPile[eng.discardPile.length - 1];
      el.openSlot.innerHTML = topOpen ? cardHTML(topOpen, Engine.isJoker(topOpen, eng.wildRank)) : '<div class="neon-rummy-card back">EMPTY</div>';
      el.openSlot.firstElementChild?.setAttribute('data-nr', 'drawOpen');

      const viewIdx = activeHumanIdx();
      const vp = eng.players[viewIdx];
      const isMyTurn = !state.paused && state.modal === 'NONE' && eng.currentTurn === viewIdx && !vp.isAI && eng.phase !== 'ROUND_OVER';

      el.discardBtn.disabled = !isMyTurn || eng.phase !== 'DISCARD' || state.selectedCardId === null;
      el.declareBtn.disabled = !isMyTurn || (eng.phase === 'DISCARD' && state.selectedCardId === null);
      el.dropBtn.disabled = !isMyTurn || eng.phase !== 'DRAW';

      if (state.mode === 'local' && state.passPrivacy) {
        el.groupsArea.innerHTML = `<div style="color:var(--nr-muted);padding:16px;">Cards hidden for pass-and-play privacy.</div>`;
        return;
      }

      el.groupsArea.innerHTML = vp.groups.map((grp, gIdx) => {
        const cls = Engine.classifyGroup(grp, eng.wildRank);
        const pts = grp.reduce((s, c) => s + Engine.cardPoints(c, eng.wildRank), 0);
        return `
          <div class="neon-rummy-group ${cls.valid ? 'valid' : ''}" data-grp-idx="${gIdx}">
            <div class="neon-rummy-group-head" data-move-grp="${gIdx}">
              <span>${cls.valid ? `✓ ${cls.label}` : `Group ${gIdx + 1} (${pts} pts)`}</span>
              <span>${state.selectedCardId ? 'Tap to move here' : ''}</span>
            </div>
            <div class="neon-rummy-group-cards">
              ${grp.map((c) => cardHTML(c, Engine.isJoker(c, eng.wildRank), c.id === state.selectedCardId)).join('')}
            </div>
          </div>
        `;
      }).join('');
    }

    function startNewRound(resetScores = false) {
      const cfgs = [];
      if (state.mode === 'local') {
        for (let i = 0; i < state.playerCount; i++) cfgs.push({ name: `Player ${i + 1}`, isAI: false });
      } else {
        cfgs.push({ name: 'You', isAI: false });
        for (let i = 1; i < state.playerCount; i++) {
          cfgs.push({ name: `Rummy Bot ${i}`, isAI: true, difficulty: state.difficulty });
        }
      }
      if (resetScores) state.engine.players = [];
      state.engine.startRound(cfgs, resetScores ? 1 : state.engine.roundNumber + 1);
      state.selectedCardId = null;
      state.turnTimer = 45;
      state.passPrivacy = false;
      state.paused = false;
      state.modal = 'NONE';
      state.statusMsg = `Round ${state.engine.roundNumber}: ${state.engine.players[state.engine.currentTurn].name}'s turn — Draw a card!`;
      renderGame();
      renderModal();
    }

    function afterTurn() {
      const eng = state.engine;
      if (eng.phase === 'ROUND_OVER') {
        audio.play('declare');
        save.stats.gamesPlayed++;
        if (eng.roundResult?.winnerIdx === 0) {
          save.stats.gamesWon++;
          save.stats.validDeclarations++;
          save.stats.streak++;
          if (save.stats.streak > save.stats.bestStreak) save.stats.bestStreak = save.stats.streak;
        } else {
          save.stats.streak = 0;
        }
        persistSave(save);
        state.modal = 'ROUND_OVER';
        renderGame();
        renderModal();
        if (typeof options.onGameOver === 'function') options.onGameOver(eng.roundResult);
        if (typeof options.onDeclaration === 'function') options.onDeclaration(eng.roundResult);
        return;
      }

      state.turnTimer = 45;
      const cur = eng.players[eng.currentTurn];
      if (typeof options.onTurnChange === 'function') options.onTurnChange(cur);

      if (state.mode === 'local' && !cur.isAI) {
        state.passPrivacy = true;
        state.modal = 'PASS_DEVICE';
        renderGame();
        renderModal();
        return;
      }

      state.statusMsg = `${cur.name}'s turn — Draw a card.`;
      renderGame();

      if (cur.isAI && !state.paused && state.modal === 'NONE') {
        clearTimeout(state.aiTimer);
        state.aiTimer = setTimeout(() => {
          if (state.destroyed || state.paused || state.modal !== 'NONE') return;
          const res = eng.runAITurn(eng.currentTurn);
          if (res.action === 'discard') audio.play('discard');
          afterTurn();
        }, 700);
      }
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
          <h1 class="neon-rummy-modal-title">NEON RUMMY</h1>
          <p class="neon-rummy-modal-sub">13-Card Indian Rummy • Pure/Impure Sequences • Wild Jokers</p>
          <div class="neon-rummy-btn-row">
            <button type="button" class="neon-rummy-btn primary" data-nr-act="quick">⚡ Quick Match (1v1 AI)</button>
          </div>
          <div class="neon-rummy-btn-row">
            <button type="button" class="neon-rummy-btn" data-nr-act="modes">Game Modes</button>
            <button type="button" class="neon-rummy-btn" data-nr-act="rules">Rummy Rules</button>
            <button type="button" class="neon-rummy-btn" data-nr-act="stats">Statistics</button>
            <button type="button" class="neon-rummy-btn" data-nr-act="settings">Settings</button>
          </div>
        `;
      } else if (state.modal === 'MODE') {
        m.innerHTML = `
          <h2 class="neon-rummy-modal-title">GAME SETUP</h2>
          <div class="neon-rummy-grid">
            <button type="button" class="neon-rummy-select-card ${state.mode === 'quick' || state.mode === 'multi-ai' ? 'selected' : ''}" data-nr-mode="multi-ai"><strong>Single vs AI</strong><span style="font-size:11px;color:var(--nr-muted)">Play against 1–5 AI opponents</span></button>
            <button type="button" class="neon-rummy-select-card ${state.mode === 'local' ? 'selected' : ''}" data-nr-mode="local"><strong>Pass &amp; Play</strong><span style="font-size:11px;color:var(--nr-muted)">2–6 Local players with privacy</span></button>
            <button type="button" class="neon-rummy-select-card ${state.mode === 'practice' ? 'selected' : ''}" data-nr-mode="practice"><strong>Practice vs AI</strong><span style="font-size:11px;color:var(--nr-muted)">Relaxed practice session</span></button>
            <button type="button" class="neon-rummy-select-card ${state.mode === 'tournament' ? 'selected' : ''}" data-nr-mode="tournament"><strong>Tournament</strong><span style="font-size:11px;color:var(--nr-muted)">Multi-round 200-pt elimination</span></button>
          </div>
          <div class="neon-rummy-btn-row">
            ${[2, 3, 4, 5, 6].map((n) => `<button type="button" class="neon-rummy-btn ${state.playerCount === n ? 'primary' : ''}" data-nr-pc="${n}">${n}P</button>`).join('')}
          </div>
          <div class="neon-rummy-btn-row">
            ${['easy', 'medium', 'hard'].map((d) => `<button type="button" class="neon-rummy-btn ${state.difficulty === d ? 'primary' : ''}" data-nr-diff="${d}">AI: ${d.toUpperCase()}</button>`).join('')}
          </div>
          <div class="neon-rummy-btn-row">
            <button type="button" class="neon-rummy-btn primary" data-nr-act="start">▶ DEAL 13 CARDS</button>
            <button type="button" class="neon-rummy-btn" data-nr-act="menu">Back</button>
          </div>
        `;
      } else if (state.modal === 'RULES') {
        m.innerHTML = `
          <h2 class="neon-rummy-modal-title">13-CARD INDIAN RUMMY</h2>
          <p class="neon-rummy-modal-sub" style="text-align:left;line-height:1.5;">
            1. Each player is dealt 13 cards. Draw 1 card (Closed or Discard Pile) and discard 1 card per turn.<br/>
            2. <strong>Pure Sequence</strong>: 3+ consecutive cards of the same suit with no printed joker.<br/>
            3. <strong>Impure Sequence</strong>: 3+ consecutive same-suit cards using Wild/Printed Jokers.<br/>
            4. <strong>Set</strong>: 3 or 4 cards of the same rank in different suits.<br/>
            5. <strong>Valid Declaration</strong>: All 13 cards arranged into valid melds with at least <strong>2 sequences</strong>, including at least <strong>1 Pure Sequence</strong>.<br/>
            6. <strong>Drop</strong>: First Drop = 20 pts, Middle Drop = 40 pts, Wrong Show = 80 pts.
          </p>
          <div class="neon-rummy-btn-row">
            <button type="button" class="neon-rummy-btn" data-nr-act="close">Got It</button>
          </div>
        `;
      } else if (state.modal === 'HISTORY') {
        m.innerHTML = `
          <h2 class="neon-rummy-modal-title">MOVE HISTORY</h2>
          <div style="max-height:240px;overflow-y:auto;font-size:12px;color:var(--nr-muted);display:flex;flex-direction:column;gap:4px;">
            ${state.engine.turnHistory.map((h) => `<div>• ${h}</div>`).join('') || '<div>No moves yet.</div>'}
          </div>
          <div class="neon-rummy-btn-row">
            <button type="button" class="neon-rummy-btn" data-nr-act="close">Close</button>
          </div>
        `;
      } else if (state.modal === 'PASS_DEVICE') {
        const cur = state.engine.players[state.engine.currentTurn];
        m.innerHTML = `
          <h2 class="neon-rummy-modal-title">PASS DEVICE</h2>
          <p class="neon-rummy-modal-sub">Hand device to <strong>${cur.name}</strong> before revealing 13 cards.</p>
          <div class="neon-rummy-btn-row">
            <button type="button" class="neon-rummy-btn primary" data-nr-act="reveal">👁 REVEAL HAND</button>
          </div>
        `;
      } else if (state.modal === 'ROUND_OVER') {
        const rr = state.engine.roundResult;
        m.innerHTML = `
          <h2 class="neon-rummy-modal-title">${rr.winnerName.toUpperCase()} WINS!</h2>
          <p class="neon-rummy-modal-sub">${rr.reason}</p>
          <div style="display:flex;flex-direction:column;gap:6px;font-size:13px;">
            ${rr.scores.map((s) => `<div style="display:flex;justify-content:space-between;"><span>${s.name}</span><strong>+${s.roundPts} pts (Total: ${s.totalScore})</strong></div>`).join('')}
          </div>
          <div class="neon-rummy-btn-row">
            <button type="button" class="neon-rummy-btn primary" data-nr-act="nextRound">▶ NEXT ROUND</button>
            <button type="button" class="neon-rummy-btn" data-nr-act="start">↻ NEW MATCH</button>
            <button type="button" class="neon-rummy-btn" data-nr-act="menu">Menu</button>
          </div>
        `;
      } else if (state.modal === 'STATS') {
        m.innerHTML = `
          <h2 class="neon-rummy-modal-title">STATISTICS</h2>
          <p class="neon-rummy-modal-sub">Rounds: ${save.stats.gamesPlayed} • Won: ${save.stats.gamesWon} • Valid Declarations: ${save.stats.validDeclarations} • Best Streak: ${save.stats.bestStreak}</p>
          <div class="neon-rummy-btn-row">
            <button type="button" class="neon-rummy-btn" data-nr-act="menu">Back</button>
          </div>
        `;
      } else if (state.modal === 'SETTINGS') {
        m.innerHTML = `
          <h2 class="neon-rummy-modal-title">SETTINGS</h2>
          <div class="neon-rummy-btn-row">
            <button type="button" class="neon-rummy-btn" data-nr-set="sfx">Sound Effects: ${save.settings.sfx ? 'ON' : 'OFF'}</button>
          </div>
          <div class="neon-rummy-btn-row">
            <button type="button" class="neon-rummy-btn" data-nr-act="close">Done</button>
          </div>
        `;
      } else if (state.modal === 'PAUSE') {
        m.innerHTML = `
          <h2 class="neon-rummy-modal-title">PAUSED</h2>
          <div class="neon-rummy-btn-row">
            <button type="button" class="neon-rummy-btn primary" data-nr-act="close">▶ RESUME</button>
            <button type="button" class="neon-rummy-btn" data-nr-act="start">↻ RESTART</button>
            <button type="button" class="neon-rummy-btn" data-nr-act="menu">Main Menu</button>
          </div>
        `;
      }
    }

    container.addEventListener('click', (e) => {
      const cardEl = e.target.closest('.neon-rummy-card[data-card-id]');
      if (cardEl && state.modal === 'NONE') {
        const cid = Number(cardEl.getAttribute('data-card-id'));
        if (el.groupsArea.contains(cardEl)) {
          state.selectedCardId = state.selectedCardId === cid ? null : cid;
          renderGame();
          return;
        }
      }

      const moveHead = e.target.closest('[data-move-grp]');
      if (moveHead && state.selectedCardId !== null && state.modal === 'NONE') {
        const targetGrp = Number(moveHead.getAttribute('data-move-grp'));
        const vp = state.engine.players[activeHumanIdx()];
        let moved = null;
        for (const g of vp.groups) {
          const i = g.findIndex((c) => c.id === state.selectedCardId);
          if (i >= 0) { [moved] = g.splice(i, 1); break; }
        }
        if (moved) {
          vp.groups[targetGrp].push(moved);
          vp.groups = vp.groups.filter((g) => g.length > 0);
          state.selectedCardId = null;
          renderGame();
        }
        return;
      }

      const btn = e.target.closest('[data-nr]');
      if (!btn) return;
      const a = btn.getAttribute('data-nr');
      const idx = activeHumanIdx();
      const vp = state.engine.players[idx];

      if (a === 'back') {
        if (typeof options.onExit === 'function') options.onExit();
        else window.location.href = '../../index.html';
      } else if (a === 'menu') { state.modal = 'MENU'; renderModal(); }
      else if (a === 'rules') { state.modal = 'RULES'; renderModal(); }
      else if (a === 'historyBtn') { state.modal = 'HISTORY'; renderModal(); }
      else if (a === 'sound') {
        save.settings.sfx = !save.settings.sfx;
        el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇';
        persistSave(save);
      } else if (a === 'pause') { state.paused = true; state.modal = 'PAUSE'; renderModal(); }
      else if (a === 'settings') { state.modal = 'SETTINGS'; renderModal(); }
      else if (a === 'drawClosed') {
        if (state.engine.currentTurn === idx && state.engine.phase === 'DRAW' && state.modal === 'NONE') {
          state.engine.drawFromClosed(idx);
          audio.play('draw');
          state.statusMsg = 'Drew from Closed Deck — select a card to Discard or Declare!';
          renderGame();
        }
      } else if (a === 'drawOpen') {
        if (state.engine.currentTurn === idx && state.engine.phase === 'DRAW' && state.modal === 'NONE') {
          state.engine.drawFromOpen(idx);
          audio.play('draw');
          state.statusMsg = 'Picked from Discard Pile — select a card to Discard or Declare!';
          renderGame();
        }
      } else if (a === 'sortSuit' && vp) {
        const order = { '♠': 0, '♥': 1, '♦': 2, '♣': 3, '★': 4 };
        const sorted = [...vp.hand].sort((a, b) => order[a.suit] - order[b.suit] || a.rank.localeCompare(b.rank));
        vp.groups = [sorted];
        renderGame();
      } else if (a === 'sortRank' && vp) {
        const rankOrd = (r) => r === 'JOKER' ? 99 : r === 'A' ? 1 : r === 'J' ? 11 : r === 'Q' ? 12 : r === 'K' ? 13 : Number(r);
        vp.groups = [[...vp.hand].sort((a, b) => rankOrd(a.rank) - rankOrd(b.rank))];
        renderGame();
      } else if (a === 'autoGroup' && vp) {
        vp.groups = Engine.findBestGrouping(vp.hand, state.engine.wildRank);
        renderGame();
      } else if (a === 'newGroup' && vp && state.selectedCardId !== null) {
        let moved = null;
        for (const g of vp.groups) {
          const i = g.findIndex((c) => c.id === state.selectedCardId);
          if (i >= 0) { [moved] = g.splice(i, 1); break; }
        }
        if (moved) {
          vp.groups.push([moved]);
          vp.groups = vp.groups.filter((g) => g.length > 0);
          state.selectedCardId = null;
          renderGame();
        }
      } else if (a === 'discardBtn' && state.selectedCardId !== null) {
        if (state.engine.discardCard(idx, state.selectedCardId)) {
          audio.play('discard');
          state.selectedCardId = null;
          afterTurn();
        }
      } else if (a === 'declareBtn') {
        const res = state.engine.declare(idx, state.selectedCardId);
        state.selectedCardId = null;
        if (!res.valid) {
          audio.play('error');
          state.statusMsg = `Invalid Declaration (+80 pts): ${res.reason}`;
          afterTurn();
        } else {
          afterTurn();
        }
      } else if (a === 'dropBtn') {
        const pen = state.engine.dropPlayer(idx);
        if (pen !== null) {
          audio.play('error');
          save.stats.drops++;
          persistSave(save);
          state.statusMsg = `Dropped (-${pen} pts).`;
          afterTurn();
        }
      }
    });

    el.modal.addEventListener('click', (e) => {
      const act = e.target.closest('[data-nr-act]')?.getAttribute('data-nr-act');
      if (act) {
        audio.play('click');
        if (act === 'quick') { state.mode = 'quick'; state.playerCount = 2; startNewRound(true); }
        else if (act === 'start') { startNewRound(true); }
        else if (act === 'nextRound') { startNewRound(false); }
        else if (act === 'modes') { state.modal = 'MODE'; renderModal(); }
        else if (act === 'rules') { state.modal = 'RULES'; renderModal(); }
        else if (act === 'stats') { state.modal = 'STATS'; renderModal(); }
        else if (act === 'settings') { state.modal = 'SETTINGS'; renderModal(); }
        else if (act === 'menu') { state.modal = 'MENU'; renderModal(); }
        else if (act === 'close') { state.paused = false; state.modal = 'NONE'; renderModal(); renderGame(); }
        else if (act === 'reveal') { state.passPrivacy = false; state.modal = 'NONE'; renderModal(); renderGame(); }
        return;
      }

      const md = e.target.closest('[data-nr-mode]')?.getAttribute('data-nr-mode');
      if (md) { state.mode = md; renderModal(); return; }
      const pc = e.target.closest('[data-nr-pc]')?.getAttribute('data-nr-pc');
      if (pc) { state.playerCount = Number(pc); renderModal(); return; }
      const df = e.target.closest('[data-nr-diff]')?.getAttribute('data-nr-diff');
      if (df) { state.difficulty = df; renderModal(); return; }
      const st = e.target.closest('[data-nr-set]')?.getAttribute('data-nr-set');
      if (st === 'sfx') {
        save.settings.sfx = !save.settings.sfx;
        el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇';
        persistSave(save);
        renderModal();
      }
    });

    state.clockId = window.setInterval(() => {
      if (state.paused || state.modal !== 'NONE' || state.engine.phase === 'ROUND_OVER') return;
      state.turnTimer = Math.max(0, state.turnTimer - 1);
      el.timer.textContent = `${state.turnTimer}s`;
    }, 1000);

    startNewRound(true);
    state.modal = 'MENU';
    renderModal();

    return {
      start: () => startNewRound(true),
      pause: () => { state.paused = true; state.modal = 'PAUSE'; renderModal(); },
      resume: () => { state.paused = false; state.modal = 'NONE'; renderModal(); renderGame(); },
      restart: () => startNewRound(true),
      destroy: () => {
        state.destroyed = true;
        clearTimeout(state.aiTimer);
        clearInterval(state.clockId);
        container.innerHTML = '';
      }
    };
  }

  global.createNeonRummyGame = createNeonRummyGame;
})(window);
