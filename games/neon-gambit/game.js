(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_gambit_save_v1';

  const ACHIEVEMENTS = [
    { id: 'firstWin', name: 'First Pot Won', desc: 'Win your first poker hand.' },
    { id: 'bigHand', name: 'Monster Hand', desc: 'Win with a Full House or better.' },
    { id: 'allInWin', name: 'All-In Nerve', desc: 'Win a showdown after going All-In.' },
    { id: 'tourneyWin', name: 'Neon Champion', desc: 'Win a Sit & Go or Free-Play tournament.' }
  ];

  function loadSave() {
    const defaults = {
      stats: { handsPlayed: 0, handsWon: 0, tournamentsWon: 0, xp: 0, level: 1, chipBank: 2500 },
      achievements: [],
      settings: { sfx: true, volume: 0.65, tableTheme: 'blue' }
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

  class PokerAudio {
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
        case 'deal': this.tone(360, 540, 0.07, 'sine', 0.11); break;
        case 'chip': this.tone(620, 920, 0.08, 'triangle', 0.13); break;
        case 'fold': this.tone(260, 140, 0.1, 'sine', 0.1); break;
        case 'win': this.tone(440, 980, 0.35, 'triangle', 0.18); break;
        case 'click': this.tone(520, 640, 0.05, 'sine', 0.08); break;
      }
    }
  }

  function createNeonGambitGame(container, options = {}) {
    if (!container) throw new Error('Container element is required');
    const Engine = global.NeonPokerEngine;
    const save = loadSave();
    const audio = new PokerAudio(save.settings);

    const state = {
      engine: new Engine({
        smallBlind: options.smallBlind || 10,
        bigBlind: options.bigBlind || 20
      }),
      mode: 'single', // 'practice', 'single', 'local', 'headsup', 'sitngo', 'freeplay'
      playerCount: options.players || 4,
      personality: options.difficulty || 'balanced',
      startingChips: options.startingChips || 1000,
      baseSB: options.smallBlind || 10,
      baseBB: options.bigBlind || 20,
      raiseVal: 40,
      passPrivacy: false,
      paused: false,
      modal: 'MENU', // MENU, MODE, RULES, HISTORY, PASS_DEVICE, STATS, SETTINGS, PAUSE, NONE
      statusMsg: 'Welcome to Neon Gambit Texas Hold’em (Virtual Chips Only)!',
      aiTimer: null,
      destroyed: false
    };

    if (typeof options.sound === 'boolean') save.settings.sfx = options.sound;

    container.innerHTML = `
      <header class="neon-gambit-header">
        <div class="neon-gambit-brand">
          <button type="button" class="neon-gambit-back-btn" data-ng="back" title="Back to Arcade">
            <span>←</span><span class="neon-gambit-btn-label">Arcade</span>
          </button>
          <div>
            <div class="neon-gambit-logo">NEON GAMBIT</div>
            <div class="neon-gambit-subtitle">NO-LIMIT TEXAS HOLD'EM</div>
          </div>
        </div>
        <div class="neon-gambit-actions">
          <button type="button" class="neon-gambit-icon-btn" data-ng="menu"><span>☰</span><span class="neon-gambit-btn-label">Menu</span></button>
          <button type="button" class="neon-gambit-icon-btn" data-ng="rules"><span>❓</span><span class="neon-gambit-btn-label">Ranks</span></button>
          <button type="button" class="neon-gambit-icon-btn" data-ng="sound"><span data-ng="soundIcon">${save.settings.sfx ? '🔊' : '🔇'}</span><span class="neon-gambit-btn-label">Sound</span></button>
          <button type="button" class="neon-gambit-icon-btn" data-ng="pause"><span>⏸</span><span class="neon-gambit-btn-label">Pause</span></button>
          <button type="button" class="neon-gambit-icon-btn" data-ng="settings"><span>⚙</span><span class="neon-gambit-btn-label">Settings</span></button>
        </div>
      </header>

      <div class="neon-gambit-seats" data-ng="seatsBar"></div>

      <main class="neon-gambit-table theme-${save.settings.tableTheme}" data-ng="table">
        <div class="neon-gambit-pot-bar">
          <div class="neon-gambit-pot-pill" data-ng="potPill">Pot: 0 Chips</div>
          <div class="neon-gambit-status-pill" data-ng="statusPill">${state.statusMsg}</div>
        </div>
        <div class="neon-gambit-community" data-ng="community"></div>
        <div class="neon-gambit-btn-row" data-ng="showdownRow" style="display:none;">
          <button type="button" class="neon-gambit-btn gold" data-ng="nextHandBtn">▶ DEAL NEXT HAND</button>
        </div>
      </main>

      <section class="neon-gambit-controls">
        <div class="neon-gambit-btn-row">
          <button type="button" class="neon-gambit-btn danger" data-ng="foldBtn">Fold</button>
          <button type="button" class="neon-gambit-btn" data-ng="checkCallBtn">Check</button>
          <button type="button" class="neon-gambit-btn primary" data-ng="raiseBtn">Raise</button>
          <button type="button" class="neon-gambit-btn gold" data-ng="allInBtn">All-In</button>
          <button type="button" class="neon-gambit-btn" data-ng="historyBtn">Log</button>
        </div>
        <div class="neon-gambit-btn-row" data-ng="sliderRow">
          <input type="range" class="neon-gambit-slider" data-ng="raiseSlider" min="20" max="1000" step="10" value="40" />
          <span style="font-size:12px;font-weight:700;color:var(--ng-cyan);" data-ng="raiseLabel">Raise to: 40</span>
          <button type="button" class="neon-gambit-btn" data-ng="qHalf">1/2 Pot</button>
          <button type="button" class="neon-gambit-btn" data-ng="qPot">Pot</button>
        </div>
      </section>

      <div class="neon-gambit-overlay" data-ng="overlay">
        <div class="neon-gambit-modal" data-ng="modal"></div>
      </div>
    `;

    const el = {
      seatsBar: container.querySelector('[data-ng="seatsBar"]'),
      table: container.querySelector('[data-ng="table"]'),
      potPill: container.querySelector('[data-ng="potPill"]'),
      statusPill: container.querySelector('[data-ng="statusPill"]'),
      community: container.querySelector('[data-ng="community"]'),
      showdownRow: container.querySelector('[data-ng="showdownRow"]'),
      foldBtn: container.querySelector('[data-ng="foldBtn"]'),
      checkCallBtn: container.querySelector('[data-ng="checkCallBtn"]'),
      raiseBtn: container.querySelector('[data-ng="raiseBtn"]'),
      allInBtn: container.querySelector('[data-ng="allInBtn"]'),
      raiseSlider: container.querySelector('[data-ng="raiseSlider"]'),
      raiseLabel: container.querySelector('[data-ng="raiseLabel"]'),
      overlay: container.querySelector('[data-ng="overlay"]'),
      modal: container.querySelector('[data-ng="modal"]'),
      soundIcon: container.querySelector('[data-ng="soundIcon"]')
    };

    function unlockAchievement(id) {
      if (!save.achievements.includes(id)) {
        save.achievements.push(id);
        persistSave(save);
      }
    }

    function cardHTML(card, small = false, hidden = false) {
      if (hidden) {
        return `<div class="neon-gambit-card ${small ? 'small' : ''} back">♠</div>`;
      }
      const red = card.suit === '♥' || card.suit === '♦';
      return `
        <div class="neon-gambit-card ${small ? 'small' : ''} ${red ? 'red-suit' : ''}">
          <div style="font-size:${small ? '10px' : '12px'};line-height:1;">${card.label}${card.suit}</div>
          <div style="font-size:${small ? '16px' : '24px'};text-align:center;line-height:1;">${card.suit}</div>
          <div style="font-size:${small ? '9px' : '10px'};text-align:right;opacity:0.7;">${card.label}</div>
        </div>
      `;
    }

    function renderGame() {
      const eng = state.engine;
      el.table.className = `neon-gambit-table theme-${save.settings.tableTheme}`;
      el.potPill.textContent = `Pot: ${eng.pot} Chips`;
      el.statusPill.textContent = state.statusMsg;

      const isShowdown = eng.street === 'SHOWDOWN' || eng.street === 'TOURNAMENT_OVER';
      el.showdownRow.style.display = isShowdown ? 'flex' : 'none';

      el.seatsBar.innerHTML = eng.players.map((p, idx) => {
        const badges = [];
        if (idx === eng.dealerIdx) badges.push('D');
        if (idx === eng.sbIdx) badges.push('SB');
        if (idx === eng.bbIdx) badges.push('BB');
        const showCards = !p.busted && !p.folded && (
          (isShowdown && eng.lastResult?.evals) ||
          (!p.isAI && state.mode !== 'local') ||
          (state.mode === 'local' && !state.passPrivacy && idx === eng.turnIdx)
        );
        return `
          <div class="neon-gambit-seat ${idx === eng.turnIdx && !isShowdown ? 'active' : ''} ${p.folded ? 'folded' : ''}">
            <div class="neon-gambit-seat-head">
              <strong>${p.name}</strong>
              ${badges.length ? `<span class="neon-gambit-badge">${badges.join('/')}</span>` : ''}
            </div>
            <div style="display:flex;justify-content:space-between;color:var(--ng-muted);font-size:11px;">
              <span>💰 ${p.chips}</span>
              <span>${p.lastAction || (p.betInStreet ? `Bet ${p.betInStreet}` : '')}</span>
            </div>
            <div class="neon-gambit-hole-row">
              ${p.hole.map((c) => cardHTML(c, true, !showCards)).join('')}
            </div>
          </div>
        `;
      }).join('');

      el.community.innerHTML = eng.community.length
        ? eng.community.map((c) => cardHTML(c, false, false)).join('')
        : '<div style="color:var(--ng-muted);font-size:12px;">Pre-Flop Betting</div>';

      const cur = eng.players[eng.turnIdx];
      const canAct = !state.paused && state.modal === 'NONE' && !isShowdown && cur && !cur.isAI && !cur.folded && !cur.allIn;
      const toCall = canAct ? eng.getCallAmount(eng.turnIdx) : 0;

      el.foldBtn.disabled = !canAct;
      el.checkCallBtn.disabled = !canAct;
      el.checkCallBtn.textContent = toCall > 0 ? `Call ${toCall}` : 'Check';
      el.raiseBtn.disabled = !canAct || cur.chips <= toCall;
      el.allInBtn.disabled = !canAct || cur.chips <= 0;

      if (canAct) {
        const minR = Math.min(cur.betInStreet + cur.chips, eng.currentBet + eng.minRaise);
        const maxR = cur.betInStreet + cur.chips;
        el.raiseSlider.min = minR;
        el.raiseSlider.max = maxR;
        state.raiseVal = Math.max(minR, Math.min(maxR, state.raiseVal));
        el.raiseSlider.value = state.raiseVal;
        el.raiseLabel.textContent = `Raise to: ${state.raiseVal}`;
      }
    }

    function startNewMatch() {
      const count = state.mode === 'headsup' ? 2 : state.playerCount;
      const cfgs = [];
      const personalities = ['beginner', 'balanced', 'aggressive', 'strategic'];

      if (state.mode === 'local') {
        for (let i = 0; i < count; i++) cfgs.push({ name: `Player ${i + 1}`, isAI: false, chips: state.startingChips });
      } else {
        cfgs.push({ name: 'You', isAI: false, chips: state.startingChips });
        for (let i = 1; i < count; i++) {
          const pers = state.mode === 'single' ? personalities[(i - 1) % personalities.length] : state.personality;
          cfgs.push({ name: `AI ${pers[0].toUpperCase() + pers.slice(1)} ${i}`, isAI: true, personality: pers, chips: state.startingChips });
        }
      }

      state.engine.initTable(cfgs);
      state.paused = false;
      state.modal = 'NONE';
      renderModal();
      dealNextHand();
    }

    function dealNextHand() {
      const eng = state.engine;
      let sb = state.baseSB;
      let bb = state.baseBB;
      if ((state.mode === 'sitngo' || state.mode === 'freeplay') && eng.handNumber > 0 && eng.handNumber % 4 === 0) {
        const mult = Math.pow(2, Math.floor(eng.handNumber / 4));
        sb = state.baseSB * mult;
        bb = state.baseBB * mult;
      }

      const ok = eng.startHand(sb, bb);
      if (!ok) {
        const champ = eng.players.find((p) => !p.busted) || eng.players[0];
        state.statusMsg = `🏆 Tournament Champion: ${champ.name}!`;
        if (!champ.isAI) {
          save.stats.tournamentsWon++;
          unlockAchievement('tourneyWin');
          persistSave(save);
        }
        if (typeof options.onGameOver === 'function') options.onGameOver(champ);
        renderGame();
        return;
      }

      audio.play('deal');
      state.statusMsg = `Hand #${eng.handNumber} • ${eng.players[eng.turnIdx].name}'s turn`;
      afterActionAdvance();
    }

    function afterActionAdvance() {
      const eng = state.engine;
      if (eng.street === 'SHOWDOWN') {
        audio.play('win');
        save.stats.handsPlayed++;
        const humanWon = eng.lastResult?.winners?.some((w) => w.id === 0);
        if (humanWon) {
          save.stats.handsWon++;
          save.stats.xp += 25;
          save.stats.level = 1 + Math.floor(save.stats.xp / 100);
          unlockAchievement('firstWin');
          const winObj = eng.lastResult.winners.find((w) => w.id === 0);
          if (winObj && ['Full House', 'Four of a Kind', 'Straight Flush', 'Royal Flush'].includes(winObj.handName)) {
            unlockAchievement('bigHand');
          }
          if (eng.players[0].allIn) unlockAchievement('allInWin');
        }
        persistSave(save);
        const wStr = eng.lastResult.winners.map((w) => `${w.name} (+${w.amount}, ${w.handName})`).join(' | ');
        state.statusMsg = `🏆 ${wStr}`;
        renderGame();
        if (typeof options.onHandComplete === 'function') options.onHandComplete(eng.lastResult);
        if (typeof options.onScoreChange === 'function') options.onScoreChange(eng.players[0].chips);
        return;
      }

      const cur = eng.players[eng.turnIdx];
      state.statusMsg = `${eng.street} • ${cur.name}'s turn`;

      if (state.mode === 'local' && !cur.isAI) {
        state.passPrivacy = true;
        state.modal = 'PASS_DEVICE';
        renderGame();
        renderModal();
        return;
      }

      renderGame();
      if (cur && cur.isAI && !state.paused && state.modal === 'NONE') {
        clearTimeout(state.aiTimer);
        state.aiTimer = setTimeout(() => {
          if (state.destroyed || state.paused || state.modal !== 'NONE') return;
          const act = eng.chooseAIAction(eng.turnIdx);
          audio.play(act.type === 'fold' ? 'fold' : 'chip');
          eng.applyAction(eng.turnIdx, act.type, act.raiseTo);
          if (typeof options.onPlayerAction === 'function') options.onPlayerAction(act);
          afterActionAdvance();
        }, 550);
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
          <h1 class="neon-gambit-modal-title">NEON GAMBIT</h1>
          <p class="neon-gambit-modal-sub">No-Limit Texas Hold’em • Virtual Chips Only • Level ${save.stats.level} (${save.stats.xp} XP)</p>
          <div class="neon-gambit-btn-row">
            <button type="button" class="neon-gambit-btn primary" data-ng-act="quick">⚡ Quick Table (4P)</button>
          </div>
          <div class="neon-gambit-btn-row">
            <button type="button" class="neon-gambit-btn" data-ng-act="modes">Game Modes</button>
            <button type="button" class="neon-gambit-btn" data-ng-act="rules">Hand Rankings</button>
            <button type="button" class="neon-gambit-btn" data-ng-act="stats">Stats &amp; Awards</button>
            <button type="button" class="neon-gambit-btn" data-ng-act="settings">Settings</button>
          </div>
        `;
      } else if (state.modal === 'MODE') {
        m.innerHTML = `
          <h2 class="neon-gambit-modal-title">SELECT MODE</h2>
          <div class="neon-gambit-grid">
            <button type="button" class="neon-gambit-select-card ${state.mode === 'practice' ? 'selected' : ''}" data-ng-mode="practice"><strong>Practice vs AI</strong><span style="font-size:11px;color:var(--ng-muted)">Relaxed practice table</span></button>
            <button type="button" class="neon-gambit-select-card ${state.mode === 'single' ? 'selected' : ''}" data-ng-mode="single"><strong>Single-Player Table</strong><span style="font-size:11px;color:var(--ng-muted)">Mixed AI personalities</span></button>
            <button type="button" class="neon-gambit-select-card ${state.mode === 'headsup' ? 'selected' : ''}" data-ng-mode="headsup"><strong>Heads-Up (1v1)</strong><span style="font-size:11px;color:var(--ng-muted)">Fast 1-on-1 duel</span></button>
            <button type="button" class="neon-gambit-select-card ${state.mode === 'local' ? 'selected' : ''}" data-ng-mode="local"><strong>Local Pass &amp; Play</strong><span style="font-size:11px;color:var(--ng-muted)">2–6 Players with privacy screen</span></button>
            <button type="button" class="neon-gambit-select-card ${state.mode === 'sitngo' ? 'selected' : ''}" data-ng-mode="sitngo"><strong>Sit &amp; Go Tournament</strong><span style="font-size:11px;color:var(--ng-muted)">Escalating blinds every 4 hands</span></button>
            <button type="button" class="neon-gambit-select-card ${state.mode === 'freeplay' ? 'selected' : ''}" data-ng-mode="freeplay"><strong>Free-Play Tournament</strong><span style="font-size:11px;color:var(--ng-muted)">Virtual-chip championship</span></button>
          </div>
          <div class="neon-gambit-btn-row">
            ${[2, 3, 4, 5, 6].map((n) => `<button type="button" class="neon-gambit-btn ${state.playerCount === n ? 'primary' : ''}" data-ng-pc="${n}">${n}P</button>`).join('')}
          </div>
          <div class="neon-gambit-btn-row">
            ${['beginner', 'balanced', 'aggressive', 'strategic'].map((p) => `<button type="button" class="neon-gambit-btn ${state.personality === p ? 'primary' : ''}" data-ng-pers="${p}">${p.toUpperCase()}</button>`).join('')}
          </div>
          <div class="neon-gambit-btn-row">
            <button type="button" class="neon-gambit-btn primary" data-ng-act="start">▶ DEAL CARDS</button>
            <button type="button" class="neon-gambit-btn" data-ng-act="menu">Back</button>
          </div>
        `;
      } else if (state.modal === 'RULES') {
        m.innerHTML = `
          <h2 class="neon-gambit-modal-title">POKER HAND RANKINGS</h2>
          <div style="font-size:12px;color:var(--ng-muted);line-height:1.55;">
            1. <strong>Royal Flush</strong> (A-K-Q-J-10 same suit)<br/>
            2. <strong>Straight Flush</strong> (5 consecutive same suit)<br/>
            3. <strong>Four of a Kind</strong> • 4. <strong>Full House</strong> • 5. <strong>Flush</strong><br/>
            6. <strong>Straight</strong> • 7. <strong>Three of a Kind</strong> • 8. <strong>Two Pair</strong><br/>
            9. <strong>One Pair</strong> • 10. <strong>High Card</strong>
          </div>
          <div class="neon-gambit-btn-row">
            <button type="button" class="neon-gambit-btn" data-ng-act="close">Close</button>
          </div>
        `;
      } else if (state.modal === 'HISTORY') {
        m.innerHTML = `
          <h2 class="neon-gambit-modal-title">HAND HISTORY</h2>
          <div style="max-height:240px;overflow-y:auto;font-size:12px;color:var(--ng-muted);display:flex;flex-direction:column;gap:4px;">
            ${state.engine.handHistory.slice(0, 40).map((h) => `<div>${h}</div>`).join('') || '<div>No actions yet.</div>'}
          </div>
          <div class="neon-gambit-btn-row">
            <button type="button" class="neon-gambit-btn" data-ng-act="close">Close</button>
          </div>
        `;
      } else if (state.modal === 'PASS_DEVICE') {
        const cur = state.engine.players[state.engine.turnIdx];
        m.innerHTML = `
          <h2 class="neon-gambit-modal-title">PASS DEVICE</h2>
          <p class="neon-gambit-modal-sub">Hand device to <strong>${cur.name}</strong> before revealing hole cards.</p>
          <div class="neon-gambit-btn-row">
            <button type="button" class="neon-gambit-btn primary" data-ng-act="reveal">👁 REVEAL CARDS</button>
          </div>
        `;
      } else if (state.modal === 'STATS') {
        m.innerHTML = `
          <h2 class="neon-gambit-modal-title">PLAYER STATS</h2>
          <p class="neon-gambit-modal-sub">Level ${save.stats.level} (${save.stats.xp} XP) • Hands: ${save.stats.handsPlayed} • Won: ${save.stats.handsWon} • Tournaments: ${save.stats.tournamentsWon}</p>
          <div class="neon-gambit-grid">
            ${ACHIEVEMENTS.map((a) => {
              const ok = save.achievements.includes(a.id);
              return `<div class="neon-gambit-select-card ${ok ? 'selected' : ''}"><strong>${ok ? '🏆' : '🔒'} ${a.name}</strong><span style="font-size:11px;color:var(--ng-muted)">${a.desc}</span></div>`;
            }).join('')}
          </div>
          <div class="neon-gambit-btn-row">
            <button type="button" class="neon-gambit-btn" data-ng-act="menu">Back</button>
          </div>
        `;
      } else if (state.modal === 'SETTINGS') {
        m.innerHTML = `
          <h2 class="neon-gambit-modal-title">SETTINGS</h2>
          <div class="neon-gambit-btn-row">
            <button type="button" class="neon-gambit-btn" data-ng-set="sfx">Sound: ${save.settings.sfx ? 'ON' : 'OFF'}</button>
            ${['blue', 'purple', 'emerald'].map((t) => `<button type="button" class="neon-gambit-btn ${save.settings.tableTheme === t ? 'primary' : ''}" data-ng-th="${t}">Table: ${t.toUpperCase()}</button>`).join('')}
          </div>
          <div class="neon-gambit-btn-row">
            <button type="button" class="neon-gambit-btn" data-ng-act="close">Done</button>
          </div>
        `;
      } else if (state.modal === 'PAUSE') {
        m.innerHTML = `
          <h2 class="neon-gambit-modal-title">PAUSED</h2>
          <div class="neon-gambit-btn-row">
            <button type="button" class="neon-gambit-btn primary" data-ng-act="close">▶ RESUME</button>
            <button type="button" class="neon-gambit-btn" data-ng-act="start">↻ RESTART</button>
            <button type="button" class="neon-gambit-btn" data-ng-act="menu">Main Menu</button>
          </div>
        `;
      }
    }

    container.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ng]');
      if (!btn) return;
      const a = btn.getAttribute('data-ng');
      const eng = state.engine;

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
      else if (a === 'nextHandBtn') { dealNextHand(); }
      else if (a === 'foldBtn') {
        if (eng.applyAction(eng.turnIdx, 'fold')) { audio.play('fold'); afterActionAdvance(); }
      } else if (a === 'checkCallBtn') {
        const act = eng.getCallAmount(eng.turnIdx) > 0 ? 'call' : 'check';
        if (eng.applyAction(eng.turnIdx, act)) { audio.play('chip'); afterActionAdvance(); }
      } else if (a === 'raiseBtn') {
        if (eng.applyAction(eng.turnIdx, 'raise', state.raiseVal)) { audio.play('chip'); afterActionAdvance(); }
      } else if (a === 'allInBtn') {
        if (eng.applyAction(eng.turnIdx, 'allin')) { audio.play('chip'); afterActionAdvance(); }
      } else if (a === 'qHalf') {
        state.raiseVal = Math.min(Number(el.raiseSlider.max), Math.max(Number(el.raiseSlider.min), eng.currentBet + Math.floor(eng.pot * 0.5)));
        el.raiseSlider.value = state.raiseVal;
        el.raiseLabel.textContent = `Raise to: ${state.raiseVal}`;
      } else if (a === 'qPot') {
        state.raiseVal = Math.min(Number(el.raiseSlider.max), Math.max(Number(el.raiseSlider.min), eng.currentBet + eng.pot));
        el.raiseSlider.value = state.raiseVal;
        el.raiseLabel.textContent = `Raise to: ${state.raiseVal}`;
      }
    });

    el.raiseSlider.addEventListener('input', (e) => {
      state.raiseVal = Number(e.target.value);
      el.raiseLabel.textContent = `Raise to: ${state.raiseVal}`;
    });

    el.modal.addEventListener('click', (e) => {
      const act = e.target.closest('[data-ng-act]')?.getAttribute('data-ng-act');
      if (act) {
        audio.play('click');
        if (act === 'quick') { state.mode = 'single'; state.playerCount = 4; startNewMatch(); }
        else if (act === 'start') { startNewMatch(); }
        else if (act === 'modes') { state.modal = 'MODE'; renderModal(); }
        else if (act === 'rules') { state.modal = 'RULES'; renderModal(); }
        else if (act === 'stats') { state.modal = 'STATS'; renderModal(); }
        else if (act === 'settings') { state.modal = 'SETTINGS'; renderModal(); }
        else if (act === 'menu') { state.modal = 'MENU'; renderModal(); }
        else if (act === 'close') { state.paused = false; state.modal = 'NONE'; renderModal(); renderGame(); }
        else if (act === 'reveal') { state.passPrivacy = false; state.modal = 'NONE'; renderModal(); renderGame(); }
        return;
      }

      const md = e.target.closest('[data-ng-mode]')?.getAttribute('data-ng-mode');
      if (md) { state.mode = md; renderModal(); return; }
      const pc = e.target.closest('[data-ng-pc]')?.getAttribute('data-ng-pc');
      if (pc) { state.playerCount = Number(pc); renderModal(); return; }
      const pr = e.target.closest('[data-ng-pers]')?.getAttribute('data-ng-pers');
      if (pr) { state.personality = pr; renderModal(); return; }
      const th = e.target.closest('[data-ng-th]')?.getAttribute('data-ng-th');
      if (th) { save.settings.tableTheme = th; persistSave(save); renderGame(); renderModal(); return; }
      const st = e.target.closest('[data-ng-set]')?.getAttribute('data-ng-set');
      if (st === 'sfx') {
        save.settings.sfx = !save.settings.sfx;
        el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇';
        persistSave(save);
        renderModal();
      }
    });

    startNewMatch();
    state.modal = 'MENU';
    renderModal();

    return {
      start: startNewMatch,
      pause: () => { state.paused = true; state.modal = 'PAUSE'; renderModal(); },
      resume: () => { state.paused = false; state.modal = 'NONE'; renderModal(); renderGame(); },
      restart: startNewMatch,
      destroy: () => {
        state.destroyed = true;
        clearTimeout(state.aiTimer);
        container.innerHTML = '';
      }
    };
  }

  global.createNeonGambitGame = createNeonGambitGame;
})(window);
