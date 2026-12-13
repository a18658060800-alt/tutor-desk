/* 数理家教台 · 物理课堂演示 */
(() => {
'use strict';
const P = T.P, nf = (v, d = 2) => P.fmt(v, d);
const D2R = Math.PI / 180, G = 10;
const sgn = (v) => (v > 1e-12 ? 1 : v < -1e-12 ? -1 : 0);

/* 宽屏左右分、竖屏上下分 */
function split(s, ratio = .56, gap = 12) {
  if (s.w > s.h * 1.1) { const w1 = Math.round(s.w * ratio); return { wide: true, A: { x: 0, y: 0, w: w1, h: s.h }, B: { x: w1 + gap, y: 0, w: s.w - w1 - gap, h: s.h } }; }
  const h1 = Math.round(s.h * ratio); return { wide: false, A: { x: 0, y: 0, w: s.w, h: h1 }, B: { x: 0, y: h1 + gap, w: s.w, h: s.h - h1 - gap } };
}

/* 像素坐标里的小坐标图 */
function chart(c, K, R, o) {
  const x0 = R.x + 50, x1 = R.x + R.w - 24, y0 = R.y + 28, y1 = R.y + R.h - 28;
  const sx = (x1 - x0) / ((o.x1 - o.x0) || 1), sy = (y1 - y0) / ((o.y1 - o.y0) || 1);
  const X = (v) => x0 + (v - o.x0) * sx, Y = (v) => y1 - (v - o.y0) * sy;
  const xs = o.xstep || P.niceStep(sx, 64), ys = o.ystep || P.niceStep(sy, 40);
  const ticks = (a, b, st) => { const out = []; for (let v = Math.ceil(a / st - 1e-9) * st; v <= b + 1e-9; v += st) out.push(Math.abs(v) < st * 1e-6 ? 0 : v); return out; };
  const ay = o.y0 <= 0 && o.y1 >= 0 ? Y(0) : y1;
  c.save();
  c.strokeStyle = K.grid; c.lineWidth = 1; c.beginPath();
  ticks(o.x0, o.x1, xs).forEach((v) => { const p = Math.round(X(v)) + .5; c.moveTo(p, y0); c.lineTo(p, y1); });
  ticks(o.y0, o.y1, ys).forEach((v) => { const p = Math.round(Y(v)) + .5; c.moveTo(x0, p); c.lineTo(x1, p); });
  c.stroke();
  c.strokeStyle = K.ink2; c.fillStyle = K.ink2; c.lineWidth = 1.3; c.beginPath();
  c.moveTo(x0, y1); c.lineTo(x0, y0 - 12); c.moveTo(x0, ay); c.lineTo(x1 + 12, ay); c.stroke();
  c.beginPath(); c.moveTo(x0, y0 - 16); c.lineTo(x0 - 4.5, y0 - 7); c.lineTo(x0 + 4.5, y0 - 7); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(x1 + 16, ay); c.lineTo(x1 + 7, ay - 4.5); c.lineTo(x1 + 7, ay + 4.5); c.closePath(); c.fill();
  c.font = `12px ${K.sans}`; c.fillStyle = K.ink3;
  c.textAlign = 'center'; c.textBaseline = 'top';
  ticks(o.x0, o.x1, xs).forEach((v) => { if (v) c.fillText(nf(v, 3), X(v), ay + 5); });
  c.textAlign = 'right'; c.textBaseline = 'middle';
  ticks(o.y0, o.y1, ys).forEach((v) => { if (v) c.fillText(nf(v, 3), x0 - 6, Y(v)); });
  if (o.x0 === 0) { c.textBaseline = 'top'; c.fillText('O', x0 - 5, ay + 4); }
  c.font = `italic 14px ${K.serif}`; c.fillStyle = K.ink2;
  c.textAlign = 'right'; c.textBaseline = 'bottom'; c.fillText(o.xl || 't/s', x1 + 16, ay - 7);
  c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(o.yl || '', x0 + 9, y0 - 12);
  if (o.title) { c.font = `600 13px ${K.sans}`; c.fillStyle = K.ink2; c.textAlign = 'right'; c.fillText(o.title, x1 + 10, y0 - 14); }
  c.restore();
  const line = (pts, st = {}) => {
    if (pts.length < 2) return; c.save(); c.strokeStyle = st.color || K.ink; c.lineWidth = st.width || 2.4; c.setLineDash(st.dash || []); c.globalAlpha = st.alpha ?? 1;
    c.beginPath(); let pen = false;
    for (const [a, b] of pts) { if (!isFinite(b)) { pen = false; continue; } const px = X(a), py = Y(b); pen ? c.lineTo(px, py) : c.moveTo(px, py); pen = true; }
    c.stroke(); c.restore();
  };
  const fn = (f, st = {}) => { const a = st.from ?? o.x0, b = st.to ?? o.x1; const n = Math.max(2, Math.ceil(Math.abs(X(b) - X(a)) / 2)); const pts = []; for (let i = 0; i <= n; i++) { const v = a + (b - a) * i / n; pts.push([v, f(v)]); } line(pts, st); };
  const dot = (a, b, col, r = 5.5) => { c.save(); c.fillStyle = col || K.red; c.beginPath(); c.arc(X(a), Y(b), r, 0, 7); c.fill(); c.restore(); };
  const guide = (a, b, col) => { c.save(); c.strokeStyle = col || K.ink3; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(X(a), ay); c.lineTo(X(a), Y(b)); c.lineTo(x0, Y(b)); c.stroke(); c.restore(); };
  const vline = (a, col, label) => { c.save(); c.strokeStyle = col || K.ink3; c.lineWidth = 1.2; c.setLineDash([5, 5]); c.beginPath(); c.moveTo(X(a), y0); c.lineTo(X(a), y1); c.stroke(); c.restore(); if (label) P.textPx(c, label, X(a) + 4, y0 + 8, { size: 12, color: col || K.ink3, c: K }); };
  const band = (pa, pb, col, alpha = .2) => { if (pa.length < 2) return; c.save(); c.fillStyle = col; c.globalAlpha = alpha; c.beginPath(); pa.forEach(([a, b], i) => (i ? c.lineTo(X(a), Y(b)) : c.moveTo(X(a), Y(b)))); for (let i = pb.length - 1; i >= 0; i--) c.lineTo(X(pb[i][0]), Y(pb[i][1])); c.closePath(); c.fill(); c.restore(); };
  const label = (s, a, b, st = {}) => P.textPx(c, s, X(a) + (st.dx || 0), Y(b) + (st.dy || 0), { size: 13, ...st, c: K });
  return { X, Y, x0, x1, y0, y1, ay, line, fn, dot, guide, vline, band, label, has: (px, py) => px >= x0 - 12 && px <= x1 + 12 && py >= y0 - 12 && py <= y1 + 12, at: (px) => T.clamp(o.x0 + (px - x0) / sx, o.x0, o.x1) };
}

/* 时间轴：滑块 + 播放/暂停 + 从头 */
function player(ctrl, o) {
  let t = 0, max = o.max();
  const sl = P.slider(ctrl, { label: o.label || '时间 t', min: 0, max, step: 'any', value: 0, fmt: (v) => nf(v) + ' s', onInput: (v) => { t = v; stop(); o.onChange(t); } });
  const loop = P.loop((dt) => {
    t += dt * (o.speed ? o.speed() : 1);
    if (t >= max) { if (o.wrap) t %= max; else { t = max; sl.set(t); o.onChange(t); btn.innerHTML = '▶ 播放'; return false; } }
    sl.set(t); o.onChange(t);
  });
  const stop = () => { loop.stop(); btn.innerHTML = '▶ 播放'; };
  const bs = P.btns(ctrl, [['▶ 播放', () => { if (!loop.running && !o.wrap && t >= max - 1e-6) t = 0; btn.innerHTML = loop.toggle() ? '❚❚ 暂停' : '▶ 播放'; }, 'pri'], ['⟲ 从头', () => { t = 0; sl.set(0); o.onChange(0); }], ...(o.extra || [])]);
  const btn = bs.btns[0];
  return {
    get t() { return t; },
    set(v) { t = o.wrap ? ((v % max) + max) % max : T.clamp(v, 0, max); sl.set(t); o.onChange(t); },
    setMax() { max = Math.max(1e-3, o.max()); sl.el.querySelector('input').max = max; if (t > max) t = o.wrap ? t % max : max; sl.set(t); o.onChange(t); },
    stop, loop,
  };
}

/* ============ 1 凸透镜成像 ============ */
T.demo({
  id: 'lens', course: 'pj', title: '凸透镜成像规律', kps: ['pj.lens', 'pj.eye'], formula: '\\frac1u+\\frac1v=\\frac1f',
  desc: '拖动物体改变物距，三条特殊光线自动作图；像的位置、大小、正倒、虚实和应用同步给出，也可换成凹透镜。',
  mount(host, ctrl) {
    let kind = 'cv', f = 10, u = 30, h = 6, rays = true;
    const calc = () => { const fe = kind === 'cv' ? f : -f; if (Math.abs(u - fe) < 0.05) return null; const v = (u * fe) / (u - fe); return { v, m: -v / u, H: (-v / u) * h }; };
    const anim = P.loop((dt) => { u -= dt * 5; if (u <= 2) { u = 2; upd(); return false; } upd(); });
    const st = new P.Stage(host, {
      zoom: true, pan: true,
      hit: (px, py, r) => { const x = st.X(-u); return Math.abs(px - x) < r && py > st.Y(h) - r && py < st.Y(0) + 6 ? 'obj' : null; },
      move: (_, x, y) => {
        let nu = T.clamp(Math.round(-x * 2) / 2, 1, 60);
        if (kind === 'cv') { if (Math.abs(nu - 2 * f) < .8) nu = 2 * f; if (Math.abs(nu - f) < .6) nu = f; }
        u = nu; h = T.clamp(Math.round(y * 2) / 2, 2, 12); anim.stop(); upd();
      },
      draw: (c, s) => {
        const K = s.c, R = calc();
        s.seg(s.xmin, 0, s.xmax, 0, { color: K.ink3, width: 1.2, dash: [12, 4, 2, 4] });
        const cx = s.X(0), cy = s.Y(0), hh = Math.min(16 * s.sy, cy - 10, s.h - cy - 10), w = 9;
        c.save(); c.beginPath();
        if (kind === 'cv') { c.moveTo(cx, cy - hh); c.quadraticCurveTo(cx + w * 2.2, cy, cx, cy + hh); c.quadraticCurveTo(cx - w * 2.2, cy, cx, cy - hh); }
        else { c.moveTo(cx - w, cy - hh); c.lineTo(cx + w, cy - hh); c.quadraticCurveTo(cx + 2, cy, cx + w, cy + hh); c.lineTo(cx - w, cy + hh); c.quadraticCurveTo(cx - 2, cy, cx - w, cy - hh); }
        c.closePath(); c.fillStyle = K.blue; c.globalAlpha = .13; c.fill(); c.globalAlpha = 1; c.strokeStyle = K.blue; c.lineWidth = 1.6; c.stroke(); c.restore();
        (kind === 'cv' ? [-2 * f, -f, f, 2 * f] : [-f, f]).forEach((x) => { s.dot(x, 0, { r: 3.5, color: K.ink2 }); s.text(Math.abs(x) === f ? 'F' : '2F', x, 0, { dy: 16, align: 'center', size: 14, color: K.ink2 }); });
        s.text('O', 0, 0, { dx: 7, dy: 14, size: 14, color: K.ink2 });
        if (rays) drawRays(c, s, R);
        s.arrow(-u, 0, -u, h, { color: K.ink, width: 3.2, head: 13 });
        s.handle(-u, h, K.ink);
        s.text('物', -u, h, { dy: -22, align: 'center', bold: true });
        if (R && Math.abs(R.v) < 400) {
          s.arrow(R.v, 0, R.v, R.H, { color: K.red, width: 3.2, head: 13, dash: R.v < 0 ? [6, 5] : undefined });
          s.text(R.v < 0 ? '虚像' : '实像', R.v, R.H, { dx: 10, dy: R.H > 0 ? -16 : 16, color: K.red, bold: true, bg: true });
        }
      },
    });
    st.setView(-62, 62, -16, 16);
    function drawRays(c, s, R) {
      const K = s.c, cols = [K.amber, K.teal, K.blue], FAR = 400;
      const arrowAt = (x, y, dx, dy, col) => { const px = s.X(x), py = s.Y(y); const L = Math.hypot(dx, dy) || 1; const ux = dx / L, uy = -dy / L; P.arrowPx(c, px - ux * 8, py - uy * 8, px + ux * 6, py + uy * 6, { color: col, width: 2, head: 10 }); };
      const ray = (x1, y1, x2, y2, col) => { s.seg(x1, y1, x2, y2, { color: col, width: 2 }); arrowAt((x1 + x2) / 2, (y1 + y2) / 2, x2 - x1, y2 - y1, col); };
      const out = (x, y, dx, dy, col) => { const L = Math.hypot(dx, dy) || 1; s.seg(x, y, x + dx / L * FAR, y + dy / L * FAR, { color: col, width: 2 }); arrowAt(x + dx / L * 10, y + dy / L * 10, dx, dy, col); };
      const virt = (x1, y1, x2, y2, col) => s.seg(x1, y1, x2, y2, { color: col, width: 1.5, dash: [5, 5] });
      const Tx = -u, Ty = h, virtual = R && R.v < 0;
      if (kind === 'cv') {
        ray(Tx, Ty, 0, Ty, cols[0]); out(0, Ty, f, -Ty, cols[0]); if (virtual) virt(0, Ty, R.v, R.H, cols[0]);
        ray(Tx, Ty, 0, 0, cols[1]); out(0, 0, u, -h, cols[1]); if (virtual) virt(Tx, Ty, R.v, R.H, cols[1]);
        if (Math.abs(u - f) > .05) {
          const y3 = -h * f / (u - f);
          if (u < f) virt(-f, 0, Tx, Ty, cols[2]);
          ray(Tx, Ty, 0, y3, cols[2]); out(0, y3, 1, 0, cols[2]); if (virtual) virt(0, y3, R.v, R.H, cols[2]);
        }
      } else {
        ray(Tx, Ty, 0, Ty, cols[0]); out(0, Ty, f, Ty, cols[0]); virt(0, Ty, -f, 0, cols[0]);
        ray(Tx, Ty, 0, 0, cols[1]); out(0, 0, u, -h, cols[1]);
        const y3 = h * f / (u + f); ray(Tx, Ty, 0, y3, cols[2]); virt(0, y3, f, 0, cols[2]); out(0, y3, 1, 0, cols[2]); virt(0, y3, R.v, R.H, cols[2]);
      }
    }
    const nature = (R) => {
      if (!R) return ['不成像（折射光线平行）', '获得平行光', 3];
      if (kind === 'cc') return ['正立、缩小、虚像', '近视眼镜', -1];
      if (R.v < 0) return ['正立、放大、虚像', '放大镜', 4];
      const am = Math.abs(R.m);
      if (Math.abs(am - 1) < .005) return ['倒立、等大、实像', '测焦距', 1];
      return am < 1 ? ['倒立、缩小、实像', '照相机、眼睛', 0] : ['倒立、放大、实像', '投影仪、幻灯机', 2];
    };
    P.seg(ctrl, { label: '透镜', options: [['cv', '凸透镜'], ['cc', '凹透镜']], value: kind, onChange: (v) => { kind = v; upd(); } });
    P.slider(ctrl, { label: '焦距 f', min: 5, max: 15, step: 1, value: f, unit: ' cm', onInput: (v) => { f = v; upd(); } });
    const su = P.slider(ctrl, { label: '物距 u（也可直接拖动物体）', min: 1, max: 60, step: .5, value: u, unit: ' cm', onInput: (v) => { u = v; anim.stop(); upd(); } });
    P.check(ctrl, { label: '画三条特殊光线', value: rays, onChange: (v) => { rays = v; st.draw(); } });
    P.btns(ctrl, [['▶ 物体由远及近', () => { u = 55; anim.start(); }, 'pri'], ['u = 2f', () => { anim.stop(); u = 2 * f; upd(); }], ['u = f', () => { anim.stop(); u = f; upd(); }], ['u = f/2', () => { anim.stop(); u = f / 2; upd(); }]]);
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
      fm.set(R ? `\\frac1u+\\frac1v=\\frac1f:\\ \\frac1{${nf(u).replace('−', '-')}}+\\frac1{${nf(R.v).replace('−', '-')}}=\\frac1{${fe}}` : '\\frac1u+\\frac1v=\\frac1f');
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
  mount(host, ctrl) {
    let mode = 'hh', nL = 2, nR = 3, pL = -3, pR = 2, pS = 3, ang = 0, tilt = 0;
    const W = 0.5;
    const torque = () => {
      const t1 = nL * W * -pL;
      if (mode === 'hh') return { t1, t2: nR * W * pR, F2: nR * W, L2: pR };
      const L2 = pS * Math.cos(ang * D2R); return { t1, t2: t1, F2: t1 / L2, L2 };
    };
    const target = () => { if (mode !== 'hh') return 0; const { t1, t2 } = torque(); return T.clamp((t1 - t2) * 5, -12, 12) * D2R; };
    const anim = P.loop((dt) => { const g = target(); tilt += (g - tilt) * Math.min(1, dt * 6); st.draw(); if (Math.abs(g - tilt) < 1e-4) { tilt = g; st.draw(); return false; } });
    const sDir = () => [Math.sin(ang * D2R), -Math.cos(ang * D2R)];
    const scaleEnd = () => { const d = sDir(); return [pS + d[0] * 3.3, d[1] * 3.3]; };
    const st = new P.Stage(host, {
      hit: (px, py, r) => {
        const near = (x, y, rr) => Math.hypot(st.X(x) - px, st.Y(y) - py) < rr;
        if (mode === 'hs') { const e = scaleEnd(); if (near(e[0], e[1], r + 10)) return 'ang'; if (near(pS, 0, r + 4)) return 'pS'; }
        const grp = (pos, n) => { const x = st.X(pos * Math.cos(tilt)), yTop = st.Y(pos * Math.sin(tilt)); return Math.abs(px - x) < r + 10 && py > yTop - 8 && py < yTop + (0.75 + n * .5) * st.sy + 8; };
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
        const K = s.c, tq = torque();
        s.seg(-1.8, -4.8, 1.8, -4.8, { color: K.ink2, width: 5 });
        s.seg(0, -4.8, 0, 0, { color: K.ink2, width: 4 });
        const ca = Math.cos(tilt), sa = Math.sin(tilt), bp = (x, y = 0) => [x * ca - y * sa, x * sa + y * ca];
        const cn = [bp(-5.7, .18), bp(5.7, .18), bp(5.7, -.18), bp(-5.7, -.18)];
        s.path([...cn, cn[0]], { color: K.ink, width: 1.6, fillArea: true, fillAlpha: .1 });
        for (let i = -5; i <= 5; i++) { const [x, y] = bp(i); s.dot(x, y, { r: 2.6, color: i ? K.ink3 : K.ink }); if (i) s.text(String(Math.abs(i)), x, y, { dy: -16, align: 'center', size: 11, color: K.ink3 }); }
        s.dot(0, 0, { r: 5.5, color: K.ink });
        const hang = (pos, n, col) => {
          const [x, y] = bp(pos), top = y - .18;
          s.seg(x, top, x, top - .45, { color: K.ink2, width: 1.4 });
          for (let k = 0; k < n; k++) {
            const yy = top - .45 - k * .5;
            c.save(); c.fillStyle = col; c.globalAlpha = .82; c.fillRect(s.X(x - .26), s.Y(yy), .52 * s.sx, .42 * s.sy); c.restore();
          }
          s.text(`${n}×0.5 N`, x, top - .45 - n * .5, { dy: 14, align: 'center', size: 13, color: col, bg: true });
        };
        const armLine = (xa, label, col) => {
          const yA = 1.25 + (xa < 0 ? 0 : .5);
          s.seg(xa, .25, xa, yA + .15, { color: col, width: 1, dash: [3, 4] });
          s.arrow(xa / 2, yA, 0, yA, { color: col, width: 1.4, head: 8 }); s.arrow(xa / 2, yA, xa, yA, { color: col, width: 1.4, head: 8 });
          s.text(label, xa / 2, yA, { dy: -12, align: 'center', size: 14, color: col, bold: true, bg: true });
        };
        hang(pL, nL, K.blue);
        armLine(bp(pL)[0], `L₁ = ${nf(-pL * ca)} 格`, K.blue);
        if (mode === 'hh') { hang(pR, nR, K.red); armLine(bp(pR)[0], `L₂ = ${nf(pR * ca)} 格`, K.red); }
        else {
          const d = sDir(), n = [-d[1], d[0]], B = [pS, 0];
          const p1 = [B[0] + d[0] * .7, B[1] + d[1] * .7], p2 = [B[0] + d[0] * 3.3, B[1] + d[1] * 3.3];
          s.seg(B[0] - d[0] * 3, B[1] - d[1] * 3, B[0] + d[0] * 5, B[1] + d[1] * 5, { color: K.ink3, width: 1, dash: [6, 5] });
          s.seg(B[0], B[1], p1[0], p1[1], { color: K.ink2, width: 1.6 });
          const body = [[p1[0] + n[0] * .3, p1[1] + n[1] * .3], [p2[0] + n[0] * .3, p2[1] + n[1] * .3], [p2[0] - n[0] * .3, p2[1] - n[1] * .3], [p1[0] - n[0] * .3, p1[1] - n[1] * .3]];
          s.path([...body, body[0]], { color: K.ink, width: 1.6, fillArea: true, fillAlpha: .07 });
          for (let k = 1; k < 10; k++) { const q = [p1[0] + d[0] * (.3 + k * .22), p1[1] + d[1] * (.3 + k * .22)]; s.seg(q[0] - n[0] * .12, q[1] - n[1] * .12, q[0] + n[0] * .12, q[1] + n[1] * .12, { color: K.ink3, width: 1 }); }
          s.handle(p2[0], p2[1], K.red); s.handle(B[0], B[1], K.red);
          s.text(`F₂ = ${nf(tq.F2)} N`, p2[0], p2[1], { dx: 16, dy: 8, color: K.red, bold: true, bg: true });
          const t0 = -(B[0] * d[0] + B[1] * d[1]), foot = [B[0] + d[0] * t0, B[1] + d[1] * t0];
          s.seg(0, 0, foot[0], foot[1], { color: K.amber, width: 2.6 });
          s.text(`L₂ = ${nf(tq.L2)} 格`, foot[0] / 2, foot[1] / 2, { dx: 10, dy: 14, color: K.amber, bold: true, bg: true });
          { const k = .35, Lf = Math.hypot(foot[0], foot[1]) || 1, e = [-foot[0] / Lf * k, -foot[1] / Lf * k], g = [-d[0] * k, -d[1] * k]; s.path([[foot[0] + e[0], foot[1] + e[1]], [foot[0] + e[0] + g[0], foot[1] + e[1] + g[1]], [foot[0] + g[0], foot[1] + g[1]]], { color: K.amber, width: 1.4 }); }
        }
        s.text('O', 0, 0, { dx: 10, dy: 16, bold: true, italic: true, serif: true, size: 16 });
      },
    });
    st.setView(-7, 7, -5.4, 3);
    P.seg(ctrl, { label: '方式', options: [['hh', '两边挂钩码'], ['hs', '钩码 + 弹簧测力计']], value: mode, onChange: (v) => { mode = v; rBox.hidden = v !== 'hh'; sBox.hidden = v !== 'hs'; upd(); } });
    P.slider(ctrl, { label: '左边钩码个数', min: 1, max: 6, step: 1, value: nL, onInput: (v) => { nL = v; upd(); } });
    const rBox = document.createElement('div'); rBox.className = 'stack'; ctrl.append(rBox);
    P.slider(rBox, { label: '右边钩码个数', min: 1, max: 6, step: 1, value: nR, onInput: (v) => { nR = v; upd(); } });
    const sBox = document.createElement('div'); sBox.className = 'stack'; sBox.hidden = true; ctrl.append(sBox);
    const sAng = P.slider(sBox, { label: '测力计与竖直方向的夹角', min: -60, max: 60, step: 5, value: ang, fmt: (v) => v + '°', onInput: (v) => { ang = v; upd(); } });
    const fm = P.formula(ctrl); const ro = P.readout(ctrl);
    P.note(ctrl, '拖动钩码改变位置（吸附到格点）。测力计：拖红点换位置，拖下端改方向。力臂是支点到力的作用线的距离，不是到作用点的距离。', true);
    function upd() {
      const tq = torque();
      let state;
      if (mode === 'hs') state = '平衡（测力计示数随力臂变化）';
      else state = Math.abs(tq.t1 - tq.t2) < 1e-9 ? '平衡' : tq.t1 > tq.t2 ? '左端下沉（F₁L₁ > F₂L₂）' : '右端下沉（F₁L₁ < F₂L₂）';
      fm.set(`F_1L_1=${nf(nL * W)}\\times${-pL}=${nf(tq.t1)},\\quad F_2L_2=${nf(tq.F2)}\\times${nf(tq.L2)}=${nf(tq.t2)}`);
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
  mount(host, ctrl) {
    const MATS = [['al', '铝块', 2.7], ['fe', '铁块', 7.9], ['cu', '铜块', 8.9], ['wd', '木块', 0.6]];
    const LIQ = [['w', '水', 1.0], ['alc', '酒精', 0.8], ['salt', '盐水', 1.2]];
    let mat = 'al', liq = 'w', h = 0, geom = null;
    const A = 5, HB = 8, S = 100, H0 = 12, HC = 24, YB = 35, STR = 3;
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
      move: (hd, x, y, p) => { h = T.clamp(Math.round((hd.h0 + (p.y - hd.py0) / geom.k / .75) * 10) / 10, 0, 12); sh.set(h); upd(); },
      draw: (c, s) => {
        const K = s.c, Lr = split(s, .5), Ar = Lr.A, o = state();
        const k = Math.min(Ar.h / 37, Ar.w / 21);
        const ox = Ar.x + Ar.w / 2 + 2 * k, oy = Ar.y + (Ar.h - 37 * k) / 2;
        const PX = (x) => ox + x * k, PY = (y) => oy + y * k;
        const surf = YB - o.depth, bBot = surf + (o.slack ? o.sub : h), bTop = bBot - HB, hookY = surf + h - HB - STR;
        geom = { k, PX, PY, bTop, bBot };
        // 铁架台
        c.strokeStyle = K.ink2; c.lineWidth = 4; c.beginPath(); c.moveTo(PX(-9), PY(YB + 1)); c.lineTo(PX(-9), PY(.6)); c.lineTo(PX(1), PY(.6)); c.stroke();
        c.fillStyle = K.ink2; c.fillRect(PX(-11), PY(YB + 1), 5 * k, 5);
        // 容器与液体
        c.fillStyle = K.blue; c.globalAlpha = .18; c.fillRect(PX(-5), PY(surf), 10 * k, (YB - surf) * k); c.globalAlpha = 1;
        c.strokeStyle = K.ink; c.lineWidth = 2.2; c.beginPath(); c.moveTo(PX(-5), PY(YB - HC)); c.lineTo(PX(-5), PY(YB)); c.lineTo(PX(5), PY(YB)); c.lineTo(PX(5), PY(YB - HC)); c.stroke();
        c.strokeStyle = K.blue; c.lineWidth = 1.5; c.beginPath(); c.moveTo(PX(-5), PY(surf)); c.lineTo(PX(5), PY(surf)); c.stroke();
        if (o.rise > .02) {
          c.save(); c.setLineDash([4, 4]); c.strokeStyle = K.ink3; c.lineWidth = 1; c.beginPath(); c.moveTo(PX(5), PY(YB - H0)); c.lineTo(PX(7.2), PY(YB - H0)); c.moveTo(PX(5), PY(surf)); c.lineTo(PX(7.2), PY(surf)); c.stroke(); c.restore();
          P.textPx(c, `升高 ${nf(o.rise)} cm`, PX(7.4), PY(surf + o.rise / 2), { size: 12, color: K.ink2, c: K });
        }
        // 测力计
        const top = hookY - 9.2, z0 = top + 1, z1 = top + 8, Fmax = o.g0 <= 5 ? 5 : o.g0 <= 10 ? 10 : 20;
        c.strokeStyle = K.ink2; c.lineWidth = 1.4; c.beginPath(); c.moveTo(PX(0), PY(.6)); c.lineTo(PX(0), PY(top)); c.stroke();
        c.fillStyle = K.bg; c.strokeStyle = K.ink; c.lineWidth = 1.8; P.rrect(c, PX(-1.3), PY(top), 2.6 * k, 8.6 * k, 5); c.fill(); c.stroke();
        c.font = `${Math.max(9, k * .55)}px ${K.sans}`; c.fillStyle = K.ink3; c.textAlign = 'right'; c.textBaseline = 'middle';
        for (let i = 0; i <= 10; i++) { const yy = PY(z0 + (z1 - z0) * i / 10); c.strokeStyle = K.ink3; c.lineWidth = 1; c.beginPath(); c.moveTo(PX(.2), yy); c.lineTo(PX(i % 2 ? .6 : .9), yy); c.stroke(); if (i % 2 === 0) c.fillText(String(Fmax * i / 10), PX(.05), yy); }
        const pyF = PY(z0 + (z1 - z0) * Math.min(1, o.F / Fmax));
        c.fillStyle = K.red; c.beginPath(); c.moveTo(PX(1.15), pyF); c.lineTo(PX(.55), pyF - 5); c.lineTo(PX(.55), pyF + 5); c.closePath(); c.fill();
        c.strokeStyle = K.ink2; c.lineWidth = 1.6; c.beginPath(); c.moveTo(PX(0), PY(top + 8.6)); c.lineTo(PX(0), PY(hookY)); c.stroke();
        P.textPx(c, `F示 = ${nf(o.F)} N`, PX(1.8), PY(top + 4.3), { bold: true, color: K.red, bg: true, c: K });
        // 细线与物块
        c.strokeStyle = K.ink2; c.lineWidth = 1.4; c.beginPath(); c.moveTo(PX(0), PY(hookY));
        if (o.slack) c.quadraticCurveTo(PX(1.6), PY((hookY + bTop) / 2 + 1), PX(0), PY(bTop)); else c.lineTo(PX(0), PY(bTop));
        c.stroke();
        const wood = mat === 'wd';
        c.fillStyle = wood ? K.amber : K.ink3; c.globalAlpha = wood ? .55 : .6; c.fillRect(PX(-A / 2), PY(bTop), A * k, HB * k); c.globalAlpha = 1;
        c.strokeStyle = K.ink; c.lineWidth = 1.8; c.strokeRect(PX(-A / 2), PY(bTop), A * k, HB * k);
        P.textPx(c, MATS.find((x) => x[0] === mat)[1], PX(0), PY(bTop + HB / 2), { align: 'center', bold: true, c: K });
        if (o.sub > .05) { // 浸入深度标注
          c.save(); c.strokeStyle = K.blue; c.lineWidth = 1.2; c.beginPath(); c.moveTo(PX(-A / 2 - .6), PY(surf)); c.lineTo(PX(-A / 2 - .6), PY(surf + Math.min(h, o.slack ? o.sub : h))); c.stroke(); c.restore();
          P.textPx(c, 'h', PX(-A / 2 - 1.3), PY(surf + Math.min(h, o.slack ? o.sub : h) / 2), { italic: true, serif: true, color: K.blue, c: K, align: 'center' });
        }
        // F–h 图像
        const ymax = Math.max(o.g0, Fb(HB)) * 1.2;
        const ch = chart(c, K, Lr.B, { x0: 0, x1: 12, y0: 0, y1: ymax, xl: 'h/cm', yl: 'F/N', xstep: 2 });
        ch.fn((x) => state(x).F, { color: K.red, width: 2.6 });
        ch.fn((x) => state(x).fb, { color: K.blue, width: 2.6 });
        ch.label('F示', 12, state(12).F, { dx: -6, dy: -12, color: K.red, align: 'right', bold: true });
        ch.label('F浮', 12, state(12).fb, { dx: -6, dy: -12, color: K.blue, align: 'right', bold: true });
        ch.guide(h, o.F, K.red); ch.dot(h, o.F, K.red); ch.dot(h, o.fb, K.blue, 4.5);
      },
    });
    P.seg(ctrl, { label: '物块（体积 200 cm³）', options: MATS.map((m) => [m[0], m[1]]), value: mat, onChange: (v) => { mat = v; upd(); } });
    P.seg(ctrl, { label: '液体', options: LIQ.map((m) => [m[0], m[1]]), value: liq, onChange: (v) => { liq = v; upd(); } });
    const sh = P.slider(ctrl, { label: '浸入深度 h（也可上下拖动物块）', min: 0, max: 12, step: .1, value: h, unit: ' cm', onInput: (v) => { h = v; upd(); } });
    const ro = P.readout(ctrl);
    P.note(ctrl, 'g 取 10 N/kg。物块完全浸没后，再往下放浮力不变；木块的密度比水小，会漂浮，测力计示数变为 0、细线松弛。', true);
    function upd() {
      const o = state();
      ro.set([['物体重力 G', nf(o.g0) + ' N'], ['测力计示数 F示', nf(o.F) + ' N'], ['浮力 F浮', `${nf(o.fb)} N`], ['排开液体体积 V排', nf(A * A * o.sub, 1) + ' cm³'], ['ρ液gV排', `${nf(o.fb)} N（与 F浮 相等）`], ['液体深度', nf(o.depth) + ' cm'], ['容器底受到的液体压强', nf(rl() * 1000 * G * o.depth / 100, 0) + ' Pa'], ['状态', o.slack ? '漂浮（F浮 = G）' : o.sub >= HB - 1e-9 ? '浸没' : o.sub > 0 ? '部分浸入' : '未浸入']]);
      st.draw();
    }
    upd();
    return () => st.destroy();
  },
});

/* ============ 4 欧姆定律与动态电路 ============ */
T.demo({
  id: 'circuit', course: 'pj', title: '欧姆定律与动态电路', kps: ['pj.ohm', 'pj.dyn', 'pj.series', 'pj.power', 'ph.closed'], formula: 'I=\\frac{U}{R}',
  desc: '串联或并联电路，拖动滑动变阻器的滑片，电表示数实时变化并标出变大变小；右边画出 R₂ 的功率曲线。',
  mount(host, ctrl) {
    let mode = 's', U = 6, R1 = 10, R2 = 10, r = 0, vOn = 'R1', trend = {}, geo = null;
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
        const K = s.c, Lr = split(s, .6), A = Lr.A, v = calc();
        const x0 = A.x + 56, x1 = A.x + A.w - 36, y0 = A.y + 58, y1 = A.y + A.h - (mode === 's' ? 112 : 46), ym = (y0 + y1) / 2 + (mode === 'p' ? 18 : 0);
        const ew = Math.min(104, (x1 - x0) * .24), eh = 24, cx = (x0 + x1) / 2;
        const wire = (pts) => { c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b))); c.stroke(); };
        c.strokeStyle = K.ink; c.lineWidth = 2; c.lineJoin = 'round';
        const flow = (pts, phase) => { // 沿路径移动的电荷点
          let segs = [], tot = 0; for (let i = 1; i < pts.length; i++) { const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(L); tot += L; }
          c.save(); c.fillStyle = K.amber;
          for (let d = phase % 26; d < tot; d += 26) { let dd = d, i = 0; while (i < segs.length && dd > segs[i]) { dd -= segs[i]; i++; } if (i >= segs.length) break; const q = dd / segs[i]; c.beginPath(); c.arc(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * q, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * q, 3, 0, 7); c.fill(); }
          c.restore();
        };
        const resistor = (x, y, label) => { c.fillStyle = K.bg; c.fillRect(x - ew / 2, y - eh / 2, ew, eh); c.strokeRect(x - ew / 2, y - eh / 2, ew, eh); P.textPx(c, label, x, y + eh / 2 + 15, { align: 'center', size: 14, c: K }); };
        const meter = (x, y, ch, val) => { c.beginPath(); c.arc(x, y, 17, 0, 7); c.fillStyle = K.bg; c.fill(); c.stroke(); P.textPx(c, ch, x, y + 1, { align: 'center', bold: true, size: 16, c: K }); if (val) P.textPx(c, val, x + 24, y, { bold: true, color: K.red, bg: true, c: K }); };
        const battery = () => {
          c.fillStyle = K.bg; c.fillRect(cx - 14, y0 - 22, 28, 44);
          c.lineWidth = 2; c.beginPath(); c.moveTo(cx + 7, y0 - 18); c.lineTo(cx + 7, y0 + 18); c.stroke();
          c.lineWidth = 5; c.beginPath(); c.moveTo(cx - 7, y0 - 9); c.lineTo(cx - 7, y0 + 9); c.stroke(); c.lineWidth = 2;
          P.textPx(c, `U = ${nf(U)} V${r ? `，r = ${nf(r)} Ω` : ''}`, cx, y0 - 34, { align: 'center', size: 14, c: K });
        };
        const rheo = (x, y) => {
          resistor(x, y, `R₂ = ${nf(R2)} Ω`);
          const left = x - ew / 2, sxp = left + (R2 / R2max) * ew, ty = y - eh / 2 - 26;
          c.beginPath(); c.moveTo(sxp, ty); c.lineTo(x + ew / 2 + 14, ty); c.lineTo(x + ew / 2 + 14, y); c.stroke();
          P.arrowPx(c, sxp, ty, sxp, y - eh / 2, { color: K.ink, width: 2, head: 9 });
          c.beginPath(); c.arc(sxp, ty, 11, 0, 7); c.fillStyle = K.red; c.globalAlpha = .16; c.fill(); c.globalAlpha = 1;
          geo = { sx: sxp, sy: ty + 8, left, ew };
        };
        if (mode === 's') {
          const xR1 = x0 + (x1 - x0) * .3, xR2 = x0 + (x1 - x0) * .66;
          wire([[cx, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0], [cx, y0]]);
          flow([[cx + 7, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0], [cx - 7, y0]], ph[0]);
          battery(); resistor(xR1, y1, `R₁ = ${nf(R1)} Ω`); rheo(xR2, y1);
          meter(x0, (y0 + y1) / 2, 'A', nf(v.I) + ' A');
          const xv = vOn === 'R1' ? xR1 : xR2, yv = y1 + 62;
          c.strokeStyle = K.ink; wire([[xv - ew / 2 - 10, y1], [xv - ew / 2 - 10, yv], [xv + ew / 2 + 10, yv], [xv + ew / 2 + 10, y1]]);
          c.fillStyle = K.ink; [xv - ew / 2 - 10, xv + ew / 2 + 10].forEach((xx) => { c.beginPath(); c.arc(xx, y1, 3.5, 0, 7); c.fill(); });
          meter(xv, yv, 'V', nf(vOn === 'R1' ? v.U1 : v.U2) + ' V');
        } else {
          const xR = x0 + (x1 - x0) * .42, xA = x0 + (x1 - x0) * .8;
          wire([[cx, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0], [cx, y0]]); wire([[x0, ym], [x1, ym]]);
          flow([[cx + 7, y0], [x1, y0], [x1, ym]], ph[0]); flow([[x1, ym], [x0, ym]], ph[1]); flow([[x1, ym], [x1, y1], [x0, y1], [x0, ym]], ph[2]); flow([[x0, ym], [x0, y0], [cx - 7, y0]], ph[3]);
          battery(); resistor(xR, ym, `R₁ = ${nf(R1)} Ω`); rheo(xR, y1);
          c.fillStyle = K.ink; [[x0, ym], [x1, ym]].forEach(([a, b]) => { c.beginPath(); c.arc(a, b, 3.5, 0, 7); c.fill(); });
          meter(x0, (y0 + ym) / 2, 'A', nf(v.I) + ' A'); meter(xA, ym, 'A₁'.slice(0, 1), nf(v.I1) + ' A'); meter(xA, y1, 'A', nf(v.I2) + ' A');
          P.textPx(c, 'A₁', xA, ym - 28, { align: 'center', size: 12, color: K.ink3, c: K }); P.textPx(c, 'A₂', xA, y1 - 28, { align: 'center', size: 12, color: K.ink3, c: K });
          const yv = (y0 + ym) / 2 + 6; c.strokeStyle = K.ink; wire([[xR - ew / 2 - 10, ym], [xR - ew / 2 - 10, yv], [xR + ew / 2 + 10, yv], [xR + ew / 2 + 10, ym]]);
          meter(xR, yv, 'V', nf(v.Up) + ' V');
        }
        // 图像
        if (mode === 's') {
          const f = (x) => calc(x).P2; let pm = 0; for (let i = 0; i <= 200; i++) pm = Math.max(pm, f(R2max * i / 200));
          const ch = chart(c, K, Lr.B, { x0: 0, x1: R2max, y0: 0, y1: pm * 1.3 || 1, xl: 'R₂/Ω', yl: 'P₂/W', title: 'R₂ 的电功率' });
          ch.fn(f, { color: K.red, width: 2.6 });
          const rb = R1 + r; if (rb <= R2max) { ch.vline(rb, K.ink3, `R₂ = R₁${r ? ' + r' : ''} 时最大`); }
          ch.guide(R2, v.P2, K.red); ch.dot(R2, v.P2, K.red);
        } else {
          const f = (x) => calc(Math.max(1, x)).I;
          const ch = chart(c, K, Lr.B, { x0: 1, x1: R2max, y0: 0, y1: f(1) * 1.2, xl: 'R₂/Ω', yl: 'I/A', title: '干路电流' });
          ch.fn(f, { color: K.blue, width: 2.6, from: 1 }); ch.fn((x) => calc(Math.max(1, x)).I2, { color: K.blue, width: 1.6, dash: [6, 5], from: 1 });
          ch.dot(R2, v.I, K.blue); ch.label('I', R2max, f(R2max), { dy: -12, align: 'right', bold: true, color: K.blue }); ch.label('I₂', R2max, calc(R2max).I2, { dy: -12, align: 'right', color: K.blue });
        }
      },
    });
    function setR2(v) {
      v = T.clamp(Math.round(v * 2) / 2, mode === 'p' ? 1 : 0, R2max); if (v === R2) return;
      const a = calc(), b = calc(v); trend = {}; Object.keys(a).forEach((k) => { trend[k] = sgn(b[k] - a[k]); }); trend.R2 = sgn(v - R2);
      R2 = v; sR2.set(v); upd();
    }
    P.seg(ctrl, { label: '连接方式', options: [['s', '串联'], ['p', '并联']], value: mode, onChange: (v) => { mode = v; if (mode === 'p' && R2 < 1) { R2 = 1; sR2.set(1); } trend = {}; vBox.hidden = v !== 's'; upd(); } });
    P.slider(ctrl, { label: '电源电压 U', min: 1.5, max: 12, step: 1.5, value: U, unit: ' V', onInput: (v) => { U = v; trend = {}; upd(); } });
    P.slider(ctrl, { label: '定值电阻 R₁', min: 2, max: 20, step: 1, value: R1, unit: ' Ω', onInput: (v) => { R1 = v; trend = {}; upd(); } });
    const sR2 = P.slider(ctrl, { label: '变阻器接入电阻 R₂（可拖动滑片）', min: 0, max: R2max, step: .5, value: R2, unit: ' Ω', onInput: (v) => setR2(v) });
    P.slider(ctrl, { label: '电源内阻 r（初中视为 0）', min: 0, max: 5, step: .5, value: r, unit: ' Ω', onInput: (v) => { r = v; trend = {}; upd(); } });
    const vBox = document.createElement('div'); ctrl.append(vBox);
    P.seg(vBox, { label: '电压表接在', options: [['R1', 'R₁ 两端'], ['R2', 'R₂ 两端']], value: vOn, onChange: (v) => { vOn = v; upd(); } });
    const ro = P.readout(ctrl); const why = P.note(ctrl, '', true);
    const ar = (k) => (trend[k] > 0 ? ' <span style="color:var(--red)">↑</span>' : trend[k] < 0 ? ' <span style="color:var(--blue)">↓</span>' : '');
    function upd() {
      const v = calc();
      if (mode === 's') {
        ro.set([['电流 I（电流表）', nf(v.I, 3) + ' A' + ar('I')], ['R₁ 两端电压 U₁', nf(v.U1) + ' V' + ar('U1')], ['R₂ 两端电压 U₂', nf(v.U2) + ' V' + ar('U2')], ['R₂ 的电功率 P₂', nf(v.P2, 3) + ' W' + ar('P2')]]);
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
  mount(host, ctrl) {
    let mode = 'g', v0 = 6, H = 20, al = 37, dtS = 0.2, vec = true, proj = true, tNow = 0;
    const geo = () => {
      if (mode === 'g') return { tE: Math.sqrt(2 * H / G), H0: H };
      const ta = Math.tan(al * D2R), tE = 2 * v0 * ta / G, drop = .5 * G * tE * tE; return { tE, H0: Math.max(drop * 1.3, 1), ta };
    };
    const pos = (t, g0) => [v0 * t, g0.H0 - .5 * G * t * t];
    const st = new P.Stage(host, {
      zoom: true, pan: true,
      hit: (px, py, r) => { const b = pos(tNow, geo()); return Math.hypot(st.X(b[0]) - px, st.Y(b[1]) - py) < r + 6 ? 'ball' : null; },
      move: (_, x) => pl.set(x / v0),
      draw: (c, s) => {
        const K = s.c, g0 = geo(), t = tNow, span = Math.max(s.xmax - s.xmin, 1);
        if (mode === 'g') {
          s.seg(s.xmin, 0, s.xmax, 0, { color: K.ink, width: 2 });
          c.save(); c.fillStyle = K.ink3; c.globalAlpha = .25; c.fillRect(s.X(0) - 22, s.Y(g0.H0), 22, s.Y(0) - s.Y(g0.H0)); c.restore();
        } else {
          const xb = g0.H0 / g0.ta;
          s.path([[0, g0.H0], [xb, 0], [0, 0], [0, g0.H0]], { color: K.ink, width: 2, fillArea: true, fillAlpha: .07 });
          const ra = 26; c.save(); c.strokeStyle = K.ink2; c.lineWidth = 1.4; c.beginPath(); c.arc(s.X(xb), s.Y(0), ra, Math.PI, Math.PI + al * D2R); c.stroke(); c.restore();
          P.textPx(c, 'α', s.X(xb) - ra - 10, s.Y(0) - 8, { italic: true, serif: true, c: K });
        }
        s.fn((x) => g0.H0 - .5 * G * (x / v0) ** 2, { from: 0, to: v0 * g0.tE, color: K.ink3, width: 1.5, dash: [6, 5] });
        for (let tk = 0; tk <= g0.tE + 1e-9; tk += dtS) {
          const [x, y] = pos(tk, g0);
          if (proj) { s.dot(x, g0.H0, { r: 3.5, color: K.blue }); s.dot(0, y, { r: 3.5, color: K.red }); }
          s.dot(x, y, { r: 6.5, hollow: true, color: K.ink2 });
        }
        const [bx, by] = pos(t, g0);
        if (proj) { s.seg(bx, by, bx, g0.H0, { color: K.blue, width: 1, dash: [3, 4] }); s.seg(bx, by, 0, by, { color: K.red, width: 1, dash: [3, 4] }); }
        if (mode === 'i') {
          const tm = g0.tE / 2, M = pos(tm, g0), d = [Math.cos(al * D2R), -Math.sin(al * D2R)];
          const k = (M[0] - 0) * d[0] + (M[1] - g0.H0) * d[1], foot = [d[0] * k, g0.H0 + d[1] * k];
          s.seg(M[0], M[1], foot[0], foot[1], { color: K.amber, width: 2, dash: [6, 4] }); s.dot(M[0], M[1], { r: 4, color: K.amber });
          s.text('离斜面最远', M[0], M[1], { dx: 10, dy: -14, size: 13, color: K.amber, bg: true });
        }
        if (vec) {
          const vs = span * .022, vx = v0, vy = -G * t, O = [0, g0.H0];
          s.seg(O[0], O[1], bx, by, { color: K.amber, width: 1.6, dash: [6, 5] });
          s.arrow(bx, by, bx + vx * vs, by, { color: K.blue, width: 2.2 }); s.arrow(bx, by, bx, by + vy * vs, { color: K.red, width: 2.2 });
          s.seg(bx + vx * vs, by, bx + vx * vs, by + vy * vs, { color: K.ink3, width: 1, dash: [3, 4] }); s.seg(bx, by + vy * vs, bx + vx * vs, by + vy * vs, { color: K.ink3, width: 1, dash: [3, 4] });
          s.arrow(bx, by, bx + vx * vs, by + vy * vs, { color: K.ink, width: 2.6 });
          s.text('v₀', bx + vx * vs, by, { dx: 6, dy: -10, color: K.blue, bold: true, size: 14 });
          if (t > 0) {
            s.text('v_y', bx, by + vy * vs, { dx: -26, dy: 0, color: K.red, bold: true, size: 14 });
            const th = Math.atan2(G * t, v0); c.save(); c.strokeStyle = K.ink; c.lineWidth = 1.4; c.beginPath(); c.arc(s.X(bx), s.Y(by), 22, 0, th); c.stroke(); c.restore();
            P.textPx(c, 'θ', s.X(bx) + 30 * Math.cos(th / 2), s.Y(by) + 30 * Math.sin(th / 2), { italic: true, serif: true, c: K, align: 'center' });
            const a2 = Math.atan2(G * t / 2, v0); c.save(); c.strokeStyle = K.amber; c.lineWidth = 1.4; c.beginPath(); c.arc(s.X(0), s.Y(g0.H0), 30, 0, a2); c.stroke(); c.restore();
            P.textPx(c, 'α', s.X(0) + 40 * Math.cos(a2 / 2), s.Y(g0.H0) + 40 * Math.sin(a2 / 2), { italic: true, serif: true, color: K.amber, c: K, align: 'center' });
          }
        }
        s.handle(bx, by, K.red);
      },
    });
    function refit() {
      const g0 = geo(); const xr = v0 * g0.tE;
      const xmax = mode === 'g' ? xr * 1.15 + 1 : Math.max(xr * 1.25, 1), ymax = g0.H0 * 1.1, span = Math.max(xmax, ymax);
      st.setView(-span * .08, xmax, -span * .06, ymax);
      pl.setMax(); upd();
    }
    P.seg(ctrl, { label: '情形', options: [['g', '从高处平抛落地'], ['i', '从斜面顶端平抛']], value: mode, onChange: (v) => { mode = v; hBox.hidden = v !== 'g'; aBox.hidden = v !== 'i'; refit(); } });
    P.slider(ctrl, { label: '初速度 v₀', min: 1, max: 20, step: .5, value: v0, unit: ' m/s', onInput: (v) => { v0 = v; refit(); } });
    const hBox = document.createElement('div'); ctrl.append(hBox);
    P.slider(hBox, { label: '抛出点高度 H', min: 1, max: 45, step: 1, value: H, unit: ' m', onInput: (v) => { H = v; refit(); } });
    const aBox = document.createElement('div'); aBox.hidden = true; ctrl.append(aBox);
    P.slider(aBox, { label: '斜面倾角 α', min: 15, max: 60, step: 1, value: al, fmt: (v) => v + '°', onInput: (v) => { al = v; refit(); } });
    P.seg(ctrl, { label: '频闪间隔', options: [[0.1, '0.1 s'], [0.2, '0.2 s'], [0.5, '0.5 s']], value: dtS, onChange: (v) => { dtS = v; st.draw(); } });
    const pl = player(ctrl, { max: () => geo().tE, speed: () => .6, onChange: (t) => { tNow = t; upd(); } });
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
  mount(host, ctrl) {
    let region = 'half', into = true, pos = true, v = 4, B = 1, d = 4, Rc = 3, fam = 'one';
    const PRE = { all: [[0, -2], 0], half: [[0, -3], 60], strip: [[0, -2], 30], circle: [[-7, 0], 0] };
    let S = [...PRE.half[0]], phi = PRE.half[1];
    const inField = (x, y) => region === 'all' || (region === 'half' && x > 0) || (region === 'strip' && x > 0 && x < d) || (region === 'circle' && x * x + y * y < Rc * Rc);
    const rad = () => v / B, wdir = () => (pos ? 1 : -1) * (into ? 1 : -1);
    function trace(sx, sy, angDeg, r) {
      const w = wdir(); let x = sx, y = sy, a = angDeg * D2R; const pts = [[x, y]];
      const ds = Math.min(.04, r / 60); let inside = false, entry = null, exit = null, arc = 0, after = 0;
      for (let n = 0; n < 9000; n++) {
        const f = inField(x, y);
        if (f && !inside) { inside = true; if (!entry) entry = [x, y, a]; }
        if (!f && inside) { inside = false; if (!exit) exit = [x, y, a]; }
        if (f) {
          const am = a + w * ds / (2 * r); x += Math.cos(am) * ds; y += Math.sin(am) * ds; a += w * ds / r; arc += ds;
          if (region === 'all' && arc >= 2 * Math.PI * r) { pts.push([x, y]); break; }
        } else { x += Math.cos(a) * ds; y += Math.sin(a) * ds; if (exit) after += ds; }
        if (n % 2 === 0) pts.push([x, y]);
        if (Math.abs(x) > 40 || Math.abs(y) > 40 || after > 30) break;
      }
      pts.push([x, y]);
      return { pts, entry, exit, arc, w };
    }
    const st = new P.Stage(host, {
      zoom: true, pan: true,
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
      draw: (c, s) => {
        const K = s.c, r = rad();
        c.save(); c.fillStyle = K.blue; c.globalAlpha = .06;
        if (region === 'all') c.fillRect(0, 0, s.w, s.h);
        if (region === 'half') c.fillRect(s.X(0), 0, Math.max(0, s.w - s.X(0)), s.h);
        if (region === 'strip') c.fillRect(s.X(0), 0, s.X(d) - s.X(0), s.h);
        if (region === 'circle') { c.beginPath(); c.arc(s.X(0), s.Y(0), Rc * s.sx, 0, 7); c.fill(); }
        c.restore();
        const sp = 44 / s.sx; c.save(); c.strokeStyle = K.ink3; c.fillStyle = K.ink3; c.lineWidth = 1.3;
        for (let gx = Math.ceil(s.xmin / sp) * sp; gx < s.xmax; gx += sp) for (let gy = Math.ceil(s.ymin / sp) * sp; gy < s.ymax; gy += sp) {
          if (!inField(gx + sp / 2, gy + sp / 2)) continue; const px = s.X(gx + sp / 2), py = s.Y(gy + sp / 2);
          if (into) { c.beginPath(); c.moveTo(px - 4, py - 4); c.lineTo(px + 4, py + 4); c.moveTo(px + 4, py - 4); c.lineTo(px - 4, py + 4); c.stroke(); }
          else { c.beginPath(); c.arc(px, py, 2.4, 0, 7); c.fill(); }
        }
        c.restore();
        const bd = { color: K.ink2, width: 1.8 };
        if (region === 'half') s.seg(0, s.ymin, 0, s.ymax, bd);
        if (region === 'strip') { s.seg(0, s.ymin, 0, s.ymax, bd); s.seg(d, s.ymin, d, s.ymax, bd); s.text(`d = ${nf(d)}`, d / 2, s.ymax, { dy: 16, align: 'center', size: 13, color: K.ink2, bg: true }); }
        if (region === 'circle') s.circle(0, 0, Rc, bd);
        if (fam === 'rot') for (let k = -12; k <= 12; k++) if (k) s.path(trace(S[0], S[1], phi + k * 7.5, r).pts, { color: K.ink3, width: 1.1, alpha: .6 });
        if (fam === 'scale') [.25, .5, .75, 1.25, 1.5, 2, 3].forEach((m) => s.path(trace(S[0], S[1], phi, r * m).pts, { color: K.ink3, width: 1.1, alpha: .6 }));
        const tr = trace(S[0], S[1], phi, r);
        s.path(tr.pts, { color: K.red, width: 2.8 });
        if (tr.entry) {
          const [ex, ey, ea] = tr.entry, cx = ex - tr.w * r * Math.sin(ea), cy = ey + tr.w * r * Math.cos(ea);
          s.dot(cx, cy, { r: 3.5, color: K.blue }); s.text('O′', cx, cy, { dx: 8, dy: 12, color: K.blue, bold: true, size: 14 });
          s.seg(cx, cy, ex, ey, { color: K.blue, width: 1.3, dash: [5, 4] });
          if (tr.exit) s.seg(cx, cy, tr.exit[0], tr.exit[1], { color: K.blue, width: 1.3, dash: [5, 4] });
          const n = tr.pts.length, mid = tr.pts[Math.floor(n * .25)], mid2 = tr.pts[Math.floor(n * .25) + 1];
          if (mid && mid2) P.arrowPx(c, s.X(mid[0]), s.Y(mid[1]), s.X(mid2[0]) + (s.X(mid2[0]) - s.X(mid[0])) * 8, s.Y(mid2[1]) + (s.Y(mid2[1]) - s.Y(mid[1])) * 8, { color: K.red, width: 2.4, head: 11 });
        }
        s.arrow(S[0], S[1], S[0] + 2.2 * Math.cos(phi * D2R), S[1] + 2.2 * Math.sin(phi * D2R), { color: K.ink, width: 2.4 });
        s.handle(S[0], S[1], K.red); s.handle(S[0] + 2.2 * Math.cos(phi * D2R), S[1] + 2.2 * Math.sin(phi * D2R), K.ink);
        s.text(pos ? '+q' : '−q', S[0], S[1], { dx: -12, dy: 18, align: 'center', bold: true, color: K.red });
        s.text('v', S[0] + 2.2 * Math.cos(phi * D2R), S[1] + 2.2 * Math.sin(phi * D2R), { dx: 12, dy: -12, italic: true, serif: true, bold: true });
      },
    });
    st.setView(-10, 10, -7, 7);
    P.seg(ctrl, { label: '磁场区域', options: [['all', '全空间'], ['half', '单边界'], ['strip', '条形'], ['circle', '圆形']], value: region, onChange: (vv) => { region = vv; S = [...PRE[vv][0]]; phi = PRE[vv][1]; dBox.hidden = vv !== 'strip'; cBox.hidden = vv !== 'circle'; upd(); } });
    P.seg(ctrl, { label: '磁场方向', options: [['in', '垂直纸面向里 ×'], ['out', '向外 •']], value: 'in', onChange: (vv) => { into = vv === 'in'; upd(); } });
    P.seg(ctrl, { label: '粒子电性', options: [['p', '正电荷'], ['n', '负电荷']], value: 'p', onChange: (vv) => { pos = vv === 'p'; upd(); } });
    P.slider(ctrl, { label: '速度 v', min: 1, max: 10, step: .5, value: v, onInput: (vv) => { v = vv; upd(); } });
    P.slider(ctrl, { label: '磁感应强度 B', min: .5, max: 3, step: .1, value: B, onInput: (vv) => { B = vv; upd(); } });
    const dBox = document.createElement('div'); dBox.hidden = true; ctrl.append(dBox);
    P.slider(dBox, { label: '磁场宽度 d', min: 1, max: 8, step: .5, value: d, onInput: (vv) => { d = vv; upd(); } });
    const cBox = document.createElement('div'); cBox.hidden = true; ctrl.append(cBox);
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
    return () => st.destroy();
  },
});

/* ============ 7 传送带与板块 ============ */
function simBelt(o) {
  const dt = .002, tmax = 15, th = o.th ? o.th * D2R : 0;
  const gs = G * Math.sin(th), fm = o.mu * G * Math.cos(th), canStick = gs <= fm + 1e-12;
  let x = o.x0, v = o.v0, t = 0, stuck = false, rel = 0, tC = null, tOut = null, side = null;
  const out = [[0, x, v, 0]];
  for (let n = 1; t < tmax; n++) {
    const dv = v - o.u; let a;
    if (stuck) a = 0;
    else if (Math.abs(dv) < 1e-9) { if (canStick) { stuck = true; a = 0; if (tC === null) tC = t; } else a = -gs + fm; }
    else a = -gs - sgn(dv) * fm;
    let vn = v + a * dt;
    if (!stuck && Math.abs(dv) >= 1e-9 && sgn(vn - o.u) !== sgn(dv)) { vn = o.u; if (tC === null) tC = t + dt; if (canStick) stuck = true; }
    if (!stuck) rel += Math.abs((v + vn) / 2 - o.u) * dt;
    x += (v + vn) / 2 * dt; v = vn; t += dt;
    if (x > o.L || x < 0) { tOut = t; side = x > o.L ? 'end' : 'start'; x = T.clamp(x, 0, o.L); out.push([t, x, v, rel]); break; }
    if (n % 5 === 0) out.push([t, x, v, rel]);
  }
  return { out, tC, tOut, side, canStick };
}
function simBoard(o) {
  const dt = .002, tmax = 15, f1 = o.mu1 * o.m * G, f2 = o.mu2 * (o.m + o.M) * G;
  let xb = 0, vb = o.v0, xB = 0, vB = 0, t = 0, tog = false, rel = 0, tC = null, tOff = null, tStop = null;
  const out = [[0, xb, vb, xB, vB, 0]];
  for (let n = 1; t < tmax; n++) {
    let ab, aB;
    if (!tog) {
      const dir = sgn(vb - vB) || 1, fb = -dir * f1; ab = fb / o.m;
      const drive = -fb;
      if (Math.abs(vB) > 1e-9) aB = (drive - sgn(vB) * f2) / o.M;
      else aB = Math.abs(drive) > f2 ? (drive - sgn(drive) * f2) / o.M : 0;
    } else ab = aB = Math.abs(vb) > 1e-9 ? -sgn(vb) * o.mu2 * G : 0;
    let vbn = vb + ab * dt, vBn = vB + aB * dt;
    if (!tog && Math.abs(vB) > 1e-9 && sgn(vBn) !== sgn(vB)) vBn = 0;
    if (tog && Math.abs(vb) > 1e-9 && sgn(vbn) !== sgn(vb)) vbn = vBn = 0;
    if (!tog && sgn(vb - vB) !== 0 && sgn(vbn - vBn) !== sgn(vb - vB)) { const vc = (vbn + vBn) / 2; vbn = vBn = vc; if (tC === null) tC = t + dt; if (o.mu2 <= o.mu1 + 1e-12) tog = true; }
    if (!tog) rel += Math.abs((vb + vbn) / 2 - (vB + vBn) / 2) * dt;
    xb += (vb + vbn) / 2 * dt; xB += (vB + vBn) / 2 * dt; vb = vbn; vB = vBn; t += dt;
    if (xb - xB > o.L) { tOff = t; out.push([t, xb, vb, xB, vB, rel]); break; }
    if (Math.abs(vb) < 1e-9 && Math.abs(vB) < 1e-9) { tStop = t; out.push([t, xb, vb, xB, vB, rel]); break; }
    if (n % 5 === 0) out.push([t, xb, vb, xB, vB, rel]);
  }
  return { out, tC, tOff, tStop };
}
T.demo({
  id: 'belt', course: 'ph', title: '传送带与板块模型', kps: ['ph.belt', 'ph.board', 'ph.n2', 'ph.graph'], formula: 'Q=f\\cdot\\Delta x_{\\text{相对}}',
  desc: '水平、倾斜传送带和板块模型：自动判断摩擦力方向和能否共速，同步画 v–t 图像，阴影面积就是相对滑动的距离。',
  mount(host, ctrl) {
    let mode = 'h', u = 4, v0 = 0, mu = .4, L = 8, th = 30, start = 'b', M = 2, vb0 = 6, mu1 = .4, mu2 = .1, LB = 6, tNow = 0, sim = null;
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
    function drawBelt(c, K, A, cur) {
      const x = cur[1], v = cur[2], incl = mode === 'i', a = incl ? th * D2R : 0, pr = 16;
      const kx = Math.min((A.w - 100) / (L * Math.cos(a)), incl ? (A.h - 120) / (L * Math.sin(a)) : 1e9);
      const len = L * kx, ox = A.x + (A.w - len * Math.cos(a)) / 2, oy = A.y + A.h / 2 + len * Math.sin(a) / 2 + 10;
      const tp = (px, py) => [ox + px * Math.cos(a) + py * Math.sin(a), oy - px * Math.sin(a) + py * Math.cos(a)];
      if (incl) {
        c.save(); c.strokeStyle = K.ink3; c.lineWidth = 1.4; c.beginPath(); const g1 = tp(0, pr + 4); c.moveTo(g1[0] - 20, g1[1]); c.lineTo(tp(len, 0)[0] + 20, g1[1]); c.stroke();
        c.setLineDash([4, 4]); const tt = tp(len, pr + 4); c.beginPath(); c.moveTo(tt[0], tt[1]); c.lineTo(tt[0], g1[1]); c.stroke(); c.restore();
        P.textPx(c, `θ = ${th}°`, g1[0] + 46, g1[1] - 12, { size: 13, color: K.ink2, c: K });
      }
      c.save(); c.translate(ox, oy); c.rotate(-a);
      c.strokeStyle = K.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -pr); c.lineTo(len, -pr); c.arc(len, 0, pr, -Math.PI / 2, Math.PI / 2); c.lineTo(0, pr); c.arc(0, 0, pr, Math.PI / 2, Math.PI * 1.5); c.stroke();
      [0, len].forEach((px) => { c.strokeStyle = K.ink2; c.lineWidth = 1.4; c.beginPath(); c.arc(px, 0, pr - 5, 0, 7); c.stroke(); c.fillStyle = K.ink2; c.beginPath(); c.arc(px, 0, 3, 0, 7); c.fill(); });
      const off = ((u * tNow * kx) % 24 + 24) % 24; c.strokeStyle = K.ink3; c.lineWidth = 1.5;
      for (let p = off; p < len; p += 24) { c.beginPath(); c.moveTo(p, -pr); c.lineTo(p - 5, -pr + 5); c.stroke(); }
      for (let p = len - off; p > 0; p -= 24) { c.beginPath(); c.moveTo(p, pr); c.lineTo(p + 5, pr - 5); c.stroke(); }
      const bs = 30, bx = x * kx;
      c.fillStyle = K.red; c.globalAlpha = .85; c.fillRect(bx - bs / 2, -pr - bs, bs, bs); c.globalAlpha = 1;
      if (Math.abs(v) > .05) P.arrowPx(c, bx, -pr - bs - 12, bx + v * 9, -pr - bs - 12, { color: K.red, width: 2.2, head: 9 });
      if (Math.abs(u) > .05) P.arrowPx(c, len / 2 - u * 6, pr + 20, len / 2 + u * 6, pr + 20, { color: K.blue, width: 2.2, head: 9 });
      const fd = Math.abs(v - u) > 1e-3 ? -sgn(v - u) : incl ? 1 : 0;
      if (fd && (Math.abs(v - u) > 1e-3 || sim.canStick)) P.arrowPx(c, bx, -pr - 4, bx + fd * 26, -pr - 4, { color: K.amber, width: 2.4, head: 8 });
      c.restore();
      const lb = tp(bx, -pr - bs - 26); P.textPx(c, `v = ${nf(v)} m/s`, lb[0], lb[1], { align: 'center', bold: true, color: K.red, bg: true, c: K });
      const lu = tp(len / 2, pr + 40); P.textPx(c, `传送带 u = ${nf(u)} m/s`, lu[0], lu[1], { align: 'center', color: K.blue, bg: true, c: K, size: 13 });
      const lf = tp(bx, -pr + 14); if (fd && (Math.abs(v - u) > 1e-3 || sim.canStick)) P.textPx(c, Math.abs(v - u) > 1e-3 ? 'f 滑' : 'f 静', lf[0] + fd * 22, lf[1], { align: 'center', size: 12, color: K.amber, c: K });
    }
    function drawBoard(c, K, A, cur) {
      const [, xb, vb, xB, vB] = cur, last = sim.out[sim.out.length - 1];
      const maxX = Math.max(LB, last[3] + LB, last[1] + 1) + .5, k = (A.w - 60) / maxX, gx = A.x + 30, gy = A.y + A.h * .6;
      c.strokeStyle = K.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(A.x + 10, gy); c.lineTo(A.x + A.w - 10, gy); c.stroke();
      c.strokeStyle = K.ink3; c.lineWidth = 1; for (let px = A.x + 14; px < A.x + A.w - 10; px += 12) { c.beginPath(); c.moveTo(px, gy); c.lineTo(px - 7, gy + 7); c.stroke(); }
      const bh = 16, bl = gx + xB * k;
      c.fillStyle = K.blue; c.globalAlpha = .22; c.fillRect(bl, gy - bh, LB * k, bh); c.globalAlpha = 1; c.strokeStyle = K.blue; c.lineWidth = 1.6; c.strokeRect(bl, gy - bh, LB * k, bh);
      const s0 = 28, kx = gx + xb * k;
      c.fillStyle = K.red; c.globalAlpha = .85; c.fillRect(kx, gy - bh - s0, s0, s0); c.globalAlpha = 1;
      if (Math.abs(vb) > .05) P.arrowPx(c, kx + s0 / 2, gy - bh - s0 - 12, kx + s0 / 2 + vb * 8, gy - bh - s0 - 12, { color: K.red, width: 2.2, head: 9 });
      if (Math.abs(vB) > .05) P.arrowPx(c, bl + LB * k / 2, gy + 22, bl + LB * k / 2 + vB * 8, gy + 22, { color: K.blue, width: 2.2, head: 9 });
      P.textPx(c, `物块 m = ${m} kg，v = ${nf(vb)} m/s`, kx, gy - bh - s0 - 30, { bold: true, color: K.red, bg: true, c: K, size: 13 });
      P.textPx(c, `木板 M = ${nf(M)} kg，v = ${nf(vB)} m/s`, bl, gy + 42, { color: K.blue, bg: true, c: K, size: 13 });
    }
    const st = new P.Stage(host, {
      hit: (px, py) => (chartRef && chartRef.has(px, py) ? 'chart' : null),
      move: (_, x, y, p) => pl.set(chartRef.at(p.x)),
      draw: (c, s) => {
        if (!sim) return;
        const K = s.c, Lr = split(s, .55), cur = at(tNow);
        if (mode === 'b') drawBoard(c, K, Lr.A, cur); else drawBelt(c, K, Lr.A, cur);
        const o = sim.out, te = Math.max(1, tEnd() + .2);
        const vals = o.flatMap((rr) => (sim.board ? [rr[2], rr[4]] : [rr[2], u]));
        const lo = Math.min(0, ...vals), hi = Math.max(.5, ...vals), pad = (hi - lo) * .15 || 1;
        const ch = chart(c, K, Lr.B, { x0: 0, x1: te, y0: lo < 0 ? lo - pad : 0, y1: hi + pad, xl: 't/s', yl: 'v/(m·s⁻¹)' });
        chartRef = ch;
        const A1 = o.map((rr) => [rr[0], rr[2]]), B1 = o.map((rr) => [rr[0], sim.board ? rr[4] : u]);
        ch.band(A1, B1, K.amber, .25);
        ch.line(B1, { color: K.blue, width: 2.2 }); ch.line(A1, { color: K.red, width: 2.6 });
        if (sim.tC !== null) ch.vline(sim.tC, K.ink3, `共速 t = ${nf(sim.tC)} s`);
        ch.dot(Math.min(tNow, tEnd()), cur[2], K.red); ch.dot(Math.min(tNow, tEnd()), sim.board ? cur[4] : u, K.blue, 4.5);
        P.textPx(c, '— 物块', ch.x1 - 120, ch.y0 + 8, { color: K.red, size: 13, bold: true, c: K });
        P.textPx(c, sim.board ? '— 木板' : '— 传送带', ch.x1 - 60, ch.y0 + 8, { color: K.blue, size: 13, bold: true, c: K });
      },
    });
    const reset = () => { run(); pl.setMax(); pl.set(0); };
    P.seg(ctrl, { label: '模型', options: [['h', '水平传送带'], ['i', '倾斜传送带'], ['b', '板块']], value: mode, onChange: (vv) => { mode = vv; beltBox.hidden = vv === 'b'; boardBox.hidden = vv !== 'b'; incBox.hidden = vv !== 'i'; reset(); } });
    const beltBox = document.createElement('div'); beltBox.className = 'stack'; ctrl.append(beltBox);
    const incBox = document.createElement('div'); incBox.className = 'stack'; incBox.hidden = true;
    P.slider(beltBox, { label: '传送带速度 u（正：向右 / 沿斜面向上）', min: -6, max: 6, step: .5, value: u, unit: ' m/s', onInput: (vv) => { u = vv; reset(); } });
    P.slider(beltBox, { label: '物块初速度 v₀', min: -6, max: 6, step: .5, value: v0, unit: ' m/s', onInput: (vv) => { v0 = vv; reset(); } });
    beltBox.append(incBox);
    P.seg(incBox, { label: '物块放在', options: [['b', '底端（向上运动）'], ['t', '顶端（向下运动）']], value: start, onChange: (vv) => { start = vv; reset(); } });
    P.slider(incBox, { label: '倾角 θ', min: 10, max: 45, step: 1, value: th, fmt: (vv) => vv + '°', onInput: (vv) => { th = vv; reset(); } });
    P.slider(beltBox, { label: '动摩擦因数 μ', min: .1, max: 1, step: .05, value: mu, onInput: (vv) => { mu = vv; reset(); } });
    P.slider(beltBox, { label: '传送带长度 L', min: 2, max: 16, step: 1, value: L, unit: ' m', onInput: (vv) => { L = vv; reset(); } });
    const boardBox = document.createElement('div'); boardBox.className = 'stack'; boardBox.hidden = true; ctrl.append(boardBox);
    P.slider(boardBox, { label: '木板质量 M（物块 m = 1 kg）', min: .5, max: 4, step: .5, value: M, unit: ' kg', onInput: (vv) => { M = vv; reset(); } });
    P.slider(boardBox, { label: '物块初速度 v₀', min: 1, max: 8, step: .5, value: vb0, unit: ' m/s', onInput: (vv) => { vb0 = vv; reset(); } });
    P.slider(boardBox, { label: '物块与木板 μ₁', min: .1, max: .6, step: .05, value: mu1, onInput: (vv) => { mu1 = vv; reset(); } });
    P.slider(boardBox, { label: '木板与地面 μ₂', min: 0, max: .3, step: .05, value: mu2, onInput: (vv) => { mu2 = vv; reset(); } });
    P.slider(boardBox, { label: '木板长度', min: 1, max: 10, step: .5, value: LB, unit: ' m', onInput: (vv) => { LB = vv; reset(); } });
    run();
    const pl = player(ctrl, { max: tEnd, speed: () => .7, onChange: (t) => { tNow = t; upd(); } });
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
        ro.set([['物块速度', nf(cur[2]) + ' m/s'], ['木板速度', nf(cur[4]) + ' m/s'], ['共速时刻', sim.tC !== null ? nf(sim.tC) + ' s' : '未共速'], ['物块相对木板滑动', nf(cur[5]) + ' m'], ['摩擦生热 Q₁ = μ₁mg·Δx', nf(mu1 * m * G * cur[5]) + ' J'], ['结局', sim.tOff !== null ? `${nf(sim.tOff)} s 时物块从木板右端滑落` : mu2 > mu1 ? '共速后不能一起减速，各自减速' : '共速后一起减速直到停止']]);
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
  mount(host, ctrl) {
    let A = 5, lam = 4, Tp = 2, dir = 1, xp = 3, tNow = 0, ghost = false, C1 = null;
    const y = (x, t) => A * Math.sin(2 * Math.PI * (x / lam - dir * t / Tp));
    const vy = (x, t) => -dir * (2 * Math.PI / Tp) * A * Math.cos(2 * Math.PI * (x / lam - dir * t / Tp));
    const st = new P.Stage(host, {
      hit: (px, py, r) => (C1 && Math.abs(px - C1.X(xp)) < r + 6 && C1.has(px, py) ? 'P' : null),
      move: (_, x, yy, p) => { xp = T.clamp(Math.round(C1.at(p.x) * 2) / 2, 0, 12); sx.set(xp); upd(); },
      draw: (c, s) => {
        const K = s.c, top = { x: 0, y: 0, w: s.w, h: s.h * .56 }, bot = { x: 0, y: s.h * .56 + 4, w: s.w, h: s.h * .44 - 4 };
        const c1 = chart(c, K, top, { x0: 0, x1: 12, y0: -12, y1: 12, xl: 'x/m', yl: 'y/cm', xstep: 1, ystep: 5, title: `t = ${nf(tNow)} s 时的波形` }); C1 = c1;
        if (ghost) { c1.fn((x) => y(x, tNow + Tp / 4), { color: K.blue, width: 1.6, dash: [6, 5] }); c1.label('T/4 后', 12, y(12, tNow + Tp / 4), { dx: -4, dy: -12, align: 'right', color: K.blue }); }
        c1.fn((x) => y(x, tNow), { color: K.ink, width: 2.4 });
        for (let x = 0; x <= 12 + 1e-9; x += .5) { c.beginPath(); c.arc(c1.X(x), c1.Y(y(x, tNow)), 3.6, 0, 7); c.fillStyle = K.ink2; c.fill(); }
        const yp = y(xp, tNow), vp = vy(xp, tNow), vmax = 2 * Math.PI * A / Tp;
        c.save(); c.strokeStyle = K.red; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(c1.X(xp), c1.ay); c.lineTo(c1.X(xp), c1.Y(yp)); c.stroke(); c.restore();
        if (Math.abs(vp) > vmax * .03) P.arrowPx(c, c1.X(xp) + 16, c1.Y(yp), c1.X(xp) + 16, c1.Y(yp) - vp / vmax * 44, { color: K.red, width: 2.4, head: 9 });
        c.beginPath(); c.arc(c1.X(xp), c1.Y(yp), 7, 0, 7); c.fillStyle = K.red; c.fill();
        P.textPx(c, 'P', c1.X(xp) - 14, c1.Y(yp) - 14, { bold: true, color: K.red, c: K, align: 'center' });
        const ax0 = c1.x0 + 20, ax1 = c1.x0 + 90, ayy = c1.y0 + 4;
        P.arrowPx(c, dir > 0 ? ax0 : ax1, ayy, dir > 0 ? ax1 : ax0, ayy, { color: K.blue, width: 2.4, head: 10 });
        P.textPx(c, `v = ${nf(lam / Tp)} m/s`, ax1 + 10, ayy, { color: K.blue, size: 13, c: K });
        const c2 = chart(c, K, bot, { x0: 0, x1: 2 * Tp, y0: -12, y1: 12, xl: 't/s', yl: 'y/cm', ystep: 5, title: `质点 P（x = ${nf(xp)} m）的振动图像` });
        c2.fn((t) => y(xp, t), { color: K.red, width: 2.4 });
        const tm = tNow % (2 * Tp); c2.guide(tm, y(xp, tm), K.red); c2.dot(tm, y(xp, tm), K.red);
      },
    });
    P.slider(ctrl, { label: '振幅 A', min: 2, max: 10, step: 1, value: A, unit: ' cm', onInput: (v) => { A = v; upd(); } });
    P.slider(ctrl, { label: '波长 λ', min: 2, max: 8, step: .5, value: lam, unit: ' m', onInput: (v) => { lam = v; upd(); } });
    P.slider(ctrl, { label: '周期 T', min: .5, max: 4, step: .5, value: Tp, unit: ' s', onInput: (v) => { Tp = v; pl.setMax(); upd(); } });
    P.seg(ctrl, { label: '传播方向', options: [[1, '沿 x 轴正方向 →'], [-1, '← 沿 x 轴负方向']], value: dir, onChange: (v) => { dir = v; upd(); } });
    const sx = P.slider(ctrl, { label: '质点 P 的位置（可拖动）', min: 0, max: 12, step: .5, value: xp, unit: ' m', onInput: (v) => { xp = v; upd(); } });
    const pl = player(ctrl, { max: () => 2 * Tp, wrap: true, speed: () => .5, onChange: (t) => { tNow = t; upd(); }, extra: [['+T/4', () => pl.set(tNow + Tp / 4)]] });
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
  mount(host, ctrl) {
    let mode = 'v', B = 1, Lr = 1, R = 2, m = .5, v0 = 6, F = 2, into = true, gsel = 'v', tNow = 0, CH = null;
    const tau = () => m * R / (B * B * Lr * Lr), vm = () => F * R / (B * B * Lr * Lr);
    const vAt = (t) => (mode === 'v' ? v0 * Math.exp(-t / tau()) : vm() * (1 - Math.exp(-t / tau())));
    const xAt = (t) => (mode === 'v' ? v0 * tau() * (1 - Math.exp(-t / tau())) : vm() * (t - tau() * (1 - Math.exp(-t / tau()))));
    const aAt = (t) => (mode === 'v' ? -vAt(t) / tau() : (F - B * B * Lr * Lr * vAt(t) / R) / m);
    const tEnd = () => 5 * tau();
    const st = new P.Stage(host, {
      hit: (px, py) => (CH && CH.has(px, py) ? 'chart' : null),
      move: (_, x, y, p) => pl.set(CH.at(p.x)),
      draw: (c, s) => {
        const K = s.c, Lp = split(s, .55), A = Lp.A, t = tNow, v = vAt(t), x = xAt(t), I = B * Lr * v / R;
        const Imax = B * Lr * (mode === 'v' ? v0 : vm()) / R;
        const xr0 = A.x + 64, xr1 = A.x + A.w - 20, yt = A.y + A.h * .24, yb = A.y + A.h * .76, ym = (yt + yb) / 2;
        const xmax = Math.max(xAt(tEnd()), 1e-6), rx = xr0 + 44 + Math.min(1, x / xmax) * (xr1 - xr0 - 76);
        c.save(); c.strokeStyle = K.ink3; c.fillStyle = K.ink3; c.lineWidth = 1.2;
        for (let gx = xr0 + 30; gx < xr1 - 8; gx += 38) for (let gy = yt + 22; gy < yb - 10; gy += 38) {
          if (into) { c.beginPath(); c.moveTo(gx - 4, gy - 4); c.lineTo(gx + 4, gy + 4); c.moveTo(gx + 4, gy - 4); c.lineTo(gx - 4, gy + 4); c.stroke(); } else { c.beginPath(); c.arc(gx, gy, 2.4, 0, 7); c.fill(); }
        }
        c.restore();
        c.strokeStyle = K.ink; c.lineWidth = 3; c.beginPath(); c.moveTo(xr0, yt); c.lineTo(xr1, yt); c.moveTo(xr0, yb); c.lineTo(xr1, yb); c.stroke();
        c.lineWidth = 2; c.beginPath(); c.moveTo(xr0, yt); c.lineTo(xr0, ym - 22); c.moveTo(xr0, ym + 22); c.lineTo(xr0, yb); c.stroke();
        c.fillStyle = K.bg; c.fillRect(xr0 - 10, ym - 22, 20, 44); c.strokeRect(xr0 - 10, ym - 22, 20, 44);
        P.textPx(c, `R = ${nf(R)} Ω`, xr0 - 16, ym, { align: 'right', size: 13, c: K });
        c.strokeStyle = K.amber; c.lineWidth = 7; c.beginPath(); c.moveTo(rx, yt - 12); c.lineTo(rx, yb + 12); c.stroke();
        P.textPx(c, `L = ${nf(Lr)} m`, rx + 10, yb + 22, { size: 12, color: K.ink2, c: K });
        if (I > Imax * .01) {
          const ccw = into ? 1 : -1, al = .35 + .65 * Math.min(1, I / (Imax || 1)), col = K.red;
          c.save(); c.globalAlpha = al;
          const arr = (x1, y1, x2, y2) => P.arrowPx(c, x1, y1, x2, y2, { color: col, width: 2.4, head: 10 });
          arr(rx + 14, ym + 16 * ccw, rx + 14, ym - 16 * ccw);
          const mx = (xr0 + rx) / 2; arr(mx + 16 * ccw, yt - 14, mx - 16 * ccw, yt - 14); arr(mx - 16 * ccw, yb + 14, mx + 16 * ccw, yb + 14);
          arr(xr0 + 20, ym - 14 * ccw, xr0 + 20, ym + 14 * ccw);
          c.restore();
          P.textPx(c, `I = ${nf(I, 3)} A`, mx, yt - 32, { align: 'center', bold: true, color: K.red, bg: true, c: K });
        }
        const fa = B * I * Lr, fs = 14;
        if (fa > 1e-4) { P.arrowPx(c, rx, ym + 28, rx - Math.min(90, 12 + fa * fs), ym + 28, { color: K.blue, width: 2.6, head: 10 }); P.textPx(c, 'F安', rx - Math.min(90, 12 + fa * fs) - 6, ym + 28, { align: 'right', color: K.blue, bold: true, size: 13, c: K }); }
        if (mode === 'F') { P.arrowPx(c, rx, ym - 28, rx + Math.min(90, 12 + F * fs), ym - 28, { color: K.ink, width: 2.6, head: 10 }); P.textPx(c, 'F', rx + Math.min(90, 12 + F * fs) + 6, ym - 28, { color: K.ink, bold: true, size: 13, c: K }); }
        if (v > .01) { P.arrowPx(c, rx, yt - 26, rx + Math.min(80, 10 + v * 8), yt - 26, { color: K.amber, width: 2.4, head: 9 }); P.textPx(c, `v = ${nf(v)} m/s`, rx + Math.min(80, 10 + v * 8) + 6, yt - 26, { color: K.amber, bold: true, size: 13, c: K }); }
        const te = tEnd(); let ch;
        if (gsel === 'v') { const vt = mode === 'v' ? v0 : vm(); ch = chart(c, K, Lp.B, { x0: 0, x1: te, y0: 0, y1: vt * 1.2, xl: 't/s', yl: 'v/(m·s⁻¹)' }); if (mode === 'F') { ch.line([[0, vm()], [te, vm()]], { color: K.ink3, width: 1.2, dash: [6, 5] }); ch.label(`vₘ = ${nf(vm())}`, te, vm(), { dx: -4, dy: -12, align: 'right', color: K.ink2 }); } ch.fn(vAt, { color: K.amber, width: 2.6 }); ch.guide(t, v, K.amber); ch.dot(t, v, K.amber); }
        else if (gsel === 'i') { ch = chart(c, K, Lp.B, { x0: 0, x1: te, y0: 0, y1: Imax * 1.2 || 1, xl: 't/s', yl: 'I/A' }); ch.fn((tt) => B * Lr * vAt(tt) / R, { color: K.red, width: 2.6 }); ch.guide(t, I, K.red); ch.dot(t, I, K.red); }
        else { const a0 = aAt(0); ch = chart(c, K, Lp.B, { x0: 0, x1: te, y0: Math.min(0, a0) * 1.2, y1: Math.max(0, a0) * 1.2 || 1, xl: 't/s', yl: 'a/(m·s⁻²)' }); ch.fn(aAt, { color: K.blue, width: 2.6 }); ch.dot(t, aAt(t), K.blue); }
        CH = ch;
      },
    });
    P.seg(ctrl, { label: '情形', options: [['v', '给初速度 v₀ 后撤去外力'], ['F', '恒力 F 从静止拉动']], value: mode, onChange: (vv) => { mode = vv; vBox.hidden = vv !== 'v'; fBox.hidden = vv !== 'F'; reset(); } });
    P.slider(ctrl, { label: '磁感应强度 B', min: .5, max: 2, step: .1, value: B, unit: ' T', onInput: (vv) => { B = vv; reset(); } });
    P.slider(ctrl, { label: '导轨间距 L', min: .5, max: 1.5, step: .1, value: Lr, unit: ' m', onInput: (vv) => { Lr = vv; reset(); } });
    P.slider(ctrl, { label: '电阻 R', min: .5, max: 5, step: .5, value: R, unit: ' Ω', onInput: (vv) => { R = vv; reset(); } });
    P.slider(ctrl, { label: '导体棒质量 m', min: .1, max: 2, step: .1, value: m, unit: ' kg', onInput: (vv) => { m = vv; reset(); } });
    const vBox = document.createElement('div'); ctrl.append(vBox);
    P.slider(vBox, { label: '初速度 v₀', min: 1, max: 10, step: .5, value: v0, unit: ' m/s', onInput: (vv) => { v0 = vv; reset(); } });
    const fBox = document.createElement('div'); fBox.hidden = true; ctrl.append(fBox);
    P.slider(fBox, { label: '拉力 F', min: .5, max: 5, step: .5, value: F, unit: ' N', onInput: (vv) => { F = vv; reset(); } });
    P.seg(ctrl, { label: '磁场方向', options: [['in', '垂直纸面向里 ×'], ['out', '向外 •']], value: 'in', onChange: (vv) => { into = vv === 'in'; st.draw(); } });
    P.seg(ctrl, { label: '图像', options: [['v', 'v–t'], ['i', 'I–t'], ['a', 'a–t']], value: gsel, onChange: (vv) => { gsel = vv; st.draw(); } });
    const pl = player(ctrl, { max: tEnd, speed: () => tEnd() / 6, onChange: (t) => { tNow = t; upd(); } });
    const ro = P.readout(ctrl);
    P.note(ctrl, '导轨光滑、电阻只计 R。右手定则判电流方向；安培力总是阻碍导体棒的运动。时间轴按 5 个时间常数 τ 显示。', true);
    function reset() { pl.setMax(); pl.set(0); }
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
