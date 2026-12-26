// ตัวละครแบบดินน้ำมัน: หน้า ทรงผม และชุด 5 แบบ ปั้นรวมเป็นชิ้นเดียวต่อส่วน เครื่องจึงวาดเร็ว
import * as THREE from 'three';
import { shuffle } from './moves.js';

const PI = Math.PI, v2 = p => new THREE.Vector2(...p);
const ball = new THREE.SphereGeometry(1, 22, 16), bead = new THREE.SphereGeometry(1, 12, 9);

/* ---------- เนื้อดินน้ำมัน: รอยนิ้วและผิวไม่เรียบ พร้อมลายผ้า ---------- */
export const PATTERN = { none: 0, thai: 2, sequin: 3, plaid: 5, gloss: 8, hair: 9 };
export const clay = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, side: THREE.DoubleSide });
clay.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 c2; attribute vec2 pat; varying vec3 vC2; varying vec3 vObj; varying vec2 vPat;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvC2 = c2; vObj = position; vPat = pat;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vC2; varying vec3 vObj; varying vec2 vPat;
float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float lump(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float cloth(int id, vec2 q) {
  if (id == 2) { vec2 f = abs(fract(q / 0.085) - 0.5); float d = f.x + f.y; return max(smoothstep(0.05, 0.0, abs(d - 0.42)), smoothstep(0.17, 0.12, d)); }
  if (id == 3) { vec2 g = q / 0.0125; g.x += 0.5 * mod(floor(g.y), 2.0); return (0.12 + 0.6 * pow(hash(vec3(floor(g), 3.0)), 2.0)) * smoothstep(0.62, 0.35, length(fract(g) - 0.5)); }
  if (id == 5) { vec2 f = fract(q / 0.1); return 0.5 * (step(0.55, f.x) + step(0.55, f.y)); }
  return 0.0;
}`)
    .replace('#include <color_fragment>', `int pid = int(vPat.x + 0.5); vec2 cq = vec2(atan(vObj.x, vObj.z) * vPat.y, vObj.y);
diffuseColor.rgb *= mix(vColor, vC2, cloth(pid, cq)) * (0.965 + 0.07 * lump(vObj * 26.0));
if (pid == 9) diffuseColor.rgb *= 0.62 + 0.9 * lump(vec3(atan(vObj.x, vObj.z + 0.05) * 26.0, vObj.y * 9.0, 2.0));`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (pid == 3) roughnessFactor = 0.2 + 0.5 * hash(vec3(floor(cq / 0.0125), 7.0)); if (pid == 8) roughnessFactor = 0.28; if (pid == 9) roughnessFactor = 0.5;')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (pid != 8) { vec3 lp = vObj * 42.0; normal = normalize(normal + 0.2 * (vec3(lump(lp), lump(lp + 19.0), lump(lp + 47.0)) - 0.5) + 0.1 * (vec3(lump(lp * 3.1), lump(lp * 3.1 + 11.0), lump(lp * 3.1 + 31.0)) - 0.5));
if (pid == 3) normal = normalize(normal + 0.5 * (vec3(hash(vec3(floor(cq / 0.0125), 1.0)), hash(vec3(floor(cq / 0.0125), 2.0)), 0.5) - 0.5)); }`);
};

/* รวมหลายชิ้นเป็นก้อนเดียว สีและลายเก็บไว้ที่จุดของแต่ละชิ้น */
class Lump {
  constructor() { this.a = { position: [], normal: [], color: [], c2: [], pat: [] }; this.i = []; }
  // paint: '#สี' หรือ { c, c2, pat, r } โดย r คือรัศมีที่ใช้พันลายรอบตัว
  add(geo, paint, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) {
    const o = typeof paint === 'string' ? { c: paint } : paint, m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)), nm = new THREE.Matrix3().getNormalMatrix(m);
    const c = new THREE.Color(o.c), c2 = new THREE.Color(o.c2 || o.c), id = PATTERN[o.pat] || 0, v = new THREE.Vector3(), P = geo.attributes.position, N = geo.attributes.normal, base = this.a.position.length / 3;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m);
      this.a.position.push(v.x + Math.sin(v.y * 31 + v.z * 17) * 0.0016, v.y + Math.sin(v.x * 29 + v.z * 23) * 0.0016, v.z + Math.sin(v.y * 27 + v.x * 19) * 0.0016); // บิดนิดหน่อยให้ดูปั้นด้วยมือ
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.a.normal.push(v.x, v.y, v.z);
      if (o.fn) o.fn(c.set(o.c), P.getX(i), P.getY(i), P.getZ(i)); this.a.color.push(c.r, c.g, c.b); if (o.fn) this.a.c2.push(c.r, c.g, c.b); else this.a.c2.push(c2.r, c2.g, c2.b); this.a.pat.push(id, o.r || 0.14);
    }
    const I = geo.index; for (let i = 0; i < I.count; i++) this.i.push(base + I.getX(i));
    return this;
  }
  mesh() {
    const g = new THREE.BufferGeometry(); for (const k in this.a) g.setAttribute(k, new THREE.Float32BufferAttribute(this.a[k], k === 'pat' ? 2 : 3)); g.setIndex(this.i);
    return new THREE.Mesh(g, clay);
  }
}
const torus = (R, t, arc = 2 * PI, n = 26) => new THREE.TorusGeometry(R, t, 8, n, arc);
const lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(v2), n);
function limb(L, r1, r2, y0, y1, paint) { // ท่อนปลายมนตามแกน y
  const len = y1 - y0; return L.add(new THREE.CylinderGeometry(r2, r1, len, 14, 1, true), paint, [0, y0 + len / 2, 0]).add(ball, paint, [0, y0, 0], [r1, r1, r1]).add(ball, paint, [0, y1, 0], [r2, r2, r2]);
}
function shaft(L, radii, y0, y1, paint) { // แขนขาที่หนาบางตามกล้ามเนื้อ
  const c = new THREE.SplineCurve(radii.map((r, i) => new THREE.Vector2(r, y0 + (y1 - y0) * i / (radii.length - 1)))), a = radii[0], b = radii.at(-1);
  return L.add(new THREE.LatheGeometry(c.getPoints(14), 16), paint).add(ball, paint, [0, y0, 0], [a, a, a]).add(ball, paint, [0, y1, 0], [b, b, b]);
}
const shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString(), tint = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

/* ---------- คนไทย: ผิวขาวเหลืองถึงผิวสองสีและผิวแทน ผมดำถึงน้ำตาลเข้ม ---------- */
const SKIN = ['#ffe0c2', '#fbd3ae', '#f5c69c', '#ecb688', '#e2a677', '#d49566'], HAIR = ['#120d0c', '#1a1210', '#231712'];
const CUTS = { f: ['bun', 'long', 'pony'], m: ['short', 'quiff', 'part'] };

/* ---------- ชุดหางเครื่องหมอลำ 5 ชุด ทั้งทีมใส่ชุดเดียวกัน คนกลางเครื่องใหญ่กว่า ---------- */
const gold = '#e9ad2c', silver = '#dde3ec', white = '#fbf3e4';
const seq = (c, c2) => ({ c, c2, pat: 'sequin' }), thai = (c, c2 = gold) => ({ c, c2, pat: 'thai' });
export const COSTUMES = [
  { name: 'ขนนกชมพูทอง', all: { top: seq('#d92c86', '#ffa9d6'), trim: gold, plume: ['#f0308f', '#ffc4e2'], gem: '#ff5fb0' },
    f: { sleeve: 'none', low: 'feather', bottom: seq('#d92c86', '#ffa9d6'), boots: gold, hat: 'crown' },
    m: { sleeve: 'long', low: 'flare', bottom: seq('#e9d8df', '#ffffff'), ruff: [white, '#ffffff'], hat: 'band' } },
  { name: 'ขนนกเหลืองมรกต', all: { top: seq('#0d8246', '#58d98a'), trim: gold, plume: ['#eda900', '#ffe564'], gem: '#38d07c' },
    f: { sleeve: 'none', low: 'feather', bottom: seq('#0d8246', '#58d98a'), boots: '#0d6a3a', hat: 'crown' },
    m: { sleeve: 'long', low: 'flare', bottom: seq('#0d8246', '#58d98a'), hat: 'crown' } },
  { name: 'มงกุฎทองน้ำเงิน', all: { top: seq('#1b3da6', '#6c93ff'), trim: gold, plume: ['#1737a0', '#4c86ff'], gem: '#5aa0ff', pads: true },
    f: { sleeve: 'none', low: 'jong', bottom: thai('#1a3796'), boots: gold, hat: 'chada' },
    m: { sleeve: 'none', low: 'jong', bottom: thai('#1a3796'), boots: gold, hat: 'chada' } },
  { name: 'แดงเพลิงเลื่อมเงิน', all: { top: seq('#bd1329', '#ff7769'), trim: silver, plume: ['#c01024', '#ff5a3c'], gem: '#ff3b4e' },
    f: { sleeve: 'none', low: 'feather', bottom: seq('#bd1329', '#ff7769'), boots: '#a01022', hat: 'tophat' },
    m: { sleeve: 'long', low: 'flare', bottom: seq('#25141a', '#8d2434'), ruff: ['#c01024', '#ff6a50'], hat: 'tophat' } },
  { name: 'ไหมไทยอีสาน', all: { top: thai('#7b2590'), trim: gold, plume: ['#ee6f1c', '#ffc071'], gem: '#ff8a3c', pads: true },
    f: { sleeve: 'none', low: 'jong', bottom: thai('#b04414'), sash: '#f0a0c8', hat: 'chada' },
    m: { sleeve: 'short', low: 'jong', bottom: thai('#5b1b6d'), sash: { c: '#b3202e', c2: white, pat: 'plaid' }, hat: 'band' } },
];

// จัดทีม 6 คน (ข้างละ 3): ผู้หญิงกับผู้ชายสลับกัน หน้า ผิว และทรงผมต่างกัน
export function casting(set, rnd = Math.random) {
  const skins = shuffle(SKIN, rnd), cuts = { f: shuffle(CUTS.f, rnd), m: shuffle(CUTS.m, rnd) }, used = { f: 0, m: 0 }, C = COSTUMES[set];
  return ['m', 'f', 'm', 'f', 'm', 'f'].map((sex, i) => ({ sex, skin: skins[i], hair: HAIR[Math.floor(rnd() * HAIR.length)], cut: cuts[sex][used[sex]++], size: (sex === 'f' ? 0.95 : 1) + rnd() * 0.03, star: i % 3 === 1, ...C.all, ...C[sex] }));
}

/* ---------- ขนนกและเครื่องประดับ ---------- */
const feather = (() => { // โคนอยู่ที่ 0 ปลายอยู่ที่ y = 1 ขอบหยักและปลายงอ
  const g = new THREE.SphereGeometry(1, 8, 18), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const u = (P.getY(i) + 1) / 2, row = Math.floor(i / 9); P.setXYZ(i, P.getX(i) * (0.45 + 0.8 * u) * (row % 2 ? 1.14 : 0.84), u, P.getZ(i) * 0.3 + 0.24 * u * u * u); }
  g.computeVertexNormals(); return g;
})();
const down = ([c, tip]) => { const e = new THREE.Color(tip); return { c, fn: (k, x, y) => k.lerp(e, Math.min(1, y * y * 1.15)).multiplyScalar(1 - 0.28 * Math.exp(-((x / 0.14) ** 2))) }; };
function fan(L, n, arc, len, w, at, R, cols, tilt = -0.12) {
  const p = down(cols); for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, a = u * arc; L.add(feather, p, [at[0] + Math.sin(a) * R, at[1] + Math.cos(a) * R, at[2] + (i % 2) * 0.008], [w, len * (1 - 0.22 * u * u), len], [tilt, 0, -a]); }
}
function ruffle(L, n, R, y, len, w, cols, lean, from = -PI, to = PI, sq = 0.8) {
  const p = down(cols); for (let i = 0; i < n; i++) { const b = from + (to - from) * (i + 0.5) / n; L.add(feather, p, [Math.sin(b) * R, y, Math.cos(b) * R * sq], [w, len, len], [lean, b, 0, 'YXZ']); }
}
const shiny = c => ({ c, pat: 'gloss' }), jewel = (L, c, x, y, z, r) => L.add(bead, shiny(c), [x, y, z], [r, r * 1.2, r * 0.7]);

/* ---------- ปั้นแต่ละส่วน ---------- */
const bump = (v, at, w) => Math.exp(-(((v - at) / w) ** 2));
// ผิวหน้าชิ้นเดียว: เริ่มจากทรงไข่ แล้วดันจมูก แก้ม คาง และกดเบ้าตา
function faceGeo(f) {
  const g = new THREE.SphereGeometry(1, 80, 60), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const nx = P.getX(i), ny = P.getY(i), nz = P.getZ(i), low = Math.max(0, -ny), jaw = 1 - (f ? 0.36 : 0.27) * low ** 1.6, y = 0.14 + ny * (ny > 0 ? 0.182 : 0.166), x = nx * 0.136 * jaw, ax = Math.abs(x);
    let z = nz * (nz > 0 ? 0.138 : 0.15) * (1 - 0.12 * low * (nz > 0 ? 0.4 : 1.6));
    if (nz > 0.2) { const k = Math.min(1, (nz - 0.2) * 2.5);
      z += k * ((f ? 0.026 : 0.03) * bump(x, 0, f ? 0.0165 : 0.019) * bump(y, 0.11, 0.019) + 0.013 * bump(x, 0, 0.012) * bump(y, 0.142, 0.03) + 0.006 * bump(ax, 0.019, 0.009) * bump(y, 0.105, 0.01) + 0.009 * bump(ax, 0.062, 0.03) * bump(y, 0.095, 0.028) + (f ? 0.007 : 0.012) * bump(x, 0, 0.032) * bump(y, 0.004, 0.022) + 0.006 * bump(x, 0, 0.034) * bump(y, 0.055, 0.018) - 0.009 * bump(ax, 0.052, 0.026) * bump(y, 0.153, 0.018) + (f ? 0.002 : 0.005) * bump(ax, 0.05, 0.034) * bump(y, 0.19, 0.012)); }
    P.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  const N = g.attributes.normal, w = 81; for (let r = 0; r <= 60; r++) { const a = r * w, b = a + 80; for (const k of ['X', 'Y', 'Z']) { const m = (N['get' + k](a) + N['get' + k](b)) / 2; N['set' + k](a, m); N['set' + k](b, m); } } // ปิดรอยต่อ
  const at = (x, y) => { let best = 9, z = 0.13; for (let i = 0; i < P.count; i++) if (P.getZ(i) > 0) { const e = (P.getX(i) - x) ** 2 + (P.getY(i) - y) ** 2; if (e < best) { best = e; z = P.getZ(i); } } return z; };
  return { g, at };
}
const FACE = { f: faceGeo(true), m: faceGeo(false) };
const arcTube = (w, y, up, zAt, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1, x = u * w, Y = y + up * u * u; return new THREE.Vector3(x, Y, zAt(x, Y) + 0.002); })), 18, r, 7);
function grin(w, y, h, up, zAt, dz) { // ปากยิ้ม: ริมบนโค้งน้อย ริมล่างโค้งมาก
  const g = bead.clone(), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const u = P.getX(i), x = u * w, Y = y + up * u * u + P.getY(i) * h; P.setXYZ(i, x, Y, zAt(x, y) + dz + P.getZ(i) * 0.004); }
  g.computeVertexNormals(); return g;
}
function makeHead(q) {
  const L = new Lump(), skin = q.skin, f = q.sex === 'f', { g, at } = FACE[q.sex], lip = tint(skin, f ? '#c4122f' : '#a04a42', f ? 0.82 : 0.4), rosy = new THREE.Color('#d9503f');
  L.add(g, { c: skin, fn: (c, x, y, z) => { if (z > 0.03) c.lerp(rosy, (f ? 0.3 : 0.14) * bump(Math.abs(x), 0.07, 0.026) * bump(y, 0.1, 0.022) + 0.16 * bump(x, 0, 0.02) * bump(y, 0.108, 0.016)); } });
  for (const s of [-1, 1]) {
    L.add(bead, tint(skin, '#5a2418', 0.6), [s * 0.0105, 0.0965, at(0.0105, 0.0965) + 0.001], [0.0052, 0.0032, 0.003], [0.5, 0, s * 0.3]).add(ball, tint(skin, '#d9604a', 0.14), [s * 0.0185, 0.106, at(0.0185, 0.106) - 0.004], [0.0095, 0.0095, 0.0095]); // รูจมูกและปีกจมูก
    const ex = s * 0.051, ey = 0.153, ez = at(0.051, ey);
    L.add(ball, skin, [s * 0.134, 0.135, -0.008], [0.015, 0.033, 0.023], [0, -s * 0.3, 0]).add(bead, shade(skin, 0.82), [s * 0.144, 0.135, 0], [0.006, 0.02, 0.012], [0, -s * 0.3, 0]); // หู
    L.add(ball, '#f8f3ea', [ex, ey, ez - 0.001], [0.0275, 0.0195, 0.0115], [0, s * 0.22, 0]).add(ball, { c: '#4b2a17', pat: 'gloss' }, [ex - s * 0.001, ey, ez + 0.0065], [0.0145, 0.0155, 0.0052], [0, s * 0.12, 0]).add(bead, { c: '#0c0706', pat: 'gloss' }, [ex - s * 0.001, ey, ez + 0.0098], [0.0085, 0.009, 0.003]).add(bead, '#ffffff', [ex + 0.0045, ey + 0.006, ez + 0.0122], [0.0036, 0.0036, 0.002]);
    const lash = new THREE.TorusGeometry(0.0285, f ? 0.0036 : 0.0026, 6, 18, PI * 0.86); L.add(lash, f ? '#160d0a' : shade(skin, 0.38), [ex, ey - 0.001, ez + 0.003], [1, 0.72, 1], [0, s * 0.22, PI * 0.07]); // ขอบตาบน
    L.add(new THREE.TorusGeometry(0.03, 0.0035, 6, 18, PI * 0.8), f ? tint(skin, q.plume[0], 0.45) : shade(skin, 0.86), [ex, ey + 0.004, ez + 0.001], [1, 0.76, 1], [0, s * 0.22, PI * 0.1]); // ชั้นตา
    L.add(new THREE.TorusGeometry(0.047, f ? 0.0042 : 0.0062, 7, 14, PI * 0.42), q.hair, [ex + s * 0.001, 0.157, at(0.051, 0.195) + 0.001], [1, 0.9, 1], [-0.12, s * 0.3, PI * 0.29 - s * 0.06]); // คิ้ว
  }
  L.add(grin(0.033, 0.0475, 0.0095, 0.012, at, 0.0035), '#561720').add(grin(0.028, 0.0535, 0.0042, 0.011, at, 0.0066), '#fcf7ee');
  L.add(arcTube(0.037, 0.059, 0.007, at, f ? 0.0052 : 0.0042), lip).add(arcTube(0.037, 0.0365, 0.0295, at, f ? 0.0058 : 0.0046), lip);

  const hair = { c: q.hair, pat: 'hair' }, cap = (w, top) => L.add(new THREE.SphereGeometry(1, 26, 14, 0, 2 * PI, 0, PI * 0.56), hair, [0, 0.176, -0.018], [w, top, 0.16], [-0.42, 0, 0]);
  cap(0.15, 0.164);
  if (f) for (const s of [-1, 1]) L.add(ball, hair, [s * 0.07, 0.226, 0.092], [0.066, 0.019, 0.036], [-0.1, s * 0.55, -s * (q.cut === 'bun' ? 0.28 : 0.5)]); // ผมแสก
  if (q.cut === 'quiff' || q.cut === 'part') for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.046 * (q.cut === 'part' ? -1 : 1); L.add(ball, hair, [x, 0.222 - i * 0.003, 0.122 - x * x * 5], [0.032, 0.02, 0.022], [0, x * 5, q.cut === 'part' ? -0.35 : 0.35]); }
  if (q.cut === 'long') { L.add(ball, hair, [0, 0.03, -0.085], [0.142, 0.21, 0.075]); for (const s of [-1, 1]) L.add(ball, hair, [s * 0.132, 0.06, -0.012], [0.03, 0.14, 0.05]); }
  if (q.cut === 'pony') L.add(ball, hair, [0, 0.2, -0.19], [0.05, 0.05, 0.05]).add(ball, hair, [0, 0.07, -0.215], [0.045, 0.14, 0.045], [0.18, 0, 0]);
  if (q.cut === 'bun') L.add(ball, hair, [0, 0.27, -0.13], [0.07, 0.065, 0.065]);
  if (!f) for (const s of [-1, 1]) L.add(ball, hair, [s * 0.13, 0.17, -0.022], [0.016, 0.06, 0.05]);
  makeHat(L, q); return L.mesh();
}
function makeHat(L, q) {
  const G = shiny(q.trim), k = q.star ? 1.18 : 1, back = [0, 0.2, -0.1], [c, tip] = q.plume;
  L.add(torus(0.146, 0.013), G, [0, 0.246, -0.02], [1, 1.02, 1.5], [PI / 2 - 0.2, 0, 0]);
  for (let i = -4; i <= 4; i++) { const a = i * 0.27; jewel(L, i % 2 ? white : q.gem, Math.sin(a) * 0.152, 0.254 + Math.cos(a) * 0.014, Math.cos(a) * 0.153 - 0.022, 0.0105); }
  if (q.hat === 'band') { fan(L, 5, 0.5, 0.2 * k, 0.034, [0, 0.24, -0.04], 0.06, q.plume); return; }
  const spike = (n, arc, h, y, z) => { for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, a = u * arc, H = h * (1 - 0.45 * Math.abs(u)); L.add(new THREE.ConeGeometry(0.021, H, 7), G, [Math.sin(a) * (0.105 + H / 2), y + Math.cos(a) * (H / 2), z - Math.abs(u) * 0.055], [1, 1, 0.5], [-0.12, 0, -a * 0.75]); jewel(L, q.gem, Math.sin(a) * 0.12, y + 0.018 - Math.abs(u) * 0.01, z + 0.014 - Math.abs(u) * 0.05, 0.012); } };
  if (q.hat === 'crown') { fan(L, q.star ? 15 : 11, 1.75, 0.34 * k, 0.05, back, 0.1, q.plume); fan(L, q.star ? 10 : 8, 1.35, 0.22 * k, 0.042, [0, 0.21, -0.07], 0.1, [shade(c, 0.8), tint(c, tip, 0.5)]); spike(7, 0.85, 0.12 * k, 0.27, 0.095); }
  if (q.hat === 'chada') { // ยอดแหลมแบบชฎา
    fan(L, q.star ? 13 : 9, 1.5, 0.32 * k, 0.046, back, 0.1, q.plume); spike(7, 0.95, 0.15 * k, 0.27, 0.085);
    L.add(lathe([[0.115, 0], [0.108, 0.035], [0.075, 0.06], [0.08, 0.075], [0.046, 0.105], [0.05, 0.118], [0.022, 0.16], [0.012, 0.25 * k], [0.001, 0.3 * k]], 18), G, [0, 0.29, -0.02], [1, 1, 1], [-0.1, 0, 0]);
  }
  if (q.hat === 'tophat') {
    fan(L, q.star ? 11 : 7, 1.2, 0.33 * k, 0.046, back, 0.12, q.plume);
    L.add(lathe([[0.001, 0.2 * k], [0.142, 0.2 * k], [0.146, 0.19 * k], [0.122, 0.09], [0.13, 0], [0.2, -0.004], [0.206, 0.006], [0.2, 0.014], [0.13, 0.016]]), { ...q.top, r: 0.14 }, [0, 0.272, -0.02], [1, 1, 1], [-0.14, 0, 0.1]).add(torus(0.13, 0.013), G, [0, 0.302, -0.022], [1, 1, 1.6], [PI / 2 - 0.14, 0, 0.0]);
  }
}
function makeTorso(q) {
  const L = new Lump(), f = q.sex === 'f', top = q.top, low = q.bottom, G = shiny(q.trim), D = seq(q.trim, '#fff6d8');
  L.add(lathe(f ? [[0.001, -0.07], [0.12, -0.05], [0.135, 0], [0.1, 0.13], [0.128, 0.28], [0.134, 0.36], [0.09, 0.45], [0.046, 0.475], [0.001, 0.475]] : [[0.001, -0.07], [0.12, -0.05], [0.13, 0], [0.122, 0.13], [0.148, 0.29], [0.152, 0.37], [0.1, 0.455], [0.05, 0.48], [0.001, 0.48]]), top, [0, 0, 0], [1.08, 1, 0.76]);
  L.add(ball, q.sleeve === 'none' ? q.skin : top, [0, 0.405, 0], [0.168, 0.052, 0.078]);
  L.add(ball, low, [0, -0.035, 0], [f ? 0.148 : 0.143, 0.1, 0.114]);
  L.add(lathe(f ? [[0.05, 0.492], [0.075, 0.474], [0.118, 0.432], [0.15, 0.386], [0.156, 0.374], [0.15, 0.37]] : [[0.052, 0.5], [0.09, 0.482], [0.134, 0.44], [0.158, 0.39], [0.162, 0.374], [0.154, 0.37]], 32), D, [0, 0, 0], [1.07, 1, 0.8]); // กรองคอ
  for (let i = 0; i < 18; i++) { const a = i / 18 * 2 * PI; jewel(L, i % 2 ? q.gem : white, Math.sin(a) * 0.166, 0.37, Math.cos(a) * 0.125, 0.0115); }
  if (!q.sash) for (let i = 0; i < 4; i++) jewel(L, i % 2 ? white : q.gem, 0, 0.32 - i * 0.05, 0.112 - i * 0.004 - (f ? i * 0.004 : 0), 0.017 - i * 0.002);
  if (!q.sash) for (const s of [-1, 1]) for (let i = 0; i < 5; i++) L.add(bead, G, [s * (0.018 + i * 0.022), 0.135 + i * 0.042, 0.1 - i * i * 0.0022], [0.011, 0.02, 0.008], [0, 0, -s * 0.5]); // แนวทองรูปตัววี
  L.add(torus(0.127, 0.02), D, [0, 0.055, 0], [1.05, 0.8, 1.7], [PI / 2, 0, 0]); jewel(L, q.gem, 0, 0.055, 0.12, 0.028); // เข็มขัด
  for (let i = -3; i <= 3; i++) L.add(bead, G, [i * 0.032, 0.005 - (3 - Math.abs(i)) * 0.012, 0.118 - i * i * 0.004], [0.009, 0.034, 0.006]);
  if (q.low === 'feather') { ruffle(L, 18, 0.115, 0.01, 0.23, 0.05, q.plume, 2.35); ruffle(L, 14, 0.12, 0.035, 0.15, 0.042, [shade(q.plume[0], 0.85), q.plume[1]], 2.15); }
  if (q.low === 'jong') { L.add(ball, { ...low, r: 0.16 }, [0, -0.03, 0], [0.16, 0.11, 0.125]).add(new THREE.BoxGeometry(0.075, 0.27, 0.014, 2, 6, 1), D, [0, -0.09, 0.13], [1, 1, 1], [-0.08, 0, 0]); } // โจงและชายไหวด้านหน้า
  if (q.ruff) { ruffle(L, 17, 0.1, 0.455, 0.25, 0.05, q.ruff, 0.85, 0.75, 2 * PI - 0.75); ruffle(L, 15, 0.09, 0.45, 0.16, 0.045, q.ruff, 1.25, 0.6, 2 * PI - 0.6); }
  if (q.sash) L.add(torus(0.232, 0.036, 2 * PI, 36), q.sash, [0, 0.235, 0], [f ? 0.8 : 0.88, 1, 0.52], [PI / 2, -0.96, 0]);
  L.add(new THREE.CylinderGeometry(0.04, 0.05, 0.12, 14, 1, true), shade(q.skin, 0.94), [0, 0.51, 0]);
  return L.mesh();
}
function makeSide(q, s, arm, leg) {
  const f = q.sex === 'f', skin = q.skin, top = { ...q.top, r: 0.05 }, low = { ...q.bottom, r: 0.07 }, thick = f ? 0.9 : 1, sleeve = q.sleeve, D = { ...seq(q.trim, '#fff6d8'), r: 0.05 }, flare = q.low === 'flare';
  const ua = shaft(new Lump(), [0.048, 0.047, 0.043, 0.037].map(r => r * thick), 0, arm, sleeve === 'long' ? top : skin); if (sleeve === 'short') limb(ua, 0.056, 0.052, 0, arm * 0.5, top);
  if (q.pads) { ua.add(ball, D, [s * 0.008, 0.005, 0], [0.066, 0.052, 0.066]); for (let i = 0; i < 3; i++) ua.add(new THREE.ConeGeometry(0.02, 0.1, 7), shiny(q.trim), [s * 0.045, -0.02 + i * 0.03, 0], [1, 1, 0.6], [0, 0, -s * (2.3 - i * 0.35)]); } // อินทรธนู
  else if (sleeve === 'none') ua.add(torus(0.044, 0.012), D, [0, arm * 0.45, 0], [1, 1, 1.6], [PI / 2, 0, 0]);
  const la = shaft(new Lump(), [0.037, 0.04, 0.035, 0.028, 0.0245].map(r => r * thick), 0, arm, sleeve === 'long' ? top : skin); limb(la, 0.036, 0.032, arm * 0.68, arm * 0.94, D);
  if (q.low === 'feather') ruffle(la, 7, 0.02, arm * 0.8, 0.09, 0.032, q.plume, 1.9, -PI, PI, 1);
  const hand = new Lump().add(ball, skin, [0, 0.032, 0], [0.029, 0.038, 0.017]); // ฝ่ามือกับนิ้ว
  for (let i = 0; i < 4; i++) hand.add(bead, skin, [(i - 1.5) * 0.0135, 0.074 - Math.abs(i - 1.4) * 0.005, 0.004], [0.0082, 0.024, 0.0085], [0.15, 0, -(i - 1.5) * 0.09]);
  hand.add(bead, skin, [-s * 0.03, 0.036, 0.009], [0.0095, 0.024, 0.01], [0, 0, s * 0.6]);
  const ul = shaft(new Lump(), [0.076, 0.075, 0.066, 0.056, 0.05].map(r => r * thick), 0, leg, flare ? low : skin); if (q.low === 'jong') limb(ul, 0.094, 0.074, 0, leg * 0.88, low).add(torus(0.074, 0.013), D, [0, leg * 0.92, 0], [1, 1, 1.5], [PI / 2, 0, 0]);
  const ll = shaft(new Lump(), (flare ? [0.05, 0.05, 0.056, 0.074, 0.094] : [0.05, 0.053, 0.055, 0.045, 0.034, 0.031]).map(r => r * thick), 0, leg * (flare ? 0.97 : 1), flare ? low : skin);
  if (flare) { ll.add(torus(0.092 * thick, 0.012), D, [0, leg * 0.95, 0], [1, 1, 1.6], [PI / 2, 0, 0]); ruffle(ll, 9, 0.055, leg * 0.6, 0.1, 0.034, q.plume, 0.55, -PI, PI, 1); } // ขาบาน
  if (q.boots) limb(ll, 0.06 * thick, 0.045, leg * 0.32, leg, { ...seq(q.boots, tint(q.boots, '#ffffff', 0.5)), r: 0.05 }).add(torus(0.06 * thick, 0.011), shiny(q.trim), [0, leg * 0.3, 0], [1, 1, 1.4], [PI / 2, 0, 0]);
  const shoe = q.boots || q.trim, foot = new Lump().add(ball, shoe, [0, 0.045, 0.012], [0.047, 0.045, 0.058]).add(ball, shoe, [0, 0.033, 0.075], [0.047, 0.031, 0.064]).add(ball, shade(shoe, 0.5), [0, 0.01, 0.045], [0.052, 0.012, 0.102]);
  return { s, ua: ua.mesh(), la: la.mesh(), hand: hand.mesh(), ul: ul.mesh(), ll: ll.mesh(), foot: foot.mesh() };
}
export function sculpt(q, arm, leg) { return { head: makeHead(q), torso: makeTorso(q), parts: [-1, 1].map(s => makeSide(q, s, arm, leg)) }; }
