(function (global) {
  'use strict';

  function createNeonKingdomsGame(container, options = {}) {
    const BLD = global.NEON_KINGDOMS_BUILDINGS;
    const PLACE = global.NEON_KINGDOMS_PLACEMENT;
    const RES = global.NEON_KINGDOMS_RESOURCES;
    const STORE = global.NEON_KINGDOMS_STORAGE;
    const TROOPS = global.NEON_KINGDOMS_TROOPS;
    const TRAIN = global.NEON_KINGDOMS_TRAINING;
    const HEROES = global.NEON_KINGDOMS_HEROES;
    const RESEARCH = global.NEON_KINGDOMS_RESEARCH;
    const MISSIONS = global.NEON_KINGDOMS_MISSIONS;
    const PROG = global.NEON_KINGDOMS_PROGRESSION;
    const ENEMY_AI = global.NEON_KINGDOMS_ENEMY_AI;
    const BATTLES = global.NEON_KINGDOMS_BATTLES;
    const KINGDOM = global.NEON_KINGDOMS_KINGDOM;
    const EFFECTS = global.NEON_KINGDOMS_EFFECTS;
    const CONTROLS = global.NEON_KINGDOMS_CONTROLS;
    const AUDIO = global.NEON_KINGDOMS_AUDIO;

    let save = STORE.loadSave();
    const audio = AUDIO.createAudio(save);
    const effects = EFFECTS.createEffects();
    const ENEMY_BASES = ENEMY_AI.buildEnemyBases();

    const CELL = 36;
    const CANVAS_SZ = PLACE.GRID_SIZE * CELL; // 576

    container.innerHTML = `
      <div class="nk-header">
        <div class="nk-brand">NEON KINGDOMS</div>
        <div class="nk-hud">
          <span>LVL <strong data-nk="klvl">${save.kingdomLevel}</strong></span>
          <span>🪙 <strong data-nk="gold">${save.resources.gold}</strong></span>
          <span>💎 <strong data-nk="crystal">${save.resources.crystal}</strong></span>
          <span>🔬 <strong data-nk="rp">${save.resources.research}</strong></span>
          <span>⚔ <strong data-nk="army">0</strong></span>
        </div>
        <div class="nk-actions">
          <button type="button" class="nk-icon-btn" data-nk-btn="collect" title="Collect Resources">⚡ Collect</button>
          <button type="button" class="nk-icon-btn" data-nk-btn="mute" title="Toggle Sound">${save.settings.muted ? '🔇' : '🔊'}</button>
          <button type="button" class="nk-icon-btn" data-nk-btn="exit" title="Exit">✕</button>
        </div>
      </div>
      <div class="nk-nav">
        <button type="button" class="nk-tab active" data-nk-tab="HOME">🏰 Kingdom</button>
        <button type="button" class="nk-tab" data-nk-tab="BUILD">🏗 Build (15)</button>
        <button type="button" class="nk-tab" data-nk-tab="ARMY">⚔ Troops (8)</button>
        <button type="button" class="nk-tab" data-nk-tab="RESEARCH">🔬 Research</button>
        <button type="button" class="nk-tab" data-nk-tab="ATTACK">🎯 Attack (20)</button>
        <button type="button" class="nk-tab" data-nk-tab="MISSIONS">🏆 Missions</button>
      </div>
      <div class="nk-body">
        <div class="nk-canvas-wrap">
          <canvas class="nk-canvas" width="${CANVAS_SZ}" height="${CANVAS_SZ}"></canvas>
        </div>
        <aside class="nk-panel" data-nk-panel></aside>
      </div>
    `;

    const canvas = container.querySelector('.nk-canvas');
    const ctx = canvas.getContext('2d');
    const panel = container.querySelector('[data-nk-panel]');
    const elKlvl = container.querySelector('[data-nk="klvl"]');
    const elGold = container.querySelector('[data-nk="gold"]');
    const elCrystal = container.querySelector('[data-nk="crystal"]');
    const elRp = container.querySelector('[data-nk="rp"]');
    const elArmy = container.querySelector('[data-nk="army"]');
    const btnMute = container.querySelector('[data-nk-btn="mute"]');

    const state = {
      tab: 'HOME', // HOME | BUILD | ARMY | RESEARCH | ATTACK | BATTLE | MISSIONS
      paused: false,
      selectedUid: null,
      placingTypeId: null,
      movingUid: null,
      battle: null,
      deploySelection: 'infantry', // troopId or 'hero'
      battleUnitsLeft: {},
      statusMsg: 'Tap a building to inspect or upgrade, or switch tabs to Build & Attack!',
      zoom: 1,
      rafId: 0,
      lastTs: 0,
      destroyed: false
    };

    function updateHud() {
      RES.tickProduction(save, BLD, Date.now());
      elKlvl.textContent = save.kingdomLevel;
      elGold.textContent = save.resources.gold;
      elCrystal.textContent = save.resources.crystal;
      elRp.textContent = save.resources.research;
      elArmy.textContent = `${TRAIN.getUsedArmySpace(save.army, TROOPS)}/${TRAIN.getArmyCapacity(save.buildings, BLD)}`;
    }

    function setTab(tabName) {
      state.tab = tabName;
      state.placingTypeId = null;
      state.movingUid = null;
      container.querySelectorAll('[data-nk-tab]').forEach((el) => {
        el.classList.toggle('active', el.getAttribute('data-nk-tab') === tabName);
      });
      renderPanel();
    }

    function startBattle(baseId) {
      const base = ENEMY_BASES.find((b) => b.id === baseId) || ENEMY_BASES[0];
      state.battle = BATTLES.createBattle(base, BLD, CELL);
      state.battleUnitsLeft = { ...save.army };
      state.deploySelection = 'infantry';
      state.tab = 'BATTLE';
      state.statusMsg = `Attacking ${base.name}! Click/tap the green outer edge to deploy troops.`;
      renderPanel();
    }

    function finishBattle() {
      const b = state.battle;
      if (!b) return;
      save.stats.battlesPlayed += 1;
      if (b.victory) {
        save.stats.battlesWon += 1;
        if (!save.campaignCleared.includes(b.baseCfg.id)) {
          save.campaignCleared.push(b.baseCfg.id);
        }
        const caps = RES.getStorageCaps(save.buildings, BLD, save.research);
        save.resources.gold = Math.min(caps.goldCap, save.resources.gold + b.baseCfg.rewardGold);
        save.resources.crystal = Math.min(caps.crystalCap, save.resources.crystal + b.baseCfg.rewardCrystal);
        save.resources.research += b.baseCfg.rewardResearch;
        const leveled = PROG.addXp(save, 120 + b.stars * 40);
        if (leveled && options.onKingdomLevelChange) options.onKingdomLevelChange(save.kingdomLevel);
        audio.victory();
      } else {
        audio.defeat();
      }
      PROG.checkAchievements(save);
      STORE.persistSave(save);
      if (options.onBattleComplete) {
        options.onBattleComplete({ baseId: b.baseCfg.id, victory: b.victory, stars: b.stars, destructionPct: b.destructionPct });
      }
      if (options.onProgressChange) options.onProgressChange(save);
      if (options.onScoreChange) options.onScoreChange(save.xp);
      renderPanel();
    }

    function renderPanel() {
      updateHud();

      if (state.tab === 'HOME') {
        const sel = save.buildings.find((b) => b.uid === state.selectedUid);
        const selDef = sel ? BLD.getBuildingDef(sel.typeId) : null;
        const upg = sel ? BLD.getUpgradeCost(selDef, sel.level + 1) : null;
        const now = Date.now();
        const buildingRem = sel && sel.finishAtMs > now ? Math.ceil((sel.finishAtMs - now) / 1000) : 0;

        panel.innerHTML = `
          <h3 class="nk-panel-title">KINGDOM HOME</h3>
          <p class="nk-msg">${state.statusMsg}</p>
          ${sel ? `
            <div class="nk-card">
              <div class="nk-card-title" style="color:${selDef.color}">${selDef.name} (Lvl ${sel.level}/${selDef.maxLevel})</div>
              <div class="nk-card-desc">${selDef.desc}</div>
              <div class="nk-card-desc">Pos: (${sel.gx}, ${sel.gy}) ${buildingRem > 0 ? `• Building: ${buildingRem}s` : ''}</div>
              <div class="nk-btn-row">
                ${sel.level < selDef.maxLevel ? `<button type="button" class="nk-btn primary" data-nk-act="upgrade">Upgrade (${upg.gold}🪙 ${upg.crystal}💎)</button>` : ''}
                <button type="button" class="nk-btn" data-nk-act="move">Move</button>
              </div>
            </div>
          ` : '<p class="nk-card-desc">Click any building on the grid to inspect, move, or upgrade it.</p>'}
          <div class="nk-btn-row" style="margin-top:12px">
            <button type="button" class="nk-btn primary" data-nk-tab="ATTACK">⚔ Go to Battle</button>
          </div>
        `;
      } else if (state.tab === 'BUILD') {
        panel.innerHTML = `
          <h3 class="nk-panel-title">BUILD (15 TYPES)</h3>
          <p class="nk-msg">${state.placingTypeId ? `Tap an open grid tile to place ${BLD.getBuildingDef(state.placingTypeId).name}` : 'Select a building, then tap the grid.'}</p>
          <div class="nk-list">
            ${BLD.BUILDING_TYPES.map((b) => `
              <button type="button" class="nk-item ${state.placingTypeId === b.id ? 'selected' : ''}" data-nk-place="${b.id}">
                <strong style="color:${b.color}">${b.name}</strong>
                <span>${b.goldCost}🪙 ${b.crystalCost}💎 • ${b.size}×${b.size}</span>
              </button>
            `).join('')}
          </div>
        `;
      } else if (state.tab === 'ARMY') {
        const hero = HEROES.getHeroDef(save.selectedHero);
        panel.innerHTML = `
          <h3 class="nk-panel-title">TROOPS & HEROES</h3>
          <div class="nk-card" style="margin-bottom:10px">
            <div class="nk-card-title">Active Hero: ${hero.name} (Lvl ${save.heroes[hero.id]?.level || 1})</div>
            <div class="nk-btn-row">
              ${HEROES.HEROES.map((h) => `
                <button type="button" class="nk-btn ${save.selectedHero === h.id ? 'primary' : ''}" data-nk-hero="${h.id}">${h.name.split(' ')[1]}</button>
              `).join('')}
            </div>
          </div>
          <div class="nk-list">
            ${TROOPS.TROOP_TYPES.map((t) => `
              <button type="button" class="nk-item" data-nk-train="${t.id}">
                <strong style="color:${t.color}">${t.name} (x${save.army[t.id] || 0})</strong>
                <span>Train: ${t.costGold}🪙 ${t.costCrystal}💎</span>
              </button>
            `).join('')}
          </div>
        `;
      } else if (state.tab === 'RESEARCH') {
        panel.innerHTML = `
          <h3 class="nk-panel-title">RESEARCH LAB (🔬 ${save.resources.research})</h3>
          <p class="nk-msg">${state.statusMsg}</p>
          <div class="nk-list">
            ${RESEARCH.RESEARCH_ITEMS.map((r) => {
              const lvl = save.research[r.id] || 0;
              const cost = RESEARCH.getCost(r, lvl);
              return `
                <button type="button" class="nk-item" data-nk-res="${r.id}">
                  <strong>${r.name} (${lvl}/${r.max})</strong>
                  <span>${lvl >= r.max ? 'MAX' : `${cost} 🔬`} • ${r.desc}</span>
                </button>
              `;
            }).join('')}
          </div>
        `;
      } else if (state.tab === 'ATTACK') {
        panel.innerHTML = `
          <h3 class="nk-panel-title">ENEMY KINGDOMS (20)</h3>
          <div class="nk-list">
            ${ENEMY_BASES.map((b) => {
              const cleared = save.campaignCleared.includes(b.id);
              return `
                <button type="button" class="nk-item" data-nk-attack="${b.id}">
                  <strong>${cleared ? '★ ' : ''}${b.name}</strong>
                  <span>Reward: ${b.rewardGold}🪙 ${b.rewardCrystal}💎 ${b.rewardResearch}🔬</span>
                </button>
              `;
            }).join('')}
          </div>
        `;
      } else if (state.tab === 'BATTLE' && state.battle) {
        const bt = state.battle;
        panel.innerHTML = `
          <h3 class="nk-panel-title">BATTLE: ${bt.baseCfg.name}</h3>
          <p class="nk-msg">Destruction: <strong>${bt.destructionPct}%</strong> • Stars: <strong>${'★'.repeat(bt.stars)}${'☆'.repeat(3 - bt.stars)}</strong> • Time: <strong>${Math.ceil(bt.timeLeft)}s</strong></p>
          ${bt.finished ? `
            <div class="nk-card">
              <div class="nk-card-title">${bt.victory ? 'VICTORY!' : 'DEFEAT'}</div>
              <div class="nk-card-desc">${bt.victory ? `+${bt.baseCfg.rewardGold}🪙 +${bt.baseCfg.rewardCrystal}💎 +${bt.baseCfg.rewardResearch}🔬` : 'Train more troops and try again!'}</div>
              <div class="nk-btn-row">
                <button type="button" class="nk-btn primary" data-nk-tab="HOME">Return Home</button>
              </div>
            </div>
          ` : `
            <p class="nk-card-desc">Select unit below, then click the arena edge to deploy:</p>
            <div class="nk-list">
              <button type="button" class="nk-item ${state.deploySelection === 'hero' ? 'selected' : ''}" data-nk-dep="hero" ${bt.heroDeployed ? 'disabled' : ''}>
                <strong>Hero: ${HEROES.getHeroDef(save.selectedHero).name}</strong>
                <span>${bt.heroDeployed ? 'DEPLOYED' : 'Ready'}</span>
              </button>
              ${TROOPS.TROOP_TYPES.map((t) => {
                const cnt = state.battleUnitsLeft[t.id] || 0;
                return `
                  <button type="button" class="nk-item ${state.deploySelection === t.id ? 'selected' : ''}" data-nk-dep="${t.id}" ${cnt <= 0 ? 'disabled' : ''}>
                    <strong style="color:${t.color}">${t.name}</strong>
                    <span>Left: ${cnt}</span>
                  </button>
                `;
              }).join('')}
            </div>
            <div class="nk-btn-row" style="margin-top:8px">
              <button type="button" class="nk-btn" data-nk-act="end_battle">End Battle</button>
            </div>
          `}
        `;
      } else if (state.tab === 'MISSIONS') {
        panel.innerHTML = `
          <h3 class="nk-panel-title">MISSIONS & STATS</h3>
          <p class="nk-card-desc">Wins: ${save.stats.battlesWon} • Conquered: ${save.campaignCleared.length}/20 • Built: ${save.stats.buildingsBuilt}</p>
          <div class="nk-list">
            ${MISSIONS.MISSIONS.map((m) => {
              const cur = Math.min(m.target, m.getVal(save));
              return `
                <div class="nk-item">
                  <strong>${m.name} (${cur}/${m.target})</strong>
                  <span>${m.desc}</span>
                </div>
              `;
            }).join('')}
          </div>
          <div class="nk-btn-row" style="margin-top:10px">
            <button type="button" class="nk-btn" data-nk-act="reset_save">Reset Progress</button>
          </div>
        `;
      }
    }

    function onCanvasTap(cx, cy) {
      const { gx, gy } = PLACE.snapToGrid(cx, cy, CELL);

      if (state.tab === 'BATTLE' && state.battle && !state.battle.finished) {
        if (state.deploySelection === 'hero') {
          const heroDef = HEROES.getHeroDef(save.selectedHero);
          if (BATTLES.deployHero(state.battle, heroDef, save.heroes[heroDef.id]?.level || 1, cx, cy, save.research, HEROES)) {
            audio.deploy();
            renderPanel();
          }
        } else {
          const tId = state.deploySelection;
          if ((state.battleUnitsLeft[tId] || 0) > 0) {
            state.battleUnitsLeft[tId] -= 1;
            if (save.army[tId] > 0) save.army[tId] -= 1;
            BATTLES.deployTroop(state.battle, TROOPS.getTroopDef(tId), cx, cy, save.research);
            audio.deploy();
            renderPanel();
          }
        }
        return;
      }

      if (state.tab === 'BUILD' && state.placingTypeId) {
        const res = KINGDOM.constructBuilding(save, state.placingTypeId, gx, gy, BLD, PLACE, RES);
        state.statusMsg = res.ok ? 'Construction started!' : res.reason;
        if (res.ok) {
          audio.build();
          effects.addBurst(cx, cy, '#00f3ff', 14);
          PROG.addXp(save, 40);
          PROG.checkAchievements(save);
          STORE.persistSave(save);
          state.placingTypeId = null;
        }
        renderPanel();
        return;
      }

      if (state.movingUid) {
        const b = save.buildings.find((x) => x.uid === state.movingUid);
        if (b && PLACE.canPlace(save.buildings, BLD, b.typeId, gx, gy, b.uid)) {
          b.gx = gx;
          b.gy = gy;
          state.movingUid = null;
          state.statusMsg = 'Building moved!';
          STORE.persistSave(save);
        } else {
          state.statusMsg = 'Cannot move there!';
        }
        renderPanel();
        return;
      }

      // Select building
      const found = save.buildings.find((b) => {
        const def = BLD.getBuildingDef(b.typeId);
        return gx >= b.gx && gx < b.gx + def.size && gy >= b.gy && gy < b.gy + def.size;
      });
      state.selectedUid = found ? found.uid : null;
      if (state.tab !== 'HOME') setTab('HOME');
      else renderPanel();
    }

    const unbindControls = CONTROLS.bindControls(canvas, {
      onCanvasTap,
      onZoom: (dz) => { state.zoom = Math.max(0.75, Math.min(1.4, state.zoom + dz)); },
      onEscape: () => { state.placingTypeId = null; state.movingUid = null; renderPanel(); }
    });

    function renderGrid(buildings, isBattle) {
      ctx.fillStyle = '#060a1e';
      ctx.fillRect(0, 0, CANVAS_SZ, CANVAS_SZ);

      ctx.strokeStyle = isBattle ? 'rgba(255, 42, 133, 0.14)' : 'rgba(0, 243, 255, 0.1)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= PLACE.GRID_SIZE; i++) {
        ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, CANVAS_SZ); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * CELL); ctx.lineTo(CANVAS_SZ, i * CELL); ctx.stroke();
      }

      const now = Date.now();
      for (const b of buildings) {
        if (isBattle && !b.alive) continue;
        const def = BLD.getBuildingDef(b.typeId);
        const sz = (def.size || 2) * CELL;
        const x = b.gx * CELL + 2;
        const y = b.gy * CELL + 2;
        const w = sz - 4;
        const buildingNow = !isBattle && b.finishAtMs && b.finishAtMs > now;

        ctx.save();
        ctx.fillStyle = buildingNow ? '#1e293b' : '#0f1b42';
        ctx.strokeStyle = state.selectedUid === b.uid && !isBattle ? '#ffffff' : def.color;
        ctx.lineWidth = state.selectedUid === b.uid && !isBattle ? 3 : 2;
        ctx.fillRect(x, y, w, w);
        ctx.strokeRect(x, y, w, w);

        ctx.fillStyle = def.color;
        ctx.font = 'bold 10px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(def.name.split(' ')[0], x + w * 0.5, y + w * 0.52);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(`L${b.level}`, x + w * 0.5, y + w * 0.78);

        if (isBattle) {
          ctx.fillStyle = 'rgba(0,0,0,0.6)';
          ctx.fillRect(x, y - 6, w, 4);
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(x, y - 6, w * Math.max(0, b.hp / b.maxHp), 4);
        }
        ctx.restore();
      }

      if (isBattle && state.battle) {
        for (const u of state.battle.units) {
          if (!u.alive) continue;
          ctx.fillStyle = u.color;
          ctx.beginPath();
          ctx.arc(u.x, u.y, u.isHero ? 10 : 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
      effects.render(ctx);
    }

    function update(dt) {
      effects.update(dt);
      if (state.paused) return;

      if (state.tab === 'BATTLE' && state.battle && !state.battle.finished) {
        BATTLES.stepBattle(state.battle, dt, ENEMY_AI, effects, audio);
        if (state.battle.finished) {
          finishBattle();
        } else {
          // Light HUD refresh for battle timer/destruction
          const msgEl = panel.querySelector('.nk-msg');
          if (msgEl) {
            msgEl.innerHTML = `Destruction: <strong>${state.battle.destructionPct}%</strong> • Stars: <strong>${'★'.repeat(state.battle.stars)}${'☆'.repeat(3 - state.battle.stars)}</strong> • Time: <strong>${Math.ceil(state.battle.timeLeft)}s</strong>`;
          }
        }
      }
    }

    function onClick(e) {
      const tab = e.target.closest('[data-nk-tab]')?.getAttribute('data-nk-tab');
      if (tab) { audio.click(); setTab(tab); return; }

      const hBtn = e.target.closest('[data-nk-btn]')?.getAttribute('data-nk-btn');
      if (hBtn === 'collect') {
        const res = RES.tickProduction(save, BLD, Date.now());
        audio.collect();
        effects.addPopup(CANVAS_SZ * 0.5, CANVAS_SZ * 0.5, `+${res.goldAdded}🪙 +${res.crystalAdded}💎`, '#facc15');
        STORE.persistSave(save);
        updateHud();
        return;
      }
      if (hBtn === 'mute') {
        save.settings.muted = !save.settings.muted;
        btnMute.textContent = save.settings.muted ? '🔇' : '🔊';
        STORE.persistSave(save);
        return;
      }
      if (hBtn === 'exit') {
        STORE.persistSave(save);
        if (options.onExit) options.onExit();
        return;
      }

      const placeId = e.target.closest('[data-nk-place]')?.getAttribute('data-nk-place');
      if (placeId) { state.placingTypeId = placeId; audio.click(); renderPanel(); return; }

      const trainId = e.target.closest('[data-nk-train]')?.getAttribute('data-nk-train');
      if (trainId) {
        const res = TRAIN.trainTroop(save, trainId, TROOPS, BLD, RES);
        state.statusMsg = res.ok ? 'Troop trained!' : res.reason;
        if (res.ok) { audio.build(); STORE.persistSave(save); }
        renderPanel();
        return;
      }

      const heroId = e.target.closest('[data-nk-hero]')?.getAttribute('data-nk-hero');
      if (heroId) { save.selectedHero = heroId; STORE.persistSave(save); audio.click(); renderPanel(); return; }

      const resId = e.target.closest('[data-nk-res]')?.getAttribute('data-nk-res');
      if (resId) {
        const r = RESEARCH.upgradeResearch(save, resId);
        state.statusMsg = r.ok ? `Researched to Level ${r.level}!` : r.reason;
        if (r.ok) { audio.collect(); STORE.persistSave(save); }
        renderPanel();
        return;
      }

      const atkId = e.target.closest('[data-nk-attack]')?.getAttribute('data-nk-attack');
      if (atkId) { audio.click(); startBattle(Number(atkId)); return; }

      const depId = e.target.closest('[data-nk-dep]')?.getAttribute('data-nk-dep');
      if (depId) { state.deploySelection = depId; audio.click(); renderPanel(); return; }

      const act = e.target.closest('[data-nk-act]')?.getAttribute('data-nk-act');
      if (!act) return;
      if (act === 'upgrade' && state.selectedUid) {
        const r = KINGDOM.upgradeBuilding(save, state.selectedUid, BLD, RES);
        state.statusMsg = r.ok ? `Upgraded to Level ${r.level}!` : r.reason;
        if (r.ok) {
          audio.build();
          STORE.persistSave(save);
          if (options.onBuildingUpgrade) options.onBuildingUpgrade(state.selectedUid, r.level);
        }
        renderPanel();
      } else if (act === 'move' && state.selectedUid) {
        state.movingUid = state.selectedUid;
        state.statusMsg = 'Tap an open tile on the grid to move the building.';
        renderPanel();
      } else if (act === 'end_battle' && state.battle) {
        state.battle.finished = true;
        state.battle.victory = state.battle.stars > 0;
        finishBattle();
      } else if (act === 'reset_save') {
        if (global.confirm ? global.confirm('Reset all Neon Kingdoms progress?') : true) {
          save = STORE.resetSave();
          setTab('HOME');
        }
      }
    }

    container.addEventListener('click', onClick);

    function loop(ts) {
      if (state.destroyed) return;
      if (!state.lastTs) state.lastTs = ts;
      const dt = Math.min(0.05, (ts - state.lastTs) / 1000);
      state.lastTs = ts;
      update(dt);
      renderGrid(state.tab === 'BATTLE' && state.battle ? state.battle.buildings : save.buildings, state.tab === 'BATTLE');
      state.rafId = requestAnimationFrame(loop);
    }

    renderPanel();
    state.rafId = requestAnimationFrame(loop);

    return {
      start: () => { state.paused = false; setTab('HOME'); },
      pause: () => { state.paused = true; },
      resume: () => { state.paused = false; },
      restart: () => { setTab('HOME'); },
      destroy: () => {
        state.destroyed = true;
        cancelAnimationFrame(state.rafId);
        STORE.persistSave(save);
        unbindControls();
        container.removeEventListener('click', onClick);
        container.innerHTML = '';
      }
    };
  }

  global.createNeonKingdomsGame = createNeonKingdomsGame;
})(window);
