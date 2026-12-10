(function (global) {
  'use strict';

  function createNeonWildArenaGame(container, options = {}) {
    const HEROES_API = global.NEON_WILD_HEROES;
    const WEAPONS_API = global.NEON_WILD_WEAPONS;
    const MAPS_API = global.NEON_WILD_ARENA_MAPS;
    const COLLISION = global.NEON_WILD_COLLISION;
    const SAFEZONE = global.NEON_WILD_SAFEZONE;
    const LOOT = global.NEON_WILD_LOOT;
    const PROJ = global.NEON_WILD_PROJECTILES;
    const PLAYER_API = global.NEON_WILD_PLAYER;
    const ENEMIES_API = global.NEON_WILD_ENEMIES;
    const AI_API = global.NEON_WILD_AI;
    const PROG = global.NEON_WILD_PROGRESSION;
    const STORAGE = global.NEON_WILD_STORAGE;
    const EFFECTS = global.NEON_WILD_EFFECTS;
    const CONTROLS = global.NEON_WILD_CONTROLS;
    const AUDIO = global.NEON_WILD_AUDIO;

    const save = STORAGE.loadSave();
    const audio = AUDIO.createAudio(save);
    const effects = EFFECTS.createEffects();

    container.innerHTML = `
      <div class="nwa-header">
        <div class="nwa-brand">NEON WILD ARENA</div>
        <div class="nwa-hud">
          <span>ALIVE <strong data-nwa="alive">20</strong></span>
          <span>KILLS <strong data-nwa="kills">0</strong></span>
          <span>HP <strong data-nwa="hp">110</strong></span>
          <span>SHD <strong data-nwa="shield">0</strong></span>
          <span>WPN <strong data-nwa="weapon">Energy Blaster</strong></span>
          <span>ZONE <strong data-nwa="zone">P1</strong></span>
        </div>
        <div class="nwa-actions">
          <button type="button" class="nwa-icon-btn" data-nwa-btn="mute" title="Toggle Sound">${save.settings.muted ? '🔇' : '🔊'}</button>
          <button type="button" class="nwa-icon-btn" data-nwa-btn="pause" title="Pause">⏸</button>
          <button type="button" class="nwa-icon-btn" data-nwa-btn="exit" title="Exit">✕</button>
        </div>
      </div>
      <div class="nwa-stage-wrap">
        <canvas class="nwa-canvas"></canvas>
        <div class="nwa-mobile-hud">
          <div class="nwa-joy" data-nwa-joy>MOVE</div>
          <div class="nwa-m-btns">
            <button type="button" class="nwa-mbtn" data-nwa-act="pickup">LOOT</button>
            <button type="button" class="nwa-mbtn accent" data-nwa-act="ability">ABILITY</button>
          </div>
        </div>
        <div class="nwa-overlay">
          <div class="nwa-modal"></div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('.nwa-canvas');
    const ctx = canvas.getContext('2d');
    const overlay = container.querySelector('.nwa-overlay');
    const modal = container.querySelector('.nwa-modal');

    const elAlive = container.querySelector('[data-nwa="alive"]');
    const elKills = container.querySelector('[data-nwa="kills"]');
    const elHp = container.querySelector('[data-nwa="hp"]');
    const elShield = container.querySelector('[data-nwa="shield"]');
    const elWeapon = container.querySelector('[data-nwa="weapon"]');
    const elZone = container.querySelector('[data-nwa="zone"]');
    const btnMute = container.querySelector('[data-nwa-btn="mute"]');

    const state = {
      screen: 'LOBBY', // LOBBY | PLAYING | PAUSED | VICTORY | DEFEAT | HEROES | ACHIEVEMENTS
      mode: PROG.GAME_MODES.find((m) => m.id === (options.mode || 'royale')) || PROG.GAME_MODES[0],
      map: MAPS_API.MAPS.find((m) => m.id === save.selectedMap) || MAPS_API.MAPS[0],
      player: null,
      enemies: [],
      actors: [],
      loot: [],
      projectiles: [],
      zone: null,
      score: 0,
      timeLeft: 0,
      aimScreen: { x: 450, y: 280 },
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

    function updateHud() {
      if (!state.player) return;
      const aliveCount = state.actors.filter((a) => a.alive).length;
      elAlive.textContent = aliveCount;
      elKills.textContent = state.player.kills;
      elHp.textContent = Math.max(0, Math.ceil(state.player.hp));
      elShield.textContent = Math.max(0, Math.ceil(state.player.shield));
      elWeapon.textContent = WEAPONS_API.getWeapon(state.player.weaponId).name;
      elZone.textContent = state.mode.timeLimit > 0
        ? `${Math.ceil(Math.max(0, state.timeLeft))}s`
        : state.zone?.shrinking ? 'SHRINK!' : `P${state.zone?.phase || 1}`;
    }

    function startMatch() {
      const hero = HEROES_API.HEROES.find((h) => h.id === save.selectedHero) || HEROES_API.HEROES[0];
      state.map = MAPS_API.MAPS.find((m) => m.id === save.selectedMap) || MAPS_API.MAPS[0];
      state.player = PLAYER_API.createPlayer(hero, state.map);
      state.enemies = ENEMIES_API.spawnEnemies(state.mode.enemies, HEROES_API, state.map, COLLISION);
      state.actors = [state.player, ...state.enemies];
      state.loot = LOOT.spawnInitialLoot(state.map, WEAPONS_API, COLLISION, 28);
      state.projectiles = [];
      state.zone = SAFEZONE.createSafeZone(state.map.size);
      if (state.mode.id === 'practice') state.zone.shrinkSpeed = 14;
      else if (state.mode.id === 'survival') state.zone.shrinkSpeed = 40;
      state.score = 0;
      state.timeLeft = state.mode.timeLimit || 0;
      state.screen = 'PLAYING';
      overlay.classList.add('hidden');
      updateHud();
      if (options.onScoreChange) options.onScoreChange(0);
    }

    function applyDamage(attacker, victim, dmg) {
      if (!victim.alive) return;
      let rem = dmg;
      if (victim.shield > 0) {
        const absorbed = Math.min(victim.shield, rem);
        victim.shield -= absorbed;
        rem -= absorbed;
      }
      victim.hp -= rem;
      effects.addBurst(victim.x, victim.y, '#ff2a85', 6);
      if (victim.hp <= 0) {
        victim.hp = 0;
        victim.alive = false;
        effects.addBurst(victim.x, victim.y, victim.color, 22);
        effects.addPopup(victim.x, victim.y, 'ELIMINATED!', '#ff2a85');
        if (attacker) {
          attacker.kills += 1;
          if (attacker.isPlayer) {
            state.score += 150;
            audio.elim();
            if (options.onElimination) options.onElimination(victim);
            if (options.onScoreChange) options.onScoreChange(state.score);
          }
        }
      }
    }

    function finishMatch(victory, reason) {
      if (state.screen === 'VICTORY' || state.screen === 'DEFEAT') return;
      state.screen = victory ? 'VICTORY' : 'DEFEAT';
      const finalScore = state.score + (victory ? 500 : 0);
      state.score = finalScore;
      if (finalScore > save.bestScore) save.bestScore = finalScore;

      const rewards = PROG.awardMatchRewards(save, {
        mode: state.mode.id,
        hero: state.player.name,
        kills: state.player.kills,
        victory
      });

      for (const a of PROG.ACHIEVEMENTS) {
        if (!save.achievements.includes(a.id) && a.check(save)) {
          save.achievements.push(a.id);
        }
      }
      STORAGE.persistSave(save);

      if (victory) {
        audio.victory();
        if (options.onVictory) options.onVictory({ score: finalScore, kills: state.player.kills, rewards });
      } else {
        audio.defeat();
        if (options.onDefeat) options.onDefeat({ score: finalScore, kills: state.player.kills, reason, rewards });
      }
      if (options.onProgressChange) options.onProgressChange(save);
      if (options.onGameOver) options.onGameOver({ victory, score: finalScore, kills: state.player.kills, reason });
      renderModal(reason, rewards);
    }

    function pickupNearby(actor) {
      for (let i = state.loot.length - 1; i >= 0; i--) {
        const item = state.loot[i];
        if (Math.hypot(actor.x - item.x, actor.y - item.y) <= actor.radius + 24) {
          if (LOOT.applyLootToActor(actor, item)) {
            state.loot.splice(i, 1);
            if (actor.isPlayer) {
              audio.loot();
              state.score += 25;
              effects.addPopup(actor.x, actor.y - 20, item.label, item.color);
              if (options.onScoreChange) options.onScoreChange(state.score);
            }
          }
        }
      }
    }

    const ctrl = CONTROLS.bindControls(container, canvas, {
      setAimScreen: (x, y) => { state.aimScreen = { x, y }; },
      ability: () => {
        if (state.screen === 'PLAYING' && state.player && PLAYER_API.triggerAbility(state.player, state.actors, state.projectiles, effects)) {
          audio.ability();
        }
      },
      pickup: () => { if (state.screen === 'PLAYING' && state.player) pickupNearby(state.player); },
      togglePause: () => {
        if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; renderModal(); }
        else if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; overlay.classList.add('hidden'); }
      }
    });

    function update(dt) {
      effects.update(dt);
      if (state.screen !== 'PLAYING' || !state.player) return;

      const pl = state.player;
      if (state.mode.timeLimit > 0) {
        state.timeLeft -= dt;
        if (state.timeLeft <= 0) {
          finishMatch(true, 'Time Attack Complete!');
          return;
        }
      }

      SAFEZONE.updateSafeZone(state.zone, dt);

      // Update player
      pl.fireTimer = Math.max(0, pl.fireTimer - dt);
      pl.abilityTimer = Math.max(0, pl.abilityTimer - dt);
      pl.cloakTimer = Math.max(0, pl.cloakTimer - dt);
      pl.shieldTimer = Math.max(0, pl.shieldTimer - dt);
      pl.slowTimer = Math.max(0, pl.slowTimer - dt);

      if (pl.dashTimer > 0) {
        pl.dashTimer -= dt;
        pl.x += pl.vx * dt;
        pl.y += pl.vy * dt;
      } else {
        const mv = ctrl.getMoveVec();
        const spd = pl.speed * (pl.slowTimer > 0 ? 0.6 : 1);
        pl.x += mv.x * spd * dt;
        pl.y += mv.y * spd * dt;
      }
      COLLISION.resolveEntityWalls(pl, state.map);

      // Aim calculation relative to camera center
      const camX = pl.x - state.width * 0.5;
      const camY = pl.y - state.height * 0.5;
      pl.aimAngle = Math.atan2((state.aimScreen.y + camY) - pl.y, (state.aimScreen.x + camX) - pl.x);

      // Auto-pickup health/shield/upgrades & optional auto-fire
      pickupNearby(pl);
      if ((ctrl.isFiring() || save.settings.autoFire) && pl.fireTimer <= 0) {
        state.projectiles.push(...PROJ.fireWeapon(pl, pl.aimAngle, WEAPONS_API));
        audio.shoot();
      }

      // Update AI opponents
      for (const ai of state.enemies) {
        if (!ai.alive) continue;
        AI_API.updateAI(ai, dt, state.actors, state.loot, state.zone, state.map, SAFEZONE, COLLISION, WEAPONS_API, PROJ, PLAYER_API, effects, state.projectiles);
        pickupNearby(ai);
      }

      // Step projectiles
      PROJ.stepProjectiles(state.projectiles, dt, state.map, COLLISION, state.actors, (proj, victim) => {
        const attacker = state.actors.find((a) => a.id === proj.ownerId) || null;
        if (proj.slow) victim.slowTimer = Math.max(victim.slowTimer, proj.slow);
        applyDamage(attacker, victim, proj.damage);
        if (attacker?.isPlayer || victim.isPlayer) audio.hit();
      });

      // Safe zone & hazard damage
      for (const a of state.actors) {
        if (!a.alive) continue;
        if (SAFEZONE.isOutsideZone(a, state.zone)) {
          a.hp -= state.zone.damagePerSec * dt;
          if (a.hp <= 0) applyDamage(null, a, 1);
        }
        if (COLLISION.isInHazard(a, state.map)) {
          a.hp -= 12 * dt;
          if (a.hp <= 0) applyDamage(null, a, 1);
        }
      }

      updateHud();

      if (!pl.alive) {
        finishMatch(false, 'Eliminated in the Arena!');
        return;
      }

      const aliveOthers = state.enemies.filter((e) => e.alive).length;
      if (aliveOthers === 0 && state.mode.timeLimit === 0) {
        finishMatch(true, 'Last Survivor Standing!');
      }
    }

    function render() {
      if (!state.player) return;
      const pl = state.player;
      const m = state.map;
      const camX = Math.max(0, Math.min(m.size - state.width, pl.x - state.width * 0.5));
      const camY = Math.max(0, Math.min(m.size - state.height, pl.y - state.height * 0.5));

      ctx.fillStyle = m.bg;
      ctx.fillRect(0, 0, state.width, state.height);

      ctx.save();
      ctx.translate(-camX, -camY);

      // Grid
      ctx.strokeStyle = m.grid;
      ctx.lineWidth = 1;
      const startX = Math.floor(camX / 80) * 80;
      const startY = Math.floor(camY / 80) * 80;
      for (let x = startX; x <= camX + state.width; x += 80) {
        ctx.beginPath(); ctx.moveTo(x, camY); ctx.lineTo(x, camY + state.height); ctx.stroke();
      }
      for (let y = startY; y <= camY + state.height; y += 80) {
        ctx.beginPath(); ctx.moveTo(camX, y); ctx.lineTo(camX + state.width, y); ctx.stroke();
      }

      // Hazards & bushes
      for (const h of m.hazards) {
        ctx.fillStyle = m.hazardColor;
        ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.fill();
      }
      for (const b of m.bushes) {
        ctx.fillStyle = m.bushColor;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      }

      // Walls
      for (const w of m.walls) {
        ctx.fillStyle = m.wallColor;
        ctx.strokeStyle = m.wallStroke;
        ctx.lineWidth = 2;
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeRect(w.x, w.y, w.w, w.h);
      }

      // Loot
      for (const l of state.loot) {
        ctx.fillStyle = l.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = l.color;
        ctx.beginPath();
        ctx.arc(l.x, l.y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Safe zone ring
      ctx.strokeStyle = state.zone.warning ? '#ef4444' : '#00f3ff';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(state.zone.cx, state.zone.cy, state.zone.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Projectiles
      for (const p of state.projectiles) {
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Actors
      for (const a of state.actors) {
        if (!a.alive) continue;
        if (!a.isPlayer && a.cloakTimer > 0) continue;
        ctx.save();
        ctx.globalAlpha = a.cloakTimer > 0 ? 0.35 : 1;
        ctx.fillStyle = a.color;
        ctx.shadowBlur = 12;
        ctx.shadowColor = a.accent;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = a.isPlayer ? 3 : 2;
        ctx.strokeStyle = a.isPlayer ? '#ffffff' : a.accent;
        ctx.stroke();

        // Aim barrel
        ctx.strokeStyle = a.accent;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(a.x + Math.cos(a.aimAngle) * (a.radius + 10), a.y + Math.sin(a.aimAngle) * (a.radius + 10));
        ctx.stroke();

        // HP bar
        const bw = 34;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(a.x - bw * 0.5, a.y - a.radius - 12, bw, 5);
        ctx.fillStyle = a.isPlayer ? '#22c55e' : '#ef4444';
        ctx.fillRect(a.x - bw * 0.5, a.y - a.radius - 12, bw * Math.max(0, a.hp / a.maxHp), 5);
        ctx.restore();
      }

      effects.render(ctx);
      ctx.restore();

      // Minimap (top-right)
      const mmSize = 110;
      const mx = state.width - mmSize - 12;
      const my = 12;
      const scale = mmSize / m.size;
      ctx.fillStyle = 'rgba(5, 8, 22, 0.78)';
      ctx.strokeStyle = 'rgba(0, 243, 255, 0.45)';
      ctx.fillRect(mx, my, mmSize, mmSize);
      ctx.strokeRect(mx, my, mmSize, mmSize);

      ctx.strokeStyle = '#00f3ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(mx + state.zone.cx * scale, my + state.zone.cy * scale, Math.min(mmSize * 0.5, state.zone.radius * scale), 0, Math.PI * 2);
      ctx.stroke();

      for (const a of state.actors) {
        if (!a.alive) continue;
        ctx.fillStyle = a.isPlayer ? '#22c55e' : '#ff2a85';
        ctx.fillRect(mx + a.x * scale - 2, my + a.y * scale - 2, 4, 4);
      }
    }

    function renderModal(reason, rewards) {
      overlay.classList.remove('hidden');
      const hero = HEROES_API.HEROES.find((h) => h.id === save.selectedHero) || HEROES_API.HEROES[0];

      if (state.screen === 'LOBBY') {
        modal.innerHTML = `
          <div class="nwa-pill">XP: ${save.xp} • 🪙 ${save.coins} • Wins: ${save.wins}</div>
          <h1 class="nwa-title">NEON WILD ARENA</h1>
          <p class="nwa-sub">Hero: <strong style="color:${hero.color}">${hero.name}</strong> (${hero.ability}) • Arena: <strong>${state.map.name}</strong></p>
          <div class="nwa-grid">
            ${PROG.GAME_MODES.map((m) => `
              <button type="button" class="nwa-card ${state.mode.id === m.id ? 'selected' : ''}" data-nwa-mode="${m.id}">
                <div class="nwa-card-title">${m.name}</div>
                <div class="nwa-card-desc">${m.desc}</div>
              </button>
            `).join('')}
          </div>
          <div class="nwa-btn-row">
            <button type="button" class="nwa-btn primary" data-nwa-menu="play">▶ DROP IN</button>
            <button type="button" class="nwa-btn" data-nwa-menu="heroes">Heroes (8)</button>
            <button type="button" class="nwa-btn" data-nwa-menu="maps">Maps (5)</button>
            <button type="button" class="nwa-btn" data-nwa-menu="achievements">Achievements</button>
          </div>
        `;
      } else if (state.screen === 'HEROES') {
        modal.innerHTML = `
          <h2 class="nwa-title">HEROES (🪙 ${save.coins})</h2>
          <div class="nwa-grid">
            ${HEROES_API.HEROES.map((h) => {
              const own = save.unlockedHeroes.includes(h.id);
              const sel = save.selectedHero === h.id;
              return `
                <button type="button" class="nwa-card ${sel ? 'selected' : ''}" data-nwa-hero="${h.id}">
                  <div class="nwa-card-title" style="color:${h.color}">${h.name}</div>
                  <div class="nwa-card-desc">${h.ability} • HP ${h.hp} • ${sel ? 'SELECTED' : own ? 'OWNED' : `🪙 ${h.cost}`}</div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="nwa-btn-row"><button type="button" class="nwa-btn primary" data-nwa-menu="lobby">Back</button></div>
        `;
      } else if (state.screen === 'MAPS') {
        modal.innerHTML = `
          <h2 class="nwa-title">SELECT ARENA</h2>
          <div class="nwa-grid">
            ${MAPS_API.MAPS.map((mp) => `
              <button type="button" class="nwa-card ${save.selectedMap === mp.id ? 'selected' : ''}" data-nwa-map="${mp.id}">
                <div class="nwa-card-title">${mp.name}</div>
                <div class="nwa-card-desc">${mp.walls.length} Cover Walls • ${mp.bushes.length} Stealth Bushes</div>
              </button>
            `).join('')}
          </div>
          <div class="nwa-btn-row"><button type="button" class="nwa-btn primary" data-nwa-menu="lobby">Back</button></div>
        `;
      } else if (state.screen === 'ACHIEVEMENTS') {
        modal.innerHTML = `
          <h2 class="nwa-title">ACHIEVEMENTS</h2>
          <div class="nwa-grid">
            ${PROG.ACHIEVEMENTS.map((a) => {
              const done = save.achievements.includes(a.id);
              return `
                <div class="nwa-card ${done ? 'selected' : ''}">
                  <div class="nwa-card-title">${done ? '🏆 ' : '🔒 '}${a.name}</div>
                  <div class="nwa-card-desc">${a.desc}</div>
                </div>
              `;
            }).join('')}
          </div>
          <div class="nwa-btn-row"><button type="button" class="nwa-btn primary" data-nwa-menu="lobby">Back</button></div>
        `;
      } else if (state.screen === 'PAUSED') {
        modal.innerHTML = `
          <h2 class="nwa-title">PAUSED</h2>
          <p class="nwa-sub">Kills: ${state.player.kills} • Score: ${state.score}</p>
          <div class="nwa-btn-row">
            <button type="button" class="nwa-btn primary" data-nwa-menu="resume">Resume</button>
            <button type="button" class="nwa-btn" data-nwa-menu="play">Restart</button>
            <button type="button" class="nwa-btn" data-nwa-menu="lobby">Lobby</button>
          </div>
        `;
      } else if (state.screen === 'VICTORY' || state.screen === 'DEFEAT') {
        modal.innerHTML = `
          <h2 class="nwa-title">${state.screen === 'VICTORY' ? 'APEX VICTORY!' : 'ELIMINATED'}</h2>
          <p class="nwa-sub">${reason || ''} • Kills: <strong>${state.player.kills}</strong> • Score: <strong>${state.score}</strong></p>
          <p class="nwa-sub">+${rewards?.xpEarned || 0} XP • +${rewards?.coinsEarned || 0} 🪙</p>
          <div class="nwa-btn-row">
            <button type="button" class="nwa-btn primary" data-nwa-menu="play">Play Again</button>
            <button type="button" class="nwa-btn" data-nwa-menu="lobby">Lobby</button>
          </div>
        `;
      }
    }

    function onClick(e) {
      const hBtn = e.target.closest('[data-nwa-btn]')?.getAttribute('data-nwa-btn');
      if (hBtn === 'mute') {
        save.settings.muted = !save.settings.muted;
        btnMute.textContent = save.settings.muted ? '🔇' : '🔊';
        STORAGE.persistSave(save);
        return;
      }
      if (hBtn === 'pause') {
        if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; renderModal(); }
        else if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; overlay.classList.add('hidden'); }
        return;
      }
      if (hBtn === 'exit') {
        if (options.onExit) options.onExit();
        return;
      }

      const mob = e.target.closest('[data-nwa-act]')?.getAttribute('data-nwa-act');
      if (mob === 'ability' && state.screen === 'PLAYING' && state.player) {
        if (PLAYER_API.triggerAbility(state.player, state.actors, state.projectiles, effects)) audio.ability();
        return;
      }
      if (mob === 'pickup' && state.screen === 'PLAYING' && state.player) {
        pickupNearby(state.player);
        return;
      }

      const mId = e.target.closest('[data-nwa-mode]')?.getAttribute('data-nwa-mode');
      if (mId) {
        const found = PROG.GAME_MODES.find((m) => m.id === mId);
        if (found) { state.mode = found; audio.click(); renderModal(); }
        return;
      }

      const hId = e.target.closest('[data-nwa-hero]')?.getAttribute('data-nwa-hero');
      if (hId) {
        const h = HEROES_API.HEROES.find((x) => x.id === hId);
        if (h) {
          if (save.unlockedHeroes.includes(h.id)) save.selectedHero = h.id;
          else if (save.coins >= h.cost) { save.coins -= h.cost; save.unlockedHeroes.push(h.id); save.selectedHero = h.id; }
          STORAGE.persistSave(save);
          audio.click();
          renderModal();
        }
        return;
      }

      const mapId = e.target.closest('[data-nwa-map]')?.getAttribute('data-nwa-map');
      if (mapId) {
        save.selectedMap = mapId;
        state.map = MAPS_API.MAPS.find((m) => m.id === mapId) || MAPS_API.MAPS[0];
        STORAGE.persistSave(save);
        audio.click();
        renderModal();
        return;
      }

      const act = e.target.closest('[data-nwa-menu]')?.getAttribute('data-nwa-menu');
      if (!act) return;
      audio.click();
      if (act === 'play') startMatch();
      else if (act === 'resume') { state.screen = 'PLAYING'; overlay.classList.add('hidden'); }
      else if (act === 'lobby') { state.screen = 'LOBBY'; renderModal(); }
      else if (act === 'heroes') { state.screen = 'HEROES'; renderModal(); }
      else if (act === 'maps') { state.screen = 'MAPS'; renderModal(); }
      else if (act === 'achievements') { state.screen = 'ACHIEVEMENTS'; renderModal(); }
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
      start: () => startMatch(),
      pause: () => { if (state.screen === 'PLAYING') { state.screen = 'PAUSED'; renderModal(); } },
      resume: () => { if (state.screen === 'PAUSED') { state.screen = 'PLAYING'; overlay.classList.add('hidden'); } },
      restart: () => startMatch(),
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

  global.createNeonWildArenaGame = createNeonWildArenaGame;
})(window);
