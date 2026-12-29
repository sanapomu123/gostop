// 도트 아바타: 팔레트, 미리 그린 그림, 이미지 변환.
export const SIZE = 32;
// 0번은 투명
export const PALETTE = [null, '#1f1c1a', '#5b5550', '#9a938a', '#d9d3c7', '#ffffff', '#5a2318', '#8a4b2a', '#c07f45', '#e8b98a', '#f7d9b8',
  '#7d0f1c', '#c4212b', '#ef6a5b', '#f7a8a8', '#d95d1e', '#f28c28', '#f2b82e', '#ffe27a', '#2c4a24', '#4c7d3a', '#8dbb4f', '#cfe39a',
  '#16344a', '#27577f', '#3f8fc4', '#9ed3ee', '#36265c', '#6b4aa0', '#b08ad6', '#e25c9a', '#4d5439'];
export const encode = (px) => Array.from(px, (c) => c.toString(32)).join('');
export const decode = (s) => Uint8Array.from(s, (c) => parseInt(c, 32));

const urls = new Map();
/** 아바타 글자를 PNG 주소로 (같은 그림은 다시 만들지 않는다) */
export function avatarURL(code) {
  if (urls.has(code)) return urls.get(code);
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d');
  decode(code).forEach((n, i) => { if (n) { g.fillStyle = PALETTE[n]; g.fillRect(i % SIZE, Math.floor(i / SIZE), 1, 1); } });
  if (urls.size > 200) urls.clear();
  urls.set(code, c.toDataURL());
  return urls.get(code);
}

// ---------- 미리 그린 그림: 좌우 대칭 도형을 겹쳐 찍고 테두리를 두른다 ----------
function draw(bg, paint) {
  const px = new Uint8Array(SIZE * SIZE);
  const dot = (x, y, c) => { if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) px[y * SIZE + x] = c; };
  const oval = (cx, cy, rx, ry, c) => {
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) dot(x, y, c);
  };
  const box = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) dot(x, y, c); };
  const two = (fn, x, ...a) => { fn(x, ...a); fn(31 - x, ...a); }; // 가운데(15.5) 기준 좌우
  const bar = (x0, y0, x1, y1, c) => { box(x0, y0, x1, y1, c); box(31 - x1, y0, 31 - x0, y1, c); };
  const outline = (c = 1) => {
    const old = px.slice();
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      if (old[y * SIZE + x]) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => x + a >= 0 && x + a < SIZE && y + b >= 0 && y + b < SIZE && old[(y + b) * SIZE + x + a])) dot(x, y, c);
    }
  };
  paint({ dot, oval, box, two, bar, outline });
  return encode(px.map((c) => c || bg));
}

const eyes = ({ bar, two, dot }, x, y, white = true) => { bar(x, y, x + 1, y + 2, 1); if (white) two(dot, x, y, 5); };

export const PRESETS = [
  // 호랑이
  draw(21, (d) => {
    const { oval, box, two, bar, dot, outline } = d;
    two(oval, 6.5, 8, 4, 4, 16); oval(15.5, 17, 12.4, 11.4, 16); outline();
    two(oval, 6.5, 8, 2, 2, 14); oval(15.5, 22, 7.5, 5, 5);
    box(15, 6, 16, 10, 1); box(12, 8, 19, 8, 1); box(13, 11, 18, 11, 1);
    bar(4, 15, 7, 15, 1); bar(4, 18, 6, 18, 1); bar(5, 21, 7, 21, 1);
    eyes(d, 9, 14); box(14, 19, 17, 20, 12); box(15, 21, 16, 23, 1); bar(11, 23, 14, 23, 1); two(dot, 10, 22, 1);
  }),
  // 고양이
  draw(29, (d) => {
    const { oval, box, two, bar, outline, dot } = d;
    for (let i = 0; i < 9; i++) bar(4, 3 + i, 4 + i, 3 + i, 2);
    oval(15.5, 18, 12, 10.5, 2); outline();
    for (let i = 0; i < 4; i++) bar(6, 7 + i, 6 + i, 7 + i, 14);
    two(oval, 10.5, 16, 3, 3, 18); bar(10, 14, 10, 18, 1); oval(15.5, 22, 5, 3.4, 4);
    box(14, 20, 17, 20, 14); box(15, 21, 16, 22, 1); bar(12, 23, 14, 23, 1); bar(2, 20, 6, 20, 4); bar(2, 23, 6, 23, 4); two(dot, 11, 15, 5);
  }),
  // 멧돼지
  draw(18, (d) => {
    const { oval, box, two, bar, outline } = d;
    two(oval, 6, 9, 4, 5, 7); oval(15.5, 17, 12, 11.5, 7); outline();
    two(oval, 6, 9, 2, 3, 14); box(14, 4, 17, 9, 6); box(12, 5, 12, 8, 6); box(19, 5, 19, 8, 6);
    eyes(d, 8, 13); oval(15.5, 21, 7, 5, 9); bar(12, 20, 13, 22, 6); bar(8, 22, 9, 26, 5); bar(8, 27, 9, 27, 1);
  }),
  // 두꺼비
  draw(26, (d) => {
    const { oval, box, two, bar, outline, dot } = d;
    two(oval, 8, 9, 5, 5, 20); oval(15.5, 20, 13.5, 9.5, 20); outline();
    two(oval, 8, 9, 3, 3, 18); bar(6, 9, 10, 10, 1); oval(15.5, 26, 10, 4, 22); box(5, 21, 26, 21, 19); bar(4, 19, 4, 20, 19);
    two(dot, 14, 17, 19); two(oval, 6, 24, 1.5, 1.5, 21); two(oval, 13, 13, 1.5, 1.2, 21); bar(4, 16, 5, 17, 21);
  }),
  // 할머니
  draw(14, (d) => {
    const { oval, box, two, bar, outline } = d;
    oval(15.5, 4.5, 4.5, 3.5, 4); oval(15.5, 15, 11.5, 11, 4); oval(15.5, 33, 13, 7, 28); outline();
    oval(15.5, 17.5, 9, 9, 10); box(9, 8, 22, 9, 4); box(12, 10, 19, 10, 4);
    two(oval, 11, 16, 3.4, 3.2, 1); two(oval, 11, 16, 2.4, 2.2, 5); box(15, 15, 16, 15, 1); bar(10, 16, 12, 16, 1);
    two(oval, 8.5, 21, 1.6, 1.4, 14); box(13, 22, 18, 22, 12); bar(12, 21, 12, 21, 12); box(12, 2, 19, 2, 17);
  }),
  // 갓 쓴 선비
  draw(17, (d) => {
    const { oval, box, two, bar, outline } = d;
    oval(15.5, 18, 8.5, 9, 9); oval(15.5, 34, 13, 8, 5); outline();
    box(9, 1, 22, 9, 1); box(1, 9, 30, 11, 1); box(9, 8, 22, 8, 25);
    bar(10, 14, 13, 14, 1); eyes(d, 11, 16, false); box(15, 18, 16, 20, 8); bar(11, 22, 14, 22, 1); box(14, 24, 17, 28, 1); box(15, 29, 16, 30, 1);
    bar(7, 12, 7, 24, 1); two(oval, 9, 20, 1.2, 1, 13);
  }),
  // 도깨비
  draw(27, (d) => {
    const { oval, box, two, bar, outline } = d;
    bar(8, 1, 9, 3, 18); bar(7, 4, 10, 8, 18); oval(15.5, 18, 12, 11, 13); outline();
    box(6, 7, 25, 9, 6); box(10, 5, 21, 7, 6); bar(4, 10, 6, 14, 6);
    bar(7, 13, 12, 13, 1); two(oval, 10, 17, 2.4, 2.4, 5); bar(10, 16, 11, 18, 1); oval(15.5, 20, 2.4, 1.8, 12);
    box(9, 23, 22, 25, 1); bar(10, 22, 11, 24, 5); box(13, 23, 18, 23, 5);
  }),
  // 팔광
  draw(12, ({ oval, box }) => {
    oval(15.5, 12, 9.5, 9.5, 5); oval(15.5, 36, 24, 14.5, 1); oval(12, 9, 1.6, 1.4, 4); oval(19, 14, 2.2, 1.8, 4);
    box(5, 5, 7, 5, 1); box(3, 4, 4, 4, 1); box(8, 4, 9, 4, 1); box(25, 18, 27, 18, 1); box(23, 17, 24, 17, 1); box(28, 17, 29, 17, 1);
  }),
  // 매화
  draw(24, ({ oval, two, outline, box }) => {
    oval(15.5, 7.5, 5.5, 5.5, 14); two(oval, 7.5, 13.5, 5.5, 5.5, 14); two(oval, 10.5, 22.5, 5.5, 5.5, 14); oval(15.5, 15.5, 7, 7, 14); outline(11);
    oval(15.5, 15.5, 4, 4, 30); oval(15.5, 15.5, 2.4, 2.4, 17);
    for (let i = 0; i < 5; i++) { const a = (i * 72 - 90) * Math.PI / 180, x = Math.round(15.5 + Math.cos(a) * 6.5), y = Math.round(15.5 + Math.sin(a) * 6.5); box(x, y, x, y, 17); }
  }),
  // 학
  draw(25, ({ oval, box, dot, outline }) => {
    oval(17, 28, 14, 9, 5); box(12, 12, 16, 24, 5); oval(14, 9, 6, 5.5, 5); box(3, 9, 9, 10, 17); outline();
    oval(14.5, 5.5, 4, 2, 12); box(11, 8, 12, 10, 1); dot(11, 8, 5); box(13, 14, 16, 19, 1); box(20, 25, 31, 26, 1); box(22, 28, 31, 29, 1); box(24, 31, 31, 31, 1);
  }),
];
export const BOT_AVATARS = { '봇 순이': 'bot:1', '봇 돌이': 'bot:2', '봇 영감': 'bot:3', '봇 카푹': 'bot:4' };
