// นักเต้น 3D สองข้างจอ ข้างละ 3 คน: ท่าเต้นอยู่ใน moves.js ตัวละครและชุดอยู่ใน people.js
import * as THREE from 'three';
import { mix, pose, blend, choreography, newOrder, REST } from './moves.js';
import { COSTUMES, casting, sculpt } from './people.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const PI = Math.PI;
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, ...o });
const mesh = (g, m, p, s) => { const o = new THREE.Mesh(g, m); if (p) o.position.set(...p); if (s) o.scale.set(...s); return o; };

/* ---------- ตัวละคร ---------- */
class Dancer {
  constructor(look) {
    this.root = new THREE.Group(); this.root.scale.setScalar(look.size); this.arm = 0.265; this.leg = 0.405;
    const b = sculpt(look, this.arm, this.leg); this.torso = new THREE.Group(); this.torso.add(b.torso); this.parts = b.parts;
    this.head = new THREE.Group(); this.head.position.y = 0.55; this.head.add(b.head); this.torso.add(this.head);
    for (const p of b.parts) this.root.add(p.ua, p.la, p.hand, p.ul, p.ll, p.foot);
    this.shadow = mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshBasicMaterial({ color: '#04110f', transparent: true, opacity: 0.45, depthWrite: false }), [0, 0.006, 0]); this.shadow.rotation.x = -PI / 2;
    this.root.add(this.torso, this.shadow);
  }
  dispose() { this.root.removeFromParent(); this.root.traverse(o => o.geometry?.dispose()); this.shadow.material.dispose(); }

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
    this.shadow.position.set(p.x, 0.006, p.z);
    for (const q of this.parts) {
      const s = q.s, hand = s < 0 ? p.l : p.r, foot = s < 0 ? p.fl : p.fr;
      const shoulder = V(s * 0.165, 0.4, 0).applyEuler(rot).add(hip);
      const he = this.reach(shoulder, V(hand[0] + p.x, hand[1] + p.y - 0.83, hand[2] + p.z), this.arm, V(s * 0.8, -0.7, -0.5), q.ua, q.la);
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
  constructor(slot, dir) {
    this.slot = slot; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(24, 1, 0.1, 40);
    this.scene.add(new THREE.HemisphereLight('#fff0dc', '#a0705c', 2.2));
    const key = new THREE.DirectionalLight('#fff0d8', 2.7); key.position.set(-dir * 1.5, 3, 4); this.scene.add(key);
    this.rim = new THREE.DirectionalLight('#ff5a4f', 1.6); this.rim.position.set(dir * 3, 2, -2.5); this.scene.add(this.rim);
    this.floor = mesh(new THREE.CylinderGeometry(1, 1.04, 0.07, 56), mat('#16463e', { roughness: 0.4 }), [0, -0.036, -0.06], [1.12, 1, 0.8]);
    this.ring = mesh(new THREE.TorusGeometry(1.02, 0.016, 8, 72), new THREE.MeshBasicMaterial({ color: '#ffc857' }), [0, -0.01, -0.06], [1.12, 0.8, 1]); this.ring.rotation.x = PI / 2;
    this.scene.add(this.floor, this.ring); this.sparks = new Sparks(this.scene);
    this.dir = dir; this.team = [];
  }
  dress(looks) { // คนกลางยืนหน้า สองคนข้างยืนหลัง
    this.team.forEach(d => d.dispose());
    this.team = looks.map((l, i) => { const d = new Dancer(l); d.k = i - 1; d.root.position.set(d.k * 0.53, 0, d.k ? -0.32 : 0.3); d.face = -this.dir * 0.14 - d.k * 0.08; this.scene.add(d.root); return d; });
  }
  frame(w, h) {
    this.cam.aspect = w / h; const t = Math.tan(this.cam.fov * PI / 360);
    const dist = Math.max(2.35 / (2 * t), 2.16 / (2 * t * this.cam.aspect));
    this.half = dist * t; this.cam.position.set(0, this.half + 0.1, dist); this.cam.lookAt(0, this.half - 0.24, 0); this.cam.updateProjectionMatrix();
  }
}

export class DanceFloor {
  constructor(canvas, left, right) {
    this.canvas = canvas; this.r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); this.r.setScissorTest(true);
    this.sides = [new Side(left, 1), new Side(right, -1)];
    this.amp = 0; this.pulse = 0; this.lastBeat = 0; this.restyle();
  }
  // เปลี่ยนเพลง: สุ่มชุดใหม่ที่ไม่ซ้ำชุดเดิม สลับคน และเรียงท่าเต้นใหม่
  restyle(set) {
    if (set === undefined) do set = Math.floor(Math.random() * COSTUMES.length); while (set === this.set);
    this.set = set; this.order = newOrder(); const team = casting(set); this.sides[0].dress(team.slice(0, 3)); this.sides[1].dress(team.slice(3));
  }
  // state: { beat, playing, level 0-1, calm }
  render(state, dt) {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return;
    if (!Number.isFinite(state.beat)) state.beat = 0; // ค่าเสียเพียงครั้งเดียวต้องไม่ทำให้นักเต้นหาย
    if (!Number.isFinite(state.level)) state.level = 0.6;
    if (this.w !== w || this.h !== h) { this.w = w; this.h = h; this.r.setSize(w, h, false); }
    this.amp += ((state.playing ? mix(0.8, 1.04, state.level) : 0) - this.amp) * (1 - Math.exp(-dt * 5));
    const idle = performance.now() / 1000 * 0.9;
    const stand = pose({ y: 0.826 + Math.sin(idle * 2) * 0.004, x: Math.sin(idle) * 0.03, roll: Math.sin(idle) * 0.03, head: Math.sin(idle * 0.7) * 0.07, l: [-0.27, 0.8, 0.07], r: [0.27, 0.8, 0.07] });
    const poses = [-1, 0, 1].map(k => { const dance = choreography(state.beat, this.order, k), p = blend(stand, dance, Math.min(1, this.amp)); if (this.amp > 1) p.y -= (REST.y - dance.y) * (this.amp - 1); return p; });
    const n = Math.floor(state.beat), hit = state.playing && n !== this.lastBeat; this.lastBeat = n;
    if (hit) this.pulse = 1; this.pulse *= Math.exp(-dt * 6);
    const box = this.canvas.getBoundingClientRect(); this.r.setScissor(0, 0, w, h); this.r.setViewport(0, 0, w, h); this.r.clear();
    this.sides.forEach((s, i) => {
      if (s.slot.classList.contains('cam')) return; // ฝั่งนี้เป็นภาพกล้อง
      const b = s.slot.getBoundingClientRect(); if (b.width < 20 || b.height < 20) return;
      s.frame(b.width, b.height);
      s.team.forEach(d => d.apply(poses[d.k + 1]));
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
