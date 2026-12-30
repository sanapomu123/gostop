// 카보 방: 자리·방장·관전·봇은 고스톱 방과 같고 규칙과 점수만 다르다. 냥은 걸지 않는다.
import { Room } from './room.js';
import { Cabo, caboBot } from './cabo.js';

export class CaboRoom extends Room {
  constructor(code, options = {}) { super(code, { botMs: 900, frameMs: 700, ...options, seon: false }); }
  get kind() { return 'cabo'; }
  get max() { return 4; }
  get need() { return 0; }
  fine() { return 0; } // 경험치를 주지 않으니 깎지도 않는다
  bot(g) { return caboBot(g); }
  view(f, seat) { return Cabo.view(f, seat); }

  newGame(n, first) {
    if (this.game?.result?.match) for (const p of this.players) p.match = null; // 지난 승부가 끝났으면 0점부터
    const g = new Cabo(n, { first, totals: this.players.map((p) => p.match?.points ?? 0), resets: this.players.map((p) => !!p.match?.reset) });
    this.players.forEach((p, i) => {
      if (p.bot) for (let k = 0; k < 2; k++) g.act(i, { type: k ? 'ok' : 'peek', slots: [0, 1] });
    });
    return g;
  }

  finish(g) {
    this.players.forEach((p, i) => { p.match = { points: g.totals[i], reset: g.resets[i] }; });
    this.first = g.result.winners[0];
  }

  toLobby() { super.toLobby(); for (const p of this.players) p.match = null; }
}
