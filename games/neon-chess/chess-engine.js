(function (global) {
  'use strict';

  const FILES = 'abcdefgh';
  const RANKS = '87654321';
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  function sqName(r, c) {
    return FILES[c] + RANKS[r];
  }

  function parseSq(name) {
    if (!name || name.length < 2) return null;
    const c = FILES.indexOf(name[0]);
    const r = RANKS.indexOf(name[1]);
    if (c < 0 || r < 0) return null;
    return { r, c };
  }

  function cloneBoard(board) {
    return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
  }

  class ChessEngine {
    constructor(fen = START_FEN) {
      this.loadFEN(fen);
    }

    reset() {
      this.loadFEN(START_FEN);
    }

    loadFEN(fen) {
      const parts = (fen || START_FEN).trim().split(/\s+/);
      if (parts.length < 4) throw new Error('Invalid FEN');
      const [placement, turn, castlingStr, epStr, halfStr, fullStr] = parts;
      const rows = placement.split('/');
      if (rows.length !== 8) throw new Error('Invalid FEN board');

      const board = Array.from({ length: 8 }, () => Array(8).fill(null));
      for (let r = 0; r < 8; r++) {
        let c = 0;
        for (const ch of rows[r]) {
          if (ch >= '1' && ch <= '8') {
            c += Number(ch);
          } else {
            const color = ch === ch.toUpperCase() ? 'w' : 'b';
            const type = ch.toLowerCase();
            if (!'pnbrqk'.includes(type) || c > 7) throw new Error('Invalid FEN piece');
            board[r][c] = { type, color };
            c++;
          }
        }
        if (c !== 8) throw new Error('Invalid FEN rank length');
      }

      this.board = board;
      this.turn = turn === 'b' ? 'b' : 'w';
      this.castling = {
        wK: castlingStr.includes('K'),
        wQ: castlingStr.includes('Q'),
        bK: castlingStr.includes('k'),
        bQ: castlingStr.includes('q')
      };
      this.enPassant = epStr && epStr !== '-' ? parseSq(epStr) : null;
      this.halfmoveClock = Number(halfStr) || 0;
      this.fullmoveNumber = Number(fullStr) || 1;
      this.history = [];
      this.redoStack = [];
      this.positionCounts = new Map();
      this.manualResult = null;
      this._recordPosition();
    }

    _positionKey() {
      let b = '';
      for (let r = 0; r < 8; r++) {
        let empty = 0;
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          if (!p) {
            empty++;
          } else {
            if (empty) { b += empty; empty = 0; }
            b += p.color === 'w' ? p.type.toUpperCase() : p.type;
          }
        }
        if (empty) b += empty;
        if (r < 7) b += '/';
      }
      const cast = (this.castling.wK ? 'K' : '') + (this.castling.wQ ? 'Q' : '') +
                   (this.castling.bK ? 'k' : '') + (this.castling.bQ ? 'q' : '') || '-';
      const ep = this.enPassant ? sqName(this.enPassant.r, this.enPassant.c) : '-';
      return `${b} ${this.turn} ${cast} ${ep}`;
    }

    _recordPosition() {
      const key = this._positionKey();
      this.positionCounts.set(key, (this.positionCounts.get(key) || 0) + 1);
    }

    _unrecordPosition() {
      const key = this._positionKey();
      const cnt = this.positionCounts.get(key) || 0;
      if (cnt <= 1) this.positionCounts.delete(key);
      else this.positionCounts.set(key, cnt - 1);
    }

    toFEN() {
      return `${this._positionKey()} ${this.halfmoveClock} ${this.fullmoveNumber}`;
    }

    findKing(color, board = this.board) {
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = board[r][c];
          if (p && p.color === color && p.type === 'k') return { r, c };
        }
      }
      return null;
    }

    isSquareAttacked(r, c, byColor, board = this.board) {
      // Pawns
      const pawnDir = byColor === 'w' ? 1 : -1;
      const pr = r + pawnDir;
      if (pr >= 0 && pr < 8) {
        if (c - 1 >= 0 && board[pr][c - 1]?.color === byColor && board[pr][c - 1]?.type === 'p') return true;
        if (c + 1 < 8 && board[pr][c + 1]?.color === byColor && board[pr][c + 1]?.type === 'p') return true;
      }

      // Knights
      const kOffsets = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
      for (const [dr, dc] of kOffsets) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const p = board[nr][nc];
          if (p && p.color === byColor && p.type === 'n') return true;
        }
      }

      // King
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const p = board[nr][nc];
            if (p && p.color === byColor && p.type === 'k') return true;
          }
        }
      }

      // Orthogonal rays (Rook / Queen)
      const ortho = [[-1,0],[1,0],[0,-1],[0,1]];
      for (const [dr, dc] of ortho) {
        let nr = r + dr, nc = c + dc;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const p = board[nr][nc];
          if (p) {
            if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
            break;
          }
          nr += dr; nc += dc;
        }
      }

      // Diagonal rays (Bishop / Queen)
      const diag = [[-1,-1],[-1,1],[1,-1],[1,1]];
      for (const [dr, dc] of diag) {
        let nr = r + dr, nc = c + dc;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const p = board[nr][nc];
          if (p) {
            if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
            break;
          }
          nr += dr; nc += dc;
        }
      }

      return false;
    }

    inCheck(color = this.turn, board = this.board) {
      const king = this.findKing(color, board);
      if (!king) return false;
      const opp = color === 'w' ? 'b' : 'w';
      return this.isSquareAttacked(king.r, king.c, opp, board);
    }

    _pseudoMovesForSquare(r, c) {
      const p = this.board[r][c];
      if (!p || p.color !== this.turn) return [];
      const moves = [];
      const opp = p.color === 'w' ? 'b' : 'w';

      if (p.type === 'p') {
        const dir = p.color === 'w' ? -1 : 1;
        const startRow = p.color === 'w' ? 6 : 1;
        const promoRow = p.color === 'w' ? 0 : 7;

        // Forward 1
        const r1 = r + dir;
        if (r1 >= 0 && r1 < 8 && !this.board[r1][c]) {
          if (r1 === promoRow) {
            for (const promo of ['q', 'r', 'b', 'n']) {
              moves.push({ from: { r, c }, to: { r: r1, c }, piece: p, promotion: promo });
            }
          } else {
            moves.push({ from: { r, c }, to: { r: r1, c }, piece: p });
            // Forward 2
            const r2 = r + dir * 2;
            if (r === startRow && !this.board[r2][c]) {
              moves.push({ from: { r, c }, to: { r: r2, c }, piece: p, doublePush: true });
            }
          }
        }

        // Captures & En Passant
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (nc < 0 || nc > 7 || r1 < 0 || r1 > 7) continue;
          const target = this.board[r1][nc];
          if (target && target.color === opp) {
            if (r1 === promoRow) {
              for (const promo of ['q', 'r', 'b', 'n']) {
                moves.push({ from: { r, c }, to: { r: r1, c: nc }, piece: p, captured: target, promotion: promo });
              }
            } else {
              moves.push({ from: { r, c }, to: { r: r1, c: nc }, piece: p, captured: target });
            }
          } else if (this.enPassant && this.enPassant.r === r1 && this.enPassant.c === nc) {
            const epVictim = this.board[r][nc];
            if (epVictim && epVictim.color === opp && epVictim.type === 'p') {
              moves.push({ from: { r, c }, to: { r: r1, c: nc }, piece: p, captured: epVictim, enPassant: true });
            }
          }
        }
      } else if (p.type === 'n') {
        const jumps = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
        for (const [dr, dc] of jumps) {
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const t = this.board[nr][nc];
            if (!t || t.color === opp) moves.push({ from: { r, c }, to: { r: nr, c: nc }, piece: p, captured: t || null });
          }
        }
      } else if (p.type === 'b' || p.type === 'r' || p.type === 'q') {
        const dirs = [];
        if (p.type === 'b' || p.type === 'q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
        if (p.type === 'r' || p.type === 'q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
        for (const [dr, dc] of dirs) {
          let nr = r + dr, nc = c + dc;
          while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const t = this.board[nr][nc];
            if (!t) {
              moves.push({ from: { r, c }, to: { r: nr, c: nc }, piece: p });
            } else {
              if (t.color === opp) moves.push({ from: { r, c }, to: { r: nr, c: nc }, piece: p, captured: t });
              break;
            }
            nr += dr; nc += dc;
          }
        }
      } else if (p.type === 'k') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
              const t = this.board[nr][nc];
              if (!t || t.color === opp) moves.push({ from: { r, c }, to: { r: nr, c: nc }, piece: p, captured: t || null });
            }
          }
        }

        // Castling
        const homeRow = p.color === 'w' ? 7 : 0;
        if (r === homeRow && c === 4 && !this.isSquareAttacked(homeRow, 4, opp)) {
          const canK = p.color === 'w' ? this.castling.wK : this.castling.bK;
          if (canK && !this.board[homeRow][5] && !this.board[homeRow][6] &&
              this.board[homeRow][7]?.type === 'r' && this.board[homeRow][7]?.color === p.color &&
              !this.isSquareAttacked(homeRow, 5, opp) && !this.isSquareAttacked(homeRow, 6, opp)) {
            moves.push({ from: { r, c }, to: { r: homeRow, c: 6 }, piece: p, castling: 'K' });
          }
          const canQ = p.color === 'w' ? this.castling.wQ : this.castling.bQ;
          if (canQ && !this.board[homeRow][3] && !this.board[homeRow][2] && !this.board[homeRow][1] &&
              this.board[homeRow][0]?.type === 'r' && this.board[homeRow][0]?.color === p.color &&
              !this.isSquareAttacked(homeRow, 3, opp) && !this.isSquareAttacked(homeRow, 2, opp)) {
            moves.push({ from: { r, c }, to: { r: homeRow, c: 2 }, piece: p, castling: 'Q' });
          }
        }
      }

      return moves;
    }

    legalMoves(filterSquare = null) {
      const legal = [];
      const rStart = filterSquare ? filterSquare.r : 0;
      const rEnd = filterSquare ? filterSquare.r : 7;
      const cStart = filterSquare ? filterSquare.c : 0;
      const cEnd = filterSquare ? filterSquare.c : 7;

      for (let r = rStart; r <= rEnd; r++) {
        for (let c = cStart; c <= cEnd; c++) {
          const pseudo = this._pseudoMovesForSquare(r, c);
          for (const mv of pseudo) {
            if (this._isMoveLegal(mv)) {
              legal.push(mv);
            }
          }
        }
      }
      return legal;
    }

    _isMoveLegal(mv) {
      const b = cloneBoard(this.board);
      const piece = b[mv.from.r][mv.from.c];
      b[mv.from.r][mv.from.c] = null;
      if (mv.enPassant) {
        b[mv.from.r][mv.to.c] = null;
      }
      if (mv.castling === 'K') {
        b[mv.from.r][5] = b[mv.from.r][7];
        b[mv.from.r][7] = null;
      } else if (mv.castling === 'Q') {
        b[mv.from.r][3] = b[mv.from.r][0];
        b[mv.from.r][0] = null;
      }
      b[mv.to.r][mv.to.c] = mv.promotion ? { type: mv.promotion, color: piece.color } : piece;
      return !this.inCheck(piece.color, b);
    }

    _buildSAN(mv, allLegal) {
      if (mv.castling === 'K') return 'O-O';
      if (mv.castling === 'Q') return 'O-O-O';

      let san = '';
      const pType = mv.piece.type;
      if (pType !== 'p') {
        san += pType.toUpperCase();
        const sameTarget = allLegal.filter(
          (m) => m.piece.type === pType && m.to.r === mv.to.r && m.to.c === mv.to.c &&
                 (m.from.r !== mv.from.r || m.from.c !== mv.from.c)
        );
        if (sameTarget.length > 0) {
          const sameFile = sameTarget.some((m) => m.from.c === mv.from.c);
          const sameRank = sameTarget.some((m) => m.from.r === mv.from.r);
          if (!sameFile) san += FILES[mv.from.c];
          else if (!sameRank) san += RANKS[mv.from.r];
          else san += sqName(mv.from.r, mv.from.c);
        }
      } else if (mv.captured) {
        san += FILES[mv.from.c];
      }

      if (mv.captured) san += 'x';
      san += sqName(mv.to.r, mv.to.c);
      if (mv.promotion) san += '=' + mv.promotion.toUpperCase();
      return san;
    }

    makeMove(moveInput, recordRedoClear = true) {
      const allLegal = this.legalMoves();
      const mv = allLegal.find(
        (m) => m.from.r === moveInput.from.r && m.from.c === moveInput.from.c &&
               m.to.r === moveInput.to.r && m.to.c === moveInput.to.c &&
               (m.promotion || null) === (moveInput.promotion || null)
      );
      if (!mv) return null;

      let san = this._buildSAN(mv, allLegal);
      const prevState = {
        castling: { ...this.castling },
        enPassant: this.enPassant ? { ...this.enPassant } : null,
        halfmoveClock: this.halfmoveClock,
        fullmoveNumber: this.fullmoveNumber,
        turn: this.turn,
        manualResult: this.manualResult
      };

      const piece = this.board[mv.from.r][mv.from.c];
      this.board[mv.from.r][mv.from.c] = null;
      if (mv.enPassant) {
        this.board[mv.from.r][mv.to.c] = null;
      }
      if (mv.castling === 'K') {
        this.board[mv.from.r][5] = this.board[mv.from.r][7];
        this.board[mv.from.r][7] = null;
      } else if (mv.castling === 'Q') {
        this.board[mv.from.r][3] = this.board[mv.from.r][0];
        this.board[mv.from.r][0] = null;
      }
      this.board[mv.to.r][mv.to.c] = mv.promotion ? { type: mv.promotion, color: piece.color } : piece;

      // Update castling rights
      if (piece.type === 'k') {
        if (piece.color === 'w') { this.castling.wK = false; this.castling.wQ = false; }
        else { this.castling.bK = false; this.castling.bQ = false; }
      }
      if (piece.type === 'r') {
        if (mv.from.r === 7 && mv.from.c === 0) this.castling.wQ = false;
        if (mv.from.r === 7 && mv.from.c === 7) this.castling.wK = false;
        if (mv.from.r === 0 && mv.from.c === 0) this.castling.bQ = false;
        if (mv.from.r === 0 && mv.from.c === 7) this.castling.bK = false;
      }
      if (mv.captured && mv.captured.type === 'r') {
        if (mv.to.r === 7 && mv.to.c === 0) this.castling.wQ = false;
        if (mv.to.r === 7 && mv.to.c === 7) this.castling.wK = false;
        if (mv.to.r === 0 && mv.to.c === 0) this.castling.bQ = false;
        if (mv.to.r === 0 && mv.to.c === 7) this.castling.bK = false;
      }

      // En passant target
      if (mv.doublePush) {
        this.enPassant = { r: (mv.from.r + mv.to.r) / 2, c: mv.from.c };
      } else {
        this.enPassant = null;
      }

      // Clocks & turn
      if (piece.type === 'p' || mv.captured) this.halfmoveClock = 0;
      else this.halfmoveClock++;

      if (this.turn === 'b') this.fullmoveNumber++;
      this.turn = this.turn === 'w' ? 'b' : 'w';
      this.manualResult = null;
      this._recordPosition();

      const nextLegal = this.legalMoves();
      const oppCheck = this.inCheck(this.turn);
      if (oppCheck && nextLegal.length === 0) san += '#';
      else if (oppCheck) san += '+';

      const entry = { move: mv, san, prevState };
      this.history.push(entry);
      if (recordRedoClear) this.redoStack = [];
      return entry;
    }

    undo() {
      if (this.history.length === 0) return null;
      this._unrecordPosition();
      const entry = this.history.pop();
      const { move: mv, prevState } = entry;
      const movedPiece = this.board[mv.to.r][mv.to.c];

      this.board[mv.from.r][mv.from.c] = mv.promotion
        ? { type: 'p', color: movedPiece.color }
        : movedPiece;

      if (mv.enPassant) {
        this.board[mv.to.r][mv.to.c] = null;
        this.board[mv.from.r][mv.to.c] = mv.captured;
      } else {
        this.board[mv.to.r][mv.to.c] = mv.captured || null;
      }

      if (mv.castling === 'K') {
        this.board[mv.from.r][7] = this.board[mv.from.r][5];
        this.board[mv.from.r][5] = null;
      } else if (mv.castling === 'Q') {
        this.board[mv.from.r][0] = this.board[mv.from.r][3];
        this.board[mv.from.r][3] = null;
      }

      this.castling = { ...prevState.castling };
      this.enPassant = prevState.enPassant ? { ...prevState.enPassant } : null;
      this.halfmoveClock = prevState.halfmoveClock;
      this.fullmoveNumber = prevState.fullmoveNumber;
      this.turn = prevState.turn;
      this.manualResult = prevState.manualResult;
      this.redoStack.push(entry);
      return entry;
    }

    redo() {
      if (this.redoStack.length === 0) return null;
      const entry = this.redoStack.pop();
      return this.makeMove(entry.move, false);
    }

    isInsufficientMaterial() {
      const pieces = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          if (p && p.type !== 'k') pieces.push({ ...p, sqColor: (r + c) % 2 });
        }
      }
      if (pieces.length === 0) return true;
      if (pieces.length === 1 && (pieces[0].type === 'b' || pieces[0].type === 'n')) return true;
      if (pieces.length === 2 && pieces[0].type === 'b' && pieces[1].type === 'b' && pieces[0].sqColor === pieces[1].sqColor) {
        return true;
      }
      return false;
    }

    getStatus() {
      if (this.manualResult) {
        return {
          isGameOver: true,
          inCheck: this.inCheck(),
          isCheckmate: false,
          isStalemate: false,
          isThreefold: false,
          isFiftyMove: false,
          isInsufficientMaterial: false,
          result: this.manualResult.result,
          reason: this.manualResult.reason
        };
      }

      const legal = this.legalMoves();
      const inCheck = this.inCheck();
      const isCheckmate = legal.length === 0 && inCheck;
      const isStalemate = legal.length === 0 && !inCheck;
      const repCount = this.positionCounts.get(this._positionKey()) || 0;
      const isThreefold = repCount >= 3;
      const isFiftyMove = this.halfmoveClock >= 100;
      const isInsufficientMaterial = this.isInsufficientMaterial();

      let result = '*';
      let reason = '';
      if (isCheckmate) {
        result = this.turn === 'w' ? '0-1' : '1-0';
        reason = 'Checkmate';
      } else if (isStalemate) {
        result = '1/2-1/2';
        reason = 'Stalemate';
      } else if (isThreefold) {
        result = '1/2-1/2';
        reason = 'Threefold Repetition';
      } else if (isFiftyMove) {
        result = '1/2-1/2';
        reason = 'Fifty-Move Rule';
      } else if (isInsufficientMaterial) {
        result = '1/2-1/2';
        reason = 'Insufficient Material';
      }

      return {
        isGameOver: result !== '*',
        inCheck,
        isCheckmate,
        isStalemate,
        isThreefold,
        isFiftyMove,
        isInsufficientMaterial,
        result,
        reason
      };
    }

    getCapturedPieces() {
      const startCounts = { p: 8, n: 2, b: 2, r: 2, q: 1 };
      const cur = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          if (p && p.type !== 'k') cur[p.color][p.type]++;
        }
      }
      const capturedByWhite = [];
      const capturedByBlack = [];
      for (const type of ['q', 'r', 'b', 'n', 'p']) {
        for (let i = 0; i < Math.max(0, startCounts[type] - cur.b[type]); i++) capturedByWhite.push(type);
        for (let i = 0; i < Math.max(0, startCounts[type] - cur.w[type]); i++) capturedByBlack.push(type);
      }
      return { capturedByWhite, capturedByBlack };
    }

    getThreatenedSquares(color = this.turn) {
      const opp = color === 'w' ? 'b' : 'w';
      const threatened = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          if (p && p.color === color && this.isSquareAttacked(r, c, opp)) {
            threatened.push({ r, c });
          }
        }
      }
      return threatened;
    }

    toPGN(headers = {}) {
      const st = this.getStatus();
      const meta = {
        Event: 'Neon Chess Arena',
        Site: 'NEON ARCADE',
        Date: new Date().toISOString().slice(0, 10),
        White: 'White',
        Black: 'Black',
        Result: st.result,
        ...headers
      };
      const tagLines = Object.entries(meta).map(([k, v]) => `[${k} "${v}"]`);
      const body = [];
      for (let i = 0; i < this.history.length; i += 2) {
        const num = i / 2 + 1;
        const wSan = this.history[i].san;
        const bSan = this.history[i + 1] ? ` ${this.history[i + 1].san}` : '';
        body.push(`${num}. ${wSan}${bSan}`);
      }
      if (st.result !== '*') body.push(st.result);
      return `${tagLines.join('\n')}\n\n${body.join(' ')}`;
    }

    loadPGN(pgnText) {
      const fenMatch = pgnText.match(/\[FEN\s+"([^"]+)"\]/);
      this.loadFEN(fenMatch ? fenMatch[1] : START_FEN);

      const cleaned = pgnText
        .replace(/\[[^\]]*\]/g, ' ')
        .replace(/\{[^}]*\}/g, ' ')
        .replace(/\([^)]*\)/g, ' ')
        .replace(/\d+\.(\.\.)?/g, ' ')
        .replace(/\b(1-0|0-1|1\/2-1\/2|\*)\b/g, ' ')
        .trim();

      if (!cleaned) return true;
      const tokens = cleaned.split(/\s+/);
      for (const rawTok of tokens) {
        const tok = rawTok.replace(/[+#?!]+$/g, '');
        const legal = this.legalMoves();
        const found = legal.find((m) => this._buildSAN(m, legal) === tok);
        if (!found) {
          throw new Error(`Illegal or unrecognized PGN move: ${rawTok}`);
        }
        this.makeMove(found);
      }
      return true;
    }
  }

  ChessEngine.START_FEN = START_FEN;
  ChessEngine.sqName = sqName;
  ChessEngine.parseSq = parseSq;

  global.NeonChessEngine = ChessEngine;
})(window);
