// 카보 화면. 카드를 누르면 고르고, 아래 버튼으로 할 일을 정한다.
import { t } from './theme.js';
import { POWER } from './shared/cabo.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const still = matchMedia('(prefers-reduced-motion: reduce)');

/** hooks: { room(), act, face(i), panels, button, ask, closeAll, overButtons(out) } */
export function createCabo(hooks) {
  let s = null; // 지금 보이는 상태
  let picked = []; // 고른 카드 'owner:slot'
  let step = '';
  const nodes = new Map(); // u → 카드
  const name = (i) => hooks.room().players[i]?.name ?? '';
  const mine = () => s.turn === s.you && s.phase !== 'anim';
  const peeking = () => s.phase === 'peek' && s.you >= 0 && !s.ready[s.you];

  function paint(node, c) {
    const up = c.v !== null && c.v !== undefined;
    const face = up ? `${c.v}` : '';
    if (node.dataset.face !== face) {
      node.dataset.face = face;
      node.replaceChildren(...(up ? [el('b', '', c.v), el('small', '', POWER(c.v) ? t(`cabo.${POWER(c.v)}`) : '')] : []));
    }
    node.className = `cc${up ? ` up p-${POWER(c.v) ?? (c.v === 0 ? 'zero' : c.v === 13 ? 'high' : 'none')}` : ''}${c.open ? ' open' : ''}`;
    return node;
  }
  function cardNode(c) {
    let n = nodes.get(c.u);
    if (!n) { n = el('button', 'cc'); n.type = 'button'; nodes.set(c.u, n); }
    n.onclick = null;
    n.disabled = true;
    return paint(n, c);
  }

  /** 지금 이 카드를 고를 수 있는가 */
  function can(owner, slot) {
    if (peeking()) return owner === s.you && !s.peeks[s.you];
    if (!mine()) return false;
    if (s.phase === 'drawn') return owner === s.you;
    if (s.phase !== 'power') return false;
    if (s.power === 'peek') return owner === s.you;
    if (s.power === 'spy') return owner !== s.you;
    return owner === s.you || owner !== s.caller;
  }
  function tap(owner, slot) {
    const k = `${owner}:${slot}`;
    if (s.phase === 'power' && s.power !== 'trade') { hooks.act({ type: 'look', owner, slot }); return; }
    if (picked.includes(k)) picked = picked.filter((x) => x !== k);
    else if (s.phase === 'power') picked = [...picked.filter((x) => (Number(x.split(':')[0]) === s.you) !== (owner === s.you)), k];
    else picked = [...picked, k];
    if (s.phase === 'peek' && picked.length === 2) { hooks.act({ type: 'peek', slots: slotsOf(s.you) }); return; }
    draw();
  }
  const slotsOf = (owner) => picked.map((k) => k.split(':').map(Number)).filter(([o]) => o === owner).map(([, i]) => i);

  function panel(i) {
    const p = hooks.room().players[i] ?? { name: '', on: true };
    const box = el('div', `seat${s.phase !== 'over' && (s.phase === 'peek' ? !s.ready[i] : s.turn === i) ? ' turn' : ''}`);
    const who = el('div', 'who');
    who.append(hooks.face(i), el('b', '', p.name), el('span', 'pt', t('cabo.points', { n: s.totals[i] })));
    if (s.caller === i) who.append(el('i', '', t('cabo.called')));
    if (!p.on) who.append(el('i', '', t('game.off')));
    const row = el('div', 'c-row');
    row.style.setProperty('--n', Math.max(4, s.hands[i].length));
    row.append(...s.hands[i].map((c, k) => {
      const n = cardNode(c);
      const id = `${i}:${k}`;
      n.setAttribute('aria-label', t(c.v === null ? 'cabo.card' : 'cabo.cardv', { name: p.name, n: k + 1, v: c.v }));
      if (can(i, k)) { n.disabled = false; n.classList.add('can'); n.onclick = () => tap(i, k); }
      n.classList.toggle('picked', picked.includes(id));
      n.setAttribute('aria-pressed', picked.includes(id));
      n.classList.toggle('looked', s.look?.owner === i && s.look.slot === k);
      return n;
    }));
    box.append(who, row);
    hooks.panels[i] = box;
    return box;
  }

  function actions() {
    const b = hooks.button;
    if (peeking() && s.peeks[s.you]) return [b('main', t('cabo.ready'), () => hooks.act({ type: 'ok' }))];
    if (!mine() || s.phase === 'peek') return [];
    if (s.phase === 'turn') {
      const list = [b('second', t('cabo.draw'), () => hooks.act({ type: 'draw' })), b('plain', t('cabo.take', { v: s.pile.v }), () => hooks.act({ type: 'take' }))];
      if (s.caller < 0) list.push(b('main', t('cabo.call'), () => hooks.act({ type: 'cabo' })));
      return list;
    }
    if (s.phase === 'drawn') {
      const swap = b('main', t('cabo.swap', { n: picked.length }), () => hooks.act({ type: 'swap', slots: slotsOf(s.you) }));
      swap.disabled = !picked.length;
      if (s.drawn.pile) return [b('plain', t('cabo.back'), () => hooks.act({ type: 'back' })), swap];
      const p = POWER(s.drawn.card.v);
      return [b('second', p ? t('cabo.discard.power', { power: t(`cabo.${p}`) }) : t('cabo.discard'), () => hooks.act({ type: 'discard' })), swap];
    }
    if (s.phase === 'look') return [b('main', t('cabo.ok'), () => hooks.act({ type: 'ok' }))];
    if (s.phase === 'power') {
      const list = [b('plain', t('cabo.skip'), () => hooks.act({ type: 'skip' }))];
      if (s.power === 'trade') {
        const other = picked.map((k) => k.split(':').map(Number)).find(([o]) => o !== s.you);
        const own = slotsOf(s.you)[0];
        const go = b('main', t('cabo.trade.go'), () => hooks.act({ type: 'trade', slot: own, owner: other[0], other: other[1] }));
        go.disabled = own === undefined || !other;
        list.push(go);
      }
      return list;
    }
    return [];
  }

  function help() {
    if (s.phase === 'peek') return t(s.you < 0 || s.ready[s.you] ? 'cabo.help.wait' : s.peeks[s.you] ? 'cabo.help.learn' : 'cabo.help.peek');
    if (!mine()) return '';
    if (s.phase === 'drawn') return t(s.drawn.pile ? 'cabo.help.taken' : 'cabo.help.drawn');
    return t(s.phase === 'power' ? (s.power === 'peek' ? 'cabo.help.peek.own' : `cabo.help.${s.power}`) : s.phase === 'look' ? 'cabo.help.look' : s.caller >= 0 ? 'cabo.help.last' : 'cabo.help.turn');
  }

  function draw() {
    const rects = new Map();
    for (const [u, n] of nodes) if (n.isConnected) rects.set(u, n.getBoundingClientRect());
    const deck = $('c-deck').getBoundingClientRect();
    const base = Math.max(0, s.you);
    $('cabo').dataset.n = s.n;
    $('c-opps').replaceChildren(...Array.from({ length: s.n - 1 }, (_, i) => panel((base + i + 1) % s.n)));
    $('c-mine').replaceChildren(panel(base));
    const free = mine() && s.phase === 'turn';
    $('c-deck').disabled = !free;
    $('c-deck').onclick = () => hooks.act({ type: 'draw' });
    $('c-deck-n').textContent = t('cabo.deck', { n: s.deck });
    const pile = s.pile ? cardNode(s.pile) : el('span', 'cc empty');
    if (s.pile && free) { pile.disabled = false; pile.classList.add('can'); pile.onclick = () => hooks.act({ type: 'take' }); }
    $('c-pile').replaceChildren(pile);
    $('c-drawn').replaceChildren(s.drawn ? cardNode(s.drawn.card) : el('span', 'cc empty'));
    $('c-help').textContent = help();
    $('c-actions').replaceChildren(...actions());
    for (const [u, n] of nodes) if (!n.isConnected) nodes.delete(u);
    if (still.matches || document.hidden) return;
    for (const [u, n] of nodes) {
      const a = rects.get(u) ?? deck, z = n.getBoundingClientRect();
      if (!a.width || !z.width) continue;
      const dx = a.left + a.width / 2 - z.left - z.width / 2, dy = a.top + a.height / 2 - z.top - z.height / 2;
      if (Math.abs(dx) + Math.abs(dy) < 2) continue;
      n.animate([{ transform: `translate(${dx}px,${dy}px) scale(${a.width / z.width})`, zIndex: 20 }, { transform: 'none', zIndex: 20 }], { duration: 380, easing: 'cubic-bezier(.2,.8,.3,1)' });
    }
  }

  function showOver() {
    const r = s.result, room = hooks.room();
    const out = [];
    const names = (list) => list.map(name).join(', ');
    out.push(el('h2', '', t(r.match ? 'cabo.champ' : 'cabo.win', { name: names(r.match ? r.champs : r.winners) })));
    if (r.moon >= 0) out.push(el('p', '', t('cabo.moon', { name: name(r.moon) })));
    else if (r.caller >= 0 && r.scores[r.caller]) out.push(el('p', '', t('cabo.missed', { name: name(r.caller) })));
    const table = el('table');
    const head = table.insertRow();
    for (const k of ['name', 'cards', 'score', 'total']) head.append(el('td', k === 'name' ? '' : 'num', t(`cabo.col.${k}`)));
    r.scores.forEach((v, i) => {
      const tr = table.insertRow();
      tr.append(el('td', '', name(i)), el('td', 'num', `${r.cards[i].join(' ')} = ${r.sums[i]}`), el('td', 'num', `+${v}`), el('td', 'num', s.totals[i]));
    });
    out.push(table);
    hooks.overButtons(out, r.match ? 'cabo.newgame' : 'cabo.next');
    hooks.ask(`over-cabo${room.round}${room.host}${room.players.map((p) => p.name)}`, out);
  }

  const SAYS = { cabo: 'cabo', fail: 'fail', trade: 'trade', spy: 'spy', peek: 'peek', take: 'take', draw: 'draw', discard: 'discard', swap: 'swap', begin: 'begin', reveal: 'reveal' };
  return {
    /** 한 장면을 그린다. 메뉴 줄에 잠깐 띄울 말을 돌려준다. */
    render({ ev, state }) {
      if (ev?.type === 'deal') { hooks.closeAll(); nodes.clear(); }
      s = state;
      const now = `${s.phase}${s.turn}${s.power}${ev?.type ?? ''}`;
      if (now !== step) picked = [];
      step = now;
      draw();
      if (s.phase === 'over') showOver();
      return ev && SAYS[ev.type] ? t(`cabo.say.${SAYS[ev.type]}`, { name: name(ev.seat), other: name(ev.owner), n: ev.count }) : '';
    },
    status() {
      if (!s) return '';
      if (s.phase === 'over') return t('game.over');
      if (s.phase === 'peek') return t('cabo.start');
      return s.turn === s.you ? t('game.myturn') : t('game.turn', { name: name(s.turn) });
    },
  };
}
