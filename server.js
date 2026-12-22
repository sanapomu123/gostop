import http from 'node:http';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Room } from './public/shared/room.js';
import { CaboRoom } from './public/shared/cabo-room.js';
import { Accounts } from './public/shared/accounts.js';
import { ODDS } from './public/shared/odds.js';
import { cleanTheme } from './public/theme.js';
import { openStore } from './store.js';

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
setInterval(() => { fails = 0; siteFails = 0; }, 60000).unref();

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

const store = await openStore({ url: process.env.DATABASE_URL, file: process.env.DATA_FILE || path.join(HERE, 'data', 'accounts.json') });
const seats = new Map(); // 계정 → { room, token } 지금 앉은 자리
const accounts = new Accounts(store.list, {
  save: store.save,
  odds: ODDS,
  hash: (k) => createHash('sha256').update(k).digest('hex'),
  where(a) {
    const s = seats.get(a);
    return s && s.room.find(s.token)?.send ? { code: s.room.code, playing: s.room.playing } : null;
  },
});

/** 계정 요청: 상점·친구·랭킹. 계정을 새로 만들 때만 입장 비밀번호를 확인한다. */
async function api(req, res) {
  const done = (o) => { res.writeHead(200, { 'content-type': TYPES['.json'], 'cache-control': 'no-store' }).end(JSON.stringify(o)); };
  let m = '';
  try {
    for await (const c of req) { m += c; if (m.length > 4000) { res.writeHead(413, { connection: 'close' }).end(); return; } }
    m = JSON.parse(m);
  } catch { res.writeHead(400).end(); return; }
  if (!m || typeof m !== 'object') { res.writeHead(400).end(); return; }
  let a = accounts.find(m.key);
  if (m.op === 'check') { done(a ? {} : { error: 'nokey' }); return; }
  if (!a) {
    const no = siteRefuse(m.pass);
    if (no) { done({ error: no }); return; }
    a = accounts.open(m.key);
    if (!a) { done({ error: 'busy' }); return; }
  }
  const out = accounts.run(a, m);
  if (m.op === 'draw' && !out.error) seats.get(a)?.room.sync();
  done(out);
}

async function saveTheme(req, res) {
  const done = (code) => { res.writeHead(code, { connection: 'close', 'x-keep': store.saveTheme ? 'yes' : 'no' }).end(); };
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
  if (p === '/health') { res.end('ok'); return; }
  if (p === '/admin' && req.method === 'POST') { res.writeHead(refuse(req) || 204).end(); return; }
  if (p === '/api' && req.method === 'POST') { await api(req, res); return; }
  if (p === '/theme.json' && req.method === 'PUT') { await saveTheme(req, res); return; }
  if (p === '/theme.json' && store.theme()) { res.writeHead(200, { 'content-type': TYPES['.json'], 'cache-control': 'no-cache' }).end(JSON.stringify(store.theme())); return; }
  const file = p === '/theme.json' ? THEME_FILE : path.join(PUBLIC, p === '/' ? 'index.html' : p);
  const type = TYPES[path.extname(file)];
  if (!type || file === path.join(PUBLIC, 'shared', 'odds.js') || (file !== THEME_FILE && !file.startsWith(PUBLIC + path.sep))) { res.writeHead(404).end('Not found'); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex, nofollow' });
    res.end(body);
  } catch { res.writeHead(404).end('Not found'); }
});

const rooms = new Map();
function createRoom(kind) {
  if (rooms.size >= MAX_ROOMS) return null;
  let code;
  do code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(code));
  const room = new (kind === 'cabo' ? CaboRoom : Room)(code, { onPaid: (list) => list.forEach(store.save) });
  rooms.set(code, room);
  return room;
}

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
      const r = msg.t === 'create' ? createRoom(msg.game) : old;
      if (!r) { send({ t: 'error', code: msg.t === 'create' ? 'busy' : 'noroom' }); return; }
      const acct = known ?? accounts.open(msg.key);
      if (!acct) { send({ t: 'error', code: 'busy' }); if (!r.online.length) rooms.delete(r.code); return; }
      accounts.dress(acct, msg);
      // 입장 확인(token)이 첫 상태보다 먼저 도착하도록 잠시 모아 둔다.
      const early = [];
      let ready = false;
      const out = (o) => {
        if (!ready) { early.push(o); return; }
        send(o);
        if (o.t === 'kicked' || o.t === 'gone' || o.t === 'replaced') { room = null; player = null; }
      };
      const got = r.join(msg, out, acct);
      if (got.error) { send({ t: 'error', code: got.error }); return; }
      if (!msg.watch) {
        // 다른 방에 앉아 있었다면 그 자리는 비운다
        const s = seats.get(acct);
        if (s && s.room !== r) { s.room.find(s.token)?.send?.({ t: 'replaced' }); s.room.leave(s.token); }
        seats.set(acct, { room: r, token: got.player.token });
      }
      room = r;
      player = { token: got.player.token, out };
      send({ t: 'joined', code: r.code, token: player.token, watch: !!msg.watch });
      ready = true;
      early.forEach(send);
      return;
    }
    if (!room) return;
    const { token } = player;
    room.handle(token, msg);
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

for (const sig of ['SIGTERM', 'SIGINT']) process.once(sig, async () => { await store.flush(); process.exit(0); });

const port = Number(process.env.PORT) || 3000;
server.listen(port, () => {
  console.log(`고스톱 서버: http://localhost:${port}`);
  if (!process.env.DATABASE_URL) console.log('계정을 파일에 저장합니다. 디스크가 지워지는 무료 호스팅에서는 DATABASE_URL 을 정해 주세요.');
  if (!process.env.ADMIN_PASSWORD) console.log(`꾸미기 비밀번호: ${PASSWORD} (ADMIN_PASSWORD 로 직접 정할 수 있어요)`);
});
