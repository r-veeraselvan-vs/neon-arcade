/* ==========================================================================
   NEON DEFENSE – TOWER WARS — 10 Maps, 6 Towers, 7 Enemies & 3 Bosses
   ========================================================================== */

export const COLS = 14;
export const ROWS = 9;
export const CELL = 60;

export const TOWER_DEFS = {
  pulse: { id: "pulse", name: "Pulse", key: "1", cost: 50, range: 135, dmg: 18, rate: 0.45, color: "#00f3ff", splash: 0, slow: 0, chain: 0 },
  laser: { id: "laser", name: "Laser", key: "2", cost: 85, range: 190, dmg: 14, rate: 0.14, color: "#ff2a85", splash: 0, slow: 0, chain: 0 },
  plasma: { id: "plasma", name: "Plasma", key: "3", cost: 110, range: 140, dmg: 48, rate: 1.15, color: "#f97316", splash: 65, slow: 0, chain: 0 },
  frost: { id: "frost", name: "Frost", key: "4", cost: 75, range: 130, dmg: 10, rate: 0.75, color: "#38bdf8", splash: 45, slow: 0.5, chain: 0 },
  tesla: { id: "tesla", name: "Tesla", key: "5", cost: 125, range: 145, dmg: 30, rate: 0.85, color: "#b026ff", splash: 0, slow: 0, chain: 3 },
  missile: { id: "missile", name: "Missile", key: "6", cost: 150, range: 235, dmg: 78, rate: 1.5, color: "#fbbf24", splash: 75, slow: 0, chain: 0 }
};

export const ENEMY_DEFS = {
  drone: { name: "Basic Drone", hp: 55, speed: 68, reward: 12, color: "#ff2a85", r: 12 },
  runner: { name: "Fast Runner", hp: 40, speed: 112, reward: 14, color: "#fbbf24", r: 10 },
  tank: { name: "Armored Tank", hp: 165, speed: 44, reward: 24, color: "#f97316", r: 16 },
  shielded: { name: "Shielded", hp: 125, speed: 58, reward: 22, color: "#38bdf8", r: 14 },
  flyer: { name: "Flying Drone", hp: 70, speed: 92, reward: 18, color: "#b026ff", r: 12 },
  stealth: { name: "Stealth Unit", hp: 85, speed: 84, reward: 20, color: "#94a3b8", r: 11 },
  elite: { name: "Elite Guard", hp: 220, speed: 62, reward: 35, color: "#00ff88", r: 16 }
};

export const BOSS_DEFS = [
  { name: "CYBER GOLIATH", hp: 850, speed: 36, reward: 150, color: "#ff2a85", r: 22 },
  { name: "APEX HYDRA", hp: 1350, speed: 42, reward: 220, color: "#b026ff", r: 24 },
  { name: "OMEGA TITAN", hp: 2000, speed: 38, reward: 320, color: "#fbbf24", r: 26 }
];

export const MAPS = [
  {
    id: 0,
    name: "Sector Alpha",
    waypoints: [[0, 2], [4, 2], [4, 6], [9, 6], [9, 3], [13, 3]],
    blocked: [[2, 4], [7, 2], [11, 6]]
  },
  {
    id: 1,
    name: "Twin Bend",
    waypoints: [[0, 1], [11, 1], [11, 4], [2, 4], [2, 7], [13, 7]],
    blocked: [[6, 2], [6, 5], [9, 6]]
  },
  {
    id: 2,
    name: "Serpentine",
    waypoints: [[0, 7], [3, 7], [3, 1], [7, 1], [7, 7], [10, 7], [10, 2], [13, 2]],
    blocked: [[5, 4], [12, 5]]
  },
  {
    id: 3,
    name: "Core Loop",
    waypoints: [[0, 4], [5, 4], [5, 1], [10, 1], [10, 7], [4, 7], [4, 5], [13, 5]],
    blocked: [[2, 2], [7, 4], [12, 2]]
  },
  {
    id: 4,
    name: "Crossroads",
    waypoints: [[0, 2], [6, 2], [6, 7], [11, 7], [11, 1], [13, 1]],
    blocked: [[3, 5], [8, 4], [9, 2]]
  },
  {
    id: 5,
    name: "Fortress Gate",
    waypoints: [[0, 4], [3, 4], [3, 1], [8, 1], [8, 4], [13, 4]],
    blocked: [[5, 3], [5, 6], [10, 2], [10, 6]]
  },
  {
    id: 6,
    name: "Zigzag Trench",
    waypoints: [[0, 1], [2, 1], [2, 6], [5, 6], [5, 2], [9, 2], [9, 7], [13, 7]],
    blocked: [[7, 4], [11, 3]]
  },
  {
    id: 7,
    name: "Spiral Core",
    waypoints: [[0, 0], [12, 0], [12, 8], [2, 8], [2, 2], [9, 2], [9, 5], [6, 5]],
    blocked: [[4, 4], [10, 4]]
  },
  {
    id: 8,
    name: "Gauntlet",
    waypoints: [[0, 6], [4, 6], [4, 2], [8, 2], [8, 6], [13, 6]],
    blocked: [[2, 3], [6, 4], [10, 3], [11, 7]]
  },
  {
    id: 9,
    name: "Omega Citadel",
    waypoints: [[0, 4], [2, 4], [2, 1], [6, 1], [6, 7], [10, 7], [10, 2], [13, 2]],
    blocked: [[4, 4], [8, 4], [12, 5]]
  }
];

export function buildPathGrid(mapDef) {
  const pathCells = new Set();
  const blockedCells = new Set((mapDef.blocked || []).map(([c, r]) => `${c},${r}`));
  const pts = mapDef.waypoints;

  for (let i = 0; i < pts.length - 1; i++) {
    const [c1, r1] = pts[i];
    const [c2, r2] = pts[i + 1];
    const dc = Math.sign(c2 - c1);
    const dr = Math.sign(r2 - r1);
    let c = c1;
    let r = r1;
    pathCells.add(`${c},${r}`);
    while (c !== c2 || r !== r2) {
      c += dc;
      r += dr;
      pathCells.add(`${c},${r}`);
    }
  }
  return { pathCells, blockedCells };
}
