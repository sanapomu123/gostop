import { CARDS, GUKJIN, alarms, made, bakOf, score } from './shared/engine.js';
import { Room } from './shared/room.js';
import { SeotdaRoom } from './shared/seotda-room.js';
import { createCabo } from './cabo.js';
import { createSeotda, showdown, dealTime } from './seotda.js';
import { cardFace, backSVG, cardName } from './cards.js';
import { t, term, get, setTheme, collectText, applyTheme } from './theme.js';
import { openEditor } from './editor.js';
import { me, loadProfile, save, card, avatarImg, showCard, levelBox, openProfile, synced } from './profile.js';
import { BOT_AVATARS } from './avatars.js';
import { START_MONEY, DRAW_BELOW } from './shared/accounts.js';
import { loadHub, openHub, myKey, bankAccount, keepBank, resetStats, push, setMoney, myMoney, myExp, login, logout as signOff, setPassword, refresh as refreshHub } from './hub.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};
const button = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
const won = (n) => t('game.money', { n: `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toLocaleString('ko-KR')}` });
const have = (n) => t('game.money', { n: n.toLocaleString('ko-KR') });
const store = (s) => ({
  get(k) { try { return s().getItem(k); } catch { return null; } },
  set(k, v) { try { s().setItem(k, v); } catch { /* 저장 불가 환경 */ } },
  del(k) { try { s().removeItem(k); } catch { /* 저장 불가 환경 */ } },
});
const saved = store(() => localStorage);
const tab = store(() => sessionStorage);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const HAS_SERVER = !('practice' in document.documentElement.dataset); // <html data-practice> 면 혼자 연습만

let room = null; // 최근 방 정보
let link = null; // { send, close }
let view = null; // 지금 화면에 그려진 상태
let queue = [];
let running = false;
let epoch = 0;

// ---------- 연결 ----------
function online(first) {
  Object.assign(first, { pass: saved.get('pass') || '', key: myKey() });
  let ws, tries = 0, closed = false, joined = null;
  const my = {
    send: (o) => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); },
    close() { closed = true; ws?.close(); },
  };
  const open = () => {
    ws = new WebSocket(new URL('ws', location.href.split('#')[0]).href.replace(/^http/, 'ws'));
    ws.onopen = () => {
      my.send(joined ? { t: 'join', code: joined.code, token: joined.token, watch: joined.watch, key: first.key, pass: first.pass, ...card() } : first);
    };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t === 'joined') {
        if (tries) toast(t('msg.again'));
        tries = 0;
        joined = m;
        tab.set(`t:${m.code}`, m.watch ? 'watch' : m.token);
        if (!m.watch) saved.set(`t:${m.code}`, m.token);
        history.replaceState(null, '', `#${m.code}`);
        return;
      }
      if (m.t === 'error') { closed = true; ws.close(); if (link === my) { if (m.code === 'pass') askPass(() => online(first), first.code); else if (m.code === 'login') { goHome(); if (first.code) putCode(first.code); signedOut(true); } else { goHome(t(`msg.${m.code}`)); if (first.code) putCode(first.code); } } return; }
      if (link === my) receive(m);
    };
    ws.onclose = () => {
      if (closed || link !== my) return;
      if (!joined && tries >= 2) { goHome(t('msg.noserver')); return; }
      toast(t('msg.retry'), true);
      setTimeout(() => { if (!closed && link === my) open(); }, Math.min(8000, 500 * 2 ** tries++));
    };
  };
  link = my;
  open();
}

/** 입장 비밀번호를 묻고, 하려던 입장을 이어서 한다 */
let waiting = null;
function askPass(next, code) {
  goHome(saved.get('pass') ? t('pass.wrong') : '');
  saved.del('pass');
  if (code) putCode(code);
  waiting = next;
  $('pass-pw').value = '';
  openDialog($('pass'));
}
$('pass-form').onsubmit = (e) => {
  e.preventDefault();
  saved.set('pass', $('pass-pw').value.trim());
  $('pass').close();
  refreshHub();
  waiting();
};

/** 혼자 연습. 꾸미기 미리보기(count 가 아닐 때)는 냥을 쓰지 않는다. */
function solo(n, count = true, Kind = Room, setup = null) {
  const r = new Kind('', { local: true, onPaid: keepBank, seon: count });
  const acct = count && bankAccount() ? bankAccount() : { money: START_MONEY, play: true };
  const { player } = r.join({ ...card(), name: myName() || t('game.guest') }, (m) => receive(structuredClone(m)), acct);
  link = { send: (o) => r.handle(player.token, o), close: () => r.close() };
  for (let i = 1; i < n; i++) link.send({ t: 'addBot' });
  if (setup) link.send(setup);
  link.send({ t: 'start' });
  if (!room.round) goHome(t('msg.poor', { name: myName() || t('game.guest'), n: have(room.need) }));
}

const BOTS = { '봇 순이': 'game.bot1', '봇 돌이': 'game.bot2', '봇 영감': 'game.bot3', '봇 카푹': 'game.bot4' };
function nameBots() { for (const p of room.players) if (p.bot) { p.id ??= p.name; p.name = t(BOTS[p.id]); p.avatar = BOT_AVATARS[p.id]; } }

const isCabo = () => room?.game === 'cabo';
const isSeotda = () => room?.game === 'seotda';
const watching = () => !!room && room.you < 0;
function receive(m) {
  if (m.t === 'chat') { bubble(m.seat, m.text); return; }
  if (m.t === 'kicked') { goHome(t('msg.kicked')); return; }
  if (m.t === 'gone') { goHome(t('msg.gone')); return; }
  if (m.t === 'poor') { toast(t('msg.poor', { name: m.name, n: have(m.need) })); return; }
  if (m.t === 'replaced') { goHome(t('msg.replaced')); return; }
  if (m.t !== 'state') return;
  room = m.room;
  ended = m.frames.at(-1)?.state.phase === 'over';
  if (leaving && ended) depart();
  else if (leaving && room.you >= 0 && !room.players[room.you].leaving) link.send({ t: 'book', on: true }); // 연결이 끊겼다 이어지면 예약을 다시 알린다
  if (!room.local && room.you >= 0) me.online = room.players[room.you].stats; // 전적은 서버가 센다
  nameBots();
  paintKind();
  document.body.classList.toggle('watching', watching());
  if (!m.frames.length) { epoch++; queue = []; running = false; view = null; if (leaving) leave(); else showLobby(); return; }
  show(isCabo() ? 'cabo' : isSeotda() ? 'seotda' : 'table');
  if (!running && !view && !isCabo() && room.round === 1 && !document.hidden && !document.body.classList.contains('editing') && opens(m.frames[0])) { welcome(m.frames); return; }
  queue.push(...m.frames);
  if (isSeotda() && m.frames.some((f) => f.ev?.type === 'open' || f.ev?.type === 'show')) $('seotda').classList.add('showing'); // 패가 다 공개될 때까지 바뀐 보유 냥을 가린다
  // 창이 가려져 밀렸으면 최신 상태로 건너뛴다
  if (document.hidden || queue.length > 40) queue = queue.slice(-1);
  if (!running) run(epoch);
}

/** 첫 판이 막 시작된 장면인가: 패를 나누거나(섯다), 아직 아무도 고르지 않은 선 정하기(고스톱) */
const opens = ({ ev, state }) => ev?.type === 'deal' || (state.phase === 'seon' && state.by.every((x) => x === -1));
/** 방에 처음 들어갈 때 함께 칠 사람이 한 명씩 들어온다. 그동안 온 장면은 모아 두었다가 이어서 보여 준다 */
const JOIN = { first: 400, step: 430, rest: 750 };
async function welcome(frames) {
  const e = epoch, n = room.players.length, base = Math.max(0, room.you);
  running = true;
  queue.push(...frames);
  $('arrive-who').replaceChildren(...room.players.map((_, k) => {
    const p = room.players[(base + k) % n], box = el('div');
    box.style.setProperty('--at', `${JOIN.first + JOIN.step * k}ms`);
    box.append(avatarImg(p.avatar), el('b', '', p.name));
    return box;
  }));
  $('arrive').classList.remove('bye');
  $('arrive').hidden = false;
  for (let k = 0; k <= n; k++) {
    $('arrive-n').textContent = t('sd.enter.n', { a: k, n });
    await new Promise((r) => setTimeout(r, k === n ? JOIN.rest : k ? JOIN.step : JOIN.first));
    if (e !== epoch) return;
  }
  $('arrive').classList.add('bye');
  setTimeout(() => { if (e === epoch) $('arrive').hidden = true; }, 400);
  run(e);
}

const WAIT = { pick: 700, seon: 2600, deal: 700, special: 600, bomb: 700, shake: 2200, go: 800, win: 1400, nagari: 1000, bonus: 600, take: 420, steal: 650 };
const SEOTDA_WAIT = { again: 2200, win: 900 };
const CABO_WAIT = { cabo: 1300, fail: 2400, reveal: 3000, trade: 1100, deal: 500 };
async function run(e) {
  running = true;
  while (queue.length && e === epoch) {
    const f = queue.shift();
    render(f);
    if (f.ev) {
      const plan = isSeotda() && ['open', 'show'].includes(f.ev.type) ? showdown(f.state) : null;
      if (plan) { // 한 명씩 패를 쪼는 소리
        for (const at of new Set(plan.rows.map((x) => x.at + x.ms * (x.die || plan.fold ? 0.5 : 0.76)))) setTimeout(() => { if (e === epoch) sound('flip'); }, at);
        for (const x of plan.rows) if (!x.die && !plan.fold) for (const k of [0, 0.36]) setTimeout(() => { if (e === epoch) sound('beat'); }, x.at + x.ms * k); // 쪼는 동안 두근두근
        if (plan.gwang) setTimeout(() => { if (e === epoch) sound('gwang'); }, plan.end - 300);
      } else sound(f.ev.type);
      await new Promise((r) => setTimeout(r, plan?.wait ?? (isSeotda() && ['deal', 'second'].includes(f.ev.type) ? dealTime(f.ev, f.state) : undefined) ?? (isCabo() ? CABO_WAIT : isSeotda() ? SEOTDA_WAIT : WAIT)[f.ev.type] ?? (isCabo() || isSeotda() ? 650 : 480)));
    }
  }
  if (e === epoch) running = false;
}

// ---------- 화면 전환 ----------
function show(id) {
  if (id !== 'seotda') $('arrive').hidden = true;
  for (const s of ['home', 'lobby', 'table', 'cabo', 'seotda']) $(s).hidden = s !== id;
  if (['table', 'cabo', 'seotda'].includes(id) && $('menu').parentElement !== $(id)) $(id).prepend($('menu')); // 메뉴 줄은 함께 쓴다
}
/** 섯다에서만 보이는 메뉴가 있다 */
function paintKind() { document.body.classList.toggle('sd', room ? isSeotda() : channel === 'seotda'); }
const inGame = () => !$('table').hidden || !$('cabo').hidden || !$('seotda').hidden;

function goHome(msg) {
  const l = link;
  if (room && !isCabo()) setChannel(room.game); // 치던 채널로 돌아온다
  leaving = departed = false; paintQuit();
  link = null; room = null; paintKind(); view = null; queue = []; running = false; epoch++;
  l?.close();
  closeAll();
  if (HAS_SERVER) history.replaceState(null, '', location.pathname + location.search);
  show('home');
  paintMe();
  $('code').value = '';
  document.body.classList.remove('watching');
  if (msg) toast(msg);
  refreshHub();
}

// 꾸미는 중에는 창이 떠 있어도 편집기를 쓸 수 있어야 한다
function openDialog(d) {
  if (document.body.classList.contains('editing')) d.show(); else d.showModal();
  // 브라우저가 첫 버튼을 골라 두면 노란 테두리가 생겨 추천처럼 보인다. 창 자체를 고른 상태로 둔다
  if (document.activeElement?.matches('dialog button')) { d.tabIndex = -1; d.focus(); }
  d.scrollTop = 0; // 긴 창에서 아래쪽 버튼을 먼저 골라 두면 맨 아래부터 보인다
}
function closeAll() { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); askKey = ''; }

let toastTimer;
function toast(text, stay) {
  $('toast').textContent = text;
  clearTimeout(toastTimer);
  if (!stay) toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 3000);
}

function showLobby() {
  if (askKey) closeAll();
  show('lobby');
  const host = !watching() && room.host === room.you;
  $('room-code').textContent = room.code;
  $('link').value = `${location.href.split('#')[0]}#${room.code}`;
  $('seats').replaceChildren(...Array.from({ length: room.max ?? 3 }, (_, i) => i).map((i) => {
    const p = room.players[i];
    if (!p) return el('li', 'empty', t(i < 2 ? 'lobby.wait' : isCabo() || isSeotda() ? 'cabo.lobby.empty' : 'lobby.empty'));
    const li = el('li');
    li.append(face(i), el('b', '', i === room.you ? t('lobby.me', { name: p.name }) : p.name));
    if (i === room.host) li.append(el('span', '', t('lobby.host')));
    if (!p.on) li.append(el('span', '', t('game.off')));
    if (!isCabo()) li.append(el('span', '', have(p.total)));
    if (host && !p.bot && i !== room.you) li.append(button('', t('lobby.kick'), () => link.send({ t: 'kick', seat: i })));
    return li;
  }));
  document.querySelector('.host-only').hidden = !host;
  $('add-bot').disabled = room.players.length >= (room.max ?? 3);
  $('unit-row').hidden = isCabo();
  $('unit-name').textContent = t(isSeotda() ? 'lobby.unit.sd' : 'lobby.unit');
  $('cards-row').hidden = !isSeotda();
  $('cards').value = room.cards ?? 2;
  $('cards').disabled = !host;
  $('lobby-game').hidden = !isCabo() && !isSeotda();
  $('lobby-game').textContent = t(isCabo() ? 'lobby.cabo' : 'lobby.seotda');
  $('remove-bot').disabled = !room.players.some((p) => p.bot);
  $('unit').value = room.unit;
  $('unit').disabled = !host;
  const names = room.watchers ?? [];
  $('watchers').hidden = !names.length;
  $('watchers').textContent = t('lobby.watchers', { names: names.join(', ') });
  $('sit').hidden = !watching();
  const n = room.players.length;
  $('start').disabled = !host || n < 2;
  $('start').textContent = t(!host ? 'lobby.waithost' : n < 2 ? 'lobby.more' : isCabo() || isSeotda() ? 'cabo.lobby.start' : n === 2 ? 'lobby.start2' : 'lobby.start3', { n });
}

// ---------- 게임판 ----------
const nodes = new Map();
function cardNode(id) {
  let c = nodes.get(id);
  if (!c) {
    c = el('button', 'card');
    c.type = 'button';
    c.innerHTML = cardFace(id);
    c.setAttribute('aria-label', cardName(id));
    c.title = cardName(id);
    c.onclick = () => tapCard(id);
    nodes.set(id, c);
  }
  return c;
}

let slots = Array(12).fill(0); // 바닥 자리 → 달
function layoutSlots(keys) {
  const months = [...new Set(keys)];
  slots = slots.map((m) => (months.includes(m) ? m : 0));
  for (const m of months) if (!slots.includes(m)) slots[slots.indexOf(0)] = m;
}

/** 누르면 프로필이 열리는 아바타 */
function face(i) {
  const p = room.players[i];
  const b = button('face-btn', '', () => { if (i === room.you && !sample) openProfile(); else showCard(room.players[i]); });
  b.append(avatarImg(p.avatar));
  b.setAttribute('aria-label', t('profile.see', { name: p.name }) + (p.leaving ? `, ${t('game.leaving')}` : ''));
  if (p.leaving) {
    const out = el('span', 'out');
    out.title = t('game.leaving');
    out.innerHTML = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 4H5v16h8M10 12h10M16 8l4 4-4 4"/></svg>';
    b.append(out);
  }
  return b;
}

const GROUP = { gwang: '광', yeol: '열끗', tti: '띠', pi: '피' };
const seatPanels = [];
/** 지금 지면 쓰게 될 피박·광박. 판이 끝나면 실제로 쓴 것만 */
function baksNow(s, i) {
  const all = s.phase === 'over' ? s.result?.losers?.find((l) => l.seat === i)?.baks ?? []
    : s.caps.flatMap((cap, o) => (o === i ? [] : bakOf(score(cap, s.gukjin), s.caps[i], s.caps.length)));
  return ['피박', '광박'].filter((b) => all.includes(b));
}
function seatPanel(s, i) {
  const p = room.players[i] ?? { name: '', on: true, total: 0 };
  const box = el('div', `seat${s.turn === i && s.phase !== 'over' ? ' turn' : ''}`);
  const row = el('div', 'who'), info = el('div', 'info'), who = el('div', 'line');
  if (get('layout', 'showavatar') && p.name) row.append(face(i));
  row.append(info);
  who.append(el('b', '', p.name), el('span', 'pt', t('game.points', { n: s.scores[i].total })));
  if (get('layout', 'showpi')) who.append(el('span', '', t('game.pi', { n: s.scores[i].pi })));
  if (i !== s.you && get('layout', 'showcount')) who.append(el('span', '', t('game.count', { n: s.counts[i] })));
  const tags = el('div', 'tags'); // 비어 있어도 한 줄을 차지해서, 꼬리표가 생겨도 화면이 밀리지 않는다
  if (s.go[i]) tags.append(el('i', 'good', t('game.go', { n: s.go[i] })));
  if (s.ppeoks[i]) tags.append(el('i', '', t('game.ppeok', { n: s.ppeoks[i] })));
  for (const b of baksNow(s, i)) tags.append(el('i', '', term(b)));
  if (!p.on) tags.append(el('i', 'off', t('game.off')));
  if (get('layout', 'shownet')) who.append(el('span', 'net', t('game.have', { n: have(p.total) })));
  info.append(who, tags); // 꼬리표는 늘 이름 아랫줄
  const caps = el('div', 'caps');
  for (const k in GROUP) {
    const ids = s.caps[i].filter((id) => (id === GUKJIN && s.gukjin === 'pi' ? 'pi' : CARDS[id].k) === k);
    // 네 그룹은 비어 있어도 늘 같은 자리를 지킨다
    const pile = el('div', `pile ${k}`);
    pile.style.setProperty('--n', ids.length - 1);
    pile.append(...(ids.length ? ids.map(cardNode) : [el('span', 'none', t(`term.${GROUP[k]}`))]));
    caps.append(pile);
  }
  box.append(row, caps);
  seatPanels[i] = box;
  return box;
}

/** 굳은자: 그 달의 나머지 패가 모두 내 손이나 바닥에 있어 남이 먹을 수 없는 내 패 */
function sureCards(s) {
  const count = (ids, m) => ids.filter((id) => CARDS[id].m === m).length;
  const gone = s.caps.flat();
  return new Set(s.hand.filter((id) => {
    const { m } = CARDS[id];
    if (!m) return false;
    const left = count(s.hand, m) + count(s.floor, m);
    return left >= 2 && left + count(gone, m) === 4;
  }));
}

let notice = { text: '', until: 0 };
const cabo = createCabo({
  room: () => room, act, face, panels: seatPanels, button, closeAll: () => { if (askKey) closeAll(); $('profile').close(); },
  ask: (key, out) => ask(key, out), overButtons,
});
const seotda = createSeotda({
  room: () => room, act, face, panels: seatPanels, button, closeAll: () => { if (askKey) closeAll(); $('profile').close(); },
  ask: (key, out) => ask(key, out), overButtons, have, won, paid: (n) => setMoney(n, room.players[room.you].exp), level: levelNote, botNote,
});
function render({ ev, state: s }) {
  if (isSeotda()) {
    view = s;
    seotda.render({ ev, state: s });
    if (askKey && s.phase !== 'over') closeAll();
    status();
    return;
  }
  if (isCabo()) {
    view = s;
    const text = cabo.render({ ev, state: s });
    if (text) notice = { text, until: Date.now() + 2500 };
    if (askKey && s.phase !== 'over') closeAll();
    status();
    return;
  }
  deciding(ev, s);
  if (s.phase === 'seon') { view = s; status(); showSeon(s); return; }
  const rects = new Map();
  for (const [id, c] of nodes) if (c.isConnected) rects.set(id, c.getBoundingClientRect());
  const deckRect = $('deck').firstElementChild.getBoundingClientRect();
  const from = ev?.seat !== undefined && seatPanels[ev.seat]?.isConnected ? seatPanels[ev.seat].getBoundingClientRect() : null;
  // 키보드로 고르던 패만 표시를 이어 간다. 손을 떠난 패까지 따라가면 먹은 패에 노란 테두리가 남는다
  const focused = document.activeElement?.matches('#hand .card:focus-visible') ? document.activeElement : null;
  if (ev?.type === 'deal') { slots.fill(0); if (askKey) closeAll(); $('profile').close(); }
  const before = view?.phase === 'seon' ? null : view;
  view = s;

  $('table').classList.toggle('three', s.n === 3);
  // 내 다음 차례부터 순서대로
  const base = Math.max(0, s.you); // 관전자는 첫 자리를 아래에 둔다
  $('opps').replaceChildren(...Array.from({ length: s.n - 1 }, (_, i) => seatPanel(s, (base + i + 1) % s.n)));
  $('mine').replaceChildren(seatPanel(s, base));

  const place = (id) => CARDS[id].m || s.stuck[id] || 13; // 뒤집은 보너스는 낸 패(뻑) 옆에, 없으면 따로
  layoutSlots(s.floor.map(place));
  $('floor').replaceChildren(...slots.map((m) => {
    const ids = m ? s.floor.filter((id) => place(id) === m) : [];
    const d = el('div', `slot${ids.length > 2 ? ' ppeok' : ''}`);
    d.append(...ids.map(cardNode));
    return d;
  }));
  $('deck-n').replaceChildren(t('game.deck', { n: s.deck }), ...(s.mult > 1 ? [el('b', '', t('game.mult', { n: s.mult }))] : []));
  $('deck').firstElementChild.style.visibility = s.deck ? '' : 'hidden';

  const myTurn = s.phase === 'play' && s.turn === s.you;
  const sure = get('layout', 'sure') ? sureCards(s) : new Set();
  const hand = [...s.hand].sort((a, b) => a - b).map((id) => {
    const c = cardNode(id);
    const { m } = CARDS[id];
    c.classList.toggle('hit', !m || s.floor.some((f) => CARDS[f].m === m));
    return c;
  });
  for (const [id, c] of nodes) {
    // 굳은자는 은색 테두리, 낼 수 있는 패는 노란 테두리(.hit). 둘 다면 은색이 먼저다. 흔들기와 폭탄은 글자 띠로 알린다
    const mine = s.hand.includes(id), opt = mine && s.options[CARDS[id].m], safe = mine && sure.has(id);
    c.classList.toggle('sure', safe);
    if (safe) c.setAttribute('aria-description', t('game.sure')); else c.removeAttribute('aria-description');
    c.toggleAttribute('data-shake', opt === 'shake');
    if (opt) c.dataset.tag = t(`game.${opt}`); else delete c.dataset.tag;
  }
  for (let k = 0; k < (s.passes[s.you] ?? 0); k++) { // 뒤집기만 하는 차례는 남은 만큼 뒷면 패로 보여 준다
    const b = button('flip-btn', '', () => act({ type: 'pass' }));
    b.innerHTML = backSVG;
    b.append(el('span', '', t('game.pass')));
    b.disabled = !myTurn;
    hand.push(b);
  }
  if (s.you < 0) hand.push(el('p', 'watch-note', t('game.watching')));
  $('hand').replaceChildren(...hand);
  $('hand').classList.toggle('on', myTurn);
  holdHand();
  for (const [id, c] of nodes) c.tabIndex = myTurn && s.hand.includes(id) ? 0 : -1;
  if (focused && $('hand').contains(focused)) focused.focus({ preventScroll: true });

  // 움직인 카드는 이전 자리에서 미끄러져 온다
  if (!still.matches && !document.hidden) {
    for (const [id, c] of nodes) {
      if (!c.isConnected) continue;
      const b = c.getBoundingClientRect();
      const a = rects.get(id) ?? (ev?.type === 'play' || ev?.type === 'bomb' ? from : deckRect);
      if (!a?.width || !b.width) continue;
      const dx = a.left + a.width / 2 - b.left - b.width / 2, dy = a.top + a.height / 2 - b.top - b.height / 2;
      if (Math.abs(dx) + Math.abs(dy) < 2) continue;
      const k = rects.has(id) ? a.width / b.width : 1;
      c.animate([{ transform: `translate(${dx}px,${dy}px) scale(${k})`, zIndex: 20 }, { transform: 'none', zIndex: 20 }], { duration: 300, easing: 'cubic-bezier(.2,.8,.3,1)' });
    }
  }

  warn([...alarms(s.caps), ...made(s.caps).map((k) => `${k}:made`)], !before || ev?.type === 'deal');
  if (ev?.type === 'go' && get('layout', 'alarm')) { popup(ev.seat, 'go', 'rainbow', t('game.gopop', { n: s.go[ev.seat] })); dodge(); }
  shook(ev);
  status();
  prompt(s);
}

/** 차례는 글자 대신 자리 테두리로 보여 준다. 메뉴 줄의 문구는 화면 낭독기에만 남긴다. */
function status() {
  if (!view || !room) return;
  const s = view;
  const name = room.players[s.turn]?.name ?? '';
  const mine = s.turn === s.you;
  const parts = [];
  if (isCabo()) parts.push(cabo.status());
  else if (isSeotda()) parts.push(seotda.status());
  else if (s.phase === 'seon') parts.push(t('ask.seon'));
  else if (s.phase === 'over') parts.push(t('game.over'));
  else if (mine) { if (s.phase !== 'anim') parts.push(t({ gostop: 'game.gostop', gukjin: 'game.gukjin', choose: 'game.choose', play: 'game.myturn' }[s.phase])); }
  else parts.push(t(s.phase === 'gostop' || s.phase === 'gukjin' ? 'game.think' : 'game.turn', { name }));
  if (s.mult > 1) parts.push(t('game.mult', { n: s.mult }));
  if (room.watchers?.length) parts.push(t('game.watchers', { n: room.watchers.length }));
  if (isCabo() && Date.now() < notice.until) parts.push(notice.text);
  const line = parts.join(' · ');
  if ($('status').textContent !== line) $('status').textContent = line;
}
setInterval(status, 500);

// ---------- 입력 ----------
function act(a) {
  if (running && queue.length) return;
  link?.send({ t: 'act', a });
}

function tapCard(id) {
  const s = view;
  if (!s || s.phase !== 'play' || s.turn !== s.you || !s.hand.includes(id)) return;
  const opt = s.options[CARDS[id].m];
  if (!opt) { act({ type: 'play', card: id }); return; }
  const bomb = opt === 'bomb';
  ask(`opt${id}`, [roomy(
    el('h2', '', t(bomb ? 'ask.bomb' : 'ask.shake')),
    evenRow(button('plain', t('ask.one'), () => { closeAll(); act({ type: 'play', card: id }); }),
      button('main', t(bomb ? 'ask.bomb.yes' : 'ask.shake.yes'), () => { closeAll(); act({ type: 'play', card: id, mode: opt }); })),
  )], true);
}

const row = (...c) => { const r = el('div', 'row'); r.append(...c); return r; };
const evenRow = (...c) => { const r = row(...c); r.classList.add('even'); return r; }; // 두 선택지를 같은 크기로
const roomy = (...c) => { const r = el('div', 'roomy'); r.append(...c); return r; };

let askKey = '';
function ask(key, content, cancel) {
  if (askKey === key) return;
  askKey = key;
  const d = $('ask');
  d.replaceChildren(...content);
  d.classList.toggle('mini', !/^(over|seon)/.test(key));
  d.classList.toggle('end', key.startsWith('over'));
  d.oncancel = (e) => { if (cancel) askKey = ''; else e.preventDefault(); };
  // 잘못 누른 패는 창 바깥을 누르면 무를 수 있다
  d.onclick = (e) => {
    const b = d.getBoundingClientRect();
    if (cancel && e.target === d && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) closeAll();
  };
  if (!d.open) openDialog(d);
  place();
}

/** 손패가 줄어도 처음 받은 장수만큼 자리를 남겨 바닥과 카드 크기가 변하지 않게 한다 */
function holdHand() {
  const box = $('hand'), c = box.querySelector('.card,.flip-btn');
  if (!view || !c || $('table').hidden) return;
  const gap = parseFloat(getComputedStyle(box).columnGap) || 0;
  const perRow = Math.max(1, Math.floor((box.clientWidth + gap + 0.5) / (c.offsetWidth + gap)));
  const rows = Math.ceil((view.n === 2 ? 10 : 7) / perRow);
  box.style.minHeight = `${rows * c.offsetHeight + (rows - 1) * gap + parseFloat(getComputedStyle(box).paddingTop)}px`;
}
addEventListener('resize', holdHand);

/** 선택 창은 바닥 위에 띄워 내 손패와 먹은 패를 가리지 않는다 */
function place() {
  const d = $('ask');
  if (!d.open || !d.classList.contains('mini')) return;
  const mid = $('middle').getBoundingClientRect();
  // 바닥보다 아래에 있는 내 자리·손패 가운데 가장 위쪽까지만 내려온다
  const floor = Math.min(innerHeight, ...[$('mine'), $('hand')].map((x) => x.getBoundingClientRect().top).filter((y) => y > mid.top));
  const roof = Math.max(0, ...[$('mine'), $('hand')].map((x) => x.getBoundingClientRect()).filter((r) => r.bottom <= mid.top + 1).map((r) => r.bottom));
  const y = Math.min(mid.top + (mid.height - d.offsetHeight) / 2, floor - d.offsetHeight - 6);
  d.style.setProperty('--top', `${Math.max(roof + 4, y)}px`);
  dodge();
}
addEventListener('resize', place);

/** 선 정하기: 뒤집힌 패에서 한 장 고른다 */
function showSeon(s) {
  for (const id of ['opps', 'mine', 'floor', 'hand']) $(id).replaceChildren();
  const mine = s.by.indexOf(s.you);
  const done = s.winner >= 0;
  const name = (i) => room.players[i]?.name ?? '';
  const grid = el('div', 'seon');
  grid.append(...s.cards.map((id, i) => {
    const who = s.by[i];
    const cell = el('div', `seon-cell${done && who === s.winner ? ' won' : ''}${who === s.you && who >= 0 ? ' own' : ''}`);
    const b = button('card', '', () => act({ type: 'pick', i }));
    b.innerHTML = id === null ? backSVG : cardFace(id);
    b.disabled = s.you < 0 || mine >= 0 || who >= 0;
    b.setAttribute('aria-label', id === null ? t('ask.seon.card', { n: i + 1 }) : cardName(id));
    cell.append(b, el('span', '', who < 0 ? '' : t('ask.seon.month', { n: CARDS[id].m })), el('b', '', who < 0 ? '' : name(who).replace(/^\[.*?\] /, ''))); // 좁은 칸이라 [봇] 은 뺀다
    return cell;
  }));
  const quit = button('link', t(room.local ? 'ask.seon.back' : 'result.leave'), leave);
  if (done) quit.style.visibility = 'hidden'; // 창 높이가 바뀌지 않게 자리는 남긴다
  // 결과는 제목과 안내 글이 있던 자리 한가운데에 크게 띄운다. 창 높이는 그대로다
  const head = el('div', `seon-head${done ? ' done' : ''}`), ready = el('div');
  ready.append(el('h2', 'seon-title', t('ask.seon')), el('p', 'seon-help', t(s.you < 0 || mine >= 0 ? 'ask.seon.wait' : 'ask.seon.help')));
  head.append(ready);
  if (done) head.append(el('h2', 'seon-won', t('ask.seon.won', { name: name(s.winner) })));
  ask(`seon${room.round}${s.by}${room.players.map((p) => p.name)}`, [
    head, grid, quit,
  ]);
  $('ask').setAttribute('aria-live', 'polite');
}

/** 흔들면 그 패 세 장을 바닥 가운데에 펼쳐 모두에게 보여 준다. 다음 장면에서 사라진다 */
function shook(ev) {
  $('middle').querySelector('.shook')?.remove();
  if (ev?.type !== 'shake') return;
  const box = el('div', 'shook'), cards = el('div', 'cards');
  box.setAttribute('role', 'status');
  cards.append(...ev.cards.map((id) => {
    const c = el('div', 'card');
    c.innerHTML = cardFace(id);
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', cardName(id));
    return c;
  }));
  box.append(el('p', 'who-is', room.players[ev.seat]?.name ?? ''), el('p', 'won', t('game.shook')), cards);
  $('middle').append(box);
}

/** 남이 고/스톱을 고르는 동안 바닥 가운데에 창을 띄우고, 누구든 스톱하면 결과가 나오기 전에 모두에게 알린다 */
function deciding(ev, s) {
  const name = room.players[s.turn]?.name ?? '';
  const stop = ev?.type === 'win' && ev.text === '스톱';
  const wait = (s.phase === 'gostop' || s.phase === 'gukjin') && s.turn !== s.you; // 국진 고르기는 고/스톱의 첫 단계
  const points = wait && (s.forms ? Math.max(s.forms.yeol, s.forms.pi) : s.scores[s.turn].total) + s.go[s.turn];
  if ((stop || ev?.type === 'go') && askKey.startsWith('gostop')) closeAll(); // 시간이 지나 대신 골라졌을 때
  const key = stop ? 'stop' : wait ? `wait${s.turn}:${points}` : '';
  const old = $('middle').querySelector('.deciding');
  if ((old?.dataset.key ?? '') === key) return;
  old?.remove();
  if (!key) return;
  const box = el('div', `deciding${stop ? ' stop' : ''}`);
  box.dataset.key = key;
  box.setAttribute('role', 'status');
  if (stop) box.append(el('p', 'who-is', name), el('p', 'won', t('game.stopped')));
  else box.append(el('p', 'who-is', name), el('p', 'won', t('ask.score', { n: points })), el('p', 'dots', t('game.deciding')));
  $('middle').append(box);
}
function prompt(s) {
  if (s.phase === 'choose' && s.pending) {
    const pick = el('div', 'pick');
    pick.append(...s.pending.cards.map((id) => {
      const b = button('card', '', () => { closeAll(); act({ type: 'choose', card: id }); });
      b.innerHTML = cardFace(id);
      b.setAttribute('aria-label', cardName(id));
      return b;
    }));
    ask(`choose${s.pending.card}`, [roomy(el('h2', '', t('ask.which')), el('p', '', t(s.pending.from === 'flip' ? 'ask.flipped' : 'ask.played', { card: cardName(s.pending.card) })), pick)]);
  } else if (s.phase === 'gukjin' && s.turn === s.you) {
    const mine = s.caps[s.you].filter((id) => id !== GUKJIN);
    // 고르면 몇 점인지 함께 보여 주고, 점수가 모자라 나지 못하는 쪽은 막는다
    const pick = (cls, as, n) => {
      const b = button(cls, t(`ask.gukjin.${as}`, { n }), () => { closeAll(); act({ type: 'gukjin', as }); });
      b.append(el('small', '', s.forms[as] ? t('game.points', { n: s.forms[as] + s.go[s.you] }) : t('ask.gukjin.short')));
      b.disabled = !s.forms[as];
      return b;
    };
    const img = el('div', 'card');
    img.innerHTML = cardFace(GUKJIN);
    const text = el('div', '');
    text.append(el('h2', '', t('ask.gukjin')));
    const head = el('div', 'gukjin');
    head.append(img, text);
    ask('gukjin', [head,
      evenRow(pick('second', 'yeol', mine.filter((id) => CARDS[id].k === 'yeol').length + 1),
        pick('main', 'pi', mine.reduce((n, id) => n + CARDS[id].v, 2)))]);
  } else if (s.phase === 'gostop' && s.turn === s.you) {
    const box = el('div', 'decide');
    box.append(
      el('p', 'won', t('ask.score', { n: s.scores[s.you].total + s.go[s.you] })),
      el('h2', '', t('game.gostop')),
      evenRow(button('main', t('ask.go', { n: s.go[s.you] + 1 }), () => { closeAll(); act({ type: 'go' }); }),
        button('second', t('ask.stop'), () => { closeAll(); act({ type: 'stop' }); })));
    ask(`gostop${s.go[s.you]}`, [box]);
  } else if (s.phase === 'over') {
    if (!room.local && s.you >= 0) setMoney(room.players[s.you].total, room.players[s.you].exp);
    showResult(s);
  } else if (askKey && s.phase !== 'anim' && !(askKey.startsWith('opt') && s.phase === 'play' && s.turn === s.you)) {
    closeAll();
  }
}

/** 봇과 주고받아 냥에 넣지 않은 몫(n)을 결과 창에 알린다 */
function botNote(out, n = 0) { if (n) out.push(el('p', 'bot-note', t(n > 0 ? 'result.bots' : 'result.bots.lost', { n: have(Math.abs(n)) }))); }

/** 이 판에서 경험치를 얻었으면 결과 창에 레벨을 보여 준다 */
function levelNote(out, r) { const gain = r.exp?.[room.you]; if (gain) out.push(levelBox(room.players[room.you].exp, gain)); }

function overButtons(out, again = 'result.again') {
  if (departed) {
    const e = epoch;
    setTimeout(() => { if (e === epoch) goHome(); }, 8000);
    out.push(el('p', '', t('quit.bye')), button('main', t('result.home'), () => goHome()));
    return;
  }
  if (!watching() && room.host === room.you) {
    out.push(button('main', t(again), () => link.send({ t: 'start' })));
    if (!room.local) { out.push(button('link', t('result.lobby'), () => link.send({ t: 'lobby' }))); return; } // 방장은 대기실에서 나간다
  } else out.push(el('p', '', t('result.wait')));
  out.push(button('link', t(room.local ? 'result.home' : 'result.leave'), leave));
}

function showResult(s) {
  const r = s.result;
  const name = (i) => room.players[i]?.name ?? '';
  const bill = el('table', 'bill'), pots = el('div', 'pots');
  const add = (a, b, c = '') => { const tr = bill.insertRow(); tr.className = c; tr.append(el('td', '', a), el('td', 'num', b)); };
  const sign = (n) => (n > 0 ? ' plus' : n < 0 ? ' minus' : '');
  const out = [];
  if (r.winner < 0) {
    out.push(el('h2', '', t('result.draw')), el('p', '', t('result.draw.help')));
  } else {
    out.push(el('h2', '', r.winner === s.you ? t('result.win') : t('result.lose', { name: name(r.winner) })));
    const mine = r.money[s.you < 0 ? r.winner : s.you];
    out.push(el('p', `big${sign(mine)}`, won(mine)));
    botNote(out, r.bots?.[s.you]);
    r.parts.forEach(([n, p]) => add(term(n), t('game.points', { n: p })));
    r.mults.forEach(([n, k]) => add(n.includes('·') ? t(`term.${n}`) : term(n), `×${k}`, 'mult'));
    r.losers.forEach((l) => l.baks.forEach((b) => add(`${name(l.seat)} ${term(b)}`, b === '독박' ? t('result.all') : '×2', 'mult')));
  }
  if (bill.rows.length) out.push(bill);
  room.players.forEach((p, i) => {
    const row = el('div', `pot${i === r.winner ? ' won' : ''}`), sums = el('span', 'sums');
    if (r.winner >= 0) sums.append(el('b', sign(r.money[i]).trim(), won(r.money[i])));
    sums.append(el('small', '', t('game.have', { n: have(p.total) })));
    row.append(face(i), el('span', 'nm', p.name), sums);
    pots.append(row);
  });
  out.push(pots);
  levelNote(out, r);
  if (r.short && r.money.some((v) => v)) out.push(el('p', '', t('result.short')));
  const low = !watching() && room.players[room.you].total < DRAW_BELOW;
  if (HAS_SERVER && room.local) out.push(el('p', '', t('result.practice')));
  else if (low) out.push(button('plain wide', t('result.draw.go'), () => openHub('match')));
  overButtons(out);
  ask(`over${room.round}${room.host}${room.players.map((p) => p.name + p.total)}`, out);
}

function signOut(early) { link?.send({ t: 'leave', early }); if (room?.code) { tab.del(`t:${room.code}`); if (!watching()) saved.del(`t:${room.code}`); } }
/** early: 입장 중 화면에서 나간다. 이때는 경험치를 깎지 않는다 */
function leave(early) {
  const free = early === true, fine = free ? 0 : room?.fine;
  signOut(free);
  goHome(fine ? t('quit.fined', { n: fine }) : undefined);
  if (fine) setTimeout(refreshHub, 700); // 서버가 깎은 뒤의 레벨을 다시 받아 온다
}

// 나가기 예약: 판이 끝나면 자리는 바로 비우고, 결과는 마저 보여 준 뒤 처음 화면으로 간다
let leaving = false, departed = false, ended = false;
function depart() { leaving = false; departed = true; signOut(); link.close(); paintQuit(); }
function book(on) { if (on && ended) { depart(); return; } leaving = on; link?.send({ t: 'book', on }); paintQuit(); toast(t(on ? 'quit.booked' : 'quit.unbooked')); }
function paintQuit() { $('quit-btn').lastElementChild.textContent = t(leaving ? 'game.quit.booked' : 'game.quit'); $('quit-btn').lastElementChild.classList.toggle('sr', !leaving); $('quit-btn').classList.toggle('booked', leaving); }
$('arrive-quit').onclick = () => leave(true);
$('quit-book').onclick = () => { $('quit').close(); book(true); };

/** 알림이 선택 창과 겹치면 창 위쪽으로 비켜 준다 */
function dodge() {
  const d = $('ask');
  if (!d.open || !d.classList.contains('mini')) return;
  const box = d.getBoundingClientRect();
  let up = 0;
  for (const b of document.querySelectorAll('.alarm')) {
    const r = b.getBoundingClientRect();
    if (r.bottom <= box.top || r.top >= box.bottom || r.right <= box.left || r.left >= box.right) continue;
    up += b.offsetHeight + 4;
    b.style.top = `${Math.max(4, box.top - up)}px`;
    b.style.animation = 'none';
    if (b.matches(':popover-open')) { b.hidePopover(); b.showPopover(); }
  }
}
/** 그 사람 자리 옆(바닥 쪽)에 잠깐 띄우는 알림. 같은 종류가 떠 있으면 바꿔 단다 */
function popup(seat, kind, cls, text) {
  document.querySelectorAll(`.alarm[data-kind="${kind}"]`).forEach((x) => x.remove());
  const off = [...document.querySelectorAll(`.alarm[data-seat="${seat}"]`)].reduce((h, x) => h + x.offsetHeight + 4, 4);
  const b = el('div', `alarm ${cls}`, text);
  b.dataset.seat = seat;
  b.dataset.kind = kind;
  b.setAttribute('role', 'status');
  b.popover = 'manual'; // 선택 창보다 위에 그릴 수 있게
  document.body.append(b);
  b.showPopover?.();
  const r = seatPanels[seat].getBoundingClientRect();
  const down = r.top < $('middle').getBoundingClientRect().top;
  b.style.top = `${down ? r.bottom + off : r.top - off - b.offsetHeight}px`;
  b.style.left = `${Math.max(6, Math.min(innerWidth - b.offsetWidth - 6, r.left + (r.width - b.offsetWidth) / 2))}px`;
  setTimeout(() => b.remove(), 2800);
}
let warned = [];
/** 청단·홍단·초단·고도리 두 장을 모은 순간 그 사람 자리 옆에 잠깐 알린다. quiet: 이미 모여 있던 것은 알리지 않는다 */
function warn(now, quiet) {
  const fresh = quiet || !get('layout', 'alarm') ? [] : now.filter((k) => !warned.includes(k));
  warned = now;
  for (const k of fresh) {
    const [seat, kind, done] = k.split(':');
    popup(seat, kind, done ? 'made' : '', done ? t(`game.made.${kind}`) : t('game.alarm', { kind: term(kind) }));
  }
  dodge();
  if (fresh.length) sound('bonus');
}

function bubble(seat, text) {
  const box = seatPanels[seat];
  if (!inGame() || !view || !box?.isConnected) { toast(`${room?.players[seat]?.name}: ${text}`); return; }
  // 좌석은 장면마다 다시 그려지므로 body 에 띄운다
  document.querySelectorAll(`.bubble[data-s="${seat}"]`).forEach((x) => x.remove());
  const emoji = /^\p{Extended_Pictographic}[\p{Extended_Pictographic}\uFE0F]*$/u.test(text) && [...text].length <= 3;
  const b = el('div', `bubble${emoji ? ' emoji' : ''}`, text);
  b.dataset.s = seat;
  const r = box.getBoundingClientRect();
  b.style.left = `${r.left + 12}px`;
  b.style.top = `${r.top + (seat === Math.max(0, view.you) ? (emoji ? -58 : -34) : 36)}px`;
  document.body.append(b);
  setTimeout(() => b.remove(), 3500);
}

// ---------- 소리 ----------
let audio = null;
let soundOn = saved.get('sound') !== 'off';
function sound(type) {
  if (!soundOn || !audio || document.hidden) return;
  const t = audio.currentTime;
  const tone = (f, at, len, wave = 'triangle', vol = 0.15) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = wave; o.frequency.value = f;
    g.gain.setValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(0.001, t + at + len);
    o.connect(g).connect(audio.destination); o.start(t + at); o.stop(t + at + len);
  };
  const slap = (vol) => {
    const n = audio.sampleRate * 0.06, buf = audio.createBuffer(1, n, audio.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4;
    const s = audio.createBufferSource(), g = audio.createGain();
    s.buffer = buf; g.gain.value = vol; s.connect(g).connect(audio.destination); s.start();
  };
  if (['play', 'flip', 'second', 'call', 'bbing', 'double', 'half'].includes(type)) slap(0.5);
  else if (type === 'beat') { tone(62, 0, 0.16, 'sine', 0.4); tone(52, 0.17, 0.2, 'sine', 0.3); }
  else if (type === 'allin') { slap(1); tone(520, 0, 0.15); tone(780, 0.12, 0.3); }
  else if (type === 'bomb') { slap(1); tone(70, 0, 0.4, 'sine', 0.5); }
  else if (type === 'special' || type === 'bonus' || type === 'shake' || type === 'again') { tone(660, 0, 0.15); tone(880, 0.1, 0.2); }
  else if (type === 'gwang') { tone(70, 0.8, 0.6, 'sine', 0.5); [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.8 + i * 0.09, 0.5)); [1047, 1319, 1568].forEach((f) => tone(f, 1.45, 1.2, 'triangle', 0.09)); }
  else if (type === 'go') { tone(520, 0, 0.15); tone(780, 0.12, 0.3); }
  else if (type === 'win') [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.3));
}
const paintSound = () => { $('sound').lastElementChild.textContent = t(soundOn ? 'game.soundon' : 'game.soundoff'); $('sound').setAttribute('aria-pressed', soundOn); };
addEventListener('pointerdown', () => { audio ??= window.AudioContext ? new AudioContext() : null; audio?.resume(); });

// ---------- 화면 투명도 (이 브라우저에만) ----------
function setScreen(clear) {
  const v = Number.isFinite(clear) ? Math.min(90, Math.max(0, clear)) : 0;
  document.documentElement.style.setProperty('--screen', (100 - v) / 100);
  $('view-range').value = v;
  $('view-now').textContent = `${v}%`;
  saved.set('screen', String(v));
}
$('view-range').oninput = () => setScreen(Number($('view-range').value));
$('view-reset').onclick = () => setScreen(0);
setScreen(Number(saved.get('screen')));

// ---------- 버튼 연결 ----------
const myName = () => me.name;
$('name').oninput = () => { me.name = $('name').value.trim(); };
$('name').onchange = () => save();
$('login').onclick = () => as(() => {});
$('login-pw').onkeydown = (e) => { if (e.key === 'Enter' && !$('code').value.trim()) { e.preventDefault(); $('login').click(); } };
$('me').onclick = () => openProfile();
document.querySelectorAll('[data-profile]').forEach((b) => { b.onclick = () => openProfile(); });
$('profile').addEventListener('close', () => paintMe());
/** 이름을 이미 정했으면 첫 화면에서는 보여주기만 한다 */
function paintMe() {
  const known = HAS_SERVER ? signed : !!me.name;
  $('me-show').hidden = !known;
  $('me-new').hidden = known;
  $('me-name').textContent = me.name;
  $('me-name').classList.toggle('long', me.name.length > 4); // 긴 이름은 글자를 줄인다
}
let signed = !!saved.get('signed'); // 이 기기가 로그인돼 있다
function signIn(on) {
  signed = on;
  if (on) saved.set('signed', '1'); else saved.del('signed');
  paintMe();
}
function signedOut(tell) {
  signIn(false);
  if (tell) { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); $(me.name ? 'login-pw' : 'name').focus(); toast(t(me.name ? 'login.need' : 'msg.name')); }
}
/** 로그인하고 나서 fn 을 한다. 로그인돼 있으면 바로 한다. */
let entering = false;
async function as(fn, make = false) {
  if (!HAS_SERVER || signed) { fn(); return; }
  if (entering) return;
  me.name = $('name').value.trim();
  const pw = $('login-pw').value;
  if (!me.name) { signedOut(true); return; }
  if (pw.length < 4) { $('login-pw').focus(); toast(t(pw ? 'msg.short' : 'login.need')); return; }
  entering = true;
  const no = await login(card(), pw, make);
  entering = false;
  if (!no) { $('login-pw').value = ''; signIn(true); fn(); return; }
  if (no === 'pass') { askPass(() => as(fn, make)); return; }
  if (no === 'newname') {
    $('newuser-title').textContent = t('login.new', { name: me.name });
    $('newuser-ok').onclick = () => { $('newuser').close(); as(fn, true); };
    openDialog($('newuser'));
    return;
  }
  if (no === 'wrongpw') $('login-pw').select();
  toast(t(`msg.${no}`));
}
/** 프로필 고치기에 붙는 비밀번호 바꾸기와 로그아웃 */
function accountTools() {
  if (!HAS_SERVER || !signed) return [];
  const pw = el('input', '');
  Object.assign(pw, { type: 'password', id: 'p-pw', maxLength: 50, autocomplete: 'new-password', placeholder: t('login.hint') });
  const label = el('label', '', t('login.newpw'));
  label.htmlFor = 'p-pw';
  const row = el('div', 'row');
  row.append(pw, button('second', t('login.change'), async () => {
    const no = pw.value.length < 4 ? 'short' : await setPassword(pw.value);
    if (!no) pw.value = '';
    toast(t(no ? `msg.${no}` : 'login.changed'));
  }));
  const out = button('link', t('login.out'), async () => {
    if (!out.dataset.sure) { out.dataset.sure = 1; out.textContent = t('login.out.sure'); return; }
    if (!await signOff()) return;
    saved.del('signed');
    saved.set('profile', JSON.stringify({ drawings: me.drawings })); // 다음 사람에게 이름과 전적을 남기지 않는다
    location.reload();
  });
  return [label, row, out];
}
function joinRoom(code, watch = false) {
  online({ t: 'join', code, watch, ...card(), token: watch ? null : saved.get(`t:${code}`) });
}
$('create').onclick = () => as(() => online({ t: 'create', game: channel, ...card() }));
function enter(watch) {
  if (!HAS_SERVER) return;
  const code = $('code').value.trim().toUpperCase();
  if (code.length !== 4) { toast(t('msg.code')); $('code').focus(); return; }
  as(() => joinRoom(code, watch));
}
$('enter').onsubmit = (e) => { e.preventDefault(); enter(false); };
$('watch').onclick = () => enter(true);
$('sit').onclick = () => { const { code } = room; leave(); joinRoom(code); };
document.querySelectorAll('[data-hub]').forEach((b) => { b.onclick = () => openHub(b.dataset.hub); });
document.querySelectorAll('[data-solo]').forEach((b) => { b.onclick = () => solo(Number(b.dataset.solo)); });
document.querySelectorAll('[data-seotda]').forEach((b) => { b.onclick = () => solo(4, true, SeotdaRoom, { t: 'cards', cards: Number(b.dataset.seotda) }); });
// 채널: 첫 화면('')에서 고르고 들어간다. 초대받아 온 사람은 어느 게임인지 몰라도 되므로 'invite'
let channel = '';
const DUO = { gostop: [0, 29, 44], seotda: [8, 28] };
const duo = (box, ids) => box.replaceChildren(...ids.map((id) => { const c = el('span', 'card'); c.innerHTML = cardFace(id); return c; }));
function setChannel(name) {
  channel = name;
  $('home').dataset.channel = name;
  if (DUO[name]) duo($('ch-fan'), DUO[name]);
  paintKind();
  $('ch-name').textContent = name === 'invite' ? t('channel.invite') : name ? t('channel.in', { name: t(`channel.${name}`) }) : '';
}
/** 들어가려던 방 코드를 적어 둔다 */
function putCode(code) { $('code').value = code; if (!channel) setChannel('invite'); }
document.querySelectorAll('[data-channel] > .duo').forEach((x) => duo(x, DUO[x.parentElement.dataset.channel]));
document.querySelectorAll('.ranks .duo').forEach((x) => duo(x, x.dataset.ids.split(',').map(Number)));
document.querySelectorAll('.channels [data-channel]').forEach((b) => { b.onclick = () => setChannel(b.dataset.channel); });
$('ch-back').onclick = () => setChannel('');
setChannel('');
document.querySelectorAll('[data-open]').forEach((b) => {
  b.onclick = () => {
    if (b.dataset.open === 'quit' && leaving) { book(false); return; }
    if (b.dataset.open === 'quit') $('quit-book').hidden = watching();
    if (b.dataset.open === 'quit') $('quit-text').textContent = t(watching() ? 'quit.watch' : room?.local ? 'quit.solo' : room?.fine ? 'quit.fine' : 'quit.online', { n: room?.fine });
    const rules = isCabo() ? 'cabo-rules' : isSeotda() || (!room && channel === 'seotda') ? 'seotda-rules' : 'rules';
    openDialog($(b.dataset.open === 'rules' ? rules : b.dataset.open));
  };
});
// ⋯ 메뉴: 고르거나 바깥을 누르면 닫힌다
const closeMore = () => document.querySelectorAll('.more').forEach((b) => { b.nextElementSibling.hidden = true; b.setAttribute('aria-expanded', false); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('.more'), open = b?.nextElementSibling.hidden;
  closeMore();
  if (open) { b.nextElementSibling.hidden = false; b.setAttribute('aria-expanded', true); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMore(); });
document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });
document.querySelectorAll('[data-leave]').forEach((b) => { b.onclick = leave; });
$('add-bot').onclick = () => link.send({ t: 'addBot' });
$('remove-bot').onclick = () => link.send({ t: 'removeBot' });
$('cards').onchange = () => link.send({ t: 'cards', cards: Number($('cards').value) });
$('unit').onchange = () => link.send({ t: 'unit', unit: Number($('unit').value) });
$('start').onclick = () => link.send({ t: 'start' });
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('link').value); toast(t('msg.copied')); }
  catch { $('link').focus(); $('link').select(); toast(t('msg.copyfail')); }
};
$('sound').onclick = () => { soundOn = !soundOn; saved.set('sound', soundOn ? 'on' : 'off'); paintSound(); };
$('chat-btn').onclick = () => openDialog($('chat'));
const say = (text) => { link?.send({ t: 'chat', text }); $('chat').close(); };
const letters = (s) => (Intl.Segmenter ? [...new Intl.Segmenter('ko').segment(s)].map((x) => x.segment) : [...s]).filter((x) => x.trim());
const paintEmoji = () => $('emoji').replaceChildren(...letters(t('chat.emoji')).map((x) => button('', x, () => say(x))));
const paintQuick = () => $('quick').replaceChildren(...[1, 2, 3, 4, 5, 6].map((i) => t(`chat.q${i}`)).filter(Boolean).map((x) => button('plain', x, () => say(x))));
$('chat-form').onsubmit = (e) => { e.preventDefault(); const x = $('chat-text').value.trim(); if (x) { $('chat-text').value = ''; say(x); } };

// ---------- 꾸미기 ----------
let shown = ''; // 마지막으로 방에 알린 프로필
function profileChanged(tell) {
  if (document.activeElement !== $('name')) $('name').value = me.name;
  $('me').replaceChildren(avatarImg(me.avatar));
  $('me').setAttribute('aria-label', t('profile.open'));
  const now = JSON.stringify(card());
  if (tell && link && !sample && now !== shown) link.send({ t: 'profile', ...card(), name: me.name || t('game.guest') });
  if (tell && signed && !sample) push(card());
  shown = now;
}

let lead = HAS_SERVER ? null : ['home.lead.solo']; // 초대 링크로 오면 안내가 생긴다
const paintLead = () => { $('lead').textContent = lead ? t(...lead) : ''; };
let sample = false; // 꾸미기용 가짜 대기실

/** 설정이 바뀌면 지금 화면을 새 설정으로 다시 그린다. */
function refresh() {
  applyTheme();
  paintLead(); paintSound(); paintQuit(); paintQuick(); paintEmoji(); profileChanged(false);
  for (const [id, c] of nodes) { c.title = cardName(id); c.setAttribute('aria-label', c.title); }
  if (!room) return;
  nameBots();
  if (!$('lobby').hidden) showLobby();
  else if (view && !running) { askKey = ''; render({ ev: null, state: view }); }
}

/** 편집기에서 고른 화면을 보여준다. 친구와 치는 중에는 바꾸지 않는다. */
function preview(what) {
  if (link && !room?.local) { toast('친구와 치는 중에는 지금 화면만 볼 수 있어요.'); return; }
  goHome();
  sample = false;
  if (what === 'lobby') {
    sample = true;
    room = { code: 'ABCD', host: 0, you: 0, unit: 100, players: [{ ...card(), name: myName() || t('game.guest'), on: true, total: 10000 }, { name: '봇 순이', bot: true, on: true, total: 10000 }] };
    link = { send() {}, close() {} };
    nameBots();
    showLobby();
  } else if (what === 'table') solo(3, false);
  else if (what === 'result') {
    solo(2, false);
    const e = epoch;
    const wait = setInterval(() => {
      if (e !== epoch) { clearInterval(wait); return; }
      if (running || !view) return;
      clearInterval(wait);
      render({ ev: null, state: { ...view, phase: 'over', result: { winner: 0, money: [3200, -3200], parts: [['삼광', 3], ['피 13장', 4], ['1고', 1]], mults: [['흔들기', 2]], losers: [{ seat: 1, baks: ['피박'] }], pay: [32, -32] } } });
    }, 100);
  } else if (what === 'rules') openDialog($('rules'));
  else if (what === 'profile') openProfile();
}
// 서버가 있으면 주소 끝에 #admin 을 붙여 로그인한 탭에서만 꾸미기가 보인다.
// 진짜 보호는 서버가 한다: 모두에게 적용할 때마다 비밀번호를 확인한다.
let adminPw = HAS_SERVER ? tab.get('admin') : '';
const isAdmin = () => adminPw !== null;
const paintAdmin = () => document.body.classList.toggle('admin', isAdmin());
function draft() {
  if (!isAdmin()) return null;
  try { return JSON.parse(saved.get('theme')); } catch { return null; }
}
const siteTheme = () => fetch('theme.json').then((x) => (x.ok ? x.json() : {})).catch(() => ({}));
/** 저장하지 않은 디자인이 있으면 이어서 고친다. 서버의 디자인이 지워졌으면 이 브라우저의 사본을 되살린다. */
async function loadDraft() {
  if (!isAdmin() || !HAS_SERVER) return false;
  const empty = (x) => !['text', 'color', 'layout'].some((k) => Object.keys(x?.[k] ?? {}).length);
  let says = 'admin.unsaved';
  if (!draft()) {
    let last = null;
    try { last = JSON.parse(saved.get('theme-last')); } catch { /* 깨진 저장값은 무시 */ }
    if (empty(last)) return false;
    const site = await fetch('theme.json').then((x) => (x.ok ? x.json() : x.status === 404 ? {} : null)).catch(() => null);
    if (!site || !empty(site)) return false;
    saved.set('theme', JSON.stringify(last));
    says = 'admin.lost';
  }
  setTheme(draft());
  refresh();
  toast(t(says));
  return true;
}
function askAdmin() {
  if (location.hash !== '#admin' || !HAS_SERVER) return;
  history.replaceState(null, '', location.pathname + location.search);
  if (!isAdmin()) openDialog($('admin'));
}
$('admin-form').onsubmit = async (e) => {
  e.preventDefault();
  const pw = $('admin-pw').value;
  let status = 0;
  try { status = (await fetch('admin', { method: 'POST', headers: { 'x-password': encodeURIComponent(pw) } })).status; } catch { /* 아래에서 안내 */ }
  if (status !== 204) { toast(t({ 403: 'admin.wrong', 429: 'admin.many' }[status] ?? 'msg.noserver')); return; }
  adminPw = pw;
  tab.set('admin', pw);
  $('admin-pw').value = '';
  $('admin').close();
  paintAdmin();
  if (!await loadDraft()) toast(t('admin.hello'));
};
// 관리자: 유저를 찾아 확인한 뒤에 냥을 준다
let target = null; // 찾은 유저 { name, no, money }
function paintGive() {
  const n = Number($('give-money').value);
  $('give-see').hidden = !target;
  $('give-see').textContent = target ? t('give.see', { name: target.name, no: target.no, now: have(target.money), after: have(target.money + n) }) : '';
  $('give-go').textContent = target ? t('give.go', { n: have(n) }) : t('give.find');
}
$('give-open').onclick = () => { target = null; $('give-form').reset(); paintGive(); openDialog($('give')); };
for (const id of ['give-who', 'give-money']) $(id).oninput = () => { target = null; paintGive(); }; // 고치면 다시 찾는다
$('give-form').onsubmit = async (e) => {
  e.preventDefault();
  const n = Number($('give-money').value), giving = target, who = $('give-who').value;
  $('give-go').disabled = true;
  let status = 0, r = null;
  try {
    const res = await fetch('give', { method: 'POST', headers: { 'x-password': encodeURIComponent(adminPw ?? '') }, body: JSON.stringify(giving ? { no: giving.no, money: n } : { who }) });
    status = res.status;
    if (res.ok) r = await res.json();
  } catch { status = 0; }
  $('give-go').disabled = false;
  if (r && !giving) target = $('give-who').value === who ? r : null; // 찾는 사이에 고쳤으면 다시 찾는다
  else {
    target = null;
    if (r) { $('give-form').reset(); refreshHub(); }
    toast(r ? t('give.done', { name: r.name, n: have(n) }) : t({ 403: 'admin.wrong', 404: 'give.nobody', 429: 'admin.many' }[status] ?? (giving ? 'give.fail' : 'msg.noserver')));
  }
  paintGive();
};
async function logout() {
  adminPw = null;
  tab.del('admin');
  paintAdmin();
  setTheme(await siteTheme());
  refresh();
}

document.querySelectorAll('[data-edit]').forEach((b) => {
  b.onclick = () => openEditor({ refresh, preview, toast, saved, hasServer: HAS_SERVER, password: () => adminPw, logout, onClose() { if (sample) { sample = false; goHome(); } } });
});

// ---------- 시작 ----------
document.querySelectorAll('.card.back').forEach((c) => { c.innerHTML = backSVG; });
$('fan').innerHTML = '<img src="home-hd.webp" width="378" height="440" alt="">';
collectText();
paintAdmin();
const theme = draft() ?? await siteTheme();
setTheme(theme);
loadProfile({ saved, toast, openDialog, onChange: profileChanged, inGame, reset: resetStats, account: accountTools, money: () => (room?.players[room.you] ? room.players[room.you].total : myMoney()), exp: () => room?.players[room.you]?.exp ?? myExp() });
paintMe();
await loadHub({ saved, toast, openDialog, hasServer: HAS_SERVER, askPass, signedOut, password: () => adminPw, synced: (r, server) => { synced(r, server); if (server) signIn(true); }, enter: (code, watch) => as(() => joinRoom(code, watch)) });
refresh();
if (!HAS_SERVER) {
  document.body.classList.add('no-server');
} else {
  const fromLink = () => {
    const code = location.hash.slice(1).toUpperCase();
    if (!/^[A-Z]{4}$/.test(code) || link) return;
    putCode(code);
    const was = tab.get(`t:${code}`);
    if (was) { joinRoom(code, was === 'watch'); return; } // 새로고침: 바로 제자리로
    if (signed) { joinRoom(code); return; } // 로그인돼 있으면 묻지 않고 입장
    lead = ['home.lead.invite', { code }]; paintLead();
    $(me.name ? 'login-pw' : 'name').focus();
  };
  fromLink();
  addEventListener('hashchange', fromLink);
  askAdmin();
  addEventListener('hashchange', askAdmin);
  loadDraft();
  // 업데이트 노트: 첫 화면으로 들어왔을 때만. 초대 링크나 하던 방으로 들어오면 띄우지 않는다
  if (!location.hash && !link && saved.get('news') !== $('news').dataset.note && !document.querySelector('dialog[open]')) openDialog($('news'));
}
$('news-never').onclick = () => { saved.set('news', $('news').dataset.note); $('news').close(); };
