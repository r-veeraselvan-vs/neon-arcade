/* ==========================================================================
   NEON QUEST – CYBER RUNNER — 4 Worlds x 5 Levels + Bosses
   ========================================================================== */

export const WORLDS = [
  {
    id: 0,
    name: "Cyber City",
    subtitle: "Neon Skyline",
    bgTop: "#050b1f",
    bgBottom: "#0a1638",
    accent: "#00f3ff",
    boss: { name: "CYBER ENFORCER", hp: 140, color: "#00f3ff", speed: 130 }
  },
  {
    id: 1,
    name: "Neon Jungle",
    subtitle: "Bio-Electric Canopy",
    bgTop: "#041614",
    bgBottom: "#092b24",
    accent: "#00ff88",
    boss: { name: "VENOM DRONE", hp: 180, color: "#00ff88", speed: 155 }
  },
  {
    id: 2,
    name: "Lava Core",
    subtitle: "Thermal Reactor",
    bgTop: "#1a0808",
    bgBottom: "#35100c",
    accent: "#f97316",
    boss: { name: "MAGMA TITAN", hp: 230, color: "#f97316", speed: 140 }
  },
  {
    id: 3,
    name: "Digital Fortress",
    subtitle: "Mainframe Citadel",
    bgTop: "#120624",
    bgBottom: "#250b45",
    accent: "#ff2a85",
    boss: { name: "OMEGA OVERLORD", hp: 290, color: "#ff2a85", speed: 175 }
  }
];

function buildStandardLevel(worldIdx, stageIdx) {
  const w = WORLDS[worldIdx];
  const isBoss = stageIdx === 4;
  const globalIdx = worldIdx * 5 + stageIdx;
  const width = isBoss ? 920 : 1950 + stageIdx * 180;

  const platforms = [
    { x: 0, y: 440, w: 340, h: 60, type: "solid" }
  ];
  const hazards = [];
  const collectibles = [];
  const enemies = [];

  if (isBoss) {
    platforms.push({ x: 0, y: 440, w: 920, h: 60, type: "solid" });
    platforms.push({ x: 140, y: 330, w: 150, h: 18, type: "solid" });
    platforms.push({ x: 630, y: 330, w: 150, h: 18, type: "solid" });
    platforms.push({ x: 370, y: 245, w: 180, h: 18, type: "moving", rangeX: 70, speed: 60 });

    collectibles.push(
      { x: 205, y: 295, type: "crystal" },
      { x: 700, y: 295, type: "crystal" },
      { x: 460, y: 210, type: "shield" },
      { x: 460, y: 405, type: "health" }
    );

    return {
      index: globalIdx,
      worldIdx,
      stageIdx,
      name: `${w.name} — Boss`,
      width,
      isBoss: true,
      bossDef: { ...w.boss, x: 700, y: 365 },
      requiresKey: false,
      spawn: { x: 80, y: 380 },
      portal: { x: 840, y: 370 },
      platforms,
      hazards,
      collectibles,
      enemies
    };
  }

  // Build progressive platforming path
  let curX = 360;
  let curY = 420;
  const segments = 6 + stageIdx;

  for (let s = 0; s < segments; s++) {
    const gap = 75 + ((s + stageIdx) % 3) * 28;
    curX += gap;
    curY = Math.max(210, Math.min(430, curY + ((s % 2 === 0 ? -1 : 1) * (45 + (s % 3) * 20))));
    const pw = 170 + ((s + worldIdx) % 3) * 40;

    let pType = "solid";
    if (worldIdx >= 1 && s % 3 === 1) pType = "moving";
    else if (worldIdx >= 2 && s % 4 === 2) pType = "falling";

    platforms.push({
      x: curX,
      y: curY,
      w: pw,
      h: 20,
      type: pType,
      rangeX: pType === "moving" ? 55 : 0,
      speed: 55 + worldIdx * 10
    });

    // Collectibles on platform
    collectibles.push({ x: curX + pw * 0.35, y: curY - 32, type: "crystal" });
    if (s % 2 === 1) collectibles.push({ x: curX + pw * 0.65, y: curY - 32, type: "coin" });

    // Hazards (spikes or lasers)
    if (s >= 1 && s < segments - 1) {
      if (s % 2 === 0) {
        hazards.push({ x: curX + pw * 0.5 - 18, y: curY - 14, w: 36, h: 14, type: "spike" });
      } else if (worldIdx >= 1) {
        hazards.push({ x: curX + pw * 0.5, y: curY - 90, w: 10, h: 86, type: "laser", period: 2.6 });
      }
    }

    // Enemies
    if (s >= 1 && (s + stageIdx) % 2 === 0) {
      const eKinds = ["patrol", "drone", "turret", "shielded", "elite"];
      const kind = eKinds[Math.min(eKinds.length - 1, (s + worldIdx) % (worldIdx + 2))];
      enemies.push({
        kind,
        x: curX + pw * 0.5,
        y: kind === "drone" ? curY - 75 : curY - 24,
        minX: curX + 16,
        maxX: curX + pw - 16,
        hp: kind === "shielded" || kind === "elite" ? 2 : 1,
        vx: (60 + worldIdx * 15) * (s % 2 === 0 ? 1 : -1)
      });
    }

    curX += pw;
  }

  // Final portal platform
  const endX = curX + 85;
  platforms.push({ x: endX, y: 380, w: 220, h: 60, type: "solid" });

  // Place Key on mid-late platform when stageIdx >= 2
  const requiresKey = stageIdx >= 2;
  if (requiresKey) {
    const midPlat = platforms[Math.floor(platforms.length * 0.6)];
    collectibles.push({ x: midPlat.x + midPlat.w / 2, y: midPlat.y - 42, type: "key" });
  }

  // Bonus health / shield pickup
  const earlyPlat = platforms[Math.min(2, platforms.length - 1)];
  collectibles.push({ x: earlyPlat.x + earlyPlat.w / 2, y: earlyPlat.y - 38, type: stageIdx % 2 === 0 ? "shield" : "health" });

  return {
    index: globalIdx,
    worldIdx,
    stageIdx,
    name: `${w.name} ${stageIdx + 1}`,
    width: endX + 240,
    isBoss: false,
    bossDef: null,
    requiresKey,
    spawn: { x: 70, y: 380 },
    portal: { x: endX + 150, y: 312 },
    platforms,
    hazards,
    collectibles,
    enemies
  };
}

export const LEVELS = [];
for (let w = 0; w < 4; w++) {
  for (let s = 0; s < 5; s++) {
    LEVELS.push(buildStandardLevel(w, s));
  }
}
