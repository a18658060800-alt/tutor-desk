// 生成 app/sw.js：把 app/ 下离线要用的文件连同内容哈希列成清单，版本号取全部内容的哈希。
// 改了 app/ 里的任何文件都要重新生成（发布时 GitHub Actions 会自动跑）：node tools/build-sw.mjs
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('../app/', import.meta.url));
// 离线时用不到的：许可证、只在“添加到主屏幕”时取一次的图标
const SKIP = new Set(['sw.js', 'vendor/katex/LICENSE', 'icons/icon-180.png', 'icons/icon-512.png', 'icons/icon-512-maskable.png']);
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else { const rel = relative(app, p).split(sep).join('/'); if (!SKIP.has(rel)) files.push(rel); }
  }
};
walk(app);
files.sort();
const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const map = {};
let bytes = 0;
for (const f of files) { const buf = readFileSync(join(app, f)); map[f] = sha(buf).slice(0, 16); bytes += buf.length; }
const version = sha(JSON.stringify(map)).slice(0, 10);

const sw = `/* 数理家教台 · 离线缓存（由 tools/build-sw.mjs 生成，不要手改）
   国内连 GitHub Pages 又慢又不稳，所以不用 cache.addAll（断一个就全部作废）：
   每个文件单独下载、按哈希校验、失败重试；下好的留在缓存里，下次接着下；更新时没变的文件直接从旧版本搬过来。
   全部到齐才启用新版本，不会出现半新半旧。 */
const VERSION = '${version}';
const PREFIX = 'tutor-desk-';
const CACHE = PREFIX + VERSION;
const LIST = './__files__'; // 每个缓存里放一份清单和开始下载的时间：下个版本拿来比对，也用来分清新旧
const FILES = ${JSON.stringify(map, null, 2)};
const PAUSE = [500, 1500, 4000, 9000]; // 一个文件失败后隔多久再试（毫秒）

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = async (buf) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
const tell = async (msg) => { for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage({ offline: msg }); };

/* 下载一个文件，内容和清单对得上才算数。重新包一个 Response：去掉重定向标记和多余的响应头 */
async function grab(path, retry) {
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), 60000);
  try {
    // 第一次先用浏览器缓存（刚打开页面时已经下过一遍）；再试就带上哈希绕开所有旧缓存
    const r = retry ? await fetch(path + '?v=' + FILES[path], { cache: 'reload', signal: ac.signal }) : await fetch(path, { signal: ac.signal });
    if (!r.ok) throw new Error(path + '：' + r.status);
    const buf = await r.arrayBuffer();
    if (await sha(buf) !== FILES[path]) throw new Error(path + '：内容和清单对不上');
    return new Response(buf, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream' } });
  } finally { clearTimeout(timer); }
}

const readList = async (c) => { const r = await c.match(LIST); return r ? r.json() : { at: 0, files: {} }; };

/* 把清单里的文件凑齐，已经有的不动。by：install 装新版本 · check 打开时核对 */
async function fill(by) {
  const cache = await caches.open(CACHE), paths = Object.keys(FILES), total = paths.length;
  if (by === 'install' || !(await cache.match(LIST))) await cache.put(LIST, new Response(JSON.stringify({ at: Date.now(), files: FILES }), { headers: { 'Content-Type': 'application/json' } }));
  const lack = [];
  for (const p of paths) if (!(await cache.match(p))) lack.push(p);
  let done = total - lack.length, failed = null;
  if (lack.length) {
    const olds = [];
    for (const k of await caches.keys()) {
      if (!k.startsWith(PREFIX) || k === CACHE) continue;
      const c = await caches.open(k); olds.push([c, (await readList(c)).files]);
    }
    const todo = [];
    for (const p of lack) {
      let r = null;
      for (const [c, list] of olds) if (!r && list[p] === FILES[p]) r = await c.match(p);
      if (r) { await cache.put(p, r); done++; } else todo.push(p);
    }
    await tell({ by, done, total });
    const worker = async () => {
      while (todo.length && !failed) {
        const p = todo.shift();
        for (let i = 0; ; i++) {
          try { await cache.put(p, await grab(p, i > 0)); break; }
          catch (e) { if (i >= PAUSE.length) { failed = e; return; } await sleep(PAUSE[i]); }
        }
        done++; tell({ by, done, total });
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    if (failed) throw failed;
  }
  if (!(await cache.match('./'))) await cache.put('./', await cache.match('index.html'));
  if (!(await caches.has(CACHE))) throw new Error('缓存中途被清掉了');
  return total;
}

/* 删旧版本：等页面来核对过、确认新版本齐全了才删，不在启用那一刻删——那时旧页面可能正加载到一半。
   比自己早开始下载的是旧版本；比自己晚的是正在下载的更新版本，留着 */
async function tidy() {
  const mine = (await readList(await caches.open(CACHE))).at;
  for (const k of await caches.keys()) {
    if (k.startsWith(PREFIX) && k !== CACHE && (await readList(await caches.open(k))).at < mine) await caches.delete(k);
  }
}

self.addEventListener('install', (e) => e.waitUntil(fill('install').then(() => self.skipWaiting())));

self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

/* 页面每次打开都会问一声（发来 'check'）：逐个核对文件还在不在，缺的当场补，再答复。新旧版本的页面都靠它，不要改名 */
let checking = null;
self.addEventListener('message', (e) => {
  if (e.data !== 'check' || !e.source) return;
  if (!checking) checking = fill('check').then(async (total) => { await tidy(); return { ok: true, total }; }).catch((err) => ({ ok: false, why: String((err && err.message) || err) })).finally(() => { checking = null; });
  e.waitUntil(checking.then((r) => e.source.postMessage({ offline: { ...r, version: VERSION } })));
});

/* 先用缓存，没有再上网；GitHub 接口等外站请求不经过这里 */
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = (await cache.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? await cache.match('./') : null)
      || (await caches.match(req, { ignoreSearch: true })); // 自己这份缺了，别的版本里有也先用着
    if (hit) return hit;
    try { return await fetch(req); }
    catch { return new Response('离线中，这个文件没有缓存', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); }
  })());
});
`;
writeFileSync(join(app, 'sw.js'), sw);
console.log(`sw.js 已生成：版本 ${version}，${files.length} 个文件，${Math.round(bytes / 1024)} KB`);
