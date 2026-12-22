// 꾸미기 편집기: 바꾸면 내 화면에 바로 보이고, '저장'을 누르면 사이트 전체에 적용된다.
import { COLORS, PRESETS, LAYOUT, ZONES, GROUPS, TEXT, current, get, setTheme, cleanTheme } from './theme.js';

const box = document.getElementById('editor');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const btn = (text, onclick, className = '') => el('button', { type: 'button', textContent: text, onclick, className });

let app;
let tab = 'text';
let query = '';
let opened = new Set(['home']);
let undo = [];
let lastEdit = { key: '', at: 0 };

const snapshot = () => structuredClone({ text: current.text, color: current.color, layout: current.layout });
function remember(key) {
  // 한 칸을 이어서 고치는 동안은 되돌리기 한 번으로 묶는다
  if (key !== lastEdit.key || Date.now() - lastEdit.at > 1500) undo = [...undo.slice(-49), snapshot()];
  lastEdit = { key, at: Date.now() };
}
function store() {
  app.saved.set('theme', JSON.stringify(snapshot()));
  if (app.saved.get('theme') === null) app.toast('이 브라우저에는 저장할 수 없어요. ‘설정 복사’로 보관해 주세요.');
  app.refresh();
  box.querySelector('#e-undo').disabled = !undo.length;
  paintSave();
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const defaultOf = (part, key) => (part === 'text' ? TEXT[key] : (part === 'color' ? COLORS : LAYOUT)[key][1]);
function change(part, key, value) {
  remember(`${part}.${key}`);
  if (same(value, defaultOf(part, key))) delete current[part][key];
  else current[part][key] = value;
  store();
}
function replace(theme) { remember(`all${Date.now()}`); setTheme(theme); store(); paint(); }

function field(part, key, label, control, wide) {
  const f = el('div', { className: 'e-f' });
  f.dataset.key = key;
  const id = `e-${part}-${key.replace(/[^\w가-힣]/g, '-')}`;
  const input = control.matches('input,select,textarea') ? control : null;
  if (input) input.id = id;
  const name = el(input ? 'label' : 'span', { textContent: label });
  if (input) name.htmlFor = id;
  const reset = btn('원래대로', () => { change(part, key, defaultOf(part, key)); paint(); }, 'undo');
  const mark = () => { reset.hidden = same(get(part, key), defaultOf(part, key)); };
  mark();
  f.addEventListener('input', mark);
  f.addEventListener('click', mark);
  if (wide) { control.classList.add('wide'); f.append(name, reset, control); } else f.append(name, el('span', { className: 'e-row' }, reset, control));
  return f;
}

// ---------- 문구 ----------
const where = (k) => k.split('.')[0];
function textTab() {
  const list = el('div');
  const draw = () => {
    const q = query.trim();
    list.replaceChildren(...Object.entries(GROUPS).map(([g, name]) => {
      const keys = Object.keys(TEXT).filter((k) => where(k) === g && (!q || TEXT[k].includes(q) || get('text', k).includes(q)));
      if (!keys.length) return '';
      const d = el('details', { open: !!q || opened.has(g) }, el('summary', { textContent: `${name} (${keys.length})` }));
      const fill = () => {
        if (d.childElementCount > 1) return;
        d.append(...keys.map((k) => {
          const long = TEXT[k].length > 24;
          const input = el(long ? 'textarea' : 'input', { value: get('text', k), maxLength: 500 });
          if (long) input.rows = 3;
          input.oninput = () => change('text', k, input.value);
          return field('text', k, TEXT[k], input, true);
        }));
      };
      if (d.open) fill();
      d.ontoggle = () => { if (!q) opened[d.open ? 'add' : 'delete'](g); if (d.open) fill(); };
      return d;
    }));
  };
  const search = el('input', { type: 'search', id: 'e-search', value: query, placeholder: '문구 찾기' });
  search.setAttribute('aria-label', '문구 찾기');
  search.oninput = () => { query = search.value; draw(); };
  draw();
  return [
    btn('화면에서 눌러 고르기', pick),
    search,
    el('small', { textContent: '{name}, {n} 같은 괄호는 이름이나 숫자가 들어갈 자리예요. 비워 두면 그 문구가 사라져요.' }),
    list,
  ];
}

/** 다음에 누른 글씨의 입력칸을 찾아 준다. */
function pick() {
  document.body.classList.add('picking');
  app.toast('바꾸고 싶은 글씨를 화면에서 누르세요.');
  const done = (e) => {
    if (box.contains(e.target)) { stop(); return; }
    e.preventDefault();
    e.stopPropagation();
    if (e.type !== 'click') return;
    stop();
    const key = findKey(e.target);
    if (!key) { app.toast('여기에는 바꿀 문구가 없어요.'); return; }
    query = '';
    opened.add(where(key));
    paint();
    const f = [...box.querySelectorAll('.e-f')].find((x) => x.dataset.key === key);
    f.classList.add('found');
    f.scrollIntoView({ block: 'center' });
    f.querySelector('input,textarea').focus({ preventScroll: true });
  };
  const kinds = ['pointerdown', 'mousedown', 'click'];
  const stop = () => { document.body.classList.remove('picking'); kinds.forEach((k) => removeEventListener(k, done, true)); };
  // 이 버튼을 누른 클릭이 끝난 다음부터 듣는다
  setTimeout(() => kinds.forEach((k) => addEventListener(k, done, true)));
}
function findKey(node) {
  const e = node.closest('[data-t],[data-t-ph]');
  if (e) return e.dataset.t ?? e.dataset.tPh;
  if (node.id === 'lead') return Object.keys(TEXT).find((k) => k.startsWith('home.lead') && matches(k, node.textContent));
  const s = node.textContent.trim();
  if (!s || node.childElementCount) return null;
  // 괄호 자리가 적은 문구부터 맞춰 본다
  return Object.keys(TEXT).filter((k) => matches(k, s))
    .sort((a, b) => fixed(b) - fixed(a))[0]
    ?? Object.keys(TEXT).filter((k) => fixed(k) > 1 && s.includes(get('text', k))).sort((a, b) => fixed(b) - fixed(a))[0];
}
const fixed = (k) => get('text', k).replace(/\{\w+\}/g, '').trim().length;
function matches(k, s) {
  if (!fixed(k)) return false;
  const re = get('text', k).split(/\{\w+\}/).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+');
  return new RegExp(`^${re}$`, 's').test(s);
}

// ---------- 색깔 ----------
function colorTab() {
  const presets = el('div', { className: 'e-row' });
  presets.style.flexWrap = 'wrap';
  for (const [name, colors] of Object.entries(PRESETS)) presets.append(btn(name, () => replace({ ...snapshot(), color: colors })));
  return [
    el('h3', { textContent: '색 조합' }), presets, el('h3', { textContent: '하나씩 바꾸기' }),
    ...Object.entries(COLORS).map(([k, [label]]) => {
      const v = get('color', k);
      const solid = (parseInt(v.slice(7) || 'ff', 16)) / 255;
      const input = el('input', { type: 'color', value: v.slice(0, 7) });
      const alpha = el('input', { type: 'range', min: 0, max: 100, value: Math.round((1 - solid) * 100) });
      alpha.setAttribute('aria-label', `${label} 투명도`);
      const says = el('span');
      const apply = () => {
        const a = Math.round((100 - alpha.value) * 2.55);
        says.textContent = `투명도 ${alpha.value}%`;
        return input.value + (a === 255 ? '' : a.toString(16).padStart(2, '0'));
      };
      apply();
      input.oninput = alpha.oninput = () => change('color', k, apply());
      const f = field('color', k, label, input);
      if (k !== 'wool') f.append(el('div', { className: 'e-alpha wide' }, says, alpha)); // 맨 뒤 바탕은 비칠 것이 없다
      return f;
    }),
  ];
}

// ---------- 레이아웃 ----------
function layoutTab() {
  return Object.entries(LAYOUT).map(([k, [label, , type, opt]]) => {
    const v = get('layout', k);
    if (type === 'range') {
      const input = el('input', { type: 'range', min: opt[0], max: opt[1], value: v });
      const f = field('layout', k, `${label}: ${v}${opt[2]}`, input, true);
      input.oninput = () => { f.firstChild.textContent = `${label}: ${input.value}${opt[2]}`; change('layout', k, Number(input.value)); };
      return f;
    }
    if (type === 'select') {
      const input = el('select', {}, ...Object.entries(opt).map(([o, name]) => el('option', { value: o, textContent: name })));
      input.value = v;
      input.onchange = () => change('layout', k, input.value);
      return field('layout', k, label, input);
    }
    if (type === 'check') {
      const input = el('input', { type: 'checkbox', checked: v });
      input.onchange = () => change('layout', k, input.checked);
      return field('layout', k, label, input);
    }
    if (type === 'order') {
      const move = (i, d) => { const o = [...v]; [o[i], o[i + d]] = [o[i + d], o[i]]; change('layout', k, o); paint(); };
      const list = el('div', {}, ...v.map((z, i) => {
        const up = btn('위로', () => move(i, -1)), down = btn('아래로', () => move(i, 1));
        up.disabled = i === 0; down.disabled = i === v.length - 1;
        up.setAttribute('aria-label', `${ZONES[z]} 위로`); down.setAttribute('aria-label', `${ZONES[z]} 아래로`);
        return el('div', { className: 'e-zone' }, el('span', { textContent: ZONES[z] }), up, down);
      }));
      return field('layout', k, label, list, true);
    }
    const input = el('input', { type: 'file', accept: 'image/*' });
    input.onchange = () => loadImage(input.files[0]);
    return field('layout', k, label, input, true);
  });
}
async function loadImage(file) {
  if (!file) return;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = el('canvas', { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const url = [0.8, 0.6, 0.4].map((q) => c.toDataURL('image/jpeg', q)).find((u) => u.length < 880000);
    if (!url) throw new Error('too big');
    change('layout', 'image', url);
    paint();
  } catch { app.toast('이 사진은 쓸 수 없어요. 다른 사진을 골라 주세요.'); }
}

// ---------- 저장: 사이트 전체에 적용한다 ----------
const unsaved = () => app.hasServer && app.saved.get('theme') !== null;
let sending = false;
function paintSave() {
  const go = box.querySelector('#e-save');
  if (!go) return;
  go.disabled = sending || !unsaved();
  go.textContent = sending ? '저장 중…' : unsaved() ? '저장' : '저장됨';
  box.querySelector('#e-close').textContent = '닫기';
}
async function saveAll() {
  sending = true;
  paintSave();
  const body = JSON.stringify(snapshot());
  let says;
  try {
    const r = await fetch('theme.json', { method: 'PUT', headers: { 'x-password': encodeURIComponent(app.password()) }, body });
    if (r.ok) {
      if (app.saved.get('theme') === body) app.saved.del('theme'); // 저장하는 사이 더 고쳤으면 남겨 둔다
      app.saved.set('theme-last', body); // 서버가 지워졌을 때 되살릴 사본
      says = r.headers.get('x-keep') === 'yes' ? '저장했어요. 모두에게 보여요.' : '저장했어요. 다만 데이터베이스가 연결되지 않아, 서버가 다시 켜지면 지워져요.';
    } else says = { 403: '비밀번호가 달라요. 로그아웃한 뒤 다시 로그인해 주세요.', 429: '너무 여러 번 틀렸어요. 1분 뒤 다시 해 주세요.', 413: '바탕 사진이 너무 커요. 더 작은 사진을 써 주세요.' }[r.status] ?? '저장하지 못했어요. 잠시 뒤 다시 해 주세요.';
  } catch { says = '서버에 연결하지 못했어요.'; }
  sending = false;
  paintSave();
  app.toast(says);
}

// ---------- 더보기 ----------
function moreTab() {
  const out = [];
  if (app.hasServer) out.push(btn('관리자 로그아웃', () => { hide(); app.logout(); }));
  const area = el('textarea', { rows: 5, id: 'e-code', placeholder: '복사해 둔 설정을 여기에 붙여넣으세요' });
  area.setAttribute('aria-label', '설정 붙여넣기');
  out.push(
    el('h3', { textContent: '설정 옮기기' }), el('small', { textContent: '설정을 복사해 다른 기기나 배포한 사이트에 붙여넣을 수 있어요.' }),
    btn('설정 복사', async () => {
      const code = JSON.stringify(snapshot());
      try { await navigator.clipboard.writeText(code); app.toast('설정을 복사했어요.'); } catch { area.value = code; area.select(); app.toast('아래 칸의 글을 직접 복사해 주세요.'); }
    }),
    area,
    btn('붙여넣은 설정 쓰기', () => {
      try {
        const raw = JSON.parse(area.value);
        if (!raw || typeof raw !== 'object') throw new Error('not a theme');
        replace(cleanTheme(raw));
        app.toast('설정을 불러왔어요.');
      } catch { app.toast('설정 글이 올바르지 않아요. 전체를 복사했는지 확인해 주세요.'); }
    }),
    el('h3', { textContent: '처음부터' }), btn('모두 기본값으로', () => { replace({}); app.toast('기본값으로 바꿨어요. ‘되돌리기’로 취소할 수 있어요.'); }),
  );
  return out;
}

const TABS = { text: ['문구', textTab], color: ['색깔', colorTab], layout: ['레이아웃', layoutTab], more: ['더보기', moreTab] };
function paint() {
  const scroll = box.querySelector('#e-body')?.scrollTop ?? 0;
  const look = el('select', { id: 'e-view' }, ...[['', '볼 화면 고르기'], ['home', '첫 화면'], ['lobby', '대기실'], ['table', '게임판'], ['result', '결과 창'], ['rules', '규칙'], ['cabo', '카보'], ['profile', '프로필']].map(([v, n]) => el('option', { value: v, textContent: n })));
  look.setAttribute('aria-label', '볼 화면');
  look.onchange = () => { if (look.value) app.preview(look.value); look.value = ''; };
  const back = btn('되돌리기', () => { const p = undo.pop(); lastEdit = { key: '', at: 0 }; if (p) { setTheme(p); store(); paint(); } });
  back.id = 'e-undo';
  back.disabled = !undo.length;
  const tabs = el('div', { className: 'e-row' }, ...Object.entries(TABS).map(([k, [name]]) => {
    const b = btn(name, () => { tab = k; paint(); box.querySelector('#e-body').scrollTop = 0; });
    b.setAttribute('aria-pressed', tab === k);
    return b;
  }));
  const body = el('div', { id: 'e-body' }, ...TABS[tab][1]());
  const shut = btn('닫기', close);
  shut.id = 'e-close';
  const head = el('div', { className: 'e-row' }, el('strong', { textContent: '꾸미기' }), back, shut);
  [...head.children].slice(1).forEach((x) => x.classList.add('x'));
  if (app.hasServer) { const go = btn('저장', saveAll, 'go'); go.id = 'e-save'; head.append(go); }
  box.replaceChildren(el('div', { className: 'e-top' }, head, look, tabs), body);
  body.scrollTop = scroll;
  paintSave();
}

export function openEditor(options) {
  app = options;
  box.hidden = false;
  document.body.classList.add('editing');
  paint();
  app.refresh();
}
function close() {
  const b = box.querySelector('#e-close');
  if (unsaved() && b.textContent === '닫기') {
    b.textContent = '그냥 닫기';
    app.toast('아직 저장하지 않았어요. ‘저장’을 눌러야 모두에게 보여요.');
    return;
  }
  hide();
}
function hide() {
  box.hidden = true;
  document.body.classList.remove('editing');
  document.querySelectorAll('dialog[open]').forEach((d) => { d.close(); if (d.id === 'ask') d.showModal(); });
  app.onClose();
  app.refresh();
}
