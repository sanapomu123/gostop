// 상점(냥 획득하기·기프티콘), 랭킹, 친구, 계정. 냥은 서버가 관리하고 연습판에서는 브라우저가 관리한다.
import { t } from './theme.js';
import { Accounts, KEY, newKey, DRAW_BELOW, MATCH, DAY } from './shared/accounts.js';
import { createGifts } from './gifts.js';
import { CARDS } from './shared/engine.js';
import { avatarImg, gradeIcon } from './profile.js';
import { EXP, gradeOf, levelOf } from './shared/level.js';
import { backSVG, cardFace, cardName } from './cards.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const btn = (text, onclick, className = 'plain') => el('button', { type: 'button', textContent: text, onclick, className });
const nyang = (n) => t('game.money', { n: n.toLocaleString('ko-KR') });
const man = (n) => (n % 10000 ? nyang(n) : t('game.man', { n: n / 10000 })); // 20000 → 2만 냥

let hooks; // { saved, toast, openDialog, hasServer, card, askPass, enter(code, watch) }
let key = '';
let info = null; // 마지막으로 받은 내 계정
let bank = null; // 연습판의 계정 장부
let gifts; // 기프티콘 진열대 화면

export const myKey = () => key;
export const resetStats = () => call({ op: 'reset' }).then((r) => !r.error);
export const bankAccount = () => bank?.open(key);
export const keepBank = () => { if (bank) { hooks.saved.set('bank', JSON.stringify([...bank.byCode.values()])); refresh(); } };

export async function loadHub(h) {
  hooks = h;
  key = h.saved.get('key') ?? '';
  if (!KEY.test(key)) { key = newKey(); h.saved.set('key', key); }
  if (!h.hasServer) {
    let list = [];
    try { list = JSON.parse(h.saved.get('bank')) ?? []; } catch { /* 깨진 저장값은 무시 */ }
    bank = new Accounts(Array.isArray(list) ? list : [], { save: () => queueMicrotask(keepBank) });
  }
  refresh();
  if (h.hasServer) setInterval(() => { if (!document.hidden) refresh(); }, 20000);
  $('match-go').onclick = startMatch;
  $('day-go').onclick = attend;
  setInterval(() => { if ($('shop').open && info) paintDay(); }, 1000);
  $('match-intro').firstElementChild.innerHTML = [0, 1].map((id) => `<span>${cardFace(id)}</span>`).join('');
  for (const b of $('shop').querySelectorAll('[data-tab]')) b.onclick = () => showTab(b.dataset.tab);
  gifts = createGifts({ ask: bank ? null : ask, again: () => openShop(tab), nyang, money: (n) => { if (n !== undefined) { info.money = n; paint(); } return info?.money ?? 0; }, toast: h.toast, openDialog: h.openDialog, password: h.password });
  $('friend-form').onsubmit = (e) => { e.preventDefault(); act('ask', $('friend-code').value); };
}

async function call(m, pw) {
  if (bank) return structuredClone(bank.run(bank.open(key), m));
  try {
    const r = await fetch('api', { method: 'POST', headers: pw ? { 'x-password': encodeURIComponent(pw) } : {}, body: JSON.stringify({ ...m, key, pass: hooks.saved.get('pass') || '' }) });
    return r.ok ? await r.json() : { error: 'noserver' };
  } catch { return { error: 'noserver' }; }
}

/** 실패하면 안내하고 null. 입장 비밀번호가 필요하면 묻고 다시 한다. */
async function ask(m, again, pw) {
  const r = await call(m, pw);
  if (!r.error) return r;
  if (r.error === 'pass') hooks.askPass(again); else if (r.error === 'login') hooks.signedOut(true); else hooks.toast(t(`msg.${r.error}`));
  return null;
}

function paint() {
  document.querySelectorAll('[data-money]').forEach((e) => { e.textContent = info ? nyang(info.money) : ''; });
  document.querySelectorAll('.coin').forEach((e) => { // 연습 냥은 보여주지 않는다
    e.hidden = !info;
    e.lastElementChild.textContent = info ? t('game.have', { n: nyang(info.money) }) : '';
  });
  paintLevel();
  $('asks-n').textContent = info?.asks.length || '';
  if ($('shop').open) paintShop();
  if ($('friends').open) paintFriends();
}
/** 첫 화면 왼쪽 위의 내 등급 그림. 테두리는 다음 레벨까지 찬 만큼 */
function paintLevel() {
  const b = $('my-level');
  b.hidden = !info;
  if (!info) return;
  const { lv, have, next } = levelOf(info.exp);
  b.replaceChildren(gradeIcon(lv));
  b.style.setProperty('--full', have / next);
  b.ariaLabel = `${t('level.grade', { n: lv, g: t(`level.${gradeOf(lv).key}`) })}, ${t('level.exp', { a: have, b: next })}`;
}
export async function refresh() {
  const r = await call({ op: 'me' });
  if (r.error === 'login') { info = null; paint(); hooks.signedOut(false); }
  if (!r.error) got(r);
}
let dayEnd = 0; // 다시 출석할 수 있는 때. 남은 시간은 서버가 재어 보낸다
function got(r) { info = r; dayEnd = Date.now() + r.wait; hooks.synced(r, !bank); paint(); }

/** 판이 끝나 바뀐 내 냥을 바로 보여준다 */
export const myMoney = () => info?.money;
export const myExp = () => info?.exp;
export function setMoney(n, exp = info?.exp) { if (info && !bank) { info.money = n; info.exp = exp; paint(); } }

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

const OPEN = { shop: () => openShop(), match: () => openMatch(), rank: openRank, friends: openFriends };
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
const LOOK = 600; // 틀린 두 장을 보여 주는 시간
const game = { now: null, over: false, busy: false, end: 0, timer: 0 }; // 화면에 깔린 짝 맞추기 판
let tab = 'gifts';
async function openShop(to) {
  if (!await load('shop')) return;
  showTab(to ?? 'gifts');
}
const openMatch = () => openShop('match');
function showTab(to) {
  tab = to;
  for (const b of $('shop').querySelectorAll('[data-tab]')) { b.classList.toggle('on', b.dataset.tab === to); b.setAttribute('aria-pressed', b.dataset.tab === to); }
  for (const x of ['gifts', 'mine', 'match']) $(`tab-${x}`).hidden = x !== to;
  if (to === 'match') resumeMatch(); else gifts.open();
}
/** 출석체크 */
async function attend() {
  $('day-go').disabled = true;
  const r = await ask({ op: 'day' }, openMatch);
  if (!r) { paintDay(); return; }
  got(r);
  hooks.toast(r.paid ? t('day.paid', { n: man(DAY.money), e: EXP.day }) : t('day.early', { h: DAY.ms / 3600000 }));
}
function paintDay() {
  const s = Math.ceil((dayEnd - Date.now()) / 1000), two = (n) => String(Math.floor(n)).padStart(2, '0');
  $('day-go').disabled = s > 0;
  $('day-go').textContent = s > 0 ? t('day.wait', { t: `${two(s / 3600)}:${two(s / 60 % 60)}:${two(s % 60)}` }) : t('day.go', { n: man(DAY.money) });
}
async function resumeMatch() {
  if (game.busy) return;
  const r = await ask({ op: 'match' }, openMatch);
  if (r && !game.busy) lay(r);
}
async function startMatch() {
  if (game.busy) return;
  game.busy = true;
  const r = await ask({ op: 'match', start: true }, openMatch, hooks.password());
  game.busy = false;
  if (r) lay(r);
}

/** 판을 깐다. 하던 판이면 뒤집힌 패까지 그대로 보여 준다. */
function lay(r) {
  Object.assign(game, { now: r.game, over: false });
  clearInterval(game.timer);
  if (r.game) {
    game.end = performance.now() + r.game.ms;
    game.timer = setInterval(tick, 200);
    $('match').replaceChildren(...Array.from({ length: MATCH.pairs * 2 }, (_, i) => {
      const b = btn('', () => flip(i), 'pick-card');
      const back = el('span', { className: 'back' }); back.innerHTML = backSVG;
      b.append(back, el('span', { className: 'front' }));
      return b;
    }));
    for (let i = 0; i < MATCH.pairs * 2; i++) turn(i);
    for (const [i, card] of r.game.open) { turn(i, card); if (i !== r.game.up) spot(i).classList.add('won'); }
  }
  info.money = r.money;
  paint();
  if (r.game) $('match-felt').scrollIntoView({ block: 'center' }); // 작은 화면에서도 패가 한눈에 들어오게
}
/** 남은 시간을 보여 주고, 다 되면 판을 끝낸다. 시간은 서버도 따로 잰다. */
function tick() {
  const ms = game.over ? 0 : Math.max(0, game.end - performance.now()), s = Math.ceil(ms / 1000);
  if (!game.over) {
    $('match-time').textContent = s;
    $('match-bar').classList.toggle('hurry', s <= 10);
    $('match-bar').style.setProperty('--left', ms / MATCH.ms);
  }
  if (ms || game.busy) return;
  clearInterval(game.timer);
  if (!game.over) { game.over = true; paint(); }
}
const spot = (i) => $('match').children[i];
function turn(i, card) {
  const b = spot(i), up = card !== undefined;
  if (up) { b.lastChild.innerHTML = cardFace(card); b.lastChild.append(el('b', { textContent: CARDS[card].m })); }
  b.classList.toggle('open', up);
  b.setAttribute('aria-label', up ? t('shop.open', { n: i + 1, card: cardName(card) }) : t('shop.card', { n: i + 1 }));
}
function paintShop() {
  const g = game.now, rich = info.money >= DRAW_BELOW && !hooks.password(), idle = !g || game.over;
  $('match-felt').hidden = !g;
  $('match-intro').hidden = !!g;
  $('match-box').classList.toggle('earn', !g);
  $('day').hidden = !!g; // 짝을 맞추는 동안에는 판만 보인다
  $('day-help').textContent = t('day.help', { h: DAY.ms / 3600000, n: man(DAY.money) });
  paintDay();
  $('match-brief').textContent = t('shop.brief', { s: MATCH.ms / 1000, n: man(MATCH.pairs * MATCH.pay + MATCH.bonus) });
  $('match-help').hidden = !(idle && rich);
  $('match-help').textContent = t('shop.rich', { n: nyang(DRAW_BELOW) });
  $('match-go').hidden = !idle || (!!g && rich);
  $('match-go').disabled = rich;
  $('match-go').textContent = t(g ? 'shop.retry' : 'shop.start');
  $('match-out').hidden = !g || !game.over;
  $('match').classList.toggle('done', game.over);
  if (!g) return;
  tick();
  $('match-left').textContent = t('shop.left', { n: g.left });
  $('match-pairs').textContent = t('shop.pairs', { n: g.pairs, all: MATCH.pairs });
  $('match-won').textContent = nyang(g.won);
  const [title, sum, note] = $('match-out').children;
  title.textContent = t(g.pairs === MATCH.pairs ? 'shop.clear' : g.left ? 'shop.timeup' : 'shop.done');
  sum.textContent = `+${nyang(g.won)}`;
  note.textContent = t('shop.got', { n: g.pairs });
}
async function flip(i) {
  if (game.busy || game.over || spot(i).classList.contains('open')) return;
  game.busy = true;
  const first = game.now.up;
  const r = await call({ op: 'flip', i });
  if (r.error) { // 다른 기기에서 뒤집었으면 판을 다시 맞추고, 시간이 다 됐으면 끝낸다
    game.busy = false;
    if (r.error === 'bad') resumeMatch(); else if (r.error === 'nomatch') { game.over = true; paint(); } else hooks.toast(t(`msg.${r.error}`));
    return;
  }
  turn(i, r.card);
  if (r.hit) for (const x of [first, i]) spot(x)?.classList.add('won');
  game.now = r.game;
  info.money = r.money;
  paint();
  if (r.hit === false) {
    await new Promise((done) => setTimeout(done, LOOK));
    for (const x of [first, i]) if (x !== null) turn(x);
  }
  game.over = !!r.over;
  game.busy = false;
  paint();
}

// ---------- 랭킹 ----------
async function openRank() {
  if (!await load('rank')) return;
  const r = await ask({ op: 'rank' }, () => openHub('rank'));
  if (!r) return;
  $('rank-mine').textContent = r.mine ? t('rank.mine', { n: r.mine, all: r.count, lv: levelOf(info.exp).lv }) : t('rank.noname');
  $('rank-list').replaceChildren(...r.top.map((p) => el('li', { className: p.me ? 'me-row' : '' },
    el('b', { className: 'place', textContent: p.place }), avatarImg(p.avatar), el('div', {}, el('span', { textContent: p.name }), el('small', { textContent: t('user.no', { n: p.no }) })), gradeIcon(levelOf(p.exp).lv), el('b', { className: 'lv', textContent: t('level.n', { n: levelOf(p.exp).lv }) }))));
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
  const [before, after] = t('user.no', { n: '\n' }).split('\n'); // 번호만 따로 돋보이게
  $('my-code').replaceChildren(before, el('mark', { textContent: info.no }), after ?? '');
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
    return person(p, state, ...go, cut);
  }), ...(list.length ? [] : [el('li', { className: 'none', textContent: t('friend.none') })]));
}
