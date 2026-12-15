// 离线能不能靠得住：在又慢又断的网络下安装、断网打开、更新、缓存被清……
// 改了 tools/build-sw.mjs、app/js/offline.js、app/index.html 或 main.js 的启动部分后跑一遍：node tools/dev/test-offline.mjs
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { browser, check, finish, oops, site, sleep } from './lab.mjs';

const s = site(5399), { net } = s;
console.log(s.build());
const touch = (f, mark) => appendFileSync(join(s.app, f), `\n/* ${mark} */\n`);
const b = await browser();
const ready = (x) => x.s === 'ready' && x.started;
const CACHES = '(async()=>{const o={};for(const k of await caches.keys())o[k]=(await (await caches.open(k)).keys()).length;return o})()';
const files = (list) => JSON.stringify([...new Set(list.filter((x) => x.p !== '/sw.js').map((x) => x.p))]);

try {
  let t = await b.device(), r;
  Object.assign(net, { fail: 0.25, slow: 900 }); await s.up();
  await t.go(s.url); r = await t.until(ready, 150e3);
  check('丢包 25%、每个请求最多慢 0.9 秒，也能装好', r.ok, `${(r.ms / 1000).toFixed(1)} 秒，${r.trail}，${s.log.filter((x) => x.bad).length}/${s.log.length} 个请求失败`);

  await s.down(); await t.reload(); r = await t.until(ready, 20e3);
  const look = await t.ev(`(async()=>{await document.fonts.load('16px KaTeX_Main');return {font:document.fonts.check('16px KaTeX_Main'),top:getComputedStyle(document.getElementById('top')).visibility}})()`).catch(() => ({}));
  check('服务器关掉后刷新，照样打开，字体和样式都在', r.ok && look.font && look.top === 'visible' && !!(await t.sees(/欢迎使用/, 5000)), r.trail);
  await t.close(); t = await t.tab(); await t.go(`${s.url}#demos-pj`); r = await t.until(ready, 20e3); // 演示按课分开：直接打开初中物理那一栏
  check('没网时新开一页，直达演示页', r.ok && !!(await t.sees(/凸透镜[\s\S]*浮力/, 5000)));

  touch('css/app.css', 'v2'); s.build(); Object.assign(net, { fail: 0, slow: 50 }); s.log = []; await s.up();
  const v1 = r.last.v, said = await t.ev('T.offline.update()');
  r = await t.until((x) => x.v !== v1 && !x.up, 30e3); await sleep(500);
  const left = Object.keys(await t.ev(CACHES)).length;
  check('有新版本时只下载变了的文件，换好后清掉旧版本', said === 'new' && r.ok && files(s.log) === '["/css/app.css"]' && left === 1, `下载了 ${files(s.log)}，剩 ${left} 份缓存`);
  const v2 = r.last.v; check('没有新版本时如实说', (await t.ev('T.offline.update()')) === 'latest');

  touch('css/app.css', 'v3'); touch('js/kb.js', 'v3'); s.build(); net.block = /kb\.js$/;
  await t.ev('T.offline.update()'); await sleep(2500); await s.down(); await t.reload(); r = await t.until(ready, 25e3);
  check('更新下到一半断网，旧版本照常离线可用', r.ok && r.last.v === v2, r.trail);
  net.block = null; await s.up(); await t.reload(); r = await t.until((x) => ready(x) && x.v !== v2 && !x.up, 60e3); await sleep(1000);

  const drop = (list) => t.ev(`(async()=>{for(const k of await caches.keys()){const c=await caches.open(k);for(const f of ${JSON.stringify(list)})await c.delete(f)}})()`);
  await drop(['js/kb.js', 'js/plot.js']); await t.wipeHttp(); s.log = []; await t.reload(); r = await t.until(ready, 25e3);
  const back = await t.ev(`(async()=>{const c=await caches.open('tutor-desk-'+T.offline.version);return !!(await c.match('js/kb.js'))&&!!(await c.match('js/plot.js'))})()`);
  check('缓存被清掉两个文件，联网打开时自动补齐', r.ok && back, `${r.trail}，重新下了 ${files(s.log)}`);

  await drop(['vendor/katex/fonts/KaTeX_AMS-Regular.woff2']); await t.ev(`location.hash='#home'`); await t.wipeHttp(); await s.down(); await t.reload();
  r = await t.until((x) => x.s === 'retry', 40e3);
  check('缺文件又没网时如实提示，不谎报能用', r.ok && /网络不稳/.test(await t.text('[data-offslot]')), (await t.text('[data-offslot]')).split('\n')[0]);
  await s.up(); await t.close();

  t = await b.device(); Object.assign(net, { slow: 60, budget: 14 }); s.log = [];
  await t.go(s.url); r = await t.until((x) => x.s === 'retry', 60e3);
  const got = new Set(s.log.filter((x) => x.sw && !x.bad).map((x) => x.p)); net.budget = Infinity; s.log = [];
  const r2 = await t.until(ready, 60e3), again = s.log.filter((x) => x.sw && x.p !== '/sw.js').map((x) => x.p);
  check('装到一半断了，恢复后接着下，下过的不重下', r.ok && r2.ok && again.length > 0 && !again.some((p) => got.has(p)), `断在 ${r.last.d}/${r.last.t}，之后只下了 ${again.length} 个`);
  await t.close();

  t = await b.device(); net.block = /v-class\.js$/; await t.go(s.url);
  const msg = await t.sees(/正在重试/, 15e3); await sleep(400); const kept = /正在重试/.test(await t.text()); net.block = null;
  const home = await t.sees(/欢迎使用/, 30e3); r = await t.until(ready, 60e3);
  check('第一次打开缺了脚本：提示并自动重开，之后正常', !!msg && kept && !!home && r.ok, msg);
  await t.close();

  t = await b.device(); net.block = /v-class\.js$/; await t.go(s.url);
  check('一直下不到：停下来给按钮，不死循环', !!(await t.sees(/再试一次/, 40e3))); net.block = null; await t.close();

  t = await b.device(); net.block = /\/sw\.js$/; await t.go(s.url); r = await t.until((x) => x.s === 'retry', 20e3); net.block = null;
  const r3 = await t.until(ready, 60e3); check('sw.js 取不到时自动重试，恢复后装好', r.ok && r3.ok, `${r.trail}→${r3.trail}`); await t.close();

  t = await b.device(); await t.cdp('Page.addScriptToEvaluateOnNewDocument', { source: `ServiceWorkerContainer.prototype.register=()=>Promise.reject(new TypeError('不让用'))` });
  await t.go(s.url); r = await t.until((x) => x.s === 'none', 20e3);
  check('浏览器不让装时说清楚，不赖网络', r.ok && /不支持离线使用/.test(await t.text('[data-offslot]')), r.trail); await t.close();

  t = await b.device(); net.slow = 2500; await t.go(`${s.url}#settings`); await t.until((x) => x.started && x.t > 0, 60e3); await t.sees(/测试连接/, 10e3);
  const d0 = (await t.state()).d;
  await t.ev(`(()=>{const x=document.querySelector('[name="owner"]');x.focus();x.select()})()`); await t.typeIn('some-user'); await t.ev('document.activeElement.blur()');
  r = await t.until((x) => x.s === 'ready' || x.d >= d0 + 8, 60e3);
  check('下载进度刷新时，正在填的设置不会丢', (await t.ev(`document.querySelector('[name="owner"]').value`)) === 'some-user' && r.last.d > d0, `进度 ${d0}→${r.last.d}`);
  net.slow = 0; await t.close();

  /* 最刁钻的时机：新版本刚启用的那一瞬间刷新页面，紧接着断网。每轮错开一点，把那个瞬间扫过去 */
  t = await b.device(); await t.go(s.url); await t.until(ready, 60e3);
  let broken = 0; const N = 40;
  for (let i = 0; i < N; i++) {
    touch('js/kb.js', `r${i}`); s.build(); await t.wipeHttp();
    t.ev('T.offline.update()').catch(() => {});
    await sleep((i % 20) * 20); await t.reload(); await sleep(15); await s.down();
    if (!(await t.sees(/欢迎使用/, 8000))) { broken++; console.log(`  第 ${i} 轮坏了：${JSON.stringify(await t.state())} ${(await t.text()).slice(0, 60)}`); }
    await s.up(); await t.until((x) => ready(x) && !x.up, 30e3);
  }
  check('新版本启用的瞬间刷新又断网，页面不坏', !broken, `${N} 轮，坏 ${broken} 次`);
} catch (e) { oops(e); }
await finish(s.down, b.close);
