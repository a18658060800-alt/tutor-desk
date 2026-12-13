/* 数理家教台 · 与 GitHub 私有仓库同步
   iPad / 电脑各自存一份本机数据；联网时与私有仓库里的分片文件按“每条记录取较新者”合并。
   令牌只存在本机，只发给 api.github.com。 */
(() => {
'use strict';
const S = T.store;
const Y = T.sync = { cfg: null, state: { shas: {}, last: 0, err: '' }, busy: false, subs: new Set() };
Y.api = 'https://api.github.com'; // 只在本机测试（tools/dev/fake-github.mjs）时改成假的接口

class SyncError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const emit = () => { for (const fn of [...Y.subs]) { try { fn(); } catch (e) { console.error(e); } } };
Y.on = (fn) => { Y.subs.add(fn); return () => Y.subs.delete(fn); };

Y.load = async () => {
  Y.cfg = (await S.kvGet('syncCfg')) || null;
  Y.state = (await S.kvGet('syncState')) || { shas: {}, last: 0, err: '' };
};
Y.configured = () => !!(Y.cfg && Y.cfg.token && Y.cfg.owner && Y.cfg.repo);
Y.defaultOwner = () => (location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : '');
Y.save = async (cfg) => {
  Y.cfg = cfg; await S.kvSet('syncCfg', cfg);
  Y.state = { shas: {}, last: 0, err: '' }; await S.kvSet('syncState', Y.state);
  emit();
};
Y.status = () => {
  if (!Y.configured()) return { text: '还没设置同步', cls: '' };
  if (Y.busy) return { text: '正在同步…', cls: 'warn' };
  if (Y.state.err) return { text: '同步失败：' + Y.state.err, cls: 'err' };
  const n = S.dirty.size + S.imgPending.size;
  if (n) return { text: `有 ${n} 处改动等待上传`, cls: 'warn' };
  if (Y.state.lack) return { text: `还有 ${Y.state.lack} 张题图没下载`, cls: 'warn' };
  return { text: '已同步 · ' + T.ago(Y.state.last), cls: 'ok' };
};

/* ---------- GitHub 接口 ---------- */
const br = () => encodeURIComponent((Y.cfg && Y.cfg.branch) || 'main');
const enc = new TextEncoder(), dec = new TextDecoder();
const b64enc = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
const b64dec = (b64) => { const s = atob(String(b64).replace(/\s/g, '')); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; };
const encPath = (p) => p.split('/').map(encodeURIComponent).join('/');

/* 国内连 GitHub 时好时坏：每个请求有时限，断了隔一会儿再试。
   上传时“其实传上去了、只是回复丢了”也不怕：再传会报冲突，走合并那条路，不会重复 */
async function gh(method, path, body, { waits = [800, 2500], limit = body ? 120e3 : 45e3 } = {}) {
  let res, text;
  for (let i = 0; ; i++) {
    const ac = new AbortController(), timer = setTimeout(() => ac.abort(), limit);
    try {
      res = await fetch(`${Y.api}/repos/${encodeURIComponent(Y.cfg.owner)}/${encodeURIComponent(Y.cfg.repo)}${path}`, {
        method, cache: 'no-store', signal: ac.signal,
        headers: { Authorization: `Bearer ${Y.cfg.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
      text = await res.text(); // 正文也可能传到一半断掉，一起算进重试
      if (res.status < 500 || i >= waits.length) break;
    } catch {
      if (i >= waits.length || !navigator.onLine) throw new SyncError('net', '连不上 GitHub，联网后再试');
    } finally { clearTimeout(timer); }
    await T.sleep(waits[i]);
  }
  const json = () => { try { return JSON.parse(text || '{}'); } catch { return {}; } };
  if (res.status === 404) return null;
  if (res.status === 401) throw new SyncError('auth', '令牌无效或已过期，请重新生成');
  if (res.status === 403 || res.status === 429) throw new SyncError('perm', /rate limit/i.test(text) ? '请求太频繁，过一会儿再同步' : '令牌没有这个仓库的读写权限');
  if (res.status === 409 || res.status === 422) throw new SyncError('conflict', json().message || '版本冲突');
  if (!res.ok) throw new SyncError('http', `GitHub 返回 ${res.status}`);
  return json();
}
async function listDir(dir) {
  const r = await gh('GET', `/contents${dir ? '/' + encPath(dir) : ''}?ref=${br()}`);
  return Array.isArray(r) ? r : null;
}
async function getFile(path, opt) {
  const f = await gh('GET', `/contents/${encPath(path)}?ref=${br()}`, null, opt);
  if (!f) return null;
  let b64 = f.content;
  if (!b64 && f.sha) { const blob = await gh('GET', `/git/blobs/${f.sha}`, null, opt); b64 = blob && blob.content; }
  return { sha: f.sha, bytes: b64dec(b64 || '') };
}
async function putFile(path, bytes, sha, message) {
  const body = { message, content: b64enc(bytes), branch: (Y.cfg && Y.cfg.branch) || 'main' };
  if (sha) body.sha = sha;
  const r = await gh('PUT', `/contents/${encPath(path)}`, body);
  return r && r.content && r.content.sha;
}
Y.test = async (cfg) => {
  const old = Y.cfg; Y.cfg = cfg;
  try { const root = await gh('GET', ''); if (!root) throw new SyncError('404', '找不到这个仓库，或令牌没授权它'); return root.private ? '连接成功（私有仓库）' : '连接成功，但这个仓库是公开的，学生信息会被别人看到，建议改成私有'; }
  finally { Y.cfg = old; }
};

/* ---------- 合并一个分片 ---------- */
async function syncShard(path, remoteSha, attempt = 0) {
  const ver = S.verOf(path);
  const dirty = S.dirty.has(path);
  if (remoteSha && remoteSha === Y.state.shas[path] && !dirty) return { pulled: 0, pushed: 0 };
  let remote = {}, sha = null;
  if (remoteSha) { const f = await getFile(path); if (f) { remote = S.parseShard(dec.decode(f.bytes)); sha = f.sha; } }
  const { merged, toLocal, remoteChanged } = S.merge(S.shardRecords(path), remote);
  if (toLocal.length) await S.applyRecords(toLocal);
  let pushed = 0;
  if (remoteChanged && Object.keys(merged).length) {
    try { sha = await putFile(path, enc.encode(S.serialize(merged)), sha, `同步 ${path}`); pushed = 1; }
    catch (e) {
      if (e.code === 'conflict' && attempt < 2) { const fresh = await gh('GET', `/contents/${encPath(path)}?ref=${br()}`); return syncShard(path, fresh && fresh.sha, attempt + 1); }
      throw e;
    }
  }
  Y.state.shas[path] = sha;
  await S.clearDirty(path, ver);
  return { pulled: toLocal.length, pushed };
}

/* ---------- 整体同步 ---------- */
const missing = new Map(); // 远端也没有的图片 → 什么时候查的；十分钟内不再去取
/* 题目用到、本机还没有的图片；近期要上的课用到的排在前面 */
const imgsToGet = async () => {
  const have = new Set(await S.imgKeys()), out = new Set();
  const want = (q) => { if (q && q.img && !have.has(q.img) && Date.now() - (missing.get(q.img) || 0) > 600e3) out.add(q.img); };
  const plan = S.list('lessons').filter((l) => l.status !== 'done').sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
  for (const l of plan) for (const id of S.lessonQids(l)) want(S.get('questions', id));
  for (const q of S.list('questions')) want(q);
  return [...out];
};
let timer = null, fails = 0;
const again = (ms) => { clearTimeout(timer); timer = setTimeout(() => Y.run({ quiet: true }), ms); };
Y.run = async ({ quiet = false } = {}) => {
  if (!Y.configured() || Y.busy) return null;
  if (!navigator.onLine) { if (!quiet) T.toast('现在没网，联网后会自动同步'); return null; }
  Y.busy = true; emit();
  let pulled = 0, pushed = 0;
  try {
    let root = await listDir('');
    if (!root) {
      if (!(await gh('GET', ''))) throw new SyncError('404', '找不到数据仓库：检查用户名、仓库名，以及令牌是否授权了这个仓库');
      root = []; // 仓库存在但还是空的：直接往里写
    }
    const remote = new Map();
    for (const f of root) if (f.type === 'file' && f.name === 'students.json') remote.set(f.path, f.sha);
    for (const dir of ['lessons', 'questions']) {
      if (!root.some((f) => f.type === 'dir' && f.name === dir)) continue;
      for (const f of (await listDir(dir)) || []) if (f.type === 'file' && f.name.endsWith('.json')) remote.set(f.path, f.sha);
    }
    const paths = new Set([...remote.keys(), ...S.dirty]);
    for (const p of S.allShards()) if (!remote.has(p)) paths.add(p);
    for (const p of paths) { const r = await syncShard(p, remote.get(p)); pulled += r.pulled; pushed += r.pushed; }
    for (const id of [...S.imgPending]) {
      const blob = await S.imgGet(id);
      if (blob) {
        try { await putFile(`img/${id}.jpg`, new Uint8Array(await blob.arrayBuffer()), null, `图片 ${id}`); }
        catch (e) { if (e.code !== 'conflict') throw e; } // 已存在就算传过了
        pushed++;
      }
      await S.imgDone(id);
    }
    // 图片（比如电脑上加的）也下载到本机：上课没网也能看。一次最多 60 张，没下完的过一会儿接着下
    const imgs = await imgsToGet();
    for (const id of imgs.slice(0, 60)) {
      const blob = await Y.fetchImage(id);
      if (blob) await S.imgPut(id, blob, { pending: false }); else missing.set(id, Date.now());
    }
    if (imgs.length > 60) again(1500);
    fails = 0;
    Y.state.last = Date.now(); Y.state.err = '';
    if (!quiet) T.toast(pulled || pushed ? `同步完成：收到 ${pulled} 条，上传 ${pushed} 处` : '已是最新');
  } catch (e) {
    Y.state.err = e.message || String(e);
    if (!quiet) T.toast('同步失败：' + Y.state.err, 4200);
    console.warn('同步失败', e);
    if ((e.code === 'net' || e.code === 'http') && fails < 6) { fails++; again(20e3 * fails); } // 网络问题：过一会儿自动再来
  } finally {
    Y.busy = false;
    Y.state.lack = (await imgsToGet()).length;
    await S.kvSet('syncState', Y.state);
    emit();
  }
  return { pulled, pushed };
};
Y.fetchImage = async (id, opt) => {
  const f = await getFile(`img/${id}.jpg`, opt);
  return f ? new Blob([f.bytes], { type: 'image/jpeg' }) : null;
};

/* 本机有改动 → 稍等片刻自动上传；恢复联网 / 回到前台 → 拉取 */
Y.schedule = () => {
  emit();
  if (Y.configured()) again(6000);
};
window.addEventListener('online', () => Y.run({ quiet: true }));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Y.configured() && Date.now() - (Y.state.last || 0) > 3 * 60e3) Y.run({ quiet: true });
});
})();
