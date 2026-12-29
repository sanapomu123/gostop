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

test('방: 선을 정하다 나가면 냥을 잃지 않고 대기실로', () => {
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

test('방: 판이 끝난 뒤 나가도 남은 사람은 결과를 보고, 다음 판에서 자리가 빠진다', () => {
  const make = (n) => {
    const r = new Room('ABCD', { seon: false }), last = [];
    const accts = Array.from({ length: n }, () => ({ money: 50000 }));
    const ps = accts.map((x, i) => r.join({ name: `${i}` }, (m) => { if (m.t === 'state') last[i] = m; }, x).player);
    r.handle(r.host, { t: 'start' });
    for (let i = 0; i < 40 && r.game?.phase !== 'over'; i++) while (r.playing) { r.game.act(r.game.turn, botAction(r.game)); r.afterAct(); }
    return { r, ps, last, accts };
  };
  const { r, ps, last, accts } = make(3);
  const money = accts.map((x) => x.money);
  const old = ps[0].token;
  r.handle(old, { t: 'leave' }); // 방장이 나간다
  assert.equal(last[1].frames.at(-1).state.phase, 'over');
  assert.equal(last[1].room.players.length, 3);
  assert.equal(r.host, ps[1].token);
  assert.equal(r.find(old), undefined);
  assert.deepEqual(accts.map((x) => x.money), money);
  r.handle(ps[1].token, { t: 'start' });
  assert.deepEqual(r.players.map((p) => p.acct), [accts[1], accts[2]]);
  assert.ok(r.game);
  r.close();
  // 둘 중 하나가 나갔으면 대기실로
  const two = make(2);
  two.r.handle(two.ps[1].token, { t: 'leave' });
  two.r.handle(two.r.host, { t: 'start' });
  assert.deepEqual([two.r.game, two.r.players.length], [null, 1]);
  two.r.close();
  // 나갔던 사람이 결과 화면 중에 돌아오면 제자리로, 새 사람이 오면 빈자리로
  const back = make(2);
  back.r.handle(back.ps[1].token, { t: 'leave' });
  assert.equal(back.r.join({ name: '1' }, () => {}, back.accts[1]).player, back.ps[1]);
  back.r.handle(back.ps[1].token, { t: 'leave' });
  assert.ok(back.r.join({ name: '새' }, () => {}, { money: 50000 }).player);
  assert.equal(back.r.players.length, 2);
  back.r.close();
});

test('방: 나가기 예약은 다른 사람에게도 보이고, 취소하거나 다시 들어오면 사라진다', () => {
  let seen, n = 0;
  const r = new Room('ABCD', { botMs: 1e6 }), send = () => {};
  const a = r.join({ name: '가' }, (m) => { seen = m; n++; }).player, b = r.join({ name: '나' }, send).player;
  const shown = () => seen.room.players.map((p) => p.leaving);
  r.handle(b.token, { t: 'book', on: true });
  assert.deepEqual(shown(), [false, false]); // 대기실에서는 예약할 것이 없다
  r.handle(a.token, { t: 'start' });
  r.handle(b.token, { t: 'book', on: true });
  assert.deepEqual(shown(), [false, true]);
  const was = n;
  r.handle(b.token, { t: 'book', on: true });
  assert.equal(n, was); // 같은 말이면 다시 보내지 않는다
  r.handle(b.token, { t: 'book' });
  assert.deepEqual(shown(), [false, false]);
  r.handle(b.token, { t: 'book', on: true });
  r.join({ token: b.token }, send);
  assert.deepEqual(shown(), [false, false]);
  r.handle(b.token, { t: 'book', on: true });
  r.toLobby(); r.sync();
  assert.deepEqual(shown(), [false, false]);
  r.close();
});

test('방: 세 봇이 골고루 나오고 한 방에 같은 봇은 없다', () => {
  const all = new Set();
  for (let k = 0; k < 60; k++) {
    const r = new Room('ABCD', { botMs: 1e6 }), a = r.join({ name: '가' }, () => {}).player;
    for (let i = 0; i < 2; i++) r.handle(a.token, { t: 'addBot' });
    const names = r.players.slice(1).map((p) => p.name);
    assert.equal(new Set(names).size, 2);
    names.forEach((n) => all.add(n));
    r.close();
  }
  assert.equal(all.size, 3);
});
