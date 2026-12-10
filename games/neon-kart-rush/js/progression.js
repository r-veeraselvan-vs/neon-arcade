(function (global) {
  'use strict';

  const ACHIEVEMENTS = [
    { id: 'first_race', name: 'Rookie Racer',    desc: 'Complete your first race.',         check: (s) => s.races >= 1 },
    { id: 'first_win',  name: 'Podium Champion', desc: 'Finish 1st place in any race.',     check: (s) => s.wins >= 1 },
    { id: 'wins_5',     name: 'Neon Legend',     desc: 'Win 5 races.',                      check: (s) => s.wins >= 5 },
    { id: 'karts_4',    name: 'Garage Collector',desc: 'Unlock 4 or more karts.',           check: (s) => s.unlockedKarts.length >= 4 }
  ];

  function awardRaceRewards(save, position, trackId, lapTimeMs) {
    const coinsEarned = Math.max(25, 160 - (position - 1) * 20);
    save.coins += coinsEarned;
    save.races += 1;
    if (position === 1) save.wins += 1;

    if (lapTimeMs && (!save.bestLapsMs[trackId] || lapTimeMs < save.bestLapsMs[trackId])) {
      save.bestLapsMs[trackId] = lapTimeMs;
    }

    const unlocked = [];
    for (const a of ACHIEVEMENTS) {
      if (!save.achievements.includes(a.id) && a.check(save)) {
        save.achievements.push(a.id);
        unlocked.push(a);
      }
    }
    return { coinsEarned, unlocked };
  }

  global.NEON_KART_PROGRESSION = {
    ACHIEVEMENTS,
    awardRaceRewards
  };
})(window);
