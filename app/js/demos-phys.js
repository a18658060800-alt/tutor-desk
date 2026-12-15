/* 数理家教台 · 物理课堂演示 */
(() => {
'use strict';
const P = T.P, nf = (v, d = 2) => P.fmt(v, d), tn = P.tn, val = P.val;
const D2R = Math.PI / 180, G = 10;
const sgn = (v) => (v > 1e-12 ? 1 : v < -1e-12 ? -1 : 0);
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const piTex = (n, d) => { // nπ/d 约分后的 TeX
  if (!n) return '0'; const g = gcd(n, d), p = Math.abs(n / g), q = d / g, top = `${p === 1 ? '' : p}\\pi`; return (n < 0 ? '-' : '') + (q === 1 ? top : `\\frac{${top}}{${q}}`);
};

/* 磁场符号：× 向里、• 向外。在标注摆好以后画到最底下，字盖住的地方不画 */
const field = (c, s, into, at) => {
  c.strokeStyle = c.fillStyle = s.c.ink3; c.lineWidth = 1.3;
  for (const [x, y] of at) { if (!s.clear(x, y)) continue; c.beginPath(); if (into) { c.moveTo(x - 4, y - 4); c.lineTo(x + 4, y + 4); c.moveTo(x + 4, y - 4); c.lineTo(x - 4, y + 4); c.stroke(); } else { c.arc(x, y, 2.4, 0, 7); c.fill(); } }
};

/* 宽屏左右分、竖屏上下分 */
function split(s, ratio = .56, gap = 12) {
  if (s.w > s.h * 1.1) { const w1 = Math.round(s.w * ratio); return { wide: true, A: { x: 0, y: 0, w: w1, h: s.h }, B: { x: w1 + gap, y: 0, w: s.w - w1 - gap, h: s.h } }; }
  const h1 = Math.round(s.h * ratio); return { wide: false, A: { x: 0, y: 0, w: s.w, h: h1 }, B: { x: 0, y: h1 + gap, w: s.w, h: s.h - h1 - gap } };
}

/* 像素坐标里的小坐标图。xl、yl 是坐标轴的名字（TeX）；ch.tag 把式子写在图线旁边，用法同 s.tag，
   位置换成图里的坐标：pt 一个点、pts 折线、f 函数（from、to）、area 多边形。 */
function chart(c, K, R, o) {
  const s = c._st, id = o.id || 'ch';
  const x0 = R.x + 50, x1 = R.x + R.w - (o.rm || 62), y0 = R.y + 38, y1 = R.y + R.h - 28; // rm：右边留多宽
  const sx = (x1 - x0) / ((o.x1 - o.x0) || 1), sy = (y1 - y0) / ((o.y1 - o.y0) || 1);
  const X = (v) => x0 + (v - o.x0) * sx, Y = (v) => y1 - (v - o.y0) * sy;
  const xs = o.xstep || P.niceStep(sx, 64), ys = o.ystep || P.niceStep(sy, 56);
  const ticks = (a, b, st) => { const out = []; for (let v = Math.ceil(a / st - 1e-9) * st; v <= b + 1e-9; v += st) out.push(Math.abs(v) < st * 1e-6 ? 0 : v); return out; };
  const ay = o.y0 <= 0 && o.y1 >= 0 ? Y(0) : y1;
  c.save();
  c.strokeStyle = K.grid; c.lineWidth = 1; c.beginPath();
  ticks(o.x0, o.x1, xs).forEach((v) => { const p = Math.round(X(v)) + .5; c.moveTo(p, y0); c.lineTo(p, y1); });
  ticks(o.y0, o.y1, ys).forEach((v) => { const p = Math.round(Y(v)) + .5; c.moveTo(x0, p); c.lineTo(x1, p); });
  c.stroke();
  c.strokeStyle = K.ink2; c.fillStyle = K.ink2; c.lineWidth = 1.3; c.beginPath();
  c.moveTo(x0, y1); c.lineTo(x0, y0 - 12); c.moveTo(x0, ay); c.lineTo(x1 + 24, ay); c.stroke();
  c.beginPath(); c.moveTo(x0, y0 - 16); c.lineTo(x0 - 4.5, y0 - 7); c.lineTo(x0 + 4.5, y0 - 7); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(x1 + 28, ay); c.lineTo(x1 + 19, ay - 4.5); c.lineTo(x1 + 19, ay + 4.5); c.closePath(); c.fill();
  s.markLine(x0, y1, x0, y0 - 16, 1); s.markLine(x0, ay, x1 + 28, ay, 1);
  c.font = `12px ${K.sans}`; c.fillStyle = K.ink3;
  c.textAlign = 'center'; c.textBaseline = 'top';
  ticks(o.x0, o.x1, xs).forEach((v) => { if (v) { c.fillText(nf(v, 3), X(v), ay + 5); s.mark(X(v) - 9, ay + 4, X(v) + 9, ay + 18, 3); } });
  c.textAlign = 'right'; c.textBaseline = 'middle';
  ticks(o.y0, o.y1, ys).forEach((v) => { if (v) { c.fillText(nf(v, 3), x0 - 6, Y(v)); s.mark(x0 - 28, Y(v) - 6, x0 - 6, Y(v) + 6, 3); } });
  if (o.x0 === 0) { c.textBaseline = 'top'; c.fillText('O', x0 - 5, ay + 4); }
  c.restore();
  const axis = { size: 15, color: K.ink2 };
  s.tag(id + 'x', `$${o.xl}$`, { px: [x1 + 60, ay + 15], fix: 'r', keep: `$${o.xl}$`, ...axis }); s.tag(id + 'y', `$${o.yl}$`, { px: [x0 + 7, y0 - 15], fix: 'l', keep: `$${o.yl}$`, ...axis });
  if (o.title) P.textPx(c, o.title, o.left ? x0 + 64 : x1 + 44, y0 - 15, { align: o.left ? 'left' : 'right', size: 13, bold: true, color: K.ink2, c: K });
  const line = (pts, st = {}) => {
    if (pts.length < 2) return; c.save(); c.strokeStyle = st.color || K.ink; c.lineWidth = st.width || 2.4; c.setLineDash(st.dash || []); c.globalAlpha = st.alpha ?? 1;
    c.beginPath(); let pen = false, mx = 0, my = 0; const last = pts.length - 1;
    pts.forEach(([a, b], i) => {
      if (!isFinite(b)) { pen = false; return; } const px = X(a), py = Y(b);
      if (!pen) { c.moveTo(px, py); mx = px; my = py; pen = true; return; }
      c.lineTo(px, py); if (i === last || Math.abs(px - mx) + Math.abs(py - my) > 5) { s.markLine(mx, my, px, py, st.dash ? 2 : 3); mx = px; my = py; }
    });
    c.stroke(); c.restore();
  };
  const fn = (f, st = {}) => { const a = st.from ?? o.x0, b = st.to ?? o.x1; const n = Math.max(2, Math.ceil(Math.abs(X(b) - X(a)) / 2)); const pts = []; for (let i = 0; i <= n; i++) { const v = a + (b - a) * i / n; pts.push([v, f(v)]); } line(pts, st); };
  const dot = (a, b, col, r = 5.5) => { c.save(); c.fillStyle = col || K.red; c.beginPath(); c.arc(X(a), Y(b), r, 0, 7); c.fill(); c.restore(); s.mark(X(a) - r, Y(b) - r, X(a) + r, Y(b) + r, 10); };
  const guide = (a, b, col) => { c.save(); c.strokeStyle = col || K.ink3; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(X(a), ay); c.lineTo(X(a), Y(b)); c.lineTo(x0, Y(b)); c.stroke(); c.restore(); s.markPath([[X(a), ay], [X(a), Y(b)], [x0, Y(b)]], 2); };
  const vline = (a, col) => { c.save(); c.strokeStyle = col || K.ink3; c.lineWidth = 1.2; c.setLineDash([5, 5]); c.beginPath(); c.moveTo(X(a), y0); c.lineTo(X(a), y1); c.stroke(); c.restore(); s.markLine(X(a), y0, X(a), y1, 1); };
  const band = (pa, pb, col, alpha = .2) => { if (pa.length < 2) return; c.save(); c.fillStyle = col; c.globalAlpha = alpha; c.beginPath(); pa.forEach(([a, b], i) => (i ? c.lineTo(X(a), Y(b)) : c.moveTo(X(a), Y(b)))); for (let i = pb.length - 1; i >= 0; i--) c.lineTo(X(pb[i][0]), Y(pb[i][1])); c.closePath(); c.fill(); c.restore(); };
  const tag = (key, src, { f, pts, pt, area, from = o.x0, to = o.x1, ...q } = {}) => {
    const at = ([a, b]) => [X(a), Y(b)], t = { box: [x0 + 2, R.y + 2, R.x + R.w - 2, y1 - 1], lim: [x0 + 1, R.y, R.x + R.w, R.y + R.h], ...q };
    if (f) pts = Array.from({ length: 81 }, (_, i) => { const v = from + (to - from) * i / 80; return [v, f(v)]; });
    if (pts) t.ppx = pts.map(at); if (pt) t.px = at(pt); if (area) t.area = area.map(at);
    s.tag(id + key, src, t);
  };
  return { X, Y, x0, x1, y0, y1, ay, line, fn, dot, guide, vline, band, tag, has: (px, py) => px >= x0 - 12 && px <= x1 + 12 && py >= y0 - 12 && py <= y1 + 12, at: (px) => snap(T.clamp(o.x0 + (px - x0) / sx, o.x0, o.x1), o.x1 - o.x0) };
}
const snap = (v, range) => (range > 1 ? Math.round(v * 100) / 100 : v); // 手动取的时刻落在 0.01 的整数倍上，写出来的数才好算

/* 时间轴：播放/暂停 + 从头 + 滑块，放在图下面那一条上 */
function player(ctrl, o) { // t0：刚打开时停在哪一刻（各种量都看得见）；这时点播放，还是从头放。unit：滑块上的单位，默认秒
  let max = o.max(), t = Math.min(o.t0 || 0, max), fresh = t > 0;
  const bar = P.bar(ctrl), unit = o.unit ?? ' s';
  const bs = P.btns(bar, [['▶ 播放', () => { if (fresh || (!loop.running && !o.wrap && t >= max - 1e-6)) t = 0; fresh = false; loop.toggle(); }, 'pri'], ['⟲ 从头', () => { t = 0; fresh = false; sl.set(0); o.onChange(0); }], ...(o.extra || [])]);
  const btn = bs.btns[0];
  const sl = P.slider(bar, { label: o.label || '时间 t', min: 0, max, step: 'any', value: t, fmt: (v) => nf(v) + unit, onInput: (v) => { t = Math.min(max, snap(v, max)); fresh = false; stop(); o.onChange(t); } });
  const loop = P.loop((dt) => {
    t += dt * (o.speed ? o.speed() : 1);
    if (t >= max) { if (o.wrap) t %= max; else { t = max; sl.set(t); o.onChange(t); return false; } }
    sl.set(t); o.onChange(t);
  });
  loop.on = (run) => { btn.innerHTML = run ? '❚❚ 暂停' : '▶ 播放'; };
  const stop = () => loop.stop();
  return {
    get t() { return t; },
    set(v, keep) { t = o.wrap ? ((v % max) + max) % max : T.clamp(v, 0, max); fresh = !!keep && t > 0; sl.set(t); o.onChange(t); },
    setMax() { max = Math.max(1e-3, o.max()); sl.el.querySelector('input').max = max; if (t > max) t = o.wrap ? t % max : max; sl.set(t); o.onChange(t); },
    stop, loop,
  };
}

/* ============ 1 凸透镜成像 ============ */
T.demo({
  id: 'lens', course: 'pj', title: '凸透镜成像规律', kps: ['pj.lens', 'pj.eye'], formula: '\\frac1u+\\frac1v=\\frac1f',
  desc: '拖动物体改变物距，三条特殊光线自动作图；像的位置、大小、正倒、虚实和应用同步给出，也可换成凹透镜。',
  cases: [['far', 'u＞2f', {}], ['eq2', 'u＝2f', { u: 20 }], ['mid', 'f＜u＜2f', { u: 15 }], ['eq1', 'u＝f', { u: 10 }], ['near', 'u＜f', { u: 5 }], ['cc', '凹透镜', { kind: 'cc' }]],
  mount(host, ctrl, init = {}) {
    let { kind = 'cv', f = 10, u = 30, h = 6, rays = true } = init, last = null;
    const calc = () => { const fe = kind === 'cv' ? f : -f; if (Math.abs(u - fe) < 0.05) return null; const v = (u * fe) / (u - fe); return { v, m: -v / u, H: (-v / u) * h }; };
    const nature = (R) => {
      if (!R) return ['不成像（折射光线平行）', '获得平行光', 3];
      if (kind === 'cc') return ['正立、缩小、虚像', '近视眼镜', -1];
      if (R.v < 0) return ['正立、放大、虚像', '放大镜', 4];
      const am = Math.abs(R.m);
      if (Math.abs(am - 1) < .005) return ['倒立、等大、实像', '测焦距', 1];
      return am < 1 ? ['倒立、缩小、实像', '照相机、眼睛', 0] : ['倒立、放大、实像', '投影仪、幻灯机', 2];
    };
    const anim = P.loop((dt) => { u -= dt * 5; if (u <= 2) { u = 2; upd(); return false; } last = u; upd(); }); // last：暂停时停在哪；没动过就接着走
    const st = new P.Stage(host, {
      zoom: true, pan: true, equal: false, // 竖直方向画大一些，物和像才看得清；光线还是直的，交点位置不变
      hit: (px, py, r) => { const x = st.X(-u); return Math.abs(px - x) < r && py > st.Y(h) - r && py < st.Y(0) + 6 ? 'obj' : null; },
      move: (_, x, y) => {
        let nu = T.clamp(Math.round(-x * 2) / 2, 1, 60);
        if (kind === 'cv') { if (Math.abs(nu - 2 * f) < .8) nu = 2 * f; if (Math.abs(nu - f) < .6) nu = f; }
        u = nu; h = T.clamp(Math.round(y * 2) / 2, 2, 12); anim.stop(); upd();
      },
      draw: (c, s) => {
        const K = s.c, R = calc(), cv = kind === 'cv', cm = '\\,\\text{cm}', [txt, use] = nature(R);
        s.seg(s.xmin, 0, s.xmax, 0, { color: K.ink3, width: 1.2, dash: [12, 4, 2, 4] });
        const cx = s.X(0), cy = s.Y(0), hh = Math.max(40, Math.min(16 * s.sy, cy - 42, s.h - cy - 14)), w = 9;
        c.save(); c.beginPath();
        if (cv) { c.moveTo(cx, cy - hh); c.quadraticCurveTo(cx + w * 2.2, cy, cx, cy + hh); c.quadraticCurveTo(cx - w * 2.2, cy, cx, cy - hh); }
        else { c.moveTo(cx - w, cy - hh); c.lineTo(cx + w, cy - hh); c.quadraticCurveTo(cx + 2, cy, cx + w, cy + hh); c.lineTo(cx - w, cy + hh); c.quadraticCurveTo(cx - 2, cy, cx - w, cy - hh); }
        c.closePath(); c.fillStyle = K.blue; c.globalAlpha = .13; c.fill(); c.globalAlpha = 1; c.strokeStyle = K.blue; c.lineWidth = 1.6; c.stroke(); c.restore();
        s.mark(cx - 6, cy - hh, cx + 6, cy + hh, 3);
        const names = rays ? drawRays(c, s, R) : [];
        s.arrow(-u, 0, -u, h, { color: K.ink, width: 3.2, head: 13 });
        if (R && Math.abs(R.v) < 400) s.arrow(R.v, 0, R.v, R.H, { color: K.red, width: 3.2, head: 13, dash: R.v < 0 ? [6, 5] : undefined });
        s.handle(-u, h, K.ink);
        s.tag('O', '$O$', { at: [0, 0], dir: -135, gap: 5, size: 16, color: K.ink2, keep: '$O$' });
        s.tag('lens', cv ? '凸透镜' : '凹透镜', { px: [cx, cy - hh], dir: 90, gap: 4, size: 16, color: K.blue, keep: cv ? '凸透镜' : '凹透镜' });
        s.tag('ob', '物体', { at: [-u, h], dir: 90, gap: 12, size: 16, keep: '物体' });
        // 尺寸线：物距、像距写上它和 f、2f 的关系。线长就写在线上方正中，线短就写在线的外侧
        const dim = (key, xa, xb, dy, src, col) => {
          const a = s.X(xa), b = s.X(xb), y = cy + dy, o = { color: col, size: 16, keep: `$${key}$` };
          c.save(); c.strokeStyle = col; c.lineWidth = 1; c.globalAlpha = .5; c.setLineDash([3, 4]); c.beginPath(); [a, b].forEach((x) => { c.moveTo(x, cy); c.lineTo(x, y); }); c.stroke(); c.restore();
          P.dimPx(c, a, y, b, y, { color: col });
          s.tag(key, src, b - a > 150 ? { px: [(Math.max(a, 0) + Math.min(b, s.w)) / 2, y - 13], fix: 'c', ...o } : dy < 0 ? { px: [b + 9, y], fix: 'l', ...o } : { px: [a - 9, y], fix: 'r', ...o });
        };
        const eq = (a, b) => Math.abs(a - b) < 1e-9, real = R && R.v > 0, far = real && u > 2 * f, mid = real && !far && !eq(u, 2 * f), d0 = cv ? 56 : 100;
        dim('u', -u, 0, d0, !cv ? `$u${val(u)}${cm}$` : mid ? `$f<u${val(u)}${cm}<2f$` : `$u${val(u)}${cm}${eq(u, 2 * f) ? '=2f' : eq(u, f) ? '=f' : u > 2 * f ? '>2f' : '<f'}$`, K.ink);
        if (real) dim('v', 0, R.v, -50, far ? `$f<v${val(R.v)}${cm}<2f$` : `$v${val(R.v)}${cm}${mid ? '>2f' : '=2f'}$`, K.red);
        else if (R) dim('v', R.v, 0, d0 + 38, `虚像到透镜 $${tn(-R.v)}${cm}$`, K.red);
        dim('f', -f, 0, d0 + (real || !R ? 38 : 76), `$f=${f}${cm}$`, K.ink2);
        (cv ? [-2, -1, 1, 2] : [-1, 1]).forEach((k) => { const n = Math.abs(k) === 1 ? '$F$' : '$2F$'; s.dot(k * f, 0, { r: 3.5, color: K.ink2 }); s.tag('F' + k, n, { at: [k * f, 0], dir: -90, gap: 4, size: 16, color: K.ink2, keep: n }); });
        if (R) {
          const px = s.X(R.v), off = px < 0 || px > s.w, near = { px: [T.clamp(px, 30, s.w - 30), T.clamp(s.Y(R.H), 30, s.h - 30)], color: K.red }; // 像跑到画面外就写在边上
          if (real) { near.ppx = [[Math.min(px, s.w - 90), cy - 86], [s.w, cy - 86]]; near.prefer = 0; } // 像小的时候旁边全是光线，就写到主光轴上方
          if (!cv) s.tag('im', `${txt}\n应用：${use}`, { px: [px, cy + 24], dir: -90, gap: 4, color: K.red, keep: '像' });
          else {
            s.tag('im', (off ? '像在画面外：' : '') + txt, { ...near, dir: R.H > 0 ? 150 : -30, gap: 10, size: 18, keep: '像' }); // 关掉公式时只写
            s.tag('use', `应用：${use}`, { ...near, dir: R.H > 0 ? 180 : -60, gap: 10, size: 15 });
          }
        } else s.tag('im', '折射光线平行，不成像\n应用：获得平行光', { path: [[0, h], [60, h - 60 * h / f]], prefer: .5, side: 1, gap: 10, color: K.red });
        names.forEach(([key, src, o]) => s.tag(key, src, o));
      },
    });
    st.setView(-62, 62, -22, 22);
    function drawRays(c, s, R) { // 画三条光线，返回写在出射光线旁的话
      const K = s.c, cols = [K.amber, K.teal, K.blue], FAR = 400, names = [];
      const arrowAt = (x, y, dx, dy, col) => { const px = s.X(x), py = s.Y(y), vx = dx * s.sx, vy = -dy * s.sy, L = Math.hypot(vx, vy) || 1; const ux = vx / L, uy = vy / L; P.arrowPx(c, px - ux * 8, py - uy * 8, px + ux * 6, py + uy * 6, { color: col, width: 2, head: 10 }); };
      const ray = (x1, y1, x2, y2, col) => { s.seg(x1, y1, x2, y2, { color: col, width: 2 }); arrowAt((x1 + x2) / 2, (y1 + y2) / 2, x2 - x1, y2 - y1, col); };
      const out = (x, y, dx, dy, i, src) => {
        const L = Math.hypot(dx, dy) || 1, col = cols[i], end = [x + dx / L * FAR, y + dy / L * FAR];
        s.seg(x, y, ...end, { color: col, width: 2 }); arrowAt(x + dx / L * 10, y + dy / L * 10, dx, dy, col);
        names.push(['ray' + i, src, { path: [[x, y], end], prefer: .78, color: col, size: 14, opt: true }]);
      };
      const virt = (x1, y1, x2, y2, col) => s.seg(x1, y1, x2, y2, { color: col, width: 1.5, dash: [5, 5] });
      const Tx = -u, Ty = h, virtual = R && R.v < 0;
      if (kind === 'cv') {
        ray(Tx, Ty, 0, Ty, cols[0]); out(0, Ty, f, -Ty, 0, '平行于主光轴 → 过焦点'); if (virtual) virt(0, Ty, R.v, R.H, cols[0]);
        ray(Tx, Ty, 0, 0, cols[1]); out(0, 0, u, -h, 1, '过光心 → 方向不变'); if (virtual) virt(Tx, Ty, R.v, R.H, cols[1]);
        if (Math.abs(u - f) > .05) {
          const y3 = -h * f / (u - f);
          if (u < f) virt(-f, 0, Tx, Ty, cols[2]);
          ray(Tx, Ty, 0, y3, cols[2]); out(0, y3, 1, 0, 2, u < f ? '好像从焦点射来 → 平行于主光轴' : '过焦点 → 平行于主光轴'); if (virtual) virt(0, y3, R.v, R.H, cols[2]);
        }
      } else {
        ray(Tx, Ty, 0, Ty, cols[0]); out(0, Ty, f, Ty, 0, '平行于主光轴 → 反向延长线过焦点'); virt(0, Ty, -f, 0, cols[0]);
        ray(Tx, Ty, 0, 0, cols[1]); out(0, 0, u, -h, 1, '过光心 → 方向不变');
        const y3 = h * f / (u + f); ray(Tx, Ty, 0, y3, cols[2]); virt(0, y3, f, 0, cols[2]); out(0, y3, 1, 0, 2, '对着焦点射入 → 平行于主光轴'); virt(0, y3, R.v, R.H, cols[2]);
      }
      return names;
    }
    P.seg(ctrl, { label: '透镜', options: [['cv', '凸透镜'], ['cc', '凹透镜']], value: kind, onChange: (v) => { kind = v; upd(); } });
    P.slider(ctrl, { label: '焦距 f', min: 5, max: 15, step: 1, value: f, unit: ' cm', onInput: (v) => { f = v; upd(); } });
    const bar = P.bar(ctrl);
    P.toggle(bar, anim, '物体由远及近', { before: () => { if (u !== last || u <= 2) u = 55; } });
    const su = P.slider(bar, { label: '物距 u', min: 1, max: 60, step: .5, value: u, unit: ' cm', onInput: (v) => { u = v; anim.stop(); upd(); } });
    P.check(ctrl, { label: '画三条特殊光线', value: rays, onChange: (v) => { rays = v; st.draw(); } });
    const ro = P.readout(ctrl);
    const tb = document.createElement('table'); tb.className = 'tbl';
    tb.innerHTML = '<thead><tr><th>物距</th><th>像距</th><th>像的性质</th><th>应用</th></tr></thead><tbody>' + [
      ['u > 2f', 'f < v < 2f', '倒立缩小实像', '照相机'], ['u = 2f', 'v = 2f', '倒立等大实像', '测焦距'], ['f < u < 2f', 'v > 2f', '倒立放大实像', '投影仪'],
      ['u = f', '—', '不成像', '平行光'], ['u < f', '与物同侧', '正立放大虚像', '放大镜'],
    ].map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('') + '</tbody>';
    ctrl.append(tb);
    const fm = P.formula(ctrl);
    P.note(ctrl, '实线是实际光线，虚线是反向延长线。物体在焦点以内时，折射光线不相交，它们的反向延长线交出正立放大的虚像。', true);
    function upd() {
      su.set(u);
      const R = calc(), [txt, use, row] = nature(R);
      ro.set([['物距 u', nf(u) + ' cm'], ['像距 v', R ? (R.v < 0 ? `${nf(-R.v)} cm（与物同侧）` : nf(R.v) + ' cm') : '无穷远'], ['像的性质', txt], ['像与物的大小之比', R ? nf(Math.abs(R.m)) : '—'], ['应用', use]]);
      [...tb.tBodies[0].rows].forEach((tr, i) => tr.classList.toggle('on', i === row));
      tb.hidden = kind !== 'cv';
      const fe = kind === 'cv' ? f : -f;
      fm.set(R ? `\\frac1u+\\frac1v=\\frac1f:\\ \\frac1{${tn(u)}}+\\frac1{${tn(R.v)}}${P.exact(R.v) ? '=' : '\\approx '}\\frac1{${fe}}` : '\\frac1u+\\frac1v=\\frac1f');
      st.draw();
    }
    upd();
    return () => { anim.stop(); st.destroy(); };
  },
});

/* ============ 2 杠杆 ============ */
T.demo({
  id: 'lever', course: 'pj', title: '杠杆的平衡条件', kps: ['pj.lever'], formula: 'F_1L_1=F_2L_2',
  desc: '拖动钩码或弹簧测力计改变位置；测力计斜拉时力臂变短、拉力变大。每个钩码重 0.5 N，每格长度相同。',
  cases: [['bal', '平衡', {}], ['tip', '不平衡', { nL: 3 }], ['up', '测力计竖直拉', { mode: 'hs', ang: 0 }], ['slant', '测力计斜着拉', { mode: 'hs', ang: 60 }]],
  mount(host, ctrl, init = {}) {
    let { mode = 'hh', nL = 2, nR = 3, pL = -3, pR = 2, pS = 3, ang = 30 } = init, tilt = 0;
    const W = 0.5, STR = 1.5, BH = .42, SC = .45; // 挂线长、每个钩码高、1 N 的力画多长
    const torque = () => {
      const t1 = nL * W * -pL;
      if (mode === 'hh') return { t1, t2: nR * W * pR, F2: nR * W, L2: pR };
      const L2 = pS * Math.cos(ang * D2R); return { t1, t2: t1, F2: t1 / L2, L2 };
    };
    const target = () => { if (mode !== 'hh') return 0; const { t1, t2 } = torque(); return T.clamp((t1 - t2) * 5, -12, 12) * D2R; };
    const anim = P.loop((dt) => { const g = target(); tilt += (g - tilt) * Math.min(1, dt * 6); st.draw(); if (Math.abs(g - tilt) < 1e-4) { tilt = g; st.draw(); return false; } });
    const sDir = () => [Math.sin(ang * D2R), -Math.cos(ang * D2R)];
    const scaleEnd = () => { const d = sDir(); return [pS + d[0] * 3.8, d[1] * 3.8]; };
    const st = new P.Stage(host, {
      hit: (px, py, r) => {
        const near = (x, y, rr) => Math.hypot(st.X(x) - px, st.Y(y) - py) < rr;
        if (mode === 'hs') { const e = scaleEnd(); if (near(e[0], e[1], r + 10)) return 'ang'; if (near(pS, 0, r + 4)) return 'pS'; }
        const grp = (pos, n) => { const x = st.X(pos * Math.cos(tilt)), yTop = st.Y(pos * Math.sin(tilt)); return Math.abs(px - x) < r + 10 && py > yTop - 8 && py < yTop + (.3 + STR + n * BH) * st.sy + 8; };
        if (grp(pL, nL)) return 'L';
        if (mode === 'hh' && grp(pR, nR)) return 'R';
        return null;
      },
      move: (hd, x, y) => {
        if (hd === 'L') pL = T.clamp(Math.round(x), -5, -1);
        else if (hd === 'R') pR = T.clamp(Math.round(x), 1, 5);
        else if (hd === 'pS') pS = T.clamp(Math.round(x), 1, 5);
        else if (hd === 'ang') { ang = T.clamp(Math.round(Math.atan2(x - pS, -y) / D2R / 5) * 5, -60, 60); sAng.set(ang); }
        upd();
      },
      draw: (c, s) => {
        const K = s.c, tq = torque(), F1 = nL * W, N = '\\,\\text{N}';
        s.seg(-1.8, -5.7, 1.8, -5.7, { color: K.ink2, width: 5 });
        s.seg(0, -5.7, 0, 0, { color: K.ink2, width: 4 });
        const ca = Math.cos(tilt), sa = Math.sin(tilt), bp = (x, y = 0) => [x * ca - y * sa, x * sa + y * ca];
        const cn = [bp(-5.7, .18), bp(5.7, .18), bp(5.7, -.18), bp(-5.7, -.18)];
        s.path([...cn, cn[0]], { color: K.ink, width: 1.6, fillArea: true, fillAlpha: .1 });
        for (let i = -5; i <= 5; i++) { const [x, y] = bp(i); s.dot(x, y, { r: 2.6, color: i ? K.ink3 : K.ink }); if (i) s.text(String(Math.abs(i)), x, y, { dy: -19, align: 'center', size: 12, color: K.ink3 }); }
        s.dot(0, 0, { r: 5.5, color: K.ink });
        s.tag('O', '支点 $O$', { at: [0, 0], dir: -35, gap: 8, size: 16, keep: '$O$' });
        // 钩码和它对杠杆的拉力：箭头长短就是力的大小
        const hang = (pos, n, col, i) => {
          const [x, y] = bp(pos), top = y - .18, F = n * W;
          s.seg(x, top, x, top - STR, { color: K.ink2, width: 1.4 });
          c.save(); c.fillStyle = col; c.globalAlpha = .8; for (let k = 0; k < n; k++) c.fillRect(s.X(x - .26), s.Y(top - STR - k * BH), .52 * s.sx, (BH - .06) * s.sy); c.restore();
          s.mark(s.X(x - .26), s.Y(top - STR), s.X(x + .26), s.Y(top - STR - n * BH));
          s.text(`${n}×0.5 N`, x, top - STR - n * BH, { dy: 12, align: 'center', size: 13, color: col });
          s.arrow(x, top, x, top - F * SC, { color: col, width: 3.6, head: 12 });
          s.tag('F' + i, `$F_${i}${val(F)}${N}$`, { path: [[x, top], [x, top - STR]], prefer: .45, side: i === 1 ? -1 : 1, gap: 8, color: col, keep: `$F_${i}$` });
        };
        const arm = (xa, i, L, col) => { // 力臂：支点到力的作用线
          const y = 1.4, a = Math.min(xa, 0), b = Math.max(xa, 0); s.seg(xa, xa * Math.tan(tilt) + .56, xa, y + .12, { color: col, width: 1, dash: [3, 4] });
          P.dimPx(c, s.X(a), s.Y(y), s.X(b), s.Y(y), { color: col }); s.tag('L' + i, `$L_${i}${val(L)}$ 格`, { path: [[a, y], [b, y]], prefer: .5, side: 1, gap: 2, color: col, keep: `$L_${i}$` });
        };
        const row = (key, x, src, col, size = 18) => s.tag(key, src, { px: [s.X(x), s.Y(2.75)], fix: 'c', color: col, size });
        row('m1', -4, `$F_1L_1${val(F1)}\\times${-pL}${val(tq.t1)}$`, K.blue);
        hang(pL, nL, K.blue, 1); arm(bp(pL)[0], 1, -pL, K.blue);
        if (mode === 'hh') {
          const k = sgn(+(tq.t1 - tq.t2).toFixed(9));
          row('m2', 4, `$F_2L_2${val(tq.F2)}\\times${pR}${val(tq.t2)}$`, K.red);
          row('cmp', 0, `$F_1L_1${['<', '=', '>'][k + 1]}F_2L_2$\n${['右端下沉', '杠杆平衡', '左端下沉'][k + 1]}`, K.ink);
          hang(pR, nR, K.red, 2); arm(bp(pR)[0], 2, pR, K.red);
        } else {
          const d = sDir(), B = [pS, 0], on = (k, e = 0) => [B[0] + d[0] * k - d[1] * e, B[1] + d[1] * k + d[0] * e]; // 沿拉力方向走 k，再往旁边挪 e
          row('cmp', 0, '$F_1L_1=F_2L_2$\n杠杆平衡', K.ink); row('m2', 4.6, `$F_2=\\dfrac{F_1L_1}{L_2}=\\dfrac{${tn(tq.t1)}}{${tn(tq.L2)}}${val(tq.F2)}${N}$`, K.red);
          s.seg(...on(-3), ...on(5), { color: K.ink3, width: 1, dash: [6, 5] });
          s.seg(...B, ...on(STR), { color: K.ink2, width: 1.6 });
          const body = [on(STR, .3), on(3.8, .3), on(3.8, -.3), on(STR, -.3)]; s.path([...body, body[0]], { color: K.ink, width: 1.6, fillArea: true, fillAlpha: .07 });
          for (let k = 1; k < 10; k++) s.seg(...on(STR + .25 + k * .19, -.12), ...on(STR + .25 + k * .19, .12), { color: K.ink3, width: 1 });
          s.arrow(...B, ...on(T.clamp(tq.F2 * SC, .35, STR)), { color: K.red, width: 3.6, head: 12 });
          s.handle(...on(3.8), K.red); s.handle(...B, K.red);
          const foot = on(-(B[0] * d[0] + B[1] * d[1])); s.seg(0, 0, ...foot, { color: K.amber, width: 3 });
          P.rightPx(c, s.X(foot[0]), s.Y(foot[1]), [-foot[0], foot[1]], [-d[0], d[1]], { color: K.amber, r: 15 });
          s.tag('F2', `$F_2${val(tq.F2)}${N}$`, { path: [B, on(STR)], prefer: .6, gap: 8, color: K.red, keep: '$F_2$' });
          s.tag('L2', `$L_2${val(tq.L2)}$ 格`, { path: [[0, 0], foot], prefer: .5, side: ang < 0 ? -1 : 1, gap: Math.abs(ang) < 20 ? 24 : 6, color: K.amber, keep: '$L_2$' });
          s.tag('ln', '$F_2$ 的作用线', { path: [on(-3), on(-.3)], prefer: .12, color: K.ink2, size: 14, opt: true });
        }
      },
    });
    const refit = () => (mode === 'hh' ? st.setView(-7, 7, -6.3, 3.3) : st.setView(-6.2, 8.8, -6.3, 3.3));
    refit();
    P.seg(ctrl, { label: '方式', options: [['hh', '两边挂钩码'], ['hs', '钩码 + 弹簧测力计']], value: mode, onChange: (v) => { mode = v; rBox.hidden = v !== 'hh'; sBox.hidden = v !== 'hs'; refit(); upd(); } });
    P.slider(ctrl, { label: '左边钩码个数', min: 1, max: 6, step: 1, value: nL, onInput: (v) => { nL = v; upd(); } });
    const rBox = document.createElement('div'); rBox.className = 'stack'; rBox.hidden = mode !== 'hh'; ctrl.append(rBox);
    P.slider(rBox, { label: '右边钩码个数', min: 1, max: 6, step: 1, value: nR, onInput: (v) => { nR = v; upd(); } });
    const sBox = document.createElement('div'); sBox.className = 'stack'; sBox.hidden = mode !== 'hs'; ctrl.append(sBox);
    const sAng = P.slider(sBox, { label: '测力计与竖直方向的夹角', min: -60, max: 60, step: 5, value: ang, fmt: (v) => v + '°', onInput: (v) => { ang = v; upd(); } });
    const fm = P.formula(ctrl); const ro = P.readout(ctrl);
    P.note(ctrl, '拖动钩码改变位置（吸附到格点）。测力计：拖红点换位置，拖下端改方向。力臂是支点到力的作用线的距离，不是到作用点的距离。', true);
    function upd() {
      const tq = torque();
      let state;
      if (mode === 'hs') state = '平衡（测力计示数随力臂变化）';
      else state = Math.abs(tq.t1 - tq.t2) < 1e-9 ? '平衡' : tq.t1 > tq.t2 ? '左端下沉（F₁L₁ > F₂L₂）' : '右端下沉（F₁L₁ < F₂L₂）';
      fm.set(`F_1L_1=${tn(nL * W)}\\times${-pL}${val(tq.t1)},\\quad F_2L_2=${P.exact(tq.F2) && P.exact(tq.L2) ? `${tn(tq.F2)}\\times${tn(tq.L2)}${val(tq.t2)}` : tn(tq.t2)}`);
      ro.set([['F₁（左边钩码）', nf(nL * W) + ' N'], ['L₁', -pL + ' 格'], [mode === 'hh' ? 'F₂（右边钩码）' : 'F₂（测力计示数）', nf(tq.F2) + ' N'], ['L₂', nf(tq.L2) + ' 格'], ['状态', state]]);
      anim.start(); st.draw();
    }
    upd();
    return () => { anim.stop(); st.destroy(); };
  },
});

/* ============ 3 浮力 ============ */
T.demo({
  id: 'buoy', course: 'pj', title: '浮力与阿基米德原理', kps: ['pj.buoy', 'pj.float', 'pj.lpress'], formula: 'F_{\\text{浮}}=G-F_{\\text{示}}=\\rho_{\\text{液}}gV_{\\text{排}}',
  desc: '物块挂在弹簧测力计下逐渐浸入液体：示数、浮力、液面高度和容器底压强同步变化，右边画出 F–h 图像。',
  cases: [['part', '部分浸入', {}], ['full', '浸没', { h: 10 }], ['float', '漂浮', { mat: 'wd', h: 8 }], ['salt', '换成盐水', { liq: 'salt', h: 10 }]],
  mount(host, ctrl, init = {}) {
    const MATS = [['al', '铝块', 2.7], ['fe', '铁块', 7.9], ['cu', '铜块', 8.9], ['wd', '木块', 0.6]];
    const LIQ = [['w', '水', 1.0], ['alc', '酒精', 0.8], ['salt', '盐水', 1.2]];
    let { mat = 'al', liq = 'w', h = 4 } = init, geom = null, rest = 0, lastH = null; // lastH：暂停时停在哪；没动过就接着往下放
    const A = 5, HB = 8, S = 100, H0 = 12, HC = 24, YB = 35, STR = 4.8, GL = 4.6; // GL：重力的箭头画多长，别的力按比例
    const rho = () => MATS.find((x) => x[0] === mat)[2], rl = () => LIQ.find((x) => x[0] === liq)[2];
    const Gw = () => rho() * A * A * HB / 1000 * G;
    const Fb = (sub) => rl() * A * A * sub / 1000 * G;
    const state = (hh = h) => {
      const g0 = Gw(); let sub = Math.min(hh, HB), slack = false;
      if (rho() < rl()) { const hf = g0 / (rl() * A * A / 1000 * G); if (sub > hf) { sub = hf; slack = hh > hf + 1e-9; } }
      const fb = Fb(sub); const rise = A * A * sub / S;
      return { g0, sub, fb, F: Math.max(0, g0 - fb), rise, slack, depth: H0 + rise };
    };
    const st = new P.Stage(host, {
      hit: (px, py, r) => { if (!geom) return null; const { PX, PY, bTop, bBot } = geom; return px > PX(-A / 2) - r && px < PX(A / 2) + r && py > PY(bTop) - r && py < PY(bBot) + r ? { py0: py, h0: h } : null; },
      move: (hd, x, y, p) => { h = T.clamp(Math.round((hd.h0 + (p.y - hd.py0) / geom.k / .75) * 10) / 10, 0, 12); lower.stop(); sh.set(h); upd(); },
      draw: (c, s) => {
        const K = s.c, Lr = split(s, .53), Ar = Lr.A, o = state(), N = '\\,\\text{N}', liqd = LIQ.find((x) => x[0] === liq);
        const k = Math.min(Ar.h / 37.4, Ar.w / 22);
        const ox = Ar.x + Math.max(12.2 * k + 6, Ar.w / 2 - .5 * k), oy = Ar.y + (Ar.h - 37.4 * k) / 2;
        const PX = (x) => ox + x * k, PY = (y) => oy + y * k;
        const surf = YB - o.depth, bBot = surf + (o.slack ? o.sub : h), bTop = bBot - HB, hookY = surf + h - HB - STR;
        geom = { k, PX, PY, bTop, bBot };
        const ln = (x0, y0, x1, y1, v) => s.markLine(PX(x0), PY(y0), PX(x1), PY(y1), v);
        const thin = (pts, col) => { c.save(); c.setLineDash([4, 4]); c.strokeStyle = col; c.lineWidth = 1; c.beginPath(); pts.forEach(([x0, y0, x1, y1]) => { c.moveTo(PX(x0), PY(y0)); c.lineTo(PX(x1), PY(y1)); ln(x0, y0, x1, y1, 2); }); c.stroke(); c.restore(); };
        // 铁架台
        c.strokeStyle = K.ink2; c.lineWidth = 4; c.beginPath(); c.moveTo(PX(-11.2), PY(YB + 1)); c.lineTo(PX(-11.2), PY(.6)); c.lineTo(PX(1), PY(.6)); c.stroke();
        c.fillStyle = K.ink2; c.fillRect(PX(-12.2), PY(YB + 1), 5 * k, 5); ln(-11.2, .6, -11.2, YB + 1); ln(-11.2, .6, 1, .6);
        // 容器与液体
        c.fillStyle = K.blue; c.globalAlpha = .15; c.fillRect(PX(-5), PY(surf), 10 * k, (YB - surf) * k); c.globalAlpha = 1;
        c.strokeStyle = K.ink; c.lineWidth = 2.2; c.beginPath(); c.moveTo(PX(-5), PY(YB - HC)); c.lineTo(PX(-5), PY(YB)); c.lineTo(PX(5), PY(YB)); c.lineTo(PX(5), PY(YB - HC)); c.stroke();
        c.strokeStyle = K.blue; c.lineWidth = 1.5; c.beginPath(); c.moveTo(PX(-5), PY(surf)); c.lineTo(PX(5), PY(surf)); c.stroke();
        ln(-5, YB - HC, -5, YB); ln(-5, YB, 5, YB); ln(5, YB - HC, 5, YB); ln(-5, surf, 5, surf);
        const rho0 = `${liqd[1]} $\\rho_{\\text{液}}=$\n$${liqd[2].toFixed(1)}\\times10^3\\,\\text{kg/m}^3$`;
        s.tag('liq', rho0, { px: [PX(5.4), PY(YB - 1.6)], fix: 'l', size: 14, color: K.blue, keep: rho0 });
        s.tag('p', `容器底 $p=\\rho_{\\text{液}}gh_{\\text{深}}${val(rl() * 1000 * G * o.depth / 100, 0)}\\,\\text{Pa}$`, { px: [PX(-.5), PY(YB + 1.5)], fix: 'c', size: 14, color: K.ink2 });
        // 测力计
        const top = hookY - 9.2, z0 = top + 1, z1 = top + 8, Fmax = o.g0 <= 5 ? 5 : o.g0 <= 10 ? 10 : 20;
        c.strokeStyle = K.ink2; c.lineWidth = 1.4; c.beginPath(); c.moveTo(PX(0), PY(.6)); c.lineTo(PX(0), PY(top)); c.stroke();
        c.fillStyle = K.bg; c.strokeStyle = K.ink; c.lineWidth = 1.8; P.rrect(c, PX(-1.3), PY(top), 2.6 * k, 8.6 * k, 5); c.fill(); c.stroke(); s.mark(PX(-1.3), PY(top), PX(1.3), PY(top + 8.6));
        c.font = `${Math.max(9, k * .55)}px ${K.sans}`; c.fillStyle = K.ink3; c.textAlign = 'right'; c.textBaseline = 'middle';
        for (let i = 0; i <= 10; i++) { const yy = PY(z0 + (z1 - z0) * i / 10); c.strokeStyle = K.ink3; c.lineWidth = 1; c.beginPath(); c.moveTo(PX(.2), yy); c.lineTo(PX(i % 2 ? .6 : .9), yy); c.stroke(); if (i % 2 === 0) c.fillText(String(Fmax * i / 10), PX(.05), yy); }
        const pyF = PY(z0 + (z1 - z0) * Math.min(1, o.F / Fmax));
        c.fillStyle = K.red; c.beginPath(); c.moveTo(PX(1.15), pyF); c.lineTo(PX(.55), pyF - 5); c.lineTo(PX(.55), pyF + 5); c.closePath(); c.fill();
        c.strokeStyle = K.ink2; c.lineWidth = 1.6; c.beginPath(); c.moveTo(PX(0), PY(top + 8.6)); c.lineTo(PX(0), PY(hookY)); c.stroke();
        s.tag('F', `$F_{\\text{示}}$\n$${tn(o.F)}${N}$`, { px: [PX(1.3), pyF], dir: 0, gap: 5, color: K.red, size: 16 });
        // 细线与物块，浸在液体里的部分就是 V排
        c.strokeStyle = K.ink2; c.lineWidth = 1.4; c.beginPath(); c.moveTo(PX(0), PY(hookY));
        if (o.slack) c.quadraticCurveTo(PX(1.6), PY((hookY + bTop) / 2 + 1), PX(0), PY(bTop)); else c.lineTo(PX(0), PY(bTop));
        c.stroke(); ln(0, hookY, 0, bTop);
        const wood = mat === 'wd', wet = Math.max(surf, bTop);
        c.fillStyle = wood ? K.amber : K.ink3; c.globalAlpha = wood ? .5 : .42; c.fillRect(PX(-A / 2), PY(bTop), A * k, HB * k);
        if (o.sub > .05) { c.fillStyle = K.blue; c.globalAlpha = .3; c.fillRect(PX(-A / 2), PY(wet), A * k, (bBot - wet) * k); } c.globalAlpha = 1;
        c.strokeStyle = K.ink; c.lineWidth = 1.8; c.strokeRect(PX(-A / 2), PY(bTop), A * k, HB * k);
        s.markPath([[-1, bTop], [1, bTop], [1, bBot], [-1, bBot], [-1, bTop]].map(([x, y]) => [PX(x * A / 2), PY(y)]));
        P.textPx(c, MATS.find((x) => x[0] === mat)[1], PX(0), PY(bTop + 1.2), { align: 'center', bold: true, c: K });
        // 三个力，箭头长短按同一比例
        const yc = bTop + HB / 2, yb = (wet + bBot) / 2, FL = (f) => GL * f / o.g0;
        c.fillStyle = K.ink; c.beginPath(); c.arc(PX(0), PY(yc), 3.5, 0, 7); c.fill();
        P.arrowPx(c, PX(0), PY(yc), PX(0), PY(yc + GL), { color: K.ink, width: 3.2, head: 11 });
        s.tag('G', `$G${val(o.g0)}${N}$`, { px: [PX(0), PY(yc + GL)], dir: -45, gap: 5, keep: '$G$' });
        if (o.F > .01) { P.arrowPx(c, PX(0), PY(bTop), PX(0), PY(bTop - FL(o.F)), { color: K.red, width: 3.2, head: 11 }); s.tag('Fl', '$F_{\\text{拉}}=F_{\\text{示}}$', { ppx: [[PX(0), PY(bTop)], [PX(0), PY(bTop - FL(o.F))]], prefer: .6, side: -1, color: K.red, size: 15, keep: '$F_{\\text{拉}}$' }); }
        if (o.sub > .05) {
          P.arrowPx(c, PX(-1.5), PY(yb), PX(-1.5), PY(yb - FL(o.fb)), { color: K.blue, width: 3.2, head: 11 });
          s.tag('Fb', `$F_{\\text{浮}}$\n$${tn(o.fb)}${N}$`, { px: [PX(-3.75), PY(yb - FL(o.fb) / 2)], center: true, color: K.blue, size: 16, keep: '$F_{\\text{浮}}$' });
          // 浸入深度量在容器外面；V排 引一条线写在右边
          thin([[-5, surf, -6.4, surf], [-A / 2, bBot, -6.4, bBot]], K.blue); P.dimPx(c, PX(-6), PY(surf), PX(-6), PY(bBot), { color: K.blue });
          s.tag('h', `$h${val(bBot - surf, 1)}\\,\\text{cm}$`, { ppx: [[PX(-6), PY(surf)], [PX(-6), PY(bBot)]], prefer: .5, side: -1, gap: 3, color: K.blue, size: 15, keep: '$h$' });
          thin([[A / 2 - .8, yb, 6, yb]], K.blue); s.tag('V', `$V_{\\text{排}}${val(A * A * o.sub, 1)}\\,\\text{cm}^3$`, { px: [PX(6), PY(yb)], dir: 0, gap: 3, color: K.blue, size: 16, keep: '$V_{\\text{排}}$' });
          thin([[5, YB - H0, 7, YB - H0], [5, surf, 7, surf]], K.ink3); s.tag('up', `液面升高\n$${tn(o.rise)}\\,\\text{cm}$`, { px: [PX(7), PY(surf + o.rise / 2)], dir: 20, gap: 4, color: K.ink2, size: 14 });
        }
        // F–h 图像
        const ymax = Math.max(o.g0, Fb(HB)) * 1.2, e = state(12), hf = e.slack ? e.sub : HB;
        const ch = chart(c, K, Lr.B, { x0: 0, x1: 12, y0: 0, y1: ymax, xl: 'h/\\text{cm}', yl: 'F/\\text{N}', xstep: 2 });
        ch.vline(hf); ch.fn((x) => state(x).F, { color: K.red, width: 2.6 }); ch.fn((x) => state(x).fb, { color: K.blue, width: 2.6 });
        ch.guide(h, o.F, K.red); ch.dot(h, o.F, K.red); ch.dot(h, o.fb, K.blue, 5);
        ch.tag('Fv', `$${tn(o.F)}$`, { pt: [h, o.F], dir: 45, gap: 8, color: K.red, size: 15 }); ch.tag('fv', `$${tn(o.fb)}$`, { pt: [h, o.fb], dir: 120, gap: 8, color: K.blue, size: 15 });
        ch.tag('F', '$F_{\\text{示}}=G-F_{\\text{浮}}$', { f: (x) => state(x).F, prefer: .62, side: 1, color: K.red, keep: '$F_{\\text{示}}$' });
        ch.tag('f', '$F_{\\text{浮}}=\\rho_{\\text{液}}gV_{\\text{排}}$', { f: (x) => state(x).fb, prefer: .62, side: 1, color: K.blue, keep: '$F_{\\text{浮}}$' });
        ch.tag('s', e.slack ? `$h${val(hf)}\\,\\text{cm}$ 起漂浮\n$F_{\\text{浮}}=G$` : '刚好浸没\n再往下浮力不变', { pts: [[hf, 0], [hf, ymax]], prefer: .5, color: K.ink2, size: 14 });
      },
    });
    P.seg(ctrl, { label: '物块（体积 200 cm³）', options: MATS.map((m) => [m[0], m[1]]), value: mat, onChange: (v) => { mat = v; upd(); } });
    P.seg(ctrl, { label: '液体', options: LIQ.map((m) => [m[0], m[1]]), value: liq, onChange: (v) => { liq = v; upd(); } });
    const lower = P.loop((dt) => { // 每秒放下 1.5 cm，一格 0.1 cm：停在哪里写出来的数都是准的
      rest += dt * 15; const n = Math.floor(rest); if (!n) return; rest -= n;
      h = lastH = Math.min(12, Math.round(h * 10 + n) / 10); sh.set(h); upd(); if (h >= 12) return false;
    });
    const bar = P.bar(ctrl);
    P.toggle(bar, lower, '慢慢往下放', { before: () => { if (h !== lastH || h >= 12) { h = 0; sh.set(0); upd(); } rest = 0; } });
    const sh = P.slider(bar, { label: '浸入深度 h', min: 0, max: 12, step: .1, value: h, unit: ' cm', onInput: (v) => { h = v; lower.stop(); upd(); } });
    const ro = P.readout(ctrl);
    P.note(ctrl, 'g 取 10 N/kg。可以上下拖动物块。物块完全浸没后，再往下放浮力不变；木块的密度比水小，会漂浮，测力计示数变为 0、细线松弛。', true);
    function upd() {
      const o = state();
      ro.set([['物体重力 G', nf(o.g0) + ' N'], ['测力计示数 F示', nf(o.F) + ' N'], ['浮力 F浮', `${nf(o.fb)} N`], ['排开液体体积 V排', nf(A * A * o.sub, 1) + ' cm³'], ['ρ液gV排', `${nf(o.fb)} N（与 F浮 相等）`], ['液体深度', nf(o.depth) + ' cm'], ['容器底受到的液体压强', nf(rl() * 1000 * G * o.depth / 100, 0) + ' Pa'], ['状态', o.slack ? '漂浮（F浮 = G）' : o.sub >= HB - 1e-9 ? '浸没' : o.sub > 0 ? '部分浸入' : '未浸入']]);
      st.draw();
    }
    upd();
    return () => { lower.stop(); st.destroy(); };
  },
});

/* ============ 4 欧姆定律与动态电路 ============ */
T.demo({
  id: 'circuit', course: 'pj', title: '欧姆定律与动态电路', kps: ['pj.ohm', 'pj.dyn', 'pj.series', 'pj.power', 'ph.closed'], formula: 'I=\\frac{U}{R}',
  desc: '串联或并联电路，拖动滑动变阻器的滑片，电表示数实时变化并标出变大变小；右边画出 R₂ 的功率曲线。',
  also: { ph: { title: '闭合电路欧姆定律', formula: 'E=U+Ir', desc: '电源有内阻：路端电压随外电阻变化；看电源的 U–I 图像和外电阻上的最大功率。' } },
  cases: [['s', '串联', {}], ['p', '并联', { mode: 'p' }], ['v2', '电压表测 R₂', { vOn: 'R2' }],
    ['emf', '路端电压', { R1: 4, r: 2, R2: 4, gsel: 'u' }, 'ph'], ['pmax', 'R₂ 功率最大', { R1: 4, r: 2, R2: 6 }, 'ph'], ['ppar', '并联', { mode: 'p', R1: 12, R2: 4, r: 1 }, 'ph']],
  mount(host, ctrl, init = {}) {
    const hi = init.cid === 'ph'; // 高中：电源写成电动势 E 和内阻 r；初中不出现内阻
    let { mode = 's', U = 6, R1 = 10, R2 = 10, r = 0, vOn = 'R1', gsel = 'p' } = init, trend = {}, geo = null;
    const E = hi ? 'E' : 'U';
    const R2max = 20; const ph = [0, 0, 0, 0];
    const calc = (r2 = R2) => {
      if (mode === 's') { const I = U / (R1 + r2 + r); return { I, U1: I * R1, U2: I * r2, P2: I * I * r2 }; }
      const rp = (R1 * r2) / (R1 + r2), I = U / (rp + r), Up = I * rp; return { I, I1: Up / R1, I2: Up / r2, Up, P2: (Up * Up) / r2 };
    };
    const loop = P.loop((dt) => { const v = calc(); const cur = mode === 's' ? [v.I, v.I, v.I, v.I] : [v.I, v.I1, v.I2, v.I]; for (let i = 0; i < 4; i++) ph[i] = (ph[i] + dt * cur[i] * 120) % 1e6; st.draw(); });
    const st = new P.Stage(host, {
      hit: (px, py, r) => (geo && Math.abs(px - geo.sx) < r + 6 && Math.abs(py - geo.sy) < r + 18 ? 'slider' : null),
      move: (_, x, y, p) => setR2(((p.x - geo.left) / geo.ew) * R2max),
      draw: (c, s) => {
        const K = s.c, Lr = split(s, .6), A = Lr.A, v = calc(), up = (k) => (trend[k] > 0 ? ' ↑' : trend[k] < 0 ? ' ↓' : ''), amp = (x) => `${val(x, 3)}\\,\\text{A}`, V = '\\,\\text{V}';
        const x0 = A.x + 56, x1 = A.x + A.w - 36, y0 = A.y + 62, y1 = A.y + A.h - (mode === 's' ? 112 : 60), ym = (y0 + y1) / 2 + (mode === 'p' ? 18 : 0);
        const ew = Math.min(104, (x1 - x0) * .24), eh = 24, cx = (x0 + x1) / 2;
        const wire = (pts) => { c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.stroke(); s.markPath(pts); };
        c.strokeStyle = K.ink; c.lineWidth = 2; c.lineJoin = 'round';
        const flow = (pts, phase) => { // 沿路径移动的电荷点
          let segs = [], tot = 0; for (let i = 1; i < pts.length; i++) { const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(L); tot += L; }
          c.save(); c.fillStyle = K.amber;
          for (let d = phase % 26; d < tot; d += 26) { let dd = d, i = 0; while (i < segs.length && dd > segs[i]) { dd -= segs[i]; i++; } if (i >= segs.length) break; const q = dd / segs[i]; c.beginPath(); c.arc(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * q, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * q, 3, 0, 7); c.fill(); }
          c.restore();
        };
        const resistor = (x, y, label) => { c.fillStyle = K.bg; c.fillRect(x - ew / 2, y - eh / 2, ew, eh); c.strokeRect(x - ew / 2, y - eh / 2, ew, eh); s.mark(x - ew / 2, y - eh / 2, x + ew / 2, y + eh / 2); P.textPx(c, label, x, y + eh / 2 + 15, { align: 'center', size: 15, c: K }); };
        const meter = (x, y, ch, val, below) => { c.beginPath(); c.arc(x, y, 17, 0, 7); c.fillStyle = K.bg; c.fill(); c.stroke(); s.mark(x - 17, y - 17, x + 17, y + 17); P.textPx(c, ch, x, y + 1, { align: 'center', bold: true, size: ch.length > 1 ? 14 : 16, c: K }); if (below) P.textPx(c, val, x, y + 30, { align: 'center', bold: true, color: K.red, c: K }); else P.textPx(c, val, x + 24, y, { bold: true, color: K.red, c: K }); };
        const cur = (x, y, dx, key, name) => { P.arrowPx(c, x, y, x + dx, y, { color: K.amber, width: 3, head: 13 }); s.tag(key, name, { ppx: [[x, y], [x + dx, y]], prefer: .5, side: dx > 0 ? 1 : -1, gap: 4, color: K.amber, keep: name }); }; // 电流方向
        const battery = () => {
          s.mark(cx - 14, y0 - 22, cx + 14, y0 + 22);
          c.fillStyle = K.bg; c.fillRect(cx - 14, y0 - 22, 28, 44);
          c.lineWidth = 2; c.beginPath(); c.moveTo(cx + 7, y0 - 18); c.lineTo(cx + 7, y0 + 18); c.stroke();
          c.lineWidth = 5; c.beginPath(); c.moveTo(cx - 7, y0 - 9); c.lineTo(cx - 7, y0 + 9); c.stroke(); c.lineWidth = 2;
          P.textPx(c, `${E} = ${nf(U)} V${hi || r ? `，r = ${nf(r)} Ω` : ''}`, cx, y0 - 34, { align: 'center', size: 14, c: K });
        };
        const rheo = (x, y) => {
          resistor(x, y, `R₂ = ${nf(R2)} Ω`);
          const left = x - ew / 2, sxp = left + (R2 / R2max) * ew, ty = y - eh / 2 - 26;
          wire([[sxp, ty], [x + ew / 2 + 14, ty], [x + ew / 2 + 14, y]]);
          P.arrowPx(c, sxp, ty, sxp, y - eh / 2, { color: K.ink, width: 2, head: 9 });
          c.beginPath(); c.arc(sxp, ty, 11, 0, 7); c.fillStyle = K.red; c.globalAlpha = .16; c.fill(); c.globalAlpha = 1;
          geo = { sx: sxp, sy: ty + 8, left, ew };
        };
        if (mode === 's') {
          const xR1 = x0 + (x1 - x0) * .3, xR2 = x0 + (x1 - x0) * .66;
          wire([[cx, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0], [cx, y0]]);
          flow([[cx + 7, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0], [cx - 7, y0]], ph[0]);
          battery(); resistor(xR1, y1, `R₁ = ${nf(R1)} Ω`); rheo(xR2, y1); cur((cx + x1) / 2 - 24, y0, 48, 'i', '$I$');
          meter(x0, (y0 + y1) / 2, 'A', nf(v.I) + ' A');
          const xv = vOn === 'R1' ? xR1 : xR2, yv = y1 + 62;
          c.strokeStyle = K.ink; wire([[xv - ew / 2 - 10, y1], [xv - ew / 2 - 10, yv], [xv + ew / 2 + 10, yv], [xv + ew / 2 + 10, y1]]);
          c.fillStyle = K.ink; [xv - ew / 2 - 10, xv + ew / 2 + 10].forEach((xx) => { c.beginPath(); c.arc(xx, y1, 3.5, 0, 7); c.fill(); });
          meter(xv, yv, 'V', nf(vOn === 'R1' ? v.U1 : v.U2) + ' V', true);
          const xm = cx + 30, yc = (y0 + y1) / 2, ri = r ? '+r' : '';
          const ar = trend.I > 0 ? '\\ \\uparrow' : trend.I < 0 ? '\\ \\downarrow' : ''; // 像黑板上那样分两行、等号对齐：一行写不下（竖屏、两位数的电阻）
          s.tag('I', `$\\begin{aligned}I&=\\dfrac{${E}}{R_1+R_2${ri}}\\\\[2pt]&=\\dfrac{${tn(U)}}{${tn(R1)}+${tn(R2)}${r ? '+' + tn(r) : ''}}${amp(v.I)}${ar}\\end{aligned}$`, { px: [xm, yc - 66], fix: 'c', color: K.amber, size: 19 });
          s.tag('sum', r ? `$U_1+U_2=${E}-Ir${val(U - v.I * r)}${V}$` : `$U_1+U_2=${P.add([v.U1, v.U2])}${V}=${E}$`, { px: [xm, yc + 14], fix: 'c', size: 17 });
          s.tag('U1', `$U_1=IR_1${val(v.U1)}${V}$${up('U1')}`, { px: [xR1, y1 - eh / 2], dir: 100, gap: 7, color: K.blue, size: 16 });
          s.tag('U2', `$U_2=IR_2${val(v.U2)}${V}$${up('U2')}`, { px: [xR2 + 8, y1 - eh / 2 - 37], dir: 90, gap: 7, color: K.teal, size: 16 });
        } else {
          const xR = x0 + (x1 - x0) * .4, xA = x0 + (x1 - x0) * .76;
          wire([[cx, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0], [cx, y0]]); wire([[x0, ym], [x1, ym]]);
          flow([[cx + 7, y0], [x1, y0], [x1, ym]], ph[0]); flow([[x1, ym], [x0, ym]], ph[1]); flow([[x1, ym], [x1, y1], [x0, y1], [x0, ym]], ph[2]); flow([[x0, ym], [x0, y0], [cx - 7, y0]], ph[3]);
          battery(); resistor(xR, ym, `R₁ = ${nf(R1)} Ω`); rheo(xR, y1);
          c.fillStyle = K.ink; [[x0, ym], [x1, ym]].forEach(([a, b]) => { c.beginPath(); c.arc(a, b, 3.5, 0, 7); c.fill(); });
          cur((cx + x1) / 2 - 24, y0, 48, 'i', '$I$'); cur(x1 - 16, ym, -42, 'i1', '$I_1$'); cur(x1 - 16, y1, -42, 'i2', '$I_2$');
          meter(x0, (y0 + ym) / 2, 'A', nf(v.I) + ' A'); meter(xA, ym, 'A₁', nf(v.I1) + ' A', true); meter(xA, y1, 'A₂', nf(v.I2) + ' A', true);
          const yv = (y0 + ym) / 2 + 20; c.strokeStyle = K.ink; wire([[xR - ew / 2 - 10, ym], [xR - ew / 2 - 10, yv], [xR + ew / 2 + 10, yv], [xR + ew / 2 + 10, ym]]);
          meter(xR, yv, 'V', nf(v.Up) + ' V', true);
          const u = hi || !r ? 'U' : 'U_{\\text{并}}'; // 高中的 U 就是路端电压
          s.tag('I', `$I=I_1+I_2=${P.add([v.I1, v.I2])}\\,\\text{A}$${up('I')}`, { px: [cx + 20, y0 + (yv - y0) * .42], fix: 'c', color: K.amber, size: 18 });
          s.tag('I1', `$I_1=\\dfrac{${u}}{R_1}${amp(v.I1)}$${up('I1')}`, { px: [xR, ym + eh / 2 + 26], dir: -90, gap: 4, color: K.blue, size: 16 });
          s.tag('I2', `$I_2=\\dfrac{${u}}{R_2}${amp(v.I2)}$${up('I2')}`, { px: [xR + 8, y1 - eh / 2 - 37], dir: 90, gap: 6, color: K.teal, size: 16 });
        }
        // 图像
        if (hi && gsel === 'u') { // 电源的 U–I 图像：纵截距 E，斜率 −r，横截距是短路电流
          const Uo = U - v.I * r, Im = r > 0 ? U / r : Math.max(1, v.I * 2), A_ = '\\,\\text{A}';
          const ch = chart(c, K, Lr.B, { x0: 0, x1: Im * 1.2, y0: 0, y1: U * 1.3, xl: 'I/\\text{A}', yl: 'U/\\text{V}', title: '电源的 U–I 图像' }), end = r > 0 ? Im : Im * 1.2; // 画到横截距为止，U 不会是负的
          ch.fn((x) => U - x * r, { color: K.ink, width: 2.6, to: end }); ch.guide(v.I, Uo, K.red); ch.dot(v.I, Uo, K.red);
          ch.tag('E', `$E=${tn(U)}${V}$`, { pt: [0, U], dir: 40, gap: 8, color: K.ink2, size: 15 });
          if (r > 0) ch.tag('sc', `短路电流\n$\\dfrac{E}{r}${val(U / r)}${A_}$`, { pt: [U / r, 0], dir: 45, gap: 8, color: K.ink2, size: 15 }); // 图线往左上走，右上角是空的
          ch.tag('pt', `$I${val(v.I, 3)}${A_}$，$U${val(Uo)}${V}$`, { pt: [v.I, Uo], dir: -40, gap: 9, color: K.red, size: 15 }); // 点的读数先占位，式子能沿着线挪
          ch.tag('f', `$U=E-Ir$，斜率 $-r=${tn(-r)}$`, { f: (x) => U - x * r, to: end, prefer: .35, side: 1, gap: 10, color: K.ink, size: 16, keep: '$U=E-Ir$' });
        } else if (mode === 's') {
          const f = (x) => calc(x).P2, ri = r ? '+r' : '', W = '\\,\\text{W}', rb = R1 + r; let pm = 0; for (let i = 0; i <= 200; i++) pm = Math.max(pm, f(R2max * i / 200));
          const ch = chart(c, K, Lr.B, { x0: 0, x1: R2max, y0: 0, y1: pm * 1.4 || 1, xl: 'R_2/\\Omega', yl: 'P_2/\\text{W}', title: 'R₂ 的电功率' });
          if (rb <= R2max) ch.vline(rb);
          ch.fn(f, { color: K.red, width: 2.6 }); ch.guide(R2, v.P2, K.red); ch.dot(R2, v.P2, K.red);
          if (rb <= R2max) ch.tag('max', `$R_2=R_1${ri}$ 时最大\n$P_{\\max}=\\dfrac{U^2}{4${r ? '(R_1+r)' : 'R_1'}}${val(f(rb), 3)}${W}$`, { pt: [rb, f(rb)], dir: 90, gap: 9, color: K.ink2, size: 15 });
          ch.tag('pt', `$P_2${val(v.P2, 3)}${W}$${up('P2')}`, { pt: [R2, v.P2], dir: -50, gap: 8, color: K.red, size: 16 });
          ch.tag('f', `$P_2=I^2R_2=\\dfrac{U^2R_2}{(R_1+R_2${ri})^2}$`, { f, prefer: .5, side: -1, gap: 12, color: K.red, size: 16, keep: '$P_2$' });
        } else {
          const at = (x) => calc(Math.max(1, x)), lim = at(1).I * 1.2, o = { prefer: .6, side: 1, gap: 8 };
          const ch = chart(c, K, Lr.B, { x0: 1, x1: R2max, y0: 0, y1: lim, xl: 'R_2/\\Omega', yl: 'I/\\text{A}', title: '电流随 R₂ 的变化' });
          ch.fn((x) => at(x).I, { color: K.amber, width: 2.6 }); ch.fn((x) => at(x).I1, { color: K.blue, width: 2 }); ch.fn((x) => at(x).I2, { color: K.teal, width: 2 });
          ch.dot(R2, v.I, K.amber); ch.dot(R2, v.I1, K.blue, 4.5); ch.dot(R2, v.I2, K.teal, 4.5);
          ch.tag('I', '$I=I_1+I_2$', { f: (x) => at(x).I, ...o, prefer: .4, color: K.amber, keep: '$I$' });
          ch.tag('1', r ? '$I_1$' : '$I_1=\\dfrac{U}{R_1}$', { f: (x) => at(x).I1, ...o, prefer: .12, side: -1, gap: 4, color: K.blue, keep: '$I_1$' });
          ch.tag('2', r ? '$I_2$' : '$I_2=\\dfrac{U}{R_2}$', { f: (x) => at(x).I2, ...o, side: -1, color: K.teal, keep: '$I_2$' });
        }
      },
    });
    function setR2(v) {
      v = T.clamp(Math.round(v * 2) / 2, mode === 'p' ? 1 : 0, R2max); if (v === R2) return;
      const a = calc(), b = calc(v); trend = {}; Object.keys(a).forEach((k) => { trend[k] = sgn(b[k] - a[k]); }); trend.R2 = sgn(v - R2);
      R2 = v; sR2.set(v); upd();
    }
    P.seg(ctrl, { label: '连接方式', options: [['s', '串联'], ['p', '并联']], value: mode, onChange: (v) => { mode = v; if (mode === 'p' && R2 < 1) { R2 = 1; sR2.set(1); } trend = {}; vBox.hidden = v !== 's'; upd(); } });
    P.slider(ctrl, { label: hi ? '电动势 E' : '电源电压 U', min: 1.5, max: 12, step: 1.5, value: U, unit: ' V', onInput: (v) => { U = v; trend = {}; upd(); } });
    P.slider(ctrl, { label: '定值电阻 R₁', min: 2, max: 20, step: 1, value: R1, unit: ' Ω', onInput: (v) => { R1 = v; trend = {}; upd(); } });
    const sR2 = P.slider(P.bar(ctrl), { label: '滑动变阻器 R₂', min: 0, max: R2max, step: .5, value: R2, unit: ' Ω', onInput: (v) => setR2(v) });
    if (hi) {
      P.slider(ctrl, { label: '电源内阻 r', min: 0, max: 5, step: .5, value: r, unit: ' Ω', onInput: (v) => { r = v; trend = {}; upd(); } });
      P.seg(ctrl, { label: '右边的图像', options: [['p', '随 R₂ 变化'], ['u', '电源的 U–I 图像']], value: gsel, onChange: (v) => { gsel = v; st.draw(); } });
    }
    const vBox = document.createElement('div'); vBox.hidden = mode !== 's'; ctrl.append(vBox);
    P.seg(vBox, { label: '电压表接在', options: [['R1', 'R₁ 两端'], ['R2', 'R₂ 两端']], value: vOn, onChange: (v) => { vOn = v; upd(); } });
    const ro = P.readout(ctrl); const why = P.note(ctrl, '', true);
    const ar = (k) => (trend[k] > 0 ? ' <span style="color:var(--red)">↑</span>' : trend[k] < 0 ? ' <span style="color:var(--blue)">↓</span>' : '');
    function upd() {
      const v = calc();
      if (mode === 's') {
        ro.set([['电流 I（电流表）', nf(v.I, 3) + ' A' + ar('I')], ['R₁ 两端电压 U₁', nf(v.U1) + ' V' + ar('U1')], ['R₂ 两端电压 U₂', nf(v.U2) + ' V' + ar('U2')], ...(hi ? [['路端电压 U = E − Ir', nf(U - v.I * r) + ' V']] : []), ['R₂ 的电功率 P₂', nf(v.P2, 3) + ' W' + ar('P2')]]);
        why.innerHTML = trend.R2 ? (trend.R2 > 0 ? '滑片右移 → R₂ 变大 → 总电阻变大 → I = U/R总 变小 → U₁ = IR₁ 变小 → U₂ = U − U₁ 变大。' : '滑片左移 → R₂ 变小 → 总电阻变小 → I 变大 → U₁ 变大 → U₂ 变小。') + (r ? '（有内阻时路端电压也随之变化）' : '') : '拖动滑片（或 R₂ 滑块），示数旁的箭头会标出变大↑还是变小↓。';
      } else {
        ro.set([['干路电流 I', nf(v.I, 3) + ' A' + ar('I')], ['R₁ 支路 I₁', nf(v.I1, 3) + ' A' + ar('I1')], ['R₂ 支路 I₂', nf(v.I2, 3) + ' A' + ar('I2')], ['并联部分电压', nf(v.Up) + ' V' + ar('Up')], ['R₂ 的电功率 P₂', nf(v.P2, 3) + ' W' + ar('P2')]]);
        why.innerHTML = r ? '有内阻时，R₂ 变化会改变路端电压，两条支路的电流都会变化。' : '电源内阻为 0 时，并联各支路电压都等于电源电压：改变 R₂ 只影响 I₂ 和干路电流，I₁ 不变。';
      }
      st.draw();
    }
    upd(); loop.start();
    return () => { loop.stop(); st.destroy(); };
  },
});

/* ============ 5 平抛运动 ============ */
T.demo({
  id: 'proj', course: 'ph', title: '平抛运动', kps: ['ph.proj', 'ph.oblique'], formula: 'x=v_0t,\\quad y=\\tfrac12gt^2',
  desc: '频闪照片式的平抛：水平匀速、竖直自由落体；速度偏角 θ 与位移偏角 α 满足 tanθ = 2tanα；也可从斜面顶端平抛，找离斜面最远点。',
  cases: [['ground', '从高处平抛', {}], ['slope', '落到斜面上', { mode: 'i', tNow: 99 }], ['far', '离斜面最远', { mode: 'i', al: 45, v0: 10, tNow: 1 }]],
  mount(host, ctrl, init = {}) {
    let { mode = 'g', v0 = 6, H = 20, al = 37, dtS = 0.2, vec = true, proj = true, tNow = 1.2 } = init;
    const geo = () => {
      if (mode === 'g') return { tE: Math.sqrt(2 * H / G), H0: H };
      const ta = Math.tan(al * D2R), tE = 2 * v0 * ta / G, drop = .5 * G * tE * tE; return { tE, H0: drop * 1.3, ta };
    };
    tNow = Math.min(tNow, geo().tE); // 99：停在落地（落到斜面上）的那一刻
    const pos = (t, g0) => [v0 * t, g0.H0 - .5 * G * t * t];
    const st = new P.Stage(host, {
      zoom: true, pan: true,
      hit: (px, py, r) => { const b = pos(tNow, geo()); return Math.hypot(st.X(b[0]) - px, st.Y(b[1]) - py) < r + 6 ? 'ball' : null; },
      move: (_, x) => pl.set(snap(x / v0, 9)),
      draw: (c, s) => {
        const K = s.c, g0 = geo(), t = tNow, span = Math.max(s.xmax - s.xmin, 1), m = '\\,\\text{m}', ms = '\\,\\text{m/s}', xE = v0 * g0.tE, yE = pos(g0.tE, g0)[1];
        const X0 = s.X(0), YH = s.Y(g0.H0), arc = (px, py, r, a, col) => { c.save(); c.strokeStyle = col; c.lineWidth = 1.5; c.beginPath(); c.arc(px, py, r, 0, a); c.stroke(); c.restore(); };
        const ext = (x1, y1, x2, y2, col) => { c.save(); c.strokeStyle = col; c.lineWidth = 1; c.globalAlpha = .55; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore(); };
        if (mode === 'g') {
          s.seg(s.xmin, 0, s.xmax, 0, { color: K.ink, width: 2 });
          c.save(); c.fillStyle = K.ink3; c.globalAlpha = .25; c.fillRect(X0 - 22, YH, 22, s.Y(0) - YH); c.restore(); s.markLine(X0 - 22, YH, X0 - 22, s.Y(0));
        } else {
          const xb = g0.H0 / g0.ta, ra = 34, A = 180 - al / 2;
          s.path([[0, g0.H0], [xb, 0], [0, 0], [0, g0.H0]], { color: K.ink, width: 2, fillArea: true, fillAlpha: .07 });
          c.save(); c.strokeStyle = K.ink2; c.lineWidth = 1.4; c.beginPath(); c.arc(s.X(xb), s.Y(0), ra, Math.PI, Math.PI + al * D2R); c.stroke(); c.restore();
          s.tag('al', `$\\alpha=${al}^\\circ$`, { px: [s.X(xb) + ra * Math.cos(A * D2R), s.Y(0) - ra * Math.sin(A * D2R)], dir: A, gap: 4, size: 16, color: K.ink2, keep: `$\\alpha=${al}^\\circ$` });
        }
        const curve = (x) => g0.H0 - .5 * G * (x / v0) ** 2;
        s.fn(curve, { from: 0, to: xE, color: K.ink3, width: 1.5, dash: [6, 5] });
        for (let tk = 0; tk <= g0.tE + 1e-9; tk += dtS) {
          const [x, y] = pos(tk, g0);
          if (proj) { s.dot(x, g0.H0, { r: 3.5, color: K.blue }); s.dot(0, y, { r: 3.5, color: K.red }); }
          s.dot(x, y, { r: 6.5, hollow: true, color: K.ink2 });
        }
        const [bx, by] = pos(t, g0), vs = Math.min(.19 * s.h / s.sy, .15 * span) / Math.max(v0, G * g0.tE), vy = G * t; // 落地时的速度箭头也画得下
        if (vec && t > .02 && (mode === 'g' || t > g0.tE - .01)) s.tag('tan', `$\\begin{aligned}\\tan\\theta&=\\dfrac{v_y}{v_0}${val(vy / v0)}\\\\[11pt]\\tan\\alpha&=\\dfrac yx${val(vy / v0 / 2)}\\\\[11pt]\\tan\\theta&=2\\tan\\alpha\\end{aligned}$`, { px: [s.w - 90, 84], center: true, gap: 0, size: 16 }); // 右上角这一块先占好，别的字绕开它
        if (proj) { s.seg(bx, by, bx, g0.H0, { color: K.blue, width: 1, dash: [3, 4] }); s.seg(bx, by, 0, by, { color: K.red, width: 1, dash: [3, 4] }); }
        // 位移：水平 x、竖直 y 的尺寸线
        const yT = YH - 24, xL = X0 - (mode === 'g' ? 40 : 18), wx = s.X(bx) - X0, wy = s.Y(by) - YH; // 太短就不标了，字会挤在一起
        if (wx > 14) {
          ext(X0, YH, X0, yT, K.blue); ext(s.X(bx), YH, s.X(bx), yT, K.blue); P.dimPx(c, X0, yT, s.X(bx), yT, { color: K.blue }); s.tag('x', `$x=v_0t${val(bx)}${m}$`, { ppx: [[X0, yT], [s.X(bx), yT]], prefer: .5, side: 1, gap: 2, color: K.blue, keep: '$x$' });
        }
        if (wy > 14) {
          ext(X0, YH, xL, YH, K.red); ext(X0, s.Y(by), xL, s.Y(by), K.red); P.dimPx(c, xL, YH, xL, s.Y(by), { color: K.red }); s.tag('y', `$y=\\frac12gt^2${val(g0.H0 - by)}${m}$`, { ppx: [[xL, YH], [xL, s.Y(by)]], prefer: .5, side: -1, gap: 3, color: K.red, keep: '$y$' });
        }
        if (mode === 'g') {
          const yB = s.Y(0) + 22; ext(X0, s.Y(0), X0, yB, K.ink2); ext(s.X(xE), s.Y(0), s.X(xE), yB, K.ink2); P.dimPx(c, X0, yB, s.X(xE), yB, { color: K.ink2 });
          s.tag('R', `水平射程 $v_0\\sqrt{2H/g}${val(xE)}${m}$`, { ppx: [[X0, yB], [s.X(xE), yB]], prefer: .5, side: -1, gap: 2, color: K.ink2, size: 16 });
          s.tag('H', `$H${val(H)}${m}$`, { ppx: [[X0, YH], [X0, s.Y(0)]], prefer: .94, side: -1, gap: 30, color: K.ink2, size: 16, keep: `$H${val(H)}${m}$` }); // 写在高台左边，不和落点的字挤
          s.tag('E', `落地 $t=\\sqrt{2H/g}${val(g0.tE)}\\,\\text{s}$`, { at: [xE, 0], dir: 30, gap: 10, color: K.ink2, size: 16 });
        } else {
          const tm = g0.tE / 2, M = pos(tm, g0), d = [Math.cos(al * D2R), -Math.sin(al * D2R)], sa = -d[1], ca = d[0];
          const k = M[0] * d[0] + (M[1] - g0.H0) * d[1], foot = [d[0] * k, g0.H0 + d[1] * k];
          s.seg(M[0], M[1], foot[0], foot[1], { color: K.amber, width: 2, dash: [6, 4] }); s.dot(M[0], M[1], { r: 4, color: K.amber }); P.rightPx(c, s.X(foot[0]), s.Y(foot[1]), [d[0], -d[1]], [M[0] - foot[0], foot[1] - M[1]], { color: K.amber });
          const far = (v0 * sa) ** 2 / (2 * G * ca), say = (v) => `${P.exact(v) ? ' ' : '约 '}$${tn(v)}${m}$`;
          s.tag('far', `离斜面最远${say(far)}（$t${val(tm)}\\,\\text{s}$）`, { at: M, dir: 40, gap: 12, color: K.amber, size: 15 });
          s.tag('E', `落点 $t=\\dfrac{2v_0\\tan\\alpha}{g}${val(g0.tE)}\\,\\text{s}$`, { at: [xE, yE], dir: 20, gap: 12, color: K.ink2, size: 16 });
          s.tag('L', `沿斜面${say(xE / ca)}`, { path: [[0, g0.H0], [xE, yE]], prefer: .55, side: -1, color: K.ink2, size: 15 });
        }
        if (vec) {
          const tip = [bx + v0 * vs, by - vy * vs], px = s.X(bx), py = s.Y(by), th = Math.atan2(vy, v0), a2 = Math.atan2(vy / 2, v0), deg = (a) => `${tn(a / D2R, 1)}^\\circ`;
          s.seg(0, g0.H0, bx, by, { color: K.amber, width: 1.6, dash: [6, 5] });
          s.arrow(bx, by, tip[0], by, { color: K.blue, width: 2.4 }); s.arrow(bx, by, bx, tip[1], { color: K.red, width: 2.4 });
          s.seg(tip[0], by, tip[0], tip[1], { color: K.ink3, width: 1, dash: [3, 4] }); s.seg(bx, tip[1], tip[0], tip[1], { color: K.ink3, width: 1, dash: [3, 4] });
          s.arrow(bx, by, tip[0], tip[1], { color: K.ink, width: 2.8 });
          s.tag('v0', `$v_0${val(v0)}${ms}$`, { path: [[bx, by], [tip[0], by]], prefer: .7, side: 1, rings: 3, color: K.blue, keep: '$v_0$' });
          if (t > .02) {
            s.tag('vy', `$v_y=gt${val(vy)}${ms}$`, { path: [[bx, by], [bx, tip[1]]], prefer: .7, side: -1, rings: 3, color: K.red, keep: '$v_y$' });
            s.tag('v', `$v${val(Math.hypot(v0, vy))}${ms}$`, { at: tip, dir: -th / D2R, gap: 8, rings: 3, keep: '$v$' });
            arc(px, py, 24, th, K.ink); s.tag('th', `$\\theta=${deg(th)}$`, { px: [px + 24 * Math.cos(th / 2), py + 24 * Math.sin(th / 2)], dir: -th / 2 / D2R, gap: 3, rings: 4, size: 15, keep: '$\\theta$' });
            if (Math.hypot(wx, wy) > 60 && (mode === 'g' || t > g0.tE - .01)) { arc(X0, YH, 34, a2, K.amber); s.tag('a2', mode === 'g' ? `$\\alpha=${deg(a2)}$` : '位移沿斜面', { px: [X0 + 34 * Math.cos(a2 / 2), YH + 34 * Math.sin(a2 / 2)], dir: -a2 / 2 / D2R, gap: 3, color: K.amber, size: 15, keep: mode === 'g' ? '$\\alpha$' : '' }); }
          }
        }
        s.tag('tr', `$y=\\dfrac{g}{2v_0^2}x^2${val(G / (2 * v0 * v0), 3)}x^2$`, { fn: curve, from: 0, to: xE, prefer: mode === 'g' ? .84 : .8, side: 1, gap: 10, color: K.ink2, size: 16 });
        if (proj) {
          if (mode === 'g' || !vec || t < g0.tE - .01) s.tag('px', '水平：相等时间，间距相等', { path: [[0, g0.H0], [xE + 120 / s.sx, g0.H0]], prefer: .72, side: 1, gap: 5, color: K.blue, size: 14, opt: true });
          s.tag('py', '竖直：间距 $1:3:5:\\cdots$', { path: [[0, g0.H0], [0, yE]], prefer: .76, side: 1, gap: 8, color: K.red, size: 14, opt: true });
        }
        s.handle(bx, by, K.red);
      },
    });
    function refit() {
      const g0 = geo(); const xr = v0 * g0.tE;
      const xmax = mode === 'g' ? xr * 1.22 + 1 : xr * 1.42, ymax = g0.H0 * 1.1, span = Math.max(xmax, ymax);
      st.setView(-span * .26, xmax, mode === 'g' ? -g0.H0 * .3 : -span * .06, ymax + span * .04, true); // 正在和原来的轨迹对比时，视野不动
      pl.setMax(); upd();
    }
    P.seg(ctrl, { label: '情形', options: [['g', '从高处平抛落地'], ['i', '从斜面顶端平抛']], value: mode, onChange: (v) => { mode = v; hBox.hidden = v !== 'g'; aBox.hidden = v !== 'i'; refit(); } });
    P.slider(ctrl, { label: '初速度 v₀', min: 1, max: 20, step: .5, value: v0, unit: ' m/s', onInput: (v) => { v0 = v; refit(); } });
    const hBox = document.createElement('div'); hBox.hidden = mode !== 'g'; ctrl.append(hBox);
    P.slider(hBox, { label: '抛出点高度 H', min: 1, max: 45, step: 1, value: H, unit: ' m', onInput: (v) => { H = v; refit(); } });
    const aBox = document.createElement('div'); aBox.hidden = mode !== 'i'; ctrl.append(aBox);
    P.slider(aBox, { label: '斜面倾角 α', min: 15, max: 60, step: 1, value: al, fmt: (v) => v + '°', onInput: (v) => { al = v; refit(); } });
    P.seg(ctrl, { label: '频闪间隔', options: [[0.1, '0.1 s'], [0.2, '0.2 s'], [0.5, '0.5 s']], value: dtS, onChange: (v) => { dtS = v; st.draw(); } });
    const pl = player(ctrl, { t0: tNow, max: () => geo().tE, speed: () => .6, onChange: (t) => { tNow = t; upd(); } });
    P.check(ctrl, { label: '速度分解与偏角 θ、α', value: vec, onChange: (v) => { vec = v; st.draw(); } });
    P.check(ctrl, { label: '水平、竖直方向的投影（频闪点）', value: proj, onChange: (v) => { proj = v; st.draw(); } });
    const ro = P.readout(ctrl);
    P.note(ctrl, 'g 取 10 m/s²。蓝点间距相等（水平匀速），红点间距 1 : 3 : 5…（自由落体）。拖动小球可停在任意时刻。', true);
    function upd() {
      const g0 = geo(), t = tNow, x = v0 * t, y = .5 * G * t * t, vy = G * t;
      const rows = [['t', nf(t) + ' s'], ['水平位移 x = v₀t', nf(x) + ' m'], ['下落高度 y = ½gt²', nf(y) + ' m'], ['速度 v', nf(Math.hypot(v0, vy)) + ' m/s'], ['tanθ = v_y / v₀', nf(vy / v0, 3)], ['tanα = y / x', t > 0 ? nf(y / x, 3) : '—'], ['tanθ ÷ tanα', t > 0 ? '2' : '—']];
      if (mode === 'g') rows.push(['落地时间 √(2H/g)', nf(g0.tE) + ' s'], ['水平射程', nf(v0 * g0.tE) + ' m']);
      else { const sa = Math.sin(al * D2R), ca = Math.cos(al * D2R); rows.push(['落到斜面 t = 2v₀tanα/g', nf(g0.tE) + ' s'], ['落点距抛出点', nf(v0 * g0.tE / ca) + ' m'], ['离斜面最远距离（t/2 时）', nf((v0 * sa) ** 2 / (2 * G * ca)) + ' m']); }
      ro.set(rows); st.draw();
    }
    refit();
    return () => { pl.stop(); st.destroy(); };
  },
});

/* ============ 6 带电粒子在磁场中的运动 ============ */
T.demo({
  id: 'magnet', course: 'ph', title: '带电粒子在磁场中的运动', kps: ['ph.mfly', 'ph.combo'], formula: 'qvB=m\\frac{v^2}{r},\\quad r=\\frac{mv}{qB},\\quad T=\\frac{2\\pi m}{qB}',
  desc: '选磁场边界（全空间、单边界、条形、圆形），拖动入射点和速度方向；用“旋转圆”“放缩圆”找临界轨迹。',
  cases: [['half', '单边界', {}], ['all', '全空间', { region: 'all' }], ['strip', '条形磁场', { region: 'strip' }], ['circle', '圆形磁场', { region: 'circle' }], ['rot', '旋转圆', { fam: 'rot' }], ['scale', '放缩圆', { region: 'strip', fam: 'scale' }]],
  mount(host, ctrl, init = {}) {
    let { region = 'half', into = true, pos = true, v = 4, B = 1, d = 4, Rc = 3, fam = 'one' } = init, fly = -1; // fly：发射出去的粒子走了多远，-1：没在飞
    const PRE = { all: [[0, -2], 0], half: [[0, -3], 60], strip: [[0, -2], 30], circle: [[-7, 0], 0] };
    let S = init.S || [...PRE[region][0]], phi = init.phi ?? PRE[region][1];
    const plen = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; };
    const along = (pts, L) => { // 沿轨迹走 L 到哪里，和走过的那一段
      for (let i = 1, acc = 0; i < pts.length; i++) {
        const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (acc + l >= L) { const k = l ? (L - acc) / l : 0, q = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; return { q, done: [...pts.slice(0, i), q] }; }
        acc += l;
      }
      return null;
    };
    const shoot = P.loop((dt) => { fly += dt * v * 1.2; st.draw(); });
    const land = () => { fly = -1; shoot.stop(); };
    const inField = (x, y) => region === 'all' || (region === 'half' && x > 0) || (region === 'strip' && x > 0 && x < d) || (region === 'circle' && x * x + y * y < Rc * Rc);
    const rad = () => v / B, wdir = () => (pos ? 1 : -1) * (into ? 1 : -1);
    function trace(sx, sy, angDeg, r) { // 场内走圆弧、场外走直线；过边界那一步二分到边界上，圆心角和时间才准
      const w = wdir(), ds = Math.min(.04, r / 60), pts = [[sx, sy]]; let x = sx, y = sy, a = angDeg * D2R, entry = null, exit = null, arc = 0, after = 0;
      const step = (f, h) => { if (!f) return [x + Math.cos(a) * h, y + Math.sin(a) * h, a]; const am = a + w * h / (2 * r), q = 2 * r * Math.sin(h / (2 * r)); return [x + Math.cos(am) * q, y + Math.sin(am) * q, a + w * h / r]; };
      let f = inField(x + Math.cos(a + w * 1e-3) * 1e-3, y + Math.sin(a + w * 1e-3) * 1e-3); if (f) entry = [x, y, a]; // 从边界上（包括沿着边界）射入也算进入
      for (let n = 0; n < 9000; n++) {
        let h = f && region === 'all' ? Math.min(ds, 2 * Math.PI * r - arc) : ds, p = step(f, h); const cross = inField(p[0], p[1]) !== f;
        if (cross) { let lo = 0, hi = h; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2, q = step(f, m); if (inField(q[0], q[1]) === f) lo = m; else hi = m; } h = f ? lo : hi; p = step(f, h); }
        if (f) arc += h; else if (exit) after += h;
        [x, y, a] = p;
        if (cross) { f = !f; if (f) entry = entry || p; else exit = exit || p; }
        if (cross || n % 2 === 0) pts.push([x, y]);
        if (region === 'all' && arc >= 2 * Math.PI * r - 1e-9) break;
        if (Math.abs(x) > 40 || Math.abs(y) > 40 || after > 30) break;
      }
      pts.push([x, y]);
      return { pts, entry, exit, arc, w };
    }
    const st = new P.Stage(host, {
      zoom: true, pan: true, onGrab: () => land(),
      hit: (px, py, r) => {
        const tip = [S[0] + 2.2 * Math.cos(phi * D2R), S[1] + 2.2 * Math.sin(phi * D2R)];
        if (Math.hypot(st.X(tip[0]) - px, st.Y(tip[1]) - py) < r + 4) return 'dir';
        if (Math.hypot(st.X(S[0]) - px, st.Y(S[1]) - py) < r + 4) return 'S';
        return null;
      },
      move: (hd, x, y) => {
        if (hd === 'S') { let nx = Math.round(x * 4) / 4, ny = Math.round(y * 4) / 4; if ((region === 'half' || region === 'strip') && Math.abs(nx) < .4) nx = 0; S = [nx, ny]; }
        else phi = Math.round(Math.atan2(y - S[1], x - S[0]) / D2R / 5) * 5;
        upd();
      },
      under: (c, s) => {
        const sp = 44 / s.sx, at = [];
        for (let x = (Math.ceil(s.xmin / sp) + .5) * sp; x < s.xmax; x += sp) for (let y = (Math.ceil(s.ymin / sp) + .5) * sp; y < s.ymax; y += sp) if (inField(x, y)) at.push([s.X(x), s.Y(y)]);
        field(c, s, into, at);
      },
      draw: (c, s) => {
        const K = s.c, r = rad();
        c.save(); c.fillStyle = K.blue; c.globalAlpha = .06;
        if (region === 'all') c.fillRect(0, 0, s.w, s.h);
        if (region === 'half') c.fillRect(s.X(0), 0, Math.max(0, s.w - s.X(0)), s.h);
        if (region === 'strip') c.fillRect(s.X(0), 0, s.X(d) - s.X(0), s.h);
        if (region === 'circle') { c.beginPath(); c.arc(s.X(0), s.Y(0), Rc * s.sx, 0, 7); c.fill(); }
        c.restore();
        const bd = { color: K.ink2, width: 1.8 };
        if (region === 'half') s.seg(0, s.ymin, 0, s.ymax, bd);
        if (region === 'strip') { s.seg(0, s.ymin, 0, s.ymax, bd); s.seg(d, s.ymin, d, s.ymax, bd); }
        if (region === 'circle') s.circle(0, 0, Rc, bd);
        if (fam === 'rot') for (let k = -12; k <= 12; k++) if (k) s.path(trace(S[0], S[1], phi + k * 7.5, r).pts, { color: K.ink3, width: 1.1, alpha: .6 });
        if (fam === 'scale') [.25, .5, .75, 1.25, 1.5, 2, 3].forEach((m) => s.path(trace(S[0], S[1], phi, r * m).pts, { color: K.ink3, width: 1.1, alpha: .6 }));
        const tr = trace(S[0], S[1], phi, r), dir = [Math.cos(phi * D2R), Math.sin(phi * D2R)], blue = { color: K.blue, width: 1.3, dash: [5, 4] };
        let run = null; // 粒子飞到哪里，轨迹就描到哪里；飞出画面（全空间里转完一圈接着转）就停
        if (fly >= 0) {
          const L = plen(tr.pts); if (region === 'all' && L > 0) fly %= L;
          run = along(tr.pts, fly);
          if (!run || run.q[0] < s.xmin - 1 || run.q[0] > s.xmax + 1 || run.q[1] < s.ymin - 1 || run.q[1] > s.ymax + 1) { run = null; land(); }
        }
        s.path(tr.pts, { color: K.red, width: 2.8, alpha: run ? .22 : 1 });
        if (run) s.path(run.done, { color: K.red, width: 2.8 });
        // 磁场和边界
        const Bt = `$B${val(B)}$，${into ? '垂直纸面向里' : '垂直纸面向外'}`, Bo = { color: K.ink2, size: 16, keep: Bt };
        if (region === 'circle') { // 半径 R 画在轨迹让开的那一侧
          let a = -60 * D2R; if (tr.entry) { const [x, y, q] = tr.entry, e = Math.atan2(-(y + tr.w * r * Math.cos(q)), -(x - tr.w * r * Math.sin(q))), a1 = e + 70 * D2R, a2 = e - 70 * D2R; a = Math.cos(a1) >= Math.cos(a2) ? a1 : a2; }
          const q = [Rc * Math.cos(a), Rc * Math.sin(a)]; s.tag('B', Bt, { at: [Rc * .71, Rc * .71], dir: 45, gap: 8, ...Bo }); s.seg(0, 0, ...q, { color: K.ink3, width: 1.2, dash: [4, 4] }); s.dot(0, 0, { r: 2.5, color: K.ink3 });
          s.tag('R', `$R${val(Rc)}$`, { path: [[0, 0], q], prefer: .6, gap: 3, color: K.ink2, size: 15, keep: `$R${val(Rc)}$` });
        }
        else s.tag('B', Bt, { px: region === 'strip' ? [s.X(d) + 12, 26] : [s.w - 12, 26], fix: region === 'strip' ? 'l' : 'r', ...Bo });
        if (region === 'strip') { const y = s.h - 34; P.dimPx(c, s.X(0), y, s.X(d), y, { color: K.ink2 }); s.tag('d', `$d${val(d)}$`, { ppx: [[s.X(0), y], [s.X(d), y]], prefer: .5, side: 1, gap: 2, color: K.ink2, size: 16, keep: `$d${val(d)}$` }); }
        s.arrow(S[0], S[1], S[0] + 2.2 * dir[0], S[1] + 2.2 * dir[1], { color: K.ink, width: 2.6 });
        s.handle(S[0], S[1], K.red); s.handle(S[0] + 2.2 * dir[0], S[1] + 2.2 * dir[1], K.ink);
        s.tag('q', `$${pos ? '+' : '-'}q$`, { at: S, dir: phi + 180, gap: 9, color: K.red, size: 18, keep: `$${pos ? '+' : '-'}q$` });
        s.tag('v', `$v${val(v)}$`, { at: [S[0] + 2.2 * dir[0], S[1] + 2.2 * dir[1]], dir: phi, gap: 9, keep: '$v$' });
        if (tr.entry) {
          const [ex, ey, ea] = tr.entry, cx = ex - tr.w * r * Math.sin(ea), cy = ey + tr.w * r * Math.cos(ea), a0 = Math.atan2(ey - cy, ex - cx), sw = tr.arc / r * tr.w, at = (a, k) => [cx + k * Math.cos(a), cy + k * Math.sin(a)];
          const pts = (k, n = 48) => Array.from({ length: n + 1 }, (_, i) => at(a0 + sw * i / n, k)), done = tr.exit || region === 'all';
          // 圆心、半径、圆心角
          s.dot(cx, cy, { r: 4, color: K.blue }); s.tag('O', "$O'$", { at: [cx, cy], dir: (a0 + sw / 2) / D2R + 180, gap: 5, color: K.blue, size: 18, keep: "$O'$" });
          s.seg(cx, cy, ex, ey, blue); if (tr.exit) s.seg(cx, cy, tr.exit[0], tr.exit[1], blue);
          s.tag('r', `$r=\\dfrac{mv}{qB}${val(r)}$`, { path: tr.exit ? [tr.exit, [cx, cy], [ex, ey]] : [[cx, cy], [ex, ey]], prefer: tr.exit ? .25 : .5, side: -tr.w, rings: 3, color: K.blue, keep: '$r$' });
          if (tr.exit) { const k = Math.min(30 / s.sx, r * .45); s.path(pts(k), { color: K.amber, width: 2 }); s.tag('th', `$\\theta${val(Math.abs(sw) / D2R, 1)}^\\circ$`, { at: at(a0 + sw / 2, k), dir: (a0 + sw / 2) / D2R, gap: 4, rings: 4, color: K.amber, keep: '$\\theta$' }); }
          // 洛伦兹力指向圆心
          const fL = Math.min(1.5, r * .75), fe = [ex + (cx - ex) / r * fL, ey + (cy - ey) / r * fL]; s.arrow(ex, ey, ...fe, { color: K.amber, width: 2.8 }); s.tag('F', '$F=qvB$', { at: fe, path: [[ex, ey], fe], prefer: .8, dir: Math.atan2(fe[1] - ey, fe[0] - ex) / D2R + 60 * tr.w, gap: 5, rings: 3, color: K.amber, keep: '$F$' });
          // 运动方向、时间、射出时的速度
          const A = at(a0 + sw * .3, r), T1 = at(a0 + sw * .3 + tr.w * .12, r); P.arrowPx(c, s.X(A[0]), s.Y(A[1]), s.X(T1[0]), s.Y(T1[1]), { color: K.red, width: 2.6, head: 12 });
          if (done) s.tag('t', tr.exit ? `$t=\\dfrac{\\theta}{360^\\circ}T${val(tr.arc / v)}$` : `$T=\\dfrac{2\\pi m}{qB}${val(tr.arc / v)}$`, { path: pts(r), prefer: region === 'circle' ? .5 : .6, side: -tr.w, gap: 8, color: K.red, size: 16 });
          if (tr.exit) { const [x, y, a] = tr.exit; s.arrow(x, y, x + 1.8 * Math.cos(a), y + 1.8 * Math.sin(a), { color: K.ink, width: 2.6 }); s.dot(x, y, { r: 4.5, color: K.red }); s.tag('v2', '射出 $v$', { at: [x + 1.8 * Math.cos(a), y + 1.8 * Math.sin(a)], dir: a / D2R, gap: 6, size: 16, keep: '$v$' }); }
          // 一族轨迹的圆心在哪里
          if (fam !== 'one' && Math.hypot(ex - S[0], ey - S[1]) < .1) {
            if (fam === 'rot') { s.circle(S[0], S[1], r, { color: K.blue, width: 1.2, dash: [2, 5] }); s.tag('loc', '圆心都在这个圆上', { path: Array.from({ length: 61 }, (_, i) => [S[0] + r * Math.cos(i * Math.PI / 30), S[1] + r * Math.sin(i * Math.PI / 30)]), prefer: .3, color: K.blue, size: 15, opt: true }); }
            else { const n = [-tr.w * dir[1], tr.w * dir[0]], far = [S[0] + n[0] * 30, S[1] + n[1] * 30]; s.seg(S[0], S[1], ...far, { color: K.blue, width: 1.2, dash: [2, 5] }); s.tag('loc', '圆心都在这条直线上', { path: [S, far], prefer: .7, color: K.blue, size: 15, opt: true }); }
          }
        }
        if (run) s.dot(run.q[0], run.q[1], { r: 7, color: K.red });
      },
    });
    st.setView(-10, 10, -7, 7);
    P.toggle(P.bar(ctrl), shoot, '发射粒子', { before: () => { if (fly < 0) fly = 0; } });
    P.seg(ctrl, { label: '磁场区域', options: [['all', '全空间'], ['half', '单边界'], ['strip', '条形'], ['circle', '圆形']], value: region, onChange: (vv) => { region = vv; S = [...PRE[vv][0]]; phi = PRE[vv][1]; dBox.hidden = vv !== 'strip'; cBox.hidden = vv !== 'circle'; land(); upd(); } });
    P.seg(ctrl, { label: '磁场方向', options: [['in', '垂直纸面向里 ×'], ['out', '向外 •']], value: into ? 'in' : 'out', onChange: (vv) => { into = vv === 'in'; upd(); } });
    P.seg(ctrl, { label: '粒子电性', options: [['p', '正电荷'], ['n', '负电荷']], value: pos ? 'p' : 'n', onChange: (vv) => { pos = vv === 'p'; upd(); } });
    P.slider(ctrl, { label: '速度 v', min: 1, max: 10, step: .5, value: v, onInput: (vv) => { v = vv; upd(); } });
    P.slider(ctrl, { label: '磁感应强度 B', min: .5, max: 3, step: .1, value: B, onInput: (vv) => { B = vv; upd(); } });
    const dBox = document.createElement('div'); dBox.hidden = region !== 'strip'; ctrl.append(dBox);
    P.slider(dBox, { label: '磁场宽度 d', min: 1, max: 8, step: .5, value: d, onInput: (vv) => { d = vv; upd(); } });
    const cBox = document.createElement('div'); cBox.hidden = region !== 'circle'; ctrl.append(cBox);
    P.slider(cBox, { label: '圆形区域半径 R', min: 1, max: 6, step: .5, value: Rc, onInput: (vv) => { Rc = vv; upd(); } });
    P.seg(ctrl, { label: '轨迹', options: [['one', '单个粒子'], ['rot', '旋转圆'], ['scale', '放缩圆']], value: fam, onChange: (vv) => { fam = vv; upd(); } });
    const ro = P.readout(ctrl);
    P.note(ctrl, '拖动红点（入射点）和黑色箭头（速度方向）。取 m/q = 1，长度单位任意。旋转圆：速度大小相同、方向不同；放缩圆：方向相同、速度大小不同。', true);
    function upd() {
      const r = rad(), T0 = 2 * Math.PI / B, tr = trace(S[0], S[1], phi, r), ang = tr.arc / r;
      ro.set([['半径 r = mv/(qB)', nf(r)], ['周期 T = 2πm/(qB)', nf(T0)], ['旋转方向', tr.w > 0 ? '逆时针' : '顺时针'], ['偏转角（圆心角）', tr.entry && (tr.exit || region === 'all') ? nf(ang / D2R, 1) + '°' : '—'], ['在磁场中运动的时间', tr.entry ? `${nf(tr.arc / v)}（${nf(ang / (2 * Math.PI), 3)} T）` : '没有进入磁场']]);
      st.draw();
    }
    upd();
    return () => { shoot.stop(); st.destroy(); };
  },
});

/* ============ 7 传送带与板块 ============ */
/* 传送带、板块都是一段段匀变速接起来的，每段直接用公式算：共速、离开、停下的时刻都是准确值，和手算的一样。
   out 每 0.01 s 记一行，每段的终点另记一行。最多算到 15 s。 */
const TMAX = 15;
const track = (out, t0, dur, f) => { for (let k = Math.floor(t0 * 100 + 1e-6) + 1; k / 100 < t0 + dur - 1e-9; k++) out.push([k / 100, ...f(k / 100 - t0)]); out.push([t0 + dur, ...f(dur)]); };
function simBelt(o) { // 每行：时刻、位置（0 是左端或底端）、速度、相对滑动的路程
  const th = o.th ? o.th * D2R : 0, gs = G * Math.sin(th), fm = o.mu * G * Math.cos(th), canStick = gs <= fm + 1e-12, out = [[0, o.x0, o.v0, 0]];
  let t = 0, x = o.x0, v = o.v0, rel = 0, tC = null, tOut = null, side = null;
  const reach = (a, X) => { // 走到 X 处还要多久；刚好到那里就停住的，不算走到
    const d = X - x; if (Math.abs(a) < 1e-12) return Math.abs(v) > 1e-12 && d / v > 1e-9 ? d / v : Infinity;
    const D = v * v + 2 * a * d; if (D < 1e-9) return Infinity;
    return Math.min(...[-1, 1].map((k) => (-v + k * Math.sqrt(D)) / a).filter((q) => q > 1e-9), Infinity);
  };
  while (t < TMAX && tOut === null) {
    const dv = v - o.u, same = Math.abs(dv) < 1e-9, a = !same ? -gs - sgn(dv) * fm : canStick ? 0 : fm - gs, go = Math.abs(v) > 1e-9 ? v : a;
    if (same && canStick && tC === null) tC = t;
    if (go > 1e-12 && x > o.L - 1e-9) { tOut = t; side = 'end'; break; }
    if (go < -1e-12 && x < 1e-9) { tOut = t; side = 'start'; break; }
    const ends = [[TMAX - t, ''], [reach(a, o.L), 'end'], [reach(a, 0), 'start'], [!same && a * dv < -1e-12 ? -dv / a - 1e-10 : Infinity, 'same']].sort((p, q) => p[0] - q[0]), what = ends[0][1], dur = what === 'same' ? -dv / a : ends[0][0];
    track(out, t, dur, (q) => [x + v * q + a * q * q / 2, v + a * q, rel + Math.abs(dv * q + a * q * q / 2)]);
    const last = out.at(-1); t = last[0]; x = last[1]; v = last[2]; rel = last[3];
    if (what === 'same') { v = last[2] = o.u; if (tC === null) tC = t; } else if (what) { tOut = t; side = what; } else break;
  }
  return { out, tC, tOut, side, canStick };
}
function simBoard(o) { // 每行：时刻、物块的位移和速度、木板的位移和速度、相对滑动的路程
  const a1 = o.mu1 * G, f1 = a1 * o.m, f2 = o.mu2 * (o.m + o.M) * G, still = f1 <= f2 + 1e-12, a2 = still ? 0 : (f1 - f2) / o.M, k = a1 + a2; // still：木板推不动
  const out = [[0, 0, o.v0, 0, 0, 0]], off = o.v0 * o.v0 / (2 * k) > o.L + 1e-9, t1 = (o.v0 - (off ? Math.sqrt(o.v0 * o.v0 - 2 * k * o.L) : 0)) / k;
  track(out, 0, t1, (q) => [o.v0 * q - a1 * q * q / 2, o.v0 - a1 * q, a2 * q * q / 2, a2 * q, o.v0 * q - k * q * q / 2]);
  if (off || still) return { out, still, tC: null, tOff: off ? t1 : null, tStop: off ? null : t1 };
  const [, xb, , xB, vc, rel] = out.at(-1), a = o.mu2 * G, dur = a > 0 ? Math.min(vc / a, TMAX - t1) : TMAX - t1; // 共速以后一起减速
  track(out, t1, dur, (q) => { const s = vc * q - a * q * q / 2, v = vc - a * q; return [xb + s, v, xB + s, v, rel]; });
  return { out, still, tC: t1, tOff: null, tStop: a > 0 && vc / a < TMAX - t1 + 1e-9 ? t1 + dur : null };
}
T.demo({
  id: 'belt', course: 'ph', title: '传送带与板块模型', kps: ['ph.belt', 'ph.board', 'ph.n2', 'ph.graph'], formula: 'Q=f\\cdot\\Delta x_{\\text{相对}}',
  desc: '水平、倾斜传送带和板块模型：自动判断摩擦力方向和能否共速，同步画 v–t 图像，阴影面积就是相对滑动的距离。',
  cases: [['h', '水平传送带', {}], ['back', '反向滑上', { v0: -6 }], ['up', '倾斜·向上', { mode: 'i', mu: .8 }], ['down', '倾斜·向下', { mode: 'i', start: 't', u: -4 }],
    ['same', '板块·共速', { mode: 'b' }], ['slide', '滑离木板', { mode: 'b', LB: 3 }], ['smooth', '地面光滑', { mode: 'b', mu2: 0 }]],
  mount(host, ctrl, init = {}) {
    let { mode = 'h', u = 4, v0 = 0, mu = .4, L = 8, th = 30, start = 'b', M = 2, vb0 = 6, mu1 = .4, mu2 = .1, LB = 6, tNow = .5 } = init, sim = null;
    const m = 1;
    const run = () => {
      if (mode === 'b') sim = { board: true, ...simBoard({ m, M, v0: vb0, mu1, mu2, L: LB }) };
      else if (mode === 'h') sim = simBelt({ u, v0, mu, L, x0: v0 > 0 || (v0 === 0 && u >= 0) ? 0 : L });
      else sim = simBelt({ u, v0: start === 'b' ? Math.abs(v0) : -Math.abs(v0), mu, L, th, x0: start === 'b' ? 0 : L });
    };
    const at = (t) => {
      const o = sim.out; let lo = 0, hi = o.length - 1; if (t >= o[hi][0]) return o[hi];
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (o[mid][0] <= t) lo = mid; else hi = mid; }
      const a = o[lo], b = o[hi], k = (t - a[0]) / ((b[0] - a[0]) || 1); return a.map((x, i) => x + (b[i] - x) * k);
    };
    const tEnd = () => sim.out[sim.out.length - 1][0];
    let chartRef = null;
    const phases = (i) => { // 第 i 列速度的图线：斜率不变的一段算一段
      const o = sim.out, out = [];
      for (let n = 1; n < o.length; n++) {
        const dt = o[n][0] - o[n - 1][0], p = out.at(-1); if (dt < 1e-6) continue; const a = (o[n][i] - o[n - 1][i]) / dt;
        if (p && Math.abs(a - p.a) < 1e-4) p.t1 = o[n][0]; else out.push({ t0: o[n - 1][0], t1: o[n][0], v0: o[n - 1][i], a });
      }
      return out.filter((p) => p.t1 - p.t0 > .04);
    };
    const vTex = (v, p) => { // 一段 v–t 图线的表达式
      const b = tn(p.v0), k = tn(Math.abs(p.a)); if (k === '0') return v + val(p.v0);
      return `${v}${[p.a, p.v0, p.t0].every((x) => P.exact(x)) ? '=' : '\\approx '}${b === '0' ? '' : b}${p.a < 0 ? '-' : b === '0' ? '' : '+'}${k === '1' ? '' : k}${tn(p.t0) === '0' ? 't' : `(t-${tn(p.t0)})`}`;
    };
    const ms2 = '\\,\\text{m/s}^2', ms1 = '\\,\\text{m/s}', NN = '\\,\\text{N}', mm = '\\,\\text{m}';
    const within = (s, A) => (key, src, o) => s.tag(key, src, { lim: [A.x + 4, A.y + 4, A.x + A.w + 4, A.y + A.h - 2], ...o }); // 左边的图，字不要伸到右边的图像里
    function drawBelt(c, s, K, A, cur) {
      const x = cur[1], v = cur[2], incl = mode === 'i', a = incl ? th * D2R : 0, pr = 16, tag = within(s, A);
      const kx = Math.min((A.w - 110) / (L * Math.cos(a)), incl ? (A.h - 250) / (L * Math.sin(a)) : 1e9);
      const len = L * kx, ox = A.x + (A.w - len * Math.cos(a)) / 2, oy = A.y + A.h / 2 + len * Math.sin(a) / 2 + (incl ? 20 : 10);
      const tp = (px, py) => [ox + px * Math.cos(a) + py * Math.sin(a), oy - px * Math.sin(a) + py * Math.cos(a)];
      if (incl) {
        c.save(); c.strokeStyle = K.ink3; c.lineWidth = 1.4; c.beginPath(); const g1 = tp(0, pr + 4); c.moveTo(g1[0] - 20, g1[1]); c.lineTo(tp(len, 0)[0] + 20, g1[1]); c.stroke();
        c.setLineDash([4, 4]); const tt = tp(len, pr + 4); c.beginPath(); c.moveTo(tt[0], tt[1]); c.lineTo(tt[0], g1[1]); c.stroke(); c.restore(); s.markLine(g1[0] - 20, g1[1], tt[0] + 20, g1[1], 2);
        P.anglePx(c, g1[0], g1[1], 42, -a, 0, { color: K.ink2 }); s.tag('th', `$\\theta=${th}^\\circ$`, { px: [g1[0] + 42 * Math.cos(a / 2), g1[1] - 42 * Math.sin(a / 2)], dir: th / 2, gap: 4, color: K.ink2, size: 16, keep: `$\\theta=${th}^\\circ$` });
      }
      const bs = 30, bx = x * kx, rel = Math.abs(v - u) > 1e-3, slip = rel || (incl && !sim.canStick), fd = rel ? -sgn(v - u) : incl ? 1 : 0, held = !slip && incl;
      c.save(); c.translate(ox, oy); c.rotate(-a);
      c.strokeStyle = K.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -pr); c.lineTo(len, -pr); c.arc(len, 0, pr, -Math.PI / 2, Math.PI / 2); c.lineTo(0, pr); c.arc(0, 0, pr, Math.PI / 2, Math.PI * 1.5); c.stroke();
      [0, len].forEach((px) => { c.strokeStyle = K.ink2; c.lineWidth = 1.4; c.beginPath(); c.arc(px, 0, pr - 5, 0, 7); c.stroke(); c.fillStyle = K.ink2; c.beginPath(); c.arc(px, 0, 3, 0, 7); c.fill(); });
      const off = ((u * tNow * kx) % 24 + 24) % 24; c.strokeStyle = K.ink3; c.lineWidth = 1.5;
      for (let p = off; p < len; p += 24) { c.beginPath(); c.moveTo(p, -pr); c.lineTo(p - 5, -pr + 5); c.stroke(); }
      for (let p = len - off; p > 0; p -= 24) { c.beginPath(); c.moveTo(p, pr); c.lineTo(p + 5, pr - 5); c.stroke(); }
      c.fillStyle = K.red; c.globalAlpha = .85; c.fillRect(bx - bs / 2, -pr - bs, bs, bs); c.globalAlpha = 1;
      if (Math.abs(v) > .05) P.arrowPx(c, bx, -pr - bs - 12, bx + v * 11, -pr - bs - 12, { color: K.red, width: 2.6, head: 10 });
      if (Math.abs(u) > .05) P.arrowPx(c, len / 2 - u * 6, pr + 18, len / 2 + u * 6, pr + 18, { color: K.blue, width: 2.6, head: 10 });
      if (slip || held) P.arrowPx(c, bx + fd * bs / 2, -pr - 5, bx + fd * (bs / 2 + 40), -pr - 5, { color: K.amber, width: 3, head: 11 });
      if (!incl) P.dimPx(c, 0, pr + 62, len, pr + 62, { color: K.ink2 });
      c.restore();
      s.markPath([tp(0, -pr), tp(len, -pr)]); s.markPath([tp(0, pr), tp(len, pr)]); const b1 = tp(bx, -pr - bs / 2); s.mark(b1[0] - bs / 2, b1[1] - bs / 2, b1[0] + bs / 2, b1[1] + bs / 2, 10);
      // 受力和加速度的算式
      const cs = incl ? '\\cos\\theta' : '', sn = G * Math.sin(a), fr = mu * G * Math.cos(a), acc = slip ? fd * fr - sn : 0, way = incl ? (acc > 0 ? '沿斜面向上' : '沿斜面向下') : acc > 0 ? '向右' : '向左';
      const aTex = !incl ? '\\mu g' : fd < 0 ? 'g\\sin\\theta+\\mu g\\cos\\theta' : acc > 0 ? '\\mu g\\cos\\theta-g\\sin\\theta' : 'g\\sin\\theta-\\mu g\\cos\\theta';
      const ub = `传送带 $u${val(u)}${ms1}$`, Lt = `$L${val(L)}${mm}$`, vt = `$v${val(v)}${ms1}$`, up = [bx, -pr - bs - 18];
      if (incl) { // 斜着放的传送带把字隔开了：多往外找几圈
        const gone = sim.tOut !== null && sim.tOut < .05, why = sim.side === 'end' ? '被传送带向上带离顶端' : u > 0 ? '$\\mu g\\cos\\theta<g\\sin\\theta$，带不上去' : '直接从底端滑走';
        tag('u', `传送带 ${Lt}\n$u${val(u)}${ms1}$`, { px: tp(len / 2 + 30, pr + 28), dir: -45, gap: 8, rings: 3, color: K.blue, size: 16, keep: `传送带 ${Lt}\n$u${val(u)}${ms1}$` });
        if (!gone) tag('v', vt, { px: tp(bx + (Math.abs(v) > .05 ? v * 11 : 0), -pr - bs - 12), dir: v < -.05 ? 180 + th : th + 30, gap: 6, color: K.red, keep: '$v$' });
        if (slip || held) tag('f', slip ? `$f=\\mu mg${cs}${val(fr * m)}${NN}$` : `静摩擦力\n$f=mg\\sin\\theta${val(sn * m)}${NN}$`, { px: tp(bx + fd * (bs / 2 + 40), -pr - 5), dir: fd > 0 ? 90 : 180, gap: 6, rings: 5, color: K.amber, size: 16, keep: '$f$' });
        tag('a', gone ? `一放上去就${why.startsWith('$') ? '滑走：\n' : '\n'}${why}` : slip ? `$a=${aTex}$\n$${val(Math.abs(acc))}${ms2}$，${way}` : '$a=0$，与传送带\n一起匀速', { px: tp(...up), dir: 90 + th, gap: 8, rings: 6, color: K.red });
      } else {
        tag('v', `${vt}\n${slip ? `$a=${aTex}${val(Math.abs(acc))}${ms2}$，${way}` : '$a=0$，与传送带一起匀速'}`, { px: tp(...up), dir: 90, gap: 6, color: K.red, keep: '$v$' });
        if (slip) tag('f', `$f=\\mu mg${val(fr * m)}${NN}$`, { px: tp(bx + fd * (bs / 2 + 40), -pr - 5), dir: fd > 0 ? 10 : 170, gap: 6, color: K.amber, size: 16, keep: '$f$' });
        tag('u', ub, { px: tp(len / 2, pr + 24), dir: -90, gap: 2, color: K.blue, size: 16, keep: ub }); tag('L', Lt, { ppx: [tp(0, pr + 62), tp(len, pr + 62)], prefer: .5, side: -1, gap: 3, color: K.ink2, size: 16, keep: Lt });
      }
    }
    function drawBoard(c, s, K, A, cur) {
      const [t, xb, vb, xB, vB] = cur, last = sim.out[sim.out.length - 1], slip = Math.abs(vb - vB) > 1e-3, f1 = mu1 * m * G, f2 = mu2 * (m + M) * G, done = sim.tStop !== null && t >= sim.tStop - 1e-6;
      const maxX = Math.max(LB, last[3] + LB, last[1] + 1) + .5, k = (A.w - 60) / maxX, gx = A.x + 30, gy = A.y + A.h * .52;
      c.strokeStyle = K.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(A.x + 10, gy); c.lineTo(A.x + A.w - 10, gy); c.stroke(); s.markLine(A.x + 10, gy, A.x + A.w - 10, gy);
      c.strokeStyle = K.ink3; c.lineWidth = 1; for (let px = A.x + 14; px < A.x + A.w - 10; px += 12) { c.beginPath(); c.moveTo(px, gy); c.lineTo(px - 7, gy + 7); c.stroke(); }
      const bh = 24, bl = gx + xB * k, s0 = 34, kx = gx + xb * k;
      c.fillStyle = K.blue; c.globalAlpha = .22; c.fillRect(bl, gy - bh, LB * k, bh); c.globalAlpha = 1; c.strokeStyle = K.blue; c.lineWidth = 1.6; c.strokeRect(bl, gy - bh, LB * k, bh); s.mark(bl, gy - bh, bl + LB * k, gy, 4);
      c.fillStyle = K.red; c.globalAlpha = .85; c.fillRect(kx, gy - bh - s0, s0, s0); c.globalAlpha = 1; s.mark(kx, gy - bh - s0, kx + s0, gy - bh, 10);
      if (vb > .05) P.arrowPx(c, kx + s0 / 2, gy - bh - s0 - 12, kx + s0 / 2 + vb * 11, gy - bh - s0 - 12, { color: K.red, width: 2.6, head: 10 });
      if (vB > .05) P.arrowPx(c, bl + LB * k / 2, gy - bh / 2, bl + LB * k / 2 + Math.max(16, vB * 16), gy - bh / 2, { color: K.blue, width: 2.6, head: 10 });
      // 摩擦力：物块受木板的，木板受物块的和地面的
      if (slip) { P.arrowPx(c, kx, gy - bh - 6, kx - 40, gy - bh - 6, { color: K.amber, width: 3, head: 11 }); P.arrowPx(c, kx + s0, gy - bh + 6, kx + s0 + 40, gy - bh + 6, { color: K.amber, width: 3, head: 11 }); }
      const fg = slip ? (vB > 1e-3 ? f2 : Math.min(f1, f2)) : done ? 0 : f2;
      if (fg > 1e-6) P.arrowPx(c, bl + 4, gy - 5, bl - 24, gy - 5, { color: K.amber, width: 3, head: 11 });
      const a2 = (f1 - f2) / M, still = slip && vB < 1e-3 && f1 <= f2, A2 = slip ? (still ? 0 : a2) : done ? 0 : -mu2 * G;
      s.tag('v', `物块 $m=${m}\\,\\text{kg}$，$v_1${val(vb)}${ms1}$\n${slip ? `$a_1=\\mu_1g${val(mu1 * G)}${ms2}$，向左` : done ? '停下' : `与木板一起，$a=\\mu_2g${val(mu2 * G)}${ms2}$，向左`}`, { px: [kx + s0 / 2, gy - bh - s0 - 18], dir: 80, gap: 6, color: K.red, size: 16, keep: `物块 $m=${m}\\,\\text{kg}$` });
      if (slip) s.tag('f1', `$f_1=\\mu_1mg${val(f1)}${NN}$`, { px: [kx - 40, gy - bh - 6], dir: 160, gap: 6, color: K.amber, size: 15, keep: '$f_1$' });
      if (slip) s.tag('f1b', "$f_1'=f_1$", { px: [kx + s0 + 40, gy - bh + 6], dir: 40, gap: 4, color: K.amber, size: 15, keep: "$f_1'$" });
      if (fg > 1e-6) s.tag('f2', still ? `地面静摩擦 $=f_1'$` : `$f_2=\\mu_2(M+m)g${val(f2)}${NN}$`, { px: [bl - 4, gy + 4], dir: -45, gap: 6, color: K.amber, size: 15, keep: '$f_2$' });
      const sg = a2 < 0 ? '\\mu_2(M+m)g-\\mu_1mg' : '\\mu_1mg-\\mu_2(M+m)g';
      s.tag('M', `木板 $M${val(M)}\\,\\text{kg}$，$v_2${val(vB)}${ms1}$${slip ? (still ? '\n$\\mu_1mg\\le\\mu_2(M+m)g$，不动' : `\n$a_2=\\dfrac{${sg}}{M}${val(Math.abs(A2))}${ms2}$，${a2 < 0 ? '向左' : '向右'}`) : ''}`, { px: [A.x + A.w * .54, gy + 78], center: true, color: K.blue, size: 16, keep: `木板 $M${val(M)}\\,\\text{kg}$` });
      if (cur[5] > .02) { // 物块相对木板滑了多远
        const y = gy - bh - s0 - 84; c.save(); c.strokeStyle = K.ink2; c.lineWidth = 1; c.globalAlpha = .5; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(bl, gy - bh); c.lineTo(bl, y); c.moveTo(kx, gy - bh - s0); c.lineTo(kx, y); c.stroke(); c.restore();
        P.dimPx(c, bl, y, kx, y, { color: K.ink2 }); s.tag('dx', `$\\Delta x_{\\text{相对}}${val(cur[5])}${mm}$`, { ppx: [[bl, y], [kx, y]], prefer: .5, side: 1, gap: 3, color: K.ink2, size: 16, keep: '$\\Delta x$' });
      }
    }
    const st = new P.Stage(host, {
      hit: (px, py) => (chartRef && chartRef.has(px, py) ? 'chart' : null),
      move: (_, x, y, p) => pl.set(chartRef.at(p.x)),
      draw: (c, s) => {
        if (!sim) return;
        const K = s.c, Lr = split(s, .55), cur = at(tNow), board = sim.board;
        if (board) drawBoard(c, s, K, Lr.A, cur); else drawBelt(c, s, K, Lr.A, cur);
        const o = sim.out, te = Math.max(1, tEnd() + .2);
        const vals = o.flatMap((rr) => (board ? [rr[2], rr[4]] : [rr[2], u]));
        const lo = Math.min(0, ...vals), hi = Math.max(.5, ...vals), pad = (hi - lo) * .22 || 1;
        const ch = chart(c, K, Lr.B, { x0: 0, x1: te, y0: lo < 0 ? lo - pad : 0, y1: hi + pad, xl: 't/\\text{s}', yl: 'v/(\\text{m}\\cdot\\text{s}^{-1})' });
        chartRef = ch;
        const A1 = o.map((rr) => [rr[0], rr[2]]), B1 = o.map((rr) => [rr[0], board ? rr[4] : u]), pA = phases(2), pB = board ? phases(4) : [{ t0: 0, t1: tEnd(), v0: u, a: 0 }];
        ch.band(A1, B1, K.amber, .25);
        ch.line(B1, { color: K.blue, width: 2.2 }); ch.line(A1, { color: K.red, width: 2.6 });
        if (sim.tC !== null) { ch.vline(sim.tC); ch.tag('tC', `$t${val(sim.tC)}\\,\\text{s}$ 共速`, { pts: [[sim.tC, lo], [sim.tC, hi + pad]], prefer: .95, side: -1, color: K.ink2, size: 14 }); }
        ch.dot(Math.min(tNow, tEnd()), cur[2], K.red); ch.dot(Math.min(tNow, tEnd()), board ? cur[4] : u, K.blue, 4.5);
        // 每一段图线的表达式；共速以后重合的就只写一次
        const seg = (p) => [[p.t0, p.v0], [p.t1, p.v0 + p.a * (p.t1 - p.t0)]], both = (p) => pA.some((q) => Math.abs(q.t0 - p.t0) < .05 && Math.abs(q.v0 - p.v0) < .05 && Math.abs(q.a - p.a) < .05);
        pA.forEach((p, i) => {
          const one = i && pB.some((q) => q.t1 > p.t0 + .05 && Math.abs(q.v0 + q.a * (p.t0 - q.t0) - p.v0) < .05 && Math.abs(q.a - p.a) < .05), e = vTex(one ? 'v' : board ? 'v_1' : 'v', p);
          ch.tag('a' + i, `${i ? (one ? (e.includes('(') ? '共速后\n' : '共速后 ') : '') : '物块：'}$${e}$`, { pts: seg(p), prefer: one ? .75 : .5, gap: 7, color: K.red, size: 16, keep: i ? '' : '物块' });
        });
        pB.forEach((p, i) => { if (i && both(p)) return; ch.tag('b' + i, `${i ? '' : board ? '木板：' : '传送带：'}$${vTex(board ? 'v_2' : 'u', p)}$`, { pts: seg(board || !sim.canStick || sim.tC === null ? p : { ...p, t1: sim.tC }), prefer: board ? .5 : sim.canStick ? .3 : .8, gap: 7, color: K.blue, size: 16, keep: i ? '' : board ? '木板' : '传送带' }); });
        // 阴影面积
        const dx = o.at(-1)[board ? 5 : 3], f = board ? mu1 * m * G : mu * m * G * Math.cos(mode === 'i' ? th * D2R : 0), tc = sim.tC ?? tEnd(), zA = at(0), zC = at(tc);
        if (dx > .01) ch.tag('S', `阴影 $=\\Delta x_{\\text{相对}}${val(dx)}${mm}$\n$Q=f\\,\\Delta x_{\\text{相对}}${val(f * dx)}\\,\\text{J}$`, { area: [[0, zA[2]], [tc, zC[2]], [tc, board ? zC[4] : u], [0, board ? zA[4] : u]], pts: [[tc * .5, lo], [te, lo], [te, hi + pad]], prefer: .2, color: K.amber, size: 15 });
      },
    });
    const reset = () => { run(); pl.setMax(); pl.set(Math.min(.5, tEnd() * .3), true); };
    const typical = (U, MU) => { u = U; mu = MU; v0 = 0; uS.set(U); vS.set(0); muS.set(MU); reset(); }; // 换模型时摆成这一类题最常见的样子
    const incl0 = () => (start === 'b' ? typical(4, .8) : typical(-4, .4));
    P.seg(ctrl, { label: '模型', options: [['h', '水平传送带'], ['i', '倾斜传送带'], ['b', '板块']], value: mode, onChange: (vv) => { mode = vv; beltBox.hidden = vv === 'b'; boardBox.hidden = vv !== 'b'; incBox.hidden = vv !== 'i'; if (vv === 'h') typical(4, .4); else if (vv === 'i') incl0(); else reset(); } });
    const beltBox = document.createElement('div'); beltBox.className = 'stack'; beltBox.hidden = mode === 'b'; ctrl.append(beltBox);
    const incBox = document.createElement('div'); incBox.className = 'stack'; incBox.hidden = mode !== 'i';
    const uS = P.slider(beltBox, { label: '传送带速度 u（正：向右 / 沿斜面向上）', min: -6, max: 6, step: .5, value: u, unit: ' m/s', onInput: (vv) => { u = vv; reset(); } });
    const vS = P.slider(beltBox, { label: '物块初速度 v₀', min: -6, max: 6, step: .5, value: v0, unit: ' m/s', onInput: (vv) => { v0 = vv; reset(); } });
    beltBox.append(incBox);
    P.seg(incBox, { label: '物块放在', options: [['b', '底端（向上运动）'], ['t', '顶端（向下运动）']], value: start, onChange: (vv) => { start = vv; incl0(); } });
    P.slider(incBox, { label: '倾角 θ', min: 10, max: 45, step: 1, value: th, fmt: (vv) => vv + '°', onInput: (vv) => { th = vv; reset(); } });
    const muS = P.slider(beltBox, { label: '动摩擦因数 μ', min: .1, max: 1, step: .05, value: mu, onInput: (vv) => { mu = vv; reset(); } });
    P.slider(beltBox, { label: '传送带长度 L', min: 2, max: 16, step: 1, value: L, unit: ' m', onInput: (vv) => { L = vv; reset(); } });
    const boardBox = document.createElement('div'); boardBox.className = 'stack'; boardBox.hidden = mode !== 'b'; ctrl.append(boardBox);
    P.slider(boardBox, { label: '木板质量 M（物块 m = 1 kg）', min: .5, max: 4, step: .5, value: M, unit: ' kg', onInput: (vv) => { M = vv; reset(); } });
    P.slider(boardBox, { label: '物块初速度 v₀', min: 1, max: 8, step: .5, value: vb0, unit: ' m/s', onInput: (vv) => { vb0 = vv; reset(); } });
    P.slider(boardBox, { label: '物块与木板 μ₁', min: .1, max: .6, step: .05, value: mu1, onInput: (vv) => { mu1 = vv; reset(); } });
    P.slider(boardBox, { label: '木板与地面 μ₂', min: 0, max: .3, step: .05, value: mu2, onInput: (vv) => { mu2 = vv; reset(); } });
    P.slider(boardBox, { label: '木板长度', min: 1, max: 10, step: .5, value: LB, unit: ' m', onInput: (vv) => { LB = vv; reset(); } });
    run();
    const pl = player(ctrl, { t0: tNow, max: tEnd, speed: () => .7, onChange: (t) => { tNow = t; upd(); } });
    const ro = P.readout(ctrl);
    P.note(ctrl, 'g 取 10 m/s²。阴影是两条 v–t 图线之间的面积，等于相对滑动的路程；摩擦生热 Q = f·Δx相对。可以在图像上拖动查看任意时刻。', true);
    function upd() {
      if (!sim) return; const cur = at(tNow);
      if (mode !== 'b') {
        const fmx = mu * G * Math.cos(mode === 'i' ? th * D2R : 0), tan = Math.tan(th * D2R);
        const rows = [['物块速度', nf(cur[2]) + ' m/s'], ['物块位置', `距${mode === 'i' ? '底端' : '左端'} ${nf(cur[1])} m`], ['共速时刻', sim.tC !== null ? nf(sim.tC) + ' s' : '未共速'], ['离开传送带', sim.tOut !== null ? `${nf(sim.tOut)} s，从${sim.side === 'end' ? (mode === 'i' ? '顶端' : '右端') : (mode === 'i' ? '底端' : '左端')}离开` : '—'], ['相对滑动路程 Δx', nf(cur[3]) + ' m'], [`摩擦生热 Q = μmg${mode === 'i' ? 'cosθ' : ''}·Δx`, nf(fmx * m * cur[3]) + ' J']];
        if (mode === 'i') rows.splice(2, 0, ['μ 与 tanθ', `μ = ${nf(mu)} ${mu >= tan ? '≥' : '<'} tanθ = ${nf(tan, 3)}（${mu >= tan ? '共速后一起匀速' : '共速后继续相对下滑'}）`]);
        ro.set(rows);
      } else {
        ro.set([['物块速度', nf(cur[2]) + ' m/s'], ['木板速度', nf(cur[4]) + ' m/s'], ['共速时刻', sim.tC !== null ? nf(sim.tC) + ' s' : sim.still ? '木板没有动' : '未共速'], ['物块相对木板滑动', nf(cur[5]) + ' m'], ['摩擦生热 Q₁ = μ₁mg·Δx', nf(mu1 * m * G * cur[5]) + ' J'], ['结局', sim.tOff !== null ? `${nf(sim.tOff)} s 时物块从木板右端滑落` : sim.still ? '木板始终不动，物块在木板上停下' : mu2 ? '共速后一起减速直到停止' : '共速后一起匀速运动']]);
      }
      st.draw();
    }
    upd();
    return () => { pl.stop(); st.destroy(); };
  },
});

/* ============ 8 机械波 ============ */
T.demo({
  id: 'wave', course: 'ph', title: '机械波：波形图与振动图', kps: ['ph.wave', 'ph.wavex', 'ph.shm'], formula: 'v=\\frac{\\lambda}{T}=\\lambda f',
  desc: '上面是某一时刻的波形（一串质点），下面是质点 P 的振动图像；判断质点振动方向与波的传播方向。',
  cases: [['right', '向右传播', {}], ['left', '向左传播', { dir: -1 }], ['quarter', 'T/4 后的波形', { ghost: true }]],
  mount(host, ctrl, init = {}) {
    let { A = 5, lam = 4, Tp = 2, dir = 1, xp = 2.5, tNow = 0, ghost = false } = init, C1 = null;
    const y = (x, t) => A * Math.sin(2 * Math.PI * (x / lam - dir * t / Tp));
    const vy = (x, t) => -dir * (2 * Math.PI / Tp) * A * Math.cos(2 * Math.PI * (x / lam - dir * t / Tp));
    const mod = (a, n) => ((a % n) + n) % n, cm = '\\,\\text{cm}', wTex = () => piTex(4, Math.round(2 * Tp)) + ' t'; // ωt；λ、T、x 都是 0.5 的整数倍，系数能写成 π 的分数
    const phi = () => { const d = Math.round(2 * lam), k = Math.round(4 * xp), q = mod(dir > 0 ? d - k : k, 2 * d), n = q > d ? q - 2 * d : q; return n ? (n > 0 ? '+' : '') + piTex(n, d) : ''; }; // P 的初相，取在 (−π, π]
    const st = new P.Stage(host, {
      hit: (px, py, r) => (C1 && Math.abs(px - C1.X(xp)) < r + 6 && C1.has(px, py) ? 'P' : null),
      move: (_, x, yy, p) => { xp = T.clamp(Math.round(C1.at(p.x) * 2) / 2, 0, 12); sx.set(xp); upd(); },
      draw: (c, s) => {
        const K = s.c, top = { x: 0, y: 0, w: s.w, h: s.h * .56 }, bot = { x: 0, y: s.h * .56 + 4, w: s.w, h: s.h * .44 - 4 }, base = { y0: -12, y1: 12, yl: 'y/\\text{cm}', ystep: 5, rm: 88, left: true };
        const ext = (x1, y1, x2, y2, col) => { c.save(); c.strokeStyle = col; c.lineWidth = 1; c.globalAlpha = .6; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore(); };
        const span = (key, tex, name, x1, x2, yc, yl, col) => { // 两个相邻波峰（谷）之间的距离
          ext(x1, yc, x1, yl, col); ext(x2, yc, x2, yl, col); P.dimPx(c, x1, yl, x2, yl, { color: col }); s.tag(key, tex, { ppx: [[x1, yl], [x2, yl]], prefer: .5, side: yl < yc ? 1 : -1, gap: 2, color: col, keep: name });
        };
        const c1 = chart(c, K, top, { id: 'w', x0: 0, x1: 12, xl: 'x/\\text{m}', xstep: 1, title: `t = ${nf(tNow)} s 时的波形`, ...base }), X = c1.X, Y = c1.Y; C1 = c1;
        // 波速
        const hx = c1.x0 + 206, hy = c1.y0 - 15; P.arrowPx(c, dir > 0 ? hx : hx + 62, hy, dir > 0 ? hx + 62 : hx, hy, { color: K.blue, width: 2.4, head: 10 });
        s.tag('vw', `波速 $v=\\frac{\\lambda}{T}${val(lam / Tp)}\\,\\text{m/s}$`, { px: [hx + 72, hy], fix: 'l', color: K.blue, size: 16, keep: '传播方向' });
        if (ghost) { c1.fn((x) => y(x, tNow + Tp / 4), { color: K.blue, width: 1.6, dash: [6, 5] }); s.tag('g', '$T/4$ 后', { px: [X(mod(lam * (.75 + dir * (tNow / Tp + .25)), lam)), Y(-A)], dir: -90, gap: 7, color: K.blue, size: 15, keep: '$T/4$ 后' }); }
        c1.fn((x) => y(x, tNow), { color: K.ink, width: 2.4 });
        for (let x = 0; x <= 12 + 1e-9; x += .5) { c.beginPath(); c.arc(X(x), Y(y(x, tNow)), 3.6, 0, 7); c.fillStyle = K.ink2; c.fill(); }
        // 波长：相邻两个波峰；波长太长、右边放不下时改用波谷
        let xc = mod(lam * (.25 + dir * tNow / Tp), lam), up = 1; if (xc + lam > 12 + 1e-6) { up = -1; xc = mod(xc + lam / 2, lam); }
        span('lam', `$\\lambda${val(lam)}\\,\\text{m}$`, '$\\lambda$', X(xc), X(xc + lam), Y(up * A), Y(up * A) - up * 16, K.teal);
        // 振幅
        const xa = c1.x1 + 12; ext(c1.x0, Y(A), xa, Y(A), K.ink3); P.dimPx(c, xa, c1.ay, xa, Y(A), { color: K.ink2 }); s.tag('A', `$A=${A}${cm}$`, { px: [xa + 7, (c1.ay + Y(A)) / 2], fix: 'l', color: K.ink2, size: 15, keep: '$A$' });
        s.tag('fx', `$y=${A}\\sin\\left(${piTex(4, Math.round(2 * lam))} x${dir > 0 ? '-' : '+'}${wTex()}\\right)${cm}$`, { px: [c1.x1 - 116, Y(-A) + 28], center: true, gap: 4 });
        // 质点 P
        const yp = y(xp, tNow), vp = vy(xp, tNow), vmax = 2 * Math.PI * A / Tp, px = X(xp), py = Y(yp);
        c.save(); c.strokeStyle = K.red; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(px, c1.ay); c.lineTo(px, py); c.stroke(); c.restore();
        if (Math.abs(vp) > vmax * .03) { const ty = py - vp / vmax * 46; P.arrowPx(c, px + 16, py, px + 16, ty, { color: K.red, width: 2.4, head: 9 }); s.tag('vp', '振动方向', { px: [px + 16, ty], dir: vp > 0 ? 40 : -40, gap: 5, color: K.red, size: 14 }); }
        c.beginPath(); c.arc(px, py, 7, 0, 7); c.fillStyle = K.red; c.fill(); s.mark(px - 7, py - 7, px + 7, py + 7, 10);
        s.tag('P', '$P$', { px: [px, py], dir: 135, gap: 10, color: K.red, size: 18, keep: '$P$' });
        // P 的振动图像
        const c2 = chart(c, K, bot, { id: 'p', x0: 0, x1: 2 * Tp, xl: 't/\\text{s}', title: `质点 P（x = ${nf(xp)} m）的振动图像`, ...base });
        c2.fn((t) => y(xp, t), { color: K.red, width: 2.4 });
        const tc = mod(dir * Tp * (xp / lam - .25), Tp); span('T', `$T${val(Tp)}\\,\\text{s}$`, '$T$', c2.X(tc), c2.X(tc + Tp), c2.Y(A), c2.Y(A) - 14, K.teal);
        s.tag('fp', `$y=${A}\\sin\\left(${wTex()}${phi()}\\right)${cm}$`, { px: [c2.x1 - 116, c2.Y(-A) + 26], center: true, gap: 4, color: K.red });
        const tm = tNow % (2 * Tp); c2.guide(tm, yp, K.red); c2.dot(tm, yp, K.red); c2.tag('now', `此刻 $y${val(yp)}${cm}$`, { pt: [tm, yp], dir: 30, gap: 9, color: K.red, size: 15 });
      },
    });
    P.slider(ctrl, { label: '振幅 A', min: 2, max: 10, step: 1, value: A, unit: ' cm', onInput: (v) => { A = v; upd(); } });
    P.slider(ctrl, { label: '波长 λ', min: 2, max: 8, step: .5, value: lam, unit: ' m', onInput: (v) => { lam = v; upd(); } });
    P.slider(ctrl, { label: '周期 T', min: .5, max: 4, step: .5, value: Tp, unit: ' s', onInput: (v) => { Tp = v; pl.setMax(); upd(); } });
    P.seg(ctrl, { label: '传播方向', options: [[1, '沿 x 轴正方向 →'], [-1, '← 沿 x 轴负方向']], value: dir, onChange: (v) => { dir = v; upd(); } });
    const sx = P.slider(ctrl, { label: '质点 P 的位置（可拖动）', min: 0, max: 12, step: .5, value: xp, unit: ' m', onInput: (v) => { xp = v; upd(); } });
    const pl = player(ctrl, { t0: tNow, max: () => 2 * Tp, wrap: true, speed: () => .5, onChange: (t) => { tNow = t; upd(); }, extra: [['+T/4', () => pl.set(tNow + Tp / 4)]] });
    P.check(ctrl, { label: '画出 T/4 后的波形（虚线）', value: ghost, onChange: (v) => { ghost = v; st.draw(); } });
    const ro = P.readout(ctrl);
    P.note(ctrl, '同侧法：在波形图上，表示传播方向的箭头和表示质点振动方向的箭头画在波形的同一侧。也可以用“上下坡”：沿传播方向看，上坡的质点向下振，下坡的向上振。', true);
    function upd() {
      const yp = y(xp, tNow), vp = vy(xp, tNow);
      ro.set([['波速 v = λ/T', nf(lam / Tp) + ' m/s'], ['频率 f = 1/T', nf(1 / Tp) + ' Hz'], ['P 的位移', nf(yp) + ' cm'], ['P 此刻的振动方向', Math.abs(vp) < 1e-6 ? '速度为零（在最大位移处）' : vp > 0 ? '沿 y 轴正方向（向上）' : '沿 y 轴负方向（向下）']]);
      st.draw();
    }
    upd();
    return () => { pl.stop(); st.destroy(); };
  },
});

/* ============ 9 导体棒切割磁感线 ============ */
T.demo({
  id: 'rod', course: 'ph', title: '导体棒切割磁感线', kps: ['ph.rod', 'ph.faraday', 'ph.lenz', 'ph.ampere'], formula: 'E=BLv,\\quad I=\\frac{BLv}{R},\\quad F_{\\text{安}}=\\frac{B^2L^2v}{R}',
  desc: '光滑导轨上的导体棒：给初速度或用恒力拉动，看电流方向（右手定则）、安培力（阻碍相对运动）以及 v–t、I–t、a–t 图像。',
  cases: [['v', '给初速度', {}], ['F', '恒力拉动', { mode: 'F' }], ['q', '由 I–t 图求电荷量', { gsel: 'i', tNow: 3 }]],
  mount(host, ctrl, init = {}) {
    let { mode = 'v', B = 1, Lr = 1, R = 2, m = .5, v0 = 6, F = 2, into = true, gsel = 'v', tNow = 1 } = init, CH = null;
    const tau = () => m * R / (B * B * Lr * Lr), vm = () => F * R / (B * B * Lr * Lr);
    const vAt = (t) => (mode === 'v' ? v0 * Math.exp(-t / tau()) : vm() * (1 - Math.exp(-t / tau())));
    const xAt = (t) => (mode === 'v' ? v0 * tau() * (1 - Math.exp(-t / tau())) : vm() * (t - tau() * (1 - Math.exp(-t / tau()))));
    const aAt = (t) => (mode === 'v' ? -vAt(t) / tau() : (F - B * B * Lr * Lr * vAt(t) / R) / m);
    const tEnd = () => 5 * tau(), geo = (A) => ({ xr0: A.x + 84, xr1: A.x + A.w - 76, yt: A.y + Math.min(A.h * .24, Math.max(88, A.h / 2 - 200)), yb: A.y + Math.max(A.h * .76, Math.min(A.h - 84, A.h / 2 + 200)) }); // 导轨的位置；画布矮的时候上下少留白，框里才写得下
    const st = new P.Stage(host, {
      hit: (px, py) => (CH && CH.has(px, py) ? 'chart' : null),
      move: (_, x, y, p) => pl.set(CH.at(p.x)),
      under: (c, s) => {
        const { xr0, xr1, yt, yb } = geo(split(s, .55).A), at = []; for (let x = xr0 + 30; x < xr1 - 8; x += 38) for (let y = yt + 22; y < yb - 10; y += 38) at.push([x, y]);
        field(c, s, into, at);
      },
      draw: (c, s) => {
        const K = s.c, Lp = split(s, .55), A = Lp.A, t = tNow, v = vAt(t), x = xAt(t), E = B * Lr * v, I = E / R, fa = B * I * Lr, aa = aAt(t), pull = mode === 'F';
        const vref = pull ? vm() : v0, Imax = B * Lr * vref / R, Fref = pull ? F : B * Imax * Lr, ms2 = '\\,\\text{m/s}^2', ms = '\\,\\text{m/s}';
        const { xr0, xr1, yt, yb } = geo(A), ym = (yt + yb) / 2, tag = (key, src, o) => s.tag(key, src, { lim: [A.x + 4, A.y + 4, A.x + A.w + 4, A.y + A.h - 2], ...o }); // 字不要伸到右边的图像里
        const xmax = Math.max(xAt(tEnd()), 1e-6), rx = xr0 + 116 + Math.min(1, x / xmax) * (xr1 - xr0 - 150);
        c.strokeStyle = K.ink; c.lineWidth = 3; c.beginPath(); c.moveTo(xr0, yt); c.lineTo(xr1, yt); c.moveTo(xr0, yb); c.lineTo(xr1, yb); c.stroke();
        c.lineWidth = 2; c.beginPath(); c.moveTo(xr0, yt); c.lineTo(xr0, ym - 22); c.moveTo(xr0, ym + 22); c.lineTo(xr0, yb); c.stroke();
        c.fillStyle = K.bg; c.fillRect(xr0 - 10, ym - 22, 20, 44); c.strokeRect(xr0 - 10, ym - 22, 20, 44);
        s.markPath([[xr1, yt], [xr0, yt], [xr0, yb], [xr1, yb]]); s.mark(xr0 - 10, ym - 22, xr0 + 10, ym + 22);
        c.strokeStyle = K.amber; c.lineWidth = 7; c.beginPath(); c.moveTo(rx, yt - 12); c.lineTo(rx, yb + 12); c.stroke(); s.mark(rx - 4, yt - 12, rx + 4, yb + 12);
        const Bt = `$B${val(B)}\\,\\text{T}$，${into ? '垂直纸面向里' : '垂直纸面向外'}`, Rt = `$R${val(R)}\\,\\Omega$`, Lt = `$L${val(Lr)}\\,\\text{m}$`, given = { color: K.ink2, size: 16 };
        tag('B', Bt, { px: [xr0, Math.max(A.y + 14, yt - 66)], fix: 'l', ...given, keep: Bt }); tag('R', Rt, { px: [xr0 - 15, ym], fix: 'r', ...given, color: K.ink, keep: Rt });
        P.dimPx(c, xr1 + 13, yt, xr1 + 13, yb, { color: K.ink2 }); tag('L', Lt, { px: [xr1 + 20, ym + 22], fix: 'l', ...given, size: 15, keep: Lt });
        // 感应电流；导体棒相当于电源，电流从 + 端流出
        if (I > Imax * .01) {
          const ccw = into ? 1 : -1, mx = (xr0 + rx) / 2, sign = { align: 'center', bold: true, size: 18, color: K.red, c: K };
          c.save(); c.globalAlpha = .4 + .6 * Math.min(1, I / (Imax || 1)); const arr = (x1, y1, x2, y2) => P.arrowPx(c, x1, y1, x2, y2, { color: K.red, width: 2.4, head: 10 });
          arr(rx + 14, ym + 16 * ccw, rx + 14, ym - 16 * ccw); arr(mx + 16 * ccw, yt - 14, mx - 16 * ccw, yt - 14); arr(mx - 16 * ccw, yb + 14, mx + 16 * ccw, yb + 14); arr(xr0 + 20, ym - 14 * ccw, xr0 + 20, ym + 14 * ccw); c.restore();
          P.textPx(c, into ? '+' : '−', rx - 14, yt - 15, sign); P.textPx(c, into ? '−' : '+', rx - 14, yb + 15, sign);
          tag('I', `$I=\\dfrac{E}{R}${val(I, 3)}\\,\\text{A}$`, { px: [mx, yb + 18], dir: -90, gap: 5, color: K.red, keep: '$I$' });
          tag('E', `$E=BLv${val(E)}\\,\\text{V}$`, { ppx: [[rx, yt + 8], [rx, ym - 44]], prefer: .4, side: 1, gap: 10, color: K.amber, keep: '$E$' });
        }
        // 速度、拉力、安培力；两个力按同一比例画
        if (v > vref * .01) { const L = 12 + 64 * v / vref; P.arrowPx(c, rx, yt - 28, rx + L, yt - 28, { color: K.amber, width: 2.6, head: 10 }); tag('v', `$v${val(v)}${ms}$`, { px: [rx + L, yt - 28], dir: 0, gap: 7, color: K.amber, keep: '$v$' }); }
        const la = 76 * fa / Fref; if (la > 3) { P.arrowPx(c, rx, ym + 30, rx - la, ym + 30, { color: K.blue, width: 2.8, head: 11 }); tag('Fa', `$F_{\\text{安}}=BIL$\n$${val(fa, 3)}\\,\\text{N}$`, { px: [rx - 56, ym + 34], dir: -90, gap: 6, rings: 3, color: K.blue, keep: '$F_{\\text{安}}$' }); }
        if (pull) { P.arrowPx(c, rx, ym - 26, rx + 76, ym - 26, { color: K.ink, width: 2.8, head: 11 }); tag('F', `$F${val(F)}\\,\\text{N}$`, { px: [rx + 60, ym - 30], dir: 90, gap: 6, keep: '$F$' }); }
        const rest = Math.abs(aa) < Math.abs(aAt(0)) * .01; // 几乎不变了
        tag('a', rest ? (pull ? '$F=F_{\\text{安}}$，$a=0$\n速度达到最大' : '$v\\to0$，$a\\to0$') : `$a=\\dfrac{${pull ? 'F-F_{\\text{安}}' : 'F_{\\text{安}}'}}{m}$\n$${val(Math.abs(aa))}${ms2}$，向${pull ? '右' : '左'}`, { ppx: [[rx, ym + 34], [rx, yb - 12]], prefer: .55, side: 1, gap: 12 });
        // 图像：切线斜率、面积各表示什么
        const te = tEnd(); let ch; const ax = { x0: 0, x1: te, xl: 't/\\text{s}' }, f = gsel === 'v' ? vAt : gsel === 'i' ? (tt) => B * Lr * vAt(tt) / R : aAt, col = gsel === 'v' ? K.amber : gsel === 'i' ? K.red : K.blue;
        if (gsel === 'v') ch = chart(c, K, Lp.B, { ...ax, y0: 0, y1: vref * 1.2, yl: 'v/(\\text{m}\\cdot\\text{s}^{-1})' });
        else if (gsel === 'i') ch = chart(c, K, Lp.B, { ...ax, y0: 0, y1: Imax * 1.2 || 1, yl: 'I/\\text{A}' });
        else { const a0 = aAt(0); ch = chart(c, K, Lp.B, { ...ax, y0: Math.min(0, a0) * 1.2, y1: Math.max(0, a0) * 1.2 || -a0 * .2, yl: 'a/(\\text{m}\\cdot\\text{s}^{-2})' }); }
        CH = ch;
        const under = Array.from({ length: 41 }, (_, i) => [t * i / 40, f(t * i / 40)]); if (t > .01) ch.band(under, [[0, 0], [t, 0]], col, .16);
        if (gsel === 'v') {
          const h = tau() * .8, at = (q) => [q, v + aa * (q - t)];
          if (pull) { ch.line([[0, vref], [te, vref]], { color: K.ink3, width: 1.2, dash: [6, 5] }); ch.tag('vm', `$v_m=\\dfrac{FR}{B^2L^2}${val(vref)}${ms}$`, { pts: [[0, vref], [te, vref]], prefer: .72, side: 1, gap: 4, color: K.ink2 }); }
          ch.line([at(Math.max(0, t - h)), at(Math.min(te, t + h))], { color: K.blue, width: 1.8, dash: [6, 4] });
          ch.tag('k', `斜率 $=a${val(aa)}${ms2}$`, { pt: [t, v], dir: pull ? -35 : 35, gap: 16, rings: 3, color: K.blue, size: 16 });
          ch.tag('d', pull ? '加速度逐渐减小的加速运动' : '加速度逐渐减小的减速运动', { f, prefer: .8, side: pull ? -1 : 1, gap: 8, color: K.amber, size: 15, opt: true });
        } else ch.tag('f', gsel === 'i' ? '$I=\\dfrac{BLv}{R}$' : pull ? '$a=\\dfrac Fm-\\dfrac{B^2L^2v}{mR}$' : '$a=-\\dfrac{B^2L^2v}{mR}$', { f, prefer: .5, gap: 10, color: col });
        ch.fn(f, { color: col, width: 2.6 }); ch.guide(t, f(t), col); ch.dot(t, f(t), col);
        const what = gsel === 'v' ? `x${val(x)}\\,\\text{m}` : gsel === 'i' ? `q=\\dfrac{BLx}{R}${val(B * Lr * x / R, 3)}\\,\\text{C}` : `\\Delta v${val(v - vAt(0))}${ms}`;
        const far = Math.abs(f(0)) > 1e-9 ? f(0) * .8 : vref * (gsel === 'v' ? .2 : B * Lr / R * .2); // 面积里写不下，就写到图线让开的那个角
        if (t > te * .02) ch.tag('S', `阴影面积 $=${what}$`, { area: [[0, 0], ...under.filter((_, i) => i % 5 === 0), [t, 0]], pts: [[te * .3, far], [te, far]], prefer: .6, color: gsel === 'a' ? K.blue : K.ink2, size: 16 });
      },
    });
    P.seg(ctrl, { label: '情形', options: [['v', '给初速度 v₀ 后撤去外力'], ['F', '恒力 F 从静止拉动']], value: mode, onChange: (vv) => { mode = vv; vBox.hidden = vv !== 'v'; fBox.hidden = vv !== 'F'; reset(); } });
    P.slider(ctrl, { label: '磁感应强度 B', min: .5, max: 2, step: .1, value: B, unit: ' T', onInput: (vv) => { B = vv; reset(); } });
    P.slider(ctrl, { label: '导轨间距 L', min: .5, max: 1.5, step: .1, value: Lr, unit: ' m', onInput: (vv) => { Lr = vv; reset(); } });
    P.slider(ctrl, { label: '电阻 R', min: .5, max: 5, step: .5, value: R, unit: ' Ω', onInput: (vv) => { R = vv; reset(); } });
    P.slider(ctrl, { label: '导体棒质量 m', min: .1, max: 2, step: .1, value: m, unit: ' kg', onInput: (vv) => { m = vv; reset(); } });
    const vBox = document.createElement('div'); vBox.hidden = mode !== 'v'; ctrl.append(vBox);
    P.slider(vBox, { label: '初速度 v₀', min: 1, max: 10, step: .5, value: v0, unit: ' m/s', onInput: (vv) => { v0 = vv; reset(); } });
    const fBox = document.createElement('div'); fBox.hidden = mode !== 'F'; ctrl.append(fBox);
    P.slider(fBox, { label: '拉力 F', min: .5, max: 5, step: .5, value: F, unit: ' N', onInput: (vv) => { F = vv; reset(); } });
    P.seg(ctrl, { label: '磁场方向', options: [['in', '垂直纸面向里 ×'], ['out', '向外 •']], value: into ? 'in' : 'out', onChange: (vv) => { into = vv === 'in'; st.draw(); } });
    P.seg(ctrl, { label: '图像', options: [['v', 'v–t'], ['i', 'I–t'], ['a', 'a–t']], value: gsel, onChange: (vv) => { gsel = vv; st.draw(); } });
    const pl = player(ctrl, { t0: tNow, max: tEnd, speed: () => tEnd() / 6, onChange: (t) => { tNow = t; upd(); } });
    const ro = P.readout(ctrl);
    P.note(ctrl, '导轨光滑、电阻只计 R。右手定则判电流方向；安培力总是阻碍导体棒的运动。时间轴按 5 个时间常数 τ 显示。', true);
    function reset() { pl.setMax(); pl.set(tau(), true); }
    function upd() {
      const t = tNow, v = vAt(t), x = xAt(t), I = B * Lr * v / R;
      const rows = [['时间常数 τ = mR/(B²L²)', nf(tau(), 3) + ' s'], ['速度 v', nf(v) + ' m/s'], ['电动势 E = BLv', nf(B * Lr * v) + ' V'], ['电流 I = E/R', nf(I, 3) + ' A'], ['安培力 F安 = BIL', nf(B * I * Lr, 3) + ' N'], ['加速度 a', nf(aAt(t)) + ' m/s²'], ['位移 x', nf(x) + ' m'], ['通过的电荷量 q = BLx/R', nf(B * Lr * x / R, 3) + ' C'], ['产生的焦耳热 Q', nf(mode === 'v' ? .5 * m * (v0 * v0 - v * v) : F * x - .5 * m * v * v) + ' J']];
      if (mode === 'F') rows.splice(1, 0, ['最大速度 vₘ = FR/(B²L²)', nf(vm()) + ' m/s']);
      ro.set(rows); st.draw();
    }
    upd();
    return () => { pl.stop(); st.destroy(); };
  },
});
})();
