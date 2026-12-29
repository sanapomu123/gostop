// 봇 아바타. 머리 모양과 옷만 참고해 새로 그린 그림이라 사진은 들어 있지 않다.
const BG = '#cfe8f7';
const eye = (x, iris, side) => `<ellipse cx="${x}" cy="50" rx="5.4" ry="4.6" fill="#fff"/><circle cx="${x}" cy="50" r="4.1" fill="${iris}"/><circle cx="${x}" cy="50.2" r="2.1" fill="#1b1212"/><circle cx="${x + 1.5}" cy="48.4" r="1.3" fill="#fff"/><path d="M${x - 5.6 * side} 49.4Q${x - side} 42.6 ${x + 5.4 * side} 47.2Q${x + 6.4 * side} 47.4 ${x + 7.4 * side} 46" fill="none" stroke="#2a1a18" stroke-width="1.6" stroke-linecap="round"/>`;
const face = ({ skin, shade, iris, brow, lip, blush, mouth }) => `<path d="M40 62h16v16q-8 8-16 0z" fill="${shade}"/><path d="M27 42Q27 22 48 22T69 42Q69 58 61 66Q54 73 48 73T35 66Q27 58 27 42z" fill="${skin}"/>
<ellipse cx="35" cy="57.6" rx="4.4" ry="2.7" fill="${blush}" opacity=".55"/><ellipse cx="61" cy="57.6" rx="4.4" ry="2.7" fill="${blush}" opacity=".55"/>${eye(38, iris, -1)}${eye(58, iris, 1)}
<path d="M32 41.5Q37 38.8 43 41M64 41.5Q59 38.8 53 41" fill="none" stroke="${brow}" stroke-width="1.8" stroke-linecap="round"/><path d="M47 57.5q1.6 1.2 3 0" fill="none" stroke="${shade}" stroke-width="1.6" stroke-linecap="round"/>${mouth(lip)}`;
const lips = (lip) => `<path d="M42.5 64.2Q46 61.8 48 63Q50 61.8 53.5 64.2Q48 69.6 42.5 64.2z" fill="${lip}"/><path d="M42.5 64.2Q48 65.6 53.5 64.2" fill="none" stroke="#7a2b30" stroke-opacity=".6" stroke-width=".9"/>`;
const smirk = (lip) => `<path d="M42.6 64.4Q46 62 48 63.2Q50 62 54 63.2Q49.6 69 42.6 64.4z" fill="${lip}"/><path d="M42.4 64.3Q49 66.2 54.8 62.6" fill="none" stroke="#6b2626" stroke-width=".9" stroke-linecap="round"/>`;
const art = (inside) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="7 7 82 82" width="192" height="192"><rect width="96" height="96" fill="${BG}"/>${inside}</svg>`)}`;

export const BOT_ART = {
  // 갈색 긴 생머리, 성긴 앞머리, 검은 재킷과 목걸이
  'bot:1': art(`<path d="M48 9Q19 9 18 42L14 90Q24 95 32 88H64Q72 95 82 90L78 42Q77 9 48 9z" fill="#5b4133"/>
<path d="M8 96Q10 82 34 77L48 94L62 77Q86 82 88 96z" fill="#24262e"/><path d="M34 76L48 96L62 76z" fill="#eebfa5"/>
${face({ skin: '#f7d3bd', shade: '#e6b097', iris: '#4a3026', brow: '#5b4133', lip: '#b34a45', blush: '#eb9c8a', mouth: smirk })}
<path d="M37 77Q48 92 59 77" fill="none" stroke="#6f7884" stroke-width="1.7"/><rect x="45" y="82.6" width="6" height="4.6" rx="1.4" fill="#d5dbe2" stroke="#6f7884"/>
<path d="M48 12Q24 13 23 42Q23 60 26 74L22 88Q15 88 14 90L18 42Q19 9 48 9T78 42L82 90Q81 88 74 88L70 74Q73 60 73 42Q72 13 48 12z" fill="#6d4f3d"/>
<path d="M26 44Q26 17 48 16Q70 17 70 44Q69 37 65 31Q65 38 62 42.5Q61.6 35 59 30Q58 37 55 41Q55 34 53 29Q51 36 48 40.5Q47.6 34 47 29Q44 36 41 41Q41 35 40.6 30Q38 37 34 42.5Q33.6 36 33.4 31Q27 37 26 44z" fill="#6d4f3d"/>
<path d="M40 17Q36 22 35 28M56 17Q60 22 61 28M21 50L19 76M75 50L77 76" fill="none" stroke="#94705a" stroke-width="2" stroke-linecap="round"/>`),
  // 흑갈색 긴 머리, 이마를 덮는 앞머리, 흰 옷과 은색 귀걸이
  'bot:2': art(`<path d="M48 8Q17 8 17 42Q17 62 11 78Q9 90 16 96H80Q87 90 85 78Q79 62 79 42Q79 8 48 8z" fill="#2b1b1c"/>
<path d="M12 96Q14 83 35 78Q48 90 61 78Q82 83 84 96z" fill="#fffdf8"/><path d="M35 77Q48 93 61 77z" fill="#f4c9b6"/>
${face({ skin: '#fde0d2', shade: '#f0bfab', iris: '#8a7460', brow: '#4a3230', lip: '#ec7f8e', blush: '#ff9fae', mouth: lips })}
<path d="M36 78Q48 91 60 78" fill="none" stroke="#aab4c0" stroke-width="1.4"/><g fill="#eef5fb" stroke="#9aa6b3" stroke-width=".9"><circle cx="40" cy="81.8" r="2"/><circle cx="48" cy="84.4" r="2.2"/><circle cx="56" cy="81.8" r="2"/></g>
<path d="M48 8Q17 8 17 42Q17 62 11 78Q9 90 16 96Q28 88 28 72Q24 60 25 42H71Q72 60 68 72Q68 88 80 96Q87 90 85 78Q79 62 79 42Q79 8 48 8z" fill="#33201f"/>
<path d="M24 46Q22 16 48 14Q74 16 72 46L68 41Q64 44 60 40Q56 44 52 40Q48 43 44 40Q40 44 36 40Q32 44 28 41z" fill="#33201f"/>
<path d="M36 22Q34 30 35 37M48 20V37M60 22Q62 30 61 37M20 56Q19 68 15 80M76 56Q77 68 81 80" fill="none" stroke="#5a3b38" stroke-width="1.6" stroke-linecap="round"/>
<circle cx="70" cy="64" r="4" fill="none" stroke="#d9e0e8" stroke-width="2"/>`),
  // 가운데 가르마의 긴 웨이브 머리, 흰 끈 옷
  'bot:3': art(`<path d="M48 8Q19 8 19 40Q20 54 13 64Q6 78 13 96H83Q90 78 83 64Q76 54 77 40Q77 8 48 8z" fill="#241618"/>
<path d="M13 96Q14 82 36 77H60Q82 82 83 96z" fill="#f6cdb6"/><path d="M24 96V83Q32 80 39 81.5Q48 86 57 81.5Q64 80 72 83V96z" fill="#fffdf6"/><path d="M35 82L33 74M61 82L63 74" stroke="#fffdf6" stroke-width="2.6"/>
${face({ skin: '#fcdac7', shade: '#eab79f', iris: '#3b2b2a', brow: '#6a4a40', lip: '#e0686a', blush: '#f7a090', mouth: lips })}
<path d="M48 8Q19 8 19 40Q20 54 13 64Q6 78 13 96H30Q36 86 29 77Q23 68 27 54Q29 34 48 17Q67 34 69 54Q73 68 67 77Q60 86 66 96H83Q90 78 83 64Q76 54 77 40Q77 8 48 8z" fill="#2f1d1f"/>
<path d="M48 9V17" stroke="#c99a86" stroke-width="1.3" stroke-linecap="round"/><path d="M42 14Q26 22 24 42Q24 56 18 66Q13 76 18 86M54 14Q70 22 72 42Q72 56 78 66Q83 76 78 86" fill="none" stroke="#5b3a3a" stroke-width="1.8" stroke-linecap="round"/>`),
};
