(function (global) {
  'use strict';

  const TOWER_TYPES = {
    pulse: {
      id: 'pulse', name: 'Pulse Cannon', cost: 60, range: 135, damage: 22, fireRate: 0.75,
      color: '#00f3ff', sound: 'shoot', desc: 'Balanced single-target energy blaster.'
    },
    rapid: {
      id: 'rapid', name: 'Rapid Blaster', cost: 80, range: 120, damage: 11, fireRate: 0.28,
      color: '#facc15', sound: 'shoot', desc: 'Ultra-fast fire rate against swarms.'
    },
    frost: {
      id: 'frost', name: 'Frost Tower', cost: 90, range: 125, damage: 10, fireRate: 0.9,
      color: '#38bdf8', sound: 'frost', slow: 0.55, desc: 'Slows enemies by 45% on hit.'
    },
    plasma: {
      id: 'plasma', name: 'Plasma Tower', cost: 130, range: 145, damage: 65, fireRate: 1.5,
      color: '#ec4899', sound: 'plasma', desc: 'High-impact bolts that pierce armor.'
    },
    splash: {
      id: 'splash', name: 'Splash Tower', cost: 115, range: 130, damage: 30, fireRate: 1.15,
      color: '#f97316', sound: 'plasma', splashRadius: 65, desc: 'Explosive area-of-effect bursts.'
    },
    sniper: {
      id: 'sniper', name: 'Sniper Tower', cost: 145, range: 320, damage: 95, fireRate: 2.0,
      color: '#22c55e', sound: 'sniper', desc: 'Long-range precision shots anywhere nearby.'
    },
    tesla: {
      id: 'tesla', name: 'Tesla Tower', cost: 155, range: 140, damage: 28, fireRate: 0.95,
      color: '#a855f7', sound: 'tesla', chainCount: 3, desc: 'Chains lightning across up to 3 enemies.'
    },
    support: {
      id: 'support', name: 'Support Tower', cost: 110, range: 145, damage: 0, fireRate: 99,
      color: '#a3e635', sound: 'upgrade', buffMult: 1.25, desc: 'Boosts nearby towers’ damage & speed.'
    }
  };

  global.NEON_POP_TOWERS = TOWER_TYPES;
})(window);
