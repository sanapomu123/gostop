// 계정 저장소. DATABASE_URL 이 있으면 PostgreSQL, 없으면 파일에 적는다.
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import path from 'node:path';

export async function openStore({ url, file }) {
  let load, write;
  const all = new Map();
  if (url) {
    const { default: pg } = await import('pg');
    const db = new pg.Pool({ connectionString: url, max: 3 });
    db.on('error', (e) => console.error('데이터베이스 연결 오류:', e.message));
    await db.query('create table if not exists gostop_accounts (code text primary key, data jsonb not null)');
    load = async () => (await db.query('select data from gostop_accounts')).rows.map((r) => r.data);
    write = (list) => db.query(
      'insert into gostop_accounts (code, data) select x->>\'code\', x from jsonb_array_elements($1::jsonb) x on conflict (code) do update set data = excluded.data',
      [JSON.stringify(list)],
    );
  } else {
    load = async () => {
      try { return JSON.parse(await readFile(file, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
    };
    write = async () => {
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(`${file}.tmp`, JSON.stringify([...all.values()]), { mode: 0o600 });
      await rename(`${file}.tmp`, file);
    };
  }
  // 데이터베이스에는 꾸미기 설정도 함께 둔다 (code = '#theme')
  const rows = await load();
  let theme = rows.find((a) => a.code === '#theme')?.theme ?? null;
  const list = rows.filter((a) => a.code !== '#theme');
  for (const a of list) all.set(a.code, a);

  let dirty = new Set(), timer = null, busy = Promise.resolve();
  const flush = () => {
    clearTimeout(timer); timer = null;
    busy = busy.then(async () => {
      if (!dirty.size) return;
      const now = dirty; dirty = new Set();
      try { await write([...now]); } catch (e) {
        console.error('계정 저장 실패, 다시 시도합니다:', e.message);
        for (const a of now) dirty.add(a);
        timer ??= setTimeout(flush, 3000);
      }
    });
    return busy;
  };
  const saveTheme = url && (async (t) => { await write([{ code: '#theme', theme: t }]); theme = t; });
  return { list, flush, theme: () => theme, saveTheme, save(a) { all.set(a.code, a); dirty.add(a); timer ??= setTimeout(flush, 200); } };
}
