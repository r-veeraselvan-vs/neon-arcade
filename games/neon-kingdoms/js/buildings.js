(function (global) {
  'use strict';

  const BUILDING_TYPES = [
    // Resource (4)
    { id: 'gold_gen',      name: 'Gold Generator',   cat: 'resource', size: 2, hp: 300,  maxLevel: 5, goldCost: 80,  crystalCost: 20,  buildSec: 4,  rate: 12,  color: '#facc15', desc: 'Produces Gold continuously.' },
    { id: 'crystal_mine',  name: 'Crystal Mine',     cat: 'resource', size: 2, hp: 300,  maxLevel: 5, goldCost: 100, crystalCost: 10,  buildSec: 4,  rate: 8,   color: '#00f3ff', desc: 'Extracts Energy Crystals.' },
    { id: 'gold_store',    name: 'Gold Storage',     cat: 'resource', size: 2, hp: 450,  maxLevel: 5, goldCost: 90,  crystalCost: 30,  buildSec: 5,  cap: 600,  color: '#eab308', desc: 'Increases Gold capacity.' },
    { id: 'crystal_store', name: 'Crystal Storage',  cat: 'resource', size: 2, hp: 450,  maxLevel: 5, goldCost: 90,  crystalCost: 30,  buildSec: 5,  cap: 400,  color: '#38bdf8', desc: 'Increases Crystal capacity.' },
    // Military (4)
    { id: 'barracks',      name: 'Barracks',         cat: 'military', size: 2, hp: 420,  maxLevel: 5, goldCost: 120, crystalCost: 40,  buildSec: 6,  color: '#f97316', desc: 'Trains core infantry & archers.' },
    { id: 'adv_barracks',  name: 'Advanced Barracks',cat: 'military', size: 2, hp: 480,  maxLevel: 5, goldCost: 220, crystalCost: 90,  buildSec: 8,  color: '#ff2a85', desc: 'Unlocks elite cyber troops.' },
    { id: 'camp',          name: 'Training Camp',    cat: 'military', size: 2, hp: 380,  maxLevel: 5, goldCost: 110, crystalCost: 35,  buildSec: 5,  armyCap: 15, color: '#fb7185', desc: 'Increases maximum army size.' },
    { id: 'hero_hall',     name: 'Hero Hall',        cat: 'military', size: 2, hp: 520,  maxLevel: 5, goldCost: 250, crystalCost: 120, buildSec: 8,  color: '#a855f7', desc: 'Commands Kingdom Heroes.' },
    // Defensive (5)
    { id: 'laser_tower',   name: 'Laser Tower',      cat: 'defense',  size: 2, hp: 500,  maxLevel: 5, goldCost: 140, crystalCost: 60,  buildSec: 6,  dps: 28, range: 170, color: '#00f3ff', desc: 'Fast precision laser defense.' },
    { id: 'cannon_tower',  name: 'Cannon Tower',     cat: 'defense',  size: 2, hp: 600,  maxLevel: 5, goldCost: 160, crystalCost: 50,  buildSec: 6,  dps: 34, range: 150, color: '#f97316', desc: 'Heavy kinetic cannon turret.' },
    { id: 'missile_turret',name: 'Missile Turret',   cat: 'defense',  size: 2, hp: 540,  maxLevel: 5, goldCost: 220, crystalCost: 100, buildSec: 8,  dps: 42, range: 210, splash: 38, color: '#ff2a85', desc: 'Long-range splash missiles.' },
    { id: 'elec_fence',    name: 'Electric Fence',   cat: 'defense',  size: 1, hp: 400,  maxLevel: 5, goldCost: 35,  crystalCost: 15,  buildSec: 2,  dps: 10, range: 38,  color: '#facc15', desc: 'Shock barrier that slows foes.' },
    { id: 'shield_gen',    name: 'Shield Generator', cat: 'defense',  size: 2, hp: 650,  maxLevel: 5, goldCost: 240, crystalCost: 120, buildSec: 8,  color: '#22c55e', desc: 'Projects defensive aura HP.' },
    // Special (2)
    { id: 'core',          name: 'Kingdom Core',     cat: 'special',  size: 3, hp: 1200, maxLevel: 5, goldCost: 400, crystalCost: 200, buildSec: 10, cap: 500, color: '#e879f9', desc: 'Heart of your Neon Kingdom.' },
    { id: 'research_lab',  name: 'Research Lab',     cat: 'special',  size: 2, hp: 460,  maxLevel: 5, goldCost: 180, crystalCost: 90,  buildSec: 7,  color: '#38bdf8', desc: 'Researches troop & base tech.' }
  ];

  function getBuildingDef(id) {
    return BUILDING_TYPES.find((b) => b.id === id) || BUILDING_TYPES[0];
  }

  function getUpgradeCost(def, level) {
    const mult = Math.pow(1.55, Math.max(0, level - 1));
    return {
      gold: Math.round(def.goldCost * mult),
      crystal: Math.round(def.crystalCost * mult),
      buildSec: Math.round(def.buildSec * (1 + level * 0.35))
    };
  }

  function getBuildingStats(def, level, research) {
    const hpMult = 1 + (level - 1) * 0.25 + ((research?.buildingHp || 0) * 0.08);
    const dmgMult = 1 + (level - 1) * 0.28 + ((research?.defenseDmg || 0) * 0.1);
    return {
      maxHp: Math.round(def.hp * hpMult),
      dps: Math.round((def.dps || 0) * dmgMult),
      range: def.range || 0
    };
  }

  global.NEON_KINGDOMS_BUILDINGS = {
    BUILDING_TYPES,
    getBuildingDef,
    getUpgradeCost,
    getBuildingStats
  };
})(window);
