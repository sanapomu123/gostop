import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, CARDS, score, botAction, alarms, made, bakOf, GUKJIN } from '../public/shared/engine.js';

const rngOf = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};
const id = (m, k, i = 0) => CARDS.filter((c) => c.m === m && c.k === k)[i].id;
const pis = (n) => CARDS.filter((c) => c.k === 'pi' && c.v === 1).slice(0, n).map((c) => c.id);

/** 원하는 배치로 시작한 2인 판 */
function setup({ hand, floor, deck, opp = [], oppHand = [id(7, 'pi')], caps = [] }) {
  let seed = 1;
  let g;
  do g = new Game(2, { rng: rngOf(seed++) }); while (g.phase !== 'play');
  g.frames = [];
  g.hands = [[...hand], [...oppHand]];
  g.floor = [...floor];
  g.deck = [...deck].reverse();
  g.caps = [[...caps], [...opp]];
  return g;
}

function all(g) {
  return [...g.deck, ...g.floor, ...g.hands.flat(), ...g.caps.flat()].sort((a, b) => a - b);
}

test('무작위 6000판: 카드 50장 보존, 반드시 종료, 정산 합계 0', () => {
  const seen = {};
  for (let i = 0; i < 6000; i++) {
    const n = 2 + (i % 2);
    const rng = rngOf(i);
    const g = new Game(n, { first: i % n, rng });
    let steps = 0;
    while (g.phase !== 'over') {
      let a = botAction(g);
      if (rng() < 0.4) { // 봇이 고르지 않는 수도 섞는다
        const s = g.turn;
        if (g.phase === 'gostop') a = { type: rng() < 0.7 ? 'go' : 'stop' };
        else if (g.phase === 'play' && g.hands[s].length) a = { type: 'play', card: g.hands[s][Math.floor(rng() * g.hands[s].length)] };
      }
      assert.ok(g.act(g.turn, a), `거절된 수 ${JSON.stringify(a)} (판 ${i})`);
      const cards = all(g);
      assert.equal(cards.length, 50);
      assert.equal(new Set(cards).size, 50);
      assert.ok(++steps < 200);
    }
    assert.equal(g.result.pay.reduce((a, b) => a + b, 0), 0);
    for (const f of g.drain()) if (f.ev?.text) seen[f.ev.text] = (seen[f.ev.text] || 0) + 1;
    seen[g.result.how] = (seen[g.result.how] || 0) + 1;
  }
  for (const k of ['쪽', '뻑', '자뻑', '뻑 먹기', '따닥', '싹쓸이', '폭탄', '흔들기', '총통', '나가리', '스톱', '1고', '보너스']) {
    assert.ok(seen[k] > 0, `${k} 가 한 번도 나오지 않음`);
  }
});

test('점수 계산', () => {
  const g = CARDS.filter((c) => c.k === 'gwang').map((c) => c.id);
  assert.equal(score(g).total, 15);
  assert.equal(score(g.slice(0, 4)).total, 4);
  assert.equal(score(g.slice(0, 3)).total, 3);
  assert.equal(score(g.slice(2)).total, 2, '비삼광');
  assert.equal(score([id(2, 'yeol'), id(4, 'yeol'), id(8, 'yeol')]).total, 5, '고도리');
  assert.equal(score([id(1, 'tti'), id(2, 'tti'), id(3, 'tti')]).total, 3, '홍단');
  assert.equal(score([1, 2, 3, 4, 5].map((m) => id(m, 'tti'))).total, 4, '홍단 3 + 띠 5장 1');
  assert.equal(score(pis(10)).total, 1);
  assert.equal(score([...pis(9), id(9, 'yeol')]).total, 2, '국진을 쌍피로');
});

test('쪽: 두 장을 먹고 상대 피 한 장', () => {
  const g = setup({ hand: [id(1, 'pi'), id(5, 'pi')], floor: [id(3, 'pi')], deck: [id(1, 'pi', 1), id(6, 'pi')], opp: [id(2, 'pi')] });
  g.act(0, { type: 'play', card: id(1, 'pi') });
  assert.equal(g.caps[0].length, 3);
  assert.equal(g.caps[1].length, 0);
  assert.equal(g.turn, 1);
});

test('뻑: 세 장이 남고, 자뻑은 피 두 장', () => {
  const g = setup({ hand: [id(1, 'pi'), id(1, 'gwang'), id(5, 'pi')], floor: [id(1, 'tti'), id(3, 'pi')], deck: [id(1, 'pi', 1), id(6, 'pi'), id(9, 'pi')], opp: [id(2, 'pi'), id(2, 'pi', 1), id(4, 'pi')] });
  g.act(0, { type: 'play', card: id(1, 'pi') });
  assert.equal(g.caps[0].length, 0);
  assert.equal(g.onFloor(1).length, 3);
  g.act(1, { type: 'play', card: id(7, 'pi') });
  g.hands[1] = [id(8, 'pi')];
  g.act(0, { type: 'play', card: id(1, 'gwang') });
  assert.equal(g.caps[0].length, 6);
  assert.equal(g.caps[1].length, 1);
});

test('바닥에 두 장이면 고르고, 따닥이면 네 장 모두', () => {
  const g = setup({ hand: [id(1, 'pi'), id(5, 'pi')], floor: [id(1, 'gwang'), id(1, 'tti'), id(3, 'pi')], deck: [id(1, 'pi', 1), id(6, 'pi')] });
  g.act(0, { type: 'play', card: id(1, 'pi') });
  assert.equal(g.phase, 'choose');
  assert.equal(g.act(0, { type: 'choose', card: id(3, 'pi') }), false);
  g.act(0, { type: 'choose', card: id(1, 'gwang') });
  assert.equal(g.caps[0].length, 4);
});

test('폭탄: 네 장, 피 한 장, 뒤집기 두 번, 배수', () => {
  const g = setup({ hand: [id(1, 'pi'), id(1, 'pi', 1), id(1, 'tti'), id(5, 'pi')], floor: [id(1, 'gwang'), id(3, 'pi')], deck: [id(6, 'pi'), id(9, 'pi')], opp: [id(2, 'pi')] });
  assert.equal(g.act(0, { type: 'play', card: id(1, 'pi'), mode: 'shake' }), false);
  g.act(0, { type: 'play', card: id(1, 'pi'), mode: 'bomb' });
  assert.equal(g.caps[0].length, 5);
  assert.equal(g.passes[0], 2);
  assert.equal(g.shakes[0], 1);
});

test('두 장 폭탄: 손 두 장 + 바닥 두 장, 피 한 장, 뒤집기 한 번, 배수', () => {
  const deal = () => setup({ hand: [id(1, 'pi'), id(1, 'pi', 1), id(5, 'pi')], floor: [id(1, 'gwang'), id(1, 'tti'), id(3, 'pi')], deck: [id(6, 'pi'), id(9, 'pi')], opp: [id(2, 'pi')] });
  const g = deal();
  const left = g.turnsLeft(0);
  assert.equal(g.options(0)[1], 'bomb');
  assert.ok(g.act(0, { type: 'play', card: id(1, 'pi'), mode: 'bomb' }));
  assert.equal(g.caps[0].length, 5);
  assert.equal(g.caps[1].length, 0);
  assert.deepEqual([g.passes[0], g.shakes[0], g.turnsLeft(0)], [1, 1, left - 1]);
  assert.equal(g.onFloor(1).length, 0);
  // 폭탄을 안 쓰고 한 장만 내도 된다
  const h = deal();
  h.act(0, { type: 'play', card: id(1, 'pi') });
  assert.deepEqual([h.phase, h.shakes[0], h.passes[0]], ['choose', 0, 0]);
  // 한 장이라도 없으면 폭탄이 아니다
  const k = setup({ hand: [id(1, 'pi'), id(1, 'pi', 1), id(5, 'pi')], floor: [id(1, 'gwang'), id(3, 'pi')], deck: [id(6, 'pi')] });
  assert.equal(k.options(0)[1], undefined);
  assert.equal(k.act(0, { type: 'play', card: id(1, 'pi'), mode: 'bomb' }), false);
});

test('피박·광박·고박이 곱해진다', () => {
  const g = setup({ hand: [], floor: [], deck: [], caps: [id(1, 'gwang'), id(3, 'gwang'), id(8, 'gwang'), ...pis(13)], opp: [id(12, 'pi')] });
  g.go = [1, 1];
  g.win(0, '스톱');
  // 삼광 3 + 피 13장 4 + 1고 = 8점, ×2 ×2 ×2
  assert.deepEqual(g.result.pay, [64, -64]);
});

test('3인 독박: 고 부른 사람이 전부 낸다', () => {
  const g = new Game(3, { rng: rngOf(7) });
  g.caps = [CARDS.filter((c) => c.tag === 'hong').map((c) => c.id), [], []];
  g.go = [0, 1, 0]; g.lastGo = 1; g.shakes = [0, 0, 0];
  g.win(0, '스톱');
  assert.deepEqual(g.result.pay, [6, -6, 0]);
});

test('상대 손패는 화면 정보에 들어가지 않는다', () => {
  const g = new Game(3, { rng: rngOf(3) });
  for (const f of g.drain()) {
    const v = Game.view(f, 0).state;
    assert.equal(v.hands, undefined);
    assert.equal(v.reveal, null);
    assert.equal(typeof v.deck, 'number');
    const other = [...g.hands[1], ...g.hands[2]];
    const shown = [...v.hand, ...v.floor, ...v.caps.flat()];
    assert.ok(!other.some((c) => shown.includes(c)));
  }
});

test('차례가 아니거나 없는 카드는 거절', () => {
  const g = setup({ hand: [id(1, 'pi')], floor: [id(3, 'pi')], deck: [id(6, 'pi')] });
  assert.equal(g.act(1, { type: 'play', card: id(7, 'pi') }), false);
  assert.equal(g.act(0, { type: 'play', card: id(2, 'pi') }), false);
  assert.equal(g.act(0, { type: 'play', card: '__proto__' }), false);
  assert.equal(g.act(0, { type: 'pass' }), false);
  assert.equal(g.act(0, { type: 'go' }), false);
});

test('비상: 두 장을 모았고 나머지 한 장이 남아 있을 때만', () => {
  const of = (tag) => CARDS.filter((c) => c.tag === tag).map((c) => c.id);
  for (const [tag, name] of [['cheong', '청단'], ['hong', '홍단'], ['cho', '초단'], ['godori', '고도리']]) {
    const [a, b, c] = of(tag);
    assert.deepEqual(alarms([[a], []]), []);
    assert.deepEqual(alarms([[a, b], []]), [`0:${name}`]);
    assert.deepEqual(alarms([[], [], [b, c]]), [`2:${name}`]);
    assert.deepEqual(alarms([[a, b], [c]]), []); // 남이 한 장을 먹어 완성할 수 없다
    assert.deepEqual(alarms([[a, b, c], []]), []);
    assert.deepEqual(made([[a, b], [c]]), []);
    assert.deepEqual(made([[], [a, b, c]]), [`1:${name}`]);
  }
});

test('피 가져오기: 홑피 먼저, 쌍피만 남으면 쌍피, 마지막으로 쌍피로 고른 국진', () => {
  const [single] = CARDS.filter((c) => c.k === 'pi' && c.v === 1).map((c) => c.id);
  const doubles = CARDS.filter((c) => c.k === 'pi' && c.v === 2).map((c) => c.id);
  const take = (cap, as, count = 1) => {
    const g = new Game(2);
    g.caps = [[], [...cap]];
    g.gukjin = as;
    g.steal(0, count);
    return g;
  };
  assert.equal(doubles.length, 4);
  for (const d of doubles) {
    assert.deepEqual(take([d, single], null).caps, [[single], [d]]);
    assert.deepEqual(take([d], null).caps, [[d], []]);
    assert.deepEqual(take([GUKJIN, d], 'pi').caps, [[d], [GUKJIN]]);
  }
  const g = take([GUKJIN], 'pi');
  assert.deepEqual(g.caps, [[GUKJIN], []]);
  assert.deepEqual([g.score(0).pi, g.score(1).pi], [2, 0]);
  assert.deepEqual(take([GUKJIN], 'yeol').caps, [[], [GUKJIN]]);
  assert.deepEqual(take([single, doubles[0]], null, 2).caps, [[single, doubles[0]], []]);
});

test('광 알림: 삼광·사광·오광, 비삼광은 알리지 않는다', () => {
  const g = CARDS.filter((c) => c.k === 'gwang');
  const dry = g.filter((c) => c.tag !== 'bi').map((c) => c.id), rain = g.find((c) => c.tag === 'bi').id;
  assert.deepEqual(made([dry.slice(0, 2), []]), []);
  assert.deepEqual(made([[], dry.slice(0, 3)]), ['1:삼광']);
  assert.deepEqual(made([[...dry.slice(0, 2), rain]]), []);
  assert.deepEqual(made([[...dry.slice(0, 3), rain]]), ['0:사광']);
  assert.deepEqual(made([dry]), ['0:사광']);
  assert.deepEqual(made([[...dry, rain]]), ['0:오광']);
});

test('박 표시: 피박은 피가 있을 때만, 광박은 광이 없을 때', () => {
  const g3 = [id(1, 'gwang'), id(3, 'gwang'), id(8, 'gwang')], win = score([...g3, ...pis(10)]);
  assert.deepEqual(bakOf(win, [id(12, 'pi')], 2, null), ['피박', '광박']);
  assert.deepEqual(bakOf(win, [], 2, null), ['광박']);
  assert.deepEqual(bakOf(win, [id(11, 'gwang'), ...pis(7)], 2, null), ['피박']);
  assert.deepEqual(bakOf(win, [id(11, 'gwang'), ...pis(6)], 3, null), []);
  assert.deepEqual(bakOf(score(pis(9)), [id(12, 'pi')], 2, null), []);
});
