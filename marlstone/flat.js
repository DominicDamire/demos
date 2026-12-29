// Builds one furnished flat from layouts.mjs. Run once dry (collects the models and textures it needs), then for real.
// Big flat surfaces ('lm') carry a lightmap on uv1. Everything else ('vx') carries baked light per vertex.
// The mesh order here is the order of the baked data: change a flat, re-run the bake (see WALK.md).
import * as THREE from 'three';
import { mergeGeometries } from './vendor/addons/utils/BufferGeometryUtils.js';
import { FLATS, HEIGHT, holesOn } from './layouts.mjs';
import { FURNISH } from './furnish.js';
import { dress } from './decor.js';

const P2 = Math.PI / 2;
export const TILE = { // metres covered by one repeat
  laminate_floor_02: 1.7, laminate_floor_03: 2.08, herringbone_parquet: 3.4, wood_floor: 1.7, oak_veneer_01: 1.83, white_oak_veneer: 0.9,
  rough_linen: 0.27, velour_velvet: 0.28, poly_wool_herringbone: 0.27, stretch_poplin: 0.29, terry_cloth: 0.37,
  wood_floor_deck: 1.8, white_stucco: 1.4, clay_plaster: 2.4, linen_folds: 1.3, bed_folds: 1.3 / 2.64, Tiles107: 1.2, Tiles138: 1.2, Tiles133A: 0.9, Tiles141: 1.4,
  Tiles074: 1.2, Tiles101: 1.0, Marble012: 1.6, Marble016: 1.6, Carpet014: 0.8, Carpet016: 0.8, Carpet015: 0.8, Fabric062: 0.4, Fabric030: 0.4, Metal009: 0.5, lobby_floor: 3.6, lobby_terrazzo: 2.4, lobby_tile: 1.04,
};
// Paint, paper and cloth are never pure white: above a middle grey a colour is eased down and warmed, or daylight leaves it no shade to show. Pictures of wood, stone and tile carry their own colour
const ease = (hex) => { const c = new THREE.Color(hex), l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b, up = Math.max(0, l - 0.3), k = l ? (0.3 + up * 0.62) / l : 1; if (!up) return hex; c.r *= k * (1 + up * 0.03); c.g *= k; c.b *= k * (1 - up * 0.1); return '#' + c.getHexString(); };
// Woods and clay that a warm sun turned orange, per model, times the colour in its picture
export const TINT = { wooden_table_02: [0.58, 1, 1.5], modern_coffee_table_01: [0.82, 0.92, 1.1], round_wooden_table_01: [0.95, 1.55, 1.9], potted_plant_01: [0.77, 0.93, 1.2], dining_chair_02: [0.9, 0.95, 1], coffee_table_round_01: [1, 0.92, 0.74], SchoolChair_01: [1.2, 1.1, 0.55] };
const CLOTH = /velvet|linen|poplin|wool|terry|Fabric|Carpet/;
const MATS = {
  ceiling: { color: '#ebe7dc', rough: 0.95 }, trim: { color: '#eeebe3', rough: 0.42 }, plastic: { color: '#f3f2ee', rough: 0.35 },
  frame: { color: '#2b2f31', rough: 0.45 }, black: { color: '#17181a', rough: 0.5 }, dark: { color: '#0c0d0e', rough: 0.6 },
  steel: { color: '#b9bbbb', metal: 1, rough: 0.32 }, chrome: { color: '#e4e6e8', metal: 1, rough: 0.07 }, brass: { color: '#c49a52', metal: 1, rough: 0.28 },
  ceramic: { color: '#f5f5f2', rough: 0.08 }, tray: { color: '#ecece8', rough: 0.3 }, blackglass: { color: '#08090a', rough: 0.04 },
  glass: { color: '#dfe9e8', rough: 0.02, opacity: 0.1, transparent: true }, screen: { color: '#050607', rough: 0.09 },
  glow: { color: '#fff6e6', emissive: '#ffd9a0', ei: 3.2 }, shade: { color: '#f3ead8', rough: 0.9, emissive: '#ffcf94', ei: 0.55, side: 2 },
  oak: { tex: 'white_oak_veneer', rough: 0.8, color: '#e9d8bd' }, walnut: { tex: 'oak_veneer_01', rough: 0.7, color: '#a08468' },
  sheet: { tex: 'stretch_poplin', color: '#f4f1ea', n: 0.4 }, base: { tex: 'rough_linen', color: '#8d8a84' }, duvet: { tex: 'stretch_poplin', color: '#f2efe8', n: 0.5 },
  throw: { tex: 'poly_wool_herringbone', color: '#7f8f8a' }, legs: { color: '#2a2320', rough: 0.5 }, towel: { tex: 'terry_cloth', color: '#e9e4da' },
  curtain: { tex: 'rough_linen', color: '#d9d2c4', side: 2 }, blind: { tex: 'rough_linen', color: '#e8e4da', side: 2 }, soil: { color: '#33281f', rough: 1 },
  paper: { color: '#ece7da', rough: 0.9 }, skin: { color: '#24292c', rough: 0.4 }, coping: { color: '#3a4043', rough: 0.6 }, metalOut: { color: '#23282a', rough: 0.45 },
};

export function rng(a) { return () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---- shapes, all with uv in metres ----
export function cbox(w, h, d, b = 0.003, seg = 0.22) {
  b = Math.min(b, w / 2.2, h / 2.2, d / 2.2);
  const pos = [], nor = [], uv = [], idx = [], S = [w / 2, h / 2, d / 2], cut = b * 0.29;
  const line = (L) => { const i = L / 2 - b, n = Math.max(1, Math.round(2 * i / seg)), o = [-L / 2]; for (let k = 0; k <= n; k++) o.push(-i + 2 * i * k / n); o.push(L / 2); return o; };
  const g = [line(w), line(h), line(d)];
  for (const [a, u, v] of [[0, 2, 1], [1, 0, 2], [2, 0, 1]]) for (const s of [1, -1]) {
    const base = pos.length / 3, U = g[u], V = g[v];
    V.forEach((y, j) => U.forEach((x, i) => {
      const eu = i === 0 ? -1 : i === U.length - 1 ? 1 : 0, ev = j === 0 ? -1 : j === V.length - 1 ? 1 : 0, e = Math.abs(eu) + Math.abs(ev);
      const p = [0, 0, 0], n = [0, 0, 0];
      p[a] = s * (S[a] - cut * e); p[u] = x - eu * cut; p[v] = y - ev * cut; n[a] = s; n[u] = eu; n[v] = ev;
      const l = Math.hypot(...n); pos.push(...p); nor.push(n[0] / l, n[1] / l, n[2] / l); uv.push(x, y);
    }));
    const W = U.length, flip = (a === 2) === (s > 0);
    for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < W - 1; i++) { const q = base + j * W + i; idx.push(...(flip ? [q, q + 1, q + W + 1, q, q + W + 1, q + W] : [q, q + W + 1, q + 1, q, q + W, q + W + 1])); }
  }
  return geo(pos, nor, uv, idx);
}
function geo(pos, nor, uv, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals();
  return g;
}
export const cyl = (r, h, n = 28, r2 = r, open = false) => new THREE.CylinderGeometry(r2, r, h, n, Math.max(1, Math.round(h / 0.2)), open);
export const lathe = (pts, n = 36) => { // any profile, either way round: normals must point out of the solid or the light bake samples its inside
  const area = pts.reduce((a, [x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; return a + x * v - u * y; }, 0);
  return new THREE.LatheGeometry((area < 0 ? [...pts].reverse() : pts).map(([x, y]) => new THREE.Vector2(x, y)), n);
};
export const tube = (pts, r, n = pts.length * 8, m = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.15), n, r, m);
// rings of superellipses joined up: [width, depth, y, squareness, dx, dz]. Used for bath, basin, WC, sink.
export function loft(rings, n = 48, cap = true) {
  const pos = [], uv = [], idx = [];
  for (const [w, d, y, e = 2.4, cx = 0, cz = 0] of rings) for (let i = 0; i <= n; i++) {
    const t = i / n * 2 * Math.PI, z0 = (v) => Math.abs(v) < 1e-9 ? 0 : v, c = z0(Math.cos(t)), s = z0(Math.sin(t)); // rounding dust to the power 2/e is not small: it opened the seam
    pos.push(cx + w / 2 * Math.sign(c) * Math.abs(c) ** (2 / e), y, cz + d / 2 * Math.sign(s) * Math.abs(s) ** (2 / e)); uv.push(i / n, y);
  }
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * (n + 1) + i, b = a + n + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  if (cap) { const r = rings.at(-1), c = pos.length / 3, a = (rings.length - 1) * (n + 1); pos.push(r[4] || 0, r[2], r[5] || 0); uv.push(0, 0); for (let i = 0; i < n; i++) idx.push(a + i, c, a + i + 1); }
  const g = geo(pos, null, uv, idx), N = g.attributes.normal; // close the seam
  rings.forEach((_, r) => { const a = r * (n + 1), b = a + n, v = new THREE.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); });
  return g;
}
// pleated cloth hanging from a rail
export function pleats(w, h, r, folds = Math.round(w / 0.085), amp = 0.035) {
  const nx = folds * 8, ny = 9, pos = [], uv = [], idx = [], ph = [...Array(folds + 1)].map(() => 0.65 + r() * 0.7);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / ny, f = u * folds, a = ph[Math.floor(f)] * (1 - f % 1) + (ph[Math.floor(f) + 1] ?? 1) * (f % 1);
    pos.push((u - 0.5) * w + Math.sin(f * 12.57) * 0.006, h * (1 - v), Math.sin(f * 2 * Math.PI) * amp * a * (0.75 + 0.35 * v) + Math.sin(v * 3 + f) * 0.006 * v); uv.push(u * w * 1.9, h * (1 - v));
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  return geo(pos, null, uv, idx);
}

export class Kit {
  constructor(id, assets, floor) {
    this.id = id; this.flat = FLATS[id.replace(/-b$/, '')]; this.second = id.endsWith('-b'); this.assets = assets; this.dry = !assets;
    this.style = FURNISH[id].style; this.mats = { ...MATS, ...this.style.mats };
    for (const [n, d] of Object.entries(this.mats)) if (n !== 'ceiling' && !d.metal && !d.emissive && !d.transparent && (!d.tex || CLOTH.test(d.tex))) this.mats[n] = { ...d, color: ease(d.color || '#ffffff') };
    for (const [n, fold] of Object.entries({ duvet: 0.9, sheet: 0.9, pillow2: 0.9, throw: 0.5, cushA: 0.6, cushB: 0.6, cushC: 0.6, sofa: 0.35 })) if (this.mats[n]) this.mats[n] = { ...this.mats[n], fold }; // slept in, not ironed
    // nothing is left perfectly smooth: `nr` is a relief and roughness map without its colour, k how much finer it repeats
    for (const [n, d] of Object.entries(this.mats)) if (!d.tex && !d.nr && !d.draw && !d.emissive && !d.transparent) {
      if (d.metal) { if (d.rough > 0.2) this.mats[n] = { ...d, nr: 'Metal009', n: 0.5, k: 1 }; } else if (d.rough >= 0.93) this.mats[n] = { ...d, tex: 'clay_plaster', n: n === 'ceiling' ? 0.25 : 0.4, rough: 1 }; // painted plaster: the marks of the trowel, a slow drift in tone
      else if (d.rough >= 0.4 && d.rough < 0.7) this.mats[n] = { ...d, nr: 'white_stucco', n: 0.12, k: 4 }; // sprayed lacquer
    }
    this.hung = 0; this.wear(floor);
    this.models = new Set(); this.tex = new Set(); this.nr = new Set(); this.m = new THREE.Matrix4(); this.room = null;
    this.vx = new Map(); this.lm = []; this.solo = []; this.solids = []; this.lamps = []; this.mirrors = []; this.box = null; this.rnd = rng(7 + id.replace(/-b$/, '').length * 13);
  }
  wear(floor) { const d = dress(this.id, floor); Object.assign(this.mats, d); return Object.keys(d); } // pictures and bed linen of this floor. Gives the names of what changed
  mat(n) { const d = this.mats[n]; if (!d) throw new Error('no material ' + n); if (d.tex) this.tex.add(d.tex); if (d.nr) this.nr.add(d.nr); return n; }
  // run fn in a local frame. Anything it builds becomes one obstacle unless solid is false.
  at(x, y, z, ry, fn, solid = true) {
    const old = this.m, box = this.box; this.m = old.clone().multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));
    if (!box) this.box = new THREE.Box3();
    fn();
    if (!box) { const b = this.box; if (solid && !b.isEmpty() && b.min.y < 1.3 && b.max.y > 0.12) this.solids.push([b.min.x, b.min.z, b.max.x, b.max.z]); }
    this.m = old; this.box = box;
  }
  // frame on a wall: origin on the wall at c, +z into the room
  on(roomId, side, c, fn, solid = true, off = 0) {
    this.room = roomId; const r = this.flat.rooms.find((q) => q.id === roomId);
    const [x, z, ry] = { n: [c, r.z0 + off, 0], s: [c, r.z1 - off, Math.PI], w: [r.x0 + off, c, P2], e: [r.x1 - off, c, -P2] }[side];
    this.at(x, 0, z, ry, fn, solid);
  }
  in(roomId, x, z, ry, fn, solid = true) { this.room = roomId; this.at(x, 0, z, ry, fn, solid); }
  add(g, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    this.mat(mat);
    const M = this.m.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
    g.applyMatrix4(M); g.computeBoundingBox(); this.box?.union(g.boundingBox);
    const k = this.room + '|' + mat; if (!this.vx.has(k)) this.vx.set(k, []); this.vx.get(k).push(g); return g;
  }
  b(w, h, d, mat, x = 0, y = 0, z = 0, bev, seg) { return this.add(cbox(w, h, d, bev, seg), mat, x, y + h / 2, z); } // box standing on y
  // flat panel w by h facing +z, lower left corner at the origin of matrix M, with rectangular holes [x0,y0,x1,y1]
  plane(w, h, mat, M, holes = [], density = 1) {
    this.mat(mat); const s = new THREE.Shape([[0, 0], [w, 0], [w, h], [0, h]].map((p) => new THREE.Vector2(...p)));
    for (const [a, b, c, d] of holes) s.holes.push(new THREE.Path([[a, b], [a, d], [c, d], [c, b]].map((p) => new THREE.Vector2(...p))));
    const g = new THREE.ShapeGeometry(s); g.applyMatrix4(M); this.lm.push({ g, mat, room: this.room, w, h, density });
  }
  place(id, x = 0, y = 0, z = 0, ry = 0, o = {}) {
    this.models.add(id); if (this.dry) { Object.values(o.mats || {}).forEach((n) => this.mat(n)); return; }
    const src = this.assets.models[id], s = o.s || 1, S = Array.isArray(s) ? s : [s, s, s], list = [];
    src.updateMatrixWorld(true); const bb = new THREE.Box3();
    src.traverse((q) => { if (q.isMesh && (!o.only || o.only.test(q.name + ' ' + (q.parent?.name || '')))) { list.push(q); q.geometry.boundingBox || q.geometry.computeBoundingBox(); bb.union(q.geometry.boundingBox.clone().applyMatrix4(q.matrixWorld)); } });
    if (!list.length) throw new Error('nothing to place from ' + id);
    const L = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx || 0, ry, o.rz || 0, 'YXZ')).setPosition(x, y, z).multiply(new THREE.Matrix4().makeScale(...S));
    const c = bb.getCenter(new THREE.Vector3()); // centred on its footprint, standing on y; `back` puts its rear at z
    if (!o.raw) L.multiply(new THREE.Matrix4().makeTranslation(-c.x, -bb.min.y, o.back ? -bb.min.z : -c.z));
    if (!o.raw && (o.rx || o.rz)) { // tilted: what is lowest now stands on y, and with `back` what is rearmost now is at z
      const t = new THREE.Box3(), v = new THREE.Vector3(); for (const q of list) { const P = q.geometry.attributes.position, M = L.clone().multiply(q.matrixWorld); for (let i = 0; i < P.count; i++) t.expandByPoint(v.fromBufferAttribute(P, i).applyMatrix4(M)); }
      L.premultiply(new THREE.Matrix4().makeTranslation(0, y - t.min.y, o.back ? z - t.min.z : 0));
    }
    const W = this.m.clone().multiply(L);
    for (const q of list) {
      const g = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'uv']) if (q.geometry.attributes[n]) g.setAttribute(n, q.geometry.attributes[n]);
      g.setIndex(q.geometry.index); const M = W.clone().multiply(q.matrixWorld);
      this.box?.union(q.geometry.boundingBox.clone().applyMatrix4(M));
      const swap = o.mats?.[q.material.name] ?? o.mats?.['*'], uv = o.cut?.[q.material.name]; if (swap) this.mat(swap);
      if (uv) { const a = q.geometry.attributes.uv, b = new Float32Array(2 * a.count); for (let i = 0; i < a.count; i++) b.set(uv(a.getX(i), a.getY(i)), 2 * i); g.setAttribute('uv', new THREE.BufferAttribute(b, 2)); } // its place on a cloth that dresses several parts
      this.solo.push({ g, M, room: this.room, mat: swap || null, src: q.material, tint: o.tint });
    }
  }
  lamp(x, y, z, power = 1, color = '#ffd2a1', r = 0.05, down) { const p = new THREE.Vector3(x, y, z).applyMatrix4(this.m); this.lamps.push({ p: p.toArray(), power, color, r, ...(down && { down }) }); }

  // ---- the shell ----
  shell() {
    const f = this.flat, st = this.style, H = f.high ?? HEIGHT;
    const T = (x, y, z, ry = 0, rx = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z);
    for (const r of f.rooms) {
      this.room = r.id; const w = r.x1 - r.x0, d = r.z1 - r.z0, look = { ...st.rooms['*'], ...st.rooms[r.id] };
      this.plane(w, d, look.floor, T(r.x0, 0, r.z1, 0, -P2));
      if (r.out) continue;
      this.plane(w, d, 'ceiling', T(r.x0, H, r.z0, 0, P2));
      for (const s of 'nswe') {
        const x = s === 'n' || s === 's', len = x ? w : d, M = { n: T(r.x0, 0, r.z0), s: T(r.x1, 0, r.z1, Math.PI), w: T(r.x0, 0, r.z1, P2), e: T(r.x1, 0, r.z0, -P2) }[s];
        const u = (c) => ({ n: c - r.x0, s: r.x1 - c, w: r.z1 - c, e: c - r.z0 }[s]), ops = holesOn(f, r, s);
        const holes = ops.map((o) => [Math.max(0.0005, u(o.c) - o.w / 2), Math.max(o.sill, 0.0005), Math.min(len - 0.0005, u(o.c) + o.w / 2), o.h]);
        const mat = look.walls?.[s] || look.wall, half = look.half?.[s];
        if (half) { // tiles to half height, paint above
          this.plane(len, half.h, half.mat, M, holes.filter((q) => q[1] < half.h).map((q) => [q[0], q[1], q[2], Math.min(q[3], half.h - 0.0005)]));
          this.plane(len, H - half.h, mat, M.clone().multiply(T(0, half.h, 0)), holes.filter((q) => q[3] > half.h).map((q) => [q[0], Math.max(q[1] - half.h, 0.0005), q[2], q[3] - half.h]));
        } else if (!ops.some((o) => o.glaze && o.w > len - 0.01)) this.plane(len, H, mat, M, holes);
        if (/tile/i.test(half?.mat || mat)) continue; // skirting between the openings, not on tiles
        const trim = ops.some((o) => o.open || o.glaze) ? 0 : 0.062, cuts = holes.filter((q) => q[1] < 0.05).sort((a, b) => a[0] - b[0]); let a = 0; this.m = M;
        for (const q of [...cuts, [len, 0, len]]) {
          const e = q[0] - (q[0] < len ? trim : 0);
          if (e - a > 0.03) { this.b(e - a, 0.115, 0.016, 'trim', (a + e) / 2, 0, 0.008, 0.004, 0.3); this.b(e - a, 0.012, 0.01, 'trim', (a + e) / 2, 0.115, 0.005, 0.003, 0.3); }
          a = q[2] + trim;
        }
        this.m = new THREE.Matrix4();
      }
    }
    f.openings.forEach((o) => this.opening(o));
    this.outside();
  }
  // origin on the floor, on the low-coordinate face of the wall; x along the wall, z through it
  opening(o) {
    const f = this.flat, t = o.at[1] - o.at[0], z = o.axis === 'z';
    const side = (i) => f.rooms.find((r) => [...'nswe'].some((s) => holesOn(f, r, s).includes(o) && Math.abs({ n: r.z0, s: r.z1, w: r.x0, e: r.x1 }[s] - o.at[i]) < 1e-6));
    const lo = side(0), hi = side(1), inner = hi || lo; this.room = inner.id;
    const base = z ? new THREE.Matrix4().makeTranslation(o.c, 0, o.at[0]) : new THREE.Matrix4().makeRotationY(P2).setPosition(o.at[0], 0, o.c); // x axis: local x is -z, local z is +x
    const flip = z ? 1 : -1, w = o.w, h = o.h; this.m = base;
    const under = (B) => (x, y, q, ry = 0, rx = 0) => B.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, q)), T = under(base);
    const look = { ...this.style.rooms['*'], ...this.style.rooms[(lo && !lo.wet && !lo.out ? lo : inner).id] };
    if (!o.slide) this.plane(w, t, look.floor, T(-w / 2, 0, t, 0, -P2));
    if (o.open) {
      this.plane(t, h, look.wall, T(-w / 2, 0, t, P2)); this.plane(t, h, look.wall, T(w / 2, 0, 0, -P2)); this.plane(w, t, look.wall, T(-w / 2, h, 0, 0, P2));
    } else if (o.glaze || o.slide) { // the room is at local z = t; glazing in the far wall is turned round to match
      const R = hi ? base : base.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 0, t)), q = under(R), s = o.sill, hh = h - s; this.m = R;
      this.plane(t, hh, look.wall, q(-w / 2, s, t, P2)); this.plane(t, hh, look.wall, q(w / 2, s, 0, -P2)); this.plane(w, t, 'ceiling', q(-w / 2, h, 0, 0, P2));
      if (o.slide) { this.plane(w, t, look.floor, q(-w / 2, 0, t, 0, -P2)); this.slider(w, h, o); } else this.glazing(w, h, t, z && o.at[0] < 0 ? f.openings.find((q) => q.glaze && q.axis === 'z').c - o.c : 0);
    } else {
      const M = 'trim', arch = (zz, ry) => {
        const g = this.m; this.m = g.clone().multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(0, 0, zz));
        for (const s of [-1, 1]) { this.b(0.062, h + 0.05, 0.022, M, s * (w / 2 + 0.019), 0, 0.005, 0.005, 0.3); this.b(0.02, h + 0.03, 0.008, M, s * (w / 2 + 0.03), 0, 0.017, 0.003, 0.4); } // each piece is sunk a little into the one behind: its rounded back edge would leave a dark hairline that breaks into dashes
        this.b(w + 0.1, 0.062, 0.0215, M, 0, h - 0.012, 0.005, 0.005, 0.3); this.b(w + 0.08, 0.02, 0.0075, M, 0, h + 0.02, 0.017, 0.003, 0.4); this.m = g;
      };
      for (const s of [-1, 1]) this.b(0.024, h, t + 0.012, M, s * (w / 2 - 0.012), 0, t / 2, 0.002, 0.3); this.b(w - 0.048, 0.024, t + 0.012, M, 0, h - 0.024, t / 2, 0.002, 0.3);
      if (hi) { this.room = hi.id; arch(t, 0); } if (lo) { this.room = lo.id; arch(0, Math.PI); }
      const lw = w - 0.054, lh = h - 0.032;
      if (o.entry) { this.m = base.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 0, 0.05)); this.leaf(lw, lh, 'flush', true); this.m = new THREE.Matrix4(); return; }
      this.room = (o.into > 0 ? hi : lo).id; // stop beads, then the leaf on its hinge
      const dir = (o.hinge === 'lo' ? 1 : -1) * flip, A = THREE.MathUtils.degToRad(o.angle) * -dir * o.into;
      for (const s of [-1, 1]) this.b(0.012, h - 0.024, 0.03, M, s * (w / 2 - 0.03), 0, t / 2 - o.into * 0.01, 0.002, 0.4);
      this.m = base.clone().multiply(new THREE.Matrix4().makeRotationY(A).setPosition(-dir * (w / 2 - 0.026), 0, o.into > 0 ? t : 0)).multiply(new THREE.Matrix4().makeTranslation(dir * lw / 2, 0.006, -o.into * 0.02));
      this.box = new THREE.Box3(); this.leaf(lw, lh, this.style.door, false, dir);
      const b = this.box; this.solids.push([b.min.x, b.min.z, b.max.x, b.max.z]); this.box = null;
    }
    this.m = new THREE.Matrix4();
  }
  leaf(w, h, style, entry, handleSide = 1) {
    const M = entry ? 'entry' : 'leaf', t = 0.04, hw = this.style.handle, hx = handleSide * (w / 2 - 0.06);
    if (style === 'panel') {
      const s = 0.105, inner = w - 2 * s, pw = (inner - 0.09) / 2;
      for (const k of [-1, 1]) this.b(s, h, t, M, k * (w - s) / 2, 0, 0, 0.003, 0.25);
      for (const [y, q] of [[0, 0.2], [0.86, 0.13], [h - 0.12, 0.12]]) this.b(inner, q, t - 0.001, M, 0, y, 0, 0.003, 0.25);
      for (const [a, b] of [[0.2, 0.86], [0.99, h - 0.12]]) { this.b(0.09, b - a, t - 0.002, M, 0, a, 0, 0.003, 0.25); for (const k of [-1, 1]) this.b(pw, b - a, 0.014, M, k * (pw / 2 + 0.045), a, 0, 0.001, 0.12); } // panels stop at their frame, so no corner is buried in the dark
      for (const k of [-1, 1]) for (const [a, b] of [[0.2, 0.86], [0.99, h - 0.12]]) this.b(pw - 0.07, b - a - 0.07, 0.026, M, k * (pw / 2 + 0.045), a + 0.035, 0, 0.006, 0.25);
    } else this.b(w, h, t, M, 0, 0, 0, 0.002, 0.22);
    if (style === 'groove') for (const y of [0.4, 0.8, 1.2, 1.6]) this.b(w - 0.004, 0.004, t + 0.0006, 'dark', 0, y, 0, 0.0004, 0.4);
    for (const q of [-1, 1]) {
      const g = this.m; this.m = g.clone().multiply(new THREE.Matrix4().makeRotationY(q < 0 ? Math.PI : 0).setPosition(hx, 1.0, q * t / 2)); const d = -handleSide * q;
      this.add(cyl(0.026, 0.008), hw, 0, 0, 0.004, P2); this.add(tube([[0, 0, 0.004], [0, 0, 0.05], [d * 0.02, 0, 0.056], [d * 0.115, 0, 0.056]], 0.0085, 20), hw);
      this.add(cyl(0.022, 0.006), hw, 0, -0.09, 0.003, P2); if (entry) { this.add(cyl(0.012, 0.01, 16), hw, -hx * q, 0.52, 0.005, P2); }
      this.m = g;
    }
    if (!entry) for (const y of [0.22, 1.0, 1.72]) this.add(cyl(0.007, 0.09, 12), hw, -handleSide * w / 2, y, 0.02);
  }
  glazing(w, h, t, mid) { // curtain wall in the tower's own 1.5 m panels, counted from the middle of the main room (mid), so the joints meet those you flew up to: slim dark mullions, a guard rail, a heater grille in the floor along the glass
    const F = 'frame', z = 0.12, xs = [-w / 2 + 0.022, ...Array.from({ length: 16 }, (_, i) => mid + (i - 7.5) * 1.5).filter((x) => Math.abs(x) < w / 2 - 0.2), w / 2 - 0.022];
    for (const x of xs) { this.b(0.044, h, 0.13, F, x, 0, z, 0.003, 0.25); this.b(0.02, h, 0.07, F, x, 0, 0.02, 0.002, 0.5); this.b(0.012, 0.03, 0.05, F, x, 1.052, z + 0.088, 0.002); }
    for (let i = 1; i < xs.length; i++) { const x = (xs[i - 1] + xs[i]) / 2, q = xs[i] - xs[i - 1]; for (const [y, s] of [[0, 0.06], [h - 0.06, 0.06]]) this.b(q - 0.044, s, 0.128, F, x, y, z, 0.003, 0.25); this.glass(x - q / 2 + 0.02, 0.055, q - 0.04, h - 0.11, z); }
    this.b(w - 0.01, 0.034, 0.012, F, 0, 1.05, z + 0.118, 0.003, 0.25);
    this.b(w - 0.12, 0.002, 0.15, 'dark', 0, 0.0005, t + 0.12, 0.0005, 0.25); for (let i = 0; i < 9; i++) this.b(w - 0.12, 0.0045, 0.008, F, 0, 0.0015, t + 0.052 + i * 0.017, 0.0008, 0.4);
  }
  slider(w, h, o) { // two tall panes, one parked behind the other on the low-z side
    const F = 'frame', bar = (a, b, c, d, z, dep = 0.05) => this.b(a, b, dep, F, c, d, z, 0.003, 0.3), pw = w / 2, hx = -0.11;
    for (const s of [-1, 1]) bar(0.05, h, s * (w / 2 - 0.025), 0, 0.1, 0.14); bar(w - 0.1, 0.05, 0, h - 0.05, 0.1, 0.14); this.b(w, 0.014, 0.14, F, 0, 0, 0.1, 0.002, 0.3);
    for (const [c, z] of [[w / 4 - 0.02, 0.07], [w / 4 - 0.14, 0.13]]) { for (const s of [-1, 1]) bar(0.06, h - 0.064, c + s * (pw / 2 - 0.03), 0.014, z); for (const y of [0.014, h - 0.11]) bar(pw - 0.12, 0.06, c, y, z); this.glass(c - pw / 2 + 0.06, 0.07, pw - 0.12, h - 0.19, z); }
    this.add(tube([[hx, 0.85, 0.155], [hx, 0.85, 0.2], [hx, 1.2, 0.2], [hx, 1.2, 0.155]], 0.009, 24), F);
    this.solids.push([-0.28, o.c - w / 2, 0, o.c + 0.16]);
  }
  glass(x, y, w, h, z) { this.add(new THREE.PlaneGeometry(w, h), 'glass', x + w / 2, y + h / 2, z); }
  // outer skin: blocks stray sun and shows as dark metal from the terrace
  outside() {
    const f = this.flat, H = f.high ?? HEIGHT, o = 0.3, c = f.openings; this.room = 'out';
    const T = (x, z, ry) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, -0.4, z);
    const skin = (len, M, ops, u) => this.plane(len, H + 1.05, 'skin', M, ops.map((q) => [u(q) - q.w / 2, q.sill + 0.4, u(q) + q.w / 2, q.h + 0.4]), 0.3);
    skin(f.w + 2 * o, T(f.w + o, -o, Math.PI), c.filter((q) => q.axis === 'z' && q.at[0] < 0), (q) => f.w + o - q.c);
    skin(f.d + 2 * o, T(-o, -o, -P2), c.filter((q) => q.axis === 'x' && q.at[0] < 0), (q) => q.c + o);
    skin(f.d + 2 * o, T(f.w + o, f.d + o, P2), c.filter((q) => q.axis === 'x' && q.at[0] === f.w), (q) => f.d + o - q.c);
    skin(f.w + 2 * o, T(-o, f.d + o, 0), []);
    this.b(f.w + 2 * o + 0.04, 0.3, f.d + 2 * o + 0.04, 'coping', f.w / 2, H + 0.03, f.d / 2, 0.01, 2);
  }

  build() { if (!this.flat.high) this.shell(); /* the lobby is no box: it makes its own */ FURNISH[this.id].build(this); if (!this.dry) this.pack(); return this; }
  // shelf-pack every lm panel into one square atlas, writing uv1. `o`: where the picture starts on a panel whose slabs go on from the one beside it
  pack(N = 2048, pad = 3) {
    const list = [...this.lm].sort((a, b) => b.h * b.density - a.h * a.density); let lo = 20, hi = 260;
    const fit = (s, write) => {
      let x = 0, y = 0, row = 0;
      for (const p of list) {
        const k = s * p.density, w = Math.ceil(p.w * k) + 2 * pad, h = Math.ceil(p.h * k) + 2 * pad; if (w > N) return false;
        if (x + w > N) { x = 0; y += row; row = 0; } if (y + h > N) return false;
        if (write) p.at = [x + pad, y + pad, k]; x += w; row = Math.max(row, h);
      } return true;
    };
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (fit(m)) lo = m; else hi = m; } fit(lo, true); this.density = lo;
    for (const p of this.lm) { const u = p.g.attributes.uv, a = new Float32Array(u.count * 2); for (let i = 0; i < u.count; i++) { a[2 * i] = (p.at[0] + (u.getX(i) - (p.o?.[0] || 0)) * p.at[2]) / N; a[2 * i + 1] = (p.at[1] + (u.getY(i) - (p.o?.[1] || 0)) * p.at[2]) / N; } p.g.setAttribute('uv1', new THREE.BufferAttribute(a, 2)); }
  }
  // the ordered list of everything to draw: {kind, room, mat|src, g, M}
  parts() {
    const out = [], by = new Map();
    for (const p of this.lm) { const k = p.room + '|' + p.mat; if (!by.has(k)) by.set(k, []); by.get(k).push(p.g); }
    for (const [k, gs] of by) { const [room, mat] = k.split('|'); out.push({ kind: 'lm', room, mat, g: mergeGeometries(gs) }); }
    for (const [k, gs] of this.vx) { const [room, mat] = k.split('|'), g = mergeGeometries(gs); if (!g) throw new Error('merge ' + k); out.push({ kind: 'vx', room, mat, g }); }
    for (const s of this.solo) out.push({ kind: 'vx', ...s });
    return out;
  }
}
