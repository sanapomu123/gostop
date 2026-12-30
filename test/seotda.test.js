import test from 'node:test';
import assert from 'node:assert/strict';
import { Seotda, DECK, rank, judge, bestPair, explain, ORDER, seotdaBot, seotdaIdle } from '../public/shared/seotda.js';
import { SeotdaRoom } from '../public/shared/seotda-room.js';
import { CARDS } from '../public/shared/engine.js';

/** 달과 순서(0: 광·열끗, 1: 띠) → 패 */
const c = (m, k = 0) => (m - 1) * 4 + k;
const hand = (...x) => x.map((y) => (Array.isArray(y) ? c(...y) : c(y)));
const fight = (...hands) => judge(hands.map((cards, seat) => ({ seat, cards })));

test('섯다: 패는 1~10월 두 장씩 스무 장', () => {
  assert.equal(DECK.length, 20);
  for (let m = 1; m <= 10; m++) assert.equal(DECK.filter((id) => CARDS[id].m === m).length, 2);
  assert.deepEqual([1, 3, 8].map((m) => CARDS[c(m)].k), ['gwang', 'gwang', 'gwang']);
  assert.deepEqual([4, 7, 9].map((m) => CARDS[c(m)].k), ['yeol', 'yeol', 'yeol']);
});

test('섯다: 족보 이름과 순서', () => {
  const order = [
    ['38광땡', hand(3, 8)], ['18광땡', hand(1, 8)], ['장땡', hand(10, [10, 1])], ['9땡', hand(9, [9, 1])], ['1땡', hand(1, [1, 1])],
    ['알리', hand(1, 2)], ['독사', hand(1, 4)], ['구삥', hand(9, 1)], ['장삥', hand(10, 1)], ['장사', hand(4, 10)], ['세륙', hand(6, 4)],
    ['갑오', hand(2, 7)], ['8끗', hand(3, 5)], ['1끗', hand(5, 6)], ['망통', hand(2, 8)],
  ];
  order.forEach(([name, cards], i) => {
    assert.equal(rank(cards).name, name);
    if (i) assert.ok(rank(order[i - 1][1]).v > rank(cards).v, name);
  });
  assert.equal(rank(hand(1, 3)).name, '13광땡');
  assert.equal(rank(hand([3, 1], 8)).name, '1끗'); // 띠가 끼면 광땡이 아니다
});

test('섯다: 땡잡이와 암행어사', () => {
  const spy = hand(4, 7), grab = hand(3, 7);
  assert.equal(fight(spy, hand(1, 8)).winner, 0);
  assert.equal(fight(spy, hand(1, 3)).winner, 0);
  assert.equal(fight(spy, hand(3, 8)).winner, 1);
  assert.equal(fight(spy, hand(5, [5, 1])).winner, 1);
  assert.equal(fight(spy, hand(2, 8)).winner, 0); // 1끗으로 망통을 이긴다
  assert.equal(fight(grab, hand(9, [9, 1])).winner, 0);
  assert.equal(fight(grab, hand(10, [10, 1])).winner, 1);
  assert.equal(fight(grab, hand(5, 6)).winner, 1);
  assert.equal(rank(hand([4, 1], 7)).name, '1끗');
  assert.equal(rank(hand([3, 1], 7)).name, '망통');
});

test('섯다: 구사와 비김은 다시 친다', () => {
  const gusa = hand([4, 1], 9), big = hand(4, 9);
  assert.deepEqual(fight(gusa, hand(1, 2), hand(5, 6)).again, [0, 1, 2]);
  assert.equal(fight(gusa, hand(1, [1, 1])).winner, 1);
  assert.deepEqual(fight(big, hand(8, [8, 1])).again, [0, 1]);
  assert.equal(fight(big, hand(10, [10, 1])).winner, 1);
  assert.deepEqual(fight(hand(2, 3), hand([2, 1], [3, 1]), hand(5, 6)).again, [0, 1]);
});

test('섯다: 베팅', () => {
  const g = new Seotda(3, { unit: 10, stacks: [1000, 500, 1000] });
  assert.equal(g.pot, 30);
  assert.deepEqual(g.bets(), { check: 0, bbing: 10, half: 20, allin: 990 });
  assert.equal(g.act(1, { type: 'check' }), false); // 차례가 아니다
  assert.equal(g.act(0, { type: 'double' }), false); // 건 사람이 없으면 따당은 없다
  assert.ok(g.act(0, { type: 'bbing' }));
  assert.deepEqual(g.bets(), { call: 10, double: 20, half: 40, allin: 490 });
  assert.ok(g.act(1, { type: 'double' }));
  assert.ok(g.act(2, { type: 'die' }));
  assert.equal(g.turn, 0);
  assert.equal(g.bets().allin, 480); // 상대가 받을 수 있는 만큼만
  assert.ok(g.act(0, { type: 'call' }));
  assert.deepEqual([g.round, g.high, g.pot, g.hands[0].length, g.hands[2].length], [2, 30, 70, 2, 1]);
  assert.ok(g.act(0, { type: 'allin' }));
  assert.deepEqual(g.bets(), { call: 470 });
});

/** 패를 정해 놓고 모두 올인한다 */
function showdown(stacks, hands) {
  const g = new Seotda(stacks.length, { stacks });
  while (g.round === 1) g.act(g.turn, { type: 'check' });
  g.hands = hands;
  while (g.phase === 'bet' && !g.open.some(Boolean)) { const b = g.bets(); if (!g.act(g.turn, { type: b.allin ? 'allin' : 'call' in b ? 'call' : 'check' })) break; }
  return g;
}
test('섯다: 올인한 사람은 자기가 건 만큼씩만 따고, 나머지는 다음 사람 몫', () => {
  const a = showdown([1000, 3000, 5000], [hand(3, 8), hand(9, [9, 1]), hand(5, 6)]);
  assert.deepEqual(a.result.pay, [2000, 1000, -3000]);
  assert.equal(a.result.winner, 0);
  const b = showdown([1000, 3000, 5000], [hand(5, 6), hand(2, 8), hand(3, [8, 0])]);
  assert.deepEqual(b.result.pay, [-1000, -3000, 4000]);
});
test('섯다: 비긴 사람보다 더 건 냥은 먼저 정산한다', () => {
  const g = new Seotda(4, { stacks: [1000, 1000, 4000, 4000] });
  while (g.round === 1) g.act(g.turn, { type: 'check' });
  g.hands = [hand(2, 3), hand([2, 1], [3, 1]), hand(5, 6), hand([5, 1], [6, 1])]; // 5끗 둘, 1끗 둘
  g.act(0, { type: 'allin' }); g.act(1, { type: 'call' }); g.act(2, { type: 'allin' }); g.act(3, { type: 'call' });
  assert.equal(g.phase, 'over'); // 둘 다 올인이라 다시 나눈 패로 바로 끝난다
  assert.deepEqual(g.result.pay.slice(2), [-1000, -1000]); // 위로 더 건 3,000씩은 돌려받았다
  assert.deepEqual([...g.result.pay.slice(0, 2)].sort((x, y) => x - y), [-1000, 3000]);
});

test('섯다: 모두 다이하면 남은 사람이 가져가고, 끝난 뒤에 모두의 패를 보인다', () => {
  const g = new Seotda(3);
  g.act(0, { type: 'half' }); g.act(1, { type: 'die' }); g.act(2, { type: 'die' });
  assert.equal(g.phase, 'over');
  assert.deepEqual(g.result.pay, [200, -100, -100]);
  const seen = Seotda.view(g.drain().at(-1), 1).state;
  assert.deepEqual([seen.shown, seen.hands], [true, g.hands]);
  assert.deepEqual([seen.open[0], g.result.names[0]], [false, '']);
});

test('섯다: 봇끼리 끝까지 치고, 냥이 맞고, 남의 패는 보이지 않는다', () => {
  let again = 0;
  for (let k = 0; k < 500; k++) {
    const n = 2 + (k % 3), stacks = Array.from({ length: n }, () => 1000 + Math.floor(Math.random() * 9000)), g = new Seotda(n, { cards: 2 + (k % 2), first: k % n, stacks });
    let steps = 0;
    while (g.phase !== 'over') {
      const s = g.turn, shown = { state: g.capture() };
      for (let seat = -1; seat < n; seat++) {
        const v = Seotda.view(shown, seat).state;
        v.hands.forEach((h, i) => { if (i !== seat) assert.ok(h.every((x) => x === null)); });
        v.picks.forEach((p, i) => { if (i !== seat) assert.ok(!p?.length); });
        assert.equal(!!v.bets, g.phase === 'bet' && seat === s);
      }
      assert.ok(g.act(s, k % 7 ? seotdaBot(g) : seotdaIdle(g)));
      assert.ok(++steps < 400);
    }
    again += g.drain().filter((f) => f.ev?.type === 'again').length;
    assert.equal(g.result.pay.reduce((a, b) => a + b, 0), 0);
    assert.ok(g.result.pay.every((v, i) => Number.isInteger(v) && v >= -stacks[i]));
    assert.ok(g.result.pay[g.result.winner] >= 0);
    assert.ok(!g.out[g.result.winner]);
  }
  assert.ok(again > 0);
});

test('섯다: 세 장이면 두 장을 고른다', () => {
  assert.deepEqual(bestPair(hand(2, 3, 8)), hand(3, 8));
  const g = new Seotda(2, { cards: 3 });
  assert.deepEqual(g.hands.map((h) => h.length), [2, 2]);
  for (let i = 0; i < 4; i++) g.act(g.turn, { type: 'check' });
  assert.equal(g.phase, 'pick');
  assert.equal(g.act(1, { type: 'pick', cards: [g.hands[1][0], g.hands[1][0]] }), false);
  assert.equal(g.act(1, { type: 'pick', cards: g.hands[0].slice(0, 2) }), false);
  assert.ok(g.act(1, { type: 'pick', cards: g.hands[1].slice(0, 2) })); // 차례를 기다리지 않는다
  assert.equal(g.turn, 0);
  assert.deepEqual(Seotda.view({ state: g.capture() }, 0).state.picks[1], []);
});

test('섯다 방: 두 장·세 장, 냥 정산, 나간 사람은 더 걸지 않는다', () => {
  const r = new SeotdaRoom('ABCD', { botMs: 1e6, awayMs: 1e6 });
  const A = { money: 10000, stats: { g: 0 } }, B = { money: 10000, stats: { g: 0 } };
  let seen;
  const a = r.join({ name: '가' }, (m) => { if (m.t === 'state') seen = m; }, A).player;
  const b = r.join({ name: '나' }, () => {}, B).player;
  r.handle(b.token, { t: 'cards', cards: 3 });
  assert.equal(r.cards, 2); // 방장만
  r.handle(a.token, { t: 'cards', cards: 3 });
  assert.equal(seen.room.cards, 3);
  r.handle(a.token, { t: 'cards', cards: 9 });
  assert.equal(r.cards, 3);
  assert.equal(r.need, 1000);
  r.handle(a.token, { t: 'start' });
  assert.equal(r.game.cards, 3);
  r.leave(b.token);
  assert.equal(r.players[1].bot, true);
  while (r.playing) {
    const s = r.game.turn;
    assert.ok(r.game.act(s, s === 1 ? r.bot(r.game) : { type: 'bbing' }));
    r.afterAct();
  }
  assert.deepEqual([A.money, B.money], [10100, 9900]); // 나간 사람은 기본 판돈만 잃는다
  assert.equal(A.stats.g, 0);
  r.close();
});

test('섯다 방: 봇과 주고받은 냥은 쌓이지도 나가지도 않는다', () => {
  const settle = (pay, play) => {
    const r = new SeotdaRoom('ABCD'), res = { money: pay };
    r.players = play.map((p) => ({ acct: { money: 10000, play: p } }));
    r.settle(res);
    return [res.money, res.bots];
  };
  assert.deepEqual(settle([500, -500], [false, true]), [[0, -500], [500, 0]]); // 봇만 상대
  assert.deepEqual(settle([500, -200, -300], [false, false, true]), [[200, -200, -300], [300, 0, 0]]); // 사람에게 딴 것만
  assert.deepEqual(settle([-500, 500], [false, true]), [[0, 500], [-500, 0]]); // 봇에게 잃은 것
  assert.deepEqual(settle([-300, 700, -400], [false, false, true]), [[-300, 300, -400], [0, 400, 0]]);
  assert.deepEqual(settle([-300, -400, 700], [false, false, true])[0], [0, 0, 700]);
  assert.deepEqual(settle([300, 300, -300, -300], [false, true, false, true])[0], [150, 300, -150, -300]); // 여럿이 나눠 딸 때
  assert.deepEqual(settle([500, -500], [false, false]), [[500, -500], [0, 0]]);
  assert.deepEqual(settle([500, -500], [true, true]), [[500, -500], [0, 0]]); // 혼자 연습하는 냥은 그대로
  const solo = new SeotdaRoom('', { local: true }), res = { money: [500, -500] };
  solo.players = [{ acct: { money: 1 } }, { acct: { play: true } }];
  solo.settle(res);
  assert.deepEqual(res.money, [500, -500]);
  assert.deepEqual(settle([0, 0], [false, true]), [[0, 0], [0, 0]]);
});

test('섯다 방: 봇만 상대하면 냥이 그대로다', () => {
  const r = new SeotdaRoom('ABCD', { botMs: 1e6 });
  const A = { money: 10000 };
  const a = r.join({ name: '가' }, () => {}, A).player;
  r.handle(a.token, { t: 'addBot' });
  let won = 0;
  for (let k = 0; k < 60; k++) {
    A.money = 10000;
    r.handle(a.token, { t: 'start' });
    while (r.playing) {
      const g = r.game;
      assert.ok(g.act(g.turn, g.turn ? r.bot(g) : seotdaBot(g)));
      r.afterAct();
    }
    const { pay, bots } = r.game.result;
    if (pay[0] > 0) won++;
    assert.equal(A.money, 10000);
    assert.equal(bots[0], pay[0]);
  }
  assert.ok(won > 0 && won < 60);
  r.close();
});

test('섯다 방: 사람끼리는 준 만큼 받고, 냥이 새로 생기지 않는다', () => {
  for (let k = 0; k < 500; k++) {
    const n = 2 + (k % 3), r = new SeotdaRoom('ABCD'), pay = Array.from({ length: n }, () => Math.floor(Math.random() * 2001) - 1000);
    pay[0] -= pay.reduce((a, b) => a + b, 0);
    r.players = pay.map((_, i) => ({ acct: { play: i > 0 && Math.random() < 0.5 } }));
    const res = { money: pay };
    r.settle(res);
    const real = res.money.filter((_, i) => !r.players[i].acct.play);
    assert.ok(real.every(Number.isInteger));
    const total = real.reduce((a, b) => a + b, 0);
    assert.ok(total <= 0 && total > -n, `${total}`); // 끝자리만 버린다
    res.money.forEach((v, i) => assert.ok(Math.abs(v) <= Math.abs(pay[i]) && v * pay[i] >= 0));
  }
});

test('섯다: 승부가 나면 다이한 사람의 패도 보이고, 다시 나누면 도로 가린다', () => {
  const g = new Seotda(3);
  g.act(0, { type: 'half' }); g.act(1, { type: 'die' }); g.act(2, { type: 'call' });
  g.hands = [hand(4, [4, 1]), hand(5), hand(1, 2)];
  g.act(0, { type: 'check' }); g.act(2, { type: 'check' });
  const open = g.drain().find((f) => f.ev?.type === 'open');
  assert.ok(open);
  assert.deepEqual(Seotda.view(open, 2).state.hands[1], hand(5));
  g.deal();
  assert.equal(g.shown, false);
});

test('섯다: 패 설명은 내 족보가 어디쯤인지와 이기고 지는 패를 알려 준다', () => {
  assert.deepEqual(explain(hand(4, [4, 1])), { list: ['6땡', '5땡', '4땡', '3땡', '2땡'], me: 2, place: 8, win: '3땡 이하', lose: '5땡 이상, 땡잡이', redo: undefined });
  assert.equal(explain(hand(4, 7)).win, '13광땡, 18광땡, 망통');
  for (const a of DECK) for (const b of DECK) if (a < b) {
    const x = explain([a, b]);
    assert.deepEqual([x.list.length, x.list[x.me]], [5, rank([a, b]).name]);
    assert.ok(x.win || x.lose);
    assert.equal(x.place - x.me, ORDER.indexOf(x.list.find((n, k) => k !== x.me && ORDER.includes(n))) - x.list.findIndex((n, k) => k !== x.me && ORDER.includes(n)));
  }
});
