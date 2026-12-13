/* 数理家教台 · 核心工具：DOM、日期、图标、公式排版、路由、弹窗 */
(() => {
'use strict';
const T = window.T = {};

/* ---------- DOM 与通用 ---------- */
T.$ = (s, r = document) => r.querySelector(s);
T.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
T.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
T.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
T.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
T.debounce = (fn, ms) => { let t; const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; d.flush = (...a) => { clearTimeout(t); fn(...a); }; return d; };
T.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
T.isTouch = matchMedia('(pointer: coarse)').matches;

/* ---------- 日期（一律按本地时间） ---------- */
const pad = (n) => String(n).padStart(2, '0');
T.ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
T.today = () => T.ymd(new Date());
T.parseYmd = (s) => { const [y, m, d] = String(s || '').split('-').map(Number); return y ? new Date(y, (m || 1) - 1, d || 1) : null; };
T.WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
T.fmtDay = (s) => { const d = T.parseYmd(s); return d ? `${d.getMonth() + 1}月${d.getDate()}日 ${T.WEEK[d.getDay()]}` : '未定日期'; };
T.relDay = (s) => {
  const d = T.parseYmd(s); if (!d) return '未定日期';
  const t = T.parseYmd(T.today()); const diff = Math.round((d - t) / 864e5);
  if (diff === 0) return '今天'; if (diff === 1) return '明天'; if (diff === 2) return '后天'; if (diff === -1) return '昨天';
  return `${d.getMonth() + 1}/${d.getDate()} ${T.WEEK[d.getDay()]}`;
};
T.fmtTs = (ms) => { if (!ms) return ''; const d = new Date(ms); return `${T.ymd(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
T.ago = (ms) => {
  if (!ms) return '从未'; const s = (Date.now() - ms) / 1000;
  if (s < 60) return '刚刚'; if (s < 3600) return `${Math.floor(s / 60)} 分钟前`; if (s < 86400) return `${Math.floor(s / 3600)} 小时前`;
  return T.fmtTs(ms);
};
T.mmss = (sec) => { sec = Math.max(0, Math.floor(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60; return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`; };

/* ---------- 图标（细线） ---------- */
const I = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.6-3.6 3-5.5 6-5.5s5.4 1.9 6 5.5"/><path d="M16 4.8a3 3 0 010 6"/><path d="M18 14.6c1.8.7 2.8 2.4 3 5.4"/>',
  book: '<path d="M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5A1.5 1.5 0 014 18.5z"/><path d="M20 5.5c0-.8-.7-1.5-1.5-1.5H13v16h5.5c.8 0 1.5-.7 1.5-1.5z"/>',
  stack: '<path d="M12 3l9 4.5-9 4.5-9-4.5z"/><path d="M3 12l9 4.5 9-4.5"/><path d="M3 16.5L12 21l9-4.5"/>',
  play: '<path d="M4 19c4-12 8-12 16-14"/><circle cx="7.5" cy="12.5" r="1.4" fill="currentColor"/><path d="M14 5h6v6"/>',
  pen: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19z"/><path d="M14.5 6.5l3 3"/>',
  sync: '<path d="M20 11a8 8 0 00-14.3-4.9L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0014.3 4.9L20 16"/><path d="M20 20v-4h-4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  tri: '<path d="M12 5l8 14H4z"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  up: '<path d="M5 15l7-7 7 7"/>',
  down: '<path d="M5 9l7 7 7-7"/>',
  back: '<path d="M10 5l-7 7 7 7"/><path d="M3 12h18"/>',
  eraser: '<path d="M8.5 20H20"/><path d="M4.6 14.6l8.5-8.5a2 2 0 012.8 0l3.5 3.5a2 2 0 010 2.8L13 18.8a4 4 0 01-5.6 0l-2.8-2.8a1 1 0 010-1.4z"/><path d="M9 10l5 5"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 010 11H11"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 000 11H13"/>',
  trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
  line: '<path d="M5 19L19 5"/><circle cx="5" cy="19" r="1.6" fill="currentColor"/><circle cx="19" cy="5" r="1.6" fill="currentColor"/>',
  marker: '<path d="M9 15l-4 4h6l1.5-1.5"/><path d="M8.5 13.5l7-9 4 4-9 7z"/>',
  eye: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18"/><path d="M10.6 5.6c.5-.1.9-.1 1.4-.1 6.4 0 10 6.5 10 6.5a17 17 0 01-3 3.8"/><path d="M6.6 6.6C3.9 8.3 2 12 2 12s3.6 6.5 10 6.5c1.6 0 3-.4 4.3-1"/><path d="M9.9 10a3 3 0 004.2 4.2"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0014.5 4h-9A1.5 1.5 0 004 5.5v9A1.5 1.5 0 005.5 16H8"/>',
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 00-4-4L4 16z"/>',
  image: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.7"/><path d="M20 16l-5-5-8.5 8"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.3-4.3"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2" fill="currentColor"/><circle cx="15" cy="15" r="1.2" fill="currentColor"/><circle cx="15" cy="9" r="1.2" fill="currentColor"/><circle cx="9" cy="15" r="1.2" fill="currentColor"/>',
  sliders: '<path d="M5 4v16M12 4v16M19 4v16"/><circle cx="5" cy="14" r="2" fill="var(--bg)"/><circle cx="12" cy="8" r="2" fill="var(--bg)"/><circle cx="19" cy="16" r="2" fill="var(--bg)"/>',
  grid: '<path d="M4 4h16v16H4zM4 10h16M4 16h16M10 4v16M16 4v16"/>',
  file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M9 13h6M9 17h6"/>',
  download: '<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M4 20h16"/>',
  upload: '<path d="M12 16V5"/><path d="M7 10l5-5 5 5"/><path d="M4 20h16"/>',
  hand: '<path d="M8 13V6a1.5 1.5 0 013 0v5"/><path d="M11 11V4.5a1.5 1.5 0 013 0V11"/><path d="M14 11V6a1.5 1.5 0 013 0v7c0 4-2.5 7-6 7-2.6 0-4.2-1.4-5.6-3.6L3.9 13.8a1.5 1.5 0 012.5-1.6L8 14"/>',
  mouse: '<rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 7v3"/>',
  fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  timer: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 1.5M9.5 2.5h5"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>',
};
T.icon = (name, size = 20) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[name] || ''}</svg>`;

/* ---------- 公式排版：$..$ / $$..$$ / \(..\) / \[..\] ---------- */
const MATH_RE = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$((?:\\\$|[^$\n])+?)\$/g;
const katexOpt = (display) => ({ displayMode: display, throwOnError: false, strict: 'ignore', output: 'html', trust: false });
T.math = (src, display = false) => {
  if (!window.katex) return `<code>${T.esc(src)}</code>`;
  try { return katex.renderToString(src, katexOpt(display)); } catch { return `<code>${T.esc(src)}</code>`; }
};
const fmt = (s) => T.esc(s).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
T.texInline = (src) => {
  src = String(src ?? '');
  let out = '', last = 0;
  for (const m of src.matchAll(MATH_RE)) {
    out += fmt(src.slice(last, m.index));
    out += (m[1] || m[2]) ? T.math(m[1] || m[2], true) : T.math(m[3] || m[4], false);
    last = m.index + m[0].length;
  }
  return out + fmt(src.slice(last));
};
T.tex = (src) => {
  const pars = String(src ?? '').replace(/\r/g, '').split(/\n\s*\n/);
  return `<div class="tex">${pars.map((p) => {
    const lines = p.split('\n');
    if (lines.length && lines.every((l) => /^\s*[-•·]\s+/.test(l))) return `<ul>${lines.map((l) => `<li>${T.texInline(l.replace(/^\s*[-•·]\s+/, ''))}</li>`).join('')}</ul>`;
    return `<p class="tex-p">${T.texInline(p)}</p>`;
  }).join('')}</div>`;
};
T.plain = (src) => String(src ?? '').replace(/\$\$?|\\[()[\]]/g, '').replace(/\\(text|mathrm)\{([^}]*)\}/g, '$2').replace(/\\(frac)\{([^}]*)\}\{([^}]*)\}/g, '($2)/($3)').replace(/\\cdot/g, '·').replace(/\\times/g, '×').replace(/\\(left|right)/g, '').replace(/\\/g, '');

/* ---------- 题目渲染 ---------- */
const optCols = (opts) => {
  const len = Math.max(...opts.map((s) => T.plain(s).length));
  return len <= 9 ? 'c4' : len <= 22 ? 'c2' : '';
};
T.qHTML = (q, o = {}) => {
  const opts = (q.options || []).filter((s) => s && String(s).trim());
  let h = `<div class="q ${o.cls || ''}"><div class="q-stem">`;
  if (o.no) h += `<span class="q-no">${T.esc(o.no)}</span>`;
  h += q.stem ? T.texInline(q.stem) : (q.img ? '' : '<span class="faint">（空题干）</span>');
  h += '</div>';
  if (q.img) h += `<img class="q-img" data-img="${T.esc(q.img)}" alt="题目原图">`;
  if (opts.length) h += `<div class="q-opts ${optCols(opts)}">${opts.map((s, i) => `<div>${'ABCDEFGH'[i]}. ${T.texInline(s)}</div>`).join('')}</div>`;
  if (o.ans) {
    if (q.answer) h += `<div class="q-ans"><b>答案</b>　${T.texInline(q.answer)}</div>`;
    if (q.solution) h += `<div class="q-ans"><b>解析</b>${T.tex(q.solution)}</div>`;
    if (!q.answer && !q.solution) h += '<div class="q-ans"><b>答案</b>　还没录入，可以在题库里补上</div>';
  }
  if (o.meta) h += `<div class="q-meta">${T.qMeta(q)}</div>`;
  return h + '</div>';
};
T.srcLabel = (q) => {
  const s = q.source || {};
  const parts = [s.year, s.region, s.school, s.exam].filter(Boolean).join(' ');
  return parts ? parts + (s.no ? ` 第${s.no}题` : '') : '';
};
T.qMeta = (q) => {
  const k = T.KB && T.KB.course(q.course);
  const out = [];
  if (k) out.push(`<span class="chip ${k.subj === '数学' ? 'm' : 'p'}">${T.esc(k.name)}</span>`);
  if (q.grade) out.push(`<span class="chip">${T.esc(q.grade)}</span>`);
  if (q.type) out.push(`<span class="chip">${T.esc(q.type)}</span>`);
  if (q.diff) out.push(`<span class="chip">难度 ${'●'.repeat(q.diff)}${'○'.repeat(5 - q.diff)}</span>`);
  (q.kps || []).slice(0, 3).forEach((id) => { const n = T.KB && T.KB.kpName(id); if (n) out.push(`<span class="chip">${T.esc(n)}</span>`); });
  const src = T.srcLabel(q);
  if (src) out.push(`<span class="chip red">${T.esc(src)}</span>`);
  if (q.origin === 'AI') out.push('<span class="chip amber">AI 出题</span>');
  if (q.img && !q.stem) out.push('<span class="chip amber">待转文字</span>');
  return out.join('');
};
T.hydrateImgs = (root) => {
  for (const img of T.$$('img[data-img]', root)) {
    const id = img.dataset.img; img.removeAttribute('data-img');
    T.store.imgURL(id).then((u) => { if (u) img.src = u; else { img.alt = '这张图还没同步到本机（联网后点同步）'; img.classList.add('missing'); } });
  }
};

/* ---------- 弹窗与提示 ---------- */
T.toast = (msg, ms = 2200) => {
  const t = T.$('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(T._tt); T._tt = setTimeout(() => t.classList.remove('on'), ms);
};
T.modal = ({ title, body, wide, foot = [], onClose }) => {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><div class="modal-head"><h2></h2><button type="button" class="icon-btn" data-x aria-label="关闭">${T.icon('x')}</button></div><div class="modal-body"></div><div class="modal-foot"></div></div>`;
  bg.querySelector('h2').textContent = title || '';
  const bodyEl = bg.querySelector('.modal-body');
  if (typeof body === 'string') bodyEl.innerHTML = body; else if (body) bodyEl.append(body);
  const footEl = bg.querySelector('.modal-foot');
  let closed = false;
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const close = () => { if (closed) return; closed = true; bg.remove(); document.removeEventListener('keydown', onKey); onClose && onClose(); };
  const m = { el: bg, body: bodyEl, foot: footEl, close };
  foot.forEach((b) => {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn ' + (b.cls || ''); btn.innerHTML = b.label;
    btn.onclick = async () => {
      btn.disabled = true;
      try { const r = b.onClick ? await b.onClick(m) : undefined; if (r !== false && b.close !== false) close(); }
      finally { btn.disabled = false; }
    };
    footEl.append(btn);
  });
  if (!foot.length) footEl.remove();
  let downBg = false;
  bg.addEventListener('pointerdown', (e) => { downBg = e.target === bg; });
  bg.addEventListener('click', (e) => { if (e.target === bg && downBg) close(); });
  bg.querySelector('[data-x]').onclick = close;
  document.addEventListener('keydown', onKey);
  T.$('#modal-root').append(bg);
  return m;
};
T.confirm = (text, { ok = '确定', danger = false, title = '请确认' } = {}) => new Promise((res) => {
  let v = false;
  T.modal({ title, body: `<p>${T.esc(text)}</p>`, onClose: () => res(v),
    foot: [{ label: '取消' }, { label: ok, cls: danger ? 'red pri' : 'pri', onClick: () => { v = true; } }] });
});
T.copy = async (text) => {
  try { await navigator.clipboard.writeText(text); T.toast('已复制'); return true; } catch { /* 退回旧办法 */ }
  const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.append(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove(); T.toast(ok ? '已复制' : '复制失败，请手动选择文字'); return ok;
};
T.download = (filename, data, type = 'application/json') => {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
};
T.pickFiles = (accept, multiple = false) => new Promise((res) => {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept; inp.multiple = multiple;
  inp.style.display = 'none'; document.body.append(inp);
  inp.onchange = () => { res(Array.from(inp.files || [])); inp.remove(); };
  inp.click();
});

/* ---------- 路由 ---------- */
T.views = {};
T.NAV = [['home', '今天', 'home'], ['students', '学生', 'users'], ['lessons', '备课', 'book'], ['bank', '题库', 'stack'], ['demos', '演示', 'play'], ['board', '白板', 'pen']];
const NAV_OWNER = { s: 'students', l: 'lessons', class: 'lessons', import: 'bank', d: 'demos' };
let cleanup = null;
T.parseHash = () => {
  const h = decodeURIComponent(location.hash.slice(1)) || 'home';
  const i = h.indexOf('-');
  return i > 0 ? { name: h.slice(0, i), param: h.slice(i + 1) } : { name: h, param: '' };
};
T.go = (hash) => { if (location.hash === '#' + hash) T.render(); else location.hash = hash; };
T.render = () => {
  const r = T.parseHash();
  const v = T.views[r.name] || T.views.home;
  if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
  T.prevRoute = T.route || null; T.route = r;
  document.body.classList.toggle('fs', !!v.fs);
  const owner = NAV_OWNER[r.name] || r.name;
  T.$$('#nav a, #tabs a').forEach((a) => a.classList.toggle('on', a.dataset.v === owner));
  /* 每次换一个新的 #view：上一页挂在它上面的事件监听不会带到下一页 */
  const old = T.$('#view'), el = old.cloneNode(false);
  old.replaceWith(el);
  if (!v.fs) window.scrollTo(0, 0);
  try { cleanup = v.render(el, r.param) || null; }
  catch (e) { console.error(e); el.innerHTML = `<div class="empty"><h3>这一页出错了</h3><p>${T.esc(e.message)}</p></div>`; }
  document.title = (v.title ? v.title + ' · ' : '') + '数理家教台';
};
/* 视图在数据变化时自刷新（编辑中的输入框不受影响：编辑视图自己决定要不要刷新） */
T.refreshIfIdle = (fn) => {
  const a = document.activeElement;
  if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && T.$('#view').contains(a)) return false;
  fn(); return true;
};
})();
