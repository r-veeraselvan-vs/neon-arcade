(function (global) {
  'use strict';

  const SUITS = ['♠', '♥', '♦', '♣'];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  function rankValue(rank) {
    if (rank === 'A') return 1;
    if (rank === 'J') return 11;
    if (rank === 'Q') return 12;
    if (rank === 'K') return 13;
    return Number(rank);
  }

  function cardPoints(card, wildRank) {
    if (card.isPrintedJoker || card.rank === wildRank) return 0;
    if (card.rank === 'A' || card.rank === 'K' || card.rank === 'Q' || card.rank === 'J' || card.rank === '10') return 10;
    return Number(card.rank);
  }

  function isJoker(card, wildRank) {
    return !!card.isPrintedJoker || card.rank === wildRank;
  }

  function buildDecks(numDecks = 2) {
    const deck = [];
    let id = 1;
    for (let d = 0; d < numDecks; d++) {
      for (const suit of SUITS) {
        for (const rank of RANKS) {
          deck.push({ id: id++, suit, rank, isPrintedJoker: false, deckIdx: d });
        }
      }
      deck.push({ id: id++, suit: '★', rank: 'JOKER', isPrintedJoker: true, deckIdx: d });
    }
    return deck;
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // Classify a single group of cards
  function classifyGroup(cards, wildRank) {
    if (!cards || cards.length < 3) {
      return { valid: false, type: 'invalid', reason: `Group has ${cards ? cards.length : 0} card(s) (need at least 3)` };
    }

    // Check Pure Sequence (no printed jokers; all same suit; consecutive ranks with A low or A high)
    const hasPrintedJoker = cards.some((c) => c.isPrintedJoker);
    if (!hasPrintedJoker) {
      const sameSuit = cards.every((c) => c.suit === cards[0].suit);
      if (sameSuit) {
        if (isConsecutive(cards.map((c) => rankValue(c.rank)))) {
          return { valid: true, type: 'pure', label: 'Pure Sequence' };
        }
      }
    }

    // Check Impure Sequence (non-jokers share same suit, jokers fill gaps)
    const nonJokers = cards.filter((c) => !isJoker(c, wildRank));
    const jokerCount = cards.length - nonJokers.length;
    if (nonJokers.length === 0) {
      return { valid: false, type: 'invalid', reason: 'Group cannot consist only of jokers' };
    }

    if (nonJokers.every((c) => c.suit === nonJokers[0].suit)) {
      const vals = nonJokers.map((c) => rankValue(c.rank));
      if (canFormSequenceWithJokers(vals, jokerCount, cards.length)) {
        return { valid: true, type: 'impure', label: 'Impure Sequence' };
      }
    }

    // Check Set (3 or 4 cards, same rank among non-jokers, distinct suits)
    if (cards.length <= 4) {
      const targetRank = nonJokers[0].rank;
      const sameRank = nonJokers.every((c) => c.rank === targetRank);
      const suitSet = new Set(nonJokers.map((c) => c.suit));
      if (sameRank && suitSet.size === nonJokers.length) {
        return { valid: true, type: 'set', label: 'Set' };
      }
    }

    return { valid: false, type: 'invalid', reason: 'Not a valid sequence or set' };
  }

  function isConsecutive(vals) {
    const sorted = [...vals].sort((a, b) => a - b);
    // Check A-low (1..13)
    let okLow = true;
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] !== sorted[i - 1] + 1) { okLow = false; break; }
    }
    if (okLow) return true;

    // Check A-high (A -> 14)
    if (sorted.includes(1)) {
      const high = sorted.map((v) => (v === 1 ? 14 : v)).sort((a, b) => a - b);
      let okHigh = true;
      for (let i = 1; i < high.length; i++) {
        if (high[i] !== high[i - 1] + 1) { okHigh = false; break; }
      }
      if (okHigh) return true;
    }
    return false;
  }

  function canFormSequenceWithJokers(nonJokerVals, jokerCount, totalLen) {
    if (totalLen > 13) return false;
    const unique = new Set(nonJokerVals);
    if (unique.size !== nonJokerVals.length) return false;

    const tryMode = (vals) => {
      const sorted = [...vals].sort((a, b) => a - b);
      const minV = sorted[0];
      const maxV = sorted[sorted.length - 1];
      const span = maxV - minV + 1;
      if (span > totalLen) return false;
      const neededGaps = span - sorted.length;
      const extraJokers = totalLen - span;
      return neededGaps >= 0 && extraJokers >= 0 && neededGaps + extraJokers === jokerCount;
    };

    if (tryMode(nonJokerVals)) return true;
    if (nonJokerVals.includes(1)) {
      if (tryMode(nonJokerVals.map((v) => (v === 1 ? 14 : v)))) return true;
    }
    return false;
  }

  function validateDeclaration(groups, wildRank) {
    const flat = groups.flat();
    if (flat.length !== 13) {
      return { valid: false, points: 80, reason: `Declaration requires exactly 13 cards (found ${flat.length}).`, details: [] };
    }

    const details = groups.map((g, i) => ({ index: i, ...classifyGroup(g, wildRank), cards: g }));
    const pureCount = details.filter((d) => d.type === 'pure').length;
    const seqCount = details.filter((d) => d.type === 'pure' || d.type === 'impure').length;
    const invalidGroups = details.filter((d) => !d.valid);

    let points = 0;
    if (pureCount === 0) {
      points = Math.min(80, flat.reduce((s, c) => s + cardPoints(c, wildRank), 0));
    } else if (seqCount < 2) {
      points = Math.min(80, details.filter((d) => d.type !== 'pure').reduce((s, d) => s + d.cards.reduce((x, c) => x + cardPoints(c, wildRank), 0), 0));
    } else {
      points = Math.min(80, invalidGroups.reduce((s, d) => s + d.cards.reduce((x, c) => x + cardPoints(c, wildRank), 0), 0));
    }

    if (pureCount < 1) {
      return { valid: false, points: Math.max(points, 0), reason: 'Missing a Pure Sequence (at least 1 pure sequence is mandatory).', details };
    }
    if (seqCount < 2) {
      return { valid: false, points, reason: 'Need at least 2 sequences (at least 1 pure + 1 pure/impure).', details };
    }
    if (invalidGroups.length > 0) {
      return { valid: false, points, reason: `Group #${invalidGroups[0].index + 1} is invalid: ${invalidGroups[0].reason}`, details };
    }

    return { valid: true, points: 0, reason: 'Valid 13-card Rummy declaration!', details };
  }

  // Greedy meld finder for Auto-Group & AI
  function findBestGrouping(cards, wildRank) {
    let remaining = [...cards];
    const melds = [];

    // 1. Find Pure Sequences first
    for (const suit of SUITS) {
      let suitCards = remaining.filter((c) => !c.isPrintedJoker && c.suit === suit)
        .sort((a, b) => rankValue(a.rank) - rankValue(b.rank));
      // Deduplicate ranks for sequence building
      const uniqueByVal = [];
      const seen = new Set();
      for (const c of suitCards) {
        const v = rankValue(c.rank);
        if (!seen.has(v)) { seen.add(v); uniqueByVal.push(c); }
      }
      let run = [];
      for (let i = 0; i < uniqueByVal.length; i++) {
        if (run.length === 0 || rankValue(uniqueByVal[i].rank) === rankValue(run[run.length - 1].rank) + 1) {
          run.push(uniqueByVal[i]);
        } else {
          if (run.length >= 3) {
            melds.push(run);
            const ids = new Set(run.map((x) => x.id));
            remaining = remaining.filter((x) => !ids.has(x.id));
          }
          run = [uniqueByVal[i]];
        }
      }
      if (run.length >= 3) {
        melds.push(run);
        const ids = new Set(run.map((x) => x.id));
        remaining = remaining.filter((x) => !ids.has(x.id));
      }
    }

    // 2. Find Sets from remaining non-jokers
    const jokers = remaining.filter((c) => isJoker(c, wildRank));
    let nonJokers = remaining.filter((c) => !isJoker(c, wildRank));

    for (const rank of RANKS) {
      const sameRank = nonJokers.filter((c) => c.rank === rank);
      const uniqueSuits = [];
      const usedSuits = new Set();
      for (const c of sameRank) {
        if (!usedSuits.has(c.suit)) { usedSuits.add(c.suit); uniqueSuits.push(c); }
      }
      if (uniqueSuits.length >= 3) {
        const setCards = uniqueSuits.slice(0, 4);
        melds.push(setCards);
        const ids = new Set(setCards.map((x) => x.id));
        nonJokers = nonJokers.filter((x) => !ids.has(x.id));
      }
    }

    // 3. Use jokers to form impure sequences or sets from 2-card partials
    for (const suit of SUITS) {
      const sc = nonJokers.filter((c) => c.suit === suit).sort((a, b) => rankValue(a.rank) - rankValue(b.rank));
      for (let i = 0; i < sc.length - 1; i++) {
        const diff = rankValue(sc[i + 1].rank) - rankValue(sc[i].rank);
        if ((diff === 1 || diff === 2) && jokers.length > 0) {
          const j = jokers.pop();
          const grp = [sc[i], sc[i + 1], j];
          melds.push(grp);
          const ids = new Set(grp.map((x) => x.id));
          nonJokers = nonJokers.filter((x) => !ids.has(x.id));
          break;
        }
      }
    }

    // Remaining jokers attach to first meld if any, or deadwood
    const deadwood = [...nonJokers, ...jokers];
    if (deadwood.length > 0) melds.push(deadwood);
    return melds;
  }

  class RummyEngine {
    constructor() {
      this.players = [];
      this.drawPile = [];
      this.discardPile = [];
      this.wildCard = null;
      this.wildRank = 'A';
      this.currentTurn = 0;
      this.phase = 'DRAW'; // 'DRAW' | 'DISCARD' | 'ROUND_OVER'
      this.roundNumber = 1;
      this.roundResult = null;
      this.turnHistory = [];
    }

    startRound(playerConfigs, roundNum = 1) {
      this.roundNumber = roundNum;
      const numDecks = playerConfigs.length >= 5 ? 3 : 2;
      this.drawPile = shuffle(buildDecks(numDecks));
      this.discardPile = [];
      this.turnHistory = [];
      this.roundResult = null;

      if (!this.players.length || this.players.length !== playerConfigs.length) {
        this.players = playerConfigs.map((p, idx) => ({
          id: idx,
          name: p.name,
          isAI: !!p.isAI,
          difficulty: p.difficulty || 'medium',
          hand: [],
          groups: [],
          totalScore: p.totalScore || 0,
          turnsPlayed: 0,
          dropped: false,
          eliminated: false
        }));
      } else {
        this.players.forEach((p) => {
          p.hand = [];
          p.groups = [];
          p.turnsPlayed = 0;
          p.dropped = false;
        });
      }

      // Select Wild Joker indicator
      this.wildCard = this.drawPile.pop();
      this.wildRank = this.wildCard.isPrintedJoker ? 'A' : this.wildCard.rank;

      // Deal 13 cards to each active player
      for (const p of this.players) {
        if (p.eliminated) continue;
        for (let i = 0; i < 13; i++) {
          p.hand.push(this.drawPile.pop());
        }
        p.groups = findBestGrouping(p.hand, this.wildRank);
      }

      // Flip 1st open card to discard pile
      this.discardPile.push(this.drawPile.pop());
      this.currentTurn = this.players.findIndex((p) => !p.eliminated);
      if (this.currentTurn < 0) this.currentTurn = 0;
      this.phase = 'DRAW';
    }

    _ensureDrawPile() {
      if (this.drawPile.length === 0 && this.discardPile.length > 1) {
        const top = this.discardPile.pop();
        this.drawPile = shuffle(this.discardPile);
        this.discardPile = [top];
      }
    }

    drawFromClosed(playerIdx) {
      if (playerIdx !== this.currentTurn || this.phase !== 'DRAW') return null;
      this._ensureDrawPile();
      const card = this.drawPile.pop();
      if (!card) return null;
      const p = this.players[playerIdx];
      p.hand.push(card);
      if (p.groups.length === 0) p.groups.push([card]);
      else p.groups[p.groups.length - 1].push(card);
      this.phase = 'DISCARD';
      this.turnHistory.unshift(`${p.name} drew from Closed Deck`);
      return card;
    }

    drawFromOpen(playerIdx) {
      if (playerIdx !== this.currentTurn || this.phase !== 'DRAW' || this.discardPile.length === 0) return null;
      const card = this.discardPile.pop();
      const p = this.players[playerIdx];
      p.hand.push(card);
      if (p.groups.length === 0) p.groups.push([card]);
      else p.groups[p.groups.length - 1].push(card);
      this.phase = 'DISCARD';
      this.turnHistory.unshift(`${p.name} picked ${card.rank}${card.suit} from Discard Pile`);
      return card;
    }

    discardCard(playerIdx, cardId) {
      if (playerIdx !== this.currentTurn || this.phase !== 'DISCARD') return false;
      const p = this.players[playerIdx];
      const idx = p.hand.findIndex((c) => c.id === cardId);
      if (idx < 0) return false;
      const [card] = p.hand.splice(idx, 1);
      for (const grp of p.groups) {
        const gi = grp.findIndex((c) => c.id === cardId);
        if (gi >= 0) { grp.splice(gi, 1); break; }
      }
      p.groups = p.groups.filter((g) => g.length > 0);
      this.discardPile.push(card);
      p.turnsPlayed++;
      this.turnHistory.unshift(`${p.name} discarded ${card.rank}${card.suit}`);
      this._advanceTurn();
      return true;
    }

    dropPlayer(playerIdx) {
      if (playerIdx !== this.currentTurn || this.phase !== 'DRAW') return null;
      const p = this.players[playerIdx];
      const penalty = p.turnsPlayed === 0 ? 20 : 40;
      p.dropped = true;
      p.totalScore += penalty;
      this.turnHistory.unshift(`${p.name} dropped (${penalty} pts penalty)`);

      const active = this.players.filter((x) => !x.dropped && !x.eliminated);
      if (active.length === 1) {
        this._finishRoundByLastStanding(active[0]);
      } else {
        this._advanceTurn();
      }
      return penalty;
    }

    _finishRoundByLastStanding(winner) {
      this.phase = 'ROUND_OVER';
      this.roundResult = {
        winnerIdx: winner.id,
        winnerName: winner.name,
        reason: 'All opponents dropped!',
        scores: this.players.map((p) => ({ name: p.name, roundPts: 0, totalScore: p.totalScore }))
      };
    }

    declare(playerIdx, finishCardId = null) {
      const p = this.players[playerIdx];
      if (!p || this.phase === 'ROUND_OVER') return { valid: false, reason: 'Round already ended' };

      if (this.phase === 'DISCARD') {
        if (!finishCardId) return { valid: false, reason: 'Select a 14th card to discard & finish.' };
        const idx = p.hand.findIndex((c) => c.id === finishCardId);
        if (idx < 0) return { valid: false, reason: 'Finish card not in hand.' };
        const [fin] = p.hand.splice(idx, 1);
        for (const grp of p.groups) {
          const gi = grp.findIndex((c) => c.id === finishCardId);
          if (gi >= 0) { grp.splice(gi, 1); break; }
        }
        p.groups = p.groups.filter((g) => g.length > 0);
        this.discardPile.push(fin);
      }

      const check = validateDeclaration(p.groups, this.wildRank);
      if (!check.valid) {
        p.totalScore += 80;
        p.dropped = true;
        this.turnHistory.unshift(`${p.name} made an INVALID declaration (+80 pts): ${check.reason}`);
        const active = this.players.filter((x) => !x.dropped && !x.eliminated);
        if (active.length === 1) {
          this._finishRoundByLastStanding(active[0]);
        } else if (playerIdx === this.currentTurn) {
          this._advanceTurn();
        }
        return check;
      }

      // Valid declaration! Score all other active players
      this.phase = 'ROUND_OVER';
      const roundScores = this.players.map((op) => {
        if (op.id === p.id) return { name: op.name, roundPts: 0, totalScore: op.totalScore };
        if (op.dropped || op.eliminated) return { name: op.name, roundPts: 0, totalScore: op.totalScore };
        const grouped = findBestGrouping(op.hand, this.wildRank);
        const val = validateDeclaration(grouped, this.wildRank);
        const pts = val.valid ? 0 : Math.min(80, Math.max(2, val.points));
        op.totalScore += pts;
        return { name: op.name, roundPts: pts, totalScore: op.totalScore };
      });

      this.turnHistory.unshift(`🏆 ${p.name} DECLARED VALID RUMMY!`);
      this.roundResult = {
        winnerIdx: p.id,
        winnerName: p.name,
        reason: 'Valid 13-Card Rummy Declaration!',
        scores: roundScores
      };
      return check;
    }

    _advanceTurn() {
      const n = this.players.length;
      for (let step = 1; step <= n; step++) {
        const cand = (this.currentTurn + step) % n;
        if (!this.players[cand].dropped && !this.players[cand].eliminated) {
          this.currentTurn = cand;
          this.phase = 'DRAW';
          return;
        }
      }
    }

    runAITurn(playerIdx) {
      const p = this.players[playerIdx];
      if (!p || !p.isAI || this.phase === 'ROUND_OVER') return { action: 'none' };

      const diff = p.difficulty || 'medium';
      const topOpen = this.discardPile[this.discardPile.length - 1];

      // 1. Draw step
      let pickedOpen = false;
      if (diff !== 'easy' && topOpen && !isJoker(topOpen, this.wildRank)) {
        const curDeadwood = validateDeclaration(findBestGrouping(p.hand, this.wildRank), this.wildRank).points;
        const testGrouping = findBestGrouping([...p.hand, topOpen], this.wildRank);
        const nextPts = testGrouping[testGrouping.length - 1].reduce((s, c) => s + cardPoints(c, this.wildRank), 0);
        if (nextPts < curDeadwood) {
          this.drawFromOpen(playerIdx);
          pickedOpen = true;
        }
      } else if (diff === 'hard' && topOpen && isJoker(topOpen, this.wildRank)) {
        this.drawFromOpen(playerIdx);
        pickedOpen = true;
      }

      if (!pickedOpen) {
        this.drawFromClosed(playerIdx);
      }

      // 2. Check if AI can declare
      for (let i = 0; i < p.hand.length; i++) {
        const fin = p.hand[i];
        const rem = p.hand.filter((_, idx) => idx !== i);
        const grp = findBestGrouping(rem, this.wildRank);
        const check = validateDeclaration(grp, this.wildRank);
        if (check.valid) {
          p.groups = grp;
          const decl = this.declare(playerIdx, fin.id);
          return { action: 'declare', result: decl };
        }
      }

      // 3. Discard highest deadwood non-joker card
      p.groups = findBestGrouping(p.hand, this.wildRank);
      const lastGrp = p.groups[p.groups.length - 1] || p.hand;
      const candidates = lastGrp.filter((c) => !isJoker(c, this.wildRank));
      const pool = candidates.length > 0 ? candidates : p.hand;
      pool.sort((a, b) => cardPoints(b, this.wildRank) - cardPoints(a, this.wildRank));
      const discard = pool[0];
      this.discardCard(playerIdx, discard.id);
      return { action: 'discard', card: discard };
    }
  }

  RummyEngine.SUITS = SUITS;
  RummyEngine.RANKS = RANKS;
  RummyEngine.buildDecks = buildDecks;
  RummyEngine.classifyGroup = classifyGroup;
  RummyEngine.validateDeclaration = validateDeclaration;
  RummyEngine.findBestGrouping = findBestGrouping;
  RummyEngine.cardPoints = cardPoints;
  RummyEngine.isJoker = isJoker;

  global.NeonRummyEngine = RummyEngine;
})(window);
