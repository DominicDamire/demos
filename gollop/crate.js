// The crate at the end of the film: birch plywood with a printed outside, twelve places, and the weight of the cans in it. Loaded only when the scroll comes near it.
import * as T from './vendor/three.module.min.js';
import { ink } from './wordmark.mjs';
import { FOOT, MID } from './shapes.js';
const { PI, sin, cos, min, max, abs, exp } = Math, clamp = (v, a, b) => min(b, max(a, v));
export const PITCH = 2.14, WIDE = 4 * PITCH + 0.06, DEEP = 3 * PITCH + 0.06, THICK = 0.2, FLOOR = 0.16, LOW = 1.85, HIGH = 2.55; // LOW: the long sides, HIGH: the ends with the hand holes
export const SLOTS = Array.from({ length: 12 }, (_, i) => [(i % 4 - 1.5) * PITCH, FLOOR + MID - FOOT, (Math.floor(i / 4) - 1) * PITCH]); // where the middle of each can stands
const LONG = WIDE + 2 * THICK, PX = 168, PRINT = [Math.ceil(LONG * PX), Math.ceil((LOW + HIGH) * PX) + 8];

// ---- shape. Every board knows which way its grain runs, how deep in the ply a point lies, and which part of the print it carries
export function boards() {
  const out = { position: [], normal: [], uv: [], run: [] }, v = new T.Vector3, n = new T.Vector3; let seed = 1;
  const add = (shape, thick, place, print, bevel = 0.022) => { // the shape lies in x, y; its face looks along z
    const g = new T.ExtrudeGeometry(shape, { depth: thick - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, bevel), p = g.attributes.position, m = g.attributes.normal; seed += 7.3; // an extrusion has three vertices of its own for every triangle
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); n.fromBufferAttribute(m, i); const face = n.z > 0.95 && print; out.uv.push(...(face ? [v.x * PX / PRINT[0] + 0.5, (print === 1 ? HIGH * PX + 8 + v.y * PX : v.y * PX) / PRINT[1]] : [-1, -1])); out.run.push(v.x, v.y, v.z / thick, abs(n.z) < 0.5 ? -seed : seed); v.applyMatrix4(place); n.transformDirection(place); out.position.push(v.x, v.y, v.z); out.normal.push(n.x, n.y, n.z); } g.dispose(); };
  const at = (x, y, z, turn = 0, tip = 0) => new T.Matrix4().makeRotationFromEuler(new T.Euler(tip, turn, 0, 'YXZ')).setPosition(x, y, z);
  const rect = (w, h, r = 0.05) => { const s = new T.Shape, a = w / 2; s.moveTo(-a, 0); s.lineTo(a, 0); s.lineTo(a, h - r); s.quadraticCurveTo(a, h, a - r, h); s.lineTo(-a + r, h); s.quadraticCurveTo(-a, h, -a, h - r); s.closePath(); return s; };
  add(rect(WIDE, DEEP), FLOOR, at(0, 0, DEEP / 2, 0, -PI / 2));
  for (const s of [1, -1]) add(rect(LONG, LOW), THICK, at(0, 0, s * DEEP / 2, s > 0 ? 0 : PI), 1);
  const end = rect(DEEP - 0.01, HIGH, 0.34), hole = new T.Path, a = 0.72, r = 0.23, y = HIGH - 0.52; hole.moveTo(-a, y - r); hole.lineTo(a, y - r); hole.absarc(a, y, r, -PI / 2, PI / 2, false); hole.lineTo(-a, y + r); hole.absarc(-a, y, r, PI / 2, PI * 1.5, false); end.holes.push(hole);
  for (const s of [1, -1]) add(end, THICK, at(s * WIDE / 2, 0, 0, s * PI / 2), 2);
  for (let i = 1; i < 4; i++) add(rect(DEEP - 0.01, 1.4), 0.07, at((i - 2) * PITCH - 0.035, FLOOR, 0, PI / 2), 0, 0.012);
  for (let i = 1; i < 3; i++) add(rect(WIDE - 0.01, 1.36), 0.07, at(0, FLOOR, (i - 1.5) * PITCH - 0.035), 0, 0.012);
  const g = new T.BufferGeometry; for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2], ['run', 4]]) g.setAttribute(k, new T.Float32BufferAttribute(out[k], size)); return g;
}
function print(f, c = document.createElement('canvas')) { // the long side above, the end below. Paint is worn away at the edges, there the wood shows
  c.width = PRINT[0]; c.height = PRINT[1]; const g = c.getContext('2d'); let s = 41; const any = () => (s = s * 48271 % 2147483647) / 2147483647;
  for (const [top, w, h, y, big] of [[0, LONG * PX, LOW * PX, LOW / 2, 1.12], [LOW * PX + 8, DEEP * PX, HIGH * PX, HIGH - 0.95, 1.05]]) {
    const x = (PRINT[0] - w) / 2; g.save(); g.beginPath(); g.rect(x, top, w, h); g.clip(); g.fillStyle = f.b; g.fillRect(x, top, w, h); g.fillStyle = f.pop; for (let i = -h; i < PRINT[0] + h; i += 142) { g.beginPath(); g.moveTo(i, top + h); g.lineTo(i + 71, top + h); g.lineTo(i + 71 + h * 0.36, top); g.lineTo(i + h * 0.36, top); g.fill(); }
    ink(g, 'GOLLOP', PRINT[0] / 2, top + (big > 1.1 ? h / 2 : h - 0.88 * PX), big * PX, { fill: '#fffdf6', hole: f.ink, tongue: '#ff7aa8', outline: f.ink, by: 10 });
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; for (let i = 0; i < 240; i++) { const round = any() * 2 * (w + h), deep = any() ** 3 * 5, [px, py] = round < w ? [round, deep] : round < 2 * w ? [round - w, h - deep] : round < 2 * w + h ? [deep, round - 2 * w] : [w - deep, round - 2 * w - h], flat = round < 2 * w; g.beginPath(); g.ellipse(x + px, top + py, flat ? 2 + any() * 13 : 1 + any() * 3, flat ? 1 + any() * 3 : 2 + any() * 10, 0, 0, 7); g.fill(); }
    g.restore(); }
  return c;
}
const wood = (m, noise, page) => { m.customProgramCacheKey = () => 'wood'; m.onBeforeCompile = s => { s.uniforms.page = page; s.vertexShader = 'attribute vec4 run; varying vec4 vRun; varying vec3 vAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRun = run; vAt = position;');
  s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform vec3 page; varying vec4 vRun; varying vec3 vAt;${noise}\nvoid main() {`).replace('#include <map_fragment>', `
  float seed = abs(vRun.w), px = length(fwidth(vRun.xy)), painted = 0.; bool edge = vRun.w < 0.; vec3 tone; float rough = .72;
  if(edge){ float ply = vRun.z*7., layer = floor(ply), odd = mod(layer,2.), f = noise(vec3(vRun.xy*vec2(odd>.5?6.:44.,odd>.5?6.:44.),layer+seed)); tone = mix(vec3(.80,.60,.37), vec3(.52,.33,.17), odd*.75) * (.82+.3*f); rough = .85; } // sawn edges show the layers of the ply
  else { vec2 q = vRun.xy + seed; float bow = noise(vec3(q.x*.35,q.y*.9,seed))*2.2, ring = sin((q.y*3.1+bow*3.2)*3.1416)*.5+.5, fine = noise(vec3(q.x*3.,q.y*90.,seed)), pore = noise(vec3(q.x*7.,q.y*160.,seed+4.)); float keep = smoothstep(.02,.004,px);
    tone = mix(vec3(.80,.61,.39), vec3(.62,.42,.23), ring*.42); tone *= .9 + .2*mix(.5,fine,keep) - .26*smoothstep(.68,.9,pore)*keep; }
#ifdef USE_MAP
  if(vMapUv.x >= 0.){ vec4 ink = texture2D(map, vMapUv); float grain = (noise(vec3(vRun.x*3.,vRun.y*70.,seed))-.5)*smoothstep(.02,.004,px); painted = ink.a; tone = mix(tone, ink.rgb/max(ink.a,.01)*(1.+.12*grain), painted); rough = mix(rough, .78, painted); }
#endif
  bool within = abs(vAt.x) < ${(WIDE / 2 + 0.01).toFixed(3)} && abs(vAt.z) < ${(DEEP / 2 + 0.01).toFixed(3)}; vec2 cell = abs(fract(vec2(vAt.x/${PITCH}, vAt.z/${PITCH}+.5))-.5); float deep = within ? smoothstep(-.5,2.1,vAt.y) : 1.; if(within) deep *= mix(1., .55, smoothstep(.34,.5,max(cell.x,cell.y))*smoothstep(1.5,.2,vAt.y)); else deep = mix(.62,1.,smoothstep(0.,.45,vAt.y)); // no light gets down between the cans
  diffuseColor.rgb = tone*mix(vec3(1.25,.92,.78), vec3(1.), deep);`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;').replace('#include <opaque_fragment>', 'outgoingLight *= deep; outgoingLight += page*(.035+.05*pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.))*(.65-.35*normal.y);\n#include <opaque_fragment>'); }; return m; };
// what the crate throws on the ground: dark where it stands, wide and soft where its sides and cans keep the light away
const groundShape = 'varying vec2 vAt; void main(){ vAt = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const groundInk = noise => `uniform vec3 page; uniform vec2 slant; uniform float up, power; varying vec2 vAt;${noise}
float box(vec2 p, float r){ vec2 q = abs(p) - vec2(${(LONG / 2).toFixed(3)},${(DEEP / 2 + THICK).toFixed(3)}) + r; return length(max(q,0.)) + min(max(q.x,q.y),0.) - r; }
void main(){ float a = 0.; for(int i=0;i<7;i++){ float h = float(i)*.5 + up, soft = .12+h*.42; a = max(a, smoothstep(soft,-soft,box(vAt-slant*h,.2+h*.25))*(.62-.05*float(i))); } a = max(a, .5*exp(-max(0.,box(vAt,.2))*5.)*exp(-up*4.)); a *= power; vec3 c = page*page*page*.13;
  gl_FragColor = vec4(c, saturate(a + step(.002,a)*(hash(vec3(gl_FragCoord.xy,1.))-.5)*.014));
  #include <colorspace_fragment>
}`;

// ---- weight. Each place has a can or none; a can falls, bounces once, and nudges its neighbours and the crate
const DROP = 7.5, G = 62;
export class Crate {
  cans = Array.from({ length: 12 }, () => ({ f: null, h: 0, v: 0, late: 0, lean: [0, 0], push: [0, 0], lift: 0 })); gone = []; turn = 0; #turnTo = 0; #sink = 0; #sinking = 0; #rock = [0, 0]; #rocking = [0, 0]; #settled = true; over = -1; group = new T.Group; #inverse = new T.Matrix4;
  constructor({ noise, page }) {
    this.ink = new T.CanvasTexture(document.createElement('canvas')); this.ink.colorSpace = T.SRGBColorSpace; this.ink.anisotropy = 8;
    const box = this.box = new T.Mesh(boards(), wood(new T.MeshStandardMaterial({ map: this.ink, envMapIntensity: 0.8 }), noise, page)); box.castShadow = box.receiveShadow = true;
    this.shade = new T.Mesh(new T.PlaneGeometry(26, 24).rotateX(-PI / 2), new T.ShaderMaterial({ uniforms: { page, slant: { value: new T.Vector2 }, up: { value: 0 }, power: { value: 1 } }, vertexShader: groundShape, fragmentShader: '#include <common>\n' + groundInk(noise), blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor, depthWrite: false, depthTest: false })); this.shade.renderOrder = -1; // not `transparent`, see castInk in scene.js
    this.solid = new T.InstancedMesh(new T.CylinderGeometry(0.8, 0.96, 3.4, 20).translate(0, MID, 0), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 24); this.solid.castShadow = true; this.solid.count = 0; this.solid.frustumCulled = false; // plain cylinders that only throw the shadows of the cans
    this.group.add(this.shade, box); box.frustumCulled = this.shade.frustumCulled = false;
  }
  paint(f) { print(f, this.ink.image); this.ink.needsUpdate = true; }
  pack(want, calm) { let late = 0; want.forEach((f, i) => { const c = this.cans[i]; if (c.f === f) return; if (c.f !== null && !calm) this.gone.push({ f: c.f, i, h: c.h + c.lift, v: 6, late: want.every(x => x === null) ? late++ * 0.035 : 0 });
    const fresh = c.f === null || !calm; Object.assign(c, { f, h: f === null || calm ? 0 : DROP, v: -9, late: f === null || calm ? 0 : late++ * 0.055 + (c.f === null ? 0 : 0.16), lift: 0 }); if (f !== null && fresh) this.#settled = calm; }); }
  spin(by) { this.#turnTo = clamp(this.#turnTo + by, -0.75, 0.75); }
  #hit(i, speed) { const x = i % 4, z = i >> 2, k = speed / 32; this.#sinking -= k * 1.5; this.#rocking[0] += (z - 1) * k * 0.16; this.#rocking[1] -= (x - 1.5) * k * 0.12;
    this.cans.forEach((c, j) => { const dx = j % 4 - x, dz = (j >> 2) - z, d = Math.hypot(dx, dz); if (!d || d > 1.5 || c.f === null) return; c.push[0] += dz / d * k * 0.85 / d; c.push[1] -= dx / d * k * 0.85 / d; if (!c.h) { c.h = 0.001; c.v = k * 1.5; } }); }
  step(time, calm) { // exact enough in steps of 1/120 s
    if (calm) { this.turn = this.#turnTo; for (const c of this.cans) { c.h = c.lift = 0; c.lean = [0, 0]; } this.gone.length = 0; return; }
    this.turn += (this.#turnTo - this.turn) * (1 - exp(-time * 14));
    for (let left = min(time, 0.1); left > 1e-6; left -= 1 / 120) { const dt = min(left, 1 / 120); let still = true;
      this.cans.forEach((c, i) => { if (c.f === null) return; for (const j of [0, 1]) { c.push[j] += (-c.lean[j] * 420 - c.push[j] * 13) * dt; c.lean[j] = clamp(c.lean[j] + c.push[j] * dt, -0.045, 0.045); } c.lift += ((this.over === i ? 0.32 : 0) - c.lift) * (1 - exp(-dt * 16));
        if ((c.late -= dt) > 0) { still = false; return; } if (!c.h) return; still = false; c.v -= G * dt; c.h += c.v * dt; if (c.h > 0) return; const speed = -c.v; c.h = speed > 5 ? 1e-4 : 0; c.v = speed > 5 ? speed * 0.24 : 0; if (speed > 12) this.#hit(i, speed); });
      if (still && !this.#settled) { this.#settled = true; if (this.cans.every(c => c.f !== null)) { this.#sinking -= 3.4; this.cans.forEach((c, i) => { c.push[1] += (i % 2 ? 1 : -1) * 0.5; }); } } // the last one is in: the whole crate settles
      this.#sinking += (-this.#sink * 330 - this.#sinking * 17) * dt; this.#sink += this.#sinking * dt; for (const j of [0, 1]) { this.#rocking[j] += (-this.#rock[j] * 300 - this.#rocking[j] * 15) * dt; this.#rock[j] += this.#rocking[j] * dt; } }
    for (const c of this.gone) if ((c.late -= time) <= 0) { c.v += 95 * time; c.h += c.v * time; } this.gone = this.gone.filter(c => c.h < 17);
  }
  place(x, y, size, turn, tip, light) { const g = this.group, s = this.#sink; g.position.set(x, y + s * size, -1); g.rotation.set(tip + this.#rock[0], turn + this.turn, this.#rock[1]); g.scale.set(size * (1 - s * 0.05), size * (1 + s * 0.12), size * (1 - s * 0.05)); g.updateMatrixWorld(true);
    const l = V.copy(light).transformDirection(this.#inverse.copy(g.matrixWorld).invert()); this.shade.material.uniforms.slant.value.set(-l.x, -l.z).divideScalar(max(0.35, l.y)); }
  seat(i, h, position, turn) { const s = SLOTS[i]; position.set(s[0], s[1] + h, s[2]).applyMatrix4(this.group.matrixWorld); const c = this.cans[i]; turn.setFromEuler(EU.set(c.lean[0], 0, c.lean[1])).premultiply(this.group.quaternion); return turn.multiply(QT.setFromAxisAngle(UP, 0.34 + 0.42 * sin(i * 2.4 + 0.6))); } // the faces look out of the crate, no two the same way
  pick(ray) { // which can a finger is on: walk along the ray through the layer where the cans stand up
    const r = R.copy(ray).applyMatrix4(this.#inverse.copy(this.group.matrixWorld).invert()), top = FLOOR + 3.48; for (let y = top; y > LOW * 0.75; y -= 0.12) { const t = (y - r.origin.y) / r.direction.y, x = r.origin.x + r.direction.x * t, z = r.origin.z + r.direction.z * t; const i = SLOTS.findIndex((s, i) => this.cans[i].f !== null && Math.hypot(x - s[0], z - s[2]) < 1); if (i >= 0) return i; } return -1; }
}
const V = new T.Vector3, EU = new T.Euler, QT = new T.Quaternion, UP = new T.Vector3(0, 1, 0), R = new T.Ray;
