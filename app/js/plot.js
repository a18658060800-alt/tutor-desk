/* 数理家教台 · 演示用画布工具：坐标系、平移缩放、拖动手柄、控件 */
(() => {
'use strict';
const P = T.P = {};
T.DEMOS = [];
T.demo = (def) => T.DEMOS.push(def);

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
const piLabel = (k) => { // k 个 π/2
  if (k === 0) return '0';
  const n = k % 2 === 0 ? k / 2 : k; const den = k % 2 === 0 ? '' : '/2';
  const sign = n < 0 ? '−' : ''; const a = Math.abs(n);
  return `${sign}${a === 1 ? '' : a}π${den}`;
};

/* ---------- 画布 ---------- */
class Stage {
  constructor(host, o = {}) {
    this.host = host; this.o = o;
    this.cv = document.createElement('canvas'); this.cv.className = 'plot';
    host.append(this.cv);
    this.ctx = this.cv.getContext('2d');
    this.equal = o.equal !== false;
    this.view = { x0: -10, x1: 10, y0: -7, y1: 7 }; this.base = { ...this.view };
    this.c = P.cssColors();
    this.ptrs = new Map(); this.grab = null;
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this.mq = matchMedia('(prefers-color-scheme: dark)');
    this.onScheme = () => { this.c = P.cssColors(); this.draw(); };
    this.mq.addEventListener('change', this.onScheme);
    this.bind();
    this.resize();
  }
  resize() {
    const r = this.host.getBoundingClientRect();
    this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.cv.width = Math.round(this.w * this.dpr); this.cv.height = Math.round(this.h * this.dpr);
    this.fit(); this.o.onResize && this.o.onResize(this); this.drawNow();
  }
  setView(x0, x1, y0, y1) { this.base = { x0, x1, y0, y1 }; this.view = { ...this.base }; this.fit(); this.draw(); }
  reset() { this.view = { ...this.base }; this.fit(); this.draw(); }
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
    this.o.draw && this.o.draw(c, this);
  }
  destroy() { this.ro.disconnect(); this.mq.removeEventListener('change', this.onScheme); cancelAnimationFrame(this._raf); }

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
        this.view = { x0: cx + (g.v.x0 - cx) * k - dx, x1: cx + (g.v.x1 - cx) * k - dx, y0: cy + (g.v.y0 - cy) * k + dy, y1: cy + (g.v.y1 - cy) * k + dy };
        this.fit(); this.draw(); this.o.onView && this.o.onView();
      } else if (g.handle) { this.o.move && this.o.move(g.handle, this.wx(p.x), this.wy(p.y), p); this.draw(); }
      else if (g.pan) {
        const dx = (p.x - g.p0.x) / this.sx, dy = (p.y - g.p0.y) / this.sy;
        this.view = { x0: g.v.x0 - dx, x1: g.v.x1 - dx, y0: g.v.y0 + dy, y1: g.v.y1 + dy };
        this.fit(); this.draw(); this.o.onView && this.o.onView();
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
      this.view = { x0: cx + (v.x0 - cx) * k, x1: cx + (v.x1 - cx) * k, y0: cy + (v.y0 - cy) * k, y1: cy + (v.y1 - cy) * k };
      this.fit(); this.draw(); this.o.onView && this.o.onView();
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
        c.fillText(o.xpi ? piLabel(Math.round(x / (Math.PI / 2))) : P.fmt(x, 4), px, ax + 6);
      }
      const ys = o.ystep || P.niceStep(this.sy, 56);
      c.textAlign = 'right'; c.textBaseline = 'middle';
      for (let y = Math.ceil(this.ymin / ys) * ys; y <= this.ymax; y += ys) {
        if (Math.abs(y) < ys / 2) continue;
        const py = this.Y(y); c.fillRect(ay - 3, py - .5, 6, 1);
        c.fillText(P.fmt(y, 4), ay - 7, py);
      }
      c.textAlign = 'right'; c.textBaseline = 'top'; c.fillText('O', ay - 5, ax + 4);
    }
    c.restore();
  }
  /* ---- 图元（世界坐标） ---- */
  style(o) { const c = this.ctx; c.strokeStyle = o.color || this.c.ink; c.fillStyle = o.fill || o.color || this.c.ink; c.lineWidth = o.width || 2; c.setLineDash(o.dash || []); c.globalAlpha = o.alpha ?? 1; }
  seg(x1, y1, x2, y2, o = {}) { const c = this.ctx; c.save(); this.style(o); c.beginPath(); c.moveTo(this.X(x1), this.Y(y1)); c.lineTo(this.X(x2), this.Y(y2)); c.stroke(); c.restore(); }
  path(pts, o = {}) {
    if (pts.length < 2) return; const c = this.ctx; c.save(); this.style(o); c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(this.X(x), this.Y(y)) : c.moveTo(this.X(x), this.Y(y))));
    if (o.close) c.closePath();
    if (o.fillArea) { c.globalAlpha = o.fillAlpha ?? .15; c.fill(); c.globalAlpha = o.alpha ?? 1; }
    if (o.stroke !== false) c.stroke(); c.restore();
  }
  arrow(x1, y1, x2, y2, o = {}) { P.arrowPx(this.ctx, this.X(x1), this.Y(y1), this.X(x2), this.Y(y2), { color: o.color || this.c.ink, width: o.width || 2, head: o.head || 11, dash: o.dash }); }
  dot(x, y, o = {}) {
    const c = this.ctx; c.save(); c.beginPath(); c.arc(this.X(x), this.Y(y), o.r || 5, 0, 7);
    c.fillStyle = o.hollow ? this.c.bg : (o.color || this.c.ink); c.fill();
    if (o.hollow || o.ring) { c.lineWidth = 2; c.strokeStyle = o.color || this.c.ink; c.stroke(); }
    c.restore();
  }
  handle(x, y, color) { // 可拖动的点：外圈提示
    const c = this.ctx; c.save(); c.beginPath(); c.arc(this.X(x), this.Y(y), 13, 0, 7); c.fillStyle = color || this.c.red; c.globalAlpha = .14; c.fill();
    c.globalAlpha = 1; c.beginPath(); c.arc(this.X(x), this.Y(y), 6, 0, 7); c.fill(); c.lineWidth = 2; c.strokeStyle = this.c.bg; c.stroke(); c.restore();
  }
  text(s, x, y, o = {}) { P.textPx(this.ctx, s, this.X(x) + (o.dx || 0), this.Y(y) + (o.dy || 0), { ...o, c: this.c }); }
  circle(cx, cy, r, o = {}) { const c = this.ctx; c.save(); this.style(o); c.beginPath(); c.ellipse(this.X(cx), this.Y(cy), Math.abs(r * this.sx), Math.abs(r * this.sy), 0, 0, 7); if (o.fillArea) { c.globalAlpha = o.fillAlpha ?? .12; c.fill(); c.globalAlpha = 1; } c.stroke(); c.restore(); }
  /* y=f(x)：逐像素取样，遇到间断（渐近线）断开 */
  fn(f, o = {}) {
    const c = this.ctx; c.save(); this.style(o); c.beginPath();
    const a = Math.max(this.xmin, o.from ?? -Infinity), b = Math.min(this.xmax, o.to ?? Infinity);
    const n = Math.ceil((this.X(b) - this.X(a)) / 1.5);
    let pen = false, py0 = 0;
    for (let i = 0; i <= n; i++) {
      const x = a + (b - a) * i / n; const y = f(x);
      if (!isFinite(y)) { pen = false; continue; }
      const px = this.X(x), py = this.Y(y);
      if (pen && Math.abs(py - py0) > this.h * 1.5) pen = false;
      if (py < -this.h * 4 || py > this.h * 5) { pen = false; py0 = py; continue; }
      pen ? c.lineTo(px, py) : c.moveTo(px, py); pen = true; py0 = py;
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
  c.fillStyle = o.color || k.ink; c.fillText(s, x, y); c.restore();
};
P.rrect = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
P.anglePx = (c, cx, cy, r, a0, a1, o = {}) => { c.save(); c.strokeStyle = o.color; c.lineWidth = o.width || 1.6; c.beginPath(); c.arc(cx, cy, r, a0, a1, o.ccw); c.stroke(); c.restore(); };

/* ---------- 控件 ---------- */
const mk = (parent, html, cls) => { const d = document.createElement('div'); if (cls) d.className = cls; d.innerHTML = html; parent.append(d); return d; };
P.h = (parent, text) => { const h = document.createElement('h4'); h.textContent = text; parent.append(h); return h; };
P.slider = (parent, o) => {
  const id = 'sl-' + T.uid();
  const d = mk(parent, `<div class="lab"><label for="${id}"></label><b></b></div><input id="${id}" type="range">`, 'sl');
  d.querySelector('label').textContent = o.label;
  const inp = d.querySelector('input'), out = d.querySelector('b');
  Object.assign(inp, { min: o.min, max: o.max, step: o.step || 'any' }); inp.value = o.value;
  let cur = +o.value;
  const show = () => { out.textContent = o.fmt ? o.fmt(cur) : P.fmt(cur) + (o.unit || ''); };
  inp.addEventListener('input', () => { cur = +inp.value; show(); o.onInput && o.onInput(cur); });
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

/* 动画循环：dt 以秒计，切到后台自动停 */
P.loop = (fn) => {
  let raf = 0, last = 0;
  const L = {
    running: false,
    start() { if (L.running) return; L.running = true; last = performance.now(); raf = requestAnimationFrame(tick); },
    stop() { L.running = false; cancelAnimationFrame(raf); },
    toggle() { L.running ? L.stop() : L.start(); return L.running; },
  };
  const tick = (now) => { if (!L.running) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; if (fn(dt) === false) { L.stop(); return; } raf = requestAnimationFrame(tick); };
  return L;
};
})();
