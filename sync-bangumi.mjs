// 从项目根目录执行 node sync-bangumi.mjs。只写入公开动画进度的按日汇总。
import { writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
globalThis.window = {};
await import('./data.js');
const user = window.SITE_DATA.accounts.bangumi;
if (!user) throw new Error('请在 data.js 填写 Bangumi UID');
const day = ms => new Date(ms + 8 * 3600000).toISOString().slice(0, 10);
const now = Date.now();
const start = day(now - 119 * 86400000);
const days = {};
const seen = new Set();
let cursor;
for (;;) {
  const url = new URL('https://next.bgm.tv/p1/users/' + encodeURIComponent(user) + '/timeline?cat=4&limit=20');
  if (cursor) url.searchParams.set('until', cursor);
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error('Bangumi HTTP ' + res.status);
  const rows = await res.json();
  if (!Array.isArray(rows)) throw new Error('时间线格式异常');
  if (!rows.length) break;
  for (const row of rows) {
    const progress = row.memo?.progress;
    const entry = progress?.single || progress?.batch;
    const date = day(row.createdAt * 1000);
    if (date < start || entry?.subject?.type !== 2 || seen.has(row.id)) continue;
    seen.add(row.id);
    days[date] = (days[date] || 0) + 1;
  }
  const last = rows.at(-1);
  if (day(last.createdAt * 1000) < start || rows.length < 20) break;
  if (cursor && last.id >= cursor) throw new Error('时间线分页异常');
  cursor = last.id;
  await wait(450);
}
const log = { user, date: day(now), days };
await writeFile(new URL('./activity.js', import.meta.url), 'window.WATCH_LOG = ' + JSON.stringify(log, null, 2) + ';\n');
console.log(log.date, Object.keys(days).length, seen.size);
