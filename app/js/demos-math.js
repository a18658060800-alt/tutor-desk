/* 数理家教台 · 数学课堂演示 */
(() => {
'use strict';
const P = T.P, nf = (v, d = 2) => P.fmt(v, d), tn = P.tn, val = P.val;
const D2R = Math.PI / 180;
const r2 = (v) => Math.round(v * 100) / 100;
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
/* 准确值 → TeX：两位小数写得准就写小数，分母不大就写分数，根号化成最简；写不短的返回 null，由 is / isRoot / pt 改写成“≈ 小数” */
const ratio = (v, max = 12) => { for (let d = 1; d <= max; d++) { const n = Math.round(v * d); if (Math.abs(v * d - n) < 1e-7) return [n, d]; } return null; };
const over = (top, d) => (d === 1 ? String(top) : `\\dfrac{${top}}{${d}}`);
const paren = (s) => (s.includes('frac') ? `\\left(${s}\\right)` : `(${s})`);
const num = (v) => { if (P.exact(v)) return tn(v); const q = ratio(v); return q && (v < 0 ? '-' : '') + over(Math.abs(q[0]), q[1]); };
const square = (n) => { for (let k = Math.floor(Math.sqrt(n)); k > 1; k--) if (n % (k * k) === 0) return [k, n / (k * k)]; return [1, n]; }; // n = m²r → [m, r]
const root = (q, max = 400) => { // √q，q 是有理数：2\sqrt{10}、\dfrac{\sqrt{33}}{2}
  if (q < 1e-12) return '0'; const f = ratio(q, max); if (!f) return null;
  const [m, r] = square(f[0] * f[1]), g = gcd(m, f[1]), d = f[1] / g; if (r === 1) return num(m / f[1]);
  return d > 15 || r > 999 ? null : over(`${m === g ? '' : m / g}\\sqrt{${r}}`, d);
};
const rootsTex = (a, b, c) => { // ax²+bx+c=0 的根，从小到大：1-\sqrt{7}、\dfrac{2+\sqrt{10}}{2}。a、b、c 都是 1/40 的整数倍
  let [A, B, C] = [a, b, c].map((v) => Math.round(v * 40)); if (A < 0) { A = -A; B = -B; C = -C; }
  const D = B * B - 4 * A * C; if (D < 0) return []; if (!D) return [num(-B / (2 * A))];
  const [m, r] = square(D); if (r === 1) return [num((-B - m) / (2 * A)), num((-B + m) / (2 * A))];
  const g = gcd(gcd(Math.abs(B), m), 2 * A), n = -B / g, d = 2 * A / g, rt = `${m === g ? '' : m / g}\\sqrt{${r}}`; if (d > 12 || r > 999) return [null, null];
  return n ? [over(`${n}-${rt}`, d), over(`${n}+${rt}`, d)] : ['-' + over(rt, d), over(rt, d)];
};
const is = (v) => { const e = num(v); return e === null ? `\\approx ${tn(v)}` : `=${e}`; };
const isRoot = (q, max) => { const e = root(q, max); return e === null ? `\\approx ${tn(Math.sqrt(q))}` : `=${e}`; };
const small = (s) => s.replaceAll('\\dfrac', '\\frac'); // 地方小，用小一号的分数
const nice = (v) => { // num 之外，再认几种学生会写的准确值：\dfrac{\pi}{2}、1+\sqrt{2}、\dfrac{1}{e}、\ln 2；认不出返回 null
  const e = num(v); if (e !== null || !(Math.abs(v) < 50)) return e;
  const near = (x, max) => { for (let d = 1; d <= max; d++) { const n = Math.round(x * d); if (n && Math.abs(n) <= 24 && Math.abs(x * d - n) < 1e-8) return [Math.abs(n), d]; } return null; }, sg = v < 0 ? '-' : '';
  const p = near(v / Math.PI, 12); if (p) return sg + over(`${p[0] === 1 ? '' : p[0]}\\pi`, p[1]);
  for (let A = 1; A <= 6; A++) for (let B = -24; B <= 24; B++) { const C = -(A * v + B) * v, c = Math.round(C); if (Math.abs(C - c) < 1e-9 && B * B > 4 * A * c) return rootsTex(A, B, c)[v > -B / (2 * A) ? 1 : 0]; } // 是某个整系数二次方程的根
  for (const [k, s] of [[1, 'e'], [2, 'e^{2}']]) {
    const m = near(v / Math.exp(k), 4), w = near(v * Math.exp(k), 4);
    if (m) return sg + over(`${m[0] === 1 ? '' : m[0]}${s}`, m[1]); if (w) return `${sg}\\dfrac{${w[0]}}{${w[1] === 1 ? '' : w[1]}${s}}`;
  }
  const l = near(Math.exp(v), 12); return l && (l[1] === 1 ? `\\ln ${l[0]}` : l[0] === 1 ? `-\\ln ${l[1]}` : `\\ln\\dfrac{${l[0]}}{${l[1]}}`);
};
const pt = (x, y, exact = num) => { // 坐标；一个是分数，另一个也写成分数
  const p = exact(x), q = exact(y); if (p === null || q === null) return `约 $(${tn(x)},${tn(y)})$`; if (!(p + q).includes('frac')) return `$(${p},${q})$`;
  const [a, b] = [[x, p], [y, q]].map(([v, s]) => { const r = ratio(v); return r ? (v < 0 ? '-' : '') + over(Math.abs(r[0]), r[1]) : s; }); return `$\\left(${a},${b}\\right)$`;
};
/* TeX 多项式：[[系数, 'x^2'], ...] */
function tx(terms, d = 2) {
  let s = '';
  for (const [k, sym] of terms) {
    if (Math.abs(k) < 1e-9) continue;
    const ak = Math.round(Math.abs(k) * 10 ** d) / 10 ** d; const neg = k < 0;
    s += s ? (neg ? ' - ' : ' + ') : (neg ? '-' : '');
    s += (sym && ak === 1 ? '' : String(ak)) + sym;
  }
  return s || '0';
}
const coefTex = (a) => (r2(a) === 1 ? '' : r2(a) === -1 ? '-' : String(r2(a)));
const absTex = (v) => num(Math.abs(v)) ?? tn(Math.abs(v));
const shiftTex = (h) => (Math.abs(h) < 1e-9 ? 'x' : paren(`x ${h > 0 ? '-' : '+'} ${absTex(h)}`));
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
  id: 'quad', course: 'mj', title: '二次函数图像', kps: ['mj.quad', 'mj.quadx', 'mj.quadeq', 'mh.quadineq'], formula: 'y=ax^2+bx+c',
  desc: '拖动顶点或调参数：开口、对称轴、顶点、与坐标轴交点、判别式、增减性同步变化。',
  also: { mh: { title: '二次函数与一元二次不等式', formula: 'ax^2+bx+c>0', desc: '抛物线在 x 轴上方的部分对应不等式的解集；Δ 的正负决定解集的样子。' } },
  cases: [['two', '两个交点', {}], ['one', '一个交点', { k: 0 }], ['none', '没有交点', { k: 2 }], ['down', '开口向下', { a: -1, k: 4 }], ['vertex', '顶点式', { mode: 'v', h: 2, k: 1, showRoots: false }], ['mono', '增减性', { showMono: true, showRoots: false }],
    ['gt', 'y＞0 的解集', { showPos: true }, 'mh'], ['gtdown', '开口向下', { a: -1, k: 4, showPos: true }, 'mh'], ['touch', 'Δ＝0', { k: 0, showPos: true }, 'mh'], ['all', 'Δ＜0 恒成立', { k: 2, showPos: true }, 'mh']],
  mount(host, ctrl, init = {}) {
    let { a = 1, h = 1, k = -4, mode = 'g', showAxis = true, showRoots = true, showPos = false, showMono = false } = init;
    let b = -2 * a * h, c = a * h * h + k;
    const f = (x) => a * x * x + b * x + c;
    const fromGeneral = () => { h = -b / (2 * a); k = f(h); };
    const fromVertex = () => { b = -2 * a * h; c = a * h * h + k; };
    const roots = () => {
      const D = b * b - 4 * a * c; if (D < -1e-9) return [];
      if (Math.abs(D) < 1e-9) return [-b / (2 * a)];
      const s = Math.sqrt(D); return [(-b - s) / (2 * a), (-b + s) / (2 * a)].sort((p, q) => p - q);
    };
    const general = () => tx([[a, 'x^2'], [b, 'x'], [c, '']], 3); // a、b、c 都不超过三位小数
    const vertexTex = () => `${num(h) === null || num(k) === null ? '\\approx ' : '='}${coefTex(a)}${shiftTex(h)}^2` + (Math.abs(k) < 1e-9 ? '' : ` ${k < 0 ? '-' : '+'} ${absTex(k)}`);
    const posText = (rs, rt) => { // y > 0 的解集
      const y = '时 $y>0$', [p, q] = rs.map((r, i) => rt[i] ?? tn(r)), about = rs.length && rt.includes(null) ? '约 ' : '';
      if (a > 0) return rs.length === 2 ? `${about}$x<${p}$ 或 $x>${q}$ ${y}` : rs.length ? `$x\\ne ${p}$ ${y}` : `$x$ 取任何实数${y}`;
      return rs.length === 2 ? `${about}$${p}<x<${q}$ ${y}` : '没有 $x$ 能使 $y>0$';
    };
    const st = new P.Stage(host, {
      zoom: true, pan: true,
      hit: (px, py, r) => (Math.hypot(st.X(h) - px, st.Y(k) - py) < r ? 'v' : null),
      move: (_, x, y) => { h = Math.round(x * 2) / 2; k = Math.round(y * 2) / 2; fromVertex(); sync(); },
      draw: (ctx, s) => {
        s.grid(); s.axes();
        const rs = roots(), rt = rootsTex(a, b, c), K = s.c, up = a > 0;
        if (showAxis) s.seg(h, s.ymin, h, s.ymax, { color: K.blue, width: 1.5, dash: [7, 6] });
        if (showPos) {
          s.fn((x) => (f(x) > 0 ? f(x) : NaN), { color: s.c.red, width: 8, alpha: .28 });
          const L = s.xmin, R = s.xmax, iv = [];
          if (rs.length < 2) { if (a > 0) iv.push([L, R]); } else if (a > 0) iv.push([L, rs[0]], [rs[1], R]); else iv.push([rs[0], rs[1]]);
          iv.forEach(([p, q]) => s.seg(p, 0, q, 0, { color: s.c.red, width: 5 }));
        }
        s.fn(f, { color: K.ink, width: 2.6 });
        if (showRoots) rs.forEach((r) => s.dot(r, 0, { color: K.red }));
        s.dot(0, c, { color: K.teal, r: 4.5 }); s.handle(h, k, K.red);
        // 标注：先写位置固定的点，再写能沿曲线挪的表达式
        s.tag('v', `顶点 ${pt(h, k)}`.replace(' 约', '约'), { at: [h, k], dir: up ? -50 : 50, gap: 12, keep: '顶点' });
        if (showRoots) {
          rs.forEach((r, i) => s.tag('r' + i, rt[i] ? `$${paren(rt[i] + ',0')}$` : pt(r, 0), { at: [r, 0], dir: rs.length < 2 ? (up ? 90 : -90) : (i ? 0 : 180) + (i ? 1 : -1) * (up ? -40 : 40), color: K.red, size: 15 }));
          if (!rs.length) s.tag('no', `$\\Delta${val(b * b - 4 * a * c)}<0$，与 $x$ 轴没有交点`, { at: [h, 0], dir: up ? -90 : 90, color: K.red, size: 15 });
        }
        if (Math.abs(h) > 1e-9) s.tag('c', `$(0,${tn(c, 3)})$`, { at: [0, c], dir: h > 0 === up ? 200 : 20, rings: 3, color: K.teal, size: 15 });
        if (showMono) {
          const say = (inc) => `$y$ 随 $x$ 增大而${inc ? '增大' : '减小'}`, ax = num(h) ?? '-\\dfrac{b}{2a}';
          s.tag('ml', `$x<${ax}$ 时，${say(!up)}`, { fn: f, to: h, prefer: .5, side: up ? -1 : 1, color: K.amber, size: 15 });
          s.tag('mr', `$x>${ax}$ 时，${say(up)}`, { fn: f, from: h, prefer: .5, side: up ? -1 : 1, color: K.amber, size: 15 });
        }
        if (showPos) { // 解集写在 x 轴旁边：最好在描红的那段上，挤的话沿 x 轴挪到空的地方
          const m = rs.length === 2 ? (up ? (rs[1] + s.xmax) / 2 : (rs[0] + rs[1]) / 2) : (s.xmin + s.xmax) / 2;
          s.tag('pos', small(posText(rs, rt)), { path: [[s.xmin, 0], [s.xmax, 0]], prefer: T.clamp((m - s.xmin) / (s.xmax - s.xmin), 0, 1), color: K.red, size: 16 });
        }
        s.tag('y', `$y${mode === 'v' ? vertexTex() : '=' + general()}$`, { fn: f, prefer: .84, size: 21 });
        const narrow = Math.sqrt(Math.max(0, ((up ? s.ymax : s.ymin) - k) / a)) * s.sx < 130 && Math.abs((up ? s.h : 0) - s.Y(k)) > 70; // 开口太窄，两支中间写不下，就写到顶点另一头
        if (showAxis) s.tag('ax', `对称轴 $x${is(h)}$`, { path: [[h, s.ymin], [h, s.ymax]], prefer: up !== narrow ? .94 : .06, side: -1, color: K.blue, size: 15 });
      },
    });
    st.setView(-8, 8, -6, 8);
    P.seg(ctrl, { label: '调参方式', options: [['g', '一般式 a,b,c'], ['v', '顶点式 a,h,k']], value: mode, onChange: (v) => { mode = v; gBox.hidden = v !== 'g'; vBox.hidden = v !== 'v'; st.draw(); } });
    const sa = P.slider(ctrl, { label: 'a（开口方向与大小）', min: -3, max: 3, step: 0.1, value: a, onInput: (v) => { if (Math.abs(v) < 0.05) { v = a > 0 ? -0.1 : 0.1; sa.set(v); } a = v; mode === 'g' ? fromGeneral() : fromVertex(); sync(); } });
    const gBox = document.createElement('div'); gBox.className = 'stack'; gBox.hidden = mode !== 'g'; ctrl.append(gBox);
    const sb = P.slider(gBox, { label: 'b', min: -8, max: 8, step: 0.1, value: b, onInput: (v) => { b = v; fromGeneral(); sync(); } });
    const sc = P.slider(gBox, { label: 'c', min: -8, max: 8, step: 0.1, value: c, onInput: (v) => { c = v; fromGeneral(); sync(); } });
    const vBox = document.createElement('div'); vBox.className = 'stack'; vBox.hidden = mode !== 'v'; ctrl.append(vBox);
    const sh = P.slider(vBox, { label: 'h（左右平移）', min: -6, max: 6, step: 0.5, value: h, onInput: (v) => { h = v; fromVertex(); sync(); } });
    const sk = P.slider(vBox, { label: 'k（上下平移）', min: -6, max: 6, step: 0.5, value: k, onInput: (v) => { k = v; fromVertex(); sync(); } });
    const fm = P.formula(ctrl);
    const ro = P.readout(ctrl);
    P.h(ctrl, '显示');
    P.check(ctrl, { label: '对称轴', value: showAxis, onChange: (v) => { showAxis = v; st.draw(); } });
    P.check(ctrl, { label: '与 x 轴交点', value: showRoots, onChange: (v) => { showRoots = v; st.draw(); } });
    P.check(ctrl, { label: '标出 y > 0 的部分（对应不等式解集）', value: showPos, onChange: (v) => { showPos = v; st.draw(); } });
    P.check(ctrl, { label: '标出增减性', value: showMono, onChange: (v) => { showMono = v; st.draw(); } });
    P.note(ctrl, '拖动红色顶点＝平移抛物线（a 不变）。单指拖动画面，双指缩放；右上角的按钮回到原来的视野。', true);
    function sync() {
      sb.set(r2(b)); sc.set(r2(c)); sh.set(r2(h)); sk.set(r2(k));
      const rs = roots(); const D = b * b - 4 * a * c;
      let t = `\\begin{aligned} y &= ${general()} \\\\ &${vertexTex()}`;
      if (rs.length === 2) t += ` \\\\ &${rs.some((r) => num(r) === null) ? '\\approx ' : '='}${coefTex(a)}${shiftTex(rs[0])}${shiftTex(rs[1])}`;
      fm.set(t + ' \\end{aligned}');
      ro.set([
        ['开口', a > 0 ? '向上' : '向下'], ['对称轴', `x ${P.exact(h) ? '=' : '≈'} ${nf(h)}`], ['顶点', `(${nf(h)}, ${nf(k)})`],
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
  cases: [['apd', '求 △APD', {}], ['abp', '求 △ABP', { base: 'AB', t: 7 }], ['bcp', '求 △BCP', { base: 'BC' }], ['cdp', '求 △CDP', { base: 'CD', t: 3 }], ['sq', '正方形', { BC: 4 }]],
  mount(host, ctrl, init = {}) {
    let { AB = 4, BC = 6, t = 2, base = 'AD' } = init;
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
    const piece = (i) => { const [t0, t1] = [breaks()[i], breaks()[i + 1]], s0 = S(t0), k = (S(t1) - s0) / (t1 - t0 || 1); return tx([[k, 't'], [s0 - k * t0, '']]); }; // 第 i 段的表达式
    let L = null; // 布局
    const layout = (s) => {
      const wide = s.w > s.h * 1.05; const m = 34;
      const g1 = wide ? { x: m, y: m, w: s.w * .47 - m * 1.2, h: s.h - m * 2 } : { x: m, y: m, w: s.w - m * 2, h: s.h * .42 - m * 1.5 };
      const g2 = wide ? { x: s.w * .47 + m, y: m, w: s.w * .53 - m * 2, h: s.h - m * 2.2 } : { x: m + 10, y: s.h * .42 + m, w: s.w - m * 2 - 10, h: s.h * .58 - m * 2.2 };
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
        // 高：从 P 向底边作垂线；P 就在垂直于底边的那条边上时，高就是那一段边，不另画
        const flat = base === 'AD' || base === 'BC', foot = flat ? [cur.x, E1[1]] : [E1[0], cur.y], lenB = flat ? BC : AB, hgt = Math.hypot(foot[0] - cur.x, foot[1] - cur.y);
        const pF = [gx(foot[0]), gy(foot[1])], pP = [gx(cur.x), gy(cur.y)], side = flat ? cur.seg !== 1 : cur.seg === 1;
        if (hgt > 1e-6 && !side) {
          c.save(); c.strokeStyle = K.amber; c.lineWidth = 1.8; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(...pP); c.lineTo(...pF); c.stroke(); c.restore(); s.markLine(...pP, ...pF);
          const along = flat ? [cur.x > BC / 2 ? -1 : 1, 0] : [0, cur.y > AB / 2 ? 1 : -1]; P.rightPx(c, ...pF, along, [pP[0] - pF[0], pP[1] - pF[1]], { color: K.amber });
        }
        s.markPath(['A', 'B', 'C', 'D', 'A'].map((n) => [gx(p[n][0]), gy(p[n][1])])); s.markPath([[gx(E1[0]), gy(E1[1])], pP, [gx(E2[0]), gy(E2[1])]]); s.mark(pP[0] - 7, pP[1] - 7, pP[0] + 7, pP[1] + 7);
        Object.entries(p).forEach(([n, [x, y]]) => P.textPx(c, n, gx(x) + (x === 0 ? -16 : 16), gy(y) + (y === 0 ? 16 : -14), { align: 'center', bold: true, size: 17, serif: true, italic: true, c: K }));
        P.textPx(c, `${AB}`, gx(BC) + 18, gy(AB / 2), { align: 'center', color: K.ink2, c: K });
        P.textPx(c, `${BC}`, gx(BC / 2), gy(0) + (cur.seg === 1 ? 42 : 22), { align: 'center', color: K.ink2, c: K });
        c.beginPath(); c.arc(gx(cur.x), gy(cur.y), 13, 0, 7); c.fillStyle = K.red; c.globalAlpha = .15; c.fill(); c.globalAlpha = 1;
        c.beginPath(); c.arc(gx(cur.x), gy(cur.y), 6.5, 0, 7); c.fill();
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
        // 标注：已走的路程、高、面积的算式写在图形上，每一段的表达式写在图线旁
        const bk = breaks(), A0 = p[segs[cur.seg][0]], box = [g.x - 1, g.y - 14, s.w, g.y + g.h + 1];
        s.tag('P', '$P$', { px: pP, gap: 11, dir: [0, -45, 180][cur.seg], color: K.red, size: 19, keep: '$P$' });
        s.markPath([[g.x, g.y], [g.x, g.y + g.h], [g.x + g.w, g.y + g.h]], 2); s.markPath([[TX(t), g.y + g.h], [TX(t), sy(Sv)], [g.x, sy(Sv)]], 2); s.markPath(bk.map((b) => [TX(b), sy(S(b))])); s.mark(TX(t) - 7, sy(Sv) - 7, TX(t) + 7, sy(Sv) + 7);
        s.tag('d', `$${segs[cur.seg][0]}P=t${cur.seg ? `-${bk[cur.seg]}` : ''}${val(cur.along)}$`, { ppx: [[gx(A0[0]), gy(A0[1])], pP], prefer: .5, side: -1, gap: 9, color: K.red });
        if (hgt > 1e-6 && !side) s.tag('h', `高 $${tn(hgt)}$`, { ppx: [pP, pF], prefer: .6, color: K.amber, size: 15 });
        s.tag('S', Sv > 1e-9 ? `$S=\\frac12\\times${lenB}\\times${tn(hgt)}${val(Sv, 3)}$` : '$S=0$', { px: [(gx(E1[0]) + gx(E2[0]) + pP[0]) / 3, (gy(E1[1]) + gy(E2[1]) + pP[1]) / 3], center: true, ppx: [[gx(E1[0]), gy(E1[1])], pP, [gx(E2[0]), gy(E2[1])], [gx(E1[0]), gy(E1[1])]], prefer: .4, color: K.blue });
        s.tag('pt', `$(${tn(t)},\\,${tn(Sv, 3)})$`, { px: [TX(t), sy(Sv)], dir: cur.seg === 2 ? 30 : 150, color: K.red, size: 15 });
        for (let i = 0; i < 3; i++) s.tag('s' + i, `$S=${piece(i)}$`, { ppx: [[TX(bk[i]), sy(S(bk[i]))], [TX(bk[i + 1]), sy(S(bk[i + 1]))]], prefer: .5, side: i === 1 || S(bk[i]) + S(bk[i + 1]) < 1e-9 ? 1 : -1, box, color: i === cur.seg ? K.red : K.ink2, size: i === cur.seg ? 19 : 17 });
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
        t = r2(t); loop.stop(); upd();
      },
    });
    let rest = 0; // t 一格一格地走，每格 0.01 秒：停在哪里，图上写的数都是准的
    const loop = P.loop((dt) => { const n = Math.floor((rest + dt) * 100); rest += dt - n / 100; t = r2(t + n / 100); if (t >= total()) { t = total(); upd(); return false; } upd(); });
    const sAB = P.slider(ctrl, { label: 'AB 长', min: 2, max: 8, step: 1, value: AB, onInput: (v) => { AB = v; t = Math.min(t, total()); sT.el.querySelector('input').max = total(); upd(); } });
    P.slider(ctrl, { label: 'BC 长', min: 2, max: 10, step: 1, value: BC, onInput: (v) => { BC = v; t = Math.min(t, total()); sT.el.querySelector('input').max = total(); upd(); } });
    P.seg(ctrl, { label: '求哪个三角形的面积 S', options: [['AD', '△APD'], ['AB', '△ABP'], ['BC', '△BCP'], ['CD', '△CDP']], value: base, onChange: (v) => { base = v; upd(); } });
    const bar = P.bar(ctrl);
    P.toggle(bar, loop, '播放', { before: () => { if (t >= total()) t = 0; } });
    P.btns(bar, [['⟲ 从头', () => { t = 0; loop.stop(); upd(); }]]);
    const sT = P.slider(bar, { label: '时间 t', min: 0, max: total(), step: 0.01, nudge: 0.1, value: t, fmt: (v) => nf(v) + ' 秒', onInput: (v) => { t = v; loop.stop(); upd(); } });
    const fm = P.formula(ctrl); const ro = P.readout(ctrl);
    P.note(ctrl, '点 P 每秒走 1 个单位。拖动点 P 或在图像上拖动，可以停在任意时刻讲解。', true);
    void sAB;
    function upd() {
      sT.set(t);
      const bk = breaks();
      fm.set(`S=\\begin{cases} ${[0, 1, 2].map((i) => `${piece(i)}, & ${r2(bk[i])} ${i ? '<' : '\\le'} t \\le ${r2(bk[i + 1])}`).join(' \\\\ ')} \\end{cases}`);
      const cur = posAt(t); const sg = segs[cur.seg];
      ro.set([['t', nf(t) + ' 秒'], ['P 的位置', `在 ${sg} 上，${sg[0]}P = ${nf(cur.along)}`], ['S', nf(S(t), 3)]]);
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
  cases: [['rot90', '旋转 90°', {}], ['center', '关于原点对称', { ang: 180, O: [0, 0] }], ['mirror', '轴对称', { mode: 'ref' }], ['yaxis', '关于 y 轴', { mode: 'ref', M: [0, -5], N: [0, 5] }], ['xaxis', '关于 x 轴', { mode: 'ref', M: [-7, 0], N: [7, 0] }], ['shift', '平移', { mode: 'tr' }]],
  mount(host, ctrl, init = {}) {
    let { mode = 'rot', ang = 90, showAll = false, showXY = true } = init;
    const { tri = [[-5, 1], [-2, 1], [-4, 4]], O = [1, -1], M = [-1, -5], N = [3, 5], A0 = [-6, -4], B0 = [-2, -3] } = init;
    const rule = () => { // 绕原点转 90°、180°，关于坐标轴、y=±x 对称，平移：坐标怎么变
      if (mode === 'rot') return !O[0] && !O[1] && { 90: '(-y,x)', '-90': '(y,-x)', 180: '(-x,-y)', '-180': '(-x,-y)' }[ang];
      const dx = (mode === 'ref' ? N[0] - M[0] : B0[0] - A0[0]), dy = (mode === 'ref' ? N[1] - M[1] : B0[1] - A0[1]);
      if (mode === 'tr') { const sh = (v, d) => v + (d ? (d > 0 ? '+' : '-') + tn(Math.abs(d)) : ''); return (dx || dy) && `(${sh('x', dx)},${sh('y', dy)})`; }
      if ((!dx && !dy) || Math.abs(M[0] * N[1] - M[1] * N[0]) > 1e-9) return ''; // 对称轴不过原点
      return !dx ? '(-x,y)' : !dy ? '(x,-y)' : dx === dy ? '(y,x)' : dx === -dy ? '(-y,-x)' : '';
    };
    const rot = ([x, y], th) => { const cs = Math.cos(th * D2R), sn = Math.sin(th * D2R); return [O[0] + (x - O[0]) * cs - (y - O[1]) * sn, O[1] + (x - O[0]) * sn + (y - O[1]) * cs]; };
    const refl = ([x, y]) => { const dx = N[0] - M[0], dy = N[1] - M[1], L = dx * dx + dy * dy || 1; const t = ((x - M[0]) * dx + (y - M[1]) * dy) / L; const fx = M[0] + t * dx, fy = M[1] + t * dy; return [2 * fx - x, 2 * fy - y, fx, fy]; };
    const img = (p, th = ang) => (mode === 'rot' ? rot(p, th) : mode === 'ref' ? refl(p) : [p[0] + B0[0] - A0[0], p[1] + B0[1] - A0[1]]);
    const names = ['A', 'B', 'C'], xy = (p) => `(${tn(p[0])},${tn(p[1])})`;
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
          s.handle(O[0], O[1], s.c.red);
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
          if (ang) { const e = arc.length - 1, q = arc[e], p0 = arc[e - 3]; s.arrow(p0[0], p0[1], q[0], q[1], { color: s.c.blue, width: 2, head: 10 }); }
          const am = a0 + ang * D2R / 2, r0 = isRoot((tri[0][0] - O[0]) ** 2 + (tri[0][1] - O[1]) ** 2);
          s.tag('O', `旋转中心 $O${xy(O)}$`, { at: O, dir: 0, gap: 12, color: s.c.red, size: 16, keep: '$O$' });
          if (ang) s.tag('ang', `$\\angle AOA'=${Math.abs(ang)}^\\circ$`, { at: [O[0] + rr * Math.cos(am), O[1] + rr * Math.sin(am)], dir: am / D2R, gap: 5, color: s.c.blue });
          s.tag('oa', `$OA${r0}$`, { path: [O, tri[0]], prefer: .55, color: s.c.ink2, size: 15 });
          if (ang) s.tag('oa2', `$OA'${r0}$`, { path: [O, im[0]], prefer: .55, color: s.c.ink2, size: 15 });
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
          const [rx, ry, fx, fy] = refl(tri[0]), half = Math.hypot(tri[0][0] - fx, tri[0][1] - fy);
          s.tag('l', '对称轴 $l$', { path: [[M[0] - dx * 4, M[1] - dy * 4], [N[0] + dx * 4, N[1] + dy * 4]], prefer: .9, color: s.c.blue });
          if (half > .3) {
            s.tag('D', '$D$', { at: [fx, fy], dir: 250, gap: 7, color: s.c.blue, keep: '$D$' });
            const hl = isRoot(half * half); s.tag('ad', `$AD${hl}$`, { path: [tri[0], [fx, fy]], prefer: .5, color: s.c.blue, size: 15 }); s.tag('ad2', `$A'D${hl}$`, { path: [[fx, fy], [rx, ry]], prefer: .5, color: s.c.blue, size: 15 });
          }
        } else {
          s.arrow(A0[0], A0[1], B0[0], B0[1], { color: s.c.blue, width: 2.4 }); s.handle(A0[0], A0[1], s.c.blue); s.handle(B0[0], B0[1], s.c.blue);
          [0, 1, 2].forEach((i) => s.arrow(tri[i][0], tri[i][1], im[i][0], im[i][1], { color: s.c.ink3, width: 1.4, dash: [5, 5], head: 9 }));
          const dx = B0[0] - A0[0], dy = B0[1] - A0[1], say = [dx && `向${dx > 0 ? '右' : '左'} $${tn(Math.abs(dx))}$`, dy && `向${dy > 0 ? '上' : '下'} $${tn(Math.abs(dy))}$`].filter(Boolean);
          if (say.length) { s.tag('vec', say.join('，'), { path: [A0, B0], prefer: .5, color: s.c.blue }); s.tag('aa', `$AA'=BB'=CC'${isRoot(dx * dx + dy * dy)}$`, { path: [tri[2], im[2]], prefer: .5, color: s.c.ink2, size: 15 }); }
        }
        // 顶点名字朝三角形外侧放
        const names3 = (ps, mark, col, key) => { const cx = (ps[0][0] + ps[1][0] + ps[2][0]) / 3, cy = (ps[0][1] + ps[1][1] + ps[2][1]) / 3; ps.forEach((p, i) => s.tag(key + i, `$${names[i]}${mark}${showXY ? xy(p) : ''}$`, { at: p, dir: Math.atan2(p[1] - cy, p[0] - cx) / D2R, gap: 10, color: col, keep: `$${names[i]}${mark}$` })); };
        tri.forEach((p) => s.handle(p[0], p[1], s.c.ink)); im.forEach((p) => s.dot(p[0], p[1], { r: 3.5, color: s.c.red }));
        names3(tri, '', s.c.ink, 'v'); names3(im, "'", s.c.red, 'w');
        const ru = rule(); if (ru) s.tag('rule', `坐标的变化：$(x,y)\\to${ru}$`, { px: [s.w / 2, s.h - 24], center: true, color: s.c.ink2, size: 16 });
      },
    });
    st.setView(-9, 9, -8.2, 5.8);
    const loop = P.loop((dt) => { animT += dt * 60 * Math.sign(target); if (Math.abs(animT) >= Math.abs(target)) { ang = target; sA.set(ang); upd(); return false; } ang = Math.round(animT); sA.set(ang); upd(); });
    let animT = 0, target = 90;
    P.seg(ctrl, { label: '变换方式', options: [['rot', '旋转'], ['ref', '轴对称'], ['tr', '平移']], value: mode, onChange: (v) => { mode = v; rotBox.hidden = v !== 'rot'; loop.stop(); upd(); } });
    const rotBox = document.createElement('div'); rotBox.className = 'line'; rotBox.hidden = mode !== 'rot'; P.bar(ctrl).append(rotBox);
    P.btns(rotBox, [['▶ 从 0° 转过去', () => { if (!loop.running) target = ang || 90; animT = 0; ang = 0; loop.start(); }, 'pri']]); // 转的途中再点：从头再转一遍
    const sA = P.slider(rotBox, { label: '旋转角（逆时针为正）', min: -180, max: 180, step: 5, value: ang, fmt: (v) => v + '°', onInput: (v) => { ang = v; loop.stop(); upd(); } });
    P.check(ctrl, { label: '画出全部三组对应点连线', value: showAll, onChange: (v) => { showAll = v; st.draw(); } });
    P.check(ctrl, { label: '标出坐标', value: showXY, onChange: (v) => { showXY = v; st.draw(); } });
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
  cases: [['half', '圆心角的一半', {}], ['same', '同弧所对相等', { showD: true }], ['diam', '直径所对是直角', { tA: 180, tB: 360, tC: 70 }], ['cyclic', '圆内接四边形', { showD: true, tD: 270 }], ['tan', '切线', { showTan: true }]],
  mount(host, ctrl, init = {}) {
    const R = 4; let { tA = 205, tB = 335, tC = 95, tD = 50, showD = false, showTan = false } = init, sw = null;
    const pt = (t) => [R * Math.cos(t * D2R), R * Math.sin(t * D2R)];
    const angAt = (V, P1, P2) => { const a = Math.atan2(P1[1] - V[1], P1[0] - V[0]), b = Math.atan2(P2[1] - V[1], P2[0] - V[0]); let d = Math.abs(a - b) * 180 / Math.PI; if (d > 180) d = 360 - d; return d; };
    const onArc = (t0, t1, t) => { const n = (x) => ((x % 360) + 360) % 360; const span = n(t1 - t0); return n(t - t0) < span; };
    const st = new P.Stage(host, {
      zoom: true, onGrab: () => loop.stop(),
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
        s.dot(0, 0, { r: 4 });
        s.seg(0, 0, A[0], A[1], { color: s.c.blue, width: 2 }); s.seg(0, 0, B[0], B[1], { color: s.c.blue, width: 2 });
        const oa = []; for (let k = 0; k <= 40; k++) { const t = s0 + span * k / 40; oa.push([0.9 * Math.cos(t * D2R), 0.9 * Math.sin(t * D2R)]); }
        s.path(oa, { color: s.c.blue, width: 2 });
        const mid = (s0 + span / 2) * D2R, flat = Math.abs(span - 180) < .5;
        s.tag('O', '$O$', { at: [0, 0], dir: mid / D2R + 180, gap: 6, size: 19, keep: '$O$' });
        s.tag('ctr', `圆心角 $${Math.round(span)}^\\circ$`, { at: [.9 * Math.cos(mid), .9 * Math.sin(mid)], dir: mid / D2R, gap: 6, color: s.c.blue });
        const drawInscribed = (V, col, key) => {
          s.seg(V[0], V[1], A[0], A[1], { color: col, width: 2 }); s.seg(V[0], V[1], B[0], B[1], { color: col, width: 2 });
          const a1 = Math.atan2(A[1] - V[1], A[0] - V[0]), a2 = Math.atan2(B[1] - V[1], B[0] - V[0]);
          let d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
          const pts = []; for (let k = 0; k <= 24; k++) { const a = a1 + d * k / 24; pts.push([V[0] + .8 * Math.cos(a), V[1] + .8 * Math.sin(a)]); }
          if (flat) P.rightPx(c, s.X(V[0]), s.Y(V[1]), [A[0] - V[0], V[1] - A[1]], [B[0] - V[0], V[1] - B[1]], { color: col, width: 2, r: 16 }); else s.path(pts, { color: col, width: 2 });
          const am = a1 + d / 2; s.tag(key, `圆周角 $${tn(angAt(V, A, B), 1)}^\\circ$`, { at: [V[0] + .8 * Math.cos(am), V[1] + .8 * Math.sin(am)], dir: am / D2R, gap: 6, color: col });
        };
        drawInscribed(C, s.c.ink, 'angC');
        if (showD) drawInscribed(D, s.c.teal, 'angD');
        if (showD && cOnAB !== onArc(tA, tB, tD)) s.tag('opp', `$\\angle ACB+\\angle ADB=180^\\circ$（圆内接四边形对角互补）`, { px: [s.w / 2, s.h - 24], center: true, color: s.c.teal, size: 16 });
        if (showTan) {
          const ux = -Math.sin(tA * D2R), uy = Math.cos(tA * D2R);
          s.seg(A[0] - ux * 6, A[1] - uy * 6, A[0] + ux * 6, A[1] + uy * 6, { color: s.c.amber, width: 2 });
          const k = .5, ox = -Math.cos(tA * D2R) * k, oy = -Math.sin(tA * D2R) * k;
          s.path([[A[0] + ux * k, A[1] + uy * k], [A[0] + ux * k + ox, A[1] + uy * k + oy], [A[0] + ox, A[1] + oy]], { color: s.c.amber, width: 1.6 });
          s.tag('tan', '切线 $\\perp OA$', { path: [[A[0] - ux * 6, A[1] - uy * 6], [A[0] + ux * 6, A[1] + uy * 6]], prefer: .72, side: -1, color: s.c.amber });
        }
        [['A', A, tA], ['B', B, tB], ['C', C, tC]].concat(showD ? [['D', D, tD]] : []).forEach(([n, p, th]) => { s.handle(p[0], p[1], n === 'C' ? s.c.ink : n === 'D' ? s.c.teal : s.c.red); s.tag(n, `$${n}$`, { at: p, dir: th, gap: 9, size: 20, keep: `$${n}$` }); });
        s.tag('ra', '$r$', { path: [[0, 0], A], prefer: .6, color: s.c.blue, keep: '$r$' }); s.tag('rb', '$r$', { path: [[0, 0], B], prefer: .6, color: s.c.blue, keep: '$r$' });
        s.tag('arc', flat ? '直径 $AB$ 所对的圆周角是直角' : '$\\overset{\\frown}{AB}$ 所对：圆周角 $=\\frac12\\times$ 圆心角', { path: arc, prefer: .5, side: -1, gap: 10, rings: 4, color: s.c.red });
      },
    });
    st.setView(-6.5, 6.5, -5.5, 5.5);
    P.check(ctrl, { label: '再取一个圆周角 ∠ADB', value: showD, onChange: (v) => { showD = v; upd(); } });
    P.check(ctrl, { label: '画出过 A 的切线', value: showTan, onChange: (v) => { showTan = v; upd(); } });
    P.btns(ctrl, [['让 AB 成为直径', () => { tB = tA + 180; loop.stop(); upd(); }]]);
    const n360 = (x) => ((x % 360) + 360) % 360;
    const loop = P.loop((dt) => { // C 在自己那段弧上来回走，圆周角一直不变
      sw.u += sw.dir * dt * .22; if (sw.u > 1 || sw.u < 0) { sw.dir = -sw.dir; sw.u = T.clamp(sw.u, 0, 1); }
      tC = sw.a0 + sw.span * (.08 + .84 * sw.u); upd();
    });
    P.toggle(P.bar(ctrl), loop, 'C 沿弧移动', { before: () => { const inAB = onArc(tA, tB, tC), a0 = inAB ? tA : tB, span = n360(inAB ? tB - tA : tA - tB); sw = { a0, span, u: T.clamp((n360(tC - a0) / span - .08) / .84, 0, 1), dir: 1 }; } });
    const fm = P.formula(ctrl); const ro = P.readout(ctrl);
    P.note(ctrl, '红色弧是 ∠ACB 所对的弧（不含 C）。把 C 拖到另一侧，所对的弧就换成另一段。切线垂直于过切点的半径。', true);
    function upd() {
      const A = pt(tA), B = pt(tB), C = pt(tC); const ic = angAt(C, A, B);
      const cOnAB = onArc(tA, tB, tC); const span = (((cOnAB ? tA - tB : tB - tA) % 360) + 360) % 360;
      fm.set(`\\angle ACB=${tn(ic, 1)}^\\circ=\\tfrac12\\times ${Math.round(span)}^\\circ`);
      ro.set([['∠ACB（圆周角）', nf(ic, 1) + '°'], ['所对弧的圆心角', Math.round(span) + '°'], ['结论', Math.abs(span - 180) < 1 ? 'AB 是直径，∠ACB = 90°' : '圆周角 = 圆心角的一半']]);
      st.draw();
    }
    upd();
    return () => { loop.stop(); st.destroy(); };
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
  return { fn: compile(tree), params: [...vars].filter((v) => v !== 'x').sort(), tex: (vals = {}) => texOf(tree, vals) };
}
/* 式子 → TeX：代入参数的值，顺手化简（系数 1 不写、加负数写成减、为 0 的项去掉） */
function texOf(tree, vals) {
  const num = (v) => (v < 0 ? { op: 'neg', a: { op: 'num', v: -v } } : { op: 'num', v });
  const is = (n, v) => n.op === 'num' && Math.abs(n.v - v) < 1e-9, zero = { op: 'num', v: 0 };
  const neg = (n) => (is(n, 0) ? n : n.op === 'neg' ? n.a : { op: 'neg', a: n });
  const signed = (a, b, make) => { const s = (a.op === 'neg') !== (b.op === 'neg'); a = a.op === 'neg' ? a.a : a; b = b.op === 'neg' ? b.a : b; const r = make(a, b); return s ? neg(r) : r; };
  const tidy = (n) => {
    if (n.op === 'num') return num(n.v);
    if (n.op === 'var') return n.v !== 'x' && n.v in vals ? num(Math.round(vals[n.v] * 1e4) / 1e4) : n;
    if (n.op === 'neg') return neg(tidy(n.a));
    if (n.op === 'call') return { ...n, args: n.args.map(tidy) };
    const a = tidy(n.a), b = tidy(n.b);
    if (n.op === '+' || n.op === '-') {
      const s = n.op === '-' ? neg(b) : b; if (is(a, 0)) return s; if (is(b, 0)) return a;
      return s.op === 'neg' ? { op: '-', a, b: s.a } : { op: '+', a, b: s };
    }
    if (n.op === '*') return signed(a, b, (p, q) => (is(p, 0) || is(q, 0) ? zero : is(p, 1) ? q : is(q, 1) ? p : { op: '*', a: p, b: q }));
    if (n.op === '/') return signed(a, b, (p, q) => (is(p, 0) ? zero : is(q, 1) ? p : { op: '/', a: p, b: q }));
    return is(b, 1) ? a : { op: '^', a, b };
  };
  const NAMED = { sin: '\\sin', cos: '\\cos', tan: '\\tan', asin: '\\arcsin', acos: '\\arccos', atan: '\\arctan', ln: '\\ln', lg: '\\lg', log: '\\log', sgn: '\\operatorname{sgn}' };
  const rank = (n) => ({ '+': 1, '-': 1, neg: 1.5, '*': 2, '/': 2.5, '^': 3 }[n.op] || (n.op === 'call' && NAMED[n.f] ? 2.2 : 4));
  const par = (n, min) => (rank(n) < min ? `\\left(${out(n)}\\right)` : out(n));
  const tail = (n) => (n.op === '*' ? tail(n.b) : n.op === 'call' && !!NAMED[n.f]); // 末尾是 sin x 这样不带括号的函数，后面再乘东西会读混
  const named = (n, pow = '') => { const two = n.args.length > 1, arg = n.args[two ? 1 : 0], f = n.f === 'log' && !two ? '\\lg' : NAMED[n.f]; return `${f}${two ? `_{${out(n.args[0])}}` : ''}${pow} ${par(arg, 2.1 - (arg.op === '*' && !tail(arg) ? .2 : 0))}`; };
  function out(n) {
    switch (n.op) {
      case 'num': return Math.abs(n.v - Math.PI) < 1e-9 ? '\\pi ' : Math.abs(n.v - Math.E) < 1e-9 ? 'e' : String(Math.round(n.v * 1e4) / 1e4);
      case 'var': return n.v;
      case 'neg': return '-' + par(n.a, 2);
      case '+': return `${par(n.a, 1)}+${par(n.b, 1)}`;
      case '-': return `${par(n.a, 1)}-${par(n.b, 1.6)}`;
      case '*': { const r = par(n.b, 2); return par(n.a, 2) + (/^\{?[\d.]/.test(r) || tail(n.a) ? '\\cdot ' : '') + r; }
      case '/': return `\\dfrac{${out(n.a)}}{${out(n.b)}}`;
      case '^': return n.a.op === 'call' && NAMED[n.a.f] ? named(n.a, `^{${out(n.b)}}`) : `{${par(n.a, 4)}}^{${out(n.b)}}`;
    }
    const a = out(n.args[0]);
    if (n.f === 'sqrt') return `\\sqrt{${a}}`; if (n.f === 'abs') return `\\left|${a}\\right|`; if (n.f === 'exp') return `e^{${a}}`;
    if (n.f === 'floor') return `\\lfloor ${a}\\rfloor `; if (n.f === 'ceil') return `\\lceil ${a}\\rceil `;
    return named(n);
  }
  return out(tidy(tree));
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
  also: { mj: { title: '一次函数与反比例函数', formula: 'y=kx+b,\\ y=\\tfrac kx', desc: '调 k、b 看直线和双曲线怎么变；交点、与坐标轴的交点直接标出来。' } },
  cases: [['explog', '指数与对数', {}], ['pow', '幂函数', { f: ['x^a', 'x^2', 'x^3'], p: { a: 0.5 } }], ['hook', '对勾函数', { f: ['x+a/x'], p: { a: 1 }, view: [-6, 6, -6, 6] }], ['cubic', '三次函数', { f: ['x^3-3x+a'], p: { a: 0 } }],
    ['tan', '切线斜率＝导数', { f: ['x^2'], showTan: true, tanX: 1, view: [-4, 4, -2, 6] }], ['exax', 'eˣ − ax', { f: ['e^x-a*x'], p: { a: 2 } }], ['lnax', 'ln x − ax', { f: ['ln(x)-a*x'], p: { a: 1 }, view: [-2, 8, -6, 3] }], ['xex', 'x·eˣ', { f: ['x*e^x'], view: [-6, 3, -2, 4] }],
    ['lin', '一次函数', { yc: true, f: ['k*x+b'], p: { k: 2, b: -2 } }, 'mj'], ['inv', '反比例函数', { f: ['k/x'], p: { k: 4 }, rect: true, tanX: 2, view: [-6, 6, -5, 5] }, 'mj'],
    ['mix', '一次与反比例', { f: ['m/x', 'k*x+b'], p: { m: 4, k: 1, b: 3 }, view: [-7, 5, -4, 6] }, 'mj'], ['sys', '两条直线的交点', { f: ['k*x+b', '-x+3'], p: { k: 1, b: 1 } }, 'mj']],
  mount(host, ctrl, init = {}) {
    const jr = init.cid === 'mj'; // 初中：叫 y、y₁，不出现导数
    const F = (init.f || ['a^x', 'log(a,x)', 'x']).concat('', '').slice(0, 3).map((src, i) => ({ src, col: ['ink', 'red', 'blue'][i] }));
    const params = { a: 2, ...init.p }; let { tanX = 1, showTan = false, showPts = true, yc = false, rect = false } = init, memo = { key: '', pts: [] };
    const fns = () => F.filter((f) => f.fn);
    const ev = (f, x) => { try { return f.fn({ ...params, x }); } catch { return NaN; } };
    const der = (f, x) => (ev(f, x + 1e-5) - ev(f, x - 1e-5)) / 2e-5;
    const name = (i) => (jr ? (fns().length > 1 ? `y_${i + 1}` : 'y') : `${'fgh'[i]}(x)`);
    const st = new P.Stage(host, {
      zoom: true, pan: true, onGrab: () => tl.stop(),
      hit: (px, py, r) => { if (!(showTan || rect) || !F[0].fn) return null; const y = ev(F[0], tanX); return isFinite(y) && Math.hypot(st.X(tanX) - px, st.Y(y) - py) < r ? 'tan' : null; },
      move: (_, x) => { tanX = r2(x); upd(); },
      onView: () => upd(true),
      draw: (c, s) => {
        s.grid(); s.axes();
        fns().forEach((f) => s.fn((x) => ev(f, x), { color: s.c[f.col], width: 2.6 }));
        const pts = showPts ? special(s) : [];
        pts.forEach((p) => s.dot(p.x, p.y, { r: 4.5, color: s.c[p.col], hollow: p.hollow }));
        if (showTan && F[0].fn) {
          const y0 = ev(F[0], tanX), k = der(F[0], tanX), line = (x) => y0 + k * (x - tanX);
          if (isFinite(y0) && isFinite(k)) {
            s.fn(line, { color: s.c.amber, width: 2, dash: [8, 6] }); s.handle(tanX, y0, s.c.amber);
            s.tag('tk', `切点 ${pt(tanX, y0, nice)}，斜率 $f'(${tn(tanX)})${val(k, 3)}$`.replace(' 约', '约'), { at: [tanX, y0], dir: k > 0 ? -45 : 45, gap: 13, color: s.c.amber, size: 15 });
            s.tag('tl', `切线 $y${P.exact(k) && P.exact(y0 - k * tanX) ? '=' : '\\approx '}${tx([[k, 'x'], [y0 - k * tanX, '']])}$`, { fn: line, prefer: .15, color: s.c.amber });
          }
        }
        if (rect && F[0].fn) { // 反比例函数：图像上的点向两条坐标轴作垂线，围成的矩形面积总是 |k|
          const y0 = ev(F[0], tanX);
          if (isFinite(y0)) {
            s.path([[0, 0], [tanX, 0], [tanX, y0], [0, y0], [0, 0]], { color: s.c.teal, width: 1.6, fillArea: true, fillAlpha: .1 }); s.handle(tanX, y0, s.c.teal);
            s.tag('rq', pt(tanX, y0, nice), { at: [tanX, y0], dir: Math.atan2(y0, tanX) / D2R, gap: 12, color: s.c.teal, size: 15 });
            s.tag('rc', `$S_{\\text{矩形}}=|x|\\cdot|y|${val(Math.abs(tanX * y0))}$`, { px: [s.X(tanX / 2), s.Y(y0 / 2)], center: true, color: s.c.teal, size: 16 });
          }
        }
        // 每条曲线旁边写表达式（参数已代入）；点太挤时，放不下的坐标不写
        pts.slice(0, 36).forEach((p) => s.tag('p' + p.id, pt(p.x, p.y, nice), { at: [p.x, p.y], dir: p.dir, color: s.c[p.col], size: 14, opt: true, lead: true }));
        F.forEach((f, i) => { if (f.fn) s.tag('f' + i, `$${name(i)}=${f.tex(params)}$`, { fn: (x) => ev(f, x), prefer: [.88, .86, .16][i], color: s.c[f.col], size: 19, keep: `$${name(i)}$` }); });
      },
    });
    st.setView(...(init.view || [-6, 6, -4, 6]));
    function special(s) { // 先交点（每两个函数之间都找），再零点、极值点；挤在同一处的只标一个。式子、参数、视野都没变就用上次的结果
      const key = JSON.stringify([F.map((f) => (f.fn ? f.src : '')), params, s.xmin, s.xmax, s.ymin, s.ymax, yc]); if (key === memo.key) return memo.pts;
      const list = fns(), old = memo.pts, pts = [], dist = (p, q) => Math.hypot((p.x - q.x) * s.sx, (p.y - q.y) * s.sy), find = (g, o) => P.roots(g, s.xmin, s.xmax, o);
      const put = (kind, f, xs, col) => {
        if (xs.length > 24) return; // 太密了，标出来也看不清，放大以后再标
        xs.forEach((x) => { const p = { x, y: kind === 'z' ? 0 : ev(f, x), kind, f, col, hollow: kind === 'z' }; if (p.y > s.ymin && p.y < s.ymax && !pts.some((q) => dist(p, q) < 3)) pts.push(p); });
      };
      list.forEach((f, i) => list.slice(i + 1).forEach((g) => put('i', f, find((x) => ev(f, x) - ev(g, x)), 'teal')));
      list.forEach((f) => put('z', f, find((x) => ev(f, x)), f.col));
      if (yc) list.forEach((f) => put('c', f, [0], f.col)); // 与 y 轴的交点
      list.forEach((f) => { // 极值点：导数变号，或者正好是折线的拐点；函数自己跳一下的地方不算
        const d = (x) => der(f, x), xs = find(d, { touch: false, tiny: 1e-8, ok: (q) => Math.abs(d(q)) < 1e-7 || Math.abs(d(q + 2e-5) - d(q - 2e-5)) > .01 });
        put('e', f, xs.filter((x) => Math.abs(ev(f, x + 1e-7) - ev(f, x - 1e-7)) < 1e-3), f.col);
      });
      const d = 20 / s.sx; pts.forEach((p) => { // 从这个点出去的几条线，哪两条之间最空，坐标就写在哪边；差不多空就写上面
        const ang = list.filter((f) => Math.abs(ev(f, p.x) - p.y) * s.sy < 2).flatMap((f) => [-d, d].map((h) => Math.atan2((ev(f, p.x + h) - p.y) * s.sy, h * s.sx) / D2R)).filter(isFinite).sort((u, v) => u - v); let wide = 0; p.dir = 50;
        ang.forEach((a, i) => { const b = ang[i + 1] ?? ang[0] + 360, mid = (a + b) / 2, w = b - a + (Math.sin(mid * D2R) > 0 ? 20 : 0); if (w > wide) { wide = w; p.dir = mid; } });
      });
      const used = new Set(); // 平移、调参以后认出还是原来那个点，编号不变，坐标就不会在点之间换来换去
      pts.forEach((p) => { const [q] = old.filter((o) => o.kind === p.kind && o.f === p.f && !used.has(o.id) && dist(o, p) < 40).sort((u, v) => dist(u, p) - dist(v, p)); if (q) used.add(p.id = q.id); });
      const busy = new Set([...used, ...old.map((o) => o.id)]); pts.forEach((p) => { if (p.id === undefined) { let k = 0; while (busy.has(k)) k++; busy.add(p.id = k); } });
      memo = { key, pts }; return pts;
    }
    // 输入框
    const rows = F.map((f, i) => {
      const d = document.createElement('div'); d.className = 'sl';
      d.innerHTML = `<label class="f"><span style="color:var(--${f.col})">${(jr ? ['y₁', 'y₂', 'y₃'] : ['f(x)', 'g(x)', 'h(x)'])[i]} =</span><input type="text" autocomplete="off" autocapitalize="off" spellcheck="false"></label><div class="note" style="color:var(--red)"></div>`;
      const inp = d.querySelector('input'); inp.value = f.src;
      inp.addEventListener('input', () => { f.src = inp.value; compileAll(); });
      ctrl.append(d); return d;
    });
    const pBox = document.createElement('div'); pBox.className = 'stack'; ctrl.append(pBox);
    const presets = [['更多函数…', ''], ['二次函数 a x² + b x + c', 'a*x^2+b*x+c']].concat(jr ? [['正比例函数 kx', 'k*x'], ['绝对值 |x − a|', '|x-a|']] : [['正弦型 a·sin(b x + c)', 'a*sin(b*x+c)'], ['绝对值 |x − a| + |x − b|', '|x-a|+|x-b|']]); // 常用的在上面的典型情形里
    const sel = document.createElement('select'); sel.innerHTML = presets.map(([n, v]) => `<option value="${T.esc(v)}">${T.esc(n)}</option>`).join('');
    sel.onchange = () => { if (!sel.value) return; const parts = sel.value.split(';'); F.forEach((f, i) => { f.src = parts[i] || ''; rows[i].querySelector('input').value = f.src; }); compileAll(); sel.value = ''; };
    ctrl.insertBefore(sel, rows[0]);
    const tl = P.loop((dt) => { // 切点沿曲线往右走，走到头从左边再来，没有定义的地方跳过
      const w = st.xmax - st.xmin, lo = st.xmin + w * .03, hi = st.xmax - w * .03;
      tanX = r2(tanX + dt * w / 9); if (tanX > hi || tanX < lo) tanX = r2(lo);
      for (let i = 0; i < 300 && !isFinite(ev(F[0], tanX)); i++) tanX = r2(tanX + w / 300);
      upd();
    });
    let tb = null;
    if (!jr) {
      P.check(ctrl, { label: 'f(x) 的切线（拖动黄点）', value: showTan, onChange: (v) => { showTan = v; tb.parentNode.hidden = !v; if (!v) tl.stop(); upd(); } });
      tb = P.toggle(P.bar(ctrl), tl, '切点沿曲线走'); tb.parentNode.hidden = !showTan;
    }
    P.check(ctrl, { label: jr ? '标出交点' : '标出零点、极值点、交点', value: showPts, onChange: (v) => { showPts = v; upd(); } });
    const ro = P.readout(ctrl);
    P.note(ctrl, '写法：x^2、2x、sin(2x)、|x-1|、ln(x)、lg(x)、log(2,x)、e^x、sqrt(x)、pi。字母 a、b、c、k 等会自动变成滑块。', true);
    const sliders = {};
    function compileAll() {
      F.forEach((f, i) => {
        const msg = rows[i].querySelector('.note');
        if (!f.src.trim()) { f.fn = null; msg.textContent = ''; return; }
        try { const r = parseExpr(f.src); f.fn = r.fn; f.params = r.params; f.tex = r.tex; msg.textContent = ''; } catch (e) { f.fn = null; f.params = []; msg.textContent = '看不懂：' + e.message; }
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
        if (rect && F[0].fn) rowsOut.push(['图像上的点', `(${nf(tanX)}, ${nf(ev(F[0], tanX))})`], ['矩形面积 |x|·|y|', nf(Math.abs(tanX * ev(F[0], tanX)))]);
        ro.set(rowsOut);
      }
      st.draw();
    }
    compileAll();
    return () => { tl.stop(); st.destroy(); };
  },
});

/* ============ 6 三角函数 ============ */
T.demo({
  id: 'trig', course: 'mh', title: '三角函数与图像变换', kps: ['mh.trigf', 'mh.asin', 'mh.induct'], formula: 'y=A\\sin(\\omega x+\\varphi)+k',
  desc: '单位圆上转动的点画出正弦曲线；调 A、ω、φ、k，并动画演示“先平移后伸缩”和“先伸缩后平移”。',
  cases: [['all', '综合', {}], ['sin', 'y＝sin x', { A: 1, w: 1, ph: 0 }], ['A', '只变 A', { w: 1, ph: 0 }], ['w', '只变 ω', { A: 1, ph: 0 }], ['p', '只变 φ', { A: 1, w: 1 }]],
  mount(host, ctrl, init = {}) {
    let { A = 2, w = 2, ph = Math.PI / 3, k = 0, th = Math.PI / 4 } = init, anim = null, ghost = null;
    const cur = () => (anim ? anim.p : { A, w, p: ph, k });
    const sinTex = (q) => { // y = A sin(ωx + φ) + k
      const inner = `${r2(q.w) === 1 ? '' : r2(q.w)}x`, sh = piParts(q.p) ? `${q.p < 0 ? '-' : '+'}${piFrac(Math.abs(q.p))}` : '';
      return `y=${r2(q.A) === 1 ? '' : r2(q.A)}\\sin${sh ? `\\left(${inner}${sh}\\right)` : ' ' + inner}` + (Math.abs(q.k) > 1e-9 ? `${q.k < 0 ? '-' : '+'}${r2(Math.abs(q.k))}` : '');
    };
    let G = null;
    const st = new P.Stage(host, {
      draw: (c, s) => {
        const K = s.c; const wide = s.w > s.h * 1.15;
        const yr = Math.max(2.3, Math.abs(A) + Math.abs(k) + .7);
        const gx0 = wide ? Math.min(s.h * .62, s.w * .3) + 30 : 40, gx1 = s.w - 86;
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
        P.textPx(c, 'x', gx1 + 4, Y(0) - 12, { italic: true, serif: true, color: K.ink2, c: K }); P.textPx(c, 'y', X(0) + 9, gy0 + 4, { italic: true, serif: true, color: K.ink2, c: K });
        s.markLine(gx0, Y(0), gx1, Y(0), 1); s.markLine(X(0), gy0, X(0), gy1, 1);
        const box = [gx0, gy0, s.w, s.h - 4];
        const curve = (f, col, wd, dash, alpha) => { const pp = []; c.save(); c.strokeStyle = col; c.lineWidth = wd; c.setLineDash(dash || []); c.globalAlpha = alpha ?? 1; c.beginPath(); for (let i = 0; i <= 600; i++) { const x = xr[0] + (xr[1] - xr[0]) * i / 600; const y = f(x); i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)); if (i % 4 === 0) pp.push([X(x), Y(y)]); } c.stroke(); c.restore(); s.markPath(pp); return pp; };
        const p0 = curve(Math.sin, K.ink3, 1.6, [6, 5]);
        const p1 = ghost && curve((x) => ghost.A * Math.sin(ghost.w * x + ghost.p) + ghost.k, K.blue, 1.8, [3, 5], .7);
        const q = cur();
        if (Math.abs(q.k) > 1e-9) { c.save(); c.strokeStyle = K.teal; c.lineWidth = 1.3; c.setLineDash([7, 5]); c.beginPath(); c.moveTo(gx0, Y(q.k)); c.lineTo(gx1, Y(q.k)); c.stroke(); c.restore(); s.markLine(gx0, Y(q.k), gx1, Y(q.k), 2); }
        const p2 = curve((x) => q.A * Math.sin(q.w * x + q.p) + q.k, K.red, 3);
        // 单位圆：横屏在图像左边（和图像等高对齐），竖屏在上面
        {
          const cx = wide ? gx0 / 2 + 2 : s.w / 2, R = wide ? unit : gy0 / 2 - 46, cy = wide ? Y(0) : gy0 / 2 - 4;
          c.strokeStyle = K.grid; c.lineWidth = 1; c.beginPath(); c.moveTo(cx - R - 14, cy); c.lineTo(cx + R + 14, cy); c.moveTo(cx, cy - R - 14); c.lineTo(cx, cy + R + 14); c.stroke();
          c.strokeStyle = K.ink; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
          const px = cx + R * Math.cos(th), py = cy - R * Math.sin(th);
          c.strokeStyle = K.ink2; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx, cy); c.lineTo(px, py); c.stroke();
          c.strokeStyle = K.blue; c.lineWidth = 4; c.beginPath(); c.moveTo(cx, cy); c.lineTo(px, cy); c.stroke();
          c.strokeStyle = K.red; c.lineWidth = 4; c.beginPath(); c.moveTo(px, cy); c.lineTo(px, py); c.stroke();
          c.strokeStyle = K.amber; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R * .25, 0, -th, th > 0); c.stroke();
          if (wide) { c.strokeStyle = K.ink3; c.setLineDash([4, 5]); c.lineWidth = 1.2; c.beginPath(); c.moveTo(px, py); c.lineTo(X(th), Y(Math.sin(th))); c.stroke(); c.setLineDash([]); }
          c.fillStyle = K.ink; c.beginPath(); c.arc(px, py, 6, 0, 7); c.fill();
          c.beginPath(); c.arc(X(th), Y(Math.sin(th)), 5, 0, 7); c.fill();

          const ring = []; for (let i = 0; i <= 48; i++) ring.push([cx + R * Math.cos(i * Math.PI / 24), cy - R * Math.sin(i * Math.PI / 24)]);
          s.markPath(ring); s.markPath([[cx, cy], [px, py], [px, cy], [cx, cy]]); s.mark(px - 6, py - 6, px + 6, py + 6);
          const out = Math.cos(th) * Math.sin(th) > 0 ? -1 : 1; // 名字写在直角三角形外侧
          if (Math.abs(Math.sin(th)) > .12) s.tag('sin', '$\\sin\\theta$', { ppx: [[px, cy], [px, py]], prefer: .5, side: out, gap: 5, size: 15, color: K.red, keep: '$\\sin\\theta$' });
          if (Math.abs(Math.cos(th)) > .12) s.tag('cos', '$\\cos\\theta$', { ppx: [[cx, cy], [px, cy]], prefer: .5, side: out, gap: 5, size: 15, color: K.blue, keep: '$\\cos\\theta$' });
          const sp = Math.abs(th - Math.PI / 4) < 1e-9, trigOf = (v) => (sp ? small(isRoot(v * v, 4)) : val(v)); // 刚打开时停在 π/4，写准确值
          [['th0', `$\\theta${sp ? '=' + piFrac(th) : val(th / Math.PI) + '\\pi'}$`, K.ink], ['sin0', `$\\sin\\theta${trigOf(Math.sin(th))}$`, K.red], ['cos0', `$\\cos\\theta${trigOf(Math.cos(th))}$`, K.blue]].forEach(([key, src, col], i) => s.tag(key, src, { px: wide ? [cx, cy + R + 30 + i * 28] : [cx + R + 90, cy + (i - 1) * 30], center: true, color: col, size: 16 }));
        }
        // 周期、最值标记
        const T0 = 2 * Math.PI / Math.abs(q.w), x0 = -q.p / q.w;
        let xs = x0; while (xs < xr[0]) xs += T0; while (xs - T0 >= xr[0]) xs -= T0;
        if (xs + T0 <= xr[1]) {
          const yb = Y(-Math.abs(q.A) + q.k) + 18;
          c.strokeStyle = K.teal; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X(xs), yb); c.lineTo(X(xs + T0), yb); c.stroke();
          [xs, xs + T0].forEach((x) => { c.beginPath(); c.moveTo(X(x), yb - 5); c.lineTo(X(x), yb + 5); c.stroke(); });
          s.markLine(X(xs), yb, X(xs + T0), yb); s.tag('T', `周期 $T=${anim ? '' : '\\frac{2\\pi}{\\omega}='}${piFrac(T0)}$`, { px: [X(xs + T0 / 2), yb], dir: -90, gap: 4, color: K.teal, size: 15 });
        }
        if (anim) {
          P.textPx(c, anim.caption, gx0 + 10, gy0 + 16, { bold: true, size: 17, bg: true, c: K, color: K.blue });
          const stg = anim.stages[Math.min(anim.i, anim.stages.length - 1)];
          s.tag('f', `$${sinTex(stg.to)}$`, { ppx: p2, prefer: .9, box, color: K.red, size: 19 });
          if (ghost) s.tag('g', `$${sinTex(ghost)}$`, { ppx: p1, prefer: .45, box, color: K.blue, size: 16 });
          return;
        }
        // 振幅：从平衡位置量到最高点；一个周期的五个关键点
        let xm = (Math.PI / 2 - q.p) / q.w; while (xm < -.2) xm += T0; while (xm - T0 > -.2) xm -= T0;
        { const xa = gx1 + 13, last = xm + Math.floor((xr[1] - xm) / T0) * T0; c.save(); c.strokeStyle = K.amber; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(X(last), Y(q.k + q.A)); c.lineTo(xa, Y(q.k + q.A)); c.moveTo(gx1, Y(q.k)); c.lineTo(xa, Y(q.k)); c.stroke(); c.restore();
          P.dimPx(c, xa, Y(q.k), xa, Y(q.k + q.A), { color: K.amber }); s.tag('A', `$A=${r2(q.A)}$`, { ppx: [[xa, Y(q.k)], [xa, Y(q.k + q.A)]], prefer: .5, side: -1, gap: 3, color: K.amber, size: 16 }); }
        for (let j = 0; j < 5; j++) { const x = xs + j * T0 / 4; if (x > xr[1]) break; const y = q.A * Math.sin(q.w * x + q.p) + q.k; c.beginPath(); c.arc(X(x), Y(y), 4.5, 0, 7); c.fillStyle = K.bg; c.fill(); c.strokeStyle = K.red; c.lineWidth = 2; c.stroke(); s.mark(X(x) - 5, Y(y) - 5, X(x) + 5, Y(y) + 5, 10); }
        s.tag('mx', `$\\left(${piFrac(xm)},${r2(q.A + q.k)}\\right)$`, { px: [X(xm), Y(q.A + q.k)], dir: 90, gap: 7, color: K.red, size: 14 });
        s.tag('st', `$\\left(${piFrac(xs)},${r2(q.k)}\\right)$`, { px: [X(xs), Y(q.k)], dir: 150, gap: 7, color: K.red, size: 14 });
        if (Math.abs(q.k) > 1e-9) s.tag('mid', `$y=${r2(q.k)}$`, { ppx: [[gx0, Y(q.k)], [gx1, Y(q.k)]], prefer: .95, color: K.teal, size: 15 });
        s.tag('f', `$${sinTex(q)}$`, { ppx: p2, prefer: .62, box, color: K.red, size: 20 });
        if (Math.abs(q.A - 1) + Math.abs(q.w - 1) + Math.abs(q.p) + Math.abs(q.k) > 1e-9) s.tag('s', '$y=\\sin x$', { ppx: p0, prefer: .8, box, color: K.ink2, size: 16 }); // 红线就是 sin x 时不重复写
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
    const ne = (u, v) => Math.abs(u - v) > 1e-9, gcd = (u, v) => (v ? gcd(v, u % v) : u);
    const per = (v) => { const n = Math.round(2 * v), g = gcd(2, n); return ne(2 * v, n) ? '1/' + nf(v) : n / g === 1 ? String(2 / g) : `${2 / g}/${n / g}`; }; // 1/ω 写成分数
    const stages = (order) => { // 由 y = sin x 一步步变过来；没变的那一步不演
      const L = [], add = (cap, to) => { const from = L.length ? L[L.length - 1].to : { A: 1, w: 1, p: 0, k: 0 }; L.push({ cap, from: { ...from }, to: { ...from, ...to } }); };
      const shift = (amt) => `${amt >= 0 ? '向左' : '向右'}平移 ${piText(Math.abs(amt))} 个单位`, scale = `横坐标变为原来的 ${per(w)} 倍（纵坐标不变）`;
      if (order === 1) { if (ne(ph, 0)) add(shift(ph), { p: ph }); if (ne(w, 1)) add(scale, { w }); }
      else { if (ne(w, 1)) add(scale, { w }); if (ne(ph, 0)) add(shift(ph / w), { p: ph }); }
      if (ne(A, 1)) add(`纵坐标变为原来的 ${nf(A)} 倍`, { A });
      if (ne(k, 0)) add(`${k > 0 ? '向上' : '向下'}平移 ${nf(Math.abs(k))} 个单位`, { k });
      return L.map((x, i) => ({ ...x, cap: '①②③④'[i] + ' ' + x.cap }));
    };
    const go = (order) => { const L = stages(order); if (!L.length) return; anim = { stages: L, i: 0, t: 0, p: { A: 1, w: 1, p: 0, k: 0 }, caption: '' }; ghost = { A: 1, w: 1, p: 0, k: 0 }; loop.start(); };
    const bar = P.bar(ctrl), tb = P.btns(bar, [['▶ 先平移后伸缩', () => go(1), 'pri'], ['▶ 先伸缩后平移', () => go(2), 'pri']]);
    P.toggle(bar, loop, '转动单位圆');
    const ro = P.readout(ctrl);
    P.note(ctrl, '红线是 y = A sin(ωx + φ) + k，灰虚线是 y = sin x。两种变换顺序平移的量不同：先伸缩后平移要移 φ/ω。', true);
    function upd() {
      fm.set(sinTex({ A, w, p: ph, k }));
      const both = ne(ph, 0) && ne(w, 1); // 平移和伸缩都有，两种顺序才不一样
      tb.el.hidden = !stages(1).length; tb.btns[1].hidden = !both; tb.btns[0].innerHTML = both ? '▶ 先平移后伸缩' : '▶ 演示变换过程';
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
  cases: [['e', '椭圆', {}], ['h', '双曲线', { type: 'h', a: 4, b: 3 }], ['p', '抛物线', { type: 'p' }], ['ecc', '离心率与准线', { showDir: true, showAbc: false }], ['tan', '切线', { showTan: true, showAbc: false }]],
  mount(host, ctrl, init = {}) {
    const T0 = Math.atan2(.8, .6); // 椭圆上的点一开始放在好算的位置：a=5、b=3 时是 P(3, 2.4)
    let { type = 'e', a = 5, b = 3, p = 3, t = type === 'p' ? 3 : T0, hb = 1, hu = 0.6, showDir = false, showTan = false, showAsym = true, showAbc = true } = init, way = 1;
    const frac = (n, d) => { const k = gcd(Math.round(n * 2), Math.round(d * 2)), p0 = Math.round(n * 2) / k, q0 = Math.round(d * 2) / k; return q0 === 1 ? (p0 === 1 ? '' : String(p0)) : `\\frac{${p0}}{${q0}}`; }; // a、b 都是 0.5 的倍数
    const eqTex = () => (type === 'p' ? `y^2=${r2(2 * p)}x` : `\\dfrac{x^2}{${r2(a * a)}}${type === 'e' ? '+' : '-'}\\dfrac{y^2}{${r2(b * b)}}=1`);
    // t：椭圆的参数角 / 抛物线上 P 的纵坐标；hb、hu：双曲线的支（±1）与参数
    const geo = () => {
      if (type === 'e') { const c = Math.sqrt(Math.max(a * a - b * b, 0)); return { c, e: c / a, P: [a * Math.cos(t), b * Math.sin(t)], F1: [-c, 0], F2: [c, 0] }; }
      if (type === 'h') { const c = Math.sqrt(a * a + b * b); return { c, e: c / a, P: [hb * a * Math.cosh(hu), b * Math.sinh(hu)], F1: [-c, 0], F2: [c, 0] }; }
      return { c: p / 2, e: 1, P: [t * t / (2 * p), t], F: [p / 2, 0] };
    };
    const st = new P.Stage(host, {
      zoom: true, pan: true, onGrab: () => walk.stop(),
      hit: (px, py, r) => { const P0 = geo().P; return Math.hypot(st.X(P0[0]) - px, st.Y(P0[1]) - py) < r ? 'P' : null; },
      move: (_, x, y) => {
        if (type === 'e') t = Math.atan2(y / b, x / a);
        else if (type === 'h') { hb = x >= 0 ? 1 : -1; hu = T.clamp(Math.asinh(y / b), -3, 3); }
        else t = T.clamp(y, -12, 12);
        upd();
      },
      draw: (c, s) => {
        s.grid(); s.axes({ ticks: true });
        const g = geo(), K = s.c; const [px, py] = g.P; let pts = [];
        if (type === 'e') {
          for (let i = 0; i <= 200; i++) { const u = i / 200 * 2 * Math.PI; pts.push([a * Math.cos(u), b * Math.sin(u)]); }
          s.path(pts, { color: K.ink, width: 2.6 });
        } else if (type === 'h') {
          [-1, 1].forEach((sg) => { pts = []; for (let i = -100; i <= 100; i++) { const u = i / 100 * 3; pts.push([sg * a * Math.cosh(u), b * Math.sinh(u)]); } s.path(pts, { color: K.ink, width: 2.6 }); });
          if (showAsym) { s.fn((x) => b / a * x, { color: K.ink3, width: 1.4, dash: [6, 6] }); s.fn((x) => -b / a * x, { color: K.ink3, width: 1.4, dash: [6, 6] }); }
        } else {
          for (let i = -120; i <= 120; i++) { const y = i / 10; pts.push([y * y / (2 * p), y]); } s.path(pts, { color: K.ink, width: 2.6 });
        }
        // a、b、c（或 p）对应图上的哪一段
        const b1 = py >= 0 ? -b : b; // 画在 P 的另一侧，不和 PF₁、PF₂ 挤在一起
        const abc = !showAbc ? [] : type === 'e' ? [['a', a, [0, b1], [g.c, 0]], ['b', b, [0, 0], [0, b1]], ['c', g.c, [0, 0], [g.c, 0]]]
          : type === 'h' ? [['a', a, [0, 0], [a, 0]], ['b', b, [a, 0], [a, b1]], ['c', g.c, [0, 0], [a, b1]]] : [];
        if (showAbc && type === 'h') s.path([[a, b], [-a, b], [-a, -b], [a, -b], [a, b]], { color: K.teal, width: 1.1, dash: [4, 5], alpha: .7 });
        abc.forEach(([, v, u0, u1]) => { if (v > .01) s.seg(...u0, ...u1, { color: K.teal, width: 2.6 }); });
        if (type !== 'p') {
          s.seg(px, py, g.F1[0], g.F1[1], { color: K.red, width: 2.4 }); s.seg(px, py, g.F2[0], g.F2[1], { color: K.blue, width: 2.4 });
          s.dot(g.F1[0], 0, { r: 5 }); s.dot(g.F2[0], 0, { r: 5 });
          const d1 = Math.hypot(px - g.F1[0], py), d2 = Math.hypot(px - g.F2[0], py), sg = px >= 0 ? 1 : -1, dx = g.c > 0 ? a * a / g.c : 0;
          if (showDir && dx) {
            [dx, -dx].forEach((x) => s.seg(x, s.ymin, x, s.ymax, { color: K.amber, width: 1.6, dash: [8, 6] }));
            s.seg(px, py, sg * dx, py, { color: K.amber, width: 2 });
            s.tag('dir', `准线 $x=${sg < 0 ? '-' : ''}\\dfrac{a^2}{c}${val(sg * dx)}$`, { path: [[sg * dx, s.ymin], [sg * dx, s.ymax]], prefer: .94, color: K.amber, size: 16 });
            s.tag('d', `$d${val(Math.abs(sg * dx - px))}$`, { path: [[px, py], [sg * dx, py]], prefer: .5, color: K.amber, size: 16 });
            s.tag('e', `$\\dfrac{|PF_${sg > 0 ? 2 : 1}|}{d}=e${isRoot(g.e * g.e)}$`, { path: [[sg * dx, s.ymin], [sg * dx, s.ymax]], prefer: .2, color: K.amber, size: 17 });
          }
          s.handle(px, py, K.red);
          const cT = small(root(g.c * g.c)); // a、b 是 0.5 的倍数，c 总能写成根式
          [['F_1', g.F1, '-'], ['F_2', g.F2, '']].forEach(([n, q, neg]) => s.tag(n, `$${n}${paren(`${cT === '0' ? '' : neg}${cT},0`)}$`, { at: q, dir: -90, gap: 8, size: 16, keep: `$${n}$` }));
          s.tag('P', `$P(${tn(px)},${tn(py)})$`, { at: [px, py], dir: Math.atan2(py, px) / D2R, gap: 11, keep: '$P$' });
          s.tag('d1', `$|PF_1|${val(d1)}$`, { path: [g.F1, [px, py]], prefer: .5, color: K.red, size: 16 }); s.tag('d2', `$|PF_2|${val(d2)}$`, { path: [g.F2, [px, py]], prefer: .5, side: -1, rings: 3, color: K.blue, size: 16 });
        } else {
          s.seg(-p / 2, s.ymin, -p / 2, s.ymax, { color: K.amber, width: 1.8, dash: [8, 6] });
          s.seg(px, py, g.F[0], 0, { color: K.red, width: 2.4 }); s.seg(px, py, -p / 2, py, { color: K.amber, width: 2.4 });
          if (showAbc) P.dimPx(c, s.X(-p / 2), s.Y(0) + 34, s.X(p / 2), s.Y(0) + 34, { color: K.teal });
          if (Math.abs(py) > .3) P.rightPx(c, s.X(-p / 2), s.Y(py), [1, 0], [0, py > 0 ? 1 : -1], { color: K.amber });
          s.dot(g.F[0], 0, { r: 5 }); s.handle(px, py, K.red);
          const d = px + p / 2;
          s.tag('F', `$F(${tn(p / 2)},0)$`, { at: g.F, dir: -40, gap: 8, size: 16, keep: '$F$' });
          s.tag('P', `$P(${tn(px)},${tn(py)})$`, { at: [px, py], dir: py >= 0 ? 60 : -60, gap: 11, keep: '$P$' });
          if (showAbc) s.tag('p', `$p=${tn(p)}$`, { px: [s.X(0), s.Y(0) + 34], dir: -90, gap: 6, color: K.teal, size: 16 });
          if (Math.abs(py) > .01) { s.tag('d1', `$|PF|${val(d)}$`, { path: [g.F, [px, py]], prefer: .5, side: -1, color: K.red, size: 16 }); s.tag('d', `$d${val(d)}$`, { path: [[-p / 2, py], [px, py]], prefer: .5, color: K.amber, size: 16 }); }
          s.tag('dir', `准线 $x=${tn(-p / 2)}$`, { path: [[-p / 2, s.ymin], [-p / 2, s.ymax]], prefer: .94, side: 1, color: K.amber, size: 16 });
          s.tag('sum', '$|PF|=d$', { path: [[-p / 2, s.ymin], [-p / 2, s.ymax]], prefer: .14, side: 1, size: 18 });
        }
        if (showTan) {
          let k;
          if (type === 'e') k = -(b * b * px) / (a * a * py); else if (type === 'h') k = (b * b * px) / (a * a * py); else k = p / py;
          const line = (x) => py + k * (x - px), st0 = { color: K.teal, width: 1.8 }, lab = { prefer: .12, color: K.teal, size: 16 };
          if (isFinite(k) && Math.abs(k) < 1e3) { s.fn(line, st0); s.tag('tan', `切线 $y${P.exact(k) && P.exact(line(0)) ? '=' : '\\approx '}${tx([[k, 'x'], [line(0), '']])}$`, { fn: line, ...lab }); }
          else { s.seg(px, s.ymin, px, s.ymax, st0); s.tag('tan', `切线 $x${val(px)}$`, { path: [[px, s.ymin], [px, s.ymax]], ...lab }); }
        }
        abc.forEach(([n, v, u0, u1]) => { if (v > .01) s.tag('k' + n, `$${n}${n === 'c' ? small(isRoot(v * v)) : val(v)}$`, { path: [u0, u1], prefer: .5, side: n === 'b' ? undefined : type === 'e' ? (b1 > 0 ? 1 : -1) : n === 'a' ? (b1 > 0 ? -1 : 1) : undefined, gap: 4, color: K.teal, size: 15 }); });
        if (type === 'h' && showAsym) [1, -1].forEach((sg) => s.tag('as' + sg, `$y=${sg < 0 ? '-' : ''}${frac(b, a)}x$`, { fn: (x) => sg * b / a * x, prefer: .06, color: K.ink2, size: 17 }));
        s.tag('eq', `$${eqTex()}$`, { path: pts, prefer: type === 'e' ? .37 : .8, side: -1, gap: 8, rings: 4, size: 20 });
        if (type !== 'p') s.tag('sum', type === 'e' ? `$|PF_1|+|PF_2|=2a=${tn(2 * a)}$` : `$\\big||PF_1|-|PF_2|\\big|=2a=${tn(2 * a)}$`, { at: type === 'e' ? [0, -b] : [0, -b - .6], dir: -90, gap: 12, rings: 3, size: 18 });
      },
    });
    st.setView(-9, 9, -6, 6);
    const typeSeg = P.seg(ctrl, { label: '曲线', options: [['e', '椭圆'], ['h', '双曲线'], ['p', '抛物线']], value: type, onChange: (v) => { type = v; t = v === 'p' ? 3 : T0; hb = 1; hu = 0.6; abBox.hidden = v === 'p'; pBox.hidden = v !== 'p'; if (v === 'e' && b >= a) { b = a - .5; sb.set(b); } upd(); } });
    void typeSeg;
    const abBox = document.createElement('div'); abBox.className = 'stack'; abBox.hidden = type === 'p'; ctrl.append(abBox);
    P.slider(abBox, { label: 'a', min: 1, max: 7, step: 0.5, value: a, onInput: (v) => { a = v; if (type === 'e' && b >= a) { b = a - .5; sb.set(b); } upd(); } });
    const sb = P.slider(abBox, { label: 'b', min: 0.5, max: 6, step: 0.5, value: b, onInput: (v) => { b = type === 'e' ? Math.min(v, a - .5) : v; sb.set(b); upd(); } });
    const pBox = document.createElement('div'); pBox.className = 'stack'; pBox.hidden = type !== 'p'; ctrl.append(pBox);
    P.slider(pBox, { label: 'p（焦点到准线的距离）', min: 0.5, max: 8, step: 0.5, value: p, onInput: (v) => { p = v; upd(); } });
    const fm = P.formula(ctrl); const ro = P.readout(ctrl);
    P.check(ctrl, { label: '标出 a、b、c（p）', value: showAbc, onChange: (v) => { showAbc = v; upd(); } });
    P.check(ctrl, { label: '准线（离心率 e = |PF| / d）', value: showDir, onChange: (v) => { showDir = v; upd(); } });
    P.check(ctrl, { label: '双曲线的渐近线', value: showAsym, onChange: (v) => { showAsym = v; upd(); } });
    P.check(ctrl, { label: '过 P 的切线', value: showTan, onChange: (v) => { showTan = v; upd(); } });
    const walk = P.loop((dt) => { // P 沿曲线走：椭圆一圈圈地转，双曲线、抛物线在一段里来回
      if (type === 'e') t += .8 * dt;
      else if (type === 'h') { hu += way * .7 * dt; if (Math.abs(hu) > 1.4) { way = -way; hu = T.clamp(hu, -1.4, 1.4); } }
      else { t += way * 2.5 * dt; if (Math.abs(t) > 5) { way = -way; t = T.clamp(t, -5, 5); } }
      upd();
    });
    P.toggle(P.bar(ctrl), walk, 'P 沿曲线走');
    function upd() {
      const g = geo(); const [px, py] = g.P;
      if (type === 'e') {
        fm.set(eqTex());
        const d1 = Math.hypot(px - g.F1[0], py), d2 = Math.hypot(px - g.F2[0], py);
        ro.set([['c = √(a² − b²)', nf(g.c)], ['离心率 e = c/a', nf(g.e, 3)], ['|PF₁| + |PF₂|', P.add([d1, d2]).replace('+', ' + ').replace('=', ' = ').replace('\\approx', ' ≈')], ['2a', nf(2 * a)]]);
      } else if (type === 'h') {
        fm.set(eqTex());
        const d1 = Math.hypot(px - g.F1[0], py), d2 = Math.hypot(px - g.F2[0], py);
        ro.set([['c = √(a² + b²)', nf(g.c)], ['离心率 e = c/a', nf(g.e, 3)], ['||PF₁| − |PF₂||', nf(Math.abs(d1 - d2))], ['2a', nf(2 * a)], ['渐近线', `y = ±${nf(b / a, 3)}x`]]);
      } else {
        fm.set(eqTex());
        ro.set([['焦点 F', `(${nf(p / 2)}, 0)`], ['|PF|', nf(Math.hypot(px - p / 2, py))], ['P 到准线距离', nf(px + p / 2)], ['离心率 e', '1']]);
      }
      st.draw();
    }
    upd();
    return () => { walk.stop(); st.destroy(); };
  },
});

/* ============ 8 正方体截面 ============ */
T.demo({
  id: 'cube', course: 'mh', title: '正方体的截面', kps: ['mh.pos', 'mh.perp', 'mh.solid'], formula: '\\text{截面} = \\text{平面} \\cap \\text{正方体}',
  desc: '用过三点的平面截正方体：拖动画面旋转，拖动红点沿棱移动，看截面是三角形、四边形、五边形还是六边形。',
  // 典型截面都选在默认视角下“正面朝人”的那一组（法向量与视线夹角小），一打开就看得清
  cases: [['hex', '正六边形', {}], ['tri', '正三角形', { at: [['AB', 1], ['A1B1', 0], ['B1C1', 1]] }], ['rect', '矩形（对角面）', { at: [['AB', 0], ['BC', 1], ['CC1', 1]] }], ['trap', '等腰梯形', { at: [['AB', 0], ['BC', 1], ['C1D1', .5]] }], ['penta', '五边形', { at: [['AB', .5], ['BC', .5], ['DD1', .75]] }]],
  mount(host, ctrl, init = {}) {
    const V = { A: [0, 0, 0], B: [2, 0, 0], C: [2, 2, 0], D: [0, 2, 0], A1: [0, 0, 2], B1: [2, 0, 2], C1: [2, 2, 2], D1: [0, 2, 2] };
    const EDGES = ['AB', 'BC', 'CD', 'DA', 'A1B1', 'B1C1', 'C1D1', 'D1A1', 'AA1', 'BB1', 'CC1', 'DD1'];
    const ends = (e) => { const m = e.match(/^([A-D]1?)([A-D]1?)$/); return [m[1], m[2]]; };
    const FACES = [[['A', 'B', 'C', 'D'], [0, 0, -1]], [['A1', 'B1', 'C1', 'D1'], [0, 0, 1]], [['A', 'B', 'B1', 'A1'], [0, -1, 0]], [['C', 'D', 'D1', 'C1'], [0, 1, 0]], [['B', 'C', 'C1', 'B1'], [1, 0, 0]], [['A', 'D', 'D1', 'A1'], [-1, 0, 0]]];
    const pts3 = (init.at || [['AB', .5], ['BC', .5], ['CC1', .5]]).map(([e, l]) => ({ e, l }));
    let { yaw = -0.62, pitch = 0.42 } = init;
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
      onGrab: () => spin.stop(),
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
          c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); s.markLine(a[0], a[1], b[0], b[1], seen ? 3 : 2);
        }
        c.setLineDash([]); c.globalAlpha = 1;
        const sec = section();
        if (sec && sec.poly.length >= 3) {
          const pp = sec.poly.map(prj);
          c.beginPath(); pp.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
          c.fillStyle = K.red; c.globalAlpha = .18; c.fill(); c.globalAlpha = 1; c.strokeStyle = K.red; c.lineWidth = 2.4; c.stroke();
          pp.forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fillStyle = K.red; c.fill(); });
          s.markPath([...pp, pp[0]]);
          s.tag('sec', `截面：${classify(sec.poly)}`, { area: pp.map((q) => [q[0], q[1]]), ppx: [...pp, pp[0]], color: K.red, size: 20 });
        } else s.tag('sec', '三点共线，确定不了平面', { px: [s.w / 2, s.h - 26], center: true, color: K.red, size: 18 });
        const mid = prj([1, 1, 1]);
        Object.entries(V).forEach(([n, p]) => { const [x, y] = prj(p), nm = `$${n.replace('1', '_1')}$`; s.tag('v' + n, nm, { px: [x, y], dir: Math.atan2(mid[1] - y, x - mid[0]) / D2R, gap: 6, size: 18, keep: nm }); });
        pts3.forEach((q, i) => { const [x, y] = prj(pos(q)); c.beginPath(); c.arc(x, y, 13, 0, 7); c.fillStyle = K.red; c.globalAlpha = .15; c.fill(); c.globalAlpha = 1; c.beginPath(); c.arc(x, y, 6.5, 0, 7); c.fill(); s.mark(x - 7, y - 7, x + 7, y + 7, 10); });
        pts3.forEach((q, i) => { // 点在棱上的位置
          const [x, y] = prj(pos(q)), [u, v] = ends(q.e).map((z) => z.replace('1', '_1')), n = 'PQR'[i];
          const at = q.l < 1e-6 ? `（即 $${u}$）` : q.l > 1 - 1e-6 ? `（即 $${v}$）` : Math.abs(q.l - .5) < 1e-6 ? `（$${u}${v}$ 中点）` : `（$${u}${n}=${tn(q.l)}\\,${u}${v}$）`;
          s.tag(n, `$${n}$${at}`, { px: [x, y], dir: Math.atan2(mid[1] - y, x - mid[0]) / D2R, gap: 10, rings: 4, color: K.red, size: 15, keep: `$${n}$` });
        });
      },
      hit: (px, py, r) => { if (!prj) return null; for (let i = 0; i < 3; i++) { const [x, y] = prj(pos(pts3[i])); if (Math.hypot(x - px, y - py) < r) return { i }; } return { rot: true, x: px, y: py, yaw, pitch }; },
      move: (h, wx, wy, p) => {
        if (h.rot) { yaw = h.yaw + (p.x - h.x) * .01; pitch = T.clamp(h.pitch + (p.y - h.y) * .01, -1.2, 1.4); st.draw(); return; }
        const q = pts3[h.i]; const [u, v] = ends(q.e); const a = prj(V[u]), b = prj(V[v]);
        const dx = b[0] - a[0], dy = b[1] - a[1]; const L = dx * dx + dy * dy || 1;
        q.l = Math.round(T.clamp(((p.x - a[0]) * dx + (p.y - a[1]) * dy) / L, 0, 1) * 20) / 20; sl[h.i].set(q.l); upd();
      },
    });
    const spin = P.loop((dt) => { yaw += .6 * dt; st.draw(); });
    P.toggle(P.bar(ctrl), spin, '转一转');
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
    return () => { spin.stop(); st.destroy(); };
  },
});
})();
