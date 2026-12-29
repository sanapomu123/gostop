// 고스톱 규칙 엔진. 서버와 브라우저(혼자 연습)가 같은 파일을 쓴다.
// 카드 종류: gwang 광 · yeol 열끗 · tti 띠 · pi 피 (v = 피 장수)

const MONTHS = [
  ['gwang', 'tti:hong', 'pi', 'pi'],
  ['yeol:godori', 'tti:hong', 'pi', 'pi'],
  ['gwang', 'tti:hong', 'pi', 'pi'],
  ['yeol:godori', 'tti:cho', 'pi', 'pi'],
  ['yeol', 'tti:cho', 'pi', 'pi'],
  ['yeol', 'tti:cheong', 'pi', 'pi'],
  ['yeol', 'tti:cho', 'pi', 'pi'],
  ['gwang', 'yeol:godori', 'pi', 'pi'],
  ['yeol:gukjin', 'tti:cheong', 'pi', 'pi'],
  ['yeol', 'tti:cheong', 'pi', 'pi'],
  ['gwang', 'ssang', 'pi', 'pi'],
  ['gwang:bi', 'yeol', 'tti:bi', 'ssang'],
];

export const CARDS = [];
MONTHS.forEach((kinds, i) => kinds.forEach((s) => {
  const [k, tag = ''] = s.split(':');
  CARDS.push(k === 'ssang'
    ? { id: CARDS.length, m: i + 1, k: 'pi', tag: 'ssang', v: 2 }
    : { id: CARDS.length, m: i + 1, k, tag, v: k === 'pi' ? 1 : 0 });
}));
// 보너스 쌍피 두 장 (m = 0)
CARDS.push({ id: 48, m: 0, k: 'pi', tag: 'bonus', v: 2 }, { id: 49, m: 0, k: 'pi', tag: 'bonus', v: 2 });

const C = (id) => CARDS[id];
const isBonus = (id) => C(id).m === 0;
export const GUKJIN = CARDS.find((c) => c.tag === 'gukjin').id;

export function cryptoRandom() {
  return globalThis.crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}

const shuffled = (rng) => shuffle(CARDS.map((c) => c.id), rng);
export function shuffle(a, rng) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function piCount(cap, gukjinAsPi = false) {
  return cap.reduce((s, id) => s + (id === GUKJIN && gukjinAsPi ? 2 : C(id).v), 0);
}

function scoreAs(cap, gukjinAsPi) {
  const cs = cap.map(C).filter((c) => !(gukjinAsPi && c.id === GUKJIN));
  const of = (k) => cs.filter((c) => c.k === k);
  const parts = [];
  const add = (name, pts) => { if (pts > 0) parts.push([name, pts]); };

  const g = of('gwang');
  if (g.length === 5) add('오광', 15);
  else if (g.length === 4) add('사광', 4);
  else if (g.length === 3) g.some((c) => c.tag === 'bi') ? add('비삼광', 2) : add('삼광', 3);

  const y = of('yeol');
  if (y.filter((c) => c.tag === 'godori').length === 3) add('고도리', 5);
  add(`열끗 ${y.length}장`, y.length - 4);

  const t = of('tti');
  for (const [tag, name] of [['hong', '홍단'], ['cheong', '청단'], ['cho', '초단']]) {
    if (t.filter((c) => c.tag === tag).length === 3) add(name, 3);
  }
  add(`띠 ${t.length}장`, t.length - 4);

  const pi = piCount(cap, gukjinAsPi);
  add(`피 ${pi}장`, pi - 9);

  return {
    total: parts.reduce((s, p) => s + p[1], 0),
    parts, pi, gwang: g.length, yeol: y.length, tti: t.length, gukjinAsPi,
  };
}

/** 국진은 가져간 사람이 고른 쪽(as: 'yeol' | 'pi')으로, 아직 고르지 않았으면 높은 쪽으로 계산한다. */
export function score(cap, as = null) {
  const a = scoreAs(cap, false);
  if (!cap.includes(GUKJIN) || as === 'yeol') return a;
  if (as === 'pi') return scoreAs(cap, true);
  const b = scoreAs(cap, true);
  return b.total > a.total ? b : a;
}

/** 점수가 s인 사람에게 지면 cap을 가진 사람이 쓰는 박: ['피박', '광박']. 진 사람의 국진은 쌍피로 센다. */
export function bakOf(s, cap, n) {
  const pi = piCount(cap, true);
  const out = [];
  if (s.pi >= 10 && pi > 0 && pi <= (n === 2 ? 7 : 5)) out.push('피박');
  if (s.gwang >= 3 && !cap.some((id) => C(id).k === 'gwang')) out.push('광박');
  return out;
}

const SETS = { cheong: '청단', hong: '홍단', cho: '초단', godori: '고도리' };
/** 다 모은 묶음과 광(삼광·사광·오광, 비삼광은 빼고): ['자리:이름', …] */
export function made(caps) {
  return caps.flatMap((cap, seat) => {
    const names = Object.entries(SETS).filter(([tag]) => cap.filter((id) => C(id).tag === tag).length === 3).map(([, name]) => name);
    const g = cap.map(C).filter((c) => c.k === 'gwang');
    if (g.length > 3 || (g.length === 3 && !g.some((c) => c.tag === 'bi'))) names.push(['삼광', '사광', '오광'][g.length - 3]);
    return names.map((name) => `${seat}:${name}`);
  });
}

/** 두 장을 모았고 남은 한 장을 아직 아무도 먹지 않은 묶음: ['자리:이름', …] */
export function alarms(caps) {
  const out = [];
  for (const [tag, name] of Object.entries(SETS)) {
    const has = caps.map((cap) => cap.filter((id) => C(id).tag === tag).length);
    if (has.reduce((a, b) => a + b, 0) === 2 && has.includes(2)) out.push(`${has.indexOf(2)}:${name}`);
  }
  return out;
}

export class Game {
  constructor(n, { first = 0, rng = cryptoRandom, mult = 1 } = {}) {
    this.n = n;
    this.min = n === 2 ? 7 : 3; // 났다고 보는 최소 점수
    this.instant = n === 2 ? 10 : 5; // 총통·세 번 뻑 점수
    this.mult = mult;
    this.turn = first;
    const each = (v) => Array.from({ length: n }, () => (typeof v === 'function' ? v() : v));
    this.caps = each(() => []);
    this.go = each(0);
    this.goBase = each(0);
    this.shakes = each(0);
    this.shaken = each(() => []);
    this.passes = each(0);
    this.ppeoks = each(0);
    this.ppeokBy = {};
    this.lastGo = -1;
    this.gukjin = null; // 국진을 무엇으로 쓰는지: null(아직, 열끗 자리에 둔다) | yeol | pi
    this.stuck = {}; // 바닥에 있는 보너스 → 붙어 있는 달 (0 = 따로)
    this.phase = 'play'; // play | choose | gukjin | gostop | over
    this.pending = null;
    this.result = null;
    this.frames = [];
    this.deal(rng);
  }

  deal(rng) {
    const [h, f] = this.n === 2 ? [10, 8] : [7, 6];
    let tries = 0;
    do {
      this.deck = shuffled(rng);
      this.hands = Array.from({ length: this.n }, () => this.deck.splice(-h));
      this.floor = this.deck.splice(-f);
    } while (this.hasFour(this.floor) || ((this.crowded() || this.bonusTwice()) && ++tries < 300));
    this.snap({ type: 'deal' });

    // 바닥에 깔린 보너스는 선이 가져가고 새 패로 채운다.
    let b;
    while ((b = this.floor.find(isBonus)) !== undefined) {
      this.floor.splice(this.floor.indexOf(b), 1, this.deck.pop());
      this.caps[this.turn].push(b);
      this.snap({ type: 'bonus', seat: this.turn, text: '보너스' });
    }
    for (let i = 0; i < this.n; i++) {
      const s = (this.turn + i) % this.n;
      if (this.hasFour(this.hands[s])) { this.win(s, '총통'); return; }
    }
  }

  /** 광이나 고도리 패가 처음부터 한곳에 몰렸는지. 초반에 삼광·고도리가 쉽게 나지 않게 다시 섞는다 */
  crowded() {
    const count = (ids) => [ids.filter((id) => C(id).k === 'gwang').length, ids.filter((id) => C(id).tag === 'godori').length];
    const [g, b] = count(this.floor);
    return g > 1 || b > 0 || this.hands.some((h) => count(h).some((n) => n > 1));
  }

  /**
   * 보너스 두 장이 첫 바퀴에 다 나올 수 있는지. 한 장씩 나눠 가져도 피를 뺏어 한 사람에게 모일 수 있어서,
   * 손과 바닥과 더미 위쪽을 통틀어 한 장까지만 둔다
   */
  bonusTwice() {
    return [...this.hands.flat(), ...this.floor, ...this.deck.slice(-this.n - 3)].filter(isBonus).length > 1;
  }

  hasFour(ids) {
    const c = {};
    return ids.some((id) => !isBonus(id) && (c[C(id).m] = (c[C(id).m] || 0) + 1) === 4);
  }

  // ---------- 조회 ----------
  score(s) { return score(this.caps[s], this.gukjin); }
  /** 국진을 as 로 쓸 때 점수. 고/스톱을 할 만큼 나지 않으면 0 */
  form(s, as) {
    const { total } = score(this.caps[s], as);
    return total >= this.min && total > this.goBase[s] ? total : 0;
  }
  onFloor(m) { return this.floor.filter((id) => C(id).m === m); }
  turnsLeft(s) { return this.hands[s].length + this.passes[s]; }

  /** 손과 바닥에 네 장이 다 모이면(3+1, 2+2) 폭탄, 손에만 세 장이면 흔들기 */
  options(s) {
    const out = {};
    for (let m = 1; m <= 12; m++) {
      const h = this.hands[s].filter((id) => C(id).m === m).length;
      const f = this.onFloor(m).length;
      if (h >= 2 && f >= 1 && h + f === 4) out[m] = 'bomb';
      else if (h >= 3 && f === 0 && !this.shaken[s].includes(m)) out[m] = 'shake';
    }
    return out;
  }

  // ---------- 장면 기록: 한 번의 동작을 여러 장면으로 나눠 화면에서 차례로 보여준다 ----------
  snap(ev) { this.frames.push({ ev, state: this.capture('anim') }); }

  capture(phase = this.phase) {
    return structuredClone({
      n: this.n, min: this.min, mult: this.mult, turn: this.turn, phase,
      floor: this.floor, deck: this.deck.length, hands: this.hands, caps: this.caps,
      scores: this.caps.map((cap) => score(cap, this.gukjin ?? 'yeol')), gukjin: this.gukjin, stuck: this.stuck,
      forms: phase === 'gukjin' ? { yeol: this.form(this.turn, 'yeol'), pi: this.form(this.turn, 'pi') } : null, go: this.go, shakes: this.shakes,
      passes: this.passes, ppeoks: this.ppeoks,
      pending: phase === 'choose' ? this.pending : null,
      options: this.hands.map((_, s) => this.options(s)),
      result: phase === 'over' ? this.result : null,
    });
  }

  /** 쌓인 장면을 꺼낸다. 마지막은 항상 현재 상태. */
  drain() {
    const f = this.frames;
    this.frames = [];
    f.push({ ev: null, state: this.capture() });
    return f;
  }

  /** seat 가 볼 수 있는 정보만 남긴다. 남의 손패는 장수만 보낸다. 관전자는 seat 가 -1 이다. */
  static view(frame, seat) {
    const { hands, options, pending, ...pub } = frame.state;
    return {
      ev: frame.ev,
      state: {
        ...pub, you: seat, hand: hands[seat] ?? [], counts: hands.map((h) => h.length),
        options: options[seat] ?? {}, pending: pub.turn === seat ? pending : null,
        reveal: pub.phase === 'over' ? hands : null,
      },
    };
  }

  // ---------- 동작: 규칙에 어긋나면 false ----------
  act(seat, a) {
    if (seat !== this.turn || !a) return false;
    if (this.phase === 'play' && a.type === 'play') return this.play(seat, a.card, a.mode);
    if (this.phase === 'play' && a.type === 'pass') return this.pass(seat);
    if (this.phase === 'choose' && a.type === 'choose') return this.choose(seat, a.card);
    if (this.phase === 'gukjin' && a.type === 'gukjin') return this.setGukjin(seat, a.as);
    if (this.phase === 'gostop' && a.type === 'go') return this.callGo(seat);
    if (this.phase === 'gostop' && a.type === 'stop') { this.win(seat, '스톱'); return true; }
    return false;
  }

  play(seat, id, mode) {
    const hand = this.hands[seat];
    if (!Number.isInteger(id) || !hand.includes(id)) return false;

    if (isBonus(id)) {
      hand.splice(hand.indexOf(id), 1);
      this.caps[seat].push(id);
      this.snap({ type: 'bonus', seat, text: '보너스' });
      this.steal(seat, 1);
      hand.push(this.deck.pop());
      return true; // 차례는 그대로
    }

    const m = C(id).m;
    const opt = this.options(seat)[m];
    if (mode && mode !== opt) return false;
    const matches = this.onFloor(m);
    this.ctx = { seat, m, id, matches, held: [], steal: 0, bomb: mode === 'bomb' };

    if (mode === 'bomb') {
      const all = hand.filter((x) => C(x).m === m);
      this.hands[seat] = hand.filter((x) => C(x).m !== m);
      this.floor.push(...all);
      this.passes[seat] += all.length - 1;
      this.shakes[seat]++;
      this.snap({ type: 'bomb', seat, text: '폭탄' });
      return this.flip();
    }
    if (mode === 'shake') {
      this.shakes[seat]++;
      this.shaken[seat].push(m);
      this.snap({ type: 'shake', seat, text: '흔들기', cards: hand.filter((x) => C(x).m === m) });
    }
    hand.splice(hand.indexOf(id), 1);
    this.floor.push(id);
    this.snap({ type: 'play', seat, card: id });

    if (matches.length === 2) {
      if (!this.sameWorth(matches)) return this.ask('hand', id, matches);
      this.ctx.pick = matches[0];
    }
    return this.flip();
  }

  pass(seat) {
    if (!this.passes[seat]) return false;
    this.passes[seat]--;
    this.ctx = { seat, m: 0, id: null, matches: [], held: [], steal: 0 };
    return this.flip();
  }

  sameWorth([a, b]) { return C(a).k === 'pi' && C(b).k === 'pi' && C(a).v === C(b).v; }

  ask(from, card, cards) {
    this.phase = 'choose';
    this.pending = { from, card, cards };
    return true;
  }

  choose(seat, id) {
    const p = this.pending;
    if (!p.cards.includes(id)) return false;
    this.pending = null;
    this.phase = 'play';
    if (p.from === 'hand') { this.ctx.pick = id; return this.flip(); }
    this.take([p.card, id]);
    return this.finish();
  }

  flip() {
    const x = this.ctx;
    let d = this.deck.pop();
    while (isBonus(d)) {
      // 뻑이 되면 거기에 붙으므로, 다음 패를 볼 때까지 낸 패 옆에 둔다
      this.floor.push(d);
      this.stuck[d] = x.m;
      x.held.push(d);
      this.snap({ type: 'flip', seat: x.seat, card: d, flip: d });
      d = this.deck.pop();
    }
    this.floor.push(d);
    this.snap({ type: 'flip', seat: x.seat, card: d, flip: d });

    const n = x.matches.length;
    if (x.bomb) {
      this.take(this.onFloor(x.m));
      x.steal++;
    } else if (x.id !== null && C(d).m === x.m) {
      if (n === 1) {
        this.ppeokBy[x.m] = x.seat;
        this.ppeoks[x.seat]++;
        x.held = []; // 뒤집은 보너스는 뻑과 함께 바닥에 남는다
        this.snap({ type: 'special', seat: x.seat, text: '뻑' });
        if (this.ppeoks[x.seat] === 3) { this.win(x.seat, '세 번 뻑'); return true; }
      } else {
        this.special(n === 0 ? '쪽' : '따닥');
        this.take(this.onFloor(x.m));
      }
      return this.finish();
    } else if (n === 3) {
      this.takeStack(x.m);
    } else if (n > 0) {
      this.take([x.id, n === 1 ? x.matches[0] : x.pick]);
    }

    const dm = this.onFloor(C(d).m).filter((id) => id !== d);
    if (dm.length === 3) this.takeStack(C(d).m);
    else if (dm.length === 2 && !this.sameWorth(dm)) return this.ask('flip', d, dm);
    else if (dm.length > 0) this.take([d, dm[0]]);
    return this.finish();
  }

  /** 마지막 패에서는 쪽·따닥·싹쓸이로 피를 빼앗지 못한다. */
  special(text) {
    const { seat } = this.ctx;
    if (this.turnsLeft(seat) > 0) this.ctx.steal++;
    this.snap({ type: 'special', seat, text });
  }

  takeStack(m) {
    const { seat, held } = this.ctx;
    const bonus = this.floor.filter((id) => isBonus(id) && this.stuck[id] === m && !held.includes(id));
    const mine = this.ppeokBy[m] === seat;
    this.ctx.steal += (mine ? 2 : 1) + bonus.length;
    if (m in this.ppeokBy) this.snap({ type: 'special', seat, text: mine ? '자뻑' : '뻑 먹기' });
    this.take([...this.onFloor(m), ...bonus]);
  }

  take(ids) {
    this.floor = this.floor.filter((id) => !ids.includes(id));
    for (const id of ids) delete this.stuck[id];
    this.caps[this.ctx.seat].push(...ids);
    this.snap({ type: 'take', seat: this.ctx.seat });
  }

  /** 홑피부터 가져오고, 쌍피만 남았으면 쌍피를, 그것도 없으면 쌍피로 고른 국진을 가져온다. */
  steal(seat, count) {
    const isPi = (id) => C(id).k === 'pi' || (id === GUKJIN && this.gukjin === 'pi');
    const rank = (id) => (id === GUKJIN ? 3 : C(id).v);
    let got = 0;
    for (let s = 0; s < this.n; s++) {
      if (s === seat) continue;
      for (let i = 0; i < count; i++) {
        const pis = this.caps[s].filter(isPi).sort((a, b) => rank(a) - rank(b));
        if (!pis.length) break;
        this.caps[s].splice(this.caps[s].indexOf(pis[0]), 1);
        this.caps[seat].push(pis[0]);
        got++;
      }
    }
    if (got) this.snap({ type: 'steal', seat, text: `피 ${got}장` });
  }

  finish() {
    const { seat, held } = this.ctx;
    if (held.length) {
      this.floor = this.floor.filter((id) => !held.includes(id));
      for (const id of held) delete this.stuck[id];
      this.caps[seat].push(...held);
      this.ctx.steal += held.length;
      this.snap({ type: 'bonus', seat, text: '보너스' });
    }
    if (!this.floor.length) this.special('싹쓸이');
    if (this.ctx.steal) this.steal(seat, this.ctx.steal);
    this.ctx = null;
    return this.settleTurn(seat);
  }

  setGukjin(seat, as) {
    if ((as !== 'yeol' && as !== 'pi') || !this.form(seat, as)) return false;
    this.gukjin = as;
    this.phase = 'play';
    this.snap({ type: 'gukjin', seat, text: as === 'pi' ? '국진 쌍피' : '국진 열끗' });
    return this.settleTurn(seat);
  }

  settleTurn(seat) {
    const s = this.score(seat).total;
    if (s >= this.min && s > this.goBase[seat]) {
      if (this.turnsLeft(seat) === 0) this.win(seat, '스톱');
      else this.phase = this.gukjin === null && this.caps[seat].includes(GUKJIN) ? 'gukjin' : 'gostop'; // 국진부터 정한다
      return true;
    }
    this.next();
    return true;
  }

  callGo(seat) {
    this.go[seat]++;
    this.goBase[seat] = this.score(seat).total;
    this.lastGo = seat;
    this.snap({ type: 'go', seat, text: `${this.go[seat]}고` });
    this.phase = 'play';
    this.next();
    return true;
  }

  next() {
    for (let i = 1; i <= this.n; i++) {
      const s = (this.turn + i) % this.n;
      if (this.turnsLeft(s) > 0) { this.turn = s; return; }
    }
    this.phase = 'over';
    this.result = { winner: -1, how: '나가리', pay: this.hands.map(() => 0), losers: [], parts: [], mults: [] };
    this.snap({ type: 'nagari', text: '나가리' });
  }

  win(seat, how) {
    const cap = this.caps[seat];
    if (!cap.includes(GUKJIN) && this.caps.some((c) => c.includes(GUKJIN))) this.gukjin = 'pi'; // 진 사람의 국진은 쌍피
    if (how !== '스톱') {
      this.result = this.settle(seat, how, { total: this.instant, parts: [[how, this.instant]] }, true);
    } else {
      // 마지막 패로 나서 고를 틈이 없었으면, 날 수 있는 쪽 가운데 더 많이 받는 쪽으로
      const forms = cap.includes(GUKJIN) && !this.gukjin ? ['yeol', 'pi'].filter((as) => this.form(seat, as)) : [this.gukjin];
      const [best] = forms.map((as) => ({ as, r: this.settle(seat, how, score(cap, as), false) }))
        .sort((a, b) => b.r.pay[seat] - a.r.pay[seat]);
      this.gukjin = best.as;
      this.result = best.r;
    }
    this.snap({ type: 'win', seat, text: how });
    this.phase = 'over';
  }

  settle(seat, how, s, instant) {
    const mults = [];
    const parts = [...s.parts];
    let base = s.total;
    let k = this.mult;
    if (this.mult > 1) mults.push(['나가리', this.mult]);
    if (!instant) {
      const go = this.go[seat];
      if (go) { base += go; parts.push([`${go}고`, go]); }
      if (go >= 3) { k *= 2 ** (go - 2); mults.push([`${go}고`, 2 ** (go - 2)]); }
      if (this.shakes[seat]) { k *= 2 ** this.shakes[seat]; mults.push(['흔들기·폭탄', 2 ** this.shakes[seat]]); }
      if (s.yeol >= 7) { k *= 2; mults.push(['멍따', 2]); }
    }
    const pay = this.hands.map(() => 0);
    const losers = [];
    for (let l = 0; l < this.n; l++) {
      if (l === seat) continue;
      let lk = k;
      const baks = [];
      if (!instant) {
        baks.push(...bakOf(s, this.caps[l], this.n));
        lk *= 2 ** baks.length;
        if (this.n === 2 && this.go[l]) { lk *= 2; baks.push('고박'); }
      }
      losers.push({ seat: l, points: base * lk, baks });
    }
    // 3인: '고'를 부르고 진 사람이 다른 사람 몫까지 낸다 (독박)
    const solo = !instant && this.n === 3 && this.lastGo >= 0 && this.lastGo !== seat ? this.lastGo : -1;
    for (const l of losers) {
      const payer = solo >= 0 ? solo : l.seat;
      pay[payer] -= l.points;
      pay[seat] += l.points;
      if (l.seat === solo) l.baks.push('독박');
    }
    return { winner: seat, how, base, parts, mults, losers, pay };
  }
}

// ---------- 컴퓨터 상대: 자기 손패와 공개된 패만 본다 ----------
const worth = (id) => {
  const c = C(id);
  if (c.k === 'gwang') return c.tag === 'bi' ? 6 : 9;
  if (c.k === 'yeol') return c.tag ? 6 : 3;
  if (c.k === 'tti') return c.tag === 'bi' ? 2 : 4;
  return c.v * 2;
};

export function botAction(g) {
  const s = g.turn;
  if (g.phase === 'choose') {
    return { type: 'choose', card: [...g.pending.cards].sort((a, b) => worth(b) - worth(a))[0] };
  }
  if (g.phase === 'gukjin') {
    const [y, p] = [g.form(s, 'yeol'), g.form(s, 'pi')];
    return { type: 'gukjin', as: y > p || (y === p && score(g.caps[s], 'yeol').yeol >= 4) ? 'yeol' : 'pi' };
  }
  if (g.phase === 'gostop') {
    const danger = Math.max(...g.caps.map((_, i) => (i === s ? 0 : g.score(i).total)));
    const go = g.turnsLeft(s) >= 3 && danger < g.min - 2 && g.go[s] < 3;
    return { type: go ? 'go' : 'stop' };
  }
  const hand = g.hands[s];
  if (!hand.length) return { type: 'pass' };
  const bonus = hand.find(isBonus);
  if (bonus !== undefined) return { type: 'play', card: bonus };
  const opts = g.options(s);
  const rate = (id) => {
    const f = g.onFloor(C(id).m);
    if (opts[C(id).m] === 'bomb') return 30;
    if (f.length === 3) return 25 + worth(id);
    if (f.length) return 8 + worth(id) + Math.max(...f.map(worth));
    const pair = hand.filter((x) => C(x).m === C(id).m).length > 1 ? 1 : 0;
    return pair + (opts[C(id).m] === 'shake' ? 3 : 0) - worth(id);
  };
  const card = [...hand].sort((a, b) => rate(b) - rate(a))[0];
  if (g.passes[s] && !g.onFloor(C(card).m).length) return { type: 'pass' };
  return { type: 'play', card, mode: opts[C(card).m] };
}
