(function (global) {
  'use strict';

  const GAME_MODES = [
    { id: 'classic',   name: 'Classic',   desc: 'Play until the matrix fills up.',             targetLines: 0,  timeLimit: 0 },
    { id: 'sprint',    name: 'Sprint',    desc: 'Clear 40 lines as fast as possible.',         targetLines: 40, timeLimit: 0 },
    { id: 'ultra',     name: 'Ultra',     desc: 'Score maximum points in 120 seconds.',        targetLines: 0,  timeLimit: 120 },
    { id: 'endless',   name: 'Endless',   desc: 'Non-stop progressive speed scaling.',         targetLines: 0,  timeLimit: 0 },
    { id: 'challenge', name: 'Challenge', desc: 'Reach Level 5 and clear 25 lines in 150s.',   targetLines: 25, timeLimit: 150, targetLevel: 5 }
  ];

  const ACHIEVEMENTS = [
    { id: 'first_clear', name: 'Line Breaker',   desc: 'Clear your first horizontal line.',   check: (s) => s.totalLines >= 1 },
    { id: 'tetris_4',    name: 'Quad Surge',     desc: 'Clear 4 lines at once.',              check: (s) => s.bestQuad >= 1 },
    { id: 'combo_3',     name: 'Chain Master',   desc: 'Reach a 3x line-clear combo.',        check: (s) => s.highestCombo >= 3 },
    { id: 'score_5000',  name: 'Cyber Legend',   desc: 'Score 5,000+ points in any mode.',    check: (s) => Object.values(s.bestScores).some((v) => v >= 5000) }
  ];

  const BASE_LINE_POINTS = [0, 100, 300, 500, 800];

  function createScoringState(modeId) {
    return {
      modeId: modeId || 'classic',
      score: 0,
      lines: 0,
      level: 1,
      combo: -1,
      backToBack: false
    };
  }

  function applyLineClear(state, count) {
    if (count <= 0) {
      state.combo = -1;
      return { points: 0, leveledUp: false, isBackToBack: false, combo: 0 };
    }
    state.combo += 1;
    let base = (BASE_LINE_POINTS[count] || 800) * state.level;
    let isBackToBack = false;
    if (count === 4) {
      if (state.backToBack) {
        base = Math.floor(base * 1.5);
        isBackToBack = true;
      }
      state.backToBack = true;
    } else {
      state.backToBack = false;
    }
    const comboBonus = state.combo > 0 ? state.combo * 50 * state.level : 0;
    const points = base + comboBonus;
    state.score += points;
    state.lines += count;

    const newLevel = Math.floor(state.lines / 10) + 1;
    const leveledUp = newLevel > state.level;
    state.level = newLevel;

    return {
      points,
      leveledUp,
      isBackToBack,
      combo: state.combo
    };
  }

  function getDropIntervalMs(level, modeId) {
    const factor = modeId === 'endless' ? 0.84 : 0.88;
    return Math.max(75, Math.floor(850 * Math.pow(factor, level - 1)));
  }

  global.NEON_TETRIS_SCORING = {
    GAME_MODES,
    ACHIEVEMENTS,
    createScoringState,
    applyLineClear,
    getDropIntervalMs
  };
})(window);
