(function (global) {
  'use strict';

  function createNeonKartRushGame(container, options = {}) {
    const KARTS_API = global.NEON_KART_DEFS;
    const TRACKS_API = global.NEON_KART_TRACKS;
    const TRACK_GEN = global.NEON_KART_TRACK_GEN;
    const STORAGE = global.NEON_KART_STORAGE;
    const PHYSICS = global.NEON_KART_PHYSICS;
    const COLLISION = global.NEON_KART_COLLISION;
    const POWERUPS = global.NEON_KART_POWERUPS;
    const AI_API = global.NEON_KART_AI;
    const LAP_MGR = global.NEON_KART_LAP_MANAGER;
    const RACE_MGR = global.NEON_KART_RACE_MGR;
    const PROG = global.NEON_KART_PROGRESSION;
    const EFFECTS = global.NEON_KART_EFFECTS;
    const CONTROLS = global.NEON_KART_CONTROLS;
    const AUDIO = global.NEON_KART_AUDIO;

    const save = STORAGE.loadSave();
    const audio = AUDIO.createAudio(save);
    const effects = EFFECTS.createEffects();

    container.innerHTML = `
      <div class="nkr-header">
        <div class="nkr-brand">NEON KART RUSH</div>
        <div class="nkr-hud">
          <span>POS <strong data-nkr="pos">1/7</strong></span>
          <span>LAP <strong data-nkr="lap">1/3</strong></span>
          <span>SPD <strong data-nkr="spd">0</strong></span>
          <span>NITRO <strong data-nkr="nitro">100%</strong></span>
          <span>ITEM <strong data-nkr="item">--</strong></span>
          <span>TIME <strong data-nkr="time">0.0s</strong></span>
        </div>
        <div class="nkr-actions">
          <button type="button" class="nkr-icon-btn" data-nkr-btn="mute" title="Toggle Sound">${save.settings.muted ? '🔇' : '🔊'}</button>
          <button type="button" class="nkr-icon-btn" data-nkr-btn="pause" title="Pause">⏸</button>
          <button type="button" class="nkr-icon-btn" data-nkr-btn="exit" title="Exit">✕</button>
        </div>
      </div>
      <div class="nkr-stage-wrap">
        <canvas class="nkr-canvas"></canvas>
        <div class="nkr-mobile-controls">
          <div class="nkr-m-group">
            <button type="button" class="nkr-mbtn" data-nkr-ctrl="left">◀</button>
            <button type="button" class="nkr-mbtn" data-nkr-ctrl="right">▶</button>
          </div>
          <div class="nkr-m-group">
            <button type="button" class="nkr-mbtn" data-nkr-ctrl="brake">BRK</button>
            <button type="button" class="nkr-mbtn" data-nkr-ctrl="drift">DRIFT</button>
            <button type="button" class="nkr-mbtn" data-nkr-ctrl="nitro">NITRO</button>
            <button type="button" class="nkr-mbtn accent" data-nkr-ctrl="powerup">ITEM</button>
            <button type="button" class="nkr-mbtn accent" data-nkr-ctrl="accel">GAS</button>
          </div>
        </div>
        <div class="nkr-overlay">
          <div class="nkr-modal"></div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('.nkr-canvas');
    const ctx = canvas.getContext('2d');
    const overlay = container.querySelector('.nkr-overlay');
    const modal = container.querySelector('.nkr-modal');

    const elPos = container.querySelector('[data-nkr="pos"]');
    const elLap = container.querySelector('[data-nkr="lap"]');
    const elSpd = container.querySelector('[data-nkr="spd"]');
    const elNitro = container.querySelector('[data-nkr="nitro"]');
    const elItem = container.querySelector('[data-nkr="item"]');
    const elTime = container.querySelector('[data-nkr="time"]');
    const btnMute = container.querySelector('[data-nkr-btn="mute"]');

    const state = {
      screen: 'MENU', // MENU | GARAGE | TRACKS | PAUSED | RACING | RESULTS
      mode: RACE_MGR.RACE_MODES.find((m) => m.id === (options.mode || 'quick')) || RACE_MGR.RACE_MODES[0],
      difficulty: 'medium',
      track: null,
      racers: [],
      player: null,
      countdown: 0,
      lastCountdownInt: 4,
      elapsedMs: 0,
      lapStartMs: 0,
      bestRaceLapMs: null,
      elimTimer: 18,
      lastPos: 1,
      width: 900,
      height: 560,
      rafId: 0,
      lastTs: 0,
      destroyed: false
    };

    function resize() {
      const r = canvas.parentElement.getBoundingClientRect();
      state.width = Math.max(320, Math.floor(r.width || 900));
      state.height = Math.max(300, Math.floor(r.height || 560));
      canvas.width = state.width;
      canvas.height = state.height;
    }

    function startRace() {
      const theme = TRACKS_API.TRACK_THEMES.find((t) => t.id === save.selectedTrack) || TRACKS_API.TRACK_THEMES[0];
      state.track = TRACK_GEN.buildTrack(theme);
      const wps = state.track.waypoints;
      const startPt = wps[0];
      const nextPt = wps[1];
      const startAng = Math.atan2(nextPt.y - startPt.y, nextPt.x - startPt.x);

      const pChar = KARTS_API.CHARACTERS.find((c) => c.id === save.selectedChar) || KARTS_API.CHARACTERS[0];
      const pKart = KARTS_API.KARTS.find((k) => k.id === save.selectedKart) || KARTS_API.KARTS[0];
      state.player = KARTS_API.createRacer('player', true, pChar, pKart, startPt.x, startPt.y, startAng, save.customColor);
      state.racers = [state.player];

      for (let i = 0; i < state.mode.opponents; i++) {
        const aiChar = KARTS_API.CHARACTERS[(i + 1) % KARTS_API.CHARACTERS.length];
        const aiKart = KARTS_API.KARTS[(i + 1) % KARTS_API.KARTS.length];
        const row = Math.floor((i + 1) / 2);
        const side = (i + 1) % 2 === 0 ? -24 : 24;
        const ax = startPt.x - Math.cos(startAng) * row * 42 - Math.sin(startAng) * side;
        const ay = startPt.y - Math.sin(startAng) * row * 42 + Math.cos(startAng) * side;
        state.racers.push(KARTS_API.createRacer(`ai_${i + 1}`, false, aiChar, aiKart, ax, ay, startAng));
      }

      state.countdown = 2.6;
      state.lastCountdownInt = 4;
      state.elapsedMs = 0;
      state.lapStartMs = 0;
      state.bestRaceLapMs = null;
      state.elimTimer = state.mode.elimInterval || 18;
      state.screen = 'RACING';
      overlay.classList.add('hidden');
    }

    function finishRace(standings) {
      if (state.screen === 'RESULTS') return;
      state.screen = 'RESULTS';
      const pos = Math.max(1, standings.findIndex((r) => r.isPlayer) + 1);
      const rewards = PROG.awardRaceRewards(save, pos, state.track.theme.id, state.bestRaceLapMs);
      STORAGE.persistSave(save);
      audio.victory();
      renderModal(standings, pos, rewards);
      if (options.onRaceComplete) options.onRaceComplete({ position: pos, timeMs: state.elapsedMs, rewards });
      if (options.onProgressChange) options.onProgressChange(save);
      if (options.onScoreChange) options.onScoreChange(save.coins);
      if (options.onGameOver) options.onGameOver({ position: pos, score: save.coins });
    }

    const ctrl = CONTROLS.bindControls(container, {
      usePowerup: () => {
        if (state.screen === 'RACING' && state.player && state.countdown <= 0) {
          POWERUPS.activatePowerup(state.player, state.racers, state.track, effects, audio);
        }
      },
      togglePause: () => {
        if (state.screen === 'RACING') { state.screen = 'PAUSED'; renderModal(); }
        else if (state.screen === 'PAUSED') { state.screen = 'RACING'; overlay.classList.add('hidden'); }
      }
    });

    function update(dt) {
      effects.update(dt);
      if (state.screen !== 'RACING' || !state.track || !state.player) return;

      if (state.countdown > 0) {
        state.countdown -= dt;
        const cInt = Math.ceil(state.countdown);
        if (cInt !== state.lastCountdownInt && cInt >= 0) {
          state.lastCountdownInt = cInt;
          audio.countdown(cInt === 0);
        }
        return;
      }

      state.elapsedMs += dt * 1000;

      // Update mines & item box respawns
      for (const m of state.track.mines) {
        if (m.grace > 0) m.grace = Math.max(0, m.grace - dt);
      }
      for (const box of state.track.itemBoxes) {
        if (box.respawnTimer > 0) box.respawnTimer = Math.max(0, box.respawnTimer - dt);
      }

      // Step racers
      for (const r of state.racers) {
        if (r.eliminated || r.finished) continue;
        const input = r.isPlayer
          ? ctrl.getInput()
          : AI_API.computeAIInput(r, state.track, state.difficulty, state.racers, POWERUPS, effects);

        PHYSICS.stepKartPhysics(r, input, dt, state.track, TRACK_GEN, save.settings.sensitivity);
        if (r.drifting && Math.random() < 0.4) effects.addBurst(r.x, r.y, '#facc15', 2);

        // Item boxes
        for (const box of state.track.itemBoxes) {
          if (box.respawnTimer <= 0 && Math.hypot(r.x - box.x, r.y - box.y) <= box.r + r.radius + (r.magnetTimer > 0 ? 45 : 0)) {
            box.respawnTimer = 6;
            const item = POWERUPS.grantRandomPowerup(r);
            if (r.isPlayer && item) {
              audio.item();
              effects.addPopup(r.x, r.y - 20, `${item.icon} ${item.name}`, item.color);
            }
          }
        }

        const lapRes = LAP_MGR.updateLapProgress(r, state.track, state.mode.laps, state.elapsedMs);
        if (r.isPlayer && lapRes.lapCompleted) {
          const lapDur = state.elapsedMs - state.lapStartMs;
          state.lapStartMs = state.elapsedMs;
          if (!state.bestRaceLapMs || lapDur < state.bestRaceLapMs) state.bestRaceLapMs = lapDur;
          audio.lap();
          if (options.onLapComplete) options.onLapComplete(r.lap, lapDur);
        }
      }

      COLLISION.resolveRacerCollisions(state.racers, state.track, effects, audio);

      // Elimination mode check
      if (state.mode.id === 'elimination') {
        state.elimTimer -= dt;
        if (state.elimTimer <= 0) {
          state.elimTimer = state.mode.elimInterval || 18;
          const active = LAP_MGR.getStandings(state.racers).filter((r) => !r.eliminated);
          if (active.length > 1) {
            const last = active[active.length - 1];
            last.eliminated = true;
            if (last.isPlayer) {
              finishRace(LAP_MGR.getStandings(state.racers));
              return;
            }
          }
        }
      }

      const standings = LAP_MGR.getStandings(state.racers);
      const pos = standings.findIndex((r) => r.isPlayer) + 1;
      if (pos !== state.lastPos) {
        state.lastPos = pos;
        if (options.onPositionChange) options.onPositionChange(pos);
      }

      elPos.textContent = `${pos}/${state.racers.length}`;
      elLap.textContent = `${Math.min(state.player.lap, state.mode.laps)}/${state.mode.laps}`;
      elSpd.textContent = `${Math.round(Math.abs(state.player.speed) * 0.45)}`;
      elNitro.textContent = `${Math.round((state.player.nitro / state.player.maxNitro) * 100)}%`;
      elItem.textContent = state.player.heldPowerup ? `${state.player.heldPowerup.icon}` : '--';
      elTime.textContent = `${(state.elapsedMs / 1000).toFixed(1)}s`;

      if (state.player.finished) {
        finishRace(standings);
      }
    }

    function render() {
      if (!state.track || !state.player) {
        ctx.fillStyle = '#050819';
        ctx.fillRect(0, 0, state.width, state.height);
        return;
      }

      const tr = state.track;
      const th = tr.theme;
      const pl = state.player;
      const camX = Math.max(0, Math.min(tr.width - state.width, pl.x - state.width * 0.5));
      const camY = Math.max(0, Math.min(tr.height - state.height, pl.y - state.height * 0.5));

      ctx.fillStyle = th.bg;
      ctx.fillRect(0, 0, state.width, state.height);

      ctx.save();
      ctx.translate(-camX, -camY);

      // Track ribbon
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      tr.waypoints.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();

      ctx.strokeStyle = th.border;
      ctx.lineWidth = tr.roadHalfWidth * 2 + 12;
      ctx.stroke();

      ctx.strokeStyle = th.road;
      ctx.lineWidth = tr.roadHalfWidth * 2;
      ctx.stroke();

      // Finish line at waypoint 0
      const fp = tr.waypoints[0];
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(fp.x - 8, fp.y - tr.roadHalfWidth, 16, tr.roadHalfWidth * 2);

      // Boost pads, item boxes, obstacles, mines
      for (const pad of tr.boostPads) {
        ctx.fillStyle = 'rgba(0, 243, 255, 0.35)';
        ctx.strokeStyle = '#00f3ff';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(pad.x, pad.y, pad.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      for (const box of tr.itemBoxes) {
        if (box.respawnTimer > 0) continue;
        ctx.fillStyle = '#facc15';
        ctx.fillRect(box.x - 14, box.y - 14, 28, 28);
        ctx.fillStyle = '#050819';
        ctx.font = 'bold 16px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('?', box.x, box.y + 6);
      }
      for (const obs of tr.obstacles) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2); ctx.fill();
      }
      for (const m of tr.mines) {
        ctx.fillStyle = '#ff2a85';
        ctx.beginPath(); ctx.arc(m.x, m.y, 10, 0, Math.PI * 2); ctx.fill();
      }

      // Racers
      for (const r of state.racers) {
        if (r.eliminated) continue;
        ctx.save();
        ctx.translate(r.x, r.y);
        ctx.rotate(r.angle);
        ctx.fillStyle = r.kartColor;
        ctx.shadowBlur = r.boostTimer > 0 ? 18 : 8;
        ctx.shadowColor = r.boostTimer > 0 ? '#facc15' : r.kartColor;
        ctx.fillRect(-16, -11, 32, 22);
        ctx.fillStyle = r.charColor;
        ctx.beginPath(); ctx.arc(-2, 0, 7, 0, Math.PI * 2); ctx.fill();
        if (r.shieldTimer > 0) {
          ctx.strokeStyle = '#00f3ff';
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }

      effects.render(ctx);
      ctx.restore();

      // Countdown banner
      if (state.countdown > 0) {
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 64px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(Math.ceil(state.countdown) > 0 ? String(Math.ceil(state.countdown)) : 'GO!', state.width * 0.5, state.height * 0.42);
      }
    }

    function renderModal(standings, pos, rewards) {
      overlay.classList.remove('hidden');
      const curTrack = TRACKS_API.TRACK_THEMES.find((t) => t.id === save.selectedTrack) || TRACKS_API.TRACK_THEMES[0];
      const curKart = KARTS_API.KARTS.find((k) => k.id === save.selectedKart) || KARTS_API.KARTS[0];

      if (state.screen === 'MENU') {
        modal.innerHTML = `
          <div class="nkr-pill">🪙 ${save.coins} • Wins: ${save.wins} • Kart: ${curKart.name}</div>
          <h1 class="nkr-title">NEON KART RUSH</h1>
          <p class="nkr-sub">Track: <strong>${curTrack.name}</strong> • Difficulty: <strong>${state.difficulty.toUpperCase()}</strong></p>
          <div class="nkr-grid">
            ${RACE_MGR.RACE_MODES.map((m) => `
              <button type="button" class="nkr-card ${state.mode.id === m.id ? 'selected' : ''}" data-nkr-mode="${m.id}">
                <div class="nkr-card-title">${m.name}</div>
                <div class="nkr-card-desc">${m.desc}</div>
              </button>
            `).join('')}
          </div>
          <div class="nkr-btn-row">
            <button type="button" class="nkr-btn primary" data-nkr-act="race">▶ START RACE</button>
            <button type="button" class="nkr-btn" data-nkr-act="garage">Garage (8)</button>
            <button type="button" class="nkr-btn" data-nkr-act="tracks">Tracks (10)</button>
            <button type="button" class="nkr-btn" data-nkr-act="diff">Diff: ${state.difficulty}</button>
          </div>
        `;
      } else if (state.screen === 'GARAGE') {
        modal.innerHTML = `
          <h2 class="nkr-title">GARAGE (🪙 ${save.coins})</h2>
          <div class="nkr-grid">
            ${KARTS_API.KARTS.map((k) => {
              const own = save.unlockedKarts.includes(k.id);
              const sel = save.selectedKart === k.id;
              return `
                <button type="button" class="nkr-card ${sel ? 'selected' : ''}" data-nkr-kart="${k.id}">
                  <div class="nkr-card-title" style="color:${k.color}">${k.name}</div>
                  <div class="nkr-card-desc">SPD ${k.speed} • ${sel ? 'EQUIPPED' : own ? 'OWNED' : `🪙 ${k.cost}`}</div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="nkr-btn-row"><button type="button" class="nkr-btn primary" data-nkr-act="menu">Back</button></div>
        `;
      } else if (state.screen === 'TRACKS') {
        modal.innerHTML = `
          <h2 class="nkr-title">SELECT TRACK (10)</h2>
          <div class="nkr-grid">
            ${TRACKS_API.TRACK_THEMES.map((t) => {
              const own = save.unlockedTracks.includes(t.id);
              const sel = save.selectedTrack === t.id;
              return `
                <button type="button" class="nkr-card ${sel ? 'selected' : ''}" data-nkr-track="${t.id}">
                  <div class="nkr-card-title" style="color:${t.border}">${t.name}</div>
                  <div class="nkr-card-desc">${t.difficulty} • ${sel ? 'SELECTED' : own ? 'UNLOCKED' : `🪙 ${t.cost}`}</div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="nkr-btn-row"><button type="button" class="nkr-btn primary" data-nkr-act="menu">Back</button></div>
        `;
      } else if (state.screen === 'PAUSED') {
        modal.innerHTML = `
          <h2 class="nkr-title">PAUSED</h2>
          <div class="nkr-btn-row">
            <button type="button" class="nkr-btn primary" data-nkr-act="resume">Resume</button>
            <button type="button" class="nkr-btn" data-nkr-act="race">Restart</button>
            <button type="button" class="nkr-btn" data-nkr-act="menu">Menu</button>
          </div>
        `;
      } else if (state.screen === 'RESULTS') {
        modal.innerHTML = `
          <h2 class="nkr-title">${pos === 1 ? '🏆 1ST PLACE!' : `FINISHED #${pos}`}</h2>
          <p class="nkr-sub">Time: ${(state.elapsedMs / 1000).toFixed(2)}s • Earned: +${rewards?.coinsEarned || 0} 🪙</p>
          <div class="nkr-btn-row">
            <button type="button" class="nkr-btn primary" data-nkr-act="race">Race Again</button>
            <button type="button" class="nkr-btn" data-nkr-act="menu">Menu</button>
          </div>
        `;
      }
    }

    function onClick(e) {
      const hBtn = e.target.closest('[data-nkr-btn]')?.getAttribute('data-nkr-btn');
      if (hBtn === 'mute') { save.settings.muted = !save.settings.muted; btnMute.textContent = save.settings.muted ? '🔇' : '🔊'; STORAGE.persistSave(save); return; }
      if (hBtn === 'pause') {
        if (state.screen === 'RACING') { state.screen = 'PAUSED'; renderModal(); }
        else if (state.screen === 'PAUSED') { state.screen = 'RACING'; overlay.classList.add('hidden'); }
        return;
      }
      if (hBtn === 'exit') { if (options.onExit) options.onExit(); return; }

      const mId = e.target.closest('[data-nkr-mode]')?.getAttribute('data-nkr-mode');
      if (mId) {
        const found = RACE_MGR.RACE_MODES.find((m) => m.id === mId);
        if (found) { state.mode = found; audio.click(); renderModal(); }
        return;
      }

      const kId = e.target.closest('[data-nkr-kart]')?.getAttribute('data-nkr-kart');
      if (kId) {
        const k = KARTS_API.KARTS.find((x) => x.id === kId);
        if (k) {
          if (save.unlockedKarts.includes(k.id)) save.selectedKart = k.id;
          else if (save.coins >= k.cost) { save.coins -= k.cost; save.unlockedKarts.push(k.id); save.selectedKart = k.id; }
          STORAGE.persistSave(save);
          audio.click();
          renderModal();
        }
        return;
      }

      const tId = e.target.closest('[data-nkr-track]')?.getAttribute('data-nkr-track');
      if (tId) {
        const t = TRACKS_API.TRACK_THEMES.find((x) => x.id === tId);
        if (t) {
          if (save.unlockedTracks.includes(t.id)) save.selectedTrack = t.id;
          else if (save.coins >= t.cost) { save.coins -= t.cost; save.unlockedTracks.push(t.id); save.selectedTrack = t.id; }
          STORAGE.persistSave(save);
          audio.click();
          renderModal();
        }
        return;
      }

      const act = e.target.closest('[data-nkr-act]')?.getAttribute('data-nkr-act');
      if (!act) return;
      audio.click();
      if (act === 'race') startRace();
      else if (act === 'resume') { state.screen = 'RACING'; overlay.classList.add('hidden'); }
      else if (act === 'menu') { state.screen = 'MENU'; renderModal(); }
      else if (act === 'garage') { state.screen = 'GARAGE'; renderModal(); }
      else if (act === 'tracks') { state.screen = 'TRACKS'; renderModal(); }
      else if (act === 'diff') {
        const order = ['easy', 'medium', 'hard'];
        state.difficulty = order[(order.indexOf(state.difficulty) + 1) % order.length];
        renderModal();
      }
    }

    container.addEventListener('click', onClick);
    global.addEventListener('resize', resize);

    function loop(ts) {
      if (state.destroyed) return;
      if (!state.lastTs) state.lastTs = ts;
      const dt = Math.min(0.05, (ts - state.lastTs) / 1000);
      state.lastTs = ts;
      update(dt);
      render();
      state.rafId = requestAnimationFrame(loop);
    }

    resize();
    renderModal();
    state.rafId = requestAnimationFrame(loop);

    return {
      start: () => startRace(),
      pause: () => { if (state.screen === 'RACING') { state.screen = 'PAUSED'; renderModal(); } },
      resume: () => { if (state.screen === 'PAUSED') { state.screen = 'RACING'; overlay.classList.add('hidden'); } },
      restart: () => startRace(),
      destroy: () => {
        state.destroyed = true;
        cancelAnimationFrame(state.rafId);
        ctrl.unbind();
        container.removeEventListener('click', onClick);
        global.removeEventListener('resize', resize);
        container.innerHTML = '';
      }
    };
  }

  global.createNeonKartRushGame = createNeonKartRushGame;
})(window);
