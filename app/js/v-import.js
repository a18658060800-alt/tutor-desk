/* 数理家教台 · 导入试卷：拍照或截图 → 在图上框出每道题 → 存成图片题（待转文字）
   转文字、标知识点在电脑上交给 Claude Code；上课直接用图片也行。 */
(() => {
'use strict';
const S = T.store, KB = T.KB;
const IMP = { pages: [], cur: 0, zoom: 'w', sel: null }; // 离开再回来，框过的还在（直到关掉应用）
const opt = (list, v) => list.map((x) => `<option ${x === v ? 'selected' : ''}>${T.esc(x)}</option>`).join('');
const nextNo = () => { const ns = IMP.pages.flatMap((p) => p.boxes.map((b) => parseInt(b.no, 10))).filter((n) => n > 0); return ns.length ? Math.max(...ns) + 1 : 1; };
const total = () => IMP.pages.reduce((a, p) => a + p.boxes.length, 0);
const pageImg = async (p) => { if (!p.img) p.img = (await T.loadImg(p.blob)).img; return p.img; };

const addFiles = async (files) => {
  let bad = 0;
  for (const f of files) {
    if (!/^image\//.test(f.type)) { bad++; continue; }
    try {
      const blob = await T.toJpeg(f, { max: 2000, quality: 0.9 });
      const { img, url } = await T.loadImg(blob);
      IMP.pages.push({ id: T.uid(), blob, url, img, w: img.naturalWidth, h: img.naturalHeight, boxes: [] });
    } catch { bad++; }
  }
  if (bad) T.toast(`${bad} 个文件没导进来：只支持图片（PDF 请先截图）`, 3200);
};
const rotate = async (p) => {
  const img = await pageImg(p);
  const cv = document.createElement('canvas'); cv.width = img.naturalHeight; cv.height = img.naturalWidth;
  const c = cv.getContext('2d'); c.translate(cv.width, 0); c.rotate(Math.PI / 2); c.drawImage(img, 0, 0);
  const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.9));
  URL.revokeObjectURL(p.url);
  const l = await T.loadImg(blob);
  Object.assign(p, { blob, url: l.url, img: l.img, w: l.img.naturalWidth, h: l.img.naturalHeight });
  p.boxes.forEach((b) => { const { x, y, w, h } = b; Object.assign(b, { x: 1 - y - h, y: x, w: h, h: w }); }); // 顺时针 90°
};

T.views.import = {
  title: '导入试卷',
  render(el) {
    let meta = null, busy = false, drag = null;
    const ptrs = new Map();
    const P = () => IMP.pages[IMP.cur];
    const find = (id) => (P() ? P().boxes.find((b) => b.id === id) : null);
    const boxHTML = (b) => `<div class="imp-box ${b.id === IMP.sel ? 'sel' : ''} ${b.y < 0.04 ? 'top' : ''}" data-b="${b.id}" style="left:${b.x * 100}%;top:${b.y * 100}%;width:${b.w * 100}%;height:${b.h * 100}%"><span class="n">${T.esc(b.no)}</span><span class="h"></span></div>`;
    const place = (b) => {
      const d = T.$(`[data-b="${b.id}"]`, el); if (!d) return;
      Object.assign(d.style, { left: b.x * 100 + '%', top: b.y * 100 + '%', width: b.w * 100 + '%', height: b.h * 100 + '%' });
      d.classList.toggle('top', b.y < 0.04);
    };
    const readMeta = () => {
      const v = (n) => { const x = T.$(`[name="${n}"]`, el); return x ? x.value.trim() : ''; };
      return { course: v('course'), grade: v('grade'), year: v('year'), region: v('region'), exam: v('exam'), school: v('school') };
    };

    /* ---------- 画面 ---------- */
    const draw = () => {
      if (!meta) { el.innerHTML = '<p class="boot">正在准备…</p>'; return; }
      if (!IMP.pages.length) {
        el.innerHTML = `
          <div class="page-head"><div><div class="small muted"><a href="#bank">题库</a> ›</div><h1>导入试卷</h1><div class="sub">把福州、宁德、霞浦的试卷拍照或截图，框出每道题，存进题库。</div></div></div>
          <div class="cols"><div class="empty" style="padding:48px 24px">
            <h3>选择试卷图片</h3><p>可以一次选多张（每页一张）。iPad 上可以直接拍照，也可以从相册选。</p>
            <div class="row"><button class="btn pri" type="button" data-add>${T.icon('camera', 18)} 选择图片 / 拍照</button></div>
          </div><div class="card"><b>怎么拍更好用</b><ol class="small muted" style="margin:8px 0 0;padding-left:20px;line-height:1.8">
            <li>每页拍正、拍全，光线均匀，别有手指和阴影。</li>
            <li>PDF 试卷：先截图再导入；也可以在电脑上把 PDF 直接交给 Claude Code。</li>
            <li>框好题后，题目以图片形式保存，标着“待转文字”，上课已经能用。</li>
            <li>回到电脑，让 Claude Code 把图片转成文字、写答案解析、标知识点，同步回来。</li>
            <li>只导入你自己合法拿到的试卷。题库只存在本机和你的私有仓库里，不公开。</li>
          </ol></div></div>`;
        return;
      }
      el.innerHTML = `
        <div class="page-head"><div><div class="small muted"><a href="#bank">题库</a> ›</div><h1>导入试卷</h1><div class="sub">单指（或笔、鼠标）在图上拖出方框框住一道题；拖框可移动，拖右下角圆点改大小；双指滚动。</div></div>
          <div class="actions"><button class="btn" type="button" data-add>${T.icon('plus', 18)} 再加几页</button><button class="btn ghost" type="button" data-clear>全部放弃</button></div></div>
        <div class="imp-grid">
          <div class="stack">
            <div class="thumbs" data-thumbs></div>
            <div class="row">
              <div class="seg" data-zoom>${[['h', '整页'], ['w', '适合宽度'], ['z', '放大']].map(([k, n]) => `<button type="button" data-z="${k}" class="${IMP.zoom === k ? 'on' : ''}">${n}</button>`).join('')}</div>
              <span class="spacer"></span>
              <button class="btn sm ghost" type="button" data-rot>${T.icon('redo', 16)} 旋转这页</button>
              <button class="btn sm ghost" type="button" data-delpage>${T.icon('trash', 16)} 删掉这页</button>
            </div>
            <div class="imp-scroll" data-scroll><div class="imp-page" data-page></div></div>
          </div>
          <div class="stack sticky-side">
            <div class="card form">
              <b>试卷信息（这一批题都会带上）</b>
              <div class="two">
                <label class="f"><span>课程</span><select name="course">${KB.courses.map((c) => `<option value="${c.id}" ${meta.course === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}</select></label>
                <label class="f"><span>年级</span><select name="grade"><option value="">不限</option>${opt(KB.grades, meta.grade)}</select></label>
                <label class="f"><span>年份</span><input type="number" name="year" inputmode="numeric" value="${T.esc(meta.year)}"></label>
                <label class="f"><span>地区</span><select name="region"><option value="">—</option>${opt(KB.regions, meta.region)}</select></label>
                <label class="f"><span>考试</span><select name="exam"><option value="">—</option>${opt(KB.exams, meta.exam)}</select></label>
                <label class="f"><span>学校 / 卷名</span><input type="text" name="school" placeholder="例如：福州三牧中学 / 宁德市质检" value="${T.esc(meta.school)}"></label>
              </div>
            </div>
            <div class="card" data-side></div>
          </div>
        </div>`;
      drawThumbs(); drawPage(); drawSide();
    };
    const drawThumbs = () => {
      const t = T.$('[data-thumbs]', el); if (!t) return;
      t.innerHTML = IMP.pages.map((p, i) => `<button type="button" data-pg="${i}" class="${i === IMP.cur ? 'on' : ''}" aria-label="第 ${i + 1} 页"><img src="${p.url}" alt="">${p.boxes.length ? `<span class="badge">${p.boxes.length}</span>` : ''}</button>`).join('');
    };
    const sizePage = () => {
      const pg = T.$('[data-page]', el), sc = T.$('[data-scroll]', el), p = P(); if (!pg || !p) return;
      if (IMP.zoom === 'h') pg.style.width = Math.min(sc.clientWidth - 2, Math.max(200, (sc.clientHeight - 40) * p.w / p.h)) + 'px';
      else pg.style.width = IMP.zoom === 'z' ? '170%' : '100%';
    };
    const drawPage = () => {
      const pg = T.$('[data-page]', el), p = P(); if (!pg || !p) return;
      pg.innerHTML = `<img src="${p.url}" alt="试卷第 ${IMP.cur + 1} 页">${p.boxes.map(boxHTML).join('')}`;
      sizePage();
    };
    const drawSide = () => {
      const s = T.$('[data-side]', el), p = P(); if (!s || !p) return;
      const n = total();
      s.innerHTML = `
        <div class="row"><b>第 ${IMP.cur + 1} 页框了 ${p.boxes.length} 道</b><span class="small muted" style="margin-left:auto">共 ${IMP.pages.length} 页 ${n} 道</span></div>
        <div style="margin:8px 0 14px">${p.boxes.length ? p.boxes.map((b) => `<div class="item ${b.id === IMP.sel ? 'on' : ''}" data-bi="${b.id}" style="padding:6px 2px">
            <span class="small muted">题号</span><input type="text" data-no="${b.id}" value="${T.esc(b.no)}" style="width:84px" aria-label="题号">
            <span class="grow"></span>
            <button type="button" class="btn sm ghost" data-pick="${b.id}">${b.id === IMP.sel ? '已选中' : '选中'}</button>
            <button type="button" class="btn sm ghost" data-delbox="${b.id}" aria-label="删除这个框">${T.icon('trash', 16)}</button></div>`).join('') : '<p class="small faint">在左边图上拖出方框。一道题跨两页的话，分别框，题号写成一样的。</p>'}</div>
        <button class="btn pri" type="button" data-save ${n && !busy ? '' : 'disabled'} style="width:100%">${busy ? '正在保存…' : `保存 ${n} 道题到题库`}</button>
        <p class="small faint" style="margin-top:10px">保存后是图片题，标着“待转文字”。想要文字版和答案解析，回电脑让 Claude Code 处理。</p>`;
    };
    const select = (id) => {
      IMP.sel = id;
      T.$$('.imp-box', el).forEach((d) => d.classList.toggle('sel', d.dataset.b === id));
    };

    /* ---------- 框题：单指/笔/鼠标拖框，双指滚动 ---------- */
    const rel = (e) => { const r = T.$('[data-page]', el).getBoundingClientRect(); return { x: T.clamp((e.clientX - r.left) / r.width, 0, 1), y: T.clamp((e.clientY - r.top) / r.height, 0, 1) }; };
    const mid = () => { const v = [...ptrs.values()]; return { x: (v[0].x + v[1].x) / 2, y: (v[0].y + v[1].y) / 2 }; };
    const removeBox = (id) => { const p = P(); if (!p) return; p.boxes = p.boxes.filter((b) => b.id !== id); if (IMP.sel === id) IMP.sel = null; const d = T.$(`[data-b="${id}"]`, el); if (d) d.remove(); };
    el.addEventListener('pointerdown', (e) => {
      const pg = e.target.closest('[data-page]'); if (!pg || !P()) return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { pg.setPointerCapture(e.pointerId); } catch { /* 没关系 */ }
      e.preventDefault();
      if (ptrs.size === 2) {
        if (drag && drag.mode === 'new') removeBox(drag.box.id);
        const sc = T.$('[data-scroll]', el);
        drag = { mode: 'pan', st: sc.scrollTop, sl: sc.scrollLeft, m: mid() }; return;
      }
      if (ptrs.size > 2) return;
      const p = rel(e), bEl = e.target.closest('.imp-box');
      if (bEl && e.target.closest('.h')) { const b = find(bEl.dataset.b); drag = { mode: 'size', box: b, p0: p, o: { ...b } }; select(b.id); }
      else if (bEl) { const b = find(bEl.dataset.b); drag = { mode: 'move', box: b, p0: p, o: { ...b } }; select(b.id); }
      else {
        const b = { id: T.uid(), x: p.x, y: p.y, w: 0, h: 0, no: String(nextNo()) };
        P().boxes.push(b); pg.insertAdjacentHTML('beforeend', boxHTML(b)); select(b.id);
        drag = { mode: 'new', box: b, p0: p };
      }
    });
    el.addEventListener('pointermove', (e) => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!drag) return;
      if (drag.mode === 'pan') { if (ptrs.size < 2) return; const m = mid(), sc = T.$('[data-scroll]', el); sc.scrollTop = drag.st - (m.y - drag.m.y); sc.scrollLeft = drag.sl - (m.x - drag.m.x); return; }
      const p = rel(e), b = drag.box, o = drag.o;
      if (drag.mode === 'new') { b.x = Math.min(p.x, drag.p0.x); b.y = Math.min(p.y, drag.p0.y); b.w = Math.abs(p.x - drag.p0.x); b.h = Math.abs(p.y - drag.p0.y); }
      else if (drag.mode === 'move') { b.x = T.clamp(o.x + p.x - drag.p0.x, 0, 1 - b.w); b.y = T.clamp(o.y + p.y - drag.p0.y, 0, 1 - b.h); }
      else { b.w = T.clamp(o.w + p.x - drag.p0.x, 0.02, 1 - b.x); b.h = T.clamp(o.h + p.y - drag.p0.y, 0.015, 1 - b.y); }
      place(b);
    });
    const up = (e) => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (!drag) return;
      if (drag.mode === 'pan') { if (!ptrs.size) drag = null; return; }
      if (drag.mode === 'new' && (drag.box.w < 0.02 || drag.box.h < 0.012)) { removeBox(drag.box.id); select(null); } // 只是点了一下：取消选中
      drag = null; drawSide(); drawThumbs();
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);

    /* ---------- 保存 ---------- */
    const save = async () => {
      const all = IMP.pages.flatMap((p) => p.boxes.map((b) => ({ p, b })));
      if (!all.length || busy) return;
      meta = readMeta(); busy = true; drawSide();
      const btn = T.$('[data-save]', el);
      let n = 0;
      try {
        for (const { p, b } of all) {
          const blob = await T.toJpeg(await pageImg(p), { crop: b, max: 1400, quality: 0.85 });
          const iid = 'q' + T.uid();
          await S.imgPut(iid, blob);
          await S.put('questions', { course: meta.course, grade: meta.grade, type: '', diff: 3, kps: [], stem: '', options: [], answer: '', solution: '', img: iid, origin: 'import', source: { year: meta.year, region: meta.region, exam: meta.exam, school: meta.school, no: String(b.no || '') } });
          n++; if (btn) btn.textContent = `正在保存 ${n} / ${all.length}…`;
        }
      } catch (err) {
        console.error(err); busy = false; T.toast('保存出错：' + (err.message || err) + (n ? `（已存 ${n} 道）` : ''), 4000);
        IMP.pages.forEach((p) => { p.boxes = p.boxes.filter((b) => !all.slice(0, n).some((x) => x.b === b)); });
        draw(); return;
      }
      await S.kvSet('importMeta', meta);
      IMP.pages.forEach((p) => URL.revokeObjectURL(p.url));
      IMP.pages = []; IMP.cur = 0; IMP.sel = null; busy = false;
      draw();
      T.modal({
        title: `已保存 ${n} 道题`,
        body: '<p>题目现在是图片，标着“待转文字”，上课已经可以用。</p><p class="small muted" style="margin-top:8px">想要文字版、答案解析和知识点：回到电脑，在家教台目录里打开 Claude Code，把“转文字指令”粘贴给它。</p>',
        foot: [
          { label: '复制转文字指令', close: false, onClick: () => { T.copy(`请把家教台题库里 ${n} 道刚导入的“待转文字”的题（${[meta.year, meta.region, meta.school, meta.exam].filter(Boolean).join(' ')}）转成文字：在家教台项目目录里按 CLAUDE.md 的“转文字”流程做（node tools/td.mjs pending-text）。题干、选项、答案、解析分开写，公式用 $...$，图形题保留原图；标上题型、难度和知识点。`); } },
          { label: '去题库看看', cls: 'pri', onClick: () => T.go('bank-pending') },
        ],
      });
    };

    /* ---------- 其他操作 ---------- */
    el.addEventListener('click', async (e) => {
      const t = e.target;
      if (t.closest('[data-add]')) {
        const files = await T.pickFiles('image/*', true); if (!files.length) return;
        if (meta && IMP.pages.length) meta = readMeta();
        const before = IMP.pages.length;
        T.toast('正在读图…');
        await addFiles(files);
        if (IMP.pages.length > before) IMP.cur = before;
        draw(); return;
      }
      if (t.closest('[data-clear]')) { if (await T.confirm(`放弃这 ${IMP.pages.length} 页和框好的 ${total()} 道题？`, { ok: '放弃', danger: true })) { meta = readMeta(); IMP.pages.forEach((p) => URL.revokeObjectURL(p.url)); IMP.pages = []; IMP.cur = 0; IMP.sel = null; draw(); } return; }
      const pg = t.closest('[data-pg]'); if (pg) { IMP.cur = +pg.dataset.pg; IMP.sel = null; drawThumbs(); drawPage(); drawSide(); return; }
      const z = t.closest('[data-z]'); if (z) { IMP.zoom = z.dataset.z; T.$$('[data-z]', el).forEach((b) => b.classList.toggle('on', b === z)); sizePage(); return; }
      if (t.closest('[data-rot]')) { await rotate(P()); drawThumbs(); drawPage(); return; }
      if (t.closest('[data-delpage]')) {
        const p = P(); if (p.boxes.length && !(await T.confirm(`这一页框了 ${p.boxes.length} 道题，一起删掉？`, { ok: '删掉', danger: true }))) return;
        URL.revokeObjectURL(p.url); IMP.pages.splice(IMP.cur, 1); IMP.cur = Math.max(0, Math.min(IMP.cur, IMP.pages.length - 1)); IMP.sel = null;
        meta = readMeta(); draw(); return;
      }
      const pk = t.closest('[data-pick]'); if (pk) { select(pk.dataset.pick); drawSide(); const d = T.$(`[data-b="${pk.dataset.pick}"]`, el); if (d) d.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
      const db = t.closest('[data-delbox]'); if (db) { removeBox(db.dataset.delbox); drawSide(); drawThumbs(); return; }
      if (t.closest('[data-save]')) save();
    });
    el.addEventListener('input', (e) => {
      const id = e.target.dataset.no; if (!id) return;
      const b = find(id); if (!b) return;
      b.no = e.target.value.trim();
      const n = T.$(`[data-b="${id}"] .n`, el); if (n) n.textContent = b.no;
    });
    const onKey = (e) => {
      const a = document.activeElement;
      if (!IMP.sel || (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) || T.$('#modal-root').children.length) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeBox(IMP.sel); drawSide(); drawThumbs(); }
    };
    document.addEventListener('keydown', onKey);
    const onResize = () => { if (IMP.zoom === 'h') sizePage(); };
    window.addEventListener('resize', onResize);

    draw();
    S.kvGet('importMeta').then((m) => {
      meta = { course: 'mj', grade: '', year: String(new Date().getFullYear()), region: '福州', exam: '', school: '', ...(m || {}) };
      draw();
    });
    return () => {
      document.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize);
      if (meta && IMP.pages.length && T.$('[name="course"]', el)) { const m = readMeta(); S.kvSet('importMeta', m); }
    };
  },
};
})();
