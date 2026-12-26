// The step between the tower and the walk: a flat slides out of the tower like a drawer, without its ceiling, and is looked at from above.
// tower.js flies the camera there and walk.js draws the flat, on two canvases that lie on each other, so both take the camera from here.
import { FLATS, HEIGHT } from './layouts.mjs';
const { sin, cos, tan, atan, min, max, hypot, PI } = Math;
const EDGE = 0.3, LOW = -0.36, LENS = 38; // how far the outer walls stand outside the rooms, the underside of the floor, the lens in degrees over the longer side of the window
export const EL = [0.62, 1.45], TOP = 0.92, CUT = HEIGHT - 0.002, FIX = HEIGHT - 0.045; // how flat and how steep you may look down; the exposure, a little under that of the walk: the tower behind is in the evening. CUT: the height it is cut off at. FIX: what is higher than this and made of plastic or glows is fixed to the ceiling

// the section seen from above, in the metres of its plan: x along the windows, z into the building
export const outline = (flat) => { const out = flat.rooms.find((r) => r.out); return { x0: out ? out.x0 - 0.1 : -EDGE, x1: flat.w + EDGE, z0: -EDGE, z1: flat.d + EDGE }; };
export const middle = (flat) => flat.openings.find((q) => q.glaze && q.axis === 'z').c; // the middle of the main window: what the bay of the tower is centred on
// where nothing of the page lies over it: left, top, right, bottom
const room = (w, h) => (h < 460 ? [w * 0.2, 14, w * 0.8, h - 12] : w < h ? (h < 640 ? [14, 104, w - 14, h - 72] : [14, 128, w - 14, h - 112]) : [w * 0.08, 92, w * 0.92, h - 104]);
// how far away the whole of it fits, from th (0 is straight in front of the windows) and el; f is the lens in pixels, ox and oy move the middle of the picture
export const fit = (flat, w, h, th, el) => {
  const o = outline(flat), cx = (o.x0 + o.x1) / 2, cz = (o.z0 + o.z1) / 2, f = max(w, h) / 2 / tan(LENS * PI / 360), free = room(w, h), D = [-sin(th) * cos(el), sin(el), -cos(th) * cos(el)], R = [-cos(th), 0, sin(th)], U = [sin(th) * sin(el), cos(el), cos(th) * sin(el)], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let d = 30, box; for (let i = 0; i < 8; i++) { box = [1e9, 1e9, -1e9, -1e9]; for (const x of [o.x0, o.x1]) for (const y of [LOW, CUT]) for (const z of [o.z0, o.z1]) { const v = [x - cx, y, z - cz], k = f / (d - dot(v, D)), X = dot(v, R) * k, Y = -dot(v, U) * k; box = [min(box[0], X), min(box[1], Y), max(box[2], X), max(box[3], Y)]; } d *= max((box[2] - box[0]) / (free[2] - free[0]), (box[3] - box[1]) / (free[3] - free[1])); }
  return { cx, cz, d, f, fov: atan(h / 2 / f) * 360 / PI, ox: (box[0] + box[2]) / 2 + w / 2 - (free[0] + free[2]) / 2, oy: (box[1] + box[3]) / 2 + h / 2 - (free[1] + free[3]) / 2 };
};
// where it comes to rest: out by `slide` metres, far enough to be turned in front of the tower. In an upright window a broad flat turns its long side up
export const rest = (id, w, h) => { const flat = FLATS[id], o = outline(flat), W = o.x1 - o.x0, D = o.z1 - o.z0, tall = w < h, turn = tall && W > D * 1.15 ? -PI / 2 : 0, a = tall ? 0 : 0.3, el = tall ? 1.12 : 0.98, F = fit(flat, w, h, a - turn, el); return { ...F, a, el, turn, th: a - turn, slide: F.cz + EDGE + hypot(W, D) / 2 + 0.8 }; };

// what closes the flat when its ceiling is off. Its walls are single sheets that face the rooms: here are the walls between them, their cut tops, the outer faces and the floor under it all
export const tray = (THREE, flat) => {
  const o = outline(flat), inside = flat.rooms.filter((r) => !r.out), pos = [], col = [], cut = new THREE.Color('#2f3b40'), face = new THREE.Color('#59666a'), side = new THREE.Color('#465257'), slab = new THREE.Color('#77817f'), c = new THREE.Color();
  const box = (x0, y0, z0, x1, y1, z1, top = cut, k = 1) => { if (x1 - x0 < 1e-3 || y1 - y0 < 0.02 || z1 - z0 < 1e-3) return;
    const quad = (a, b, d, e, C) => { for (const v of [a, b, d, a, d, e]) { pos.push(...v); c.copy(C).multiplyScalar(k); col.push(c.r, c.g, c.b); } };
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top); quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], face); quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], face); quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], side); quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], side); };
  const E = 0.004, holes = flat.openings.map((q) => { let [a, b] = q.at; if (q.glaze) { if (a < 0.01) a = -EDGE; if (b > (q.axis === 'z' ? flat.d : flat.w) - 0.01) b += EDGE; } return { q, r: q.axis === 'z' ? [q.c - q.w / 2, a, q.c + q.w / 2, b] : [a, q.c - q.w / 2, b, q.c + q.w / 2] }; }); // the front door is shut: from outside the wall runs over it
  const line = (i, a, b) => [...new Set([a, b, ...inside.flatMap((r) => (i ? [r.z0, r.z1] : [r.x0, r.x1])), ...holes.flatMap(({ r }) => [r[i], r[i + 2]])].map((v) => +v.toFixed(3)))].filter((v) => v >= a && v <= b).sort((p, q) => p - q), xs = line(0, -EDGE, flat.w + EDGE), zs = line(1, -EDGE, flat.d + EDGE);
  const roomy = (x, z) => inside.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
  for (let j = 1; j < zs.length; j++) for (let i = 1; i < xs.length; i++) { // the plan cut into cells along every edge: what is not a room is wall, but for its doors and windows
    const [x0, x1, z0, z1] = [xs[i - 1], xs[i], zs[j - 1], zs[j]], x = (x0 + x1) / 2, z = (z0 + z1) / 2; if (roomy(x, z)) continue;
    const h = holes.find(({ r }) => x > r[0] && x < r[2] && z > r[1] && z < r[3])?.q, e = (p, q) => (roomy(p, q) ? E : 0), a = [x0 + e(x0 - 0.01, z), z0 + e(x, z0 - 0.01), x1 - e(x1 + 0.01, z), z1 - e(x, z1 + 0.01)]; // a hair back from the room's own sheet
    for (const [lo, hi] of h ? [[0, h.sill || 0], [h.h, CUT]] : [[0, CUT]]) box(a[0], lo, a[1], a[2], hi, a[3]);
  }
  box(-EDGE, LOW, -EDGE, flat.w + EDGE, -0.012, flat.d + EDGE, slab, 1.05); if (o.x0 < -EDGE) { const r = flat.rooms.find((v) => v.out); box(r.x0 - 0.1, LOW, r.z0 - 0.1, -EDGE, -0.012, r.z1 + 0.1, slab, 1.05); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const S = 2.4, W = o.x1 - o.x0, D = o.z1 - o.z0, soft = new THREE.Mesh(new THREE.PlaneGeometry(W + 2 * S, D + 2 * S).rotateX(-PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uK: { value: 0 }, uHalf: { value: new THREE.Vector2(W / 2, D / 2) } }, vertexShader: 'varying vec2 v; void main() { v = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 v; uniform float uK; uniform vec2 uHalf; void main() { vec2 q = abs(v) - uHalf + 1.0; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 1.0, k = 1.0 - smoothstep(-0.6, ${S.toFixed(1)}, d); gl_FragColor = vec4(0.03, 0.05, 0.06, 0.72 * uK * k * k); }` })); // the soft shadow under it
  soft.position.set((o.x0 + o.x1) / 2, LOW - 0.9, (o.z0 + o.z1) / 2); soft.renderOrder = -5;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide })); front.matrixAutoUpdate = false; front.frustumCulled = false; front.renderOrder = -10; // the front of the tower, seen by the depth buffer alone: it hides what has not come out yet
  const all = new THREE.Group(); all.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true })), soft, front); return Object.assign(all, { soft, front });
};

// the names of the rooms: buttons that lie on their floors. One that would lie on another moves aside a little; when that is not enough all of them leave out the size, and one that still has no place is not shown (its room can be tapped, and Tab reaches it)
// `spot` says where the middle of a room is on the screen, `taken` what else lies there: left, top, right, bottom
export const names = (flat, host, go) => {
  const size = (r) => (r.x1 - r.x0) * (r.z1 - r.z0), all = flat.rooms.map((r) => { const b = document.createElement('button'), m = `${size(r).toFixed(1)} m²`; b.type = 'button'; b.innerHTML = `<span><b>${r.name}</b><small>${m}</small></span>`; b.setAttribute('aria-label', `Go into ${r.name}, ${m}`); b.onclick = () => go(r); host.append(b); return { r, b, dx: 0, dy: 0 }; }), order = [...all].sort((p, q) => size(q.r) - size(p.r));
  const place = (spot, w, h, taken, tight) => { host.classList.toggle('tight', tight); const put = [...taken]; let good = true; for (const n of order) { const [x, y] = spot(n.r), W = n.b.firstChild.offsetWidth / 2, H = n.b.firstChild.offsetHeight / 2, at = (dx, dy) => [x + dx - W, y + dy - H, x + dx + W, y + dy + H], ok = (q) => q[0] > 6 && q[2] < w - 6 && q[1] > 6 && q[3] < h - 6 && put.every((p) => q[0] > p[2] + 3 || q[2] < p[0] - 3 || q[1] > p[3] + 3 || q[3] < p[1] - 3); let best = null, far = 1e9;
    for (let i = -12; i <= 12; i++) for (let j = -7; j <= 7; j++) { const dx = i * 5, dy = j * 5, d = hypot(dx * 0.7, dy); if (d < far && ok(at(dx, dy))) { best = [dx, dy]; far = d; } } n.b.classList.toggle('off', !best); if (!best || far > 26) good = false; [n.dx, n.dy] = best || [0, 0]; if (best) put.push(at(...best)); } return good; };
  return (spot, w, h, taken) => { if (taken && !place(spot, w, h, taken, false)) place(spot, w, h, taken, true); for (const n of all) { const [x, y] = spot(n.r); n.b.style.transform = `translate(${(x + n.dx).toFixed(1)}px,${(y + n.dy).toFixed(1)}px) translate(-50%,-50%)`; } };
};
