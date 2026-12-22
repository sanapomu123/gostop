// 상점(룰렛·기프티콘), 랭킹, 친구, 계정. 냥은 서버가 관리하고 연습판에서는 브라우저가 관리한다.
import { t } from './theme.js';
import { Accounts, KEY, newKey, WHEEL, SPIN_BELOW } from './shared/accounts.js';
import { avatarImg } from './profile.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const btn = (text, onclick, className = 'plain') => el('button', { type: 'button', textContent: text, onclick, className });
const nyang = (n) => t('game.money', { n: n.toLocaleString('ko-KR') });

let hooks; // { saved, toast, openDialog, hasServer, card, askPass, enter(code, watch) }
let key = '';
let info = null; // 마지막으로 받은 내 계정
let bank = null; // 연습판의 계정 장부

export const myKey = () => key;
export const bankAccount = () => bank?.open(key);
export const keepBank = () => { if (bank) { hooks.saved.set('bank', JSON.stringify([...bank.byCode.values()])); refresh(); } };

export function loadHub(h) {
  hooks = h;
  key = h.saved.get('key') ?? '';
  if (!KEY.test(key)) { key = newKey(); h.saved.set('key', key); }
  if (!h.hasServer) {
    let list = [];
    try { list = JSON.parse(h.saved.get('bank')) ?? []; } catch { /* 깨진 저장값은 무시 */ }
    bank = new Accounts(Array.isArray(list) ? list : [], { save: () => queueMicrotask(keepBank) });
  }
  moved = !!h.saved.get('moved');
  refresh();
  if (h.hasServer) setInterval(() => { if (!document.hidden) refresh(); }, 20000);
  $('shop-spin').onclick = spin;
  $('friend-form').onsubmit = (e) => { e.preventDefault(); act('ask', $('friend-code').value); };
  $('key-copy').onclick = async () => {
    try { await navigator.clipboard.writeText(key); hooks.toast(t('friend.keycopied')); } catch { $('key-show').textContent = key; }
  };
  $('key-form').onsubmit = async (e) => {
    e.preventDefault();
    const k = $('key-in').value.trim().toLowerCase();
    if ((await call({ op: 'check' }, k)).error) { hooks.toast(t('msg.nokey')); return; }
    hooks.saved.set('key', k);
    hooks.saved.set('moved', '1');
    location.reload();
  };
}

let moved = false; // 방금 이어하기로 들어왔다
async function call(m, k = key) {
  if (bank) return structuredClone(bank.run(bank.open(k), m));
  try {
    const r = await fetch('api', { method: 'POST', body: JSON.stringify({ ...m, key: k, pass: hooks.saved.get('pass') || '' }) });
    return r.ok ? await r.json() : { error: 'noserver' };
  } catch { return { error: 'noserver' }; }
}

/** 실패하면 안내하고 null. 입장 비밀번호가 필요하면 묻고 다시 한다. */
async function ask(m, again) {
  const r = await call(m);
  if (!r.error) return r;
  if (r.error === 'pass') hooks.askPass(again); else hooks.toast(t(`msg.${r.error}`));
  return null;
}

function paint() {
  document.querySelectorAll('[data-money]').forEach((e) => { e.textContent = info ? nyang(info.money) : ''; });
  $('asks-n').textContent = info?.asks.length || '';
  if ($('shop').open) paintShop();
  if ($('friends').open) paintFriends();
}
export async function refresh() {
  const { name, avatar } = moved ? {} : hooks.card();
  const r = await call({ op: 'me', name, avatar });
  if (r.error) return;
  if (moved) { moved = false; hooks.saved.del('moved'); if (r.name) hooks.adopt(r); }
  info = r;
  paint();
}

const OPEN = { shop: openShop, rank: openRank, friends: openFriends };
export const openHub = (what) => OPEN[what]();
async function load(what) {
  const { name, avatar } = hooks.card();
  const r = await ask({ op: 'me', name, avatar }, () => openHub(what));
  if (!r) return false;
  info = r;
  if (!$(what).open) hooks.openDialog($(what));
  paint();
  return true;
}

// ---------- 상점 ----------
let turned = 0, spinning = false;
const COLOR = ['#5b5a4d', '#2f6f9f', '#d99a1c', '#c4212b'];
function openShop() {
  let at = 0;
  $('wheel').style.background = `conic-gradient(${WHEEL.map((w, i) => `${COLOR[i]} ${at * 3.6}deg ${(at += w.pct) * 3.6}deg`).join(',')})`;
  $('odds').replaceChildren(...WHEEL.map((w, i) => {
    const dot = el('i'); dot.style.background = COLOR[i];
    return el('li', {}, dot, el('span', { textContent: w.prize ? nyang(w.prize) : t('shop.miss') }), el('b', { textContent: `${w.pct}%` }));
  }));
  $('spin-out').textContent = '';
  return load('shop');
}
function paintShop() {
  const rich = info.money >= SPIN_BELOW;
  $('shop-spin').disabled = spinning || rich;
  if (!spinning) $('spin-help').textContent = t(rich ? 'shop.rich' : 'shop.can', { n: nyang(SPIN_BELOW) });
}
async function spin() {
  if (spinning) return;
  spinning = true;
  paintShop();
  $('spin-out').textContent = '';
  const r = await ask({ op: 'spin' }, () => openHub('shop'));
  if (r) {
    const from = WHEEL.slice(0, r.index).reduce((s, w) => s + w.pct, 0);
    const aim = (from + WHEEL[r.index].pct * (0.15 + Math.random() * 0.7)) * 3.6;
    const to = turned - (turned % 360) + 360 * 5 + (360 - aim);
    const quick = matchMedia('(prefers-reduced-motion: reduce)').matches;
    await $('wheel').animate([{ rotate: `${turned}deg` }, { rotate: `${to}deg` }], { duration: quick ? 1 : 3200, easing: 'cubic-bezier(.12,.75,.2,1)', fill: 'forwards' }).finished;
    turned = to;
    info.money = r.money;
    $('spin-out').textContent = r.prize ? t('shop.won', { n: nyang(r.prize) }) : t('shop.lost');
  }
  spinning = false;
  paint();
}

// ---------- 랭킹 ----------
async function openRank() {
  if (!await load('rank')) return;
  const r = await ask({ op: 'rank' }, () => openHub('rank'));
  if (!r) return;
  $('rank-mine').textContent = r.mine ? t('rank.mine', { n: r.mine, all: r.count, money: nyang(info.money) }) : t('rank.noname');
  $('rank-list').replaceChildren(...r.top.map((p) => el('li', { className: p.me ? 'me-row' : '' },
    el('b', { className: 'place', textContent: p.place }), avatarImg(p.avatar), el('span', { textContent: p.name }), el('b', { textContent: nyang(p.money) }))));
}

// ---------- 친구 ----------
function openFriends() { $('key-show').textContent = ''; return load('friends'); }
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
    el('div', {}, el('b', { textContent: p.name || t('friend.noname') }), el('small', { textContent: note })), ...buttons);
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
