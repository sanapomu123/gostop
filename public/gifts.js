// 기프티콘 진열대와 내 기프티콘, 관리자 등록 화면. 사진은 이 브라우저에서 줄이고 위치 정보를 떼어 올린다.
import { t } from './theme.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const btn = (textContent, onclick, className) => el('button', { type: 'button', textContent, onclick, className });
const BOX = '<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M12 36h56v34H12z" fill="#c4212b"/><path d="M8 24h64v14H8z" fill="#de4846"/><path d="M34 24h12v46H34z" fill="#f2b82e"/><path d="M40 24c-6-14-22-14-20-5 1 5 12 5 20 5zm0 0c6-14 22-14 20-5-1 5-12 5-20 5z" fill="none" stroke="#f2b82e" stroke-width="5"/></svg>';
const PAGE = 4; // 한 쪽에 보이는 기프티콘. 더 있으면 옆으로 넘긴다
const dot = (d) => d.replaceAll('-', '.');
/** 직접 친 날짜(20270131, 270131, 2027.1.31)를 2027-01-31 로. 비었으면 '', 없는 날짜면 null */
export function typedDate(s) {
  const text = s.trim();
  if (!text) return '';
  const m = text.match(/^(\d{4}|\d{2})(\d{2})(\d{2})$/) ?? text.match(/^(\d{4}|\d{2})\D+(\d{1,2})\D+(\d{1,2})\D*$/);
  if (!m) return null;
  const iso = [m[1].padStart(4, '20'), m[2].padStart(2, '0'), m[3].padStart(2, '0')].join('-'), d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === iso ? iso : null;
}

export function createGifts({ ask, again, nyang, money, toast, openDialog, password }) {
  let view = { shelf: [], mine: [] };
  const picture = (g, onclick) => {
    const box = onclick ? el('button', { type: 'button', className: 'gift-pic', onclick, ariaLabel: t('gift.info', { name: g.name }) }) : el('span', { className: 'gift-pic' });
    if (g.pic) box.append(el('img', { src: `gifts/${g.id}?v=${g.rev ?? 0}`, alt: '', loading: 'lazy' })); else box.innerHTML = BOX;
    return box;
  };
  const valid = (g) => (g.until ? [el('small', { textContent: t('gift.valid', { d: dot(g.until) }) })] : []);
  /** 진열대의 그림을 누르면 사용처와 유효 기간을 보여 준다 */
  function info(g) {
    const d = $('gift-info'), [place, until] = d.querySelectorAll('dd');
    d.querySelector('h2').textContent = g.name;
    d.querySelector('.gift-pic').replaceWith(picture(g));
    place.textContent = g.place || t('gift.noplace');
    until.textContent = g.until ? t('gift.valid', { d: dot(g.until) }) : t('gift.nountil');
    openDialog(d);
  }
  /** 두 번 눌러야 하는 버튼 */
  const twice = (text, sure, fn, cls) => {
    const b = btn(text, () => {
      if (b.dataset.sure) { b.disabled = true; fn(b); return; }
      b.dataset.sure = 1; b.textContent = sure;
      setTimeout(() => { if (!b.disabled) { delete b.dataset.sure; b.textContent = text; } }, 4000);
    }, cls);
    return b;
  };

  function paint() {
    const have = money();
    const cards = view.shelf.map((g) => {
      const off = g.sold || g.late;
      const get = off || have < g.price
        ? el('button', { type: 'button', disabled: true, className: 'plain', textContent: t(g.sold ? 'gift.soldout' : g.late ? 'gift.late' : 'gift.short') })
        : twice(t('gift.get'), t('gift.sure'), () => buy(g), 'get');
      return el('article', { className: off ? 'gift off' : 'gift' }, picture(g, () => info(g)), el('b', { textContent: g.name }), el('i', { textContent: nyang(g.price) }), get,
        ...(off ? [el('span', { className: 'stamp', textContent: t(g.sold ? 'gift.sold' : 'gift.late') })] : []));
    });
    const shelf = $('shelf'), at = shelf.scrollLeft, pages = [];
    for (let i = 0; i < cards.length; i += PAGE) pages.push(el('div', { className: 'page' }, ...cards.slice(i, i + PAGE)));
    shelf.replaceChildren(...(pages.length ? pages : [el('p', { className: 'soon', textContent: t('gift.none') })]));
    shelf.scrollLeft = at;
    $('pager').hidden = pages.length < 2;
    turned();
    $('my-gifts').replaceChildren(...view.mine.map((g) => el('article', { className: 'my-gift' }, picture(g),
      el('div', {}, el('b', { textContent: g.name }), ...valid(g), el('small', { textContent: t('gift.when', { d: dot(new Date(g.bought + 9 * 3600e3).toISOString().slice(0, 10)) }) })), btn(t('gift.look'), () => look(g), 'second'))),
    ...(view.mine.length ? [] : [el('p', { className: 'soon', textContent: t('gift.mine.none') })]));
  }
  /** 몇 쪽을 보고 있는지 */
  const page = () => Math.round($('shelf').scrollLeft / ($('shelf').clientWidth || 1));
  function turned() {
    const n = $('shelf').children.length, i = page(), [prev, now, next] = $('pager').children;
    now.textContent = `${i + 1} / ${n}`;
    prev.disabled = i <= 0; next.disabled = i >= n - 1;
  }
  const go = (d) => $('shelf').scrollTo({ left: (page() + d) * $('shelf').clientWidth, behavior: 'smooth' });
  $('shelf').onscroll = turned;
  $('pager').firstElementChild.onclick = () => go(-1);
  $('pager').lastElementChild.onclick = () => go(1);

  async function open() {
    $('gift-admin').hidden = !ask || !password();
    const r = ask && await ask({ op: 'gifts' }, again);
    if (r) { view = r; money(r.money); }
    paint();
  }
  async function buy(g) {
    const r = await ask({ op: 'buy', id: g.id }, again);
    if (r) {
      money(r.money);
      if (r.photo) show(r, t('gift.got'));
    }
    open();
  }
  async function look(g) {
    const r = await ask({ op: 'photo', id: g.id }, again);
    if (r) show({ ...g, ...r }, g.name);
  }
  function show(g, title) {
    const d = $('gift-got'), src = `data:image/jpeg;base64,${g.photo}`, [img, name, until] = d.querySelector('.ticket').children;
    d.querySelector('h2').textContent = title;
    Object.assign(img, { src, alt: g.name });
    name.textContent = g.name;
    until.textContent = [g.place, g.until && t('gift.valid', { d: dot(g.until) })].filter(Boolean).join(' · ');
    Object.assign($('gift-save'), { href: src, download: `${g.name}.jpg` });
    openDialog(d);
  }

  // ---------- 관리자 ----------
  const files = { pic: null, photo: null };
  let fixing = null; // 고치는 중인 기프티콘
  const manage = (method, id = '', body) => fetch(`gifts${id && `/${id}`}`, { method, body, headers: { 'x-password': encodeURIComponent(password() ?? '') } }).catch(() => ({ ok: false, status: 0 }));
  /** 긴 변을 max 로 줄인 JPEG(base64). 다시 그리므로 사진에 적힌 위치 정보도 빠진다. */
  async function shrink(file, max, quality) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = el('canvas', { width: Math.max(1, Math.round(img.naturalWidth * k)), height: Math.max(1, Math.round(img.naturalHeight * k)) }), x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', quality).split(',')[1];
    } finally { URL.revokeObjectURL(url); }
  }
  // 일러스트를 고르면 진열용 그림이 되고, 상품 이름이 비어 있으면 이름도 채운다. 사진을 직접 올리면 그 사진을 쓴다
  let kind = '', art = null, named = '';
  const mark = () => $('arts').childNodes.forEach((b) => b.setAttribute('aria-pressed', b.title === art?.name));
  async function drawArts() {
    const { GIFT_ART } = await import('./gift-art.js');
    kind ||= Object.keys(GIFT_ART)[0];
    $('art-kinds').replaceChildren(...Object.keys(GIFT_ART).map((k) => {
      const b = btn(k, () => { kind = k; drawArts(); });
      b.setAttribute('aria-pressed', k === kind);
      return b;
    }));
    $('arts').replaceChildren(...GIFT_ART[kind].map((a) => {
      const b = btn('', async () => {
        art = a; mark();
        const data = await shrink(new Blob([a.svg], { type: 'image/svg+xml' }), 480, 0.9).catch(() => null);
        if (art !== a) return; // 그새 다른 그림을 골랐다
        if (!data) { art = null; mark(); toast(t('msg.giftfail')); return; }
        drop('pic', data);
        if (!$('gift-name').value || $('gift-name').value === named) $('gift-name').value = named = a.name;
      });
      b.innerHTML = a.svg;
      b.title = a.name;
      b.setAttribute('aria-label', a.name);
      return b;
    }));
    mark();
  }
  function drop(key, data) {
    files[key] = data;
    $(`gift-${key}`).parentElement.querySelector('.see').replaceChildren(...(data ? [el('img', { src: `data:image/jpeg;base64,${data}`, alt: '' })] : ['＋']));
  }
  for (const [key, max, q] of [['pic', 480, 0.85], ['photo', 1800, 0.93]]) {
    $(`gift-${key}`).onchange = async (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try { const data = await shrink(file, max, q); if (key === 'pic') { art = null; mark(); } drop(key, data); } catch { toast(t('gift.badphoto')); }
    };
  }
  async function listed() {
    const r = await manage('GET');
    if (!r.ok) { toast(t(r.status === 403 ? 'admin.wrong' : 'msg.giftfail')); return; }
    $('gift-warn').hidden = r.headers.get('x-keep') === 'yes';
    $('gift-list').replaceChildren(...(await r.json()).map((g) => el('article', { className: 'my-gift' }, picture(g),
      el('div', {}, el('b', { textContent: g.name }), el('small', { textContent: nyang(g.price) }), ...(g.place ? [el('small', { textContent: g.place })] : []), ...valid(g), el('small', { textContent: g.buyer === null ? t('gift.onsale') : t('gift.buyer', { name: g.buyer }) })),
      el('span', { className: 'acts' }, btn(t('gift.edit'), () => fix(g), 'second'), twice(t('gift.drop'), t('gift.drop.sure'), async () => { if (!(await manage('DELETE', g.id)).ok) toast(t('msg.giftfail')); if (fixing?.id === g.id) clear(); listed(); open(); }, 'plain')))));
  }
  /** 새로 등록하는 빈 화면으로, g 를 주면 그 기프티콘을 고치는 화면으로 */
  function clear(g = null) {
    fixing = g; art = null; named = '';
    mark(); drop('pic', null); drop('photo', null);
    $('gift-form').reset();
    $('gift-new').querySelector('h2').textContent = t(g ? 'gift.edit.title' : 'gift.new');
    $('gift-add').textContent = t(g ? 'gift.edit.save' : 'gift.add');
    $('gift-stop').hidden = $('gift-keep').hidden = !g;
    $('gift-price').disabled = !!g?.buyer; // 이미 팔린 가격은 바꾸지 않는다
  }
  function fix(g) {
    clear(g);
    $('gift-name').value = g.name;
    $('gift-price').value = g.price;
    $('gift-place').value = g.place ?? '';
    $('gift-until').value = g.until ? dot(g.until) : '';
    if (g.pic) $('gift-pic').parentElement.querySelector('.see').replaceChildren(el('img', { src: `gifts/${g.id}?v=${g.rev}`, alt: '' }));
    $('gift-photo').parentElement.querySelector('.see').replaceChildren(el('small', { textContent: t('gift.edit.kept') }));
    $('gift-new').scrollTop = 0;
  }
  $('gift-stop').onclick = () => clear();
  $('gift-admin').onclick = () => { clear(); drawArts().catch(() => toast(t('msg.giftfail'))); $('gift-list').replaceChildren(); openDialog($('gift-new')); listed(); };
  $('gift-until').onchange = (e) => { const d = typedDate(e.target.value); if (d) e.target.value = dot(d); }; // 다 치면 2027.01.31 로 보여 준다
  $('gift-form').onsubmit = async (e) => {
    e.preventDefault();
    const until = typedDate($('gift-until').value);
    if (until === null) { toast(t('gift.baddate')); $('gift-until').focus(); return; }
    if (!files.photo && !fixing) { toast(t('gift.needphoto')); return; }
    $('gift-add').disabled = true;
    const was = fixing, r = await manage(was ? 'PUT' : 'POST', was?.id, JSON.stringify({ name: $('gift-name').value, price: Number($('gift-price').value), until, place: $('gift-place').value, ...files }));
    $('gift-add').disabled = false;
    if (!r.ok) { toast(t(r.status === 403 ? 'admin.wrong' : 'msg.giftfail')); return; }
    clear();
    toast(t(was ? 'gift.edited' : 'gift.added'));
    listed(); open();
  };
  return { open };
}
