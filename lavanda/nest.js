// Where the stems of «Свой букет» stand: heads on a dome, pushed apart until they only touch. Quick enough for every tap (arrange() in bouquet.js looks for much more and takes seconds). Each stem keeps its place (f.n: the way it points from the middle) and only makes room for the next one; f.pin: the visitor put it there
import { stemAt, bendOf } from './bouquet.js';
import { Vector3, Quaternion } from './vendor/three.module.min.js';
import { KINDS, points, room, rng, clamp, mix } from './flora.js';
import { snap } from './own.js';
const { sin, cos, PI, sqrt, max, min } = Math, V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), GOLD = PI * (3 - sqrt(5)), at = (i, n, a0, a1, t = 0) => { const c = mix(a0, a1, (i + .5) / n), s = sqrt(1 - c * c), a = i * GOLD + t; return V(cos(a) * s, c, sin(a) * s); };
export const LOW = { head: .16, ball: .42, green: -.08, delphinium: .5, tulip: .3 };
const BALLS = { mandarin: [.335 / .33, 0, .2], cone: [.8, 0, .62], bauble: [1.18, 0, .62] }; // fruit and decor: half width and middle, in sizes, and how deep it lies, in half widths
// The shop's round tag on a vessel, half width r: its middle, which way it looks (yaw), how it leans. A basket and the cloth bag have it in front (hung); where the name is on the vessel, and with paper, it stands on the counter
export function tagAt(v) {
  const hung = v.rim > 1.1 && !v.tie || !!v.deep, r = hung ? .33 : .29; if (!hung) { const o = v.wall(.46) + (v.tie ? .75 : .32); return { hung, r, x: sin(1) * o, y: .012 + r, z: cos(1) * o, yaw: .3, lean: -.3 }; }
  const a = v.deep ? 0 : .34, y = v.deep ? .62 : .5, out = v.deep ? .84 : v.wall(y) + .15; return { hung, r, y, yaw: a, x: v.deep ? .12 : sin(a) * out, z: v.deep ? out : cos(a) * out, lean: Math.atan(v.deep ? 0 : (v.wall(y + r) - v.wall(y - r)) / 2 / r) };
}
// Would a leaf with a point here hide the tag from somebody who stands before it? Looked at from both sides and from a little above, as far as the builder turns by itself
const EYES = [-.9, -.45, 0, .45, .9].flatMap(a => [.08, .2, .36].map(e => [a, e]));
const hides = (t, k) => { if (!t) return () => false; const c = V(t.x, t.y, t.z).multiplyScalar(k), R = (t.r * k + .05) ** 2, U = EYES.map(([a, e]) => V(sin(t.yaw + a) * cos(e), sin(e), cos(t.yaw + a) * cos(e))), q = V(); return p => { q.copy(p).sub(c); const l = q.lengthSq(); if (l > 9) return false; for (const u of U) { const h = q.dot(u); if (h > 0 && l - h * h < R) return true; } return false; }; };

export function born(f) { // what never changes about one stem
  const R = rng(f.id * 7919), K = KINDS[f.kind], b = room(f.kind, 0)[0], own = BALLS[f.kind]; f.size = K.size * (.94 + .12 * R()); f.green = !!K.green; f.roll = R() * 6.28; f.tilt = V(R() - .5, R() - .5, R() - .5).multiplyScalar(.2); f.wide = V(.96 + R() * .08, .94 + R() * .12, .96 + R() * .08);
  f.r = f.green ? .17 : f.kind === 'tulip' ? .22 : f.kind === 'delphinium' ? .23 : (own?.[0] ?? b[1]) * f.size; f.h = f.green || f.kind === 'delphinium' ? 0 : (own?.[1] ?? b[0]) * f.size; f.sink = own?.[2] ?? .2; f.hard = own ? 1.2 : 1; f.low = LOW[f.green ? 'green' : own ? 'ball' : f.kind] ?? LOW.head; if (f.n) f.n = V(f.n.x, f.n.y, f.n.z); return f;
}
const thin = f => f.green || f.kind === 'delphinium', near = (a, b) => (a.r + b.r) * (a.hard > 1 && thin(b) || b.hard > 1 && thin(a) ? 1.15 : a.green !== b.green ? .8 : 1); // a twig may lean on a bloom, not on a hard ball; nor may a spire
const big = f => clamp((f.r - .25) / .3), d = V();
const put = (f, A) => { const r = A.dome - (f.green ? .3 : f.kind === 'delphinium' ? .02 : f.r * f.sink) + (f.lift ?? 0); f.c = (f.c ?? V()).set(f.n.x * r, f.n.y * r * A.flat, f.n.z * r * A.deep); };
const hold = (f, A) => { f.n.normalize(); if (f.n.y < f.low) { const h = Math.hypot(f.n.x, f.n.z) || 1e-6, s = sqrt(1 - f.low * f.low); f.n.set(f.n.x / h * s, f.low, f.n.z / h * s); } put(f, A); };
// one round of making room: whoever overlaps goes aside, the lighter one further; one that was put there by hand hardly, the one in the hand not at all. Gives the worst overlap it found
const part = (L, A) => { let worst = 0; const heavy = f => f.lift ? 1e6 : f.r * f.r * (f.pin ? 6 : 1);
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; d.copy(a.c).sub(b.c); const l = d.length() || .001, want = near(a, b); if (l >= want) continue; worst = max(worst, 1 - l / want); const m = heavy(a), w = heavy(b), push = (want - l) / l * 1.1 / A.dome / (m + w); a.n.addScaledVector(d, push * w); b.n.addScaledVector(d, -push * m); } return worst; };
// A stem goes into the vessel over its rim, never through its wall: the wider the head stands out, the flatter the stem comes in
const long = (pos, axis) => clamp((pos.y - .16) / axis.y, .3, 1.12), st = V(), bend = V(), steep = V(), away = V();
export const through = (pos, dir, axis, v, k) => { const L = long(pos, axis), H = v.h * k; let out = 0; bendOf(away.copy(axis).negate(), dir, L, bend); for (let i = 1; i <= 14; i++) { stemAt(pos, away, bend, L, i / 14, st); if (st.y < H) out += max(0, Math.hypot(st.x, st.z / (v.deep ?? 1)) + .07 - v.wall(max(0, st.y / k)) * k); } return out; };
const lean = (pos, dir, axis, v, A) => { const from = V(pos.x * .88, pos.y - A.neck, pos.z * .88); let least = through(pos, dir, axis, v, A.k); for (let g = .85; least > 0 && g > .08; g -= .11) { steep.set(from.x, from.y * g, from.z).normalize(); const out = through(pos, dir, steep, v, A.k); if (out < least - 1e-6) { least = out; axis.copy(steep); } } };
const stand = (L, v, A) => { // where each stem goes: f.to
  const m = V(), area = L.reduce((s, f) => s + f.r ** 2, 0); if (L.length && !L.some(f => f.pin || f.lift)) { for (const f of L) m.addScaledVector(f.c, f.r * f.r / area); m.y = 0; m.multiplyScalar(L.length < 7 ? 1 : .3); } // a hand holds it upright: the middle of the weight is over the stems, however few there are. Not where the visitor has put them
  for (const f of L) { f.c.sub(m); const up = f.kind === 'delphinium' ? 1 : f.kind === 'tulip' ? .7 : f.green ? .3 : .16, dir = V(f.c.x / A.dome, f.n.y / A.flat + up, f.c.z / A.dome / A.deep).add(f.tilt).normalize(), pos = V(f.c.x, A.y0 + f.c.y, f.c.z).addScaledVector(dir, -f.h), axis = V(pos.x * .88, pos.y - A.neck, pos.z * .88).normalize(); if (!v.tie) lean(pos, dir, axis, v, A); f.to = { pos, dir, axis, L: v.tie ? .5 : long(pos, axis) }; /* no stem comes out under the vessel */ } };
// L: the stems, all born(). v: the vessel. eye: the side it is seen from, there a new one shows. keep: they stand where the address says, leave them there. calm: only make room, nobody drifts. Gives { dome, flat, step (how often it had to grow), k (how large the vessel is), y0 } and to each stem f.to = { pos, dir, axis }
export function nest(L, v, eye = 0, { step = 0, keep = false, calm = false } = {}) {
  const deep = v.deep ? .72 : 1, least = max(.5, sqrt(L.reduce((s, f) => s + f.r ** 2, 0) / 1.42 / deep)), look = V(sin(eye), .35, cos(eye)), A = { step, worst: 0, deep }; const set = () => { A.dome = least * 1.035 ** A.step; A.flat = mix(1, v.flat, clamp((A.dome - .6) / .7)); }; set(); if (!L.some(f => f.n)) look.set(0, .35, 1); /* all anew: the same wherever it is seen from */ for (const f of L) if (f.n) hold(f, A);
  for (const f of L) { if (f.n) continue; let best = -1e9, won; const N = 140; // a new one goes to the widest gap; small ones and greens rather to the edge, large ones rather to the middle
    for (let i = 0; i < N; i++) { const n = f.n = at(i, N, 1, f.low, f.id); put(f, A); let gap = 9, same = 9; for (const o of L) if (o !== f && o.c && o.n) { const l = f.c.distanceTo(o.c); gap = min(gap, l - f.r - o.r); if (o.kind === f.kind) same = min(same, l); }
      const score = min(gap, .5) + min(same, 1) * .12 + (f.green ? -.9 * max(0, n.y - .1) : mix(-.25, .25, big(f)) * n.y) + n.dot(look) * .16; if (score > best) { best = score; won = n; } } f.n = won; hold(f, A); }
  const now = () => { let w = 0; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) w = max(w, 1 - L[i].c.distanceTo(L[j].c) / near(L[i], L[j])); return w; };
  if (!keep || now() > .09) for (let grow = 0; ; grow++) {
    for (let it = 0; it < 60; it++) { A.worst = part(L, A); const go = calm ? 0 : 1 - it / 60; for (const f of L) { if (!f.pin) f.n.y += f.green ? -.02 * go * f.n.y : .012 * go * (big(f) - .45); hold(f, A); } if (A.worst < .02 && (calm || it > 24)) break; }
    if (A.worst < .045 || grow > 12) break; A.step++; set(); }
  for (const f of L) { snap(f.n); put(f, A); } A.worst = now(); // exactly what the address can say, so that it is the same bouquet after a reload
  A.k = clamp(A.dome / v.dome, .66, v.deep ? 1.5 : 1.24); A.y0 = v.h * A.k + (v.tie ? .4 : .16) * A.k; A.neck = A.y0 - 1; stand(L, v, A); const shut = A.hides = hides(tagAt(v), A.k); for (const f of L) if (f.green) tuck(f, L, shut); else if (f.kind === 'mandarin' && !f.variant) twist(f, L); return A;
}
// A green lies beside the blooms, never across them: turned round its own twig, a little deeper or smaller, until no point of it is in a head
const q3 = new Quaternion(), q4 = new Quaternion(), UP = V(0, 1, 0), pt = V();
function tuck(f, L, shut) {
  const heads = L.filter(o => !o.green && o.to.pos.distanceTo(f.to.pos) < 1.6).map(o => ({ c: V().copy(o.to.pos).addScaledVector(o.to.dir, o.hard > 1 ? o.h : o.h || (o.kind === 'tulip' ? .2 : .35)), r: o.r * (o.hard > 1 ? 1 : .93), bad: o.hard > 1 ? 5 : 1 })), hard = heads.some(h => h.bad > 1), dots = points(f.kind, 0, hard ? 260 : 70), turns = hard ? 12 : 6, size = f.full ??= f.size, roll = f.turned ??= f.roll, pos = f.to.pos.clone(); let least = 1e9, won;
  for (const s of hard ? [1, .84, .7, .56, .46] : [1, .84, .7, .56]) for (const sink of [0, .16]) for (let i = 0; i < turns; i++) { const turn = roll + i * 2 * PI / turns; q3.setFromUnitVectors(UP, f.to.dir).multiply(q4.setFromAxisAngle(UP, turn)); let bad = 0; for (const d of dots) { pt.set(...d).multiplyScalar(size * s).applyQuaternion(q3).add(pos).addScaledVector(f.to.dir, -sink); for (const h of heads) { const l = pt.distanceTo(h.c); if (l < h.r) bad += (h.r - l) * h.bad; } if (shut(pt)) bad += .06; if (bad > least) break; } if (bad + (1 - s) * .02 < least) { least = bad + (1 - s) * .02; won = [s, sink, turn]; if (!bad) { f.size = size * s; f.roll = turn; f.to.pos.addScaledVector(f.to.dir, -sink); return; } } }
  f.size = size * won[0]; f.roll = won[2]; f.to.pos.addScaledVector(f.to.dir, -won[1]);
}
// The leaf of a mandarin turns to where no bloom stands
function twist(f, L) {
  const dots = points('mandarin', 0, 600).filter(d => d[1] > .82 && Math.hypot(d[0], d[2]) > .25), heads = L.filter(o => o !== f && !o.green && o.to.pos.distanceTo(f.to.pos) < 1.4).map(o => ({ c: V().copy(o.to.pos).addScaledVector(o.to.dir, o.h), r: o.r })), roll = f.turned ??= f.roll; let least = 1e9;
  for (let i = 0; i < 12; i++) { const turn = roll + i * PI / 6; q3.setFromUnitVectors(UP, f.to.dir).multiply(q4.setFromAxisAngle(UP, turn)); let bad = 0; for (const d of dots) { pt.set(...d).multiplyScalar(f.size).applyQuaternion(q3).add(f.to.pos); for (const h of heads) bad += max(0, h.r - pt.distanceTo(h.c)); } if (bad < least - 1e-6) { least = bad; f.roll = turn; } }
}
// While one is carried over the others: they go aside before it and come back behind it. Called for every frame, so only a few rounds
export function carry(L, v, A) { for (const f of L) { if (!f.lift) f.n.lerp(f.home, .16); hold(f, A); } for (let i = 0; i < 8; i++) { part(L, A); for (const f of L) hold(f, A); } stand(L, v, A); }
// Leaves deep under the blooms, lying over each other like scales, and a few that stand up in the gaps: no stem and no bottom shows through. heads: [{ pos, dir, size, r }]. Each leaf: { pos, dir, k, roll }
export function scales(heads, { dome, flat, y0, deep = 1, hides = () => false }, most = 80) { // hides: a point in front of the shop's tag, in the builder
  const out = [], reach = heads.length ? max(.2, dome - .62) : 0; if (!reach) return out; const N = clamp(Math.round(30 + 34 * reach * reach), 30, most - 18), up = V(0, 1, 0), q = V();
  for (let i = 0; i < N; i++) { const n = at(i, N, 1, -.02, 1), side = V().crossVectors(up, n).normalize().applyAxisAngle(n, i * 1.7), k = clamp(.45 + reach * .3, .5, .78); out.push({ pos: V(n.x * reach, y0 + n.y * reach * flat - .02, n.z * reach * deep).addScaledVector(side, -k * .35), dir: side.multiplyScalar(.9).addScaledVector(n, .5).normalize(), k, roll: i }); }
  const at2 = [], B = heads.map(f => ({ r: f.r * (f.hard ?? 1), c: V().copy(f.pos).addScaledVector(f.dir, f.h ?? f.size * .4) }));
  for (let i = 0; i < 170 && at2.length < 18; i++) { const n = at(i, 170, .97, .05, 2.2), tip = V(n.x * dome, y0 + n.y * dome * flat, n.z * dome * deep); let gap = 9; for (const b of B) gap = min(gap, tip.distanceTo(b.c) - b.r); if (gap < .1 || at2.some(o => o.tip.distanceTo(tip) < .3)) continue; const k = clamp(.34 + gap * .6, .36, .6); at2.push({ tip, pos: q.copy(tip).addScaledVector(n, -k * 1.02).clone(), dir: n, k, roll: i }); }
  // none of them comes out through a petal or the tissue: it is smaller, or not there
  const q1 = new Quaternion(), q2 = new Quaternion(), p = V(), dots = points('foliage', 0, 60), rim = dome * .72;
  const clear = l => { q1.setFromUnitVectors(up, l.dir).multiply(q2.setFromAxisAngle(up, l.roll)); for (const d of dots) { p.set(...d).multiplyScalar(l.k * 1.04).applyQuaternion(q1).add(l.pos); if (p.y < y0 + .1 && Math.hypot(p.x, p.z / deep) > rim || hides(p)) return false; for (const b of B) if (p.distanceToSquared(b.c) < b.r * b.r * .74) return false; } return true; };
  return out.concat(at2).filter(l => { while (!clear(l)) { if ((l.k *= .88) < .27) return false; l.pos.x *= .95; l.pos.z *= .95; l.pos.y -= .025; } return true; });
}
