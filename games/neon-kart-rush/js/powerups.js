(function (global) {
  'use strict';

  const POWERUPS = [
    { id: 'nitro_orb', name: 'Nitro Orb',      color: '#facc15', icon: '⚡' },
    { id: 'shield',    name: 'Energy Shield',  color: '#00f3ff', icon: '🛡' },
    { id: 'pulse',     name: 'Pulse Wave',     color: '#a855f7', icon: '🌀' },
    { id: 'mine',      name: 'Turbo Mine',     color: '#ff2a85', icon: '💣' },
    { id: 'magnet',    name: 'Magnet Field',   color: '#38bdf8', icon: '🧲' },
    { id: 'dash',      name: 'Lightning Dash', color: '#f97316', icon: '🔥' },
    { id: 'repair',    name: 'Repair Core',    color: '#22c55e', icon: '💚' }
  ];

  function grantRandomPowerup(racer) {
    if (racer.heldPowerup) return null;
    const pick = POWERUPS[Math.floor(Math.random() * POWERUPS.length)];
    racer.heldPowerup = pick;
    return pick;
  }

  function activatePowerup(racer, allRacers, track, effects, audio) {
    const p = racer.heldPowerup;
    if (!p) return false;
    racer.heldPowerup = null;

    switch (p.id) {
      case 'nitro_orb':
      case 'dash':
        racer.boostTimer = p.id === 'nitro_orb' ? 2.2 : 1.4;
        racer.nitro = Math.min(racer.maxNitro, racer.nitro + 35);
        effects.addBurst(racer.x, racer.y, p.color, 14);
        break;
      case 'shield':
        racer.shieldTimer = 6.0;
        effects.addBurst(racer.x, racer.y, '#00f3ff', 12);
        break;
      case 'pulse':
        for (const other of allRacers) {
          if (other.id !== racer.id && !other.eliminated && Math.hypot(other.x - racer.x, other.y - racer.y) < 260) {
            if (other.shieldTimer > 0) other.shieldTimer = 0;
            else other.slowTimer = 2.0;
          }
        }
        effects.addBurst(racer.x, racer.y, '#a855f7', 18);
        break;
      case 'mine':
        track.mines.push({
          ownerId: racer.id,
          x: racer.x - Math.cos(racer.angle) * 28,
          y: racer.y - Math.sin(racer.angle) * 28,
          grace: 1.0
        });
        break;
      case 'magnet':
        racer.magnetTimer = 6.0;
        break;
      case 'repair':
        racer.durability = 100;
        racer.slowTimer = 0;
        effects.addBurst(racer.x, racer.y, '#22c55e', 12);
        break;
    }
    if (racer.isPlayer && audio) audio.powerup();
    return true;
  }

  global.NEON_KART_POWERUPS = {
    POWERUPS,
    grantRandomPowerup,
    activatePowerup
  };
})(window);
