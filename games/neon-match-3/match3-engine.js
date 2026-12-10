(function (global) {
  'use strict';

  const SIZE = 8;
  const GEMS = ['ruby', 'sapphire', 'emerald', 'amber', 'amethyst', 'diamond'];

  function randGem() {
    return GEMS[Math.floor(Math.random() * GEMS.length)];
  }

  function cloneGrid(grid) {
    return grid.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
  }

  class Match3Engine {
    constructor() {
      this.grid = [];
      this.score = 0;
      this.movesLeft = 20;
      this.combo = 1;
      this.collectedGems = {};
      this.clearedIce = 0;
      this.clearedStone = 0;
      this.keysDropped = 0;
      this.undoStack = [];
      this.level = null;
    }

    initLevel(levelObj, mode = 'campaign') {
      this.level = levelObj;
      this.mode = mode;
      this.score = 0;
      this.movesLeft = mode === 'move' ? Math.max(12, levelObj.moves - 4) : levelObj.moves;
      this.combo = 1;
      this.collectedGems = {};
      GEMS.forEach((g) => (this.collectedGems[g] = 0));
      this.clearedIce = 0;
      this.clearedStone = 0;
      this.keysDropped = 0;
      this.undoStack = [];

      // Build 8x8 without initial 3-in-a-row matches
      this.grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          let gem = randGem();
          while (
            (c >= 2 && this.grid[r][c - 1]?.gem === gem && this.grid[r][c - 2]?.gem === gem) ||
            (r >= 2 && this.grid[r - 1][c]?.gem === gem && this.grid[r - 2][c]?.gem === gem)
          ) {
            gem = randGem();
          }
          this.grid[r][c] = { gem, special: null, obstacle: null, hp: 0, isKey: false };
        }
      }

      // Place level obstacles
      if (levelObj.obstacles) {
        levelObj.obstacles.forEach((ob) => {
          const cell = this.grid[ob.r]?.[ob.c];
          if (cell) {
            cell.obstacle = ob.kind;
            cell.hp = ob.hp || 1;
            if (ob.kind === 'stone') cell.gem = null;
          }
        });
      }

      // Place keys for key-drop levels
      if (levelObj.objective?.type === 'keys') {
        const count = levelObj.objective.count || 2;
        for (let k = 0; k < count; k++) {
          const kc = 2 + k * 2;
          if (this.grid[0][kc]) {
            this.grid[0][kc] = { gem: 'key', special: null, obstacle: null, hp: 0, isKey: true };
          }
        }
      }

      if (this.findValidMoves().length === 0) {
        this.shuffleBoard();
      }
    }

    canSwap(r1, c1, r2, c2) {
      if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return false;
      const a = this.grid[r1]?.[c1];
      const b = this.grid[r2]?.[c2];
      if (!a || !b) return false;
      if (a.obstacle === 'stone' || b.obstacle === 'stone') return false;
      if (a.obstacle === 'locked' || b.obstacle === 'locked') return false;
      return true;
    }

    findMatches() {
      const horiz = [];
      const vert = [];

      for (let r = 0; r < SIZE; r++) {
        let run = [];
        for (let c = 0; c < SIZE; c++) {
          const cell = this.grid[r][c];
          const g = cell && !cell.isKey && cell.obstacle !== 'stone' ? cell.gem : null;
          if (g && run.length > 0 && run[0].gem === g) {
            run.push({ r, c, gem: g });
          } else {
            if (run.length >= 3) horiz.push(run);
            run = g ? [{ r, c, gem: g }] : [];
          }
        }
        if (run.length >= 3) horiz.push(run);
      }

      for (let c = 0; c < SIZE; c++) {
        let run = [];
        for (let r = 0; r < SIZE; r++) {
          const cell = this.grid[r][c];
          const g = cell && !cell.isKey && cell.obstacle !== 'stone' ? cell.gem : null;
          if (g && run.length > 0 && run[0].gem === g) {
            run.push({ r, c, gem: g });
          } else {
            if (run.length >= 3) vert.push(run);
            run = g ? [{ r, c, gem: g }] : [];
          }
        }
        if (run.length >= 3) vert.push(run);
      }

      return { horiz, vert };
    }

    findValidMoves() {
      const moves = [];
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          for (const [dr, dc] of [[0, 1], [1, 0]]) {
            const nr = r + dr, nc = c + dc;
            if (nr < SIZE && nc < SIZE && this.canSwap(r, c, nr, nc)) {
              const a = this.grid[r][c], b = this.grid[nr][nc];
              if (a.special || b.special) {
                if (a.special === 'rainbow' || b.special === 'rainbow' || (a.special && b.special)) {
                  moves.push({ r1: r, c1: c, r2: nr, c2: nc });
                  continue;
                }
              }
              this.grid[r][c] = b;
              this.grid[nr][nc] = a;
              const { horiz, vert } = this.findMatches();
              this.grid[r][c] = a;
              this.grid[nr][nc] = b;
              if (horiz.length > 0 || vert.length > 0) {
                moves.push({ r1: r, c1: c, r2: nr, c2: nc });
              }
            }
          }
        }
      }
      return moves;
    }

    shuffleBoard() {
      const movable = [];
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          const cell = this.grid[r][c];
          if (cell && cell.obstacle !== 'stone' && !cell.isKey) {
            movable.push(cell.gem);
          }
        }
      }
      for (let i = movable.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [movable[i], movable[j]] = [movable[j], movable[i]];
      }
      let idx = 0;
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          const cell = this.grid[r][c];
          if (cell && cell.obstacle !== 'stone' && !cell.isKey) {
            cell.gem = movable[idx++];
          }
        }
      }
      if (this.findValidMoves().length === 0) {
        // Guarantee a valid move at (0,0)-(0,1)
        this.grid[0][0].gem = 'ruby';
        this.grid[0][1].gem = 'sapphire';
        this.grid[0][2].gem = 'ruby';
        this.grid[0][3].gem = 'ruby';
      }
    }

    _pushUndo() {
      this.undoStack.push({
        grid: cloneGrid(this.grid),
        score: this.score,
        movesLeft: this.movesLeft,
        collectedGems: { ...this.collectedGems },
        clearedIce: this.clearedIce,
        clearedStone: this.clearedStone,
        keysDropped: this.keysDropped
      });
      if (this.undoStack.length > 10) this.undoStack.shift();
    }

    undo() {
      const snap = this.undoStack.pop();
      if (!snap) return false;
      this.grid = snap.grid;
      this.score = snap.score;
      this.movesLeft = snap.movesLeft;
      this.collectedGems = snap.collectedGems;
      this.clearedIce = snap.clearedIce;
      this.clearedStone = snap.clearedStone;
      this.keysDropped = snap.keysDropped;
      return true;
    }

    swap(r1, c1, r2, c2) {
      if (!this.canSwap(r1, c1, r2, c2)) return { valid: false };
      this._pushUndo();

      const a = this.grid[r1][c1];
      const b = this.grid[r2][c2];
      this.grid[r1][c1] = b;
      this.grid[r2][c2] = a;

      // Special-tile combinations!
      if ((a.special && b.special) || a.special === 'rainbow' || b.special === 'rainbow') {
        if (this.mode === 'campaign' || this.mode === 'move') this.movesLeft--;
        this.combo = 1;
        this._triggerSpecialCombo(r1, c1, r2, c2);
        this._applyGravityAndRefill();
        const cascades = this._resolveCascades();
        return { valid: true, cascades, specialCombo: true };
      }

      const { horiz, vert } = this.findMatches();
      if (horiz.length === 0 && vert.length === 0) {
        // Revert invalid swap
        this.grid[r1][c1] = a;
        this.grid[r2][c2] = b;
        this.undoStack.pop();
        return { valid: false };
      }

      if (this.mode === 'campaign' || this.mode === 'move') this.movesLeft--;
      this.combo = 1;
      const cascades = this._resolveCascades({ r: r2, c: c2 });
      if (this.findValidMoves().length === 0) this.shuffleBoard();
      return { valid: true, cascades };
    }

    _triggerSpecialCombo(r1, c1, r2, c2) {
      const a = this.grid[r1][c1];
      const b = this.grid[r2][c2];
      const toClear = new Set();
      const mark = (r, c) => { if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) toClear.add(`${r},${c}`); };

      if (a.special === 'rainbow' && b.special === 'rainbow') {
        for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) mark(r, c);
      } else if (a.special === 'rainbow' || b.special === 'rainbow') {
        const targetGem = a.special === 'rainbow' ? b.gem : a.gem;
        mark(r1, c1); mark(r2, c2);
        for (let r = 0; r < SIZE; r++) {
          for (let c = 0; c < SIZE; c++) {
            if (this.grid[r][c]?.gem === targetGem) mark(r, c);
          }
        }
      } else if (a.special === 'bomb' && b.special === 'bomb') {
        for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) mark(r2 + dr, c2 + dc);
      } else {
        // Line/Col/Cross/Mega combos
        for (let i = 0; i < SIZE; i++) { mark(r2, i); mark(i, c2); }
        if (a.special === 'bomb' || b.special === 'bomb') {
          for (let i = 0; i < SIZE; i++) { mark(r2 - 1, i); mark(r2 + 1, i); mark(i, c2 - 1); mark(i, c2 + 1); }
        }
      }
      this._clearSet(toClear);
      this.score += 150;
    }

    _resolveCascades(pivot = null) {
      let cascades = 0;
      while (true) {
        const { horiz, vert } = this.findMatches();
        if (horiz.length === 0 && vert.length === 0) break;
        cascades++;

        const toClear = new Set();
        const spawns = [];

        const hCoords = new Set();
        horiz.forEach((run) => {
          run.forEach((p) => { hCoords.add(`${p.r},${p.c}`); toClear.add(`${p.r},${p.c}`); });
          if (run.length === 4) {
            spawns.push({ r: pivot && run.some((p) => p.r === pivot.r && p.c === pivot.c) ? pivot.r : run[1].r, c: pivot && run.some((p) => p.r === pivot.r && p.c === pivot.c) ? pivot.c : run[1].c, gem: run[0].gem, special: 'col' });
            this.score += 60 * this.combo;
          } else if (run.length >= 5) {
            spawns.push({ r: run[2].r, c: run[2].c, gem: run[0].gem, special: 'rainbow' });
            this.score += 100 * this.combo;
          } else {
            this.score += 30 * this.combo;
          }
        });

        vert.forEach((run) => {
          let intersect = null;
          run.forEach((p) => {
            if (hCoords.has(`${p.r},${p.c}`)) intersect = p;
            toClear.add(`${p.r},${p.c}`);
          });
          if (intersect) {
            spawns.push({ r: intersect.r, c: intersect.c, gem: run[0].gem, special: 'bomb' });
            this.score += 80 * this.combo;
          } else if (run.length === 4) {
            spawns.push({ r: run[1].r, c: run[1].c, gem: run[0].gem, special: 'row' });
            this.score += 60 * this.combo;
          } else if (run.length >= 5) {
            spawns.push({ r: run[2].r, c: run[2].c, gem: run[0].gem, special: 'mega' });
            this.score += 100 * this.combo;
          } else {
            this.score += 30 * this.combo;
          }
        });

        this._clearSet(toClear);
        spawns.forEach((sp) => {
          this.grid[sp.r][sp.c] = { gem: sp.gem, special: sp.special, obstacle: null, hp: 0, isKey: false };
        });

        this._applyGravityAndRefill();
        this.combo++;
      }
      return cascades;
    }

    _clearSet(coordSet) {
      const queue = [...coordSet];
      const visited = new Set();

      while (queue.length) {
        const key = queue.shift();
        if (visited.has(key)) continue;
        visited.add(key);

        const [r, c] = key.split(',').map(Number);
        const cell = this.grid[r]?.[c];
        if (!cell) continue;

        // Damage adjacent stone/locked obstacles
        for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
          const ar = r + dr, ac = c + dc;
          const adj = this.grid[ar]?.[ac];
          if (adj && (adj.obstacle === 'stone' || adj.obstacle === 'locked')) {
            adj.hp--;
            if (adj.hp <= 0) {
              if (adj.obstacle === 'stone') {
                this.clearedStone++;
                this.grid[ar][ac] = null;
              } else {
                adj.obstacle = null;
              }
              this.score += 40;
            }
          }
        }

        if (cell.obstacle === 'ice' || cell.obstacle === 'sticky') {
          if (cell.obstacle === 'ice') this.clearedIce++;
          cell.obstacle = null;
          cell.hp = 0;
        }

        if (cell.special === 'row') {
          for (let cc = 0; cc < SIZE; cc++) queue.push(`${r},${cc}`);
          this.score += 45;
        } else if (cell.special === 'col') {
          for (let rr = 0; rr < SIZE; rr++) queue.push(`${rr},${c}`);
          this.score += 45;
        } else if (cell.special === 'bomb') {
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            if (r + dr >= 0 && r + dr < SIZE && c + dc >= 0 && c + dc < SIZE) queue.push(`${r + dr},${c + dc}`);
          }
          this.score += 65;
        } else if (cell.special === 'cross') {
          for (let i = 0; i < SIZE; i++) { queue.push(`${r},${i}`); queue.push(`${i},${c}`); }
          this.score += 80;
        } else if (cell.special === 'mega') {
          for (let rr = 0; rr < SIZE; rr++) {
            for (let cc = 0; cc < SIZE; cc++) {
              if (this.grid[rr][cc]?.gem === cell.gem) queue.push(`${rr},${cc}`);
            }
          }
          this.score += 100;
        }

        if (cell.gem && this.collectedGems[cell.gem] !== undefined) {
          this.collectedGems[cell.gem]++;
        }
        if (!cell.isKey && cell.obstacle !== 'stone') {
          this.grid[r][c] = null;
        }
      }
    }

    _applyGravityAndRefill() {
      for (let c = 0; c < SIZE; c++) {
        let writeR = SIZE - 1;
        for (let r = SIZE - 1; r >= 0; r--) {
          const cell = this.grid[r][c];
          if (cell && cell.obstacle === 'stone') {
            writeR = r - 1;
          } else if (cell) {
            if (r !== writeR) {
              this.grid[writeR][c] = cell;
              this.grid[r][c] = null;
            }
            writeR--;
          }
        }
        for (let r = writeR; r >= 0; r--) {
          if (this.grid[r][c] && this.grid[r][c].obstacle === 'stone') continue;
          if (!this.grid[r][c]) {
            this.grid[r][c] = { gem: randGem(), special: null, obstacle: null, hp: 0, isKey: false };
          }
        }
      }

      // Check keys reaching bottom row
      for (let c = 0; c < SIZE; c++) {
        const bot = this.grid[SIZE - 1][c];
        if (bot && bot.isKey) {
          this.keysDropped++;
          this.score += 150;
          this.grid[SIZE - 1][c] = { gem: randGem(), special: null, obstacle: null, hp: 0, isKey: false };
        }
      }
    }

    useHammer(r, c) {
      const cell = this.grid[r]?.[c];
      if (!cell) return false;
      this._clearSet(new Set([`${r},${c}`]));
      this._applyGravityAndRefill();
      this._resolveCascades();
      return true;
    }

    getObjectiveProgress() {
      const obj = this.level?.objective;
      if (!obj) return { done: false, pct: 0, text: '' };
      if (obj.type === 'score') {
        return { done: this.score >= obj.target, pct: Math.min(100, Math.round((this.score / obj.target) * 100)), text: `${this.score}/${obj.target}` };
      }
      if (obj.type === 'collect') {
        const cur = this.collectedGems[obj.gem] || 0;
        return { done: cur >= obj.count, pct: Math.min(100, Math.round((cur / obj.count) * 100)), text: `${cur}/${obj.count}` };
      }
      if (obj.type === 'ice') {
        return { done: this.clearedIce >= obj.count, pct: Math.min(100, Math.round((this.clearedIce / obj.count) * 100)), text: `${this.clearedIce}/${obj.count}` };
      }
      if (obj.type === 'stone') {
        return { done: this.clearedStone >= obj.count, pct: Math.min(100, Math.round((this.clearedStone / obj.count) * 100)), text: `${this.clearedStone}/${obj.count}` };
      }
      if (obj.type === 'keys') {
        return { done: this.keysDropped >= obj.count, pct: Math.min(100, Math.round((this.keysDropped / obj.count) * 100)), text: `${this.keysDropped}/${obj.count}` };
      }
      return { done: false, pct: 0, text: '' };
    }
  }

  global.NeonMatch3Engine = Match3Engine;
})(window);
