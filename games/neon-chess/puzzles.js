(function (global) {
  'use strict';

  global.NEON_CHESS_PUZZLES = [
    {
      id: 1,
      title: 'Back Rank Strike',
      category: 'Mate in 1',
      fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
      solution: ['Rd8'],
      hint: 'Send your rook to the 8th rank.'
    },
    {
      id: 2,
      title: 'Royal Support',
      category: 'Mate in 1',
      fen: '6k1/8/5KQ1/8/8/8/8/8 w - - 0 1',
      solution: ['Qg7'],
      hint: 'Deliver checkmate on g7 protected by your king.'
    },
    {
      id: 3,
      title: 'Arabian Mate',
      category: 'Mate in 1',
      fen: '7k/8/5N2/8/8/8/8/6RK w - - 0 1',
      solution: ['Rg8'],
      hint: 'Slide the rook to g8 while the knight covers h7.'
    },
    {
      id: 4,
      title: 'Scholar’s Finale',
      category: 'Mate in 1',
      fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
      solution: ['Qxf7'],
      hint: 'Capture the vulnerable f7 pawn with your queen.'
    },
    {
      id: 5,
      title: 'Diagonal Blade',
      category: 'Mate in 1',
      fen: '7k/6p1/5Q2/8/8/8/1B6/6K1 w - - 0 1',
      solution: ['Qxg7'],
      hint: 'Your bishop on b2 backs up the queen capture on g7.'
    },
    {
      id: 6,
      title: 'Fool’s Mate',
      category: 'Mate in 1',
      fen: 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2',
      solution: ['Qh4'],
      hint: 'Exploit the weakened e1-h4 diagonal.'
    },
    {
      id: 7,
      title: 'Boden’s Cross',
      category: 'Mate in 1',
      fen: '2kr4/3p4/8/8/5B2/8/4B3/6K1 w - - 0 1',
      solution: ['Ba6'],
      hint: 'Slide your light-squared bishop to a6.'
    },
    {
      id: 8,
      title: 'Double Rook Ladder',
      category: 'Mate in 1',
      fen: '6k1/R7/1R6/8/8/8/8/6K1 w - - 0 1',
      solution: ['Rb8'],
      hint: 'Bring the second rook to the 8th rank.'
    },
    {
      id: 9,
      title: 'Opera House Finish',
      category: 'Mate in 1',
      fen: '4k3/4pp2/8/6B1/8/8/8/3R2K1 w - - 0 1',
      solution: ['Rd8'],
      hint: 'Your bishop on g5 defends d8.'
    },
    {
      id: 10,
      title: 'Swallow’s Tail',
      category: 'Mate in 1',
      fen: '3r1r2/4k3/8/3Q4/8/8/8/6K1 w - - 0 1',
      solution: ['Qe6'],
      hint: 'Checkmate in front of the king—its own rooks block the escape.'
    },
    {
      id: 11,
      title: 'Smothered Corner',
      category: 'Mate in 1',
      fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',
      solution: ['Nf7'],
      hint: 'Jump the knight to f7 to smother the trapped king.'
    },
    {
      id: 12,
      title: 'Promotion Checkmate',
      category: 'Mate in 1',
      fen: '6k1/4Pppp/8/8/8/8/8/4R1K1 w - - 0 1',
      solution: ['e8=Q'],
      hint: 'Promote your e7 pawn into a queen with checkmate!'
    },
    {
      id: 13,
      title: 'Knight Interpose Trap',
      category: 'Mate in 2',
      fen: '6k1/5ppp/4n3/8/8/8/5PPP/3R2K1 w - - 0 1',
      solution: ['Rd8', 'Nf8', 'Rxf8'],
      hint: 'Check on the 8th rank first, then capture the blocking knight.'
    },
    {
      id: 14,
      title: 'Battery Breakthrough',
      category: 'Mate in 2',
      fen: '4rrk1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1',
      solution: ['Qxe8', 'Rxe8', 'Rxe8'],
      hint: 'Sacrifice the queen on e8, then recapture with your rook.'
    },
    {
      id: 15,
      title: 'Central Demolition',
      category: 'Mate in 2',
      fen: '3r1rk1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1',
      solution: ['Qxd8', 'Rxd8', 'Rxd8'],
      hint: 'Capture on d8 with the queen first so your rook finishes the job.'
    },
    {
      id: 16,
      title: 'Royal Knight Fork',
      category: 'Best Move',
      fen: '2r1k3/8/8/8/4N3/8/8/4K3 w - - 0 1',
      solution: ['Nd6'],
      hint: 'Fork the black king and rook with a knight check.'
    },
    {
      id: 17,
      title: 'Diagonal Pin',
      category: 'Best Move',
      fen: '4k3/3q4/8/8/8/8/2B5/4K3 w - - 0 1',
      solution: ['Ba4'],
      hint: 'Pin the black queen to its king along the a4-e8 diagonal.'
    },
    {
      id: 18,
      title: 'Back-Rank Pin',
      category: 'Best Move',
      fen: '1q2k3/8/8/8/8/8/8/R5K1 w - - 0 1',
      solution: ['Ra8'],
      hint: 'Pin the black queen to the king along the 8th rank.'
    },
    {
      id: 19,
      title: 'Only Shield',
      category: 'Save the King',
      fen: '3r1rk1/8/8/8/1b6/5p2/8/3QK3 w - - 0 1',
      solution: ['Qd2'],
      hint: 'Every king square is covered—block the bishop check with your queen!'
    },
    {
      id: 20,
      title: 'Eliminate the Attacker',
      category: 'Save the King',
      fen: '3r1rk1/8/8/8/Qb6/5p2/8/4K3 w - - 0 1',
      solution: ['Qxb4'],
      hint: 'Your king has no escape squares—capture the checking bishop.'
    }
  ];
})(window);
