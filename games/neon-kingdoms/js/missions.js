(function (global) {
  'use strict';

  const MISSIONS = [
    { id: 'm_build3', name: 'Architect',       desc: 'Construct or upgrade 3 buildings.', target: 3, getVal: (s) => s.stats.buildingsBuilt, rewardGold: 200, rewardCrystal: 80 },
    { id: 'm_train5', name: 'Drill Sergeant',  desc: 'Train 5 cyber troops.',             target: 5, getVal: (s) => s.stats.troopsTrained,  rewardGold: 150, rewardCrystal: 60 },
    { id: 'm_win1',   name: 'First Conquest',  desc: 'Win 1 Battle against an AI base.',  target: 1, getVal: (s) => s.stats.battlesWon,     rewardGold: 300, rewardCrystal: 120 },
    { id: 'm_win5',   name: 'Warlord',         desc: 'Win 5 Battles.',                    target: 5, getVal: (s) => s.stats.battlesWon,     rewardGold: 600, rewardCrystal: 250 }
  ];

  global.NEON_KINGDOMS_MISSIONS = { MISSIONS };
})(window);
