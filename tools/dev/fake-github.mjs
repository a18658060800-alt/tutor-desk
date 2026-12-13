/* 本地“假 GitHub”：只实现家教台同步用到的几个接口，背后是一个普通的 git 工作区。
   用来在不碰真令牌的情况下，测试 iPad 端（网页）同步和 td.mjs 之间的往返。
   用法：node tools/dev/fake-github.mjs <仓库目录> [端口，默认 5399]
   仓库目录要先 git init，并设置 receive.denyCurrentBranch=updateInstead，td.mjs 才能往里 push。
   网页里：T.sync.api = 'http://127.0.0.1:5399'，令牌随便写一个以 test- 开头的。 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

const DIR = path.resolve(process.argv[2] || '.');
const PORT = +process.argv[3] || 5399;
const sha = (buf) => crypto.createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
const git = (...a) => spawnSync('git', a, { cwd: DIR, encoding: 'utf8' });
const H = { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS' };
const send = (res, code, obj) => { res.writeHead(code, H); res.end(obj === undefined ? '' : JSON.stringify(obj)); };
const body = (req) => new Promise((ok) => { const b = []; req.on('data', (c) => b.push(c)); req.on('end', () => ok(Buffer.concat(b).toString('utf8'))); });
let n = 0;

http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204);
  const u = new URL(req.url, 'http://x');
  console.log(++n, req.method, decodeURIComponent(u.pathname));
  const m = u.pathname.match(/^\/repos\/([^/]+)\/([^/]+)(\/.*)?$/);
  if (!m) return send(res, 404, { message: 'Not Found' });
  if (!/^Bearer test-/.test(req.headers.authorization || '')) return send(res, 401, { message: 'Bad credentials' });
  const rest = m[3] || '';
  if (!rest) return send(res, 200, { full_name: `${m[1]}/${m[2]}`, private: true });
  let mm;
  if ((mm = rest.match(/^\/git\/blobs\/([0-9a-f]{40})$/))) {
    const r = spawnSync('git', ['cat-file', 'blob', mm[1]], { cwd: DIR });
    return r.status === 0 ? send(res, 200, { sha: mm[1], encoding: 'base64', content: r.stdout.toString('base64') }) : send(res, 404, { message: 'Not Found' });
  }
  if (!(mm = rest.match(/^\/contents(?:\/(.*))?$/))) return send(res, 404, { message: 'Not Found' });
  const rp = (mm[1] || '').split('/').map(decodeURIComponent).join('/');
  if (rp.split('/').some((p) => p === '..' || p === '.git')) return send(res, 400, { message: 'bad path' });
  const abs = path.join(DIR, rp);
  if (req.method === 'GET') {
    if (!fs.existsSync(abs)) return send(res, 404, { message: 'Not Found' });
    if (fs.statSync(abs).isDirectory()) {
      const items = fs.readdirSync(abs).filter((x) => x !== '.git').sort().map((x) => {
        const p = path.join(abs, x), r = rp ? `${rp}/${x}` : x;
        return fs.statSync(p).isDirectory() ? { type: 'dir', name: x, path: r, sha: 'tree-' + r } : { type: 'file', name: x, path: r, sha: sha(fs.readFileSync(p)), size: fs.statSync(p).size };
      });
      if (!rp && !items.length) return send(res, 404, { message: 'This repository is empty.' });
      return send(res, 200, items);
    }
    const buf = fs.readFileSync(abs);
    return send(res, 200, { type: 'file', name: path.basename(abs), path: rp, sha: sha(buf), size: buf.length, encoding: 'base64', content: buf.toString('base64').replace(/.{60}/g, '$&\n') });
  }
  if (req.method === 'PUT') {
    const b = JSON.parse(await body(req));
    const exists = fs.existsSync(abs);
    if (exists && !b.sha) return send(res, 422, { message: 'Invalid request.\n\n"sha" wasn\'t supplied.' });
    if (exists && b.sha !== sha(fs.readFileSync(abs))) return send(res, 409, { message: `${rp} does not match ${b.sha}` });
    const buf = Buffer.from(b.content, 'base64');
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, buf);
    git('add', '--', rp);
    git('-c', 'user.name=fake-github', '-c', 'user.email=fake@localhost', 'commit', '-q', '-m', b.message || 'put');
    return send(res, exists ? 200 : 201, { content: { name: path.basename(rp), path: rp, sha: sha(buf) }, commit: { message: b.message } });
  }
  send(res, 405, { message: 'Method Not Allowed' });
}).listen(PORT, '127.0.0.1', () => console.log(`假 GitHub：http://127.0.0.1:${PORT} → ${DIR}`));
