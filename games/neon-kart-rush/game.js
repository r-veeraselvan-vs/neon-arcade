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
    const RENDERER = global.NEON_KART_RENDERER_25D;

    const save = STORAGE.loadSave();
    const audio = AUDIO.createAudio(save);
    const effects = EFFECTS.createEffects();

    container.innerHTML = `
      <div class="nkr-stage-wrap">
        <canvas class="nkr-canvas"></canvas>

        <div class="nkr-corner nkr-tl" data-nkr-hud>
          <div class="nkr-pos" data-nkr="pos">1st / 7</div>
          <div class="nkr-subhud">LAP <strong data-nkr="lap">1/3</strong> • <strong data-nkr="time">0.0s</strong></div>
        </div>

        <div class="nkr-corner nkr-tr">
          <canvas class="nkr-minimap" width="110" height="84" data-nkr-hud></canvas>
          <div class="nkr-actions">
            <button type="button" class="nkr-icon-btn" data-nkr-btn="mute" title="Sound">${save.settings.muted ? '🔇' : '🔊'}</button>
            <button type="button" class="nkr-icon-btn" data-nkr-btn="pause" title="Pause">⏸</button>
            <button type="button" class="nkr-icon-btn" data-nkr-btn="exit" title="Exit">✕</button>
          </div>
        </div>

        <div class="nkr-corner nkr-bl" data-nkr-hud>
          <div class="nkr-speed"><strong data-nkr="spd">0</strong> <span>KM/H</span></div>
          <div class="nkr-nitro-bar"><div class="nkr-nitro-fill" data-nkr="nitroFill"></div></div>
        </div>

        <div class="nkr-corner nkr-br" data-nkr-hud>
          <button type="button" class="nkr-item-btn" data-nkr-ctrl="powerup" data-nkr="itemBtn">ITEM: --</button>
        </div>

        <div class="nkr-mobile-controls" data-nkr-hud>
          <div class="nkr-m-group">
            <button type="button" class="nkr-mbtn" data-nkr-ctrl="left">◀</button>
            <button type="button" class="nkr-mbtn" data-nkr-ctrl="right">▶</button>
          </div>
          <div class="nkr-m-group">
            <button type="button" class="nkr-mbtn" data-nkr-ctrl="brake">BRK</button>
            <button type="button" class="nkr-mbtn" data-nkr-ctrl="drift">DRIFT</button>
            <button type="button" class="nkr-mbtn" data-nkr-ctrl="nitro">NITRO</button>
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
    const mmCanvas = container.querySelector('.nkr-minimap');
    const mmCtx = mmCanvas.getContext('2d');
    const overlay = container.querySelector('.nkr-overlay');
    const modal = container.querySelector('.nkr-modal');
    const hudNodes = container.querySelectorAll('[data-nkr-hud]');

    const elPos = container.querySelector('[data-nkr="pos"]');
    const elLap = container.querySelector('[data-nkr="lap"]');
    const elTime = container.querySelector('[data-nkr="time"]');
    const elSpd = container.querySelector('[data-nkr="spd"]');
    const elNitroFill = container.querySelector('[data-nkr="nitroFill"]');
    const elItemBtn = container.querySelector('[data-nkr="itemBtn"]');
    const btnMute = container.querySelector('[data-nkr-btn="mute"]');

    const state = {
      screen: 'MENU', // MENU | GARAGE | TRACKS | PAUSED | RACING | RESULTS
      mode: RACE_MGR.RACE_MODES.find((m) => m.id === (options.mode || 'quick')) || RACE_MGR.RACE_MODES[0],
      difficulty: 'medium',
      track: null,
      racers: [],
      player: null,
      bgDemoTrack: TRACK_GEN.buildTrack(TRACKS_API.TRACK_THEMES[0]),
      bgDemoPlayer: null,
      countdown: 0,
      lastCountdownInt: 4,
      elapsedMs: 0,
      lapStartMs: 0,
      bestRaceLapMs: null,
      elimTimer: 18,
      lastPos: 1,
      bannerText: '',
      bannerTimer: 0,
      width: 960,
      height: 580,
      rafId: 0,
      lastTs: 0,
      destroyed: false
    };

    state.bgDemoPlayer = KARTS_API.createRacer('demo', true, KARTS_API.CHARACTERS[0], KARTS_API.KARTS[0], 0, 0);

    function setHudVisible(vis) {
      hudNodes.forEach((n) => { n.style.display = vis ? '' : 'none'; });
    }

    function ordinal(n) {
      if (n === 1) return '1st';
      if (n === 2) return '2nd';
      if (n === 3) return '3rd';
      return `${n}th`;
    }

    function resize() {
      const r = canvas.parentElement.getBoundingClientRect();
      state.width = Math.max(320, Math.floor(r.width || 960));
      state.height = Math.max(300, Math.floor(r.height || 580));
      canvas.width = state.width;
      canvas.height = state.height;
    }

    function startRace() {
      const theme = TRACKS_API.TRACK_THEMES.find((t) => t.id === save.selectedTrack) || TRACKS_API.TRACK_THEMES[0];
      state.track = TRACK_GEN.buildTrack(theme);

      const pChar = KARTS_API.CHARACTERS.find((c) => c.id === save.selectedChar) || KARTS_API.CHARACTERS[0];
      const pKart = KARTS_API.KARTS.find((k) => k.id === save.selectedKart) || KARTS_API.KARTS[0];
      state.player = KARTS_API.createRacer('player', true, pChar, pKart, 400, 0, save.customColor);
      state.racers = [state.player];

      for (let i = 0; i < state.mode.opponents; i++) {
        const aiChar = KARTS_API.CHARACTERS[(i + 1) % KARTS_API.CHARACTERS.length];
        const aiKart = KARTS_API.KARTS[(i + 1) % KARTS_API.KARTS.length];
        const zOff = 700 + i * 260;
        const xOff = (i % 2 === 0 ? -0.42 : 0.42);
        state.racers.push(KARTS_API.createRacer(`ai_${i + 1}`, false, aiChar, aiKart, zOff, xOff));
      }

      state.countdown = 2.6;
      state.lastCountdownInt = 4;
      state.elapsedMs = 0;
      state.lapStartMs = 0;
      state.bestRaceLapMs = null;
      state.elimTimer = state.mode.elimInterval || 18;
      state.bannerText = '';
      state.bannerTimer = 0;
      state.screen = 'RACING';
      overlay.classList.add('hidden');
      setHudVisible(true);
    }

    function finishRace(standings) {
      if (state.screen === 'RESULTS') return;
      state.screen = 'RESULTS';
      const pos = Math.max(1, standings.findIndex((r) => r.isPlayer) + 1);
      const rewards = PROG.awardRaceRewards(save, pos, state.track.theme.id, state.bestRaceLapMs);
      STORAGE.persistSave(save);
      audio.victory();
      setHudVisible(false);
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
        if (state.screen === 'RACING') { state.screen = 'PAUSED'; setHudVisible(false); renderModal(); }
        else if (state.screen === 'PAUSED') { state.screen = 'RACING'; overlay.classList.add('hidden'); setHudVisible(true); }
      }
    });

    function drawMinimap() {
      if (!state.track) return;
      const pts = state.track.minimapPts;
      if (!pts.length) return;
      mmCtx.clearRect(0, 0, mmCanvas.width, mmCanvas.height);

      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of pts) {
        if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
      }
      const pad = 10;
      const sx = (mmCanvas.width - pad * 2) / Math.max(1, maxX - minX);
      const sy = (mmCanvas.height - pad * 2) / Math.max(1, maxY - minY);
      const sc = Math.min(sx, sy);

      mmCtx.strokeStyle = state.track.theme.kerbA;
      mmCtx.lineWidth = 3;
      mmCtx.beginPath();
      pts.forEach((p, i) => {
        const x = pad + (p.x - minX) * sc;
        const y = pad + (p.y - minY) * sc;
        if (i === 0) mmCtx.moveTo(x, y); else mmCtx.lineTo(x, y);
      });
      mmCtx.closePath();
      mmCtx.stroke();

      for (const r of state.racers) {
        if (r.eliminated) continue;
        const idx = Math.floor((((r.z % state.track.trackLength) + state.track.trackLength) % state.track.trackLength) / state.track.trackLength * pts.length) % pts.length;
        const p = pts[idx];
        mmCtx.fillStyle = r.isPlayer ? '#22c55e' : '#ff2a85';
        mmCtx.beginPath();
        mmCtx.arc(pad + (p.x - minX) * sc, pad + (p.y - minY) * sc, r.isPlayer ? 4 : 2.5, 0, Math.PI * 2);
        mmCtx.fill();
      }
    }

    function update(dt) {
      effects.update(dt);
      if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);

      if (state.screen !== 'RACING') {
        // Animate background road in menu/garage/tracks
        state.bgDemoPlayer.z = (state.bgDemoPlayer.z + 5200 * dt) % state.bgDemoTrack.trackLength;
        return;
      }

      if (!state.track || !state.player) return;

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

      for (const seg of state.track.segments) {
        if (seg.itemBox && seg.itemBox.cooldown > 0) {
          seg.itemBox.cooldown = Math.max(0, seg.itemBox.cooldown - dt);
        }
      }

      for (const r of state.racers) {
        if (r.eliminated || r.finished) continue;
        const input = r.isPlayer
          ? ctrl.getInput()
          : AI_API.computeAIInput(r, state.track, TRACK_GEN, state.difficulty, state.racers, POWERUPS, effects);

        PHYSICS.stepKartPhysics(r, input, dt, state.track, TRACK_GEN, save.settings.sensitivity, effects);

        const seg = TRACK_GEN.getSegmentAt(state.track, r.z);
        if (seg.itemBox && seg.itemBox.cooldown <= 0 && Math.abs(r.x - seg.itemBox.x) < 0.28) {
          seg.itemBox.cooldown = 5;
          const item = POWERUPS.grantRandomPowerup(r);
          if (r.isPlayer && item) {
            audio.item();
            state.bannerText = `${item.icon} ${item.name}`;
            state.bannerTimer = 1.4;
          }
        }

        const lapRes = LAP_MGR.updateLapProgress(r, state.track, state.mode.laps, state.elapsedMs);
        if (r.isPlayer && lapRes.lapCompleted) {
          const lapDur = state.elapsedMs - state.lapStartMs;
          state.lapStartMs = state.elapsedMs;
          if (!state.bestRaceLapMs || lapDur < state.bestRaceLapMs) state.bestRaceLapMs = lapDur;
          audio.lap();
          state.bannerText = `LAP ${Math.min(r.lap, state.mode.laps)}/${state.mode.laps}!`;
          state.bannerTimer = 1.8;
          if (options.onLapComplete) options.onLapComplete(r.lap, lapDur);
        }
      }

      COLLISION.resolveRacerCollisions(state.racers, state.track, TRACK_GEN, audio);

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

      elPos.textContent = `${ordinal(pos)} / ${state.racers.length}`;
      elLap.textContent = `${Math.min(state.player.lap, state.mode.laps)}/${state.mode.laps}`;
      elTime.textContent = `${(state.elapsedMs / 1000).toFixed(1)}s`;
      elSpd.textContent = `${Math.round(Math.abs(state.player.speed) * 0.018)}`;
      elNitroFill.style.width = `${Math.round((state.player.nitro / state.player.maxNitro) * 100)}%`;
      elItemBtn.textContent = state.player.heldPowerup ? `${state.player.heldPowerup.icon} ${state.player.heldPowerup.name}` : 'ITEM: --';

      drawMinimap();

      if (state.player.finished) {
        finishRace(standings);
      }
    }

    function render(ts) {
      const timeSec = ts * 0.001;
      if (state.screen === 'RACING' && state.track && state.player) {
        RENDERER.render25D(ctx, state.width, state.height, state.track, state.racers, state.player, KARTS_API, timeSec);
        if (state.countdown > 0) {
          ctx.fillStyle = '#facc15';
          ctx.font = 'bold 72px Orbitron, sans-serif';
          ctx.textAlign = 'center';
          ctx.shadowBlur = 18;
          ctx.shadowColor = '#ff2a85';
          ctx.fillText(Math.ceil(state.countdown) > 0 ? String(Math.ceil(state.countdown)) : 'GO!', state.width * 0.5, state.height * 0.42);
          ctx.shadowBlur = 0;
        } else if (state.bannerTimer > 0 && state.bannerText) {
          ctx.fillStyle = '#00f3ff';
          ctx.font = 'bold 34px Orbitron, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(state.bannerText, state.width * 0.5, state.height * 0.28);
        }
      } else {
        RENDERER.render25D(ctx, state.width, state.height, state.bgDemoTrack, [], state.bgDemoPlayer, KARTS_API, timeSec);
      }
    }

    function renderGaragePreview() {
      const prevCanvas = modal.querySelector('[data-nkr-preview]');
      if (!prevCanvas) return;
      const pCtx = prevCanvas.getContext('2d');
      pCtx.clearRect(0, 0, prevCanvas.width, prevCanvas.height);
      const k = KARTS_API.KARTS.find((x) => x.id === save.selectedKart) || KARTS_API.KARTS[0];
      const c = KARTS_API.CHARACTERS.find((x) => x.id === save.selectedChar) || KARTS_API.CHARACTERS[0];
      KARTS_API.drawKart25D(pCtx, prevCanvas.width * 0.5, prevCanvas.height * 0.68, 1.55, {
        kartColor: save.customColor || k.color,
        trimColor: k.trim,
        charColor: c.color,
        helmetColor: c.helmet,
        boosting: true
      });
    }

    function renderModal(standings, pos, rewards) {
      overlay.classList.remove('hidden');
      const curTrack = TRACKS_API.TRACK_THEMES.find((t) => t.id === save.selectedTrack) || TRACKS_API.TRACK_THEMES[0];
      const curKart = KARTS_API.KARTS.find((k) => k.id === save.selectedKart) || KARTS_API.KARTS[0];
      const curChar = KARTS_API.CHARACTERS.find((c) => c.id === save.selectedChar) || KARTS_API.CHARACTERS[0];

      if (state.screen === 'MENU') {
        modal.innerHTML = `
          <div class="nkr-pill">🪙 ${save.coins} • Wins: ${save.wins} • ${curChar.name} / ${curKart.name}</div>
          <h1 class="nkr-title">NEON KART RUSH</h1>
          <p class="nkr-sub">Circuit: <strong>${curTrack.name}</strong> (${curTrack.difficulty}) • AI: <strong>${state.difficulty.toUpperCase()}</strong></p>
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
          <h2 class="nkr-title">KART GARAGE (🪙 ${save.coins})</h2>
          <canvas class="nkr-preview-canvas" data-nkr-preview width="260" height="110"></canvas>
          <p class="nkr-sub">${curKart.name} • Top Speed: ${Math.round(curKart.speed * 0.018)} KM/H • Drift: ${curKart.drift}x • Driver: ${curChar.name}</p>
          <div class="nkr-swatches">
            ${KARTS_API.PAINT_COLORS.map((col) => `
              <button type="button" class="nkr-swatch ${(save.customColor || curKart.color) === col ? 'selected' : ''}" style="background:${col}" data-nkr-paint="${col}"></button>
            `).join('')}
          </div>
          <div class="nkr-grid">
            ${KARTS_API.KARTS.map((k) => {
              const own = save.unlockedKarts.includes(k.id);
              const sel = save.selectedKart === k.id;
              return `
                <button type="button" class="nkr-card ${sel ? 'selected' : ''}" data-nkr-kart="${k.id}">
                  <div class="nkr-card-title" style="color:${k.color}">${k.name}</div>
                  <div class="nkr-card-desc">${Math.round(k.speed * 0.018)} KM/H • ${sel ? 'EQUIPPED' : own ? 'OWNED' : `🪙 ${k.cost}`}</div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="nkr-btn-row"><button type="button" class="nkr-btn primary" data-nkr-act="menu">Confirm & Back</button></div>
        `;
        renderGaragePreview();
      } else if (state.screen === 'TRACKS') {
        modal.innerHTML = `
          <h2 class="nkr-title">SELECT CIRCUIT (10)</h2>
          <div class="nkr-grid">
            ${TRACKS_API.TRACK_THEMES.map((t) => {
              const own = save.unlockedTracks.includes(t.id);
              const sel = save.selectedTrack === t.id;
              const best = save.bestLapsMs[t.id] ? `${(save.bestLapsMs[t.id] / 1000).toFixed(2)}s` : '--';
              return `
                <button type="button" class="nkr-card ${sel ? 'selected' : ''}" data-nkr-track="${t.id}">
                  <div class="nkr-card-title" style="color:${t.kerbA}">${t.name}</div>
                  <div class="nkr-card-desc">${t.difficulty} • Best: ${best} • ${sel ? 'SELECTED' : own ? 'UNLOCKED' : `🪙 ${t.cost}`}</div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="nkr-btn-row"><button type="button" class="nkr-btn primary" data-nkr-act="menu">Back</button></div>
        `;
      } else if (state.screen === 'PAUSED') {
        modal.innerHTML = `
          <h2 class="nkr-title">RACE PAUSED</h2>
          <div class="nkr-btn-row">
            <button type="button" class="nkr-btn primary" data-nkr-act="resume">Resume</button>
            <button type="button" class="nkr-btn" data-nkr-act="race">Restart</button>
            <button type="button" class="nkr-btn" data-nkr-act="menu">Main Menu</button>
          </div>
        `;
      } else if (state.screen === 'RESULTS') {
        modal.innerHTML = `
          <h2 class="nkr-title">${pos === 1 ? '🏆 1ST PLACE VICTORY!' : `FINISHED ${ordinal(pos)}`}</h2>
          <p class="nkr-sub">Time: ${(state.elapsedMs / 1000).toFixed(2)}s • Best Lap: ${state.bestRaceLapMs ? `${(state.bestRaceLapMs / 1000).toFixed(2)}s` : '--'} • Earned: +${rewards?.coinsEarned || 0} 🪙</p>
          <div class="nkr-btn-row">
            <button type="button" class="nkr-btn primary" data-nkr-act="race">Replay</button>
            <button type="button" class="nkr-btn" data-nkr-act="menu">Main Menu</button>
          </div>
        `;
      }
    }

    function onClick(e) {
      const hBtn = e.target.closest('[data-nkr-btn]')?.getAttribute('data-nkr-btn');
      if (hBtn === 'mute') { save.settings.muted = !save.settings.muted; btnMute.textContent = save.settings.muted ? '🔇' : '🔊'; STORAGE.persistSave(save); return; }
      if (hBtn === 'pause') {
        if (state.screen === 'RACING') { state.screen = 'PAUSED'; setHudVisible(false); renderModal(); }
        else if (state.screen === 'PAUSED') { state.screen = 'RACING'; overlay.classList.add('hidden'); setHudVisible(true); }
        return;
      }
      if (hBtn === 'exit') { if (options.onExit) options.onExit(); return; }

      const mId = e.target.closest('[data-nkr-mode]')?.getAttribute('data-nkr-mode');
      if (mId) {
        const found = RACE_MGR.RACE_MODES.find((m) => m.id === mId);
        if (found) { state.mode = found; audio.click(); renderModal(); }
        return;
      }

      const paint = e.target.closest('[data-nkr-paint]')?.getAttribute('data-nkr-paint');
      if (paint) {
        save.customColor = paint;
        STORAGE.persistSave(save);
        audio.click();
        renderModal();
        return;
      }

      const kId = e.target.closest('[data-nkr-kart]')?.getAttribute('data-nkr-kart');
      if (kId) {
        const k = KARTS_API.KARTS.find((x) => x.id === kId);
        if (k) {
          if (save.unlockedKarts.includes(k.id)) save.selectedKart = k.id;
          else if (save.coins >= k.cost) { save.coins -= k.cost; save.unlockedKarts.push(k.id); save.selectedKart = k.id; }
          save.customColor = '';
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
      else if (act === 'resume') { state.screen = 'RACING'; overlay.classList.add('hidden'); setHudVisible(true); }
      else if (act === 'menu') { state.screen = 'MENU'; setHudVisible(false); renderModal(); }
      else if (act === 'garage') { state.screen = 'GARAGE'; setHudVisible(false); renderModal(); }
      else if (act === 'tracks') { state.screen = 'TRACKS'; setHudVisible(false); renderModal(); }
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
      render(ts);
      state.rafId = requestAnimationFrame(loop);
    }

    resize();
    setHudVisible(false);
    renderModal();
    state.rafId = requestAnimationFrame(loop);

    return {
      start: () => startRace(),
      pause: () => { if (state.screen === 'RACING') { state.screen = 'PAUSED'; setHudVisible(false); renderModal(); } },
      resume: () => { if (state.screen === 'PAUSED') { state.screen = 'RACING'; overlay.classList.add('hidden'); setHudVisible(true); } },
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
