/* 数理家教台 · 演示库、单个演示全屏、白板、设置 */
(() => {
'use strict';
const S = T.store, KB = T.KB;
/* 返回上一页：应用内有上一页就后退，否则去 fallback */
T.back = (fallback) => { if (T.prevRoute) history.back(); else T.go(fallback); };

/* ---------- 挂载一个演示：左边画布，右边控件 ---------- */
T.mountDemo = (container, id, { ctrlHidden = false } = {}) => {
  const def = T.DEMOS.find((d) => d.id === id);
  const main = document.createElement('div'); main.className = 'demo-main' + (ctrlHidden ? ' ctrl-hidden' : '');
  main.innerHTML = '<div class="stage"></div><div class="ctrl"></div>';
  container.append(main);
  const stage = main.firstElementChild, ctrl = main.lastElementChild;
  let undo = null;
  if (!def) stage.innerHTML = '<p class="boot">找不到这个演示</p>';
  else {
    try {
      undo = def.mount(stage, ctrl);
      const sg = stage._stage, ck = T.P.check(ctrl, { label: '图上写出公式和数值', value: true, onChange: (v) => { sg.tagsOn = v; sg.draw(); } }); // 想先让学生自己写，就关掉
      ctrl.prepend(ck.el);
    } catch (e) { console.error(e); stage.innerHTML = `<p class="boot">演示出错：${T.esc(e.message)}</p>`; }
  }
  return {
    def, main, stage, ctrl,
    destroy() { try { if (undo) undo(); } catch (e) { console.error(e); } main.remove(); },
  };
};

/* ---------- 演示库 ---------- */
T.views.demos = {
  title: '演示',
  render(el) {
    el.innerHTML = `<div class="page-head"><div><h1>课堂演示</h1><div class="sub">${T.DEMOS.length} 个能拖、能调的动态演示，不联网也能用；上课时 Apple Pencil 可以直接在上面写。</div></div></div>
      <div class="demo-gal">${KB.courses.map((c) => {
        const ds = T.DEMOS.filter((d) => d.course === c.id); if (!ds.length) return '';
        return `<h2>${T.esc(c.name)}<span class="small muted">${ds.length} 个</span></h2><div class="grid-cards">${ds.map((d) => `<a class="dcard" href="#d-${d.id}"><div class="f">${T.math(d.formula)}</div><h3>${T.esc(d.title)}</h3><p>${T.esc(d.desc)}</p></a>`).join('')}</div>`;
      }).join('')}</div>`;
  },
};

/* ---------- 单个演示（全屏） ---------- */
T.views.d = {
  title: '演示', fs: true,
  render(el, id) {
    const def = T.DEMOS.find((d) => d.id === id);
    if (!def) { el.innerHTML = '<div class="empty" style="margin:60px auto;max-width:520px"><h3>找不到这个演示</h3><div class="row"><a class="btn" href="#demos">回到演示库</a></div></div>'; return null; }
    let hidden = false;
    el.innerHTML = `<div class="demo">
      <div class="fs-bar">
        <button class="icon-btn" type="button" data-back aria-label="返回">${T.icon('back')}</button>
        <h2>${T.esc(def.title)}</h2>
        <span class="spacer"></span>
        <div data-inkbar></div>
        <button class="btn sm" type="button" data-pen></button>
        <button class="btn sm" type="button" data-ctrl></button>
      </div></div>`;
    const box = T.$('.demo', el);
    const dm = T.mountDemo(box, id);
    const ink = new T.Ink(dm.stage, {});
    const bar = T.inkBar(ink); T.$('[data-inkbar]', el).append(bar);
    const chrome = () => {
      T.$('[data-pen]', el).innerHTML = ink.enabled ? `${T.icon('pen', 18)} 笔：写字` : `${T.icon('hand', 18)} 笔：拖图`;
      T.$('[data-pen]', el).title = ink.enabled ? 'Apple Pencil 现在用来批注；点一下改成用笔拖动图形' : 'Apple Pencil 现在用来拖动图形；点一下改回批注';
      T.$('[data-ctrl]', el).innerHTML = `${T.icon('sliders', 18)} ${hidden ? '显示控件' : '收起控件'}`;
      bar.hidden = !ink.enabled;
    };
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-back]')) T.back('demos');
      if (e.target.closest('[data-pen]')) { ink.enabled = !ink.enabled; chrome(); }
      if (e.target.closest('[data-ctrl]')) { hidden = !hidden; dm.main.classList.toggle('ctrl-hidden', hidden); chrome(); }
    });
    chrome();
    return () => { bar.destroy(); ink.destroy(); dm.destroy(); };
  },
};

/* ---------- 白板 ---------- */
const BGS = [['grid', '方格'], ['axes', '坐标系'], ['lines', '横线'], ['blank', '空白']];
T.views.board = {
  title: '白板', fs: true,
  render(el) {
    el.innerHTML = `<div class="board">
      <div class="fs-bar">
        <button class="icon-btn" type="button" data-back aria-label="返回">${T.icon('back')}</button>
        <button class="btn sm" type="button" data-bg></button>
        <div data-inkbar></div>
        <div class="grp">
          <button class="btn sm" type="button" data-q title="放一道题">${T.icon('stack', 18)}<span class="lbl"> 放一道题</span></button>
          <button class="icon-btn" type="button" data-prev aria-label="上一页">${T.icon('left')}</button>
          <span class="small num" data-pn style="min-width:3em;text-align:center"></span>
          <button class="icon-btn" type="button" data-next aria-label="下一页">${T.icon('right')}</button>
          <button class="btn sm" type="button" data-new title="新页">${T.icon('plus', 18)}<span class="lbl"> 新页</span></button>
          <button class="icon-btn" type="button" data-delp aria-label="删掉这一页" title="删掉这一页">${T.icon('trash')}</button>
        </div>
      </div>
      <div class="board-area"><canvas class="bgc"></canvas><div class="board-q" hidden></div></div>
    </div>`;
    const area = T.$('.board-area', el), bgc = T.$('canvas.bgc', area), qbox = T.$('.board-q', area);
    const ink = new T.Ink(area, { board: true, mouse: true, color: 0 });
    const bar = T.inkBar(ink, { noMouse: !T.isTouch }); T.$('[data-inkbar]', el).append(bar);
    const newPage = (bg = 'grid', qid = '') => ({ id: T.uid(), bg, qid, strokes: [] });
    let B = { pages: [newPage()], cur: 0 }, ready = false;
    const sess = {};
    const page = () => B.pages[B.cur];
    const save = T.debounce(() => { if (!ready) return; page().strokes = ink.strokes; S.kvSet('board', B); }, 800);

    const drawBg = () => {
      const r = area.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2.5), W = r.width, H = r.height;
      if (!W || !H) return;
      bgc.width = Math.round(W * dpr); bgc.height = Math.round(H * dpr);
      const c = bgc.getContext('2d'), K = T.P.cssColors(), bg = page().bg;
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      const line = (x0, y0, x1, y1) => { c.moveTo(x0, y0); c.lineTo(x1, y1); };
      if (bg === 'grid' || bg === 'axes') {
        const s = 32, ox = bg === 'axes' ? Math.round(W / 2 / s) * s : 0, oy = bg === 'axes' ? Math.round(H / 2 / s) * s : 0;
        for (const major of [false, true]) {
          c.strokeStyle = major ? K.line : K.grid; c.lineWidth = 1; c.beginPath();
          for (let x = ox % s, i = Math.round((x - ox) / s); x <= W; x += s, i++) if ((i % 5 === 0) === major) line(Math.round(x) + .5, 0, Math.round(x) + .5, H);
          for (let y = oy % s, i = Math.round((y - oy) / s); y <= H; y += s, i++) if ((i % 5 === 0) === major) line(0, Math.round(y) + .5, W, Math.round(y) + .5);
          c.stroke();
        }
        if (bg === 'axes') {
          c.strokeStyle = c.fillStyle = K.ink2; c.lineWidth = 1.5; c.beginPath();
          line(12, oy + .5, W - 14, oy + .5); line(ox + .5, H - 12, ox + .5, 14); c.stroke();
          c.beginPath(); c.moveTo(W - 6, oy + .5); c.lineTo(W - 18, oy - 5); c.lineTo(W - 18, oy + 6); c.closePath(); c.fill();
          c.beginPath(); c.moveTo(ox + .5, 6); c.lineTo(ox - 5, 18); c.lineTo(ox + 6, 18); c.closePath(); c.fill();
          c.font = `italic 17px ${K.serif}`; c.textBaseline = 'middle';
          c.fillText('x', W - 22, oy + 16); c.fillText('y', ox + 12, 18); c.fillText('O', ox - 18, oy + 16);
          c.font = `12px ${K.sans}`; c.textAlign = 'center'; c.fillStyle = K.ink3;
          for (let x = ox + s, k = 1; x < W - 30; x += s, k++) c.fillText(k, x, oy + 14);
          for (let x = ox - s, k = -1; x > 20; x -= s, k--) c.fillText(k, x, oy + 14);
          c.textAlign = 'right';
          for (let y = oy - s, k = 1; y > 30; y -= s, k++) c.fillText(k, ox - 6, y);
          for (let y = oy + s, k = -1; y < H - 14; y += s, k--) c.fillText(k, ox - 6, y);
        }
      } else if (bg === 'lines') {
        c.strokeStyle = K.line; c.lineWidth = 1; c.beginPath();
        for (let y = 60; y <= H; y += 44) line(0, y + .5, W, y + .5);
        c.stroke();
      }
    };
    const drawQ = () => {
      const q = page().qid ? S.get('questions', page().qid) : null;
      qbox.hidden = !q;
      qbox.innerHTML = q ? `<button class="icon-btn qx no-ink" type="button" data-qx aria-label="收起题目" title="收起题目">${T.icon('x', 18)}</button>${T.qHTML(q)}` : '';
      if (q) T.hydrateImgs(qbox);
    };
    const chrome = () => {
      const bg = BGS.find((b) => b[0] === page().bg) || BGS[0];
      T.$('[data-bg]', el).innerHTML = `${T.icon('grid', 18)} ${bg[1]}`;
      T.$('[data-pn]', el).textContent = `${B.cur + 1} / ${B.pages.length}`;
      T.$('[data-prev]', el).disabled = B.cur === 0;
      T.$('[data-next]', el).disabled = B.cur === B.pages.length - 1;
    };
    const show = (i) => {
      if (ready) { sess[page().id] = ink.dump(); page().strokes = ink.strokes; }
      B.cur = T.clamp(i, 0, B.pages.length - 1);
      ink.load(sess[page().id] || { strokes: page().strokes || [] });
      drawBg(); drawQ(); chrome(); save();
    };
    ink.on(() => save());
    const ro = new ResizeObserver(drawBg); ro.observe(area);
    const mq = matchMedia('(prefers-color-scheme: dark)'); mq.addEventListener('change', drawBg);

    el.addEventListener('click', async (e) => {
      const t = e.target;
      if (t.closest('[data-back]')) { T.back('home'); return; }
      if (t.closest('[data-bg]')) { const i = BGS.findIndex((b) => b[0] === page().bg); page().bg = BGS[(i + 1) % BGS.length][0]; drawBg(); chrome(); save(); return; }
      if (t.closest('[data-prev]')) { show(B.cur - 1); return; }
      if (t.closest('[data-next]')) { show(B.cur + 1); return; }
      if (t.closest('[data-new]')) { sess[page().id] = ink.dump(); page().strokes = ink.strokes; B.pages.splice(B.cur + 1, 0, newPage(page().bg)); ready = false; show(B.cur + 1); ready = true; save(); return; }
      if (t.closest('[data-delp]')) {
        if (ink.strokes.length && !(await T.confirm('删掉这一页和上面的笔迹？', { ok: '删掉', danger: true }))) return;
        if (B.pages.length === 1) { B.pages = [newPage(page().bg)]; B.cur = 0; } else { B.pages.splice(B.cur, 1); B.cur = Math.min(B.cur, B.pages.length - 1); }
        ready = false; show(B.cur); ready = true; save(); return;
      }
      if (t.closest('[data-qx]')) { page().qid = ''; drawQ(); save(); return; }
      if (t.closest('[data-q]')) {
        T.pickQuestions({
          onPick: (ids) => {
            sess[page().id] = ink.dump(); page().strokes = ink.strokes;
            let first = -1;
            ids.forEach((qid) => {
              if (first < 0 && !page().qid) { page().qid = qid; first = B.cur; return; }
              B.pages.push(newPage(page().bg, qid)); if (first < 0) first = B.pages.length - 1;
            });
            ready = false; show(first < 0 ? B.cur : first); ready = true; save();
            if (ids.length > 1) T.toast(`${ids.length} 道题，每道一页`);
          },
        });
      }
    });
    const onKey = (e) => {
      const a = document.activeElement;
      if (T.$('#modal-root').children.length || (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName))) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) ink.redo(); else ink.undo(); }
      else if (e.key === 'ArrowRight' || e.key === 'PageDown') show(B.cur + 1);
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') show(B.cur - 1);
    };
    document.addEventListener('keydown', onKey);
    let dead = false;
    S.kvGet('board').then((b) => {
      if (dead) return;
      if (b && Array.isArray(b.pages) && b.pages.length) B = { pages: b.pages.map((p) => ({ ...newPage(), ...p })), cur: T.clamp(b.cur || 0, 0, b.pages.length - 1) };
      show(B.cur); ready = true;
    });
    return () => {
      dead = true;
      if (ready) { page().strokes = ink.strokes; save.flush(); }
      document.removeEventListener('keydown', onKey); mq.removeEventListener('change', drawBg); ro.disconnect();
      bar.destroy(); ink.destroy();
    };
  },
};

/* ---------- 设置 ---------- */
const blobToDataURL = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
const dataURLToBlob = async (u) => (await fetch(u)).blob();
const fmtBytes = (n) => (n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.round(n / 1e3) + ' KB');

T.views.settings = {
  title: '设置',
  render(el) {
    const Y = T.sync;
    let msg = '', msgCls = '', draft = null; // draft：还没保存的输入，重画时保留
    const draw = () => {
      const c = draft || Y.cfg || {}, st = Y.status();
      const n = (col) => S.list(col).length;
      el.innerHTML = `
        <div class="page-head"><div><h1>设置</h1><div class="sub">同步、备份、安装到 iPad 主屏幕</div></div></div>
        <div class="cols"><div class="stack">
          <section class="card form">
            <div class="row"><h2 style="flex:1">同步（GitHub 私有仓库）</h2><span class="chip ${st.cls === 'ok' ? 'p' : st.cls === 'err' ? 'red' : st.cls === 'warn' ? 'amber' : ''}">${T.esc(st.text)}</span></div>
            <p class="small muted">iPad 和电脑各存一份数据，联网时通过你自己的私有仓库合并；电脑上 Claude Code 备好的课和题也从这里传到 iPad。上课不需要联网。令牌只存在这台设备上，只发给 api.github.com。</p>
            <div class="two">
              <label class="f"><span>GitHub 用户名</span><input type="text" name="owner" autocapitalize="off" autocomplete="off" spellcheck="false" value="${T.esc(c.owner || Y.defaultOwner())}"></label>
              <label class="f"><span>数据仓库名</span><input type="text" name="repo" autocapitalize="off" autocomplete="off" spellcheck="false" value="${T.esc(c.repo || 'tutor-desk-data')}"></label>
            </div>
            <label class="f"><span>访问令牌（fine-grained token）</span><input type="password" name="token" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…" value="${T.esc(c.token || '')}"></label>
            <details><summary style="cursor:pointer;min-height:32px" class="small muted">高级：分支</summary><label class="f" style="margin-top:8px"><span>分支</span><input type="text" name="branch" autocapitalize="off" value="${T.esc(c.branch || 'main')}"></label></details>
            <div class="row">
              <button class="btn" type="button" data-test>测试连接</button>
              <button class="btn pri" type="button" data-save>保存</button>
              ${Y.configured() ? `<button class="btn" type="button" data-run ${Y.busy ? 'disabled' : ''}>${T.icon('sync', 18)} 立即同步</button>` : ''}
            </div>
            ${msg ? `<p class="small" style="color:${msgCls === 'err' ? 'var(--red)' : msgCls === 'warn' ? 'var(--amber)' : 'var(--teal)'}">${T.esc(msg)}</p>` : ''}
          </section>
          <section class="card">
            <h2>怎么生成令牌</h2>
            <ol class="small muted" style="margin:10px 0 0;padding-left:20px;line-height:1.85">
              <li>在 github.com 登录，点右上角头像 → <b>Settings</b> → 左栏最下面 <b>Developer settings</b> → <b>Personal access tokens</b> → <b>Fine-grained tokens</b> → <b>Generate new token</b>。</li>
              <li>名字随便写（例如“家教台 iPad”），有效期选一年；到期后再生成一个填进来就行。</li>
              <li><b>Repository access</b> 选 <b>Only select repositories</b>，只勾数据仓库（${T.esc(c.repo || 'tutor-desk-data')}）。</li>
              <li><b>Permissions</b> → <b>Repository permissions</b> → <b>Contents</b> 选 <b>Read and write</b>，其他不用动。</li>
              <li>点 <b>Generate token</b>，复制 <code>github_pat_</code> 开头的那一串，粘到上面，点“测试连接”再“保存”。</li>
            </ol>
            <p class="small faint" style="margin-top:8px">令牌相当于这个仓库的钥匙：别发给别人，也别写进公开的地方。手机丢了或怀疑泄露，到同一个页面把它删掉即可。</p>
          </section>
        </div><div class="stack">
          <section class="card">
            <h2>装到 iPad 主屏幕</h2>
            <ol class="small muted" style="margin:10px 0 0;padding-left:20px;line-height:1.85">
              <li>用 iPad 上的 Safari 打开这个网址。</li>
              <li>点地址栏旁的“分享”按钮 → <b>添加到主屏幕</b>（如有“作为网页 App 打开”请保持打开）。</li>
              <li>以后都从主屏幕的图标打开。第一次打开时连着网，等首页顶上的进度条走完，之后没网也能用。</li>
            </ol>
            <p class="small faint" style="margin-top:8px">主屏幕图标里和 Safari 里是两份数据，<b>学生和令牌都填在从图标打开的那个里</b>。装到主屏幕后，iPad 不会自动清理这里的数据；再加上同步，换设备也能找回。</p>
          </section>
          <section class="card">
            <h2>本机数据</h2>
            <div class="stats" style="margin:12px 0">
              <div class="stat"><b>${n('students')}</b><span>学生</span></div>
              <div class="stat"><b>${n('lessons')}</b><span>课</span></div>
              <div class="stat"><b>${n('questions')}</b><span>题</span></div>
              <div class="stat"><b data-usage>…</b><span>占用空间</span></div>
            </div>
            <p class="small muted" data-persist></p>
            <div class="row" style="margin-top:10px">
              <button class="btn" type="button" data-export>${T.icon('download', 18)} 导出备份</button>
              <button class="btn" type="button" data-import>${T.icon('upload', 18)} 从备份恢复</button>
            </div>
            <p class="small faint" style="margin-top:8px">备份是一个 .json 文件，含学生、课程、题目和图片。恢复时按“每条取较新者”合并，不会覆盖更新的内容。</p>
          </section>
          <section class="card">
            <h2 style="margin-bottom:10px">离线和更新</h2>
            ${T.offline.slot(true)}
            <p class="small faint" style="margin-top:8px">每次打开都会把离线要用的文件逐个核对一遍，缺了会自动补。出门上课前看这里一眼就放心。</p>
            <div class="row" style="margin-top:10px"><button class="btn" type="button" data-update>检查更新</button></div>
          </section>
          <section class="card">
            <h2>清空这台设备</h2>
            <p class="small muted" style="margin:6px 0 10px">删除本机的全部数据和同步设置。已经同步到私有仓库的不受影响，重新填令牌同步就能拿回来。</p>
            <button class="btn red" type="button" data-wipe>${T.icon('trash', 18)} 清空本机数据</button>
          </section>
        </div></div>`;
      fillInfo();
    };
    const fillInfo = async () => {
      try { if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); const u = T.$('[data-usage]', el); if (u) u.textContent = fmtBytes(e.usage || 0); } } catch { /* 不支持 */ }
      const p = T.$('[data-persist]', el);
      if (p) {
        let ok = false; try { ok = !!(navigator.storage && navigator.storage.persisted && await navigator.storage.persisted()); } catch { ok = false; }
        p.innerHTML = ok ? '浏览器已同意长期保存本机数据。' : '浏览器还没答应长期保存（空间紧张时可能被清理）。装到主屏幕、开启同步最稳妥。';
      }
    };
    const form = () => {
      const v = (n) => (T.$(`[name="${n}"]`, el).value || '').trim();
      draft = { owner: v('owner'), repo: v('repo'), token: v('token'), branch: v('branch') || 'main' };
      return draft;
    };
    const say = (m, cls = '') => { msg = m; msgCls = cls; draw(); };
    el.addEventListener('input', (e) => { if (e.target.closest('.form')) form(); }); // 边填边记，重画时不丢
    el.addEventListener('click', async (e) => {
      const t = e.target;
      if (t.closest('[data-test]')) {
        const c = form(); if (!c.owner || !c.repo || !c.token) { say('三项都要填', 'err'); return; }
        t.closest('button').disabled = true;
        try { const r = await Y.test(c); say(r, /公开/.test(r) ? 'warn' : ''); } catch (err) { say(err.message || String(err), 'err'); }
        return;
      }
      if (t.closest('[data-save]')) {
        const c = form();
        if (c.token && !/^(github_pat_|ghp_)/.test(c.token)) { say('令牌应该以 github_pat_ 开头，检查一下是不是复制全了', 'err'); return; }
        await Y.save(c); draft = null;
        say(Y.configured() ? '已保存，开始同步…' : '已保存（还没填全，暂不同步）');
        if (Y.configured()) { await Y.run(); msg = ''; draw(); }
        return;
      }
      if (t.closest('[data-run]')) { await Y.run(); return; }
      if (t.closest('[data-export]')) {
        T.toast('正在打包…');
        const obj = S.exportAll(); const images = {};
        for (const q of S.list('questions')) if (q.img && !images[q.img]) { const b = await S.imgGet(q.img); if (b) images[q.img] = await blobToDataURL(b); }
        obj.images = images;
        T.download(`家教台备份-${T.today()}.json`, JSON.stringify(obj));
        return;
      }
      if (t.closest('[data-import]')) {
        const [f] = await T.pickFiles('application/json,.json'); if (!f) return;
        try {
          const obj = JSON.parse(await f.text());
          if (!obj || obj.app !== 'tutor-desk') throw new Error('这不是家教台的备份文件');
          const n = await S.importAll(obj); let m = 0;
          for (const [id, u] of Object.entries(obj.images || {})) { if (!(await S.imgGet(id))) { await S.imgPut(id, await dataURLToBlob(u)); m++; } }
          T.toast(`恢复了 ${n} 条记录${m ? `、${m} 张图片` : ''}`); draw();
        } catch (err) { T.toast('恢复失败：' + (err.message || err), 4000); }
        return;
      }
      if (t.closest('[data-update]')) {
        try { const r = await T.offline.update(); T.toast(r === 'new' ? '发现新版本，正在下载…' : r === 'latest' ? '已经是最新版本' : T.offline.text()); }
        catch { T.toast('现在检查不了，联网后再试'); }
        return;
      }
      if (t.closest('[data-wipe]')) {
        const dirty = S.dirty.size + S.imgPending.size;
        const ok = await T.confirm(`清空这台设备上的全部数据（学生、课程、题库、图片、同步设置）？${dirty ? `注意：还有 ${dirty} 处改动没同步上去，清空后就没了。` : ''}这一步不能撤销。`, { ok: '清空', danger: true, title: '清空本机数据' });
        if (!ok) return;
        await S.wipe(); T.toast('已清空'); setTimeout(() => location.reload(), 600);
      }
    });
    draw();
    const off1 = Y.on(() => T.refreshIfIdle(draw));
    return () => { off1(); };
  },
};
})();
