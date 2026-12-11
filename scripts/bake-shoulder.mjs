// Bakes the BodyParts3D shoulder models (STL, CC BY-SA 2.1 JP) into one small file for the shoulder hero:
// public/assets/shoulder-hero/shoulder.bin, read by public/assets/js/shoulder-joint-3d.js.
// Each model is turned to y-up (BodyParts3D is z-up, mm), thinned by vertex clustering (cell = `cell` mm),
// welded, and stored as Int16 positions (quantised to the shared bounding box) + Uint16/Uint32 indices.
// File: "SHB1", u32 header length, JSON header, then the parts' data (each block 4-byte aligned).
// Usage: node scripts/bake-shoulder.mjs <folder with the FMA*.stl files>
import fs from "node:fs";
import path from "node:path";

const SRC = process.argv[2] || "C:/Users/HI/Desktop/Medicawebsite/.claude/models/bp3d";
const OUT = new URL("../public/assets/shoulder-hero/shoulder.bin", import.meta.url);
const PARTS = [
  ["scap", "13395", 1.0], ["clav", "13322", 0.8], ["hum", "23130", 0.9],
  ["sup", "32544", 1.6], ["inf", "32547", 1.7], ["sub", "13414", 1.7], ["ter", "32553", 1.6],
];

function readStl(file) {
  const b = fs.readFileSync(file), n = b.readUInt32LE(80), P = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) {
    const o = 84 + i * 50 + 12;
    for (let k = 0; k < 3; k++) {
      const x = b.readFloatLE(o + k * 12), y = b.readFloatLE(o + k * 12 + 4), z = b.readFloatLE(o + k * 12 + 8);
      P[i * 9 + k * 3] = x; P[i * 9 + k * 3 + 1] = z; P[i * 9 + k * 3 + 2] = -y;   // rotate x -90°: z-up -> y-up
    }
  }
  return P;
}
// vertex clustering: every vertex snaps to the mean of its grid cell; triangles that collapse are dropped
function thin(P, cell) {
  const key = (x, y, z) => Math.floor(x / cell) + "," + Math.floor(y / cell) + "," + Math.floor(z / cell);
  const ids = new Map(), sum = [], idx = [];
  const vid = (x, y, z) => {
    const k = key(x, y, z); let i = ids.get(k);
    if (i === undefined) { i = sum.length; ids.set(k, i); sum.push([0, 0, 0, 0]); }
    const s = sum[i]; s[0] += x; s[1] += y; s[2] += z; s[3]++; return i;
  };
  const seen = new Set();
  for (let t = 0; t < P.length; t += 9) {
    const a = vid(P[t], P[t + 1], P[t + 2]), b = vid(P[t + 3], P[t + 4], P[t + 5]), c = vid(P[t + 6], P[t + 7], P[t + 8]);
    if (a === b || b === c || a === c) continue;
    const s = [a, b, c].sort((m, n) => m - n).join(","); if (seen.has(s)) continue; seen.add(s);
    idx.push(a, b, c);
  }
  // keep only used vertices, renumbered
  const used = new Int32Array(sum.length).fill(-1), pos = []; let n = 0;
  const I = idx.map((i) => { if (used[i] < 0) { used[i] = n++; const s = sum[i]; pos.push(s[0] / s[3], s[1] / s[3], s[2] / s[3]); } return used[i]; });
  return { pos, idx: I };
}

const parts = PARTS.map(([name, id, cell]) => {
  const P = readStl(path.join(SRC, "FMA" + id + ".stl"));
  const r = thin(P, cell);
  console.log(name, "tris", P.length / 9, "->", r.idx.length / 3, "verts", r.pos.length / 3);
  return { name, ...r };
});
const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
for (const p of parts) for (let i = 0; i < p.pos.length; i++) { min[i % 3] = Math.min(min[i % 3], p.pos[i]); max[i % 3] = Math.max(max[i % 3], p.pos[i]); }
const scale = max.map((m, k) => (m - min[k]) / 65535);
const blocks = [], header = { min, scale, parts: [] }; let off = 0;
const pad = (buf) => { const r = buf.length % 4; return r ? Buffer.concat([buf, Buffer.alloc(4 - r)]) : buf; };
for (const p of parts) {
  const q = new Uint16Array(p.pos.length);
  for (let i = 0; i < p.pos.length; i++) q[i] = Math.round((p.pos[i] - min[i % 3]) / scale[i % 3]);
  const big = p.pos.length / 3 > 65535, I = big ? new Uint32Array(p.idx) : new Uint16Array(p.idx);
  const bp = pad(Buffer.from(q.buffer)), bi = pad(Buffer.from(I.buffer));
  header.parts.push({ name: p.name, verts: p.pos.length / 3, pos: off, idx: off + bp.length, count: p.idx.length, u32: big });
  off += bp.length + bi.length; blocks.push(bp, bi);
}
let hj = Buffer.from(JSON.stringify(header)); hj = Buffer.concat([hj, Buffer.alloc((4 - (hj.length % 4)) % 4, 32)]);
const lenBuf = Buffer.alloc(4); lenBuf.writeUInt32LE(hj.length);
const out = Buffer.concat([Buffer.from("SHB1"), lenBuf, hj, ...blocks]);
fs.mkdirSync(new URL(".", OUT), { recursive: true });
fs.writeFileSync(OUT, out);
console.log("wrote", OUT.pathname, out.length, "bytes");
