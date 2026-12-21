(function (root) {
  "use strict";

  var STORAGE_KEY = "neonSudoku_state";
  var DIFF_TARGETS = { easy: 40, medium: 34, hard: 28, expert: 24 };

  function boxOf(r, c) {
    return ((r / 3) | 0) * 3 + ((c / 3) | 0);
  }

  function hashSeed(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(a) {
    return function () {
      var t = (a += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffleArr(arr, rng) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function popCount(x) {
    var c = 0;
    while (x) {
      x &= x - 1;
      c++;
    }
    return c;
  }

  function countSolutions(board, limit) {
    var lim = limit || 2;
    var rows = new Int32Array(9);
    var cols = new Int32Array(9);
    var boxes = new Int32Array(9);

    for (var i = 0; i < 81; i++) {
      var v = board[i];
      if (v !== 0) {
        var r = (i / 9) | 0;
        var c = i % 9;
        var bit = 1 << v;
        if ((rows[r] & bit) || (cols[c] & bit) || (boxes[boxOf(r, c)] & bit)) return 0;
        rows[r] |= bit;
        cols[c] |= bit;
        boxes[boxOf(r, c)] |= bit;
      }
    }

    var ALL = 0x3fe; // bits 1..9
    function dfs() {
      var bestIdx = -1;
      var bestMask = 0;
      var bestCount = 10;

      for (var i = 0; i < 81; i++) {
        if (board[i] === 0) {
          var r = (i / 9) | 0;
          var c = i % 9;
          var avail = ALL & ~(rows[r] | cols[c] | boxes[boxOf(r, c)]);
          var cnt = popCount(avail);
          if (cnt === 0) return 0;
          if (cnt < bestCount) {
            bestCount = cnt;
            bestIdx = i;
            bestMask = avail;
            if (cnt === 1) break;
          }
        }
      }

      if (bestIdx === -1) return 1;

      var r = (bestIdx / 9) | 0;
      var c = bestIdx % 9;
      var b = boxOf(r, c);
      var total = 0;

      for (var d = 1; d <= 9; d++) {
        var bit = 1 << d;
        if (bestMask & bit) {
          board[bestIdx] = d;
          rows[r] |= bit;
          cols[c] |= bit;
          boxes[b] |= bit;
          total += dfs();
          board[bestIdx] = 0;
          rows[r] &= ~bit;
          cols[c] &= ~bit;
          boxes[b] &= ~bit;
          if (total >= lim) return total;
        }
      }
      return total;
    }

    return dfs();
  }

  function generateFullSolution(rng) {
    var board = new Array(81).fill(0);
    var rows = new Int32Array(9);
    var cols = new Int32Array(9);
    var boxes = new Int32Array(9);

    function fill(idx) {
      if (idx === 81) return true;
      var r = (idx / 9) | 0;
      var c = idx % 9;
      var b = boxOf(r, c);
      var digits = shuffleArr([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);
      for (var i = 0; i < 9; i++) {
        var d = digits[i];
        var bit = 1 << d;
        if (!((rows[r] | cols[c] | boxes[b]) & bit)) {
          board[idx] = d;
          rows[r] |= bit;
          cols[c] |= bit;
          boxes[b] |= bit;
          if (fill(idx + 1)) return true;
          board[idx] = 0;
          rows[r] &= ~bit;
          cols[c] &= ~bit;
          boxes[b] &= ~bit;
        }
      }
      return false;
    }

    fill(0);
    return board;
  }

  function generatePuzzle(difficulty, customRng) {
    var rng = customRng || Math.random;
    var targetGivens = DIFF_TARGETS[difficulty] || 34;
    var solution = generateFullSolution(rng);
    var puzzle = solution.slice();
    var indices = [];
    for (var i = 0; i < 81; i++) indices.push(i);
    shuffleArr(indices, rng);

    var givens = 81;
    for (var k = 0; k < indices.length && givens > targetGivens; k++) {
      var idx = indices[k];
      var backup = puzzle[idx];
      puzzle[idx] = 0;
      if (countSolutions(puzzle.slice(), 2) !== 1) {
        puzzle[idx] = backup;
      } else {
        givens--;
      }
    }

    return { puzzle: puzzle, solution: solution, givens: givens };
  }

  function isValidSolution(board) {
    if (!board || board.length !== 81) return false;
    var rows = new Int32Array(9);
    var cols = new Int32Array(9);
    var boxes = new Int32Array(9);
    for (var i = 0; i < 81; i++) {
      var v = board[i];
      if (v < 1 || v > 9) return false;
      var r = (i / 9) | 0;
      var c = i % 9;
      var bit = 1 << v;
      if ((rows[r] & bit) || (cols[c] & bit) || (boxes[boxOf(r, c)] & bit)) return false;
      rows[r] |= bit;
      cols[c] |= bit;
      boxes[boxOf(r, c)] |= bit;
    }
    return true;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      generatePuzzle: generatePuzzle,
      countSolutions: countSolutions,
      isValidSolution: isValidSolution
    };
  }

  if (typeof window === "undefined") return;

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function defaultState() {
    return {
      bestTimes: {},
      wins: 0,
      dailyCompleted: {},
      activeGame: null,
      settings: {
        highlightConflicts: true,
        soundEnabled: true,
        autoCleanNotes: true,
        leftHanded: false
      }
    };
  }

  function loadState() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      var p = JSON.parse(raw);
      if (!p || typeof p !== "object") return defaultState();
      var s = defaultState();
      if (p.bestTimes && typeof p.bestTimes === "object") s.bestTimes = p.bestTimes;
      if (Number.isFinite(p.wins) && p.wins >= 0) s.wins = Math.floor(p.wins);
      if (p.dailyCompleted && typeof p.dailyCompleted === "object") s.dailyCompleted = p.dailyCompleted;
      if (p.settings && typeof p.settings === "object") {
        s.settings.highlightConflicts = typeof p.settings.highlightConflicts === "boolean" ? p.settings.highlightConflicts : true;
        s.settings.soundEnabled = typeof p.settings.soundEnabled === "boolean" ? p.settings.soundEnabled : true;
        s.settings.autoCleanNotes = typeof p.settings.autoCleanNotes === "boolean" ? p.settings.autoCleanNotes : true;
        s.settings.leftHanded = typeof p.settings.leftHanded === "boolean" ? p.settings.leftHanded : false;
      }
      if (p.activeGame && typeof p.activeGame === "object" &&
          Array.isArray(p.activeGame.givens) && p.activeGame.givens.length === 81 &&
          Array.isArray(p.activeGame.entries) && p.activeGame.entries.length === 81 &&
          Array.isArray(p.activeGame.solution) && p.activeGame.solution.length === 81) {
        s.activeGame = p.activeGame;
      }
      return s;
    } catch (e) {
      return defaultState();
    }
  }

  function saveState(st) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
    } catch (e) {}
  }

  function AudioEngine(getSettings, isPaused) {
    this.ctx = null;
    this.getSettings = getSettings;
    this.isPaused = isPaused;
  }

  AudioEngine.prototype.unlock = function () {
    if (!this.getSettings().soundEnabled) return;
    try {
      if (!this.ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      }
      if (this.ctx.state === "suspended") this.ctx.resume();
    } catch (e) {}
  };

  AudioEngine.prototype.tone = function (f1, f2, dur, type, vol) {
    if (!this.getSettings().soundEnabled || this.isPaused() || !this.ctx || this.ctx.state !== "running") return;
    try {
      var now = this.ctx.currentTime;
      var osc = this.ctx.createOscillator();
      var g = this.ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(f1, now);
      if (f2 && f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
      g.gain.setValueAtTime(vol || 0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    } catch (e) {}
  };

  AudioEngine.prototype.click = function () { this.tone(540, 660, 0.05, "triangle", 0.1); };
  AudioEngine.prototype.place = function () { this.tone(420, 580, 0.08, "sine", 0.14); };
  AudioEngine.prototype.note = function () { this.tone(660, 740, 0.04, "sine", 0.07); };
  AudioEngine.prototype.erase = function () { this.tone(300, 220, 0.06, "triangle", 0.1); };
  AudioEngine.prototype.mistake = function () { this.tone(210, 130, 0.22, "sawtooth", 0.16); };
  AudioEngine.prototype.unit = function () { this.tone(523, 880, 0.18, "triangle", 0.16); };
  AudioEngine.prototype.hint = function () { this.tone(580, 920, 0.16, "sine", 0.15); };
  AudioEngine.prototype.win = function () {
    var self = this;
    [523, 659, 784, 1046].forEach(function (f, i) {
      setTimeout(function () { self.tone(f, f * 1.03, 0.16, "triangle", 0.18); }, i * 95);
    });
  };
  AudioEngine.prototype.gameOver = function () {
    var self = this;
    [320, 250, 180].forEach(function (f, i) {
      setTimeout(function () { self.tone(f, f * 0.85, 0.2, "sawtooth", 0.15); }, i * 120);
    });
  };

  function createNeonSudokuGame(container, options) {
    var opts = options || {};
    var state = loadState();

    var screenState = "start"; // start | playing | paused | win | gameover | howto | settings
    var mode = "classic"; // classic | daily | timed | practice
    var difficulty = "medium";
    var givens = new Array(81).fill(0);
    var solution = new Array(81).fill(0);
    var entries = new Array(81).fill(0);
    var notes = [];
    for (var ni = 0; ni < 81; ni++) notes.push([]);

    var undoStack = [];
    var redoStack = [];
    var selectedIdx = 40;
    var notesMode = false;
    var mistakes = 0;
    var maxMistakes = 3;
    var hintsLeft = 3;
    var timerSec = 0;
    var timedLimit = 600;
    var timerInterval = null;
    var destroyed = false;

    var audio = new AudioEngine(function () { return state.settings; }, function () { return screenState === "paused"; });

    container.innerHTML = [
      '<div class="ns-shell">',
      '  <div class="ns-hud">',
      '    <div class="ns-hud-top">',
      '      <div class="ns-title-group">',
      '        <span class="ns-badge" id="ns-mode-badge">MEDIUM</span>',
      '        <span class="ns-game-name">NEON SUDOKU</span>',
      '      </div>',
      '      <div class="ns-hud-actions">',
      '        <button type="button" class="ns-icon-btn" id="ns-sound-btn" aria-label="Toggle sound">🔊 Sound</button>',
      '        <button type="button" class="ns-icon-btn" id="ns-new-btn" aria-label="New game">New</button>',
      '        <button type="button" class="ns-icon-btn" id="ns-exit-btn" aria-label="Exit to arcade">Exit</button>',
      '      </div>',
      '    </div>',
      '    <div class="ns-stats">',
      '      <div class="ns-stat"><span class="ns-stat-label">Diff</span><span class="ns-stat-val" id="ns-diff-val">Med</span></div>',
      '      <div class="ns-stat"><span class="ns-stat-label">Time</span><span class="ns-stat-val" id="ns-time-val">0:00</span></div>',
      '      <div class="ns-stat"><span class="ns-stat-label">Mistakes</span><span class="ns-stat-val ns-hearts" id="ns-mistakes-val">♥♥♥</span></div>',
      '      <div class="ns-stat"><span class="ns-stat-label">Best</span><span class="ns-stat-val" id="ns-best-val">--</span></div>',
      '    </div>',
      '  </div>',
      '  <div class="ns-play-area" id="ns-play-area">',
      '    <div class="ns-board-wrap">',
      '      <div class="ns-board" id="ns-board" role="grid" aria-label="9 by 9 Sudoku grid"></div>',
      '      <canvas class="ns-confetti" id="ns-confetti"></canvas>',
      '      <div class="ns-overlay" id="ns-overlay"><div class="ns-modal" id="ns-modal"></div></div>',
      '    </div>',
      '    <div class="ns-controls-wrap">',
      '      <div class="ns-tools-row">',
      '        <button type="button" class="ns-tool-btn" id="ns-notes-btn" aria-pressed="false"><span>✏️</span><span>Notes</span></button>',
      '        <button type="button" class="ns-tool-btn" id="ns-erase-btn"><span>⌫</span><span>Erase</span></button>',
      '        <button type="button" class="ns-tool-btn" id="ns-undo-btn"><span>↶</span><span>Undo</span></button>',
      '        <button type="button" class="ns-tool-btn" id="ns-redo-btn"><span>↷</span><span>Redo</span></button>',
      '        <button type="button" class="ns-tool-btn" id="ns-hint-btn"><span>💡</span><span id="ns-hint-lbl">Hint (3)</span></button>',
      '        <button type="button" class="ns-tool-btn" id="ns-pause-btn"><span>⏸</span><span>Pause</span></button>',
      '      </div>',
      '      <div class="ns-numpad" id="ns-numpad" aria-label="Number pad 1 to 9"></div>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join("\n");

    var els = {
      modeBadge: container.querySelector("#ns-mode-badge"),
      soundBtn: container.querySelector("#ns-sound-btn"),
      newBtn: container.querySelector("#ns-new-btn"),
      exitBtn: container.querySelector("#ns-exit-btn"),
      diffVal: container.querySelector("#ns-diff-val"),
      timeVal: container.querySelector("#ns-time-val"),
      mistakesVal: container.querySelector("#ns-mistakes-val"),
      bestVal: container.querySelector("#ns-best-val"),
      playArea: container.querySelector("#ns-play-area"),
      board: container.querySelector("#ns-board"),
      confetti: container.querySelector("#ns-confetti"),
      overlay: container.querySelector("#ns-overlay"),
      modal: container.querySelector("#ns-modal"),
      notesBtn: container.querySelector("#ns-notes-btn"),
      eraseBtn: container.querySelector("#ns-erase-btn"),
      undoBtn: container.querySelector("#ns-undo-btn"),
      redoBtn: container.querySelector("#ns-redo-btn"),
      hintBtn: container.querySelector("#ns-hint-btn"),
      hintLbl: container.querySelector("#ns-hint-lbl"),
      pauseBtn: container.querySelector("#ns-pause-btn"),
      numpad: container.querySelector("#ns-numpad")
    };

    var cellEls = [];
    for (var i = 0; i < 81; i++) {
      var r = (i / 9) | 0;
      var c = i % 9;
      var div = document.createElement("button");
      div.type = "button";
      div.className = "ns-cell";
      div.setAttribute("data-idx", String(i));
      div.setAttribute("data-r", String(r));
      div.setAttribute("data-c", String(c));
      div.setAttribute("role", "gridcell");
      els.board.appendChild(div);
      cellEls.push(div);
    }

    var numBtns = [];
    for (var d = 1; d <= 9; d++) {
      var nb = document.createElement("button");
      nb.type = "button";
      nb.className = "ns-num-btn";
      nb.setAttribute("data-num", String(d));
      nb.setAttribute("aria-label", "Enter digit " + d);
      nb.innerHTML = "<span>" + d + "</span><small>9</small>";
      els.numpad.appendChild(nb);
      numBtns.push(nb);
    }

    function formatTime(sec) {
      var s = Math.max(0, Math.floor(sec));
      return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    }

    function saveCurrentGame() {
      if (screenState !== "playing" && screenState !== "paused") return;
      state.activeGame = {
        mode: mode,
        difficulty: difficulty,
        givens: givens,
        solution: solution,
        entries: entries,
        notes: notes,
        timerSec: timerSec,
        mistakes: mistakes,
        hintsLeft: hintsLeft
      };
      saveState(state);
    }

    function hasConflict(idx, val) {
      if (!val) return false;
      if (state.settings.highlightConflicts && val !== solution[idx]) return true;
      var r = (idx / 9) | 0;
      var c = idx % 9;
      var b = boxOf(r, c);
      for (var i = 0; i < 81; i++) {
        if (i === idx || entries[i] !== val) continue;
        var ir = (i / 9) | 0;
        var ic = i % 9;
        if (ir === r || ic === c || boxOf(ir, ic) === b) return true;
      }
      return false;
    }

    function renderBoard() {
      var selR = (selectedIdx / 9) | 0;
      var selC = selectedIdx % 9;
      var selB = boxOf(selR, selC);
      var selVal = entries[selectedIdx];
      var digitCounts = new Array(10).fill(0);

      for (var i = 0; i < 81; i++) {
        var val = entries[i];
        if (val >= 1 && val <= 9) digitCounts[val]++;
        var cell = cellEls[i];
        var r = (i / 9) | 0;
        var c = i % 9;
        var cls = ["ns-cell"];
        if (givens[i] !== 0) cls.push("ns-cell--given");
        else if (val !== 0) cls.push("ns-cell--player");

        if (i === selectedIdx) cls.push("ns-cell--selected");
        else if (r === selR || c === selC || boxOf(r, c) === selB) cls.push("ns-cell--peer");

        if (selVal !== 0 && val === selVal && i !== selectedIdx) cls.push("ns-cell--match");
        if (givens[i] === 0 && val !== 0 && hasConflict(i, val)) cls.push("ns-cell--error");

        cell.className = cls.join(" ");
        cell.setAttribute("aria-label", "Row " + (r + 1) + " Column " + (c + 1) + ", " + (val ? "value " + val : "empty"));

        if (val !== 0) {
          cell.textContent = String(val);
        } else if (notes[i] && notes[i].length > 0) {
          var html = '<div class="ns-notes-grid">';
          for (var n = 1; n <= 9; n++) {
            html += "<span>" + (notes[i].indexOf(n) !== -1 ? n : "") + "</span>";
          }
          html += "</div>";
          cell.innerHTML = html;
        } else {
          cell.textContent = "";
        }
      }

      for (var d = 1; d <= 9; d++) {
        var rem = Math.max(0, 9 - digitCounts[d]);
        numBtns[d - 1].disabled = rem === 0 || screenState !== "playing";
        numBtns[d - 1].querySelector("small").textContent = String(rem);
      }
    }

    function updateHud() {
      els.modeBadge.textContent = mode === "daily" ? "DAILY" : mode === "timed" ? "TIMED" : mode === "practice" ? "PRACTICE" : difficulty.toUpperCase();
      els.diffVal.textContent = difficulty.slice(0, 3).toUpperCase();
      els.timeVal.textContent = mode === "timed" ? formatTime(Math.max(0, timedLimit - timerSec)) : formatTime(timerSec);
      if (mode === "practice") {
        els.mistakesVal.textContent = "∞";
      } else {
        var left = Math.max(0, maxMistakes - mistakes);
        els.mistakesVal.textContent = "♥".repeat(left) + "♡".repeat(mistakes);
      }
      var best = state.bestTimes[difficulty];
      els.bestVal.textContent = best ? formatTime(best) : "--";
      els.notesBtn.classList.toggle("is-active", notesMode);
      els.notesBtn.setAttribute("aria-pressed", notesMode ? "true" : "false");
      els.undoBtn.disabled = undoStack.length === 0 || screenState !== "playing";
      els.redoBtn.disabled = redoStack.length === 0 || screenState !== "playing";
      els.hintLbl.textContent = "Hint (" + hintsLeft + ")";
      els.hintBtn.disabled = hintsLeft <= 0 || screenState !== "playing";
      els.soundBtn.textContent = state.settings.soundEnabled ? "🔊 Sound" : "🔇 Muted";
      els.playArea.classList.toggle("ns-play-area--left", !!state.settings.leftHanded);
    }

    function checkUnitCompletion(idx) {
      var r = (idx / 9) | 0;
      var c = idx % 9;
      var br = ((r / 3) | 0) * 3;
      var bc = ((c / 3) | 0) * 3;
      var completed = [];

      var rowOk = true;
      for (var cc = 0; cc < 9; cc++) if (entries[r * 9 + cc] !== solution[r * 9 + cc]) rowOk = false;
      if (rowOk) for (var cc2 = 0; cc2 < 9; cc2++) completed.push(r * 9 + cc2);

      var colOk = true;
      for (var rr = 0; rr < 9; rr++) if (entries[rr * 9 + c] !== solution[rr * 9 + c]) colOk = false;
      if (colOk) for (var rr2 = 0; rr2 < 9; rr2++) completed.push(rr2 * 9 + c);

      var boxOk = true;
      for (var dr = 0; dr < 3; dr++) for (var dc = 0; dc < 3; dc++) {
        var bi = (br + dr) * 9 + (bc + dc);
        if (entries[bi] !== solution[bi]) boxOk = false;
      }
      if (boxOk) for (var dr2 = 0; dr2 < 3; dr2++) for (var dc2 = 0; dc2 < 3; dc2++) completed.push((br + dr2) * 9 + (bc + dc2));

      if (completed.length > 0) {
        audio.unit();
        completed.forEach(function (ci) {
          cellEls[ci].classList.remove("ns-cell--unit-done");
          void cellEls[ci].offsetWidth;
          cellEls[ci].classList.add("ns-cell--unit-done");
        });
      }
    }

    function cleanPeerNotes(idx, val) {
      if (!state.settings.autoCleanNotes) return;
      var r = (idx / 9) | 0;
      var c = idx % 9;
      var b = boxOf(r, c);
      for (var i = 0; i < 81; i++) {
        if (notes[i] && notes[i].length > 0) {
          var ir = (i / 9) | 0;
          var ic = i % 9;
          if (ir === r || ic === c || boxOf(ir, ic) === b) {
            notes[i] = notes[i].filter(function (n) { return n !== val; });
          }
        }
      }
    }

    function enterDigit(num) {
      if (screenState !== "playing" || givens[selectedIdx] !== 0) return;
      audio.unlock();

      if (notesMode) {
        var prevNotes = notes[selectedIdx].slice();
        var pos = notes[selectedIdx].indexOf(num);
        if (pos === -1) notes[selectedIdx].push(num);
        else notes[selectedIdx].splice(pos, 1);
        undoStack.push({ idx: selectedIdx, prevVal: entries[selectedIdx], nextVal: entries[selectedIdx], prevNotes: prevNotes, nextNotes: notes[selectedIdx].slice() });
        redoStack = [];
        audio.note();
        renderBoard();
        updateHud();
        saveCurrentGame();
        return;
      }

      if (entries[selectedIdx] === num) return;
      var prevVal = entries[selectedIdx];
      var prevN = notes[selectedIdx].slice();
      entries[selectedIdx] = num;
      notes[selectedIdx] = [];
      undoStack.push({ idx: selectedIdx, prevVal: prevVal, nextVal: num, prevNotes: prevN, nextNotes: [] });
      redoStack = [];

      if (num !== solution[selectedIdx]) {
        audio.mistake();
        els.board.classList.remove("is-shake");
        void els.board.offsetWidth;
        els.board.classList.add("is-shake");
        if (mode !== "practice") {
          mistakes++;
          if (mistakes >= maxMistakes) {
            renderBoard();
            updateHud();
            triggerGameOver("Too many mistakes!");
            return;
          }
        }
      } else {
        audio.place();
        cleanPeerNotes(selectedIdx, num);
        checkUnitCompletion(selectedIdx);
      }

      renderBoard();
      updateHud();
      saveCurrentGame();

      if (isValidSolution(entries)) {
        triggerWin();
      }
    }

    function eraseCell() {
      if (screenState !== "playing" || givens[selectedIdx] !== 0) return;
      if (entries[selectedIdx] === 0 && notes[selectedIdx].length === 0) return;
      audio.unlock();
      audio.erase();
      undoStack.push({ idx: selectedIdx, prevVal: entries[selectedIdx], nextVal: 0, prevNotes: notes[selectedIdx].slice(), nextNotes: [] });
      redoStack = [];
      entries[selectedIdx] = 0;
      notes[selectedIdx] = [];
      renderBoard();
      updateHud();
      saveCurrentGame();
    }

    function undo() {
      if (screenState !== "playing" || undoStack.length === 0) return;
      var act = undoStack.pop();
      redoStack.push(act);
      entries[act.idx] = act.prevVal;
      notes[act.idx] = act.prevNotes.slice();
      selectedIdx = act.idx;
      audio.click();
      renderBoard();
      updateHud();
      saveCurrentGame();
    }

    function redo() {
      if (screenState !== "playing" || redoStack.length === 0) return;
      var act = redoStack.pop();
      undoStack.push(act);
      entries[act.idx] = act.nextVal;
      notes[act.idx] = act.nextNotes.slice();
      selectedIdx = act.idx;
      audio.click();
      renderBoard();
      updateHud();
      saveCurrentGame();
    }

    function useHint() {
      if (screenState !== "playing" || hintsLeft <= 0) return;
      var target = entries[selectedIdx] !== solution[selectedIdx] ? selectedIdx : -1;
      if (target === -1) {
        for (var i = 0; i < 81; i++) {
          if (entries[i] !== solution[i]) { target = i; break; }
        }
      }
      if (target === -1) return;
      hintsLeft--;
      selectedIdx = target;
      entries[target] = solution[target];
      notes[target] = [];
      cleanPeerNotes(target, solution[target]);
      audio.unlock();
      audio.hint();
      renderBoard();
      updateHud();
      saveCurrentGame();
      if (isValidSolution(entries)) triggerWin();
    }

    function fillAutoNotes() {
      if (screenState !== "playing") return;
      for (var i = 0; i < 81; i++) {
        if (entries[i] !== 0) { notes[i] = []; continue; }
        var r = (i / 9) | 0, c = i % 9, b = boxOf(r, c);
        var cands = [];
        for (var d = 1; d <= 9; d++) {
          var ok = true;
          for (var j = 0; j < 81; j++) {
            if (entries[j] === d) {
              var jr = (j / 9) | 0, jc = j % 9;
              if (jr === r || jc === c || boxOf(jr, jc) === b) { ok = false; break; }
            }
          }
          if (ok) cands.push(d);
        }
        notes[i] = cands;
      }
      renderBoard();
      saveCurrentGame();
    }

    function triggerWin() {
      screenState = "win";
      stopTimer();
      state.activeGame = null;
      state.wins++;
      if (!state.bestTimes[difficulty] || timerSec < state.bestTimes[difficulty]) {
        state.bestTimes[difficulty] = timerSec;
      }
      if (mode === "daily") state.dailyCompleted[todayKey()] = timerSec;
      saveState(state);
      audio.win();

      var stars = mistakes === 0 && hintsLeft === 3 ? 3 : mistakes <= 1 ? 2 : 1;
      showModal(
        "<h2>Puzzle Solved!</h2>" +
        '<div style="font-size:1.6rem;color:#facc15;letter-spacing:5px;margin:6px 0">' + "★".repeat(stars) + "☆".repeat(3 - stars) + "</div>" +
        "<p>Time: <strong>" + formatTime(timerSec) + "</strong> • Mistakes: <strong>" + mistakes + "</strong></p>" +
        '<div class="ns-btn-stack">' +
        '<button type="button" class="ns-btn-primary" data-act="menu">New Puzzle</button>' +
        "</div>"
      );
      if (typeof opts.onGameOver === "function") opts.onGameOver({ win: true, time: timerSec, mistakes: mistakes, difficulty: difficulty });
    }

    function triggerGameOver(reason) {
      screenState = "gameover";
      stopTimer();
      state.activeGame = null;
      saveState(state);
      audio.gameOver();
      showModal(
        "<h2>Game Over</h2>" +
        "<p>" + reason + "</p>" +
        '<div class="ns-btn-stack">' +
        '<button type="button" class="ns-btn-primary" data-act="retry">Try Same Difficulty</button>' +
        '<button type="button" class="ns-btn-secondary" data-act="menu">Main Menu</button>' +
        "</div>"
      );
      if (typeof opts.onGameOver === "function") opts.onGameOver({ win: false, time: timerSec, mistakes: mistakes, difficulty: difficulty });
    }

    function startTimer() {
      stopTimer();
      timerInterval = window.setInterval(function () {
        if (destroyed || screenState !== "playing") return;
        timerSec++;
        if (mode === "timed" && timerSec >= timedLimit) {
          triggerGameOver("Time expired!");
          return;
        }
        updateHud();
        if (timerSec % 5 === 0) saveCurrentGame();
      }, 1000);
    }

    function stopTimer() {
      if (timerInterval) {
        window.clearInterval(timerInterval);
        timerInterval = null;
      }
    }

    function startNewGame(selectedMode, selectedDiff) {
      mode = selectedMode || mode;
      difficulty = selectedDiff || difficulty;
      var rng = mode === "daily" ? mulberry32(hashSeed(todayKey())) : Math.random;
      var gen = generatePuzzle(mode === "daily" ? "medium" : difficulty, rng);
      givens = gen.puzzle.slice();
      entries = gen.puzzle.slice();
      solution = gen.solution.slice();
      notes = [];
      for (var i = 0; i < 81; i++) notes.push([]);
      undoStack = [];
      redoStack = [];
      mistakes = 0;
      hintsLeft = 3;
      timerSec = 0;
      selectedIdx = 40;
      screenState = "playing";
      els.board.classList.remove("is-hidden");
      hideModal();
      renderBoard();
      updateHud();
      startTimer();
      saveCurrentGame();
    }

    function resumeSavedGame() {
      var ag = state.activeGame;
      if (!ag) return;
      mode = ag.mode || "classic";
      difficulty = ag.difficulty || "medium";
      givens = ag.givens.slice();
      solution = ag.solution.slice();
      entries = ag.entries.slice();
      notes = Array.isArray(ag.notes) && ag.notes.length === 81 ? ag.notes : new Array(81).fill(null).map(function () { return []; });
      timerSec = ag.timerSec || 0;
      mistakes = ag.mistakes || 0;
      hintsLeft = Number.isFinite(ag.hintsLeft) ? ag.hintsLeft : 3;
      undoStack = [];
      redoStack = [];
      screenState = "playing";
      els.board.classList.remove("is-hidden");
      hideModal();
      renderBoard();
      updateHud();
      startTimer();
    }

    function showModal(html) {
      els.modal.innerHTML = html;
      els.overlay.hidden = false;
    }

    function hideModal() {
      els.overlay.hidden = true;
    }

    function showStartMenu() {
      stopTimer();
      screenState = "start";
      var contBtn = state.activeGame ? '<button type="button" class="ns-btn-primary" data-act="continue">Continue Saved Game</button>' : "";
      showModal(
        "<h2>NEON SUDOKU</h2>" +
        "<p>Fill the 9&times;9 grid so every row, column, and box contains 1&ndash;9. Every puzzle has a unique solution.</p>" +
        '<div class="ns-btn-stack">' + contBtn + "</div>" +
        '<div class="ns-diff-grid">' +
        '<button type="button" class="ns-btn-secondary" data-start="classic:easy">Easy</button>' +
        '<button type="button" class="ns-btn-secondary" data-start="classic:medium">Medium</button>' +
        '<button type="button" class="ns-btn-secondary" data-start="classic:hard">Hard</button>' +
        '<button type="button" class="ns-btn-secondary" data-start="classic:expert">Expert</button>' +
        "</div>" +
        '<div class="ns-btn-stack">' +
        '<button type="button" class="ns-btn-primary" data-start="daily:medium">Daily Puzzle</button>' +
        '<button type="button" class="ns-btn-secondary" data-start="timed:medium">Timed Challenge (10m)</button>' +
        '<button type="button" class="ns-btn-secondary" data-start="practice:medium">Practice (No Mistake Limit)</button>' +
        '<button type="button" class="ns-btn-secondary" data-act="settings">Settings &amp; Auto-Notes</button>' +
        '<button type="button" class="ns-btn-secondary" data-act="howto">How to Play</button>' +
        "</div>"
      );
      updateHud();
    }

    function showSettings() {
      screenState = "settings";
      var st = state.settings;
      showModal(
        "<h2>Settings</h2>" +
        '<div class="ns-setting-row"><span>Highlight Conflicts</span><button type="button" class="ns-btn-secondary" data-set="highlightConflicts">' + (st.highlightConflicts ? "ON" : "OFF") + "</button></div>" +
        '<div class="ns-setting-row"><span>Auto-Clean Notes</span><button type="button" class="ns-btn-secondary" data-set="autoCleanNotes">' + (st.autoCleanNotes ? "ON" : "OFF") + "</button></div>" +
        '<div class="ns-setting-row"><span>Left-Handed Layout</span><button type="button" class="ns-btn-secondary" data-set="leftHanded">' + (st.leftHanded ? "ON" : "OFF") + "</button></div>" +
        '<div class="ns-btn-stack" style="margin-top:10px">' +
        '<button type="button" class="ns-btn-secondary" data-act="autonotes">Fill Auto-Notes on Board</button>' +
        '<button type="button" class="ns-btn-primary" data-act="back">' + (givens.some(Boolean) ? "Back to Game" : "Back to Menu") + "</button>" +
        "</div>"
      );
    }

    function showHowToPlay() {
      screenState = "howto";
      showModal(
        "<h2>How to Play</h2>" +
        "<p>Place digits 1&ndash;9 so each row, column, and 3&times;3 box has no repeats.<br>" +
        "Use <strong>Notes (N)</strong> for pencil marks, <strong>Undo (Ctrl+Z)</strong>, and <strong>Hints</strong>.<br>" +
        "Classic allows 3 mistakes. Practice has unlimited mistakes.</p>" +
        '<button type="button" class="ns-btn-primary" data-act="menu">Back</button>'
      );
    }

    function pauseGame() {
      if (screenState !== "playing") return;
      screenState = "paused";
      els.board.classList.add("is-hidden");
      showModal(
        "<h2>Paused</h2>" +
        "<p>Board hidden while paused.</p>" +
        '<div class="ns-btn-stack">' +
        '<button type="button" class="ns-btn-primary" data-act="resume">Resume</button>' +
        '<button type="button" class="ns-btn-secondary" data-act="settings">Settings / Auto-Notes</button>' +
        '<button type="button" class="ns-btn-secondary" data-act="menu">Main Menu</button>' +
        "</div>"
      );
    }

    function resumeGame() {
      if (screenState !== "paused" && screenState !== "settings") return;
      screenState = "playing";
      els.board.classList.remove("is-hidden");
      hideModal();
      updateHud();
    }

    function onBoardClick(ev) {
      var cell = ev.target.closest(".ns-cell");
      if (!cell || screenState !== "playing") return;
      audio.unlock();
      selectedIdx = parseInt(cell.getAttribute("data-idx"), 10);
      renderBoard();
    }

    function onNumpadClick(ev) {
      var btn = ev.target.closest("[data-num]");
      if (!btn) return;
      enterDigit(parseInt(btn.getAttribute("data-num"), 10));
    }

    function onModalClick(ev) {
      var btn = ev.target.closest("button");
      if (!btn) return;
      audio.unlock();
      audio.click();
      var startSpec = btn.getAttribute("data-start");
      var setKey = btn.getAttribute("data-set");
      var act = btn.getAttribute("data-act");

      if (startSpec) {
        var parts = startSpec.split(":");
        startNewGame(parts[0], parts[1]);
        return;
      }
      if (setKey) {
        state.settings[setKey] = !state.settings[setKey];
        saveState(state);
        updateHud();
        renderBoard();
        showSettings();
        return;
      }
      if (act === "continue") resumeSavedGame();
      else if (act === "retry") startNewGame(mode, difficulty);
      else if (act === "menu") showStartMenu();
      else if (act === "howto") showHowToPlay();
      else if (act === "settings") showSettings();
      else if (act === "resume") resumeGame();
      else if (act === "back") { if (givens.some(Boolean)) resumeGame(); else showStartMenu(); }
      else if (act === "autonotes") { resumeGame(); fillAutoNotes(); }
    }

    function onKeyDown(ev) {
      if (screenState === "playing") {
        if (ev.key >= "1" && ev.key <= "9") { ev.preventDefault(); enterDigit(parseInt(ev.key, 10)); }
        else if (ev.key === "Backspace" || ev.key === "Delete") { ev.preventDefault(); eraseCell(); }
        else if (ev.key === "n" || ev.key === "N") { notesMode = !notesMode; updateHud(); }
        else if ((ev.ctrlKey || ev.metaKey) && (ev.key === "z" || ev.key === "Z")) { ev.preventDefault(); undo(); }
        else if ((ev.ctrlKey || ev.metaKey) && (ev.key === "y" || ev.key === "Y")) { ev.preventDefault(); redo(); }
        else if (ev.key === "ArrowUp") { ev.preventDefault(); selectedIdx = (selectedIdx + 72) % 81; renderBoard(); }
        else if (ev.key === "ArrowDown") { ev.preventDefault(); selectedIdx = (selectedIdx + 9) % 81; renderBoard(); }
        else if (ev.key === "ArrowLeft") { ev.preventDefault(); selectedIdx = (selectedIdx + 80) % 81; renderBoard(); }
        else if (ev.key === "ArrowRight") { ev.preventDefault(); selectedIdx = (selectedIdx + 1) % 81; renderBoard(); }
        else if (ev.key === "p" || ev.key === "P") pauseGame();
      } else if (screenState === "paused" && (ev.key === "p" || ev.key === "P")) {
        resumeGame();
      }
    }

    function onSoundClick() {
      state.settings.soundEnabled = !state.settings.soundEnabled;
      saveState(state);
      if (state.settings.soundEnabled) { audio.unlock(); audio.click(); }
      updateHud();
    }

    function onVisibilityChange() {
      if (document.hidden && screenState === "playing") pauseGame();
    }

    els.board.addEventListener("click", onBoardClick);
    els.numpad.addEventListener("click", onNumpadClick);
    els.modal.addEventListener("click", onModalClick);
    els.notesBtn.addEventListener("click", function () { notesMode = !notesMode; audio.click(); updateHud(); });
    els.eraseBtn.addEventListener("click", eraseCell);
    els.undoBtn.addEventListener("click", undo);
    els.redoBtn.addEventListener("click", redo);
    els.hintBtn.addEventListener("click", useHint);
    els.pauseBtn.addEventListener("click", function () { if (screenState === "paused") resumeGame(); else pauseGame(); });
    els.soundBtn.addEventListener("click", onSoundClick);
    els.newBtn.addEventListener("click", showStartMenu);
    els.exitBtn.addEventListener("click", function () { if (typeof opts.onExit === "function") opts.onExit(); });
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("visibilitychange", onVisibilityChange);

    renderBoard();
    showStartMenu();

    return {
      start: function () { startNewGame("classic", "medium"); },
      pause: pauseGame,
      resume: resumeGame,
      restart: function () { startNewGame(mode, difficulty); },
      destroy: function () {
        destroyed = true;
        stopTimer();
        els.board.removeEventListener("click", onBoardClick);
        els.numpad.removeEventListener("click", onNumpadClick);
        els.modal.removeEventListener("click", onModalClick);
        els.soundBtn.removeEventListener("click", onSoundClick);
        els.newBtn.removeEventListener("click", showStartMenu);
        window.removeEventListener("keydown", onKeyDown);
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    };
  }

  root.createNeonSudokuGame = createNeonSudokuGame;
})(typeof window !== "undefined" ? window : globalThis);
