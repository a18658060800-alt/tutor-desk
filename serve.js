// 本地预览服务器（只在电脑上调试用）：node serve.js
// 只监听本机；端口被占用时自动顺延。iPad 上课用的是发布到 GitHub Pages 的版本。
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, 'app');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.ico': 'image/x-icon',
};

const server = http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch { res.writeHead(400); return res.end(); }
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(root, p));
  if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache' });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
});

let port = Number(process.env.PORT) || 5320;
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE' && port < 5350) { server.listen(++port, '127.0.0.1'); }
  else { console.error('启动失败：', err.message); process.exit(1); }
});
server.on('listening', () => console.log(`\n  数理家教台（本地预览） →  http://localhost:${port}\n`));
server.listen(port, '127.0.0.1');
