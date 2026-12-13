/* 数理家教台 · 离线状态：能不能离线要看得见，而且是核对过的。
   文件由 sw.js 下载和校验；这里负责注册、盯着结果、断了自动接着下，并把进度告诉界面。 */
(() => {
'use strict';
/* state：off 本机开发 · none 浏览器不支持 · check 正在核对 · wait 正在下载 · retry 断了，等会儿接着下
          fail 试了几次都没下完 · ready 逐个核对过，没网也能打开。up：正在后台下载的新版本 */
const O = T.offline = { state: 'off', done: 0, total: 0, version: '', up: null, subs: new Set() };
const set = (o) => { Object.assign(O, o); for (const fn of [...O.subs]) { try { fn(O); } catch (e) { console.error(e); } } };
O.on = (fn) => { O.subs.add(fn); return () => O.subs.delete(fn); };

const num = (x) => (x && x.total ? `（${x.done}/${x.total}）` : '');
O.text = () => ({
  off: '开发模式，没有离线缓存',
  none: '这个浏览器不支持离线使用',
  check: '正在核对离线文件…',
  wait: `正在下载离线文件${num(O)}`,
  retry: `网络不稳，稍后自动接着下${num(O)}`,
  fail: `离线文件没下完${num(O)}`,
  ready: `没网也能用，${O.total} 个文件都核对过了`,
}[O.state]);

/* 界面上的一小块：没准备好时是带进度的提示条；准备好之后首页不显示，设置页（full）显示一行状态。
   进度变化只改这一块，不重画整页，免得冲掉正在填的表单、吞掉正在点的按钮 */
const inner = (full) => {
  const st = O.state;
  if (st === 'ready' || st === 'off' || st === 'check') {
    if (!full) return '';
    return `<p class="offok ${st}">${T.esc(O.text())}</p>${O.up ? `<p class="small muted">正在下载新版本${num(O.up)}，下完自动换上</p>` : ''}<p class="small muted">版本 ${T.esc(O.version || (st === 'off' ? '开发版' : '…'))}</p>`;
  }
  const busy = st === 'wait' || st === 'retry';
  const hint = busy ? '下完才能离线上课。中途关掉也不要紧，下次打开会接着下。' : st === 'fail' ? '换个网络，或者过一会儿再点。已经下好的不用重下。' : '联网时照常能用。上课请在 iPad 的 Safari 里添加到主屏幕，再从图标打开（不要用无痕浏览）。';
  return `<div class="offbar ${busy ? '' : 'bad'}" role="status"><div class="grow"><b>${T.esc(O.text())}</b>${hint ? `<span class="small muted">${hint}</span>` : ''}</div>${st === 'fail' ? '<button class="btn sm" type="button" data-offretry>接着下</button>' : ''}${busy ? `<i style="width:${O.total ? Math.round((O.done / O.total) * 100) : 0}%"></i>` : ''}</div>`;
};
O.slot = (full) => `<div data-offslot="${full ? 'full' : ''}">${inner(full)}</div>`;
O.on(() => { for (const x of document.querySelectorAll('[data-offslot]')) x.innerHTML = inner(x.dataset.offslot === 'full'); });
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-offretry]')) O.start(); });

const SW = 'serviceWorker' in navigator && location.protocol === 'https:' ? navigator.serviceWorker : null;
const quiet = () => document.body.classList.contains('fs'); // 正在上课、演示、用白板时不打扰
let reg = null, running = false, had = false, installed = false, checked = 0, heard = 0, refused = 0;

/* 等结果，但 100 秒没有任何动静就当这次断了 */
const patient = (p) => {
  heard = Date.now(); let t;
  return Promise.race([p, new Promise((r) => { t = setInterval(() => { if (Date.now() - heard > 100e3) r(false); }, 5000); })]).finally(() => clearInterval(t));
};
/* 等这个 worker 有结果：装好 true，失败 false */
const outcome = (w) => new Promise((res) => {
  const look = () => { if (w.state === 'activated') res(true); else if (w.state === 'redundant') res(false); };
  w.addEventListener('statechange', look); look();
});
/* 让 sw.js 把文件逐个核对一遍，缺的当场补：全齐 true */
const verify = (w) => new Promise((res) => {
  const hear = (e) => {
    const m = e.data && e.data.offline; if (!m || !('ok' in m)) return;
    SW.removeEventListener('message', hear);
    if (m.ok) set({ version: m.version, done: m.total, total: m.total }); else console.warn('离线缓存', m.why);
    res(m.ok);
  };
  SW.addEventListener('message', hear);
  w.postMessage('check');
});
const attempt = async () => {
  const t0 = performance.now();
  try { reg = await SW.register('sw.js'); }
  catch (e) {
    const took = performance.now() - t0;
    reg = await SW.getRegistration().catch(() => null);
    if (!reg) {
      // 一瞬间就被拒绝，而网页自己明明取得到 sw.js：不是网络问题，是这个浏览器不让用（有些软件自带的浏览器就这样）
      if (took < 100 && (await fetch('sw.js', { cache: 'no-store' }).then((r) => r.ok, () => false))) refused++;
      throw e;
    } // 没网时注册会失败，装过的照样能用
  }
  if (!reg.active) {
    const w = reg.installing || reg.waiting;
    if (!w || !(await patient(outcome(w)))) return false;
    installed = true;
  }
  return reg.active ? patient(verify(reg.active)) : false;
};
O.start = async () => {
  if (!SW || running || O.state === 'ready') return;
  running = true;
  const pause = [3, 8, 20, 45, 90];
  for (let i = 0; ; i++) {
    set({ state: i === 0 && SW.controller ? 'check' : 'wait' });
    let ok = false;
    try { ok = await attempt(); } catch (e) { console.warn('离线缓存', e); }
    if (ok) {
      set({ state: 'ready' });
      if (installed && !quiet()) T.toast('离线文件下好了，以后没网也能打开', 4000);
      installed = false; watch(); break;
    }
    if (refused > 1) { set({ state: 'none' }); break; }
    if (i >= pause.length) { set({ state: 'fail' }); break; }
    set({ state: 'retry' });
    await T.sleep(pause[i] * 1000);
    if (!navigator.onLine) await new Promise((r) => window.addEventListener('online', r, { once: true }));
  }
  running = false;
};

/* 已经能离线了，再有新版本：后台下载，没下完就过一会儿再接着下，旧版本照常用 */
let watching = false;
const watch = () => {
  if (watching || !reg) return; watching = true; checked = Date.now();
  let tries = 0;
  const follow = async (w) => {
    set({ up: { done: 0, total: 0 } });
    const ok = await outcome(w);
    set({ up: null });
    if (ok) { tries = 0; verify(w); }
    else if (tries < 4) { tries++; setTimeout(() => O.update().catch(() => {}), 30e3 * tries); }
  };
  if (reg.installing) follow(reg.installing); else set({ up: null });
  reg.addEventListener('updatefound', () => { if (reg.installing) follow(reg.installing); });
  // 主屏幕上的应用常常几天不关，回到前台时顺便看看有没有新版本
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - checked > 6 * 3600e3) O.update().catch(() => {}); });
};
/* 返回 'new' 有新版本 · 'latest' 已是最新 · 'wait' 离线文件还没下完 · 'off' 没有离线缓存 */
O.update = async () => {
  if (!SW) return 'off';
  if (O.state !== 'ready' || !reg) { O.start(); return 'wait'; }
  checked = Date.now();
  await reg.update();
  return reg.installing || reg.waiting ? 'new' : 'latest';
};

if (SW) {
  had = !!SW.controller;
  SW.addEventListener('message', (e) => {
    const m = e.data && e.data.offline; if (!m) return;
    heard = Date.now();
    if (!m.by) return; // 核对结果由 verify 处理
    if (m.by === 'install' && had) { if (reg && reg.installing) set({ up: { done: m.done, total: m.total } }); } // 装完才到的最后几条不算
    else set({ done: m.done, total: m.total, state: O.state === 'check' ? 'wait' : O.state });
  });
  if (SW.startMessages) SW.startMessages();
  SW.addEventListener('controllerchange', () => {
    if (had && !quiet()) T.toast('新版本已经装好，下次打开时生效', 4000);
    had = true;
  });
} else if (location.protocol === 'https:') O.state = 'none';
})();
