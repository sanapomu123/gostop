// 방: 자리, 방장, 판 진행, 자동 진행. 통신 방식은 모른다 (send 함수만 받는다).
import { Game, botAction } from './engine.js';
import { cleanText as clean, cleanProfile } from './profile.js';

const BOT_NAMES = ['봇 순이', '봇 돌이', '봇 영감'];
const FRAME_MS = 520; // 화면이 한 장면을 보여주는 시간

const newToken = () => [...globalThis.crypto.getRandomValues(new Uint8Array(16))]
  .map((b) => b.toString(16).padStart(2, '0')).join('');

export class Room {
  constructor(code, { turnMs = 60000, awayMs = 12000, botMs = 700, frameMs = FRAME_MS, local = false } = {}) {
    Object.assign(this, { code, turnMs, awayMs, botMs, frameMs, local });
    this.players = []; // { name, token, bot, send, total }
    this.host = null; // token
    this.unit = 100;
    this.game = null;
    this.round = 0;
    this.mult = 1;
    this.first = 0;
    this.timer = null;
    this.emptySince = Date.now();
  }

  get playing() { return !!this.game && this.game.phase !== 'over'; }
  get humans() { return this.players.filter((p) => !p.bot); }
  get online() { return this.humans.filter((p) => p.send); }
  find(token) { return this.players.find((p) => !p.bot && p.token === token); }

  /** 새로 들어오거나(token 없음) 끊긴 자리로 돌아온다. 실패하면 { error }. */
  join(msg, send) {
    const { name, token, force } = msg;
    let p = token && this.find(token);
    if (p && p.send && !force) p = null; // 같은 브라우저의 다른 탭
    if (p) {
      const old = p.send;
      p.send = send;
      if (msg.avatar) Object.assign(p, cleanProfile(msg));
      if (old && old !== send) old({ t: 'replaced' });
    } else {
      p = { name: this.uniqueName(clean(name, 10) || '손님'), token: newToken(), bot: false, send, total: 0, ...cleanProfile(msg) };
      const i = this.players.findIndex((x) => x.bot);
      const canAdd = this.players.length < 3 && !this.game;
      if (canAdd) this.players.push(p);
      else if (i >= 0) { p.total = this.players[i].total; this.players[i] = p; } // 봇 자리를 이어받는다
      else return { error: this.players.length >= 3 ? 'full' : 'playing' };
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
    const p = this.find(token);
    if (!p || p.send !== send) return;
    p.send = null;
    this.passHost();
    if (!this.online.length) this.emptySince = Date.now();
    this.sync();
    this.schedule();
  }

  leave(token) {
    const i = this.players.findIndex((p) => !p.bot && p.token === token);
    if (i < 0) return;
    if (this.playing) {
      this.players[i] = this.makeBot(this.players[i].total);
    } else {
      this.players.splice(i, 1);
      this.toLobby();
    }
    this.passHost();
    if (!this.online.length) this.emptySince = Date.now();
    this.sync();
    this.schedule();
  }

  passHost() {
    if (!this.find(this.host)?.send) this.host = this.online[0]?.token ?? this.host;
  }

  makeBot(total = 0) {
    const name = BOT_NAMES.find((n) => !this.players.some((p) => p.name === n));
    return { name, token: null, bot: true, send: null, total };
  }

  toLobby() { this.game = null; this.mult = 1; this.first = 0; }

  handle(token, msg) {
    const p = this.find(token);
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
      case 'profile':
        Object.assign(p, cleanProfile(msg), { name: this.uniqueName(clean(msg.name, 10) || p.name, p) });
        this.sync();
        return;
      case 'leave': this.leave(token); return;
    }
    if (!isHost || this.playing) return;
    switch (msg.t) {
      case 'addBot':
        if (this.game || this.players.length >= 3) return;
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
      case 'lobby': this.toLobby(); break;
      case 'start': if (this.players.length >= 2) this.start(); return;
      default: return;
    }
    this.sync();
  }

  start() {
    const n = this.players.length;
    if (!this.game) this.first = Math.floor(Math.random() * n);
    this.round++;
    this.game = new Game(n, { first: this.first % n, mult: this.mult });
    this.afterAct();
  }

  afterAct() {
    const g = this.game;
    if (g.phase === 'over') {
      const r = g.result;
      r.pay.forEach((v, i) => { this.players[i].total += v * this.unit; });
      this.mult = r.winner < 0 ? Math.min(this.mult * 2, 8) : 1;
      if (r.winner >= 0) this.first = r.winner;
    }
    const frames = g.drain();
    this.schedule((frames.length - 1) * this.frameMs);
    this.sync(frames);
  }

  /** 봇·자리 비움·시간 초과일 때 대신 둔다. */
  schedule(animMs = 0) {
    clearTimeout(this.timer);
    this.deadline = 0;
    if (!this.playing) return;
    if (!this.online.length) return; // 모두 끊기면 멈춰서 기다린다
    const p = this.players[this.game.turn];
    const wait = animMs + (p.bot ? this.botMs : p.send ? this.turnMs : this.awayMs);
    if (!p.bot && this.local) return; // 혼자 연습은 시간 제한 없음
    if (!p.bot) this.deadline = Date.now() + wait;
    this.timer = setTimeout(() => {
      if (this.playing && this.game.act(this.game.turn, botAction(this.game))) this.afterAct();
    }, wait);
  }

  info(p) {
    return {
      code: this.code, unit: this.unit, round: this.round, local: this.local,
      host: this.players.findIndex((x) => x.token && x.token === this.host),
      you: this.players.indexOf(p),
      left: this.deadline ? this.deadline - Date.now() : 0,
      players: this.players.map((x) => ({ name: x.name, bot: x.bot, on: x.bot || !!x.send, total: x.total, bio: x.bio, avatar: x.avatar, stats: x.stats })),
    };
  }

  /** frames 를 주면 새 진행, 없으면 현재 상태만 보낸다. */
  sync(frames) {
    const live = frames ?? (this.game ? [{ ev: null, state: this.game.capture() }] : []);
    this.players.forEach((p, i) => p.send?.({
      t: 'state', room: this.info(p), frames: live.map((f) => Game.view(f, i)),
    }));
  }

  all(msg) { this.players.forEach((p) => p.send?.(msg)); }

  close() { clearTimeout(this.timer); }
}
