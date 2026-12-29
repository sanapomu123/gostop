// 상점(냥 획득하기·기프티콘), 랭킹, 친구, 계정. 냥은 서버가 관리하고 연습판에서는 브라우저가 관리한다.
import { t } from './theme.js';
import { Accounts, KEY, newKey, DRAW_BELOW } from './shared/accounts.js';
import { avatarImg } from './profile.js';
import { backSVG } from './cards.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const btn = (text, onclick, className = 'plain') => el('button', { type: 'button', textContent: text, onclick, className });
const nyang = (n) => t('game.money', { n: n.toLocaleString('ko-KR') });

let hooks; // { saved, toast, openDialog, hasServer, card, askPass, enter(code, watch) }
let key = '';
let info = null; // 마지막으로 받은 내 계정
let bank = null; // 연습판의 계정 장부

export const myKey = () => key;
export const resetStats = () => call({ op: 'reset' }).then((r) => !r.error);
export const bankAccount = () => bank?.open(key);
export const keepBank = () => { if (bank) { hooks.saved.set('bank', JSON.stringify([...bank.byCode.values()])); refresh(); } };

export async function loadHub(h) {
  hooks = h;
  key = h.saved.get('key') ?? '';
  if (!KEY.test(key)) { key = newKey(); h.saved.set('key', key); }
  if (!h.hasServer) {
    const { ODDS } = await import('./shared/odds.js');
    let list = [];
    try { list = JSON.parse(h.saved.get('bank')) ?? []; } catch { /* 깨진 저장값은 무시 */ }
    bank = new Accounts(Array.isArray(list) ? list : [], { odds: ODDS, save: () => queueMicrotask(keepBank) });
  }
  refresh();
  if (h.hasServer) setInterval(() => { if (!document.hidden) refresh(); }, 20000);
  $('draw-again').onclick = deal;
  $('friend-form').onsubmit = (e) => { e.preventDefault(); act('ask', $('friend-code').value); };
}

async function call(m) {
  if (bank) return structuredClone(bank.run(bank.open(key), m));
  try {
    const r = await fetch('api', { method: 'POST', body: JSON.stringify({ ...m, key, pass: hooks.saved.get('pass') || '' }) });
    return r.ok ? await r.json() : { error: 'noserver' };
  } catch { return { error: 'noserver' }; }
}

/** 실패하면 안내하고 null. 입장 비밀번호가 필요하면 묻고 다시 한다. */
async function ask(m, again) {
  const r = await call(m);
  if (!r.error) return r;
  if (r.error === 'pass') hooks.askPass(again); else if (r.error === 'login') hooks.signedOut(true); else hooks.toast(t(`msg.${r.error}`));
  return null;
}

function paint() {
  document.querySelectorAll('[data-money]').forEach((e) => { e.textContent = info ? nyang(info.money) : ''; });
  document.querySelectorAll('.coin').forEach((e) => {
    e.hidden = !info;
    e.lastElementChild.textContent = info ? t('game.have', { n: nyang(info.money) }) : '';
  });
  $('asks-n').textContent = info?.asks.length || '';
  if ($('shop').open) paintShop();
  if ($('friends').open) paintFriends();
}
export async function refresh() {
  const r = await call({ op: 'me' });
  if (r.error === 'login') { info = null; paint(); hooks.signedOut(false); }
  if (!r.error) got(r);
}
function got(r) { info = r; hooks.synced(r, !bank); paint(); }

/** 판이 끝나 바뀐 내 냥을 바로 보여준다 */
export function setMoney(n) { if (info && !bank) { info.money = n; paint(); } }

/** 이 기기에서 고친 프로필을 계정에 적는다 */
export async function push(card) {
  if (bank) return;
  const r = await call({ op: 'dress', ...card });
  if (r.error) return;
  got(r);
  if (r.taken) { hooks.toast(t('login.taken')); if ($('p-name')) $('p-name').value = r.name; }
}
/** 이름과 비밀번호로 들어온다. 성공하면 '', 아니면 이유 */
export async function login(card, pw, make) {
  const r = await call({ op: 'login', ...card, pw, make });
  if (r.error) return r.error;
  got(r);
  return '';
}
export async function logout() {
  const r = await call({ op: 'logout' });
  if (r.error && r.error !== 'login') { hooks.toast(t(`msg.${r.error}`)); return false; }
  hooks.saved.del('key');
  return true;
}
export const setPassword = (pw) => call({ op: 'password', pw }).then((r) => r.error ?? '');

const OPEN = { shop: openShop, rank: openRank, friends: openFriends };
export const openHub = (what) => OPEN[what]();
async function load(what) {
  const r = await ask({ op: 'me' }, () => openHub(what));
  if (!r) return false;
  got(r);
  if (!$(what).open) hooks.openDialog($(what));
  paint();
  return true;
}

// ---------- 상점 ----------
const PICKS = 8;
let drawing = false;
function openShop() { deal(); return load('shop'); }

/** 뒤집힌 패를 새로 깐다 */
function deal() {
  if (drawing) return;
  $('draw-out').textContent = '';
  $('draw-again').hidden = true;
  $('picks').replaceChildren(...Array.from({ length: PICKS }, (_, i) => {
    const b = btn('', () => draw(b), 'pick-card');
    b.setAttribute('aria-label', t('shop.card', { n: i + 1 }));
    const back = el('span', { className: 'back' }); back.innerHTML = backSVG;
    b.append(back, el('span', { className: 'front' }));
    return b;
  }));
  if (info) paintShop();
}
function paintShop() {
  const rich = info.money >= DRAW_BELOW;
  const done = !!$('picks').querySelector('.open');
  for (const b of $('picks').children) b.disabled = drawing || rich || done;
  $('draw-again').hidden = drawing || rich || !done;
  $('draw-help').textContent = t(rich ? 'shop.rich' : 'shop.can', { n: nyang(DRAW_BELOW) });
}
async function draw(b) {
  if (drawing) return;
  drawing = true;
  paintShop();
  const r = await ask({ op: 'draw' }, () => openHub('shop'));
  if (r) {
    const text = r.prize ? nyang(r.prize) : t('shop.miss');
    b.lastChild.textContent = text;
    b.classList.add('open', r.prize ? 'won' : 'lost');
    b.setAttribute('aria-label', text);
    await new Promise((done) => setTimeout(done, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600));
    info.money = r.money;
    $('draw-out').textContent = r.prize ? t('shop.won', { n: text }) : t('shop.lost');
  }
  drawing = false;
  paint();
}

// ---------- 랭킹 ----------
async function openRank() {
  if (!await load('rank')) return;
  const r = await ask({ op: 'rank' }, () => openHub('rank'));
  if (!r) return;
  $('rank-mine').textContent = r.mine ? t('rank.mine', { n: r.mine, all: r.count, money: nyang(info.money) }) : t('rank.noname');
  $('rank-list').replaceChildren(...r.top.map((p) => el('li', { className: p.me ? 'me-row' : '' },
    el('b', { className: 'place', textContent: p.place }), avatarImg(p.avatar), el('div', {}, el('span', { textContent: p.name }), el('small', { textContent: t('user.no', { n: p.no }) })), el('b', { textContent: nyang(p.money) }))));
}

// ---------- 친구 ----------
function openFriends() { return load('friends'); }
async function act(op, code) {
  const r = await ask({ op, code }, () => openHub('friends'));
  if (!r) return;
  if (op === 'ask') { $('friend-code').value = ''; hooks.toast(t(r.sent ? 'friend.sent' : 'friend.now')); }
  info = r;
  paint();
}
function paintFriends() {
  $('my-code').textContent = info.code;
  const person = (p, note, ...buttons) => el('li', {}, avatarImg(p.avatar),
    el('div', {}, el('b', { textContent: p.name || t('friend.noname') }), el('small', { textContent: `${t('user.no', { n: p.no })}${note ? ` · ${note}` : ''}` })), ...buttons);
  $('ask-list').replaceChildren(...info.asks.map((p) => person(p, t('friend.wants'),
    btn(t('friend.yes'), () => act('accept', p.code), 'second'), btn(t('friend.no'), () => act('drop', p.code)))));
  const order = (p) => (p.room ? 0 : p.online ? 1 : 2);
  const list = [...info.friends].sort((a, b) => order(a) - order(b));
  $('friend-list').replaceChildren(...list.map((p) => {
    const state = t(p.room ? (p.room.playing ? 'friend.playing' : 'friend.lobby') : p.online ? 'friend.online' : 'friend.offline');
    const go = p.room ? [btn(t(p.room.playing ? 'friend.watch' : 'friend.join'), () => { const { code, playing } = p.room; $('friends').close(); hooks.enter(code, playing); }, 'second')] : [];
    const cut = btn(t('friend.cut'), () => {
      if (cut.dataset.sure) { act('drop', p.code); return; }
      cut.dataset.sure = 1; cut.textContent = t('friend.cut.sure');
    }, 'link');
    return person(p, `${state} · ${nyang(p.money)}`, ...go, cut);
  }), ...(list.length ? [] : [el('li', { className: 'none', textContent: t('friend.none') })]));
}
