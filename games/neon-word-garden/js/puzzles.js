(function (global) {
  'use strict';

  const STAGES = [
    { id: 0, name: 'Sunrise Garden', bgTop: '#241438', bgBot: '#090d22', accent: '#facc15' },
    { id: 1, name: 'Crystal Forest', bgTop: '#08242e', bgBot: '#050816', accent: '#22c55e' },
    { id: 2, name: 'Ocean Garden',   bgTop: '#081b3a', bgBot: '#040714', accent: '#38bdf8' },
    { id: 3, name: 'Sky Temple',     bgTop: '#1c1240', bgBot: '#060718', accent: '#a855f7' },
    { id: 4, name: 'Cosmic Garden',  bgTop: '#2a0836', bgBot: '#05040f', accent: '#ec4899' }
  ];

  const STAGE_ROOTS = [
    // Stage 1: Sunrise Garden (20 puzzles)
    ['STAR', 'LAND', 'TIME', 'CARE', 'RATE', 'LEAF', 'ROSE', 'WARM', 'GOLD', 'WIND', 'RAIN', 'SEED', 'DAWN', 'BIRD', 'GROW', 'SOIL', 'PINE', 'PARK', 'MIST', 'GLOW'],
    // Stage 2: Crystal Forest (20 puzzles)
    ['PLANT', 'STONE', 'WATER', 'LIGHT', 'TRAIL', 'BRAVE', 'SHINE', 'FLORA', 'HEART', 'DREAM', 'CLOUD', 'SPARK', 'GREEN', 'PEARL', 'RIVER', 'STORM', 'SWEET', 'TRUST', 'FLAME', 'CROWN'],
    // Stage 3: Ocean Garden (20 puzzles)
    ['STREAM', 'GARDEN', 'SPRING', 'FOREST', 'FLOWER', 'PLANET', 'SILVER', 'GOLDEN', 'ISLAND', 'MEADOW', 'SUMMER', 'SUNSET', 'VALLEY', 'NATURE', 'CASTLE', 'TEMPLE', 'MYSTIC', 'WONDER', 'BRIGHT', 'DRAGON'],
    // Stage 4: Sky Temple (20 puzzles)
    ['CRYSTAL', 'RAINBOW', 'SUNRISE', 'HORIZON', 'MYSTERY', 'MORNING', 'HARMONY', 'LANTERN', 'EMERALD', 'DIAMOND', 'KINGDOM', 'FANTASY', 'THUNDER', 'GALAXY', 'GARDEN', 'STREAM', 'FLOWER', 'FOREST', 'PLANET', 'MEADOW'],
    // Stage 5: Cosmic Garden (20 puzzles)
    ['DIAMOND', 'EMERALD', 'SUNRISE', 'RAINBOW', 'HORIZON', 'HARMONY', 'MYSTERY', 'CRYSTAL', 'LANTERN', 'KINGDOM', 'MORNING', 'FANTASY', 'THUNDER', 'GARDEN', 'STREAM', 'PLANET', 'FLOWER', 'CASTLE', 'TEMPLE', 'WONDER']
  ];

  function canFormWord(word, letters) {
    const counts = {};
    for (const ch of letters) counts[ch] = (counts[ch] || 0) + 1;
    for (const ch of word) {
      if (!counts[ch]) return false;
      counts[ch]--;
    }
    return true;
  }

  function buildCrossword(words) {
    // Sort longest first for clean backbone
    const sorted = [...words].sort((a, b) => b.length - a.length);
    const grid = new Map(); // "r,c" -> char
    const placed = [];

    const setWord = (w, r, c, dir) => {
      for (let i = 0; i < w.length; i++) {
        const rr = dir === 'V' ? r + i : r;
        const cc = dir === 'H' ? c + i : c;
        grid.set(`${rr},${cc}`, w[i]);
      }
      placed.push({ word: w, r, c, dir });
    };

    const canPlace = (w, r, c, dir) => {
      let intersections = 0;
      for (let i = 0; i < w.length; i++) {
        const rr = dir === 'V' ? r + i : r;
        const cc = dir === 'H' ? c + i : c;
        const cur = grid.get(`${rr},${cc}`);
        if (cur !== undefined) {
          if (cur !== w[i]) return false;
          intersections++;
        } else {
          // Ensure no unintended parallel touching
          if (dir === 'H') {
            if (grid.has(`${rr - 1},${cc}`) || grid.has(`${rr + 1},${cc}`)) return false;
          } else {
            if (grid.has(`${rr},${cc - 1}`) || grid.has(`${rr},${cc + 1}`)) return false;
          }
        }
      }
      // Check before & after endpoints are empty
      if (dir === 'H') {
        if (grid.has(`${r},${c - 1}`) || grid.has(`${r},${c + w.length}`)) return false;
      } else {
        if (grid.has(`${r - 1},${c}`) || grid.has(`${r + w.length},${c}`)) return false;
      }
      return intersections >= 1;
    };

    setWord(sorted[0], 0, 0, 'H');

    for (let wi = 1; wi < sorted.length && placed.length < 7; wi++) {
      const w = sorted[wi];
      let found = false;
      for (const p of placed) {
        if (found) break;
        const tryDir = p.dir === 'H' ? 'V' : 'H';
        for (let pi = 0; pi < p.word.length && !found; pi++) {
          for (let ci = 0; ci < w.length && !found; ci++) {
            if (p.word[pi] === w[ci]) {
              const pr = p.dir === 'V' ? p.r + pi : p.r;
              const pc = p.dir === 'H' ? p.c + pi : p.c;
              const sr = tryDir === 'V' ? pr - ci : pr;
              const sc = tryDir === 'H' ? pc - ci : pc;
              if (canPlace(w, sr, sc, tryDir)) {
                setWord(w, sr, sc, tryDir);
                found = true;
              }
            }
          }
        }
      }
    }

    // Normalize coordinates to (0,0)
    let minR = Infinity, maxR = -Infinity, minC = Infinity, maxC = -Infinity;
    for (const key of grid.keys()) {
      const [r, c] = key.split(',').map(Number);
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
      if (c < minC) minC = c;
      if (c > maxC) maxC = c;
    }

    const cells = {};
    for (const [key, ch] of grid.entries()) {
      const [r, c] = key.split(',').map(Number);
      cells[`${r - minR},${c - minC}`] = ch;
    }

    const normWords = placed.map((p) => ({
      word: p.word,
      r: p.r - minR,
      c: p.c - minC,
      dir: p.dir
    }));

    return {
      rows: maxR - minR + 1,
      cols: maxC - minC + 1,
      cells,
      placed: normWords
    };
  }

  function build100Puzzles() {
    const dict = global.NEON_WORD_DICT || new Set();
    const allDict = [...dict];
    const puzzles = [];
    let id = 1;

    for (let st = 0; st < 5; st++) {
      const roots = STAGE_ROOTS[st];
      for (let i = 0; i < 20; i++) {
        const root = roots[i % roots.length];
        // Augment letters slightly for stages 3-5 if needed to guarantee rich subwords
        const letters = root.split('');
        const formable = allDict.filter((w) => canFormWord(w, letters));
        if (!formable.includes(root)) formable.unshift(root);

        const cw = buildCrossword(formable);
        const required = cw.placed.map((p) => p.word);
        const bonus = formable.filter((w) => !required.includes(w));

        puzzles.push({
          id,
          stageIdx: st,
          stageNum: i + 1,
          difficulty: st === 0 ? 'Easy' : st <= 2 ? 'Medium' : st === 3 ? 'Hard' : 'Expert',
          letters,
          crossword: cw,
          requiredWords: required,
          bonusWords: bonus
        });
        id++;
      }
    }
    return puzzles;
  }

  global.NEON_WORD_STAGES = STAGES;
  global.NEON_WORD_PUZZLES = build100Puzzles();
})(window);
