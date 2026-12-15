// 顶部会不会被 iPad 弄糊、顶栏会不会滚走。改了 app/index.html、app.css 的外壳部分，或者加了新页面后跑一遍：node tools/dev/test-top.mjs
// iPadOS 26 起，系统会在网页顶部盖一层渐变模糊，认出一条合格的固定元素时才换成纯色（见 index.html 里 #edge 的说明）。
// 电脑上看不到那层模糊，所以这里照 WebKit 的规则，逐页判断系统认不认得出。
import { browser, check, finish, oops, site, sleep } from './lab.mjs';

const s = site(5397), b = await browser();
/* WebKit 的办法：在顶边正中、往下 4px 处点一下（不管 pointer-events），从点到的元素往外找第一个固定或吸顶的，看它够不够格。合格返回空字符串 */
const EDGE = `(()=>{
  const all=document.createElement('style'); all.textContent='*{pointer-events:auto!important}'; document.head.append(all);
  let e=document.elementFromPoint(innerWidth/2,4); all.remove();
  while(e&&!/fixed|sticky/.test(getComputedStyle(e).position)) e=e.parentElement;
  if(!e) return '顶上没有固定元素';
  const c=getComputedStyle(e), r=e.getBoundingClientRect(), bg=getComputedStyle(document.body).backgroundColor;
  if(r.width<.9*(innerWidth-8)||r.height<=10) return '不够宽或不够高：#'+e.id+' '+r.width+'×'+r.height;
  if(c.visibility!=='visible'||c.opacity<.1) return '看不见：#'+e.id;
  if(c.backgroundColor!==bg) return '颜色和页面不一样：#'+e.id+' '+c.backgroundColor+'，页面是 '+bg;
  return e.id==='edge'?'':'认到了会被藏掉的元素：#'+e.id+' .'+e.className;
})()`;
/* 垫高页面再滚到底，看顶栏还在不在最上面 */
const STAY = `(async()=>{
  const pad=document.createElement('div'); pad.style.height='4000px'; document.getElementById('view').append(pad); scrollTo(0,1e6); await new Promise(r=>setTimeout(r,60));
  const y=document.getElementById('top').getBoundingClientRect().top; pad.remove(); scrollTo(0,0); return y===0?'':'顶栏滚到了 '+Math.round(y);
})()`;
const SEED = `(async()=>{const S=T.store,st=await S.put('students',{name:'测试',grade:'九年级',subjects:['数学'],versions:{}});
  const q=await S.put('questions',{course:'mj',type:'解答题',diff:3,kps:['mj.quad'],stem:'求 $y=x^2-4x+3$ 的顶点坐标。',answer:'$(2,-1)$',solution:'配方'});
  const l=await S.put('lessons',{studentId:st.id,course:'mj',topic:'测试课',date:T.today(),time:'23:59',minutes:60,status:'plan',blocks:[{id:'a',type:'demo',title:'演示',minutes:10,demo:'quad'},{id:'b',type:'example',title:'例题',minutes:20,qids:[q.id]}]});
  return {st:st.id,l:l.id}})()`;
const FS = /^(class|d|board)(-|$)/; // 全屏页面，顶栏本来就藏着

try {
  await s.up();
  for (const [name, width, height, scheme] of [['横屏', 1180, 820, 'light'], ['竖屏深色', 820, 1180, 'dark'], ['分屏窄窗口', 420, 820, 'light']]) {
    const t = await b.device(); await t.cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await t.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
    await t.go(s.url); await t.sees(/欢迎使用/, 20e3); const id = await t.ev(SEED), bad = [], gone = [];
    // 全屏页面夹在中间：进出一次以后，后面的页面也要认得出
    const pages = ['home', 'students', `s-${id.st}`, 'board', 'lessons', `l-${id.l}`, `class-${id.l}`, `print-${id.l}`, 'bank', 'import', 'd-quad', 'demos', 'd-lens.near', 'demos-ph', 'settings', 'home'];
    for (const p of pages) {
      await t.ev(`T.go('${p}')`); await sleep(250);
      const x = await t.ev(EDGE); if (x) bad.push(`${p} ${x}`);
      if (!FS.test(p)) { const y = await t.ev(STAY); if (y) gone.push(`${p} ${y}`); }
    }
    check(`${name}：${pages.length} 个页面顶部都认得出，不会糊`, !bad.length, bad.join('；'));
    check(`${name}：长页面滚到底，顶栏还在`, !gone.length, gone.join('；'));
    await t.ev(`T.go('students-new')`); await sleep(300);
    const modal = await t.ev(`!!document.querySelector('.modal-bg')`), x = await t.ev(EDGE); check(`${name}：开着弹窗也认得出`, modal && !x, x);
    await t.close();
  }

  let t = await b.device(); await t.go(s.url); await t.sees(/欢迎使用/, 20e3);
  const tap = await t.ev(`(()=>{const a=document.querySelector('#nav a:nth-child(2)'),r=a.getBoundingClientRect(),e=document.elementFromPoint(r.x+r.width/2,r.y+2);return {y:r.y+2,hit:!!e&&e.closest('a')===a,clip:getComputedStyle(document.getElementById('edge')).webkitBackgroundClip}})()`);
  check('顶边条不画东西，也不挡手指', tap.hit && tap.y < 12 && tap.clip === 'text', JSON.stringify(tap));
  await t.cdp('Emulation.setEmulatedMedia', { media: 'print' });
  check('打印样式没有把它藏掉', (await t.ev(`getComputedStyle(document.getElementById('edge')).display`)) === 'block'); await t.close();

  t = await b.device(); s.net.block = /app\.css$/; await t.go(s.url); await t.sees(/正在重试/, 15e3);
  const first = await t.ev(EDGE), bare = await t.ev(`getComputedStyle(document.getElementById('top')).visibility`); s.net.block = null;
  check('样式表还没下来时（第一帧）就认得出', !first && bare === 'hidden', first); await t.close();
} catch (e) { oops(e); }
await finish(s.down, b.close);
