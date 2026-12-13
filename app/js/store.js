/* 数理家教台 · 本机数据（IndexedDB）
   记录三类：students 学生、lessons 课、questions 题目。每条都有 id / createdAt / updatedAt，删除留墓碑。
   同步时按“分片文件”合并：students.json、lessons/YYYY-MM.json、questions/YYYY-MM.json（按创建月份）。 */
(() => {
'use strict';
const COLS = ['students', 'lessons', 'questions'];
const S = T.store = {
  ready: false,
  mem: Object.fromEntries(COLS.map((c) => [c, new Map()])),
  subs: new Set(),
  dirty: new Set(),
  imgPending: new Set(),
  persistent: false,
};
let idb = null;
const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const os = (name, mode = 'readonly') => idb.transaction(name, mode).objectStore(name);
const done = (t) => new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });

S.open = async () => {
  idb = await new Promise((res, rej) => {
    const r = indexedDB.open('tutor-desk', 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('rec', { keyPath: 'id' }); d.createObjectStore('img'); d.createObjectStore('kv'); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('本机数据库被另一个窗口占用，请关掉其他标签页再试'));
  });
  const all = await req(os('rec').getAll());
  for (const rec of all) if (S.mem[rec.col]) S.mem[rec.col].set(rec.id, rec);
  S.dirty = new Set((await S.kvGet('dirty')) || []);
  S.imgPending = new Set((await S.kvGet('imgPending')) || []);
  try { S.persistent = !!(await navigator.storage?.persist?.()); } catch { S.persistent = false; }
  S.ready = true;
};
S.kvGet = (k) => req(os('kv').get(k));
S.kvSet = (k, v) => req(os('kv', 'readwrite').put(v, k));

/* ---------- 读 ---------- */
S.list = (col, { deleted = false } = {}) => [...S.mem[col].values()].filter((r) => deleted || !r.deleted);
S.get = (col, id) => { const r = id && S.mem[col].get(id); return r && !r.deleted ? r : null; };
S.on = (fn) => { S.subs.add(fn); return () => S.subs.delete(fn); };
const emit = (info) => { for (const fn of [...S.subs]) { try { fn(info); } catch (e) { console.error(e); } } };

/* ---------- 写 ---------- */
S.shardOf = (rec) => rec.col === 'students' ? 'students.json' : `${rec.col}/${new Date(rec.createdAt || 0).toISOString().slice(0, 7)}.json`;
const vers = {};
S.verOf = (path) => vers[path] || 0;
const markDirty = async (path) => {
  vers[path] = (vers[path] || 0) + 1;
  S.dirty.add(path);
  await S.kvSet('dirty', [...S.dirty]);
  T.sync && T.sync.schedule();
};
S.put = async (col, data) => {
  const now = Date.now();
  const prev = data.id ? S.mem[col].get(data.id) : null;
  const rec = { ...(prev || {}), ...data, col, id: data.id || T.uid() };
  rec.createdAt = (prev && prev.createdAt) || data.createdAt || now;
  rec.updatedAt = Math.max(now, ((prev && prev.updatedAt) || 0) + 1);
  delete rec.deleted;
  S.mem[col].set(rec.id, rec);
  await req(os('rec', 'readwrite').put(rec));
  await markDirty(S.shardOf(rec));
  emit({ col, id: rec.id, type: 'put' });
  return rec;
};
S.remove = async (col, id) => {
  const prev = S.mem[col].get(id); if (!prev) return;
  const rec = { id, col, createdAt: prev.createdAt, updatedAt: Math.max(Date.now(), prev.updatedAt + 1), deleted: true };
  S.mem[col].set(id, rec);
  await req(os('rec', 'readwrite').put(rec));
  await markDirty(S.shardOf(rec));
  emit({ col, id, type: 'remove' });
};
/* 同步/导入得到的记录：直接落盘，不标脏 */
S.applyRecords = async (recs, { markShards = false } = {}) => {
  if (!recs.length) return;
  const t = idb.transaction('rec', 'readwrite'); const st = t.objectStore('rec');
  for (const r of recs) { if (!S.mem[r.col]) continue; S.mem[r.col].set(r.id, r); st.put(r); }
  await done(t);
  if (markShards) for (const p of new Set(recs.map(S.shardOf))) await markDirty(p);
  emit({ type: 'sync', n: recs.length });
};

/* ---------- 分片与合并（电脑端工具用同样的规则） ---------- */
S.stable = (v) => {
  if (v === undefined || v === null) return 'null';
  if (Array.isArray(v)) return '[' + v.map(S.stable).join(',') + ']';
  if (typeof v === 'object') return '{' + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ':' + S.stable(v[k])).join(',') + '}';
  return JSON.stringify(v);
};
S.shardRecords = (path) => {
  const out = {};
  for (const col of COLS) for (const r of S.mem[col].values()) if (S.shardOf(r) === path) out[r.id] = r;
  return out;
};
S.allShards = () => { const s = new Set(); for (const col of COLS) for (const r of S.mem[col].values()) s.add(S.shardOf(r)); return s; };
S.merge = (local, remote) => {
  const merged = {}; const toLocal = []; let remoteChanged = false;
  for (const id of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const l = local[id], r = remote[id];
    if (!r) { merged[id] = l; remoteChanged = true; }
    else if (!l) { merged[id] = r; toLocal.push(r); }
    else if ((l.updatedAt || 0) > (r.updatedAt || 0)) { merged[id] = l; remoteChanged = true; }
    else { merged[id] = r; if (S.stable(l) !== S.stable(r)) toLocal.push(r); }
  }
  return { merged, toLocal, remoteChanged };
};
S.serialize = (records) => {
  const ids = Object.keys(records).sort();
  return '{"v":1,"records":{\n' + ids.map((id) => JSON.stringify(id) + ':' + S.stable(records[id])).join(',\n') + '\n}}\n';
};
S.parseShard = (text) => { const o = JSON.parse(text || '{}'); return o.records || {}; };
/* 同步期间这个分片又被改过（版本号变了）就保留脏标记，下次再传 */
S.clearDirty = async (path, ver) => {
  if (ver !== undefined && S.verOf(path) !== ver) return;
  S.dirty.delete(path); await S.kvSet('dirty', [...S.dirty]);
};

/* ---------- 图片 ---------- */
const urls = new Map();
S.imgPut = async (id, blob, { pending = true } = {}) => {
  await req(os('img', 'readwrite').put(blob, id));
  if (pending) { S.imgPending.add(id); await S.kvSet('imgPending', [...S.imgPending]); T.sync && T.sync.schedule(); }
};
S.imgGet = (id) => req(os('img').get(id));
S.imgKeys = () => req(os('img').getAllKeys());
S.imgDone = async (id) => { S.imgPending.delete(id); await S.kvSet('imgPending', [...S.imgPending]); };
S.imgURL = async (id) => {
  if (!id) return null;
  if (urls.has(id)) return urls.get(id);
  let blob = await S.imgGet(id);
  if (!blob && T.sync && T.sync.configured() && navigator.onLine) {
    // 翻到这一页才现取：只试一次、最多等 12 秒，别让人在课上干等
    try { blob = await T.sync.fetchImage(id, { waits: [], limit: 12e3 }); if (blob) await S.imgPut(id, blob, { pending: false }); } catch (e) { console.warn('取图失败', e); }
  }
  if (!blob) return null;
  const u = URL.createObjectURL(blob); urls.set(id, u); return u;
};

/* ---------- 备份 ---------- */
S.exportAll = () => ({ app: 'tutor-desk', v: 1, exportedAt: Date.now(), records: COLS.flatMap((c) => [...S.mem[c].values()]) });
S.importAll = async (obj) => {
  const recs = (obj && obj.records) || [];
  const take = recs.filter((r) => r && r.id && S.mem[r.col] && (!S.mem[r.col].get(r.id) || (S.mem[r.col].get(r.id).updatedAt || 0) < (r.updatedAt || 0)));
  await S.applyRecords(take, { markShards: true });
  return take.length;
};
S.wipe = async () => {
  for (const name of ['rec', 'img', 'kv']) await req(os(name, 'readwrite').clear());
  for (const c of COLS) S.mem[c].clear();
  S.dirty.clear(); S.imgPending.clear();
  emit({ type: 'wipe' });
};

/* ---------- 常用查询 ---------- */
S.lessonsOf = (sid) => S.list('lessons').filter((l) => l.studentId === sid).sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.time || '').localeCompare(a.time || ''));
/* 错题本：该学生所有课里标过 错/半对 的题，按最近一次结果 */
S.mistakesOf = (sid) => {
  const last = new Map();
  for (const l of S.lessonsOf(sid).slice().reverse()) {
    for (const [qid, v] of Object.entries(l.results || {})) last.set(qid, { mark: v, date: l.date, lessonId: l.id });
  }
  return [...last.entries()].filter(([, v]) => v.mark === 'w' || v.mark === 'h').map(([qid, v]) => ({ q: S.get('questions', qid), ...v })).filter((x) => x.q);
};
S.lessonQids = (l) => (l.blocks || []).flatMap((b) => b.qids || []);
})();
