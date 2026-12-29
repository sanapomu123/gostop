// 섯다 화면. 규칙은 shared/seotda.js, 자리와 냥은 고스톱과 같은 방을 쓴다.
import { t } from './theme.js';
import { cardFace, cardName, backSVG } from './cards.js';
import { rank, bestPair } from './shared/seotda.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

/** 공개된 패 가운데 광땡을 쥔 자리. 없으면 -1 (1·3·8월 광은 한 장씩이라 한 판에 하나뿐이다) */
export const gwangSeat = (s) => s.open.findIndex((o, i) => o && s.picks[i]?.length === 2 && rank(s.picks[i]).name.endsWith('광땡'));

/** hooks: { room(), act, face(i), panels, button, ask, closeAll, overButtons(out), have(n), won(n), paid(n) } */
export function createSeotda(hooks) {
  let s = null; // 지금 보이는 상태
  let picked = []; // 세 장 섯다에서 고른 두 장
  let fresh = false; // 방금 나눈 패는 날아 들어온다
  const name = (i) => hooks.room().players[i]?.name ?? '';
  const mine = () => s.turn === s.you && s.phase !== 'anim';
  const picking = () => s.phase === 'pick' && s.you >= 0 && !s.out[s.you] && !s.picks[s.you];
  /** 버튼 안 좁은 자리에 쓰는 냥 */
  const short = (n) => (n < 100000 ? hooks.have(n) : t('sd.man', { n: (Math.floor(n / 1000) / 10).toLocaleString('ko-KR') }));

  function card(id, k) {
    const c = el('div', `card${id === null ? ' back' : ''}${fresh && k === fresh - 1 ? ' fly' : ''}`);
    c.innerHTML = id === null ? backSVG : cardFace(id);
    if (id !== null) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', cardName(id)); }
    return c;
  }

  /** 그 자리에 보여 줄 족보 이름 */
  function rankOf(i) {
    if (s.open[i] && s.picks[i]) return rank(s.picks[i]).name;
    if (i !== s.you || s.hands[i].length < 2) return '';
    const two = s.picks[i] ?? (picking() ? picked : bestPair(s.hands[i]));
    return two.length === 2 ? rank(two).name : '';
  }

  function panel(i, big) {
    const p = hooks.room().players[i] ?? { name: '', on: true, total: 0 };
    const over = s.phase === 'over', live = !over && (s.phase === 'pick' ? !s.out[i] && !s.picks[i] : s.turn === i && !s.open[i]);
    const box = el('div', `seat${live ? ' turn' : ''}${s.out[i] ? ' die' : ''}${over && s.result.winner === i ? ' won' : ''}`);
    const who = el('div', 'sd-who');
    who.append(hooks.face(i), el('b', '', p.name));
    const cards = el('div', 'sd-cards');
    const used = s.picks[i]?.length ? s.picks[i] : null;
    cards.append(...s.hands[i].map((id, k) => {
      if (big && picking()) {
        const b = hooks.button(`card${picked.includes(id) ? ' picked' : ''}`, '', () => {
          picked = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id].slice(-2);
          fresh = false;
          draw();
        });
        b.innerHTML = cardFace(id);
        b.setAttribute('aria-label', cardName(id));
        b.setAttribute('aria-pressed', picked.includes(id));
        return b;
      }
      const c = card(id, k);
      if (used && !used.includes(id)) c.classList.add('unused');
      return c;
    }));
    const said = s.said[i], tag = el('i', `say ${said}`, said ? t(`sd.${said}`) : !p.on ? t('game.off') : '');
    const bet = el('span', 'bet', hooks.have(s.commit[i])), kind = el('span', 'kind', rankOf(i));
    if (big) {
      who.append(tag, bet);
      const row = el('div', 'sd-hand');
      row.append(cards, kind);
      box.append(who, row);
    } else {
      const foot = el('div', 'sd-foot');
      foot.append(s.open[i] ? kind : tag);
      box.append(who, bet, cards, foot);
    }
    hooks.panels[i] = box;
    return box;
  }

  function actions() {
    if (picking()) {
      const go = hooks.button('main', t('sd.use'), () => hooks.act({ type: 'pick', cards: picked }));
      go.disabled = picked.length !== 2;
      return [go];
    }
    const bets = (mine() && s.phase === 'bet' && s.bets) || {};
    const free = 'check' in bets || !('call' in bets);
    const list = [['allin', 'main'], ['half', 'second'], [bets.double ? 'double' : 'bbing', 'second'], [free ? 'check' : 'call', 'second'], ['die', 'plain']];
    return list.map(([type, cls]) => {
      const b = hooks.button(cls, t(`sd.${type}`), () => hooks.act({ type }));
      if (bets[type]) b.append(el('small', '', short(bets[type])));
      b.disabled = type === 'die' ? !s.bets || !mine() : !(type in bets);
      return b;
    });
  }

  function draw() {
    const base = Math.max(0, s.you);
    $('seotda').dataset.n = s.n;
    $('seotda').dataset.cards = s.cards;
    $('sd-opps').replaceChildren(...Array.from({ length: s.n - 1 }, (_, i) => panel((base + i + 1) % s.n, false)));
    $('sd-mine').replaceChildren(panel(base, true));
    $('sd-pot').textContent = hooks.have(s.pot);
    $('sd-help').textContent = picking() ? t('sd.help.pick') : mine() && s.bets?.call ? t('sd.help.call', { n: hooks.have(s.bets.call) }) : '';
    $('sd-actions').replaceChildren(...actions());
    $('sd-actions').hidden = s.you < 0;
  }

  /** 다시 치는 까닭을 가운데에 크게 알린다 */
  function again(ev) {
    $('sd-middle').querySelector('.shook')?.remove();
    if (ev?.type !== 'again') return;
    const box = el('div', 'shook');
    box.setAttribute('role', 'status');
    box.append(el('p', 'won', t(ev.text === '비김' ? 'sd.tie' : `sd.${ev.text === '구사' ? 're' : 'bigre'}`)), el('p', 'who-is', t('sd.again')));
    $('sd-middle').append(box);
  }

  /** 광땡이 공개되면 패를 잠깐 보여 준 뒤 빛과 함께 크게 띄운다 */
  function gwang(ev) {
    $('seotda').querySelector('.sd-gwang')?.remove();
    const i = ev?.type === 'open' ? gwangSeat(s) : -1;
    if (i < 0) return;
    const kind = rank(s.picks[i]).name, box = el('div', `sd-gwang${kind === '38광땡' ? ' top' : ''}`), cards = el('div', 'cards');
    box.setAttribute('role', 'status');
    cards.append(...s.picks[i].map((id) => card(id)));
    box.append(el('i', 'glow'), cards, el('p', 'won', `${kind}!`), el('p', 'who-is', name(i)));
    $('seotda').append(box);
  }

  function showOver() {
    const r = s.result, room = hooks.room();
    if (!room.local && s.you >= 0) hooks.paid(room.players[s.you].total);
    const sign = (n) => (n > 0 ? 'plus' : n < 0 ? 'minus' : '');
    const mineWon = r.money[s.you < 0 ? r.winner : s.you];
    const out = [el('h2', '', r.winner === s.you ? t('result.win') : t('result.lose', { name: name(r.winner) })), el('p', `big ${sign(mineWon)}`, hooks.won(mineWon))];
    if (r.bots[s.you]) out.push(el('p', 'sd-bots', t(r.bots[s.you] > 0 ? 'sd.bots' : 'sd.bots.lost', { n: hooks.have(Math.abs(r.bots[s.you])) })));
    const pots = el('div', 'pots');
    room.players.forEach((p, i) => {
      const row = el('div', `pot${i === r.winner ? ' won' : ''}`), nm = el('span', 'nm', p.name), sums = el('span', 'sums');
      nm.append(el('small', '', r.names[i] || (s.out[i] ? t('sd.die') : '')));
      sums.append(el('b', sign(r.money[i]), hooks.won(r.money[i])), el('small', '', t('game.have', { n: hooks.have(p.total) })));
      row.append(hooks.face(i), nm, sums);
      pots.append(row);
    });
    out.push(pots);
    hooks.overButtons(out);
    hooks.ask(`over-sd${room.round}${room.host}${room.players.map((p) => p.name + p.total)}`, out);
  }

  return {
    /** 한 장면을 그린다 */
    render({ ev, state }) {
      if (ev?.type === 'deal') hooks.closeAll();
      s = state;
      const dealt = ev?.type === 'deal' || ev?.type === 'second';
      fresh = dealt && Math.max(...s.hands.map((h) => h.length));
      if (!picking()) picked = [];
      else if (!picked.length) picked = bestPair(s.hands[s.you]);
      draw();
      again(ev);
      gwang(ev);
      if (s.phase === 'over') showOver();
    },
    status() {
      if (!s) return '';
      if (s.phase === 'over') return t('game.over');
      if (s.phase === 'pick') return t(picking() ? 'sd.help.pick' : 'sd.picking');
      return s.turn === s.you ? t('game.myturn') : t('game.turn', { name: name(s.turn) });
    },
  };
}
