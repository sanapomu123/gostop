import http from 'node:http';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Room } from './public/shared/room.js';
import { CaboRoom } from './public/shared/cabo-room.js';
import { SeotdaRoom } from './public/shared/seotda-room.js';
import { Accounts, KEY } from './public/shared/accounts.js';
import { cleanText } from './public/shared/profile.js';
import { cleanTheme } from './public/theme.js';
import { openStore } from './store.js';
import { openGifts, giftShop, jpeg, cleanDate } from './gifts.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(HERE, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.json': 'application/json; charset=utf-8' };
const MAX_ROOMS = 1000;
const EMPTY_ROOM_MS = 10 * 60 * 1000;
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';

// 꾸미기를 모두에게 적용할 때 쓰는 비밀번호. 정하지 않으면 켤 때마다 새로 만들어 로그에 보여준다.
const PASSWORD = process.env.ADMIN_PASSWORD || randomBytes(5).toString('hex');
// 정하면 이 비밀번호를 아는 사람만 방을 만들고 들어올 수 있다.
const SITE_PASSWORD = (process.env.SITE_PASSWORD || '').trim();
const THEME_FILE = process.env.THEME_FILE || path.join(PUBLIC, 'theme.json');
const hash = (s) => createHash('sha256').update(s).digest();
let fails = 0;
let siteFails = 0;
let logins = 0;
const wrong = new Map(); // 이름 → 비밀번호를 틀린 횟수
setInterval(() => { fails = 0; siteFails = 0; logins = 0; }, 60000).unref();
setInterval(() => wrong.clear(), 10 * 60000).unref();

// 유저 비밀번호는 그대로 적지 않고 되돌릴 수 없게 바꿔 둔다
const derive = promisify(scrypt);
const seal = async (pw) => { const salt = randomBytes(16).toString('hex'); return `${salt}:${(await derive(pw, salt, 32)).toString('hex')}`; };
const matches = async (pw, sealed) => { const [salt, h] = sealed.split(':'); return timingSafeEqual(await derive(pw, salt, 32), Buffer.from(h, 'hex')); };
const cleanPw = (pw) => (typeof pw === 'string' && pw.length >= 4 && pw.length <= 50 ? pw.normalize('NFC') : null);

/** 입장할 수 있으면 '', 아니면 화면에 보낼 이유 */
function siteRefuse(given) {
  if (!SITE_PASSWORD) return '';
  if (siteFails >= 60) return 'passmany';
  if (typeof given === 'string' && timingSafeEqual(hash(given.trim()), hash(SITE_PASSWORD))) return '';
  if (given) siteFails++;
  return 'pass';
}

/** 비밀번호가 맞으면 0, 아니면 보낼 상태 코드 */
function refuse(req) {
  if (fails >= 10) return 429;
  let given = '';
  try { given = decodeURIComponent(req.headers['x-password'] || ''); } catch { /* 틀린 비밀번호로 처리 */ }
  if (timingSafeEqual(hash(given), hash(PASSWORD))) return 0;
  fails++;
  return 403;
}

const DATA_FILE = process.env.DATA_FILE || path.join(HERE, 'data', 'accounts.json');
const store = await openStore({ url: process.env.DATABASE_URL, file: DATA_FILE });
const gifts = await openGifts({ db: store.db, file: path.join(path.dirname(DATA_FILE), 'gifts.json') });
const KEEP = { 'x-keep': store.reload ? 'yes' : 'no' }; // 기록이 데이터베이스에 남는지
const seats = new Map(); // 계정 → { room, token } 지금 앉은 자리
const accounts = new Accounts(store.list, {
  save: store.save,
  remove: store.remove,
  hash: (k) => createHash('sha256').update(k).digest('hex'),
  where(a) {
    const s = seats.get(a);
    return s && s.room.find(s.token)?.send ? { code: s.room.code, playing: s.room.playing } : null;
  },
});

// 새로 배포하면 옛 서버가 잠시 함께 돈다. 그동안 옛 서버가 적은 결과를 읽어 와 덮어쓰지 않게 한다.
if (store.reload) {
  const again = setInterval(() => store.reload().then((rows) => accounts.merge(rows), (e) => console.error('다시 읽기 실패:', e.message)), 15000).unref();
  setTimeout(() => clearInterval(again), 5 * 60000).unref();
}

const seatOf = (a) => { const s = seats.get(a); return s?.room.find(s.token) ? s.room : null; };
const shop = giftShop({ gifts, save: store.save, playing: (a) => !!seatOf(a)?.playing });
const MAX_GIFTS = 300, MAX_PIC = 400_000, MAX_PHOTO = 3_000_000;

/** 이름과 비밀번호로 들어온다. 어느 기기든 같은 이름이면 같은 유저다. 처음 쓰는 이름은 make 일 때만 만든다. */
async function login(m) {
  const no = siteRefuse(m.pass);
  if (no) return { error: no };
  const pw = cleanPw(m.pw), name = cleanText(m.name, 10);
  if (!name) return { error: 'name' };
  if (!pw) return { error: 'short' };
  if (!KEY.test(m.key)) return { error: 'bad' };
  if (++logins > 60) return { error: 'passmany' };
  const owner = accounts.named(name);
  if (!owner) {
    if (!m.make) return { error: 'newname' };
    const sealed = await seal(pw);
    if (accounts.named(name)) return { error: 'wrongpw' };
    const a = accounts.register(m.key, m, sealed);
    return a ? accounts.run(a, { op: 'me' }) : { error: 'busy' };
  }
  const n = wrong.get(owner) ?? 0;
  if (n >= 10) return { error: 'manytries' };
  wrong.set(owner, n + 1); // 확인하는 동안 한꺼번에 시도하지 못하게 먼저 센다
  if (!await matches(pw, owner.pw)) return { error: 'wrongpw' };
  wrong.delete(owner);
  return accounts.run(accounts.link(m.key, owner, m), { op: 'me' });
}

/** 계정 요청: 로그인·프로필·상점·친구·랭킹 */
async function api(req, res) {
  const done = (o) => { res.writeHead(200, { 'content-type': TYPES['.json'], 'cache-control': 'no-store' }).end(JSON.stringify(o)); };
  let m = '';
  try {
    for await (const c of req) { m += c; if (m.length > 4000) { res.writeHead(413, { connection: 'close' }).end(); return; } }
    m = JSON.parse(m);
  } catch { res.writeHead(400).end(); return; }
  if (!m || typeof m !== 'object') { res.writeHead(400).end(); return; }
  if (m.op === 'login') { done(await login(m)); return; }
  const a = accounts.find(m.key);
  if (!a?.pw) { done({ error: 'login' }); return; }
  if (m.op === 'logout') { accounts.logout(m.key); done({}); return; }
  if (m.op === 'password') {
    const pw = cleanPw(m.pw);
    if (!pw) { done({ error: 'short' }); return; }
    if (++logins > 60) { done({ error: 'passmany' }); return; }
    a.pw = await seal(pw);
    store.save(a);
    done({});
    return;
  }
  const sell = { gifts: () => shop.shelf(a), buy: () => shop.buy(a, m.id), photo: () => shop.photo(a, m.id) }[m.op];
  if (sell) {
    let r;
    try { r = await sell(); } catch (e) { console.error('기프티콘 오류:', e.message); r = { error: 'giftfail' }; }
    if (m.op === 'buy' && !r.error) { await store.flush(); seatOf(a)?.sync(); }
    done(r);
    return;
  }
  const admin = m.op === 'match' && m.start && !!req.headers['x-password'] && !refuse(req); // 시험해 볼 수 있게. 비밀번호는 서버가 확인한다
  const out = accounts.run(a, m, admin);
  if (out.hit || out.paid) seats.get(a)?.room.sync();
  done(out);
}

/** 관리자: 기프티콘 목록 보기(GET), 등록(POST), 고치기(PUT), 치우기(DELETE) */
async function manageGifts(req, res, id) {
  const no = refuse(req);
  if (no) { res.writeHead(no, { connection: 'close' }).end(); return; }
  try {
    if (req.method === 'DELETE') { await gifts.drop(id); res.writeHead(204).end(); return; }
    if (req.method === 'POST' || req.method === 'PUT') {
      const fix = req.method === 'PUT'; // 고칠 때는 사진을 다시 올리지 않아도 된다
      const chunks = [];
      let size = 0;
      for await (const c of req) { size += c.length; if (size > 5_000_000) { res.writeHead(413, { connection: 'close' }).end(); return; } chunks.push(c); }
      let m;
      try { m = JSON.parse(Buffer.concat(chunks).toString()); } catch { m = null; }
      const name = cleanText(m?.name, 20), price = m?.price, photo = fix && !m?.photo ? undefined : jpeg(m?.photo, MAX_PHOTO), pic = m?.pic ? jpeg(m.pic, MAX_PIC) : undefined, until = cleanDate(m?.until), place = m?.place === undefined ? undefined : cleanText(m.place, 40);
      if (until === undefined || !name || !Number.isInteger(price) || price < 1 || price > 1e9 || photo === null || pic === null) { res.writeHead(400).end(); return; }
      if (fix) { res.writeHead(await gifts.edit(id, { name, price, until, place, pic, photo }) ? 204 : 404).end(); return; }
      if ((await gifts.list()).length >= MAX_GIFTS) { res.writeHead(409).end(); return; }
      await gifts.add({ id: randomBytes(9).toString('hex'), name, price, until, place, at: Date.now(), pic, photo });
      res.writeHead(204).end();
      return;
    }
    const list = (await gifts.list()).filter((g) => !g.hidden).map((g) => ({ id: g.id, name: g.name, price: g.price, until: g.until ?? null, place: g.place ?? '', pic: g.pic, rev: g.rev, buyer: g.buyer ? g.buyerName : null, bought: g.bought }));
    res.writeHead(200, { 'content-type': TYPES['.json'], 'cache-control': 'no-store', ...KEEP }).end(JSON.stringify(list));
  } catch (e) { console.error('기프티콘 관리 오류:', e.message); if (!res.headersSent) res.writeHead(500, { connection: 'close' }).end(); }
}

/** 관리자: 유저 찾기({ who })와 냥 주기({ no, money }) */
async function give(req, res) {
  const done = (code, o) => { res.writeHead(code, { 'content-type': TYPES['.json'], 'cache-control': 'no-store', connection: 'close' }).end(o && JSON.stringify(o)); };
  const no = refuse(req);
  if (no) return done(no);
  let m = '';
  try {
    for await (const c of req) { m += c; if (m.length > 1000) return done(413); }
    m = JSON.parse(m);
  } catch { return done(400); }
  const a = accounts.lookup(m?.no ? `ID:${m.no}` : m?.who);
  if (!a) return done(404);
  if (m.no) {
    if (!accounts.give(a, m.money)) return done(400);
    await store.flush();
    seatOf(a)?.sync();
    console.log(`관리자가 ID ${a.no} 에게 ${m.money}냥을 줌`);
  }
  done(200, { name: a.name, no: a.no, money: a.money });
}

async function saveTheme(req, res) {
  const done = (code) => { res.writeHead(code, { connection: 'close', ...KEEP }).end(); };
  const no = refuse(req);
  if (no) return done(no);
  const chunks = [];
  let size = 0;
  try {
    for await (const c of req) {
      size += c.length;
      if (size > 1_500_000) return done(413);
      chunks.push(c);
    }
    const theme = cleanTheme(JSON.parse(Buffer.concat(chunks).toString()));
    if (store.saveTheme) { await store.saveTheme(theme); return done(204); }
    await writeFile(`${THEME_FILE}.tmp`, JSON.stringify(theme, null, 2));
    await rename(`${THEME_FILE}.tmp`, THEME_FILE);
    return done(204);
  } catch (e) {
    if (!(e instanceof SyntaxError)) console.error('꾸미기 저장 실패:', e.message);
    return done(e instanceof SyntaxError ? 400 : 500);
  }
}

const server = http.createServer(async (req, res) => {
  let p;
  try { p = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400).end(); return; }
  if (p === '/health') { res.writeHead(200, KEEP).end('ok'); return; }
  if (p === '/admin' && req.method === 'POST') { res.writeHead(refuse(req) || 204).end(); return; }
  if (p === '/give' && req.method === 'POST') { await give(req, res); return; }
  if (p === '/api' && req.method === 'POST') { await api(req, res); return; }
  if (p === '/gifts' || (p.startsWith('/gifts/') && ['DELETE', 'PUT'].includes(req.method))) { await manageGifts(req, res, p.slice(7)); return; }
  if (p.startsWith('/gifts/')) { // 진열용 그림
    const pic = await gifts.pic(p.slice(7)).catch(() => null);
    if (!pic) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' }).end(pic);
    return;
  }
  if (p === '/theme.json' && req.method === 'PUT') { await saveTheme(req, res); return; }
  if (p === '/theme.json' && store.theme()) { res.writeHead(200, { 'content-type': TYPES['.json'], 'cache-control': 'no-cache' }).end(JSON.stringify(store.theme())); return; }
  const file = p === '/theme.json' ? THEME_FILE : path.join(PUBLIC, p === '/' ? 'index.html' : p);
  const type = TYPES[path.extname(file)];
  if (!type || (file !== THEME_FILE && !file.startsWith(PUBLIC + path.sep))) { res.writeHead(404).end('Not found'); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': type, 'cache-control': type === 'image/webp' ? 'public, max-age=2592000' : 'no-cache', // 그림은 바꿀 때 이름도 바꾼다
      'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex, nofollow' });
    res.end(body);
  } catch { res.writeHead(404).end('Not found'); }
});

const rooms = new Map();
function createRoom(kind) {
  if (rooms.size >= MAX_ROOMS) return null;
  let code;
  do code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(code));
  const room = new (kind === 'cabo' ? CaboRoom : kind === 'seotda' ? SeotdaRoom : Room)(code, { onPaid: (list) => list.forEach(store.save) });
  rooms.set(code, room);
  return room;
}

/** 이름과 프로필은 화면이 보낸 것 말고 계정에 적힌 것을 쓴다 */
const worn = (a, msg) => ({ ...msg, name: a.name, avatar: a.avatar, bio: a.bio, stats: a.stats });

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192 });
wss.on('connection', (ws) => {
  let room = null;
  let player = null;
  let budget = 20; // 초당 10개까지, 최대 20개 몰아 보내기
  let last = Date.now();
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  const send = (o) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(o)); };

  ws.on('message', (raw) => {
    const now = Date.now();
    budget = Math.min(20, budget + (now - last) / 100);
    last = now;
    if (--budget < 0) return;
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || typeof msg !== 'object') return;

    if (msg.t === 'create' || msg.t === 'join') {
      if (room) return;
      const old = msg.t === 'join' ? rooms.get(String(msg.code).toUpperCase()) : null;
      // 이미 자리가 있는 사람의 재접속은 비밀번호를 다시 묻지 않는다
      const known = accounts.find(msg.key);
      const no = typeof msg.token === 'string' && known && old?.find(msg.token)?.acct === known ? '' : siteRefuse(msg.pass);
      if (no) { send({ t: 'error', code: no }); return; }
      if (!known?.pw) { send({ t: 'error', code: 'login' }); return; }
      const r = msg.t === 'create' ? createRoom(msg.game) : old;
      if (!r) { send({ t: 'error', code: msg.t === 'create' ? 'busy' : 'noroom' }); return; }
      const acct = known;
      // 입장 확인(token)이 첫 상태보다 먼저 도착하도록 잠시 모아 둔다.
      const early = [];
      let ready = false;
      const out = (o) => {
        if (!ready) { early.push(o); return; }
        send(o);
        if (o.t === 'kicked' || o.t === 'gone' || o.t === 'replaced') { room = null; player = null; }
      };
      const got = r.join(worn(acct, msg), out, acct);
      if (got.error) { send({ t: 'error', code: got.error }); return; }
      if (!msg.watch) {
        // 다른 방에 앉아 있었다면 그 자리는 비운다
        const s = seats.get(acct);
        if (s && s.room !== r) { s.room.find(s.token)?.send?.({ t: 'replaced' }); s.room.leave(s.token); }
        seats.set(acct, { room: r, token: got.player.token });
      }
      room = r;
      player = { token: got.player.token, out, acct };
      send({ t: 'joined', code: r.code, token: player.token, watch: !!msg.watch });
      ready = true;
      early.forEach(send);
      return;
    }
    if (!room) return;
    const { token, acct } = player;
    if (msg.t === 'profile') accounts.dress(acct, msg);
    room.handle(token, msg.t === 'profile' ? worn(acct, msg) : msg);
    if (msg.t === 'leave') { room = null; player = null; }
  });
  ws.on('close', () => { if (room) room.disconnect(player.token, player.out); });
});

setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false;
    ws.ping();
  }
  for (const [code, r] of rooms) {
    if (!r.online.length && Date.now() - r.emptySince > EMPTY_ROOM_MS) {
      r.watchers.slice().forEach((w) => w.send({ t: 'gone' }));
      for (const [a, s] of seats) if (s.room === r) seats.delete(a);
      r.close(); rooms.delete(code);
    }
  }
}, 20000);

for (const sig of ['SIGTERM', 'SIGINT']) process.once(sig, async () => {
  for (let i = 0; i < 5; i++) { await store.flush(); if (!store.waiting()) break; await new Promise((r) => setTimeout(r, 1000)); }
  process.exit(0);
});

const port = Number(process.env.PORT) || 3000;
server.listen(port, () => {
  console.log(`고스톱 서버: http://localhost:${port}`);
  if (!process.env.DATABASE_URL) console.log('계정을 파일에 저장합니다. 디스크가 지워지는 무료 호스팅에서는 DATABASE_URL 을 정해 주세요.');
  if (!process.env.ADMIN_PASSWORD) console.log(`꾸미기 비밀번호: ${PASSWORD} (ADMIN_PASSWORD 로 직접 정할 수 있어요)`);
});
