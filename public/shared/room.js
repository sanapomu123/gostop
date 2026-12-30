// 방: 자리, 방장, 판 진행, 자동 진행. 통신 방식은 모른다 (send 함수만 받는다).
import { EXP } from './level.js';
import { Game, botAction } from './engine.js';
import { Seon } from './seon.js';
import { cleanText as clean, cleanProfile, addGame } from './profile.js';
import { START_MONEY } from './accounts.js';

const BOT_NAMES = ['봇 순이', '봇 돌이', '봇 영감', '봇 카푹'];
const MAX_WATCHERS = 20;
// 봇과 혼자 연습하는 사람의 냥. 모자라면 판을 시작할 때 다시 채운다.
const playMoney = () => ({ money: START_MONEY, play: true });
const FRAME_MS = 520; // 화면이 한 장면을 보여주는 시간

const newToken = () => [...globalThis.crypto.getRandomValues(new Uint8Array(16))]
  .map((b) => b.toString(16).padStart(2, '0')).join('');

export class Room {
  constructor(code, { turnMs = 60000, awayMs = 12000, botMs = 700, frameMs = FRAME_MS, local = false, seon = true, onPaid = () => {} } = {}) {
    Object.assign(this, { code, turnMs, awayMs, botMs, frameMs, local, seon, onPaid });
    this.players = []; // { name, token, bot, send, acct } (acct.money = 보유 냥)
    this.watchers = []; // { name, token, send }
    this.host = null; // token
    this.unit = 100;
    this.game = null;
    this.round = 0;
    this.mult = 1;
    this.first = 0;
    this.timer = null;
    this.emptySince = Date.now();
  }

  // ---------- 게임마다 다른 부분 (cabo-room.js, seotda-room.js 에서 바꾼다) ----------
  get kind() { return 'gostop'; }
  get max() { return 3; }
  get counts() { return true; } // 전적에 남기는 게임인가
  get gain() { return EXP.gostop; } // 한 판에 주는 경험치
  bot(g) { return g instanceof Seon ? g.bot() : botAction(g); }
  view(f, seat) { return (f.state.phase === 'seon' ? Seon : Game).view(f, seat); }
  newGame(n, first) { return new Game(n, { first, mult: this.mult }); }
  finish(g) {
    const r = g.result;
    this.pay(r);
    this.mult = r.winner < 0 ? Math.min(this.mult * 2, 8) : 1;
    if (r.winner >= 0) this.first = r.winner;
  }

  get playing() { return !!this.game && this.game.phase !== 'over'; }
  get humans() { return this.players.filter((p) => !p.bot); }
  get online() { return this.humans.filter((p) => p.send); }
  find(token) { return this.players.find((p) => !p.bot && p.token === token); }

  get need() { return this.unit * 10; } // 판을 시작하는 데 있어야 하는 냥

  watch(msg, send) {
    if (this.watchers.length >= MAX_WATCHERS) return { error: 'manywatch' };
    const w = { name: clean(msg.name, 10) || '손님', token: newToken(), send };
    this.watchers.push(w);
    this.sync();
    return { player: w };
  }

  /** 새로 들어오거나(token 없음) 끊긴 자리로 돌아온다. 실패하면 { error }. */
  join(msg, send, acct = playMoney()) {
    if (msg.watch) return this.watch(msg, send);
    const { name, token } = msg;
    // 한 계정은 한 자리에만 앉는다. 다른 기기나 탭에서 들어와도 앉던 자리로 간다.
    let p = this.players.find((x) => !x.bot && x.acct === acct) ?? (token && this.find(token));
    if (p) {
      const old = p.send;
      p.send = send;
      p.gone = p.leaving = false; // 새로 들어온 화면은 나가기 예약을 모른다. 예약해 둔 화면이면 다시 알려 온다
      if (msg.avatar) Object.assign(p, cleanProfile(msg));
      if (old && old !== send) old({ t: 'replaced' });
    } else {
      p = { name: this.uniqueName(clean(name, 10) || '손님'), token: newToken(), bot: false, send, acct, ...cleanProfile(msg) };
      if (!this.playing) this.prune();
      const i = this.players.findIndex((x) => x.bot);
      const canAdd = this.players.length < this.max && !this.game;
      if (canAdd) this.players.push(p);
      else if (i >= 0 && !this.playing) this.players[i] = Object.assign(p, { match: this.players[i].match }); // 판과 판 사이에는 봇 자리를 이어받는다
      else return { error: this.playing ? 'playing' : 'full' };
    }
    if (!this.find(this.host)?.send) this.host = p.token;
    this.sync();
    this.schedule();
    return { player: p };
  }

  uniqueName(name, self) {
    let n = name;
    for (let i = 2; this.players.some((p) => p !== self && p.name === n); i++) n = `${name}${i}`;
    return n;
  }

  disconnect(token, send) {
    if (this.unwatch(token)) return;
    const p = this.find(token);
    if (!p || p.send !== send) return;
    p.send = null;
    this.passHost();
    if (!this.online.length) this.emptySince = Date.now();
    this.sync();
    this.schedule();
  }

  unwatch(token) {
    const i = this.watchers.findIndex((w) => w.token === token);
    if (i < 0) return false;
    this.watchers.splice(i, 1);
    this.sync();
    return true;
  }

  get grace() { return 8000; } // 첫 판을 시작하고 이만큼은 '입장 중' 화면에서 나가도 깎지 않는다. 화면은 3초쯤이고 나머지는 느린 연결의 몫
  /** 지금 스스로 나가면 깎이는 경험치. 다른 사람과 함께 치는 판이 한창일 때만 깎는다 */
  fine(p) {
    if (this.local || !p?.acct || p.bot || !this.players.includes(p) || !this.playing || this.game instanceof Seon || this.online.length < 2) return 0;
    return Math.min(EXP.quit, p.acct.exp ?? 0);
  }

  leave(token) {
    if (this.unwatch(token)) return;
    const i = this.players.findIndex((p) => !p.bot && p.token === token);
    if (i < 0) return;
    if (this.playing && !(this.game instanceof Seon)) { // 선을 정하는 중이면 아직 시작 전이라 대기실로 돌아간다
      this.players[i] = { ...this.makeBot(), acct: this.players[i].acct, match: this.players[i].match }; // 나가도 이 판의 정산은 나간 사람 몫이다
    } else if (this.game?.phase === 'over') { // 남은 사람은 결과를 마저 본다. 자리는 다음 판을 시작할 때 비운다
      Object.assign(this.players[i], { gone: true, send: null, token: newToken() });
    } else {
      this.players.splice(i, 1);
      this.toLobby();
    }
    this.passHost();
    if (!this.online.length) this.emptySince = Date.now();
    this.sync();
    this.schedule();
  }

  /** 판이 끝난 뒤 나간 사람의 자리를 비우고 대기실로 돌아간다 */
  prune() {
    if (!this.players.some((p) => p.gone)) return;
    this.players = this.players.filter((p) => !p.gone);
    this.toLobby();
  }

  passHost() {
    if (!this.find(this.host)?.send) this.host = this.online[0]?.token ?? this.host;
  }

  makeBot() {
    const free = BOT_NAMES.filter((n) => !this.players.some((p) => p.name === n)); // 넷 가운데 아직 없는 봇을 똑같은 확률로
    const name = free[Math.floor(Math.random() * free.length)] ?? BOT_NAMES[0];
    return { name, token: null, bot: true, send: null, acct: playMoney() };
  }

  toLobby() { for (const p of this.players) p.leaving = false; this.game = null; this.mult = 1; this.first = 0; }

  handle(token, msg) {
    const p = this.find(token);
    if (msg?.t === 'leave') {
      const early = msg.early === true && this.round === 1 && Date.now() - this.began < this.grace;
      const fine = early ? 0 : this.fine(p);
      if (fine) { p.acct.exp -= fine; this.onPaid([p.acct]); }
      this.leave(token);
      return;
    }
    if (!p || !msg || typeof msg !== 'object') return;
    const isHost = token === this.host;
    switch (msg.t) {
      case 'act': {
        if (!this.playing || !this.game.act(this.players.indexOf(p), msg.a)) return;
        this.afterAct();
        return;
      }
      case 'chat': {
        const text = clean(msg.text, 60);
        if (text) this.all({ t: 'chat', seat: this.players.indexOf(p), name: p.name, text });
        return;
      }
      case 'book': // 이번 판이 끝나면 나간다고 모두에게 알린다. 나가는 것은 그 사람 화면이 한다
        if (!this.playing || !!p.leaving === !!msg.on) return;
        p.leaving = !!msg.on;
        this.sync();
        return;
      case 'profile':
        Object.assign(p, cleanProfile(msg), { name: this.uniqueName(clean(msg.name, 10) || p.name, p) });
        this.sync();
        return;
    }
    if (!isHost || this.playing) return;
    switch (msg.t) {
      case 'addBot':
        if (this.game || this.players.length >= this.max) return;
        this.players.push(this.makeBot());
        break;
      case 'removeBot': {
        const i = this.players.findLastIndex((x) => x.bot);
        if (this.game || i < 0) return;
        this.players.splice(i, 1);
        break;
      }
      case 'kick': {
        const k = this.players[msg.seat];
        if (this.game || !k || k.bot || k === p) return;
        k.send?.({ t: 'kicked' });
        this.players.splice(msg.seat, 1);
        break;
      }
      case 'unit':
        if (![10, 100, 500, 1000].includes(msg.unit) || this.game) return;
        this.unit = msg.unit;
        break;
      case 'lobby': this.prune(); this.toLobby(); break;
      case 'start':
        this.prune();
        if (this.players.length < 2) break;
        this.start();
        return;
      default: return;
    }
    this.sync();
  }

  start() {
    for (const p of this.players) if (p.acct.play && p.acct.money < this.need) p.acct.money = Math.max(START_MONEY, this.need);
    const poor = this.players.find((p) => p.acct.money < this.need);
    if (poor) { this.all({ t: 'poor', name: poor.name, need: this.need }); return; }
    const n = this.players.length;
    this.round++;
    this.began = Date.now();
    // 첫 판은 패를 골라 선을 정하고, 다음 판부터는 이긴 사람이 선
    if (!this.game && this.seon) this.game = new Seon(n);
    else {
      if (!this.game) this.first = Math.floor(Math.random() * n);
      this.game = this.newGame(n, this.first % n);
    }
    this.afterAct();
  }

  afterAct(before = []) {
    const g = this.game;
    if (g.phase === 'done') {
      this.first = g.winner;
      this.game = this.newGame(this.players.length, this.first);
      this.afterAct(g.drain());
      return;
    }
    if (g.phase === 'over') this.finish(g);
    const frames = [...before, ...g.drain()];
    this.schedule((frames.length - 1) * this.frameMs);
    this.sync(frames);
  }

  /** 가진 만큼만 낸다. 이긴 사람은 실제로 걷힌 냥을 받는다. */
  pay(r) {
    r.money = r.pay.map((v, i) => (v < 0 ? -Math.min(-v * this.unit, this.players[i].acct.money) : 0));
    if (r.winner >= 0) r.money[r.winner] = -r.money.reduce((a, b) => a + b, 0);
    r.short = r.pay.some((v, i) => v < 0 && r.money[i] !== v * this.unit);
    this.settle(r);
    this.credit(r);
  }

  /** 봇과 주고받은 냥(r.bots)은 쌓이지도 나가지도 않게 r.money 에서 뺀다 */
  settle(r) {
    const all = r.money, play = this.players.map((p) => this.local || !!p.acct.play); // 혼자 연습은 연습용 냥이라 그대로 주고받는다
    const sum = (sign, seats) => all.reduce((a, v, i) => a + (v * sign > 0 && seats(i) ? v * sign : 0), 0);
    const total = sum(1, () => true); // 딴 냥의 합 = 잃은 냥의 합
    // 여럿이 얽히면 사람이 딴(잃은) 몫의 비율로 나눠 본다. 끝자리는 냥이 새로 생기지 않는 쪽으로 맞춘다
    const won = sum(1, (i) => !play[i]), lost = sum(-1, (i) => !play[i]);
    r.money = all.map((v, i) => (!v || play[i] ? v : Math.floor((v * (v > 0 ? lost : won)) / total) || 0));
    r.bots = all.map((v, i) => v - r.money[i]);
  }

  /** r.money 를 저마다의 냥에 더하고 저장한다 */
  credit(r) {
    // 사람이 둘 이상인 판만 전적에 남긴다(봇이 끼어도 센다). 도중에 나가 봇이 대신 친 자리는 나간 사람의 판이다.
    const friends = !this.local && this.players.filter((p) => !p.acct.play).length >= 2, counts = this.counts && friends;
    r.exp = this.players.map(() => 0); // 이 판에서 얻은 경험치. 도중에 나간 사람은 받지 못한다
    const paid = this.players.map(({ acct, bot }, i) => {
      acct.money += r.money[i];
      if (friends && !acct.play && !bot) {
        r.exp[i] = this.gain.play + (r.winner === i ? this.gain.win : 0);
        acct.exp = (acct.exp ?? 0) + r.exp[i];
      }
      if (counts && !acct.play) {
        const won = r.winner === i;
        acct.stats = addGame(acct.stats, { outcome: r.winner < 0 ? 'draw' : won ? 'win' : 'lose', money: r.money[i], points: won ? Math.max(0, ...(r.losers ?? []).map((l) => l.points)) : 0 });
      }
      return acct;
    });
    for (const p of this.players) if (p.bot && !p.acct.play) p.acct = playMoney();
    this.onPaid(paid.filter((a) => !a.play));
  }

  /** 봇·자리 비움·시간 초과일 때 대신 둔다. */
  schedule(animMs = 0) {
    clearTimeout(this.timer);
    this.deadline = 0;
    if (!this.playing) return;
    if (!this.online.length) return; // 모두 끊기면 멈춰서 기다린다
    const p = this.players[this.game.turn];
    const wait = animMs + (p.bot ? this.botMs * (this.game.phase === 'gostop' ? 3 : 1) : p.send ? (this.game instanceof Seon ? Math.min(this.turnMs, 20000) : this.turnMs) : this.awayMs);
    if (!p.bot && this.local) return; // 혼자 연습은 시간 제한 없음
    if (!p.bot) this.deadline = Date.now() + wait;
    this.timer = setTimeout(() => {
      if (this.playing && this.game.act(this.game.turn, this.bot(this.game))) this.afterAct();
    }, wait);
  }

  info(p) {
    return {
      code: this.code, game: this.kind, max: this.max, unit: this.unit, round: this.round, local: this.local, need: this.need, watchers: this.watchers.map((w) => w.name),
      host: this.players.findIndex((x) => x.token && x.token === this.host),
      you: this.players.indexOf(p),
      fine: this.fine(p),
      left: this.deadline ? this.deadline - Date.now() : 0,
      players: this.players.map((x) => ({ name: x.name, bot: x.bot, on: x.bot || !!x.send, leaving: !!x.leaving, total: x.acct.money, bio: x.bio, avatar: x.avatar, stats: x.acct.stats ?? x.stats, exp: x.acct.exp, no: x.acct.no })),
    };
  }

  /** frames 를 주면 새 진행, 없으면 현재 상태만 보낸다. */
  sync(frames) {
    const live = frames ?? (this.game ? [{ ev: null, state: this.game.capture() }] : []);
    this.players.forEach((p, i) => p.send?.({
      t: 'state', room: this.info(p), frames: live.map((f) => this.view(f, i)),
    }));
    const seen = this.watchers.length ? live.map((f) => this.view(f, -1)) : [];
    for (const w of this.watchers) w.send({ t: 'state', room: this.info(w), frames: seen });
  }

  all(msg) { [...this.players, ...this.watchers].forEach((p) => p.send?.(msg)); }

  close() { clearTimeout(this.timer); }
}
