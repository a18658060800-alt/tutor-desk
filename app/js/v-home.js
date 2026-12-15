/* 数理家教台 · 首页“今天”与各页共用的小部件 */
(() => {
'use strict';
const S = T.store;

/* ---------- 共用 ---------- */
T.BTYPES = [['lecture', '讲解'], ['example', '例题'], ['practice', '练习'], ['demo', '演示'], ['quiz', '小测'], ['summary', '小结'], ['homework', '作业']];
T.btName = (t) => (T.BTYPES.find((b) => b[0] === t) || [0, '环节'])[1];
T.QBLOCK = new Set(['example', 'practice', 'quiz', 'homework']);
T.BCOLOR = { lecture: 'var(--ink3)', example: 'var(--blue)', practice: 'var(--red)', demo: 'var(--teal)', quiz: 'var(--red)', summary: 'var(--ink2)', homework: 'var(--amber)' };
T.stuName = (id) => { const s = S.get('students', id); return s ? s.name : '（未指定学生）'; };
T.courseName = (cid) => (T.KB.course(cid) || {}).name || '';
T.lessonRes = (l) => { const r = { r: 0, h: 0, w: 0 }; Object.values(l.results || {}).forEach((m) => { if (r[m] !== undefined) r[m]++; }); return r; };
T.resHTML = (l) => { const r = T.lessonRes(l); if (!r.r && !r.h && !r.w) return ''; return `<span class="res"><span class="r">✓${r.r}</span><span class="h">△${r.h}</span><span class="w">✗${r.w}</span></span>`; };
T.lessonMinutes = (l) => (l.blocks || []).reduce((a, b) => a + (+b.minutes || 0), 0);
T.timebar = (l) => {
  const tot = Math.max(T.lessonMinutes(l), +l.minutes || 0, 1);
  return `<div class="timebar">${(l.blocks || []).map((b) => `<i style="width:${((+b.minutes || 0) / tot) * 100}%;background:${T.BCOLOR[b.type] || 'var(--ink3)'}" title="${T.esc(b.title || T.btName(b.type))} ${+b.minutes || 0} 分钟"></i>`).join('')}</div>`;
};
const byWhen = (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (a.time || '').localeCompare(b.time || '');
T.byWhen = byWhen;
T.upcoming = () => S.list('lessons').filter((l) => l.status !== 'done' && (!l.date || l.date >= T.today())).sort(byWhen);
T.recentDone = () => S.list('lessons').filter((l) => l.status === 'done').sort((a, b) => byWhen(b, a));
T.lcardHTML = (l, { showStudent = true } = {}) => {
  const d = T.parseYmd(l.date), qn = S.lessonQids(l).length;
  const late = l.status !== 'done' && l.date && l.date < T.today();
  return `<div class="item lcard click" data-go="l-${l.id}">
    <div class="d"><b>${d ? d.getDate() : '—'}</b><span>${d ? `${d.getMonth() + 1}月 ${T.WEEK[d.getDay()]}` : '未定'}</span></div>
    <div><div style="font-weight:600">${T.esc(l.topic || '（未命名的课）')}</div>
      <div class="small muted">${showStudent ? T.esc(T.stuName(l.studentId)) + ' · ' : ''}${T.esc(T.courseName(l.course))}${l.time ? ' · ' + T.esc(l.time) : ''}${qn ? ` · ${qn} 道题` : ''}${late ? ' · <span style="color:var(--amber)">日期已过，还没上</span>' : ''}</div></div>
    <div class="acts row">${l.status === 'done' ? T.resHTML(l) || '<span class="chip">已上完</span>' : `<a class="btn sm" href="#class-${l.id}">${T.icon('play', 16)} 上课</a>`}</div>
  </div>`;
};
/* 整行可点：data-go="hash"（行内的按钮、链接、输入框不受影响） */
T.bindGo = (root) => root.addEventListener('click', (e) => {
  if (e.target.closest('a, button, input, select, textarea, label')) return;
  const g = e.target.closest('[data-go]'); if (g && root.contains(g)) T.go(g.dataset.go);
});
T.syncHint = () => {
  const Y = T.sync;
  if (!Y.configured()) return `<div class="card"><b>数据只存在这台设备上</b><p class="small muted" style="margin-top:6px">设置同步后，iPad 和电脑上的 Claude Code 共用学生、备课和题库，也算一份备份。</p><div class="row" style="margin-top:10px"><a class="btn sm" href="#settings">${T.icon('sync', 16)} 设置同步</a></div></div>`;
  const st = Y.status();
  return `<div class="card"><div class="row"><b>同步</b><span class="small ${st.cls === 'err' ? '' : 'muted'}" style="${st.cls === 'err' ? 'color:var(--red)' : ''}">${T.esc(st.text)}</span></div><div class="row" style="margin-top:10px"><button class="btn sm" type="button" data-sync>${T.icon('sync', 16)} 立即同步</button></div></div>`;
};

/* 没网能不能上这节课：程序文件齐了没有（顶上的提示条管），用到的题图在不在本机 */
T.readyHTML = async (l) => {
  const st = T.offline.state;
  if (st !== 'ready' && st !== 'off') return '';
  const have = new Set(await S.imgKeys());
  const imgs = new Set(S.lessonQids(l).map((id) => S.get('questions', id)).filter((q) => q && q.img).map((q) => q.img));
  const lack = [...imgs].filter((id) => !have.has(id)).length;
  if (lack) return `<p class="small" style="color:var(--amber)">有 ${lack} 张题图还没下载到本机，上课前联网点一下同步</p>`;
  return st === 'ready' ? `<p class="small offok ready">没网也能上这节课${imgs.size ? `，${imgs.size} 张题图都在本机` : ''}</p>` : '';
};

const DECO = '<svg class="deco" viewBox="0 0 220 140" aria-hidden="true"><path d="M40 0v140M80 0v140M120 0v140M160 0v140M200 0v140M0 35h220M0 70h220M0 105h220" stroke="var(--grid)" stroke-width="1"/><path d="M28 134 C70 -14, 150 -14, 192 134" fill="none" stroke="var(--line2)" stroke-width="2"/><circle cx="110" cy="23" r="5" fill="var(--red)"/></svg>';
const greet = () => { const h = new Date().getHours(); return h < 5 ? '夜深了' : h < 11 ? '早上好' : h < 13 ? '中午好' : h < 18 ? '下午好' : '晚上好'; };

function hero(l) {
  const s = S.get('students', l.studentId);
  return `<div class="hero-lesson">${DECO}
    <div class="when">${T.icon('clock', 18)}<b>${T.relDay(l.date)}</b>${l.time ? T.esc(l.time) : ''}<span class="chip ${(T.KB.course(l.course) || {}).subj === '物理' ? 'p' : 'm'}">${T.esc(T.courseName(l.course) || '未选课程')}</span>${l.minutes ? `<span class="chip">${l.minutes} 分钟</span>` : ''}</div>
    <h2>${T.esc(l.topic || '（未命名的课）')}</h2>
    <div class="who">${T.esc(T.stuName(l.studentId))}${s && s.grade ? ` · ${T.esc(s.grade)}` : ''}</div>
    ${l.goal ? `<p class="muted">${T.texInline(l.goal)}</p>` : ''}
    ${(l.blocks || []).length ? `${T.timebar(l)}<div class="small muted">${l.blocks.map((b) => `${T.esc(b.title || T.btName(b.type))} ${+b.minutes || 0}′`).join(' · ')}</div>` : '<p class="small muted">还没有安排环节，打开备课添加。</p>'}
    <div data-ready="${l.id}"></div>
    <div class="row"><a class="btn pri" href="#class-${l.id}">${T.icon('play', 18)} 开始上课</a><a class="btn" href="#l-${l.id}">${T.icon('edit', 18)} 打开备课</a></div>
  </div>`;
}
const QA = () => `<div class="qa">
  <a href="#board">${T.icon('pen')}<b>白板</b><span>Apple Pencil 直接写</span></a>
  <a href="#demos">${T.icon('play')}<b>演示</b><span>${T.DEMOS.length} 个动态演示，初高中数理分开放</span></a>
  <a href="#import">${T.icon('camera')}<b>录入试卷</b><span>拍照框题，存进题库</span></a>
  <a href="#bank">${T.icon('stack')}<b>题库</b><span>${S.list('questions').length} 道题</span></a>
</div>`;

T.views.home = {
  title: '今天',
  render(el) {
    const draw = () => {
      const studs = S.list('students').filter((s) => !s.archived), lessons = S.list('lessons');
      if (!studs.length && !lessons.length) {
        el.innerHTML = `${T.offline.slot()}<div class="welcome"><div>
          <h1>欢迎使用数理家教台</h1>
          <p class="muted" style="margin-top:10px">初高中数学、物理一对一家教的工作台：学生档案、备课、福建当地试卷题库、课上互动演示和 Apple Pencil 白板。装到 iPad 主屏幕后，没网也能用。</p>
          <ol>
            <li><b>添加学生</b>：年级、教材版本、学情和薄弱点。</li>
            <li><b>设置同步</b>（建议）：连上你自己的私有 GitHub 仓库，iPad 和电脑数据互通。</li>
            <li><b>备课</b>：在这里排环节、从题库选题；也可以在电脑上让 Claude Code 生成讲解和题目，再同步过来。</li>
            <li><b>上课</b>：一题一页，Pencil 直接批注，勾 ✓ △ ✗ 自动形成错题本。上课时不需要联网，也不需要 Claude。</li>
          </ol>
          <div class="row" style="margin-top:18px"><a class="btn pri" href="#students-new">${T.icon('plus', 18)} 添加第一个学生</a><a class="btn" href="#settings">设置同步</a></div>
        </div>${QA()}</div>`;
        return;
      }
      const up = T.upcoming(), next = up[0], rest = up.slice(1, 8);
      const doneAll = T.recentDone(), done = doneAll.slice(0, 5), noNote = doneAll.filter((l) => !l.summary).slice(0, 3);
      const overdue = lessons.filter((l) => l.status !== 'done' && l.date && l.date < T.today()).sort(byWhen).slice(-3);
      el.innerHTML = `${T.offline.slot()}
        <div class="page-head"><div><h1>${greet()}</h1><div class="sub">${T.fmtDay(T.today())}${up.length ? ` · 接下来有 ${up.length} 节课` : ''}</div></div>
          <div class="actions"><a class="btn pri" href="#lessons-new">${T.icon('plus', 18)} 新建备课</a></div></div>
        <div class="cols"><div>
          ${next ? hero(next) : `<div class="empty"><h3>近期没有排课</h3><p>新建一节课，或在电脑上让 Claude Code 备课后同步过来。</p><div class="row"><a class="btn pri" href="#lessons-new">新建备课</a></div></div>`}
          ${rest.length ? `<div class="sec-title"><h2>之后的课</h2><a class="more" href="#lessons">全部备课 ›</a></div><div>${rest.map((l) => T.lcardHTML(l)).join('')}</div>` : ''}
          ${overdue.length ? `<div class="sec-title"><h2>日期已过、还没上的课</h2></div><div>${overdue.map((l) => T.lcardHTML(l)).join('')}</div>` : ''}
          ${done.length ? `<div class="sec-title"><h2>最近上完的课</h2></div><div>${done.map((l) => T.lcardHTML(l)).join('')}</div>` : ''}
        </div><div class="stack">
          <div><div class="sec-title"><h2>快捷</h2></div>${QA()}</div>
          ${noNote.length ? `<div><div class="sec-title"><h2>待补课后记录</h2></div>${noNote.map((l) => `<div class="item click" data-go="class-${l.id}"><div class="grow"><b>${T.esc(T.stuName(l.studentId))}</b> <span class="small muted">${T.esc(l.topic || '')} · ${T.relDay(l.date)}</span></div>${T.icon('right', 18)}</div>`).join('')}</div>` : ''}
          <div><div class="sec-title"><h2>学生</h2><a class="more" href="#students">全部 ›</a></div>
            ${studs.length ? studs.slice(0, 8).map((s) => { const nx = up.find((l) => l.studentId === s.id); return `<div class="item click" data-go="s-${s.id}"><div class="grow"><b>${T.esc(s.name)}</b> <span class="small muted">${T.esc(s.grade || '')}${(s.subjects || []).length ? ' · ' + s.subjects.join('、') : ''}</span></div><span class="small muted">${nx ? '下次 ' + T.relDay(nx.date) : ''}</span></div>`; }).join('') : '<p class="small muted">还没有学生。<a href="#students-new">添加</a></p>'}
          </div>
          ${T.syncHint()}
        </div></div>`;
      fillReady();
    };
    const fillReady = async () => {
      const x = T.$('[data-ready]', el), l = x && S.get('lessons', x.dataset.ready); if (!l) return;
      const h = await T.readyHTML(l); if (x.isConnected) x.innerHTML = h;
    };
    T.bindGo(el);
    el.addEventListener('click', (e) => { if (e.target.closest('[data-sync]')) T.sync.run(); });
    draw();
    const off1 = S.on(() => T.refreshIfIdle(draw)), off2 = T.sync.on(() => T.refreshIfIdle(draw)), off3 = T.offline.on(fillReady);
    return () => { off1(); off2(); off3(); };
  },
};
})();
