import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanTheme, LAYOUT, COLORS } from '../public/theme.js';
import { cleanProfile, addGame, EMPTY_STATS } from '../public/shared/profile.js';
import { Room } from '../public/shared/room.js';

test('꾸미기 설정은 아는 값만 통과', () => {
  const ok = { text: { 'home.title': '우리집' }, color: { red: '#11223380' }, layout: { hand: 120, order: ['hand', 'mine', 'middle', 'opps', 'menu'], fan: false, title: 'Jua' } };
  assert.deepEqual(cleanTheme(ok), ok);
  const bad = cleanTheme({
    text: { 'home.title': 3, '<x>': 'a' }, color: { red: 'url(x)', nope: '#000000' },
    layout: { hand: 9999, order: ['hand'], title: 'x;}', image: 'https://evil.example/a.png', constructor: 1 },
  });
  assert.deepEqual(bad, { text: {}, color: {}, layout: {} });
  assert.deepEqual(cleanTheme(null), { text: {}, color: {}, layout: {} });
  for (const [k, [, v]] of Object.entries(LAYOUT)) assert.deepEqual(cleanTheme({ layout: { [k]: v } }).layout[k], v, k);
  for (const [k, [, v]] of Object.entries(COLORS)) assert.equal(cleanTheme({ color: { [k]: v } }).color[k], v, k);
});

test('프로필 거르기와 전적', () => {
  const a = 'v'.repeat(1024);
  assert.equal(cleanProfile({ avatar: a }).avatar, a);
  assert.equal(cleanProfile({ avatar: `${a}x` }).avatar, null);
  assert.deepEqual(cleanProfile({ stats: { g: -1, w: '3', net: -50 } }).stats, { ...EMPTY_STATS, net: -50 });
  let s = addGame(EMPTY_STATS, { outcome: 'win', money: 700, points: 7 });
  s = addGame(s, { outcome: 'win', money: 1400, points: 14 });
  s = addGame(s, { outcome: 'draw', money: 0, points: 0 });
  s = addGame(s, { outcome: 'lose', money: -900, points: 0 });
  assert.deepEqual(s, { g: 4, w: 2, d: 1, best: 14, net: 1200, run: 0, maxrun: 2 });
});

test('방에서 프로필을 바꾸면 모두에게 전달', () => {
  const r = new Room('ABCD');
  let seen;
  const { player } = r.join({ name: '가' }, () => {});
  r.join({ name: '나' }, (m) => { seen = m; });
  r.handle(player.token, { t: 'profile', name: '나', bio: '안녕', avatar: '1'.repeat(1024) });
  assert.equal(seen.room.players[0].name, '나2');
  assert.equal(seen.room.players[0].bio, '안녕');
  assert.equal(seen.room.players[0].token, undefined);
  r.close();
});
