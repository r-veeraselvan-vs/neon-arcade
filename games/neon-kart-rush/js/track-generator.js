(function (global) {
  'use strict';

  const SEG_LEN = 200;
  const ROAD_HALF_WIDTH = 1000;

  function buildTrack(theme) {
    const segments = [];
    const totalSegs = 480;

    function addSection(count, curve, hillAmp) {
      const startIdx = segments.length;
      for (let i = 0; i < count; i++) {
        const idx = startIdx + i;
        const y = Math.sin((idx / totalSegs) * Math.PI * 6) * (hillAmp || 900);
        const sprites = [];

        // Trackside scenery every few segments
        if (idx % 5 === 0) {
          sprites.push({ offset: -1.45 - (idx % 3) * 0.25, kind: theme.scenery, scale: 1.0 + (idx % 2) * 0.25 });
          sprites.push({ offset: 1.45 + ((idx + 1) % 3) * 0.25, kind: theme.scenery, scale: 1.0 + ((idx + 1) % 2) * 0.25 });
        }
        if (idx % 28 === 10) {
          sprites.push({ offset: -1.25, kind: 'billboard', scale: 1.1 });
        }
        if (idx % 36 === 18) {
          sprites.push({ offset: 1.3, kind: 'stand', scale: 1.2 });
        }

        segments.push({
          index: idx,
          z: idx * SEG_LEN,
          y,
          curve,
          sprites,
          boostPad: idx % 75 === 22 ? { x: ((idx % 2 === 0) ? -0.35 : 0.35) } : null,
          itemBox: idx % 60 === 35 ? { x: ((idx % 3) - 1) * 0.45, cooldown: 0 } : null,
          obstacle: (idx > 25 && idx % 88 === 44) ? { x: ((idx % 2 === 0) ? 0.52 : -0.52) } : null
        });
      }
    }

    // Varied circuit sections: straight, sweeping right, S-curve, uphill hairpin, chicane, final straight
    addSection(45, 0, 400);
    addSection(55, 2.2, 850);
    addSection(40, -1.6, 1100);
    addSection(50, 3.2, 700);
    addSection(40, 0, 500);
    addSection(60, -2.8, 1200);
    addSection(50, 1.9, 900);
    addSection(50, -3.4, 1000);
    addSection(45, 1.4, 600);
    addSection(45, 0, 300);

    const trackLength = segments.length * SEG_LEN;

    // 2D minimap loop points derived by integrating segment angles
    const minimapPts = [];
    let mx = 0;
    let my = 0;
    let mAngle = 0;
    for (let i = 0; i < segments.length; i += 6) {
      mAngle += segments[i].curve * 0.045;
      mx += Math.cos(mAngle) * 14;
      my += Math.sin(mAngle) * 14;
      minimapPts.push({ x: mx, y: my });
    }

    return {
      theme,
      segLength: SEG_LEN,
      roadWidth: ROAD_HALF_WIDTH,
      segments,
      trackLength,
      minimapPts,
      mines: []
    };
  }

  function getSegmentAt(track, z) {
    const len = track.segments.length;
    const wrapped = ((z % track.trackLength) + track.trackLength) % track.trackLength;
    const idx = Math.floor(wrapped / track.segLength) % len;
    return track.segments[idx];
  }

  global.NEON_KART_TRACK_GEN = {
    SEG_LEN,
    ROAD_HALF_WIDTH,
    buildTrack,
    getSegmentAt
  };
})(window);
