// 기프티콘 진열대. 데이터베이스가 있으면 따로 둔 표에, 없으면 파일에 적는다.
// 사진은 목록에 싣지 않는다. real(진짜 기프티콘)은 산 사람에게만 보낸다.
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import path from 'node:path';

export async function openGifts({ db, file }) {
  if (db) {
    await db.query(`create table if not exists gostop_gifts (id text primary key, name text not null, price integer not null, at bigint not null, until text,
      buyer text, buyer_name text, bought bigint, hidden boolean not null default false, pic bytea, photo bytea not null)`);
    const one = async (sql, args) => (await db.query(sql, args)).rows[0];
    return {
      list: async () => (await db.query('select id, name, price, at, until, buyer, buyer_name as "buyerName", bought, hidden, pic is not null as pic from gostop_gifts order by at desc')).rows
        .map((g) => ({ ...g, at: Number(g.at), bought: g.bought && Number(g.bought) })),
      pic: async (id) => (await one('select pic from gostop_gifts where id = $1', [id]))?.pic,
      photo: async (id, buyer) => (await one('select photo from gostop_gifts where id = $1 and buyer = $2', [id, buyer]))?.photo,
      add: (g) => db.query('insert into gostop_gifts (id, name, price, at, until, pic, photo) values ($1, $2, $3, $4, $5, $6, $7)', [g.id, g.name, g.price, g.at, g.until, g.pic, g.photo]),
      /** 아직 안 팔렸을 때만 산다. 여럿이 한꺼번에 눌러도 한 사람만 true */
      claim: async (id, buyer, name) => (await db.query('update gostop_gifts set buyer = $2, buyer_name = $3, bought = $4 where id = $1 and buyer is null', [id, buyer, name, Date.now()])).rowCount === 1,
      /** 안 팔린 것은 지우고, 팔린 것은 산 사람이 계속 볼 수 있게 진열대에서만 치운다 */
      async drop(id) {
        const gone = await db.query('delete from gostop_gifts where id = $1 and buyer is null', [id]);
        if (!gone.rowCount) await db.query('update gostop_gifts set hidden = true where id = $1', [id]);
      },
    };
  }
  let all = [];
  try { all = JSON.parse(await readFile(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const find = (id) => all.find((g) => g.id === id);
  const bytes = (s) => (s ? Buffer.from(s, 'base64') : undefined);
  let busy = Promise.resolve();
  const save = () => {
    const next = busy.then(async () => {
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(`${file}.tmp`, JSON.stringify(all), { mode: 0o600 });
      await rename(`${file}.tmp`, file);
    });
    busy = next.catch(() => {});
    return next;
  };
  return {
    list: async () => all.map(({ photo, pic, ...g }) => ({ buyer: null, hidden: false, ...g, pic: !!pic })).sort((a, b) => b.at - a.at),
    pic: async (id) => bytes(find(id)?.pic),
    photo: async (id, buyer) => { const g = find(id); return g?.buyer === buyer ? bytes(g?.photo) : undefined; },
    add: (g) => { all.push({ ...g, pic: g.pic?.toString('base64'), photo: g.photo.toString('base64') }); return save(); },
    async claim(id, buyer, buyerName) {
      const g = find(id);
      if (!g || g.buyer) return false;
      Object.assign(g, { buyer, buyerName, bought: Date.now() });
      try { await save(); } catch (e) { delete g.buyer; delete g.buyerName; delete g.bought; throw e; }
      return true;
    },
    drop(id) {
      const g = find(id);
      if (g?.buyer) g.hidden = true; else all = all.filter((x) => x !== g);
      return save();
    },
  };
}

/** 화면이 보낸 사진(base64 JPEG)을 확인한다. 아니면 null */
export function jpeg(s, max) {
  if (typeof s !== 'string' || s.length > max * 1.4) return null;
  const b = Buffer.from(s, 'base64');
  return b.length > 100 && b.length <= max && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? b : null;
}

/** 한국 날짜 YYYY-MM-DD. 유효 기간은 그날까지 쓸 수 있다. */
export const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
/** 유효 기간. 비워 두면 null, 없는 날짜면 undefined */
export function cleanDate(s) {
  if (s === undefined || s === null || s === '') return null;
  const d = typeof s === 'string' && /^20\d\d-\d\d-\d\d$/.test(s) ? new Date(`${s}T00:00:00Z`) : NaN;
  return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === s ? s : undefined;
}

/** 진열대 장사: 냥을 먼저 빼 두고 사며, 못 사면 돌려준다 */
export function giftShop({ gifts, save, playing = () => false }) {
  const face = (g) => ({ id: g.id, name: g.name, price: g.price, pic: g.pic, sold: !!g.buyer, until: g.until ?? null, late: !!g.until && g.until < today() });
  return {
    /** 살 수 있는 것 먼저, 그중 유효 기간이 임박한 것부터 */
    async shelf(a) {
      const all = await gifts.list();
      return {
        shelf: all.filter((g) => !g.hidden).map(face).sort((x, y) => (x.sold || x.late) - (y.sold || y.late) || (x.until ?? '9').localeCompare(y.until ?? '9')),
        mine: all.filter((g) => g.buyer === a.code).sort((x, y) => y.bought - x.bought).map((g) => ({ ...face(g), bought: g.bought })),
        money: a.money,
      };
    },
    async photo(a, id) {
      const b = typeof id === 'string' && await gifts.photo(id, a.code);
      return b ? { photo: b.toString('base64') } : { error: 'nogift' };
    },
    async buy(a, id) {
      const g = (await gifts.list()).find((x) => x.id === id && !x.hidden);
      if (!g) return { error: 'nogift' };
      if (g.buyer) return { error: 'sold' };
      if (g.until && g.until < today()) return { error: 'expired' };
      if (playing(a)) return { error: 'inplay' }; // 지고 있을 때 냥을 써 버리면 낼 냥이 없어진다
      if (a.money < g.price) return { error: 'nomoney' };
      a.money -= g.price;
      let mine = false;
      try { mine = await gifts.claim(id, a.code, a.name); } finally { if (!mine) a.money += g.price; }
      if (!mine) return { error: 'sold' };
      save(a);
      return { id, name: g.name, until: g.until ?? null, money: a.money, ...await this.photo(a, id).catch(() => ({})) };
    },
  };
}
