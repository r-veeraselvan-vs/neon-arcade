(function (global) {
  'use strict';

  const RACE_MODES = [
    { id: 'quick',        name: 'Quick Race',    desc: 'Race 6 AI rivals on your selected track.',      opponents: 6, laps: 3 },
    { id: 'grand_prix',   name: 'Grand Prix',    desc: '3-race cup across Neon City, Desert & Crystal.',opponents: 6, laps: 3, cupSize: 3 },
    { id: 'time_trial',   name: 'Time Trial',    desc: 'Solo run to set the fastest lap record.',       opponents: 0, laps: 3 },
    { id: 'elimination',  name: 'Elimination',   desc: 'Last-place racer is eliminated every 18s!',     opponents: 6, laps: 4, elimInterval: 18 },
    { id: 'championship', name: 'Championship',  desc: 'Earn points across a 4-track neon series.',     opponents: 7, laps: 3, cupSize: 4 },
    { id: 'practice',     name: 'Practice',      desc: 'Free practice with no opponents.',              opponents: 0, laps: 99 }
  ];

  global.NEON_KART_RACE_MGR = { RACE_MODES };
})(window);
