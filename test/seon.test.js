import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, botAction } from '../public/shared/engine.js';
import { Seon } from '../public/shared/seon.js';
import { Room } from '../public/shared/room.js';

test('선 정하기: 열두 달이 한 장씩, 가장 높은 월이 선', () => {
  for (let k = 0; k < 300; k++) {
    const n = 2 + (k % 2), g = new Seon(n);
    assert.deepEqual(g.cards.map((id) => CARDS[id].m).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    for (let s = n - 1; s >= 0; s--) assert.ok(g.act(s, g.bot())); // 순서는 상관없다
    const month = Array.from({ length: n }, (_, s) => CARDS[g.cards[g.by.indexOf(s)]].m);
    assert.equal(month[g.winner], Math.max(...month));
  }
});

test('선 정하기: 한 장만, 남이 고른 패는 못 고르고, 안 고른 패는 숨긴다', () => {
  const g = new Seon(3);
  assert.ok(g.act(1, { type: 'pick', i: 4 }));
  for (const [s, i] of [[1, 5], [0, 4], [0, 12], [0, -1], [0, 'x'], [3, 1]]) assert.equal(g.act(s, { type: 'pick', i }), false);
  for (const f of g.drain()) for (const s of [-1, 0, 1]) assert.deepEqual(Seon.view(f, s).state.cards.map((c) => c !== null), g.by.map((_, i) => i === 4));
});

test('방: 첫 판만 선을 정하고, 고른 사람이 먼저 친다', () => {
  for (let k = 0; k < 40; k++) {
    let last;
    const r = new Room('ABCD', { botMs: 1e6 });
    const [a, b] = ['가', '나'].map((name) => r.join({ name }, (m) => { last = m; }).player);
    r.handle(r.host, { t: 'start' });
    assert.equal(last.frames.at(-1).state.phase, 'seon');
    r.handle(b.token, { t: 'act', a: { type: 'pick', i: 0 } });
    const seon = r.game;
    r.handle(a.token, { t: 'act', a: { type: 'pick', i: 1 } });
    const m = seon.cards.map((id) => CARDS[id].m);
    assert.equal(seon.winner, m[1] > m[0] ? 0 : 1);
    assert.equal(last.frames[0].ev.type, 'seon');
    // 패를 받자마자 총통으로 끝나면 다음 선은 그 판을 이긴 사람이다
    if (r.playing) assert.equal(r.game.turn, seon.winner);
    else assert.equal(r.first, r.game.result.winner < 0 ? seon.winner : r.game.result.winner);
    while (r.playing) { r.game.act(r.game.turn, botAction(r.game)); r.afterAct(); }
    r.handle(r.host, { t: 'start' });
    assert.notEqual(last.frames.at(-1).state.phase, 'seon');
    r.close();
  }
});

test('방: 선을 정하다 나가면 머니를 잃지 않고 대기실로', () => {
  const r = new Room('ABCD');
  const accts = [{ money: 5000 }, { money: 5000 }];
  const ps = accts.map((x, i) => r.join({ name: `${i}` }, () => {}, x).player);
  r.handle(r.host, { t: 'start' });
  r.leave(ps[1].token);
  assert.equal(r.game, null);
  assert.equal(r.players.length, 1);
  assert.deepEqual(accts.map((x) => x.money), [5000, 5000]);
  r.close();
});
