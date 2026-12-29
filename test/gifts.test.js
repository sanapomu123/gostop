import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { openGifts, giftShop, jpeg, today, cleanDate } from '../gifts.js';
import { typedDate } from '../public/gifts.js';
import { openStore } from '../store.js';

const photo = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(200, 7)]);
const who = (code, money) => ({ code, name: code, money });

async function check(open) {
  const tag = Math.random().toString(36).slice(2, 10), id = (n) => `${tag}${n}`;
  const [gifts, other] = [await open(), await open()];
  await gifts.add({ id: id(1), name: '커피', price: 3000, at: 1, until: today(), place: '별다방', pic: photo, photo });
  await gifts.add({ id: id(2), name: '치킨', price: 9000, at: 2, photo });
  // 고치기: 사진은 새로 준 것만 바뀌고, 없는 것은 못 고친다
  const next = Buffer.concat([photo, Buffer.from([1])]);
  assert.ok(await gifts.edit(id(2), { name: '왕치킨', price: 9500, until: '2099-01-01', place: '왕치킨집', pic: next }));
  const two2 = (await gifts.list()).find((g) => g.id === id(2));
  assert.deepEqual([two2.name, two2.price, two2.until, two2.place, two2.pic, two2.rev], ['왕치킨', 9500, '2099-01-01', '왕치킨집', true, 1]);
  assert.deepEqual(Buffer.from(await gifts.pic(id(2))), next);
  assert.equal(await gifts.edit('없음', { name: 'x', price: 1, until: null }), false);
  assert.equal(await gifts.claim(id(2), 'z', 'z', 9000), false); // 가격이 바뀌면 옛 가격으로 못 산다
  await gifts.edit(id(2), { name: '치킨', price: 9000, until: null });
  assert.deepEqual(Buffer.from(await gifts.pic(id(2))), next);
  const saved = [];
  const shop = giftShop({ gifts, save: (a) => saved.push(a.code), playing: (a) => a.busy });
  const people = Array.from({ length: 8 }, (_, i) => who(`${tag}u${i}`, 5000));
  assert.equal((await shop.buy(people[0], id(2))).error, 'nomoney');
  assert.equal((await shop.buy({ ...people[0], busy: true }, id(1))).error, 'inplay');
  assert.equal((await shop.buy(people[0], '없음')).error, 'nogift');
  // 여덟 명이 한꺼번에 눌러도 한 명만 사고, 나머지는 냥이 그대로다
  const got = await Promise.all(people.map((a) => shop.buy(a, id(1))));
  const won = got.findIndex((r) => !r.error);
  assert.deepEqual([got.filter((r) => !r.error).length, got.filter((r) => r.error === 'sold').length], [1, 7]);
  assert.deepEqual(people.map((a) => a.money).sort(), [2000, ...Array(7).fill(5000)]);
  assert.equal(got[won].photo, photo.toString('base64'));
  assert.equal(got[won].place, '별다방');
  assert.deepEqual(saved, [people[won].code]);
  // 진짜 사진과 산 사람은 남에게 보이지 않는다
  const loser = people[(won + 1) % 8];
  assert.equal((await shop.photo(loser, id(1))).error, 'nogift');
  const view = await shop.shelf(loser), mine = view.shelf.filter((g) => g.id.startsWith(tag));
  assert.deepEqual(mine.map((g) => [g.name, g.sold, g.pic, g.place]), [['치킨', false, true, '왕치킨집'], ['커피', true, true, '별다방']]);
  assert.ok(!JSON.stringify(view).includes(people[won].code));
  assert.equal(view.mine.length, 0);
  // 같은 사람이 냥 하나로 두 개를 한꺼번에 사지 못한다
  const rich = who(`${tag}r`, 9000);
  await gifts.add({ id: id(3), name: '빵', price: 9000, at: 3, photo });
  const two = await Promise.all([shop.buy(rich, id(2)), shop.buy(rich, id(3))]);
  assert.deepEqual([two.filter((r) => !r.error).length, rich.money], [1, 0]);
  // 팔린 것은 가격만 빼고 고칠 수 있다
  assert.ok(await gifts.edit(id(1), { name: '커피', price: 1, until: null, photo: next }));
  assert.equal((await gifts.list()).find((g) => g.id === id(1)).price, 3000);
  assert.equal((await shop.photo(people[won], id(1))).photo, next.toString('base64'));
  // 팔린 것을 치워도 산 사람은 계속 본다. 안 팔린 것은 지워진다
  await gifts.drop(id(1));
  await gifts.drop(two[0].error ? id(2) : id(3));
  assert.deepEqual((await shop.shelf(loser)).shelf.filter((g) => g.id.startsWith(tag)).map((g) => g.sold), [true]);
  assert.equal((await shop.shelf(people[won])).mine[0].name, '커피');
  assert.ok((await shop.photo(people[won], id(1))).photo);
  return { id, other };
}

test('기프티콘: 파일에 저장', async () => {
  const file = path.join(await mkdtemp(path.join(os.tmpdir(), 'gostop-')), 'g.json');
  const { id } = await check(() => openGifts({ file }));
  assert.ok((await (await openGifts({ file })).list()).some((g) => g.id === id(1) && g.buyer));
});
test('기프티콘: PostgreSQL에 저장', { skip: !process.env.TEST_DATABASE_URL && 'TEST_DATABASE_URL 없음' }, async () => {
  const { db } = await openStore({ url: process.env.TEST_DATABASE_URL });
  const { id, other } = await check(() => openGifts({ db }));
  assert.ok((await other.list()).some((g) => g.id === id(1) && g.buyer));
  // 배포 중 겹친 두 서버에서 함께 사도 한 명만 산다
  await other.add({ id: id(9), name: '우유', price: 1, at: 9, photo });
  const again = await openGifts({ db });
  const r = await Promise.all([again.claim(id(9), 'a', 'a', 1), other.claim(id(9), 'b', 'b', 1)]);
  assert.equal(r.filter(Boolean).length, 1);
});
test('기프티콘: 저장에 실패하면 냥을 돌려준다', async () => {
  const gifts = { list: async () => [{ id: 'x', name: '빵', price: 10, buyer: null }], claim: async () => { throw new Error('끊김'); } };
  const a = who('A', 50);
  await assert.rejects(giftShop({ gifts, save() {} }).buy(a, 'x'));
  assert.equal(a.money, 50);
});
test('기프티콘: 유효 기간이 지나면 살 수 없다', async () => {
  const gifts = { list: async () => [{ id: 'x', name: '빵', price: 10, buyer: null, until: '2020-01-01' }], claim: async () => true };
  const shop = giftShop({ gifts, save() {} }), a = who('A', 50);
  assert.deepEqual([(await shop.buy(a, 'x')).error, a.money, (await shop.shelf(a)).shelf[0].late], ['expired', 50, true]);
  assert.deepEqual(['2027-03-31', '', undefined, '2027-02-30', '내일', 5].map(cleanDate), ['2027-03-31', null, null, undefined, undefined, undefined]);
});
test('기프티콘: 살 수 있고 임박한 것부터 보인다', async () => {
  const g = (id, until, buyer = null) => ({ id, name: id, price: 1, buyer, until });
  const gifts = { list: async () => [g('무기한', null), g('팔림', '2090-01-01', 'z'), g('나중', '2099-01-01'), g('지남', '2020-01-01'), g('곧', '2098-01-01')] };
  assert.deepEqual((await giftShop({ gifts, save() {} }).shelf(who('A', 1))).shelf.map((x) => x.id), ['곧', '나중', '무기한', '지남', '팔림']);
});
test('기프티콘: JPEG 사진만 받는다', () => {
  assert.ok(jpeg(photo.toString('base64'), 1000));
  assert.equal(jpeg(Buffer.from('<svg onload=alert(1)>'.repeat(20)).toString('base64'), 1000), null);
  assert.equal(jpeg(photo.toString('base64'), 150), null);
  assert.equal(jpeg(undefined, 1000), null);
});
test('기프티콘: 기간이 같으면 싼 것부터 보인다', async () => {
  const g = (id, until, price, buyer = null) => ({ id, name: id, price, buyer, until });
  const gifts = { list: async () => [g('비쌈', '2099-01-01', 900), g('무기한비쌈', null, 50), g('쌈', '2099-01-01', 100), g('무기한쌈', null, 5), g('먼저', '2098-01-01', 9999)] };
  assert.deepEqual((await giftShop({ gifts, save() {} }).shelf(who('A', 1))).shelf.map((x) => x.id), ['먼저', '쌈', '비쌈', '무기한쌈', '무기한비쌈']);
});

test('유효 기간을 직접 쳐서 적기', () => {
  for (const s of ['20270131', '270131', '2027.1.31', '27-01-31', '2027. 1. 31.', '2027년 1월 31일', ' 2027.01.31 ']) assert.equal(typedDate(s), '2027-01-31', s);
  assert.equal(typedDate(' '), '');
  for (const s of ['20270230', '20271301', '2027', '내일', '2027013']) assert.equal(typedDate(s), null, s);
  assert.equal(cleanDate(typedDate('280229')), '2028-02-29');
});
