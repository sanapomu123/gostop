// 경험치와 레벨. 냥을 써도 레벨과 랭킹은 그대로다.
// 친구와 한 판을 끝까지 치면 play, 이기면 win 을 더. 섯다는 판이 짧아 적게 준다. day 는 출석체크.
// quit 은 친구와 치던 판을 도중에 나갈 때 깎는 값
export const EXP = { gostop: { play: 10, win: 20 }, seotda: { play: 2, win: 4 }, day: 20, quit: 20 };
/** lv 레벨에서 다음 레벨까지 필요한 경험치 */
export const need = (lv) => 50 + 50 * lv;
/** 모은 경험치로 본 레벨. have / next 는 지금 레벨에서 채운 만큼과 채울 만큼 */
export function levelOf(exp) {
  let lv = 1, have = Math.max(0, exp || 0);
  while (have >= need(lv)) have -= need(lv++);
  return { lv, have, next: need(lv) };
}
/** 레벨에 따라 올라가는 등급. 그림은 public/grades.js, 이름은 public/theme.js 의 level.* */
export const GRADES = [{ from: 1, key: 'sprout' }, { from: 5, key: 'bud' }, { from: 10, key: 'flower' }, { from: 20, key: 'gold' }];
export const gradeOf = (lv) => GRADES.findLast((g) => lv >= g.from);
/** 레벨이 생기기 전에 친 판을 경험치로 바꾼다 */
export const fromStats = (s) => (s ? (s.g || 0) * EXP.gostop.play + (s.w || 0) * EXP.gostop.win : 0);
