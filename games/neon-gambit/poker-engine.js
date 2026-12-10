(function (global) {
  'use strict';

  const SUITS = ['♠', '♥', '♦', '♣'];
  const HAND_NAMES = [
    'High Card',
    'One Pair',
    'Two Pair',
    'Three of a Kind',
    'Straight',
    'Flush',
    'Full House',
    'Four of a Kind',
    'Straight Flush',
    'Royal Flush'
  ];

  function rankLabel(r) {
    if (r === 14) return 'A';
    if (r === 13) return 'K';
    if (r === 12) return 'Q';
    if (r === 11) return 'J';
    return String(r);
  }

  function buildDeck() {
    const deck = [];
    for (const suit of SUITS) {
      for (let rank = 2; rank <= 14; rank++) {
        deck.push({ suit, rank, label: rankLabel(rank) });
      }
    }
    return deck;
  }

  function fairRandomInt(maxExclusive) {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      const limit = Math.floor(0xffffffff / maxExclusive) * maxExclusive;
      let val;
      do {
        crypto.getRandomValues(buf);
        val = buf[0];
      } while (val >= limit);
      return val % maxExclusive;
    }
    return Math.floor(Math.random() * maxExclusive);
  }

  function shuffleDeck(deck) {
    const arr = [...deck];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = fairRandomInt(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function evaluate5(cards) {
    const ranks = cards.map((c) => c.rank).sort((a, b) => b - a);
    const isFlush = cards.every((c) => c.suit === cards[0].suit);

    const uniqueRanks = [...new Set(ranks)];
    let straightHigh = 0;
    if (uniqueRanks.length === 5) {
      if (uniqueRanks[0] - uniqueRanks[4] === 4) {
        straightHigh = uniqueRanks[0];
      } else if (uniqueRanks[0] === 14 && uniqueRanks[1] === 5 && uniqueRanks[4] === 2) {
        straightHigh = 5; // Wheel A-2-3-4-5
      }
    }

    if (isFlush && straightHigh > 0) {
      if (straightHigh === 14) return { category: 9, name: HAND_NAMES[9], tie: [9, 14] };
      return { category: 8, name: HAND_NAMES[8], tie: [8, straightHigh] };
    }

    const counts = new Map();
    for (const r of ranks) counts.set(r, (counts.get(r) || 0) + 1);
    const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);

    if (groups[0][1] === 4) {
      return { category: 7, name: HAND_NAMES[7], tie: [7, groups[0][0], groups[1][0]] };
    }
    if (groups[0][1] === 3 && groups[1][1] === 2) {
      return { category: 6, name: HAND_NAMES[6], tie: [6, groups[0][0], groups[1][0]] };
    }
    if (isFlush) {
      return { category: 5, name: HAND_NAMES[5], tie: [5, ...ranks] };
    }
    if (straightHigh > 0) {
      return { category: 4, name: HAND_NAMES[4], tie: [4, straightHigh] };
    }
    if (groups[0][1] === 3) {
      const kickers = groups.slice(1).map((g) => g[0]);
      return { category: 3, name: HAND_NAMES[3], tie: [3, groups[0][0], ...kickers] };
    }
    if (groups[0][1] === 2 && groups[1][1] === 2) {
      return { category: 2, name: HAND_NAMES[2], tie: [2, groups[0][0], groups[1][0], groups[2][0]] };
    }
    if (groups[0][1] === 2) {
      const kickers = groups.slice(1).map((g) => g[0]);
      return { category: 1, name: HAND_NAMES[1], tie: [1, groups[0][0], ...kickers] };
    }
    return { category: 0, name: HAND_NAMES[0], tie: [0, ...ranks] };
  }

  function compareTie(a, b) {
    const len = Math.max(a.length, b.length);
    for (let i = 0; i < len; i++) {
      const av = a[i] || 0;
      const bv = b[i] || 0;
      if (av !== bv) return av - bv;
    }
    return 0;
  }

  function evaluate7(cards) {
    if (cards.length <= 5) return evaluate5(cards);
    let best = null;
    const n = cards.length;
    for (let a = 0; a < n - 4; a++) {
      for (let b = a + 1; b < n - 3; b++) {
        for (let c = b + 1; c < n - 2; c++) {
          for (let d = c + 1; d < n - 1; d++) {
            for (let e = d + 1; e < n; e++) {
              const ev = evaluate5([cards[a], cards[b], cards[c], cards[d], cards[e]]);
              if (!best || compareTie(ev.tie, best.tie) > 0) best = ev;
            }
          }
        }
      }
    }
    return best;
  }

  class PokerEngine {
    constructor(config = {}) {
      this.smallBlind = config.smallBlind || 10;
      this.bigBlind = config.bigBlind || 20;
      this.players = [];
      this.deck = [];
      this.community = [];
      this.dealerIdx = 0;
      this.sbIdx = 0;
      this.bbIdx = 0;
      this.turnIdx = 0;
      this.street = 'IDLE'; // IDLE, PREFLOP, FLOP, TURN, RIVER, SHOWDOWN
      this.currentBet = 0;
      this.minRaise = this.bigBlind;
      this.pot = 0;
      this.handNumber = 0;
      this.handHistory = [];
      this.lastResult = null;
    }

    initTable(playerConfigs) {
      this.players = playerConfigs.map((p, idx) => ({
        id: idx,
        name: p.name,
        isAI: !!p.isAI,
        personality: p.personality || 'balanced',
        chips: p.chips || 1000,
        hole: [],
        betInStreet: 0,
        totalContributed: 0,
        folded: false,
        allIn: false,
        busted: false,
        actedThisStreet: false,
        lastAction: ''
      }));
      this.dealerIdx = 0;
      this.handNumber = 0;
    }

    _activeSeatedIndices() {
      return this.players.filter((p) => !p.busted).map((p) => p.id);
    }

    _nextMatching(fromIdx, pred) {
      const n = this.players.length;
      for (let step = 1; step <= n; step++) {
        const idx = (fromIdx + step) % n;
        if (pred(this.players[idx])) return idx;
      }
      return -1;
    }

    startHand(smallBlind = this.smallBlind, bigBlind = this.bigBlind) {
      this.smallBlind = smallBlind;
      this.bigBlind = bigBlind;
      this.players.forEach((p) => {
        if (p.chips <= 0) p.busted = true;
      });
      const active = this._activeSeatedIndices();
      if (active.length < 2) {
        this.street = 'TOURNAMENT_OVER';
        return false;
      }

      this.handNumber++;
      if (this.handNumber > 1) {
        this.dealerIdx = this._nextMatching(this.dealerIdx, (p) => !p.busted);
      } else {
        this.dealerIdx = active[0];
      }

      this.deck = shuffleDeck(buildDeck());
      this.community = [];
      this.pot = 0;
      this.currentBet = 0;
      this.minRaise = this.bigBlind;
      this.lastResult = null;
      this.street = 'PREFLOP';

      this.players.forEach((p) => {
        p.hole = p.busted ? [] : [this.deck.pop(), this.deck.pop()];
        p.betInStreet = 0;
        p.totalContributed = 0;
        p.folded = p.busted;
        p.allIn = false;
        p.actedThisStreet = false;
        p.lastAction = p.busted ? 'Out' : '';
      });

      if (active.length === 2) {
        this.sbIdx = this.dealerIdx;
        this.bbIdx = this._nextMatching(this.dealerIdx, (p) => !p.busted);
      } else {
        this.sbIdx = this._nextMatching(this.dealerIdx, (p) => !p.busted);
        this.bbIdx = this._nextMatching(this.sbIdx, (p) => !p.busted);
      }

      this._postBlind(this.sbIdx, this.smallBlind, 'SB');
      this._postBlind(this.bbIdx, this.bigBlind, 'BB');
      this.currentBet = Math.max(this.players[this.sbIdx].betInStreet, this.players[this.bbIdx].betInStreet);

      this.turnIdx = this._nextMatching(this.bbIdx, (p) => !p.folded && !p.allIn);
      this.handHistory.unshift(`--- Hand #${this.handNumber} (Blinds ${this.smallBlind}/${this.bigBlind}) ---`);
      return true;
    }

    _postBlind(idx, amount, tag) {
      const p = this.players[idx];
      const paid = Math.min(p.chips, amount);
      p.chips -= paid;
      p.betInStreet += paid;
      p.totalContributed += paid;
      this.pot += paid;
      if (p.chips === 0) p.allIn = true;
      p.lastAction = `${tag} ${paid}`;
    }

    getCallAmount(idx = this.turnIdx) {
      const p = this.players[idx];
      if (!p) return 0;
      return Math.max(0, Math.min(p.chips, this.currentBet - p.betInStreet));
    }

    applyAction(idx, type, raiseTo = 0) {
      if (idx !== this.turnIdx || this.street === 'SHOWDOWN' || this.street === 'IDLE') return false;
      const p = this.players[idx];
      if (!p || p.folded || p.allIn) return false;

      const toCall = Math.max(0, this.currentBet - p.betInStreet);

      if (type === 'fold') {
        p.folded = true;
        p.actedThisStreet = true;
        p.lastAction = 'Fold';
        this.handHistory.unshift(`${p.name} folded`);
      } else if (type === 'check') {
        if (toCall > 0) return false;
        p.actedThisStreet = true;
        p.lastAction = 'Check';
        this.handHistory.unshift(`${p.name} checked`);
      } else if (type === 'call') {
        const paid = Math.min(p.chips, toCall);
        p.chips -= paid;
        p.betInStreet += paid;
        p.totalContributed += paid;
        this.pot += paid;
        if (p.chips === 0) p.allIn = true;
        p.actedThisStreet = true;
        p.lastAction = p.allIn ? `All-In ${paid}` : `Call ${paid}`;
        this.handHistory.unshift(`${p.name} ${p.allIn ? 'went All-In' : 'called ' + paid}`);
      } else if (type === 'raise' || type === 'bet' || type === 'allin') {
        let targetBet = type === 'allin' ? p.betInStreet + p.chips : Math.max(this.currentBet + this.minRaise, Math.floor(raiseTo));
        const maxPossible = p.betInStreet + p.chips;
        if (targetBet > maxPossible) targetBet = maxPossible;
        const needed = targetBet - p.betInStreet;
        if (needed <= 0) return false;

        p.chips -= needed;
        p.betInStreet += needed;
        p.totalContributed += needed;
        this.pot += needed;
        if (p.chips === 0) p.allIn = true;

        if (p.betInStreet > this.currentBet) {
          const raiseDiff = p.betInStreet - this.currentBet;
          if (raiseDiff >= this.minRaise) this.minRaise = raiseDiff;
          this.currentBet = p.betInStreet;
          this.players.forEach((op) => {
            if (op.id !== p.id && !op.folded && !op.allIn) op.actedThisStreet = false;
          });
        }
        p.actedThisStreet = true;
        p.lastAction = p.allIn ? `All-In ${p.betInStreet}` : `Raise ${p.betInStreet}`;
        this.handHistory.unshift(`${p.name} ${p.allIn ? 'All-In to ' + p.betInStreet : 'bet/raised to ' + p.betInStreet}`);
      } else {
        return false;
      }

      this._progressRound();
      return true;
    }

    _progressRound() {
      const contenders = this.players.filter((p) => !p.folded);
      if (contenders.length === 1) {
        const winner = contenders[0];
        winner.chips += this.pot;
        this.street = 'SHOWDOWN';
        this.lastResult = {
          winners: [{ id: winner.id, name: winner.name, amount: this.pot, handName: 'Opponents Folded' }],
          pot: this.pot
        };
        this.handHistory.unshift(`🏆 ${winner.name} won ${this.pot} chips (all folded)`);
        return;
      }

      const canAct = contenders.filter((p) => !p.allIn);
      const allMatched = canAct.every((p) => p.actedThisStreet && p.betInStreet === this.currentBet);

      if (!allMatched) {
        const next = this._nextMatching(this.turnIdx, (p) => !p.folded && !p.allIn);
        if (next >= 0) {
          this.turnIdx = next;
          return;
        }
      }

      // Advance street
      this.players.forEach((p) => {
        p.betInStreet = 0;
        p.actedThisStreet = false;
      });
      this.currentBet = 0;
      this.minRaise = this.bigBlind;

      if (this.street === 'PREFLOP') {
        this.street = 'FLOP';
        this.community.push(this.deck.pop(), this.deck.pop(), this.deck.pop());
      } else if (this.street === 'FLOP') {
        this.street = 'TURN';
        this.community.push(this.deck.pop());
      } else if (this.street === 'TURN') {
        this.street = 'RIVER';
        this.community.push(this.deck.pop());
      } else if (this.street === 'RIVER') {
        this._resolveShowdown();
        return;
      }

      if (canAct.length <= 1) {
        // Auto runout to showdown when all-in
        while (this.community.length < 5) this.community.push(this.deck.pop());
        this._resolveShowdown();
        return;
      }

      this.turnIdx = this._nextMatching(this.dealerIdx, (p) => !p.folded && !p.allIn);
    }

    _resolveShowdown() {
      this.street = 'SHOWDOWN';
      const contenders = this.players.filter((p) => !p.folded);
      const evals = new Map();
      for (const p of contenders) {
        evals.set(p.id, evaluate7([...p.hole, ...this.community]));
      }

      // Side-pot layering
      const levels = [...new Set(this.players.filter((p) => p.totalContributed > 0).map((p) => p.totalContributed))].sort((a, b) => a - b);
      let prev = 0;
      const payouts = new Map();

      for (const lvl of levels) {
        const slice = lvl - prev;
        let layerPot = 0;
        for (const p of this.players) {
          if (p.totalContributed > prev) {
            layerPot += Math.min(slice, p.totalContributed - prev);
          }
        }
        prev = lvl;

        const eligible = contenders.filter((p) => p.totalContributed >= lvl);
        if (eligible.length === 0 || layerPot === 0) continue;

        let bestEval = null;
        let layerWinners = [];
        for (const p of eligible) {
          const ev = evals.get(p.id);
          const cmp = bestEval ? compareTie(ev.tie, bestEval.tie) : 1;
          if (cmp > 0) {
            bestEval = ev;
            layerWinners = [p];
          } else if (cmp === 0) {
            layerWinners.push(p);
          }
        }

        const share = Math.floor(layerPot / layerWinners.length);
        let rem = layerPot % layerWinners.length;
        for (const w of layerWinners) {
          const bonus = rem > 0 ? 1 : 0;
          if (rem > 0) rem--;
          w.chips += share + bonus;
          payouts.set(w.id, (payouts.get(w.id) || 0) + share + bonus);
        }
      }

      const winners = [...payouts.entries()].map(([id, amount]) => {
        const p = this.players[id];
        const ev = evals.get(id);
        return { id, name: p.name, amount, handName: ev.name };
      });
      winners.forEach((w) => this.handHistory.unshift(`🏆 ${w.name} won ${w.amount} (${w.handName})`));
      this.lastResult = { winners, pot: this.pot, evals };
    }

    chooseAIAction(idx) {
      const p = this.players[idx];
      if (!p || !p.isAI || p.folded || p.allIn) return { type: 'check' };

      const toCall = this.getCallAmount(idx);
      const personality = p.personality || 'balanced';

      // Estimate strength using ONLY own hole cards + visible community cards
      let strength = 0.35;
      if (this.community.length === 0) {
        const [a, b] = p.hole;
        const high = Math.max(a.rank, b.rank);
        const low = Math.min(a.rank, b.rank);
        const suited = a.suit === b.suit ? 0.08 : 0;
        const pair = a.rank === b.rank ? 0.25 : 0;
        strength = Math.min(0.95, 0.2 + (high + low) / 40 + suited + pair);
      } else {
        const ev = evaluate7([...p.hole, ...this.community]);
        strength = Math.min(0.98, 0.25 + ev.category * 0.11);
      }

      const aggBias = personality === 'aggressive' ? 0.16 : personality === 'beginner' ? -0.1 : personality === 'strategic' ? 0.06 : 0;
      const eff = strength + aggBias + (Math.random() - 0.5) * 0.12;

      if (toCall === 0) {
        if (eff > 0.65 && p.chips > this.bigBlind) {
          const raiseAmt = this.currentBet + this.bigBlind * (eff > 0.8 ? 3 : 2);
          return { type: 'raise', raiseTo: Math.min(p.betInStreet + p.chips, raiseAmt) };
        }
        return { type: 'check' };
      }

      const potOdds = toCall / Math.max(1, this.pot + toCall);
      if (eff < potOdds * 0.85 && toCall > this.bigBlind * 2) {
        return { type: 'fold' };
      }
      if (eff > 0.78 && p.chips > toCall + this.minRaise && Math.random() < 0.55) {
        const raiseAmt = this.currentBet + Math.max(this.minRaise, Math.floor(this.pot * 0.5));
        return { type: 'raise', raiseTo: Math.min(p.betInStreet + p.chips, raiseAmt) };
      }
      if (eff < 0.32 && toCall > 0) return { type: 'fold' };
      return { type: 'call' };
    }
  }

  PokerEngine.HAND_NAMES = HAND_NAMES;
  PokerEngine.buildDeck = buildDeck;
  PokerEngine.shuffleDeck = shuffleDeck;
  PokerEngine.evaluate5 = evaluate5;
  PokerEngine.evaluate7 = evaluate7;
  PokerEngine.compareTie = compareTie;

  global.NeonPokerEngine = PokerEngine;
})(window);
