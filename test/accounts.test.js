import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Accounts, newKey, KEY, NO, MATCH, DAY } from '../public/shared/accounts.js';
import { Room } from '../public/shared/room.js';
import { CARDS, Game, GUKJIN, botAction, score } from '../public/shared/engine.js';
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

test('친구 목록에 친구의 보유 냥을 보내지 않는다', () => {
  const b = new Accounts();
  const [x, y] = [b.open(newKey()), b.open(newKey())];
  y.money = 77777;
  b.run(y, { op: 'ask', code: x.code });
  assert.ok(!JSON.stringify(b.run(x, { op: 'me' })).includes('77777'));
  const me = JSON.parse(JSON.stringify(b.run(x, { op: 'accept', code: y.code })));
  assert.deepEqual([me.friends.length, 'money' in me.friends[0], me.money], [1, false, 10000]);
});

test('출석체크: 12시간에 한 번 1만 냥', (c) => {
  c.mock.timers.enable({ apis: ['Date'], now: 1_800_000_000_000 });
  let saves = 0;
  const b = new Accounts([], { save: () => saves++ }), a = b.open(newKey());
  assert.equal(b.run(a, { op: 'me' }).wait, 0);
  saves = 0;
  let r = b.run(a, { op: 'day' });
  assert.deepEqual([r.paid, r.money, r.wait, saves], [true, 20000, DAY.ms, 1]);
  r = b.run(a, { op: 'day' });
  assert.deepEqual([r.paid, r.money, saves], [false, 20000, 1]);
  c.mock.timers.tick(DAY.ms - 1);
  assert.equal(b.run(a, { op: 'day' }).paid, false);
  assert.equal(b.run(a, { op: 'me' }).wait, 1);
  const again = new Accounts([JSON.parse(JSON.stringify(a))]), a2 = [...again.byCode.values()][0]; // 서버를 다시 켜도 남는다
  assert.equal(again.run(a2, { op: 'day' }).paid, false);
  c.mock.timers.tick(1);
  assert.deepEqual([again.run(a2, { op: 'day' }).paid, a2.money], [true, 30000]);
  const old = b.open(newKey()); // 기기를 합쳐도 두 번 받지 못한다
  old.day = Date.now();
  a.pw = 'x';
  b.absorb(a, old, {});
  assert.equal(b.run(a, { op: 'day' }).paid, false);
});

test('짝 맞추기: 1만 냥보다 적을 때만, 뒤집은 패만 알려 준다', () => {
  let saves = 0;
  const b = new Accounts([], { save: () => saves++ });
  const a = b.open(newKey());
  const flip = (i) => b.run(a, { op: 'flip', i });
  assert.equal(b.run(a, { op: 'match', start: true }).error, 'rich');
  assert.equal(b.run(a, { op: 'match', start: true, admin: true }).error, 'rich'); // 화면이 우겨도 안 된다
  const boss = b.open(newKey());
  assert.ok(b.run(boss, { op: 'match', start: true }, true).game); // 서버가 확인한 관리자는 된다
  assert.equal(flip(0).error, 'nomatch');
  a.money = 9999;
  assert.equal(b.run(a, { op: 'match' }).game, null);
  const { ms, ...first } = b.run(a, { op: 'match', start: true }).game;
  assert.deepEqual(first, { open: [], up: null, left: MATCH.tries, won: 0, pairs: 0 });
  assert.ok(ms > MATCH.ms - 1000 && ms <= MATCH.ms);
  const { cards } = b.games.get(a);
  assert.equal(new Set(cards).size, MATCH.pairs * 2);
  const months = cards.map((id) => CARDS[id].m);
  assert.equal(new Set(months).size, MATCH.pairs);
  for (const m of months) assert.equal(months.filter((x) => x === m).length, 2);
  const mate = (i) => months.findIndex((m, j) => j !== i && m === months[i]);
  const wrong = months.findIndex((m) => m !== months[0]);
  const one = flip(0);
  assert.deepEqual([one.card, one.hit, one.game.open, one.game.up, one.game.left, one.money], [cards[0], undefined, [[0, cards[0]]], 0, 25, 9999]);
  for (const i of [0, -1, MATCH.pairs * 2, 1.5, '1', undefined]) assert.equal(flip(i).error, 'bad');
  assert.deepEqual(b.run(a, { op: 'match', start: true }).game.open, [[0, cards[0]]]); // 새로 시작해도 하던 판 그대로
  const miss = flip(wrong);
  assert.deepEqual([miss.card, miss.hit, miss.over, miss.money, miss.game.open, miss.game.left], [cards[wrong], false, false, 9999, [], 24]);
  let last;
  saves = 0;
  for (let i = 0; i < cards.length; i++) if (i < mate(i)) { flip(i); last = flip(mate(i)); if (i === 0) assert.deepEqual([last.hit, last.money, flip(0).error], [true, 9999 + MATCH.pay, 'bad']); }
  assert.deepEqual([last.over, last.game.won, last.game.pairs, last.money, a.money, saves], [true, 20000, MATCH.pairs, 29999, 29999, MATCH.pairs]);
  assert.equal(flip(1).error, 'nomatch');
  assert.equal(b.run(a, { op: 'match', start: true }).error, 'rich');
});

test('짝 맞추기: 기회나 시간을 다 쓰면 끝나고 다시 시작할 수 있다', () => {
  const b = new Accounts([]);
  const a = b.open(newKey());
  a.money = 0;
  b.run(a, { op: 'match', start: true });
  const months = b.games.get(a).cards.map((id) => CARDS[id].m), wrong = months.findIndex((m) => m !== months[0]);
  let r;
  for (let n = 0; n < MATCH.tries; n++) { assert.ok(!r?.over); b.run(a, { op: 'flip', i: 0 }); r = b.run(a, { op: 'flip', i: wrong }); }
  assert.deepEqual([r.over, r.game.left, a.money, b.run(a, { op: 'match' }).game], [true, 0, 0, null]);
  assert.equal(b.run(a, { op: 'match', start: true }).game.left, MATCH.tries);
  b.run(a, { op: 'flip', i: 0 });
  b.games.get(a).end = Date.now(); // 시간이 다 됐다
  assert.equal(b.run(a, { op: 'flip', i: 1 }).error, 'nomatch');
  assert.deepEqual([b.run(a, { op: 'match' }).game, a.money], [null, 0]);
  assert.deepEqual(b.run(a, { op: 'match', start: true }).game.open, []);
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
  assert.ok(!JSON.stringify(b.run(x, { op: 'me' })).includes(y.keys[0]));
  b.run(x, { op: 'drop', code: y.code });
  assert.deepEqual([x.friends, y.friends], [[], []]);
});

test('랭킹은 경험치 순서', () => {
  const b = new Accounts();
  const [x, y, z] = [1, 2, 3].map((i) => { const a = b.register(newKey(), { name: `사람${i}` }, 'pw'); a.exp = i * 100; return a; });
  b.open(newKey()).exp = 99999; // 가입하지 않은 계정은 오르지 않는다
  y.exp = z.exp;
  const r = b.run(x, { op: 'rank' });
  assert.deepEqual(r.top.map((p) => p.place), [1, 1, 3]);
  assert.equal(r.mine, 3);
  assert.ok(!JSON.stringify(r).includes(x.keys[0]));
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
  const name = `'${k.slice(0, 8)}`;
  const a = b.register(k, { name }, 'pw'); a.money = 777; b.save(a);
  const gone = b.open(newKey()); await s.flush(); s.remove(gone);
  const no = a.no; a.stats = { g: 3, w: 2, d: 0, best: 9, net: 500, run: 1, maxrun: 2 }; b.save(a);
  await s.flush();
  assert.equal(s.waiting(), 0);
  const again = new Accounts((await openStore(opt)).list);
  assert.equal(again.open(k).money, 777);
  assert.equal(again.open(k).name, name);
  assert.deepEqual([again.open(k).no, again.open(k).stats.w], [no, 2]);
  assert.equal(again.byCode.has(gone.code), false);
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
  assert.ok(s.list.every((a) => a.keys ?? a.key));
});

test('배포 중 겹친 두 서버: 옛 서버가 적은 결과를 새 서버가 받는다', { skip: !process.env.TEST_DATABASE_URL && 'TEST_DATABASE_URL 없음' }, async () => {
  const url = process.env.TEST_DATABASE_URL;
  const server = async () => { const s = await openStore({ url }); return { s, b: new Accounts(s.list, { save: s.save }) }; };
  const [k, k2] = [newKey(), newKey()];
  const old = await server();
  const id = () => newKey().slice(0, 8);
  const a = old.b.register(k, { name: id() }, 'pw'), c = old.b.register(k2, { name: id() }, 'pw');
  await old.s.flush();
  const now = await server();
  a.money = 123; old.b.save(a); c.money = 1; old.b.save(c); const late = old.b.register(newKey(), { name: id() }, 'pw');
  const mine = now.b.open(k2); mine.money = 555; now.b.save(mine); // 새 서버가 먼저 고친 계정은 그대로
  const fresh = now.b.register(newKey(), { name: id() }, 'pw');
  fresh.no = late.no; now.b.save(fresh); // 번호가 우연히 겹쳤다
  await old.s.flush();
  now.b.merge(await now.s.reload());
  assert.deepEqual([now.b.open(k).money, mine.money], [123, 555]);
  const nos = [...now.b.byCode.values()].map((x) => x.no).filter(Boolean);
  assert.equal(new Set(nos).size, nos.length);
  await now.s.flush();
});

test('가입: 이름은 한 사람만, 고유번호는 대문자와 숫자 5글자로 바뀌지 않는다', () => {
  const b = new Accounts([{ code: 'AAAAAA', key: 'x', name: '가', friends: [], asks: [] }, { code: 'BBBBBB', keys: ['y'], name: '나', no: 7, pw: 'p', friends: [], asks: [] }]);
  const k = newKey();
  const a = b.register(k, { name: ' 가 ' }, 'pw');
  const no = a.no;
  assert.match(no, NO);
  assert.deepEqual([a.name, b.find(k) === a], ['가', true]);
  assert.equal(b.register(newKey(), { name: '나' }, 'pw'), null);
  assert.equal(b.run(a, { op: 'dress', name: '나' }).taken, true);
  assert.equal(a.name, '가');
  assert.deepEqual([b.run(a, { op: 'dress', name: '다', bio: '안녕' }).taken, a.name, a.bio, a.no], [false, '다', '안녕', no]);
  assert.ok(!JSON.stringify([b.run(a, { op: 'me' }), b.run(a, { op: 'rank' })]).includes('pw'));
});

test('같은 고유번호가 저장돼 있으면 켤 때 하나를 바꾼다', () => {
  const saved = [];
  const b = new Accounts(['AAAA2', 'BBBB3', 'BBBB3', 'CCCC4'].map((no, i) => ({ code: `C${i}`, keys: [`k${i}`], no, pw: 'p', name: `n${i}` })), { save: (a) => saved.push(a.code) });
  const nos = [...b.byCode.values()].map((a) => a.no);
  assert.deepEqual([nos[0], nos[1], nos[3], saved], ['AAAA2', 'BBBB3', 'CCCC4', ['C2']]);
  assert.match(nos[2], NO);
  assert.equal(new Set(nos).size, 4);
});

test('순번이던 옛 고유번호는 새 모양으로 바뀌고, 다시 켜도 같다', () => {
  const rows = () => Array.from({ length: 2000 }, (_, i) => ({ code: `C${i}`, keys: [`k${i}`], no: i + 1, pw: 'p', name: `n${i}` }));
  const read = () => [...new Accounts(rows()).byCode.values()].map((a) => a.no);
  const [x, y] = [read(), read()];
  assert.ok(x.every((no) => NO.test(no)));
  assert.equal(new Set(x).size, x.length);
  assert.ok(x.filter((no, i) => no !== y[i]).length <= 2); // 아주 드물게 겹친 것만 무작위
  const b = new Accounts(rows().slice(0, 1));
  b.merge(rows().slice(0, 2));
  assert.deepEqual([...b.byCode.values()].map((a) => a.no), x.slice(0, 2));
});

test('여러 기기: 같은 유저로 이어지고, 따로 생긴 계정은 합쳐진다', () => {
  const removed = [];
  const b = new Accounts([], { remove: (a) => removed.push(a.code) });
  const [phone, laptop, pal] = [newKey(), newKey(), newKey()];
  const p = b.open(phone), l = b.open(laptop), f = b.register(pal, { name: '친구' }, 'pw');
  p.money = 5000; l.money = 12000;
  l.stats = { g: 2, w: 1, d: 0, best: 30, net: 2000, run: 1, maxrun: 1 };
  b.accept(f, l); f.asks = [p.code];
  const a = b.register(phone, { name: '철수', stats: { g: 5, w: 3, d: 0, best: 12, net: -900, run: 0, maxrun: 2 } }, 'pw');
  assert.equal(a, p); // 쓰던 계정으로 가입한다
  assert.equal(b.link(laptop, a), a);
  assert.deepEqual([b.find(phone), b.find(laptop)], [a, a]);
  assert.deepEqual([a.money, a.friends, f.friends, f.asks], [12000, [f.code], [a.code], [a.code]]);
  assert.deepEqual(a.stats, { g: 7, w: 4, d: 0, best: 30, net: 1100, run: 0, maxrun: 2 });
  assert.deepEqual(removed, [l.code]);
  assert.equal(b.run(f, { op: 'rank' }).count, 2);
  b.logout(laptop);
  assert.deepEqual([b.find(phone), b.find(laptop)], [a, undefined]);
  // 다른 유저로 로그인된 기기에서 바꿔 들어와도 그 유저는 그대로 남는다
  b.link(pal, a);
  assert.deepEqual([b.find(pal), b.named('친구')], [a, f]);
});

test('친구 방의 전적은 서버가 센다', () => {
  const b = new Accounts();
  const mine = { g: 5, w: 3, d: 0, best: 12, net: 900, run: 1, maxrun: 2 };
  const [x, y] = [b.register(newKey(), { name: '가', stats: mine }, 'pw'), b.register(newKey(), { name: '나' }, 'pw')];
  b.run(x, { op: 'dress', stats: { ...mine, w: 999 } });
  assert.deepEqual(x.stats, mine);
  const r = new Room('ABCD', { seon: false });
  r.join({ name: '가' }, () => {}, x); r.join({ name: '나' }, () => {}, y);
  r.pay({ winner: 0, pay: [20, -20], losers: [{ seat: 1, points: 20 }] });
  assert.deepEqual(x.stats, { g: 6, w: 4, d: 0, best: 20, net: 2900, run: 2, maxrun: 2 });
  assert.deepEqual([y.stats.g, y.stats.w, y.stats.net], [1, 0, -2000]);
  assert.equal(r.info(r.players[0]).players[0].stats.w, 4);
  assert.match(r.info(r.players[0]).players[1].no, NO);
  // 봇이 끼어도 사람이 둘이면 센다. 사람이 혼자면 세지 않고, 사람이 나가 봇이 대신 친 판은 센다.
  const r3 = new Room('EFGH', { seon: false });
  r3.join({ name: '가' }, () => {}, x); r3.join({ name: '나' }, () => {}, y);
  r3.players.push(r3.makeBot());
  r3.pay({ winner: 0, pay: [20, -10, -10], losers: [{ seat: 1, points: 10 }] });
  assert.deepEqual([x.stats.g, y.stats.g, r3.players[2].acct.stats], [7, 2, undefined]);
  const r1 = new Room('IJKL', { seon: false });
  r1.join({ name: '가' }, () => {}, x); r1.players.push(r1.makeBot(), r1.makeBot());
  r1.pay({ winner: 0, pay: [20, -10, -10], losers: [{ seat: 1, points: 10 }] });
  assert.equal(x.stats.g, 7);
  r1.close();
  Object.assign(r.players[1], { ...r.makeBot(), acct: y });
  r.pay({ winner: 0, pay: [5, -5], losers: [{ seat: 1, points: 5 }] });
  assert.deepEqual([x.stats.g, y.stats.g], [8, 3]);
  r3.close();
  assert.equal(b.run(x, { op: 'reset' }).stats.g, 0);
  r.close();
});

test('관리자: 이름이나 고유번호로 찾아 냥을 준다', () => {
  const saved = [], s = new Accounts([], { save: (a) => saved.push(a.code) });
  const a = s.register('a'.repeat(20), { name: '혜림' }, 'x'), b = s.register('b'.repeat(20), { name: a.no }, 'x'); // 남의 번호를 이름으로 쓴 사람
  assert.ok(a.no && b.no);
  assert.equal(s.lookup(' 혜림 '), a);
  assert.equal(s.lookup(`no.${a.no.toLowerCase()}`), a);
  for (const x of [`ID: ${a.no}`, `id:${a.no}`, `ID：${a.no}`]) assert.equal(s.lookup(x), a);
  assert.equal(s.lookup(a.no), b);
  assert.equal(s.lookup(b.no), b);
  for (const x of ['', undefined, null, 'No.', 'ID:', '없는사람', {}]) assert.equal(s.lookup(x), undefined);
  saved.length = 0;
  for (const n of [0, -5, 1.5, NaN, Infinity, '100', null, 1e12]) assert.equal(s.give(a, n), false);
  assert.deepEqual([a.money, saved.length], [10000, 0]);
  assert.ok(s.give(a, 5000));
  assert.deepEqual([a.money, saved], [15000, [a.code]]);
});

test('친구 요청은 고유번호로 한다', () => {
  const s = new Accounts([]), a = s.register('a'.repeat(20), { name: '가' }, 'x'), b = s.register('b'.repeat(20), { name: '나' }, 'x'), c = s.register('c'.repeat(20), { name: '다' }, 'x');
  assert.ok(s.run(a, { op: 'ask', code: ` ${b.no.toLowerCase()} ` }).sent);
  assert.ok(s.run(a, { op: 'ask', code: `ID: ${c.no}` }).sent);
  assert.deepEqual([b.asks, c.asks], [[a.code], [a.code]]);
  assert.equal(s.run(a, { op: 'ask', code: a.no }).error, 'self');
  for (const code of ['나', '', 'ID:', 'ID: 나', null, 5]) assert.equal(s.run(a, { op: 'ask', code }).error, 'nofriend');
});
