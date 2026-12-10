(function (global) {
  'use strict';

  const CANVAS_W = 640;
  const CANVAS_H = 380;

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function clamp(v, min = 0, max = 100) {
    return Math.max(min, Math.min(max, v));
  }

  function createNeonPetBuddyGame(container, options = {}) {
    if (!container) throw new Error('Container element is required');
    const FOODS = global.NEON_PET_FOODS || [];
    const WARDROBE = global.NEON_PET_WARDROBE || [];
    const ACHIEVEMENTS = global.NEON_PET_ACHIEVEMENTS || [];
    const { loadSave, persistSave } = global.NeonPetSave;
    const Sound = global.NeonPetSound;
    const drawRoom = global.drawNeonPetRoom;
    const MiniGames = global.NeonPetMiniGames;

    const save = loadSave();
    const audio = new Sound(save.settings);

    const state = {
      time: 0,
      petPos: { x: 320, y: 235 },
      petOffsetY: 0,
      petVy: 0,
      anim: 'idle', // idle, happy, laugh, eat, jump, surprised, sad
      animTimer: 0,
      draggingPet: false,
      recording: false,
      paused: false,
      modal: 'NONE', // NONE, FEED, SHOP, WARDROBE, MINIGAMES, ACTIVE_MINI, ACHIEVEMENTS, SETTINGS
      particles: [],
      bubbleTimer: null,
      rafId: 0,
      lastTs: 0,
      destroyed: false
    };

    container.innerHTML = `
      <header class="neon-pet-header">
        <div class="neon-pet-brand">
          <button type="button" class="neon-pet-back-btn" data-npb="back" title="Back to Arcade">
            <span>←</span><span class="neon-pet-btn-label">Arcade</span>
          </button>
          <div>
            <div class="neon-pet-logo">NEON PET BUDDY</div>
            <div class="neon-pet-subtitle" data-npb="petSub">${save.petName} • Lv ${save.level}</div>
          </div>
        </div>
        <div class="neon-pet-actions">
          <button type="button" class="neon-pet-icon-btn" data-npb="coins">🪙 <span data-npb-coins>${save.coins}</span></button>
          <button type="button" class="neon-pet-icon-btn" data-npb="sound"><span data-npb-snd>${save.settings.sfx ? '🔊' : '🔇'}</span></button>
          <button type="button" class="neon-pet-icon-btn" data-npb="awards"><span>🏆</span></button>
          <button type="button" class="neon-pet-icon-btn" data-npb="settings"><span>⚙</span></button>
        </div>
      </header>

      <div class="neon-pet-workspace">
        <div style="display:flex;flex-direction:column;gap:8px;">
          <main class="neon-pet-room">
            <canvas class="neon-pet-canvas" width="${CANVAS_W}" height="${CANVAS_H}"></canvas>
            <div class="neon-pet-bubble hidden" data-npb="bubble"></div>
          </main>

          <div class="neon-pet-btn-row">
            <button type="button" class="neon-pet-btn primary" data-npb="openFeed">🍏 Feed / Care</button>
            <button type="button" class="neon-pet-btn" data-npb="jump">🦘 Jump</button>
            <button type="button" class="neon-pet-btn" data-npb="clean">🫧 Clean</button>
            <button type="button" class="neon-pet-btn" data-npb="sleep">${save.sleeping ? '☀ Wake Up' : '🌙 Sleep'}</button>
            <button type="button" class="neon-pet-btn" data-npb="shop">🛒 Shop</button>
            <button type="button" class="neon-pet-btn" data-npb="wardrobe">👑 Wardrobe</button>
            <button type="button" class="neon-pet-btn primary" data-npb="minigames">🎮 Mini-Games</button>
          </div>
        </div>

        <aside class="neon-pet-side">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong data-npb="nameTitle">${save.petName} (Lv ${save.level})</strong>
            <span style="font-size:11px;color:var(--npb-gold);" data-npb="xpLbl">${save.xp}/100 XP</span>
          </div>
          <div class="neon-pet-needs" data-npb="needs"></div>
          <div class="neon-pet-speech-row">
            <input type="text" class="neon-pet-input" data-npb="sayInput" placeholder="Type something for Zippy..." maxlength="60" />
            <button type="button" class="neon-pet-btn primary" data-npb="sayBtn">Say</button>
          </div>
          <div class="neon-pet-btn-row">
            <button type="button" class="neon-pet-btn" data-npb="micBtn">🎤 Record Voice</button>
            <button type="button" class="neon-pet-btn" data-npb="dailyBtn">🎁 Daily Gift</button>
          </div>
        </aside>
      </div>

      <div class="neon-pet-overlay hidden" data-npb="overlay">
        <div class="neon-pet-modal" data-npb="modal"></div>
      </div>
    `;

    const el = {
      canvas: container.querySelector('.neon-pet-canvas'),
      bubble: container.querySelector('[data-npb="bubble"]'),
      needs: container.querySelector('[data-npb="needs"]'),
      coins: container.querySelector('[data-npb-coins]'),
      snd: container.querySelector('[data-npb-snd]'),
      petSub: container.querySelector('[data-npb="petSub"]'),
      nameTitle: container.querySelector('[data-npb="nameTitle"]'),
      xpLbl: container.querySelector('[data-npb="xpLbl"]'),
      sayInput: container.querySelector('[data-npb="sayInput"]'),
      sleepBtn: container.querySelector('[data-npb="sleep"]'),
      micBtn: container.querySelector('[data-npb="micBtn"]'),
      overlay: container.querySelector('[data-npb="overlay"]'),
      modal: container.querySelector('[data-npb="modal"]')
    };

    const ctx = el.canvas.getContext('2d');

    function unlockAchievement(id) {
      if (!save.achievements.includes(id)) {
        save.achievements.push(id);
        persistSave(save);
      }
    }

    function addXP(amt) {
      save.xp += amt;
      while (save.xp >= 100) {
        save.xp -= 100;
        save.level++;
        if (save.level >= 3) unlockAchievement('lvl3');
        if (typeof options.onPetLevelUp === 'function') options.onPetLevelUp(save.level);
        showBubble(`Level Up! ${save.petName} is now Lv ${save.level}!`);
      }
      persistSave(save);
    }

    function showBubble(text) {
      el.bubble.textContent = text;
      el.bubble.classList.remove('hidden');
      clearTimeout(state.bubbleTimer);
      state.bubbleTimer = setTimeout(() => el.bubble.classList.add('hidden'), 3200);
    }

    function spawnSparkles(x, y, color = '#00f3ff', count = 10) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count;
        const spd = 60 + Math.random() * 110;
        state.particles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, color, life: 0.45 });
      }
    }

    function renderNeeds() {
      const bars = [
        { label: 'Hunger', val: save.needs.hunger, color: '#f97316' },
        { label: 'Happiness', val: save.needs.happiness, color: '#ec4899' },
        { label: 'Energy', val: save.needs.energy, color: '#facc15' },
        { label: 'Cleanliness', val: save.needs.cleanliness, color: '#38bdf8' },
        { label: 'Health', val: save.needs.health, color: '#22c55e' },
        { label: 'Friendship', val: save.needs.friendship, color: '#a855f7' }
      ];
      el.needs.innerHTML = bars.map((b) => `
        <div class="neon-pet-need-row">
          <div style="display:flex;justify-content:space-between;"><span>${b.label}</span><span>${Math.round(b.val)}%</span></div>
          <div class="neon-pet-bar-bg"><div class="neon-pet-bar-fill" style="width:${Math.round(b.val)}%;background:${b.color};"></div></div>
        </div>
      `).join('');

      el.coins.textContent = String(save.coins);
      el.petSub.textContent = `${save.petName} • Lv ${save.level}`;
      el.nameTitle.textContent = `${save.petName} (Lv ${save.level})`;
      el.xpLbl.textContent = `${save.xp}/100 XP`;
      el.sleepBtn.textContent = save.sleeping ? '☀ Wake Up' : '🌙 Sleep';
    }

    function useItem(itemId) {
      const item = FOODS.find((f) => f.id === itemId);
      if (!item || (save.inventory[itemId] || 0) <= 0) return;
      save.inventory[itemId]--;
      save.sleeping = false;
      save.needs.hunger = clamp(save.needs.hunger + item.hunger);
      save.needs.energy = clamp(save.needs.energy + item.energy);
      save.needs.happiness = clamp(save.needs.happiness + item.happy);
      save.needs.cleanliness = clamp(save.needs.cleanliness + item.clean);
      save.needs.health = clamp(save.needs.health + item.health);
      save.needs.friendship = clamp(save.needs.friendship + 3);
      if (save.needs.friendship >= 80) unlockAchievement('bestie');
      unlockAchievement('firstCare');
      addXP(15);
      state.anim = 'eat';
      state.animTimer = 0.8;
      audio.play('eat');
      spawnSparkles(state.petPos.x, state.petPos.y, '#22c55e', 12);
      showBubble(`Yum! ${item.name}!`);
      if (typeof options.onPetInteraction === 'function') options.onPetInteraction(`feed:${itemId}`);
      renderNeeds();
    }

    function renderModal() {
      const m = el.modal;
      if (state.modal === 'NONE') {
        el.overlay.classList.add('hidden');
        return;
      }
      el.overlay.classList.remove('hidden');

      if (state.modal === 'FEED') {
        m.innerHTML = `
          <h2 class="neon-pet-modal-title">FEED &amp; CARE</h2>
          <div class="neon-pet-grid">
            ${FOODS.map((f) => {
              const cnt = save.inventory[f.id] || 0;
              return `
                <button type="button" class="neon-pet-card ${cnt > 0 ? 'selected' : ''}" data-npb-use="${f.id}" ${cnt <= 0 ? 'disabled' : ''}>
                  <strong>${f.icon} ${f.name} (x${cnt})</strong>
                  <div style="font-size:11px;color:var(--npb-muted)">${f.desc}</div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="neon-pet-btn-row">
            <button type="button" class="neon-pet-btn primary" data-npb-act="shop">Go to Shop</button>
            <button type="button" class="neon-pet-btn" data-npb-act="close">Close</button>
          </div>
        `;
      } else if (state.modal === 'SHOP') {
        m.innerHTML = `
          <h2 class="neon-pet-modal-title">NEON SHOP (🪙 ${save.coins})</h2>
          <div class="neon-pet-grid">
            ${FOODS.map((f) => `
              <button type="button" class="neon-pet-card" data-npb-buyfood="${f.id}">
                <strong>${f.icon} ${f.name} — 🪙 ${f.cost}</strong>
                <div style="font-size:11px;color:var(--npb-muted)">Owned: ${save.inventory[f.id] || 0}</div>
              </button>
            `).join('')}
          </div>
          <div class="neon-pet-btn-row">
            <button type="button" class="neon-pet-btn" data-npb-act="close">Close</button>
          </div>
        `;
      } else if (state.modal === 'WARDROBE') {
        m.innerHTML = `
          <h2 class="neon-pet-modal-title">WARDROBE &amp; ROOMS (🪙 ${save.coins})</h2>
          <div class="neon-pet-grid">
            ${WARDROBE.map((w) => {
              const owned = save.ownedGear.includes(w.id);
              const eq = save.equipped[w.slot] === w.id;
              return `
                <button type="button" class="neon-pet-card ${eq ? 'selected' : ''}" data-npb-gear="${w.id}">
                  <strong>${w.name}</strong>
                  <div style="font-size:11px;color:var(--npb-muted)">${eq ? 'EQUIPPED' : owned ? 'OWNED (Tap to Equip)' : `🪙 ${w.cost}`}</div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="neon-pet-btn-row">
            <button type="button" class="neon-pet-btn" data-npb-act="close">Done</button>
          </div>
        `;
      } else if (state.modal === 'MINIGAMES') {
        m.innerHTML = `
          <h2 class="neon-pet-modal-title">MINI-GAMES</h2>
          <p class="neon-pet-modal-sub">Play with ${save.petName} to earn virtual coins &amp; XP!</p>
          <div class="neon-pet-btn-row">
            <button type="button" class="neon-pet-btn primary" data-npb-mini="catch">⭐ Pet Catch</button>
            <button type="button" class="neon-pet-btn primary" data-npb-mini="bubble">🫧 Bubble Pop</button>
            <button type="button" class="neon-pet-btn primary" data-npb-mini="memory">🃏 Memory Match</button>
          </div>
          <div class="neon-pet-btn-row">
            <button type="button" class="neon-pet-btn" data-npb-act="close">Close</button>
          </div>
        `;
      } else if (state.modal === 'ACHIEVEMENTS') {
        m.innerHTML = `
          <h2 class="neon-pet-modal-title">ACHIEVEMENTS (${save.achievements.length}/${ACHIEVEMENTS.length})</h2>
          <div class="neon-pet-grid">
            ${ACHIEVEMENTS.map((a) => {
              const ok = save.achievements.includes(a.id);
              return `<div class="neon-pet-card ${ok ? 'selected' : ''}"><strong>${ok ? '🏆' : '🔒'} ${a.name}</strong><div style="font-size:11px;color:var(--npb-muted)">${a.desc}</div></div>`;
            }).join('')}
          </div>
          <div class="neon-pet-btn-row">
            <button type="button" class="neon-pet-btn" data-npb-act="close">Close</button>
          </div>
        `;
      } else if (state.modal === 'SETTINGS') {
        m.innerHTML = `
          <h2 class="neon-pet-modal-title">SETTINGS</h2>
          <input type="text" class="neon-pet-input" data-npb-petname value="${save.petName}" maxlength="16" placeholder="Pet Name" />
          <div class="neon-pet-btn-row">
            <button type="button" class="neon-pet-btn" data-npb-set="sfx">SFX: ${save.settings.sfx ? 'ON' : 'OFF'}</button>
            <button type="button" class="neon-pet-btn" data-npb-set="speech">Voice TTS: ${save.settings.speech ? 'ON' : 'OFF'}</button>
          </div>
          <div class="neon-pet-btn-row">
            <button type="button" class="neon-pet-btn" data-npb-act="close">Done</button>
          </div>
        `;
      }
    }

    function canvasPt(e) {
      const rect = el.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_W,
        y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_H
      };
    }

    el.canvas.addEventListener('pointerdown', (e) => {
      const pt = canvasPt(e);
      if (Math.hypot(pt.x - state.petPos.x, pt.y - (state.petPos.y + state.petOffsetY)) < 68) {
        state.draggingPet = true;
        save.sleeping = false;
        save.needs.happiness = clamp(save.needs.happiness + 4);
        save.needs.friendship = clamp(save.needs.friendship + 2);
        state.anim = 'happy';
        state.animTimer = 0.65;
        audio.play('tap');
        spawnSparkles(pt.x, pt.y, '#ec4899', 8);
        showBubble(`Hehe! ${save.petName} loves pets!`);
        renderNeeds();
        persistSave(save);
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!state.draggingPet) return;
      const pt = canvasPt(e);
      state.petPos.x = clamp(pt.x, 80, CANVAS_W - 80);
      state.petPos.y = clamp(pt.y, 140, 265);
    });

    window.addEventListener('pointerup', () => {
      state.draggingPet = false;
    });

    container.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-npb]');
      if (!btn) return;
      const a = btn.getAttribute('data-npb');

      if (a === 'back') {
        if (typeof options.onExit === 'function') options.onExit();
        else window.location.href = '../../index.html';
      } else if (a === 'openFeed') { state.modal = 'FEED'; renderModal(); }
      else if (a === 'shop') { state.modal = 'SHOP'; renderModal(); }
      else if (a === 'wardrobe') { state.modal = 'WARDROBE'; renderModal(); }
      else if (a === 'minigames') { state.modal = 'MINIGAMES'; renderModal(); }
      else if (a === 'awards') { state.modal = 'ACHIEVEMENTS'; renderModal(); }
      else if (a === 'settings') { state.modal = 'SETTINGS'; renderModal(); }
      else if (a === 'sound') {
        save.settings.sfx = !save.settings.sfx;
        el.snd.textContent = save.settings.sfx ? '🔊' : '🔇';
        persistSave(save);
      } else if (a === 'jump') {
        if (state.petOffsetY === 0) {
          save.sleeping = false;
          state.petVy = -380;
          state.anim = 'jump';
          state.animTimer = 0.6;
          save.needs.energy = clamp(save.needs.energy - 4);
          save.needs.happiness = clamp(save.needs.happiness + 6);
          audio.play('jump');
          renderNeeds();
        }
      } else if (a === 'clean') {
        save.sleeping = false;
        save.needs.cleanliness = clamp(save.needs.cleanliness + 25);
        save.needs.happiness = clamp(save.needs.happiness + 5);
        unlockAchievement('firstCare');
        addXP(10);
        audio.play('clean');
        spawnSparkles(state.petPos.x, state.petPos.y, '#38bdf8', 14);
        showBubble('Sparkly clean!');
        renderNeeds();
      } else if (a === 'sleep') {
        save.sleeping = !save.sleeping;
        audio.play('sleep');
        showBubble(save.sleeping ? 'Zzz... Sweet dreams!' : 'Good morning!');
        renderNeeds();
        persistSave(save);
      } else if (a === 'sayBtn') {
        const txt = el.sayInput.value.trim();
        if (txt) {
          showBubble(txt);
          state.anim = 'laugh';
          state.animTimer = 0.9;
          if (save.settings.speech) audio.speak(txt);
          el.sayInput.value = '';
        }
      } else if (a === 'micBtn') {
        if (!state.recording) {
          const res = await audio.startRecording();
          if (res.ok) {
            state.recording = true;
            el.micBtn.textContent = '⏹ Stop & Replay';
            showBubble('Listening...');
          } else {
            showBubble(res.reason);
          }
        } else {
          state.recording = false;
          el.micBtn.textContent = '🎤 Record Voice';
          audio.stopAndPlayRecording();
          showBubble('Replaying your voice!');
        }
      } else if (a === 'dailyBtn') {
        const today = getTodayKey();
        if (save.dailyDate === today) {
          showBubble('Daily gift already claimed today!');
        } else {
          save.dailyDate = today;
          save.coins += 50;
          save.inventory.cookies = (save.inventory.cookies || 0) + 1;
          audio.play('reward');
          showBubble('Daily Gift: +50 Coins & +1 Star Cookie!');
          renderNeeds();
          persistSave(save);
        }
      }
    });

    el.modal.addEventListener('click', (e) => {
      const act = e.target.closest('[data-npb-act]')?.getAttribute('data-npb-act');
      if (act) {
        audio.play('click');
        if (act === 'close') state.modal = 'NONE';
        else if (act === 'shop') state.modal = 'SHOP';
        renderModal();
        return;
      }

      const useId = e.target.closest('[data-npb-use]')?.getAttribute('data-npb-use');
      if (useId) { useItem(useId); state.modal = 'NONE'; renderModal(); return; }

      const buyId = e.target.closest('[data-npb-buyfood]')?.getAttribute('data-npb-buyfood');
      if (buyId) {
        const item = FOODS.find((f) => f.id === buyId);
        if (item && save.coins >= item.cost) {
          save.coins -= item.cost;
          save.inventory[buyId] = (save.inventory[buyId] || 0) + 1;
          audio.play('reward');
          persistSave(save);
          renderNeeds();
          renderModal();
        }
        return;
      }

      const gearId = e.target.closest('[data-npb-gear]')?.getAttribute('data-npb-gear');
      if (gearId) {
        const g = WARDROBE.find((x) => x.id === gearId);
        if (!g) return;
        if (save.ownedGear.includes(gearId)) {
          save.equipped[g.slot] = save.equipped[g.slot] === gearId && g.slot !== 'color' && g.slot !== 'bg' ? null : gearId;
        } else if (save.coins >= g.cost) {
          save.coins -= g.cost;
          save.ownedGear.push(gearId);
          save.equipped[g.slot] = gearId;
          unlockAchievement('shopper');
          audio.play('reward');
        }
        persistSave(save);
        renderNeeds();
        renderModal();
        return;
      }

      const miniId = e.target.closest('[data-npb-mini]')?.getAttribute('data-npb-mini');
      if (miniId) {
        state.modal = 'ACTIVE_MINI';
        const onDone = (res) => {
          save.coins += res.coins;
          save.needs.happiness = clamp(save.needs.happiness + 18);
          save.needs.energy = clamp(save.needs.energy - 10);
          unlockAchievement('gamer');
          addXP(25);
          audio.play('reward');
          state.modal = 'NONE';
          renderModal();
          renderNeeds();
          showBubble(`Mini-game complete! +${res.coins} Coins!`);
          if (typeof options.onScoreChange === 'function') options.onScoreChange(save.coins);
          if (typeof options.onMiniGameComplete === 'function') options.onMiniGameComplete(res);
        };
        if (miniId === 'catch') MiniGames.launchPetCatch(el.modal, onDone);
        else if (miniId === 'bubble') MiniGames.launchBubblePop(el.modal, onDone);
        else MiniGames.launchMemoryMatch(el.modal, onDone);
        return;
      }

      const st = e.target.closest('[data-npb-set]')?.getAttribute('data-npb-set');
      if (st === 'sfx') { save.settings.sfx = !save.settings.sfx; el.snd.textContent = save.settings.sfx ? '🔊' : '🔇'; persistSave(save); renderModal(); }
      else if (st === 'speech') { save.settings.speech = !save.settings.speech; persistSave(save); renderModal(); }
    });

    el.modal.addEventListener('input', (e) => {
      if (e.target.matches('[data-npb-petname]')) {
        save.petName = e.target.value || 'Zippy';
        persistSave(save);
        renderNeeds();
      }
    });

    function loop(ts) {
      if (state.destroyed) return;
      if (!state.lastTs) state.lastTs = ts;
      const dt = Math.min(0.05, (ts - state.lastTs) / 1000);
      state.lastTs = ts;

      if (!state.paused) {
        state.time += dt;
        if (state.animTimer > 0) {
          state.animTimer -= dt;
          if (state.animTimer <= 0) state.anim = 'idle';
        }
        if (state.petOffsetY < 0 || state.petVy < 0) {
          state.petVy += 1100 * dt;
          state.petOffsetY += state.petVy * dt;
          if (state.petOffsetY >= 0) { state.petOffsetY = 0; state.petVy = 0; }
        }
        for (let i = state.particles.length - 1; i >= 0; i--) {
          const pt = state.particles[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= dt;
          if (pt.life <= 0) state.particles.splice(i, 1);
        }

        // Gentle live need ticks
        save.needs.hunger = clamp(save.needs.hunger - dt * 0.25, 15, 100);
        save.needs.cleanliness = clamp(save.needs.cleanliness - dt * 0.15, 15, 100);
        if (save.sleeping) save.needs.energy = clamp(save.needs.energy + dt * 1.6, 15, 100);
      }

      drawRoom(ctx, CANVAS_W, CANVAS_H, state, save, WARDROBE);
      state.rafId = requestAnimationFrame(loop);
    }

    renderNeeds();
    state.rafId = requestAnimationFrame(loop);

    return {
      start: () => { state.paused = false; },
      pause: () => { state.paused = true; },
      resume: () => { state.paused = false; },
      restart: () => { save.needs = { hunger: 85, happiness: 85, energy: 90, cleanliness: 88, health: 95, friendship: 30 }; renderNeeds(); },
      destroy: () => {
        state.destroyed = true;
        cancelAnimationFrame(state.rafId);
        clearTimeout(state.bubbleTimer);
        container.innerHTML = '';
      }
    };
  }

  global.createNeonPetBuddyGame = createNeonPetBuddyGame;
})(window);
