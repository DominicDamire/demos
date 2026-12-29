// The playground, from above and on foot. walk.html?flat=playground, laid over the tower page like a flat, or opened as a page of its own.
// There is no second playground here: the one beside the tower is the one you walk in, drawn by the tower page's own Tower. This page has the names, the plan, the keys and the finger, and says where the camera is.
// All in the playground's own metres (playground.js): 0, 0 is its middle, z is south, a turn of 0 looks north.
import { EL, NEAR, along, dive, fit, rest, names } from './above.js';
import { FLATS } from './layouts.mjs';
import { PLAY, PLACES, OBSTACLES, START, ahead, ground } from './playground.js';
const $ = id => document.getElementById(id), { sin, cos, tan, atan2, abs, min, max, hypot, floor, round, exp, PI } = Math, clamp = (x, a, b) => min(b, max(a, x)), mix = (a, b, k) => a + (b - a) * k, soft = k => k * k * (3 - 2 * k);
const OVER = document.documentElement.classList.contains('over'), flat = FLATS.playground, el = $('view'), ways = document.body.classList, still = matchMedia('(prefers-reduced-motion: reduce)'), coarse = matchMedia('(pointer: coarse)');
const EYE = 1.6, WIDE = 0.26 /* half your shoulders */, TURN = 1.9 /* so far round it you may go from the north: beyond stands the tower */, OUT = [PLAY.a + 2.2, PLAY.b + 2.2]; // the path round the fence is as far as you can walk
const above = OVER ? window.above = {} : null; if (OVER) above.ready = new Promise((ok, no) => { above.ok = ok; above.fail = m => no(new Error(m)); });

// ---- where you are
const top = { th: 0, el: 1, zoom: 1, x: 0, z: 0 }, me = { x: START[0], z: START[1], y: ground(...START), yaw: START[2], pitch: -0.04 }, keys = new Set(), centre = { id: 'start', name: 'Playground', stand: START };
let house = null, up = false, live = false, trip = null, path = [], pace = 0, last1 = centre, label = null, frame = 0, then = 0, dirty = false, blown = 0;
const hung = (w = innerWidth, h = innerHeight) => { const g = fit(flat, w, h, top.th, top.el); return { at: [g.cx + top.x, 0, g.cz + top.z], d: g.d * top.zoom, yaw: top.th + PI, pitch: -top.el, f: g.f, o: [g.ox, g.oy] }; };
const stood = (w = innerWidth, h = innerHeight) => { const { x, y, z, yaw, pitch } = me; return { at: [x - sin(yaw) * cos(pitch) * NEAR, y + EYE + sin(pitch) * NEAR, z - cos(yaw) * cos(pitch) * NEAR], d: NEAR, yaw, pitch, f: h / 2 / tan((w < h ? 74 : 60) * PI / 360), o: [0, 0] }; };
const spotOf = q => ({ ...q, p: [q.at[0] + sin(q.yaw) * cos(q.pitch) * q.d, q.at[1] - sin(q.pitch) * q.d, q.at[2] + cos(q.yaw) * cos(q.pitch) * q.d] });
const eye = (w, h) => ({ ...(trip ? trip.q : spotOf(up ? hung(w, h) : stood(w, h))), inside: trip ? trip.t : +!up }); // what the Tower asks for before every picture. inside: 0 hanging above, 1 standing in it
const see = (x, y, z, q = eye(innerWidth, innerHeight)) => { const X = x - q.p[0], Y = y - q.p[1], Z = z - q.p[2], a = X * cos(q.yaw) - Z * sin(q.yaw), b = X * sin(q.yaw) + Z * cos(q.yaw), v = Y * cos(q.pitch) + b * sin(q.pitch), d = Y * sin(q.pitch) - b * cos(q.pitch); return [innerWidth / 2 - q.o[0] + a / d * q.f, innerHeight / 2 - q.o[1] - v / d * q.f, d]; }; // a place to pixels, and how far in front of you it is
const under = (px, py) => { // the ground under a pixel
  const q = eye(innerWidth, innerHeight), a = (px + q.o[0] - innerWidth / 2) / q.f, b = (innerHeight / 2 - py - q.o[1]) / q.f, w = b * sin(q.pitch) - cos(q.pitch), d = [a * cos(q.yaw) + w * sin(q.yaw), b * cos(q.pitch) + sin(q.pitch), w * cos(q.yaw) - a * sin(q.yaw)];
  if (d[1] >= -0.01) return null; let k = max(0, (2.2 - q.p[1]) / d[1]); for (const end = (q.p[1] + 0.5) / -d[1]; k < end; k += 0.04) { const x = q.p[0] + d[0] * k, z = q.p[2] + d[2] * k; if (q.p[1] + d[1] * k <= ground(x, z)) return [x, z]; } return null;
};

// ---- on foot. Everything stops you, but nothing holds you: what is lower than a step you step over, and the gates stand open
const SOLID = OBSTACLES.filter(o => !o.step && !o.gate).map(o => ({ ...o, c: cos(o.turn || 0), s: sin(o.turn || 0) }));
const into = (x, z, r = WIDE) => { let deep = hypot(x / OUT[0], z / OUT[1]) > 1 ? 9 : 0; for (const o of SOLID) { const X = x - o.x, Z = z - o.z, far = o.r ? hypot(X, Z) - o.r : (() => { const a = abs(X * o.c - Z * o.s) - o.w / 2, b = abs(X * o.s + Z * o.c) - o.d / 2; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0); })(); deep = max(deep, r - far); } return deep; }; // how deep you would be in something
const free = (x, z) => into(x, z) <= 0;
const walk = (dx, dz) => { for (let n = Math.ceil(hypot(dx, dz) / 0.05), i = 0; i < n; i++) { const here = into(me.x, me.z), go = (x, z) => { const d = into(me.x + x, me.z + z); if (d > 0 && d >= here) return false; me.x += x; me.z += z; return true; }, x = dx / n, z = dz / n; if (go(x, z)) continue; // straight on, or along what is in the way
    const a = [0.5, -0.5, 1, -1, 1.4, -1.4].some(t => go((x * cos(t) - z * sin(t)) * cos(t), (x * sin(t) + z * cos(t)) * cos(t))); if (!a) return false; } return true; };
const clear = (a, b) => { const n = Math.ceil(hypot(b[0] - a[0], b[1] - a[1]) / 0.06); for (let i = 0; i <= n; i++) if (!free(mix(a[0], b[0], i / n), mix(a[1], b[1], i / n))) return false; return true; };
const CELL = 0.2, NX = 2 * Math.ceil(OUT[0] / CELL) + 1, NZ = 2 * Math.ceil(OUT[1] / CELL) + 1, xy = i => [(i % NX - (NX - 1) / 2) * CELL, (floor(i / NX) - (NZ - 1) / 2) * CELL], cell = (x, z) => clamp(round(x / CELL) + (NX - 1) / 2, 0, NX - 1) + NX * clamp(round(z / CELL) + (NZ - 1) / 2, 0, NZ - 1); let open = null;
const route = to => { // the way there, round what stands between, pulled straight. To something you cannot stand on: as near as you can get
  open ||= Uint8Array.from({ length: NX * NZ }, (_, i) => +free(...xy(i))); const from = [me.x, me.z]; if (free(...to) && clear(from, to)) return [to];
  let start = cell(...from), near = 9; for (let i = 0; i < NX * NZ; i++) if (open[i]) { const p = xy(i), d = hypot(p[0] - from[0], p[1] - from[1]); if (d < near) { near = d; start = i; } }
  const back = new Int32Array(NX * NZ).fill(-1), line = [start]; back[start] = start; let best = start, far = 1e9;
  for (let k = 0; k < line.length; k++) { const i = line[k], p = xy(i), d = hypot(p[0] - to[0], p[1] - to[1]); if (d < far - 1e-6) { far = d; best = i; } const x = i % NX; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const j = i + a + b * NX; if (x + a < 0 || x + a >= NX || j < 0 || j >= NX * NZ || !open[j] || back[j] >= 0 || (a && b && !(open[i + a] && open[i + b * NX]))) continue; back[j] = i; line.push(j); } }
  const all = []; for (let i = best; ; i = back[i]) { all.unshift(xy(i)); if (back[i] === i) break; } if (free(...to) && far < CELL) all.push(to);
  const out = []; let at = from; for (let i = 0; i < all.length;) { let j = all.length - 1; while (j > i && !clear(at, all[j])) j--; out.push(at = all[j]); i = j + 1; } return out;
};
const put = ([x, z, yaw]) => { Object.assign(me, { x, z, yaw, pitch: -0.06, y: ground(x, z) }); path = []; };

// ---- the page
const facts = () => { document.title = 'Playground | Marlstone Rise'; $('title').textContent = 'Walk in the playground'; $('lt').textContent = 'Playground'; $('what').children[0].textContent = 'Playground'; $('what').children[1].textContent = `Shared by all residents. ${coarse.matches ? 'Drag to turn it, tap' : 'Drag to turn it, W A S D to move, click'} a place to go there.`; $('hint').innerHTML = $('hint').innerHTML.replace('the floor', 'the ground'); $('names').setAttribute('aria-label', 'Places. Pick one to go there.'); $('ls').textContent = 'Opening the garden'; el.setAttribute('aria-label', 'In the playground. Drag to look round, click the ground to walk, or use W A S D and the arrow keys.'); };
const quiet = () => $('hint').classList.add('off'), fail = m => { $('load').classList.remove('off', 'shot', 'peek'); ways.remove('flying', 'live'); $('load').classList.add('fail'); $('ls').textContent = m; above?.fail(m); };
$('count').textContent = 'G'; for (const b of document.querySelectorAll('[data-by]')) { b.disabled = b.dataset.by < 0; b.onclick = () => { (OVER ? parent : window).location.href = new URL('?flat=lobby&floor=1', location.href); }; } // the lobby is the next stop up, and nothing lies below
facts(); ways.add('yard'); $('fact').textContent = 'Shared by all residents'; document.querySelector('.track').setAttribute('aria-label', 'Loading the playground');
$('flat').innerHTML = Object.entries(FLATS).map(([k, f]) => `<a${OVER ? ' target="_parent"' : ''} href="?flat=${k}&floor=${f.floors[0]}" aria-label="${f.name}, floors ${f.floors[0]} to ${f.floors.at(-1)}">${f.short}</a>`).join('');
const svg = (t, a, p) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in a) e.setAttribute(k, a[k]); p?.append(e); return e; };
const S = svg('svg', { viewBox: `${-PLAY.a - 0.6} ${-PLAY.b - 0.6} ${2 * PLAY.a + 1.2} ${2 * PLAY.b + 1.2}`, role: 'group', 'aria-label': 'Plan of the playground. Pick a place to go there.' }, $('plan')); svg('ellipse', { class: 'lawn', rx: PLAY.a, ry: PLAY.b }, S);
for (const [x, z] of PLAY.gates) svg('circle', { class: 'gate', cx: x, cy: z, r: 0.9 }, S);
for (const p of PLACES) { const g = p.g = svg('g', { tabindex: 0, role: 'button', 'aria-label': 'Go to ' + p.name }, S); svg('title', {}, g).textContent = p.name; svg('circle', { cx: p.x, cy: p.z, r: 2.4 }, g); g.onclick = () => jump(p); g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jump(p); } }; }
const cone = svg('path', { class: 'cone', d: 'M0 0L-1.9 -3A3.6 3.6 0 0 1 1.9 -3Z' }, S), dot = svg('circle', { class: 'me', r: 0.55 }, S);
const jump = p => { if (up || trip) return; const go = () => { put(p.stand); $('cut').classList.remove('on'); wake(); }; if (still.matches) return go(); $('cut').classList.add('on'); setTimeout(go, 170); }; // the same blink as between two rooms
const where = () => { const p = ahead(me); if ($('room').textContent !== (p?.name || 'Playground')) { $('room').textContent = p?.name || 'Playground'; for (const q of PLACES) q.g.classList.toggle('on', q === p); } const t = `translate(${me.x.toFixed(2)} ${me.z.toFixed(2)})`; dot.setAttribute('transform', t); cone.setAttribute('transform', `${t} rotate(${(-me.yaw * 180 / PI).toFixed(1)})`); };
const rooms = PLACES.map(p => ({ ...p, x0: p.x - 2, x1: p.x + 2, z0: p.z - 2, z1: p.z + 2 }));
const lay = settle => { const q = eye(innerWidth, innerHeight); label?.(r => see(r.x, ground(r.x, r.z) + 0.6, r.z, q), innerWidth, innerHeight, settle && ['#what', '.bar', '#in'].map(n => { const b = document.querySelector(n).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; })); };

// ---- every frame, while something moves. A little wind in the swings moves always, but only where you can see it
const airy = () => { if (still.matches || !house.play?.wind || trip) return false; const { x: X, z: Z } = PLAY.items.swing, [x, y, d] = see(X, 1.2, Z); return d > 0 && d < 60 && x > -innerWidth * 0.4 && x < innerWidth * 1.4 && y > -innerHeight * 0.4 && y < innerHeight * 1.4; };
const wake = () => { dirty = true; if (!frame && house) frame = requestAnimationFrame(tick); };
const tick = now => {
  frame = 0; const gap = now - then, dt = clamp(gap / 1000, 0, 0.05); then = now; let on = false; if (!live || document.hidden) return;
  if (trip) { on = sail(gap > 200 ? 0.016 : dt); dirty = true; } else if (up) on = pan(dt); else on = step1(dt);
  const wind = airy(); if (wind && now - blown > 30) { blown = now; house.play.wind(now / 1000); dirty = true; }
  if (dirty || on) { dirty = false; if (on && gap < 250) house.pace(gap); house.sharp(); house.draw(); if (!up) where(); }
  if (on || dirty || wind) frame ||= requestAnimationFrame(tick);
};
const step1 = dt => { // on foot: the keys, or the way to where you pointed
  const f = keys.has('f') - keys.has('b'), s = keys.has('r') - keys.has('l'), t = keys.has('tl') - keys.has('tr'); let on = !!(f || s || t || path.length); if (t) me.yaw += t * 1.6 * dt;
  if (f || s) { pace = min(1, pace + dt * 5); const k = 1.9 * pace * dt / hypot(f, s), a = sin(me.yaw), b = cos(me.yaw); walk((-a * f + b * s) * k, (-b * f - a * s) * k); }
  else if (path.length) { pace = min(1, pace + dt * 5); let go = 2 * pace * dt; const x0 = me.x, z0 = me.z; while (go > 0 && path.length) { const [x, z] = path[0], d = hypot(x - me.x, z - me.z); if (d <= go) { me.x = x; me.z = z; go -= d; path.shift(); } else { me.x += (x - me.x) / d * go; me.z += (z - me.z) / d * go; go = 0; } } if (!path.length) pace = 0;
    if (path[0] && hypot(path[0][0] - me.x, path[0][1] - me.z) > 0.6 && !look1) { const want = atan2(x0 - me.x, z0 - me.z), d = want - me.yaw; me.yaw += (d - round(d / 2 / PI) * 2 * PI) * (1 - exp(-dt * 2.6)); } } // it looks where it goes, unless you look round
  else pace = 0;
  const y = ground(me.x, me.z); if (abs(y - me.y) > 0.002) { me.y = still.matches ? y : mix(me.y, y, 1 - exp(-dt * 12)); on = true; } else me.y = y; return on;
};
const swing = (dx, dy, k = 1, x = innerWidth / 2, y = innerHeight / 2) => { // from above: turn, tilt, and come nearer to what is under the finger
  const w = innerWidth, h = innerHeight, mid = top.home ?? 0; top.th = clamp(top.th + dx, min(-TURN, mid - 0.3), max(TURN, mid + 0.3)); top.el = clamp(top.el + dy, ...EL);
  if (k !== 1) { const z = clamp(top.zoom * k, 0.3, 1.15), q = z / top.zoom, p = under(x, y); top.zoom = z; if (p) { const g = fit(flat, w, h, top.th, top.el); top.x = p[0] + (g.cx + top.x - p[0]) * q - g.cx; top.z = p[1] + (g.cz + top.z - p[1]) * q - g.cz; } }
  const r = clamp(1.5 - top.zoom, 0, 0.91) * 1.1; top.x = clamp(top.x, -flat.w / 2 * r, flat.w / 2 * r); top.z = clamp(top.z, -flat.d / 2 * r, flat.d / 2 * r); lay(false); wake(); clearTimeout(top.rest); top.rest = setTimeout(() => { if (up && !trip && !hand.size) lay(true); }, 160);
};
const pan = dt => { const f = keys.has('f') - keys.has('b'), s = keys.has('r') - keys.has('l'); if (!f && !s) { pace = 0; return false; } pace = min(1, pace + dt * 5); const go = 9 * top.zoom * pace * dt / hypot(f, s), a = sin(top.th), b = cos(top.th); top.x += (a * f - b * s) * go; top.z += (b * f + a * s) * go; swing(0, 0); return true; };
const sail = dt => { const T = trip, end = along(T, dt); T.q = dive(T.a, T.b, T.t, T.b.at[1] - sin(T.b.pitch) * T.b.d + 1); if (!end) return true; trip = null; up = T.way < 0; /* now, not when it lands: the next picture is drawn before that */ T.done(T.way); return false; };
const towards = inside => { ways.remove('up'); ways.toggle('in', inside); document.querySelector('.more').textContent = inside ? 'View from above' : 'Back to the building'; };
const fly = (a, b, way, s, keep) => new Promise(ok => { keys.clear(); path = []; ways.add('flying'); towards(way > 0); house.busy = true; trip = { t: way > 0 ? 0 : 1, v: way, way, s: still.matches ? 1e-3 : s, a, b, done: end => { house.busy = false; ways.remove('flying'); if (end < 0) above.land(true, keep); else { el.focus({ preventScroll: true }); wake(); } ok(end < 0 ? 1 : 2); } }; sail(0); wake(); }); // to where it ends: 1 above, 2 inside

// ---- keys, mouse and finger
const K = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr' }, S1 = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08], '+': [0, 0, 0.88], '=': [0, 0, 0.88], '-': [0, 0, 1.14] }, hand = new Map(); let far = 0, gap2 = 0, look1 = false;
const leave = () => { if (OVER) above.ask(-1); else location.href = $('back').href; };
addEventListener('keydown', e => { if (e.key === 'Escape') return leave(); if (!live || trip || e.metaKey || e.ctrlKey || e.altKey) return; const k = K[e.code]; if (up && S1[e.key]) { e.preventDefault(); return swing(...S1[e.key]); } if (!k) return; e.preventDefault(); keys.add(k); path = []; quiet(); wake(); });
addEventListener('keyup', e => keys.delete(K[e.code])); addEventListener('blur', () => keys.clear()); document.addEventListener('visibilitychange', () => { keys.clear(); wake(); });
el.addEventListener('pointerdown', e => { if (e.button || !live || trip) return; el.setPointerCapture(e.pointerId); if (!hand.size) far = 0; hand.set(e.pointerId, [e.clientX, e.clientY]); gap2 = 0; });
el.addEventListener('pointermove', e => {
  const was = hand.get(e.pointerId); if (!was || trip) return; const dx = e.clientX - was[0], dy = e.clientY - was[1]; hand.set(e.pointerId, [e.clientX, e.clientY]); far += hypot(dx, dy); if (far <= 6) return; el.classList.add('drag'); if (far > 60) quiet();
  if (!up) { const k = (innerWidth < innerHeight ? 74 : 60) * PI / 180 / innerHeight * 1.15; look1 = true; me.yaw += dx * k; me.pitch = clamp(me.pitch + dy * k, -1.2, 1.1); return wake(); }
  if (hand.size === 1) return swing(-dx * 0.0065, dy * 0.004); const [p, q] = [...hand.values()], g = hypot(p[0] - q[0], p[1] - q[1]); if (gap2) swing(0, 0, gap2 / g, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); gap2 = g;
});
const lift = e => { if (!hand.delete(e.pointerId)) return; gap2 = 0; if (hand.size) return; el.classList.remove('drag'); look1 = false; if (up) lay(true); if (e.type !== 'pointerup' || far > 6 || trip) return; const p = under(e.clientX, e.clientY); if (!p) return;
  if (!up) { path = route(p); quiet(); return wake(); }
  const at = PLACES.find(q => hypot(p[0] - q.x, p[1] - q.z) < 2.6); if (at) last1 = at; else { if (hypot(p[0] / OUT[0], p[1] / OUT[1]) > 1) return; const was = [me.x, me.z]; [me.x, me.z] = [START[0], START[1]]; const [x, z] = route(p).at(-1); [me.x, me.z] = was; last1 = { stand: [x, z, top.th + PI] }; } above.ask(1); }; // a place, or any other spot: you come down there, looking the way you looked from above
el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
el.addEventListener('wheel', e => { e.preventDefault(); if (up && live && !trip) swing(0, 0, exp(clamp(e.deltaY, -60, 60) * (e.ctrlKey ? 0.012 : 0.0022)), e.clientX, e.clientY); }, { passive: false });
{ const go = $('go'), off = () => { go.classList.remove('on'); keys.delete('f'); }; go.addEventListener('pointerdown', e => { if (up || trip) return; go.setPointerCapture(e.pointerId); go.classList.add('on'); path = []; keys.add('f'); quiet(); wake(); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) go.addEventListener(k, off); go.addEventListener('contextmenu', e => e.preventDefault()); }
addEventListener('resize', () => { if (!live) return; if (!OVER) house.size(); if (up) lay(true); wake(); });

// ---- the way the tower page works it: the same words as in walk.js
if (OVER) {
  $('back').addEventListener('click', e => { e.preventDefault(); above.ask(-1); }); label = names({ ...flat, rooms }, $('names'), r => { last1 = r; above.ask(1); }); $('in').onclick = () => { last1 = centre; above.ask(1); };
  const home = () => { const r = rest('playground', innerWidth, innerHeight); return { th: r.th, el: r.el, zoom: 1, x: 0, z: 0 }; };
  Object.assign(above, { floor: 0, get tilt() { return [top.th, top.el]; }, to: () => {}, pose: () => { ways.add('out'); },
    land: (focus = true, keep = false) => { if (!keep) { Object.assign(top, home()); top.home = top.th; } up = live = true; house.held = eye; house.busy = false; house.real(); ways.add('out', 'up'); lay(true); wake(); if (focus) $('in').focus({ preventScroll: true }); },
    settle: () => new Promise(ok => { keys.clear(); ways.remove('up'); house.busy = true; const a = { ...top }, b = home(), far = hypot(a.th - b.th, a.el - b.el, a.zoom - 1, a.x / 9, a.z / 9), ms = still.matches || far < 0.01 ? 0 : 180 + 320 * min(1, far), t0 = performance.now(), go = t => { const k = ms ? soft(clamp((t - t0) / ms, 0, 1)) : 1; for (const n in b) top[n] = mix(a[n], b[n], k); house.draw(); if (k < 1) return requestAnimationFrame(go); up = live = false; house.held = null; ok(); }; go(t0); }),
    enter: () => { const a = hung(); put(last1.stand); where(); up = false; return fly(a, stood(), 1, 3, true); }, // turned round on the way, it hangs again as you left it
    turn: inside => { if (trip) { trip.way = inside ? 1 : -1; towards(inside); } },
    rise: () => { const b = stood(); Object.assign(top, home()); last1 = { stand: [me.x, me.z, me.yaw] }; $('cut').classList.remove('on'); return fly(hung(), b, -1, 2.6); } });
}

try {
  if (OVER) { window.peek.take?.(); house = parent.house; await house.ready; ways.add('live'); above.ok(); }
  else {
    try { sessionStorage.setItem('leave', JSON.stringify({ id: 'playground', floor: 0, shot: '' })); } catch { /* storage off or full: the tower opens as usual */ } // for the tower page: where you come back from
    $('fill').style.width = '20%'; const { Tower } = await import('./tower.js'); house = window.house = new Tower(el, true); house.held = eye; await house.ready; await Promise.race([house.real(), new Promise(ok => setTimeout(ok, 9000))]); /* the town round it. Too slow: it comes later, calmly */ window.peek.take?.(); /* not before: it takes the loading screen away */ $('fill').style.width = '80%'; house.making(7); live = true; house.size(); where(); $('load').classList.add('off'); ways.remove('flying'); ways.add('live', 'in'); el.focus({ preventScroll: true }); wake();
  }
  window.yard = { me, top, eye, put, route, into, wake, get path() { return path; }, get trip() { return trip; } }; // for shared.test.mjs
} catch (e) { console.warn(e); fail('This device cannot draw the playground.'); }
