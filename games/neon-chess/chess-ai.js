(function (global) {
  'use strict';

  const PIECE_VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

  const PST = {
    p: [
      [0,  0,  0,  0,  0,  0,  0,  0],
      [50, 50, 50, 50, 50, 50, 50, 50],
      [10, 10, 20, 30, 30, 20, 10, 10],
      [5,  5, 10, 27, 27, 10,  5,  5],
      [0,  0,  0, 24, 24,  0,  0,  0],
      [5, -5,-10,  0,  0,-10, -5,  5],
      [5, 10, 10,-22,-22, 10, 10,  5],
      [0,  0,  0,  0,  0,  0,  0,  0]
    ],
    n: [
      [-50,-40,-30,-30,-30,-30,-40,-50],
      [-40,-20,  0,  0,  0,  0,-20,-40],
      [-30,  0, 10, 15, 15, 10,  0,-30],
      [-30,  5, 15, 20, 20, 15,  5,-30],
      [-30,  0, 15, 20, 20, 15,  0,-30],
      [-30,  5, 10, 15, 15, 10,  5,-30],
      [-40,-20,  0,  5,  5,  0,-20,-40],
      [-50,-40,-30,-30,-30,-30,-40,-50]
    ],
    b: [
      [-20,-10,-10,-10,-10,-10,-10,-20],
      [-10,  0,  0,  0,  0,  0,  0,-10],
      [-10,  0,  8, 12, 12,  8,  0,-10],
      [-10,  6,  6, 12, 12,  6,  6,-10],
      [-10,  0, 12, 12, 12, 12,  0,-10],
      [-10, 10, 10, 10, 10, 10, 10,-10],
      [-10,  5,  0,  0,  0,  0,  5,-10],
      [-20,-10,-10,-10,-10,-10,-10,-20]
    ],
    r: [
      [0,  0,  0,  0,  0,  0,  0,  0],
      [5, 12, 12, 12, 12, 12, 12,  5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [0,  0,  0,  6,  6,  0,  0,  0]
    ],
    q: [
      [-20,-10,-10, -5, -5,-10,-10,-20],
      [-10,  0,  0,  0,  0,  0,  0,-10],
      [-10,  0,  5,  5,  5,  5,  0,-10],
      [-5,  0,  5,  5,  5,  5,  0, -5],
      [0,  0,  5,  5,  5,  5,  0, -5],
      [-10,  5,  5,  5,  5,  5,  0,-10],
      [-10,  0,  5,  0,  0,  0,  0,-10],
      [-20,-10,-10, -5, -5,-10,-10,-20]
    ],
    k: [
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-20,-30,-30,-40,-40,-30,-30,-20],
      [-10,-20,-20,-20,-20,-20,-20,-10],
      [20, 20,  0,  0,  0,  0, 20, 20],
      [20, 30, 10,  0,  0, 10, 30, 20]
    ]
  };

  function evaluateBoard(engine) {
    let score = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = engine.board[r][c];
        if (!p) continue;
        const pstRow = p.color === 'w' ? r : 7 - r;
        const val = PIECE_VALUE[p.type] + PST[p.type][pstRow][c];
        score += p.color === 'w' ? val : -val;
      }
    }
    return engine.turn === 'w' ? score : -score;
  }

  function orderMoves(moves) {
    return moves.sort((a, b) => {
      const scoreA = (a.captured ? PIECE_VALUE[a.captured.type] * 10 - PIECE_VALUE[a.piece.type] : 0) +
                     (a.promotion ? PIECE_VALUE[a.promotion] : 0) +
                     (a.castling ? 60 : 0);
      const scoreB = (b.captured ? PIECE_VALUE[b.captured.type] * 10 - PIECE_VALUE[b.piece.type] : 0) +
                     (b.promotion ? PIECE_VALUE[b.promotion] : 0) +
                     (b.castling ? 60 : 0);
      return scoreB - scoreA;
    });
  }

  function quiescence(engine, alpha, beta, qDepth) {
    const standPat = evaluateBoard(engine);
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;
    if (qDepth <= 0) return alpha;

    const captures = orderMoves(engine.legalMoves().filter((m) => m.captured || m.promotion));
    for (const mv of captures) {
      engine.makeMove(mv);
      const score = -quiescence(engine, -beta, -alpha, qDepth - 1);
      engine.undo();
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  function negamax(engine, depth, alpha, beta, ply, useQuiesce) {
    const moves = engine.legalMoves();
    if (moves.length === 0) {
      if (engine.inCheck()) return -100000 + ply;
      return 0;
    }
    if (engine.halfmoveClock >= 100 || engine.isInsufficientMaterial()) return 0;
    if (depth <= 0) {
      return useQuiesce ? quiescence(engine, alpha, beta, 2) : evaluateBoard(engine);
    }

    orderMoves(moves);
    let best = -Infinity;
    for (const mv of moves) {
      engine.makeMove(mv);
      const val = -negamax(engine, depth - 1, -beta, -alpha, ply + 1, useQuiesce);
      engine.undo();
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (alpha >= beta) break;
    }
    return best;
  }

  const DIFFICULTY_CFG = {
    beginner: { depth: 1, quiesce: false, noise: 90 },
    easy:     { depth: 2, quiesce: false, noise: 35 },
    medium:   { depth: 2, quiesce: true,  noise: 10 },
    hard:     { depth: 3, quiesce: true,  noise: 0 },
    expert:   { depth: 4, quiesce: true,  noise: 0 }
  };

  function chooseBestMove(engine, difficulty = 'medium') {
    const cfg = DIFFICULTY_CFG[difficulty] || DIFFICULTY_CFG.medium;
    const moves = orderMoves(engine.legalMoves());
    if (moves.length === 0) return null;

    let bestMove = moves[0];
    let bestScore = -Infinity;

    for (const mv of moves) {
      engine.makeMove(mv);
      let score = -negamax(engine, cfg.depth - 1, -150000, 150000, 1, cfg.quiesce);
      engine.undo();
      if (cfg.noise > 0) {
        score += (Math.random() - 0.5) * cfg.noise;
      }
      if (score > bestScore) {
        bestScore = score;
        bestMove = mv;
      }
    }
    return bestMove;
  }

  global.NeonChessAI = {
    chooseBestMove,
    evaluateBoard
  };
})(window);
