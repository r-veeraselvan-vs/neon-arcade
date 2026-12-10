(function (global) {
  'use strict';

  const COLORS = ['red', 'blue', 'green', 'yellow'];

  function buildDeck() {
    const deck = [];
    let id = 1;
    for (const color of COLORS) {
      deck.push({ id: id++, color, type: 'number', value: '0', points: 0 });
      for (let n = 1; n <= 9; n++) {
        deck.push({ id: id++, color, type: 'number', value: String(n), points: n });
        deck.push({ id: id++, color, type: 'number', value: String(n), points: n });
      }
      for (const act of ['skip', 'reverse', 'draw2']) {
        deck.push({ id: id++, color, type: 'action', value: act, points: 20 });
        deck.push({ id: id++, color, type: 'action', value: act, points: 20 });
      }
    }
    for (let i = 0; i < 4; i++) {
      deck.push({ id: id++, color: 'wild', type: 'wild', value: 'wild', points: 50 });
      deck.push({ id: id++, color: 'wild', type: 'wild', value: 'wild4', points: 50 });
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

  function calcHandPoints(hand) {
    return hand.reduce((sum, c) => sum + c.points, 0);
  }

  class UnoEngine {
    constructor(rules = {}) {
      this.rules = {
        stacking: false,
        jumpIn: false,
        sevenO: false,
        handSize: 7,
        targetScore: 500,
        allowWild4Challenge: true,
        ...rules
      };
      this.players = [];
      this.drawPile = [];
      this.discardPile = [];
      this.activeColor = 'red';
      this.direction = 1;
      this.currentTurn = 0;
      this.pendingDraw = 0;
      this.pendingWild4 = null; // { offenderIdx, victimIdx, wasIllegal }
      this.unoVulnerableIdx = null;
      this.roundOver = false;
      this.roundWinner = null;
      this.matchOver = false;
      this.matchWinner = null;
      this.roundNumber = 1;
    }

    startMatch(playerConfigs, rulesOverride = {}) {
      this.rules = { ...this.rules, ...rulesOverride };
      this.players = playerConfigs.map((p, idx) => ({
        id: idx,
        name: p.name,
        isAI: !!p.isAI,
        difficulty: p.difficulty || 'medium',
        hand: [],
        score: 0,
        unoCalled: false
      }));
      this.roundNumber = 1;
      this.matchOver = false;
      this.matchWinner = null;
      this.startRound();
    }

    startRound() {
      this.drawPile = shuffle(buildDeck());
      this.discardPile = [];
      this.direction = 1;
      this.currentTurn = 0;
      this.pendingDraw = 0;
      this.pendingWild4 = null;
      this.unoVulnerableIdx = null;
      this.roundOver = false;
      this.roundWinner = null;

      this.players.forEach((p) => {
        p.hand = [];
        p.unoCalled = false;
        for (let i = 0; i < this.rules.handSize; i++) {
          p.hand.push(this._drawOne());
        }
      });

      // Flip non-wild4 first card
      let first = this._drawOne();
      while (first.value === 'wild4') {
        this.drawPile.unshift(first);
        shuffle(this.drawPile);
        first = this._drawOne();
      }
      this.discardPile.push(first);
      this.activeColor = first.color === 'wild' ? COLORS[Math.floor(Math.random() * 4)] : first.color;
    }

    _drawOne() {
      if (this.drawPile.length === 0) {
        if (this.discardPile.length <= 1) return null;
        const top = this.discardPile.pop();
        this.drawPile = shuffle(this.discardPile);
        this.discardPile = [top];
      }
      return this.drawPile.pop() || null;
    }

    topCard() {
      return this.discardPile[this.discardPile.length - 1];
    }

    nextIdx(fromIdx = this.currentTurn, steps = 1) {
      const n = this.players.length;
      return ((fromIdx + this.direction * steps) % n + n) % n;
    }

    hasMatchingColor(hand) {
      return hand.some((c) => c.color === this.activeColor);
    }

    isCardPlayable(card, hand) {
      if (this.roundOver) return false;
      const top = this.topCard();

      if (this.pendingDraw > 0) {
        if (!this.rules.stacking) return false;
        if (top.value === 'draw2' && (card.value === 'draw2' || card.value === 'wild4')) return true;
        if (top.value === 'wild4' && card.value === 'wild4') return true;
        return false;
      }

      if (card.value === 'wild') return true;
      if (card.value === 'wild4') {
        // If challenge mode is ON, player may bluff Wild4; if OFF, enforce strict legality
        return this.rules.allowWild4Challenge ? true : !this.hasMatchingColor(hand);
      }
      if (card.color === this.activeColor) return true;
      if (card.value === top.value) return true;
      return false;
    }

    drawCards(playerIdx, count) {
      const drawn = [];
      for (let i = 0; i < count; i++) {
        const c = this._drawOne();
        if (c) {
          this.players[playerIdx].hand.push(c);
          drawn.push(c);
        }
      }
      this.players[playerIdx].unoCalled = false;
      if (this.unoVulnerableIdx === playerIdx && this.players[playerIdx].hand.length > 1) {
        this.unoVulnerableIdx = null;
      }
      return drawn;
    }

    drawForTurn(playerIdx) {
      if (playerIdx !== this.currentTurn || this.roundOver) return null;
      if (this.pendingDraw > 0) {
        const count = this.pendingDraw;
        this.pendingDraw = 0;
        const cards = this.drawCards(playerIdx, count);
        this.currentTurn = this.nextIdx(playerIdx, 1);
        return { count, cards, forced: true, playableDrawn: null };
      }
      const cards = this.drawCards(playerIdx, 1);
      const drawn = cards[0] || null;
      const playable = drawn && this.isCardPlayable(drawn, this.players[playerIdx].hand);
      if (!playable) {
        this.currentTurn = this.nextIdx(playerIdx, 1);
      }
      return { count: 1, cards, forced: false, playableDrawn: playable ? drawn : null };
    }

    passAfterDraw(playerIdx) {
      if (playerIdx !== this.currentTurn || this.roundOver) return;
      this.currentTurn = this.nextIdx(playerIdx, 1);
    }

    callUno(playerIdx) {
      const p = this.players[playerIdx];
      if (!p) return false;
      if (p.hand.length <= 2) {
        p.unoCalled = true;
        if (this.unoVulnerableIdx === playerIdx) this.unoVulnerableIdx = null;
        return true;
      }
      return false;
    }

    catchUno(catcherIdx) {
      if (this.unoVulnerableIdx === null || this.unoVulnerableIdx === catcherIdx) return null;
      const targetIdx = this.unoVulnerableIdx;
      this.unoVulnerableIdx = null;
      this.drawCards(targetIdx, 2);
      return targetIdx;
    }

    playCard(playerIdx, cardId, chosenColor = null, swapTargetIdx = null) {
      const player = this.players[playerIdx];
      if (!player || this.roundOver) return { ok: false, reason: 'Invalid state' };

      const cardIdx = player.hand.findIndex((c) => c.id === cardId);
      if (cardIdx < 0) return { ok: false, reason: 'Card not in hand' };
      const card = player.hand[cardIdx];

      // Jump-in check (out of turn exact match)
      const isJumpIn = playerIdx !== this.currentTurn;
      if (isJumpIn) {
        const top = this.topCard();
        if (!this.rules.jumpIn || this.pendingDraw > 0 || card.color !== top.color || card.value !== top.value) {
          return { ok: false, reason: 'Not your turn' };
        }
      } else if (!this.isCardPlayable(card, player.hand)) {
        return { ok: false, reason: 'Card is not playable' };
      }

      const hadMatchingColor = this.hasMatchingColor(player.hand);

      // Clear previous UNO vulnerability on new turn action
      if (this.unoVulnerableIdx !== null && this.unoVulnerableIdx !== playerIdx) {
        this.unoVulnerableIdx = null;
      }

      player.hand.splice(cardIdx, 1);
      this.discardPile.push(card);

      if (card.type === 'wild') {
        this.activeColor = COLORS.includes(chosenColor) ? chosenColor : COLORS[0];
      } else {
        this.activeColor = card.color;
      }

      // Check UNO status if 1 card left
      if (player.hand.length === 1) {
        if (!player.unoCalled) this.unoVulnerableIdx = playerIdx;
      } else if (player.hand.length !== 1) {
        player.unoCalled = false;
      }

      // Check round win
      if (player.hand.length === 0) {
        let pts = 0;
        this.players.forEach((op, idx) => {
          if (idx !== playerIdx) pts += calcHandPoints(op.hand);
        });
        player.score += pts;
        this.roundOver = true;
        this.roundWinner = { playerIdx, name: player.name, points: pts };
        if (player.score >= this.rules.targetScore) {
          this.matchOver = true;
          this.matchWinner = player;
        }
        return { ok: true, card, roundWin: true, points: pts };
      }

      // Seven-O House Rules
      if (this.rules.sevenO) {
        if (card.value === '7') {
          const target = swapTargetIdx !== null && swapTargetIdx !== playerIdx
            ? swapTargetIdx
            : this.nextIdx(playerIdx, 1);
          const tmp = player.hand;
          player.hand = this.players[target].hand;
          this.players[target].hand = tmp;
        } else if (card.value === '0') {
          const hands = this.players.map((p) => p.hand);
          const n = this.players.length;
          for (let i = 0; i < n; i++) {
            const dest = (i + this.direction + n) % n;
            this.players[dest].hand = hands[i];
          }
        }
      }

      // Advance turn & apply card effects
      let step = 1;
      this.pendingWild4 = null;

      if (card.value === 'skip') {
        step = 2;
      } else if (card.value === 'reverse') {
        if (this.players.length === 2) {
          step = 2;
        } else {
          this.direction *= -1;
          step = 1;
        }
      } else if (card.value === 'draw2') {
        if (this.rules.stacking) {
          this.pendingDraw += 2;
          step = 1;
        } else {
          const victim = this.nextIdx(playerIdx, 1);
          this.drawCards(victim, 2);
          step = 2;
        }
      } else if (card.value === 'wild4') {
        if (this.rules.stacking) {
          this.pendingDraw += 4;
          step = 1;
        } else {
          const victim = this.nextIdx(playerIdx, 1);
          if (this.rules.allowWild4Challenge) {
            this.pendingWild4 = { offenderIdx: playerIdx, victimIdx: victim, wasIllegal: hadMatchingColor };
            this.currentTurn = victim;
            return { ok: true, card, challengeAvailable: true };
          } else {
            this.drawCards(victim, 4);
            step = 2;
          }
        }
      }

      this.currentTurn = this.nextIdx(playerIdx, step);
      return { ok: true, card };
    }

    resolveWild4Challenge(acceptPenalty) {
      if (!this.pendingWild4) return null;
      const { offenderIdx, victimIdx, wasIllegal } = this.pendingWild4;
      this.pendingWild4 = null;

      if (acceptPenalty) {
        this.drawCards(victimIdx, 4);
        this.currentTurn = this.nextIdx(victimIdx, 1);
        return { challenged: false, penalizedIdx: victimIdx, count: 4 };
      }

      if (wasIllegal) {
        this.drawCards(offenderIdx, 4);
        this.currentTurn = victimIdx;
        return { challenged: true, success: true, penalizedIdx: offenderIdx, count: 4 };
      } else {
        this.drawCards(victimIdx, 6);
        this.currentTurn = this.nextIdx(victimIdx, 1);
        return { challenged: true, success: false, penalizedIdx: victimIdx, count: 6 };
      }
    }

    chooseAIMove(playerIdx) {
      const player = this.players[playerIdx];
      if (!player) return null;
      const legal = player.hand.filter((c) => this.isCardPlayable(c, player.hand));
      if (legal.length === 0) return { action: 'draw' };

      const diff = player.difficulty || 'medium';
      const pickBestColor = () => {
        if (diff === 'easy') return COLORS[Math.floor(Math.random() * 4)];
        const counts = { red: 0, blue: 0, green: 0, yellow: 0 };
        player.hand.forEach((c) => { if (counts[c.color] !== undefined) counts[c.color]++; });
        return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
      };

      // In hard/medium, avoid illegal wild4 bluffing
      const safeLegal = diff === 'easy'
        ? legal
        : legal.filter((c) => c.value !== 'wild4' || !this.hasMatchingColor(player.hand));
      const pool = safeLegal.length > 0 ? safeLegal : legal;

      let chosen = pool[0];
      if (diff === 'easy') {
        chosen = pool[Math.floor(Math.random() * pool.length)];
      } else {
        const nextP = this.players[this.nextIdx(playerIdx, 1)];
        const urgent = nextP && nextP.hand.length <= 3;
        pool.sort((a, b) => {
          const score = (c) => {
            let s = 0;
            if (c.color === this.activeColor) s += 20;
            if (urgent && (c.value === 'draw2' || c.value === 'wild4' || c.value === 'skip')) s += 45;
            if (c.type === 'wild') s -= 12;
            s += c.points * 0.4;
            return s;
          };
          return score(b) - score(a);
        });
        chosen = pool[0];
      }

      if (player.hand.length === 2) {
        // AI calls UNO 85% of the time on hard/medium, 50% on easy
        const unoChance = diff === 'hard' ? 0.92 : diff === 'medium' ? 0.8 : 0.5;
        if (Math.random() < unoChance) this.callUno(playerIdx);
      }

      return {
        action: 'play',
        card: chosen,
        chosenColor: chosen.type === 'wild' ? pickBestColor() : null
      };
    }
  }

  UnoEngine.COLORS = COLORS;
  UnoEngine.buildDeck = buildDeck;
  UnoEngine.calcHandPoints = calcHandPoints;

  global.NeonUnoEngine = UnoEngine;
})(window);
