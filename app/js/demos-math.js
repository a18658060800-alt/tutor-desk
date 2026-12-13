/* 数理家教台 · 数学课堂演示 */
(() => {
'use strict';
const P = T.P, nf = (v, d = 2) => P.fmt(v, d);
const D2R = Math.PI / 180;
const r2 = (v) => Math.round(v * 100) / 100;
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
/* TeX 多项式：[[系数, 'x^2'], ...] */
function tx(terms) {
  let s = '';
  for (const [k, sym] of terms) {
    if (Math.abs(k) < 1e-9) continue;
    const ak = r2(Math.abs(k)); const neg = k < 0;
    s += s ? (neg ? ' - ' : ' + ') : (neg ? '-' : '');
    s += (sym && ak === 1 ? '' : String(ak)) + sym;
  }
  return s || '0';
}
const coefTex = (a) => (r2(a) === 1 ? '' : r2(a) === -1 ? '-' : String(r2(a)));
const shiftTex = (h) => (Math.abs(h) < 1e-9 ? 'x' : `(x ${h > 0 ? '-' : '+'} ${r2(Math.abs(h))})`);
function piParts(v) { // 弧度 → kπ/n 的最简分数（n ≤ 48）；凑不成分数时给小数
  const r = v / Math.PI; if (Math.abs(r) < 1e-9) return null;
  for (let den = 1; den <= 48; den++) {
    const n = Math.round(r * den);
    if (n && Math.abs(r * den - n) < 1e-6) { const g = gcd(Math.abs(n), den); return { neg: n < 0, num: Math.abs(n / g), den: den / g }; }
  }
  return { dec: v };
}
function piFrac(v) { // TeX：\frac{2\pi}{3}
  const p = piParts(v); if (!p) return '0'; if (p.dec !== undefined) return String(r2(p.dec));
  const top = `${p.num === 1 ? '' : p.num}\\pi`;
  return (p.neg ? '-' : '') + (p.den === 1 ? top : `\\frac{${top}}{${p.den}}`);
}
function piText(v) { // 纯文字：2π/3
  const p = piParts(v); if (!p) return '0'; if (p.dec !== undefined) return nf(p.dec);
  return `${p.neg ? '−' : ''}${p.num === 1 ? '' : p.num}π${p.den === 1 ? '' : '/' + p.den}`;
}

/* ============ 1 二次函数 ============ */
T.demo({
  id: 'quad', course: 'mj', title: '二次函数图像', kps: ['mj.quad', 'mj.quadx', 'mj.quadeq'], formula: 'y=ax^2+bx+c',
  desc: '拖动顶点或调参数：开口、对称轴、顶点、与坐标轴交点、判别式、增减性同步变化。',
  mount(host, ctrl) {
    let a = 1, h = 1, k = -4, mode = 'g', showAxis = true, showRoots = true, showPos = false;
    let b = -2 * a * h, c = a * h * h + k;
    const f = (x) => a * x * x + b * x + c;
    const fromGeneral = () => { h = -b / (2 * a); k = f(h); };
    const fromVertex = () => { b = -2 * a * h; c = a * h * h + k; };
    const roots = () => {
      const D = b * b - 4 * a * c; if (D < -1e-9) return [];
      if (Math.abs(D) < 1e-9) return [-b / (2 * a)];
      const s = Math.sqrt(D); return [(-b - s) / (2 * a), (-b + s) / (2 * a)].sort((p, q) => p - q);
    };
    const st = new P.Stage(host, {
      zoom: true, pan: true,
      hit: (px, py, r) => (Math.hypot(st.X(h) - px, st.Y(k) - py) < r ? 'v' : null),
      move: (_, x, y) => { h = Math.round(x * 2) / 2; k = Math.round(y * 2) / 2; fromVertex(); sync(); },
      draw: (ctx, s) => {
        s.grid(); s.axes();
        const rs = roots();
        if (showAxis) { s.seg(h, s.ymin, h, s.ymax, { color: s.c.blue, width: 1.5, dash: [7, 6] }); s.text(`x = ${nf(h)}`, h, s.ymax, { dx: 8, dy: 16, color: s.c.blue, bg: true }); }
        if (showPos) {
          s.fn((x) => (f(x) > 0 ? f(x) : NaN), { color: s.c.red, width: 8, alpha: .28 });
          const L = s.xmin, R = s.xmax, iv = [];
          if (rs.length < 2) { if (a > 0) iv.push([L, R]); } else if (a > 0) iv.push([L, rs[0]], [rs[1], R]); else iv.push([rs[0], rs[1]]);
          iv.forEach(([p, q]) => s.seg(p, 0, q, 0, { color: s.c.red, width: 5 }));
        }
        s.fn(f, { color: s.c.ink, width: 2.6 });
        if (showRoots) rs.forEach((r) => { s.dot(r, 0, { color: s.c.red }); s.text(`(${nf(r)}, 0)`, r, 0, { dy: a > 0 ? -18 : 18, align: 'center', color: s.c.red, bg: true }); });
        s.dot(0, c, { color: s.c.teal, r: 4.5 }); s.text(`(0, ${nf(c)})`, 0, c, { dx: 10, dy: 14, color: s.c.teal, bg: true });
        s.handle(h, k, s.c.red);
        s.text(`顶点 (${nf(h)}, ${nf(k)})`, h, k, { dx: 16, dy: a > 0 ? 20 : -20, bold: true, bg: true });
      },
    });
    st.setView(-8, 8, -6, 8);
    P.seg(ctrl, { label: '调参方式', options: [['g', '一般式 a,b,c'], ['v', '顶点式 a,h,k']], value: mode, onChange: (v) => { mode = v; gBox.hidden = v !== 'g'; vBox.hidden = v !== 'v'; } });
    const sa = P.slider(ctrl, { label: 'a（开口方向与大小）', min: -3, max: 3, step: 0.1, value: a, onInput: (v) => { if (Math.abs(v) < 0.05) { v = a > 0 ? -0.1 : 0.1; sa.set(v); } a = v; mode === 'g' ? fromGeneral() : fromVertex(); sync(); } });
    const gBox = document.createElement('div'); gBox.className = 'stack'; ctrl.append(gBox);
    const sb = P.slider(gBox, { label: 'b', min: -8, max: 8, step: 0.1, value: b, onInput: (v) => { b = v; fromGeneral(); sync(); } });
    const sc = P.slider(gBox, { label: 'c', min: -8, max: 8, step: 0.1, value: c, onInput: (v) => { c = v; fromGeneral(); sync(); } });
    const vBox = document.createElement('div'); vBox.className = 'stack'; vBox.hidden = true; ctrl.append(vBox);
    const sh = P.slider(vBox, { label: 'h（左右平移）', min: -6, max: 6, step: 0.5, value: h, onInput: (v) => { h = v; fromVertex(); sync(); } });
    const sk = P.slider(vBox, { label: 'k（上下平移）', min: -6, max: 6, step: 0.5, value: k, onInput: (v) => { k = v; fromVertex(); sync(); } });
    const fm = P.formula(ctrl);
    const ro = P.readout(ctrl);
    P.h(ctrl, '显示');
    P.check(ctrl, { label: '对称轴', value: showAxis, onChange: (v) => { showAxis = v; st.draw(); } });
    P.check(ctrl, { label: '与 x 轴交点', value: showRoots, onChange: (v) => { showRoots = v; st.draw(); } });
    P.check(ctrl, { label: '标出 y > 0 的部分（对应不等式解集）', value: showPos, onChange: (v) => { showPos = v; st.draw(); } });
    P.btns(ctrl, [['复位视图', () => st.reset()], ['y = x² − 2x − 3', () => { a = 1; b = -2; c = -3; fromGeneral(); sa.set(a); sync(); }]]);
    P.note(ctrl, '拖动红色顶点＝平移抛物线（a 不变）。单指拖动画面，双指缩放。', true);
    function sync() {
      sb.set(r2(b)); sc.set(r2(c)); sh.set(r2(h)); sk.set(r2(k));
      const rs = roots(); const D = b * b - 4 * a * c;
      let t = `\\begin{aligned} y &= ${tx([[a, 'x^2'], [b, 'x'], [c, '']])} \\\\ &= ${coefTex(a)}${shiftTex(h)}^2 ${k < 0 ? '-' : '+'} ${r2(Math.abs(k))}`;
      if (rs.length === 2) t += ` \\\\ &= ${coefTex(a)}${shiftTex(rs[0])}${shiftTex(rs[1])}`;
      if (rs.length === 1) t += ` \\\\ &= ${coefTex(a)}${shiftTex(rs[0])}^2`;
      fm.set(t + ' \\end{aligned}');
      ro.set([
        ['开口', a > 0 ? '向上' : '向下'], ['对称轴', `x = ${nf(h)}`], ['顶点', `(${nf(h)}, ${nf(k)})`],
        [a > 0 ? '最小值' : '最大值', nf(k)],
        ['Δ = b² − 4ac', `${nf(D)}（${D > 1e-9 ? '两个不等实根' : D < -1e-9 ? '没有实根' : '两个相等实根'}）`],
        ['增减性', a > 0 ? `x < ${nf(h)} 减，x > ${nf(h)} 增` : `x < ${nf(h)} 增，x > ${nf(h)} 减`],
      ]);
      st.draw();
    }
    sync();
    return () => st.destroy();
  },
});

/* ============ 2 动点与面积函数 ============ */
T.demo({
  id: 'move', course: 'mj', title: '动点问题：面积随时间变化', kps: ['mj.move', 'mj.lin', 'mj.fapp'], formula: 'S=f(t)',
  desc: '点 P 沿矩形 A→B→C→D 运动，左边看图形、右边同步画出 S–t 图像，并写出分段函数。',
  mount(host, ctrl) {
    let AB = 4, BC = 6, t = 0, base = 'AD';
    const pts = () => ({ A: [0, AB], B: [0, 0], C: [BC, 0], D: [BC, AB] });
    const total = () => AB + BC + AB;
    const segs = ['AB', 'BC', 'CD'];
    const posAt = (tt) => {
      const p = pts(); let d = T.clamp(tt, 0, total());
      for (let i = 0; i < 3; i++) {
        const [x1, y1] = p[segs[i][0]], [x2, y2] = p[segs[i][1]]; const L = Math.hypot(x2 - x1, y2 - y1);
        if (d <= L + 1e-9 || i === 2) { const q = L ? Math.min(d, L) / L : 0; return { x: x1 + (x2 - x1) * q, y: y1 + (y2 - y1) * q, seg: i, along: Math.min(d, L) }; }
        d -= L;
      }
    };
    const area = (P0) => { const p = pts(); const E1 = p[base[0]], E2 = p[base[1]]; return Math.abs((E2[0] - E1[0]) * (P0.y - E1[1]) - (E2[1] - E1[1]) * (P0.x - E1[0])) / 2; };
    const S = (tt) => area(posAt(tt));
    const breaks = () => [0, AB, AB + BC, total()];
    let L = null; // 布局
    const layout = (s) => {
      const wide = s.w > s.h * 1.05; const m = 34;
      const g1 = wide ? { x: m, y: m, w: s.w * .42 - m * 1.5, h: s.h - m * 2 } : { x: m, y: m, w: s.w - m * 2, h: s.h * .42 - m * 1.5 };
      const g2 = wide ? { x: s.w * .42 + m, y: m, w: s.w * .58 - m * 2, h: s.h - m * 2.2 } : { x: m + 10, y: s.h * .42 + m, w: s.w - m * 2 - 10, h: s.h * .58 - m * 2.2 };
      const k = Math.min(g1.w / BC, g1.h / AB) * .8;
      const ox = g1.x + (g1.w - BC * k) / 2, oy = g1.y + (g1.h + AB * k) / 2;
      const Smax = Math.max(...Array.from({ length: 121 }, (_, i) => S(total() * i / 120)), 1) * 1.18;
      L = { g1, g2, k, gx: (x) => ox + x * k, gy: (y) => oy - y * k, tx: (tt) => g2.x + tt / total() * g2.w, sy: (v) => g2.y + g2.h - v / Smax * g2.h, Smax };
    };
    const st = new P.Stage(host, {
      draw: (c, s) => {
        layout(s); const { gx, gy, tx: TX, sy } = L; const p = pts(); const K = s.c;
        const cur = posAt(t), Sv = S(t);
        // 图形
        c.lineWidth = 2; c.strokeStyle = K.ink; c.beginPath(); c.moveTo(gx(p.A[0]), gy(p.A[1])); ['B', 'C', 'D', 'A'].forEach((n) => c.lineTo(gx(p[n][0]), gy(p[n][1]))); c.stroke();
        // 已走过的路径
        c.strokeStyle = K.red; c.lineWidth = 4; c.beginPath(); c.moveTo(gx(p.A[0]), gy(p.A[1]));
        for (let i = 0; i < cur.seg; i++) c.lineTo(gx(p[segs[i][1]][0]), gy(p[segs[i][1]][1]));
        c.lineTo(gx(cur.x), gy(cur.y)); c.stroke();
        // 三角形
        const E1 = p[base[0]], E2 = p[base[1]];
        c.beginPath(); c.moveTo(gx(E1[0]), gy(E1[1])); c.lineTo(gx(E2[0]), gy(E2[1])); c.lineTo(gx(cur.x), gy(cur.y)); c.closePath();
        c.fillStyle = K.blue; c.globalAlpha = .16; c.fill(); c.globalAlpha = 1; c.strokeStyle = K.blue; c.lineWidth = 2; c.stroke();
        c.strokeStyle = K.blue; c.lineWidth = 5; c.beginPath(); c.moveTo(gx(E1[0]), gy(E1[1])); c.lineTo(gx(E2[0]), gy(E2[1])); c.stroke();
        Object.entries(p).forEach(([n, [x, y]]) => P.textPx(c, n, gx(x) + (x === 0 ? -16 : 16), gy(y) + (y === 0 ? 16 : -14), { align: 'center', bold: true, size: 17, serif: true, italic: true, c: K }));
        P.textPx(c, `${AB}`, gx(0) - 26, gy(AB / 2), { align: 'center', color: K.ink3, c: K });
        P.textPx(c, `${BC}`, gx(BC / 2), gy(0) + 22, { align: 'center', color: K.ink3, c: K });
        c.beginPath(); c.arc(gx(cur.x), gy(cur.y), 13, 0, 7); c.fillStyle = K.red; c.globalAlpha = .15; c.fill(); c.globalAlpha = 1;
        c.beginPath(); c.arc(gx(cur.x), gy(cur.y), 6.5, 0, 7); c.fill();
        P.textPx(c, 'P', gx(cur.x) + 14, gy(cur.y) - 14, { bold: true, italic: true, serif: true, size: 18, color: K.red, c: K });
        // 图像
        const g = L.g2;
        c.strokeStyle = K.ink2; c.lineWidth = 1.3; c.beginPath(); c.moveTo(g.x, g.y - 6); c.lineTo(g.x, g.y + g.h); c.lineTo(g.x + g.w + 8, g.y + g.h); c.stroke();
        P.textPx(c, 't', g.x + g.w + 14, g.y + g.h, { italic: true, serif: true, color: K.ink2, c: K });
        P.textPx(c, 'S', g.x - 4, g.y - 14, { italic: true, serif: true, color: K.ink2, c: K, align: 'center' });
        breaks().forEach((b, i) => {
          c.strokeStyle = K.grid; c.lineWidth = 1; c.beginPath(); c.moveTo(TX(b), g.y); c.lineTo(TX(b), g.y + g.h); c.stroke();
          P.textPx(c, nf(b), TX(b), g.y + g.h + 14, { align: 'center', size: 13, color: K.ink3, c: K });
          if (i) P.textPx(c, ['', 'B', 'C', 'D'][i], TX(b), g.y + g.h - 12, { align: 'center', size: 13, color: K.ink3, c: K, serif: true, italic: true });
        });
        c.strokeStyle = K.line2; c.lineWidth = 2; c.setLineDash([5, 5]); c.beginPath();
        for (let i = 0; i <= 240; i++) { const tt = total() * i / 240; i ? c.lineTo(TX(tt), sy(S(tt))) : c.moveTo(TX(tt), sy(S(tt))); }
        c.stroke(); c.setLineDash([]);
        c.strokeStyle = K.red; c.lineWidth = 3.2; c.beginPath();
        for (let i = 0; i <= 240; i++) { const tt = Math.min(t, total() * i / 240); i ? c.lineTo(TX(tt), sy(S(tt))) : c.moveTo(TX(tt), sy(S(tt))); }
        c.stroke();
        c.strokeStyle = K.ink3; c.setLineDash([4, 4]); c.lineWidth = 1; c.beginPath(); c.moveTo(TX(t), g.y + g.h); c.lineTo(TX(t), sy(Sv)); c.lineTo(g.x, sy(Sv)); c.stroke(); c.setLineDash([]);
        c.beginPath(); c.arc(TX(t), sy(Sv), 6, 0, 7); c.fillStyle = K.red; c.fill();
        P.textPx(c, `(${nf(t)}, ${nf(Sv)})`, TX(t) + 10, sy(Sv) - 16, { bg: true, c: K, bold: true });
      },
      hit: (px, py) => {
        if (!L) return null; const g = L.g2;
        if (px >= g.x - 10 && px <= g.x + g.w + 10 && py >= g.y - 10 && py <= g.y + g.h + 20) return 'g';
        return 'p';
      },
      move: (hd, wx, wy, p) => {
        if (hd === 'g') t = T.clamp((p.x - L.g2.x) / L.g2.w * total(), 0, total());
        else { // 投影到路径上
          let best = 1e9, bt = t; for (let i = 0; i <= 400; i++) { const tt = total() * i / 400; const q = posAt(tt); const d = Math.hypot(L.gx(q.x) - p.x, L.gy(q.y) - p.y); if (d < best) { best = d; bt = tt; } }
          t = bt;
        }
        loop.stop(); playBtn.innerHTML = '▶ 播放'; upd();
      },
    });
    const loop = P.loop((dt) => { t += dt; if (t >= total()) { t = total(); upd(); playBtn.innerHTML = '▶ 播放'; return false; } upd(); });
    const sAB = P.slider(ctrl, { label: 'AB 长', min: 2, max: 8, step: 1, value: AB, onInput: (v) => { AB = v; t = Math.min(t, total()); sT.el.querySelector('input').max = total(); upd(); } });
    P.slider(ctrl, { label: 'BC 长', min: 2, max: 10, step: 1, value: BC, onInput: (v) => { BC = v; t = Math.min(t, total()); sT.el.querySelector('input').max = total(); upd(); } });
    P.seg(ctrl, { label: '求哪个三角形的面积 S', options: [['AD', '△APD'], ['AB', '△ABP'], ['BC', '△BCP'], ['CD', '△CDP']], value: base, onChange: (v) => { base = v; upd(); } });
    const sT = P.slider(ctrl, { label: '时间 t（速度 1 单位/秒）', min: 0, max: total(), step: 0.01, value: t, fmt: (v) => nf(v) + ' 秒', onInput: (v) => { t = v; loop.stop(); playBtn.innerHTML = '▶ 播放'; upd(); } });
    const bs = P.btns(ctrl, [['▶ 播放', () => { if (t >= total()) t = 0; playBtn.innerHTML = loop.toggle() ? '❚❚ 暂停' : '▶ 播放'; }, 'pri'], ['回到起点', () => { t = 0; loop.stop(); playBtn.innerHTML = '▶ 播放'; upd(); }]]);
    const playBtn = bs.btns[0];
    const fm = P.formula(ctrl); const ro = P.readout(ctrl);
    P.note(ctrl, '拖动点 P 或在右边图像上拖动，可以停在任意时刻讲解。', true);
    void sAB;
    function upd() {
      sT.set(t);
      const bk = breaks(); const rows = [];
      for (let i = 0; i < 3; i++) {
        const t0 = bk[i], t1 = bk[i + 1]; const s0 = S(t0), s1 = S(t1); const k = (s1 - s0) / (t1 - t0 || 1); const m = s0 - k * t0;
        rows.push(`${tx([[k, 't'], [m, '']])}, & ${r2(t0)} ${i ? '<' : '\\le'} t \\le ${r2(t1)}`);
      }
      fm.set(`S=\\begin{cases} ${rows.join(' \\\\ ')} \\end{cases}`);
      const cur = posAt(t); const sg = segs[cur.seg];
      ro.set([['t', nf(t) + ' 秒'], ['P 的位置', `在 ${sg} 上，${sg[0]}P = ${nf(cur.along)}`], ['S', nf(S(t))]]);
      st.draw();
    }
    upd();
    return () => { loop.stop(); st.destroy(); };
  },
});

/* ============ 3 旋转、轴对称、平移 ============ */
T.demo({
  id: 'transform', course: 'mj', title: '旋转、轴对称与平移', kps: ['mj.rot', 'mj.sym', 'mj.trans', 'mj.cong'], formula: "\\triangle ABC\\cong\\triangle A'B'C'",
  desc: '拖动三角形顶点、旋转中心、对称轴或平移向量，看对应点、对应线段和不变量。',
  mount(host, ctrl) {
    let mode = 'rot', ang = 90, showAll = false;
    const tri = [[-5, 1], [-2, 1], [-4, 4]];
    const O = [1, -1], M = [-1, -5], N = [3, 5], A0 = [-6, -4], B0 = [-2, -3];
    const rot = ([x, y], th) => { const cs = Math.cos(th * D2R), sn = Math.sin(th * D2R); return [O[0] + (x - O[0]) * cs - (y - O[1]) * sn, O[1] + (x - O[0]) * sn + (y - O[1]) * cs]; };
    const refl = ([x, y]) => { const dx = N[0] - M[0], dy = N[1] - M[1], L = dx * dx + dy * dy || 1; const t = ((x - M[0]) * dx + (y - M[1]) * dy) / L; const fx = M[0] + t * dx, fy = M[1] + t * dy; return [2 * fx - x, 2 * fy - y, fx, fy]; };
    const img = (p, th = ang) => (mode === 'rot' ? rot(p, th) : mode === 'ref' ? refl(p) : [p[0] + B0[0] - A0[0], p[1] + B0[1] - A0[1]]);
    const names = ['A', 'B', 'C'];
    const handles = () => {
      const hs = tri.map((p, i) => ({ id: 't' + i, p }));
      if (mode === 'rot') hs.push({ id: 'O', p: O }); else if (mode === 'ref') hs.push({ id: 'M', p: M }, { id: 'N', p: N }); else hs.push({ id: 'P', p: A0 }, { id: 'Q', p: B0 });
      return hs;
    };
    const st = new P.Stage(host, {
      zoom: true,
      hit: (px, py, r) => { let best = null, bd = r; for (const h of handles()) { const d = Math.hypot(st.X(h.p[0]) - px, st.Y(h.p[1]) - py); if (d < bd) { bd = d; best = h; } } return best; },
      move: (h, x, y) => { h.p[0] = Math.round(x * 2) / 2; h.p[1] = Math.round(y * 2) / 2; upd(); },
      draw: (c, s) => {
        s.grid(); s.axes({ ticks: false });
        const im = tri.map((p) => img(p));
        s.path([...tri, tri[0]], { color: s.c.ink, width: 2.4, fillArea: true, fillAlpha: .08 });
        s.path([...im, im[0]], { color: s.c.red, width: 2.4, fillArea: true, fillAlpha: .1 });
        const idx = showAll ? [0, 1, 2] : [0];
        if (mode === 'rot') {
          s.handle(O[0], O[1], s.c.red); s.text('O', O[0], O[1], { dx: -16, dy: 14, bold: true, italic: true, serif: true, size: 18 });
          idx.forEach((i) => {
            s.seg(O[0], O[1], tri[i][0], tri[i][1], { color: s.c.ink3, width: 1.4, dash: [5, 5] });
            s.seg(O[0], O[1], im[i][0], im[i][1], { color: s.c.ink3, width: 1.4, dash: [5, 5] });
            const r0 = Math.hypot(tri[i][0] - O[0], tri[i][1] - O[1]); const a0 = Math.atan2(tri[i][1] - O[1], tri[i][0] - O[0]);
            const pts = []; for (let k = 0; k <= 40; k++) { const a = a0 + ang * D2R * k / 40; pts.push([O[0] + r0 * Math.cos(a), O[1] + r0 * Math.sin(a)]); }
            s.path(pts, { color: s.c.blue, width: 1.6, dash: [3, 4] });
          });
          const rr = 1.1, a0 = Math.atan2(tri[0][1] - O[1], tri[0][0] - O[0]); const arc = [];
          for (let k = 0; k <= 30; k++) { const a = a0 + ang * D2R * k / 30; arc.push([O[0] + rr * Math.cos(a), O[1] + rr * Math.sin(a)]); }
          s.path(arc, { color: s.c.blue, width: 2 });
          const am = a0 + ang * D2R / 2; s.text(`${ang}°`, O[0] + 1.75 * Math.cos(am), O[1] + 1.75 * Math.sin(am), { align: 'center', color: s.c.blue, bold: true, bg: true });
        } else if (mode === 'ref') {
          const dx = N[0] - M[0], dy = N[1] - M[1];
          s.seg(M[0] - dx * 4, M[1] - dy * 4, N[0] + dx * 4, N[1] + dy * 4, { color: s.c.blue, width: 1.8, dash: [8, 6] });
          s.handle(M[0], M[1], s.c.blue); s.handle(N[0], N[1], s.c.blue);
          idx.forEach((i) => {
            const [x2, y2, fx, fy] = refl(tri[i]);
            s.seg(tri[i][0], tri[i][1], x2, y2, { color: s.c.ink3, width: 1.4, dash: [5, 5] }); s.dot(fx, fy, { r: 3.5, color: s.c.blue });
            const L2 = Math.hypot(dx, dy) || 1, ux = dx / L2 * .45, uy = dy / L2 * .45, vx = (tri[i][0] - fx), vy = (tri[i][1] - fy), Lv = Math.hypot(vx, vy) || 1;
            const wx = vx / Lv * .45, wy = vy / Lv * .45;
            s.path([[fx + ux, fy + uy], [fx + ux + wx, fy + uy + wy], [fx + wx, fy + wy]], { color: s.c.blue, width: 1.4 });
          });
        } else {
          s.arrow(A0[0], A0[1], B0[0], B0[1], { color: s.c.blue, width: 2.4 }); s.handle(A0[0], A0[1], s.c.blue); s.handle(B0[0], B0[1], s.c.blue);
          [0, 1, 2].forEach((i) => s.arrow(tri[i][0], tri[i][1], im[i][0], im[i][1], { color: s.c.ink3, width: 1.4, dash: [5, 5], head: 9 }));
        }
        tri.forEach((p, i) => { s.handle(p[0], p[1], s.c.ink); s.text(names[i], p[0], p[1], { dx: -14, dy: -14, bold: true, italic: true, serif: true, size: 18 }); });
        im.forEach((p, i) => s.text(names[i] + "'", p[0], p[1], { dx: 14, dy: -14, bold: true, italic: true, serif: true, size: 18, color: s.c.red }));
      },
    });
    st.setView(-9, 9, -7, 7);
    const loop = P.loop((dt) => { animT += dt * 60; if (animT >= target) { ang = target; sA.set(ang); upd(); return false; } ang = Math.round(animT); sA.set(ang); upd(); });
    let animT = 0, target = 90;
    P.seg(ctrl, { label: '变换方式', options: [['rot', '旋转'], ['ref', '轴对称'], ['tr', '平移']], value: mode, onChange: (v) => { mode = v; rotBox.hidden = v !== 'rot'; upd(); } });
    const rotBox = document.createElement('div'); rotBox.className = 'stack'; ctrl.append(rotBox);
    const sA = P.slider(rotBox, { label: '旋转角（逆时针为正）', min: -180, max: 180, step: 5, value: ang, fmt: (v) => v + '°', onInput: (v) => { ang = v; loop.stop(); upd(); } });
    P.btns(rotBox, [['▶ 从 0° 转过去', () => { target = ang || 90; animT = 0; ang = 0; loop.start(); }, 'pri']]);
    P.check(ctrl, { label: '画出全部三组对应点连线', value: showAll, onChange: (v) => { showAll = v; st.draw(); } });
    const ro = P.readout(ctrl);
    P.note(ctrl, '所有点都可以拖动（吸附到半格）。三种变换都不改变形状和大小：对应线段相等、对应角相等。', true);
    function upd() {
      const im = tri.map((p) => img(p)); const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (mode === 'rot') ro.set([['OA = OA′', nf(d(O, tri[0]))], ['∠AOA′', `${Math.abs(ang)}°（${ang >= 0 ? '逆' : '顺'}时针）`], ['AB = A′B′', nf(d(tri[0], tri[1]))]]);
      else if (mode === 'ref') ro.set([['对称轴', '垂直平分 AA′、BB′、CC′'], ['AB = A′B′', nf(d(im[0], im[1]))], ['对称点连线', '互相平行']]);
      else ro.set([['平移距离', nf(d(A0, B0))], ['AA′ = BB′ = CC′', nf(d(tri[0], im[0]))], ['对应点连线', '平行（或共线）且相等']]);
      st.draw();
    }
    upd();
    return () => { loop.stop(); st.destroy(); };
  },
});

/* ============ 4 圆周角 ============ */
T.demo({
  id: 'inscribed', course: 'mj', title: '圆周角与圆心角', kps: ['mj.circ', 'mj.tan'], formula: '\\angle ACB=\\tfrac12\\angle AOB',
  desc: '拖动圆上的点：同弧所对的圆周角相等，都等于圆心角的一半；直径所对的圆周角是直角。',
  mount(host, ctrl) {
    const R = 4; let tA = 205, tB = 335, tC = 95, tD = 50, showD = false, showTan = false;
    const pt = (t) => [R * Math.cos(t * D2R), R * Math.sin(t * D2R)];
    const angAt = (V, P1, P2) => { const a = Math.atan2(P1[1] - V[1], P1[0] - V[0]), b = Math.atan2(P2[1] - V[1], P2[0] - V[0]); let d = Math.abs(a - b) * 180 / Math.PI; if (d > 180) d = 360 - d; return d; };
    const onArc = (t0, t1, t) => { const n = (x) => ((x % 360) + 360) % 360; const span = n(t1 - t0); return n(t - t0) < span; };
    const st = new P.Stage(host, {
      zoom: true,
      hit: (px, py, r) => { const list = [['A', tA], ['B', tB], ['C', tC]]; if (showD) list.push(['D', tD]); for (const [n, t] of list) { const p = pt(t); if (Math.hypot(st.X(p[0]) - px, st.Y(p[1]) - py) < r) return n; } return null; },
      move: (n, x, y) => { const t = Math.round(Math.atan2(y, x) / D2R); if (n === 'A') tA = t; if (n === 'B') tB = t; if (n === 'C') tC = t; if (n === 'D') tD = t; upd(); },
      draw: (c, s) => {
        s.grid();
        const A = pt(tA), B = pt(tB), C = pt(tC), D = pt(tD);
        // 不含 C 的那段弧 AB
        const cOnAB = onArc(tA, tB, tC); const [s0, s1] = cOnAB ? [tB, tA] : [tA, tB];
        const span = ((s1 - s0) % 360 + 360) % 360;
        s.circle(0, 0, R, { color: s.c.ink, width: 2.2 });
        const arc = []; for (let k = 0; k <= 60; k++) arc.push(pt(s0 + span * k / 60));
        s.path(arc, { color: s.c.red, width: 5, alpha: .8 });
        s.dot(0, 0, { r: 4 }); s.text('O', 0, 0, { dx: -14, dy: 14, italic: true, serif: true, bold: true, size: 18 });
        s.seg(0, 0, A[0], A[1], { color: s.c.blue, width: 2 }); s.seg(0, 0, B[0], B[1], { color: s.c.blue, width: 2 });
        const oa = []; for (let k = 0; k <= 40; k++) { const t = s0 + span * k / 40; oa.push([0.9 * Math.cos(t * D2R), 0.9 * Math.sin(t * D2R)]); }
        s.path(oa, { color: s.c.blue, width: 2 });
        const mid = (s0 + span / 2) * D2R; s.text(`${Math.round(span)}°`, 1.6 * Math.cos(mid), 1.6 * Math.sin(mid), { align: 'center', color: s.c.blue, bold: true, bg: true });
        const drawInscribed = (V, col) => {
          s.seg(V[0], V[1], A[0], A[1], { color: col, width: 2 }); s.seg(V[0], V[1], B[0], B[1], { color: col, width: 2 });
          const a1 = Math.atan2(A[1] - V[1], A[0] - V[0]), a2 = Math.atan2(B[1] - V[1], B[0] - V[0]);
          let d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
          const pts = []; for (let k = 0; k <= 24; k++) { const a = a1 + d * k / 24; pts.push([V[0] + .8 * Math.cos(a), V[1] + .8 * Math.sin(a)]); }
          s.path(pts, { color: col, width: 2 });
          const am = a1 + d / 2; s.text(`${Math.round(angAt(V, A, B))}°`, V[0] + 1.45 * Math.cos(am), V[1] + 1.45 * Math.sin(am), { align: 'center', color: col, bold: true, bg: true });
        };
        drawInscribed(C, s.c.ink);
        if (showD) drawInscribed(D, s.c.teal);
        if (showTan) {
          const ux = -Math.sin(tA * D2R), uy = Math.cos(tA * D2R);
          s.seg(A[0] - ux * 6, A[1] - uy * 6, A[0] + ux * 6, A[1] + uy * 6, { color: s.c.amber, width: 2 });
          const k = .5, ox = -Math.cos(tA * D2R) * k, oy = -Math.sin(tA * D2R) * k;
          s.path([[A[0] + ux * k, A[1] + uy * k], [A[0] + ux * k + ox, A[1] + uy * k + oy], [A[0] + ox, A[1] + oy]], { color: s.c.amber, width: 1.6 });
        }
        [['A', A], ['B', B], ['C', C]].concat(showD ? [['D', D]] : []).forEach(([n, p]) => { s.handle(p[0], p[1], n === 'C' ? s.c.ink : n === 'D' ? s.c.teal : s.c.red); s.text(n, p[0] * 1.13, p[1] * 1.13, { align: 'center', italic: true, serif: true, bold: true, size: 19 }); });
      },
    });
    st.setView(-6.5, 6.5, -5.5, 5.5);
    P.check(ctrl, { label: '再取一个圆周角 ∠ADB', value: showD, onChange: (v) => { showD = v; upd(); } });
    P.check(ctrl, { label: '画出过 A 的切线', value: showTan, onChange: (v) => { showTan = v; upd(); } });
    P.btns(ctrl, [['让 AB 成为直径', () => { tB = tA + 180; upd(); }]]);
    const fm = P.formula(ctrl); const ro = P.readout(ctrl);
    P.note(ctrl, '红色弧是 ∠ACB 所对的弧（不含 C）。把 C 拖到另一侧，所对的弧就换成另一段。切线垂直于过切点的半径。', true);
    function upd() {
      const A = pt(tA), B = pt(tB), C = pt(tC); const ic = angAt(C, A, B);
      const cOnAB = onArc(tA, tB, tC); const span = (((cOnAB ? tA - tB : tB - tA) % 360) + 360) % 360;
      fm.set(`\\angle ACB=${Math.round(ic)}^\\circ=\\tfrac12\\times ${Math.round(span)}^\\circ`);
      ro.set([['∠ACB（圆周角）', Math.round(ic) + '°'], ['所对弧的圆心角', Math.round(span) + '°'], ['结论', Math.abs(span - 180) < 1 ? 'AB 是直径，∠ACB = 90°' : '圆周角 = 圆心角的一半']]);
      st.draw();
    }
    upd();
    return () => st.destroy();
  },
});

/* ============ 5 函数图像实验室 ============ */
const FN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sqrt: Math.sqrt, abs: Math.abs, ln: Math.log, lg: Math.log10, exp: Math.exp, floor: Math.floor, ceil: Math.ceil, sgn: Math.sign, log: null };
const NAMES = [...Object.keys(FN), 'pi'].sort((a, b) => b.length - a.length);
function tokenize(src) {
  const s = String(src).replace(/^\s*[yf]\s*(\(\s*x\s*\))?\s*=/, '').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/π/g, 'pi').replace(/²/g, '^2').replace(/³/g, '^3').replace(/[−–]/g, '-').replace(/，/g, ',').replace(/（/g, '(').replace(/）/g, ')').replace(/\*\*/g, '^');
  const out = []; let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[0-9.]/.test(ch)) { let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; const v = parseFloat(s.slice(i, j)); if (!isFinite(v)) throw new Error('数字写法不对'); out.push({ t: 'num', v }); i = j; continue; }
    if (/[a-zA-Z]/.test(ch)) {
      let j = i; while (j < s.length && /[a-zA-Z]/.test(s[j])) j++; let w = s.slice(i, j); i = j;
      while (w) {
        const nm = NAMES.find((n) => w.startsWith(n));
        if (nm) { out.push(nm === 'pi' ? { t: 'num', v: Math.PI } : { t: 'fn', v: nm }); w = w.slice(nm.length); }
        else { const c = w[0]; out.push(c === 'e' ? { t: 'num', v: Math.E } : { t: 'var', v: c }); w = w.slice(1); }
      }
      continue;
    }
    if ('+-*/^(),|'.includes(ch)) { out.push({ t: ch }); i++; continue; }
    throw new Error(`不认识的符号「${ch}」`);
  }
  return out;
}
function parseExpr(src) {
  const tk = tokenize(src); let i = 0, absDepth = 0;
  if (!tk.length) throw new Error('空');
  const peek = () => tk[i]; const next = () => tk[i++];
  const expect = (t) => { const x = next(); if (!x || x.t !== t) throw new Error(`缺少「${t}」`); };
  const startsPrimary = (x) => x && (x.t === 'num' || x.t === 'var' || x.t === 'fn' || x.t === '(' || (x.t === '|' && absDepth === 0));
  function expr(minP) {
    let left = unary();
    for (;;) {
      const x = peek(); if (!x) break;
      let op = x.t, p;
      if (op === '+' || op === '-') p = 1; else if (op === '*' || op === '/') p = 2; else if (op === '^') p = 4;
      else if (startsPrimary(x)) { op = '*'; p = 2; } else break;
      if (p < minP) break;
      if (op === x.t) next();
      const right = op === '^' ? expr(4) : expr(p + 1);
      left = { op, a: left, b: right };
    }
    return left;
  }
  function unary() {
    const x = peek(); if (!x) throw new Error('式子不完整');
    if (x.t === '-') { next(); return { op: 'neg', a: expr(3) }; }
    if (x.t === '+') { next(); return expr(3); }
    return primary();
  }
  function primary() {
    const x = next(); if (!x) throw new Error('式子不完整');
    if (x.t === 'num') return { op: 'num', v: x.v };
    if (x.t === 'var') return { op: 'var', v: x.v };
    if (x.t === '(') { const e = expr(0); expect(')'); return e; }
    if (x.t === '|') { absDepth++; const e = expr(0); expect('|'); absDepth--; return { op: 'call', f: 'abs', args: [e] }; }
    if (x.t === 'fn') {
      if (x.v === 'log' && peek() && peek().t === 'num' && tk[i + 1] && tk[i + 1].t === '(') { const base = next().v; next(); const e = expr(0); expect(')'); return { op: 'call', f: 'log', args: [{ op: 'num', v: base }, e] }; }
      if (peek() && peek().t === '(') { next(); const args = [expr(0)]; while (peek() && peek().t === ',') { next(); args.push(expr(0)); } expect(')'); return { op: 'call', f: x.v, args }; }
      let arg = powTerm(); while (peek() && (peek().t === 'num' || peek().t === 'var' || peek().t === '(')) arg = { op: '*', a: arg, b: powTerm() };
      return { op: 'call', f: x.v, args: [arg] };
    }
    throw new Error(`这里不该出现「${x.t}」`);
  }
  function powTerm() { let b = primary(); if (peek() && peek().t === '^') { next(); b = { op: '^', a: b, b: unary() }; } return b; }
  const tree = expr(0);
  if (i < tk.length) throw new Error(`多了「${tk[i].t === 'num' ? tk[i].v : tk[i].v || tk[i].t}」`);
  const vars = new Set(); (function walk(n) { if (!n) return; if (n.op === 'var') vars.add(n.v); walk(n.a); walk(n.b); (n.args || []).forEach(walk); })(tree);
  return { fn: compile(tree), params: [...vars].filter((v) => v !== 'x').sort() };
}
function pow(a, b) {
  if (a < 0 && !Number.isInteger(b)) { const inv = 1 / b, ri = Math.round(inv); if (Math.abs(inv - ri) < 1e-9 && ri % 2 !== 0) return -Math.pow(-a, b); }
  return Math.pow(a, b);
}
function compile(n) {
  switch (n.op) {
    case 'num': { const v = n.v; return () => v; }
    case 'var': { const k = n.v; return (s) => s[k]; }
    case 'neg': { const a = compile(n.a); return (s) => -a(s); }
    case '+': { const a = compile(n.a), b = compile(n.b); return (s) => a(s) + b(s); }
    case '-': { const a = compile(n.a), b = compile(n.b); return (s) => a(s) - b(s); }
    case '*': { const a = compile(n.a), b = compile(n.b); return (s) => a(s) * b(s); }
    case '/': { const a = compile(n.a), b = compile(n.b); return (s) => a(s) / b(s); }
    case '^': { const a = compile(n.a), b = compile(n.b); return (s) => pow(a(s), b(s)); }
    case 'call': {
      const args = n.args.map(compile);
      if (n.f === 'log') return args.length > 1 ? (s) => Math.log(args[1](s)) / Math.log(args[0](s)) : (s) => Math.log10(args[0](s));
      const f = FN[n.f]; if (!f) throw new Error('未知函数 ' + n.f);
      return (s) => f(args[0](s));
    }
  }
  throw new Error('无法计算');
}
T.parseExpr = parseExpr;

T.demo({
  id: 'graph', course: 'mh', title: '函数图像实验室', kps: ['mh.func', 'mh.exp', 'mh.log', 'mh.deriv', 'mh.zero', 'mj.lin', 'mj.inv'], formula: 'y=f(x)',
  desc: '输入最多三个函数，含参数自动出滑块；可看切线斜率、零点、极值和交点。',
  mount(host, ctrl) {
    const F = [{ src: 'a^x', col: 'ink' }, { src: 'log(a,x)', col: 'red' }, { src: 'x', col: 'blue' }];
    const params = { a: 2 }; let tanX = 1, showTan = false, showPts = true;
    const fns = () => F.filter((f) => f.fn);
    const ev = (f, x) => { try { return f.fn({ ...params, x }); } catch { return NaN; } };
    const der = (f, x) => (ev(f, x + 1e-5) - ev(f, x - 1e-5)) / 2e-5;
    const st = new P.Stage(host, {
      zoom: true, pan: true,
      hit: (px, py, r) => { if (!showTan || !F[0].fn) return null; const y = ev(F[0], tanX); return isFinite(y) && Math.hypot(st.X(tanX) - px, st.Y(y) - py) < r ? 'tan' : null; },
      move: (_, x) => { tanX = x; upd(); },
      onView: () => upd(true),
      draw: (c, s) => {
        s.grid(); s.axes();
        fns().forEach((f) => s.fn((x) => ev(f, x), { color: s.c[f.col], width: 2.6 }));
        if (showPts) for (const p of special(s)) { s.dot(p.x, p.y, { r: 4.5, color: p.col, hollow: p.hollow }); s.text(`(${nf(p.x)}, ${nf(p.y)})`, p.x, p.y, { dx: 8, dy: -14, size: 13, color: p.col, bg: true }); }
        if (showTan && F[0].fn) {
          const y0 = ev(F[0], tanX), k = der(F[0], tanX);
          if (isFinite(y0) && isFinite(k)) { s.fn((x) => y0 + k * (x - tanX), { color: s.c.amber, width: 2, dash: [8, 6] }); s.handle(tanX, y0, s.c.amber); s.text(`斜率 k = ${nf(k, 3)}`, tanX, y0, { dx: 14, dy: 22, color: s.c.amber, bold: true, bg: true }); }
        }
      },
    });
    st.setView(-6, 6, -4, 6);
    function special(st) {
      const out = []; const list = fns(); if (!list.length) return out;
      const a = st.xmin, b = st.xmax, N = 500;
      const scan = (g, kind, col, hollow) => {
        let x0 = a, y0 = g(a);
        for (let i = 1; i <= N && out.length < 24; i++) {
          const x1 = a + (b - a) * i / N, y1 = g(x1);
          if (isFinite(y0) && isFinite(y1) && y0 * y1 <= 0 && Math.abs(y0 - y1) < (b - a)) {
            let lo = x0, hi = x1, glo = y0;
            for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2, gm = g(m); if (glo * gm <= 0) hi = m; else { lo = m; glo = gm; } }
            const xm = (lo + hi) / 2; if (Math.abs(g(xm)) < 1e-3 || kind !== 'z') out.push({ x: xm, kind, col, hollow });
          }
          x0 = x1; y0 = y1;
        }
      };
      list.forEach((f) => {
        const col = st.c[f.col];
        scan((x) => ev(f, x), 'z', col, true);
        scan((x) => der(f, x), 'e', col, false);
      });
      if (list.length >= 2) scan((x) => ev(list[0], x) - ev(list[1], x), 'i', st.c.teal, false);
      return out.map((p) => ({ ...p, y: p.kind === 'i' ? ev(list[0], p.x) : ev(F.find((f) => st.c[f.col] === p.col && f.fn) || list[0], p.x) })).filter((p) => isFinite(p.y) && p.y > st.ymin && p.y < st.ymax);
    }
    // 输入框
    const rows = F.map((f, i) => {
      const d = document.createElement('div'); d.className = 'sl';
      d.innerHTML = `<label class="f"><span style="color:var(--${f.col})">${['f(x)', 'g(x)', 'h(x)'][i]} =</span><input type="text" autocomplete="off" autocapitalize="off" spellcheck="false"></label><div class="note" style="color:var(--red)"></div>`;
      const inp = d.querySelector('input'); inp.value = f.src;
      inp.addEventListener('input', () => { f.src = inp.value; compileAll(); });
      ctrl.append(d); return d;
    });
    const pBox = document.createElement('div'); pBox.className = 'stack'; ctrl.append(pBox);
    const presets = [
      ['选一个常用函数…', ''], ['二次函数 a x² + b x + c', 'a*x^2+b*x+c'], ['指数 a^x 与对数 log(a,x)', 'a^x|log(a,x)|x'], ['幂函数 x^a', 'x^a'],
      ['正弦型 a·sin(b x + c)', 'a*sin(b*x+c)'], ['对勾函数 x + a/x', 'x+a/x'], ['绝对值 |x − a| + |x − b|', '|x-a|+|x-b|'],
      ['三次函数 x³ − 3x + a', 'x^3-3x+a'], ['导数题 eˣ − a x', 'e^x-a*x'], ['导数题 ln x − a x', 'ln(x)-a*x'], ['x·eˣ', 'x*e^x'], ['反比例 k/x 与一次 kx+b', 'k/x|k*x+b'],
    ];
    const sel = document.createElement('select'); sel.innerHTML = presets.map(([n, v]) => `<option value="${T.esc(v)}">${T.esc(n)}</option>`).join('');
    sel.onchange = () => { if (!sel.value) return; const parts = sel.value.split('|'); F.forEach((f, i) => { f.src = parts[i] || ''; rows[i].querySelector('input').value = f.src; }); compileAll(); sel.value = ''; };
    ctrl.insertBefore(sel, rows[0]);
    P.check(ctrl, { label: 'f(x) 的切线（拖动黄点）', value: showTan, onChange: (v) => { showTan = v; upd(); } });
    P.check(ctrl, { label: '标出零点、极值点、交点', value: showPts, onChange: (v) => { showPts = v; upd(); } });
    P.btns(ctrl, [['复位视图', () => st.reset()]]);
    const ro = P.readout(ctrl);
    P.note(ctrl, '写法：x^2、2x、sin(2x)、|x-1|、ln(x)、lg(x)、log(2,x)、e^x、sqrt(x)、pi。字母 a、b、c、k 等会自动变成滑块。', true);
    const sliders = {};
    function compileAll() {
      F.forEach((f, i) => {
        const msg = rows[i].querySelector('.note');
        if (!f.src.trim()) { f.fn = null; msg.textContent = ''; return; }
        try { const r = parseExpr(f.src); f.fn = r.fn; f.params = r.params; msg.textContent = ''; } catch (e) { f.fn = null; f.params = []; msg.textContent = '看不懂：' + e.message; }
      });
      const need = [...new Set(F.flatMap((f) => (f.fn ? f.params : [])))];
      Object.keys(sliders).forEach((k) => { if (!need.includes(k)) { sliders[k].el.remove(); delete sliders[k]; } });
      need.forEach((k) => { if (!(k in params)) params[k] = 1; if (!sliders[k]) sliders[k] = P.slider(pBox, { label: `参数 ${k}`, min: -5, max: 5, step: 0.1, value: params[k], onInput: (v) => { params[k] = v; upd(); } }); });
      upd();
    }
    function upd(light) {
      if (!light) {
        const rowsOut = [];
        if (showTan && F[0].fn) rowsOut.push(['切点', `x = ${nf(tanX)}，f(x) = ${nf(ev(F[0], tanX))}`], ["f′(x)（切线斜率）", nf(der(F[0], tanX), 3)]);
        ro.set(rowsOut);
      }
      st.draw();
    }
    compileAll();
    return () => st.destroy();
  },
});

/* ============ 6 三角函数 ============ */
T.demo({
  id: 'trig', course: 'mh', title: '三角函数与图像变换', kps: ['mh.trigf', 'mh.asin', 'mh.induct'], formula: 'y=A\\sin(\\omega x+\\varphi)+k',
  desc: '单位圆上转动的点画出正弦曲线；调 A、ω、φ、k，并动画演示“先平移后伸缩”和“先伸缩后平移”。',
  mount(host, ctrl) {
    let A = 2, w = 2, ph = Math.PI / 3, k = 0, th = 0.8, anim = null, ghost = null;
    const cur = () => (anim ? anim.p : { A, w, p: ph, k });
    let G = null;
    const st = new P.Stage(host, {
      draw: (c, s) => {
        const K = s.c; const wide = s.w > s.h * 1.15;
        const yr = Math.max(2.3, Math.abs(A) + Math.abs(k) + .7);
        const gx0 = wide ? Math.min(s.h * .62, s.w * .3) + 30 : 40, gx1 = s.w - 24;
        const gy0 = wide ? 20 : s.h * .38, gy1 = s.h - 30;
        const xr = [-Math.PI / 2, 2.5 * Math.PI];
        const unit = (gy1 - gy0) / (2 * yr);
        const X = (x) => gx0 + (x - xr[0]) / (xr[1] - xr[0]) * (gx1 - gx0), Y = (y) => (gy0 + gy1) / 2 - y * unit;
        G = { X, Y };
        // 坐标纸
        c.strokeStyle = K.grid; c.lineWidth = 1; c.beginPath();
        for (let x = Math.ceil(xr[0] / (Math.PI / 2)) * Math.PI / 2; x <= xr[1] + 1e-9; x += Math.PI / 2) { c.moveTo(X(x), gy0); c.lineTo(X(x), gy1); }
        for (let y = -Math.floor(yr); y <= yr; y++) { c.moveTo(gx0, Y(y)); c.lineTo(gx1, Y(y)); }
        c.stroke();
        c.strokeStyle = K.ink2; c.lineWidth = 1.3; c.beginPath(); c.moveTo(gx0, Y(0)); c.lineTo(gx1, Y(0)); c.moveTo(X(0), gy0); c.lineTo(X(0), gy1); c.stroke();
        for (let n = -1; n <= 5; n++) { const x = n * Math.PI / 2; if (x < xr[0] || x > xr[1] || !n) continue; P.textPx(c, piText(x), X(x), Y(0) + 14, { align: 'center', size: 13, color: K.ink3, c: K }); }
        for (let y = -Math.floor(yr); y <= yr; y++) if (y) P.textPx(c, String(y), X(0) - 8, Y(y), { align: 'right', size: 13, color: K.ink3, c: K });
        const curve = (f, col, wd, dash, alpha) => { c.save(); c.strokeStyle = col; c.lineWidth = wd; c.setLineDash(dash || []); c.globalAlpha = alpha ?? 1; c.beginPath(); for (let i = 0; i <= 600; i++) { const x = xr[0] + (xr[1] - xr[0]) * i / 600; const y = f(x); i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)); } c.stroke(); c.restore(); };
        curve(Math.sin, K.ink3, 1.6, [6, 5]);
        if (ghost) curve((x) => ghost.A * Math.sin(ghost.w * x + ghost.p) + ghost.k, K.blue, 1.8, [3, 5], .7);
        const q = cur();
        curve((x) => q.A * Math.sin(q.w * x + q.p) + q.k, K.red, 3);
        // 单位圆（横屏时在左边）
        if (wide) {
          const cx = gx0 / 2 + 2, cy = Y(0), R = unit;
          c.strokeStyle = K.grid; c.lineWidth = 1; c.beginPath(); c.moveTo(cx - R - 14, cy); c.lineTo(cx + R + 14, cy); c.moveTo(cx, cy - R - 14); c.lineTo(cx, cy + R + 14); c.stroke();
          c.strokeStyle = K.ink; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
          const px = cx + R * Math.cos(th), py = cy - R * Math.sin(th);
          c.strokeStyle = K.ink2; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx, cy); c.lineTo(px, py); c.stroke();
          c.strokeStyle = K.blue; c.lineWidth = 4; c.beginPath(); c.moveTo(cx, cy); c.lineTo(px, cy); c.stroke();
          c.strokeStyle = K.red; c.lineWidth = 4; c.beginPath(); c.moveTo(px, cy); c.lineTo(px, py); c.stroke();
          c.strokeStyle = K.amber; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R * .25, 0, -th, th > 0); c.stroke();
          c.strokeStyle = K.ink3; c.setLineDash([4, 5]); c.lineWidth = 1.2; c.beginPath(); c.moveTo(px, py); c.lineTo(X(th), Y(Math.sin(th))); c.stroke(); c.setLineDash([]);
          c.fillStyle = K.ink; c.beginPath(); c.arc(px, py, 6, 0, 7); c.fill();
          c.beginPath(); c.arc(X(th), Y(Math.sin(th)), 5, 0, 7); c.fill();
          P.textPx(c, `θ = ${nf(th / Math.PI, 2)}π`, cx, cy + R + 30, { align: 'center', c: K, bold: true });
          P.textPx(c, 'sin θ', px + 8, (py + cy) / 2, { color: K.red, c: K, size: 14 });
          P.textPx(c, 'cos θ', (cx + px) / 2, cy + 14, { color: K.blue, c: K, size: 14, align: 'center' });
        }
        // 周期、最值标记
        const T0 = 2 * Math.PI / Math.abs(q.w), x0 = -q.p / q.w;
        let xs = x0; while (xs < xr[0]) xs += T0; while (xs - T0 >= xr[0]) xs -= T0;
        if (xs + T0 <= xr[1]) {
          const yb = Y(-Math.abs(q.A) + q.k) + 18;
          c.strokeStyle = K.teal; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X(xs), yb); c.lineTo(X(xs + T0), yb); c.stroke();
          [xs, xs + T0].forEach((x) => { c.beginPath(); c.moveTo(X(x), yb - 5); c.lineTo(X(x), yb + 5); c.stroke(); });
          P.textPx(c, `T = ${piText(T0)}`, X(xs + T0 / 2), yb + 13, { align: 'center', color: K.teal, c: K, size: 14, bold: true });
        }
        if (anim) P.textPx(c, anim.caption, gx0 + 10, gy0 + 16, { bold: true, size: 17, bg: true, c: K, color: K.blue });
      },
    });
    const loop = P.loop((dt) => {
      if (anim) {
        anim.t += dt / 1.6; const stg = anim.stages[anim.i];
        const e = Math.min(1, anim.t); const s = e * e * (3 - 2 * e);
        anim.p = Object.fromEntries(Object.keys(stg.from).map((key) => [key, stg.from[key] + (stg.to[key] - stg.from[key]) * s]));
        anim.caption = stg.cap;
        if (anim.t >= 1.35) { ghost = { ...stg.to }; anim.i++; anim.t = 0; if (anim.i >= anim.stages.length) { anim = null; ghost = null; upd(); } }
      } else { th += dt * 1.1; if (th > 2.5 * Math.PI) th = -Math.PI / 2; }
      st.draw();
    });
    const sA = P.slider(ctrl, { label: 'A（振幅）', min: 0.5, max: 3, step: 0.1, value: A, onInput: (v) => { A = v; upd(); } });
    const sw = P.slider(ctrl, { label: 'ω（周期 T = 2π/ω）', min: 0.5, max: 4, step: 0.5, value: w, onInput: (v) => { w = v; upd(); } });
    const sp = P.slider(ctrl, { label: 'φ（初相）', min: -Math.PI, max: Math.PI, step: Math.PI / 12, value: ph, fmt: piText, onInput: (v) => { ph = v; upd(); } });
    const sk = P.slider(ctrl, { label: 'k（上下平移）', min: -2, max: 2, step: 0.5, value: k, onInput: (v) => { k = v; upd(); } });
    void sA; void sw; void sp; void sk;
    const fm = P.formula(ctrl);
    P.h(ctrl, '由 y = sin x 变换得到');
    const stages = (order) => {
      const id = { A: 1, w: 1, p: 0, k: 0 }; const L = [];
      const shiftCap = (amt) => `${amt >= 0 ? '向左' : '向右'}平移 ${piText(Math.abs(amt))} 个单位`;
      const scaleCap = `横坐标变为原来的 ${w === 1 ? '1' : '1/' + nf(w)} 倍（纵坐标不变）`;
      if (order === 1) { L.push({ cap: '① ' + shiftCap(ph), from: { ...id }, to: { ...id, p: ph } }); L.push({ cap: '② ' + scaleCap, from: { ...id, p: ph }, to: { ...id, w, p: ph } }); }
      else { L.push({ cap: '① ' + scaleCap, from: { ...id }, to: { ...id, w } }); L.push({ cap: '② ' + shiftCap(ph / w), from: { ...id, w }, to: { ...id, w, p: ph } }); }
      L.push({ cap: `③ 纵坐标变为原来的 ${nf(A)} 倍`, from: { ...id, w, p: ph }, to: { A, w, p: ph, k: 0 } });
      if (k) L.push({ cap: `④ ${k > 0 ? '向上' : '向下'}平移 ${nf(Math.abs(k))} 个单位`, from: { A, w, p: ph, k: 0 }, to: { A, w, p: ph, k } });
      return L;
    };
    const go = (order) => { anim = { stages: stages(order), i: 0, t: 0, p: { A: 1, w: 1, p: 0, k: 0 }, caption: '' }; ghost = { A: 1, w: 1, p: 0, k: 0 }; loop.start(); playB.innerHTML = '❚❚ 暂停'; };
    P.btns(ctrl, [['先平移后伸缩', () => go(1), 'pri'], ['先伸缩后平移', () => go(2), 'pri']]);
    const pb = P.btns(ctrl, [['▶ 转动单位圆', () => { playB.innerHTML = loop.toggle() ? '❚❚ 暂停' : '▶ 转动单位圆'; }]]); const playB = pb.btns[0];
    const ro = P.readout(ctrl);
    P.note(ctrl, '红线是 y = A sin(ωx + φ) + k，灰虚线是 y = sin x。两种变换顺序平移的量不同：先伸缩后平移要移 φ/ω。', true);
    function upd() {
      const inner = `${r2(w) === 1 ? '' : r2(w)}x` + (piParts(ph) ? ` ${ph < 0 ? '-' : '+'} ${piFrac(Math.abs(ph))}` : '');
      fm.set(`y=${r2(A) === 1 ? '' : r2(A)}\\sin\\left(${inner}\\right)` + (Math.abs(k) > 1e-9 ? ` ${k < 0 ? '-' : '+'} ${r2(Math.abs(k))}` : ''));
      const T0 = 2 * Math.PI / w;
      ro.set([['周期 T', piText(T0)], ['最大值 / 最小值', `${nf(A + k)} / ${nf(-A + k)}`], ['对称轴', `x = ${piText((Math.PI / 2 - ph) / w)} + kT/2`], ['对称中心', `(${piText(-ph / w)} + kT/2, ${nf(k)})`]]);
      st.draw();
    }
    upd();
    return () => { loop.stop(); st.destroy(); };
  },
});

/* ============ 7 圆锥曲线 ============ */
T.demo({
  id: 'conic', course: 'mh', title: '圆锥曲线的定义', kps: ['mh.ellipse', 'mh.hyper', 'mh.parab', 'mh.conicx'], formula: '\\tfrac{x^2}{a^2}+\\tfrac{y^2}{b^2}=1',
  desc: '拖动曲线上的点 P：椭圆 |PF₁|+|PF₂|=2a，双曲线 ||PF₁|−|PF₂||=2a，抛物线 |PF| 等于到准线距离。',
  mount(host, ctrl) {
    let type = 'e', a = 5, b = 3, p = 3, t = 1.0, hb = 1, hu = 0.6, showDir = false, showTan = false, showAsym = true;
    // t：椭圆的参数角 / 抛物线上 P 的纵坐标；hb、hu：双曲线的支（±1）与参数
    const geo = () => {
      if (type === 'e') { const c = Math.sqrt(Math.max(a * a - b * b, 0)); return { c, e: c / a, P: [a * Math.cos(t), b * Math.sin(t)], F1: [-c, 0], F2: [c, 0] }; }
      if (type === 'h') { const c = Math.sqrt(a * a + b * b); return { c, e: c / a, P: [hb * a * Math.cosh(hu), b * Math.sinh(hu)], F1: [-c, 0], F2: [c, 0] }; }
      return { c: p / 2, e: 1, P: [t * t / (2 * p), t], F: [p / 2, 0] };
    };
    const st = new P.Stage(host, {
      zoom: true, pan: true,
      hit: (px, py, r) => { const P0 = geo().P; return Math.hypot(st.X(P0[0]) - px, st.Y(P0[1]) - py) < r ? 'P' : null; },
      move: (_, x, y) => {
        if (type === 'e') t = Math.atan2(y / b, x / a);
        else if (type === 'h') { hb = x >= 0 ? 1 : -1; hu = T.clamp(Math.asinh(y / b), -3, 3); }
        else t = T.clamp(y, -12, 12);
        upd();
      },
      draw: (c, s) => {
        s.grid(); s.axes({ ticks: true });
        const g = geo(); const [px, py] = g.P;
        if (type === 'e') {
          const pts = []; for (let i = 0; i <= 200; i++) { const u = i / 200 * 2 * Math.PI; pts.push([a * Math.cos(u), b * Math.sin(u)]); }
          s.path(pts, { color: s.c.ink, width: 2.6 });
        } else if (type === 'h') {
          [1, -1].forEach((sg) => { const pts = []; for (let i = -100; i <= 100; i++) { const u = i / 100 * 3; pts.push([sg * a * Math.cosh(u), b * Math.sinh(u)]); } s.path(pts, { color: s.c.ink, width: 2.6 }); });
          if (showAsym) { s.fn((x) => b / a * x, { color: s.c.ink3, width: 1.4, dash: [6, 6] }); s.fn((x) => -b / a * x, { color: s.c.ink3, width: 1.4, dash: [6, 6] }); }
        } else {
          const pts = []; for (let i = -120; i <= 120; i++) { const y = i / 10; pts.push([y * y / (2 * p), y]); } s.path(pts, { color: s.c.ink, width: 2.6 });
        }
        if (type !== 'p') {
          s.seg(px, py, g.F1[0], g.F1[1], { color: s.c.red, width: 2.4 }); s.seg(px, py, g.F2[0], g.F2[1], { color: s.c.blue, width: 2.4 });
          s.dot(g.F1[0], 0, { r: 5 }); s.dot(g.F2[0], 0, { r: 5 });
          s.text('F₁', g.F1[0], 0, { dy: 18, align: 'center', bold: true }); s.text('F₂', g.F2[0], 0, { dy: 18, align: 'center', bold: true });
          const d1 = Math.hypot(px - g.F1[0], py), d2 = Math.hypot(px - g.F2[0], py);
          s.text(nf(d1), (px + g.F1[0]) / 2, py / 2, { color: s.c.red, bold: true, bg: true, align: 'center' });
          s.text(nf(d2), (px + g.F2[0]) / 2, py / 2, { color: s.c.blue, bold: true, bg: true, align: 'center' });
          if (showDir && g.c > 0) {
            const dx = a * a / g.c; const sg = px >= 0 ? 1 : -1;
            [dx, -dx].forEach((x) => s.seg(x, s.ymin, x, s.ymax, { color: s.c.amber, width: 1.6, dash: [8, 6] }));
            s.seg(px, py, sg * dx, py, { color: s.c.amber, width: 2 });
          }
        } else {
          s.seg(-p / 2, s.ymin, -p / 2, s.ymax, { color: s.c.amber, width: 1.8, dash: [8, 6] });
          s.seg(px, py, g.F[0], 0, { color: s.c.red, width: 2.4 }); s.seg(px, py, -p / 2, py, { color: s.c.amber, width: 2.4 });
          s.dot(g.F[0], 0, { r: 5 }); s.text('F', g.F[0], 0, { dy: 18, align: 'center', bold: true });
          s.text(`准线 x = ${nf(-p / 2)}`, -p / 2, s.ymax, { dx: 8, dy: 16, color: s.c.amber, bg: true });
          const d = Math.hypot(px - p / 2, py); s.text(nf(d), (px + p / 2) / 2, py / 2, { color: s.c.red, bold: true, bg: true, align: 'center' }); s.text(nf(px + p / 2), (px - p / 2) / 2, py, { dy: -14, color: s.c.amber, bold: true, bg: true, align: 'center' });
        }
        if (showTan) {
          let k;
          if (type === 'e') k = -(b * b * px) / (a * a * py); else if (type === 'h') k = (b * b * px) / (a * a * py); else k = p / py;
          if (isFinite(k)) s.fn((x) => py + k * (x - px), { color: s.c.teal, width: 1.8 }); else s.seg(px, s.ymin, px, s.ymax, { color: s.c.teal, width: 1.8 });
        }
        s.handle(px, py, s.c.red); s.text('P', px, py, { dx: 12, dy: -16, bold: true, italic: true, serif: true, size: 19 });
      },
    });
    st.setView(-9, 9, -6, 6);
    const typeSeg = P.seg(ctrl, { label: '曲线', options: [['e', '椭圆'], ['h', '双曲线'], ['p', '抛物线']], value: type, onChange: (v) => { type = v; t = v === 'p' ? 3 : 1; hb = 1; hu = 0.6; abBox.hidden = v === 'p'; pBox.hidden = v !== 'p'; if (v === 'e' && b >= a) { b = a - .5; sb.set(b); } upd(); } });
    void typeSeg;
    const abBox = document.createElement('div'); abBox.className = 'stack'; ctrl.append(abBox);
    P.slider(abBox, { label: 'a', min: 1, max: 7, step: 0.5, value: a, onInput: (v) => { a = v; if (type === 'e' && b >= a) { b = a - .5; sb.set(b); } upd(); } });
    const sb = P.slider(abBox, { label: 'b', min: 0.5, max: 6, step: 0.5, value: b, onInput: (v) => { b = type === 'e' ? Math.min(v, a - .5) : v; sb.set(b); upd(); } });
    const pBox = document.createElement('div'); pBox.className = 'stack'; pBox.hidden = true; ctrl.append(pBox);
    P.slider(pBox, { label: 'p（焦点到准线的距离）', min: 0.5, max: 8, step: 0.5, value: p, onInput: (v) => { p = v; upd(); } });
    const fm = P.formula(ctrl); const ro = P.readout(ctrl);
    P.check(ctrl, { label: '准线（离心率 e = |PF| / d）', value: showDir, onChange: (v) => { showDir = v; upd(); } });
    P.check(ctrl, { label: '双曲线的渐近线', value: showAsym, onChange: (v) => { showAsym = v; upd(); } });
    P.check(ctrl, { label: '过 P 的切线', value: showTan, onChange: (v) => { showTan = v; upd(); } });
    P.btns(ctrl, [['复位视图', () => st.reset()]]);
    function upd() {
      const g = geo(); const [px, py] = g.P;
      if (type === 'e') {
        fm.set(`\\frac{x^2}{${r2(a * a)}}+\\frac{y^2}{${r2(b * b)}}=1`);
        const d1 = Math.hypot(px - g.F1[0], py), d2 = Math.hypot(px - g.F2[0], py);
        ro.set([['c = √(a² − b²)', nf(g.c)], ['离心率 e = c/a', nf(g.e, 3)], ['|PF₁| + |PF₂|', `${nf(d1)} + ${nf(d2)} = ${nf(d1 + d2)}`], ['2a', nf(2 * a)]]);
      } else if (type === 'h') {
        fm.set(`\\frac{x^2}{${r2(a * a)}}-\\frac{y^2}{${r2(b * b)}}=1`);
        const d1 = Math.hypot(px - g.F1[0], py), d2 = Math.hypot(px - g.F2[0], py);
        ro.set([['c = √(a² + b²)', nf(g.c)], ['离心率 e = c/a', nf(g.e, 3)], ['||PF₁| − |PF₂||', nf(Math.abs(d1 - d2))], ['2a', nf(2 * a)], ['渐近线', `y = ±${nf(b / a, 3)}x`]]);
      } else {
        fm.set(`y^2=${r2(2 * p)}x`);
        ro.set([['焦点 F', `(${nf(p / 2)}, 0)`], ['|PF|', nf(Math.hypot(px - p / 2, py))], ['P 到准线距离', nf(px + p / 2)], ['离心率 e', '1']]);
      }
      st.draw();
    }
    upd();
    return () => st.destroy();
  },
});

/* ============ 8 正方体截面 ============ */
T.demo({
  id: 'cube', course: 'mh', title: '正方体的截面', kps: ['mh.pos', 'mh.perp', 'mh.solid'], formula: '\\text{截面} = \\text{平面} \\cap \\text{正方体}',
  desc: '用过三点的平面截正方体：拖动画面旋转，拖动红点沿棱移动，看截面是三角形、四边形、五边形还是六边形。',
  mount(host, ctrl) {
    const V = { A: [0, 0, 0], B: [2, 0, 0], C: [2, 2, 0], D: [0, 2, 0], A1: [0, 0, 2], B1: [2, 0, 2], C1: [2, 2, 2], D1: [0, 2, 2] };
    const EDGES = ['AB', 'BC', 'CD', 'DA', 'A1B1', 'B1C1', 'C1D1', 'D1A1', 'AA1', 'BB1', 'CC1', 'DD1'];
    const ends = (e) => { const m = e.match(/^([A-D]1?)([A-D]1?)$/); return [m[1], m[2]]; };
    const FACES = [[['A', 'B', 'C', 'D'], [0, 0, -1]], [['A1', 'B1', 'C1', 'D1'], [0, 0, 1]], [['A', 'B', 'B1', 'A1'], [0, -1, 0]], [['C', 'D', 'D1', 'C1'], [0, 1, 0]], [['B', 'C', 'C1', 'B1'], [1, 0, 0]], [['A', 'D', 'D1', 'A1'], [-1, 0, 0]]];
    const pts3 = [{ e: 'AB', l: .5 }, { e: 'BC', l: .5 }, { e: 'CC1', l: .5 }];
    let yaw = -0.62, pitch = 0.42;
    const pos = (q) => { const [u, v] = ends(q.e); const a = V[u], b = V[v]; return a.map((x, i) => x + (b[i] - x) * q.l); };
    const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const norm = (a) => { const L = Math.hypot(...a) || 1; return a.map((x) => x / L); };
    function section() {
      const [p, q, r] = pts3.map(pos); const n = cross(sub(q, p), sub(r, p));
      if (Math.hypot(...n) < 1e-6) return null;
      const d = dot(n, p); const out = [];
      const add = (pt) => { if (!out.some((o) => Math.hypot(...sub(o, pt)) < 1e-6)) out.push(pt); };
      for (const e of EDGES) {
        const [u, v] = ends(e); const a = V[u], b = V[v]; const fa = dot(n, a) - d, fb = dot(n, b) - d;
        if (Math.abs(fa) < 1e-9) add(a); if (Math.abs(fb) < 1e-9) add(b);
        if (fa * fb < -1e-12) { const k = fa / (fa - fb); add(a.map((x, i) => x + (b[i] - x) * k)); }
      }
      if (out.length < 3) return { poly: out, n };
      const cen = out.reduce((s, x) => s.map((y, i) => y + x[i] / out.length), [0, 0, 0]);
      const u = norm(sub(out[0], cen)), w = norm(cross(n, u));
      out.sort((A, B) => Math.atan2(dot(sub(A, cen), w), dot(sub(A, cen), u)) - Math.atan2(dot(sub(B, cen), w), dot(sub(B, cen), u)));
      return { poly: out, n };
    }
    function classify(poly) {
      const n = poly.length; if (n < 3) return '无截面';
      const L = poly.map((p, i) => Math.hypot(...sub(poly[(i + 1) % n], p)));
      const eq = (x, y) => Math.abs(x - y) < 1e-3;
      const ang = poly.map((p, i) => { const a = sub(poly[(i + n - 1) % n], p), b = sub(poly[(i + 1) % n], p); return Math.acos(T.clamp(dot(a, b) / (Math.hypot(...a) * Math.hypot(...b)), -1, 1)) * 180 / Math.PI; });
      const par = (i, j) => { const a = norm(sub(poly[(i + 1) % n], poly[i])), b = norm(sub(poly[(j + 1) % n], poly[j])); return Math.abs(Math.abs(dot(a, b)) - 1) < 1e-4; };
      if (n === 3) return L.every((x) => eq(x, L[0])) ? '正三角形' : ang.some((x) => eq(x, 90)) ? '直角三角形' : (eq(L[0], L[1]) || eq(L[1], L[2]) || eq(L[0], L[2])) ? '等腰三角形' : '三角形';
      if (n === 4) {
        const p1 = par(0, 2), p2 = par(1, 3); const right = ang.every((x) => eq(x, 90)); const rh = L.every((x) => eq(x, L[0]));
        if (p1 && p2) return right && rh ? '正方形' : right ? '矩形' : rh ? '菱形' : '平行四边形';
        if (p1 || p2) return (p1 ? eq(L[1], L[3]) : eq(L[0], L[2])) ? '等腰梯形' : '梯形';
        return '四边形';
      }
      if (n === 5) return '五边形';
      return L.every((x) => eq(x, L[0])) && ang.every((x) => eq(x, 120)) ? '正六边形' : '六边形';
    }
    let prj = null;
    const st = new P.Stage(host, {
      draw: (c, s) => {
        const K = s.c; const S = Math.min(s.w, s.h) * .27; const cx = s.w / 2, cy = s.h / 2 + S * .1;
        const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
        const rotv = ([x, y, z]) => { x -= 1; y -= 1; z -= 1; const x1 = x * cyw - y * syw, y1 = x * syw + y * cyw; return [x1, y1 * cp - z * sp, y1 * sp + z * cp]; };
        prj = (p) => { const [x, y, z] = rotv(p); const k = 1 / (1 + y * .08); return [cx + x * S * k, cy - z * S * k, y]; };
        // 面的法向量转到观察坐标后，深度分量为负（朝向观察者）就可见
        const vis = ([x, y, z]) => { const y1 = x * syw + y * cyw; return y1 * cp - z * sp < -1e-6; };
        const faceVis = FACES.map(([, nrm]) => vis(nrm));
        // 棱
        for (const e of EDGES) {
          const [u, v] = ends(e); const fs = FACES.map(([vs], i) => (vs.includes(u) && vs.includes(v) ? i : -1)).filter((i) => i >= 0);
          const seen = fs.some((i) => faceVis[i]);
          const a = prj(V[u]), b = prj(V[v]);
          c.strokeStyle = K.ink; c.lineWidth = seen ? 2.2 : 1.4; c.setLineDash(seen ? [] : [6, 6]); c.globalAlpha = seen ? 1 : .6;
          c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
        }
        c.setLineDash([]); c.globalAlpha = 1;
        const sec = section();
        if (sec && sec.poly.length >= 3) {
          const pp = sec.poly.map(prj);
          c.beginPath(); pp.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
          c.fillStyle = K.red; c.globalAlpha = .18; c.fill(); c.globalAlpha = 1; c.strokeStyle = K.red; c.lineWidth = 2.4; c.stroke();
          pp.forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fillStyle = K.red; c.fill(); });
        }
        Object.entries(V).forEach(([n, p]) => { const [x, y] = prj(p); const [ox, oy] = prj([1, 1, 1]); const dx = x - ox, dy = y - oy, L = Math.hypot(dx, dy) || 1; P.textPx(c, n.replace('1', '₁'), x + dx / L * 18, y + dy / L * 18, { align: 'center', bold: true, italic: true, serif: true, size: 18, c: K }); });
        pts3.forEach((q, i) => { const [x, y] = prj(pos(q)); c.beginPath(); c.arc(x, y, 13, 0, 7); c.fillStyle = K.red; c.globalAlpha = .15; c.fill(); c.globalAlpha = 1; c.beginPath(); c.arc(x, y, 6.5, 0, 7); c.fill(); P.textPx(c, 'PQR'[i], x + 12, y - 14, { bold: true, color: K.red, c: K, size: 16 }); });
      },
      hit: (px, py, r) => { if (!prj) return null; for (let i = 0; i < 3; i++) { const [x, y] = prj(pos(pts3[i])); if (Math.hypot(x - px, y - py) < r) return { i }; } return { rot: true, x: px, y: py, yaw, pitch }; },
      move: (h, wx, wy, p) => {
        if (h.rot) { yaw = h.yaw + (p.x - h.x) * .01; pitch = T.clamp(h.pitch + (p.y - h.y) * .01, -1.2, 1.4); st.draw(); return; }
        const q = pts3[h.i]; const [u, v] = ends(q.e); const a = prj(V[u]), b = prj(V[v]);
        const dx = b[0] - a[0], dy = b[1] - a[1]; const L = dx * dx + dy * dy || 1;
        q.l = Math.round(T.clamp(((p.x - a[0]) * dx + (p.y - a[1]) * dy) / L, 0, 1) * 20) / 20; sl[h.i].set(q.l); upd();
      },
    });
    // 预设截面都选在默认视角下“正面朝人”的那一组（法向量与视线夹角小），一打开就看得清
    const presets = [['正六边形', [['AB', .5], ['BC', .5], ['CC1', .5]]], ['正三角形', [['AB', 1], ['A1B1', 0], ['B1C1', 1]]], ['矩形（对角面）', [['AB', 0], ['BC', 1], ['CC1', 1]]], ['等腰梯形', [['AB', 0], ['BC', 1], ['C1D1', .5]]], ['五边形', [['AB', .5], ['BC', .5], ['DD1', .75]]]];
    P.h(ctrl, '快速选择');
    P.btns(ctrl, presets.map(([n, cfg]) => [n, () => { cfg.forEach(([e, l], i) => { pts3[i].e = e; pts3[i].l = l; sel[i].value = e; sl[i].set(l); }); upd(); }]));
    P.h(ctrl, '三个点所在的棱和位置');
    const sel = [], sl = [];
    pts3.forEach((q, i) => {
      const s = document.createElement('select'); s.innerHTML = EDGES.map((e) => `<option value="${e}">${'PQR'[i]} 在棱 ${e.replace(/1/g, '₁')} 上</option>`).join(''); s.value = q.e;
      s.onchange = () => { q.e = s.value; upd(); }; ctrl.append(s); sel.push(s);
      sl.push(P.slider(ctrl, { label: `${'PQR'[i]} 的位置（从起点算）`, min: 0, max: 1, step: 0.05, value: q.l, fmt: (v) => Math.round(v * 100) + '%', onInput: (v) => { q.l = v; upd(); } }));
    });
    const ro = P.readout(ctrl);
    P.note(ctrl, '单指在空白处拖动可以旋转正方体，虚线是被挡住的棱。', true);
    function upd() {
      const s = section();
      ro.set([['截面形状', s ? classify(s.poly) : '三点共线，确定不了平面'], ['截面顶点数', s ? String(s.poly.length) : '—']]);
      st.draw();
    }
    upd();
    return () => st.destroy();
  },
});
})();
