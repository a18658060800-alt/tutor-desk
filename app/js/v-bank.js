/* 数理家教台 · 题库：筛选、编辑（带实时预览）、选题、随机抽题、加入备课 */
(() => {
'use strict';
const S = T.store, KB = T.KB;
const ALL_TYPES = [...new Set(KB.courses.flatMap((c) => c.types))];
const isChoice = (type) => /选/.test(type || '');
const opt = (list, v) => list.map((x) => `<option ${x === v ? 'selected' : ''}>${T.esc(x)}</option>`).join('');
const kpOptgroups = (cid, sel) => { const c = KB.course(cid); return c ? c.units.map((u) => `<optgroup label="${T.esc(u.name)}">${u.kps.map((k) => `<option value="${k.id}" ${sel === k.id ? 'selected' : ''}>${T.esc(k.name)}${k.star ? ' ★' : ''}</option>`).join('')}</optgroup>`).join('') : ''; };

/* ---------- 图片压缩（导入也用） ---------- */
T.loadImg = (blob) => new Promise((res, rej) => {
  const u = URL.createObjectURL(blob), img = new Image();
  img.onload = () => res({ img, url: u }); img.onerror = () => { URL.revokeObjectURL(u); rej(new Error('图片读不出来')); };
  img.src = u;
});
/* src: Blob 或已加载的 <img>；crop 是 0–1 的相对坐标 {x,y,w,h} */
T.toJpeg = async (src, { max = 1400, quality = 0.85, crop = null } = {}) => {
  let img = src, url = null;
  if (src instanceof Blob) ({ img, url } = await T.loadImg(src));
  const W = img.naturalWidth, H = img.naturalHeight;
  const c0 = crop || { x: 0, y: 0, w: 1, h: 1 };
  const sx = c0.x * W, sy = c0.y * H, sw = Math.max(1, c0.w * W), sh = Math.max(1, c0.h * H);
  const k = Math.min(1, max / Math.max(sw, sh));
  const cv = document.createElement('canvas'); cv.width = Math.round(sw * k); cv.height = Math.round(sh * k);
  const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
  c.drawImage(img, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
  if (url) URL.revokeObjectURL(url);
  return new Promise((res) => cv.toBlob(res, 'image/jpeg', quality));
};

/* ---------- 筛选 ---------- */
const matches = (q, f) => {
  const s = q.source || {};
  if (f.course && q.course !== f.course) return false;
  if (f.kp && !(q.kps || []).includes(f.kp)) return false;
  if (f.type && q.type !== f.type) return false;
  if (f.diff && +q.diff !== +f.diff) return false;
  if (f.region && s.region !== f.region) return false;
  if (f.exam && s.exam !== f.exam) return false;
  const paper = q.origin !== 'AI' && !!(s.exam || s.region || s.year);
  if (f.origin === 'paper' && !paper) return false;
  if (f.origin === 'AI' && q.origin !== 'AI') return false;
  if (f.origin === 'manual' && (paper || q.origin === 'AI')) return false;
  if (f.origin === 'pending' && !(q.img && !q.stem)) return false;
  if (f.text) {
    const t = f.text.trim().toLowerCase();
    const hay = [q.stem, ...(q.options || []), q.answer, q.solution, T.srcLabel(q), ...(q.kps || []).map(KB.kpName), q.type].join(' ').toLowerCase();
    if (t && !hay.includes(t)) return false;
  }
  return true;
};
const newF = (course = '') => ({ text: '', course, kp: '', type: '', diff: '', region: '', exam: '', origin: '' });
const mountFilters = (box, f, onChange, { lockCourse = false } = {}) => {
  box.classList.add('filters');
  const typeOpts = () => `<option value="">全部题型</option>${opt(f.course ? KB.course(f.course).types : ALL_TYPES, f.type)}`;
  const render = () => {
    box.innerHTML = `
      <input type="search" data-ff="text" placeholder="搜题干、来源、知识点" value="${T.esc(f.text)}" enterkeyhint="search" aria-label="搜索题目">
      <select data-ff="course" aria-label="课程">${lockCourse && f.course ? '' : '<option value="">全部课程</option>'}${KB.courses.map((c) => `<option value="${c.id}" ${f.course === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}</select>
      <select data-ff="kp" aria-label="知识点"><option value="">全部知识点</option>${kpOptgroups(f.course, f.kp)}</select>
      <select data-ff="type" aria-label="题型">${typeOpts()}</select>
      <select data-ff="diff" aria-label="难度"><option value="">全部难度</option>${[1, 2, 3, 4, 5].map((d) => `<option value="${d}" ${+f.diff === d ? 'selected' : ''}>难度 ${d}</option>`).join('')}</select>
      <select data-ff="region" aria-label="地区"><option value="">全部地区</option>${opt(KB.regions, f.region)}</select>
      <select data-ff="exam" aria-label="考试"><option value="">全部考试</option>${opt(KB.exams, f.exam)}</select>
      <select data-ff="origin" aria-label="来源"><option value="">全部来源</option>${[['paper', '试卷原题'], ['AI', 'AI 出题'], ['manual', '自己录的'], ['pending', '待转文字']].map(([v, n]) => `<option value="${v}" ${f.origin === v ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <button type="button" class="btn ghost" data-ffclear>清空筛选</button>`;
  };
  const fire = T.debounce(onChange, 220);
  box.addEventListener('input', (e) => { if (e.target.dataset.ff === 'text') { f.text = e.target.value; fire(); } });
  box.addEventListener('change', (e) => {
    const k = e.target.dataset.ff; if (!k || k === 'text') return;
    f[k] = e.target.value;
    if (k === 'course') { f.kp = ''; f.type = ''; box.querySelector('[data-ff=kp]').innerHTML = `<option value="">全部知识点</option>${kpOptgroups(f.course)}`; box.querySelector('[data-ff=type]').innerHTML = typeOpts(); }
    onChange();
  });
  box.addEventListener('click', (e) => {
    if (!e.target.closest('[data-ffclear]')) return;
    Object.assign(f, newF(lockCourse ? f.course : ''));
    render(); onChange();
  });
  render();
  return { render };
};

/* ---------- 题目卡片 ---------- */
const cardHTML = (q, { sel = false, picker = false, showAns = false } = {}) => `
  <div class="qcard ${sel ? 'sel' : ''}" data-id="${q.id}" ${picker ? 'data-pick role="button" tabindex="0"' : ''}>
    <div class="${showAns ? '' : 'clip'}">${T.qHTML(q, { ans: showAns })}</div>
    <div class="q-meta">${T.qMeta(q)}</div>
    <div class="acts">
      ${picker ? `<span class="chip ${sel ? 'red' : ''}" style="min-width:64px;justify-content:center">${sel ? '✓ 已选' : '点卡片选'}</span>` : ''}
      <button class="btn sm ghost" type="button" data-qa="ans">${T.icon(showAns ? 'eyeoff' : 'eye', 16)} ${showAns ? '收起' : '答案'}</button>
      ${picker ? '' : `
      <button class="btn sm ghost" type="button" data-qa="edit">${T.icon('edit', 16)} 编辑</button>
      <button class="btn sm ghost" type="button" data-qa="use">${T.icon('book', 16)} 加入备课</button>
      <button class="btn sm ghost" type="button" data-qa="vary" title="复制给电脑上的 Claude Code，照这道题出变式">${T.icon('copy', 16)} 变式指令</button>
      <button class="btn sm ghost" type="button" data-qa="del" style="margin-left:auto" aria-label="删除">${T.icon('trash', 16)}</button>`}
    </div>
  </div>`;

/* ---------- 给 Claude Code 的指令 ---------- */
const varyPrompt = (q) => [
  '请以下面这道题为原型，出 3 道变式题加入家教台题库（在家教台项目目录里打开 Claude Code，按 CLAUDE.md 的出题流程）。',
  '要求：考点相同，难度相近或逐级递进；题型和表述贴近福建考试；每道题写清答案和解析，origin 标 "AI"，source 留空。',
  '',
  `原题 ID：${q.id}`,
  `课程：${T.courseName(q.course) || '未填'}${q.grade ? ' · ' + q.grade : ''}${q.type ? ' · ' + q.type : ''}${q.diff ? ' · 难度 ' + q.diff : ''}`,
  (q.kps || []).length ? `知识点：${q.kps.map(KB.kpName).filter(Boolean).join('、')}` : null,
  T.srcLabel(q) ? `出处：${T.srcLabel(q)}` : null,
  q.stem ? `题干：${q.stem}` : '题干：原题是图片，请先用 td.mjs 取图看题',
  ...(q.options || []).filter(Boolean).map((o, i) => `${'ABCDEFGH'[i]}. ${o}`),
  q.answer ? `答案：${q.answer}` : null,
].filter((x) => x !== null).join('\n');
const pendingPrompt = (n) => `请把家教台题库里 ${n} 道“待转文字”的题（试卷截图）转成文字：在家教台项目目录里打开 Claude Code，按 CLAUDE.md 的“转文字”流程（node tools/td.mjs pending-text）。题干、选项、答案、解析分开写，公式用 $...$，图形题保留原图；顺便标上课程、题型、难度和知识点。`;

/* ---------- 加入备课 ---------- */
const addToLesson = (q) => {
  const ls = T.upcoming().filter((l) => !q.course || !l.course || l.course === q.course);
  if (!ls.length) { T.toast('没有待上的同科目课程，先新建一节'); return; }
  const f = document.createElement('div'); f.className = 'form';
  f.innerHTML = `<label class="f"><span>加到哪节课</span><select data-l>${ls.map((l) => `<option value="${l.id}">${T.esc(T.relDay(l.date))} · ${T.esc(T.stuName(l.studentId))} · ${T.esc(l.topic || '未定课题')}</option>`).join('')}</select></label>
    <label class="f"><span>哪个环节</span><select data-b></select></label>`;
  const fillB = () => {
    const l = S.get('lessons', f.querySelector('[data-l]').value); const bs = ((l && l.blocks) || []).filter((b) => T.QBLOCK.has(b.type));
    f.querySelector('[data-b]').innerHTML = bs.map((b) => `<option value="${b.id}">${T.btName(b.type)} · ${T.esc(b.title || T.btName(b.type))}（${(b.qids || []).length} 题）</option>`).join('') + '<option value="__new">新建一个“练习”环节</option>';
  };
  f.querySelector('[data-l]').onchange = fillB; fillB();
  T.modal({
    title: '加入备课', body: f,
    foot: [{ label: '取消' }, {
      label: '加入', cls: 'pri', onClick: async () => {
        const rec = S.get('lessons', f.querySelector('[data-l]').value); if (!rec) return;
        const l = JSON.parse(JSON.stringify(rec)); l.blocks = l.blocks || [];
        if (S.lessonQids(l).includes(q.id)) { T.toast('这节课里已经有这道题了'); return false; }
        let b = l.blocks.find((x) => x.id === f.querySelector('[data-b]').value);
        if (!b) { b = { id: T.uid(), type: 'practice', title: '练习', minutes: 15, body: '', qids: [] }; l.blocks.push(b); }
        b.qids = [...(b.qids || []), q.id];
        await S.put('lessons', { id: l.id, blocks: l.blocks });
        T.toast('已加入');
      },
    }],
  });
};

const delQuestion = async (q) => {
  const used = S.list('lessons').filter((l) => l.status !== 'done' && S.lessonQids(l).includes(q.id));
  const ok = await T.confirm(used.length ? `这道题在 ${used.length} 节待上的课里，删除后也会从那几节课里移除。确定删除？` : '删除这道题？', { ok: '删除', danger: true });
  if (!ok) return;
  for (const l of used) await S.put('lessons', { id: l.id, blocks: (l.blocks || []).map((b) => ({ ...b, qids: (b.qids || []).filter((x) => x !== q.id) })) });
  await S.remove('questions', q.id); T.toast('已删除');
};

/* ---------- 编辑题目 ---------- */
T.editQuestion = (orig, { defaults = {}, onSave } = {}) => {
  const q = JSON.parse(JSON.stringify(orig || { course: defaults.course || 'mj', grade: defaults.grade || '', type: '', diff: 3, kps: [], stem: '', options: [], answer: '', solution: '', source: {}, origin: 'manual' }));
  q.kps = q.kps || []; q.source = q.source || {}; q.options = q.options || []; q.diff = q.diff || 3;
  let newImg; // undefined 不变；null 去掉；Blob 新图
  let imgURL = null, ownURL = null;
  const box = document.createElement('div'); box.className = 'qedit';
  const v = (n) => { const x = box.querySelector(`[name="${n}"]`); return x ? x.value : ''; };
  const imgRow = () => {
    const has = newImg instanceof Blob || (newImg === undefined && q.img);
    return `${has ? `<img class="q-img" data-thumb alt="题图" style="max-height:110px;margin:0" ${imgURL ? `src="${imgURL}"` : ''}>` : ''}
      <button type="button" class="btn sm" data-imgpick>${T.icon('image', 16)} ${has ? '换一张图' : '加图片'}</button>
      ${has ? '<button type="button" class="btn sm ghost" data-imgrm>去掉图片</button>' : ''}`;
  };
  const kpChips = () => q.kps.map((id) => `<button type="button" class="chip on" data-kprm="${id}" title="点一下移除">${T.esc(KB.kpName(id) || id)} ×</button>`).join('') || '<span class="small faint">还没选</span>';
  const types = () => `<option value="">（选题型）</option>${opt((KB.course(q.course) || {}).types || ALL_TYPES, q.type)}`;
  box.innerHTML = `
    <div class="form">
      <div class="two">
        <label class="f"><span>课程</span><select name="course">${KB.courses.map((c) => `<option value="${c.id}" ${q.course === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}</select></label>
        <label class="f"><span>年级</span><select name="grade"><option value="">不限</option>${opt(KB.grades, q.grade)}</select></label>
        <label class="f"><span>题型</span><select name="type">${types()}</select></label>
      </div>
      <div class="row"><span class="small muted">难度</span><div class="seg" data-diff>${[1, 2, 3, 4, 5].map((d) => `<button type="button" data-d="${d}" class="${q.diff === d ? 'on' : ''}">${d}${d === 1 ? ' 易' : d === 3 ? ' 中' : d === 5 ? ' 难' : ''}</button>`).join('')}</div></div>
      <label class="f"><span>题干（公式写在 $…$ 里，例如 $x^2-2x-3=0$；**粗体**）</span><textarea name="stem" class="code" style="min-height:120px">${T.esc(q.stem || '')}</textarea></label>
      <div class="two" data-opts ${isChoice(q.type) ? '' : 'hidden'}>${[0, 1, 2, 3].map((i) => `<label class="f"><span>选项 ${'ABCD'[i]}</span><input type="text" name="opt${i}" value="${T.esc(q.options[i] || '')}"></label>`).join('')}</div>
      <div class="row" data-imgrow>${imgRow()}</div>
      <label class="f"><span>答案</span><input type="text" name="answer" value="${T.esc(q.answer || '')}"></label>
      <label class="f"><span>解析</span><textarea name="solution" class="code">${T.esc(q.solution || '')}</textarea></label>
      <div class="f"><span class="small muted" style="font-weight:550">知识点</span>
        <div class="chips" data-kps style="margin:6px 0">${kpChips()}</div>
        <select data-kpadd aria-label="添加知识点"><option value="">＋ 添加知识点…</option>${kpOptgroups(q.course)}</select></div>
      <details ${T.srcLabel(q) || !orig ? 'open' : ''}><summary style="cursor:pointer;min-height:36px">出处（福建当地试卷请填上，选题时能按地区和考试筛）</summary>
        <div class="two" style="margin-top:8px">
          <label class="f"><span>年份</span><input type="number" name="year" inputmode="numeric" placeholder="2025" value="${T.esc(q.source.year || '')}"></label>
          <label class="f"><span>地区</span><select name="region"><option value="">—</option>${opt(KB.regions, q.source.region)}</select></label>
          <label class="f"><span>考试</span><select name="exam"><option value="">—</option>${opt(KB.exams, q.source.exam)}</select></label>
          <label class="f"><span>学校 / 卷名</span><input type="text" name="school" placeholder="例如：福州一中 / 宁德市质检" value="${T.esc(q.source.school || '')}"></label>
          <label class="f"><span>题号</span><input type="text" name="no" value="${T.esc(q.source.no || '')}"></label>
        </div></details>
    </div>
    <div class="qe-prev"><div class="small muted" style="margin-bottom:8px">预览（上课时就是这个样子）</div><div data-prev></div></div>`;
  const read = () => {
    q.course = v('course'); q.grade = v('grade'); q.type = v('type'); q.stem = v('stem'); q.answer = v('answer').trim(); q.solution = v('solution');
    q.options = isChoice(q.type) ? [0, 1, 2, 3].map((i) => v('opt' + i)) : [];
    q.source = { year: v('year').trim(), region: v('region'), exam: v('exam'), school: v('school').trim(), no: v('no').trim() };
  };
  const preview = () => {
    const pv = box.querySelector('[data-prev]');
    pv.innerHTML = T.qHTML({ ...q, img: '' }, { ans: true, meta: true });
    const has = newImg instanceof Blob || (newImg === undefined && q.img);
    if (has && imgURL) { const im = document.createElement('img'); im.className = 'q-img'; im.src = imgURL; im.alt = '题图'; const st = pv.querySelector('.q-stem'); st ? st.after(im) : pv.prepend(im); }
  };
  const lazy = T.debounce(() => { read(); preview(); }, 150);
  const refreshImg = () => { box.querySelector('[data-imgrow]').innerHTML = imgRow(); preview(); };
  if (q.img) S.imgURL(q.img).then((u) => { if (u && newImg === undefined) { imgURL = u; refreshImg(); } });
  box.addEventListener('input', lazy);
  box.addEventListener('change', (e) => {
    const t = e.target;
    if (t.name === 'course') { read(); box.querySelector('[name=type]').innerHTML = types(); box.querySelector('[data-kpadd]').innerHTML = `<option value="">＋ 添加知识点…</option>${kpOptgroups(q.course)}`; }
    if (t.name === 'type') box.querySelector('[data-opts]').hidden = !isChoice(t.value);
    if (t.matches('[data-kpadd]')) { if (t.value && !q.kps.includes(t.value)) q.kps.push(t.value); t.value = ''; box.querySelector('[data-kps]').innerHTML = kpChips(); }
    lazy();
  });
  box.addEventListener('click', async (e) => {
    const d = e.target.closest('[data-d]'); if (d) { q.diff = +d.dataset.d; T.$$('[data-d]', box).forEach((b) => b.classList.toggle('on', b === d)); lazy(); return; }
    const rm = e.target.closest('[data-kprm]'); if (rm) { q.kps = q.kps.filter((x) => x !== rm.dataset.kprm); box.querySelector('[data-kps]').innerHTML = kpChips(); lazy(); return; }
    if (e.target.closest('[data-imgrm]')) { newImg = null; imgURL = null; refreshImg(); return; }
    if (e.target.closest('[data-imgpick]')) {
      const [file] = await T.pickFiles('image/*'); if (!file) return;
      try {
        newImg = await T.toJpeg(file, { max: 1600, quality: 0.85 });
        if (ownURL) URL.revokeObjectURL(ownURL);
        imgURL = ownURL = URL.createObjectURL(newImg); refreshImg();
      } catch (err) { T.toast(err.message || '图片读不出来'); }
    }
  });
  preview();
  T.modal({
    title: orig ? '编辑题目' : '新建题目', body: box, wide: true,
    onClose: () => { if (ownURL) setTimeout(() => URL.revokeObjectURL(ownURL), 1000); },
    foot: [{ label: '取消' }, {
      label: '保存', cls: 'pri', onClick: async () => {
        read();
        const hasImg = newImg instanceof Blob || (newImg === undefined && q.img);
        if (!q.stem.trim() && !hasImg) { T.toast('题干和图片至少要有一个'); return false; }
        if (newImg instanceof Blob) { const iid = 'q' + T.uid(); await S.imgPut(iid, newImg); q.img = iid; }
        else if (newImg === null) q.img = '';
        const rec = await S.put('questions', q);
        T.toast('已保存'); onSave && onSave(rec);
      },
    }],
  });
};

/* ---------- 选题（备课时用） ---------- */
T.pickQuestions = ({ course = '', exclude = [], onPick } = {}) => {
  const f = newF(course), ex = new Set(exclude), sel = new Set(), open = new Set();
  let limit = 40, onlySel = false;
  const box = document.createElement('div');
  box.innerHTML = `<div data-f></div>
    <div class="row" style="margin-bottom:12px">
      <span class="small muted" data-n></span>
      <label class="check"><input type="checkbox" data-only><span>只看已选</span></label>
      <span class="spacer"></span>
      <span class="small muted">随机抽</span><input type="number" data-rn value="3" min="1" max="30" inputmode="numeric" style="width:72px" aria-label="随机抽几道">
      <button type="button" class="btn sm" data-rand>${T.icon('dice', 16)} 抽题</button>
    </div>
    <div class="stack" data-list></div>`;
  const pool = () => S.list('questions').filter((q) => !ex.has(q.id) && matches(q, f)).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const draw = () => {
    const all = pool(); const list = onlySel ? [...sel].map((id) => S.get('questions', id)).filter(Boolean) : all;
    box.querySelector('[data-n]').textContent = `${all.length} 道可选${ex.size ? `（已排除这节课里的 ${ex.size} 道）` : ''}`;
    const L = box.querySelector('[data-list]');
    L.innerHTML = list.length ? list.slice(0, limit).map((q) => cardHTML(q, { picker: true, sel: sel.has(q.id), showAns: open.has(q.id) })).join('') + (list.length > limit ? `<button type="button" class="btn" data-more>再显示 40 道（还有 ${list.length - limit} 道）</button>` : '')
      : `<div class="empty"><h3>${onlySel ? '还没选题' : '没有符合条件的题'}</h3><p>${onlySel ? '点题目卡片就能选上。' : '换个筛选条件，或者先去题库录题、导入试卷。'}</p></div>`;
    T.hydrateImgs(L);
    const btn = m.foot.lastChild; btn.innerHTML = sel.size ? `加入 ${sel.size} 道` : '加入';
  };
  const m = T.modal({
    title: '从题库选题', body: box, wide: true,
    foot: [{ label: '取消' }, { label: '加入', cls: 'pri', onClick: () => { if (!sel.size) { T.toast('还没选题'); return false; } onPick && onPick([...sel]); } }],
  });
  mountFilters(box.querySelector('[data-f]'), f, () => { limit = 40; draw(); });
  box.addEventListener('click', (e) => {
    if (e.target.closest('[data-more]')) { limit += 40; draw(); return; }
    if (e.target.closest('[data-rand]')) {
      const n = T.clamp(+box.querySelector('[data-rn]').value || 3, 1, 30);
      const cand = pool().filter((q) => !sel.has(q.id));
      if (!cand.length) { T.toast('没有可抽的题了'); return; }
      for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
      cand.slice(0, n).forEach((q) => sel.add(q.id));
      onlySel = true; box.querySelector('[data-only]').checked = true;
      T.toast(`抽到 ${Math.min(n, cand.length)} 道，已选上`); draw(); return;
    }
    const card = e.target.closest('[data-id]'); if (!card) return;
    const id = card.dataset.id;
    if (e.target.closest('[data-qa="ans"]')) { if (open.has(id)) open.delete(id); else open.add(id); draw(); return; }
    if (sel.has(id)) sel.delete(id); else sel.add(id);
    draw();
  });
  box.addEventListener('change', (e) => { if (e.target.matches('[data-only]')) { onlySel = e.target.checked; draw(); } });
  box.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-pick]')) { e.preventDefault(); e.target.click(); } });
  draw();
};

/* ---------- 题库页 ---------- */
const bankF = newF();
T.views.bank = {
  title: '题库',
  render(el, param) {
    let limit = 30;
    const open = new Set();
    if (param === 'pending') { Object.assign(bankF, newF()); bankF.origin = 'pending'; history.replaceState(null, '', '#bank'); }
    el.innerHTML = `
      <div class="page-head"><div><h1>题库</h1><div class="sub" data-sub></div></div>
        <div class="actions"><a class="btn" href="#import">${T.icon('camera', 18)} 导入试卷</a><button class="btn pri" type="button" data-new>${T.icon('plus', 18)} 新建题目</button></div></div>
      <div data-f></div>
      <div data-list></div>`;
    const flt = mountFilters(T.$('[data-f]', el), bankF, () => { limit = 30; draw(); });
    const draw = () => {
      const all = S.list('questions');
      const pending = all.filter((q) => q.img && !q.stem).length, local = all.filter((q) => q.origin !== 'AI' && q.source && (q.source.exam || q.source.region)).length;
      T.$('[data-sub]', el).innerHTML = all.length ? `${all.length} 道 · 当地试卷 ${local} 道${pending ? ` · <button type="button" class="btn sm ghost" data-pending>${pending} 道待转文字</button> <button type="button" class="btn sm ghost" data-ppr title="复制给电脑上的 Claude Code">${T.icon('copy', 14)} 转文字指令</button>` : ''}` : '还没有题目';
      const list = all.filter((q) => matches(q, bankF)).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      const box = T.$('[data-list]', el);
      if (!all.length) {
        box.innerHTML = `<div class="empty"><h3>题库还是空的</h3><p>三种方式加题：拍照导入福州、宁德、霞浦的试卷（框出每道题，电脑上让 Claude Code 转成文字）；自己录入；或者在电脑上让 Claude Code 照学生情况出题，同步过来。</p><div class="row"><a class="btn pri" href="#import">导入试卷</a><button class="btn" type="button" data-new>新建题目</button></div></div>`;
        return;
      }
      box.innerHTML = `${list.length !== all.length ? `<p class="small muted" style="margin-bottom:10px">筛出 ${list.length} 道</p>` : ''}
        ${list.length ? `<div class="stack">${list.slice(0, limit).map((q) => cardHTML(q, { showAns: open.has(q.id) })).join('')}</div>` : '<div class="empty"><h3>没有符合条件的题</h3><p>换个筛选条件试试。</p></div>'}
        ${list.length > limit ? `<div class="row" style="justify-content:center;margin-top:16px"><button class="btn" type="button" data-more>再显示 30 道（还有 ${list.length - limit} 道）</button></div>` : ''}`;
      T.hydrateImgs(box);
    };
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-new]')) { T.editQuestion(null, { defaults: { course: bankF.course || 'mj' } }); return; }
      if (e.target.closest('[data-more]')) { limit += 30; draw(); return; }
      if (e.target.closest('[data-pending]')) { Object.assign(bankF, newF()); bankF.origin = 'pending'; flt.render(); limit = 30; draw(); return; }
      if (e.target.closest('[data-ppr]')) { T.copy(pendingPrompt(S.list('questions').filter((q) => q.img && !q.stem).length)); return; }
      const a = e.target.closest('[data-qa]'); if (!a) return;
      const q = S.get('questions', a.closest('[data-id]').dataset.id); if (!q) return;
      const k = a.dataset.qa;
      if (k === 'ans') { if (open.has(q.id)) open.delete(q.id); else open.add(q.id); draw(); }
      else if (k === 'edit') T.editQuestion(q);
      else if (k === 'use') addToLesson(q);
      else if (k === 'vary') T.copy(varyPrompt(q));
      else if (k === 'del') delQuestion(q);
    });
    draw();
    return S.on(() => T.refreshIfIdle(draw));
  },
};
})();
