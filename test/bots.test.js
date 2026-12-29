import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../public/shared/room.js';

/** pay 는 점수(점당 100냥). play 는 봇 자리 */
function settle(pay, play, winner, options) {
  const r = new Room('ABCD', options);
  r.players = play.map((p, i) => ({ name: `${i}`, acct: { money: 10000, play: p } }));
  const res = { pay, winner };
  r.pay(res);
  return { money: res.money, bots: res.bots, have: r.players.map((p) => p.acct.money), stats: r.players.map((p) => p.acct.stats) };
}

test('고스톱: 봇과 주고받은 냥은 쌓이지도 나가지도 않는다', () => {
  assert.deepEqual(settle([7, -7], [false, true], 0).have, [10000, 9300]); // 봇에게 이김
  assert.deepEqual(settle([-7, 7], [false, true], 1).have, [10000, 10700]); // 봇에게 짐
  const mix = settle([8, -3, -5], [false, false, true], 0); // 사람과 봇에게 함께 이김
  assert.deepEqual([mix.money, mix.bots], [[300, -300, -500], [500, 0, 0]]);
  assert.deepEqual(mix.stats.slice(0, 2).map((s) => s.net), [300, -300]); // 전적의 딴 냥도 사람 몫만
  assert.deepEqual(settle([-3, -5, 8], [false, false, true], 2).have, [10000, 10000, 10800]); // 봇이 이기면 사람은 안 낸다
  assert.deepEqual(settle([-8, 8, 0], [false, false, true], 1).have, [9200, 10800, 10000]); // 사람끼리는 그대로
  assert.deepEqual(settle([-200, 200], [false, false], 1).have, [0, 20000]); // 가진 만큼만
  assert.deepEqual(settle([0, 0], [false, true], -1).money, [0, 0]); // 나가리
  assert.deepEqual(settle([7, -7], [false, true], 0, { local: true }).have, [10700, 9300]); // 혼자 연습
});
