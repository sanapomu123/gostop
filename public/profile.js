// 내 프로필: 이름·한마디·아바타·전적(서버의 계정에도 저장)과 32×32 도트 그림판
import { BOT_ART } from './bot-art.js';
import { t } from './theme.js';
import { cleanText, cleanProfile, cleanStats, AVATAR, EMPTY_STATS } from './shared/profile.js';
import { levelOf, gradeOf } from './shared/level.js';
import { GRADE_ART } from './grades.js';
import { SIZE, PALETTE, PRESETS, avatarURL, encode, decode } from './avatars.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const btn = (text, onclick, className = 'plain') => el('button', { type: 'button', textContent: text, onclick, className });
const MAX_DRAWINGS = 8;

export const me = { name: '', bio: '', avatar: PRESETS[0], drawings: [], online: { ...EMPTY_STATS }, no: 0 };
let hooks; // { saved, toast, openDialog, onChange, inGame, reset, account, money(), exp() }

export function loadProfile(h) {
  hooks = h;
  let raw = null;
  try { raw = JSON.parse(h.saved.get('profile')); } catch { /* 깨진 저장값은 무시 */ }
  const p = cleanProfile(raw);
  me.name = cleanText(raw?.name ?? h.saved.get('name'), 10);
  me.bio = p.bio;
  me.avatar = p.avatar ?? PRESETS[Math.floor(Math.random() * PRESETS.length)];
  me.drawings = Array.isArray(raw?.drawings) ? raw.drawings.filter((d) => typeof d === 'string' && AVATAR.test(d)).slice(0, MAX_DRAWINGS) : [];
  me.online = cleanStats(raw?.online);
  save(false);
}
export function save(tell = true) {
  hooks.saved.set('profile', JSON.stringify(me));
  hooks.onChange(tell);
}
/** 방에 들어갈 때 함께 보내는 정보 */
export const card = () => ({ name: me.name, bio: me.bio, avatar: me.avatar, stats: me.online });

/** 서버에 있는 내 번호와 전적을 받는다. 친구와 친 전적은 서버 것이 맞다. */
export function synced({ no, name, bio, avatar, stats }, server) {
  me.no = no;
  if (server) { me.name = name; me.bio = bio; me.avatar = avatar ?? me.avatar; me.online = cleanStats(stats); }
  save(false);
}

export function avatarImg(code, cls = 'avatar') {
  const i = el('img', { className: cls, src: BOT_ART[code] ?? avatarURL(code ?? PRESETS[7]), alt: '' });
  i.draggable = false;
  return i;
}

const num = (n) => n.toLocaleString('ko-KR');
/** 레벨에 맞는 등급 그림 */
export function gradeIcon(lv) {
  const e = el('span', { className: 'grade' });
  e.innerHTML = GRADE_ART[gradeOf(lv).key];
  return e;
}
/** 등급 그림, 레벨, 경험치 막대. gain 은 방금 끝난 판에서 얻은 경험치 */
export function levelBox(exp, gain) {
  const { lv, have, next } = levelOf(exp), up = gain && levelOf(exp - gain).lv < lv;
  const fill = el('i');
  fill.style.width = `${have / next * 100}%`;
  return el('div', { className: 'level' }, gradeIcon(lv), el('div', {},
    el('p', {}, el('b', { textContent: gain ? t('level.n', { n: lv }) : t('level.grade', { n: lv, g: t(`level.${gradeOf(lv).key}`) }) }), ...(up ? [el('strong', { textContent: t('level.up') })] : []),
      el('small', { textContent: gain ? t('level.gain', { n: gain }) : t('level.exp', { a: num(have), b: num(next) }) })),
    el('div', { className: 'exp' }, fill)));
}
/** 전적(s)과 보유 냥(money, 알 때만) */
function statsTable(s, money) {
  const rows = [
    ['profile.games', (s) => t('profile.record', { w: num(s.w), l: num(s.g - s.w - s.d), d: num(s.d) })],
    ['profile.rate', (s) => (s.g ? `${Math.round(s.w / s.g * 100)}%` : '–')],
    ['profile.best', (s) => t('game.points', { n: num(s.best) })],
    ['profile.run', (s) => num(s.maxrun)],
    ['profile.net', (s) => t('game.money', { n: `${s.net > 0 ? '+' : s.net < 0 ? '−' : ''}${num(Math.abs(s.net))}` })],
  ];
  const body = el('tbody'), row = (k, v) => body.append(el('tr', {}, el('td', { textContent: t(k) }), el('td', { className: 'num', textContent: v })));
  for (const [k, f] of rows) {
    if (k === 'profile.net' && money !== undefined) row('profile.have', t('game.money', { n: num(money) }));
    row(k, f(s));
  }
  return el('table', {}, body);
}

/** 글자 앞의 빈 틈만큼 당겨, 크기가 다른 두 줄도 획이 같은 자리에서 시작하게 한다 */
const pen = document.createElement('canvas').getContext('2d');
function flushLeft(e) {
  const c = getComputedStyle(e);
  pen.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
  e.style.marginLeft = `${pen.measureText(e.textContent[0] ?? '').actualBoundingBoxLeft}px`;
}
/** 다른 사람의 프로필 보기 */
export function showCard(p, action) {
  const d = $('profile');
  const kids = [
    el('div', { className: 'p-head' }, avatarImg(p.avatar, 'avatar big-avatar'), el('div', {}, el('div', { className: 'who-row' }, el('h2', { textContent: p.name }), ...(p.no ? [el('small', { className: 'no', textContent: t('user.no', { n: p.no }) })] : [])), el('p', { textContent: p.bot ? t('profile.bot') : p.bio || '' }))),
  ];
  if (!p.bot && p.exp !== undefined) kids.push(levelBox(p.exp));
  if (!p.bot) kids.push(statsTable(p.stats, p.total));
  d.replaceChildren(...kids, el('div', { className: 'row' }, ...(action ? [action] : []), btn(t('profile.close'), () => d.close(), 'second')));
  if (p.bot) d.querySelectorAll('.p-head h2,.p-head p').forEach(flushLeft);
  d.scrollTop = 0;
  if (!d.open) hooks.openDialog(d);
}

/** 먼저 보기만 하고, '수정하기'를 눌러야 고칠 수 있다. 게임 중에는 고칠 수 없다. */
export function openProfile(edit = false) {
  if (hooks.inGame() || !edit) {
    const name = me.name || t('game.guest'), total = hooks.money(), exp = hooks.exp();
    if (hooks.inGame()) showCard({ name, no: me.no, avatar: me.avatar, stats: me.online, total, exp });
    else showCard({ name, no: me.no, bio: me.bio, avatar: me.avatar, stats: me.online, total, exp }, btn(t('profile.modify'), () => openProfile(true)));
    return;
  }
  const d = $('profile');
  const name = el('input', { id: 'p-name', maxLength: 10, value: me.name, autocomplete: 'nickname' });
  const bio = el('input', { id: 'p-bio', maxLength: 30, value: me.bio, placeholder: t('profile.bio.hint') });
  name.onchange = () => { me.name = cleanText(name.value, 10); save(); };
  bio.onchange = () => { me.bio = cleanText(bio.value, 30); save(); };
  const choose = (code) => { me.avatar = code; save(); openProfile(true); };
  const pickRow = (codes) => el('div', { className: 'p-grid' }, ...codes.map((code, i) => {
    const b = btn('', () => choose(code), 'p-pick');
    b.append(avatarImg(code));
    b.setAttribute('aria-label', `${t('profile.avatar')} ${i + 1}`);
    b.setAttribute('aria-pressed', code === me.avatar);
    return b;
  }));
  const label = (id, text) => el('label', { htmlFor: id, textContent: text });
  const mine = me.drawings.length ? [el('h3', { textContent: t('profile.mine') }), pickRow(me.drawings)] : [];
  if (me.drawings.includes(me.avatar)) {
    mine.push(el('div', { className: 'row' },
      btn(t('profile.edit'), () => openDraw(me.avatar, me.drawings.indexOf(me.avatar))),
      btn(t('profile.delete'), (e) => sure(e.target, 'profile.delete.sure', () => {
        me.drawings = me.drawings.filter((x) => x !== me.avatar);
        me.avatar = PRESETS[0];
        save(); openProfile(true);
      }))));
  }
  const top = d.scrollTop, account = hooks.account(), out = account.pop(); // 마지막은 로그아웃. 맨 아래에 따로 둔다
  d.replaceChildren(
    el('div', { className: 'p-head' }, avatarImg(me.avatar, 'avatar big-avatar'), el('div', {}, label('p-name', t('profile.name')), name)),
    label('p-bio', t('profile.bio')), bio,
    el('h3', { textContent: t('profile.presets') }), pickRow(PRESETS), ...mine,
    btn(t('profile.draw'), () => openDraw(), 'second wide'),
    el('h3', { textContent: t('profile.stats') }), statsTable(me.online),
    ...account,
    el('div', { className: 'row' },
      btn(t('profile.reset'), (e) => sure(e.target, 'profile.reset.sure', async () => { if (!await hooks.reset()) { hooks.toast(t('msg.noserver')); return; } me.online = { ...EMPTY_STATS }; save(); openProfile(true); })),
      btn(t('profile.done'), () => openProfile(), 'second')),
    ...(out ? [out] : []),
  );
  if (!d.open) hooks.openDialog(d);
  d.scrollTop = top;
}

/** 지우기 전에 같은 버튼을 한 번 더 누르게 한다 */
function sure(b, key, fn) {
  const old = b.textContent;
  b.textContent = t(key);
  b.onclick = fn;
  setTimeout(() => { if (b.isConnected && b.textContent === t(key)) { b.textContent = old; b.onclick = (e) => sure(e.target, key, fn); } }, 4000);
}

// ---------- 그림판 ----------
const ZOOM = 12;
function openDraw(start = null, slot = -1) {
  const d = $('draw');
  let px = start ? decode(start) : new Uint8Array(SIZE * SIZE);
  let color = 1, tool = 'pen', size = 1, mirror = false, grid = true;
  let past = [], future = [];
  let last = null;

  const cv = el('canvas', { width: SIZE * ZOOM, height: SIZE * ZOOM, id: 'd-canvas' });
  cv.setAttribute('role', 'img');
  cv.setAttribute('aria-label', t('draw.title'));
  const g = cv.getContext('2d');
  const small = el('canvas', { width: SIZE, height: SIZE, className: 'avatar' });
  const sg = small.getContext('2d');

  const paint = () => {
    sg.clearRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < px.length; i++) {
      const x = i % SIZE, y = Math.floor(i / SIZE);
      g.fillStyle = PALETTE[px[i]] ?? '#ffffff'; // 빈칸은 하얗게 보인다
      g.fillRect(x * ZOOM, y * ZOOM, ZOOM, ZOOM);
      if (px[i]) { sg.fillStyle = PALETTE[px[i]]; sg.fillRect(x, y, 1, 1); }
    }
    if (grid) {
      for (let i = 1; i < SIZE; i++) {
        g.fillStyle = i % 8 ? '#00000018' : '#00000050';
        g.fillRect(i * ZOOM, 0, 1, SIZE * ZOOM);
        g.fillRect(0, i * ZOOM, SIZE * ZOOM, 1);
      }
    }
    if (mirror) { g.fillStyle = '#c4212b'; g.fillRect(SIZE * ZOOM / 2 - 1, 0, 2, SIZE * ZOOM); }
  };
  const keep = () => { past = [...past.slice(-59), px.slice()]; future = []; sync(); };
  const dot = (x, y) => {
    const c = tool === 'erase' ? 0 : color;
    const from = Math.floor((size - 1) / 2);
    for (let a = 0; a < size; a++) for (let b = 0; b < size; b++) {
      const nx = x - from + a, ny = y - from + b;
      if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
      px[ny * SIZE + nx] = c;
      if (mirror) px[ny * SIZE + SIZE - 1 - nx] = c;
    }
  };
  const stroke = (a, b) => {
    const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y), 1);
    for (let i = 0; i <= n; i++) dot(Math.round(a.x + (b.x - a.x) * i / n), Math.round(a.y + (b.y - a.y) * i / n));
  };
  const fill = (x, y) => {
    const old = px[y * SIZE + x];
    if (old === color) return;
    const todo = [[x, y]];
    while (todo.length) {
      const [a, b] = todo.pop();
      if (a < 0 || b < 0 || a >= SIZE || b >= SIZE || px[b * SIZE + a] !== old) continue;
      px[b * SIZE + a] = color;
      todo.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]);
    }
  };
  const cell = (e) => {
    const r = cv.getBoundingClientRect();
    return { x: Math.floor((e.clientX - r.left) / r.width * SIZE), y: Math.floor((e.clientY - r.top) / r.height * SIZE) };
  };
  const inside = (p) => p.x >= 0 && p.y >= 0 && p.x < SIZE && p.y < SIZE;
  cv.onpointerdown = (e) => {
    if (e.button || last) return;
    const p = cell(e);
    if (!inside(p)) return;
    if (tool === 'drop') { if (px[p.y * SIZE + p.x]) color = px[p.y * SIZE + p.x]; tool = 'pen'; sync(); return; }
    keep();
    if (tool === 'fill') {
      fill(p.x, p.y);
      if (mirror) fill(SIZE - 1 - p.x, p.y);
    } else { cv.setPointerCapture(e.pointerId); last = { id: e.pointerId, ...p }; dot(p.x, p.y); }
    paint();
  };
  cv.onpointermove = (e) => {
    if (last?.id !== e.pointerId) return;
    for (const m of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = cell(m); stroke(last, p); Object.assign(last, p); }
    paint();
  };
  cv.onpointerup = cv.onpointercancel = (e) => { if (last?.id === e.pointerId) last = null; };

  const tools = el('div', { className: 'd-tools' });
  const colors = el('div', { className: 'd-colors' });
  const toggle = (text, on, fn) => { const b = btn(text, () => { fn(); sync(); paint(); }); b.setAttribute('aria-pressed', on); return b; };
  const step = (from, to) => { if (!from.length) return; to.push(px); px = from.pop(); };
  function sync() {
    const undo = btn(t('draw.undo'), () => { step(past, future); sync(); paint(); });
    const redo = btn(t('draw.redo'), () => { step(future, past); sync(); paint(); });
    undo.disabled = !past.length; redo.disabled = !future.length;
    tools.replaceChildren(
      ...['pen', 'erase', 'fill', 'drop'].map((k) => toggle(t(`draw.${k}`), tool === k, () => { tool = k; })),
      toggle(t('draw.size', { n: size }), size > 1, () => { size = size % 3 + 1; }),
      toggle(t('draw.mirror'), mirror, () => { mirror = !mirror; }),
      toggle(t('draw.grid'), grid, () => { grid = !grid; }),
      undo, redo,
      btn(t('draw.clear'), () => { keep(); px = new Uint8Array(SIZE * SIZE); sync(); paint(); }),
    );
    colors.replaceChildren(...PALETTE.slice(1).map((c, i) => {
      const b = btn('', () => { color = i + 1; if (tool === 'erase' || tool === 'drop') tool = 'pen'; sync(); }, 'd-color');
      b.style.background = c;
      b.setAttribute('aria-label', `${t('draw.color')} ${i + 1}`);
      b.setAttribute('aria-pressed', color === i + 1);
      return b;
    }));
  }
  // 손가락으로 도구를 누를 때 목록이 다시 그려져도 키보드 초점은 그대로 둔다
  const keepFocus = (wrap) => wrap.addEventListener('click', (e) => {
    const i = [...wrap.children].indexOf(e.target);
    queueMicrotask(() => wrap.children[i]?.focus({ preventScroll: true }));
  }, true);
  keepFocus(tools); keepFocus(colors);

  const base = el('select', { id: 'd-base' }, el('option', { value: '', textContent: t('draw.base') }), ...PRESETS.map((_, i) => el('option', { value: i, textContent: t(`avatar.${i + 1}`) })));
  base.setAttribute('aria-label', t('draw.base'));
  base.onchange = () => { if (base.value !== '') { keep(); px = decode(PRESETS[base.value]); base.value = ''; paint(); } };

  const finish = () => {
    if (!px.some(Boolean)) { hooks.toast(t('draw.empty')); return; }
    const code = encode(px);
    if (slot >= 0) me.drawings[slot] = code;
    else if (!me.drawings.includes(code)) {
      if (me.drawings.length >= MAX_DRAWINGS) { hooks.toast(t('draw.max', { n: MAX_DRAWINGS })); return; }
      me.drawings.push(code);
    }
    me.avatar = code;
    save();
    d.close();
    openProfile(true);
  };
  const cancel = btn(t('draw.cancel'), () => {
    if (past.length) sure(cancel, 'draw.cancel.sure', () => d.close()); else d.close();
  });
  d.oncancel = (e) => { if (past.length) { e.preventDefault(); cancel.click(); } };
  d.replaceChildren(
    el('div', { className: 'p-head' }, small, el('h2', { textContent: t('draw.title') })),
    cv, tools, colors, base,
    el('div', { className: 'row' }, cancel, btn(t('draw.save'), finish, 'second')),
  );
  sync(); paint();
  hooks.openDialog(d);
}
