/**
 * Genera de forma reproducible:
 * - public/assets/brand/favicon.ico
 * - public/assets/brand/og-image.png
 * - public/assets/images/{cacao-el-oro-hero,product-cac-*,corridor-ecuador-map}.png
 * - public/assets/video/{kakao-nexus-intro.mp4,kakao-nexus-intro.webm,intro-poster.webp}
 *
 * Usa Python Pillow/NumPy si están disponibles o fallback nativo PNG RGBA en Node.js + FFmpeg.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { execSync } from 'node:child_process';

const ROOT = process.cwd();
const BRAND_DIR = path.join(ROOT, 'public', 'assets', 'brand');
const IMG_DIR = path.join(ROOT, 'public', 'assets', 'images');
const VIDEO_DIR = path.join(ROOT, 'public', 'assets', 'video');

for (const d of [BRAND_DIR, IMG_DIR, VIDEO_DIR]) {
  fs.mkdirSync(d, { recursive: true });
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
    raw[y * stride] = 0; // filter None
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
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const idat = zlib.deflateSync(raw, { level: 6 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
  fs.writeFileSync(filePath, png);
  return png;
}

// ---------- Deterministic Noise Helpers ----------
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}
function smoothNoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm(x, y, oct = 4) {
  let val = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < oct; i++) {
    val += amp * smoothNoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}
function clamp01(v) { return Math.max(0, Math.min(1, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function mixRgb(c1, c2, t) {
  const k = clamp01(t);
  return [lerp(c1[0], c2[0], k), lerp(c1[1], c2[1], k), lerp(c1[2], c2[2], k)];
}

// ---------- 1. Favicon (.ico wrapping 32x32 PNG) ----------
const favPng = writePng(path.join(BRAND_DIR, 'favicon-32.png'), 32, 32, (x, y, w, h) => {
  const nx = (x - w / 2) / (w / 2);
  const ny = (y - h / 2) / (h / 2);
  const r2 = nx * nx + ny * ny;
  // Rounded dark tile
  const bx = Math.abs(nx) - 0.72;
  const by = Math.abs(ny) - 0.72;
  const sdfBox = Math.hypot(Math.max(bx, 0), Math.max(by, 0)) - 0.22;
  if (sdfBox > 0.04) return [0, 0, 0, 0];
  let col = [27, 20, 16];
  // Cacao pod outline
  const pod = Math.hypot(nx / 0.52, ny / 0.72);
  if (Math.abs(pod - 0.92) < 0.09) col = [201, 148, 56];
  else if (Math.abs(pod - 0.62) < 0.07) col = [226, 181, 90];
  else if (r2 < 0.028) col = [60, 208, 153];
  return [...col, 255];
});
// Build ICO header (1 entry, 32x32 PNG)
const icoHeader = Buffer.alloc(22);
icoHeader.writeUInt16LE(0, 0); // reserved
icoHeader.writeUInt16LE(1, 2); // ICO
icoHeader.writeUInt16LE(1, 4); // 1 image
icoHeader[6] = 32; icoHeader[7] = 32; // dims
icoHeader[8] = 0; icoHeader[9] = 0;
icoHeader.writeUInt16LE(1, 10); // planes
icoHeader.writeUInt16LE(32, 12); // bpp
icoHeader.writeUInt32LE(favPng.length, 14);
icoHeader.writeUInt32BE(0, 18);
icoHeader.writeUInt32LE(22, 18);
fs.writeFileSync(path.join(BRAND_DIR, 'favicon.ico'), Buffer.concat([icoHeader, favPng]));
fs.rmSync(path.join(BRAND_DIR, 'favicon-32.png'));

// ---------- 2. Hero Editorial Cacao El Oro (1280x720) ----------
function makePodField(nx, ny, cx, cy, rx, ry, rot) {
  const dx = nx - cx, dy = ny - cy;
  const cr = Math.cos(rot), sr = Math.sin(rot);
  const lx = (dx * cr + dy * sr) / rx;
  const ly = (-dx * sr + dy * cr) / ry;
  const t = clamp01(1 - (lx * lx + ly * ly));
  const ridge = 0.5 + 0.5 * Math.cos(Math.atan2(ly, lx * 1.15) * 10);
  const h = Math.pow(t, 0.55) * (0.82 + 0.18 * ridge);
  return h;
}
writePng(path.join(IMG_DIR, 'cacao-el-oro-hero.png'), 960, 540, (x, y, w, h) => {
  const u = x / w, v = y / h;
  const nx = (u - 0.5) * (w / h), ny = v - 0.5;
  const stone = fbm(u * 9, v * 9, 4);
  let base = mixRgb([14, 10, 7], [38, 25, 18], stone * 0.75);
  // Subtle golden rim vignette
  const glow = Math.exp(-Math.pow((u - 0.62) * 2.1, 2) - Math.pow((v - 0.44) * 2.2, 2));
  base = mixRgb(base, [130, 86, 30], glow * 0.32);

  // Sculpted cacao pods & roasted beans
  const pods = [
    { cx: 0.22, cy: 0.08, rx: 0.42, ry: 0.22, rot: -0.45, tint: [96, 52, 24], rim: [220, 168, 77] },
    { cx: -0.26, cy: 0.16, rx: 0.36, ry: 0.19, rot: 0.32, tint: [78, 40, 18], rim: [201, 148, 56] },
    { cx: 0.02, cy: -0.18, rx: 0.28, ry: 0.15, rot: -0.18, tint: [110, 58, 26], rim: [232, 178, 86] },
  ];
  for (const p of pods) {
    const pv = makePodField(nx, ny, p.cx, p.cy, p.rx, p.ry, p.rot);
    if (pv > 0.01) {
      const tex = fbm(u * 18 + p.cx * 5, v * 18 + p.cy * 5, 3);
      const spec = Math.pow(clamp01(pv * 1.15 - (ny - p.cy + 0.1) * 1.2), 3.5);
      let c = mixRgb(p.tint, [36, 18, 10], 0.45 - pv * 0.4);
      c = mixRgb(c, [145, 88, 36], tex * 0.38 * pv);
      c = mixRgb(c, p.rim, spec * 0.55);
      base = mixRgb(base, c, clamp01(pv * 1.55));
    }
  }
  // Golden biometric contour arcs overlay (subtle telemetry motif)
  const ringR = Math.hypot(nx - 0.18, ny + 0.02);
  for (const rad of [0.24, 0.31, 0.38, 0.46]) {
    const ringLine = Math.exp(-Math.pow((ringR - rad) / 0.0032, 2));
    base = mixRgb(base, [201, 148, 56], ringLine * 0.24);
  }
  // Fine horizontal telemetry rule
  const grid = Math.exp(-Math.pow((v - 0.78) / 0.0018, 2));
  base = mixRgb(base, [60, 208, 153], grid * 0.18);
  // Dark matte grain
  const grain = (hash2(x, y) - 0.5) * 7;
  return [base[0] + grain, base[1] + grain, base[2] + grain, 255];
});

// ---------- 3. Product Catalog Studio Plates (512x512) ----------
function generateProductImage(fileName, seed, palette, mode) {
  writePng(path.join(IMG_DIR, fileName), 512, 512, (x, y, w, h) => {
    const u = x / w, v = y / h;
    const nx = (u - 0.5) * 2, ny = (v - 0.5) * 2;
    const r = Math.hypot(nx, ny);
    const tex = fbm(u * 10 + seed, v * 10 - seed, 4);
    // Warm studio pedestal backdrop
    let col = mixRgb([18, 13, 10], [42, 31, 24], clamp01(1 - r * 0.75));
    const spotlight = Math.exp(-Math.pow(nx * 1.1 - 0.2, 2) - Math.pow(ny * 1.1 + 0.25, 2));
    col = mixRgb(col, palette.glow, spotlight * 0.3);

    // Subtle brass studio halo
    const halo = Math.exp(-Math.pow((r - 0.74) / 0.009, 2));
    col = mixRgb(col, [201, 148, 56], halo * 0.35);

    if (mode === 'beans') {
      // Cluster of roasted Arriba cacao beans
      for (let i = 0; i < 18; i++) {
        const ang = i * 2.39996 + seed;
        const rad = 0.09 + Math.sqrt(i / 18) * 0.5;
        const bx = Math.cos(ang) * rad, by = Math.sin(ang) * rad * 0.85;
        const dx = nx - bx, dy = ny - by;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const lx = (dx * ca + dy * sa) / 0.16;
        const ly = (-dx * sa + dy * ca) / 0.1;
        const d = 1 - (lx * lx + ly * ly);
        if (d > 0) {
          const seam = Math.exp(-Math.pow(ly * 5, 2)) * 0.25;
          const sheen = Math.pow(clamp01(d - lx * 0.35), 2.5);
          let bcol = mixRgb(palette.dark, palette.mid, clamp01(d * 1.2 - seam));
          bcol = mixRgb(bcol, palette.light, sheen * 0.65);
          col = mixRgb(col, bcol, clamp01(d * 5));
        }
      }
    } else if (mode === 'callets') {
      // Glossy 70% dark chocolate couverture disks
      for (let i = 0; i < 14; i++) {
        const ang = i * 2.1 + seed;
        const rad = 0.08 + (i / 14) * 0.48;
        const bx = Math.cos(ang) * rad, by = Math.sin(ang) * rad * 0.9;
        const dist = Math.hypot((nx - bx) / 0.2, (ny - by) / 0.16);
        if (dist < 1) {
          const dome = Math.sqrt(Math.max(0, 1 - dist * dist));
          const spec = Math.pow(clamp01(dome - (nx - bx + 0.1) * 1.8 - (ny - by + 0.12) * 1.8), 6);
          let dcol = mixRgb(palette.dark, palette.mid, dome);
          dcol = mixRgb(dcol, palette.light, spec * 0.85);
          col = mixRgb(col, dcol, clamp01((1 - dist) * 12));
        }
      }
    } else if (mode === 'nibs') {
      // Crisp roasted cacao nib facets
      for (let i = 0; i < 42; i++) {
        const a = hash2(i, seed) * Math.PI * 2;
        const rad = Math.sqrt(hash2(seed, i * 1.7)) * 0.56;
        const bx = Math.cos(a) * rad, by = Math.sin(a) * rad * 0.92;
        const s = 0.065 + hash2(i, i + seed) * 0.05;
        const dx = nx - bx, dy = ny - by;
        const p = Math.abs(dx) * 0.9 + Math.abs(dy) * 1.1;
        if (p < s) {
          const f = 1 - p / s;
          let ncol = mixRgb(palette.dark, palette.mid, f * 0.9 + tex * 0.2);
          if (dx + dy < 0) ncol = mixRgb(ncol, palette.light, 0.38);
          col = mixRgb(col, ncol, clamp01(f * 8));
        }
      }
    } else {
      // Artisan 75% snapped chocolate bar with scored squares & gold foil band
      const bx = nx * 0.88 - ny * 0.24;
      const by = nx * 0.24 + ny * 0.88;
      if (Math.abs(bx) < 0.52 && Math.abs(by) < 0.68) {
        const gx = ((bx + 0.52) / 1.04) * 3;
        const gy = ((by + 0.68) / 1.36) * 4;
        const fx = gx - Math.floor(gx), fy = gy - Math.floor(gy);
        const edge = Math.min(fx, 1 - fx, fy, 1 - fy);
        const bevel = clamp01(edge / 0.16);
        let bcol = mixRgb(palette.dark, palette.mid, bevel * 0.85 + tex * 0.15);
        // Specular highlight across beveled ridges
        if (fx < 0.16 || fy < 0.16) bcol = mixRgb(bcol, palette.light, 0.28);
        // Gold artisan foil wrapper bottom band
        if (by > 0.24) {
          const foilSheen = 0.5 + 0.5 * Math.sin(bx * 8 + by * 3);
          bcol = mixRgb([154, 108, 30], [234, 190, 96], foilSheen);
        }
        col = bcol;
      }
    }
    const g = (hash2(x, y) - 0.5) * 5;
    return [col[0] + g, col[1] + g, col[2] + g, 255];
  });
}

generateProductImage('product-cac-arr-001.png', 1.3, {
  glow: [145, 92, 34], dark: [46, 26, 15], mid: [108, 62, 32], light: [215, 162, 82],
}, 'beans');
generateProductImage('product-cac-cob-070.png', 3.7, {
  glow: [120, 76, 30], dark: [30, 17, 11], mid: [72, 40, 24], light: [204, 158, 100],
}, 'callets');
generateProductImage('product-cac-nib-001.png', 7.1, {
  glow: [130, 86, 36], dark: [38, 22, 14], mid: [96, 56, 30], light: [198, 148, 86],
}, 'nibs');
generateProductImage('product-cac-bar-075.png', 11.4, {
  glow: [165, 116, 40], dark: [34, 18, 11], mid: [82, 44, 24], light: [220, 174, 88],
}, 'bar');

// ---------- 4. Corridor Ecuador Map Illustration (960x540) ----------
writePng(path.join(IMG_DIR, 'corridor-ecuador-map.png'), 960, 540, (x, y, w, h) => {
  const u = x / w, v = y / h;
  const topo = fbm(u * 8, v * 8, 5);
  // Subtle topographic contours
  const contour = Math.exp(-Math.pow(((topo * 12) % 1) - 0.5, 2) / 0.004);
  let col = mixRgb([12, 9, 7], [28, 21, 16], topo * 0.72);
  col = mixRgb(col, [70, 52, 38], contour * 0.35);

  // Subtle latitude/longitude grid
  const gx = Math.abs(((u * 12) % 1) - 0.5);
  const gy = Math.abs(((v * 7) % 1) - 0.5);
  if (gx < 0.006 || gy < 0.008) col = mixRgb(col, [90, 68, 48], 0.16);

  // Ecuador stylized silhouette ridge (simplified polygon distance field)
  const ex = (u - 0.5) * 2.1, ey = (v - 0.5) * 1.9;
  const body = Math.hypot((ex + ey * 0.25) / 0.62, ey / 0.72) + (fbm(u * 6 + 2, v * 6, 3) - 0.5) * 0.18;
  if (body < 0.92) {
    col = mixRgb(col, [38, 28, 20], 0.52);
    if (Math.abs(body - 0.9) < 0.015) col = mixRgb(col, [201, 148, 56], 0.65);
  }

  // Corridor nodes: Machala (south coast), Guayaquil (hub), Quito (Sierra)
  const mch = [0.39, 0.70];
  const gye = [0.43, 0.51];
  const uio = [0.57, 0.26];

  function segDist(px, py, a, b) {
    const abx = b[0] - a[0], aby = b[1] - a[1];
    const apx = px - a[0], apy = py - a[1];
    const t = clamp01((apx * abx + apy * aby) / (abx * abx + aby * aby));
    return Math.hypot((px - (a[0] + abx * t)) * (w / h), py - (a[1] + aby * t));
  }
  const d1 = segDist(u, v, mch, gye);
  const d2 = segDist(u, v, gye, uio);
  const line = Math.max(Math.exp(-Math.pow(d1 / 0.006, 2)), Math.exp(-Math.pow(d2 / 0.006, 2)));
  col = mixRgb(col, [60, 208, 153], line * 0.9);
  const glowLine = Math.max(Math.exp(-Math.pow(d1 / 0.025, 2)), Math.exp(-Math.pow(d2 / 0.025, 2)));
  col = mixRgb(col, [60, 208, 153], glowLine * 0.2);

  for (const [nx, ny] of [mch, gye, uio]) {
    const d = Math.hypot((u - nx) * (w / h), v - ny);
    col = mixRgb(col, [201, 148, 56], Math.exp(-Math.pow(d / 0.055, 2)) * 0.45);
    if (d < 0.022) col = [226, 181, 90];
    else if (Math.abs(d - 0.042) < 0.004) col = [201, 148, 56];
    else if (Math.abs(d - 0.068) < 0.003) col = [60, 208, 153];
  }
  return [col[0], col[1], col[2], 255];
});

// ---------- 5. OG Image (1200x630) via hero resized + ffmpeg text overlay ----------
try {
  const ogOut = path.join(BRAND_DIR, 'og-image.png');
  const heroIn = path.join(IMG_DIR, 'cacao-el-oro-hero.png');
  execSync(
    `ffmpeg -y -i "${heroIn}" -vf "scale=1200:630:force_original_aspect_ratio=increase,crop=1200:630,drawbox=x=0:y=0:w=1200:h=630:color=0x120D0A@0.58:t=fill,drawbox=x=72:y=72:w=1056:h=486:color=0xC99438@0.55:t=2,drawtext=text='KAKAO NEXUS':fontcolor=0xF4EDE2:fontsize=88:x=120:y=220,drawtext=text='AUREA KAKAO S.A.  |  MACHALA - GUAYAQUIL - QUITO':fontcolor=0xC99438:fontsize=26:x=122:y=330,drawtext=text='Centro Gerencial  -  Digital Twin 2D/3D  -  Biometria bio-01':fontcolor=0xA69584:fontsize=22:x=122:y=380" -frames:v 1 "${ogOut}"`,
    { stdio: 'pipe' },
  );
} catch {
  // Fallback copy if drawtext fontconfig is missing
  fs.copyFileSync(path.join(IMG_DIR, 'cacao-el-oro-hero.png'), path.join(BRAND_DIR, 'og-image.png'));
}

// ---------- 6. Video Intro Cinematográfico (7s, 1280x720, MP4 + WebM + Poster WebP) ----------
const mp4Out = path.join(VIDEO_DIR, 'kakao-nexus-intro.mp4');
const webmOut = path.join(VIDEO_DIR, 'kakao-nexus-intro.webm');
const posterOut = path.join(VIDEO_DIR, 'intro-poster.webp');
const heroIn = path.join(IMG_DIR, 'cacao-el-oro-hero.png');
const mapIn = path.join(IMG_DIR, 'corridor-ecuador-map.png');

const filterComplex = [
  // Scene 1 (0..2.8s): Cacao El Oro macro slow zoom + warm fade
  `[0:v]scale=1408:792,zoompan=z='min(zoom+0.0012,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=84:s=1280x720:fps=30,format=yuv420p,drawbox=x=0:y=0:w=1280:h=720:color=0x120D0A@0.42:t=fill,drawtext=text='AUREA KAKAO S.A.':fontcolor=0xF4EDE2:fontsize=62:x=(w-text_w)/2:y=(h-text_h)/2-24:alpha='if(lt(t,0.5),t/0.5,if(gt(t,2.3),(2.8-t)/0.5,1))',drawtext=text='CACAO FINO DE AROMA  -  EL ORO, ECUADOR':fontcolor=0xC99438:fontsize=22:x=(w-text_w)/2:y=(h-text_h)/2+48:alpha='if(lt(t,0.7),(t-0.2)/0.5,if(gt(t,2.3),(2.8-t)/0.5,1))'[v0]`,
  // Scene 2 (2.2..5.0s): Corridor map Machala -> Guayaquil -> Quito with telemetry readout
  `[1:v]scale=1408:792,zoompan=z='min(zoom+0.0010,1.10)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=84:s=1280x720:fps=30,format=yuv420p,drawbox=x=0:y=0:w=1280:h=720:color=0x120D0A@0.32:t=fill,drawbox=x=80:y=560:w=1120:h=88:color=0x1B1410@0.88:t=fill,drawbox=x=80:y=560:w=1120:h=2:color=0xC99438@0.75:t=fill,drawtext=text='MACHALA   ->   GUAYAQUIL   ->   QUITO':fontcolor=0xF4EDE2:fontsize=26:x=114:y=588,drawtext=text='TELEMETRIA ACTIVA   20.4 C   |   58.1%% HR   |   bio-01 READY':fontcolor=0x3CD099:fontsize=20:x=114:y=620[v1]`,
  // Scene 3 (4.4..7.0s): Deep Vault Lockup KAKAO NEXUS
  `color=c=0x120D0A:s=1280x720:d=2.8:r=30,format=yuv420p,drawbox=x=120:y=110:w=1040:h=500:color=0x2E221B@0.9:t=2,drawbox=x=540:y=252:w=200:h=3:color=0xC99438@0.9:t=fill,drawtext=text='KAKAO NEXUS':fontcolor=0xF4EDE2:fontsize=88:x=(w-text_w)/2:y=(h-text_h)/2-28:alpha='if(lt(t,0.6),t/0.6,1)',drawtext=text='SISTEMA DE INFORMACION GERENCIAL':fontcolor=0xC99438:fontsize=22:x=(w-text_w)/2:y=(h-text_h)/2+58:alpha='if(lt(t,0.8),(t-0.2)/0.6,1)',drawtext=text='Aurea Kakao S.A.  |  UTMACH':fontcolor=0xA69584:fontsize=18:x=(w-text_w)/2:y=(h-text_h)/2+102:alpha='if(lt(t,1.0),(t-0.4)/0.6,1)'[v2]`,
  // Crossfades -> exact ~7.0s
  `[v0][v1]xfade=transition=fade:duration=0.6:offset=2.2[vx]`,
  `[vx][v2]xfade=transition=fade:duration=0.6:offset=4.4,format=yuv420p[vout]`,
].join(';');

try {
  execSync(
    `ffmpeg -y -loop 1 -t 3.0 -i "${heroIn}" -loop 1 -t 3.0 -i "${mapIn}" -filter_complex "${filterComplex}" -map "[vout]" -t 7.0 -c:v libx264 -preset fast -crf 24 -movflags +faststart "${mp4Out}"`,
    { stdio: 'pipe' },
  );
  execSync(
    `ffmpeg -y -i "${mp4Out}" -c:v libvpx-vp9 -crf 34 -b:v 0 -an "${webmOut}"`,
    { stdio: 'pipe' },
  );
  execSync(
    `ffmpeg -y -ss 00:00:01.4 -i "${mp4Out}" -frames:v 1 -c:v libwebp -quality 82 "${posterOut}"`,
    { stdio: 'pipe' },
  );
  console.log('Assets PNG + ICO + OG + Video MP4/WebM/Poster WebP generados correctamente.');
} catch (err) {
  console.error('Error en pipeline FFmpeg (se intentara version sin drawtext):', err.message);
  const simpleFc = [
    `[0:v]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,format=yuv420p[v0]`,
    `[1:v]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,format=yuv420p[v1]`,
    `color=c=0x120D0A:s=1280x720:d=2.6:r=30,format=yuv420p[v2]`,
    `[v0][v1]xfade=transition=fade:duration=0.6:offset=2.2[vx]`,
    `[vx][v2]xfade=transition=fade:duration=0.6:offset=4.4,format=yuv420p[vout]`,
  ].join(';');
  execSync(
    `ffmpeg -y -loop 1 -t 2.8 -i "${heroIn}" -loop 1 -t 2.8 -i "${mapIn}" -filter_complex "${simpleFc}" -map "[vout]" -t 7.0 -c:v libx264 -preset fast -crf 24 -movflags +faststart "${mp4Out}"`,
    { stdio: 'pipe' },
  );
  execSync(
    `ffmpeg -y -i "${mp4Out}" -c:v libvpx-vp9 -crf 34 -b:v 0 -an "${webmOut}"`,
    { stdio: 'pipe' },
  );
  execSync(
    `ffmpeg -y -ss 00:00:01.4 -i "${mp4Out}" -frames:v 1 -c:v libwebp -quality 82 "${posterOut}"`,
    { stdio: 'pipe' },
  );
  console.log('Assets + Video (fallback sin drawtext) generados correctamente.');
}
