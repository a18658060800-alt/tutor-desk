// 把课堂演示逐个打开：每个选项、每根滑块的两头和中间、每个能拖的点、再加一批随机组合，看有没有报错，图上的公式有没有出错、跑出画面、叠在一起。
// 改了 plot.js 或 demos-*.js 以后跑：node tools/dev/test-demos.mjs [演示id …]（不写 id 就全跑，约两分钟）。有问题的画面截图存到 out/demos/。
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, browser, check, finish, oops, site, sleep } from './lab.mjs';

const only = process.argv.slice(2), dir = join(ROOT, 'out', 'demos'), s = site(5396), b = await browser();

/* 在页面里跑：driver() 每走一步停一下，step() 检查这一步的画面 */
const DRIVER = `(()=>{
  const errs = window.__errs = []; addEventListener('error', (e) => errs.push(e.message)); const ce = console.error; console.error = (...a) => { errs.push(a.map(String).join(' ')); ce(...a); };
  const $$ = (q) => [...document.querySelectorAll('.ctrl ' + q)].filter((e) => e.offsetParent), sg = () => document.querySelector('.stage')._stage;
  const set = (i, v) => { i.value = v; i.dispatchEvent(new Event('input')); }, lab = (i) => i.closest('.sl').querySelector('label').textContent, mid = (i) => (+i.min + +i.max) / 2;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const now = () => [...$$('.seg button.on').map((e) => e.textContent), ...$$('input[type=range]').map((e) => lab(e) + '=' + (+(+e.value).toFixed(2)))].join('，');
  function* sweep(tag) { for (const i of $$('input[type=range]')) { const v0 = i.value; for (const v of [i.min, mid(i), i.max]) { set(i, v); yield tag + lab(i) + '=' + i.value; } set(i, v0); } }
  function* driver() {
    yield '刚打开'; const st = sg();
    for (const e of $$('select')) { const v0 = e.value; for (const o of [...e.options]) { e.value = o.value; e.dispatchEvent(new Event('change')); yield '选 ' + o.textContent; } e.value = v0; e.dispatchEvent(new Event('change')); }
    yield* sweep('');
    for (let n = 0; n < $$('.seg').length; n++) { // 每个选项都点一遍，顺便把这时的滑块走到头
      const k0 = [...$$('.seg')[n].children].findIndex((e) => e.className === 'on');
      for (let k = 0; k < $$('.seg')[n].children.length; k++) { const e = $$('.seg')[n].children[k]; e.click(); yield '选 ' + e.textContent; yield* sweep(e.textContent + '：'); }
      $$('.seg')[n]?.children[Math.max(0, k0)].click();
    }
    for (const e of $$('label.check input')) { e.click(); yield (e.checked ? '勾上 ' : '去掉 ') + e.parentElement.textContent; e.click(); }
    if (st.o.hit) { // 能拖的点：先扫一遍找到它们，再拖到各处
      const grips = new Map(); for (let y = 6; y < st.h; y += 12) for (let x = 6; x < st.w; x += 12) { const h = st.o.hit(x, y, 14); const name = h && (typeof h === 'object' ? h.id || Object.keys(h)[0] : h); if (h && !grips.has(name)) grips.set(name, { h, x, y }); }
      for (const [name, g] of grips) {
        const pull = (x, y) => { st.o.onGrab && st.o.onGrab(g.h); st.o.move(g.h, st.wx(x), st.wy(y), { x, y }); st.o.release && st.o.release(g.h); };
        for (const [fx, fy] of [[.2, .2], [.5, .15], [.8, .25], [.85, .6], [.6, .85], [.3, .8], [.1, .5], [.45, .5]]) { pull(fx * st.w, fy * st.h); yield '拖 ' + name + ' 到 ' + Math.round(fx * st.w) + ',' + Math.round(fy * st.h); }
        pull(g.x, g.y);
      }
    }
    for (let n = 0; n < 40; n++) {
      for (let k = 0; k < $$('.seg').length; k++) if (rnd() < .5) { const c = $$('.seg')[k].children; c[Math.floor(rnd() * c.length)].click(); }
      for (const i of $$('input[type=range]')) if (rnd() < .6) set(i, +i.min + (i.max - i.min) * rnd());
      yield '随机：' + now();
    }
  }
  window.__go = () => { window.__d = driver(); errs.length = 0; };
  window.__step = () => { // 走一步，返回 [说明, 问题…]；走完返回 null
    const r = __d.next(); if (r.done) return null; const st = sg(), bad = [], out = [r.value]; let t0 = performance.now(); st.drawNow(); const ms = performance.now() - t0;
    while (errs.length) bad.push('报错 ' + errs.shift());
    for (const [key, t] of st.tags) if (!t.off) {
      const txt = [...t.el.querySelectorAll('.katex-html')].map((e) => e.textContent).join(' ') + ' ' + [...t.el.childNodes].filter((e) => e.nodeType === 3).map((e) => e.textContent).join('');
      if (t.el.querySelector('.katex-error') || txt.includes('\\\\')) bad.push(key + ' 公式写错了：' + txt); if (/NaN|undefined|Infinity|\\[object|—/.test(txt)) bad.push(key + ' 里有坏掉的数：' + txt);
    }
    const P = st.placed.map((p) => ({ ...p, t: (st.tags.get(p.key).src || '').slice(0, 40) }));
    for (const p of P) { if (!(p.x0 > -2 && p.y0 > -2 && p.x1 < st.w + 2 && p.y1 < st.h + 2)) bad.push('跑出画面：' + p.key + ' ' + p.t); }
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], c = P[j], w = Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0) - 4, h = Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0) - 6; // 四周的留白不算
      if (w > 3 && h > 3) bad.push('叠在一起 ' + Math.round(w) + '×' + Math.round(h) + '：' + a.key + ' ' + a.t + ' ／ ' + c.key + ' ' + c.t);
    }
    return { how: r.value, bad, ms, tags: P.length };
  };
  return T.DEMOS.map((d) => [d.id, d.title]); })()`;

try {
  await s.up(); rmSync(dir, { recursive: true, force: true });
  for (const [name, width, height] of [['横屏', 1180, 820], ['竖屏', 820, 1180]]) {
    const t = await b.device(); await t.cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await t.go(s.url); await t.sees(/欢迎使用/, 20e3); const demos = (await t.ev(DRIVER)).filter(([id]) => !only.length || only.includes(id)); let slow = 0;
    for (const [id, title] of demos) {
      await t.ev(`T.go('demos')`); await sleep(120); await t.ev(`T.go('d-${id}')`); await sleep(350); await t.ev('document.fonts.ready.then(()=>1)');
      if (!(await t.ev(`!!document.querySelector('.stage')._stage&&!document.querySelector('.stage .boot')`))) { check(`${name} ${title}`, false, '打不开'); continue; }
      await t.ev('__go()'); const bad = []; let n = 0, shots = 0;
      for (;;) {
        const r = await t.ev('__step()'); if (!r) break; n++; slow = Math.max(slow, r.ms);
        if (!r.bad.length) continue; bad.push(`${r.how} → ${r.bad.join('；')}`);
        if (shots++ < 6) { await sleep(350); mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, `${id}-${name}-${shots}.png`), Buffer.from((await t.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')); }
      }
      check(`${name} ${title}：${n} 个画面`, !bad.length, bad.length ? `${bad.length} 个有问题\n    ${bad.slice(0, 6).join('\n    ')}` : '');
    }
    console.log(`  （${name}画一帧最慢 ${slow.toFixed(1)} 毫秒）`); await t.close();
  }
} catch (e) { oops(e); }
await finish(s.down, b.close);
