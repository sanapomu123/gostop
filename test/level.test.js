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
