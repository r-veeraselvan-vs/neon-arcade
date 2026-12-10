(function (global) {
  'use strict';

  function updateLapProgress(racer, track, totalLaps, elapsedMs) {
    if (racer.eliminated || racer.finished) return { lapCompleted: false, raceFinished: false };

    const wps = track.waypoints;
    const target = wps[racer.nextCheckpoint];
    const dist = Math.hypot(racer.x - target.x, racer.y - target.y);
    let lapCompleted = false;
    let raceFinished = false;

    if (dist < track.roadHalfWidth + 45) {
      racer.nextCheckpoint = (racer.nextCheckpoint + 1) % wps.length;
      if (racer.nextCheckpoint === 1) {
        racer.lap += 1;
        lapCompleted = true;
        if (racer.lap > totalLaps) {
          racer.lap = totalLaps;
          racer.finished = true;
          racer.finishTimeMs = elapsedMs;
          raceFinished = true;
        }
      }
    }

    const cpProgress = racer.nextCheckpoint === 0 ? wps.length : racer.nextCheckpoint;
    racer.progressScore = (racer.finished ? totalLaps + 1 : racer.lap) * 10000 + cpProgress * 100 - dist * 0.1;
    return { lapCompleted, raceFinished };
  }

  function getStandings(racers) {
    return racers
      .slice()
      .sort((a, b) => {
        if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
        if (a.finished && b.finished) return a.finishTimeMs - b.finishTimeMs;
        return b.progressScore - a.progressScore;
      });
  }

  global.NEON_KART_LAP_MANAGER = {
    updateLapProgress,
    getStandings
  };
})(window);
