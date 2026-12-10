(function (global) {
  'use strict';

  const ACHIEVEMENTS = [
    { id: 'ach_build', name: 'Kingdom Founder', desc: 'Construct your first building.',  check: (s) => s.stats.buildingsBuilt >= 1 },
    { id: 'ach_win',   name: 'Conqueror',       desc: 'Win your first battle.',          check: (s) => s.stats.battlesWon >= 1 },
    { id: 'ach_5win',  name: 'Empire Builder',  desc: 'Conquer 5 enemy kingdoms.',       check: (s) => s.campaignCleared.length >= 5 },
    { id: 'ach_lvl3',  name: 'High Sovereign',  desc: 'Reach Kingdom Level 3.',          check: (s) => s.kingdomLevel >= 3 }
  ];

  function addXp(save, amount) {
    save.xp += amount;
    const newLevel = Math.floor(save.xp / 250) + 1;
    const leveledUp = newLevel > save.kingdomLevel;
    save.kingdomLevel = Math.max(save.kingdomLevel, newLevel);
    return leveledUp;
  }

  function checkAchievements(save) {
    const unlocked = [];
    for (const a of ACHIEVEMENTS) {
      if (!save.achievements.includes(a.id) && a.check(save)) {
        save.achievements.push(a.id);
        unlocked.push(a);
      }
    }
    return unlocked;
  }

  global.NEON_KINGDOMS_PROGRESSION = {
    ACHIEVEMENTS,
    addXp,
    checkAchievements
  };
})(window);
