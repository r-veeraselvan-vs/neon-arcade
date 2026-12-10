(function (global) {
  'use strict';

  const GAME_MODES = [
    { id: 'royale',   name: 'Solo Battle Royale', desc: '20 survivors. Shrinking safe zone. Last one standing wins.', enemies: 19, timeLimit: 0 },
    { id: 'practice', name: 'Practice Mode',      desc: '10 AI bots with slower zone shrink for warmups.',        enemies: 10, timeLimit: 0 },
    { id: 'survival', name: 'Survival Challenge', desc: 'Survive 15 aggressive opponents in a faster zone.',       enemies: 15, timeLimit: 0 },
    { id: 'time',     name: 'Time Attack',        desc: 'Score maximum eliminations in 90 seconds.',                enemies: 14, timeLimit: 90 },
    { id: 'custom',   name: 'Custom AI Match',    desc: '20 opponents across your chosen arena.',                   enemies: 20, timeLimit: 0 }
  ];

  const ACHIEVEMENTS = [
    { id: 'first_elim', name: 'First Elimination', desc: 'Eliminate your first arena opponent.', check: (s) => s.totalKills >= 1 },
    { id: 'first_win',  name: 'Apex Champion',     desc: 'Win a Battle Royale match.',           check: (s) => s.wins >= 1 },
    { id: 'kills_25',   name: 'Neon Hunter',       desc: 'Reach 25 total eliminations.',         check: (s) => s.totalKills >= 25 },
    { id: 'xp_1000',    name: 'Arena Veteran',     desc: 'Earn 1,000+ total XP.',                check: (s) => s.xp >= 1000 }
  ];

  function awardMatchRewards(save, result) {
    const xpEarned = 30 + result.kills * 45 + (result.victory ? 150 : 0);
    const coinsEarned = 15 + result.kills * 20 + (result.victory ? 80 : 0);
    save.xp += xpEarned;
    save.coins += coinsEarned;
    save.totalKills += result.kills;
    if (result.victory) save.wins += 1;
    save.matches += 1;
    save.history.unshift({
      mode: result.mode,
      hero: result.hero,
      kills: result.kills,
      victory: result.victory,
      date: new Date().toISOString().slice(0, 10)
    });
    if (save.history.length > 10) save.history.pop();
    return { xpEarned, coinsEarned };
  }

  global.NEON_WILD_PROGRESSION = {
    GAME_MODES,
    ACHIEVEMENTS,
    awardMatchRewards
  };
})(window);
