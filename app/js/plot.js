/* 数理家教台 · 演示名单，演示用的画布工具：坐标系、平移缩放、拖动手柄、图上标注、控件 */
(() => {
'use strict';
const P = T.P = {};

/* ---------- 演示名单 ----------
   cases：典型情形，一行一个 [编号, 名字, 一打开的样子, 课程]。“一打开的样子”交给 mount 的第三个参数，没写到的量用默认值；
   排第一的就是直接点卡片打开的那种。不写课程，就算在 course 名下。
   also：同一个演示在另一门课里换个名字、换几种情形，例如二次函数到了高中是“二次函数与不等式”。初中的不要出现高中才学的东西（mount 里看 init.cid）。 */
T.DEMOS = [];
T.demo = (def) => T.DEMOS.push({ cases: [], ...def });
const face = (d, cid) => { // 这个演示在这门课里叫什么、在哪一章、有哪几种情形
  const as = d.course === cid ? {} : d.also && d.also[cid]; if (!as) return null;
  const f = { ...d, ...as, def: d, cid, cases: d.cases.filter((c) => (c[3] || d.course) === cid).map(([id, name, init]) => ({ id, name, init })) };
  const kps = T.KB.kpsOf(cid), kp = f.kps.find((id) => id.startsWith(cid + '.')), no = kps.findIndex((k) => k.id === kp); // 章节看它在这门课里的第一个知识点
  return { ...f, no, unit: no < 0 ? '' : kps[no].unit.replace(/（.*/, ''), ref: cid === d.course ? d.id : `${d.id}.${f.cases[0].id}` };
};
T.demosOf = (cid) => T.DEMOS.map((d) => face(d, cid)).filter(Boolean).sort((a, b) => a.no - b.no); // 按课本章节排
/* 'quad'、'quad.one' → 哪个演示、哪门课、哪种情形（cs）。没写情形时，cid 这门课里有就按这门课的来 */
T.findDemo = (ref, cid) => {
  const [id, k] = String(ref || '').split('.'), d = T.DEMOS.find((x) => x.id === id); if (!d) return null;
  const c = k && d.cases.find((x) => x[0] === k), f = (!c && cid && face(d, cid)) || face(d, (c && c[3]) || d.course);
  return { ...f, cs: f.cases.find((x) => x.id === k) || f.cases[0] };
};
T.demoRef = (b) => (b.case ? `${b.demo}.${b.case}` : b.demo || ''); // 备课环节里存的是 demo 和 case
/* 挂载一个演示（hit：findDemo 的结果）。quiet：只画一张静止的图（缩略图），动画一律不动。loops：它用到的动画，翻页时好停住 */
let crew = null;
T.runDemo = (hit, host, ctrl, quiet) => {
  const old = crew, mine = crew = { loops: [], quiet }, init = JSON.parse(JSON.stringify({ ...(hit.cs && hit.cs.init), cid: hit.cid })); // 拖动会改坐标，所以给一份拷贝
  try { return { undo: hit.def.mount(host, ctrl, init), loops: mine.loops }; } finally { crew = old; }
};

P.cssColors = () => {
  const cs = getComputedStyle(document.documentElement);
  const g = (n) => cs.getPropertyValue(n).trim();
  return { bg: g('--surface'), paper: g('--bg'), ink: g('--ink'), ink2: g('--ink2'), ink3: g('--ink3'), line: g('--line'), line2: g('--line2'), grid: g('--grid'), red: g('--red'), blue: g('--blue'), teal: g('--teal'), amber: g('--amber'), hl: g('--hl'), sans: g('--sans'), serif: g('--serif') };
};
P.niceStep = (pxPerUnit, target = 64) => {
  const raw = target / pxPerUnit; const p = 10 ** Math.floor(Math.log10(raw)); const m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
};
P.fmt = (v, d = 2) => {
  if (!isFinite(v)) return '—';
  const r = Math.round(v * 10 ** d) / 10 ** d;
  return (Object.is(r, -0) ? 0 : r).toString().replace('-', '−');
};
P.tn = (v, d = 2) => P.fmt(v, d).replace('−', '-'); // 放进 TeX 里的数
P.exact = (v, d = 2) => Math.abs(v - Math.round(v * 10 ** d) / 10 ** d) < 1e-7; // 写 d 位小数就是准确值
P.val = (v, d = 2) => (P.exact(v, d) ? '=' : '\\approx ') + P.tn(v, d); // 等号带数：写得准用 =，四舍五入过的用 ≈
P.add = (xs, d = 2) => { // 加法算式：写出来的几个数要对得上；对不上就多写一位，还不行用 ≈
  const sum = xs.reduce((s, x) => s + x, 0), n = (v, k) => Math.round(v * 10 ** k), k = [d, d + 1].find((j) => xs.reduce((s, x) => s + n(x, j), 0) === n(sum, j));
  return xs.map((x) => P.tn(x, k ?? d)).join('+') + (k === undefined ? '\\approx ' : '=') + P.tn(sum, k ?? d);
};
/* 找零点：g 在 [a, b] 里等于 0 的 x，从左到右。先等分取样，再细找：
   变号 → 二分，但跳过去的（取整函数、渐近线两侧）不算；碰到 0 又折回去（相切、重根、折线的尖）→ 找最低点，touch: false 时不要；
   一整段都是 0 → 只取两头；定义域的端点（√x 在 0 处）也看一眼。
   附近的整数、分数、π 的几分之几代进去正好成立（ok），就取它，免得差一点点写成“约”。tiny：比它小就当作 0。 */
P.roots = (g, a, b, { n = 500, tiny = 1e-12, touch = true, ok = (q) => Math.abs(g(q)) < 1e-9 } = {}) => {
  const abs = Math.abs, zero = (v) => abs(v) <= tiny, X = (i) => a + (b - a) * i / n, Y = Array.from({ length: n + 1 }, (_, i) => g(X(i))), out = [];
  const near = (x) => [...[100, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((d) => Math.round(x * d) / d), Math.round(x / Math.PI * 12) * Math.PI / 12].find((q) => abs(q - x) < 2e-5 && ok(q));
  const add = (x, lim) => { const q = near(x); if (q !== undefined) out.push(q); else if (abs(g(x)) < lim) out.push(x); };
  const half = (lo, hi, same) => { for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (same(m)) lo = m; else hi = m; } return (lo + hi) / 2; }; // same(m)：m 和 lo 是一边的
  const dip = (lo, hi) => { for (let k = 0; k < 80; k++) { const d = (hi - lo) / 3; if (abs(g(lo + d)) < abs(g(hi - d))) hi -= d; else lo += d; } add((lo + hi) / 2, 1e-10); };
  const end = (z, o) => { // 一段 0 的一头。出去以后还是几乎为 0 的不算（2ˣ 往左只是越来越贴近 0）；跳出去的不标（取整函数）
    const s = Math.sign(o - z), x = half(z, o, (m) => zero(g(m))); if (abs(g(x + s * 1e-3)) <= tiny * 1e4) return false;
    if (abs(g(x + s * 1e-13)) < 1e-6) add(x, Infinity); return true;
  };
  const edge = (inn, outer) => { const q = near(half(inn, outer, (m) => isFinite(g(m)))); if (q !== undefined) out.push(q); };
  let p = -1, run = 0; // p：左边最近一个不是 0 的取样点，-1 表示没有；run：它后面连着几个 0
  for (let j = 0; j <= n + 1; j++) {
    const y = j > n ? NaN : Y[j];
    if (j && j <= n && isFinite(y) !== isFinite(Y[j - 1])) edge(...(isFinite(y) ? [X(j), X(j - 1)] : [X(j - 1), X(j)]));
    if (!isFinite(y)) { if (run > 2 && p >= 0) end(X(p + 1), X(p)); p = -1; run = 0; continue; }
    if (zero(y)) { run++; continue; }
    const flat = run > 2 && [p >= 0 && end(X(p + 1), X(p)), end(X(j - 1), X(j))].some(Boolean);
    if (p >= 0 && !flat) {
      if (y * Y[p] < 0) add(half(X(p), X(j), (m) => g(m) * Y[p] > 0), 1e-6);
      else if (touch && run) dip(X(p), X(j));
      else if (touch && p > 0 && Y[p - 1] * y > 0 && abs(Y[p]) <= abs(y) && abs(Y[p]) <= abs(Y[p - 1]) && abs(Y[p]) < .4 * Math.max(abs(y), abs(Y[p - 1]))) dip(X(p - 1), X(j)); // 真碰到 0 的话，最低的取样点一定比旁边低得多
    }
    p = j; run = 0;
  }
  return out.sort((u, v) => u - v).filter((x, i) => !i || x - out[i - 1] > 1e-7);
};
const piLabel = (k) => { // k 个 π/2
  if (k === 0) return '0';
  const n = k % 2 === 0 ? k / 2 : k; const den = k % 2 === 0 ? '' : '/2';
  const sign = n < 0 ? '−' : ''; const a = Math.abs(n);
  return `${sign}${a === 1 ? '' : a}π${den}`;
};

/* ---------- 图上标注（s.tag） ----------
   公式和数值直接写在对象旁边，用 KaTeX 排在画布上面的一层：不挡拖动，Pencil 笔迹盖在它上面。
   每一帧先画图，线、点、文字各自登记占了哪些地方（occ，Q 像素一格）；画完再给每条标注挑位置：
   离对象近、不压住别的东西、能不换地方就不换。真要换就滑过去，不跳。 */
const Q = 6, SOFT = 1, LINE = 3, TEXT = 8, GRIP = 10;
const clipSeg = (ax, ay, bx, by, [l, t, r, b]) => { // 线段落在矩形里的部分
  let t0 = 0, t1 = 1; const dx = bx - ax, dy = by - ay;
  for (const [p, q] of [[-dx, ax - l], [dx, r - ax], [-dy, ay - t], [dy, b - ay]]) {
    if (!p) { if (q < 0) return null; continue; }
    const k = q / p; if (p < 0) { if (k > t1) return null; if (k > t0) t0 = k; } else { if (k < t0) return null; if (k < t1) t1 = k; }
  }
  return [ax + dx * t0, ay + dy * t0, ax + dx * t1, ay + dy * t1];
};
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- 画布 ---------- */
class Stage {
  constructor(host, o = {}) {
    this.host = host; this.o = o;
    this.cv = document.createElement('canvas'); this.cv.className = 'plot';
    host.append(this.cv);
    this.ctx = this.cv.getContext('2d'); this.ctx._st = this;
    this.tagBox = document.createElement('div'); this.tagBox.className = 'tags'; host.append(this.tagBox); host._stage = this;
    this.mini = host._mini || 0; // 缩略图：每个逻辑像素画几个点
    this.tags = new Map(); this.want = []; this.placed = []; this.tagsOn = !this.mini;
    this.equal = o.equal !== false;
    this.view = { x0: -10, x1: 10, y0: -7, y1: 7 }; this.base = { ...this.view };
    this.c = P.cssColors(); this.t0 = performance.now(); this.past = null;
    this.ptrs = new Map(); this.grab = null;
    if (!this.mini && (o.pan || o.zoom)) { // 拖过、放大过以后，角上才出现
      const b = this.back = document.createElement('button'); b.type = 'button'; b.className = 'icon-btn refit no-ink'; b.hidden = true;
      b.title = '回到原来的视野'; b.setAttribute('aria-label', b.title); b.innerHTML = T.icon('fit'); b.onclick = () => this.reset(); host.append(b);
    }
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this.mq = matchMedia('(prefers-color-scheme: dark)');
    this.onScheme = () => { this.c = P.cssColors(); this.past = null; this.draw(); };
    this.mq.addEventListener('change', this.onScheme);
    this.onFonts = () => { this.tags.forEach((r) => { r.dirty = true; }); this.draw(); }; // 公式字体下好后尺寸会变
    if (document.fonts) document.fonts.addEventListener('loadingdone', this.onFonts);
    this.bind();
    this.resize();
  }
  resize() {
    const r = this.mini ? { width: this.host.clientWidth, height: this.host.clientHeight } : this.host.getBoundingClientRect(); // 缩略图是画好再整体缩小的，要量缩小以前的尺寸
    if (this.w && !(r.width && r.height)) return; // 上课翻到别的页，暂时拿下来了
    this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
    this.dpr = this.mini || Math.min(window.devicePixelRatio || 1, 2.5);
    this.cv.width = Math.round(this.w * this.dpr); this.cv.height = Math.round(this.h * this.dpr);
    this.gw = Math.ceil(this.w / Q); this.gh = Math.ceil(this.h / Q); this.occ = new Uint8Array(this.gw * this.gh);
    this.tags.forEach((r) => { r.x = null; r.dirty = true; }); if (!this.o.zoom) this.past = null;
    this.fit(); this.o.onResize && this.o.onResize(this); this.drawNow();
  }
  /* soft：只是参数变了、想让画面装得下。正留着影子作对比的时候就不动，不然大小没法比 */
  setView(x0, x1, y0, y1, soft) {
    this.base = { x0, x1, y0, y1 }; if (soft && this.past) return this.draw();
    this.past = null; this.reset();
  }
  reset() { this.view = { ...this.base }; if (this.back) this.back.hidden = true; this.fit(); this.draw(); }
  shift(v) { this.view = v; if (this.back) this.back.hidden = false; this.fit(); this.draw(); this.o.onView && this.o.onView(); } // 手动平移、缩放
  /* 留影：把现在这一帧淡淡地留在底下，再调参数就看得出前后的变化。平移、缩放时跟着走 */
  snap(on) {
    this.past = null;
    if (on) { const cv = document.createElement('canvas'); cv.width = this.cv.width; cv.height = this.cv.height; cv.getContext('2d').drawImage(this.cv, 0, 0); this.past = { cv, ox: this.ox, oy: this.oy, sx: this.sx, sy: this.sy, k: this.dpr }; }
    this.draw();
  }
  fit() {
    const v = this.view; let sx = this.w / (v.x1 - v.x0), sy = this.h / (v.y1 - v.y0);
    if (this.equal) sx = sy = Math.min(sx, sy);
    this.sx = sx; this.sy = sy;
    this.ox = this.w / 2 - ((v.x0 + v.x1) / 2) * sx;
    this.oy = this.h / 2 + ((v.y0 + v.y1) / 2) * sy;
  }
  X(x) { return this.ox + x * this.sx; }
  Y(y) { return this.oy - y * this.sy; }
  wx(px) { return (px - this.ox) / this.sx; }
  wy(py) { return (this.oy - py) / this.sy; }
  get xmin() { return this.wx(0); } get xmax() { return this.wx(this.w); }
  get ymin() { return this.wy(this.h); } get ymax() { return this.wy(0); }
  draw() { if (this._raf) return; this._raf = requestAnimationFrame(() => { this._raf = 0; this.drawNow(); }); }
  drawNow() {
    const c = this.ctx; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.w, this.h); c.lineCap = 'round'; c.lineJoin = 'round';
    if (this.past) { const p = this.past, kx = this.sx / p.sx, ky = this.sy / p.sy; c.save(); c.globalAlpha = .32; c.translate(this.ox - p.ox * kx, this.oy - p.oy * ky); c.scale(kx / p.k, ky / p.k); c.drawImage(p.cv, 0, 0); c.restore(); }
    this.occ.fill(0); this.want.length = 0;
    this.o.draw && this.o.draw(c, this);
    this.layTags();
    if (this.o.under) { c.save(); c.globalCompositeOperation = 'destination-over'; this.o.under(c, this); c.restore(); } // 标注摆好以后再补在最底下的东西（磁场符号）
  }
  clear(x, y, r = 6) { return !this.placed.some((p) => x + r > p.x0 && x - r < p.x1 && y + r > p.y0 && y - r < p.y1); } // 这里没有标注
  destroy() {
    this.ro.disconnect(); this.mq.removeEventListener('change', this.onScheme); cancelAnimationFrame(this._raf);
    if (document.fonts) document.fonts.removeEventListener('loadingdone', this.onFonts);
  }

  /* ---- 登记占地（像素坐标） ---- */
  mark(x0, y0, x1, y1, v = TEXT) {
    const W = this.gw, i0 = Math.max(0, Math.floor(x0 / Q)), i1 = Math.min(W - 1, Math.floor(x1 / Q)), j1 = Math.min(this.gh - 1, Math.floor(y1 / Q));
    for (let j = Math.max(0, Math.floor(y0 / Q)); j <= j1; j++) for (let i = i0; i <= i1; i++) if (this.occ[j * W + i] < v) this.occ[j * W + i] = v;
  }
  markLine(ax, ay, bx, by, v = LINE) {
    const s = clipSeg(ax, ay, bx, by, [0, 0, this.w - .01, this.h - .01]); if (!s) return;
    const n = Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]) / (Q - 1)) || 1;
    for (let k = 0; k <= n; k++) { const i = Math.floor((s[0] + (s[2] - s[0]) * k / n) / Q) + this.gw * Math.floor((s[1] + (s[3] - s[1]) * k / n) / Q); if (this.occ[i] < v) this.occ[i] = v; }
  }
  markPath(pts, v = LINE) { for (let i = 1; i < pts.length; i++) this.markLine(...pts[i - 1], ...pts[i], v); }
  load(x0, y0, x1, y1, peak) { // 这块地方已经被占了多少；peak：只看压到的最重的那一格（有没有压到字）
    const W = this.gw, i0 = Math.max(0, Math.floor(x0 / Q)), i1 = Math.min(W - 1, Math.floor(x1 / Q)), j1 = Math.min(this.gh - 1, Math.floor(y1 / Q)); let n = 0;
    for (let j = Math.max(0, Math.floor(y0 / Q)); j <= j1; j++) for (let i = i0; i <= i1; i++) n = peak ? Math.max(n, this.occ[j * W + i]) : n + this.occ[j * W + i];
    return n;
  }

  /* ---- 标注 ----
     src：文字，公式放在 $…$ 里。贴着谁：at 世界坐标的点 / px 像素坐标的点 / fn 函数曲线（from、to 限定范围）/ path、ppx 折线（世界 / 像素坐标，null 断开）。点和线可以都给：先试点，放不下再沿线找。
     area 多边形（像素坐标）：写在里面，尽量靠中间。fix 'l' | 'c' | 'r'：就放在 px 那里，按左 / 中 / 右对齐，不避让（坐标轴的名字）。
     点：dir 优先放在哪个方向（度，0 向右、90 向上），center 先试着放在正中。
     线：prefer 优先放在全长的哪里（0–1），side 优先在行进方向的左边（1）还是右边（-1）。rings 往外找几圈（默认 2）。
     keep：关掉“图上写出公式和数值”时还留着的字（点的名字）。opt：实在没地方就不写。lead：离点远了就牵一根细线，免得认错。lim [左,上,右,下]：只能写在这个范围里（像素，默认整个画布）。 */
  tag(key, src, o = {}) { if (this.tagsOn || o.keep) this.want.push({ key, src: this.tagsOn ? src : o.keep, o }); }
  layTags() {
    const now = performance.now(), dt = Math.min(60, now - (this._tagT || 0)); this._tagT = now; this.placed.length = 0;
    const live = new Set(), k = Math.min(1, Math.max(.82, this.w / 640)), col = (o) => o.color || this.c.ink;
    for (const t of this.want) {
      let r = this.tags.get(t.key);
      if (!r) { const el = document.createElement('div'); el.className = 'tag'; this.tagBox.append(el); this.tags.set(t.key, r = { el, src: null, slot: null, x: null, ox: 0, oy: 0, dirty: true }); }
      t.r = r; live.add(r);
      if (r.src !== t.src) { r.el.innerHTML = T.texInline(t.src); r.el.classList.toggle('rows', t.src.includes('\n')); r.src = t.src; r.dirty = true; }
      const size = Math.round((t.o.size || 17) * k * 10) / 10;
      if (r.size !== size) { r.el.style.fontSize = size + 'px'; r.size = size; r.dirty = true; }
      if (r.col !== col(t.o)) r.el.style.color = r.col = col(t.o);
      const al = t.o.fix === 'l' ? 'left' : t.o.fix === 'r' ? 'right' : ''; if (r.al !== al) r.el.style.textAlign = r.al = al; // 默认居中，见 app.css
      if (r.off) { r.el.hidden = r.off = false; r.x = null; r.dirty = true; }
    }
    this.tags.forEach((r) => { if (!live.has(r) && !r.off) { r.el.hidden = r.off = true; r.slot = null; } });
    for (const { r } of this.want) if (r.dirty) { r.w = r.el.offsetWidth; r.h = r.el.offsetHeight; r.dirty = false; }
    let moving = false;
    for (const { key, o, r } of this.want) {
      const hw = r.w / 2, hh = r.h / 2, [bl, bt, br, bb] = o.lim || [4, 4, this.w - 4, this.h - 4]; let best = null, bc = Infinity, over = false;
      const q = o.px || (o.at && [this.X(o.at[0]), this.Y(o.at[1])]), pt = q && q[0] > -10 && q[1] > -10 && q[0] < this.w + 10 && q[1] < this.h + 10; // 点不在画面里，就不写它的名字
      const cand = o.fix ? [{ id: 'f', x: o.px[0] + (o.fix === 'l' ? hw : o.fix === 'r' ? -hw : 0), y: o.px[1], cost: -1e4 }] : pt ? this.spots(o, hw, hh) : [];
      if (o.area) cand.push(...this.inside(o.area, hw, hh));
      if (o.fn || o.path || o.ppx) cand.push(...this.along(o, hw, hh, pt || o.area ? 24 : 0));
      for (const p of cand) {
        const out = Math.max(0, bl - p.x + hw) + Math.max(0, p.x + hw - br) + Math.max(0, bt - p.y + hh) + Math.max(0, p.y + hh - bb);
        if (o.opt && this.load(p.x - hw + 3, p.y - hh + 3, p.x + hw - 3, p.y + hh - 3, true) >= TEXT) continue; // 可有可无的字不压别的字和拖动点
        const on = this.load(p.x - hw + 3, p.y - hh + 3, p.x + hw - 3, p.y + hh - 3); // 边上有留白，往里收 3 px
        const cost = p.cost + (out ? 160 + out * 5 : 0) + on * 1.2 + (on > 6 ? (o.lead ? 36 : 24) : 0) - (p.id === r.slot ? 18 : 0); // 压到一点线也难看，所以另加 24
        if (cost < bc) { bc = cost; best = p; over = on > 12; }
      }
      const hide = !best || (o.opt && bc > (r.shy ? 60 : 100));
      if (hide !== !!r.shy) { r.el.style.visibility = hide ? 'hidden' : ''; r.shy = hide; r.x = null; }
      if (hide) continue;
      if (over !== !!r.over) r.el.classList.toggle('over', r.over = over);
      const x = T.clamp(best.x, bl + hw, Math.max(bl + hw, br - hw)), y = T.clamp(best.y, bt + hh, Math.max(bt + hh, bb - hh));
      if (r.x === null || calm.matches) r.ox = r.oy = 0;
      else if (best.id !== r.slot) { r.ox = r.x - x; r.oy = r.y - y; }
      else { const f = Math.exp(-dt / 55); r.ox *= f; r.oy *= f; }
      if (Math.hypot(r.ox, r.oy) < .6) r.ox = r.oy = 0; else moving = true;
      r.slot = best.id; r.x = x + r.ox; r.y = y + r.oy;
      r.el.style.transform = `translate(${(r.x - hw).toFixed(1)}px,${(r.y - hh).toFixed(1)}px)`;
      if (o.lead && q) {
        const dx = T.clamp(q[0], r.x - hw + 2, r.x + hw - 2) - q[0], dy = T.clamp(q[1], r.y - hh + 4, r.y + hh - 4) - q[1], L = Math.hypot(dx, dy), c = this.ctx;
        if (L > 20) { const a = [q[0] + dx / L * 7, q[1] + dy / L * 7, q[0] + dx * (1 - 2 / L), q[1] + dy * (1 - 2 / L)]; c.save(); c.globalAlpha = .6; c.strokeStyle = col(o); c.lineWidth = 1; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(a[2], a[3]); c.stroke(); c.restore(); this.markLine(...a); }
      }
      this.mark(x - hw - 6, y - hh + 3, x + hw + 6, y + hh - 3, TEXT); // 左右多占一点：并排的两条要隔开，不然会连成一句
      this.placed.push({ key, x0: x - hw, y0: y - hh, x1: x + hw, y1: y + hh, cost: bc });
    }
    if (moving) this.draw();
  }
  spots(o, hw, hh) { // 绕着一个点：十六个方向，两圈
    const [ax, ay] = o.px || [this.X(o.at[0]), this.Y(o.at[1])], out = [], g0 = o.gap ?? 9, pref = (o.dir ?? 45) / 22.5, far = hw < 18 ? 45 : 16; // 点的名字要贴紧
    if (o.center) out.push({ id: 'c', x: ax, y: ay, cost: 0 });
    for (let n = 0; n < 16; n++) {
      const nx = Math.cos(n * Math.PI / 8), ny = -Math.sin(n * Math.PI / 8); const d = Math.abs(((n - pref) % 16 + 24) % 16 - 8);
      for (let ring = 0; ring < (o.rings || 2); ring++) {
        const g = g0 + ring * 22, k = Math.min((hw + g) / Math.max(Math.abs(nx), 1e-6), (hh + g) / Math.max(Math.abs(ny), 1e-6));
        out.push({ id: n + ring * 16, x: ax + nx * k, y: ay + ny * k, cost: d * 5 + ring * far + (o.center ? 30 : 0) });
      }
    }
    return out;
  }
  inside(poly, hw, hh) { // 多边形里面：按格子试，四个角都要在里面；太小放不下就压在正中
    const n = poly.length, cx = poly.reduce((s, p) => s + p[0], 0) / n, cy = poly.reduce((s, p) => s + p[1], 0) / n, out = [{ id: 400, x: cx, y: cy, cost: 45 }];
    const has = (x, y) => { let k = false; for (let i = 0, j = n - 1; i < n; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) k = !k; } return k; };
    for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) {
      const x = cx + i * 22, y = cy + j * 20; if (![[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([a, b]) => has(x + a * hw, y + b * hh))) continue;
      out.push({ id: 401 + (i + 7) * 15 + j + 7, x, y, cost: Math.hypot(i * 22, j * 20) * .18 });
    }
    return out;
  }
  along(o, hw, hh, extra = 0) { // 沿着一条线：可见部分按长度等分，每处试两侧
    let pts = o.ppx;
    if (!pts && o.path) pts = o.path.map((p) => p && [this.X(p[0]), this.Y(p[1])]);
    if (!pts) {
      const a = Math.max(this.xmin, o.from ?? -Infinity), b = Math.min(this.xmax, o.to ?? Infinity), n = Math.max(2, Math.ceil((b - a) * this.sx / 5)); pts = []; if (b <= a) return pts;
      for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n, y = o.fn(x), py = this.Y(y), q = pts.at(-1); if (!isFinite(y)) { pts.push(null); continue; } if (q && Math.abs(q[1] - py) > this.h) pts.push(null); pts.push([this.X(x), py]); }
    }
    const box = o.box || [0, 0, this.w, this.h], vis = [], gap = o.gap ?? 6, out = [], tops = []; let tot = 0, up = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i]; if (!a || !b) { up = 0; continue; }
      const s = clipSeg(a[0], a[1], b[0], b[1], box); if (!s) { up = 0; continue; }
      const L = Math.hypot(s[2] - s[0], s[3] - s[1]), d = Math.sign(Math.round((b[1] - a[1]) * 1e4)); if (L < .01) continue;
      if (d && up && d !== up) tops.push([a[0], a[1], tot, up]); if (d) up = d; // 波峰、波谷外侧最好放字
      vis.push([s, L]); tot += L;
    }
    const N = T.clamp(Math.round(tot / 40), 16, 60);
    tops.forEach(([x, y, d, dirn], i) => out.push({ id: 300 + i, x, y: y + dirn * (hh + gap), cost: extra + Math.abs(d / tot - (o.prefer ?? .8)) * 60 }));
    for (let n = 0, k = 0, acc = 0; vis.length && n < N; n++) {
      const q = (n + .5) / N, d = q * tot; while (k < vis.length - 1 && acc + vis[k][1] < d) acc += vis[k++][1];
      const [s, L] = vis[k], f = (d - acc) / L, ux = (s[2] - s[0]) / L, uy = (s[3] - s[1]) / L;
      for (const side of [1, -1]) for (let ring = 0; ring < (o.rings || 2); ring++) { // 贴着线放不下，就离远一点
        const nx = uy * side, ny = -ux * side, r = Math.abs(nx) * hw + Math.abs(ny) * hh + gap + ring * 22;
        out.push({ id: 100 + n * 2 + (side > 0 ? 0 : 1) + ring * 600, x: s[0] + (s[2] - s[0]) * f + nx * r, y: s[1] + (s[3] - s[1]) * f + ny * r, cost: extra + ring * 20 + Math.abs(q - (o.prefer ?? .8)) * 60 + (o.side && o.side !== side ? 22 : 0) }); // 22 比“留在原处”的 18 大，挪过去以后还会回来
      }
    }
    if (tot && tot < hw * 2.4) { // 线比字还短：再绕着它的中点找
      const [s] = vis[vis.length >> 1]; for (const p of this.spots({ px: [(s[0] + s[2]) / 2, (s[1] + s[3]) / 2], gap: gap + 4, dir: o.dir, rings: o.rings }, hw, hh)) out.push({ ...p, id: 200 + p.id, cost: p.cost + extra + 10 });
    }
    return out;
  }

  /* ---- 指针：先找手柄，没有就平移；双指缩放 ---- */
  bind() {
    const cv = this.cv;
    const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.addEventListener('pointerdown', (e) => {
      const p = pos(e); this.ptrs.set(e.pointerId, p);
      try { cv.setPointerCapture(e.pointerId); } catch {}
      if (this.ptrs.size === 2 && this.o.zoom) { this.grab = { pinch: true, v: { ...this.view }, ...this.pinchInfo() }; return; }
      const hs = this.o.hit ? this.o.hit(p.x, p.y, e.pointerType === 'touch' ? 26 : 14) : null;
      if (hs) { this.grab = { handle: hs }; this.o.onGrab && this.o.onGrab(hs); }
      else if (this.o.pan) this.grab = { pan: true, p0: p, v: { ...this.view } };
      else if (this.o.tap) { this.grab = null; this.o.tap(this.wx(p.x), this.wy(p.y), p); }
      e.preventDefault();
    });
    cv.addEventListener('pointermove', (e) => {
      if (!this.ptrs.has(e.pointerId)) { if (this.o.hover) { const p = pos(e); this.o.hover(p.x, p.y); } return; }
      const p = pos(e); this.ptrs.set(e.pointerId, p);
      const g = this.grab; if (!g) return;
      if (g.pinch && this.ptrs.size >= 2) {
        const now = this.pinchInfo(); const k = g.d / Math.max(10, now.d);
        const cx = g.v.x0 + (g.cx / this.w) * (g.v.x1 - g.v.x0), cy = g.v.y1 - (g.cy / this.h) * (g.v.y1 - g.v.y0);
        const dx = ((now.cx - g.cx) / this.sx), dy = ((now.cy - g.cy) / this.sy);
        this.shift({ x0: cx + (g.v.x0 - cx) * k - dx, x1: cx + (g.v.x1 - cx) * k - dx, y0: cy + (g.v.y0 - cy) * k + dy, y1: cy + (g.v.y1 - cy) * k + dy });
      } else if (g.handle) { this.o.move && this.o.move(g.handle, this.wx(p.x), this.wy(p.y), p); this.draw(); }
      else if (g.pan) {
        const dx = (p.x - g.p0.x) / this.sx, dy = (p.y - g.p0.y) / this.sy; if (!g.far && Math.hypot(p.x - g.p0.x, p.y - g.p0.y) < 4) return; g.far = true; // 只是点了一下，不算平移
        this.shift({ x0: g.v.x0 - dx, x1: g.v.x1 - dx, y0: g.v.y0 + dy, y1: g.v.y1 + dy });
      }
    });
    const up = (e) => {
      this.ptrs.delete(e.pointerId);
      if (this.grab && this.grab.handle && this.o.release) this.o.release(this.grab.handle);
      if (this.ptrs.size < 2 && this.grab && this.grab.pinch) this.grab = null;
      if (!this.ptrs.size) this.grab = null;
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', (e) => {
      if (!this.o.zoom) return; e.preventDefault();
      const p = pos(e); const k = Math.exp(e.deltaY * 0.0015);
      const cx = this.wx(p.x), cy = this.wy(p.y), v = this.view;
      this.shift({ x0: cx + (v.x0 - cx) * k, x1: cx + (v.x1 - cx) * k, y0: cy + (v.y0 - cy) * k, y1: cy + (v.y1 - cy) * k });
    }, { passive: false });
  }
  pinchInfo() {
    const [a, b] = [...this.ptrs.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
  }

  /* ---- 坐标纸与坐标轴 ---- */
  grid(o = {}) {
    const c = this.ctx, step = o.step || P.niceStep(this.sx, 56);
    c.save(); c.lineWidth = 1; c.strokeStyle = this.c.grid;
    c.beginPath();
    const xs = o.xpi ? Math.PI / 2 : step;
    for (let x = Math.ceil(this.xmin / xs) * xs; x <= this.xmax; x += xs) { const px = Math.round(this.X(x)) + .5; c.moveTo(px, 0); c.lineTo(px, this.h); }
    const ys = o.ystep || P.niceStep(this.sy, 56);
    for (let y = Math.ceil(this.ymin / ys) * ys; y <= this.ymax; y += ys) { const py = Math.round(this.Y(y)) + .5; c.moveTo(0, py); c.lineTo(this.w, py); }
    c.stroke(); c.restore();
  }
  axes(o = {}) {
    const c = this.ctx; c.save();
    const ax = T.clamp(this.Y(0), 0, this.h), ay = T.clamp(this.X(0), 0, this.w);
    this.markLine(0, ax, this.w, ax, SOFT); this.markLine(ay, 0, ay, this.h, SOFT); this.mark(this.w - 20, ax + 6, this.w, ax + 24); this.mark(ay + 8, 4, ay + 22, 22);
    c.strokeStyle = this.c.ink2; c.fillStyle = this.c.ink2; c.lineWidth = 1.3;
    c.beginPath(); c.moveTo(0, ax); c.lineTo(this.w, ax); c.moveTo(ay, this.h); c.lineTo(ay, 0); c.stroke();
    // 箭头
    c.beginPath(); c.moveTo(this.w - 1, ax); c.lineTo(this.w - 11, ax - 5); c.lineTo(this.w - 11, ax + 5); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(ay, 1); c.lineTo(ay - 5, 11); c.lineTo(ay + 5, 11); c.closePath(); c.fill();
    c.font = `italic 15px ${this.c.serif}`; c.textBaseline = 'top';
    c.fillText(o.xl || 'x', this.w - 18, ax + 8); c.fillText(o.yl || 'y', ay + 9, 6);
    if (o.ticks !== false) {
      c.font = `13px ${this.c.sans}`; c.fillStyle = this.c.ink3;
      const xs = o.xpi ? Math.PI / 2 : (o.step || P.niceStep(this.sx, 56));
      c.textAlign = 'center'; c.textBaseline = 'top';
      for (let x = Math.ceil(this.xmin / xs) * xs; x <= this.xmax; x += xs) {
        if (Math.abs(x) < xs / 2) continue;
        const px = this.X(x); c.fillRect(px - .5, ax - 3, 1, 6);
        c.fillText(o.xpi ? piLabel(Math.round(x / (Math.PI / 2))) : P.fmt(x, 4), px, ax + 6); this.mark(px - 9, ax + 6, px + 9, ax + 19, LINE);
      }
      const ys = o.ystep || P.niceStep(this.sy, 56);
      c.textAlign = 'right'; c.textBaseline = 'middle';
      for (let y = Math.ceil(this.ymin / ys) * ys; y <= this.ymax; y += ys) {
        if (Math.abs(y) < ys / 2) continue;
        const py = this.Y(y); c.fillRect(ay - 3, py - .5, 6, 1);
        c.fillText(P.fmt(y, 4), ay - 7, py); this.mark(ay - 24, py - 6, ay - 7, py + 6, LINE);
      }
      c.textAlign = 'right'; c.textBaseline = 'top'; c.fillText('O', ay - 5, ax + 4); this.mark(ay - 17, ax + 4, ay - 5, ax + 18);
    }
    c.restore();
  }
  /* ---- 图元（世界坐标） ---- */
  style(o) { const c = this.ctx; c.strokeStyle = o.color || this.c.ink; c.fillStyle = o.fill || o.color || this.c.ink; c.lineWidth = o.width || 2; c.setLineDash(o.dash || []); c.globalAlpha = o.alpha ?? 1; }
  seg(x1, y1, x2, y2, o = {}) { const c = this.ctx; c.save(); this.style(o); c.beginPath(); c.moveTo(this.X(x1), this.Y(y1)); c.lineTo(this.X(x2), this.Y(y2)); c.stroke(); c.restore(); this.markLine(this.X(x1), this.Y(y1), this.X(x2), this.Y(y2), o.dash ? LINE - 1 : LINE); }
  path(pts, o = {}) {
    if (pts.length < 2) return; const c = this.ctx; c.save(); this.style(o); c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(this.X(x), this.Y(y)) : c.moveTo(this.X(x), this.Y(y))));
    if (o.close) c.closePath();
    if (o.fillArea) { c.globalAlpha = o.fillAlpha ?? .15; c.fill(); c.globalAlpha = o.alpha ?? 1; }
    if (o.stroke !== false) c.stroke(); c.restore();
    if (o.stroke !== false) for (let i = 1; i < pts.length; i++) this.markLine(this.X(pts[i - 1][0]), this.Y(pts[i - 1][1]), this.X(pts[i][0]), this.Y(pts[i][1]), o.dash || o.alpha < .7 ? LINE - 1 : LINE);
  }
  arrow(x1, y1, x2, y2, o = {}) { P.arrowPx(this.ctx, this.X(x1), this.Y(y1), this.X(x2), this.Y(y2), { color: o.color || this.c.ink, width: o.width || 2, head: o.head || 11, dash: o.dash }); }
  dot(x, y, o = {}) {
    const c = this.ctx; c.save(); c.beginPath(); c.arc(this.X(x), this.Y(y), o.r || 5, 0, 7);
    c.fillStyle = o.hollow ? this.c.bg : (o.color || this.c.ink); c.fill();
    if (o.hollow || o.ring) { c.lineWidth = 2; c.strokeStyle = o.color || this.c.ink; c.stroke(); }
    c.restore(); const r = o.r || 5; this.mark(this.X(x) - r, this.Y(y) - r, this.X(x) + r, this.Y(y) + r, GRIP);
  }
  handle(x, y, color) { // 可拖动的点：外圈提示
    const c = this.ctx; c.save(); c.beginPath(); c.arc(this.X(x), this.Y(y), 13, 0, 7); c.fillStyle = color || this.c.red; c.globalAlpha = .14; c.fill();
    c.globalAlpha = 1; c.beginPath(); c.arc(this.X(x), this.Y(y), 6, 0, 7); c.fill(); c.lineWidth = 2; c.strokeStyle = this.c.bg; c.stroke(); c.restore();
    this.mark(this.X(x) - 7, this.Y(y) - 7, this.X(x) + 7, this.Y(y) + 7, GRIP); this.ping(this.X(x), this.Y(y), color);
  }
  ping(px, py, color) { // 刚打开时能拖的地方闪两下，看得出可以拖（像素坐标）
    const t = (performance.now() - this.t0) / 900, q = t % 1; if (t > 2 || this.mini || calm.matches) return;
    const c = this.ctx; c.save(); c.globalAlpha = .6 * (1 - q); c.strokeStyle = color || this.c.red; c.lineWidth = 2; c.beginPath(); c.arc(px, py, 9 + 20 * q, 0, 7); c.stroke(); c.restore(); this.draw();
  }
  text(s, x, y, o = {}) { P.textPx(this.ctx, s, this.X(x) + (o.dx || 0), this.Y(y) + (o.dy || 0), { ...o, c: this.c }); }
  circle(cx, cy, r, o = {}) { const c = this.ctx; c.save(); this.style(o); c.beginPath(); c.ellipse(this.X(cx), this.Y(cy), Math.abs(r * this.sx), Math.abs(r * this.sy), 0, 0, 7); if (o.fillArea) { c.globalAlpha = o.fillAlpha ?? .12; c.fill(); c.globalAlpha = 1; } c.stroke(); c.restore();
    for (let i = 0; i < 48; i++) { const a = i * Math.PI / 24, b = a + Math.PI / 24; this.markLine(this.X(cx + r * Math.cos(a)), this.Y(cy + r * Math.sin(a)), this.X(cx + r * Math.cos(b)), this.Y(cy + r * Math.sin(b))); }
  }
  /* y=f(x)：逐像素取样，遇到间断（渐近线）断开 */
  fn(f, o = {}) {
    const c = this.ctx; c.save(); this.style(o); c.beginPath();
    const a = Math.max(this.xmin, o.from ?? -Infinity), b = Math.min(this.xmax, o.to ?? Infinity);
    const n = Math.ceil((this.X(b) - this.X(a)) / 1.5);
    const jump = (lo, hi) => { // 这两点之间是不是跳了一下（取整函数）：对半分下去，落差一直不变小
      let u = f(lo), v = f(hi); const d = Math.abs(v - u);
      for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2, y = f(m); if (!isFinite(y)) return true; if (Math.abs(y - u) > Math.abs(v - y)) { hi = m; v = y; } else { lo = m; u = y; } if (Math.abs(v - u) < d * .6) return false; }
      return true;
    };
    let pen = false, py0 = 0, mx = 0, my = 0;
    for (let i = 0; i <= n; i++) {
      const x = a + (b - a) * i / n; const y = f(x);
      if (!isFinite(y)) { pen = false; continue; }
      const px = this.X(x), py = this.Y(y);
      if (pen && (Math.abs(py - py0) > this.h * 1.5 || (Math.abs(py - py0) > 4 && jump(a + (b - a) * (i - 1) / n, x)))) pen = false;
      if (py < -this.h * 4 || py > this.h * 5) { pen = false; py0 = py; continue; }
      if (pen) { c.lineTo(px, py); if (Math.abs(px - mx) + Math.abs(py - my) > 4) { this.markLine(mx, my, px, py, o.dash || o.alpha < .7 ? LINE - 1 : LINE); mx = px; my = py; } } else { c.moveTo(px, py); mx = px; my = py; }
      pen = true; py0 = py;
    }
    c.stroke(); c.restore();
  }
}
P.Stage = Stage;

/* ---------- 像素坐标图元 ---------- */
P.arrowPx = (c, x1, y1, x2, y2, o = {}) => {
  const L = Math.hypot(x2 - x1, y2 - y1); if (L < 1) return;
  const ux = (x2 - x1) / L, uy = (y2 - y1) / L, hd = Math.min(o.head || 11, L * .6);
  c.save(); c.strokeStyle = c.fillStyle = o.color || '#000'; c.lineWidth = o.width || 2; c.setLineDash(o.dash || []);
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2 - ux * hd * .7, y2 - uy * hd * .7); c.stroke();
  c.setLineDash([]); c.beginPath(); c.moveTo(x2, y2);
  c.lineTo(x2 - ux * hd - uy * hd * .42, y2 - uy * hd + ux * hd * .42);
  c.lineTo(x2 - ux * hd + uy * hd * .42, y2 - uy * hd - ux * hd * .42); c.closePath(); c.fill(); c.restore();
  const s = c._st; if (s) { const m = c.getTransform(), at = (x, y) => [(m.a * x + m.c * y + m.e) / s.dpr, (m.b * x + m.d * y + m.f) / s.dpr]; s.markLine(...at(x1, y1), ...at(x2, y2), LINE + 1); }
};
/* 尺寸线：两头箭头加短竖线 */
P.dimPx = (c, x1, y1, x2, y2, o = {}) => {
  const L = Math.hypot(x2 - x1, y2 - y1); if (L < 2) return;
  const nx = -(y2 - y1) / L * 5, ny = (x2 - x1) / L * 5, mx = (x1 + x2) / 2, my = (y1 + y2) / 2, st = { width: 1.4, head: 8, ...o };
  P.arrowPx(c, mx, my, x1, y1, st); P.arrowPx(c, mx, my, x2, y2, st);
  c.save(); c.strokeStyle = o.color || '#000'; c.lineWidth = 1.2; c.beginPath(); for (const [x, y] of [[x1, y1], [x2, y2]]) { c.moveTo(x - nx, y - ny); c.lineTo(x + nx, y + ny); } c.stroke(); c.restore();
};
/* 直角记号：顶点 (x, y)，沿 a、b 两个方向（像素坐标，不必是单位长） */
P.rightPx = (c, x, y, [ax, ay], [bx, by], o = {}) => {
  const k = o.r || 11, A = Math.hypot(ax, ay) || 1, B = Math.hypot(bx, by) || 1, a = [ax / A * k, ay / A * k], b = [bx / B * k, by / B * k];
  c.save(); c.strokeStyle = o.color || '#000'; c.lineWidth = o.width || 1.4; c.beginPath(); c.moveTo(x + a[0], y + a[1]); c.lineTo(x + a[0] + b[0], y + a[1] + b[1]); c.lineTo(x + b[0], y + b[1]); c.stroke(); c.restore();
};
P.textPx = (c, s, x, y, o = {}) => {
  const k = o.c || P.cssColors();
  c.save();
  c.font = `${o.italic ? 'italic ' : ''}${o.bold ? '650 ' : ''}${o.size || 15}px ${o.serif ? k.serif : k.sans}`;
  c.textAlign = o.align || 'left'; c.textBaseline = o.base || 'middle';
  if (o.bg) {
    const m = c.measureText(s); const w = m.width + 10, h = (o.size || 15) + 8;
    const bx = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w + 5 : x - 5;
    c.fillStyle = o.bg === true ? k.bg : o.bg; c.globalAlpha = .88; c.fillRect(bx, y - h / 2, w, h); c.globalAlpha = 1;
  }
  c.fillStyle = o.color || k.ink; c.fillText(s, x, y);
  if (c._st) { const w = c.measureText(s).width, x0 = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x, h = (o.size || 15) * .6; c._st.mark(x0, y - h, x0 + w, y + h); }
  c.restore();
};
P.rrect = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
P.anglePx = (c, cx, cy, r, a0, a1, o = {}) => { c.save(); c.strokeStyle = o.color; c.lineWidth = o.width || 1.6; c.beginPath(); c.arc(cx, cy, r, a0, a1, o.ccw); c.stroke(); c.restore(); };

/* ---------- 控件 ---------- */
const mk = (parent, html, cls) => { const d = document.createElement('div'); if (cls) d.className = cls; d.innerHTML = html; parent.append(d); return d; };
P.h = (parent, text) => { const h = document.createElement('h4'); h.textContent = text; parent.append(h); return h; };
const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v)), m = v / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; };
/* 滑块两头有 −、＋：点一下走一小格（nudge，默认是 step 或全程的约 1/50），按住不放就一直走。手指拖滑块很难停在想要的数上 */
P.slider = (parent, o) => {
  const id = 'sl-' + T.uid();
  const d = mk(parent, `<div class="lab"><label for="${id}"></label><b></b></div><div class="rg"><button type="button" class="nb" data-s="-1" tabindex="-1" aria-label="减小">−</button><input id="${id}" type="range"><button type="button" class="nb" data-s="1" tabindex="-1" aria-label="增大">＋</button></div>`, 'sl');
  d.querySelector('label').textContent = o.label;
  const inp = d.querySelector('input'), out = d.querySelector('b');
  Object.assign(inp, { min: o.min, max: o.max, step: o.step || 'any' }); inp.value = o.value;
  let cur = +o.value;
  const show = () => { out.textContent = o.fmt ? o.fmt(cur) : P.fmt(cur) + (o.unit || ''); };
  const read = () => { cur = +inp.value; show(); o.onInput && o.onInput(cur); };
  inp.addEventListener('input', read);
  const step = (s) => {
    const h = o.nudge || (o.step > 0 ? +o.step : nice((inp.max - inp.min) / 50)), v = +(Math.round((cur + s * h) / h) * h).toFixed(10);
    const was = inp.value; inp.value = v; if (inp.value !== was) read();
  };
  let hold = 0, rep = 0, held = false;
  const quit = () => { clearTimeout(hold); clearInterval(rep); hold = rep = 0; };
  d.querySelectorAll('.nb').forEach((b) => {
    const s = +b.dataset.s;
    b.addEventListener('click', () => { if (held) held = false; else step(s); });
    b.addEventListener('pointerdown', () => { quit(); held = false; hold = setTimeout(() => { held = true; step(s); rep = setInterval(() => (b.isConnected ? step(s) : quit()), 70); }, 380); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, quit);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });
  show();
  return { el: d, get: () => cur, set: (v, fire) => { cur = +v; inp.value = v; show(); if (fire && o.onInput) o.onInput(cur); } };
};
P.seg = (parent, o) => {
  const d = mk(parent, (o.label ? `<div class="lab small muted">${T.esc(o.label)}</div>` : '') + '<div class="seg"></div>', 'sl');
  const seg = d.querySelector('.seg'); let val = o.value;
  const btns = o.options.map(([v, lab]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = lab; b.onclick = () => set(v, true); seg.append(b); return [v, b]; });
  const set = (v, fire) => { val = v; btns.forEach(([bv, b]) => b.classList.toggle('on', bv === v)); if (fire && o.onChange) o.onChange(v); };
  set(val);
  return { el: d, get: () => val, set };
};
P.check = (parent, o) => {
  const d = mk(parent, '<label class="check"><input type="checkbox"><span></span></label>');
  const inp = d.querySelector('input'); inp.checked = !!o.value; d.querySelector('span').textContent = o.label;
  inp.onchange = () => o.onChange && o.onChange(inp.checked);
  return { el: d, get: () => inp.checked, set: (v) => { inp.checked = v; } };
};
P.btns = (parent, list) => {
  const d = mk(parent, '', 'btns');
  const out = list.map(([label, fn, cls]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm ' + (cls || ''); b.innerHTML = label; b.onclick = fn; d.append(b); return b; });
  return { el: d, btns: out };
};
P.readout = (parent) => {
  const d = mk(parent, '', 'readout');
  return { el: d, set: (rows) => { d.innerHTML = rows.map(([k, v]) => `<div class="r"><span>${k}</span><b>${v}</b></div>`).join(''); } };
};
P.formula = (parent) => { const d = mk(parent, '', 'formula'); let last = ''; return { el: d, set: (tex) => { if (tex !== last) { last = tex; d.innerHTML = T.math(tex, true); } } }; };
P.note = (parent, html, box) => mk(parent, html, 'note' + (box ? ' box' : ''));
/* 播放类的按钮和时间滑块放在图下面的那一条上（演示页给的 ctrl._play）；没有这一条就还放在控件栏里 */
P.bar = (ctrl) => ctrl._play || ctrl;
/* 播放 / 暂停按钮：动画自己走完停下时，字也跟着变回来。before：每次开始前先做的事（例如走完了从头来） */
P.toggle = (parent, loop, label, o = {}) => {
  const b = P.btns(parent, [[`▶ ${label}`, () => { if (loop.running) loop.stop(); else { if (o.before) o.before(); loop.start(); } }, 'pri']]).btns[0];
  loop.on = (run) => { b.innerHTML = run ? '❚❚ 暂停' : `▶ ${label}`; }; return b;
};

/* 动画循环：dt 以秒计，切到后台自动停。缩略图里一律不动；演示页翻走时由 runDemo 记下的名单统一停住、回来再接着走 */
P.loop = (fn) => {
  let raf = 0, last = 0;
  const L = {
    running: false, quiet: !!(crew && crew.quiet),
    start() { if (L.running || L.quiet) return; L.running = true; last = performance.now(); raf = requestAnimationFrame(tick); if (L.on) L.on(true); },
    stop() { const was = L.running; L.running = false; cancelAnimationFrame(raf); if (was && L.on) L.on(false); },
    toggle() { L.running ? L.stop() : L.start(); return L.running; },
  };
  const tick = (now) => { if (!L.running) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; if (fn(dt) === false) { L.stop(); return; } raf = requestAnimationFrame(tick); };
  if (crew) crew.loops.push(L);
  return L;
};
})();
