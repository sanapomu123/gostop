// 섯다 방: 자리·방장·관전·봇·냥은 고스톱 방과 같고 규칙만 다르다.
import { Room } from './room.js';
import { Seotda, seotdaBot, seotdaIdle } from './seotda.js';

export class SeotdaRoom extends Room {
  constructor(code, options = {}) {
    super(code, { botMs: 1100, ...options, seon: false });
    this.cards = 2; // 두 장 섯다 · 세 장 섯다
  }
  get kind() { return 'seotda'; }
  get max() { return 4; }
  get counts() { return false; } // 전적은 고스톱만 센다
  view(f, seat) { return Seotda.view(f, seat); }
  newGame(n, first) { return new Seotda(n, { first, cards: this.cards, unit: this.unit, stacks: this.players.map((p) => p.acct.money) }); }

  /** 자리를 비우거나 나간 사람의 냥은 대신 걸지 않는다 */
  bot(g) {
    const p = this.players[g.turn];
    return p.bot && p.acct.play ? seotdaBot(g) : seotdaIdle(g);
  }

  finish(g) {
    this.settle(g.result);
    this.credit(g.result);
    this.first = g.result.winner;
  }

  /** 판을 시작할 때 가진 냥 안에서만 걸었으니 그대로 주고받는다. 다만 봇과 주고받은 냥(r.bots)은 쌓이지도 나가지도 않는다 */
  settle(r) {
    const play = this.players.map((p) => this.local || !!p.acct.play); // 혼자 연습은 연습용 냥이라 그대로 주고받는다
    const sum = (sign, seats) => r.pay.reduce((a, v, i) => a + (v * sign > 0 && seats(i) ? v * sign : 0), 0);
    const all = sum(1, () => true); // 딴 냥의 합 = 잃은 냥의 합
    // 여럿이 얽히면 사람이 딴(잃은) 몫의 비율로 나눠 본다. 끝자리는 냥이 새로 생기지 않는 쪽으로 맞춘다
    const won = sum(1, (i) => !play[i]), lost = sum(-1, (i) => !play[i]);
    r.money = r.pay.map((v, i) => (!v || play[i] ? v : Math.floor((v * (v > 0 ? lost : won)) / all) || 0));
    r.bots = r.pay.map((v, i) => v - r.money[i]);
  }

  handle(token, msg) {
    if (msg?.t !== 'cards') { super.handle(token, msg); return; }
    if (token !== this.host || !this.find(token) || this.game || ![2, 3].includes(msg.cards)) return;
    this.cards = msg.cards;
    this.sync();
  }

  info(p) { return { ...super.info(p), cards: this.cards }; }
}
