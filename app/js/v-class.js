/* 数理家教台 · 上课模式
   一页一屏：封面 → 各环节（讲解页 / 一题一页 / 演示）→ 下课页。
   Apple Pencil 直接在页面上写，笔迹按页存在本机；题目标 ✓ △ ✗，自动进学生的错题本。完全离线可用。 */
(() => {
'use strict';
const S = T.store;
const MARKS = [['r', '✓', '对'], ['h', '△', '半对'], ['w', '✗', '错']];
const MCOL = { r: 'var(--teal)', h: 'var(--amber)', w: 'var(--red)' };
const markSym = (k) => { const m = MARKS.find((x) => x[0] === k); return m ? `<b style="color:${MCOL[k]}">${m[1]}</b>` : ''; };
const buildPages = (L) => {
  const pages = [{ key: 'cover', kind: 'cover' }];
  for (const b of L.blocks || []) {
    const qids = b.qids || [], hasBody = !!(b.body && b.body.trim()), hit = b.type === 'demo' && b.demo && T.findDemo(T.demoRef(b), L.course);
    if (hit) { // first：备课时选的情形；它的笔迹存在页的 key 下，换成别的情形另存一份
      if (hasBody) pages.push({ key: 'b:' + b.id, kind: 'text', b });
      pages.push({ key: 'd:' + b.id, kind: 'demo', b, hit, ref: T.demoRef(b) + '@' + (L.course || ''), first: hit.cs && hit.cs.id });
    } else if (hasBody || !qids.length) pages.push({ key: 'b:' + b.id, kind: 'text', b });
    qids.forEach((qid, i) => pages.push({ key: `q:${b.id}:${qid}`, kind: 'q', b, qid, i, n: qids.length }));
  }
  pages.push({ key: 'end', kind: 'end' });
  return pages;
};
const pageLabel = (p) => {
  if (p.kind === 'cover') return '封面';
  if (p.kind === 'end') return '下课 · 课后记录';
  const t = p.b.title || T.btName(p.b.type);
  if (p.kind === 'demo') return `演示 · ${p.hit.title}${p.hit.cases.length > 1 && p.hit.cs ? ' · ' + p.hit.cs.name : ''}`;
  if (p.kind === 'q') return `${t} · 第 ${p.i + 1}/${p.n} 题`;
  return `${T.btName(p.b.type)} · ${t}`;
};

T.views.class = {
  title: '上课', fs: true,
  render(el, id) {
    let L = S.get('lessons', id);
    if (!L) { el.innerHTML = '<div class="empty" style="margin:60px auto;max-width:520px"><h3>找不到这节课</h3><p>可能已被删除，或还没同步到这台设备。</p><div class="row"><a class="btn" href="#lessons">回到备课</a></div></div>'; return null; }
    const fsOK = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
    el.innerHTML = `
      <div class="cls">
        <div class="cls-bar">
          <a class="icon-btn" href="#l-${T.esc(id)}" aria-label="退出上课，回到备课" title="退出上课">${T.icon('back')}</a>
          <span class="title" data-title></span>
          <button class="timer" type="button" data-timer>00:00</button>
          <span class="spacer"></span>
          <div data-inkbar></div>
          <button class="btn sm" type="button" data-ans hidden></button>
          <button class="btn sm" type="button" data-ctrl hidden></button>
          <button class="icon-btn" type="button" data-demo aria-label="临时打开一个演示" title="临时打开一个演示">${T.icon('play')}</button>
          <button class="icon-btn" type="button" data-list aria-label="目录" title="目录">${T.icon('list')}</button>
          ${fsOK ? `<button class="icon-btn" type="button" data-fs aria-label="全屏" title="全屏">${T.icon('fit')}</button>` : ''}
        </div>
        <div class="cls-wrap"></div>
        <div class="cls-foot">
          <button class="btn" type="button" data-prev>${T.icon('left', 18)} 上一页</button>
          <div class="marks" data-marks hidden>${MARKS.map(([k, s, n]) => `<button type="button" class="${k}" data-mark="${k}" title="${n}（键盘 ${MARKS.findIndex((m) => m[0] === k) + 1}）">${s} ${n}</button>`).join('')}</div>
          <div class="dots" data-dots></div>
          <span class="small muted num" data-count></span>
          <button class="btn pri" type="button" data-next>下一页 ${T.icon('right', 18)}</button>
        </div>
      </div>`;
    const wrap = T.$('.cls-wrap', el);
    const ink = new T.Ink(wrap, {});
    const bar = T.inkBar(ink); T.$('[data-inkbar]', el).append(bar);

    let pages = buildPages(L), cur = -1, pageEl = null, demo = null, ctrlHidden = false, ready = false, dead = false, endDraft = null, toDemo = false;
    const shown = new Set(), sess = {};
    const live = new Map(); // 演示页翻走时不拆：停住动画留着，翻回来还是刚才调好的样子
    let inkMem = {}, tm = { start: null, acc: 0, running: false };
    const keyFor = (p, c) => (p.kind === 'demo' && c && c !== p.first ? p.key + '~' + c : p.key); // 笔迹存在哪个 key 下：演示页每种情形一份
    const curKey = () => { const p = pages[cur]; return p ? keyFor(p, p.kind === 'demo' && demo && demo.hit && demo.hit.cs && demo.hit.cs.id) : ''; };
    const hasInk = (p) => Object.keys(inkMem).some((k) => k === p.key || k.startsWith(p.key + '~'));

    /* ---------- 计时 ---------- */
    const elapsed = () => tm.acc + (tm.running && tm.start ? Date.now() - tm.start : 0);
    const saveState = T.debounce(() => { if (ready) S.kvSet('cls:' + id, { ...tm, page: pages[cur] ? pages[cur].key : null }); }, 400);
    const tick = () => {
      const b = T.$('[data-timer]', el); if (!b) return;
      const sec = elapsed() / 1000, plan = (+L.minutes || 0) * 60;
      b.textContent = T.mmss(sec);
      b.classList.toggle('over', plan > 0 && sec > plan);
      b.classList.toggle('paused', !tm.running);
      b.title = `${tm.running ? '点一下暂停计时' : '计时已暂停，点一下继续'}；计划 ${+L.minutes || 0} 分钟`;
    };
    const toggleTimer = () => {
      if (tm.running) { tm.acc = elapsed(); tm.running = false; tm.start = null; T.toast('计时暂停'); }
      else { tm.start = Date.now(); tm.running = true; T.toast('继续计时'); }
      tick(); saveState();
    };
    const iv = setInterval(tick, 1000);

    /* ---------- 笔迹：每页一份，存本机 ---------- */
    const saveInk = T.debounce(() => { if (ready) S.kvSet('ink:' + id, inkMem); }, 800);
    const keepInk = (key) => { if (ink.strokes.length) inkMem[key] = { strokes: ink.strokes }; else delete inkMem[key]; };
    ink.on(() => { const p = pages[cur]; if (p && pageEl && ready) { keepInk(curKey()); saveInk(); } });
    const loadInk = (k) => ink.load(sess[k] || (inkMem[k] ? { strokes: inkMem[k].strokes } : null));
    const caseInk = (key, from, to) => { // 演示页里换了情形：先收好原来那份笔迹，再拿出新情形的
      const p = pages[cur]; if (!p || p.key !== key) return;
      const k0 = keyFor(p, from); sess[k0] = ink.dump(); keepInk(k0); saveInk(); loadInk(keyFor(p, to)); chrome();
    };

    /* ---------- 页面内容 ---------- */
    const kicker = (b, extra = '') => `<div class="kicker"><span class="btype ${b.type}">${T.btName(b.type)}</span>${extra}</div>`;
    const coverHTML = () => {
      const stu = S.get('students', L.studentId);
      return `<div class="kicker">${[T.courseName(L.course), stu && stu.name, L.date && T.fmtDay(L.date)].filter(Boolean).map(T.esc).join(' · ')}</div>
        <h1 class="cover-title">${T.esc(L.topic || '今天的课')}</h1>
        ${L.goal ? `<div class="body goal">${T.texInline(L.goal)}</div>` : ''}
        ${(L.blocks || []).length ? `<ol class="outline">${L.blocks.map((b) => `<li><span class="btype ${b.type}">${T.btName(b.type)}</span><span>${T.esc(b.title || T.btName(b.type))}</span><span class="faint num">${+b.minutes || 0} 分钟</span></li>`).join('')}</ol>` : ''}`;
    };
    const hwDefault = () => (L.blocks || []).filter((b) => b.type === 'homework').map((b) => [(b.body || '').trim(), (b.qids || []).length ? `（作业题 ${b.qids.length} 道）` : ''].filter(Boolean).join(' ')).filter(Boolean).join('\n');
    const endHTML = () => {
      const d = endDraft || L, res = L.results || {}, qids = S.lessonQids(L), stu = S.get('students', L.studentId);
      const cnt = { r: 0, h: 0, w: 0 }; qids.forEach((q) => { if (res[q] in cnt) cnt[res[q]]++; });
      const un = qids.filter((q) => !res[q]).length, redo = qids.filter((q) => res[q] === 'w' || res[q] === 'h');
      const mins = Math.round(elapsed() / 60000);
      const am = d.actualMin || (mins >= 10 && mins <= 300 ? mins : (+L.minutes || 120));
      const hw = endDraft ? endDraft.homework : (L.homework || hwDefault());
      return `<div class="kicker">${L.status === 'done' ? `已于 ${T.esc(T.fmtTs(L.endedAt) || '之前')} 下课` : '下课前花一分钟记一下，下次备课会用到'}</div>
        <h1>${L.status === 'done' ? '课后记录' : '这节课就到这里'}</h1>
        <div class="cols"><div class="stack">
          ${qids.length ? `<div class="stats">${MARKS.map(([k, s, n]) => `<div class="stat"><b style="color:${MCOL[k]}">${cnt[k]}</b><span>${s} ${n}</span></div>`).join('')}${un ? `<div class="stat"><b>${un}</b><span>没标</span></div>` : ''}</div>` : '<p class="muted">这节课没有题目。</p>'}
          ${redo.length ? `<div><div class="sec-title"><h2>要再练的题</h2><span class="small muted">已自动进${stu ? T.esc(stu.name) + '的' : ''}错题本</span></div><div class="stack">${redo.map((qid) => { const q = S.get('questions', qid); return q ? `<div class="qcard"><div class="row">${markSym(res[qid])}<span class="small muted">${T.esc(T.srcLabel(q))}</span></div><div class="clip">${T.qHTML(q)}</div></div>` : ''; }).join('')}</div></div>` : ''}
        </div><div class="card form">
          <label class="f"><span>课后记录</span><textarea data-f="summary" placeholder="掌握得好的、还不熟的、上课状态、下次要跟进的……">${T.esc(d.summary || '')}</textarea></label>
          <label class="f"><span>作业</span><textarea data-f="homework" style="min-height:80px">${T.esc(hw || '')}</textarea></label>
          <label class="f"><span>实际时长（分钟）</span><input type="number" min="0" step="5" inputmode="numeric" data-f="actualMin" value="${am}"></label>
          <div class="row"><button class="btn pri" type="button" data-finish>${T.icon('check', 18)} ${L.status === 'done' ? '保存记录' : '结束上课'}</button>${stu ? `<a class="btn" href="#lessons-new:${stu.id}">排下一节课</a>` : ''}</div>
        </div></div>`;
    };
    const pageHTML = (p) => {
      if (p.kind === 'cover') return coverHTML();
      if (p.kind === 'end') return endHTML();
      const b = p.b;
      if (p.kind === 'text') return `${kicker(b, b.minutes ? `<span>${+b.minutes} 分钟</span>` : '')}<h1>${T.esc(b.title || T.btName(b.type))}</h1>${b.body && b.body.trim() ? `<div class="body">${T.tex(b.body)}</div>` : ''}`;
      const q = S.get('questions', p.qid), src = q ? T.srcLabel(q) : '';
      return `${kicker(b, `<span>${T.esc(b.title || '')}${p.n > 1 ? ` · 第 ${p.i + 1} / ${p.n} 题` : ''}</span>${src ? `<span class="chip red">${T.esc(src)}</span>` : ''}`)}
        ${q ? T.qHTML(q, { no: `${p.i + 1}.`, ans: true }) : '<p class="muted">这道题不在本机，可能还没同步过来。</p>'}`;
    };
    const makePage = (p) => {
      const d = document.createElement('div');
      d.className = 'cls-page' + ({ demo: ' demo-page', q: ' qpage', end: ' endp', cover: ' cover' }[p.kind] || '') + (shown.has(p.key) ? ' show-ans' : '');
      if (p.kind !== 'demo') d.innerHTML = pageHTML(p);
      return d;
    };

    /* ---------- 顶栏、底栏 ---------- */
    const chrome = () => {
      const p = pages[cur]; if (!p) return;
      const isQ = p.kind === 'q', res = L.results || {};
      T.$('[data-title]', el).textContent = p.kind === 'cover' || p.kind === 'end' ? (L.topic || '上课') : (p.b.title || T.btName(p.b.type));
      const ab = T.$('[data-ans]', el); ab.hidden = !isQ;
      ab.innerHTML = `${T.icon(shown.has(p.key) ? 'eyeoff' : 'eye', 18)} ${shown.has(p.key) ? '收起答案' : '答案'}`;
      const cb = T.$('[data-ctrl]', el); cb.hidden = p.kind !== 'demo';
      cb.innerHTML = `${T.icon('sliders', 18)} ${ctrlHidden ? '显示控件' : '收起控件'}`;
      const mk = T.$('[data-marks]', el); mk.hidden = !isQ;
      if (isQ) T.$$('button', mk).forEach((b) => b.classList.toggle('on', res[p.qid] === b.dataset.mark));
      T.$('[data-dots]', el).innerHTML = pages.map((x, i) => `<button type="button" data-page="${i}" class="${i === cur ? 'on' : ''} ${x.kind === 'q' && res[x.qid] ? res[x.qid] : ''}" title="${T.esc(pageLabel(x))}" aria-label="${T.esc(pageLabel(x))}"></button>`).join('');
      T.$('[data-count]', el).textContent = `${cur + 1} / ${pages.length}`;
      T.$('[data-prev]', el).disabled = cur <= 0;
      T.$('[data-next]', el).disabled = cur >= pages.length - 1;
    };

    /* ---------- 翻页 ---------- */
    const show = (i, { keepScroll = false } = {}) => {
      if (dead || !pages.length) return;
      i = T.clamp(i, 0, pages.length - 1);
      const prev = pages[cur], top = keepScroll && pageEl ? pageEl.scrollTop : 0;
      if (pageEl) {
        if (prev) { const k = curKey(); sess[k] = ink.dump(); keepInk(k); saveInk(); }
        if (demo) { demo.pause(); demo = null; }
        pageEl.remove(); pageEl = null;
      }
      cur = i; const p = pages[cur], rec = p.kind === 'demo' && live.get(p.key);
      pageEl = rec ? rec.el : makePage(p);
      wrap.insertBefore(pageEl, ink.cv);
      if (rec) { demo = rec.demo; demo.main.classList.toggle('ctrl-hidden', ctrlHidden); demo.resume(); }
      else if (p.kind === 'demo') { const key = p.key; demo = T.mountDemo(pageEl, T.demoRef(p.b), { course: L.course, ctrlHidden, onCase: (a, b) => caseInk(key, a, b) }); live.set(key, { demo, el: pageEl, ref: p.ref }); }
      else { T.hydrateImgs(pageEl); if (top) pageEl.scrollTop = top; }
      ink.setScrollEl(p.kind === 'demo' ? null : pageEl);
      loadInk(curKey());
      chrome(); saveState();
    };
    const rebuild = () => {
      const old = pages[cur], oldIdx = cur;
      if (old && pageEl) { const k = curKey(); sess[k] = ink.dump(); keepInk(k); }
      pages = buildPages(L);
      for (const [k, r] of live) { // 课改了：演示换了或删了的拆掉，没变的留着
        const p = pages.find((x) => x.key === k);
        if (!p || p.ref !== r.ref) { if (r.demo === demo) demo = null; r.demo.destroy(); live.delete(k); }
      }
      const i = old ? pages.findIndex((p) => p.key === old.key) : -1;
      cur = -1;
      show(i >= 0 ? i : Math.min(Math.max(oldIdx, 0), pages.length - 1), { keepScroll: i >= 0 });
    };

    /* ---------- 标记、答案 ---------- */
    const mark = (k) => {
      const p = pages[cur]; if (!p || p.kind !== 'q') return;
      const results = { ...(L.results || {}) };
      if (results[p.qid] === k) delete results[p.qid]; else results[p.qid] = k;
      L = { ...L, results }; chrome();
      S.put('lessons', { id, results });
    };
    const toggleAns = () => {
      const p = pages[cur]; if (!p || p.kind !== 'q' || !pageEl) return;
      if (shown.has(p.key)) shown.delete(p.key); else shown.add(p.key);
      pageEl.classList.toggle('show-ans', shown.has(p.key)); chrome();
      if (shown.has(p.key)) { const a = T.$('.q-ans', pageEl); if (a) a.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    };

    /* ---------- 下课页 ---------- */
    const readEnd = () => {
      const v = (n) => { const x = pageEl && T.$(`[data-f="${n}"]`, pageEl); return x ? x.value : ''; };
      return { summary: v('summary'), homework: v('homework'), actualMin: +v('actualMin') || 0 };
    };
    const saveEnd = T.debounce(() => { if (endDraft) S.put('lessons', { id, ...endDraft }); }, 700);
    const finish = async () => {
      const d = pages[cur] && pages[cur].kind === 'end' ? readEnd() : (endDraft || {});
      endDraft = d;
      const wasDone = L.status === 'done';
      if (tm.running) { tm.acc = elapsed(); tm.running = false; tm.start = null; }
      L = await S.put('lessons', { id, ...d, status: 'done', endedAt: L.endedAt || Date.now() });
      saveState.flush(); tick();
      if (wasDone) { T.toast('已保存'); return; }
      T.toast('下课了，记录已保存');
      T.go(L.studentId && S.get('students', L.studentId) ? 's-' + L.studentId : 'home');
    };

    /* ---------- 全屏、常亮 ---------- */
    const toggleFs = () => {
      const de = document.documentElement;
      if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else { const r = (de.requestFullscreen || de.webkitRequestFullscreen).call(de); if (r && r.catch) r.catch(() => T.toast('这台设备不支持全屏')); }
    };
    let wake = null;
    const lock = async () => { try { if ('wakeLock' in navigator && document.visibilityState === 'visible' && !dead) wake = await navigator.wakeLock.request('screen'); } catch { /* 不支持就算了 */ } };
    const onVis = () => { if (document.visibilityState === 'visible') lock(); else saveState.flush(); };
    document.addEventListener('visibilitychange', onVis); lock();

    /* ---------- 目录 ---------- */
    const openList = () => {
      const res = L.results || {};
      const m = T.modal({
        title: '目录',
        body: `<div>${pages.map((p, i) => `<div class="item click" data-i="${i}" style="${i === cur ? 'font-weight:650' : ''}"><span class="num faint" style="width:2em">${i + 1}</span><span class="grow">${T.esc(pageLabel(p))}</span>${p.kind === 'q' ? markSym(res[p.qid]) : ''}${hasInk(p) ? `<span class="faint" title="这一页有笔迹">${T.icon('pen', 16)}</span>` : ''}</div>`).join('')}</div>`,
        foot: [{ label: '计时归零', onClick: () => { tm = { start: Date.now(), acc: 0, running: true }; tick(); saveState(); T.toast('重新开始计时'); } }, { label: '关闭', cls: 'pri' }],
      });
      m.body.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) { m.close(); show(+b.dataset.i); } });
    };

    /* ---------- 事件 ---------- */
    el.addEventListener('click', (e) => {
      const t = e.target;
      if (t.closest('[data-prev]')) show(cur - 1);
      else if (t.closest('[data-next]')) show(cur + 1);
      else if (t.closest('[data-page]')) show(+t.closest('[data-page]').dataset.page);
      else if (t.closest('[data-mark]')) mark(t.closest('[data-mark]').dataset.mark);
      else if (t.closest('[data-ans]')) toggleAns();
      else if (t.closest('[data-timer]')) toggleTimer();
      else if (t.closest('[data-list]')) openList();
      else if (t.closest('[data-fs]')) toggleFs();
      else if (t.closest('[data-finish]')) finish();
      else if (t.closest('[data-ctrl]')) { ctrlHidden = !ctrlHidden; if (demo) demo.main.classList.toggle('ctrl-hidden', ctrlHidden); chrome(); }
      else if (t.closest('[data-demo]')) T.pickDemo({ course: L.course, title: '临时打开一个演示（看完点左上角返回这节课）', onPick: (r) => { toDemo = true; T.go('d-' + r); } });
    });
    el.addEventListener('input', (e) => { if (e.target.dataset.f && pages[cur] && pages[cur].kind === 'end') { endDraft = readEnd(); saveEnd(); } });
    // 手指左右滑翻页（演示页除外：那里手指要拖图形）
    let sw = null;
    wrap.addEventListener('pointerdown', (e) => {
      const p = pages[cur];
      sw = e.pointerType === 'touch' && p && p.kind !== 'demo' && !e.target.closest('input, textarea, select') ? { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId } : null;
    });
    wrap.addEventListener('pointerup', (e) => {
      if (!sw || e.pointerId !== sw.id) return;
      const dx = e.clientX - sw.x, dy = e.clientY - sw.y, dt = Date.now() - sw.t; sw = null;
      if (Math.abs(dx) > 80 && Math.abs(dx) > 2 * Math.abs(dy) && dt < 700) show(cur + (dx < 0 ? 1 : -1));
    });
    wrap.addEventListener('pointercancel', () => { sw = null; });
    const onKey = (e) => {
      if (T.$('#modal-root').children.length || e.metaKey || e.ctrlKey || e.altKey) return;
      const a = document.activeElement;
      if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
      if (e.key === ' ' && a && a.tagName === 'BUTTON') return; // 让按钮自己响应空格
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); show(cur + 1); }
      else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); show(cur - 1); }
      else if (e.key === 'a' || e.key === 'A') toggleAns();
      else if (['1', '2', '3'].includes(e.key)) mark(MARKS[+e.key - 1][0]);
    };
    document.addEventListener('keydown', onKey);

    /* 同步或别处改了这节课 */
    const off = S.on((info) => {
      if (!ready || dead || (info && info.type === 'wipe')) return;
      const nl = S.get('lessons', id); if (!nl) return;
      const changed = JSON.stringify(nl.blocks || []) !== JSON.stringify(L.blocks || []) || nl.topic !== L.topic;
      L = nl;
      const p = pages[cur];
      if (changed) rebuild();
      else if (p && p.kind === 'q' && info && (info.col === 'questions' ? info.id === p.qid : info.type === 'sync')) show(cur, { keepScroll: true });
      else chrome();
    });

    /* ---------- 开始：读本机存的笔迹与进度 ---------- */
    Promise.all([S.kvGet('ink:' + id), S.kvGet('cls:' + id)]).then(([im, st]) => {
      if (dead) return;
      inkMem = im || {};
      if (st) tm = { start: st.start || null, acc: st.acc || 0, running: !!st.running };
      if (tm.running && tm.start && Date.now() - tm.start > 6 * 3600e3) tm = { start: null, acc: 0, running: false }; // 隔了很久再开：重新计时
      if (L.status !== 'done' && !tm.running && !tm.acc) { tm.start = Date.now(); tm.running = true; }
      ready = true;
      let start = 0;
      if (L.status === 'done') start = pages.length - 1;
      else if (st && st.page) start = Math.max(0, pages.findIndex((p) => p.key === st.page));
      show(start); tick();
    });

    return () => {
      dead = true;
      clearInterval(iv);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVis);
      if (wake) { wake.release().catch(() => {}); wake = null; }
      if (endDraft) saveEnd.flush();
      if (ready) {
        const p = pages[cur]; if (p && pageEl) keepInk(curKey());
        saveInk.flush();
        if (L.status !== 'done' && !toDemo && elapsed() < 3 * 60e3) tm = { start: null, acc: 0, running: false }; // 只是打开看了看，不算上课；临时去看演示的不算
        saveState.flush();
      }
      for (const r of live.values()) r.demo.destroy();
      live.clear();
      bar.destroy(); ink.destroy(); off();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  },
};
})();
