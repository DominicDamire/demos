// The crate at the end of the film: a black steel carrier for twelve cans, with the grip of the can cut into its sides and turned into its handles, and the weight of the cans in it. The weight is from our own earlier drink page. Loaded after the first picture.
import * as T from './vendor/three.module.min.js';
import { WORD, Sway } from './data.mjs';
import { HALF, tooth, GRIP } from './shapes.js';
import { mark } from './label.js';
const { PI, sin, cos, min, max, abs, exp } = Math, clamp = (v, a, b) => min(b, max(a, v));
export const PITCH = 2.14, WIDE = 4 * PITCH + 0.06, DEEP = 3 * PITCH + 0.06, THICK = 0.13, FLOOR = 0.12, LOW = 2.62, HIGH = 4.1; // LOW: the long sides, HIGH: the ends with the handles
export const LONG = WIDE + 2 * THICK, SLOTS = Array.from({ length: 12 }, (_, i) => [(i % 4 - 1.5) * PITCH, FLOOR + HALF, (Math.floor(i / 4) - 1) * PITCH]); // where the middle of each can stands
const PX = 190, PRINT = [Math.ceil(LONG * PX), Math.ceil((LOW + HIGH) * PX) + 8], CUTS = [-1, 1].flatMap(s => [[2.28, 0.92], [2.28, 1.72], [2.8, 1.32], [3.32, 0.92], [3.32, 1.72], [3.84, 1.32]].map(([x, y]) => [x * s, y]));

// ---- shape. run: where a point lies on its own plate, and whether it is a face (+) or a cut edge (-)
export function rack() {
  const out = { position: [], normal: [], uv: [], run: [] }, v = new T.Vector3, n = new T.Vector3; let seed = 1;
  const put = (g, place, uv, face) => { const p = g.attributes.position, m = g.attributes.normal, ix = g.index; seed += 7.3; for (let j = 0, c = ix ? ix.count : p.count; j < c; j++) { const i = ix ? ix.getX(j) : j; v.fromBufferAttribute(p, i); n.fromBufferAttribute(m, i); out.uv.push(...uv(v, n)); out.run.push(v.x, v.y, v.z, face(n) ? seed : -seed); v.applyMatrix4(place); n.transformDirection(place); out.position.push(v.x, v.y, v.z); out.normal.push(n.x, n.y, n.z); } g.dispose(); };
  const add = (shape, thick, place, print, bevel = 0.022) => put(new T.ExtrudeGeometry(shape, { depth: thick - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, bevel), place, (v, n) => n.z > 0.95 && print ? [v.x * PX / PRINT[0] + 0.5, (print === 1 ? HIGH * PX + 8 + v.y * PX : v.y * PX) / PRINT[1]] : [-1, -1], n => abs(n.z) > 0.95);
  const at = (x, y, z, turn = 0, tip = 0) => new T.Matrix4().makeRotationFromEuler(new T.Euler(tip, turn, 0, 'YXZ')).setPosition(x, y, z);
  const poly = pts => { const s = new T.Shape; pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; }, hole = pts => { const s = new T.Path; pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; }, rect = (w, h, c = 0.02) => poly([[-w / 2, 0], [w / 2, 0], [w / 2, h - c], [w / 2 - c, h], [-w / 2 + c, h], [-w / 2, h - c]]);
  add(rect(WIDE, DEEP), FLOOR, at(0, 0, DEEP / 2, 0, -PI / 2));
  const bolt = (x, y, z, turn) => put(new T.CylinderGeometry(0.075, 0.085, 0.07, 6).rotateX(PI / 2), at(x, y, z, turn), () => [-1, -1], () => false);
  for (const s of [1, -1]) { const turn = s > 0 ? 0 : PI, side = rect(LONG, LOW); for (const [x, y] of CUTS) side.holes.push(hole([[x, y - 0.33], [x + 0.235, y], [x, y + 0.33], [x - 0.235, y]]));
    add(side, THICK, at(0, 0, s * DEEP / 2, turn), 1); add(rect(LONG + 0.02, 0.15), 0.27, at(0, LOW - 0.06, s * (DEEP / 2 - 0.07), turn), 0, 0.045); // the rim is folded over
    for (const e of [1, -1]) { add(rect(0.42, LOW - 0.1), 0.05, at(e * (LONG / 2 - 0.21), 0, s * (DEEP / 2 + THICK), turn)); for (const y of [0.34, 1.3, 2.2]) bolt(e * (LONG / 2 - 0.21), y, s * (DEEP / 2 + THICK + 0.07), turn); } }
  const w = DEEP / 2 - 0.005, y = HIGH - 0.8, end = poly([[-w, 0], [w, 0], [w, LOW + 0.35], [w - 0.95, HIGH], [-w + 0.95, HIGH], [-w, LOW + 0.35]]); end.holes.push(hole([[-1.35, y - 0.4], [1.35, y - 0.4], [1.62, y], [1.35, y + 0.4], [-1.35, y + 0.4], [-1.62, y]]));
  for (const s of [1, -1]) { add(end, THICK, at(s * WIDE / 2, 0, 0, s * PI / 2), 2); const x = s * (WIDE / 2 + THICK / 2);
    const bar = new T.CylinderGeometry(0.19, 0.19, 2.6, 52, 46, true), p = bar.attributes.position, u = bar.attributes.uv; for (let i = 0; i < p.count; i++) { const h = p.getY(i), k = 1 - 0.13 * (1 - tooth(u.getX(i) * 13 / GRIP.teeth, GRIP.low + (h + 1.3) / 2.6 * 23 * GRIP.tall / 2)) * min(1, (1.3 - abs(h)) / 0.12); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } bar.computeVertexNormals();
    put(bar.rotateX(PI / 2), at(x, y, 0), () => [-2, -2], () => true); for (const e of [1, -1]) put(new T.CylinderGeometry(0.24, 0.24, 0.42, 28).rotateX(PI / 2), at(x, y, e * 1.44), () => [-1, -1], () => false);
    for (const z of [-2.75, 2.75]) for (const h of [0.34, 1.3, 2.2]) bolt(s * (WIDE / 2 + THICK + 0.02), h, z, s * PI / 2); }
  for (let i = 1; i < 4; i++) add(rect(DEEP - 0.01, 2), 0.05, at((i - 2) * PITCH - 0.025, FLOOR, 0, PI / 2), 0, 0.012);
  for (let i = 1; i < 3; i++) add(rect(WIDE - 0.01, 1.96), 0.05, at(0, FLOOR, (i - 1.5) * PITCH - 0.025), 0, 0.012);
  const g = new T.BufferGeometry; for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2], ['run', 4]]) g.setAttribute(k, new T.Float32BufferAttribute(out[k], size)); return g;
}
function print() { // sprayed through a stencil: red is the flavour's ink, green the white ink, blue where the paint is gone. The long side above, the end below
  const c = document.createElement('canvas'); c.width = PRINT[0]; c.height = PRINT[1]; const g = c.getContext('2d'); let s = 41; const any = () => (s = s * 48271 % 2147483647) / 2147483647; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  const word = (x, y, h) => { const k = h * PX / WORD.high; g.save(); g.translate(x - WORD.wide * k / 2, y); g.scale(k, k); g.fillStyle = '#f00'; WORD.letters.forEach((d, i) => { g.save(); g.translate(i * WORD.step, 0); g.fill(new Path2D(d), 'evenodd'); g.fillStyle = '#000'; if (i < 4) g.fillRect(43, -4, 9, 250); g.fillStyle = '#f00'; g.restore(); }); g.restore(); };
  const say = (t, x, y, size, col) => { g.font = `900 ${size * PX}px Shoulders`; g.textAlign = 'center'; g.fillStyle = col; g.fillText(t, x, y); }, mid = PRINT[0] / 2;
  word(mid, (LOW - 2.13) * PX, 1.2); say('12 × 500 ML', mid, (LOW - 0.45) * PX, 0.42, '#0f0'); say('CONCEPT BY 101 SOLUTIONS. NOT FOR SALE.', mid, (LOW - 0.2) * PX, 0.165, '#0f0');
  const top = LOW * PX + 8; mark(g, mid, top + (HIGH - 1.52) * PX, 1.9); say('12 × 500 ML', mid, top + (HIGH - 0.42) * PX, 0.36, '#0f0');
  g.globalCompositeOperation = 'lighter'; for (const [y0, w, h] of [[0, LONG * PX, LOW * PX], [top, DEEP * PX, HIGH * PX]]) { const x0 = mid - w / 2; g.strokeStyle = g.fillStyle = '#00f'; // chips along the edges, a few long scratches
    for (let i = 0; i < 260; i++) { const e = any() * 2 * (w + h), deep = any() ** 4 * 7, [px, py] = e < w ? [e, deep] : e < 2 * w ? [e - w, h - deep] : e < 2 * w + h ? [deep, e - 2 * w] : [w - deep, e - 2 * w - h], flat = e < 2 * w; g.beginPath(); g.ellipse(x0 + px, y0 + py, flat ? 1 + any() * 11 : 1 + any() * 2.5, flat ? 1 + any() * 2.5 : 1 + any() * 9, 0, 0, 7); g.fill(); }
    for (let i = 0; i < 26; i++) { const x = x0 + any() * w, y = y0 + any() * h, a = any() * 0.7 - 0.35, l = 20 + any() * 190; g.lineWidth = 0.7 + any(); g.globalAlpha = 0.25 + any() * 0.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(a) * l, y + sin(a) * l); g.stroke(); } g.globalAlpha = 1; }
  return c;
}
const steel = (m, hue, soot, lamps) => { m.customProgramCacheKey = () => 'steel'; m.onBeforeCompile = s => { Object.assign(s.uniforms, { hue, soot }, lamps.uniforms); s.vertexShader = 'attribute vec4 run; varying vec4 vRun; varying vec3 vAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRun = run; vAt = position;');
  s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform vec3 hue; uniform sampler2D soot; varying vec4 vRun; varying vec3 vAt;${lamps.ink}\nvoid main() {`).replace('#include <map_fragment>', `
  float n = texture2D(soot, vRun.xy*.21).r, fine = texture2D(soot, vRun.xy*2.3).g, bare = vRun.w < 0. ? smoothstep(.42,.75,texture2D(soot, vRun.xy*.6+vRun.z).r)*.4 : 0.; vec3 tone = vec3(.0125,.0128,.0138)*(.8+.4*n); float ink = 0.;
  if(vMapUv.x > -.5){ vec4 m4 = texture2D(map, vMapUv); float spray = smoothstep(.25,.6,m4.r+.25*(n-.5)), white = smoothstep(.25,.6,m4.g); tone = mix(tone, hue*.82, spray*(.86+.14*fine)); tone = mix(tone, vec3(.62,.61,.58), white*.95); bare = max(bare, m4.b); ink = max(spray,white); }
  bool bar = vMapUv.x < -1.5; if(bar) bare = .9; tone = mix(tone, bar ? vec3(.12,.122,.13) : vec3(.36,.37,.39), bare);
  bool within = abs(vAt.x) < ${(WIDE / 2 + 0.01).toFixed(3)} && abs(vAt.z) < ${(DEEP / 2 + 0.01).toFixed(3)}; float deep = within ? mix(.12,1.,smoothstep(.6,${LOW.toFixed(2)},vAt.y)) : mix(.45,1.,smoothstep(0.,.7,vAt.y)); // no light gets down between the cans
  diffuseColor.rgb = tone;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.6+.16*(fine-.5),.66,ink),.34,bare);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = bare;')
    .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (vec3(fine, texture2D(soot, vRun.yx*2.3+.4).g, .5)-.5)*.045*(1.-bare));')
    .replace('#include <lights_fragment_maps>', lamps.use).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular *= mix(.22,1.,bare); // painted board, not enamel: a lamp does not wash the print out').replace('#include <opaque_fragment>', 'outgoingLight *= deep; outgoingLight += hue*ink*.05*deep;\n#include <opaque_fragment>'); }; return m; };

// ---- weight. Each place has a can or none; a can falls, bounces once, and nudges its neighbours and the crate
const DROP = 9, G = 62;
export class Crate {
  cans = Array.from({ length: 12 }, () => ({ f: null, h: 0, v: 0, late: 0, lean: [0, 0], push: [0, 0], lift: 0 })); gone = []; turn = 0; #turnTo = 0; #sink = 0; #sinking = 0; #rock = [0, 0]; #rocking = [0, 0]; #settled = true; sway = new Sway(12); group = new T.Group; #inverse = new T.Matrix4;
  constructor({ hue, soot, lamps, landed }) {
    this.landed = landed; this.sway.at = SLOTS; const ink = new T.CanvasTexture(print()); ink.anisotropy = 8;
    this.box = new T.Mesh(rack(), steel(new T.MeshStandardMaterial({ map: ink }), hue, soot, lamps)); this.box.frustumCulled = false; this.group.add(this.box);
  }
  pack(want, calm) { let late = 0; want.forEach((f, i) => { const c = this.cans[i]; if (c.f === f) return; if (c.f !== null && !calm) this.gone.push({ f: c.f, i, h: c.h + c.lift, v: 6, late: want.every(x => x === null) ? late++ * 0.035 : 0 });
    const fresh = c.f === null || !calm; Object.assign(c, { f, h: f === null || calm ? 0 : DROP, v: -9, late: f === null || calm ? 0 : late++ * 0.055 + (c.f === null ? 0 : 0.16), lift: 0 }); this.sway.cans[i].s.fill(0); this.sway.cans[i].v.fill(0); if (f === null && this.sway.on === i) this.sway.on = -1; if (f !== null && fresh) this.#settled = calm; }); }
  get busy() { return this.sway.busy || !this.#settled || this.gone.length > 0 || abs(this.#turnTo - this.turn) > 0.0005 || abs(this.#sinking) > 0.002 || abs(this.#rocking[0]) + abs(this.#rocking[1]) > 0.0005 || this.cans.some(c => c.h || abs(c.push[0]) + abs(c.push[1]) > 0.0005); }
  spin(by) { this.#turnTo = clamp(this.#turnTo + by, -0.95, 0.95); }
  #hit(i, speed) { const x = i % 4, z = i >> 2, k = speed / 32; this.landed?.(i, k); this.#sinking -= k * 1.5; this.#rocking[0] += (z - 1) * k * 0.16; this.#rocking[1] -= (x - 1.5) * k * 0.12;
    this.cans.forEach((c, j) => { const dx = j % 4 - x, dz = (j >> 2) - z, d = Math.hypot(dx, dz); if (!d || d > 1.5 || c.f === null) return; c.push[0] += dz / d * k * 0.6 / d; c.push[1] -= dx / d * k * 0.6 / d; if (!c.h) { c.h = 0.001; c.v = k * 1.5; } }); }
  step(time, calm) { // exact enough in steps of 1/120 s
    this.sway.step(time, calm); this.cans.forEach((c, i) => { c.lift = this.sway.cans[i].s[0]; });
    if (calm) { this.turn = this.#turnTo; for (const c of this.cans) { c.h = 0; c.lean = [0, 0]; } this.gone.length = 0; return; }
    this.turn += (this.#turnTo - this.turn) * (1 - exp(-time * 14));
    for (let left = min(time, 0.1); left > 1e-6; left -= 1 / 120) { const dt = min(left, 1 / 120); let still = true;
      this.cans.forEach((c, i) => { if (c.f === null) return; for (const j of [0, 1]) { c.push[j] += (-c.lean[j] * 420 - c.push[j] * 13) * dt; c.lean[j] = clamp(c.lean[j] + c.push[j] * dt, -0.03, 0.03); }
        if ((c.late -= dt) > 0) { still = false; return; } if (!c.h) return; still = false; c.v -= G * dt; c.h += c.v * dt; if (c.h > 0) return; const speed = -c.v; c.h = speed > 5 ? 1e-4 : 0; c.v = speed > 5 ? speed * 0.24 : 0; if (speed > 12) this.#hit(i, speed); });
      if (still && !this.#settled) { this.#settled = true; if (this.cans.every(c => c.f !== null)) { this.#sinking -= 3.4; this.cans.forEach((c, i) => { c.push[1] += (i % 2 ? 1 : -1) * 0.4; }); this.landed?.(-1, 1.4); } } // the last one is in: the whole crate settles
      this.#sinking += (-this.#sink * 330 - this.#sinking * 17) * dt; this.#sink += this.#sinking * dt; for (const j of [0, 1]) { this.#rocking[j] += (-this.#rock[j] * 300 - this.#rocking[j] * 15) * dt; this.#rock[j] += this.#rocking[j] * dt; } }
    for (const c of this.gone) if ((c.late -= time) <= 0) { c.v += 95 * time; c.h += c.v * time; } this.gone = this.gone.filter(c => c.h < 20);
  }
  place(x, y, size, turn) { const g = this.group, s = this.#sink * 0.6; g.position.set(x, y, 0); g.rotation.set(this.#rock[0], turn + this.turn, this.#rock[1]); g.scale.set(size * (1 - s * 0.05), size * (1 + s * 0.12), size * (1 - s * 0.05)); g.updateMatrixWorld(true); }
  seat(i, h, position, turn) { const s = SLOTS[i]; const c = this.cans[i], [, tilt, twist, lean, aside] = this.sway.cans[i].s; position.set(s[0] - sin(lean) * HALF + aside * 0.5, s[1] + h, s[2] + sin(tilt) * HALF).applyMatrix4(this.group.matrixWorld); turn.setFromEuler(EU.set(c.lean[0] + tilt, twist, c.lean[1] + lean)).premultiply(this.group.quaternion); return turn.multiply(QT.setFromAxisAngle(UP, -0.1 + 0.4 * sin(i * 2.4 + 0.6))); } // the faces look out of the crate, no two the same way
  pick(ray) { // which can a finger is on, and where on it: walk along the ray through the layer where the cans stand up
    const r = R.copy(ray).applyMatrix4(this.#inverse.copy(this.group.matrixWorld).invert()), top = FLOOR + HALF * 2; for (let y = top; y > LOW * 0.75; y -= 0.12) { const t = (y - r.origin.y) / r.direction.y, x = r.origin.x + r.direction.x * t, z = r.origin.z + r.direction.z * t; const i = SLOTS.findIndex((s, i) => this.cans[i].f !== null && Math.hypot(x - s[0], z - s[2]) < 1); if (i >= 0) return [i, [clamp(x - SLOTS[i][0], -1, 1), clamp(SLOTS[i][2] - z, -1, 1)]]; } return [-1]; }
}
const EU = new T.Euler, QT = new T.Quaternion, UP = new T.Vector3(0, 1, 0), R = new T.Ray;
