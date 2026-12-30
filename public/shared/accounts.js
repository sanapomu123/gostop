// 계정: 고유번호, 보유 냥, 전적, 친구, 짝 맞추기, 랭킹. 서버가 들고 있고, 연습판에서는 브라우저가 들고 있다.
import { CARDS, cryptoRandom, shuffle } from './engine.js';
import { cleanText, cleanStats, AVATAR } from './profile.js';
import { EXP, fromStats } from './level.js';

export const START_MONEY = 10000;
export const MAX_GIVE = 100_000_000; // 관리자가 한 번에 줄 수 있는 냥
export const DRAW_BELOW = 10000; // 이보다 적을 때만 짝 맞추기를 시작할 수 있다
export const MATCH = { pairs: 8, tries: 25, ms: 45000, pay: 2000, bonus: 4000 }; // 짝 맞추기: 쌍, 기회, 제한 시간, 한 쌍의 냥, 모두 맞히면 더 주는 냥
export const DAY = { money: 10000, ms: 12 * 60 * 60 * 1000 }; // 출석체크: 받는 냥, 다시 받을 수 있을 때까지의 시간
export const KEY = /^[a-z2-9]{20}$/; // 브라우저마다 하나씩 간직하는 열쇠. 한 계정에 여러 기기의 열쇠가 붙는다
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const MAX_KEYS = 20, MAX_ACCOUNTS = 5000, MAX_FRIENDS = 100, NEW_PER_MIN = 60, ONLINE_MS = 45000;

/** 고유번호 모양: 영어 대문자와 숫자가 모두 든 5글자. 헷갈리는 I·L·O·0·1 은 쓰지 않는다. */
const bareNo = (s) => s.replace(/^(no\.?|id\s*[:：]?)\s*/i, ''); // 고유번호에는 I 와 O 가 없어 앞머리와 헷갈리지 않는다
export const NO = /^(?=.*[A-Z])(?=.*[2-9])[A-HJKMNP-Z2-9]{5}$/;
function makeNo(rng) {
  let no;
  do no = Array.from({ length: 5 }, () => LETTERS[Math.floor(rng() * LETTERS.length)]).join(''); while (!NO.test(no));
  return no;
}
/** 순번이던 옛 고유번호를 새 모양으로. 같은 계정이면 어느 서버에서 바꿔도 같은 값이 나온다. */
function convertNo(code) {
  let h = 2166136261;
  for (const c of `no:${code}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return makeNo(() => {
    h = (h + 0x6d2b79f5) | 0;
    let x = Math.imul(h ^ (h >>> 15), 1 | h);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  });
}

export const newKey = () => Array.from(globalThis.crypto.getRandomValues(new Uint8Array(20)), (b) => 'abcdefghijklmnopqrstuvwxyz234567'[b % 32]).join('');

/** 짝 맞추기 한 판. 열두 달에서 MATCH.pairs 달을 골라 두 장씩 깐다. 어디에 무슨 패가 있는지는 뒤집은 것만 알려 준다. */
function newMatch(rng) {
  const cards = [];
  for (const m of shuffle(Array.from({ length: 12 }, (_, i) => i + 1), rng).slice(0, MATCH.pairs)) cards.push(...shuffle(CARDS.filter((c) => c.m === m).map((c) => c.id), rng).slice(0, 2));
  return { cards: shuffle(cards, rng), got: [], up: null, left: MATCH.tries, won: 0, end: Date.now() + MATCH.ms };
}

export class Accounts {
  /** save(계정): 바뀐 계정을 저장. where(계정): 지금 있는 방 { code, playing } */
  constructor(list = [], { save = () => {}, remove = () => {}, hash = (k) => k, where = () => null, rng = cryptoRandom } = {}) {
    Object.assign(this, { save, remove, hash, where, rng });
    this.byCode = new Map();
    this.byKey = new Map();
    this.fresh = [];
    const nos = new Set();
    for (const a of list) this.put(a);
    // 배포로 서버 둘이 겹친 사이 같은 번호가 나갔으면 하나를 새 번호로 바꾼다
    for (const a of list) if (a.no) { if (nos.has(a.no)) { a.no = this.nextNo(); this.save(a); } nos.add(a.no); }
  }

  /** 고유번호: 아무도 쓰지 않는 무작위 5글자. 한 번 받으면 바뀌지 않는다. */
  nextNo() {
    const used = new Set([...this.byCode.values()].map((a) => a.no));
    let no;
    do no = makeNo(cryptoRandom); while (used.has(no));
    return no;
  }

  /** 다른 서버가 그사이 저장한 계정을 받아들인다. 같은 계정이면 내용만 바꾼다. */
  merge(rows) {
    for (const row of rows) {
      if (row.no && !NO.test(row.no)) row.no = convertNo(row.code);
      const a = this.byCode.get(row.code);
      if (a) { Object.assign(a, row); this.put(a); continue; }
      const clash = row.no && [...this.byCode.values()].some((x) => x.no === row.no);
      if (clash) row.no = this.nextNo();
      this.put(row);
      if (clash) this.save(row);
    }
  }

  put(a) {
    if (a.no && !NO.test(a.no)) a.no = convertNo(a.code);
    a.keys ??= [a.key];
    delete a.key;
    a.exp ??= fromStats(a.stats);
    this.byCode.set(a.code, a);
    for (const k of a.keys) this.byKey.set(k, a);
  }

  /** 이 이름으로 가입한 계정. 이름은 한 사람만 쓴다. */
  named(name) {
    const same = (s) => cleanText(s, 10).normalize('NFC').toLowerCase();
    const n = same(name);
    return n ? [...this.byCode.values()].find((a) => a.pw && same(a.name) === n) : undefined;
  }

  /** 처음 쓰는 이름으로 가입한다. pw 는 이미 암호화한 비밀번호. 이 기기에 가입 전 계정이 있으면 그 냥과 친구를 이어 쓴다. */
  register(key, m, pw) {
    if (this.named(m.name)) return null;
    if (this.find(key)?.pw) this.logout(key);
    const a = this.open(key);
    if (!a) return null;
    this.dress(a, m);
    a.stats ??= cleanStats(m.stats); // 브라우저에만 있던 옛 전적
    a.pw = pw;
    a.no = this.nextNo();
    this.save(a);
    return a;
  }

  /** 이 기기를 계정 a 에 잇는다. 이 기기에 따로 생긴 가입 전 계정은 a 에 합친다. */
  link(key, a, m = {}) {
    const old = this.find(key);
    if (old === a) return a;
    if (old?.pw) this.logout(key);
    else if (old) this.absorb(a, old, m);
    const k = this.hash(key);
    a.keys = [...a.keys, k];
    for (const x of a.keys.splice(0, Math.max(0, a.keys.length - MAX_KEYS))) this.byKey.delete(x);
    this.byKey.set(k, a);
    this.save(a);
    return a;
  }

  absorb(a, old, m) {
    const [x, y] = [cleanStats(a.stats), cleanStats(old.stats ?? m.stats)];
    a.stats = { g: x.g + y.g, w: x.w + y.w, d: x.d + y.d, net: x.net + y.net, run: x.run, best: Math.max(x.best, y.best), maxrun: Math.max(x.maxrun, y.maxrun) };
    a.exp += old.exp;
    a.money = Math.max(a.money, old.money); // 더하면 새 계정을 만들 때마다 냥이 늘어난다
    if (old.day) a.day = Math.max(a.day ?? 0, old.day);
    for (const o of this.byCode.values()) {
      if (o === a || o === old) continue;
      let touched = false;
      for (const k of ['friends', 'asks']) {
        if (!o[k].includes(old.code)) continue;
        o[k] = [...new Set(o[k].map((c) => (c === old.code ? a.code : c)))];
        touched = true;
      }
      if (touched) this.save(o);
    }
    for (const k of ['friends', 'asks']) a[k] = [...new Set([...a[k], ...old[k]])].filter((c) => c !== a.code && c !== old.code);
    a.asks = a.asks.filter((c) => !a.friends.includes(c));
    this.byCode.delete(old.code);
    for (const k of old.keys) this.byKey.delete(k);
    this.remove(old);
  }

  logout(key) {
    const a = this.find(key);
    if (!a) return;
    const k = this.hash(key);
    a.keys = a.keys.filter((x) => x !== k);
    this.byKey.delete(k);
    this.save(a);
  }
  find(key) { return KEY.test(key) ? this.byKey.get(this.hash(key)) : undefined; }

  /** 있는 계정을 열거나 새로 만든다. 만들 수 없으면 null */
  open(key) {
    if (!KEY.test(key)) return null;
    const old = this.find(key);
    if (old) return old;
    const now = Date.now();
    this.fresh = this.fresh.filter((t) => now - t < 60000);
    if (this.byCode.size >= MAX_ACCOUNTS || this.fresh.length >= NEW_PER_MIN) return null;
    this.fresh.push(now);
    let code;
    do code = Array.from({ length: 6 }, () => LETTERS[Math.floor(cryptoRandom() * LETTERS.length)]).join(''); while (this.byCode.has(code));
    const a = { code, keys: [this.hash(key)], name: '', avatar: null, money: START_MONEY, friends: [], asks: [] };
    this.put(a);
    this.save(a);
    return a;
  }

  /** 화면이 보낸 프로필을 적는다. 다른 사람이 쓰는 이름이면 이름만 그대로 두고 false */
  dress(a, { name, avatar, bio }) {
    const old = JSON.stringify([a.name, a.avatar, a.bio]);
    const free = !a.pw || (this.named(name ?? '') ?? a) === a;
    if (free) a.name = cleanText(name, 10) || a.name;
    if (typeof avatar === 'string' && AVATAR.test(avatar)) a.avatar = avatar;
    if (typeof bio === 'string') a.bio = cleanText(bio, 30);
    if (JSON.stringify([a.name, a.avatar, a.bio]) !== old) this.save(a);
    return free;
  }

  face(a) { return { no: a.no, code: a.code, name: a.name, avatar: a.avatar, money: a.money }; }

  /** 이름이나 고유번호(앞에 ID: 나 예전 표기인 No. 를 붙여도 된다)로 가입한 유저를 찾는다 */
  lookup(text) {
    const s = String(text ?? '').trim(), no = bareNo(s).toUpperCase();
    const byNo = [...this.byCode.values()].find((a) => a.no && a.no === no);
    return /^(no\.|id\s*[:：])/i.test(s) ? byNo : (s && this.named(s)) || byNo;
  }

  /** 관리자가 냥을 준다. 줄 수 없는 수면 false */
  give(a, n) {
    if (!Number.isInteger(n) || n < 1 || n > MAX_GIVE) return false;
    a.money += n;
    this.save(a);
    return true;
  }

  /** 다음 출석까지 남은 시간(ms). 지금 받을 수 있으면 0 */
  wait(a) { return Math.max(0, (a.day ?? 0) + DAY.ms - Date.now()); }

  me(a) {
    const friend = (x) => ({ ...this.face(x), money: undefined }); // 친구의 보유 냥은 보내지 않는다
    const people = (codes) => codes.map((c) => this.byCode.get(c)).filter(Boolean);
    return {
      ...this.face(a), bio: a.bio ?? '', stats: cleanStats(a.stats), exp: a.exp, wait: this.wait(a),
      asks: people(a.asks).map(friend),
      friends: people(a.friends).map((x) => {
        const room = this.where(x);
        return { ...friend(x), online: !!room || Date.now() - (this.seen.get(x) ?? 0) < ONLINE_MS, room };
      }),
    };
  }

  seen = new WeakMap(); // 마지막으로 본 시각. 저장하지 않는다

  rank(a) {
    const all = [...this.byCode.values()].filter((x) => x.no).sort((x, y) => y.exp - x.exp);
    // 경험치가 같으면 순위도 같다
    const place = (x) => all.findIndex((y) => y.exp === x.exp) + 1;
    return { count: all.length, top: all.slice(0, 100).map((x) => ({ ...this.face(x), code: undefined, money: undefined, exp: x.exp, place: place(x), me: x === a })), mine: a.no ? place(a) : 0 };
  }

  /** 화면의 요청 하나를 처리한다. 실패하면 { error }. admin: 관리자는 냥이 많아도 짝 맞추기를 할 수 있다 */
  run(a, m, admin = false) {
    this.seen.set(a, Date.now());
    const id = typeof m.code === 'string' ? m.code.trim() : '';
    // 화면에서 적는 것은 고유번호다. code 는 계정을 가리키는 안쪽 이름
    const other = this.byCode.get(id.toUpperCase()) ?? (id && this.lookup(`ID:${bareNo(id)}`)) ?? null;
    switch (m.op) {
      case 'me': return this.me(a);
      case 'dress': { const free = this.dress(a, m); return { ...this.me(a), taken: !free }; }
      case 'rank': return this.rank(a);
      case 'reset': a.stats = cleanStats(); this.save(a); return this.me(a); // 전적 지우기
      case 'day': { // 출석체크. 받은 때(a.day)부터 DAY.ms 가 지나야 다시 받는다
        const paid = !this.wait(a);
        if (paid) { a.day = Date.now(); a.money += DAY.money; a.exp += EXP.day; this.save(a); }
        return { ...this.me(a), paid };
      }
      case 'match': { // 하던 짝 맞추기를 이어 하거나 새로 시작한다
        if (m.start && !this.playing(a)) {
          if (a.money >= DRAW_BELOW && !admin) return { error: 'rich' };
          this.games.set(a, newMatch(this.rng));
        }
        return { game: this.table(a), money: a.money };
      }
      case 'flip': return this.flip(a, m.i);
      case 'ask': // 친구 요청. 상대가 이미 나에게 요청했으면 바로 친구가 된다
        if (!other) return { error: 'nofriend' };
        if (other === a) return { error: 'self' };
        if (a.friends.includes(other.code)) return { error: 'already' };
        if (a.asks.includes(other.code)) return this.accept(a, other);
        if (other.asks.length >= MAX_FRIENDS) return { error: 'manyfriends' };
        if (!other.asks.includes(a.code)) { other.asks.push(a.code); this.save(other); }
        return { ...this.me(a), sent: true };
      case 'accept': return other && a.asks.includes(other.code) ? this.accept(a, other) : this.me(a);
      case 'drop': // 친구 끊기 · 요청 거절
        if (other) {
          const cut = (list, c) => list.filter((x) => x !== c);
          a.asks = cut(a.asks, other.code);
          a.friends = cut(a.friends, other.code);
          other.friends = cut(other.friends, a.code);
          this.save(a); this.save(other);
        }
        return this.me(a);
      default: return { error: 'bad' };
    }
  }

  games = new WeakMap(); // 하고 있는 짝 맞추기. 저장하지 않는다
  playing(a) {
    const g = this.games.get(a);
    if (g && Date.now() < g.end) return g;
    this.games.delete(a); // 시간이 다 됐다
    return null;
  }

  /** 화면에 보내는 짝 맞추기 판: 뒤집힌 패만 담는다 */
  table(a) {
    const g = this.playing(a);
    if (!g) return null;
    const open = [...g.got, ...(g.up === null ? [] : [g.up])].map((i) => [i, g.cards[i]]);
    return { open, up: g.up, left: g.left, won: g.won, pairs: g.got.length / 2, ms: g.end - Date.now() };
  }

  /** i 번째 패를 뒤집는다. 두 장째면 짝인지 보고, 맞으면 바로 냥을 준다. */
  flip(a, i) {
    const g = this.playing(a);
    if (!g) return { error: 'nomatch' };
    if (!Number.isInteger(i) || i < 0 || i >= g.cards.length || g.up === i || g.got.includes(i)) return { error: 'bad' };
    const out = { card: g.cards[i] };
    if (g.up === null) g.up = i;
    else {
      out.hit = CARDS[g.cards[i]].m === CARDS[g.cards[g.up]].m;
      g.left--;
      if (out.hit) {
        g.got.push(g.up, i);
        const pay = MATCH.pay + (g.got.length === g.cards.length ? MATCH.bonus : 0);
        g.won += pay;
        a.money += pay;
        this.save(a);
      }
      g.up = null;
      out.over = !g.left || g.got.length === g.cards.length;
    }
    Object.assign(out, { game: this.table(a), money: a.money });
    if (out.over) this.games.delete(a);
    return out;
  }

  accept(a, b) {
    if (a.friends.length >= MAX_FRIENDS || b.friends.length >= MAX_FRIENDS) return { error: 'manyfriends' };
    for (const [x, y] of [[a, b], [b, a]]) {
      x.asks = x.asks.filter((c) => c !== y.code);
      if (!x.friends.includes(y.code)) x.friends.push(y.code);
      this.save(x);
    }
    return this.me(a);
  }
}
