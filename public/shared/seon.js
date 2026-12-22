// 선 정하기: 열두 달 패를 한 장씩 뒤집어 놓고 고른다. 가장 높은 월을 고른 사람이 선.
import { CARDS, cryptoRandom } from './engine.js';

export class Seon {
  constructor(n, rng = cryptoRandom) {
    const pick = (a) => a.splice(Math.floor(rng() * a.length), 1)[0];
    const months = Array.from({ length: 12 }, (_, i) => i + 1);
    this.n = n;
    this.cards = Array.from({ length: 12 }, () => {
      const m = pick(months);
      return pick(CARDS.flatMap((c, id) => (c.m === m ? [id] : [])));
    });
    this.by = Array(12).fill(-1); // 누가 골랐는지
    this.phase = 'seon'; // seon | done
    this.winner = -1;
    this.frames = [];
  }

  // 순서 없이 아무나 먼저 고른다. turn 은 대신 골라 줄 때 쓰는 다음 사람
  get waiting() { return Array.from({ length: this.n }, (_, i) => i).filter((i) => !this.by.includes(i)); }
  get turn() { return this.waiting[0] ?? this.winner; }

  act(seat, a) {
    if (this.phase !== 'seon' || a?.type !== 'pick' || !this.waiting.includes(seat) || this.by[a.i] !== -1) return false;
    this.by[a.i] = seat;
    if (!this.waiting.length) {
      this.phase = 'done';
      const month = (i) => (this.by[i] < 0 ? 0 : CARDS[this.cards[i]].m);
      this.winner = this.by[this.cards.reduce((best, _, i) => (month(i) > month(best) ? i : best), 0)];
    }
    this.frames.push({ ev: { type: this.winner < 0 ? 'pick' : 'seon', seat }, state: this.capture() });
    return true;
  }

  bot() {
    const free = this.by.flatMap((s, i) => (s < 0 ? [i] : []));
    return { type: 'pick', i: free[Math.floor(cryptoRandom() * free.length)] };
  }

  capture() {
    return { phase: 'seon', n: this.n, turn: this.turn, winner: this.winner, by: [...this.by], cards: [...this.cards] };
  }

  drain() {
    const f = this.frames;
    this.frames = [];
    if (this.phase === 'seon') f.push({ ev: null, state: this.capture() });
    return f;
  }

  /** 고르지 않은 패는 무엇인지 알려 주지 않는다 */
  static view({ ev, state: s }, seat) {
    return { ev, state: { ...s, you: seat, cards: s.cards.map((id, i) => (s.by[i] < 0 ? null : id)) } };
  }
}
