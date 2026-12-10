(function (global) {
  'use strict';

  const STORAGE_KEY = 'neon_uno_save_v1';
  const DISPLAY_MAP = {
    skip: '⊘',
    reverse: '⇄',
    draw2: '+2',
    wild: 'W',
    wild4: '+4'
  };

  function cardLabel(card) {
    return DISPLAY_MAP[card.value] || card.value;
  }

  function loadSave() {
    const defaults = {
      stats: { gamesPlayed: 0, gamesWon: 0, roundsWon: 0, winStreak: 0, bestStreak: 0 },
      settings: { sfx: true, music: false, volume: 0.65 }
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const p = JSON.parse(raw);
      return {
        ...defaults,
        stats: { ...defaults.stats, ...(p.stats || {}) },
        settings: { ...defaults.settings, ...(p.settings || {}) }
      };
    } catch {
      return defaults;
    }
  }

  function persistSave(save) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(save)); } catch {}
  }

  class UnoAudio {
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
        case 'discard': this.tone(360, 520, 0.09, 'triangle', 0.14); break;
        case 'draw': this.tone(240, 320, 0.08, 'sine', 0.12); break;
        case 'skip': this.tone(440, 220, 0.16, 'square', 0.12); break;
        case 'reverse': this.tone(320, 640, 0.16, 'triangle', 0.14); break;
        case 'wild': this.tone(420, 960, 0.25, 'sine', 0.16); break;
        case 'uno': this.tone(580, 1160, 0.28, 'sawtooth', 0.15); break;
        case 'challenge': this.tone(500, 250, 0.22, 'square', 0.14); break;
        case 'win': this.tone(440, 1040, 0.42, 'triangle', 0.18); break;
        case 'click': this.tone(520, 640, 0.05, 'sine', 0.08); break;
      }
    }
    startBgm() {
      this.stopBgm();
      if (!this.settings.music || this.settings.volume <= 0) return;
      const notes = [261.63, 311.13, 392, 466.16];
      this.bgmTimer = window.setInterval(() => {
        if (!this.settings.music || !this.ctx || this.ctx.state !== 'running') return;
        const n = notes[this.step % notes.length];
        this.step++;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n, now);
        g.gain.setValueAtTime(Math.max(0.001, 0.024 * this.settings.volume), now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(now); osc.stop(now + 0.25);
      }, 340);
    }
    stopBgm() {
      if (this.bgmTimer) { clearInterval(this.bgmTimer); this.bgmTimer = null; }
    }
  }

  function createNeonUnoGame(container, options = {}) {
    if (!container) throw new Error('Container element is required');
    const Engine = global.NeonUnoEngine;
    const save = loadSave();
    const audio = new UnoAudio(save.settings);

    const state = {
      engine: new Engine(),
      mode: 'ai', // 'ai', 'local'
      playerCount: 2,
      aiDifficulty: 'medium',
      rules: {
        stacking: false,
        jumpIn: false,
        sevenO: false,
        handSize: 7,
        targetScore: 500,
        allowWild4Challenge: true
      },
      pendingWildCard: null,
      playableDrawnId: null,
      passPrivacyNeeded: false,
      paused: false,
      modal: 'MENU', // MENU, MODE, RULES, WILD_COLOR, CHALLENGE, PASS_DEVICE, ROUND_END, MATCH_END, STATS, SETTINGS, PAUSE, NONE
      statusMsg: 'Welcome to Neon UNO Showdown!',
      aiTimer: null,
      destroyed: false
    };

    container.innerHTML = `
      <header class="neon-uno-header">
        <div class="neon-uno-brand">
          <button type="button" class="neon-uno-back-btn" data-nu="back" title="Back to Arcade">
            <span>←</span><span class="neon-uno-btn-label">Arcade</span>
          </button>
          <div>
            <div class="neon-uno-logo">NEON UNO</div>
            <div class="neon-uno-subtitle">NEON UNO SHOWDOWN</div>
          </div>
        </div>
        <div class="neon-uno-actions">
          <button type="button" class="neon-uno-icon-btn" data-nu="menu"><span>☰</span><span class="neon-uno-btn-label">Menu</span></button>
          <button type="button" class="neon-uno-icon-btn" data-nu="sound"><span data-nu="soundIcon">${save.settings.sfx ? '🔊' : '🔇'}</span><span class="neon-uno-btn-label">Sound</span></button>
          <button type="button" class="neon-uno-icon-btn" data-nu="pause"><span>⏸</span><span class="neon-uno-btn-label">Pause</span></button>
          <button type="button" class="neon-uno-icon-btn" data-nu="settings"><span>⚙</span><span class="neon-uno-btn-label">Settings</span></button>
        </div>
      </header>

      <div class="neon-uno-opponents" data-nu="playersBar"></div>

      <main class="neon-uno-table">
        <div class="neon-uno-status" data-nu="status">${state.statusMsg}</div>
        <div class="neon-uno-piles">
          <div class="neon-uno-pile-col">
            <div class="neon-uno-card back" data-nu="drawPile" title="Draw Card">
              <div class="neon-uno-card-center" style="font-size:20px;">DRAW</div>
              <div style="font-size:11px;" data-nu="drawCount">108</div>
            </div>
            <span>Draw Pile</span>
          </div>
          <div class="neon-uno-pile-col">
            <div class="neon-uno-color-orb red" data-nu="colorOrb"></div>
            <span data-nu="dirText">↻ CW</span>
          </div>
          <div class="neon-uno-pile-col">
            <div data-nu="discardSlot"></div>
            <span>Discard Pile</span>
          </div>
        </div>
      </main>

      <section class="neon-uno-hand-area">
        <div class="neon-uno-hand-bar">
          <strong data-nu="handOwner">Your Hand</strong>
          <div class="neon-uno-btn-row">
            <button type="button" class="neon-uno-btn uno" data-nu="unoBtn">UNO!</button>
            <button type="button" class="neon-uno-btn" data-nu="catchBtn" style="display:none;">Catch UNO (+2)</button>
            <button type="button" class="neon-uno-btn" data-nu="passBtn" style="display:none;">Pass Turn</button>
            <button type="button" class="neon-uno-btn" data-nu="drawBtn">Draw Card</button>
          </div>
        </div>
        <div class="neon-uno-hand" data-nu="handList"></div>
      </section>

      <div class="neon-uno-overlay" data-nu="overlay">
        <div class="neon-uno-modal" data-nu="modal"></div>
      </div>
    `;

    const el = {
      playersBar: container.querySelector('[data-nu="playersBar"]'),
      status: container.querySelector('[data-nu="status"]'),
      drawCount: container.querySelector('[data-nu="drawCount"]'),
      colorOrb: container.querySelector('[data-nu="colorOrb"]'),
      dirText: container.querySelector('[data-nu="dirText"]'),
      discardSlot: container.querySelector('[data-nu="discardSlot"]'),
      handOwner: container.querySelector('[data-nu="handOwner"]'),
      handList: container.querySelector('[data-nu="handList"]'),
      unoBtn: container.querySelector('[data-nu="unoBtn"]'),
      catchBtn: container.querySelector('[data-nu="catchBtn"]'),
      passBtn: container.querySelector('[data-nu="passBtn"]'),
      drawBtn: container.querySelector('[data-nu="drawBtn"]'),
      overlay: container.querySelector('[data-nu="overlay"]'),
      modal: container.querySelector('[data-nu="modal"]'),
      soundIcon: container.querySelector('[data-nu="soundIcon"]')
    };

    function renderCardHTML(card, extraCls = '') {
      const lbl = cardLabel(card);
      return `
        <div class="neon-uno-card ${card.color} ${extraCls}" data-card-id="${card.id}">
          <span class="neon-uno-card-corner">${lbl}</span>
          <span class="neon-uno-card-center">${lbl}</span>
          <span class="neon-uno-card-corner bot">${lbl}</span>
        </div>
      `;
    }

    function activeHumanIdx() {
      if (state.mode === 'ai') return 0;
      return state.engine.currentTurn;
    }

    function renderGame() {
      const eng = state.engine;
      if (!eng.players.length) return;

      el.playersBar.innerHTML = eng.players.map((p, idx) => `
        <div class="neon-uno-player-chip ${idx === eng.currentTurn ? 'active' : ''}">
          <div>
            <strong>${p.name}</strong>
            <div style="font-size:11px;color:var(--nu-muted)">Score: ${p.score} pts</div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            ${p.hand.length === 1 && p.unoCalled ? '<span class="neon-uno-uno-tag">UNO!</span>' : ''}
            <strong>${p.hand.length} 🃏</strong>
          </div>
        </div>
      `).join('');

      el.status.textContent = state.statusMsg;
      el.drawCount.textContent = String(eng.drawPile.length);
      el.colorOrb.className = `neon-uno-color-orb ${eng.activeColor}`;
      el.dirText.textContent = eng.direction === 1 ? '↻ Clockwise' : '↺ Counter-CW';

      const top = eng.topCard();
      el.discardSlot.innerHTML = top ? renderCardHTML(top) : '';

      const viewIdx = activeHumanIdx();
      const viewPlayer = eng.players[viewIdx];
      el.handOwner.textContent = `${viewPlayer.name} (${viewPlayer.hand.length} cards)`;

      const canAct = !state.paused && state.modal === 'NONE' && eng.currentTurn === viewIdx && !viewPlayer.isAI && !eng.roundOver;
      el.drawBtn.disabled = !canAct || state.playableDrawnId !== null;
      el.unoBtn.disabled = !canAct || viewPlayer.hand.length > 2 || viewPlayer.unoCalled;
      el.passBtn.style.display = canAct && state.playableDrawnId !== null ? 'inline-block' : 'none';
      el.catchBtn.style.display = eng.unoVulnerableIdx !== null && eng.unoVulnerableIdx !== viewIdx ? 'inline-block' : 'none';

      if (state.mode === 'local' && state.passPrivacyNeeded) {
        el.handList.innerHTML = `<div style="color:var(--nu-muted);padding:20px;">Cards hidden between turns...</div>`;
      } else {
        el.handList.innerHTML = viewPlayer.hand.map((c) => {
          const playable = canAct && eng.isCardPlayable(c, viewPlayer.hand) &&
            (state.playableDrawnId === null || state.playableDrawnId === c.id);
          return renderCardHTML(c, playable ? 'playable' : 'dimmed');
        }).join('');
      }
    }

    function startNewMatch() {
      const cfgs = [];
      if (state.mode === 'ai') {
        cfgs.push({ name: 'You', isAI: false });
        for (let i = 1; i < state.playerCount; i++) {
          cfgs.push({ name: `Neon AI ${i}`, isAI: true, difficulty: state.aiDifficulty });
        }
      } else {
        for (let i = 0; i < state.playerCount; i++) {
          cfgs.push({ name: `Player ${i + 1}`, isAI: false });
        }
      }
      state.engine.startMatch(cfgs, state.rules);
      state.playableDrawnId = null;
      state.pendingWildCard = null;
      state.passPrivacyNeeded = false;
      state.paused = false;
      state.modal = 'NONE';
      state.statusMsg = `Round ${state.engine.roundNumber}: ${state.engine.players[0].name}'s turn!`;
      if (save.settings.music) audio.startBgm();
      renderGame();
      renderModal();
    }

    function afterTurnAdvance() {
      const eng = state.engine;
      if (eng.roundOver) {
        audio.play('win');
        save.stats.roundsWon++;
        if (eng.matchOver) {
          save.stats.gamesPlayed++;
          if (eng.matchWinner && !eng.matchWinner.isAI) {
            save.stats.gamesWon++;
            save.stats.winStreak++;
            if (save.stats.winStreak > save.stats.bestStreak) save.stats.bestStreak = save.stats.winStreak;
          } else {
            save.stats.winStreak = 0;
          }
          persistSave(save);
          state.modal = 'MATCH_END';
          if (typeof options.onGameOver === 'function') options.onGameOver(eng.matchWinner);
          if (typeof options.onScoreChange === 'function') options.onScoreChange(eng.matchWinner.score);
        } else {
          persistSave(save);
          state.modal = 'ROUND_END';
          if (typeof options.onRoundComplete === 'function') options.onRoundComplete(eng.roundWinner);
        }
        renderGame();
        renderModal();
        return;
      }

      if (eng.pendingWild4) {
        const victim = eng.players[eng.pendingWild4.victimIdx];
        if (!victim.isAI) {
          state.modal = 'CHALLENGE';
          renderGame();
          renderModal();
          return;
        } else {
          const challenge = Math.random() < 0.35;
          const res = eng.resolveWild4Challenge(!challenge);
          audio.play('challenge');
          state.statusMsg = res.challenged
            ? (res.success ? `${victim.name} caught a bluff! Offender draws 4.` : `${victim.name} failed challenge & draws 6!`)
            : `${victim.name} drew 4 cards.`;
        }
      }

      const cur = eng.players[eng.currentTurn];
      if (typeof options.onTurnChange === 'function') options.onTurnChange(cur);

      if (state.mode === 'local' && !cur.isAI) {
        state.passPrivacyNeeded = true;
        state.modal = 'PASS_DEVICE';
        renderGame();
        renderModal();
        return;
      }

      renderGame();
      if (cur.isAI && !state.paused && state.modal === 'NONE') {
        clearTimeout(state.aiTimer);
        state.aiTimer = setTimeout(runAITurn, 650);
      }
    }

    function runAITurn() {
      if (state.destroyed || state.paused || state.modal !== 'NONE') return;
      const eng = state.engine;
      const idx = eng.currentTurn;
      const ai = eng.players[idx];
      if (!ai || !ai.isAI || eng.roundOver) return;

      const dec = eng.chooseAIMove(idx);
      if (dec.action === 'draw') {
        const res = eng.drawForTurn(idx);
        audio.play('draw');
        state.statusMsg = `${ai.name} drew ${res.count} card${res.count > 1 ? 's' : ''}.`;
        if (res.playableDrawn) {
          const col = res.playableDrawn.type === 'wild' ? 'cyan' : null;
          const chosenCol = res.playableDrawn.type === 'wild' ? 'red' : null;
          eng.playCard(idx, res.playableDrawn.id, chosenCol);
          audio.play('discard');
          state.statusMsg = `${ai.name} drew & played ${cardLabel(res.playableDrawn)}!`;
        }
      } else {
        eng.playCard(idx, dec.card.id, dec.chosenColor);
        audio.play(dec.card.type === 'wild' ? 'wild' : dec.card.value === 'skip' ? 'skip' : dec.card.value === 'reverse' ? 'reverse' : 'discard');
        state.statusMsg = `${ai.name} played ${dec.card.color === 'wild' ? dec.chosenColor.toUpperCase() + ' ' : ''}${cardLabel(dec.card)}!`;
      }
      afterTurnAdvance();
    }

    function handlePlayCard(cardId, chosenColor = null) {
      const idx = activeHumanIdx();
      const player = state.engine.players[idx];
      const card = player.hand.find((c) => c.id === cardId);
      if (!card) return;

      if (card.type === 'wild' && !chosenColor) {
        state.pendingWildCard = cardId;
        state.modal = 'WILD_COLOR';
        renderModal();
        return;
      }

      const res = state.engine.playCard(idx, cardId, chosenColor);
      if (!res.ok) return;
      state.playableDrawnId = null;
      audio.play(card.type === 'wild' ? 'wild' : card.value === 'skip' ? 'skip' : card.value === 'reverse' ? 'reverse' : 'discard');
      state.statusMsg = `${player.name} played ${chosenColor ? chosenColor.toUpperCase() + ' ' : ''}${cardLabel(card)}!`;
      afterTurnAdvance();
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
          <h1 class="neon-uno-modal-title">NEON UNO</h1>
          <p class="neon-uno-modal-sub">108-Card Showdown • Standard Rules • AI &amp; Pass-and-Play</p>
          <div class="neon-uno-btn-row">
            <button type="button" class="neon-uno-btn primary" data-nu-act="quick">⚡ Quick Match (1v1 AI)</button>
          </div>
          <div class="neon-uno-btn-row">
            <button type="button" class="neon-uno-btn" data-nu-act="modes">Game Modes</button>
            <button type="button" class="neon-uno-btn" data-nu-act="rules">House Rules</button>
            <button type="button" class="neon-uno-btn" data-nu-act="stats">Statistics</button>
            <button type="button" class="neon-uno-btn" data-nu-act="settings">Settings</button>
          </div>
        `;
      } else if (state.modal === 'MODE') {
        m.innerHTML = `
          <h2 class="neon-uno-modal-title">GAME SETUP</h2>
          <div class="neon-uno-grid">
            <button type="button" class="neon-uno-select-card ${state.mode === 'ai' ? 'selected' : ''}" data-nu-mode="ai"><strong>Player vs AI</strong><span style="font-size:11px;color:var(--nu-muted)">1 Human vs 1–3 AI Opponents</span></button>
            <button type="button" class="neon-uno-select-card ${state.mode === 'local' ? 'selected' : ''}" data-nu-mode="local"><strong>Local Multiplayer</strong><span style="font-size:11px;color:var(--nu-muted)">2–4 Players with Privacy Screen</span></button>
          </div>
          <div class="neon-uno-btn-row">
            ${[2, 3, 4].map((n) => `<button type="button" class="neon-uno-btn ${state.playerCount === n ? 'primary' : ''}" data-nu-pc="${n}">${n} Players</button>`).join('')}
          </div>
          ${state.mode === 'ai' ? `
            <div class="neon-uno-btn-row">
              ${['easy', 'medium', 'hard'].map((d) => `<button type="button" class="neon-uno-btn ${state.aiDifficulty === d ? 'primary' : ''}" data-nu-diff="${d}">AI: ${d.toUpperCase()}</button>`).join('')}
            </div>
          ` : ''}
          <div class="neon-uno-btn-row">
            <button type="button" class="neon-uno-btn primary" data-nu-act="start">▶ DEAL CARDS</button>
            <button type="button" class="neon-uno-btn" data-nu-act="menu">Back</button>
          </div>
        `;
      } else if (state.modal === 'RULES') {
        m.innerHTML = `
          <h2 class="neon-uno-modal-title">OPTIONAL HOUSE RULES</h2>
          <p class="neon-uno-modal-sub">Standard rules are enabled by default. Toggle optional house rules below:</p>
          <div class="neon-uno-btn-row">
            <button type="button" class="neon-uno-btn" data-nu-rule="stacking">Draw Stacking: ${state.rules.stacking ? 'ON' : 'OFF'}</button>
            <button type="button" class="neon-uno-btn" data-nu-rule="sevenO">Seven-O Swap/Rotate: ${state.rules.sevenO ? 'ON' : 'OFF'}</button>
            <button type="button" class="neon-uno-btn" data-nu-rule="jumpIn">Jump-In Play: ${state.rules.jumpIn ? 'ON' : 'OFF'}</button>
          </div>
          <div class="neon-uno-btn-row">
            ${[250, 500, 1000].map((ts) => `<button type="button" class="neon-uno-btn ${state.rules.targetScore === ts ? 'primary' : ''}" data-nu-ts="${ts}">Target: ${ts} pts</button>`).join('')}
          </div>
          <div class="neon-uno-btn-row">
            <button type="button" class="neon-uno-btn primary" data-nu-act="start">▶ START WITH RULES</button>
            <button type="button" class="neon-uno-btn" data-nu-act="menu">Back</button>
          </div>
        `;
      } else if (state.modal === 'WILD_COLOR') {
        m.innerHTML = `
          <h2 class="neon-uno-modal-title">CHOOSE ACTIVE COLOR</h2>
          <div class="neon-uno-btn-row">
            <button type="button" class="neon-uno-btn" style="border-color:#ef4444;color:#ef4444;" data-nu-wild="red">RED</button>
            <button type="button" class="neon-uno-btn" style="border-color:#3b82f6;color:#3b82f6;" data-nu-wild="blue">BLUE</button>
            <button type="button" class="neon-uno-btn" style="border-color:#22c55e;color:#22c55e;" data-nu-wild="green">GREEN</button>
            <button type="button" class="neon-uno-btn" style="border-color:#facc15;color:#facc15;" data-nu-wild="yellow">YELLOW</button>
          </div>
        `;
      } else if (state.modal === 'CHALLENGE') {
        const ch = state.engine.pendingWild4;
        const offender = state.engine.players[ch.offenderIdx];
        m.innerHTML = `
          <h2 class="neon-uno-modal-title">WILD +4 PLAYED!</h2>
          <p class="neon-uno-modal-sub">${offender.name} played a Wild Draw Four. Challenge if you think they had a matching color!</p>
          <div class="neon-uno-btn-row">
            <button type="button" class="neon-uno-btn uno" data-nu-chal="challenge">⚔ Challenge (+4 / +6)</button>
            <button type="button" class="neon-uno-btn" data-nu-chal="accept">Accept (+4 Cards)</button>
          </div>
        `;
      } else if (state.modal === 'PASS_DEVICE') {
        const nextP = state.engine.players[state.engine.currentTurn];
        m.innerHTML = `
          <h2 class="neon-uno-modal-title">PASS DEVICE</h2>
          <p class="neon-uno-modal-sub">Hand device to <strong>${nextP.name}</strong> before revealing cards.</p>
          <div class="neon-uno-btn-row">
            <button type="button" class="neon-uno-btn primary" data-nu-act="revealTurn">👁 REVEAL ${nextP.name.toUpperCase()}'S HAND</button>
          </div>
        `;
      } else if (state.modal === 'ROUND_END') {
        const rw = state.engine.roundWinner;
        m.innerHTML = `
          <h2 class="neon-uno-modal-title">ROUND ${state.engine.roundNumber} COMPLETE!</h2>
          <p class="neon-uno-modal-sub">${rw.name} won +${rw.points} points! (Target: ${state.rules.targetScore})</p>
          <div class="neon-uno-btn-row">
            <button type="button" class="neon-uno-btn primary" data-nu-act="nextRound">▶ NEXT ROUND</button>
            <button type="button" class="neon-uno-btn" data-nu-act="menu">Main Menu</button>
          </div>
        `;
      } else if (state.modal === 'MATCH_END') {
        const mw = state.engine.matchWinner;
        m.innerHTML = `
          <h2 class="neon-uno-modal-title">MATCH VICTORY!</h2>
          <p class="neon-uno-modal-sub">${mw.name} won the showdown with ${mw.score} points!</p>
          <div class="neon-uno-btn-row">
            <button type="button" class="neon-uno-btn primary" data-nu-act="start">↻ NEW MATCH</button>
            <button type="button" class="neon-uno-btn" data-nu-act="menu">Main Menu</button>
          </div>
        `;
      } else if (state.modal === 'STATS') {
        m.innerHTML = `
          <h2 class="neon-uno-modal-title">STATISTICS</h2>
          <p class="neon-uno-modal-sub">Matches: ${save.stats.gamesPlayed} • Won: ${save.stats.gamesWon} • Rounds Won: ${save.stats.roundsWon} • Best Streak: ${save.stats.bestStreak}</p>
          <div class="neon-uno-btn-row">
            <button type="button" class="neon-uno-btn" data-nu-act="menu">Back</button>
          </div>
        `;
      } else if (state.modal === 'SETTINGS') {
        m.innerHTML = `
          <h2 class="neon-uno-modal-title">SETTINGS</h2>
          <div class="neon-uno-btn-row">
            <button type="button" class="neon-uno-btn" data-nu-set="sfx">SFX: ${save.settings.sfx ? 'ON' : 'OFF'}</button>
            <button type="button" class="neon-uno-btn" data-nu-set="music">Music: ${save.settings.music ? 'ON' : 'OFF'}</button>
          </div>
          <div class="neon-uno-btn-row">
            <button type="button" class="neon-uno-btn" data-nu-act="close">Done</button>
          </div>
        `;
      } else if (state.modal === 'PAUSE') {
        m.innerHTML = `
          <h2 class="neon-uno-modal-title">PAUSED</h2>
          <div class="neon-uno-btn-row">
            <button type="button" class="neon-uno-btn primary" data-nu-act="resume">▶ RESUME</button>
            <button type="button" class="neon-uno-btn" data-nu-act="start">↻ RESTART</button>
            <button type="button" class="neon-uno-btn" data-nu-act="menu">Main Menu</button>
          </div>
        `;
      }
    }

    container.addEventListener('click', (e) => {
      const cardEl = e.target.closest('.neon-uno-card.playable');
      if (cardEl && state.modal === 'NONE') {
        const id = Number(cardEl.getAttribute('data-card-id'));
        handlePlayCard(id);
        return;
      }

      const btn = e.target.closest('[data-nu]');
      if (!btn) return;
      const a = btn.getAttribute('data-nu');
      if (a === 'back') {
        if (typeof options.onExit === 'function') options.onExit();
        else window.location.href = '../../index.html';
      } else if (a === 'menu') { state.modal = 'MENU'; renderModal(); }
      else if (a === 'sound') {
        save.settings.sfx = !save.settings.sfx;
        el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇';
        if (!save.settings.sfx) audio.stopBgm();
        persistSave(save);
      } else if (a === 'pause') { state.paused = true; state.modal = 'PAUSE'; renderModal(); }
      else if (a === 'settings') { state.modal = 'SETTINGS'; renderModal(); }
      else if (a === 'drawPile' || a === 'drawBtn') {
        const idx = activeHumanIdx();
        if (state.engine.currentTurn !== idx || state.modal !== 'NONE' || state.playableDrawnId !== null) return;
        const res = state.engine.drawForTurn(idx);
        if (!res) return;
        audio.play('draw');
        if (res.playableDrawn) {
          state.playableDrawnId = res.playableDrawn.id;
          state.statusMsg = `Drew a playable ${cardLabel(res.playableDrawn)}! Play it or Pass Turn.`;
          renderGame();
        } else {
          state.statusMsg = `${state.engine.players[idx].name} drew ${res.count} card${res.count > 1 ? 's' : ''}.`;
          afterTurnAdvance();
        }
      } else if (a === 'passBtn') {
        state.playableDrawnId = null;
        state.engine.passAfterDraw(activeHumanIdx());
        afterTurnAdvance();
      } else if (a === 'unoBtn') {
        if (state.engine.callUno(activeHumanIdx())) {
          audio.play('uno');
          state.statusMsg = `${state.engine.players[activeHumanIdx()].name} called UNO!`;
          renderGame();
        }
      } else if (a === 'catchBtn') {
        const caught = state.engine.catchUno(activeHumanIdx());
        if (caught !== null) {
          audio.play('challenge');
          state.statusMsg = `Caught! ${state.engine.players[caught].name} forgot UNO & drew 2 cards!`;
          renderGame();
        }
      }
    });

    el.modal.addEventListener('click', (e) => {
      const act = e.target.closest('[data-nu-act]')?.getAttribute('data-nu-act');
      if (act) {
        audio.play('click');
        if (act === 'quick') { state.mode = 'ai'; state.playerCount = 2; startNewMatch(); }
        else if (act === 'start') { startNewMatch(); }
        else if (act === 'modes') { state.modal = 'MODE'; renderModal(); }
        else if (act === 'rules') { state.modal = 'RULES'; renderModal(); }
        else if (act === 'stats') { state.modal = 'STATS'; renderModal(); }
        else if (act === 'settings') { state.modal = 'SETTINGS'; renderModal(); }
        else if (act === 'menu') { state.modal = 'MENU'; renderModal(); }
        else if (act === 'resume' || act === 'close') { state.paused = false; state.modal = 'NONE'; renderModal(); renderGame(); }
        else if (act === 'revealTurn') { state.passPrivacyNeeded = false; state.modal = 'NONE'; renderModal(); renderGame(); }
        else if (act === 'nextRound') {
          state.engine.roundNumber++;
          state.engine.startRound();
          state.modal = 'NONE';
          state.statusMsg = `Round ${state.engine.roundNumber} started!`;
          renderModal();
          renderGame();
        }
        return;
      }

      const md = e.target.closest('[data-nu-mode]')?.getAttribute('data-nu-mode');
      if (md) { state.mode = md; renderModal(); return; }
      const pc = e.target.closest('[data-nu-pc]')?.getAttribute('data-nu-pc');
      if (pc) { state.playerCount = Number(pc); renderModal(); return; }
      const df = e.target.closest('[data-nu-diff]')?.getAttribute('data-nu-diff');
      if (df) { state.aiDifficulty = df; renderModal(); return; }
      const rl = e.target.closest('[data-nu-rule]')?.getAttribute('data-nu-rule');
      if (rl) { state.rules[rl] = !state.rules[rl]; renderModal(); return; }
      const ts = e.target.closest('[data-nu-ts]')?.getAttribute('data-nu-ts');
      if (ts) { state.rules.targetScore = Number(ts); renderModal(); return; }

      const wc = e.target.closest('[data-nu-wild]')?.getAttribute('data-nu-wild');
      if (wc && state.pendingWildCard !== null) {
        const cid = state.pendingWildCard;
        state.pendingWildCard = null;
        state.modal = 'NONE';
        renderModal();
        handlePlayCard(cid, wc);
        return;
      }

      const ch = e.target.closest('[data-nu-chal]')?.getAttribute('data-nu-chal');
      if (ch) {
        const accept = ch === 'accept';
        const res = state.engine.resolveWild4Challenge(accept);
        audio.play('challenge');
        state.modal = 'NONE';
        state.statusMsg = res.challenged
          ? (res.success ? 'Challenge won! Offender drew 4 cards.' : 'Challenge failed! You drew 6 cards.')
          : 'Accepted Wild +4 penalty.';
        renderModal();
        afterTurnAdvance();
        return;
      }

      const st = e.target.closest('[data-nu-set]')?.getAttribute('data-nu-set');
      if (st) {
        if (st === 'sfx') { save.settings.sfx = !save.settings.sfx; el.soundIcon.textContent = save.settings.sfx ? '🔊' : '🔇'; }
        else if (st === 'music') { save.settings.music = !save.settings.music; if (save.settings.music) audio.startBgm(); else audio.stopBgm(); }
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
        audio.stopBgm();
        container.innerHTML = '';
      }
    };
  }

  global.createNeonUnoGame = createNeonUnoGame;
})(window);
