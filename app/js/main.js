/* 数理家教台 · 启动：导航、同步按钮、离线缓存 */
(() => {
'use strict';
const S = T.store, Y = T.sync;

const navHTML = (big) => T.NAV.map(([v, name, ic]) => `<a href="#${v}" data-v="${v}">${T.icon(ic, big ? 22 : 18)}<span>${name}</span></a>`).join('');
T.$('#nav').innerHTML = navHTML(false);
T.$('#tabs').innerHTML = navHTML(true);
T.$('#set-btn').innerHTML = T.icon('gear', 22);
const sb = T.$('#sync-btn');
sb.innerHTML = T.icon('sync', 22) + '<span class="dot"></span>';
const syncUI = () => {
  const st = Y.status();
  sb.classList.toggle('spin', !!Y.busy);
  sb.querySelector('.dot').className = 'dot ' + (st.cls || '');
  sb.title = st.text; sb.setAttribute('aria-label', st.text);
};
sb.addEventListener('click', () => { if (Y.configured()) Y.run(); else T.go('settings'); });

const boot = async () => {
  try { await S.open(); }
  catch (e) {
    T.$('#view').innerHTML = `<div class="empty"><h3>本机存储打不开</h3><p>${T.esc(e.message || e)}</p><p class="small" style="margin-top:8px">如果是在“无痕浏览”里打开的，请换成普通模式。</p></div>`;
    return;
  }
  await Y.load();
  Y.on(syncUI); S.on(syncUI); syncUI();
  window.addEventListener('hashchange', T.render);
  T.render();
  setInterval(syncUI, 30e3); // 刷新“x 分钟前”
  if (Y.configured()) setTimeout(() => Y.run({ quiet: true }), 1200);
};
boot();

/* 离线缓存：只在正式部署（https）时启用；本机开发不缓存，改了文件刷新就能看到 */
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('离线缓存注册失败', e));
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) T.toast('新版本已经装好，下次打开时生效', 4000);
  });
}
})();
