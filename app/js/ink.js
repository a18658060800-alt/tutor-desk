/* 数理家教台 · 批注层（Apple Pencil 优先）
   笔写字、手指照常操作下面的演示/滚动页面；电脑上可打开“鼠标画”。笔迹存成数据，翻页可保留、可撤销。 */
(() => {
'use strict';
const SIZES = [2, 3.4, 6];
const PAL = ['ink', 'red', 'blue', 'teal'];

T.Ink = class Ink {
  constructor(host, o = {}) {
    this.host = host; this.o = o;
    host.classList.add('ink-host');
    this.cv = document.createElement('canvas'); this.cv.className = 'ink';
    host.append(this.cv);
    this.ctx = this.cv.getContext('2d');
    this.strokes = []; this.undos = []; this.redos = [];
    this.tool = 'pen'; this.color = o.color ?? 1; this.size = 1;
    this.mouse = !!o.mouse; this.finger = !!o.board; this.penSeen = false;
    this.enabled = true; this.pid = null; this.cur = null; this.subs = new Set();
    this.c = T.P.cssColors();
    this.onDown = this.onDown.bind(this); this.onMove = this.onMove.bind(this); this.onUp = this.onUp.bind(this); this.onTouch = this.onTouch.bind(this);
    host.addEventListener('pointerdown', this.onDown, true);
    host.addEventListener('pointermove', this.onMove, true);
    host.addEventListener('pointerup', this.onUp, true);
    host.addEventListener('pointercancel', this.onUp, true);
    host.addEventListener('touchstart', this.onTouch, { capture: true, passive: false });
    host.addEventListener('touchmove', this.onTouch, { capture: true, passive: false });
    this.onScroll = () => this.redraw();
    this.scrollEl = null; this.setScrollEl(o.scrollEl);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this.mq = matchMedia('(prefers-color-scheme: dark)'); this.onScheme = () => { this.c = T.P.cssColors(); this.redraw(); };
    this.mq.addEventListener('change', this.onScheme);
    this.resize();
  }
  destroy() {
    const h = this.host;
    h.removeEventListener('pointerdown', this.onDown, true); h.removeEventListener('pointermove', this.onMove, true);
    h.removeEventListener('pointerup', this.onUp, true); h.removeEventListener('pointercancel', this.onUp, true);
    h.removeEventListener('touchstart', this.onTouch, true); h.removeEventListener('touchmove', this.onTouch, true);
    if (this.scrollEl) this.scrollEl.removeEventListener('scroll', this.onScroll);
    this.ro.disconnect(); this.mq.removeEventListener('change', this.onScheme); this.cv.remove();
  }
  /* 笔迹跟着这个元素一起滚动（上课翻页时换成新一页） */
  setScrollEl(el) {
    if (this.scrollEl) this.scrollEl.removeEventListener('scroll', this.onScroll);
    this.scrollEl = el || null;
    if (this.scrollEl) this.scrollEl.addEventListener('scroll', this.onScroll, { passive: true });
    if (this.ctx && this.w) this.redraw();
  }
  on(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }
  emit() { for (const fn of this.subs) fn(this); }
  resize() {
    const r = this.host.getBoundingClientRect();
    this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.cv.width = Math.round(this.w * this.dpr); this.cv.height = Math.round(this.h * this.dpr);
    this.redraw();
  }
  get sy() { return this.scrollEl ? this.scrollEl.scrollTop : 0; }
  colorOf(i) { return this.c[PAL[i]] || this.c.ink; }

  /* ---- 输入 ---- */
  /* 批注层不挡按钮、输入框和演示的控件面板：笔点上去照常操作。白板模式整块都能画，只让开标了 .no-ink 的东西 */
  isUI(el) {
    if (!el || !el.closest) return false;
    return !!(el.closest('.no-ink') || (!this.o.board && el.closest('button, input, select, textarea, a[href], label, .ctrl')));
  }
  wants(e) {
    if (!this.enabled || this.isUI(e.target)) return false;
    if (e.pointerType === 'pen') return true;
    if (e.pointerType === 'mouse') return this.mouse && e.button === 0;
    if (e.pointerType === 'touch') return this.finger && !this.penSeen;
    return false;
  }
  onTouch(e) {
    // 点在按钮、滑块上：不拦（iPad 上 touchstart 被 preventDefault 后 click 就不触发了）
    if (this.isUI(e.target)) return;
    // Pencil 的触摸不让页面滚动；白板模式下手指也不滚动
    if (this.o.board) { e.preventDefault(); return; }
    for (const t of e.changedTouches) if (t.touchType === 'stylus' && this.enabled) { e.preventDefault(); return; }
  }
  pt(e) { const r = this.host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top + this.sy, e.pointerType === 'mouse' || !e.pressure ? .5 : e.pressure]; }
  onDown(e) {
    if (this.pid !== null || !this.wants(e)) return;
    if (e.pointerType === 'pen' && !this.penSeen) { this.penSeen = true; this.emit(); }
    e.preventDefault(); e.stopPropagation();
    try { this.host.setPointerCapture(e.pointerId); } catch {}
    this.pid = e.pointerId;
    const p = this.pt(e);
    if (this.tool === 'eraser') { this.cur = { erase: true, hit: [] }; this.eraseAt(p); return; }
    this.cur = { t: this.tool, c: this.color, w: SIZES[this.size] * (this.tool === 'hl' ? 5 : 1), p: [p[0], p[1], p[2]] };
    if (this.tool === 'line') this.cur.p.push(p[0], p[1], p[2]);
    this.redos = [];
  }
  onMove(e) {
    if (e.pointerId !== this.pid) return;
    e.preventDefault(); e.stopPropagation();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    const s = this.cur; if (!s) return;
    if (s.erase) { for (const ev of evs) this.eraseAt(this.pt(ev)); return; }
    if (s.t === 'line') { const p = this.pt(e); s.p.splice(3, 3, p[0], p[1], p[2]); this.redraw(); return; }
    for (const ev of (evs.length ? evs : [e])) {
      const p = this.pt(ev); const n = s.p.length;
      if (Math.hypot(p[0] - s.p[n - 3], p[1] - s.p[n - 2]) < 1.2) continue;
      s.p.push(p[0], p[1], p[2]);
    }
    if (s.t === 'pen') this.drawTail(s); else this.redraw();
  }
  onUp(e) {
    if (e.pointerId !== this.pid) return;
    e.stopPropagation();
    this.pid = null; const s = this.cur; this.cur = null;
    if (!s) return;
    if (s.erase) { if (s.hit.length) { this.undos.push({ op: 'del', items: s.hit }); this.emit(); } return; }
    if (s.t === 'line' && Math.hypot(s.p[3] - s.p[0], s.p[4] - s.p[1]) < 3) { this.redraw(); return; }
    this.strokes.push(s); this.undos.push({ op: 'add', s }); this.redraw(); this.emit();
  }
  eraseAt([x, y]) {
    const r = 14; let changed = false;
    for (let i = this.strokes.length - 1; i >= 0; i--) {
      const s = this.strokes[i];
      if (hits(s, x, y, r + s.w / 2)) { this.cur.hit.push([i, s]); this.strokes.splice(i, 1); changed = true; }
    }
    if (changed) this.redraw();
  }

  /* ---- 绘制 ---- */
  redraw() {
    const c = this.ctx; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.clearRect(0, 0, this.w, this.h);
    c.translate(0, -this.sy);
    for (const s of this.strokes) this.drawStroke(c, s);
    if (this.cur && !this.cur.erase) this.drawStroke(c, this.cur);
  }
  drawStroke(c, s) {
    const p = s.p; const n = p.length / 3;
    c.lineCap = 'round'; c.lineJoin = 'round';
    if (s.t === 'hl' || s.t === 'line') {
      c.strokeStyle = s.t === 'hl' ? this.c.hl : this.colorOf(s.c); c.lineWidth = s.w;
      c.beginPath(); c.moveTo(p[0], p[1]);
      for (let i = 1; i < n; i++) c.lineTo(p[i * 3], p[i * 3 + 1]);
      if (n === 1) c.lineTo(p[0] + .1, p[1]);
      c.stroke(); return;
    }
    c.strokeStyle = c.fillStyle = this.colorOf(s.c);
    if (n === 1) { c.beginPath(); c.arc(p[0], p[1], width(s, p[2]) / 2, 0, 7); c.fill(); return; }
    for (let i = 1; i < n; i++) this.seg(c, s, i);
  }
  seg(c, s, i) {
    const p = s.p, n = p.length / 3;
    const x0 = p[i * 3 - 3], y0 = p[i * 3 - 2], x1 = p[i * 3], y1 = p[i * 3 + 1];
    const mx0 = i === 1 ? x0 : (x0 + p[i * 3 - 6]) / 2, my0 = i === 1 ? y0 : (y0 + p[i * 3 - 5]) / 2;
    const mx1 = (x0 + x1) / 2, my1 = (y0 + y1) / 2;
    c.lineWidth = width(s, (p[i * 3 - 1] + p[i * 3 + 2]) / 2);
    c.beginPath(); c.moveTo(mx0, my0); c.quadraticCurveTo(x0, y0, mx1, my1);
    if (i === n - 1) c.lineTo(x1, y1);
    c.stroke();
  }
  drawTail(s) {
    const c = this.ctx; c.setTransform(this.dpr, 0, 0, this.dpr, 0, -this.sy * this.dpr);
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = this.colorOf(s.c);
    const n = s.p.length / 3; if (n >= 2) this.seg(c, s, n - 1);
  }

  /* ---- 操作 ---- */
  setTool(t) { this.tool = t; this.emit(); }
  setColor(i) { this.color = i; if (this.tool === 'eraser' || this.tool === 'hl') this.tool = 'pen'; this.emit(); }
  cycleSize() { this.size = (this.size + 1) % SIZES.length; this.emit(); }
  undo() {
    const a = this.undos.pop(); if (!a) return;
    if (a.op === 'add') this.strokes.splice(this.strokes.lastIndexOf(a.s), 1);
    else if (a.op === 'del') a.items.slice().reverse().forEach(([i, s]) => this.strokes.splice(i, 0, s));
    else if (a.op === 'clear') this.strokes = a.items.slice();
    this.redos.push(a); this.redraw(); this.emit();
  }
  redo() {
    const a = this.redos.pop(); if (!a) return;
    if (a.op === 'add') this.strokes.push(a.s);
    else if (a.op === 'del') a.items.forEach(([, s]) => { const k = this.strokes.indexOf(s); if (k >= 0) this.strokes.splice(k, 1); });
    else if (a.op === 'clear') this.strokes = [];
    this.undos.push(a); this.redraw(); this.emit();
  }
  clear() { if (!this.strokes.length) return; this.undos.push({ op: 'clear', items: this.strokes.slice() }); this.strokes = []; this.redos = []; this.redraw(); this.emit(); }
  dump() { return { strokes: this.strokes, undos: this.undos, redos: this.redos }; }
  load(st) { this.strokes = (st && st.strokes) || []; this.undos = (st && st.undos) || []; this.redos = (st && st.redos) || []; this.redraw(); this.emit(); }
};
function width(s, pr) { return s.w * (0.38 + 1.15 * (pr ?? .5)); }
function hits(s, x, y, r) {
  const p = s.p, n = p.length / 3;
  for (let i = 0; i < n; i++) {
    const ax = p[i * 3], ay = p[i * 3 + 1];
    if (i === 0) { if (Math.hypot(x - ax, y - ay) < r) return true; continue; }
    const bx = p[i * 3 - 3], by = p[i * 3 - 2];
    const dx = ax - bx, dy = ay - by, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((x - bx) * dx + (y - by) * dy) / L)) : 0;
    if (Math.hypot(x - (bx + t * dx), y - (by + t * dy)) < r) return true;
  }
  return false;
}

/* ---------- 工具条 ---------- */
T.inkBar = (ink, o = {}) => {
  const bar = document.createElement('div'); bar.className = 'ink-bar';
  const render = () => {
    const c = ink.c;
    const sw = PAL.map((k, i) => `<button type="button" class="tool ${ink.tool === 'pen' && ink.color === i ? 'on' : ''}" data-c="${i}" aria-label="笔 ${['黑', '红', '蓝', '绿'][i]}"><span class="sw" style="background:${c[k]}"></span></button>`).join('');
    bar.innerHTML = sw +
      `<button type="button" class="tool ${ink.tool === 'hl' ? 'on' : ''}" data-t="hl" aria-label="荧光笔" title="荧光笔">${T.icon('marker')}</button>` +
      `<button type="button" class="tool ${ink.tool === 'line' ? 'on' : ''}" data-t="line" aria-label="直线" title="直线">${T.icon('line')}</button>` +
      `<button type="button" class="tool ${ink.tool === 'eraser' ? 'on' : ''}" data-t="eraser" aria-label="橡皮（擦整笔）" title="橡皮">${T.icon('eraser')}</button>` +
      `<button type="button" class="tool" data-a="size" aria-label="粗细" title="粗细"><svg viewBox="0 0 24 24" width="22" height="22"><line x1="5" y1="12" x2="19" y2="12" stroke="currentColor" stroke-linecap="round" stroke-width="${[2, 3.5, 6][ink.size]}"/></svg></button>` +
      '<span class="sep"></span>' +
      `<button type="button" class="tool" data-a="undo" aria-label="撤销" title="撤销" ${ink.undos.length ? '' : 'disabled'}>${T.icon('undo')}</button>` +
      `<button type="button" class="tool" data-a="redo" aria-label="重做" title="重做" ${ink.redos.length ? '' : 'disabled'}>${T.icon('redo')}</button>` +
      `<button type="button" class="tool" data-a="clear" aria-label="清空这一页笔迹" title="清空">${T.icon('trash')}</button>` +
      (o.noMouse ? '' : `<span class="sep"></span><button type="button" class="tool ${ink.mouse ? 'on' : ''}" data-a="mouse" title="${T.isTouch ? '手指画' : '鼠标画'}" aria-label="${T.isTouch ? '手指也能画' : '鼠标画'}">${T.icon(T.isTouch ? 'hand' : 'mouse')}</button>`);
  };
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.c) ink.setColor(+b.dataset.c);
    else if (b.dataset.t) ink.setTool(ink.tool === b.dataset.t && b.dataset.t !== 'eraser' ? 'pen' : b.dataset.t);
    else if (b.dataset.a === 'size') ink.cycleSize();
    else if (b.dataset.a === 'undo') ink.undo();
    else if (b.dataset.a === 'redo') ink.redo();
    else if (b.dataset.a === 'clear') ink.clear();
    else if (b.dataset.a === 'mouse') {
      if (T.isTouch) { ink.finger = !ink.finger; ink.penSeen = false; ink.mouse = ink.finger; T.toast(ink.finger ? '手指也能画（再点一次关掉）' : '只有 Apple Pencil 能画'); }
      else { ink.mouse = !ink.mouse; T.toast(ink.mouse ? '鼠标现在用来画' : '鼠标恢复操作'); }
      ink.emit();
    }
  });
  const off = ink.on(render); render();
  bar.destroy = off;
  return bar;
};
})();
