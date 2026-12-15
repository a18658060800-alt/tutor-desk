/* 数理家教台 · 备课：课程列表、新建、环节编辑、备课指令、讲义打印 */
(() => {
'use strict';
const S = T.store, KB = T.KB;

const TEMPLATES = {
  blank: { name: '空白', blocks: [] },
  new: { name: '新课', blocks: [['lecture', '复习引入', 10], ['lecture', '新知讲解', 25], ['example', '例题精讲', 30], ['practice', '课堂练习', 30], ['summary', '小结', 10], ['homework', '课后作业', 5]] },
  drill: { name: '习题课', blocks: [['lecture', '知识梳理', 15], ['example', '典型例题', 40], ['practice', '分层练习', 45], ['summary', '方法小结', 10], ['homework', '作业', 5]] },
  review: { name: '复习课', blocks: [['lecture', '知识框架', 20], ['example', '考点例题', 35], ['quiz', '小测', 25], ['lecture', '讲评', 25], ['homework', '作业', 5]] },
  paper: { name: '试卷讲评', blocks: [['lecture', '成绩与错因', 10], ['example', '错题讲评', 60], ['practice', '变式训练', 35], ['homework', '订正与作业', 5]] },
};
const PH = { lecture: '讲解要点，支持 $公式$，空一行分段，行首“- ”是列表', example: '例题的讲解思路、要强调的方法', practice: '练习说明，例如：限时 15 分钟', demo: '演示时要问学生的问题、要观察的现象', quiz: '小测说明', summary: '本节小结：方法、易错点', homework: '作业要求；也可以在下面选题' };

/* ---------- 新建 ---------- */
T.newLesson = ({ studentId = '' } = {}) => {
  const studs = S.list('students').filter((s) => !s.archived);
  const f = document.createElement('div'); f.className = 'form';
  const now = new Date(); const tm = `${String(Math.min(21, now.getHours() + 1)).padStart(2, '0')}:00`;
  f.innerHTML = `
    <label class="f"><span>学生</span><select name="sid"><option value="">（不指定）</option>${studs.map((s) => `<option value="${s.id}" ${s.id === studentId ? 'selected' : ''}>${T.esc(s.name)}（${T.esc(s.grade || '')}）</option>`).join('')}</select></label>
    <label class="f"><span>课程</span><select name="course"></select></label>
    <label class="f"><span>课题</span><input type="text" name="topic" placeholder="例如：二次函数的图像与性质"></label>
    <div class="two"><label class="f"><span>日期</span><input type="date" name="date" value="${T.today()}"></label><label class="f"><span>时间</span><input type="time" name="time" value="${tm}"></label><label class="f"><span>计划时长（分钟）</span><input type="number" name="minutes" value="120" min="20" step="10" inputmode="numeric"></label></div>
    <div><div class="small muted" style="margin-bottom:6px">环节模板（之后可以随意改）</div><div class="seg" data-tpl>${Object.entries(TEMPLATES).map(([k, t]) => `<button type="button" data-k="${k}" class="${k === 'new' ? 'on' : ''}">${t.name}</button>`).join('')}</div></div>`;
  let tpl = 'new';
  const sel = f.querySelector('[name=course]');
  const fillCourses = () => {
    const s = S.get('students', f.querySelector('[name=sid]').value);
    const cs = s ? T.coursesOf(s) : []; const list = cs.length ? cs : KB.courses.map((c) => c.id);
    sel.innerHTML = list.map((c) => `<option value="${c}">${T.courseName(c)}</option>`).join('');
  };
  f.querySelector('[name=sid]').onchange = fillCourses; fillCourses();
  f.querySelector('[data-tpl]').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; tpl = b.dataset.k; T.$$('button', b.parentNode).forEach((x) => x.classList.toggle('on', x === b)); };
  T.modal({
    title: '新建备课', body: f,
    foot: [{ label: '取消' }, {
      label: '创建并编辑', cls: 'pri', onClick: async () => {
        const v = (n) => f.querySelector(`[name=${n}]`).value;
        const minutes = +v('minutes') || 120, t = TEMPLATES[tpl].blocks, tot = t.reduce((a, b) => a + b[2], 0) || 1;
        const blocks = t.map(([type, title, m]) => ({ id: T.uid(), type, title, minutes: Math.max(5, Math.round((m * minutes) / tot / 5) * 5), body: '', qids: [] }));
        const rec = await S.put('lessons', { studentId: v('sid'), course: v('course'), topic: v('topic').trim(), date: v('date'), time: v('time'), minutes, goal: '', blocks, results: {}, status: 'plan' });
        T.go('l-' + rec.id);
      },
    }],
  });
};

/* ---------- 给电脑上 Claude Code 的备课指令 ---------- */
T.lessonPrompt = (L) => {
  const s = S.get('students', L.studentId);
  const ver = s ? T.versionOf(s, L.course) : '';
  const blocks = (L.blocks || []).map((b) => `${b.title || T.btName(b.type)}（${T.btName(b.type)}，${+b.minutes || 0} 分钟${(b.qids || []).length ? `，已选 ${b.qids.length} 题` : ''}）`).join('、');
  return [
    '请用家教台的备课流程给这节课备课（在家教台项目目录里打开 Claude Code，按 CLAUDE.md 做）。',
    '',
    `课 ID：${L.id}`,
    `课程：${T.courseName(L.course) || '未定'}${ver ? `（${ver}）` : ''}；课题：${L.topic || '未定'}；时长：${L.minutes || 120} 分钟；日期：${L.date || '未定'} ${L.time || ''}`,
    L.goal ? `本节目标：${L.goal}` : '',
    blocks ? `现有环节：${blocks}` : '现有环节：无（请按课型安排）',
    '',
    s ? T.studentBrief(s) : '学生：未指定',
    '',
    '要求：',
    '1. 先 node tools/td.mjs pull 拿最新数据；',
    '2. 例题、练习优先从题库里的福建当地试卷选（福州、宁德、霞浦的中考/高考/质检/期中期末），不够再出新题，新题标 origin: "AI"，题型和难度贴近福建考试；',
    '3. 讲解写成上课能直接展示的要点，公式用 $...$；',
    '4. 写回这节课的 blocks，然后 node tools/td.mjs push。',
  ].filter((x) => x !== '').join('\n').replace(/\n要求：/, '\n\n要求：');
};

/* ---------- 列表 ---------- */
T.views.lessons = {
  title: '备课',
  render(el, param) {
    const filt = { sid: '', tab: 'up' };
    const draw = () => {
      const studs = S.list('students').filter((s) => !s.archived);
      let ls = S.list('lessons'); if (filt.sid) ls = ls.filter((l) => l.studentId === filt.sid);
      const up = ls.filter((l) => l.status !== 'done').sort(T.byWhen), done = ls.filter((l) => l.status === 'done').sort((a, b) => T.byWhen(b, a));
      const show = filt.tab === 'up' ? up : filt.tab === 'done' ? done : up.concat(done);
      el.innerHTML = `
        <div class="page-head"><div><h1>备课</h1><div class="sub">${up.length} 节待上 · ${done.length} 节已上</div></div>
          <div class="actions"><button class="btn pri" type="button" data-new>${T.icon('plus', 18)} 新建备课</button></div></div>
        <div class="row" style="margin-bottom:14px">
          <div class="seg">${[['up', '待上'], ['done', '已上'], ['all', '全部']].map(([k, n]) => `<button type="button" data-tab="${k}" class="${filt.tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>
          <select data-sid style="width:auto;min-width:160px"><option value="">全部学生</option>${studs.map((s) => `<option value="${s.id}" ${filt.sid === s.id ? 'selected' : ''}>${T.esc(s.name)}</option>`).join('')}</select>
        </div>
        ${show.length ? `<div>${show.map((l) => T.lcardHTML(l, { showStudent: !filt.sid })).join('')}</div>` : `<div class="empty"><h3>${filt.tab === 'done' ? '还没有上完的课' : '没有待上的课'}</h3><p>新建一节课，排好环节和题目；也可以在电脑上让 Claude Code 生成后同步过来。</p><div class="row"><button class="btn pri" type="button" data-new>新建备课</button></div></div>`}`;
    };
    T.bindGo(el);
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-new]')) T.newLesson({ studentId: filt.sid });
      const t = e.target.closest('[data-tab]'); if (t) { filt.tab = t.dataset.tab; draw(); }
    });
    el.addEventListener('change', (e) => { if (e.target.matches('[data-sid]')) { filt.sid = e.target.value; draw(); } });
    draw();
    if (param && param.startsWith('new')) { history.replaceState(null, '', '#lessons'); T.newLesson({ studentId: param.split(':')[1] || '' }); }
    return S.on(() => T.refreshIfIdle(draw));
  },
};

/* ---------- 编辑 ---------- */
T.views.l = {
  title: '备课',
  render(el, id) {
    let L = null, changed = false;
    const preview = new Set();
    const load = () => {
      const r = S.get('lessons', id); L = r ? JSON.parse(JSON.stringify(r)) : null;
      if (L) { L.blocks = L.blocks || []; L.results = L.results || {}; L.blocks.forEach((b) => { b.id = b.id || T.uid(); b.qids = b.qids || []; }); }
    };
    const save = T.debounce(async () => { if (!L || !changed) return; changed = false; await S.put('lessons', L); const m = T.$('[data-saved]', el); if (m) m.textContent = '已保存 ' + T.fmtTs(Date.now()).slice(11); }, 600);
    const touch = () => { changed = true; const m = T.$('[data-saved]', el); if (m) m.textContent = '正在保存…'; save(); };
    const blockOf = (node) => { const b = node.closest('[data-bid]'); return b ? L.blocks.find((x) => x.id === b.dataset.bid) : null; };
    const updTB = () => { const box = T.$('[data-tb]', el); if (box) box.innerHTML = `${T.timebar(L)}<div class="small muted" style="margin-top:6px">环节合计 ${T.lessonMinutes(L)} 分钟 / 计划 ${+L.minutes || 0} 分钟${T.lessonMinutes(L) > (+L.minutes || 0) ? ' <span style="color:var(--red)">（超时）</span>' : ''}</div>`; };
    const qrow = (b, qid, j) => {
      const q = S.get('questions', qid);
      return `<div class="bq" data-qi="${j}">${q ? T.qHTML(q, { no: `${j + 1}.` }) : '<div class="faint small">（这道题不在本机，可能还没同步）</div>'}
        <div style="display:grid;gap:2px;align-content:start">
          <button class="btn sm ghost" type="button" data-act="qans" title="看答案" aria-label="看答案">${T.icon('eye', 16)}</button>
          <button class="btn sm ghost" type="button" data-act="qedit" title="编辑题目" aria-label="编辑题目">${T.icon('edit', 16)}</button>
          <button class="btn sm ghost" type="button" data-act="qup" ${j === 0 ? 'disabled' : ''} aria-label="上移">${T.icon('up', 16)}</button>
          <button class="btn sm ghost" type="button" data-act="qdown" ${j === b.qids.length - 1 ? 'disabled' : ''} aria-label="下移">${T.icon('down', 16)}</button>
          <button class="btn sm ghost" type="button" data-act="qdel" title="移出这节课" aria-label="移出这节课">${T.icon('x', 16)}</button>
        </div></div>`;
    };
    const demoSel = (b) => { // 选好的演示和情形；“选择演示”打开和演示库一样的卡片，按这节课的课程先显示
      const h = b.demo && T.findDemo(T.demoRef(b), L.course);
      return `<div class="row">${h ? `<span class="chip">${T.esc(h.title)}${h.cases.length > 1 && h.cs ? ' · ' + T.esc(h.cs.name) : ''}</span>` : b.demo ? `<span class="chip red">找不到演示“${T.esc(b.demo)}”</span>` : ''}
        <button class="btn sm${h ? ' ghost' : ' pri'}" type="button" data-act="demo">${T.icon('play', 16)} ${h ? '换一个' : '选择演示'}</button>
        ${h ? `<a class="btn sm ghost" href="#d-${T.esc(T.demoLink(h))}">试一下</a>` : ''}</div>`;
    };
    const blockHTML = (b, i) => `
      <div class="block" data-bid="${b.id}">
        <div class="block-head">
          <select data-bf="type" class="btype ${b.type}" style="width:auto;min-height:34px;padding:2px 8px;border:0" aria-label="环节类型">${T.BTYPES.map(([k, n]) => `<option value="${k}" ${k === b.type ? 'selected' : ''}>${n}</option>`).join('')}</select>
          <input class="bt" type="text" data-bf="title" value="${T.esc(b.title || '')}" placeholder="${T.btName(b.type)}" aria-label="环节标题">
          <input class="mins" type="number" min="0" step="5" inputmode="numeric" data-bf="minutes" value="${+b.minutes || 0}" aria-label="分钟"><span class="small muted">分钟</span>
          <button class="btn sm ghost" type="button" data-act="up" ${i === 0 ? 'disabled' : ''} aria-label="上移环节">${T.icon('up', 16)}</button>
          <button class="btn sm ghost" type="button" data-act="down" ${i === L.blocks.length - 1 ? 'disabled' : ''} aria-label="下移环节">${T.icon('down', 16)}</button>
          <button class="btn sm ghost" type="button" data-act="del" aria-label="删除环节">${T.icon('trash', 16)}</button>
        </div>
        ${b.type === 'demo' ? demoSel(b) : ''}
        <textarea data-bf="body" placeholder="${T.esc(PH[b.type] || '')}" style="min-height:${b.body ? 120 : 72}px">${T.esc(b.body || '')}</textarea>
        <div class="preview" data-pv ${preview.has(b.id) ? '' : 'hidden'}>${preview.has(b.id) ? T.tex(b.body || '') : ''}</div>
        ${b.qids.map((qid, j) => qrow(b, qid, j)).join('')}
        <div class="row">
          <button class="btn sm" type="button" data-act="pick">${T.icon('stack', 16)} 从题库选题</button>
          <button class="btn sm ghost" type="button" data-act="newq">${T.icon('plus', 16)} 新建题目</button>
          <button class="btn sm ghost" type="button" data-act="pv" style="margin-left:auto">${T.icon(preview.has(b.id) ? 'eyeoff' : 'eye', 16)} ${preview.has(b.id) ? '收起预览' : '预览讲解'}</button>
        </div>
      </div>`;
    const draw = () => {
      if (!L) { el.innerHTML = '<div class="empty"><h3>找不到这节课</h3><p>可能已被删除，或还没同步到这台设备。</p><div class="row"><a class="btn" href="#lessons">回到备课列表</a></div></div>'; return; }
      const studs = S.list('students').filter((s) => !s.archived || s.id === L.studentId);
      const stu = S.get('students', L.studentId);
      const courses = stu && T.coursesOf(stu).length ? T.coursesOf(stu) : KB.courses.map((c) => c.id);
      if (L.course && !courses.includes(L.course)) courses.push(L.course);
      el.innerHTML = `
        <div class="page-head"><div style="flex:1;min-width:240px"><div class="small muted"><a href="#lessons">备课</a> › ${stu ? `<a href="#s-${stu.id}">${T.esc(stu.name)}</a>` : '未指定学生'} · <span data-saved>${L.status === 'done' ? '已上完' : '自动保存'}</span></div>
          <input class="title-in" type="text" data-f="topic" value="${T.esc(L.topic || '')}" placeholder="课题（例如：二次函数的图像与性质）" aria-label="课题"></div>
          <div class="actions">
            <button class="btn" type="button" data-prompt title="复制给电脑上的 Claude Code">${T.icon('copy', 18)} 备课指令</button>
            <a class="btn" href="#print-${L.id}">${T.icon('file', 18)} 讲义</a>
            <a class="btn pri" href="#class-${L.id}" data-start>${T.icon('play', 18)} 开始上课</a>
          </div></div>
        <div class="cols"><div class="stack">
          ${L.blocks.length ? L.blocks.map(blockHTML).join('') : '<div class="empty"><h3>还没有环节</h3><p>用下面的按钮添加讲解、例题、练习、演示……</p></div>'}
          <div class="card"><div class="small muted" style="margin-bottom:8px">添加环节</div><div class="row">${T.BTYPES.map(([k, n]) => `<button class="btn sm" type="button" data-add="${k}">${T.icon('plus', 14)} ${n}</button>`).join('')}</div></div>
        </div><div class="stack sticky-side">
          <div class="card form">
            <label class="f"><span>学生</span><select data-f="studentId"><option value="">（不指定）</option>${studs.map((s) => `<option value="${s.id}" ${s.id === L.studentId ? 'selected' : ''}>${T.esc(s.name)}</option>`).join('')}</select></label>
            <label class="f"><span>课程</span><select data-f="course">${courses.map((c) => `<option value="${c}" ${c === L.course ? 'selected' : ''}>${T.courseName(c)}</option>`).join('')}</select></label>
            <div class="two"><label class="f"><span>日期</span><input type="date" data-f="date" value="${T.esc(L.date || '')}"></label><label class="f"><span>时间</span><input type="time" data-f="time" value="${T.esc(L.time || '')}"></label></div>
            <div class="two"><label class="f"><span>计划时长（分钟）</span><input type="number" min="0" step="10" inputmode="numeric" data-f="minutes" value="${+L.minutes || 0}"></label>
              <label class="f"><span>状态</span><select data-f="status"><option value="plan" ${L.status !== 'done' ? 'selected' : ''}>待上</option><option value="done" ${L.status === 'done' ? 'selected' : ''}>已上</option></select></label></div>
            <label class="f"><span>本节目标</span><textarea data-f="goal" style="min-height:70px" placeholder="例如：会用顶点式求最值，能解决与面积有关的最值问题">${T.esc(L.goal || '')}</textarea></label>
            <div data-tb></div>
          </div>
          <div class="card form">
            <label class="f"><span>课后记录</span><textarea data-f="summary" placeholder="课上表现、掌握情况、下次要跟进的点">${T.esc(L.summary || '')}</textarea></label>
            <label class="f"><span>作业</span><textarea data-f="homework" style="min-height:70px">${T.esc(L.homework || '')}</textarea></label>
          </div>
          <button class="btn red ghost" type="button" data-del-lesson>${T.icon('trash', 18)} 删除这节课</button>
        </div></div>`;
      updTB(); T.hydrateImgs(el);
    };
    const addQs = (b, ids) => { const add = ids.filter((x) => !b.qids.includes(x)); b.qids.push(...add); touch(); draw(); if (add.length) T.toast(`加入 ${add.length} 道题`); };
    el.addEventListener('input', (e) => {
      const t = e.target; if (!L) return;
      if (t.dataset.f && !['studentId', 'course', 'status'].includes(t.dataset.f)) { L[t.dataset.f] = t.dataset.f === 'minutes' ? +t.value || 0 : t.value; if (t.dataset.f === 'minutes') updTB(); touch(); }
      if (t.dataset.bf && !['type', 'demo'].includes(t.dataset.bf)) {
        const b = blockOf(t); if (!b) return;
        b[t.dataset.bf] = t.dataset.bf === 'minutes' ? +t.value || 0 : t.value;
        if (t.dataset.bf === 'minutes') updTB();
        if (t.dataset.bf === 'body' && preview.has(b.id)) t.closest('.block').querySelector('[data-pv]').innerHTML = T.tex(b.body);
        touch();
      }
    });
    el.addEventListener('change', (e) => {
      const t = e.target; if (!L) return;
      if (['studentId', 'course', 'status'].includes(t.dataset.f)) {
        L[t.dataset.f] = t.value;
        if (t.dataset.f === 'studentId') { const s = S.get('students', t.value); const cs = s ? T.coursesOf(s) : []; if (cs.length && !cs.includes(L.course)) L.course = cs[0]; }
        touch(); draw();
      }
      if (t.dataset.bf === 'type') { const b = blockOf(t); if (!b) return; b.type = t.value; touch(); draw(); }
    });
    el.addEventListener('click', async (e) => {
      if (!L) return;
      if (e.target.closest('[data-prompt]')) { T.copy(T.lessonPrompt(L)); return; }
      if (e.target.closest('[data-start]')) { if (changed) save.flush(); return; }
      if (e.target.closest('[data-del-lesson]')) { if (await T.confirm('删除这节课？课上的标记也会一起删除。', { ok: '删除', danger: true })) { changed = false; await S.remove('lessons', L.id); T.toast('已删除'); T.go('lessons'); } return; }
      const add = e.target.closest('[data-add]');
      if (add) { const type = add.dataset.add; L.blocks.push({ id: T.uid(), type, title: '', minutes: type === 'homework' ? 5 : type === 'summary' ? 10 : 20, body: '', qids: [] }); touch(); draw(); const last = T.$$('.block', el).pop(); if (last) last.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      const act = e.target.closest('[data-act]'); if (!act) return;
      const b = blockOf(act); if (!b) return;
      const i = L.blocks.indexOf(b), a = act.dataset.act;
      const qi = act.closest('[data-qi]') ? +act.closest('[data-qi]').dataset.qi : -1;
      if (a === 'up' && i > 0) { [L.blocks[i - 1], L.blocks[i]] = [L.blocks[i], L.blocks[i - 1]]; touch(); draw(); }
      else if (a === 'down' && i < L.blocks.length - 1) { [L.blocks[i + 1], L.blocks[i]] = [L.blocks[i], L.blocks[i + 1]]; touch(); draw(); }
      else if (a === 'del') { if (b.body || b.qids.length) { if (!(await T.confirm(`删除“${b.title || T.btName(b.type)}”这个环节？（题目本身还在题库里）`, { ok: '删除', danger: true }))) return; } L.blocks.splice(i, 1); touch(); draw(); }
      else if (a === 'pv') { preview.has(b.id) ? preview.delete(b.id) : preview.add(b.id); draw(); }
      else if (a === 'demo') T.pickDemo({ course: L.course, onPick: (r) => { const h = T.findDemo(r, L.course); if (!h) return; b.demo = h.def.id; b.case = h.cs ? h.cs.id : ''; if (!b.title) b.title = h.title; touch(); draw(); } });
      else if (a === 'pick') T.pickQuestions({ course: L.course, exclude: S.lessonQids(L), onPick: (ids) => addQs(b, ids) });
      else if (a === 'newq') { const s = S.get('students', L.studentId); T.editQuestion(null, { defaults: { course: L.course, grade: s ? s.grade : '' }, onSave: (q) => addQs(b, [q.id]) }); }
      else if (a === 'qans') { const q = S.get('questions', b.qids[qi]); if (q) { const m = T.modal({ title: '答案与解析', wide: true, body: T.qHTML(q, { ans: true, meta: true }) }); T.hydrateImgs(m.body); } }
      else if (a === 'qedit') { const q = S.get('questions', b.qids[qi]); if (q) T.editQuestion(q, { onSave: () => draw() }); }
      else if (a === 'qup' && qi > 0) { [b.qids[qi - 1], b.qids[qi]] = [b.qids[qi], b.qids[qi - 1]]; touch(); draw(); }
      else if (a === 'qdown' && qi < b.qids.length - 1) { [b.qids[qi + 1], b.qids[qi]] = [b.qids[qi], b.qids[qi + 1]]; touch(); draw(); }
      else if (a === 'qdel') { b.qids.splice(qi, 1); touch(); draw(); }
    });
    load(); draw();
    const off = S.on((info) => {
      if (!info || (info.type === 'put' && info.col === 'lessons' && info.id === id)) return; // 自己保存的
      if (info.col === 'questions' || info.col === 'students') { T.refreshIfIdle(draw); return; }
      if (!changed) T.refreshIfIdle(() => { load(); draw(); });
    });
    return () => { off(); if (changed) save.flush(); };
  },
};

/* ---------- 讲义（打印 / 存 PDF） ---------- */
T.views.print = {
  title: '讲义',
  render(el, id) {
    let ans = false, space = true;
    const draw = () => {
      const L = S.get('lessons', id);
      if (!L) { el.innerHTML = '<div class="empty"><h3>找不到这节课</h3></div>'; return; }
      const stu = S.get('students', L.studentId); let no = 0;
      el.innerHTML = `
        <div class="row no-print" style="margin-bottom:16px"><a class="btn" href="#l-${L.id}">${T.icon('back', 18)} 回到备课</a>
          <div class="seg"><button type="button" data-a="0" class="${ans ? '' : 'on'}">学生版</button><button type="button" data-a="1" class="${ans ? 'on' : ''}">教师版（含答案）</button></div>
          <label class="check"><input type="checkbox" data-space ${space ? 'checked' : ''}><span>解答题留作答空白</span></label>
          <button class="btn pri" type="button" data-print style="margin-left:auto">${T.icon('download', 18)} 打印 / 存为 PDF</button></div>
        <article class="handout" style="max-width:860px;margin:0 auto;font-family:var(--serif)">
          <h1 style="font-family:var(--serif);text-align:center;margin-bottom:6px">${T.esc(L.topic || '讲义')}</h1>
          <p style="text-align:center" class="muted">${T.esc(T.courseName(L.course))}${stu ? ' · ' + T.esc(stu.name) : ''}${L.date ? ' · ' + T.esc(L.date) : ''}</p>
          ${L.goal ? `<p style="margin-top:12px"><b>学习目标：</b>${T.texInline(L.goal)}</p>` : ''}
          ${(L.blocks || []).filter((b) => b.type !== 'demo' || b.body).map((b) => `
            <section style="margin-top:22px;break-inside:avoid-page">
              <h2 style="font-family:var(--sans);font-size:17px;border-bottom:1px solid var(--line);padding-bottom:4px;margin-bottom:10px">${T.esc(b.title || T.btName(b.type))}</h2>
              ${b.body ? T.tex(b.body) : ''}
              ${(b.qids || []).map((qid) => { const q = S.get('questions', qid); if (!q) return ''; no++; const big = space && !ans && !(q.options || []).filter(Boolean).length && /解答|计算|实验|简答|作图/.test(q.type || '解答'); return `<div style="margin:12px 0;break-inside:avoid">${T.qHTML(q, { no: no + '.', ans })}${big ? '<div style="height:150px"></div>' : ''}</div>`; }).join('')}
            </section>`).join('')}
          ${L.homework ? `<section style="margin-top:22px"><h2 style="font-family:var(--sans);font-size:17px">作业</h2>${T.tex(L.homework)}</section>` : ''}
        </article>`;
      T.hydrateImgs(el);
    };
    el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]'); if (a) { ans = a.dataset.a === '1'; draw(); }
      if (e.target.closest('[data-print]')) window.print();
    });
    el.addEventListener('change', (e) => { if (e.target.matches('[data-space]')) { space = e.target.checked; draw(); } });
    draw();
  },
};
})();
