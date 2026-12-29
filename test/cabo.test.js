import test from 'node:test';
import assert from 'node:assert/strict';
import { Cabo, caboBot } from '../public/shared/cabo.js';
import { CaboRoom } from '../public/shared/cabo-room.js';

const cards = (g) => [...g.deck, ...g.pile, ...g.hands.flat(), ...(g.drawn ? [g.drawn.card] : [])];
const ready = (g) => { for (let i = 0; i < g.n; i++) { g.act(i, { type: 'peek', slots: [0, 1] }); g.act(i, { type: 'ok' }); } g.drain(); return g; };
const set = (g, seat, values) => { g.hands[seat] = values.map((v, i) => ({ v, u: `t${seat}${i}`, open: false })); };
const top = (g, v) => { g.deck.push({ v, u: `d${v}${Math.random()}`, open: false }); };

test('카보: 봇끼리 1500판, 카드 52장 보존, 반드시 끝난다', () => {
  let longest = 0;
  for (let k = 0; k < 1500; k++) {
    const g = new Cabo(2 + (k % 3), { first: k % 2 });
    let steps = 0;
    while (g.phase !== 'over') {
      const a = caboBot(g);
      assert.ok(g.act(g.turn, a), `${g.phase} ${JSON.stringify(a)}`);
      assert.equal(cards(g).length, 52);
      assert.ok(++steps < 3000);
    }
    longest = Math.max(longest, steps);
    assert.equal(cards(g).map((c) => c.v).reduce((a, b) => a + b, 0), 26 + 4 * 78);
    assert.equal(new Set(cards(g).map((c) => c.u)).size, 52);
  }
  assert.ok(longest < 1500);
});

test('카보: 남이 본 카드와 뒷면의 숫자는 보내지 않는다', () => {
  for (let k = 0; k < 60; k++) {
    const g = new Cabo(3);
    while (g.phase !== 'over') {
      g.act(g.turn, caboBot(g));
      for (const f of g.drain()) {
        const s = f.state;
        if (s.phase === 'over' || f.ev?.type === 'reveal') continue;
        for (const seat of [-1, 0, 1, 2]) {
          const v = Cabo.view(f, seat).state;
          v.hands.forEach((h, o) => h.forEach((c, i) => {
            const may = c.open || f.ev?.show?.includes(c.u) || (s.look?.seat === seat && s.look.owner === o && s.look.slot === i) || (o === seat && !s.ready[seat] && s.peeks[seat]?.includes(i));
            assert.equal(c.v === null, !may);
          }));
          if (s.drawn && !s.drawn.pile) assert.equal(v.drawn.card.v === null, s.turn !== seat);
          assert.equal(typeof v.deck, 'number');
          v.peeks.forEach((p, o) => { if (o !== seat) assert.ok(!p?.length); });
        }
      }
    }
  }
});

test('카보: 같은 숫자 여러 장 교환과 실패', () => {
  const g = ready(new Cabo(2));
  set(g, 0, [5, 5, 9, 2]); top(g, 1);
  assert.ok(g.act(0, { type: 'draw' }));
  assert.equal(g.act(0, { type: 'swap', slots: [0, 0] }), false);
  assert.equal(g.act(0, { type: 'swap', slots: [7] }), false);
  assert.ok(g.act(0, { type: 'swap', slots: [1, 0] }));
  assert.deepEqual(g.hands[0].map((c) => c.v), [1, 9, 2]);
  assert.equal(g.pile.at(-1).v, 5);
  // 상대가 버린 5를 가져가 다른 숫자 두 장과 바꾸려다 실패
  set(g, 1, [3, 4, 6, 8]);
  g.act(1, { type: 'take' });
  assert.equal(g.act(1, { type: 'discard' }), false);
  g.act(1, { type: 'swap', slots: [0, 1] });
  assert.deepEqual(g.hands[1].map((c) => [c.v, c.open]), [[3, false], [4, false], [6, false], [8, false], [5, true]]);
  assert.equal(g.turn, 0);
});

test('카보: 능력은 뽑아서 바로 버릴 때만, 외친 사람의 카드는 못 바꾼다', () => {
  const g = ready(new Cabo(3));
  top(g, 7); g.act(0, { type: 'draw' }); g.act(0, { type: 'discard' });
  assert.equal(g.power, 'peek');
  assert.equal(g.act(0, { type: 'look', owner: 1, slot: 0 }), false);
  assert.ok(g.act(0, { type: 'look', owner: 0, slot: 2 }));
  g.act(0, { type: 'ok' });
  assert.ok(g.act(1, { type: 'cabo' }));
  top(g, 11); g.act(2, { type: 'draw' }); g.act(2, { type: 'discard' });
  assert.equal(g.act(2, { type: 'trade', slot: 0, owner: 1, other: 0 }), false);
  const [a, b] = [g.hands[2][0].u, g.hands[0][3].u];
  assert.ok(g.act(2, { type: 'trade', slot: 0, owner: 0, other: 3 }));
  assert.deepEqual([g.hands[0][3].u, g.hands[2][0].u], [a, b]);
  assert.equal(g.act(0, { type: 'cabo' }), false); // 한 판에 한 번만
  g.act(0, { type: 'draw' }); g.act(0, { type: 'swap', slots: [0] });
  assert.equal(g.phase, 'over'); // 다른 사람이 한 번씩 더 하면 끝
});

test('카보: 점수', () => {
  const end = (hands, caller, opt) => {
    const g = ready(new Cabo(hands.length, { first: caller, ...opt }));
    g.act(caller, { type: 'cabo' });
    while (g.phase !== 'over') {
      hands.forEach((h, i) => set(g, i, h));
      const last = (g.turn + 1) % g.n === caller;
      if (last) { top(g, hands[g.turn][0]); }
      g.act(g.turn, { type: 'draw' });
      g.act(g.turn, { type: 'swap', slots: [0] });
      if (!last) hands.forEach((h, i) => set(g, i, h));
    }
    return g;
  };
  assert.deepEqual(end([[1, 1, 1, 1], [5, 5, 5, 5]], 0).result.scores, [0, 20]);
  assert.deepEqual(end([[1, 1, 1, 9], [2, 2, 2, 2]], 0).result.scores, [22, 0]);
  assert.deepEqual(end([[2, 2, 2, 2], [2, 2, 2, 2]], 0).result.scores, [0, 0]);
  assert.deepEqual(end([[12, 13, 12, 13], [0, 0, 1, 1]], 1).result.scores, [0, 50]);
  const g = end([[1, 1, 1, 1], [5, 5, 5, 5]], 0, { totals: [30, 80] });
  assert.deepEqual([g.totals, g.result.match], [[30, 50], false]);
  const h = end([[1, 1, 1, 1], [5, 5, 5, 5]], 0, { totals: [30, 80], resets: [false, true] });
  assert.deepEqual([h.totals, h.result.match], [[30, 100], false]);
  assert.deepEqual(end([[1, 1, 1, 1], [5, 5, 5, 5]], 0, { totals: [30, 81] }).result.champs, [0]);
});

test('카보 방: 네 명까지, 머니는 그대로, 점수는 판마다 쌓인다', () => {
  const r = new CaboRoom('ABCD', { botMs: 1e6 });
  const accts = [{ money: 0 }, { money: 777 }];
  accts.forEach((a, i) => r.join({ name: `사람${i}` }, () => {}, a));
  for (let i = 0; i < 4; i++) r.handle(r.host, { t: 'addBot' });
  assert.equal(r.players.length, 4);
  let rounds = 0;
  do {
    r.handle(r.host, { t: 'start' });
    rounds++;
    for (let i = 0; i < 3000 && r.playing; i++) { assert.ok(r.game.act(r.game.turn, caboBot(r.game))); r.afterAct(); }
    assert.equal(r.playing, false);
  } while (!r.game.result.match && rounds < 200);
  assert.ok(r.game.result.match);
  r.handle(r.host, { t: 'start' });
  assert.deepEqual(r.game.totals, [0, 0, 0, 0]);
  assert.deepEqual(accts.map((a) => a.money), [0, 777]);
  const token = r.players[0].token;
  r.leave(token);
  assert.ok(r.players[0].bot && r.playing);
  r.close();
});
