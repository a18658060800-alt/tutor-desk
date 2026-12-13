// 生成 app/sw.js：把 app/ 下的全部文件列进离线缓存，版本号取所有文件内容的哈希。
// 改了 app/ 里的任何文件都要重新生成（发布时 GitHub Actions 会自动跑）：node tools/build-sw.mjs
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('../app/', import.meta.url));
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else { const rel = relative(app, p).split(sep).join('/'); if (rel !== 'sw.js') files.push(rel); }
  }
};
walk(app);
files.sort();
const h = createHash('sha256');
for (const f of files) { h.update(f + '\0'); h.update(readFileSync(join(app, f))); }
const version = h.digest('hex').slice(0, 10);
const list = ['./', ...files];

const sw = `/* 数理家教台 · 离线缓存（由 tools/build-sw.mjs 生成，不要手改） */
const CACHE = 'tutor-desk-${version}';
const FILES = ${JSON.stringify(list, null, 0).replace(/","/g, '",\n  "').replace('["', '[\n  "').replace('"]', '"\n]')};

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('tutor-desk-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* 先用缓存，没有再上网；GitHub 接口等外站请求不经过这里 */
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? (await c.match('./')) || (await c.match('index.html')) : null);
    if (hit) return hit;
    try { return await fetch(req); }
    catch { return new Response('离线中，这个文件没有缓存', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); }
  })());
});
`;
writeFileSync(join(app, 'sw.js'), sw);
console.log(`sw.js 已生成：版本 ${version}，缓存 ${list.length} 个文件`);
