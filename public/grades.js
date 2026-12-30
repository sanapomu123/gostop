// 레벨 등급 그림: 새싹 → 봉오리 → 꽃 → 금꽃
const G = '#5a6b3c', R = '#ab4a3c', CREAM = '#f8f0dc';
const svg = (s) => `<svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg>`;
/** 한가운데에서 d 만큼 떨어져 둥글게 놓은 꽃잎 n 장 */
const dots = (n, d, r, fill, from = -90) => Array.from({ length: n }, (_, i) => {
  const a = ((from + (i * 360) / n) * Math.PI) / 180;
  return `<circle cx="${(12 + d * Math.cos(a)).toFixed(2)}" cy="${(12 + d * Math.sin(a)).toFixed(2)}" r="${r}" fill="${fill}"/>`;
}).join('');

export const GRADE_ART = {
  sprout: svg(`<path d="M12 21v-9" stroke="${G}" stroke-width="2.2" stroke-linecap="round"/><path d="M12 13C11 8 8 6 3.5 6c.3 4.800 3.500 7 8.500 7ZM12 11c.6-4 3.500-6 8.500-6-.2 4.500-3.300 6.500-8.500 6Z" fill="${G}"/>`),
  bud: svg(`<path d="M12 21v-7M12 18c-2.500 0-4.500-1-5.500-3" stroke="${G}" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M12 15c-4 0-5.500-2.800-5-5.500C7.500 6.500 10 5 12 2.500 14 5 16.500 6.500 17 9.500c.5 2.700-1 5.500-5 5.500Z" fill="#d98b80"/>`),
  flower: svg(`${dots(5, 5.2, 4.1, R)}<circle cx="12" cy="12" r="2.8" fill="${CREAM}"/>`),
  gold: svg(`${dots(8, 7.6, 3.4, '#f2b92f')}${dots(8, 4.3, 2.3, '#fbdc83', -67.5)}<circle cx="12" cy="12" r="4.4" fill="#fbdc83"/><circle cx="12" cy="12" r="2.8" fill="${R}"/>`),
};
