// 坏网络下的同步：两台“设备” ⇄ 会丢包的代理 ⇄ 本地假 GitHub（fake-github.mjs），看数据最后是不是一条不少。
// 改了 app/js/sync.js 或 store.js 后跑一遍：node tools/dev/test-sync.mjs
import http from 'node:http';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, browser, check, finish, oops, site, sleep, tmp } from './lab.mjs';

const repo = join(tmp, 'repo'); mkdirSync(repo);
const git = (...a) => execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@localhost', '-c', 'core.safecrlf=false', ...a], { cwd: repo });
git('init', '-q', '-b', 'main'); writeFileSync(join(repo, 'README.md'), 'test\n'); git('add', '.'); git('commit', '-q', '-m', 'init');
const fake = spawn(process.execPath, [join(ROOT, 'tools', 'dev', 'fake-github.mjs'), repo, '5397'], { stdio: 'ignore' });

/* 代理：请求没送到、送到了但回复丢了、正文传一半断了，各占三分之一 */
const net = { fail: 0, dead: false }, stat = { all: 0, bad: 0 }; let order = [];
const proxy = http.createServer((req, res) => {
  const chunks = []; req.on('data', (c) => chunks.push(c)); req.on('error', () => {});
  req.on('end', () => {
    if (net.dead) return req.socket.destroy();
    const real = req.method !== 'OPTIONS', dice = real ? Math.random() : 1; if (real) { stat.all++; if (dice < net.fail) stat.bad++; }
    if (dice < net.fail / 3) return req.socket.destroy();
    const up = http.request({ host: '127.0.0.1', port: 5397, path: req.url, method: req.method, headers: { ...req.headers, host: 'x' } }, (r) => {
      const out = []; r.on('data', (c) => out.push(c)); r.on('end', () => {
        const buf = Buffer.concat(out), m = req.url.match(/\/img\/([^?]+)\.jpg/), h = { ...r.headers, 'content-length': buf.length }; delete h['transfer-encoding'];
        if (req.method === 'GET' && m && r.statusCode === 200) order.push(m[1]);
        if (dice < (net.fail * 2) / 3) return req.socket.destroy();
        res.writeHead(r.statusCode, h);
        if (dice < net.fail && buf.length > 20) { res.write(buf.subarray(0, buf.length >> 1)); return setTimeout(() => req.socket.destroy(), 10); }
        res.end(buf);
      });
    });
    up.on('error', () => req.socket.destroy()); up.end(Buffer.concat(chunks));
  });
});
await new Promise((r) => proxy.listen(5395, '127.0.0.1', r));
const s = site(5396); s.build(); await s.up();
const b = await browser();

const device = async () => {
  const t = await b.device(); await t.go(s.url); await t.until((x) => x.s === 'ready' && x.started, 60e3); await t.sees(/欢迎使用/, 5000);
  await t.ev(`T.sync.api='http://127.0.0.1:5395'; T.sync.save({owner:'someone',repo:'tutor-desk-data',token:'test-abc',branch:'main'})`);
  t.sync = () => t.ev('T.sync.run({quiet:true})'); // 只点这一次，之后全靠它自己重试
  t.settle = async (ms) => { const t0 = Date.now(); for (;;) { const st = await t.ev('({...T.sync.status(),busy:T.sync.busy})'); if (st.cls === 'ok' && !st.busy) return { ok: true, sec: Math.round((Date.now() - t0) / 1000), st }; if (Date.now() - t0 > ms) return { ok: false, sec: Math.round(ms / 1000), st }; await sleep(200); } };
  return t;
};
const records = (dir) => (existsSync(join(repo, dir)) ? readdirSync(join(repo, dir)) : []).reduce((n, f) => n + Object.keys(JSON.parse(readFileSync(join(repo, dir, f), 'utf8')).records).length, 0);

try {
  const A = await device();
  await A.ev(`(async()=>{const S=T.store,st=await S.put('students',{name:'测试生',grade:'九年级',subjects:['数学']}),qids=[];
    for(let i=0;i<75;i++){const c=document.createElement('canvas');c.width=c.height=40;const g=c.getContext('2d');g.fillStyle='hsl('+i*5+',60%,50%)';g.fillRect(0,0,40,40);
      const img='im'+String(i).padStart(3,'0')+Math.random().toString(36).slice(2,8);await S.imgPut(img,await new Promise(r=>c.toBlob(r,'image/jpeg',.8)));
      qids.push((await S.put('questions',{course:'mj',type:'解答题',diff:3,kps:[],stem:'第'+i+'题',img})).id)}
    await S.put('lessons',{studentId:st.id,course:'mj',topic:'测试课',date:T.today(),time:'23:59',minutes:120,status:'plan',blocks:[{id:'b1',type:'example',title:'例题',minutes:60,qids:qids.slice(-5)}]})})()`);
  net.fail = 0.3; await A.sync(); let r = await A.settle(300e3);
  const imgs = existsSync(join(repo, 'img')) ? readdirSync(join(repo, 'img')) : [];
  check('丢包 30% 时上传 75 题 75 图：一条不少', r.ok && imgs.length === 75 && imgs.every((f) => statSync(join(repo, 'img', f)).size > 100) && records('questions') === 75 && records('lessons') === 1, `${stat.bad}/${stat.all} 个请求出错`);

  const B = await device(); order = []; Object.assign(stat, { all: 0, bad: 0 });
  await B.sync(); r = await B.settle(300e3);
  const n = await B.ev(`(async()=>{const S=T.store,k=new Set(await S.imgKeys());let ok=0;for(const q of S.list('questions'))if(k.has(q.img)&&(await S.imgGet(q.img)).size>100)ok++;return ok})()`);
  check('丢包 30% 时另一台设备下载：一条不少', r.ok && n === 75, `${r.sec} 秒，${stat.bad}/${stat.all} 个请求出错`);
  const need = await B.ev(`T.store.lessonQids(T.store.list('lessons')[0]).map(i=>T.store.get('questions',i).img)`), first = [...new Set(order)].slice(0, 5);
  check('近期要上的课用到的图最先下', need.every((x) => first.includes(x)));
  check('首页写明这节课没网也能上', !!(await B.sees(/没网也能上这节课，5 张题图都在本机/, 5000)));

  await B.ev(`T.go('demos')`); net.dead = true;
  await B.ev(`new Promise((ok,no)=>{const q=indexedDB.open('tutor-desk');q.onerror=()=>no(q.error);q.onsuccess=()=>{const t=q.result.transaction('img','readwrite');for(const x of ${JSON.stringify(need.slice(0, 2))})t.objectStore('img').delete(x);t.oncomplete=()=>{q.result.close();ok()}}})`);
  await B.ev(`T.go('home')`);
  check('少了两张图时首页如实提醒', !!(await B.sees(/有 2 张题图还没下载到本机/, 5000)));
  net.dead = false; net.fail = 0; await B.sync(); r = await B.settle(60e3);
  check('网好了再同步，图补齐', r.ok && !!(await B.sees(/5 张题图都在本机/, 5000)));

  net.dead = true;
  await B.ev(`(async()=>{await T.store.put('lessons',{...T.store.list('lessons')[0],summary:'断网时写的课后记录'});await T.sync.run({quiet:true})})()`);
  const bad = await B.ev('T.sync.status().cls'); net.dead = false; r = await B.settle(90e3);
  check('断网时写的课后记录，网好后自动传上去', bad !== 'ok' && r.ok && readdirSync(join(repo, 'lessons')).some((f) => readFileSync(join(repo, 'lessons', f), 'utf8').includes('断网时写的课后记录')), `恢复后 ${r.sec} 秒`);
} catch (e) { oops(e); }
await finish(s.down, b.close, () => proxy.close(), () => fake.kill());
