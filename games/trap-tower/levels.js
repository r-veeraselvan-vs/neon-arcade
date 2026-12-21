(function (root) {
  "use strict";

  var LEVEL_NAMES = [
    "First Steps", "Vanishing Act", "Pop-Up Surprise", "Wall Biter", "Sky Drop",
    "Trust Issues", "Runaway Exit", "Mirror Mind", "Gravity Flip", "Switch Logic",
    "Hidden Boost", "Fool's Gold", "Thin Ice", "Cyber Gale", "Key & Lock",
    "Double Bluff", "Laser Steps", "Crusher Hall", "Reversed Leap", "Wind Tunnel",
    "Fake & Vanish", "Skyward Pad", "Trap Gauntlet", "Shifting Goal", "Twin Locks",
    "Apex Drop", "Phantom Bridge", "Chaos Floor", "Master Trial", "Final Ascent"
  ];

  var TRAP_CATALOG = [
    "vanish", "appearSpike", "wallSpike", "fallingBlock", "fakePlat",
    "movingDoor", "fakeExit", "reverseZone", "gravTile", "triggerBtn",
    "jumpPad", "trickCoin", "shrinkPlat", "windZone"
  ];

  function mulberry32(a) {
    return function () {
      var t = (a += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildLevels() {
    var list = [];
    for (var i = 1; i <= 30; i++) {
      var trapType = i === 1 ? null : TRAP_CATALOG[(i - 2) % TRAP_CATALOG.length];
      var platforms = [
        { x: 24, y: 376, w: 170, h: 24 },
        { x: 230, y: 336, w: 120, h: 22 },
        { x: 390, y: 296, w: 120, h: 22 },
        { x: 550, y: 256, w: 170, h: 24 }
      ];

      // Add variety in layout by level tier
      if (i % 3 === 0) {
        platforms[1].y = 352;
        platforms[2].y = 304;
      } else if (i % 3 === 2) {
        platforms[1].w = 110;
        platforms[2].w = 110;
      }

      var traps = [];
      if (trapType === "vanish") {
        platforms[1].kind = "vanish";
        traps.push({ type: "vanish", x: 230, y: 336, w: 120, h: 22, platIdx: 1 });
      } else if (trapType === "appearSpike") {
        traps.push({ type: "appearSpike", x: 270, y: 314, w: 32, h: 22, triggerX: 225 });
      } else if (trapType === "wallSpike") {
        traps.push({ type: "wallSpike", x: 486, y: 266, w: 24, h: 24, triggerX: 410 });
      } else if (trapType === "fallingBlock") {
        traps.push({ type: "fallingBlock", x: 275, y: 60, w: 36, h: 36, triggerX: 240 });
      } else if (trapType === "fakePlat") {
        platforms.push({ x: 310, y: 246, w: 80, h: 18, kind: "fake" });
        traps.push({ type: "fakePlat", platIdx: platforms.length - 1 });
      } else if (trapType === "movingDoor") {
        traps.push({ type: "movingDoor", altX: 600, altY: 204, triggerX: 620 });
      } else if (trapType === "fakeExit") {
        traps.push({ type: "fakeExit", x: 430, y: 244, w: 30, h: 52 });
      } else if (trapType === "reverseZone") {
        traps.push({ type: "reverseZone", x: 220, y: 240, w: 140, h: 120 });
      } else if (trapType === "gravTile") {
        traps.push({ type: "gravTile", x: 395, y: 288, w: 40, h: 8 });
      } else if (trapType === "triggerBtn") {
        traps.push({ type: "triggerBtn", x: 255, y: 328, w: 26, h: 8, targetX: 440, targetY: 274 });
      } else if (trapType === "jumpPad") {
        traps.push({ type: "jumpPad", x: 260, y: 328, w: 34, h: 8 });
      } else if (trapType === "trickCoin") {
        traps.push({ type: "trickCoin", x: 320, y: 295, r: 10 });
      } else if (trapType === "shrinkPlat") {
        platforms[2].kind = "shrink";
        traps.push({ type: "shrinkPlat", platIdx: 2 });
      } else if (trapType === "windZone") {
        traps.push({ type: "windZone", x: 350, y: 180, w: 160, h: 150, fx: -95 });
      }

      // Secondary trap on harder levels (16+)
      if (i >= 16) {
        traps.push({ type: "appearSpike", x: 585, y: 234, w: 28, h: 22, triggerX: 540 });
      }

      var hasKey = i >= 15 && i % 5 === 0;
      list.push({
        id: i,
        name: LEVEL_NAMES[i - 1] || "Stage " + i,
        spawn: { x: 52, y: 340 },
        exit: { x: 668, y: 204, w: 32, h: 52, locked: hasKey },
        key: hasKey ? { x: 440, y: 262, r: 10 } : null,
        coin: { x: 285, y: 275, r: 10 },
        platforms: platforms,
        traps: traps,
        parDeaths: Math.max(1, Math.floor(i / 5) + 1)
      });
    }
    return list;
  }

  var LEVELS = buildLevels();

  function generateDailyLevel(seed) {
    var rng = mulberry32(seed);
    var t1 = TRAP_CATALOG[Math.floor(rng() * TRAP_CATALOG.length)];
    var t2 = TRAP_CATALOG[Math.floor(rng() * TRAP_CATALOG.length)];
    var platforms = [
      { x: 24, y: 376, w: 170, h: 24 },
      { x: 225, y: 336 - Math.floor(rng() * 18), w: 120, h: 22 },
      { x: 385, y: 296 - Math.floor(rng() * 18), w: 120, h: 22 },
      { x: 545, y: 256, w: 175, h: 24 }
    ];
    var traps = [];
    if (t1 === "appearSpike") traps.push({ type: "appearSpike", x: 265, y: platforms[1].y - 22, w: 28, h: 22, triggerX: 220 });
    else if (t1 === "vanish") traps.push({ type: "vanish", platIdx: 1 });
    else if (t1 === "fallingBlock") traps.push({ type: "fallingBlock", x: 275, y: 60, w: 34, h: 34, triggerX: 235 });
    else traps.push({ type: "reverseZone", x: 225, y: 230, w: 120, h: 120 });

    if (t2 === "fakeExit") traps.push({ type: "fakeExit", x: 430, y: platforms[2].y - 52, w: 30, h: 52 });
    else traps.push({ type: "windZone", x: 360, y: 180, w: 150, h: 140, fx: -85 });

    return {
      id: 0,
      name: "Daily Trick",
      spawn: { x: 52, y: 340 },
      exit: { x: 668, y: 204, w: 32, h: 52, locked: false },
      key: null,
      coin: { x: 440, y: platforms[2].y - 38, r: 10 },
      platforms: platforms,
      traps: traps,
      parDeaths: 3
    };
  }

  // BFS reachability check across platforms (max jump span <= 155px horizontal, <= 82px vertical)
  function verifyLevelReachable(lvl) {
    if (!lvl || !lvl.platforms || lvl.platforms.length === 0) return false;
    var solidPlats = lvl.platforms.filter(function (p) { return p.kind !== "fake"; });
    var startIdx = 0;
    var exitIdx = solidPlats.length - 1;
    var visited = new Array(solidPlats.length).fill(false);
    var queue = [startIdx];
    visited[startIdx] = true;

    while (queue.length > 0) {
      var cur = queue.shift();
      var p1 = solidPlats[cur];
      for (var i = 0; i < solidPlats.length; i++) {
        if (visited[i]) continue;
        var p2 = solidPlats[i];
        var hGap = Math.max(0, p2.x - (p1.x + p1.w), p1.x - (p2.x + p2.w));
        var vUp = p1.y - p2.y;
        if (hGap <= 155 && vUp <= 82) {
          visited[i] = true;
          queue.push(i);
        }
      }
    }
    return visited[exitIdx];
  }

  root.TRAP_TOWER_DATA = {
    LEVELS: LEVELS,
    generateDailyLevel: generateDailyLevel,
    verifyLevelReachable: verifyLevelReachable
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = root.TRAP_TOWER_DATA;
  }
})(typeof window !== "undefined" ? window : globalThis);
