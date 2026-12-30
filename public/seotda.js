// 섯다 화면. 규칙은 shared/seotda.js, 자리와 냥은 고스톱과 같은 방을 쓴다.
import { t } from './theme.js';
import { cardFace, cardName, backSVG } from './cards.js';
import { avatarImg } from './profile.js';
import { rank, bestPair, judge, explain, ORDER } from './shared/seotda.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

/** 공개된 패 가운데 광땡을 쥔 자리. 없으면 -1 (1·3·8월 광은 한 장씩이라 한 판에 하나뿐이다) */
export const gwangSeat = (s) => s.open.findIndex((o, i) => o && s.picks[i]?.length === 2 && rank(s.picks[i]).name.endsWith('광땡'));

/** 승부 화면의 차례와 시간: 다이한 사람은 한꺼번에, 남은 사람은 약한 패부터 한 명씩, 이긴 사람은 마지막에 연다. 여는 시간은 모두 같다 */
const INTRO = 800, FIRST = 1400, DIED = 800, PEEK = 1600, STEP = 1650, HOLD = 1300; // 한 사람의 패를 오래 쪼다가 확 연 뒤 다음 사람으로 넘어간다
export function showdown(s) {
  const live = s.open.flatMap((o, i) => (o ? [{ seat: i, cards: s.picks[i] }] : []));
  const winner = s.result?.winner ?? judge(live).winner ?? -1;
  const worth = (i) => (i === winner ? Infinity : s.open[i] ? rank(s.picks[i]).v : -1);
  const rows = s.hands.flatMap((h, i) => (h.length ? [i] : [])).sort((a, b) => worth(a) - worth(b)).map((i) => {
    const cards = s.picks[i] ?? (s.hands[i].length > 1 ? bestPair(s.hands[i]) : s.hands[i]);
    return { i, cards, die: s.out[i], won: i === winner, name: cards.length > 1 ? rank(cards).name : '' };
  });
  const fold = !live.length, first = fold ? 1000 : FIRST; // 모두 다이한 판은 '승부!'를 크게 띄우지 않는다
  let at = first + 400;
  if (!fold && rows.some((r) => r.die)) at += DIED - 100; // 다이한 사람의 패부터 열고 시작한다
  for (const r of rows) {
    Object.assign(r, r.die || fold ? { at: first + 400, ms: DIED } : { at, ms: PEEK });
    if (!r.die && live.length) at += STEP;
  }
  const end = Math.max(...rows.map((r) => r.at + r.ms)), gwang = gwangSeat(s) >= 0;
  return { rows, end, gwang, fold, first, wait: gwang ? end + 4000 : end + (live.length ? HOLD : 900) };
}

/** 패를 나눠 주는 시간: 한 사람씩 날아가고, 둘째 장은 내 것만 천천히 열어 본다 */
const FLY = 700, NEXT = 220, OPEN = 1200;
const soft = 'cubic-bezier(.3,.7,.2,1)', still = matchMedia('(prefers-reduced-motion: reduce)');
export const dealTime = (ev, s) => FLY + NEXT * (s.hands.filter((h) => h.length).length - 1) + (ev.type === 'second' && s.you >= 0 && !s.out[s.you] ? OPEN + 300 : 200);

/** hooks: { room(), act, face(i), panels, button, ask, closeAll, overButtons(out), have(n), won(n), paid(n), botNote(out, n), level(out, r) } */
export function createSeotda(hooks) {
  let s = null; // 지금 보이는 상태
  let picked = []; // 세 장 섯다에서 고른 두 장
  let all = false; // 전체 족보를 펼쳐 두었나
  let fresh = false; // 방금 나눈 패는 날아 들어온다
  const name = (i) => hooks.room().players[i]?.name ?? '';
  const mine = () => s.turn === s.you && s.phase !== 'anim';
  const picking = () => s.phase === 'pick' && s.you >= 0 && !s.out[s.you] && !s.picks[s.you];
  /** 버튼 안 좁은 자리에 쓰는 냥 */
  const short = (n) => (n < 100000 ? hooks.have(n) : t('sd.man', { n: (Math.floor(n / 1000) / 10).toLocaleString('ko-KR') }));

  function card(id, k) {
    const c = el('div', `card${id === null ? ' back' : ''}${fresh && k === fresh - 1 ? ' fly' : ''}`);
    c.dataset.k = k;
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

  /** 전체 족보를 접고 편다. 상을 다시 그려도 펼친 채로 남는다 */
  function unfold(on) {
    if (all === on) return;
    all = on;
    const more = $('sd-mine').querySelector('.sd-more'), old = $('sd-mine').querySelector('.sd-all');
    more?.setAttribute('aria-expanded', on);
    if (!on) { old?.remove(); return; }
    const box = more && ladder(Number(more.dataset.place), more.dataset.name);
    if (!box) { all = false; return; }
    box.classList.add('in');
    $('sd-mine').firstElementChild.append(box);
  }
  const arrow = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  /** 센 순서로 늘어놓은 족보 전체와 그 안의 내 패. 앞의 수는 몇 위인지 */
  function ladder(place, name) {
    const box = el('div', 'sd-all'), list = el('ol');
    for (let k = 0, to; k < ORDER.length; k = to + 1) {
      const kind = ORDER[k].match(/^\d(땡|끗)$/)?.[1]; // 9땡~1땡, 8끗~1끗은 한 줄로 묶는다
      to = k;
      while (kind && ORDER[to + 1]?.match(/^\d(땡|끗)$/)?.[1] === kind) to++;
      const mine = place >= k && place <= to, li = el('li', mine ? 'hit' : '');
      li.append(el('i', '', mine || k === to ? (mine ? place : k) + 1 : `${k + 1}~${to + 1}`), el('b', '', mine ? name : k === to ? ORDER[k] : `${ORDER[k]}~${ORDER[to]}`));
      if (mine) li.setAttribute('aria-current', 'true');
      list.append(li);
    }
    const shut = hooks.button('', '', () => unfold(false));
    shut.setAttribute('aria-label', t('sd.all.close'));
    shut.innerHTML = arrow('M5 9l7 7 7-7');
    box.append(list, shut);
    return box;
  }
  document.addEventListener('click', (e) => { if (all && !e.target.closest?.('.sd-all,.sd-more')) unfold(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') unfold(false); });

  /** 내 족보가 어디쯤인지와, 무엇을 이기고 무엇에 지는지 */
  function about(two) {
    const x = explain(two), steps = el('div', 'steps'), says = el('dl', 'says');
    steps.append(...x.list.map((n, k) => el('span', k === x.me ? 'now' : Math.abs(k - x.me) > 1 ? 'far' : '', n)));
    const more = hooks.button('sd-more', '', () => unfold(!all));
    more.innerHTML = arrow('M5 15l7-7 7 7');
    more.setAttribute('aria-label', t('sd.all'));
    more.setAttribute('aria-expanded', all);
    Object.assign(more.dataset, { place: x.place, name: x.list[x.me] });
    steps.append(more);
    for (const k of ['redo', 'win', 'lose']) if (x[k]) says.append(el('dt', k, t(`sd.${k}`)), el('dd', '', x[k]));
    return [steps, says];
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
      const two = i === s.you && !s.out[i] && s.phase !== 'over' && s.hands[i].length > 1 ? (s.picks[i] ?? (picking() ? picked : bestPair(s.hands[i]))) : [];
      if (two.length === 2) row.append(cards, ...about(two)); else row.append(cards, kind);
      box.append(who, row);
      if (all && two.length === 2) { const { place, list, me } = explain(two); box.append(ladder(place, list[me])); } else all = false;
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

  const spots = () => new Map(hooks.panels.flatMap((p, i) => [...(p?.querySelectorAll('.sd-cards .card') ?? [])].map((c) => [`${i}-${c.dataset.k}`, c.getBoundingClientRect()])));
  /** 새 패는 판돈 자리에서 한 사람씩 날아오고, 먼저 받은 패는 제자리로 미끄러진다. 내 둘째 장은 덮인 채 와서 천천히 열린다 */
  function hand(ev, before, tall) {
    if (still.matches) return;
    const m = $('sd-middle').getBoundingClientRect(), base = Math.max(0, s.you), mineBox = hooks.panels[base];
    let at = 0;
    for (let n = 1; n <= s.n; n++) {
      const i = (base + n) % s.n;
      for (const c of hooks.panels[i].querySelectorAll('.sd-cards .card')) {
        const r = c.getBoundingClientRect(), old = before.get(`${i}-${c.dataset.k}`);
        if (!c.classList.contains('fly')) {
          if (old) c.animate([{ transform: `translate(${old.left - r.left}px,${old.top - r.top}px) scale(${old.width / r.width})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: 500, easing: soft });
          continue;
        }
        c.animate([{ transform: `translate(${m.left + m.width / 2 - r.left - r.width / 2}px,${m.top + m.height / 2 - r.top - r.height / 2}px) scale(.6)`, opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: 'none', opacity: 1 }], { duration: FLY, delay: at, easing: soft, fill: 'backwards' });
        if (ev.type === 'second' && i === s.you) {
          const cov = el('i', 'cov deal');
          cov.innerHTML = backSVG;
          cov.style.setProperty('--at', `${at + FLY}ms`);
          cov.style.setProperty('--ms', `${OPEN}ms`);
          c.append(cov);
          for (const x of mineBox.querySelectorAll('.steps,.says')) x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, delay: at + FLY + OPEN - 250, easing: 'ease-out', fill: 'backwards' });
        }
        at += NEXT;
      }
    }
    if (tall && ev.type === 'second') mineBox.animate([{ height: `${tall}px`, overflow: 'visible' }, { height: `${mineBox.offsetHeight}px`, overflow: 'visible' }], { duration: 500, easing: soft });
  }

  const opening = (ev) => ev?.type === 'open' || ev?.type === 'show';
  /** 모두의 패를 한 화면에 모아 둘째 장을 쪼며 공개한다 */
  function reveal(ev) {
    const old = $('seotda').querySelector('.sd-show:not(.bye)');
    if (old) { old.classList.add('bye'); setTimeout(() => old.remove(), 300); }
    if (!opening(ev)) return;
    unfold(false);
    const plan = showdown(s), box = el('div', 'sd-show'), list = el('div', 'rows');
    box.setAttribute('role', 'status');
    if (plan.fold) box.classList.add('fold');
    box.style.setProperty('--end', `${plan.end}ms`);
    box.style.setProperty('--first', `${plan.first}ms`);
    list.append(...plan.rows.map((r, n) => {
      const row = el('div', `row${r.die ? ' die' : ''}${r.won ? ' won' : ''}`), who = el('div', 'who-is'), cards = el('div', 'cards'), kind = el('div', `kind${r.name.length > 5 ? ' long' : ''}`, r.name);
      row.style.setProperty('--in', `${(plan.fold ? 300 : INTRO) + n * 90}ms`);
      row.style.setProperty('--at', `${r.at}ms`);
      row.style.setProperty('--ms', `${r.ms}ms`);
      who.append(avatarImg(hooks.room().players[r.i]?.avatar), el('b', '', name(r.i)));
      cards.append(...r.cards.map((id, k) => {
        const c = card(id, -1), cov = el('i', `cov${k ? ' peek' : ''}`);
        cov.innerHTML = backSVG;
        c.append(cov);
        return c;
      }));
      if (r.die) kind.append(el('small', '', t('sd.die')));
      row.append(who, cards, kind);
      return row;
    }));
    box.append(el('p', 'title', t('sd.show')), list);
    $('seotda').append(box);
    if (plan.gwang) setTimeout(() => { if (box.isConnected) gwang(ev); }, plan.end - 300);
  }

  /** 광땡이 공개되면 패를 잠깐 보여 준 뒤 빛과 함께 크게 띄운다 */
  function gwang(ev) {
    $('seotda').querySelector('.sd-gwang')?.remove();
    if (ev?.type !== 'open') return;
    const i = gwangSeat(s);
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
    hooks.botNote(out, r.bots?.[s.you]);
    const pots = el('div', 'pots');
    room.players.forEach((p, i) => {
      const row = el('div', `pot${i === r.winner ? ' won' : ''}`), nm = el('span', 'nm', p.name), sums = el('span', 'sums');
      const had = s.picks[i] ?? (s.hands[i].length > 1 ? bestPair(s.hands[i]) : null), kind = had?.length === 2 ? rank(had).name : '';
      nm.append(el('small', '', [kind, s.out[i] && t('sd.die')].filter(Boolean).join(' · ')));
      sums.append(el('b', sign(r.money[i]), hooks.won(r.money[i])), el('small', '', t('game.have', { n: hooks.have(p.total) })));
      row.append(hooks.face(i), nm, sums);
      pots.append(row);
    });
    out.push(pots);
    hooks.level(out, r);
    hooks.overButtons(out);
    hooks.ask(`over-sd${room.round}${room.host}${room.players.map((p) => p.name + p.total)}`, out);
  }

  return {
    /** 한 장면을 그린다 */
    render({ ev, state }) {
      if (ev?.type === 'deal') { hooks.closeAll(); unfold(false); }
      s = state;
      if (!ev) $('seotda').classList.remove('showing');
      const dealt = ev?.type === 'deal' || ev?.type === 'second', before = dealt ? spots() : null, tall = dealt ? $('sd-mine').firstElementChild?.offsetHeight : 0;
      fresh = dealt && Math.max(...s.hands.map((h) => h.length));
      if (!picking()) picked = [];
      else if (!picked.length) picked = bestPair(s.hands[s.you]);
      if (opening(ev)) $('sd-actions').querySelectorAll('button').forEach((b) => { b.disabled = true; }); // 상 위의 패는 승부 화면이 덮은 뒤에 바뀐다
      else draw();
      if (dealt) hand(ev, before, tall);
      again(ev);
      gwang(null);
      reveal(ev);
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
