// 기프티콘 진열용 일러스트. 관리자가 등록 창에서 골라 쓴다. 상표는 넣지 않는다.
const L = '#43302a';
const p = (d, fill = 'none', more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const c = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
const e = (x, y, rx, ry, fill, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
const r = (x, y, w, h, rx, fill, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${more}/>`;
const NO = 'stroke="none"';
const shine = (d) => p(d, 'none', 'stroke="#fff" stroke-width="4" opacity=".75"');
const dots = (list, size, fill) => list.map(([x, y]) => c(x, y, size, fill, NO)).join('');
const heart = (x, y, k, fill) => p('M0 7C-14-3-7-13 0-6C7-13 14-3 0 7z', fill, `transform="translate(${x} ${y}) scale(${k})"`);
const face = (x, y) => c(x - 8, y, 2, L, NO) + c(x + 8, y, 2, L, NO) + p(`M${x - 4} ${y + 4}q4 4 8 0`, 'none', 'stroke-width="2.2"') + e(x - 14, y + 4, 3.5, 2.2, '#f58f8f', NO) + e(x + 14, y + 4, 3.5, 2.2, '#f58f8f', NO);
/** 뚜껑 덮인 투명 컵 */
const cup = (drink, inside) => p('M66 34l7-22h9', 'none', 'stroke="#de4846" stroke-width="5"') + p('M35 42h50l-6 62H41z', '#fff') + p('M37 54h46l-4.6 47H41.6z', drink, NO) + inside + p('M35 42h50l-6 62H41z') + r(30, 32, 60, 11, 5, '#fff');
const ice = (x, y, a) => r(x, y, 13, 13, 3, '#ffffff66', `stroke="#fff" stroke-width="2" transform="rotate(${a} ${x + 6} ${y + 6})"`);

const ART = {
  '커피·음료': ['#d9ecdf', {
    '아이스 아메리카노': cup('#6b3f28', ice(43, 57, 12) + ice(62, 60, -14) + ice(50, 74, -8) + shine('M44 84l1 10')),
    '따뜻한 라떼': p('M46 26c-5-6 5-8 0-15M60 26c-5-6 5-8 0-15M74 26c-5-6 5-8 0-15', 'none', 'stroke="#fff" stroke-width="4"') + e(56, 98, 42, 8, '#fff') + p('M82 50c20-4 20 28-4 26', 'none', 'stroke-width="9"') + p('M82 50c20-4 20 28-4 26', 'none', 'stroke="#fff" stroke-width="4"') + p('M24 42h64c0 34-10 54-32 54S24 76 24 42z', '#fff') + e(56, 42, 32, 9, '#c98f5e') + heart(56, 43, 0.75, '#fff3df') + face(56, 68),
    '버블티': cup('#e3b98d', dots([[47, 95], [57, 96], [67, 95], [73, 88], [46, 86], [56, 87], [65, 86]], 4.6, '#43302a') + shine('M43 60l1 14')),
    '탄산음료': p('M38 28l6-10h32l6 10v66l-6 10H44l-6-10z', '#e2574c') + p('M38 28h44M38 94h44') + p('M44 18h32', 'none', 'stroke="#d9dde0" stroke-width="6"') + p('M38 66c14-16 28 10 44-8v22c-16 16-30-8-44 8z', '#fff', NO) + dots([[50, 42], [62, 36], [70, 47]], 3.5, '#ffb4ad') + p('M38 28l6-10h32l6 10v66l-6 10H44l-6-10z'),
    '오렌지 주스': p('M68 36l8-22h9', 'none', 'stroke="#5a9e4b" stroke-width="5"') + p('M34 34h52l-6 70H40z', '#fff') + p('M35.5 48h49l-4.5 53H40.5z', '#ffa733', NO) + p('M34 34h52l-6 70H40z') + c(36, 38, 17, '#ffa733') + c(36, 38, 12, '#ffd08a', NO) + p('M36 27v22M25 38h22M28 30l16 16M44 30L28 46', 'none', 'stroke="#ffa733" stroke-width="2"') + face(61, 72),
  }],
  '디저트': ['#fbdfe3', {
    '조각 케이크': p('M18 62l58-28c16 2 26 12 26 28v34H18z', '#fff3d6') + p('M18 62l58-28c16 2 26 12 26 28z', '#fff') + p('M18 76h84v8H18z', '#f0788c', NO) + p('M18 62h84v34H18z') + p('M18 62c4 10 10 10 14 0c4 10 10 10 14 0c4 10 10 10 14 0c4 10 10 10 14 0c4 10 10 10 14 0c4 10 10 10 14 0', '#fff') + p('M62 24c10-6 22 2 18 12s-14 12-18 10-10-16 0-22z', '#e2454f') + p('M64 26l8-9 2 9 9 1-9 5z', '#5a9e4b', 'stroke-width="2"') + dots([[66, 38], [73, 36], [70, 42]], 1.4, '#ffe08a'),
    '아이스크림': p('M40 58l20 50 20-50z', '#e6a95c') + p('M46 72l22-14M52 88l24-20M74 72L52 58M68 88L44 68', 'none', 'stroke="#b9793a" stroke-width="2.5"') + p('M40 58l20 50 20-50z') + c(46, 48, 17, '#fff1c9') + c(74, 48, 17, '#f7a8b8') + c(60, 32, 18, '#8a5a3c') + p('M32 56c4 9 10 9 14 2c4 9 10 9 14 2c4 9 10 9 14 2c4 7 10 6 14-4', '#fff1c9', NO) + c(60, 13, 5.5, '#e2454f') + shine('M50 27c2-4 4-5 7-6'),
    '도넛': c(60, 62, 42, '#e6a95c') + p('M20 60c0-24 18-39 40-39s40 15 40 39c-4 12-12 4-18 10s-8 14-20 9-12 7-22 1-6-8-12-10-7-4-8-10z', '#f58fae') + c(60, 60, 14, '#fbdfe3') + [[38, 44, 20, '#fff'], [52, 32, 70, '#ffe08a'], [72, 34, -30, '#8fd0f0'], [84, 48, 50, '#fff'], [84, 62, -10, '#ffe08a'], [36, 62, -40, '#8fd0f0'], [62, 82, 10, '#fff']].map(([x, y, a, f]) => r(x - 5, y - 2, 10, 4, 2, f, `stroke="none" transform="rotate(${a} ${x} ${y})"`)).join(''),
    '크루아상': p('M14 80c-4-34 20-56 46-56s50 22 46 56c-2 10-16 10-20 0-4-12-12-18-26-18s-22 6-26 18c-4 10-18 10-20 0z', '#e8a24c') + p('M36 34l4 32M60 24v38M84 34l-4 32M20 52l16 20M100 52L84 72', 'none', 'stroke="#a8652a" stroke-width="3.5"') + shine('M42 38c4-3 7-4 11-5') + face(60, 45),
    '마카롱': [[82, '#9fd3b4', '#7fbd98'], [55, '#f7a8b8', '#e88ba0'], [28, '#ffe08a', '#edc75d']].map(([y, a, b]) => p(`M28 ${y}c0-14 14-17 32-17s32 3 32 17z`, a) + r(30, y - 2, 60, 7, 3, '#fff') + p(`M28 ${y + 5}h64c0 10-10 12-32 12s-32-2-32-12z`, b)).join('') + shine('M38 20c4-3 8-4 12-4'),
  }],
  '식사·간식': ['#ffe9bf', {
    '치킨': p('M20 66h80l-8 38H28z', '#e2574c') + p('M36 66l4 38M52 66l2 38M68 66l-2 38M84 66l-4 38', 'none', 'stroke="#fff" stroke-width="6"') + [[38, 54, -35], [80, 54, 35], [60, 42, 0]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">${r(x - 4, y - 34, 8, 20, 4, '#fff')}${c(x - 4, y - 34, 5, '#fff')}${c(x + 4, y - 34, 5, '#fff')}${p(`M${x} ${y - 24}c14 4 20 20 16 34c-6 12-26 12-32 0c-4-14 2-30 16-34z`, '#d98436')}</g>`).join('') + dots([[52, 48], [66, 44], [60, 56], [32, 56], [88, 56]], 2, '#a8571d') + p('M20 66h80l-8 38H28z'),
    '피자': p('M60 108L18 34c26-16 58-16 84 0z', '#ffd05c') + p('M18 34c26-16 58-16 84 0l-5 9c-24-14-50-14-74 0z', '#d98436') + p('M60 108L23 43c24-14 50-14 74 0z') + c(48, 54, 8, '#e2574c') + c(74, 56, 8, '#e2574c') + c(60, 78, 7, '#e2574c') + p('M60 46l6 5M40 68l5-4M72 72l6-3', 'none', 'stroke="#5a9e4b" stroke-width="5"'),
    '햄버거': p('M20 56c0-26 20-36 40-36s40 10 40 36z', '#e8a24c') + dots([[44, 36], [58, 29], [74, 36], [52, 45], [68, 45]], 2.4, '#fff3d6') + p('M18 74h84v10c0 5-4 6-8 6H26c-4 0-8-1-8-6z', '#7a4427') + p('M18 66h84L84 80 70 68z', '#ffd05c') + p('M16 58h88c2 8-8 12-12 5-4 8-12 8-16 0-4 8-12 8-16 0-4 8-12 8-16 0-4 8-12 8-16 0-5 6-14 2-12-5z', '#7fbf5a') + p('M20 90h80c0 10-6 14-14 14H34c-8 0-14-4-14-14z', '#e8a24c'),
    '떡볶이': p('M44 24c-5-5 5-7 0-14M60 22c-5-5 5-7 0-14M76 24c-5-5 5-7 0-14', 'none', 'stroke="#fff" stroke-width="4"') + e(60, 52, 46, 18, '#fff') + e(60, 52, 39, 13, '#e2452f') + [[38, 50, 12], [58, 46, -14], [80, 52, 16], [56, 57, 6]].map(([x, y, a]) => r(x - 11, y - 4.5, 22, 9, 4.5, '#ff8f70', `transform="rotate(${a} ${x} ${y})"`)).join('') + p('M70 42l10-4 4 8z', '#f4c98a', 'stroke-width="2.5"') + p('M14 54c2 32 20 48 46 48s44-16 46-48c-4 24-88 24-92 0z', '#fff') + p('M22 74c20 14 56 14 76 0', 'none', 'stroke="#e2574c" stroke-width="4"'),
    '라면': p('M84 8L62 48M96 14L72 50', 'none', 'stroke-width="7"') + p('M84 8L62 48M96 14L72 50', 'none', 'stroke="#d98436" stroke-width="3"') + e(60, 54, 46, 16, '#fff') + e(60, 54, 39, 11, '#f2a23c') + p('M28 54c6-8 12 8 18 0s12 8 18 0M34 60c6-8 12 6 18 0s12 6 18 0', 'none', 'stroke="#ffe9a8" stroke-width="4"') + e(80, 54, 12, 7, '#fff', 'stroke-width="2.5"') + c(80, 54, 4, '#ffb52e', NO) + p('M14 56c2 32 20 46 46 46s44-14 46-46c-4 22-88 22-92 0z', '#de4846') + face(60, 86),
  }],
  '편의점': ['#d8e9f7', {
    '삼각김밥': p('M60 16c6 0 9 3 12 8l32 58c5 10 0 18-10 18H26c-10 0-15-8-10-18l32-58c3-5 6-8 12-8z', '#fff') + p('M42 66h36v34H42z', '#2f3f36') + dots([[36, 74], [60, 34], [84, 78], [30, 88], [70, 48]], 1.8, '#d5d9dc') + face(60, 53),
    '과자': p('M30 18h60l-4 10c6 24 6 44 0 66l4 10H30l4-10c-6-22-6-42 0-66z', '#ffb52e') + p('M34 28h52M34 94h52', 'none', 'stroke-width="2.5"') + e(60, 68, 21, 15, '#fff3d6') + e(54, 68, 9, 6, '#f2c25c', 'stroke-width="2.5" transform="rotate(-20 54 68)"') + e(68, 70, 9, 6, '#f2c25c', 'stroke-width="2.5" transform="rotate(24 68 70)"') + r(42, 36, 36, 11, 5, '#de4846') + shine('M34 40c-1 8-2 14-1 22'),
    '우유': p('M36 42l10-20h34l8 20v62H36z', '#fff') + p('M46 22h34v-8H46z', '#8fc4ea') + p('M36 42h52M46 22l10 20 24-20', 'none', 'stroke-width="2.5"') + p('M36 74c10-8 16 6 26 0s16 6 26-2v32H36z', '#8fc4ea') + face(62, 58),
    '초콜릿': `<g transform="rotate(-10 60 60)">${r(32, 12, 56, 60, 5, '#7a4427')}${[36, 53, 70].map((x) => [17, 35, 53].map((y) => r(x, y, 14, 15, 3, '#945a36', 'stroke-width="2.5"')).join('')).join('')}${p('M28 60l8-6 8 6 8-6 8 6 8-6 8 6 8-6 8 6v48H28z', '#de4846')}${r(38, 74, 44, 20, 5, '#ffe08a')}${heart(60, 85, 0.9, '#de4846')}</g>`,
    '컵라면': p('M50 20c-5-5 5-7 0-13M66 20c-5-5 5-7 0-13', 'none', 'stroke="#fff" stroke-width="4"') + p('M26 38h68l-10 66H36z', '#fff') + p('M29.5 58h61l-5 30h-51z', '#e2574c', NO) + p('M26 38h68l-10 66H36z') + p('M22 38c0-14 76-14 76 0z', '#ffe9a8') + p('M84 31l18-13-2 18z', '#ffd05c') + c(60, 73, 12, '#ffd05c') + p('M52 73c3-5 5 5 8 0s5 5 8 0', 'none', 'stroke-width="2.5"'),
  }],
  '선물·기타': ['#e8def5', {
    '상품권': `<g transform="rotate(-8 60 60)">${r(14, 34, 92, 54, 6, '#7fbf8f')}${r(21, 41, 78, 40, 3, 'none', 'stroke="#fff" stroke-width="2.5"')}${c(60, 61, 14, '#ffe08a')}${heart(60, 62, 1, '#de4846')}${p('M29 52h12M29 60h8M79 70h12M83 62h8', 'none', 'stroke="#fff" stroke-width="4"')}</g>`,
    '용돈 봉투': `<g transform="rotate(-7 60 62)">${r(42, 12, 40, 50, 3, '#9ccf8e')}${c(62, 26, 7, '#e4f3d8', 'stroke-width="2.5"')}</g>` + r(26, 38, 68, 68, 6, '#fff') + p('M26 44c0-4 2-6 6-6h56c4 0 6 2 6 6L60 64z', '#ffe3e3') + c(60, 66, 9, '#de4846') + face(60, 87),
    '영화표': `<g transform="rotate(-12 60 50)">${p('M20 28h80v12a7 7 0 000 14v12H20V54a7 7 0 000-14z', '#ffd05c')}${p('M78 28v38', 'none', 'stroke-dasharray="4 5" stroke-width="2.5"')}${p('M50 38l4 7 8 1-6 6 2 8-8-4-8 4 2-8-6-6 8-1z', '#fff', 'stroke-width="2.5"')}</g>` + p('M62 74h40l-5 34H67z', '#fff') + p('M70 74l3 34M82 74v34M94 74l-3 34', 'none', 'stroke="#de4846" stroke-width="5"') + p('M62 74h40l-5 34H67z') + [[66, 70], [76, 65], [87, 66], [98, 70], [82, 73]].map(([x, y]) => c(x, y, 7, '#fff3c9', 'stroke-width="2.5"')).join(''),
    '꽃다발': p('M30 50l30 58 30-58z', '#f4d9b0') + [[36, 42, '#f58fae'], [60, 28, '#ffd05c'], [84, 42, '#f58fae'], [48, 56, '#fff'], [72, 56, '#c3a2e8']].map(([x, y, f]) => [0, 72, 144, 216, 288].map((a) => c(x, y - 9, 7, f, `stroke-width="2.5" transform="rotate(${a} ${x} ${y})"`)).join('') + c(x, y, 5, '#f2a23c', 'stroke-width="2.5"')).join('') + p('M30 62l30 46 30-46-30 18z', '#fff3df') + p('M60 92c-12-10-20 2-14 6s10 0 14-6zm0 0c12-10 20 2 14 6s-10 0-14-6z', '#de4846'),
    '선물 상자': r(24, 52, 72, 52, 5, '#e2574c') + r(18, 36, 84, 18, 5, '#ef7a6f') + r(52, 36, 16, 68, 0, '#ffd05c') + p('M60 36c-10-26-38-20-30-6 4 8 18 8 30 6zm0 0c10-26 38-20 30-6-4 8-18 8-30 6z', '#ffd05c'),
  }],
};

const wrap = (bg, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="480" height="480"><rect width="120" height="120" fill="${bg}"/><g stroke="${L}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
/** { 종류: [{ name, svg }] } */
export const GIFT_ART = Object.fromEntries(Object.entries(ART).map(([kind, [bg, list]]) => [kind, Object.entries(list).map(([name, body]) => ({ name, svg: wrap(bg, body) }))]));
