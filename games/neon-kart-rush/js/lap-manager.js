(function (global) {
  'use strict';

  function updateLapProgress(racer, track, totalLaps, elapsedMs) {
    if (racer.eliminated || racer.finished) return { lapCompleted: false, raceFinished: false };

    const len = track.trackLength;
    let lapCompleted = false;
    let raceFinished = false;

    const frac = ((racer.z % len) + len) % len / len;
    if (frac > 0.2 && frac < 0.45) racer.checkpointMask |= 1;
    if (frac > 0.45 && frac < 0.72) racer.checkpointMask |= 2;
    if (frac > 0.72 && frac < 0.96) racer.checkpointMask |= 4;

    if (racer.z >= len) {
      racer.z -= len;
      if (racer.checkpointMask === 7) {
        racer.checkpointMask = 0;
        racer.lap += 1;
        lapCompleted = true;
        if (racer.lap > totalLaps) {
          racer.lap = totalLaps;
          racer.finished = true;
          racer.finishTimeMs = elapsedMs;
          raceFinished = true;
        }
      }
    } else if (racer.z < 0) {
      racer.z += len;
    }

    racer.totalZ = (racer.finished ? totalLaps + 1 : racer.lap - 1) * len + racer.z;
    return { lapCompleted, raceFinished };
  }

  function getStandings(racers) {
    return racers
      .slice()
      .sort((a, b) => {
        if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
        if (a.finished && b.finished) return a.finishTimeMs - b.finishTimeMs;
        return b.totalZ - a.totalZ;
      });
  }

  global.NEON_KART_LAP_MANAGER = {
    updateLapProgress,
    getStandings
  };
})(window);
