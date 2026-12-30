// 섯다 방: 자리·방장·관전·봇·냥은 고스톱 방과 같고 규칙만 다르다.
import { EXP } from './level.js';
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
  get gain() { return EXP.seotda; }
  get grace() { return 8000; } // 입장 중 화면은 3초쯤이고, 나머지는 느린 연결의 몫
  view(f, seat) { return Seotda.view(f, seat); }
  newGame(n, first) { return new Seotda(n, { first, cards: this.cards, unit: this.unit, stacks: this.players.map((p) => p.acct.money) }); }

  /** 자리를 비우거나 나간 사람의 냥은 대신 걸지 않는다 */
  bot(g) {
    const p = this.players[g.turn];
    return p.bot && p.acct.play ? seotdaBot(g) : seotdaIdle(g);
  }

  finish(g) {
    g.result.money = [...g.result.pay]; // 판을 시작할 때 가진 냥 안에서만 걸었다
    this.settle(g.result);
    this.credit(g.result);
    this.first = g.result.winner;
  }

  handle(token, msg) {
    if (msg?.t !== 'cards') { super.handle(token, msg); return; }
    if (token !== this.host || !this.find(token) || this.game || ![2, 3].includes(msg.cards)) return;
    this.cards = msg.cards;
    this.sync();
  }

  info(p) { return { ...super.info(p), cards: this.cards }; }
}
