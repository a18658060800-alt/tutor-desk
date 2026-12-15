#!/usr/bin/env node
/* 数理家教台 · 电脑端工具（给 Claude Code 备课用，也可以自己在终端里敲）
   数据：私有仓库 tutor-desk-data 的本地克隆，默认在 ./data（环境变量 TD_DATA 可改）
     students.json · lessons/YYYY-MM.json · questions/YYYY-MM.json · img/<图片id>.jpg
   读写格式和 iPad 完全一致：这里直接在 vm 里加载 app/js 的同一份代码
   （序列化、按记录合并、id 生成、公式排版、知识点体系），两边不会各说各话。
   node tools/td.mjs help 看全部命令。 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'app');
const DATA = path.resolve(process.env.TD_DATA || path.join(ROOT, 'data'));
const OUT = path.join(ROOT, 'out');
const COLS = ['students', 'lessons', 'questions'];
const SHARD_RE = /^(students\.json|(lessons|questions)\/\d{4}-\d{2}\.json)$/;
const LOCAL = ['福州', '宁德', '霞浦'];

class Bail extends Error {}
const die = (msg) => { throw new Bail(msg); };
const say = (...a) => console.log(...a);
const rel = (p) => (path.relative(process.cwd(), p) || '.').replace(/\\/g, '/');
const firstLine = (s) => String(s || '').trim().split('\n').pop();

/* ================= 加载网页端的同一份代码 ================= */
const ctx = {
  console, setTimeout, clearTimeout, TextEncoder, TextDecoder, URL,
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  navigator: { onLine: false, maxTouchPoints: 0 },
};
ctx.window = ctx; ctx.self = ctx;
vm.createContext(ctx);
const runApp = (f) => vm.runInContext(fs.readFileSync(path.join(APP, f), 'utf8'), ctx, { filename: f });
for (const f of ['vendor/katex/katex.min.js', 'js/core.js', 'js/store.js', 'js/kb.js', 'js/v-home.js', 'js/v-students.js']) runApp(f);
const T = ctx.T, S = T.store, KB = T.KB;
for (const f of ['js/v-lessons.js', 'js/plot.js', 'js/demos-math.js', 'js/demos-phys.js']) { try { runApp(f); } catch { /* 只用到名单和备课指令，加载不了也不影响 */ } }
const DEMOS = ((T.DEMOS && T.DEMOS.length) ? T.DEMOS : scrapeDemos()).map((d) => ({ id: d.id, course: d.course, title: d.title, kps: d.kps || [], desc: d.desc || '', also: d.also || {}, cases: (d.cases || []).map(([id, name, , c]) => ({ id, name, course: c || d.course })) }));
const demoIn = (d, cid) => (d.course === cid ? d : d.also[cid] ? { ...d, ...d.also[cid] } : null); // 同一个演示可以放进两门课，名字和情形各不相同
const demoName = (b, cid) => { const d = DEMOS.find((x) => x.id === b.demo), c = d && d.cases.find((x) => x.id === b.case); return d ? (demoIn(d, cid) || d).title + (c ? ' · ' + c.name : '') : '?'; };
function scrapeDemos() {
  const out = [];
  for (const f of ['demos-math.js', 'demos-phys.js']) {
    const src = fs.readFileSync(path.join(APP, 'js', f), 'utf8');
    for (const m of src.matchAll(/id: '([\w-]+)', course: '(\w+)', title: '([^']+)'/g)) out.push({ id: m[1], course: m[2], title: m[3] });
  }
  return out;
}
const BTYPES = new Map(T.BTYPES);
const QBLOCK = T.QBLOCK;

/* ================= 数据：直接用 store.js 的内存表 ================= */
const db = S.mem;
const touched = new Set();
const live = (col) => S.list(col);
const get = (col, id) => S.get(col, id);

function ensureData() {
  if (!fs.existsSync(DATA)) die(`还没有数据目录 ${rel(DATA)}：先运行 node tools/td.mjs init <GitHub用户名>/tutor-desk-data`);
}
function shardFiles() {
  const out = [];
  if (fs.existsSync(path.join(DATA, 'students.json'))) out.push('students.json');
  for (const d of ['lessons', 'questions']) {
    const dir = path.join(DATA, d);
    if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).sort()) if (/^\d{4}-\d{2}\.json$/.test(f)) out.push(`${d}/${f}`);
  }
  return out;
}
let loaded = false;
function load() {
  ensureData();
  for (const c of COLS) db[c].clear();
  for (const f of shardFiles()) {
    let recs;
    try { recs = S.parseShard(fs.readFileSync(path.join(DATA, f), 'utf8')); }
    catch (e) { die(`${f} 不是合法的 JSON（${e.message}）。里面要是有 <<<<<<< 冲突标记，先运行 node tools/td.mjs pull`); }
    for (const r of Object.values(recs)) if (r && r.id && db[r.col]) db[r.col].set(r.id, r);
  }
  loaded = true;
}
/* 与 store.js 的 S.put / S.remove 同样的规则：updatedAt 只增不减，删除留墓碑 */
function put(col, data) {
  const now = Date.now();
  const prev = data.id ? db[col].get(data.id) : null;
  const rec = { ...(prev || {}), ...data, col, id: data.id || T.uid() };
  rec.createdAt = (prev && prev.createdAt) || data.createdAt || now;
  rec.updatedAt = Math.max(now, ((prev && prev.updatedAt) || 0) + 1);
  delete rec.deleted;
  for (const k of Object.keys(rec)) if (rec[k] === undefined) delete rec[k];
  db[col].set(rec.id, rec);
  touched.add(S.shardOf(rec));
  return rec;
}
function remove(col, id) {
  const prev = db[col].get(id); if (!prev) return;
  const rec = { id, col, createdAt: prev.createdAt, updatedAt: Math.max(Date.now(), (prev.updatedAt || 0) + 1), deleted: true };
  db[col].set(id, rec);
  touched.add(S.shardOf(rec));
}
function save(msg) {
  for (const p of touched) {
    const recs = {};
    for (const c of COLS) for (const r of db[c].values()) if (S.shardOf(r) === p) recs[r.id] = r;
    const file = path.join(DATA, p);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, S.serialize(recs));
  }
  touched.clear();
  if (isRepo()) commitAll(msg);
}

/* ================= git ================= */
const isRepo = () => fs.existsSync(path.join(DATA, '.git'));
function needRepo() { ensureData(); if (!isRepo()) die(`${rel(DATA)} 不是 git 仓库：先运行 node tools/td.mjs init <GitHub用户名>/tutor-desk-data`); }
function gitRaw(args, buf = false) {
  const r = spawnSync('git', args, { cwd: DATA, encoding: buf ? 'buffer' : 'utf8', maxBuffer: 1 << 30, windowsHide: true });
  if (r.error) die('找不到 git：先安装 Git for Windows');
  return r;
}
function git(args) {
  const r = gitRaw(args);
  if (r.status !== 0) { const e = new Bail(`git ${args[0]} 失败：${firstLine(r.stderr)}`); e.stderr = r.stderr; throw e; }
  return r.stdout;
}
const gitOk = (args) => gitRaw(args).status === 0;
const rev = (r) => git(['rev-parse', r]).trim();
const isAncestor = (a, b) => gitOk(['merge-base', '--is-ancestor', a, b]);
const blobAt = (r, f) => { const x = gitRaw(['show', `${r}:${f}`], true); return x.status === 0 ? x.stdout : null; };
function commitAll(msg) {
  git(['add', '-A']);
  if (gitOk(['diff', '--cached', '--quiet'])) return false;
  const r = gitRaw(['commit', '-q', '-m', msg]);
  if (r.status !== 0) {
    // 这台电脑没配 git 身份：数据仓库是私有的，用一个本地身份提交即可
    if (/tell me who you are|user\.(name|email)/i.test(r.stderr)) git(['-c', 'user.name=tutor-desk', '-c', 'user.email=tutor-desk@localhost', 'commit', '-q', '-m', msg]);
    else die(`git commit 失败：${firstLine(r.stderr)}`);
  }
  return true;
}
function currentBranch() { const r = gitRaw(['symbolic-ref', '--short', 'HEAD']); return r.status === 0 ? r.stdout.trim() : 'main'; }

/* 与远端合并：两边都改过时，分片文件按“每条记录取 updatedAt 较新者”合并（和 iPad 端同一个 S.merge），
   图片只增不改，取存在的那份。不走 git 的文本合并，所以不会出现冲突标记。 */
function mergeDiverged(remote) {
  git(['branch', '-f', 'td-backup', 'HEAD']); // 万一出岔子，本机改动还在 td-backup 分支上
  const files = git(['diff', '--name-only', '-z', remote, 'HEAD']).split('\0').filter(Boolean);
  const out = new Map(); let n = 0;
  for (const f of files) {
    const lv = blobAt('HEAD', f), rv = blobAt(remote, f);
    if (SHARD_RE.test(f) && lv && rv) {
      let l, r;
      try { l = S.parseShard(lv.toString('utf8')); r = S.parseShard(rv.toString('utf8')); }
      catch (e) { die(`${f} 解析失败，没法自动合并（${e.message}）。本机改动在 td-backup 分支上`); }
      out.set(f, Buffer.from(S.serialize(S.merge(l, r).merged), 'utf8')); n++;
    } else out.set(f, lv || rv);
  }
  git(['reset', '--hard', '-q', remote]);
  for (const [f, buf] of out) {
    if (!buf) continue;
    const p = path.join(DATA, f);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, buf);
  }
  commitAll('td: 合并 iPad 端的改动');
  return n;
}
function syncRemote(doPush, msg) {
  needRepo();
  commitAll(msg || 'td: 电脑端改动');
  const br = currentBranch();
  for (let attempt = 0; attempt < 4; attempt++) {
    const f = gitRaw(['fetch', '--quiet', 'origin']);
    if (f.status !== 0) die(`连不上 GitHub（git fetch 失败）：${firstLine(f.stderr)}`);
    const remote = `origin/${br}`;
    const hasRemote = gitOk(['rev-parse', '--verify', '--quiet', remote + '^{commit}']);
    const hasHead = gitOk(['rev-parse', '--verify', '--quiet', 'HEAD^{commit}']);
    let merged = 0;
    if (hasRemote && hasHead) {
      const h = rev('HEAD'), r = rev(remote);
      if (h !== r) {
        if (isAncestor(h, r)) git(['merge', '--ff-only', '-q', remote]);
        else if (!isAncestor(r, h)) merged = mergeDiverged(remote);
      }
    } else if (hasRemote) git(['reset', '--hard', '-q', remote]);
    if (!doPush) return { merged, pushed: false };
    if (!gitOk(['rev-parse', '--verify', '--quiet', 'HEAD^{commit}'])) return { merged, pushed: false };
    if (hasRemote && rev('HEAD') === rev(remote)) return { merged, pushed: false };
    const p = gitRaw(['push', '--quiet', 'origin', `HEAD:${br}`]);
    if (p.status === 0) return { merged, pushed: true };
    if (!/reject|non-fast-forward|fetch first|stale/i.test(p.stderr)) die(`推送失败：${firstLine(p.stderr)}`);
  }
  die('推送一直被拒（远端一直在变），过一会儿再 push');
}
function gitInfo() {
  if (!isRepo()) return '（不是 git 仓库）';
  const br = currentBranch();
  const parts = [`分支 ${br}`];
  const r = gitRaw(['rev-list', '--left-right', '--count', `origin/${br}...HEAD`]);
  if (r.status === 0) { const [behind, ahead] = r.stdout.trim().split(/\s+/).map(Number); if (ahead) parts.push(`${ahead} 个提交还没 push`); if (behind) parts.push(`远端有 ${behind} 个新提交（pull）`); }
  const d = gitRaw(['status', '--porcelain']);
  if (d.status === 0 && d.stdout.trim()) parts.push('有未提交的改动');
  return `（${parts.join('，')}）`;
}

/* ================= 显示 ================= */
const courseName = (cid) => (KB.course(cid) || {}).name || cid || '未定';
const kpNames = (ids) => (ids || []).map((k) => KB.kpName(k) || k).join('、');
const isPaper = (q) => { const s = q.source || {}; return q.origin !== 'AI' && !!(s.exam || s.region || s.year); };
const isPending = (q) => !!(q.img && !q.stem);
const plain = (s, n) => { const t = T.plain(s || '').replace(/\s+/g, ' ').trim(); return n && t.length > n ? t.slice(0, n) + '…' : t; };
const stuName = (id) => { const s = get('students', id); return s ? s.name : '（未指定学生）'; };
const MARK = { r: '✓', h: '△', w: '✗' };
function originLabel(q) {
  if (isPending(q)) return '待转文字';
  if (isPaper(q)) return LOCAL.includes((q.source || {}).region) ? '当地试卷' : '试卷';
  return q.origin === 'AI' ? 'AI' : '自录';
}
function qLine(q) {
  const head = [courseName(q.course), q.type, q.diff ? `难${q.diff}` : ''].filter(Boolean).join('/');
  const src = T.srcLabel(q);
  return `${q.id}  [${originLabel(q)}] ${head}${q.kps && q.kps.length ? ' · ' + kpNames(q.kps.slice(0, 2)) : ''}${src ? ' · ' + src : ''}\n      ${isPending(q) ? '（图片题，还没转文字）' : plain(q.stem, 90)}`;
}
function qFull(q) {
  const L = [`【${q.id}】${[courseName(q.course), q.grade, q.type, q.diff ? `难度 ${q.diff}` : ''].filter(Boolean).join(' · ')} · ${originLabel(q)}`];
  if (q.kps && q.kps.length) L.push(`知识点：${q.kps.map((k) => `${KB.kpName(k) || '?'}(${k})`).join('、')}`);
  if (T.srcLabel(q)) L.push(`出处：${T.srcLabel(q)}`);
  if (q.img) L.push(`图片：${rel(imgPath(q.img))}${fs.existsSync(imgPath(q.img)) ? '' : '（本机还没有，先 pull）'}`);
  L.push(`题干：${q.stem || '（空）'}`);
  (q.options || []).filter(Boolean).forEach((o, i) => L.push(`  ${'ABCDEFGH'[i]}. ${o}`));
  if (q.answer) L.push(`答案：${q.answer}`);
  if (q.solution) L.push(`解析：${q.solution}`);
  return L.join('\n');
}
const blockFilled = (b) => !!((b.body && b.body.trim()) || (b.qids && b.qids.length) || b.demo);
function lessonLine(l) {
  const bs = l.blocks || [];
  const prep = !bs.length ? '未备' : `已备 ${bs.filter(blockFilled).length}/${bs.length} 环节`;
  const res = l.status === 'done' ? ' ' + Object.entries(T.lessonRes ? T.lessonRes(l) : {}).map(([k, v]) => `${MARK[k] || k}${v}`).join(' ') : '';
  return `${l.date || '日期未定'} ${l.time || ''}  ${stuName(l.studentId)}  ${courseName(l.course)}《${l.topic || '未定课题'}》  ${l.status === 'done' ? '已上' + res : '待上 · ' + prep}  id ${l.id}`;
}
const imgPath = (id) => path.join(DATA, 'img', `${id}.jpg`);
const byDate = (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (a.time || '').localeCompare(b.time || '');

function findStudent(arg) {
  if (!arg) die('要指定学生（学生 id 或称呼）');
  const all = live('students');
  const byId = all.find((s) => s.id === arg);
  if (byId) return byId;
  const exact = all.filter((s) => s.name === arg);
  if (exact.length === 1) return exact[0];
  const fuzzy = exact.length ? exact : all.filter((s) => (s.name || '').includes(arg));
  if (fuzzy.length === 1) return fuzzy[0];
  if (fuzzy.length > 1) die(`“${arg}”对应好几个学生：${fuzzy.map((s) => `${s.name}(${s.id})`).join('、')}，请用 id`);
  die(`找不到学生“${arg}”。现有：${all.map((s) => `${s.name}(${s.id})`).join('、') || '无'}`);
}
function findLesson(id) {
  const l = get('lessons', id);
  if (!l) die(`找不到课 ${id || ''}（node tools/td.mjs lessons 看全部）`);
  return l;
}

/* ================= 输入与校验 ================= */
function readJSON(arg) {
  let text;
  if (!arg || arg === '-') text = fs.readFileSync(0, 'utf8');
  else { const p = path.resolve(arg); if (!fs.existsSync(p)) die(`找不到文件 ${arg}`); text = fs.readFileSync(p, 'utf8'); }
  text = text.replace(/^\uFEFF/, '');
  try { return JSON.parse(text); }
  catch (e) {
    const m = /position (\d+)/.exec(e.message); let where = '';
    if (m) { const i = +m[1]; const line = text.slice(0, i).split('\n').length; where = `（第 ${line} 行附近：${text.slice(Math.max(0, i - 30), i + 30).replace(/\n/g, '⏎')}）`; }
    die(`JSON 格式不对：${e.message}${where}。提示：JSON 字符串里的反斜杠要写两个，例如 "\\\\frac{1}{2}"`);
  }
}
const asList = (x, key) => (Array.isArray(x) ? x : x && Array.isArray(x[key]) ? x[key] : [x]);

const MATH_RE = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$((?:\\\$|[^$\n])+?)\$/g;
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/* 公式检查：用和网页同一个 KaTeX、同一套 $..$ 切分规则排一遍 */
function texCheck(text, field, errs, warns) {
  if (!text) return;
  const s = String(text);
  const html = T.texInline(s);
  for (const m of html.matchAll(/class="katex-error" title="([^"]*)"/g)) errs.push(`${field} 公式出错：${unesc(m[1]).replace(/^ParseError: KaTeX parse error: /, '')}`);
  const rest = s.replace(MATH_RE, '');
  if (/(^|[^\\])\$/.test(rest)) errs.push(`${field} 有落单的 $（公式没配对）`);
  for (const m of s.matchAll(MATH_RE)) {
    const body = (m[1] || m[2] || m[3] || m[4] || '').replace(/\\(?:text|mathrm|textbf|mbox|operatorname)\{[^{}]*\}/g, '');
    if (/[\u4e00-\u9fff]/.test(body)) { warns.push(`${field} 公式里有汉字没放进 \\text{}：${m[0].slice(0, 40)}`); break; }
  }
  if (/\\\\(frac|sqrt|text|left|right|cdot|times|angle|triangle)/.test(s)) warns.push(`${field} 出现了 \\\\frac 这类双反斜杠：JSON 里写 "\\\\frac" 读进来才是 \\frac，别多写一层`);
}
const PRIVATE_RE = /(?<!\d)1[3-9]\d{9}(?!\d)|(?<![\dA-Za-z])\d{17}[\dXx](?![\dA-Za-z])/;
function privacyCheck(obj, errs) {
  const s = JSON.stringify(obj);
  if (PRIVATE_RE.test(s)) errs.push('内容里像是有手机号或身份证号：这些不要存进家教台');
}
function checkQuestion(q, errs, warns) {
  const c = KB.course(q.course);
  if (!c) { errs.push(`course 必须是 ${KB.courses.map((x) => `${x.id}（${x.name}）`).join(' / ')}`); return; }
  if (q.type && !c.types.includes(q.type)) warns.push(`type “${q.type}”不在${c.name}的题型里（${c.types.join('、')}）`);
  if (q.grade && !KB.grades.includes(q.grade)) warns.push(`grade “${q.grade}”不规范（${KB.grades.join('、')}）`);
  if (q.diff !== undefined && !(Number.isInteger(q.diff) && q.diff >= 1 && q.diff <= 5)) errs.push('diff 要是 1–5 的整数');
  if (!Array.isArray(q.kps)) errs.push('kps 要是数组');
  else for (const k of q.kps) {
    const kp = KB.kp(k);
    if (!kp) { const sug = KB.searchKp(String(k).split('.').pop(), q.course).slice(0, 4).map((x) => x.id).join('、'); errs.push(`没有知识点 ${k}${sug ? `（是不是 ${sug}？）` : ''}；node tools/td.mjs kb ${q.course} 看全部`); }
    else if (kp.course !== q.course) warns.push(`知识点 ${k} 属于${courseName(kp.course)}，不是${c.name}`);
  }
  if (!q.stem && !q.img) errs.push('stem（题干）不能为空');
  if (!Array.isArray(q.options)) errs.push('options 要是数组（没有选项就写 []）');
  else {
    if (/选/.test(q.type || '') && q.options.filter(Boolean).length < 2) warns.push('选择题却没有选项');
    if (q.options.some((o) => /^\s*[A-H][.．、]\s*/.test(o || ''))) warns.push('选项里不用再写 “A.” 前缀，显示时会自动加');
  }
  if (!q.answer && !isPending(q)) warns.push('没有答案（answer）');
  const src = q.source || {};
  if (typeof src !== 'object') errs.push('source 要是对象，例如 {"year":"2025","region":"福州","exam":"质检"}');
  else {
    if (src.region && !KB.regions.includes(src.region)) warns.push(`source.region “${src.region}”不在列表里（${KB.regions.join('、')}）`);
    if (src.exam && !KB.exams.includes(src.exam)) warns.push(`source.exam “${src.exam}”不在列表里（${KB.exams.join('、')}）`);
    if (src.year && !/^\d{4}$/.test(String(src.year))) warns.push('source.year 写四位年份');
  }
  if (q.origin === 'AI' && (src.exam || src.region || src.school)) warns.push('AI 出的题不要填 source（出处只给真实试卷用）');
  if (!['AI', 'import', 'manual'].includes(q.origin)) errs.push('origin 只能是 AI / import / manual');
  texCheck(q.stem, 'stem', errs, warns);
  (q.options || []).forEach((o, i) => texCheck(o, `选项${'ABCDEFGH'[i]}`, errs, warns));
  texCheck(q.answer, 'answer', errs, warns);
  texCheck(q.solution, 'solution', errs, warns);
}
function checkLesson(l, errs, warns) {
  if (!get('students', l.studentId)) errs.push(`studentId ${l.studentId || '（空）'} 不存在`);
  if (!KB.course(l.course)) errs.push(`course 必须是 ${KB.courses.map((x) => x.id).join(' / ')}`);
  if (!l.topic) errs.push('topic（课题）不能为空');
  if (l.date && !/^\d{4}-\d{2}-\d{2}$/.test(l.date)) errs.push('date 格式是 YYYY-MM-DD');
  if (l.time && !/^\d{2}:\d{2}$/.test(l.time)) errs.push('time 格式是 HH:MM');
  if (l.minutes !== undefined && !(+l.minutes > 0)) errs.push('minutes 要是正数');
  if (!['plan', 'done'].includes(l.status)) errs.push('status 只能是 plan / done');
  texCheck(l.goal, 'goal', errs, warns);
  texCheck(l.homework, 'homework', errs, warns);
  if (!Array.isArray(l.blocks)) { errs.push('blocks 要是数组'); return; }
  let tot = 0;
  l.blocks.forEach((b, i) => {
    const at = `第 ${i + 1} 个环节`;
    if (!BTYPES.has(b.type)) errs.push(`${at} type “${b.type}”不对，只能是 ${[...BTYPES.keys()].join(' / ')}`);
    if (b.minutes !== undefined && !(+b.minutes >= 0)) errs.push(`${at} minutes 要是数字`);
    tot += +b.minutes || 0;
    if (!Array.isArray(b.qids)) errs.push(`${at} qids 要是数组`);
    else {
      for (const id of b.qids) if (!get('questions', id)) errs.push(`${at} 引用的题 ${id} 不存在（先 add-questions）`);
      if (b.qids.length && !QBLOCK.has(b.type)) warns.push(`${at} 是“${BTYPES.get(b.type)}”，放题目的环节一般用 example / practice / quiz / homework`);
      const dup = b.qids.filter((x, j) => b.qids.indexOf(x) !== j); if (dup.length) errs.push(`${at} 题目重复：${dup.join('、')}`);
    }
    const D = b.demo && DEMOS.find((d) => d.id === b.demo);
    if (b.demo && !D) errs.push(`${at} 演示 “${b.demo}” 不存在（node tools/td.mjs demos 看全部）`);
    const C = D && b.case && D.cases.find((c) => c.id === b.case);
    if (D && b.case && D.cases.length && !C) errs.push(`${at} 演示 ${b.demo} 没有情形 “${b.case}”，可选：${D.cases.map((c) => c.id).join(' / ')}`);
    if (C && KB.course(l.course) && C.course !== l.course && demoIn(D, l.course)) warns.push(`${at} 情形 ${b.case}（${C.name}）是${courseName(C.course)}的，这节课是${courseName(l.course)}，打开会是${courseName(C.course)}的样子`);
    if (D && KB.course(l.course) && !demoIn(D, l.course)) warns.push(`${at} 演示 ${b.demo} 是${courseName(D.course)}的，这节课是${courseName(l.course)}`);
    if (b.case && !b.demo) warns.push(`${at} 填了 case 却没填 demo`);
    if (b.type === 'demo' && !b.demo) warns.push(`${at} 是演示环节，但没选 demo`);
    texCheck(b.body, `${at} body`, errs, warns);
  });
  if (l.minutes && tot && Math.abs(tot - l.minutes) > 15) warns.push(`环节时长加起来 ${tot} 分钟，这节课是 ${l.minutes} 分钟`);
}
function checkStudent(s, errs, warns) {
  if (!s.name) errs.push('name（称呼）不能为空');
  if (!KB.grades.includes(s.grade)) errs.push(`grade 只能是 ${KB.grades.join(' / ')}`);
  if (!Array.isArray(s.subjects) || !s.subjects.length || s.subjects.some((x) => !['数学', '物理'].includes(x))) errs.push('subjects 是 ["数学"]、["物理"] 或 ["数学","物理"]');
  if (s.region && !KB.regions.includes(s.region)) warns.push(`region “${s.region}”不在列表里`);
  for (const k of s.weak || []) if (!KB.kp(k)) errs.push(`薄弱知识点 ${k} 不存在`);
  for (const [cid, v] of Object.entries(s.versions || {})) { const c = KB.course(cid); if (!c) errs.push(`versions 的键 ${cid} 不是课程 id`); else if (!c.versions.includes(v)) warns.push(`${c.name}教材“${v}”不在列表里（${c.versions.join('、')}）`); }
  privacyCheck(s, errs);
}
function report(label, errs, warns) {
  for (const w of warns) say(`  ! ${label}${w}`);
  for (const e of errs) say(`  ✗ ${label}${e}`);
}
function verdict(nErr, force) {
  if (!nErr) return;
  if (force) { say(`有 ${nErr} 处错误，--force 照样写入`); return; }
  die(`有 ${nErr} 处错误，没写入任何东西。改好再来（确实要写可以加 --force）`);
}
const normStem = (s) => T.plain(s || '').replace(/[\s，,。.、；;：:（）()【】\[\]""“”'‘’?？!！]/g, '').toLowerCase();

/* ================= 命令 ================= */
const HELP = `数理家教台 · 电脑端工具（数据目录：${rel(DATA)}）

同步
  init <用户名>/tutor-desk-data     第一次用：把私有数据仓库克隆到 data/
  pull                              拿 iPad 那边的最新数据（备课前先跑）
  push [-m 说明]                    把电脑上的改动传上去（iPad 点同步就能看到）
  status                            概况：学生、待上的课、题库、待转文字

查看
  students                          学生列表
  show-student <学生>               学情：资料、最近的课、错题本、做过的题
  lessons [--student 学生] [--status plan|done] [--limit N]
  show-lesson <课id> [--json]       一节课的全部环节和题目（--json 给原始数据，改完用 set-lesson 写回）
  find-questions [条件] [--full|--json] [--limit N]
      条件：--course mj|pj|mh|ph  --kp 知识点id[,id]  --type 题型  --diff 3 或 2-4
            --region 福州  --exam 中考  --year 2025  --school 关键词  --text 关键词
            --origin paper|local|AI|manual|pending  --exclude-student 学生（排除他做过的题）
  show-question <题id...> [--json]
  kb [课程] [--search 关键词]        知识点体系（id 用于 kps、weak）
  demos [课程]                      互动演示和典型情形（演示环节填 demo；想一打开就是某种情形，再填 case）
  pending-text [--limit N]          待转文字的试卷截图（列出图片路径和要填的字段）

写入（参数是 JSON 文件路径，或 - 从标准输入读；先校验公式、知识点、引用，有错不写）
  add-questions <文件>              新题，数组
  set-question <文件>               按 id 改题（转文字也用它），数组或单个
  add-lesson <文件>                 新建一节课
  set-lesson <文件>                 按 id 改课（给了 blocks 就整组替换）
  add-student <文件> / set-student <文件>
  del <students|lessons|questions> <id>
  check                             把全部数据检查一遍（公式、知识点、引用）

讲义与图片
  handout <课id> [--answers] [--no-space]   生成 PDF 讲义到 out/（需要 Edge 或 Chrome）
  crop <图片> <x,y,w,h> [--out 文件.png]    从试卷图里截出图形（x,y,w,h 是 0–1 的比例），存到 out/

所有写入命令都会在 data/ 里自动 git commit；改完记得 push。`;

function help() { say(HELP); }

function init([repo]) {
  if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) die('用法：node tools/td.mjs init <GitHub用户名>/tutor-desk-data');
  if (isRepo()) { say(`数据目录已经在了：${rel(DATA)}，直接拉一下最新数据`); return pull(); }
  if (fs.existsSync(DATA) && fs.readdirSync(DATA).length) die(`${rel(DATA)} 已存在且不是空的，先挪走再 init`);
  let r = spawnSync('gh', ['repo', 'clone', repo, DATA], { stdio: 'inherit', windowsHide: true });
  if (r.error || r.status !== 0) r = spawnSync('git', ['clone', `https://github.com/${repo}.git`, DATA], { stdio: 'inherit', windowsHide: true });
  if (r.error || r.status !== 0) die('克隆失败：确认仓库名没写错，并且已经登录 GitHub（gh auth login）');
  if (!fs.existsSync(path.join(DATA, '.gitattributes'))) { fs.writeFileSync(path.join(DATA, '.gitattributes'), '* text=auto eol=lf\n*.jpg binary\n*.png binary\n'); commitAll('td: 统一换行'); }
  say(`✓ 数据仓库已克隆到 ${rel(DATA)}`);
  load(); status();
}

function pull() {
  const r = syncRemote(false, 'td: 电脑端改动');
  load();
  say(`✓ 已拉取${r.merged ? `（和本机改动合并了 ${r.merged} 个文件）` : ''}`);
  status();
}

function push(pos, opt) {
  const r = syncRemote(true, typeof opt.m === 'string' ? opt.m : '');
  say(r.pushed ? `✓ 已上传${r.merged ? `（先合并了 iPad 端的 ${r.merged} 个文件）` : ''}，iPad 上点同步就能看到` : '已是最新，没有要上传的');
}

function status() {
  if (!loaded) load();
  const st = live('students').filter((s) => !s.archived), ls = live('lessons'), qs = live('questions');
  const up = ls.filter((l) => l.status !== 'done').sort(byDate);
  const local = qs.filter((q) => isPaper(q) && LOCAL.includes((q.source || {}).region)).length;
  say(`数据：${rel(DATA)}${gitInfo()}`);
  say(`学生 ${st.length} 人 · 课 ${ls.length} 节（待上 ${up.length}）· 题库 ${qs.length} 道（试卷 ${qs.filter(isPaper).length}，其中福州/宁德/霞浦 ${local}；AI ${qs.filter((q) => q.origin === 'AI').length}；待转文字 ${qs.filter(isPending).length}）`);
  if (up.length) { say('\n待上的课：'); up.slice(0, 12).forEach((l) => say('  ' + lessonLine(l))); }
  const pend = qs.filter(isPending).length;
  if (pend) say(`\n有 ${pend} 道试卷截图待转文字 → node tools/td.mjs pending-text`);
}

function kb([cid], opt) {
  if (opt.search) {
    const hits = KB.searchKp(String(opt.search), cid && KB.course(cid) ? cid : '');
    if (!hits.length) return say('没找到');
    return hits.forEach((k) => say(`${k.id.padEnd(14)} ${courseName(k.course)} · ${k.unit} · ${k.name}${k.star ? ' ★' : ''}`));
  }
  if (!cid) {
    for (const c of KB.courses) say(`${c.id}  ${c.name}（${c.exam}）\n    教材：${c.versions.join('、')}  题型：${c.types.join('、')}\n    ${c.examInfo}`);
    return say('\nnode tools/td.mjs kb <课程id> 看某门课的知识点；★ = 福建中考/高考常考');
  }
  const c = KB.course(cid); if (!c) die(`没有课程 ${cid}，可选 ${KB.courses.map((x) => x.id).join(' / ')}`);
  say(`${c.name}（${c.exam}）— ${c.examInfo}\n题型：${c.types.join('、')}`);
  for (const u of c.units) { say(`\n【${u.name}】`); for (const k of u.kps) say(`  ${k.id.padEnd(14)} ${k.name}${k.star ? ' ★' : ''}`); }
}

function demos([cid]) {
  if (cid && !KB.course(cid)) die(`没有课程 ${cid}，可选 ${KB.courses.map((x) => x.id).join(' / ')}`);
  for (const c of KB.courses.filter((x) => !cid || x.id === cid)) {
    const list = DEMOS.filter((d) => demoIn(d, c.id)); if (!list.length) continue;
    say(`\n【${c.name}】`);
    for (const d of list) {
      const f = demoIn(d, c.id), kps = d.kps.filter((k) => k.startsWith(c.id + '.')), cs = d.cases.filter((x) => x.course === c.id);
      say(`${d.id.padEnd(10)} ${f.title}${d.course !== c.id ? `（同一个演示也在${courseName(d.course)}）` : ''}${kps.length ? ` · ${kpNames(kps)}` : ''}${f.desc ? `\n           ${f.desc}` : ''}${cs.length > 1 ? `\n           case：${cs.map((x) => `${x.id} ${x.name}`).join('，')}` : ''}`);
    }
  }
}

function students(pos, opt) {
  load();
  const all = live('students').filter((s) => opt.all || !s.archived);
  if (!all.length) return say('还没有学生（在 iPad 上加，或者 add-student）');
  for (const s of all) {
    const ls = S.lessonsOf(s.id);
    const next = ls.filter((l) => l.status !== 'done').sort(byDate)[0], last = ls.find((l) => l.status === 'done');
    say(`${s.id}  ${s.name}（${s.grade}）${s.archived ? ' [已结课]' : ''}  ${T.coursesOf(s).map((c) => `${courseName(c)}·${T.versionOf(s, c) || '教材未填'}`).join('、')}  ${[s.region, s.school].filter(Boolean).join(' ')}${last ? `  上次 ${last.date}` : ''}${next ? `  下次 ${next.date} ${next.time || ''}` : ''}`);
  }
}

function showStudent([arg]) {
  load();
  const s = findStudent(arg);
  say(T.studentBrief(s));
  if (s.schedule) say(`固定时间：${s.schedule}`);
  if (s.notes) say(`备注：${s.notes.replace(/\n+/g, '；')}`);
  if ((s.weak || []).length) say(`薄弱知识点 id：${s.weak.join('、')}`);
  const ls = S.lessonsOf(s.id);
  say(`\n## 课（共 ${ls.length} 节，新的在前）`);
  for (const l of ls.slice(0, 10)) {
    say('  ' + lessonLine(l));
    if (l.summary) say(`      课后记录：${l.summary.replace(/\n+/g, ' ')}`);
    if (l.homework) say(`      作业：${l.homework.replace(/\n+/g, ' ')}`);
  }
  const mk = S.mistakesOf(s.id);
  say(`\n## 错题本（最近一次标 ✗/△ 的题，共 ${mk.length} 道）`);
  for (const m of mk) say(`  ${MARK[m.mark]} ${m.date || ''}  ${qLine(m.q)}`);
  const used = [...new Set(ls.flatMap((l) => S.lessonQids(l)))];
  if (used.length) say(`\n## 已经用过的题（共 ${used.length} 道，别重复出；find-questions --exclude-student ${s.id} 会自动排除）\n  ${used.join(' ')}`);
}

function lessons(pos, opt) {
  load();
  let ls = live('lessons');
  if (opt.student) { const s = findStudent(opt.student); ls = ls.filter((l) => l.studentId === s.id); }
  if (opt.status) ls = ls.filter((l) => (opt.status === 'done' ? l.status === 'done' : l.status !== 'done'));
  ls.sort(byDate);
  if (opt.status !== 'plan') ls.reverse();
  ls = ls.slice(0, +opt.limit || 30);
  if (!ls.length) return say('没有符合条件的课');
  ls.forEach((l) => say(lessonLine(l)));
}

function showLesson([id], opt) {
  load();
  const l = findLesson(id);
  if (opt.json) return say(JSON.stringify(l, null, 2));
  const s = get('students', l.studentId);
  say(`《${l.topic || '未定课题'}》  id ${l.id}`);
  say(`学生：${s ? `${s.name}（${s.grade}）` : '未指定'} · ${courseName(l.course)}${s && T.versionOf(s, l.course) ? `（${T.versionOf(s, l.course)}）` : ''} · ${l.date || '日期未定'} ${l.time || ''} · ${l.minutes || 120} 分钟 · ${l.status === 'done' ? '已上' : '待上'}`);
  if (l.goal) say(`目标：${l.goal}`);
  (l.blocks || []).forEach((b, i) => {
    say(`\n${i + 1}. [${BTYPES.get(b.type) || b.type}] ${b.title || ''}（${+b.minutes || 0} 分钟）  block ${b.id}${b.demo ? `  演示 ${b.demo}${b.case ? '.' + b.case : ''}（${demoName(b, l.course)}）` : ''}`);
    if (b.body) say(b.body.split('\n').map((x) => '   ' + x).join('\n'));
    for (const qid of b.qids || []) { const q = get('questions', qid); say(q ? '   ' + qFull(q).split('\n').join('\n   ') : `   （题 ${qid} 已删除）`); if (l.results && l.results[qid]) say(`   课上结果：${MARK[l.results[qid]]}`); }
  });
  if (!(l.blocks || []).length) say('\n（还没有环节）');
  if (l.status === 'done') {
    say(`\n课后：${l.summary || '（没写记录）'}`);
    if (l.actualMin) say(`实际 ${l.actualMin} 分钟`);
  }
  if (l.homework) say(`作业：${l.homework}`);
}

function findQuestions(pos, opt) {
  load();
  let qs = live('questions');
  const f = (k) => (opt[k] === undefined || opt[k] === true ? '' : String(opt[k]));
  if (f('course')) qs = qs.filter((q) => q.course === f('course'));
  if (f('kp')) { const ks = f('kp').split(/[,，]/).map((x) => x.trim()).filter(Boolean); qs = qs.filter((q) => (q.kps || []).some((k) => ks.includes(k))); }
  if (f('type')) qs = qs.filter((q) => q.type === f('type'));
  if (f('diff')) { const [a, b = a] = f('diff').split('-').map(Number); qs = qs.filter((q) => +q.diff >= a && +q.diff <= b); }
  if (f('region')) qs = qs.filter((q) => (q.source || {}).region === f('region'));
  if (f('exam')) qs = qs.filter((q) => (q.source || {}).exam === f('exam'));
  if (f('year')) qs = qs.filter((q) => String((q.source || {}).year || '') === f('year'));
  if (f('school')) qs = qs.filter((q) => ((q.source || {}).school || '').includes(f('school')));
  const o = f('origin');
  if (o === 'paper') qs = qs.filter(isPaper);
  else if (o === 'local') qs = qs.filter((q) => isPaper(q) && LOCAL.includes((q.source || {}).region));
  else if (o === 'AI') qs = qs.filter((q) => q.origin === 'AI');
  else if (o === 'manual') qs = qs.filter((q) => !isPaper(q) && q.origin !== 'AI');
  else if (o === 'pending') qs = qs.filter(isPending);
  if (f('text')) { const t = f('text').toLowerCase(); qs = qs.filter((q) => [q.stem, q.answer, q.solution, ...(q.options || []), T.srcLabel(q), kpNames(q.kps)].join(' ').toLowerCase().includes(t)); }
  if (f('exclude-student')) { const s = findStudent(f('exclude-student')); const used = new Set(S.lessonsOf(s.id).flatMap((l) => S.lessonQids(l))); qs = qs.filter((q) => !used.has(q.id)); }
  // 福州/宁德/霞浦的真题排前面，其次其他试卷，再按年份新→旧
  const rank = (q) => (isPaper(q) ? (LOCAL.includes((q.source || {}).region) ? 0 : 1) : 2);
  qs.sort((a, b) => rank(a) - rank(b) || String((b.source || {}).year || '').localeCompare(String((a.source || {}).year || '')) || (b.createdAt || 0) - (a.createdAt || 0));
  const total = qs.length; qs = qs.slice(0, +opt.limit || 30);
  if (opt.json) return say(JSON.stringify(qs, null, 2));
  say(`找到 ${total} 道${total > qs.length ? `，显示前 ${qs.length} 道（--limit 调整）` : ''}`);
  for (const q of qs) say(opt.full ? '\n' + qFull(q) : qLine(q));
}

function showQuestion(ids, opt) {
  load();
  if (!ids.length) die('用法：show-question <题id> [更多id]');
  const qs = ids.map((id) => get('questions', id) || die(`找不到题 ${id}`));
  if (opt.json) return say(JSON.stringify(qs.length === 1 ? qs[0] : qs, null, 2));
  say(qs.map(qFull).join('\n\n'));
}

function attachImage(q, errs) {
  if (!q.img || !/[\\/.]/.test(q.img)) return; // 已经是图片 id
  const src = path.resolve(q.img);
  if (!fs.existsSync(src)) { errs.push(`图片 ${q.img} 不存在`); return; }
  if (!/\.(jpe?g|png)$/i.test(src)) { errs.push('图片只支持 jpg / png'); return; }
  const id = 'q' + T.uid();
  q._imgSrc = src; q.img = id;
}
function commitImage(q) {
  if (!q._imgSrc) return;
  fs.mkdirSync(path.join(DATA, 'img'), { recursive: true });
  fs.copyFileSync(q._imgSrc, imgPath(q.img));
  delete q._imgSrc;
}

function addQuestions([file], opt) {
  load();
  const items = asList(readJSON(file), 'questions');
  const existing = new Map(live('questions').filter((q) => q.stem).map((q) => [normStem(q.stem), q.id]));
  let nErr = 0; const ok = [];
  items.forEach((raw, i) => {
    const errs = [], warns = [];
    if (!raw || typeof raw !== 'object') { report(`第 ${i + 1} 道：`, ['不是对象'], []); nErr++; return; }
    const q = { course: '', type: '', grade: '', diff: 3, kps: [], stem: '', options: [], answer: '', solution: '', img: '', source: {}, origin: 'AI', ...raw };
    delete q.id; delete q.col; delete q.createdAt; delete q.updatedAt;
    attachImage(q, errs);
    checkQuestion(q, errs, warns);
    const dupOf = q.stem && existing.get(normStem(q.stem));
    if (dupOf && !opt.force) { warns.push(`和题库里的 ${dupOf} 题干一样，跳过`); report(`第 ${i + 1} 道：`, errs, warns); nErr += errs.length; return; }
    report(`第 ${i + 1} 道：`, errs, warns); nErr += errs.length;
    if (q.stem) existing.set(normStem(q.stem), '（本批）');
    ok.push(q);
  });
  verdict(nErr, opt.force);
  if (!ok.length) return say('没有要加的题');
  const recs = ok.map((q) => { commitImage(q); return put('questions', q); });
  save(`td: 加 ${recs.length} 道题`);
  say(`✓ 加了 ${recs.length} 道题：`);
  recs.forEach((q) => say('  ' + qLine(q)));
}

function setQuestion([file], opt) {
  load();
  const items = asList(readJSON(file), 'questions');
  let nErr = 0; const ok = [];
  items.forEach((raw, i) => {
    const errs = [], warns = [];
    const prev = raw && get('questions', raw.id);
    if (!prev) { report(`第 ${i + 1} 条：`, [`找不到题 ${raw && raw.id}`], []); nErr++; return; }
    const patch = { ...raw };
    // figure:false = 这道题没有图形，转成文字后原图就不显示了（挪到 srcImg 留底）
    if (patch.figure === false && (patch.img ?? prev.img)) { patch.srcImg = patch.img ?? prev.img; patch.img = ''; }
    delete patch.figure; delete patch.col; delete patch.createdAt; delete patch.updatedAt;
    if (patch.source) patch.source = { ...(prev.source || {}), ...patch.source };
    const q = { ...prev, ...patch };
    attachImage(q, errs);
    checkQuestion(q, errs, warns);
    report(`${prev.id}：`, errs, warns); nErr += errs.length;
    ok.push(q);
  });
  verdict(nErr, opt.force);
  const recs = ok.map((q) => { commitImage(q); return put('questions', q); });
  save(`td: 改 ${recs.length} 道题`);
  say(`✓ 改了 ${recs.length} 道题：`);
  recs.forEach((q) => say('  ' + qLine(q)));
}

const fillBlocks = (blocks) => (blocks || []).map((b) => ({ title: '', minutes: 0, body: '', qids: [], ...b, id: b.id || T.uid() }));
function lessonFrom(raw, prev) {
  const l = { ...(prev || { blocks: [], results: {}, status: 'plan', goal: '', time: '', minutes: 120 }), ...raw };
  if (raw.student !== undefined) { l.studentId = findStudent(raw.student).id; delete l.student; }
  if (!l.course && l.studentId) { const cs = T.coursesOf(get('students', l.studentId)); if (cs.length === 1) l.course = cs[0]; }
  l.blocks = fillBlocks(l.blocks);
  delete l.col; delete l.createdAt; delete l.updatedAt;
  return l;
}
function addLesson([file], opt) {
  load();
  const items = asList(readJSON(file), 'lessons');
  let nErr = 0; const ok = [];
  items.forEach((raw, i) => {
    const errs = [], warns = [];
    const r = { ...raw }; delete r.id;
    const l = lessonFrom(r, null);
    if (!l.date) errs.push('date 不能为空（YYYY-MM-DD）');
    checkLesson(l, errs, warns);
    report(`第 ${i + 1} 节：`, errs, warns); nErr += errs.length;
    ok.push(l);
  });
  verdict(nErr, opt.force);
  const recs = ok.map((l) => put('lessons', l));
  save(`td: 新建 ${recs.length} 节课`);
  recs.forEach((l) => say(`✓ 新建了课：${lessonLine(l)}`));
}
function setLesson([file], opt) {
  load();
  const items = asList(readJSON(file), 'lessons');
  let nErr = 0; const ok = [];
  items.forEach((raw, i) => {
    const errs = [], warns = [];
    const prev = raw && get('lessons', raw.id);
    if (!prev) { report(`第 ${i + 1} 条：`, [`找不到课 ${raw && raw.id}`], []); nErr++; return; }
    const l = lessonFrom(raw, prev);
    if (prev.status === 'done' && raw.blocks) warns.push('这节课已经上完了，改的是存档');
    checkLesson(l, errs, warns);
    report(`${prev.id}：`, errs, warns); nErr += errs.length;
    ok.push(l);
  });
  verdict(nErr, opt.force);
  const recs = ok.map((l) => put('lessons', l));
  save(`td: 改 ${recs.length} 节课`);
  recs.forEach((l) => say(`✓ 已更新：${lessonLine(l)}`));
}

function addStudent([file], opt) {
  load();
  const items = asList(readJSON(file), 'students');
  let nErr = 0; const ok = [];
  items.forEach((raw, i) => {
    const errs = [], warns = [];
    const s = { grade: '', subjects: [], region: '福州', school: '', versions: {}, weak: [], ...raw }; delete s.id;
    checkStudent(s, errs, warns);
    report(`第 ${i + 1} 个：`, errs, warns); nErr += errs.length; ok.push(s);
  });
  verdict(nErr, opt.force);
  const recs = ok.map((s) => put('students', s));
  save(`td: 加 ${recs.length} 个学生`);
  recs.forEach((s) => say(`✓ ${s.name}（${s.grade}） id ${s.id}`));
}
function setStudent([file], opt) {
  load();
  const items = asList(readJSON(file), 'students');
  let nErr = 0; const ok = [];
  items.forEach((raw, i) => {
    const errs = [], warns = [];
    const prev = raw && get('students', raw.id);
    if (!prev) { report(`第 ${i + 1} 条：`, [`找不到学生 ${raw && raw.id}`], []); nErr++; return; }
    const s = { ...prev, ...raw, versions: { ...(prev.versions || {}), ...(raw.versions || {}) } };
    checkStudent(s, errs, warns);
    report(`${prev.name}：`, errs, warns); nErr += errs.length; ok.push(s);
  });
  verdict(nErr, opt.force);
  const recs = ok.map((s) => put('students', s));
  save(`td: 改 ${recs.length} 个学生`);
  recs.forEach((s) => say(`✓ 已更新 ${s.name}`));
}

function del([col, id]) {
  load();
  if (!COLS.includes(col) || !id) die('用法：del <students|lessons|questions> <id>');
  const r = get(col, id); if (!r) die(`找不到 ${col} ${id}`);
  if (col === 'students' && S.lessonsOf(id).length) die(`这个学生还有 ${S.lessonsOf(id).length} 节课；不再上课的话用 set-student 把 archived 设成 true`);
  remove(col, id);
  let n = 0;
  if (col === 'questions') for (const l of live('lessons').filter((x) => x.status !== 'done' && S.lessonQids(x).includes(id))) { put('lessons', { id: l.id, blocks: l.blocks.map((b) => ({ ...b, qids: (b.qids || []).filter((x) => x !== id) })) }); n++; }
  save(`td: 删除 ${col} ${id}`);
  say(`✓ 已删除${n ? `，并从 ${n} 节待上的课里拿掉了这道题` : ''}`);
}

function pendingText(pos, opt) {
  load();
  const qs = live('questions').filter(isPending).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  if (!qs.length) return say('没有待转文字的题');
  const show = qs.slice(0, +opt.limit || 20);
  say(`待转文字 ${qs.length} 道${qs.length > show.length ? `（先列 ${show.length} 道）` : ''}。逐张看图，按下面的模板写回：\n`);
  for (const q of show) {
    const p = imgPath(q.img);
    say(`${q.id}  ${courseName(q.course)}${q.grade ? ' ' + q.grade : ''}  ${T.srcLabel(q) || '出处未填'}`);
    say(`   图片：${rel(p)}${fs.existsSync(p) ? '' : '  ← 本机没有这张图，先 node tools/td.mjs pull'}`);
  }
  say(`
写回模板（存成 out/text.json，数组里一题一个对象，再 node tools/td.mjs set-question out/text.json）：
[{"id": "<题id>", "type": "<题型>", "diff": 3, "kps": ["<知识点id>"],
  "stem": "<题干，公式用 $...$>", "options": ["<A 选项内容，不写 A.>", "..."],
  "answer": "<答案>", "solution": "<解析>", "figure": true}]
figure：题里有图形（几何图、电路图、实验装置、函数图像）写 true，保留原图；纯文字题写 false，原图就不再显示。
没把握的字不要猜，在题干里用【?】标出来。`);
}

/* ---------- 讲义 PDF ---------- */
function findBrowser() {
  const c = [process.env.TD_BROWSER,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge'];
  return c.find((p) => p && fs.existsSync(p));
}
function handout([id], opt) {
  load();
  const L = findLesson(id);
  const ans = !!opt.answers, space = !opt['no-space'];
  const stu = get('students', L.studentId); let no = 0;
  const href = (p) => pathToFileURL(p).href;
  let body = `<article class="handout" style="font-family:var(--serif)">
    <h1 style="font-family:var(--serif);text-align:center;margin-bottom:6px">${T.esc(L.topic || '讲义')}${ans ? '<span style="font-size:.5em;color:var(--red)">（教师版）</span>' : ''}</h1>
    <p style="text-align:center" class="muted">${T.esc(courseName(L.course))}${stu ? ' · ' + T.esc(stu.name) : ''}${L.date ? ' · ' + T.esc(L.date) : ''}</p>
    ${L.goal ? `<p style="margin-top:12px"><b>学习目标：</b>${T.texInline(L.goal)}</p>` : ''}
    ${(L.blocks || []).filter((b) => b.type !== 'demo' || b.body).map((b) => `
      <section style="margin-top:22px">
        <h2 style="font-family:var(--sans);font-size:17px;border-bottom:1px solid var(--line);padding-bottom:4px;margin-bottom:10px">${T.esc(b.title || BTYPES.get(b.type) || '')}</h2>
        ${b.body ? T.tex(b.body) : ''}
        ${(b.qids || []).map((qid) => { const q = get('questions', qid); if (!q) return ''; no++; const big = space && !ans && !(q.options || []).filter(Boolean).length && /解答|计算|实验|简答|作图/.test(q.type || '解答'); return `<div style="margin:12px 0;break-inside:avoid">${T.qHTML(q, { no: no + '.', ans })}${big ? '<div style="height:150px"></div>' : ''}</div>`; }).join('')}
      </section>`).join('')}
    ${L.homework ? `<section style="margin-top:22px"><h2 style="font-family:var(--sans);font-size:17px">作业</h2>${T.tex(L.homework)}</section>` : ''}
  </article>`;
  body = body.replace(/data-img="([^"]+)"/g, (m, img) => `src="${href(imgPath(img))}"`);
  const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>${T.esc(L.topic || '讲义')}</title>
<link rel="stylesheet" href="${href(path.join(APP, 'vendor/katex/katex.min.css'))}">
<link rel="stylesheet" href="${href(path.join(APP, 'css/app.css'))}">
<style>html,body{background:#fff}body{padding:0;margin:0}.handout{border:0;padding:0;max-width:none}</style></head><body>${body}</body></html>`;
  fs.mkdirSync(OUT, { recursive: true });
  const base = `${L.date || 'lesson'}-${(L.topic || '讲义').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40)}${ans ? '-教师版' : ''}`;
  const htmlFile = path.join(OUT, base + '.html'), pdf = path.join(OUT, base + '.pdf');
  fs.writeFileSync(htmlFile, html);
  const browser = findBrowser();
  if (!browser) return say(`✓ 讲义网页：${rel(htmlFile)}（没找到 Edge/Chrome，用浏览器打开后 Ctrl+P 存成 PDF）`);
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'td-pdf-'));
  const r = spawnSync(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-pdf-header-footer', '--allow-file-access-from-files', '--virtual-time-budget=8000', `--user-data-dir=${prof}`, `--print-to-pdf=${pdf}`, href(htmlFile)], { timeout: 90000, windowsHide: true });
  try { fs.rmSync(prof, { recursive: true, force: true }); } catch {}
  if (!fs.existsSync(pdf)) die(`生成 PDF 失败（${firstLine(String(r.stderr || r.error || ''))}）。讲义网页在 ${rel(htmlFile)}，可以用浏览器打开后打印`);
  say(`✓ 讲义：${rel(pdf)}${ans ? '（教师版，含答案）' : ''}`);
}

/* ---------- 裁图：从试卷照片里截出几何图/电路图（借 Edge 无头模式截屏，不用装别的） ---------- */
function imageSize(file) {
  const b = fs.readFileSync(file);
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
      if (m === 0xd8 || m === 0x01 || m === 0xff || (m >= 0xd0 && m <= 0xd7)) { i += m === 0xff ? 1 : 2; continue; }
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  die('只支持 jpg / png 图片');
}
function crop([img, box], opt) {
  if (!img || !box) die('用法：crop <图片> <x,y,w,h> [--out 文件.png]   x,y,w,h 是 0–1 的比例（相对整张图），也可以写像素');
  const src = path.resolve(img); if (!fs.existsSync(src)) die(`找不到图片 ${img}`);
  const v = box.split(/[,，]/).map(Number);
  if (v.length !== 4 || v.some((x) => !(x >= 0))) die('框写成 x,y,w,h，例如 0.08,0.42,0.5,0.3（左上角 x、y，宽、高）');
  const { width: W, height: H } = imageSize(src);
  const frac = v.every((x) => x <= 1);
  let [x, y, w, h] = (frac ? [v[0] * W, v[1] * H, v[2] * W, v[3] * H] : v).map(Math.round);
  w = Math.min(w, W - x); h = Math.min(h, H - y);
  if (w < 8 || h < 8) die(`框太小或超出了图片（图片 ${W}×${H}）`);
  const browser = findBrowser(); if (!browser) die('裁图要用到 Edge 或 Chrome，没找到');
  const out = path.resolve(opt.out && opt.out !== true ? String(opt.out) : path.join(OUT, `crop-${Date.now().toString(36)}.png`));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'td-crop-'));
  const page = path.join(tmp, 'crop.html');
  fs.writeFileSync(page, `<!DOCTYPE html><html><head><style>html,body{margin:0;padding:0;overflow:hidden;background:#fff}div{width:${w}px;height:${h}px;background:url("${pathToFileURL(src).href}") no-repeat -${x}px -${y}px;image-orientation:none}</style></head><body><div></div></body></html>`);
  const r = spawnSync(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--allow-file-access-from-files', '--force-device-scale-factor=1', '--virtual-time-budget=3000', `--window-size=${w},${h}`, `--user-data-dir=${path.join(tmp, 'p')}`, `--screenshot=${out}`, pathToFileURL(page).href], { timeout: 60000, windowsHide: true });
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
  if (!fs.existsSync(out)) die(`裁图失败（${firstLine(String(r.stderr || r.error || ''))}）`);
  say(`✓ ${rel(out)}（从 ${W}×${H} 的图里截了 x=${x} y=${y} 宽 ${w} 高 ${h}）。先看一眼对不对，再在 add-questions / set-question 的 img 里填这个路径`);
}

function check() {
  load();
  let n = 0;
  for (const q of live('questions')) { const e = [], w = []; checkQuestion(q, e, w); if (e.length || w.length) { say(`题 ${q.id}${q.stem ? ' ' + plain(q.stem, 24) : ''}`); report('', e, w); n += e.length; } }
  for (const l of live('lessons')) { const e = [], w = []; checkLesson(l, e, w); if (e.length || w.length) { say(`课 ${l.id} ${l.topic || ''}`); report('', e, w); n += e.length; } }
  for (const s of live('students')) { const e = [], w = []; checkStudent(s, e, w); if (e.length || w.length) { say(`学生 ${s.name}`); report('', e, w); n += e.length; } }
  const missing = live('questions').filter((q) => q.img && !fs.existsSync(imgPath(q.img)));
  if (missing.length) say(`! ${missing.length} 道题的图片本机没有（先 pull；iPad 上导入的图同步后才会到这里）：${missing.slice(0, 8).map((q) => q.id).join(' ')}`);
  say(n ? `共 ${n} 处错误` : '✓ 没发现错误');
}

/* ================= 入口 ================= */
const BOOL = new Set(['json', 'full', 'force', 'answers', 'no-space', 'all']);
function parseArgs(argv) {
  const pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-m') opt.m = argv[++i] ?? '';
    else if (a.startsWith('--')) {
      const k = a.slice(2), eq = k.indexOf('=');
      if (eq >= 0) opt[k.slice(0, eq)] = k.slice(eq + 1);
      else if (!BOOL.has(k) && i + 1 < argv.length && !argv[i + 1].startsWith('--')) opt[k] = argv[++i];
      else opt[k] = true;
    } else pos.push(a);
  }
  return { pos, opt };
}
const CMDS = {
  help, init, pull, push, status, kb, demos, students, lessons, check, del, handout, crop,
  'show-student': showStudent, 'show-lesson': showLesson, 'find-questions': findQuestions, 'show-question': showQuestion,
  'add-questions': addQuestions, 'set-question': setQuestion, 'add-lesson': addLesson, 'set-lesson': setLesson,
  'add-student': addStudent, 'set-student': setStudent, 'pending-text': pendingText,
};
const [cmd = 'help', ...rest] = process.argv.slice(2);
const { pos, opt } = parseArgs(rest);
try {
  const fn = CMDS[cmd] || (['-h', '--help'].includes(cmd) ? help : null);
  if (!fn) die(`没有这个命令：${cmd}（node tools/td.mjs help 看全部命令）`);
  await fn(pos, opt);
} catch (e) {
  if (e instanceof Bail) { console.error('✗ ' + e.message); process.exit(1); }
  throw e;
}
