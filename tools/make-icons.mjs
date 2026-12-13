// 生成应用图标（PNG），不依赖任何库：纸色底 + 坐标格 + 墨蓝抛物线 + 红点。
// node tools/make-icons.mjs
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../app/icons/', import.meta.url));
mkdirSync(out, { recursive: true });

/* ---------- PNG 编码 ---------- */
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
const png = (w, h, rgba) => {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
};

/* ---------- 画 ---------- */
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const PAPER = hex('#f7f6f2'), INK = hex('#15233f'), RED = hex('#d6342a'), GRID = hex('#e2e4e9');
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const segDist = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  const t = L ? clamp01(((px - ax) * dx + (py - ay) * dy) / L) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
};

/* size 像素；scale 内容占比；round 圆角（false = 铺满，交给系统裁切） */
function icon(size, { scale = 0.86, round = false } = {}) {
  const buf = Buffer.alloc(size * size * 4);
  const k = (size / 32) * scale, off = (size * (1 - scale)) / 2; // 世界坐标 0–32 → 像素
  const P = (x, y) => [off + x * k, off + y * k];
  const pts = [];
  for (let i = 0; i <= 240; i++) {
    const t = i / 240, u = 1 - t;
    pts.push(P(u * u * u * 4 + 3 * u * u * t * 10 + 3 * u * t * t * 22 + t * t * t * 28, u * u * u * 26 + 3 * u * u * t * 2 + 3 * u * t * t * 2 + t * t * t * 26));
  }
  const hw = (2.5 * k) / 2, [dx0, dy0] = P(16, 8), dr = 3.3 * k, ring = dr + 1.1 * k;
  const R = size * 0.225; // 圆角半径
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5, py = y + 0.5;
      let col = PAPER;
      // 坐标格：每 4 个单位一条细线
      const wx = (px - off) / k, wy = (py - off) / k;
      const g = Math.min(Math.abs(wx - 4 * Math.round(wx / 4)), Math.abs(wy - 4 * Math.round(wy / 4))) * k;
      col = mix(col, GRID, clamp01(Math.max(0.7, size / 300) - g));
      // 抛物线
      let d = Infinity;
      for (let i = 1; i < pts.length; i++) { const s = segDist(px, py, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]); if (s < d) d = s; }
      col = mix(col, INK, clamp01(hw + 0.5 - d));
      // 红点（外圈留一道纸色，和线分开）
      const dd = Math.hypot(px - dx0, py - dy0);
      col = mix(col, PAPER, clamp01(ring + 0.5 - dd));
      col = mix(col, RED, clamp01(dr + 0.5 - dd));
      // 圆角
      let a = 1;
      if (round) {
        const qx = Math.max(Math.abs(px - size / 2) - (size / 2 - R), 0), qy = Math.max(Math.abs(py - size / 2) - (size / 2 - R), 0);
        a = clamp01(R + 0.5 - Math.hypot(qx, qy));
      }
      const o = (y * size + x) * 4;
      buf[o] = Math.round(col[0]); buf[o + 1] = Math.round(col[1]); buf[o + 2] = Math.round(col[2]); buf[o + 3] = Math.round(a * 255);
    }
  }
  return png(size, size, buf);
}

const jobs = [
  ['icon-180.png', 180, { scale: 0.82 }], // iPad 主屏幕（系统自己裁圆角）
  ['icon-192.png', 192, { scale: 0.8, round: true }],
  ['icon-512.png', 512, { scale: 0.8, round: true }],
  ['icon-512-maskable.png', 512, { scale: 0.6 }], // 安卓自适应图标：内容在中间安全区
];
for (const [name, size, o] of jobs) { writeFileSync(out + name, icon(size, o)); console.log('已生成', name); }
