import test from 'node:test';
import assert from 'node:assert/strict';
import { levelOf, gradeOf, GRADES } from '../public/shared/level.js';
import { GRADE_ART } from '../public/grades.js';
import { Accounts, newKey } from '../public/shared/accounts.js';
import { Room } from '../public/shared/room.js';
import { SeotdaRoom } from '../public/shared/seotda-room.js';

test('경험치로 레벨과 등급 패를 정한다', () => {
  assert.deepEqual([0, 99, 100, 249, 250, 2700].map((x) => levelOf(x).lv), [1, 1, 2, 2, 3, 10]);
  assert.deepEqual(levelOf(110), { lv: 2, have: 10, next: 150 });
  assert.equal(levelOf(undefined).lv, 1);
  assert.deepEqual([1, 4, 5, 9, 10, 19, 20, 99].map((n) => gradeOf(n).key), ['sprout', 'sprout', 'bud', 'bud', 'flower', 'flower', 'gold', 'gold']);
  for (const g of GRADES) assert.match(GRADE_ART[g.key], /^<svg/);
});

test('판이 끝나면 사람끼리 친 판만 경험치를 준다', () => {
  const play = (seats, winner, options) => {
    const r = new Room('ABCD', options);
    r.players = seats.map((s, i) => ({ name: `${i}`, bot: s !== 'man', acct: { money: 10000, exp: 5, play: s === 'bot' } }));
    const accts = r.players.map((p) => p.acct), res = { pay: seats.map((_, i) => (winner < 0 ? 0 : i === winner ? seats.length - 1 : -1)), winner };
    r.pay(res);
    return [res.exp, accts.map((a) => a.exp)];
  };
  assert.deepEqual(play(['man', 'man'], 0), [[30, 10], [35, 15]]);
  assert.deepEqual(play(['man', 'man'], -1)[0], [10, 10]); // 나가리
  assert.deepEqual(play(['man', 'man', 'bot'], 2)[0], [10, 10, 0]);
  assert.deepEqual(play(['man', 'left'], 1), [[10, 0], [15, 5]]); // 도중에 나간 사람
  assert.deepEqual(play(['man', 'bot'], 0)[0], [0, 0]);
  const s = new SeotdaRoom('ABCD'), a = { money: 1, exp: 0 }, b = { money: 1, exp: 0 };
  s.players = [{ acct: a }, { acct: b }];
  s.credit({ winner: 0, money: [100, -1] });
  assert.deepEqual([a.exp, b.exp, a.stats], [6, 2, undefined]); // 섯다는 적게, 전적은 없이
  assert.deepEqual(play(['man', 'man'], 0, { local: true })[0], [0, 0]);
});

test('랭킹은 경험치 순이고 냥을 써도 그대로다', () => {
  const b = new Accounts([{ code: 'AAAAAA', no: 'A2A2A', keys: ['a'], name: '가', money: 1, friends: [], asks: [], stats: { g: 10, w: 4 } }, { code: 'BBBBBB', no: 'B2B2B', keys: ['b'], name: '나', money: 99999, friends: [], asks: [] }]);
  const [x, y] = [...b.byCode.values()];
  assert.deepEqual([x.exp, y.exp], [180, 0]); // 예전 전적으로 매긴 경험치
  const top = () => b.run(y, { op: 'rank' }).top.map((p) => [p.name, p.exp, p.place]);
  assert.deepEqual(top(), [['가', 180, 1], ['나', 0, 2]]);
  assert.ok(!JSON.stringify(b.run(y, { op: 'rank' })).includes('99999'));
  assert.equal(b.run(y, { op: 'day' }).exp, 20);
  b.run(x, { op: 'reset' }); x.money = 0;
  assert.deepEqual(top(), [['가', 180, 1], ['나', 20, 2]]);
  assert.equal(b.open(newKey()).exp, 0);
});

test('친구와 치던 판을 도중에 나가면 경험치 20을 깎는다', () => {
  const start = (exp, { bots = 0, away = false } = {}) => {
    const saved = [], r = new SeotdaRoom('ABCD', { onPaid: (list) => saved.push(...list) });
    const accts = [{ money: 10000, exp }, { money: 10000, exp: 50 }];
    const seats = accts.slice(0, 2 - bots).map((a, i) => r.join({ name: `${i}` }, () => {}, a).player);
    if (bots) r.handle(seats[0].token, { t: 'addBot' });
    r.handle(seats[0].token, { t: 'start' });
    if (away) r.disconnect(seats[1].token, seats[1].send);
    return { r, seats, accts, saved, done: () => r.close() };
  };
  let g = start(110);
  assert.ok(g.r.playing);
  assert.equal(g.r.info(g.seats[0]).fine, 20);
  g.r.handle(g.seats[0].token, { t: 'leave' });
  assert.deepEqual([g.accts[0].exp, g.accts[1].exp, g.saved.includes(g.accts[0])], [90, 50, true]);
  g.r.handle(g.seats[1].token, { t: 'leave' }); // 혼자 남은 사람은 깎이지 않는다
  assert.equal(g.accts[1].exp, 50); g.done();
  g = start(5); g.r.handle(g.seats[0].token, { t: 'leave' }); assert.equal(g.accts[0].exp, 0); g.done();
  g = start(110, { bots: 1 }); assert.ok(g.r.playing); g.r.handle(g.seats[0].token, { t: 'leave' }); assert.equal(g.accts[0].exp, 110); g.done();
  g = start(110, { away: true }); g.r.handle(g.seats[0].token, { t: 'leave' }); assert.equal(g.accts[0].exp, 110); g.done();
  g = start(110); g.r.game.phase = 'over'; g.r.handle(g.seats[0].token, { t: 'leave' }); assert.equal(g.accts[0].exp, 110); g.done();
  g = start(110); g.r.disconnect(g.seats[0].token, g.seats[0].send); assert.equal(g.accts[0].exp, 110); g.done();
  // 입장 중 화면에서 나가면 깎지 않는다. 시간이 지났거나 다음 판이면 그렇게 말해도 깎는다
  g = start(110); g.r.handle(g.seats[0].token, { t: 'leave', early: true }); assert.equal(g.accts[0].exp, 110); g.done();
  g = start(110); g.r.began -= 9000; g.r.handle(g.seats[0].token, { t: 'leave', early: true }); assert.equal(g.accts[0].exp, 90); g.done();
  g = start(110); g.r.round = 2; g.r.handle(g.seats[0].token, { t: 'leave', early: true }); assert.equal(g.accts[0].exp, 90); g.done();
});
