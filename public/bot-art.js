// 봇 아바타: 32×32 도트. 머리 모양과 옷만 참고해 새로 찍은 그림이다.
const SIZE = 32, SKY = '#cfe8f7', LINE = '#1f1717';

function dots(paint) {
  const px = Array(SIZE * SIZE).fill(null);
  const dot = (x, y, c) => { if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) px[y * SIZE + x] = c; };
  const box = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) dot(x, y, c); };
  const oval = (cx, cy, rx, ry, c) => { for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) dot(x, y, c); };
  const bar = (x0, y0, x1, y1, c) => { box(x0, y0, x1, y1, c); box(31 - x1, y0, 31 - x0, y1, c); }; // 좌우 똑같이
  const outline = () => {
    const old = px.slice(), at = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE && old[y * SIZE + x];
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (!at(x, y) && (at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1))) dot(x, y, LINE);
  };
  paint({ dot, box, oval, bar, outline });
  let rects = '';
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE;) {
    const c = px[y * SIZE + x], from = x;
    while (x < SIZE && px[y * SIZE + x] === c) x++;
    if (c) rects += `<rect x="${from}" y="${y}" width="${x - from}" height="1" fill="${c}"/>`;
  }
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="192" height="192" shape-rendering="crispEdges"><rect width="32" height="32" fill="${SKY}"/>${rects}</svg>`)}`;
}

function face({ box, oval, bar }, { skin, shade, iris, brow, blush, lip, near = 0 }) {
  box(13, 22, 18, 27, shade);
  oval(15.5, 16, 8.2, 8.6, skin);
  const e = 9 + near; // 눈과 눈썹의 바깥쪽 끝. near 만큼 미간이 좁아진다
  bar(e, 11, e + 2, 11, brow);
  bar(e, 13, e + 2, 13, LINE); bar(e - 1, 14, e - 1, 14, LINE); // 속눈썹
  bar(e, 14, e + 2, 16, iris); bar(e + 1, 14, e + 1, 16, LINE); bar(e, 16, e, 16, '#ffffff');
  box(e, 14, e, 14, '#ffffff'); box(29 - e, 14, 29 - e, 14, '#ffffff');
  bar(8, 18, 10, 18, blush);
  box(15, 18, 16, 18, shade);
  box(14, 21, 17, 21, lip);
}

export const BOT_ART = {
  // 갈색 긴 생머리, 성긴 앞머리, 검은 재킷과 목걸이
  'bot:1': dots((d) => {
    const { dot, box, oval, bar, outline } = d, hair = '#75543f', dark = '#543a2c', light = '#9a7459';
    oval(15.5, 13, 12, 11.6, hair); bar(4, 13, 9, 31, hair); box(8, 12, 23, 26, dark);
    oval(15.5, 33, 13, 6.5, '#2b2d38');
    for (let i = 0; i < 4; i++) box(12 + i, 27 + i, 19 - i, 27 + i, '#f0c3a8');
    face(d, { skin: '#f8d6bf', shade: '#e3ab90', iris: '#5b3a2b', brow: dark, blush: '#eda392', lip: '#b34a45' });
    dot(18, 20, '#b34a45');
    oval(15.5, 7, 9, 2.6, hair); bar(7, 8, 7, 14, hair); bar(8, 8, 8, 12, hair);
    for (const [x, h] of [[9, 9], [10, 12], [11, 10], [13, 11], [14, 12], [17, 11], [18, 10], [20, 12], [21, 10], [22, 9]]) box(x, 9, x, h, hair);
    bar(4, 13, 6, 30, hair); bar(7, 22, 7, 28, hair); outline();
    bar(5, 14, 5, 26, light); bar(10, 4, 13, 4, light); bar(9, 5, 9, 6, light);
    bar(12, 26, 12, 26, '#8b95a3'); bar(13, 27, 14, 27, '#8b95a3'); box(15, 28, 16, 28, '#e4eaf1');
  }),
  // 흑갈색 긴 머리, 이마를 덮는 앞머리, 흰 옷과 은색 귀걸이
  'bot:2': dots((d) => {
    const { dot, box, oval, bar, outline } = d, hair = '#3b2526', dark = '#291819', light = '#69474a';
    oval(15.5, 13, 12, 11.6, hair); bar(4, 13, 9, 22, hair); bar(3, 21, 9, 31, hair); box(8, 12, 23, 26, dark);
    oval(15.5, 33, 11, 6.5, '#fffdf8'); box(12, 27, 19, 27, '#f6cdb9');
    face(d, { skin: '#fee3d6', shade: '#efbda8', iris: '#9a8068', brow: '#3b2526', blush: '#ffa6b5', lip: '#ec7587', near: 1 });
    oval(15.5, 7, 9, 4, hair); box(8, 8, 23, 11, hair); bar(7, 9, 7, 15, hair);
    bar(4, 13, 6, 31, hair); bar(7, 21, 7, 31, hair); bar(8, 27, 8, 31, hair); outline();
    bar(10, 7, 10, 11, light); bar(13, 6, 13, 11, light); bar(5, 16, 5, 20, light); bar(4, 22, 4, 28, light);
    bar(12, 27, 12, 27, '#a9b4c1'); bar(13, 28, 13, 28, '#dfe7ef'); bar(14, 28, 14, 28, '#a9b4c1'); box(15, 29, 16, 29, '#cfd9e4');
    for (const [x, y] of [[24, 19], [25, 20], [25, 21], [24, 22], [23, 21], [23, 20]]) dot(x, y, '#e6edf4');
  }),
  // 가운데 가르마의 긴 웨이브 머리, 흰 끈 옷
  'bot:3': dots((d) => {
    const { box, oval, bar, outline } = d, hair = '#382226', dark = '#251518', light = '#6a4349';
    oval(15.5, 13, 11.6, 11.6, hair); bar(4, 12, 9, 17, hair); bar(3, 18, 9, 22, hair); bar(2, 23, 9, 31, hair); box(8, 12, 23, 26, dark);
    oval(15.5, 33, 11, 6.5, '#f8d2bc'); box(9, 29, 22, 31, '#fffdf6'); bar(10, 26, 10, 29, '#fffdf6');
    face(d, { skin: '#fddcca', shade: '#e8b49c', iris: '#4a3432', brow: '#6a4a40', blush: '#f8a596', lip: '#e0686a', near: 2 });
    for (let i = 0; i < 6; i++) bar(7, 6 + i, 14 - Math.round(i * 1.25), 6 + i, hair); // 가르마에서 양옆으로 흐르는 머리
    bar(7, 10, 7, 14, hair); bar(4, 13, 6, 18, hair); bar(3, 18, 6, 31, hair); bar(7, 21, 7, 31, hair); bar(8, 25, 8, 31, hair); outline();
    box(15, 2, 16, 4, '#c79884'); bar(10, 4, 12, 4, light); bar(8, 5, 9, 6, light); bar(6, 8, 6, 14, light); bar(5, 15, 5, 18, light); bar(4, 19, 4, 23, light); bar(5, 24, 5, 28, light);
  }),
  // 갈색 긴 머리에 앞머리, 한쪽 귀를 드러내고 금색 귀걸이, 하늘색 셔츠 깃과 황갈색 재킷
  'bot:4': dots((d) => {
    const { dot, box, oval, bar, outline } = d, hair = '#5a382c', dark = '#3a221c', light = '#8a5c49';
    const jacket = '#a88558', rib = '#93713f', shirt = '#a9cbea', fold = '#7fa9d0';
    oval(15.5, 13, 12, 11.6, hair); bar(4, 13, 9, 31, hair); box(8, 12, 23, 26, dark);
    oval(15.5, 33, 14, 6.5, jacket); for (let x = 3; x < 30; x += 2) box(x, 29, x, 31, rib);
    face(d, { skin: '#fbd9c5', shade: '#e6b098', iris: '#5d4037', brow: dark, blush: '#f39c8e', lip: '#dd5f68', near: 1 });
    box(14, 28, 17, 28, shirt); box(13, 29, 18, 29, fold);
    for (const [y, x0, x1] of [[25, 10, 12], [26, 9, 13], [27, 9, 14], [28, 9, 13], [29, 9, 11]]) bar(x0, y, x1, y, shirt); // 셔츠 깃
    bar(12, 29, 12, 29, fold); bar(14, 28, 14, 28, fold);
    oval(15.5, 7, 9, 4, hair); box(8, 8, 23, 10, hair); bar(7, 9, 7, 14, hair); bar(8, 11, 9, 11, hair);
    for (const x of [11, 12, 14, 17, 19, 20]) dot(x, 11, hair); // 끝이 가벼운 앞머리
    bar(4, 13, 6, 31, hair); box(24, 18, 25, 31, hair); box(23, 23, 24, 31, hair); outline();
    box(6, 15, 7, 18, '#f5c6b0'); box(6, 16, 6, 17, '#dd9d86'); box(6, 19, 7, 19, '#f2c14a'); // 드러난 귀와 귀걸이
    box(11, 30, 12, 31, LINE); box(19, 30, 20, 31, LINE); // 단추
    bar(10, 6, 10, 9, light); bar(13, 5, 13, 9, light); box(4, 17, 4, 27, light); box(26, 16, 26, 28, light);
  }),
};
