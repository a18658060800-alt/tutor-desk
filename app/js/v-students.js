/* 数理家教台 · 学生档案 */
(() => {
'use strict';
const S = T.store, KB = T.KB;

T.coursesOf = (s) => (s ? (s.subjects || []).map((subj) => KB.courseFor(s.grade, subj)).filter(Boolean) : []);
T.versionOf = (s, cid) => (s && s.versions && s.versions[cid]) || '';

/* ---------- 学生表单 ---------- */
T.editStudent = (stu, { onSave } = {}) => {
  const s = JSON.parse(JSON.stringify(stu || { grade: '八年级', subjects: ['数学'], region: '福州', versions: {}, weak: [] }));
  s.versions = s.versions || {}; s.weak = s.weak || []; s.subjects = s.subjects || [];
  const f = document.createElement('div'); f.className = 'form';
  const opt = (list, v) => list.map((x) => `<option ${x === v ? 'selected' : ''}>${T.esc(x)}</option>`).join('');
  f.innerHTML = `
    <div class="two">
      <label class="f"><span>称呼</span><input type="text" name="name" placeholder="例如：小林" value="${T.esc(s.name || '')}"></label>
      <label class="f"><span>年级</span><select name="grade">${opt(KB.grades, s.grade)}</select></label>
    </div>
    <div class="row"><span class="small muted" style="margin-right:6px">科目</span>
      <label class="check"><input type="checkbox" name="subj" value="数学" ${s.subjects.includes('数学') ? 'checked' : ''}><span>数学</span></label>
      <label class="check"><input type="checkbox" name="subj" value="物理" ${s.subjects.includes('物理') ? 'checked' : ''}><span>物理</span></label></div>
    <div class="two">
      <label class="f"><span>地区</span><select name="region">${opt(KB.regions, s.region)}</select></label>
      <label class="f"><span>学校</span><input type="text" name="school" placeholder="例如：福州三中" value="${T.esc(s.school || '')}"></label>
    </div>
    <div class="two" data-vers></div>
    <div class="two">
      <label class="f"><span>课时费（元/小时）</span><input type="number" name="rate" min="0" step="10" inputmode="decimal" value="${T.esc(s.rate ?? '')}"></label>
      <label class="f"><span>固定上课时间</span><input type="text" name="schedule" placeholder="例如：每周六 9:00–11:00" value="${T.esc(s.schedule || '')}"></label>
    </div>
    <label class="f"><span>目标</span><input type="text" name="goal" placeholder="例如：中考数学 130 分以上" value="${T.esc(s.goal || '')}"></label>
    <label class="f"><span>学情</span><textarea name="level" placeholder="基础、近期考试成绩、学习习惯、上课状态……备课时会用到">${T.esc(s.level || '')}</textarea></label>
    <div data-weak></div>
    <label class="f"><span>备注</span><textarea name="notes" style="min-height:70px">${T.esc(s.notes || '')}</textarea></label>
    ${stu ? `<label class="check"><input type="checkbox" name="archived" ${s.archived ? 'checked' : ''}><span>已结课（归档，列表里不再显示）</span></label>` : ''}
    <p class="small faint">不要填写手机号、身份证号等敏感信息。数据只存在本机和你自己的私有仓库里。</p>`;
  const $ = (n) => f.querySelector(`[name="${n}"]`);
  const read = () => {
    s.name = $('name').value.trim(); s.grade = $('grade').value; s.region = $('region').value; s.school = $('school').value.trim();
    s.subjects = T.$$('[name="subj"]', f).filter((x) => x.checked).map((x) => x.value);
    s.rate = $('rate').value === '' ? null : +$('rate').value; s.schedule = $('schedule').value.trim();
    s.goal = $('goal').value.trim(); s.level = $('level').value; s.notes = $('notes').value;
    if ($('archived')) s.archived = $('archived').checked;
    T.$$('[data-ver]', f).forEach((x) => { s.versions[x.dataset.ver] = x.value; });
  };
  const drawCourses = () => {
    read();
    const cs = T.coursesOf(s);
    f.querySelector('[data-vers]').innerHTML = cs.map((cid) => { const c = KB.course(cid); return `<label class="f"><span>${c.name}教材</span><select data-ver="${cid}">${opt(c.versions, s.versions[cid] || c.versions[0])}</select></label>`; }).join('');
    const box = f.querySelector('[data-weak]');
    box.innerHTML = cs.length ? `<div class="small muted" style="margin-bottom:6px">薄弱知识点（点选，红星是福建常考）</div>` + cs.map((cid) => {
      const c = KB.course(cid);
      return `<details ${cs.length === 1 ? 'open' : ''} style="margin-bottom:8px"><summary style="cursor:pointer;min-height:36px">${c.name}${s.weak.filter((k) => k.startsWith(cid + '.')).length ? `（已选 ${s.weak.filter((k) => k.startsWith(cid + '.')).length}）` : ''}</summary>
        ${c.units.map((u) => `<div style="margin:8px 0 4px" class="small faint">${T.esc(u.name)}</div><div class="chips">${u.kps.map((k) => `<button type="button" class="chip ${s.weak.includes(k.id) ? 'on' : ''}" data-kp="${k.id}">${T.esc(k.name)}${k.star ? '<span class="star">★</span>' : ''}</button>`).join('')}</div>`).join('')}</details>`;
    }).join('') : '';
  };
  f.addEventListener('change', (e) => { if (e.target.name === 'grade' || e.target.name === 'subj') drawCourses(); });
  f.addEventListener('click', (e) => {
    const b = e.target.closest('[data-kp]'); if (!b) return;
    const id = b.dataset.kp; s.weak = s.weak.includes(id) ? s.weak.filter((x) => x !== id) : [...s.weak, id];
    b.classList.toggle('on');
  });
  drawCourses();
  T.modal({
    title: stu ? '编辑学生' : '添加学生', body: f,
    foot: [{ label: '取消' }, {
      label: '保存', cls: 'pri', onClick: async () => {
        read();
        if (!s.name) { T.toast('写一个称呼'); return false; }
        if (!s.subjects.length) { T.toast('至少选一个科目'); return false; }
        const cs = T.coursesOf(s); Object.keys(s.versions).forEach((k) => { if (!cs.includes(k)) delete s.versions[k]; });
        const rec = await S.put('students', s); T.toast('已保存'); onSave && onSave(rec);
      },
    }],
  });
  setTimeout(() => { if (!stu) $('name').focus(); }, 50);
};

/* ---------- 给 Claude Code 的学情摘要 ---------- */
T.studentBrief = (s) => {
  const cs = T.coursesOf(s);
  const lines = [`学生：${s.name}（${s.grade}，${s.region || ''}${s.school ? ' ' + s.school : ''}）`, `科目与教材：${cs.map((c) => `${T.courseName(c)}（${T.versionOf(s, c) || '教材未填'}）`).join('、') || '未填'}`];
  if (s.goal) lines.push('目标：' + s.goal);
  if (s.level) lines.push('学情：' + s.level.replace(/\n+/g, '；'));
  if ((s.weak || []).length) lines.push('薄弱知识点：' + s.weak.map((k) => KB.kpName(k)).filter(Boolean).join('、'));
  const ls = S.lessonsOf(s.id).filter((l) => l.status === 'done').slice(0, 4);
  if (ls.length) lines.push('最近上过：' + ls.map((l) => `${l.date || ''} ${l.topic || ''}${l.summary ? `（${l.summary.replace(/\n+/g, ' ').slice(0, 60)}）` : ''}`).join('；'));
  const mk = S.mistakesOf(s.id);
  if (mk.length) lines.push(`错题本：${mk.length} 道（${[...new Set(mk.flatMap((m) => m.q.kps || []))].slice(0, 8).map((k) => KB.kpName(k)).filter(Boolean).join('、')}）`);
  lines.push(`学生 ID：${s.id}`);
  return lines.join('\n');
};

/* ---------- 列表 ---------- */
T.views.students = {
  title: '学生',
  render(el, param) {
    let showArch = false;
    const draw = () => {
      const all = S.list('students').sort((a, b) => (a.name || '').localeCompare(b.name || '', 'zh'));
      const list = all.filter((s) => showArch || !s.archived), arch = all.filter((s) => s.archived).length;
      const up = T.upcoming();
      el.innerHTML = `<div class="page-head"><div><h1>学生</h1><div class="sub">${list.length} 位${arch ? `，另有 ${arch} 位已结课` : ''}</div></div>
        <div class="actions">${arch ? `<button class="btn ghost" type="button" data-arch>${showArch ? '隐藏已结课' : '显示已结课'}</button>` : ''}<button class="btn pri" type="button" data-new>${T.icon('plus', 18)} 添加学生</button></div></div>
        ${list.length ? `<div class="grid-cards">${list.map((s) => {
          const ls = S.lessonsOf(s.id), nx = up.find((l) => l.studentId === s.id), done = ls.filter((l) => l.status === 'done').length, mk = S.mistakesOf(s.id).length;
          return `<a class="card" href="#s-${s.id}" style="display:grid;gap:8px">
            <div class="row"><h3 style="flex:1">${T.esc(s.name)}</h3>${s.archived ? '<span class="chip">已结课</span>' : ''}</div>
            <div class="chips">${s.grade ? `<span class="chip">${T.esc(s.grade)}</span>` : ''}${(s.subjects || []).map((x) => `<span class="chip ${x === '数学' ? 'm' : 'p'}">${x}</span>`).join('')}${s.region ? `<span class="chip">${T.esc(s.region)}</span>` : ''}</div>
            <div class="small muted">${nx ? `下次课：${T.relDay(nx.date)}${nx.time ? ' ' + T.esc(nx.time) : ''} · ${T.esc(nx.topic || '')}` : '没有排课'}</div>
            <div class="small faint">已上 ${done} 节${mk ? ` · 错题 ${mk} 道` : ''}${s.schedule ? ' · ' + T.esc(s.schedule) : ''}</div></a>`;
        }).join('')}</div>` : `<div class="empty"><h3>还没有学生</h3><p>添加学生后，备课和错题本都会按学生整理。</p><div class="row"><button class="btn pri" type="button" data-new>添加学生</button></div></div>`}`;
    };
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-new]')) T.editStudent(null, { onSave: (r) => T.go('s-' + r.id) });
      if (e.target.closest('[data-arch]')) { showArch = !showArch; draw(); }
    });
    draw();
    if (param === 'new') { history.replaceState(null, '', '#students'); T.editStudent(null, { onSave: (r) => T.go('s-' + r.id) }); }
    const off = S.on(() => T.refreshIfIdle(draw));
    return off;
  },
};

/* ---------- 详情 ---------- */
T.views.s = {
  title: '学生',
  render(el, id) {
    const draw = () => {
      const s = S.get('students', id);
      if (!s) { el.innerHTML = '<div class="empty"><h3>找不到这位学生</h3><p>可能已被删除，或还没同步到这台设备。</p><div class="row"><a class="btn" href="#students">回到学生列表</a></div></div>'; return; }
      const cs = T.coursesOf(s), ls = S.lessonsOf(s.id), done = ls.filter((l) => l.status === 'done');
      const planned = ls.filter((l) => l.status !== 'done').sort(T.byWhen);
      const mins = (l) => +l.actualMin || +l.minutes || T.lessonMinutes(l) || 0;
      const month = T.today().slice(0, 7), mDone = done.filter((l) => (l.date || '').startsWith(month));
      const hrs = done.reduce((a, l) => a + mins(l), 0) / 60, mHrs = mDone.reduce((a, l) => a + mins(l), 0) / 60;
      const mk = S.mistakesOf(s.id).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      el.innerHTML = `
        <div class="page-head"><div><div class="small muted"><a href="#students">学生</a> ›</div><h1>${T.esc(s.name)}</h1>
          <div class="sub">${[s.grade, s.region, s.school].filter(Boolean).map(T.esc).join(' · ')}${s.archived ? ' · 已结课' : ''}</div></div>
          <div class="actions"><button class="btn" type="button" data-brief>${T.icon('copy', 18)} 复制学情</button><button class="btn" type="button" data-edit>${T.icon('edit', 18)} 编辑</button><a class="btn pri" href="#lessons-new:${s.id}">${T.icon('plus', 18)} 新建备课</a></div></div>
        <div class="cols"><div>
          <div class="sec-title"><h2>课程</h2><span class="small muted">${planned.length} 节待上 · ${done.length} 节已上</span></div>
          ${ls.length ? `<div>${planned.concat(done).map((l) => T.lcardHTML(l, { showStudent: false })).join('')}</div>` : '<p class="muted small">还没有课。</p>'}
          <div class="sec-title"><h2>错题本</h2><span class="small muted">${mk.length} 道（按最近一次结果：✗ 错、△ 半对）</span>${mk.length ? '<button class="btn sm" type="button" data-mklesson style="margin-left:auto">用错题组一节练习课</button>' : ''}</div>
          ${mk.length ? mk.map((m) => `<div class="qcard"><div class="row"><span class="chip ${m.mark === 'w' ? 'red' : 'amber'}">${m.mark === 'w' ? '✗ 错' : '△ 半对'}</span><span class="small muted">${T.esc(T.relDay(m.date))}</span><button class="btn sm ghost" type="button" data-showq="${m.q.id}" style="margin-left:auto">看答案</button></div><div class="clip">${T.qHTML(m.q, { meta: true })}</div></div>`).join('') : '<p class="muted small">上课时在题目页点 ✗ 或 △，这里会自动收集。</p>'}
        </div><div class="stack">
          <div class="card"><dl class="kv">
            <dt>年级</dt><dd>${T.esc(s.grade || '—')}</dd>
            <dt>科目教材</dt><dd>${cs.map((c) => `${T.esc(T.courseName(c))}：${T.esc(T.versionOf(s, c) || '未填')}`).join('<br>') || '—'}</dd>
            <dt>上课时间</dt><dd>${T.esc(s.schedule || '—')}</dd>
            <dt>目标</dt><dd>${T.esc(s.goal || '—')}</dd>
            <dt>学情</dt><dd style="white-space:pre-wrap">${T.esc(s.level || '—')}</dd>
            ${s.notes ? `<dt>备注</dt><dd style="white-space:pre-wrap">${T.esc(s.notes)}</dd>` : ''}
          </dl></div>
          ${(s.weak || []).length ? `<div class="card"><b>薄弱知识点</b><div class="chips" style="margin-top:8px">${s.weak.map((k) => { const kp = KB.kp(k); return kp ? `<span class="chip red">${T.esc(kp.name)}</span>` : ''; }).join('')}</div></div>` : ''}
          <div class="card"><b>课时</b><div class="stats" style="margin-top:10px">
            <div class="stat"><b>${done.length}</b><span>已上（节）</span></div>
            <div class="stat"><b>${T.P.fmt(hrs, 1)}</b><span>累计（小时）</span></div>
            <div class="stat"><b>${T.P.fmt(mHrs, 1)}</b><span>本月（小时）</span></div>
            ${s.rate ? `<div class="stat"><b>¥${Math.round(mHrs * s.rate)}</b><span>本月课时费</span></div>` : ''}
          </div><p class="small faint" style="margin-top:8px">按“结束上课”时记下的实际时长计算；没有记录的按计划时长。</p></div>
        </div></div>`;
    };
    T.bindGo(el);
    el.addEventListener('click', async (e) => {
      const s = S.get('students', id); if (!s) return;
      if (e.target.closest('[data-edit]')) T.editStudent(s);
      if (e.target.closest('[data-brief]')) T.copy(T.studentBrief(s));
      const sq = e.target.closest('[data-showq]');
      if (sq) { const q = S.get('questions', sq.dataset.showq); if (q) { const m = T.modal({ title: '题目与答案', wide: true, body: T.qHTML(q, { ans: true, meta: true }) }); T.hydrateImgs(m.body); } }
      if (e.target.closest('[data-mklesson]')) {
        const mk = S.mistakesOf(id); const byCourse = {};
        mk.forEach((m) => { (byCourse[m.q.course] = byCourse[m.q.course] || []).push(m.q.id); });
        const cid = Object.keys(byCourse).sort((a, b) => byCourse[b].length - byCourse[a].length)[0] || T.coursesOf(s)[0] || '';
        const qids = byCourse[cid] || [];
        const l = await S.put('lessons', { studentId: id, course: cid, date: '', time: '', minutes: 120, topic: '错题重做与讲评', goal: '把错题重新做一遍，讲清楚错因，再做变式。', status: 'plan',
          blocks: [{ id: T.uid(), type: 'practice', title: '错题重做', minutes: Math.max(20, qids.length * 6), body: '先独立重做，再对照讲解错因。', qids }, { id: T.uid(), type: 'summary', title: '小结错因', minutes: 10, body: '', qids: [] }], results: {} });
        T.toast(`已用 ${qids.length} 道${T.courseName(cid)}错题新建一节课`); T.go('l-' + l.id);
      }
    });
    draw(); T.hydrateImgs(el);
    const off = S.on(() => T.refreshIfIdle(() => { draw(); T.hydrateImgs(el); }));
    return off;
  },
};
})();
