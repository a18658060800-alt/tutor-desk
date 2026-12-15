// 把课堂演示逐个打开。每门课里每个演示的第一种情形：每个选项、每根滑块的两头和中间、−／＋ 按钮、每个能拖的点、播放按钮、再加一批随机组合都走一遍；
// 其余的典型情形看刚打开、点播放和勾选项的样子。看有没有报错，图上的公式有没有出错、跑出画面、叠在一起。演示库四门课的卡片也各看一遍。
// 改了 plot.js 或 demos-*.js 以后跑：node tools/dev/test-demos.mjs [演示id 或 演示id.情形 …]（不写就全跑，约五分钟）。有问题的画面截图存到 out/demos/。
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, browser, check, finish, oops, site, sleep } from './lab.mjs';

const only = process.argv.slice(2), dir = join(ROOT, 'out', 'demos'), s = site(5396), b = await browser();

/* 函数实验室：输入这些函数，图上应该标出这些零点、极值点、交点（横屏、默认视野），一个不多一个不少 */
const POINTS = [
  [['x^2'], '(0,0)'], [['x^3'], '(0,0)'], [['x^2', 'x'], '(0,0) (1,1)'], [['x^2', '2x-1'], '(0,0) (0.5,0) (1,1)'], [['1/x'], ''], [['2^x'], ''], [['tan(x)'], '(-\\pi,0) (0,0) (\\pi,0)'],
  [['x^3-3x', 'x', '-x'], '(0,0) (2,2) (-2,-2) (\\sqrt{2},-\\sqrt{2}) (-\\sqrt{2},\\sqrt{2}) (\\sqrt{3},0) (-\\sqrt{3},0) (-1,2) (1,-2)'],
  [['sin(x)'], '(0,0) (\\pi,0) (-\\pi,0) (\\dfrac{\\pi}{2},1) (-\\dfrac{\\pi}{2},-1) (\\dfrac{3\\pi}{2},-1) (-\\dfrac{3\\pi}{2},1)'],
  [['e^x', 'e*x', 'ln(x)'], '(1,e) (0,0) (1,0)'], [['x*e^x'], '(0,0) (-1,-\\dfrac{1}{e})'], [['1.4^x', 'x'], '约(1.89,1.89) 约(4.41,4.41) (0,0)'],
  [['sqrt(x)', 'x-1'], '(0,0) (1,0) (\\dfrac{3+\\sqrt{5}}{2},\\dfrac{1+\\sqrt{5}}{2})'], [['|x-1|+|x+2|', '4'], '(-2.5,4) (1.5,4) (-2,3) (1,3)'],
  [['floor(x)+0.5', 'x'], '(0,0) (-3.5,-3.5) (-2.5,-2.5) (-1.5,-1.5) (-0.5,-0.5) (0.5,0.5) (1.5,1.5) (2.5,2.5) (3.5,3.5) (4.5,4.5) (5.5,5.5)'], // 交点离画面边上都有半格，视野差几个像素也不影响
];

/* 在页面里跑：driver() 每走一步停一下，step() 检查这一步的画面。控件在右边一栏（.ctrl）和图下面一条（.play） */
const DRIVER = `(()=>{
  const errs = window.__errs = []; addEventListener('error', (e) => errs.push(e.message)); const ce = console.error; console.error = (...a) => { errs.push(a.map(String).join(' ')); ce(...a); };
  const $$ = (q) => [...document.querySelectorAll('.ctrl ' + q + ', .play ' + q)].filter((e) => e.offsetParent), sg = () => document.querySelector('.demo-main .stage')._stage;
  const set = (i, v) => { i.value = v; i.dispatchEvent(new Event('input')); }, lab = (i) => i.closest('.sl').querySelector('label').textContent, mid = (i) => (+i.min + +i.max) / 2;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const now = () => [...$$('.seg button.on').map((e) => e.textContent), ...$$('input[type=range]').map((e) => lab(e) + '=' + (+(+e.value).toFixed(2)))].join('，');
  function* sweep(tag) { // 每根滑块走到两头和中间；第一遍顺便点一下 −、＋
    for (const i of $$('input[type=range]')) {
      const v0 = i.value; for (const v of [i.min, mid(i), i.max]) { set(i, v); yield tag + lab(i) + '=' + i.value; }
      if (!tag) for (const nb of i.closest('.rg').querySelectorAll('.nb')) { nb.click(); yield lab(i) + ' 点' + nb.textContent + ' → ' + i.value; }
      set(i, v0);
    }
  }
  function* play() { // 图下面那条上的按钮：点一下，外面等动画走一会儿再看；还在走就停住
    for (const e of [...document.querySelectorAll('.play .btns button')].filter((x) => x.offsetParent)) { const t = e.textContent.trim(); e.click(); yield '⏵ 点 ' + t; yield '点 ' + t + ' 以后过了一会儿'; if (/暂停/.test(e.textContent)) e.click(); }
  }
  function* checks() { for (const e of $$('label.check input')) { e.click(); yield (e.checked ? '勾上 ' : '去掉 ') + e.parentElement.textContent; e.click(); } }
  function* driver(full) {
    yield '刚打开'; const st = sg();
    if (!full) { yield* play(); yield* checks(); return; }
    for (const e of $$('select')) { const v0 = e.value; for (const o of [...e.options]) { e.value = o.value; e.dispatchEvent(new Event('change')); yield '选 ' + o.textContent; } e.value = v0; e.dispatchEvent(new Event('change')); }
    yield* sweep('');
    for (let n = 0; n < $$('.seg').length; n++) { // 每个选项都点一遍，顺便把这时的滑块走到头
      const k0 = [...$$('.seg')[n].children].findIndex((e) => e.className === 'on');
      for (let k = 0; k < $$('.seg')[n].children.length; k++) { const e = $$('.seg')[n].children[k]; e.click(); yield '选 ' + e.textContent; yield* sweep(e.textContent + '：'); }
      $$('.seg')[n]?.children[Math.max(0, k0)].click();
    }
    yield* checks(); yield* play();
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
  window.__go = (full) => { window.__d = driver(full); errs.length = 0; };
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
  // 每门课的每个演示、每种情形：[演示id, 演示id.情形, 名字, 是不是这门课里的第一种情形]
  return T.KB.courses.flatMap((c) => T.demosOf(c.id).flatMap((f) => f.cases.map((cs, k) => [f.def.id, f.def.id + '.' + cs.id, T.courseName(c.id) + ' ' + f.title + ' · ' + cs.name, k === 0]))); })()`;

try {
  await s.up(); rmSync(dir, { recursive: true, force: true });
  for (const [name, width, height] of [['横屏', 1180, 820], ['竖屏', 820, 1180]]) {
    const t = await b.device(); await t.cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await t.go(s.url); await t.sees(/欢迎使用/, 20e3); const all = await t.ev(DRIVER), list = all.filter(([id, ref]) => !only.length || only.includes(id) || only.includes(ref)); let slow = 0;
    if (!only.length) { // 演示库：四门课分开，每门的卡片数对、缩略图都画出来、页面不横向溢出
      for (const c of ['mj', 'pj', 'mh', 'ph']) {
        await t.ev(`window.__errs.length = 0; T.go('demos-${c}')`); await sleep(900);
        const r = await t.ev(`(()=>({ cards: document.querySelectorAll('.dcard').length, want: T.demosOf('${c}').length, drawn: [...document.querySelectorAll('.dcard .thumb .stage')].filter((h) => h._stage).length, on: (document.querySelector('.dtabs .on') || {}).dataset?.c, wide: document.documentElement.scrollWidth > innerWidth + 1, errs: window.__errs.splice(0) }))()`);
        check(`${name} 演示库·${c}：${r.cards} 张卡片`, r.want > 0 && r.cards === r.want && r.drawn === r.want && r.on === c && !r.wide && !r.errs.length, JSON.stringify(r));
      }
    }
    for (const [id, ref, title, full] of list) {
      await t.ev(`T.go('d-${ref}')`); await sleep(350); await t.ev('document.fonts.ready.then(()=>1)');
      if (!(await t.ev(`!!document.querySelector('.demo-main .stage')._stage&&!document.querySelector('.demo-main .stage .boot')`))) { check(`${name} ${title}`, false, '打不开'); continue; }
      const on = await t.ev(`(document.querySelector('.cases .cs .on')||{dataset:{}}).dataset.case||''`), want = ref.split('.')[1];
      await t.ev(`__go(${full})`); const bad = on && on !== want ? [`打开的是情形 ${on}，应为 ${want}`] : []; let n = 0, shots = 0;
      for (;;) {
        const r = await t.ev('__step()'); if (!r) break; n++; slow = Math.max(slow, r.ms);
        if (r.how.startsWith('⏵')) await sleep(450); // 让动画走一会儿
        if (!r.bad.length) continue; bad.push(`${r.how} → ${r.bad.join('；')}`);
        if (shots++ < 6) { await sleep(350); mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, `${ref}-${name}-${shots}.png`), Buffer.from((await t.cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64')); }
      }
      check(`${name} ${title}：${n} 个画面`, !bad.length, bad.length ? `${bad.length} 个有问题\n    ${bad.slice(0, 6).join('\n    ')}` : '');
    }
    if (name === '横屏' && list.some(([id]) => id === 'graph')) {
      await t.ev(`T.go('demos')`); await sleep(120); await t.ev(`T.go('d-graph')`); await sleep(350); const bad = [], line = (l) => l.filter(Boolean).sort().join(' ');
      for (const [fs, want] of POINTS) {
        const got = await t.ev(`(()=>{const q=${JSON.stringify(fs)};[...document.querySelectorAll('.ctrl input')].filter((e)=>e.type==='text').forEach((e,k)=>{e.value=q[k]||'';e.dispatchEvent(new Event('input'))});
          const s=document.querySelector('.demo-main .stage')._stage;s.drawNow();return [...s.tags].filter(([k,r])=>/^p/.test(k)&&!r.off).map(([,r])=>r.src.replace(/[$ ]|\\\\left|\\\\right/g,''))})()`);
        if (line(got) !== line(want.split(' '))) bad.push(`${fs.join('、')}：标了 ${line(got) || '（没有）'}，应为 ${line(want.split(' ')) || '（没有）'}`);
      }
      check(`函数图像实验室标出的点：${POINTS.length} 组已知答案的函数`, !bad.length, bad.join('\n    '));
    }
    console.log(`  （${name}画一帧最慢 ${slow.toFixed(1)} 毫秒）`); await t.close();
  }
} catch (e) { oops(e); }
await finish(s.down, b.close);
