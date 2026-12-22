// 계정: 보유 냥, 친구, 룰렛, 랭킹. 서버가 들고 있고, 연습판에서는 브라우저가 들고 있다.
import { cryptoRandom } from './engine.js';
import { cleanText, AVATAR } from './profile.js';

export const START_MONEY = 10000;
export const SPIN_BELOW = 10000; // 이보다 적을 때만 룰렛을 돌릴 수 있다
export const WHEEL = [{ prize: 0, pct: 30 }, { prize: 1000, pct: 45 }, { prize: 10000, pct: 20 }, { prize: 100000, pct: 5 }];
export const KEY = /^[a-z2-9]{20}$/; // 브라우저가 만들어 간직하는 계정 열쇠
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const MAX_ACCOUNTS = 5000, MAX_FRIENDS = 100, NEW_PER_MIN = 60, ONLINE_MS = 45000;

export const newKey = () => Array.from(globalThis.crypto.getRandomValues(new Uint8Array(20)), (b) => 'abcdefghijklmnopqrstuvwxyz234567'[b % 32]).join('');

export function pickPrize(rng = cryptoRandom) {
  let x = rng() * 100;
  return Math.max(0, WHEEL.findIndex((w) => (x -= w.pct) < 0));
}

export class Accounts {
  /** save(계정): 바뀐 계정을 저장. where(계정): 지금 있는 방 { code, playing } */
  constructor(list = [], { save = () => {}, hash = (k) => k, where = () => null, rng = cryptoRandom } = {}) {
    Object.assign(this, { save, hash, where, rng });
    this.byCode = new Map();
    this.byKey = new Map();
    this.fresh = [];
    for (const a of list) this.put(a);
  }

  put(a) { this.byCode.set(a.code, a); this.byKey.set(a.key, a); }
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
    const a = { code, key: this.hash(key), name: '', avatar: null, money: START_MONEY, friends: [], asks: [] };
    this.put(a);
    this.save(a);
    return a;
  }

  dress(a, { name, avatar }) {
    const n = cleanText(name, 10) || a.name;
    const v = typeof avatar === 'string' && AVATAR.test(avatar) ? avatar : a.avatar;
    if (n === a.name && v === a.avatar) return;
    a.name = n; a.avatar = v;
    this.save(a);
  }

  face(a) { return { code: a.code, name: a.name, avatar: a.avatar, money: a.money }; }

  me(a) {
    const people = (codes) => codes.map((c) => this.byCode.get(c)).filter(Boolean);
    return {
      ...this.face(a),
      asks: people(a.asks).map((x) => this.face(x)),
      friends: people(a.friends).map((x) => {
        const room = this.where(x);
        return { ...this.face(x), online: !!room || Date.now() - (this.seen.get(x) ?? 0) < ONLINE_MS, room };
      }),
    };
  }

  seen = new WeakMap(); // 마지막으로 본 시각. 저장하지 않는다

  rank(a) {
    const all = [...this.byCode.values()].filter((x) => x.name).sort((x, y) => y.money - x.money);
    // 냥이 같으면 순위도 같다
    const place = (x) => all.findIndex((y) => y.money === x.money) + 1;
    return { count: all.length, top: all.slice(0, 100).map((x) => ({ ...this.face(x), code: undefined, place: place(x), me: x === a })), mine: a.name ? place(a) : 0 };
  }

  /** 화면의 요청 하나를 처리한다. 실패하면 { error } */
  run(a, m) {
    this.seen.set(a, Date.now());
    const other = typeof m.code === 'string' ? this.byCode.get(m.code.trim().toUpperCase()) : null;
    switch (m.op) {
      case 'me': this.dress(a, m); return this.me(a);
      case 'rank': return this.rank(a);
      case 'spin': {
        if (a.money >= SPIN_BELOW) return { error: 'rich' };
        const i = pickPrize(this.rng);
        a.money += WHEEL[i].prize;
        this.save(a);
        return { index: i, prize: WHEEL[i].prize, money: a.money };
      }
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
