// 测试用的小实验室：把 app/ 拷到临时目录，开一台能变慢、断线、关机的网页服务器，再用无界面的 Edge / Chrome 打开。
// 给 test-offline.mjs 和 test-sync.mjs 用，不发布。
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const tmp = mkdtempSync(join(tmpdir(), 'tutor-desk-test-'));

let pass = 0, fail = 0;
export const check = (name, ok, extra = '') => { if (ok) pass++; else fail++; console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ` —— ${extra}` : ''}`); };
export const finish = async (...closers) => {
  for (const c of closers) { try { await c(); } catch { /* 已经关了 */ } }
  for (let i = 0; i < 20; i++) { try { rmSync(tmp, { recursive: true, force: true }); break; } catch { await sleep(250); } } // 浏览器刚退出时文件可能还占着
  console.log(`\n通过 ${pass}，失败 ${fail}`); process.exit(fail ? 1 : 0);
};
export const oops = (e) => { fail++; console.error('✗ 测试中断：', e); };

/* ---------- 网页服务器 ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
export function site(port) {
  const app = join(tmp, 'app');
  cpSync(join(ROOT, 'app'), app, { recursive: true });
  cpSync(join(ROOT, 'tools', 'build-sw.mjs'), join(tmp, 'tools', 'build-sw.mjs'));
  // 正式环境只在 https 下启用离线；测试用的拷贝放宽到本机，其余代码一字不改
  const f = join(app, 'js', 'offline.js'), a = readFileSync(f, 'utf8'), b = a.replaceAll("location.protocol === 'https:'", "location.hostname === 'localhost'");
  if (a === b) throw new Error('offline.js 里没找到 https 判断，测试要跟着改');
  writeFileSync(f, b);
  const net = { fail: 0, slow: 0, block: null, budget: Infinity }; // 断线概率 · 最多慢几毫秒 · 挡住哪些文件 · 还让 sw.js 下几个
  const s = { app, net, log: [], url: `http://localhost:${port}/`, build: () => execFileSync(process.execPath, [join(tmp, 'tools', 'build-sw.mjs')], { encoding: 'utf8' }).trim() };
  const sockets = new Set(); let server = null;
  s.up = () => new Promise((ok, no) => {
    server = http.createServer(async (req, res) => {
      const u = new URL(req.url, 'http://x'); let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
      const file = join(app, p), sw = (req.headers.referer || '').endsWith('/sw.js');
      await sleep(Math.random() * net.slow);
      // 网页本身断了，浏览器只会显示自己的错误页，程序管不着，所以不算在内
      const bad = ((p !== '/index.html' || sw) && Math.random() < net.fail) || (net.block && net.block.test(p)) || (sw && net.budget-- <= 0);
      s.log.push({ p, sw, bad });
      if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); return res.end(); }
      const buf = readFileSync(file), head = { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Content-Length': buf.length, 'Cache-Control': 'max-age=600' };
      if (bad) { // 一半直接断，一半传到一半断
        if (Math.random() < 0.5) return req.socket.destroy();
        res.writeHead(200, head); res.write(buf.subarray(0, buf.length >> 1)); return setTimeout(() => req.socket.destroy(), 30);
      }
      res.writeHead(200, head); res.end(buf);
    });
    server.on('connection', (c) => { sockets.add(c); c.on('close', () => sockets.delete(c)); });
    server.on('error', no); server.listen(port, '127.0.0.1', ok);
  });
  s.down = () => new Promise((ok) => { if (!server) return ok(); server.close(() => ok()); for (const c of sockets) c.destroy(); server = null; });
  return s;
}

/* ---------- 浏览器（DevTools 协议） ---------- */
const BROWSERS = [process.env.BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/chromium'];
export async function browser() {
  const exe = BROWSERS.find((p) => p && existsSync(p)); if (!exe) throw new Error('没找到 Edge 或 Chrome，用环境变量 BROWSER 指定路径');
  const dir = join(tmp, 'profile');
  const child = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
  const portFile = join(dir, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  await sleep(200);
  const [port, path] = readFileSync(portFile, 'utf8').trim().split('\n');
  const ws = new WebSocket(`ws://127.0.0.1:${port.trim()}${path.trim()}`);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('连不上浏览器')); });
  let id = 0; const wait = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data), w = wait.get(m.id); if (!w) return; wait.delete(m.id); if (m.error) w[1](new Error(m.error.message)); else w[0](m.result); };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { const i = ++id; wait.set(i, [ok, no]); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });

  /* 一台“设备”：互不相通的一份存储。tab() 在同一台设备上开新标签页 */
  const device = async () => {
    const { browserContextId } = await send('Target.createBrowserContext');
    const tab = async () => {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const cdp = (m, p) => send(m, p, sessionId);
      for (const d of ['Page', 'Runtime', 'Network']) await cdp(`${d}.enable`);
      await cdp('Emulation.setDeviceMetricsOverride', { width: 1180, height: 820, deviceScaleFactor: 1, mobile: false }); // iPad Air 横屏
      const t = {
        cdp, go: (url) => cdp('Page.navigate', { url }), reload: () => cdp('Page.reload'), close: () => send('Target.closeTarget', { targetId }),
        wipeHttp: () => cdp('Network.clearBrowserCache'), typeIn: (text) => cdp('Input.insertText', { text }),
        ev: async (expression) => {
          const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
          if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
          return r.result.value;
        },
      };
      t.text = (sel = '#view') => t.ev(`(document.querySelector(${JSON.stringify(sel)})||{}).innerText||''`).catch(() => '');
      t.state = () => t.ev(`window.T&&T.offline?{s:T.offline.state,d:T.offline.done,t:T.offline.total,v:T.offline.version,up:T.offline.up,started:!!T.started}:{s:'（没起来）'}`).catch(() => ({ s: '（读不到）' }));
      /* 等状态满足条件，顺便记下经过了哪些状态 */
      t.until = async (ok, ms) => {
        const t0 = Date.now(), trail = []; let last;
        for (;;) {
          last = await t.state(); const tag = last.s + (last.up ? '+更新' : ''); if (trail.at(-1) !== tag) trail.push(tag);
          const good = ok(last); if (good || Date.now() - t0 > ms) return { ok: !!good, ms: Date.now() - t0, trail: trail.join('→'), last };
          await sleep(100);
        }
      };
      t.sees = async (re, ms, sel) => { const t0 = Date.now(); for (;;) { const x = await t.text(sel); if (re.test(x)) return x; if (Date.now() - t0 > ms) return ''; await sleep(50); } };
      return t;
    };
    const first = await tab(); first.tab = tab; return first;
  };
  const close = async () => { try { await Promise.race([send('Browser.close'), sleep(2000)]); } catch { /* 已断开 */ } ws.close(); if (child.exitCode === null) child.kill(); await sleep(300); };
  return { device, close };
}
