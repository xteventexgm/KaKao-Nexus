/**
 * Genera dos archivos glTF 2.0 binarios (.glb) válidos y optimizados (< 100 KB):
 * - public/assets/models/aurea-cacao-pod.glb
 * - public/assets/models/bio-01-terminal.glb
 *
 * No requiere dependencias externas; serializa geometry (POSITION/NORMAL/indices) y materiales PBR.
 */
import fs from 'node:fs';
import path from 'node:path';

const MODELS_DIR = path.join(process.cwd(), 'public', 'assets', 'models');
fs.mkdirSync(MODELS_DIR, { recursive: true });

function computeVertexNormals(positions, indices) {
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2];
    const vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1], vz = positions[c + 2] - positions[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    normals[a] += nx; normals[a + 1] += ny; normals[a + 2] += nz;
    normals[b] += nx; normals[b + 1] += ny; normals[b + 2] += nz;
    normals[c] += nx; normals[c + 1] += ny; normals[c + 2] += nz;
  }
  for (let i = 0; i < normals.length; i += 3) {
    const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= l; normals[i + 1] /= l; normals[i + 2] /= l;
  }
  return normals;
}

function minMaxVec3(arr) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < arr.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      if (arr[i + k] < min[k]) min[k] = arr[i + k];
      if (arr[i + k] > max[k]) max[k] = arr[i + k];
    }
  }
  return { min, max };
}

function buildBoxGeometry(w, h, d, oy = 0, oz = 0) {
  const hw = w / 2, hh = h / 2, hd = d / 2;
  const p = [
    // Front
    -hw, -hh + oy, hd + oz, hw, -hh + oy, hd + oz, hw, hh + oy, hd + oz, -hw, hh + oy, hd + oz,
    // Back
    hw, -hh + oy, -hd + oz, -hw, -hh + oy, -hd + oz, -hw, hh + oy, -hd + oz, hw, hh + oy, -hd + oz,
    // Top
    -hw, hh + oy, hd + oz, hw, hh + oy, hd + oz, hw, hh + oy, -hd + oz, -hw, hh + oy, -hd + oz,
    // Bottom
    -hw, -hh + oy, -hd + oz, hw, -hh + oy, -hd + oz, hw, -hh + oy, hd + oz, -hw, -hh + oy, hd + oz,
    // Right
    hw, -hh + oy, hd + oz, hw, -hh + oy, -hd + oz, hw, hh + oy, -hd + oz, hw, hh + oy, hd + oz,
    // Left
    -hw, -hh + oy, -hd + oz, -hw, -hh + oy, hd + oz, -hw, hh + oy, hd + oz, -hw, hh + oy, -hd + oz,
  ];
  const idx = [];
  for (let f = 0; f < 6; f++) {
    const o = f * 4;
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const positions = new Float32Array(p);
  const indices = new Uint16Array(idx);
  const normals = computeVertexNormals(positions, indices);
  return { positions, normals, indices };
}

function buildCacaoPodGeometry(latSegs = 22, lonSegs = 28) {
  const positions = [];
  const indices = [];
  for (let i = 0; i <= latSegs; i++) {
    const v = i / latSegs;
    const theta = v * Math.PI;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    // Pointed ends typical of Arriba cacao pod
    const profile = Math.pow(Math.max(sinT, 0.0001), 0.78);
    for (let j = 0; j <= lonSegs; j++) {
      const u = j / lonSegs;
      const phi = u * Math.PI * 2;
      const ridge = 1 + 0.085 * Math.cos(phi * 10) * Math.sin(theta);
      const r = 0.62 * profile * ridge;
      const x = r * Math.cos(phi);
      const y = 1.25 * cosT;
      const z = r * Math.sin(phi);
      positions.push(x, y, z);
    }
  }
  const row = lonSegs + 1;
  for (let i = 0; i < latSegs; i++) {
    for (let j = 0; j < lonSegs; j++) {
      const a = i * row + j;
      const b = a + row;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const posArr = new Float32Array(positions);
  const idxArr = new Uint16Array(indices);
  return { positions: posArr, normals: computeVertexNormals(posArr, idxArr), indices: idxArr };
}

function buildTorusGeometry(R = 0.92, r = 0.032, majorSegs = 48, minorSegs = 12, tiltX = 0.35) {
  const positions = [];
  const indices = [];
  const cx = Math.cos(tiltX), sx = Math.sin(tiltX);
  for (let i = 0; i <= majorSegs; i++) {
    const u = (i / majorSegs) * Math.PI * 2;
    const cu = Math.cos(u), su = Math.sin(u);
    for (let j = 0; j <= minorSegs; j++) {
      const v = (j / minorSegs) * Math.PI * 2;
      const cv = Math.cos(v), sv = Math.sin(v);
      const x = (R + r * cv) * cu;
      const y0 = r * sv;
      const z0 = (R + r * cv) * su;
      const y = y0 * cx - z0 * sx;
      const z = y0 * sx + z0 * cx;
      positions.push(x, y, z);
    }
  }
  const row = minorSegs + 1;
  for (let i = 0; i < majorSegs; i++) {
    for (let j = 0; j < minorSegs; j++) {
      const a = i * row + j, b = a + row;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const posArr = new Float32Array(positions);
  const idxArr = new Uint16Array(indices);
  return { positions: posArr, normals: computeVertexNormals(posArr, idxArr), indices: idxArr };
}

function writeGlb(filePath, meshes) {
  const binChunks = [];
  let offset = 0;
  const bufferViews = [];
  const accessors = [];
  const gltfMeshes = [];
  const nodes = [];
  const materials = [];

  function pushBytes(typedArray, target) {
    const raw = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
    const pad = (4 - (raw.length % 4)) % 4;
    const viewIdx = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: raw.length, target });
    binChunks.push(raw);
    if (pad > 0) binChunks.push(Buffer.alloc(pad));
    offset += raw.length + pad;
    return viewIdx;
  }

  for (const m of meshes) {
    const posView = pushBytes(m.geom.positions, 34962);
    const normView = pushBytes(m.geom.normals, 34962);
    const idxView = pushBytes(m.geom.indices, 34963);
    const { min, max } = minMaxVec3(m.geom.positions);

    const posAcc = accessors.length;
    accessors.push({ bufferView: posView, componentType: 5126, count: m.geom.positions.length / 3, type: 'VEC3', min, max });
    const normAcc = accessors.length;
    accessors.push({ bufferView: normView, componentType: 5126, count: m.geom.normals.length / 3, type: 'VEC3' });
    const idxAcc = accessors.length;
    accessors.push({ bufferView: idxView, componentType: 5123, count: m.geom.indices.length, type: 'SCALAR' });

    const matIdx = materials.length;
    materials.push({
      name: m.name + 'Mat',
      pbrMetallicRoughness: {
        baseColorFactor: m.color,
        metallicFactor: m.metalness ?? 0.2,
        roughnessFactor: m.roughness ?? 0.5,
      },
      ...(m.emissive ? { emissiveFactor: m.emissive } : {}),
    });

    const meshIdx = gltfMeshes.length;
    gltfMeshes.push({
      name: m.name,
      primitives: [{ attributes: { POSITION: posAcc, NORMAL: normAcc }, indices: idxAcc, material: matIdx }],
    });
    nodes.push({ name: m.name, mesh: meshIdx });
  }

  const binBuf = Buffer.concat(binChunks);
  const jsonObj = {
    asset: { version: '2.0', generator: 'kakao-nexus-glb-generator' },
    scene: 0,
    scenes: [{ nodes: nodes.map((_, i) => i) }],
    nodes,
    meshes: gltfMeshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: binBuf.length }],
  };
  let jsonBuf = Buffer.from(JSON.stringify(jsonObj), 'utf8');
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
  if (jsonPad > 0) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);

  const totalLen = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // glTF
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);

  const jsonChunkHeader = Buffer.alloc(8);
  jsonChunkHeader.writeUInt32LE(jsonBuf.length, 0);
  jsonChunkHeader.writeUInt32LE(0x4e4f534a, 4); // JSON

  const binChunkHeader = Buffer.alloc(8);
  binChunkHeader.writeUInt32LE(binBuf.length, 0);
  binChunkHeader.writeUInt32LE(0x004e4942, 4); // BIN

  fs.writeFileSync(filePath, Buffer.concat([header, jsonChunkHeader, jsonBuf, binChunkHeader, binBuf]));
  console.log(`Generado ${path.basename(filePath)} (${totalLen} bytes)`);
}

// Model 1: Aurea Cacao Pod + dual golden biometric telemetry rings
writeGlb(path.join(MODELS_DIR, 'aurea-cacao-pod.glb'), [
  {
    name: 'CacaoPod',
    geom: buildCacaoPodGeometry(),
    color: [0.24, 0.11, 0.045, 1.0],
    metalness: 0.12,
    roughness: 0.48,
  },
  {
    name: 'TelemetryRingGold',
    geom: buildTorusGeometry(0.95, 0.028, 48, 12, 0.42),
    color: [0.79, 0.58, 0.22, 1.0],
    metalness: 0.88,
    roughness: 0.24,
  },
  {
    name: 'BiometricRingEmerald',
    geom: buildTorusGeometry(1.08, 0.018, 48, 10, -0.58),
    color: [0.24, 0.82, 0.60, 1.0],
    metalness: 0.4,
    roughness: 0.22,
    emissive: [0.08, 0.35, 0.24],
  },
]);

// Model 2: Physical Biometric Terminal bio-01
writeGlb(path.join(MODELS_DIR, 'bio-01-terminal.glb'), [
  {
    name: 'Chassis',
    geom: buildBoxGeometry(0.86, 1.48, 0.22, 0, 0),
    color: [0.11, 0.08, 0.06, 1.0],
    metalness: 0.65,
    roughness: 0.38,
  },
  {
    name: 'BrassBezel',
    geom: buildBoxGeometry(0.9, 1.52, 0.05, 0, 0.09),
    color: [0.79, 0.58, 0.22, 1.0],
    metalness: 0.9,
    roughness: 0.25,
  },
  {
    name: 'DisplayScreen',
    geom: buildBoxGeometry(0.66, 0.58, 0.04, 0.34, 0.115),
    color: [0.08, 0.14, 0.12, 1.0],
    metalness: 0.15,
    roughness: 0.12,
    emissive: [0.06, 0.28, 0.2],
  },
  {
    name: 'FingerprintPrism',
    geom: buildBoxGeometry(0.42, 0.52, 0.08, -0.34, 0.12),
    color: [0.24, 0.82, 0.6, 1.0],
    metalness: 0.1,
    roughness: 0.08,
    emissive: [0.1, 0.48, 0.34],
  },
  {
    name: 'StatusLed',
    geom: buildBoxGeometry(0.48, 0.05, 0.04, 0.68, 0.125),
    color: [0.24, 0.82, 0.6, 1.0],
    metalness: 0.0,
    roughness: 0.2,
    emissive: [0.18, 0.82, 0.55],
  },
]);
