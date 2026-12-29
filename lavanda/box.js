// What the vessels wear and really fell: satin and tissue from tools/cloth, a small file each. A grid is rows by columns of points, with its shade in front and behind
import * as THREE from './vendor/three.module.min.js';
const had = new Map(), coming = new Map();
export const made = name => had.get(name);
export function keep(name, buf) { // u32 length of the JSON, the JSON, the points in 16 bits each way, the shade in 8
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), all = head.grids.reduce((s, [r, c]) => s + r * c, 0), q = new Uint16Array(buf, 4 + n, all * 3), dark = new Uint8Array(buf, 4 + n + Math.ceil(all * 6 / 4) * 4, all * 2), pos = Float32Array.from(q, (x, i) => head.lo[i % 3] + x / 65535 * (head.hi[i % 3] - head.lo[i % 3])); let at = 0;
  had.set(name, { ...head, grids: head.grids.map(([rows, cols]) => { const m = rows * cols, g = { rows, cols, pos: pos.subarray(at * 3, (at + m) * 3), dark: dark.subarray(at * 2, (at + m) * 2) }; at += m; return g; }) });
}
const bring = async f => { try { const r = await fetch(`img/box/${f}.bin`); if (!r.ok) throw Error(`img/box/${f}.bin: ${r.status}`); keep(f, await r.arrayBuffer()); } finally { coming.delete(f); } };
// each is fetched when what it belongs to is about to be shown, and once
export const load = names => Promise.all(names.filter(f => !had.has(f)).map(f => { if (!coming.has(f)) coming.set(f, bring(f)); return coming.get(f); }));
// one length of satin. The triangles lie in order, so it can be drawn to any length (userData.ring), laid round the vessel
export function satin({ rows, cols, pos, dark }, long, half) {
  const g = new THREE.BufferGeometry(), uv = [], col = [], idx = [], line = []; for (let i = 0; i < rows; i++) { const m = (i * cols + (cols >> 1)) * 3; line.push(new THREE.Vector3(pos[m], pos[m + 1], pos[m + 2])); for (let k = 0; k < cols; k++) { uv.push(k / (cols - 1), i / (rows - 1) * long / .5); const q = (i * cols + k) * 2; col.push(dark[q] / 255, dark[q + 1] / 255, 1); if (i < rows - 1 && k < cols - 1) { const a = i * cols + k, b = a + cols; idx.push(a, a + 1, b + 1, a, b + 1, b); } } }
  g.setAttribute('position', new THREE.BufferAttribute(pos.slice(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); g.computeTangents(); g.userData = { ring: (cols - 1) * 6, line, half: line.map(() => half) }; return g;
}
// its shade: what the folds hide from the room, on the side that is seen
export const shaded = m => { m.vertexColors = true; m.customProgramCacheKey = () => 'shaded satin'; m.onBeforeCompile = o => { o.fragmentShader = o.fragmentShader.replace('#include <color_fragment>', 'float open = gl_FrontFacing ? vColor.r : vColor.g; diffuseColor.rgb *= mix(vec3(.30, .20, .22), vec3(1.), open);').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= .35 + .65 * open; reflectedLight.indirectSpecular *= open * open; reflectedLight.directSpecular *= .3 + .7 * open;\n#include <aomap_fragment>'); }; return m; };

// ---- the tag. t: tagAt() in nest.js. A round card with a hole right through it
export function card(r) {
  const s = new THREE.Shape().absarc(0, 0, r, 0, 2 * Math.PI); s.holes.push(new THREE.Path().absarc(0, r * HOLE, .017, 0, 2 * Math.PI, true)); const g = new THREE.ExtrudeGeometry(s, { depth: .007, bevelEnabled: false, curveSegments: 40 }).translate(0, 0, -.0035), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, .5 + p.getX(i) / 2 / r * (n.getZ(i) < -.5 ? -1 : 1), .5 + p.getY(i) / 2 / r); return g.setIndex([...Array(p.count).keys()]); // sill() in paper.js counts on an index
}
export const HOLE = .69; // how far over the middle the hole is, as the picture of the tag has it
const turnOf = (x, z, a) => Math.atan2(Math.sin(Math.atan2(x, z) - a), Math.cos(Math.atan2(x, z) - a));
// the ribbon stands off a little where the cord goes behind it
export function loosen(grid, t) { const pos = grid.pos.slice(); for (let i = 0; i < pos.length; i += 3) { const r = Math.hypot(pos[i], pos[i + 2]), k = 1 + .021 / r * Math.exp(-((turnOf(pos[i], pos[i + 2], t.way) * r / .075) ** 2)); pos[i] *= k; pos[i + 2] *= k; } return { ...grid, pos }; }
export function cord(t, { rows, cols, pos }) {
  const V = (...p) => new THREE.Vector3(...p), out = V(Math.sin(t.way), 0, Math.cos(t.way)), H = t.foot.clone().addScaledVector(t.up, t.r * (1 + HOLE)), top = t.foot.clone().addScaledVector(t.up, t.r * 2), off = (p, o, y = 0) => p.clone().addScaledVector(out, o).add(V(0, y, 0)), by = (p, n, u) => p.clone().addScaledVector(t.n, n).addScaledVector(t.up, u);
  const on = k => { for (let i = 0; i < rows - 1; i++) { const a = (i * cols + k) * 3, b = a + cols * 3, p = turnOf(pos[a], pos[a + 2], t.way), q = turnOf(pos[b], pos[b + 2], t.way); if (p <= 0 && q > 0 && q - p < 1) return V(pos[a], pos[a + 1], pos[a + 2]).lerp(V(pos[b], pos[b + 1], pos[b + 2]), -p / (q - p)); } }; // the ribbon right over the tag
  const K = [...Array(cols)].map((_, k) => t.knot ? null : on(k)), round = t.knot ? [V(...t.knot).add(V(.008, 0, .01)), V(...t.knot).add(V(-.008, .02, -.01))] : [off(K[0], .011, -.014), ...K.map(p => off(p, .010)), off(K[cols - 1], 0, .011), ...K.toReversed().map(p => off(p, -.012)), off(K[0], -.0095, -.014)];
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([H, by(H, .012, .02), by(top, .012, -.004), ...round, by(top, -.0105, 0), by(H, -.0105, .02)], true, 'centripetal'), 220, .0055, 7, true);
}
