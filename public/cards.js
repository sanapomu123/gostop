// 화투 48장은 hwatu-hd.webp 한 장(8×6, 카드 번호 순)에서 잘라 쓰고, 보너스패와 뒷면만 직접 그린다.
import { CARDS } from './shared/engine.js';
import { t } from './theme.js';

const back = (inner) => `<svg viewBox="0 0 57 89" aria-hidden="true"><rect width="57" height="89" style="fill:var(--back)"/>${inner}</svg>`;
const petals = [0, 72, 144, 216, 288].map((a) => `<circle cx="28.5" cy="21" r="8.5" fill="#de4846" stroke="#1f1c1a" transform="rotate(${a} 28.5 31)"/>`).join('');
const bonus = back(`<rect x="3.5" y="3.5" width="50" height="82" rx="4" fill="#f8cf45" stroke="#1f1c1a" stroke-width=".8"/>${petals}<circle cx="28.5" cy="31" r="5.5" fill="#fff" stroke="#1f1c1a"/><text x="28.5" y="65" font-size="13" font-weight="700" text-anchor="middle" fill="#1f1c1a">보너스</text><text x="28.5" y="79" font-size="11" font-weight="700" text-anchor="middle" fill="#b3202a">쌍피</text>`);

export const backSVG = back('<path d="M3 28L28.5 4L54 28M3 54L28.5 30L54 54M3 80L28.5 56L54 80" fill="none" style="stroke:color-mix(in srgb,var(--back),#000 22%)" stroke-width="3"/>');

export function cardFace(id) {
  if (!CARDS[id].m) return bonus;
  return `<i class="face" style="background-position:${(id % 8) / 7 * 100}% ${Math.floor(id / 8) / 5 * 100}%"></i>`;
}

const KIND = { gwang: '광', yeol: '열끗', tti: '띠', pi: '피' };
const TAG = { hong: '홍단', cheong: '청단', cho: '초단', godori: '고도리', gukjin: '국진', ssang: '쌍피', bonus: '보너스 쌍피' };
export function cardName(id) {
  const c = CARDS[id];
  const kind = t(`term.${TAG[c.tag] || KIND[c.k]}`);
  return c.m ? t('term.month', { m: c.m, kind }) : kind;
}
