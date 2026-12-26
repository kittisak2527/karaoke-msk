// นักเต้น 3D สองข้างจอ: ท่าเต้นคิดจาก "ลำดับจังหวะ" โดยตรง จึงตรงเพลงเสมอแม้เลื่อนเพลง
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const pos = v => Math.max(0, v);
const PI = Math.PI;

/* ---------- ท่าเต้น ----------
   แต่ละท่าบอกตำแหน่งสะโพก มือ เท้า แล้วให้ระบบงอข้อศอกและเข่าเอง
   b = ลำดับจังหวะ, d = 1 ตรงจังหวะพอดี, c = สลับซ้ายขวาทุกจังหวะ */
const pose = o => ({ x: 0, y: 0.83, z: 0, roll: 0, pitch: 0, twist: 0, head: 0, spin: 0, l: [-0.34, 0.86, 0.12], r: [0.34, 0.86, 0.12], fl: [-0.13, 0, 0], fr: [0.13, 0, 0], ...o });
const beatBits = b => { const k = Math.cos(PI * b); return { d: (Math.cos(2 * PI * b) + 1) / 2, c: Math.sign(k) * Math.abs(k) ** 0.6 }; };

const MOVES = [
  function sideStep(b) {
    const { d, c } = beatBits(b), lift = 1 - d;
    return pose({ x: c * 0.12, y: 0.83 - d * 0.06, roll: c * 0.1, head: -c * 0.12, l: [-0.3 + c * 0.1, 1.02 + c * 0.14, 0.24], r: [0.3 + c * 0.1, 1.02 - c * 0.14, 0.24], fl: [-0.14 + pos(c) * 0.14, c > 0 ? lift * 0.07 : 0, 0], fr: [0.14 - pos(-c) * 0.14, c < 0 ? lift * 0.07 : 0, 0] });
  },
  function handsUp(b) {
    const { d, c } = beatBits(b);
    return pose({ x: c * 0.08, y: 0.83 - d * 0.06, roll: c * 0.14, head: c * 0.1, l: [-0.24 + c * 0.2, 1.74 - pos(-c) * 0.08, 0.06], r: [0.24 + c * 0.2, 1.74 - pos(c) * 0.08, 0.06], fl: [-0.17, 0, 0], fr: [0.17, 0, 0] });
  },
  function clap(b) {
    const { d, c } = beatBits(b), w = 0.035 + 0.3 * (1 - d);
    return pose({ x: c * 0.05, y: 0.83 - d * 0.07, twist: c * 0.2, pitch: 0.06, l: [-w, 1.26 + d * 0.06, 0.36], r: [w, 1.26 + d * 0.06, 0.36], fl: [-0.16, 0, 0], fr: [0.16, 0, 0] });
  },
  function disco(b) {
    const { d, c } = beatBits(b), up = (c + 1) / 2;
    return pose({ x: -c * 0.06, y: 0.82 - d * 0.05, roll: c * 0.1, twist: c * 0.25, head: c * 0.12, r: [mix(-0.16, 0.5, up), mix(0.86, 1.68, up), 0.2], l: [-0.24, 0.86, 0.12], fl: [-0.17, 0, 0], fr: [0.19, 0, 0.05] });
  },
  function twist(b) {
    const { d, c } = beatBits(b), low = 0.05 + 0.07 * (Math.sin(PI * b / 4) + 1) / 2;
    return pose({ y: 0.82 - low - d * 0.02, twist: c * 0.55, pitch: 0.08, l: [-0.32, 1.0 + c * 0.06, 0.2 + c * 0.14], r: [0.32, 1.0 - c * 0.06, 0.2 - c * 0.14], fl: [-0.13, 0, c * 0.03], fr: [0.13, 0, -c * 0.03] });
  },
  function kneeUp(b) {
    const { d, c } = beatBits(b), a = pos(c), e = pos(-c);
    return pose({ x: c * 0.04, y: 0.84 - (1 - d) * 0.05, pitch: 0.03, twist: -c * 0.15, l: [-0.25, 1.05 + e * 0.35, 0.28], r: [0.25, 1.05 + a * 0.35, 0.28], fl: [-0.11, a * 0.36, a * 0.16], fr: [0.11, e * 0.36, e * 0.16] });
  },
  function ramwong(b) { // รำวง: มือหนึ่งจีบสูง มือหนึ่งต่ำ สลับทุก 2 จังหวะ
    const { d } = beatBits(b), k = Math.sin(PI * b / 2), s = Math.sign(k) * smooth(Math.abs(k) * 1.4), up = (s + 1) / 2;
    return pose({ x: s * 0.07, y: 0.81 - d * 0.04, roll: s * 0.06, head: -s * 0.16, l: [-0.36, mix(1.5, 0.98, up), 0.22], r: [0.36, mix(0.98, 1.5, up), 0.22], fl: [-0.12, 0, pos(s) * 0.1], fr: [0.12, 0, pos(-s) * 0.1] });
  },
  function spinAround(b) {
    const m = ((b % 4) + 4) % 4, t = smooth(m / 2.6), { d } = beatBits(b), open = Math.sin(PI * Math.min(1, m / 2.6));
    return pose({ y: 0.83 - d * 0.04, spin: t * 2 * PI, l: [-mix(0.3, 0.52, open), mix(1.5, 1.3, open), 0.1], r: [mix(0.3, 0.52, open), mix(1.5, 1.3, open), 0.1], fl: [-0.1, m < 2.6 ? (1 - d) * 0.05 : 0, 0], fr: [0.1, m < 2.6 ? d * 0.05 : 0, 0] });
  },
];
const ORDER = [0, 2, 1, 6, 3, 4, 7, 5, 1, 0, 6, 2, 4, 3, 5, 7];

function blend(a, b, t) {
  const o = {};
  for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => mix(v, b[k][i], t)) : mix(a[k], b[k], t);
  return o;
}
function choreography(b) {
  const at = i => MOVES[ORDER[((i % ORDER.length) + ORDER.length) % ORDER.length]](b);
  const i = Math.floor(b / 8), into = b - i * 8, now = at(i);
  if (into <= 7.25) return now;
  const next = at(i + 1), t = smooth((into - 7.25) / 0.75);
  now.spin %= 2 * PI; next.spin = 0; if (now.spin > PI) now.spin -= 2 * PI;
  return blend(now, next, t);
}
const REST = pose({});

/* ---------- ตัวละคร ---------- */
const LOOKS = [
  { skin: '#f0b48a', hair: '#2b1a14', top: '#d3222e', bottom: '#d3222e', trim: '#fff6e6', shoe: '#2a1b1b', hat: 'santa', cut: 'long', skirt: true },
  { skin: '#c98d62', hair: '#17110f', top: '#f2b632', bottom: '#16343a', trim: '#fff1b8', shoe: '#fff6e6', hat: 'party', cut: 'short', bow: true },
  { skin: '#e6a67c', hair: '#5a2c18', top: '#1c9a78', bottom: '#f2b632', trim: '#f2b632', shoe: '#fff6e6', hat: 'crown', cut: 'bun', skirt: true },
  { skin: '#b97a50', hair: '#17110f', top: '#f4efe6', bottom: '#b51f2c', trim: '#d3222e', shoe: '#fff6e6', hat: 'glasses', cut: 'short', bow: true },
];

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, ...o });
const mesh = (g, m, p, s) => { const o = new THREE.Mesh(g, m); if (p) o.position.set(...p); if (s) o.scale.set(...s); return o; };
const BALL = new THREE.SphereGeometry(1, 24, 18);

function limb(r1, r2, len, m) { // ท่อนแขนขาปลายมน ยาวตามแกน y จาก 0 ถึง len
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(r2, r1, len, 14), m, [0, len / 2, 0]), mesh(BALL, m, [0, 0, 0], [r1, r1, r1]), mesh(BALL, m, [0, len, 0], [r2, r2, r2]));
  return g;
}

class Dancer {
  constructor(look) {
    this.root = new THREE.Group();
    const skin = mat(look.skin), hair = mat(look.hair, { roughness: 0.45 }), top = mat(look.top), bottom = mat(look.bottom), trim = mat(look.trim), shoe = mat(look.shoe);
    const dark = mat('#21140f', { roughness: 0.3 }), leg = look.skirt ? mat(look.trim) : bottom;

    this.torso = new THREE.Group();
    const line = [[0.001, -0.07], [0.13, -0.06], [0.145, 0], [0.118, 0.14], [0.14, 0.3], [0.15, 0.38], [0.11, 0.46], [0.05, 0.49], [0.001, 0.49]].map(p => new THREE.Vector2(...p));
    this.torso.add(mesh(new THREE.LatheGeometry(line, 28), top, null, [1.08, 1, 0.78]));
    this.torso.add(mesh(new THREE.TorusGeometry(0.128, 0.016, 8, 28), trim, [0, 0.1, 0], [1.02, 0.78, 1.4]));
    this.torso.children[1].rotation.x = PI / 2;
    if (look.skirt) {
      const s = [[0.115, 0.1], [0.17, 0], [0.25, -0.15], [0.262, -0.185], [0.24, -0.18]].map(p => new THREE.Vector2(...p));
      const m = bottom.clone(); m.side = THREE.DoubleSide; this.torso.add(mesh(new THREE.LatheGeometry(s, 32), m, null, [1, 1, 0.86]));
      const hem = mesh(new THREE.TorusGeometry(0.255, 0.022, 8, 32), trim, [0, -0.18, 0], [1, 0.86, 1]); hem.rotation.x = PI / 2; this.torso.add(hem);
    } else this.torso.add(mesh(BALL, bottom, [0, -0.03, 0], [0.15, 0.1, 0.118]));
    if (look.bow) for (const s of [-1, 1]) { const w = mesh(new THREE.ConeGeometry(0.035, 0.07, 12), mat('#d3222e'), [s * 0.036, 0.43, 0.095]); w.rotation.z = s * PI / 2; this.torso.add(w); }
    else for (const y of [0.2, 0.28]) this.torso.add(mesh(BALL, trim, [0, y, 0.105], [0.015, 0.015, 0.01]));
    this.torso.add(mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.1, 12), skin, [0, 0.51, 0]));

    const h = this.head = new THREE.Group(); h.position.set(0, 0.54, 0); this.torso.add(h);
    h.add(mesh(BALL, skin, [0, 0.14, 0], [0.158, 0.172, 0.155]));
    for (const s of [-1, 1]) {
      h.add(mesh(BALL, skin, [s * 0.155, 0.13, 0], [0.026, 0.038, 0.022]));
      h.add(mesh(BALL, dark, [s * 0.056, 0.15, 0.143], [0.018, 0.026, 0.012]));
      h.add(mesh(BALL, mat('#fff', { emissive: '#fff', emissiveIntensity: 0.6 }), [s * 0.056 + 0.006, 0.16, 0.154], [0.006, 0.007, 0.004]));
      h.add(mesh(BALL, mat('#ec7a6d', { transparent: true, opacity: 0.55 }), [s * 0.092, 0.1, 0.122], [0.027, 0.017, 0.012]));
      const brow = mesh(new THREE.CapsuleGeometry(0.006, 0.034, 4, 8), hair, [s * 0.058, 0.2, 0.14]); brow.rotation.z = PI / 2 - s * 0.15; h.add(brow);
    }
    const smile = mesh(new THREE.TorusGeometry(0.04, 0.007, 8, 18, PI), mat('#8f2425'), [0, 0.098, 0.145]); smile.rotation.set(0.2, 0, PI); h.add(smile);
    const cap = mesh(new THREE.SphereGeometry(0.176, 28, 18, 0, 2 * PI, 0, PI * 0.56), hair, [0, 0.155, -0.018]); cap.rotation.x = -0.42; h.add(cap);
    if (look.cut === 'long') h.add(mesh(BALL, hair, [0, 0.03, -0.09], [0.158, 0.22, 0.085]));
    if (look.cut === 'bun') for (const s of [-1, 1]) h.add(mesh(BALL, hair, [s * 0.14, 0.26, -0.05], [0.07, 0.07, 0.07]));
    this.hat(look.hat, h);

    this.arm = 0.265; this.leg = 0.405;
    this.parts = [-1, 1].map(s => {
      const p = { s, ua: limb(0.05, 0.042, this.arm, top), la: limb(0.038, 0.032, this.arm, skin), hand: new THREE.Group(), ul: limb(0.076, 0.056, this.leg, leg), ll: limb(0.054, 0.042, this.leg, leg), foot: new THREE.Group() };
      p.hand.add(mesh(BALL, skin, [0, 0.03, 0], [0.042, 0.052, 0.03]), mesh(BALL, skin, [-s * 0.036, 0.022, 0.01], [0.014, 0.028, 0.014]));
      p.foot.add(mesh(BALL, shoe, [0, 0.045, 0.045], [0.058, 0.05, 0.105]));
      this.root.add(p.ua, p.la, p.hand, p.ul, p.ll, p.foot);
      return p;
    });
    this.shadow = mesh(new THREE.CircleGeometry(0.34, 32), new THREE.MeshBasicMaterial({ color: '#04110f', transparent: true, opacity: 0.45, depthWrite: false }), [0, 0.006, 0]); this.shadow.rotation.x = -PI / 2;
    this.root.add(this.torso, this.shadow);
  }

  hat(kind, h) {
    const red = mat('#d3222e'), white = mat('#fff6e6', { roughness: 0.95 }), gold = mat('#f2b632', { roughness: 0.3, metalness: 0.45 });
    const g = new THREE.Group(); h.add(g);
    if (kind === 'santa') {
      const c = mesh(new THREE.ConeGeometry(0.155, 0.27, 24), red, [0.02, 0.42, -0.03]); c.rotation.z = -0.22;
      const rim = mesh(new THREE.TorusGeometry(0.152, 0.035, 10, 28), white, [0, 0.295, -0.03]); rim.rotation.x = PI / 2 - 0.12;
      g.add(c, rim, mesh(BALL, white, [0.055, 0.56, -0.03], [0.042, 0.042, 0.042]));
    } else if (kind === 'party') {
      g.add(mesh(new THREE.ConeGeometry(0.095, 0.24, 24), red, [0, 0.42, 0]), mesh(BALL, gold, [0, 0.55, 0], [0.032, 0.032, 0.032]));
      for (const y of [0.35, 0.42]) { const r = mesh(new THREE.TorusGeometry(0.095 * (0.54 - y) / 0.24, 0.009, 8, 24), gold, [0, y, 0]); r.rotation.x = PI / 2; g.add(r); }
    } else if (kind === 'crown') {
      const band = mesh(new THREE.CylinderGeometry(0.1, 0.095, 0.05, 24, 1, true), gold, [0, 0.33, 0]); band.material = gold.clone(); band.material.side = THREE.DoubleSide; g.add(band);
      for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; g.add(mesh(new THREE.ConeGeometry(0.03, 0.08, 8), gold, [Math.sin(a) * 0.098, 0.39, Math.cos(a) * 0.098])); }
    } else if (kind === 'glasses') {
      for (const s of [-1, 1]) g.add(mesh(new THREE.TorusGeometry(0.042, 0.01, 8, 24), gold, [s * 0.058, 0.15, 0.158]));
      g.add(mesh(new THREE.BoxGeometry(0.03, 0.01, 0.01), gold, [0, 0.155, 0.162]));
    }
  }

  // งอข้อต่อสองท่อนให้ปลายไปถึงเป้าหมาย
  reach(a, target, len, bend, upper, lower) {
    const dir = V().subVectors(target, a), full = len * 2 * 0.998, dist = Math.min(full, Math.max(0.08, dir.length()));
    dir.normalize();
    const end = a.clone().addScaledVector(dir, dist);
    const side = bend.clone().addScaledVector(dir, -bend.dot(dir));
    if (side.lengthSq() < 1e-5) side.set(0, 0, 1).addScaledVector(dir, -dir.z); side.normalize();
    const joint = a.clone().addScaledVector(dir, dist / 2).addScaledVector(side, Math.sqrt(Math.max(0, len * len - dist * dist / 4)));
    const up = V(0, 1, 0);
    upper.position.copy(a); upper.quaternion.setFromUnitVectors(up, joint.clone().sub(a).normalize());
    lower.position.copy(joint); lower.quaternion.setFromUnitVectors(up, end.clone().sub(joint).normalize());
    return end;
  }

  apply(p) {
    const hip = V(p.x, p.y, p.z), rot = new THREE.Euler(p.pitch, p.twist, -p.roll);
    this.torso.position.copy(hip); this.torso.rotation.copy(rot);
    this.head.rotation.set(-p.pitch * 0.6, -p.twist * 0.7, -p.head + p.roll * 0.5);
    this.root.rotation.y = this.face + p.spin;
    this.shadow.position.x = p.x;
    for (const q of this.parts) {
      const s = q.s, hand = s < 0 ? p.l : p.r, foot = s < 0 ? p.fl : p.fr;
      const shoulder = V(s * 0.165, 0.4, 0).applyEuler(rot).add(hip);
      const he = this.reach(shoulder, V(hand[0] + p.x, hand[1] + p.y - 0.83, hand[2]), this.arm, V(s * 0.8, -0.7, -0.5), q.ua, q.la);
      q.hand.position.copy(he); q.hand.quaternion.copy(q.la.quaternion);
      const hj = V(s * 0.078, -0.04, 0).applyEuler(new THREE.Euler(0, p.twist * 0.4, 0)).add(hip);
      const fe = this.reach(hj, V(foot[0], foot[1] + 0.06, foot[2]), this.leg, V(s * 0.22, 0, 1), q.ul, q.ll);
      q.foot.position.set(fe.x, fe.y - 0.06, fe.z); q.foot.rotation.set(foot[1] * 0.9, s * 0.25, 0);
    }
  }
}

/* ---------- พลุและกระดาษสี ---------- */
class Sparks {
  constructor(scene, n = 260) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3).fill(-99); this.v = new Float32Array(n * 3); this.c = new Float32Array(n * 3); this.base = new Float32Array(n * 3); this.life = new Float32Array(n);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.06, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); this.points.frustumCulled = false; scene.add(this.points);
  }
  burst(x, y, count = 46) {
    const col = new THREE.Color(['#ffd166', '#ff5a4f', '#4fe0b5', '#fff1c9'][Math.floor(Math.random() * 4)]);
    for (let k = 0; k < count; k++) {
      const i = this.i = (this.i + 1) % this.n, a = Math.random() * 2 * PI, r = 0.5 + Math.random() * 0.55;
      this.p.set([x, y, -1], i * 3); this.v.set([Math.cos(a) * r, Math.sin(a) * r, 0], i * 3); this.base.set([col.r, col.g, col.b], i * 3); this.life[i] = 1;
    }
  }
  step(dt) {
    for (let i = 0; i < this.n; i++) {
      const l = this.life[i] = Math.max(0, this.life[i] - dt * 0.75), j = i * 3;
      this.v[j + 1] -= dt * 0.45; const f = Math.exp(-dt * 1.3); this.v[j] *= f; this.v[j + 1] *= f;
      this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt;
      for (let k = 0; k < 3; k++) this.c[j + k] = this.base[j + k] * l;
    }
    this.points.geometry.attributes.position.needsUpdate = this.points.geometry.attributes.color.needsUpdate = true;
  }
}

/* ---------- เวทีข้างจอ ---------- */
class Side {
  constructor(slot, looks, dir) {
    this.slot = slot; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(24, 1, 0.1, 40);
    this.scene.add(new THREE.HemisphereLight('#ffe9c9', '#2b6a5e', 2.3));
    const key = new THREE.DirectionalLight('#fff0d8', 2.7); key.position.set(-dir * 1.5, 3, 4); this.scene.add(key);
    this.rim = new THREE.DirectionalLight('#ff5a4f', 1.6); this.rim.position.set(dir * 3, 2, -2.5); this.scene.add(this.rim);
    this.floor = mesh(new THREE.CylinderGeometry(1, 1.04, 0.07, 56), mat('#16463e', { roughness: 0.4 }), [0, -0.036, -0.1], [1, 1, 0.75]);
    this.ring = mesh(new THREE.TorusGeometry(1.02, 0.016, 8, 72), new THREE.MeshBasicMaterial({ color: '#ffc857' }), [0, -0.01, -0.1], [1, 0.75, 1]); this.ring.rotation.x = PI / 2;
    this.scene.add(this.floor, this.ring); this.sparks = new Sparks(this.scene);
    this.team = looks.map((l, i) => { const d = new Dancer(l); d.root.position.set((i ? 1 : -1) * dir * 0.4, 0, i ? 0.2 : -0.35); d.face = -dir * 0.16; this.scene.add(d.root); return d; });
  }
  frame(w, h) {
    this.cam.aspect = w / h; const t = Math.tan(this.cam.fov * PI / 360);
    const dist = Math.max(2.2 / (2 * t), 1.86 / (2 * t * this.cam.aspect));
    this.half = dist * t; this.cam.position.set(0, this.half + 0.1, dist); this.cam.lookAt(0, this.half - 0.24, 0); this.cam.updateProjectionMatrix();
  }
}

export class DanceFloor {
  constructor(canvas, left, right) {
    this.canvas = canvas; this.r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); this.r.setScissorTest(true);
    this.sides = [new Side(left, [LOOKS[0], LOOKS[1]], 1), new Side(right, [LOOKS[2], LOOKS[3]], -1)];
    this.amp = 0; this.pulse = 0; this.lastBeat = 0;
  }
  // state: { beat, playing, level 0-1, calm }
  render(state, dt) {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return;
    if (!Number.isFinite(state.beat)) state.beat = 0; // ค่าเสียเพียงครั้งเดียวต้องไม่ทำให้นักเต้นหาย
    if (!Number.isFinite(state.level)) state.level = 0.6;
    if (this.w !== w || this.h !== h) { this.w = w; this.h = h; this.r.setSize(w, h, false); }
    this.amp += ((state.playing ? mix(0.8, 1.04, state.level) : 0) - this.amp) * (1 - Math.exp(-dt * 5));
    const idle = performance.now() / 1000 * 0.9, dance = choreography(state.beat);
    const stand = pose({ y: 0.826 + Math.sin(idle * 2) * 0.004, x: Math.sin(idle) * 0.03, roll: Math.sin(idle) * 0.03, head: Math.sin(idle * 0.7) * 0.07, l: [-0.27, 0.8, 0.07], r: [0.27, 0.8, 0.07] });
    const p = blend(stand, dance, Math.min(1, this.amp)); if (this.amp > 1) p.y -= (REST.y - dance.y) * (this.amp - 1);
    const n = Math.floor(state.beat), hit = state.playing && n !== this.lastBeat; this.lastBeat = n;
    if (hit) this.pulse = 1; this.pulse *= Math.exp(-dt * 6);
    const box = this.canvas.getBoundingClientRect(); this.r.setScissor(0, 0, w, h); this.r.setViewport(0, 0, w, h); this.r.clear();
    this.sides.forEach((s, i) => {
      if (s.slot.classList.contains('cam')) return; // ฝั่งนี้เป็นภาพกล้อง
      const b = s.slot.getBoundingClientRect(); if (b.width < 20 || b.height < 20) return;
      s.frame(b.width, b.height);
      s.team.forEach(d => d.apply(p));
      s.ring.material.color.set('#7a5a22').lerp(new THREE.Color('#ffe09a'), this.pulse);
      s.rim.intensity = 1.2 + this.pulse * 2.4;
      if (hit && !state.calm && ((n % 4) + 4) % 4 === i * 2) s.sparks.burst((Math.random() - 0.5) * 1.1, Math.max(2, s.half * 2 - 0.55 - Math.random() * 0.4));
      s.sparks.points.material.size = 0.06 * b.height / h; // เวทีเล็กบนมือถือ พลุต้องเล็กตาม
      s.sparks.step(dt);
      const x = b.left - box.left, y = box.bottom - b.bottom;
      this.r.setViewport(x, y, b.width, b.height); this.r.setScissor(x, y, b.width, b.height); this.r.render(s.scene, s.cam);
    });
  }
}
