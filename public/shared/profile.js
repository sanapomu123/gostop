// 프로필 자료 형식. 서버도 받은 값을 이 함수로 거른다.
// 아바타: 32×32 칸을 한 글자씩(0~v, 팔레트 번호) 적은 1024글자.
export const AVATAR = /^[0-9a-v]{1024}$/;
export const EMPTY_STATS = { g: 0, w: 0, d: 0, best: 0, net: 0, run: 0, maxrun: 0 };

export const cleanText = (s, n) => String(s ?? '').replace(/[\p{C}]/gu, '').trim().slice(0, n);

export function cleanStats(raw) {
  const out = {};
  for (const k in EMPTY_STATS) out[k] = Number.isSafeInteger(raw?.[k]) && (k === 'net' || raw[k] >= 0) ? raw[k] : 0;
  return out;
}

export function cleanProfile(raw) {
  return {
    bio: cleanText(raw?.bio, 30),
    avatar: typeof raw?.avatar === 'string' && AVATAR.test(raw.avatar) ? raw.avatar : null,
    stats: cleanStats(raw?.stats),
  };
}

/** 한 판 결과를 전적에 더한다. money 는 내가 딴(잃은) 머니, points 는 이긴 점수. */
export function addGame(stats, { outcome, money, points }) {
  const s = cleanStats(stats);
  s.g++;
  s.net += money;
  if (outcome === 'draw') s.d++;
  else if (outcome === 'win') { s.w++; s.run++; s.maxrun = Math.max(s.maxrun, s.run); s.best = Math.max(s.best, points); } else s.run = 0;
  return s;
}
