/**
 * Generador determinista de assets reales para KAKAO NEXUS Mobile (`team-core/mobile/assets/`):
 * - assets/brand/{icon,adaptive-icon,monochrome-icon,splash-icon,favicon}.png
 * - assets/icons/{aurea-mark,bio-01,env-sensor,door-magnetic,hopper-stock,vault-climate,quarantine-seal,sod-shield,farm-to-bar-cert}.svg
 * - assets/images/{login-cacao-hero,corridor-sedes-map,empty-alerts,empty-approvals,camera-permission}.png
 * - assets/video/{kakao-mobile-intro.mp4,intro-poster.png}
 *
 * Cero dependencias externas: PNG RGBA puro en Node.js + FFmpeg 9.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();
const BRAND_DIR = path.join(ROOT, 'assets', 'brand');
const ICONS_DIR = path.join(ROOT, 'assets', 'icons');
const IMAGES_DIR = path.join(ROOT, 'assets', 'images');
const VIDEO_DIR = path.join(ROOT, 'assets', 'video');

for (const dir of [BRAND_DIR, ICONS_DIR, IMAGES_DIR, VIDEO_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

// ---------- PNG Writer minimal (zero deps) ----------
const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  crcTable[i] = c >>> 0;
}
function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}
function writePng(filePath, width, height, pixelFn) {
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0;
    for (let x = 0; x < width; x++) {
      const [r, g, b, a = 255] = pixelFn(x, y, width, height);
      const off = y * stride + 1 + x * 4;
      raw[off] = Math.max(0, Math.min(255, Math.round(r)));
      raw[off + 1] = Math.max(0, Math.min(255, Math.round(g)));
      raw[off + 2] = Math.max(0, Math.min(255, Math.round(b)));
      raw[off + 3] = Math.max(0, Math.min(255, Math.round(a)));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const idat = zlib.deflateSync(raw, { level: 6 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  fs.writeFileSync(filePath, Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]));
}

// ---------- Math & Noise Helpers ----------
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mixRgb = (c1, c2, t) => {
  const k = clamp01(t);
  return [lerp(c1[0], c2[0], k), lerp(c1[1], c2[1], k), lerp(c1[2], c2[2], k)];
};
const hash2 = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
};
function smoothNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm(x, y, oct = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < oct; i++) {
    val += amp * smoothNoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

// ---------- Shared Isotype Renderer (Cacao Pod + Biometric Grooves + Emerald Node) ----------
function sampleAureaEmblem(nx, ny, scale, mono = false) {
  // nx, ny in [-1, 1]; returns [r, g, b, alpha]
  const x = nx / scale;
  const y = ny / scale;
  // Slightly pointed cacao pod envelope
  const pinch = 1 - 0.34 * Math.min(1, y * y * 1.15);
  const podDist = Math.hypot(x / (0.56 * Math.max(0.28, pinch)), y / 0.84);

  const gold = mono ? [255, 255, 255] : [201, 148, 56];
  const goldBright = mono ? [255, 255, 255] : [232, 188, 102];
  const emerald = mono ? [255, 255, 255] : [60, 208, 153];
  const darkFill = [29, 21, 17];

  const outerRing = Math.exp(-Math.pow((podDist - 0.94) / 0.055, 2));
  const midGroove = Math.exp(-Math.pow((podDist - 0.67) / 0.036, 2));
  const innerGroove = Math.exp(-Math.pow((podDist - 0.42) / 0.032, 2));
  const centerLine = Math.abs(y) < 0.72 ? Math.exp(-Math.pow(x / 0.022, 2)) * 0.45 : 0;

  // Biometric break gap on outer groove for authenticity
  const bioGap = y > 0.25 && y < 0.55 && x > 0.2 ? 0.15 : 1;
  // Subtle geometric stem at top
  const stem = y < -0.78 && y > -1.0 && Math.abs(x) < 0.055 ? 1 : 0;
  // Orbital biometric arc
  const r = Math.hypot(x, y);
  const orbit = r > 0.86 && Math.abs(r - 0.98) < 0.018 && (x > 0.1 || y < -0.2) ? 0.55 : 0;

  // Emerald biometric node in center
  const nodeDist = Math.hypot(x, y);
  const nodeHalo = mono ? 0 : Math.exp(-Math.pow(nodeDist / 0.21, 2)) * 0.48;
  const nodeCore = nodeDist < 0.115 ? 1 : 0;

  let alpha = 0;
  let col = darkFill;

  if (!mono && podDist < 0.92) {
    const shade = clamp01(1 - podDist * 0.45);
    col = mixRgb([18, 13, 10], [42, 30, 22], shade);
    alpha = 0.96;
  }

  const lineStrength = Math.max(outerRing * bioGap, midGroove * 0.9, innerGroove * 0.85, centerLine, stem * 0.9, orbit);
  if (lineStrength > 0.04) {
    col = mixRgb(col, mixRgb(gold, goldBright, clamp01(outerRing + stem)), lineStrength);
    alpha = Math.max(alpha, clamp01(lineStrength * 1.15));
  }

  if (nodeHalo > 0.05) {
    col = mixRgb(col, emerald, nodeHalo);
  }
  if (nodeCore > 0) {
    col = emerald;
    alpha = 1;
  }

  return [col[0], col[1], col[2], alpha * 255];
}

function renderBrandIcons() {
  // 1. icon.png (1024x1024)
  writePng(path.join(BRAND_DIR, 'icon.png'), 1024, 1024, (x, y, w, h) => {
    const nx = (x - w / 2) / (w / 2);
    const ny = (y - h / 2) / (h / 2);
    const r = Math.hypot(nx, ny);
    let bg = mixRgb([18, 13, 10], [34, 24, 18], clamp01(1 - r * 0.95));
    const glow = Math.exp(-Math.pow(r / 0.68, 2));
    bg = mixRgb(bg, [120, 82, 28], glow * 0.28);
    // Subtle corner technical frame
    const frame = Math.max(Math.abs(nx), Math.abs(ny));
    if (frame > 0.86 && frame < 0.872) {
      bg = mixRgb(bg, [201, 148, 56], 0.35);
    }
    const [er, eg, eb, ea] = sampleAureaEmblem(nx, ny, 0.72, false);
    const k = ea / 255;
    const out = mixRgb(bg, [er, eg, eb], k);
    return [...out, 255];
  });

  // 2. adaptive-icon.png (1024x1024 transparent, safe-zone 60%)
  writePng(path.join(BRAND_DIR, 'adaptive-icon.png'), 1024, 1024, (x, y, w, h) => {
    const nx = (x - w / 2) / (w / 2);
    const ny = (y - h / 2) / (h / 2);
    return sampleAureaEmblem(nx, ny, 0.60, false);
  });

  // 3. monochrome-icon.png (1024x1024 white on transparent)
  writePng(path.join(BRAND_DIR, 'monochrome-icon.png'), 1024, 1024, (x, y, w, h) => {
    const nx = (x - w / 2) / (w / 2);
    const ny = (y - h / 2) / (h / 2);
    return sampleAureaEmblem(nx, ny, 0.60, true);
  });

  // 4. splash-icon.png (1024x1024 clean emblem on transparent)
  writePng(path.join(BRAND_DIR, 'splash-icon.png'), 1024, 1024, (x, y, w, h) => {
    const nx = (x - w / 2) / (w / 2);
    const ny = (y - h / 2) / (h / 2);
    return sampleAureaEmblem(nx, ny, 0.74, false);
  });

  // 5. favicon.png (64x64)
  writePng(path.join(BRAND_DIR, 'favicon.png'), 64, 64, (x, y, w, h) => {
    const nx = (x - w / 2) / (w / 2);
    const ny = (y - h / 2) / (h / 2);
    const bx = Math.abs(nx) - 0.76;
    const by = Math.abs(ny) - 0.76;
    const sdf = Math.hypot(Math.max(bx, 0), Math.max(by, 0)) - 0.18;
    if (sdf > 0.04) return [0, 0, 0, 0];
    const [er, eg, eb, ea] = sampleAureaEmblem(nx, ny, 0.76, false);
    const out = mixRgb([18, 13, 10], [er, eg, eb], ea / 255);
    return [...out, 255];
  });
}

// ---------- Custom Vector SVG Icons ----------
function writeSvgIcons() {
  const wrap = (body, vb = '0 0 24 24') =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">\n${body}\n</svg>\n`;

  const icons = {
    'aurea-mark.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none">
  <rect width="64" height="64" rx="16" fill="#1D1511" stroke="#31241C" stroke-width="2"/>
  <path d="M32 10C21 15 16 25 16 34C16 44 23 52 32 55C41 52 48 44 48 34C48 25 43 15 32 10Z" stroke="#C99438" stroke-width="2.5"/>
  <path d="M32 17C25 21 22 27 22 34C22 41 26 46 32 49C38 46 42 41 42 34C42 27 39 21 32 17Z" stroke="#E8BC66" stroke-width="1.6" stroke-dasharray="38 6"/>
  <path d="M32 23C28 26 27 30 27 34C27 38 29 41 32 43C35 41 37 38 37 34C37 30 36 26 32 23Z" stroke="#C99438" stroke-width="1.4"/>
  <circle cx="32" cy="34" r="3.6" fill="#3CD099"/>
</svg>\n`,
    'bio-01.svg': wrap(`  <path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/>
  <path d="M14 13.12c0 2.38 0 6.38-1 8.88"/>
  <path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/>
  <path d="M2 12a10 10 0 0 1 18-6"/>
  <path d="M2 16h.01"/>
  <path d="M21.8 16c.2-2 .131-5.354 0-6"/>
  <path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/>
  <path d="M8.65 22c.21-.66.45-1.32.57-2"/>
  <path d="M9 6.8a6 6 0 0 1 9 5.2v2"/>`),
    'env-sensor.svg': wrap(`  <path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0Z"/>
  <path d="M12 9v8"/>
  <circle cx="12" cy="17.5" r="1.5" fill="currentColor" stroke="none"/>`),
    'door-magnetic.svg': wrap(`  <rect x="4" y="3" width="12" height="18" rx="1.5"/>
  <circle cx="13" cy="12" r="1" fill="currentColor" stroke="none"/>
  <path d="M19 8v8"/>
  <path d="M21.5 10v4"/>`),
    'hopper-stock.svg': wrap(`  <path d="M3 4h18l-4 9v5l-5 3-5-3v-5L3 4Z"/>
  <path d="M6.5 9h11"/>
  <path d="M8.5 13h7"/>`),
    'vault-climate.svg': wrap(`  <rect x="3" y="4" width="18" height="16" rx="2.5"/>
  <circle cx="12" cy="12" r="4"/>
  <path d="M12 8v1.5M12 14.5V16M8 12h1.5M14.5 12H16"/>
  <path d="M7 20v1.5M17 20v1.5"/>`),
    'quarantine-seal.svg': wrap(`  <path d="M12 2.5 19.5 6v6.2c0 4.6-3.2 8.4-7.5 9.6-4.3-1.2-7.5-5-7.5-9.6V6L12 2.5Z"/>
  <path d="M12 8v5"/>
  <circle cx="12" cy="16.2" r="0.8" fill="currentColor" stroke="none"/>`),
    'sod-shield.svg': wrap(`  <path d="M12 2.5 20 6v6c0 5-3.4 8.7-8 9.9-4.6-1.2-8-4.9-8-9.9V6l8-3.5Z"/>
  <path d="M9 12.2 11.2 14.5 15.5 9.5"/>`),
    'farm-to-bar-cert.svg': wrap(`  <rect x="4" y="3" width="16" height="18" rx="2"/>
  <path d="M8 7h8"/>
  <path d="M8 11h8"/>
  <circle cx="12" cy="16" r="2.2"/>`),
  };

  for (const [name, content] of Object.entries(icons)) {
    fs.writeFileSync(path.join(ICONS_DIR, name), content);
  }
}

// ---------- Editorial & Empty-State Raster Images ----------
function makePodField(nx, ny, cx, cy, rx, ry, rot) {
  const dx = nx - cx;
  const dy = ny - cy;
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const lx = (dx * cr + dy * sr) / rx;
  const ly = (-dx * sr + dy * cr) / ry;
  const t = clamp01(1 - (lx * lx + ly * ly));
  const ridge = 0.5 + 0.5 * Math.cos(Math.atan2(ly, lx * 1.15) * 10);
  return Math.pow(t, 0.55) * (0.82 + 0.18 * ridge);
}

function renderImages() {
  // 1. login-cacao-hero.png (720x960 vertical)
  writePng(path.join(IMAGES_DIR, 'login-cacao-hero.png'), 720, 960, (x, y, w, h) => {
    const u = x / w;
    const v = y / h;
    const nx = (u - 0.5) * (w / h);
    const ny = v - 0.5;
    const stone = fbm(u * 8, v * 10, 4);
    let col = mixRgb([12, 8, 6], [34, 22, 15], stone * 0.8);

    const glow = Math.exp(-Math.pow((u - 0.55) * 2.0, 2) - Math.pow((v - 0.30) * 2.1, 2));
    col = mixRgb(col, [160, 108, 34], glow * 0.36);

    const pods = [
      { cx: 0.14, cy: -0.14, rx: 0.34, ry: 0.19, rot: -0.52, tint: [104, 56, 26], rim: [226, 178, 86] },
      { cx: -0.18, cy: -0.02, rx: 0.30, ry: 0.16, rot: 0.38, tint: [78, 40, 19], rim: [201, 148, 56] },
      { cx: 0.06, cy: -0.32, rx: 0.24, ry: 0.13, rot: -0.18, tint: [90, 48, 22], rim: [216, 168, 76] },
    ];
    for (const p of pods) {
      const pv = makePodField(nx, ny, p.cx, p.cy, p.rx, p.ry, p.rot);
      if (pv > 0.01) {
        const tex = fbm(u * 16 + p.cx * 4, v * 18 + p.cy * 4, 3);
        const spec = Math.pow(clamp01(pv * 1.1 - (ny - p.cy + 0.08) * 1.4), 3.2);
        let c = mixRgb(p.tint, [32, 16, 10], 0.48 - pv * 0.42);
        c = mixRgb(c, [142, 86, 35], tex * 0.35 * pv);
        c = mixRgb(c, p.rim, spec * 0.58);
        col = mixRgb(col, c, clamp01(pv * 1.55));
      }
    }

    // Subtle biometric gold rings near top focal point
    const rr = Math.hypot(nx - 0.06, ny + 0.18);
    for (const rad of [0.20, 0.28, 0.36]) {
      const ring = Math.exp(-Math.pow((rr - rad) / 0.0028, 2));
      col = mixRgb(col, [201, 148, 56], ring * 0.26);
    }

    // Smooth dark fade into bottom form sheet
    const fadeBottom = clamp01((v - 0.38) / 0.52);
    col = mixRgb(col, [18, 13, 10], fadeBottom * 0.96);

    const g = (hash2(x, y) - 0.5) * 6;
    return [col[0] + g, col[1] + g, col[2] + g, 255];
  });

  // 2. corridor-sedes-map.png (960x540)
  writePng(path.join(IMAGES_DIR, 'corridor-sedes-map.png'), 960, 540, (x, y, w, h) => {
    const u = x / w;
    const v = y / h;
    const topo = fbm(u * 8, v * 8, 5);
    const contour = Math.exp(-Math.pow(((topo * 12) % 1) - 0.5, 2) / 0.004);
    let col = mixRgb([12, 9, 7], [30, 22, 16], topo * 0.72);
    col = mixRgb(col, [78, 58, 42], contour * 0.36);

    const gx = Math.abs(((u * 12) % 1) - 0.5);
    const gy = Math.abs(((v * 7) % 1) - 0.5);
    if (gx < 0.005 || gy < 0.007) col = mixRgb(col, [94, 70, 50], 0.16);

    const ex = (u - 0.5) * 2.1;
    const ey = (v - 0.5) * 1.9;
    const body = Math.hypot((ex + ey * 0.25) / 0.62, ey / 0.72) + (fbm(u * 6 + 2, v * 6, 3) - 0.5) * 0.18;
    if (body < 0.92) {
      col = mixRgb(col, [40, 29, 21], 0.56);
      if (Math.abs(body - 0.9) < 0.015) col = mixRgb(col, [201, 148, 56], 0.68);
    }

    const mch = [0.39, 0.71];
    const gye = [0.43, 0.51];
    const uio = [0.57, 0.25];
    const segDist = (px, py, a, b) => {
      const abx = b[0] - a[0];
      const aby = b[1] - a[1];
      const t = clamp01(((px - a[0]) * abx + (py - a[1]) * aby) / (abx * abx + aby * aby));
      return Math.hypot((px - (a[0] + abx * t)) * (w / h), py - (a[1] + aby * t));
    };
    const d1 = segDist(u, v, mch, gye);
    const d2 = segDist(u, v, gye, uio);
    const line = Math.max(Math.exp(-Math.pow(d1 / 0.006, 2)), Math.exp(-Math.pow(d2 / 0.006, 2)));
    col = mixRgb(col, [60, 208, 153], line * 0.92);
    const glowLine = Math.max(Math.exp(-Math.pow(d1 / 0.025, 2)), Math.exp(-Math.pow(d2 / 0.025, 2)));
    col = mixRgb(col, [60, 208, 153], glowLine * 0.22);

    for (const [nx, ny] of [mch, gye, uio]) {
      const d = Math.hypot((u - nx) * (w / h), v - ny);
      col = mixRgb(col, [201, 148, 56], Math.exp(-Math.pow(d / 0.055, 2)) * 0.45);
      if (d < 0.022) col = [232, 188, 102];
      else if (Math.abs(d - 0.044) < 0.004) col = [201, 148, 56];
      else if (Math.abs(d - 0.072) < 0.003) col = [60, 208, 153];
    }
    return [col[0], col[1], col[2], 255];
  });

  // 3. empty-alerts.png (512x512 — calm emerald rings)
  writePng(path.join(IMAGES_DIR, 'empty-alerts.png'), 512, 512, (x, y, w, h) => {
    const nx = (x - w / 2) / (w / 2);
    const ny = (y - h / 2) / (h / 2);
    const r = Math.hypot(nx, ny);
    let col = mixRgb([29, 21, 17], [18, 13, 10], clamp01(r));
    col = mixRgb(col, [38, 153, 113], Math.exp(-Math.pow(r / 0.55, 2)) * 0.25);
    for (const rad of [0.28, 0.48, 0.68]) {
      const ring = Math.exp(-Math.pow((r - rad) / 0.012, 2));
      col = mixRgb(col, rad === 0.28 ? [60, 208, 153] : [201, 148, 56], ring * (rad === 0.28 ? 0.9 : 0.35));
    }
    // Check mark vector distance
    const seg = (px, py, ax, ay, bx, by) => {
      const vx = bx - ax;
      const vy = by - ay;
      const t = clamp01(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy));
      return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
    };
    const chk = Math.min(seg(nx, ny, -0.11, 0.01, -0.03, 0.10), seg(nx, ny, -0.03, 0.10, 0.14, -0.10));
    if (chk < 0.028) col = [60, 208, 153];
    const alpha = clamp01((0.92 - r) * 8) * 255;
    return [col[0], col[1], col[2], alpha];
  });

  // 4. empty-approvals.png (512x512 — SoD gold shield)
  writePng(path.join(IMAGES_DIR, 'empty-approvals.png'), 512, 512, (x, y, w, h) => {
    const nx = (x - w / 2) / (w / 2);
    const ny = (y - h / 2) / (h / 2);
    const r = Math.hypot(nx, ny);
    let col = mixRgb([29, 21, 17], [18, 13, 10], clamp01(r));
    col = mixRgb(col, [201, 148, 56], Math.exp(-Math.pow(r / 0.58, 2)) * 0.25);
    // Shield contour
    const widthAtY = 0.44 * (1 - clamp01((ny + 0.05) / 0.72) * 0.85);
    const inShieldY = ny > -0.48 && ny < 0.56;
    const edgeDist = inShieldY ? Math.abs(Math.abs(nx) - widthAtY) : 1;
    const topEdge = Math.abs(ny + 0.48 + Math.abs(nx) * 0.18);
    if (edgeDist < 0.024 || (Math.abs(nx) < 0.44 && topEdge < 0.024)) {
      col = [201, 148, 56];
    }
    const seg = (px, py, ax, ay, bx, by) => {
      const vx = bx - ax;
      const vy = by - ay;
      const t = clamp01(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy));
      return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
    };
    const chk = Math.min(seg(nx, ny, -0.14, 0.0, -0.02, 0.12), seg(nx, ny, -0.02, 0.12, 0.18, -0.12));
    if (chk < 0.03) col = [60, 208, 153];
    const alpha = clamp01((0.92 - r) * 8) * 255;
    return [col[0], col[1], col[2], alpha];
  });

  // 5. camera-permission.png (512x512 — QR optical reticle illustration)
  writePng(path.join(IMAGES_DIR, 'camera-permission.png'), 512, 512, (x, y, w, h) => {
    const nx = (x - w / 2) / (w / 2);
    const ny = (y - h / 2) / (h / 2);
    const r = Math.hypot(nx, ny);
    let col = mixRgb([29, 21, 17], [18, 13, 10], clamp01(r));
    col = mixRgb(col, [201, 148, 56], Math.exp(-Math.pow(r / 0.65, 2)) * 0.22);

    // Corner brackets
    const ax = Math.abs(nx);
    const ay = Math.abs(ny);
    const onBracketX = ax > 0.34 && ax < 0.56 && Math.abs(ay - 0.54) < 0.026;
    const onBracketY = ay > 0.34 && ay < 0.56 && Math.abs(ax - 0.54) < 0.026;
    if (onBracketX || onBracketY) col = [201, 148, 56];

    // Stylized QR finder squares
    const finder = (cx, cy) => {
      const dx = Math.abs(nx - cx);
      const dy = Math.abs(ny - cy);
      const d = Math.max(dx, dy);
      return (d > 0.095 && d < 0.13) || d < 0.055;
    };
    if (finder(-0.18, -0.18) || finder(0.18, -0.18) || finder(-0.18, 0.18)) {
      col = [244, 237, 226];
    }
    // Scan laser line
    const laser = Math.exp(-Math.pow(ny / 0.015, 2)) * (ax < 0.48 ? 1 : 0);
    col = mixRgb(col, [60, 208, 153], laser * 0.95);
    const alpha = clamp01((0.92 - r) * 8) * 255;
    return [col[0], col[1], col[2], alpha];
  });
}

// ---------- Vertical Intro Video (720x1280 @ 30fps, 3.6s, H.264) ----------
function renderIntroVideo() {
  const mp4Out = path.join(VIDEO_DIR, 'kakao-mobile-intro.mp4');
  const posterOut = path.join(VIDEO_DIR, 'intro-poster.png');
  const heroIn = path.join(IMAGES_DIR, 'login-cacao-hero.png');

  fs.copyFileSync(heroIn, posterOut);

  const filterWithText = [
    `[0:v]scale=820:1458:force_original_aspect_ratio=increase,crop=820:1458,zoompan=z='min(zoom+0.0014,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=66:s=720x1280:fps=30,format=yuv420p,drawbox=x=0:y=0:w=720:h=1280:color=0x120D0A@0.42:t=fill,drawbox=x=56:y=56:w=608:h=1168:color=0xC99438@0.32:t=2,drawtext=text='AUREA KAKAO S.A.':fontcolor=0xC99438:fontsize=24:x=(w-text_w)/2:y=520:alpha='if(lt(t,0.4),t/0.4,1)',drawtext=text='KAKAO NEXUS':fontcolor=0xF4EDE2:fontsize=64:x=(w-text_w)/2:y=570:alpha='if(lt(t,0.5),t/0.5,1)',drawtext=text='MACHALA - GUAYAQUIL - QUITO':fontcolor=0xA89786:fontsize=20:x=(w-text_w)/2:y=660:alpha='if(lt(t,0.7),t/0.7,1)'[v0]`,
    `color=c=0x120D0A:s=720x1280:d=1.8:r=30,format=yuv420p,drawbox=x=56:y=56:w=608:h=1168:color=0x31241C@0.85:t=2,drawbox=x=260:y=630:w=200:h=3:color=0xC99438@0.95:t=fill,drawtext=text='SIG MOVIL + IoT':fontcolor=0x3CD099:fontsize=24:x=(w-text_w)/2:y=580,drawtext=text='KAKAO NEXUS':fontcolor=0xF4EDE2:fontsize=62:x=(w-text_w)/2:y=655,drawtext=text='Trazabilidad QR  |  bio-01  |  SCM':fontcolor=0xA89786:fontsize=20:x=(w-text_w)/2:y=740[v1]`,
    `[v0][v1]xfade=transition=fade:duration=0.45:offset=1.8,format=yuv420p[vout]`,
  ].join(';');

  try {
    execSync(
      `ffmpeg -y -loop 1 -t 2.3 -i "${heroIn}" -filter_complex "${filterWithText}" -map "[vout]" -t 3.6 -c:v libx264 -preset fast -crf 24 -pix_fmt yuv420p -movflags +faststart "${mp4Out}"`,
      { stdio: 'pipe' },
    );
    console.log('Video vertical intro generado (con overlay tipográfico).');
  } catch {
    const simpleFilter = [
      `[0:v]scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,format=yuv420p[v0]`,
      `color=c=0x120D0A:s=720x1280:d=1.8:r=30,format=yuv420p[v1]`,
      `[v0][v1]xfade=transition=fade:duration=0.45:offset=1.8,format=yuv420p[vout]`,
    ].join(';');
    execSync(
      `ffmpeg -y -loop 1 -t 2.3 -i "${heroIn}" -filter_complex "${simpleFilter}" -map "[vout]" -t 3.6 -c:v libx264 -preset fast -crf 24 -pix_fmt yuv420p -movflags +faststart "${mp4Out}"`,
      { stdio: 'pipe' },
    );
    console.log('Video vertical intro generado (fallback sin drawtext).');
  }
}

renderBrandIcons();
writeSvgIcons();
renderImages();
renderIntroVideo();
console.log('Todos los assets móviles generados en assets/{brand,icons,images,video}/.');
