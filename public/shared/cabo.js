// 카보 규칙 엔진. 0과 13은 두 장씩, 1~12는 네 장씩. 합이 낮은 사람이 이긴다.
// 카드의 u 는 자리를 따라가기 위한 임의 번호라서 숫자를 알려 주지 않는다.
import { cryptoRandom } from './engine.js';

export const POWER = (v) => (v === 7 || v === 8 ? 'peek' : v === 9 || v === 10 ? 'spy' : v === 11 || v === 12 ? 'trade' : null);
const VALUES = [0, 0, 13, 13, ...Array.from({ length: 12 }, (_, i) => Array(4).fill(i + 1)).flat()];
const LIMIT = 100, PENALTY = 10, MOON = 50;
const sum = (a) => a.reduce((x, y) => x + y, 0);

export class Cabo {
  constructor(n, { first = 0, totals = Array(n).fill(0), resets = Array(n).fill(false), rng = cryptoRandom } = {}) {
    Object.assign(this, { n, rng, totals: [...totals], resets: [...resets] });
    this.count = 0;
    this.deck = this.shuffle(VALUES);
    this.hands = Array.from({ length: n }, () => this.deck.splice(-4));
    this.pile = [this.deck.pop()];
    this.know = Array.from({ length: n }, () => new Set()); // 봇이 대신 둘 때 쓰는, 그 자리가 본 카드
    this.start = first;
    this.turn = first;
    this.phase = 'peek'; // peek | turn | drawn | power | look | over
    this.peeks = Array(n).fill(null); // 처음에 고른 두 장
    this.ready = Array(n).fill(false);
    this.drawn = null; // { card, pile }
    this.power = null;
    this.look = null; // { seat, owner, slot }
    this.caller = -1;
    this.moves = 0;
    this.result = null;
    this.frames = [];
    this.snap({ type: 'deal' });
  }

  shuffle(values) {
    const a = values.map((v) => ({ v, u: `${Math.floor(this.rng() * 2 ** 32).toString(36)}-${this.count++}`, open: false }));
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    // 번호의 순서로 숫자를 짐작하지 못하게 섞은 뒤에 다시 붙인다
    return a.map((c, i) => ({ ...c, u: `${c.u.split('-')[0]}-${this.count + i}` }));
  }

  // ---------- 장면 ----------
  snap(ev) { this.frames.push({ ev, state: this.capture('anim') }); }
  capture(phase = this.phase) {
    return structuredClone({
      n: this.n, turn: this.turn, phase, hands: this.hands, deck: this.deck.length, pile: this.pile.at(-1) ?? null,
      drawn: this.drawn, power: this.power, look: this.look, peeks: this.peeks, ready: this.ready,
      caller: this.caller, totals: this.totals, result: phase === 'over' ? this.result : null,
    });
  }
  drain() {
    const f = this.frames;
    this.frames = [];
    f.push({ ev: null, state: this.capture() });
    return f;
  }

  /** seat 가 볼 수 있는 숫자만 남긴다. 관전자는 -1 */
  static view({ ev, state: s }, seat) {
    const all = s.phase === 'over' || ev?.type === 'reveal';
    const sees = (o, i, c) => all || c.open || ev?.show?.includes(c.u)
      || (s.look?.seat === seat && s.look.owner === o && s.look.slot === i)
      || (o === seat && !s.ready[seat] && s.peeks[seat]?.includes(i));
    const hide = (c, yes) => ({ u: c.u, open: c.open, v: yes ? c.v : null });
    return {
      ev,
      state: {
        ...s, you: seat,
        hands: s.hands.map((h, o) => h.map((c, i) => hide(c, sees(o, i, c)))),
        drawn: s.drawn && { pile: s.drawn.pile, card: hide(s.drawn.card, s.drawn.pile || s.turn === seat) },
        peeks: s.peeks.map((p, o) => (o === seat ? p : p && [])),
      },
    };
  }

  // ---------- 동작: 규칙에 어긋나면 false ----------
  act(seat, a) {
    if (!a || !(seat >= 0 && seat < this.n)) return false;
    if (this.phase === 'peek') return this.first(seat, a);
    if (seat !== this.turn) return false;
    switch (`${this.phase}:${a.type}`) {
      case 'turn:draw': return this.draw(seat);
      case 'turn:take':
        this.drawn = { card: this.pile.pop(), pile: true };
        this.phase = 'drawn';
        this.snap({ type: 'take', seat });
        return true;
      case 'turn:cabo':
        if (this.caller >= 0) return false;
        this.caller = seat;
        this.snap({ type: 'cabo', seat });
        return this.next();
      case 'drawn:back': // 버린 카드를 집었다가 마음을 바꿈
        if (!this.drawn.pile) return false;
        this.pile.push(this.drawn.card);
        this.drawn = null;
        this.phase = 'turn';
        return true;
      case 'drawn:swap': return this.swap(seat, a.slots);
      case 'drawn:discard': return this.discard(seat);
      case 'power:skip': return this.next();
      case 'power:look': return this.see(seat, a.owner, a.slot);
      case 'power:trade': return this.trade(seat, a.slot, a.owner, a.other);
      case 'look:ok': return this.next();
      default: return false;
    }
  }

  first(seat, a) {
    if (a.type === 'peek' && !this.peeks[seat]) {
      const s = a.slots;
      if (!Array.isArray(s) || s.length !== 2 || s[0] === s[1] || !s.every((i) => this.hands[seat][i] && Number.isInteger(i))) return false;
      this.peeks[seat] = [...s];
      s.forEach((i) => this.know[seat].add(this.hands[seat][i].u));
      return true;
    }
    if (a.type !== 'ok' || !this.peeks[seat] || this.ready[seat]) return false;
    this.ready[seat] = true;
    // 아직 안 본 사람을 기다린다
    const wait = this.ready.findIndex((r) => !r);
    this.turn = wait < 0 ? this.start : wait;
    if (wait < 0) { this.phase = 'turn'; this.snap({ type: 'begin' }); }
    return true;
  }

  draw(seat) {
    if (!this.deck.length) {
      const top = this.pile.pop();
      this.deck = this.shuffle(this.pile.map((c) => c.v));
      this.pile = [top];
    }
    this.drawn = { card: this.deck.pop(), pile: false };
    this.know[seat].add(this.drawn.card.u);
    this.phase = 'drawn';
    this.snap({ type: 'draw', seat });
    return true;
  }

  swap(seat, slots) {
    const hand = this.hands[seat];
    if (!Array.isArray(slots) || !slots.length || new Set(slots).size !== slots.length || !slots.every((i) => Number.isInteger(i) && hand[i])) return false;
    const old = [...slots].sort((a, b) => a - b).map((i) => hand[i]);
    const { card, pile } = this.drawn;
    card.open = pile; // 버린 더미에서 가져온 카드는 앞면으로 둔다
    this.drawn = null;
    if (old.some((c) => c.v !== old[0].v)) {
      // 숫자가 다르면 모두에게 보여 준 뒤 제자리에 두고, 가져온 카드까지 떠안는다
      hand.push(card);
      for (const k of this.know) old.forEach((c) => k.add(c.u));
      this.snap({ type: 'fail', seat, show: old.map((c) => c.u) });
      return this.next();
    }
    hand[hand.indexOf(old[0])] = card;
    this.hands[seat] = hand.filter((c) => !old.includes(c));
    old.forEach((c) => { c.open = false; });
    this.pile.push(...old);
    this.snap({ type: 'swap', seat, count: old.length });
    return this.next();
  }

  discard(seat) {
    if (this.drawn.pile) return false;
    const { card } = this.drawn;
    this.drawn = null;
    this.pile.push(card);
    this.snap({ type: 'discard', seat });
    const p = POWER(card.v);
    if (!p || (p === 'trade' && !this.targets(seat).length)) return this.next();
    this.power = p;
    this.phase = 'power';
    return true;
  }

  /** 맞바꿀 수 있는 상대. 카보를 외친 사람의 카드는 건드리지 못한다. */
  targets(seat) { return this.hands.map((_, i) => i).filter((i) => i !== seat && i !== this.caller); }

  see(seat, owner, slot) {
    if (this.power === 'trade' || (this.power === 'peek') !== (owner === seat)) return false;
    const c = Number.isInteger(slot) && this.hands[owner]?.[slot];
    if (!c) return false;
    this.know[seat].add(c.u);
    this.look = { seat, owner, slot };
    this.phase = 'look';
    this.snap({ type: this.power, seat, owner });
    return true;
  }

  trade(seat, slot, owner, other) {
    if (this.power !== 'trade' || !this.targets(seat).includes(owner)) return false;
    const [a, b] = [this.hands[seat], this.hands[owner]];
    if (!Number.isInteger(slot) || !Number.isInteger(other) || !a[slot] || !b[other]) return false;
    [a[slot], b[other]] = [b[other], a[slot]];
    this.snap({ type: 'trade', seat, owner });
    return this.next();
  }

  next() {
    this.power = null;
    this.look = null;
    this.moves++;
    this.turn = (this.turn + 1) % this.n;
    if (this.turn === this.caller) this.finish(); else this.phase = 'turn';
    return true;
  }

  finish() {
    const sums = this.hands.map((h) => sum(h.map((c) => c.v)));
    const moon = this.hands.findIndex((h) => h.map((c) => c.v).sort((a, b) => a - b).join() === '12,12,13,13');
    const low = Math.min(...sums);
    const scores = sums.map((v, i) => (moon >= 0 ? (i === moon ? 0 : MOON) : v === low ? 0 : v + (i === this.caller ? PENALTY : 0)));
    this.totals = this.totals.map((v, i) => {
      const x = v + scores[i];
      if (x !== LIMIT || this.resets[i]) return x;
      this.resets[i] = true;
      return LIMIT / 2; // 딱 100점이면 한 번은 50점으로
    });
    const match = this.totals.some((v) => v > LIMIT);
    const best = Math.min(...this.totals);
    this.result = {
      sums, scores, moon, match, caller: this.caller, cards: this.hands.map((h) => h.map((c) => c.v)),
      winners: scores.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0),
      champs: match ? this.totals.map((v, i) => (v === best ? i : -1)).filter((i) => i >= 0) : [],
    };
    this.snap({ type: 'reveal' });
    this.phase = 'over';
  }
}

// ---------- 컴퓨터 상대: 그 자리가 본 카드만 안다 ----------
const GUESS = 6.5;
export function caboBot(g) {
  const s = g.turn, hand = g.hands[s];
  const val = (c, seat = s) => (c.open || g.know[seat].has(c.u) ? c.v : null);
  const est = hand.map((c) => val(c) ?? GUESS);
  const slot = (f) => hand.findIndex(f);
  switch (g.phase) {
    case 'peek': return g.peeks[s] ? { type: 'ok' } : { type: 'peek', slots: [0, 1] };
    case 'look': return { type: 'ok' };
    case 'turn': {
      if (g.caller < 0 && g.moves >= g.n && sum(est) <= 6 + g.moves / g.n / 3) return { type: 'cabo' };
      const top = g.pile.at(-1).v;
      return { type: top <= 4 && Math.max(...est) >= top + 3 ? 'take' : 'draw' };
    }
    case 'drawn': {
      const v = g.drawn.card.v;
      // 아는 카드 가운데 같은 숫자를 한꺼번에 버리면 가장 많이 줄어든다
      let best = { gain: -Infinity, slots: [] };
      hand.forEach((c, i) => {
        const x = val(c);
        const slots = x === null ? [i] : hand.flatMap((d, j) => (val(d) === x ? [j] : []));
        const gain = sum(slots.map((j) => est[j])) - v;
        if (gain > best.gain) best = { gain, slots };
      });
      return g.drawn.pile || best.gain > 0.6 ? { type: 'swap', slots: best.slots } : { type: 'discard' };
    }
    default: { // power
      const others = (list) => list.flatMap((o) => g.hands[o].map((c, i) => ({ o, i, v: val(c) })));
      if (g.power === 'peek') { const i = slot((c) => val(c) === null); return i < 0 ? { type: 'skip' } : { type: 'look', owner: s, slot: i }; }
      if (g.power === 'spy') { const x = others(g.hands.map((_, i) => i).filter((i) => i !== s)).find((c) => c.v === null); return x ? { type: 'look', owner: x.o, slot: x.i } : { type: 'skip' }; }
      const x = others(g.targets(s)).sort((a, b) => (a.v ?? GUESS) - (b.v ?? GUESS))[0];
      const worst = est.indexOf(Math.max(...est));
      return x && est[worst] - (x.v ?? GUESS) >= 2 ? { type: 'trade', slot: worst, owner: x.o, other: x.i } : { type: 'skip' };
    }
  }
}
