import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ODDS } from '../public/shared/odds.js';
import { Accounts, newKey, pickPrize, KEY } from '../public/shared/accounts.js';
import { Room } from '../public/shared/room.js';
import { Game, GUKJIN, botAction, score } from '../public/shared/engine.js';
import { openStore } from '../store.js';

test('새 계정은 1만 냥, 같은 열쇠는 같은 계정', () => {
  const b = new Accounts();
  const k = newKey();
  assert.match(k, KEY);
  const a = b.open(k);
  assert.equal(a.money, 10000);
  assert.equal(b.open(k), a);
  assert.equal(b.open('짧음'), null);
});

test('패 고르기: 정한 확률대로, 1만 냥보다 적을 때만', () => {
  assert.equal(ODDS.reduce((s, o) => s + o.pct, 0), 100);
  assert.deepEqual([0, 0.2999, 0.3, 0.7499, 0.75, 0.9499, 0.95, 0.9999].map((x) => pickPrize(ODDS, () => x)), [0, 0, 1000, 1000, 10000, 10000, 100000, 100000]);
  const hits = {};
  for (let i = 0; i < 100000; i++) { const p = pickPrize(ODDS); hits[p] = (hits[p] || 0) + 1; }
  for (const o of ODDS) assert.ok(Math.abs(hits[o.prize] / 1000 - o.pct) < 1, `${o.prize}: ${hits[o.prize] / 1000}%`);
  const b = new Accounts([], { odds: ODDS, rng: () => 0.8 });
  const a = b.open(newKey());
  assert.equal(b.run(a, { op: 'draw' }).error, 'rich');
  a.money = 9999;
  assert.deepEqual(b.run(a, { op: 'draw' }), { prize: 10000, money: 19999 });
});

test('친구: 요청, 수락, 끊기', () => {
  const b = new Accounts();
  const [x, y] = [b.open(newKey()), b.open(newKey())];
  assert.equal(b.run(x, { op: 'ask', code: x.code }).error, 'self');
  assert.equal(b.run(x, { op: 'ask', code: '없는코드' }).error, 'nofriend');
  assert.equal(b.run(x, { op: 'accept', code: y.code }).friends.length, 0); // 요청 없이 수락 못 함
  b.run(x, { op: 'ask', code: y.code.toLowerCase() });
  assert.equal(b.run(y, { op: 'me' }).asks[0].code, x.code);
  assert.equal(b.run(y, { op: 'accept', code: x.code }).friends.length, 1);
  assert.equal(b.run(x, { op: 'me' }).friends.length, 1);
  assert.ok(!JSON.stringify(b.run(x, { op: 'me' })).includes(y.key));
  b.run(x, { op: 'drop', code: y.code });
  assert.deepEqual([x.friends, y.friends], [[], []]);
});

test('랭킹은 보유 냥 순서', () => {
  const b = new Accounts();
  const [x, y, z] = [1, 2, 3].map((i) => { const a = b.open(newKey()); a.name = `사람${i}`; a.money = i * 100; return a; });
  y.money = z.money;
  const r = b.run(x, { op: 'rank' });
  assert.deepEqual(r.top.map((p) => p.place), [1, 1, 3]);
  assert.equal(r.mine, 3);
  assert.ok(!JSON.stringify(r).includes(x.key));
});

test('정산: 가진 만큼만 내고 냥의 합은 그대로', () => {
  const paid = [];
  const r = new Room('ABCD', { seon: false, onPaid: (l) => paid.push(...l) });
  const [a, b] = [{ money: 1500 }, { money: 10000 }];
  r.join({ name: '가' }, () => {}, a); r.join({ name: '나' }, () => {}, b);
  const res = { winner: 1, pay: [-30, 30] };
  r.pay(res);
  assert.deepEqual([a.money, b.money, res.money, res.short], [0, 11500, [-1500, 1500], true]);
  assert.equal(paid.length, 2);
  r.handle(r.host, { t: 'start' });
  assert.equal(r.game, null); // 냥이 모자라면 시작하지 않는다
  // 패를 받자마자 총통으로 끝나면 '도중'이 없으니 다시 나눈다
  do { a.money = 1000; b.money = 11500; r.handle(r.host, { t: 'start' }); assert.ok(r.game); } while (!r.playing);
  // 도중에 나가도 정산은 나간 사람 몫, 다음 판부터는 봇의 냥
  const seat = r.players.findIndex((p) => p.acct === a);
  r.leave(r.players[seat].token);
  assert.ok(r.players[seat].bot);
  r.pay({ winner: 1 - seat, pay: seat ? [5, -5] : [-5, 5] });
  assert.equal(a.money, 500);
  assert.ok(r.players[seat].acct.play);
  r.close();
});

test('관전자는 판을 보지만 손패는 못 보고 두지도 못한다', () => {
  const r = new Room('ABCD', { seon: false });
  r.join({ name: '가' }, () => {}); r.join({ name: '나' }, () => {});
  r.handle(r.host, { t: 'start' });
  let seen;
  const { player } = r.join({ name: '구경', watch: true }, (m) => { seen = m; });
  assert.equal(r.players.length, 2);
  const { state } = seen.frames.at(-1);
  assert.deepEqual([seen.room.you, state.hand, state.pending, state.options], [-1, [], null, {}]);
  assert.equal(state.hands, undefined);
  if (state.phase !== 'over') assert.equal(state.reveal, null);
  const before = JSON.stringify(r.game.capture());
  r.handle(player.token, { t: 'act', a: botAction(r.game) });
  r.handle(player.token, { t: 'chat', text: '훈수' });
  assert.equal(JSON.stringify(r.game.capture()), before);
  r.handle(player.token, { t: 'leave' });
  assert.equal(r.watchers.length, 0);
  r.close();
});

test('국진: 고른 쪽으로 점수를 세고 차례를 잇는다', () => {
  const cap = [GUKJIN, 0];
  assert.equal(score(cap, 'pi').pi, 2);
  assert.equal(score(cap, 'yeol').yeol, 1);
  let asked = 0;
  for (let i = 0; i < 300; i++) {
    const g = new Game(2 + (i % 2));
    while (g.phase !== 'over') {
      if (g.phase === 'gukjin') {
        asked++;
        const s = g.turn;
        assert.ok(g.caps[s].includes(GUKJIN));
        assert.ok(g.form(s, 'yeol') || g.form(s, 'pi'));
        assert.equal(g.act(s, { type: 'gukjin', as: '광' }), false);
        assert.equal(g.act((s + 1) % g.n, { type: 'gukjin', as: 'pi' }), false);
      }
      assert.ok(g.act(g.turn, botAction(g)));
    }
  }
  assert.ok(asked > 20);
});

const check = async (opt) => {
  const s = await openStore(opt);
  const b = new Accounts(s.list, { save: s.save });
  const k = newKey();
  const a = b.open(k); a.money = 777; a.name = "가'나"; b.save(a);
  await s.flush();
  const again = new Accounts((await openStore(opt)).list);
  assert.equal(again.open(k).money, 777);
  assert.equal(again.open(k).name, "가'나");
};
test('파일에 저장하고 다시 읽는다', async () => {
  const file = path.join(await mkdtemp(path.join(os.tmpdir(), 'gostop-')), 'd', 'a.json');
  await check({ file });
  assert.ok(await readFile(file));
});
test('PostgreSQL에 저장하고 다시 읽는다', { skip: !process.env.TEST_DATABASE_URL && 'TEST_DATABASE_URL 없음' }, async () => {
  const url = process.env.TEST_DATABASE_URL;
  await check({ url });
  await (await openStore({ url })).saveTheme({ text: { a: '가' } });
  const s = await openStore({ url });
  assert.equal(s.theme().text.a, '가');
  assert.ok(s.list.every((a) => a.key));
});
