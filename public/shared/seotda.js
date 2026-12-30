// 섯다 규칙 엔진. 서버와 브라우저(혼자 연습)가 같은 파일을 쓴다.
import { CARDS, cryptoRandom, shuffle } from './engine.js';

/** 1월부터 10월까지 광·열끗과 띠(8월은 광과 열끗) 두 장씩, 모두 20장 */
export const DECK = CARDS.filter((c) => c.m >= 1 && c.m <= 10 && c.id % 4 < 2).map((c) => c.id);
const month = (id) => CARDS[id].m;
const lead = (id) => id % 4 === 0; // 그 달의 광이나 열끗

const PAIRS = { '1,2': ['알리', 700], '1,4': ['독사', 699], '1,9': ['구삥', 698], '1,10': ['장삥', 697], '4,10': ['장사', 696], '4,6': ['세륙', 695] };
const GWANG = 900, TEN = 810;

/** 두 장의 족보: { name, v(세기), trick } */
export function rank(cards) {
  const [a, b] = [...cards].sort((x, y) => x - y);
  const [m, n] = [month(a), month(b)], key = `${m},${n}`, both = lead(a) && lead(b);
  if (both && key === '3,8') return { name: '38광땡', v: 1000 };
  if (both && (key === '1,3' || key === '1,8')) return { name: `${m}${n}광땡`, v: GWANG };
  if (m === n) return { name: m === 10 ? '장땡' : `${m}땡`, v: 800 + m };
  if (both && key === '4,7') return { name: '암행어사', v: 1, trick: 'spy' };
  if (both && key === '3,7') return { name: '땡잡이', v: 0, trick: 'catch' };
  if (key === '4,9') return both ? { name: '멍텅구리 구사', v: 3, trick: 'bigre' } : { name: '구사', v: 3, trick: 're' };
  if (PAIRS[key]) return { name: PAIRS[key][0], v: PAIRS[key][1] };
  const v = (m + n) % 10;
  return { name: v === 9 ? '갑오' : v ? `${v}끗` : '망통', v };
}

const two = ([a, b, c]) => (c === undefined ? [[a, b]] : [[a, b], [a, c], [b, c]]);
/** 세 장 가운데 가장 센 두 장 */
export const bestPair = (hand) => two(hand).sort((x, y) => rank(y).v - rank(x).v)[0];

/** list: [{ seat, cards }] → { winner } 또는 다시 칠 { again: [자리], why } */
export function judge(list) {
  const all = list.map((x) => ({ seat: x.seat, ...rank(x.cards) }));
  const top = Math.max(...all.map((x) => x.v));
  const has = (trick) => all.some((x) => x.trick === trick);
  const seats = all.map((x) => x.seat);
  if (has('bigre') && top < TEN) return { again: seats, why: '멍텅구리 구사' };
  if (has('re') && top <= 700) return { again: seats, why: '구사' };
  for (const x of all) {
    if (x.trick === 'spy' && top === GWANG) x.v = GWANG + 1;
    if (x.trick === 'catch' && top > 800 && top < TEN) x.v = TEN - 0.5;
  }
  const best = Math.max(...all.map((x) => x.v));
  const won = all.filter((x) => x.v === best).map((x) => x.seat);
  return won.length > 1 ? { again: won, why: '비김' } : { winner: won[0] };
}

/** 센 순서로 늘어놓은 족보. 13광땡과 18광땡은 함께 나올 수 없다 */
export const ORDER = ['38광땡', '13·18광땡', '장땡', ...[9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => `${n}땡`), '알리', '독사', '구삥', '장삥', '장사', '세륙', '갑오', ...[8, 7, 6, 5, 4, 3, 2, 1].map((n) => `${n}끗`), '망통'];
const SPECIAL = { // 특수 패: 세기 순서에서 놓일 자리와, 이기고 지고 다시 치는 때
  '38광땡': { win: '모든 패' }, '13·18광땡': { win: '암행어사 말고 모두', lose: '암행어사' }, 장땡: { win: '9땡 이하', lose: '광땡' },
  '9땡': { win: '8땡 이하', lose: '장땡 이상, 땡잡이' }, 망통: { lose: '1끗 이상' }, '1끗': { win: '망통', lose: '2끗 이상' },
  암행어사: { at: '1끗', win: '13광땡, 18광땡, 망통', lose: '38광땡, 땡, 2끗 이상' }, 땡잡이: { at: '망통', win: '1땡부터 9땡까지', lose: '장땡, 광땡, 1끗 이상' },
  구사: { at: '3끗', redo: '모두 알리 이하일 때', lose: '1땡 이상' }, '멍텅구리 구사': { at: '3끗', redo: '모두 9땡 이하일 때', lose: '장땡 이상' },
};
/** 내 패 설명: { list: 내 위아래 족보 다섯, me: 그 안의 내 자리, place: ORDER 에서 내 자리, win, lose, redo } */
export function explain(cards) {
  const { name } = rank(cards), own = name.endsWith('광땡') && name !== '38광땡' ? '13·18광땡' : name, s = SPECIAL[own];
  const k = ORDER.indexOf(s?.at ?? own), from = Math.min(Math.max(0, k - 2), ORDER.length - 5);
  const list = ORDER.slice(from, from + 5);
  list[k - from] = name;
  const about = s ?? { win: `${ORDER[k + 1]} 이하`, lose: `${ORDER[k - 1]} 이상${own.endsWith('땡') ? ', 땡잡이' : ''}` };
  return { list, me: k - from, place: k, win: about.win, lose: about.lose, redo: about.redo };
}

const sum = (a) => a.reduce((x, y) => x + y, 0);
export class Seotda {
  /** stacks: 저마다 가진 냥. unit: 기본 판돈 */
  constructor(n, { first = 0, cards = 2, unit = 100, stacks = Array(n).fill(unit * 100), rng = cryptoRandom } = {}) {
    Object.assign(this, { n, first, cards, unit, stacks: [...stacks], rng, frames: [], result: null });
    this.commit = this.stacks.map((v) => Math.min(v, unit)); // 저마다 건 냥. 시작할 때 기본 판돈을 낸다
    this.gain = Array(n).fill(0); // 비겨서 다시 치기 전에 먼저 정산된 냥
    this.out = Array(n).fill(false);
    this.high = unit;
    this.deal();
  }

  get pot() { return sum(this.commit); }
  get alive() { return this.out.flatMap((o, i) => (o ? [] : [i])); }

  deal() {
    this.deck = shuffle([...DECK], this.rng);
    this.hands = this.out.map((o) => (o ? [] : this.deck.splice(-(this.cards - 1))));
    this.picks = Array(this.n).fill(null);
    this.open = Array(this.n).fill(false);
    this.shown = false; // 승부가 나면 다이한 사람의 패도 모두에게 보인다
    this.round = 1;
    this.betting('deal');
  }

  /** 새 베팅을 연다. 더 걸 사람이 둘이 안 되면 바로 다음으로 */
  betting(type) {
    this.start = this.high;
    this.said = this.out.map((o, i) => (o ? 'die' : this.full(i) ? 'allin' : ''));
    this.acted = new Set();
    this.phase = 'bet';
    this.turn = this.after(this.first - 1);
    this.snap({ type });
    this.next(this.first - 1);
  }

  after(s) {
    for (let k = 1; k <= this.n; k++) { const i = (s + k + this.n) % this.n; if (!this.out[i]) return i; }
    return s;
  }

  full(i) { return this.commit[i] >= this.stacks[i]; }
  /** 이 사람이 걸 수 있는 끝: 가진 냥과, 상대가 받을 수 있는 냥 가운데 작은 쪽 */
  limit(s) { return Math.min(this.stacks[s], Math.max(...this.alive.filter((i) => i !== s).map((i) => this.stacks[i]))); }
  owes(s) { return Math.min(this.high, this.stacks[s]) - this.commit[s]; }

  /** 지금 차례인 사람이 할 수 있는 베팅: { 이름: 더 낼 냥 }. 없으면 할 수 없다 */
  bets(s = this.turn) {
    const cost = this.owes(s), out = { [cost ? 'call' : 'check']: cost }, limit = this.limit(s);
    if (limit <= this.high) return out;
    const to = (x) => Math.min(limit, x) - this.commit[s];
    if (this.high === this.start) out.bbing = to(this.high + this.unit);
    else out.double = to(this.start + 2 * (this.high - this.start));
    out.half = to(this.high + Math.ceil((this.pot + cost) / 2 / this.unit) * this.unit);
    out.allin = to(limit);
    return out;
  }

  act(s, a) {
    if (this.phase === 'pick') return this.pick(s, a);
    if (this.phase !== 'bet' || s !== this.turn || !a) return false;
    if (a.type === 'die') {
      this.out[s] = true;
      this.said[s] = 'die';
      this.snap({ type: 'die', seat: s });
      if (this.alive.length === 1) { this.win(this.alive[0], true); return true; }
    } else {
      const bets = this.bets(s);
      if (!Object.hasOwn(bets, a.type)) return false;
      this.commit[s] += bets[a.type];
      if (this.commit[s] > this.high) { this.high = this.commit[s]; this.acted.clear(); }
      this.said[s] = this.full(s) ? 'allin' : a.type;
      this.snap({ type: a.type, seat: s, n: bets[a.type] });
    }
    this.acted.add(s);
    this.next(s);
    return true;
  }

  /** 다음에 정할 사람에게 차례를 넘긴다. 없으면 베팅이 끝난다 */
  next(s) {
    const able = this.alive.filter((i) => !this.full(i));
    const wait = able.filter((i) => !this.acted.has(i) && (this.owes(i) > 0 || able.length > 1));
    if (!wait.length) { this.close(); return; }
    let i = this.after(s);
    while (!wait.includes(i)) i = this.after(i);
    this.turn = i;
  }

  /** 베팅 한 바퀴가 끝났다 */
  close() {
    if (this.round === 1) {
      for (const i of this.alive) this.hands[i].push(this.deck.pop());
      this.round = 2;
      this.betting('second');
    } else if (this.cards === 3) {
      this.phase = 'pick';
      this.turn = this.after(this.first - 1);
    } else this.showdown();
  }

  /** 세 장 가운데 쓸 두 장. 기다리지 않게 남은 사람 누구나 먼저 고를 수 있다 */
  pick(s, a) {
    const hand = this.hands[s];
    if (!hand || this.out[s] || this.picks[s] || a?.type !== 'pick' || !Array.isArray(a.cards)) return false;
    const cards = [...new Set(a.cards)];
    if (cards.length !== 2 || !cards.every((c) => hand.includes(c))) return false;
    this.picks[s] = cards;
    const left = this.alive.filter((i) => !this.picks[i]);
    if (left.length) { if (this.picks[this.turn]) this.turn = left[0]; } else this.showdown();
    return true;
  }

  showdown() {
    const list = this.alive.map((seat) => ({ seat, cards: this.picks[seat] ?? this.hands[seat] }));
    for (const { seat, cards } of list) { this.open[seat] = true; this.picks[seat] = cards; }
    this.shown = true;
    this.snap({ type: 'open' });
    const r = judge(list);
    if (r.winner !== undefined) { this.win(r.winner, false); return; }
    this.snap({ type: 'again', text: r.why });
    // 비기면 비긴 사람끼리, 구사는 남은 사람 모두 다시 친다. 다시 칠 사람보다 더 건 냥은 그만큼 건 사람끼리 먼저 정산한다
    const top = Math.max(...r.again.map((i) => this.commit[i]));
    const over = this.commit.map((v) => Math.max(0, v - top));
    if (sum(over)) this.share(over, this.alive.filter((i) => !r.again.includes(i)));
    this.stacks = this.stacks.map((v, i) => v - over[i]);
    this.commit = this.commit.map((v) => Math.min(v, top));
    this.high = top;
    this.out = this.out.map((_, i) => !r.again.includes(i));
    this.deal();
  }

  /** 건 냥을 센 사람부터 자기가 건 만큼씩 가져간다. 아무도 받을 수 없는 냥은 건 사람에게 돌아간다 */
  share(bets, seats, first = null) {
    const left = [...bets];
    const paid = left.map((v) => -v);
    let list = seats.filter((i) => left[i] > 0);
    while (list.length) {
      const worth = (i) => (i === first ? Infinity : this.open[i] ? rank(this.picks[i]).v : 0);
      const best = Math.max(...list.map(worth));
      const won = list.filter((i) => worth(i) === best);
      const line = Math.min(...won.map((i) => left[i])); // 똑같이 센 사람끼리는 나눠 갖는다
      const pot = sum(left.map((v) => Math.min(v, line)));
      left.forEach((v, i) => { left[i] = v - Math.min(v, line); });
      const each = Math.floor(pot / won.length);
      won.forEach((i, k) => { paid[i] += each + (k ? 0 : pot - each * won.length); });
      list = list.filter((i) => left[i] > 0);
    }
    left.forEach((v, i) => { paid[i] += v; });
    paid.forEach((v, i) => { this.gain[i] += v; });
  }

  win(winner, fold) {
    this.phase = 'over';
    this.turn = winner;
    this.share(this.commit, this.alive, winner);
    this.result = { winner, fold, pay: this.gain, names: this.picks.map((p, i) => (this.open[i] ? rank(p).name : '')) };
    if (fold) { this.shown = true; this.snap({ type: 'show' }); }
    this.snap({ type: 'win', seat: winner });
  }

  // ---------- 화면에 보낼 것 ----------
  snap(ev) { this.frames.push({ ev, state: this.capture('anim') }); }
  capture(phase = this.phase) {
    return structuredClone({
      n: this.n, cards: this.cards, phase, turn: this.turn, round: this.round, commit: this.commit, high: this.high, pot: this.pot,
      out: this.out, said: this.said, hands: this.hands, picks: this.picks, open: this.open, shown: this.shown, result: this.result,
      bets: phase === 'bet' ? this.bets() : null,
    });
  }
  drain() {
    const f = this.frames;
    this.frames = [];
    f.push({ ev: null, state: this.capture() });
    return f;
  }

  /** seat 자리에서 보이는 것만 남긴다 */
  static view({ ev, state: s }, seat) {
    const hide = (a, i) => i === seat || s.shown;
    return { ev, state: {
      ...s, you: seat,
      hands: s.hands.map((h, i) => (hide(h, i) ? h : h.map(() => null))),
      picks: s.picks.map((p, i) => (hide(p, i) ? p : p && [])),
      bets: s.turn === seat ? s.bets : null,
    } };
  }
}

// ---------- 컴퓨터 상대: 자기 패와 베팅만 보고 정한다 ----------
/** 남은 패를 무작위로 나눠 보며 이길 가능성을 어림한다 */
function chance(g, s, tries = 90) {
  const mine = g.hands[s], rest = DECK.filter((c) => !mine.includes(c)), rivals = g.alive.length - 1;
  let won = 0;
  for (let k = 0; k < tries; k++) {
    const deck = shuffle([...rest], Math.random), full = (h) => bestPair([...h, ...deck.splice(0, g.cards - h.length)]);
    const list = [{ seat: 0, cards: full(mine) }, ...Array.from({ length: rivals }, (_, i) => ({ seat: i + 1, cards: full([]) }))];
    const r = judge(list);
    won += r.winner === 0 ? 1 : r.again?.includes(0) ? 1 / r.again.length : 0;
  }
  return won / tries;
}
export function seotdaBot(g, luck = Math.random) {
  const s = g.turn;
  if (g.phase === 'pick') return { type: 'pick', cards: bestPair(g.hands[s]) };
  const bets = g.bets(s), cost = bets.call ?? 0, fair = 1 / g.alive.length;
  const p = chance(g, s) * (1 - Math.min(0.4, 0.07 * Math.log2(g.high / g.unit))); // 판이 커질수록 상대 패가 좋다고 보고 깎는다
  if (cost && p < cost / (g.pot + cost) && luck() > 0.08) return { type: 'die' };
  const small = bets.bbing ? 'bbing' : 'double';
  if (bets.half && (p > fair * 1.45 ? luck() < 0.65 : luck() < 0.05)) return { type: p > 0.86 && luck() < 0.12 ? 'allin' : p > fair * 1.8 && luck() < 0.5 ? 'half' : small };
  return { type: cost ? 'call' : 'check' };
}
/** 자리를 비운 사람: 더 내지 않는다 */
export const seotdaIdle = (g) => (g.phase === 'pick' ? seotdaBot(g) : { type: 'check' in g.bets() ? 'check' : 'die' });
