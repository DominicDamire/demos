import { GOLD, eyeOf } from './live/viper-gold/gold.js';
// From the living viper to the gold bracelet, in one move. The animal slides along one line, as a snake does: every part goes where the part before it went, off the branch, round one loop and into the ring, so nothing is stretched and nothing passes through anything (tests/ring.test.mjs walks through it).
// Only the head, which is stiff, and the curl of the tail, which closes at the very end, have a shape of their own on the way. viper-gl.js draws it; live/viper-gold/line.json holds both middle lines.
const { sin, cos, min, max, hypot, PI, abs, sqrt, acos } = Math, RAD = PI / 180;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = hypot(...a) || 1; return a.map(v => v / l); }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
// turns, as four numbers: x y z w
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], qinv = q => [-q[0], -q[1], -q[2], q[3]];
export const qrot = (q, v) => { const t = cross(q, v).map(x => 2 * x), u = cross(q, t); return [0, 1, 2].map(i => v[i] + q[3] * t[i] + u[i]); };
const qlog = q => { const s = q[3] < 0 ? -1 : 1, l = hypot(q[0], q[1], q[2]), k = l < 1e-9 ? 2 : 2 * acos(min(1, q[3] * s)) / l; return [q[0] * s * k, q[1] * s * k, q[2] * s * k]; }, qexp = r => { const a = hypot(...r), k = a < 1e-9 ? .5 : sin(a / 2) / a; return [r[0] * k, r[1] * k, r[2] * k, cos(a / 2)]; };
const qmix = (a, b, k) => unit(mix(a, dot4(a, b) < 0 ? b.map(x => -x) : b, k)), dot4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
/** the turn that carries x, y, z onto t, o, t x o */
const frame = (t, o) => { t = unit(t); o = unit(add(o, t, -dot(o, t))); const b = cross(t, o), m = [[t[0], o[0], b[0]], [t[1], o[1], b[1]], [t[2], o[2], b[2]]], w = m[0][0] + m[1][1] + m[2][2]; let q;
  if (w > 0) { const s = 2 * sqrt(w + 1); q = [(m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s, s / 4]; }
  else { const i = m[0][0] > m[1][1] && m[0][0] > m[2][2] ? 0 : m[1][1] > m[2][2] ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3, s = 2 * sqrt(1 + m[i][i] - m[j][j] - m[k][k]); q = []; q[i] = s / 4; q[j] = (m[j][i] + m[i][j]) / s; q[k] = (m[k][i] + m[i][k]) / s; q[3] = (m[k][j] - m[j][k]) / s; }
  return unit(q); };

export const MID = [-2.4, .4, -.55], YAW0 = -18;                                                            // the middle of the lamps, where both were lit;  how far the ring is turned to be seen from its best side
const N = 331, HEADS = 24;                                                                                  // one point every .1;  up to here the head is stiff
export const LOOP = { to: [-.3, .5, -4.05], out: 3.6, into: 3.9, curl: 284, lift: 1.5 };                     // where the ring lies below the branch, how wide the loop swings out and in, where the curl of the tail begins, how high the head passes over the tail before it lies down on it
const up = a => [0, 0, sin(a / 2), cos(a / 2)];

/** Everything about the way that does not change: give it live/viper-gold/line.json once. */
export function way(J, L = LOOP) {
  const tangents = C => C.map((_, i) => unit(sub(C[min(i + 1, N - 1)], C[max(i - 1, 0)]))), side = (k, C, O) => { const T = tangents(C), F = C.map((_, i) => frame(T[i], O[i])); for (let i = 1; i < N; i++) if (dot4(F[i - 1], F[i]) < 0) F[i] = F[i].map(x => -x); const l = [0]; for (let i = 1; i < N; i++) l.push(l[i - 1] + hypot(...sub(C[i], C[i - 1]))); return { C, F, l, r: J[k].r, O, T }; };
  const live = side('live', J.live.C, J.live.O), turn = up(YAW0 * RAD), spot = p => add(add(qrot(turn, sub(p, MID)), MID), L.to), home = side('gold', J.gold.C, J.gold.O), gold = side('gold', J.gold.C.map(spot), J.gold.O.map(o => qrot(turn, o)));
  // one line, tail first: the living body, the loop, the ring as far as the curl
  const P = [], c = L.curl; for (let i = N - 1; i >= 0; i--) P.push([live.C[i], live.O[i]]); const a = live.C[0], b = gold.C[c], A = add(a, live.T[0], -L.out), B = add(b, gold.T[c], L.into), M = 120, from = P.length - 1;
  for (let k = 1; k < M; k++) { const t = k / M, u = 1 - t; P.push([[0, 1, 2].map(i => u * u * u * a[i] + 3 * u * u * t * A[i] + 3 * u * t * t * B[i] + t * t * t * b[i]), null]); } const till = P.length; for (let i = c; i >= 0; i--) P.push([gold.C[i], gold.O[i]]);
  const X = [0]; for (let i = 1; i < P.length; i++) X.push(X[i - 1] + hypot(...sub(P[i][0], P[i - 1][0]))); const T = P.map((_, i) => unit(sub(P[max(i - 1, 0)][0], P[min(i + 1, P.length - 1)][0])));
  let o = live.O[0]; for (let i = from + 1; i < till; i++) { o = unit(add(o, T[i], -dot(o, T[i]))); P[i][1] = o; } const e = P[till][1], l = unit(add(o, T[till], -dot(o, T[till]))), miss = Math.atan2(dot(cross(l, e), T[till]), dot(l, e));      // the back turns evenly to where the ring wants it
  for (let i = from + 1; i < till; i++) { const q = miss * ss(X[from], X[till], X[i]), t = T[i], v = P[i][1]; P[i][1] = add(v.map(x => x * cos(q)), cross(t, v), sin(q)); }
  const F = P.map((p, i) => frame(T[i], p[1])); for (let i = 1; i < F.length; i++) if (dot4(F[i - 1], F[i]) < 0) F[i] = F[i].map(x => -x);
  const start = X[from], end = X[till] + gold.l[c]; let was = 0;
  const at = x => { x = clamp(x, 0, X.at(-1)); while (was > 0 && X[was] > x) was--; while (was < X.length - 2 && X[was + 1] < x) was++; const f = (x - X[was]) / (X[was + 1] - X[was]); return [mix(P[was][0], P[was + 1][0], f), unit(mix(F[was], F[was + 1], f))]; };
  const step = (s, i) => { const q = qinv(s.F[i]); return [qlog(qmul(q, s.F[i + 1])), qrot(q, sub(s.C[i + 1], s.C[i]))]; }, own = [live, gold].map(s => Array.from({ length: N - 1 }, (_, i) => step(s, i)));
  const w = { live, gold, home, turn, at, start, end, own, step, L, X, till }; const got = slide(w, 1).C; w.fix = gold.C.map((c, i) => sub(c, got[i])); return w;       // the last hundredth, lost between the points of the line
}
/** Where every point of the middle line is when `g` of the way is done: 0 the living pose, 1 the bracelet. Gives { C, F }. */
export function slide(w, g) {
  const { live, gold, own, L } = w, C = new Array(N), F = new Array(N), k = ss(0, 1, g), head = w.start + (w.end - w.start) * g, l = i => live.l[i] + (gold.l[i] - live.l[i]) * k, c = L.curl, high = L.lift * ss(.45, .8, g) * (1 - ss(.9, 1, g)), rise = w.end - 9, shut = ss(.70, 1, g);
  for (let i = HEADS; i < N; i++) { const x = head - l(i); [C[i], F[i]] = w.at(x); if (high) { const q = clamp((x - rise) / 5), d = high * 6 * q * (1 - q) / 5; C[i] = add(C[i], [0, 0, high * q * q * (3 - 2 * q)]); if (d) { const t = qrot(F[i], [1, 0, 0]), n = unit([t[0], t[1], t[2] - d]), h = add(t, n), m = unit(h), a = cross(t, m); F[i] = qmul([...a, dot(t, m)], F[i]); } } }
  for (let i = HEADS - 1; i >= 0; i--) { const r = mix(own[0][i][0], own[1][i][0], k), d = mix(own[0][i][1], own[1][i][1], k); F[i] = qmul(F[i + 1], qinv(qexp(r))); C[i] = sub(C[i + 1], qrot(F[i], d)); }
  if (shut) { const was = []; for (let i = c; i < N - 1; i++) was.push(w.step({ C, F }, i)); for (let i = c; i < N - 1; i++) { const [r, d] = was[i - c], [R, D] = own[1][i]; C[i + 1] = add(C[i], qrot(F[i], mix(d, D, shut))); F[i + 1] = qmul(F[i], qexp(mix(r, R, shut))); } }
  return { C: w.fix ? C.map((c, i) => add(c, w.fix[i], k)) : C, F };
}

/** What the reader sees at `go` (the slide), with the gold spread down to `edge` (a place on the animal: 35 none of it, -2 all). */
export const spread = go => go < .72 ? 35 - 31 * clamp((go - .03) / .69) : 4 - 6 * clamp((go - .72) / .24);
export const fade = go => 1 - ss(.02, .22, go);                                                             // the branch
/** On the way the eye follows the animal, so that no part of it leaves the picture: the middle of it, half its width and half its height as seen, at 41 moments, evened out */
function views(w, n = 41) {
  const raw = Array.from({ length: n }, (_, i) => { const g = i / (n - 1), a = 48 * RAD, e = (4.5 + 15.5 * ss(0, .9, g)) * RAD, z = [cos(a) * cos(e), sin(a) * cos(e), sin(e)], x = unit(cross([0, 0, 1], z)), y = cross(z, x), C = slide(w, g).C, [X, Y, Z] = [x, y, z].map(d => { const q = C.map(c => dot(c, d)); return [(min(...q) + max(...q)) / 2, (max(...q) - min(...q)) / 2 + .8]; });
    return [...[0, 1, 2].map(j => x[j] * X[0] + y[j] * Y[0] + z[j] * Z[0]), X[1], Y[1]]; });
  return raw.map((_, i) => raw[0].map((_, j) => { let s = 0, t = 0; for (let d = -4; d <= 4; d++) { const q = raw[clamp(i + d, 0, n - 1)], f = 5 - abs(d); s += q[j] * f; t += f; } return s / t; }));
}
/** Where the eye stands: from the living viper's own place, down with the animal, to the ring; `rest` then puts the ring where the page wants it. slot: [middle x, middle y, width] of that place, in halves of the picture (-1 to 1) and a share of its width */
export function look(w, go, rest, asp, slot) {
  const all = w.seen ??= views(w), e = clamp(go) * (all.length - 1), i = min(all.length - 2, e | 0), v = mix(all[i], all[i + 1], e - i), on = ss(0, asp < 1 ? .09 : .15, go) * (1 - ss(.84, 1, go)), k = ss(0, .9, go), wide0 = max(9.75, 7.4 * asp), zs = w.gold.C.map(c => c[2]), mid = [MID[0] + LOOP.to[0], MID[1] + LOOP.to[1], (min(...zs) + max(...zs)) / 2], near = max(12.2, 8.4 * asp), r = ss(0, 1, rest), own = mix([wide0], [near], k)[0], wide = own + (max(own, 2.5 * v[3], 3.05 * v[4] * asp) - own) * on;
  return { at: mix(mix([-2.3, .5, -.35], mid, k), v.slice(0, 3), on), low: 4.5 + 15.5 * k, wide: wide * (12.6 / slot[2] / wide) ** r, far: 20 + 32 * k, shift: [slot[0] * r, slot[1] * r] };
}

// ---- drawing it
const WAY = `uniform sampler2D way;uniform mat4 M;uniform float edge;
vec3 turn(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}mat3 whole(vec4 q){return mat3(turn(q,vec3(1,0,0)),turn(q,vec3(0,1,0)),turn(q,vec3(0,0,1)));}
void along(float s,out vec4 r[5]){float q=clamp(s*10.,0.,329.99);int i=int(q);for(int k=0;k<5;k++)r[k]=mix(texelFetch(way,ivec2(i,k),0),texelFetch(way,ivec2(i+1,k),0),q-float(i));r[2]=normalize(r[2]);r[4]=normalize(r[4]);}
`, LATE = `uniform float edge;float late(float id,float s){return s-edge+(pow(id,2.2)-.5)*mix(.25,1.5,smoothstep(1.5,7.,s));}      // more than 0: this scale is gold
vec3 hot(float x){return vec3(1.,.50,.11)*.55*exp(-x*x*9.);}
`;
const VS = top => top + WAY + `layout(location=0) in vec3 at;layout(location=1) in float far;layout(location=2) in vec2 spot;layout(location=3) in vec3 home;out vec3 P,P0,H;out vec2 uv;out float bark,S;out mat3 F,G;
void main(){vec4 r[5];uv=spot;S=far*41.;bark=0.;along(S,r);P0=at*10.;H=home*10.;F=whole(r[2]);G=whole(r[4]);P=r[1].xyz+mix(turn(r[2],P0-r[0].xyz),turn(r[4],H-r[3].xyz),smoothstep(-.8,1.,S-edge));gl_Position=M*vec4(P,1.);}`;
const LU = `uniform vec3 Lc[6],Lx[6],Ly[6],Ln[6],Lw[6];uniform vec2 Lh[6];uniform vec3 eye;uniform float shut;float schlick(float c,float f){return f+(1.-f)*pow(1.-clamp(c,0.,1.),5.);}
`, END = `o=finish(c*LIT*vec3(1.02,.955,.92));o.rgb*=.965;`;
const EYE = `uniform vec3 c1,cg;uniform vec4 B;`;
// the lamps of the rendered bracelet (tools/forge.py, box()), counted from the ring in the directions of the eye at rest: right, up, near; width, height, strength, how soft
const BOXES = [[-1, 1.25, .75, 1.5, .8, 9, .5], [1.25, .75, -.55, .45, 1.7, 11, .35], [-1.5, -.1, -.35, .35, 1.9, 5, .4], [.35, 1.7, -.1, 1.9, .28, 7, .4], [1.1, -.35, 1.6, .9, .9, 2.15, .5], [-.2, -1.5, .5, 1.6, .35, 2.33, .5]], FAR = 16.26;
function lampsOf(mid, az = 48 * RAD, el = 20 * RAD) {
  const q = [cos(az) * cos(el), sin(az) * cos(el), sin(el)], x = unit(cross([0, 0, 1], q)), y = cross(q, x);
  const all = BOXES.map(([a, b, c, w, h, k, soft]) => { const d = add(add(x.map(v => v * a), y, b), q, c), z = unit(d), X = unit(cross([0, 0, 1], z)); return { Lc: add(mid, d, FAR), Lx: X, Ly: cross(z, X), Ln: z.map(v => -v), Lh: [w, h].map(v => v * FAR / 2 * (1 - soft)), Lw: [k, 0, 0] }; });
  return Object.fromEntries(Object.keys(all[0]).map(k => [k, all.flatMap(l => l[k])]));
}

/** The gold, on top of what viper-gl.js has loaded already. Gives { draw(state, cam) }. */
export async function ring({ gl, make, put, shape, get, pic, bin, parts, shapes, maps, upload, rig, studio, TOP, SHARED, LAMPS, FS, who, show }) {
  const dir = '../viper-gold/', [J, R, ...got] = await Promise.all([get(dir + 'line.json', 'json'), get(dir + 'rig.json', 'json'), ...parts.map(p => bin(dir + p)), ...parts.flatMap(p => ['light', 'normal'].map(k => pic(`${dir}${k}-${p}`)))]), w = way(J), S = gl.SHORT, H = gl.UNSIGNED_SHORT, tex = got.slice(2).map(upload);
  const bodies = [], wood = [];
  parts.forEach((_, p) => { const [v, f] = shapes[p], [g] = shape(got[p]), n = v.length / 6, both = new Uint16Array(n * 10), bark = i => v[i * 6 + 3] / 65535 * 41 > 40.5; for (let i = 0; i < n; i++) { both.set(v.subarray(i * 6, i * 6 + 6), i * 10); both.set(g.subarray(i * 6, i * 6 + 3), i * 10 + 6); } const a = [], b = []; for (let i = 0; i < f.length; i += 3) (bark(f[i]) ? b : a).push(f[i], f[i + 1], f[i + 2]);
    bodies.push(put(both, new Uint32Array(a), 20, [3, S, 0], [1, H, 6], [2, H, 8], [3, S, 12])); wood.push(b.length ? put(v, new Uint32Array(b), 12, [3, S, 0], [1, H, 6], [2, H, 8]) : null); });
  const room = LAMPS.replace('vec3(0,0,mix(', 'vec3(0,0,.05*mix('), top = TOP + '#define LAMPN 6\n#define LIT 1.56\n'; if (room === LAMPS) throw Error('the lamps were rewritten');
  const living = make(VS(TOP), FS.replace('void main(){', `uniform sampler2D ids;uniform vec3 drift;in float S;${LATE}void main(){float x=late(texture(ids,uv,-1.).g,S);if(x>0.)discard;`).replace('lit(P,n)', 'lit(P-drift,n)').replaceAll('lamps(P,R', 'lamps(P-drift,R').replace('o=finish(c);', 'o=finish(c+hot(x));'));
  const gold = make(VS(TOP), top + SHARED + LU + room + GOLD + LATE + `uniform sampler2D light,normals;in vec3 P,H;in vec2 uv;in float S;in mat3 G;out vec4 o;void main(){vec3 a=texture(light,uv,-.4).rgb;float x=late(texture(light,uv,-1.).g,S);if(x<=0.)discard;vec3 V=normalize(P-eye),g=normalize(cross(dFdx(P),dFdy(P))),c=goldAt(P,V,g,G*(texture(normals,uv,-.6).xyz*2.-1.),a,H,G,shut)*(1.+.32*smoothstep(3.,1.4,S))+hot(x)*.8;${END}}`);
  const rim = make(top + EYE + `uniform mat4 M;vec3 turn(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}layout(location=0) in vec3 at;layout(location=1) in vec3 b;out vec3 P,Q,H;out mat3 G;void main(){H=at;G=mat3(turn(B,vec3(1,0,0)),turn(B,vec3(0,1,0)),turn(B,vec3(0,0,1)));P=c1+G*(at-cg);Q=G*b;gl_Position=M*vec4(P,1.);}`,
    top + SHARED + LU + room + GOLD + `in vec3 P,Q,H;in mat3 G;out vec4 o;void main(){vec3 n=normalize(Q),V=normalize(P-eye),c=goldAt(P,V,n,n,vec3(1.,.8,.85),H,G,shut);${END}}`);
  const stone = make(top + `uniform mat4 M;uniform vec3 ec;uniform float er;layout(location=0) in vec3 at;out vec3 P;void main(){P=ec+at*er;gl_Position=M*vec4(P,1.);}`,
    top + SHARED + LU + room + `uniform vec3 ec,ex,ey,ez;in vec3 P;out vec4 o;void main(){vec3 n=normalize(P-ec),V=normalize(P-eye),l=vec3(dot(n,ex),dot(n,ey),dot(n,ez));float k=clamp(1.-l.y*l.y/.64,0.,1.),slit=smoothstep(-.03,.03,.15*pow(k,.7)-abs(l.x))*step(0.,l.z);vec3 base=mix(mix(vec3(.16,.003,.008),vec3(1.5,.035,.05),smoothstep(.25,1.,l.z)),vec3(.0015,.0004,.0004),slit),R=reflect(V,n);float d=dot(lamps(P,n,.9,6),WT)*.42+.10;vec3 c=base*d+min(dot(lamps(P,R,.03,6),WT),5.)*schlick(-dot(n,V),.075)*vec3(1.,.95,.9);${END}}`);
  const eyes = R.eyes.map(e => { const a = eyeOf(e); return { ...e, ...a, rim: put(a.rim.v, a.rim.i, 24, [3, gl.FLOAT, 0], [3, gl.FLOAT, 12]) }; }), lamps = lampsOf([MID[0] + LOOP.to[0], MID[1] + LOOP.to[1], look(w, 1, 0, 1, [0, 0, 1]).at[2]]);
  const rows = new Float32Array(N * 20), wayT = gl.createTexture(); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, wayT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, N, 5, 0, gl.RGBA, gl.FLOAT, null); for (const a of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, a, gl.NEAREST);
  const back = [w.live, w.home].map(s => s.F.map(qinv)); w.live.C.forEach((c, i) => { rows.set(c, i * 4); rows.set(w.home.C[i], (3 * N + i) * 4); }); const centre = [MID[0] + LOOP.to[0], MID[1] + LOOP.to[1], 0]; let A = [], B = [], C = [], was = '';
  function pose(go, yaw) {
    if (was === (was = go + ' ' + yaw)) return; const s = slide(w, go), q = yaw ? up(yaw * RAD) : null; C = q ? s.C.map(c => add(qrot(q, sub(c, centre)), centre)) : s.C; A = []; B = [];
    for (let i = 0; i < N; i++) { const f = q ? qmul(q, s.F[i]) : s.F[i]; for (const [T, b] of [[A, back[0]], [B, back[1]]]) { let t = qmul(f, b[i]); if (i && dot4(t, T[i - 1]) < 0) t = t.map(x => -x); T.push(t); } rows.set(C[i], (N + i) * 4); rows.set(A[i], (2 * N + i) * 4); rows.set(B[i], (4 * N + i) * 4); }
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, wayT); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, 5, gl.RGBA, gl.FLOAT, rows);
  }
  const bind = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }, E = 9;       // the eyes sit at .9
  return { w, look: (...a) => look(w, ...a), draw({ go, yaw, edge = spread(go) }, cam, use, skin, ball, globe) {
    pose(go, yaw); const shut = ss(.85, 1, go), own = (q, more) => { const u = use(q); for (const k in lamps) if (u[k]) gl[k === 'Lh' ? 'uniform2fv' : 'uniform3fv'](u[k], lamps[k]); gl.uniform1f(u.shut, shut); if (u.edge) gl.uniform1f(u.edge, edge); if (u.way) gl.uniform1i(u.way, 5); return u; };
    if (edge > -1.5) { const u = use(living); gl.uniform1i(u.way, 5); gl.uniform1f(u.edge, edge); gl.uniform3fv(u.drift, LOOP.to.map(v => v * ss(0, .9, go))); ['light', 'normals', 'colour', , 'ids'].forEach((k, i) => gl.uniform1i(u[k], i)); parts.forEach((_, p) => { for (let i = 0; i < 3; i++) bind(i, maps[p * 3 + i]); bind(4, tex[p * 2]); bind(7, who[p] ?? null); show(bodies[p]); }); }
    if (edge < 35) { const u = own(gold); gl.uniform1i(u.light, 0); gl.uniform1i(u.normals, 1); parts.forEach((_, p) => { bind(0, tex[p * 2]); bind(1, tex[p * 2 + 1]); show(bodies[p]); }); }
    if (edge > .9) { const u = use(ball), t = v => qrot(A[E], v); for (const e of rig.eyes) { const l = unit(t(e.look)), y = t(e.up); gl.uniform3fv(u.ec, add(C[E], t(sub(e.c, w.live.C[E])))); gl.uniform1f(u.er, e.r); gl.uniform3fv(u.el, l); gl.uniform3fv(u.eu, unit(add(y, l, -dot(y, l)))); show(globe); } }
    else for (const e of eyes) { const t = v => qrot(B[E], v); let u = own(rim); gl.uniform3fv(u.c1, C[E]); gl.uniform3fv(u.cg, w.home.C[E]); gl.uniform4fv(u.B, B[E]); show(e.rim); u = own(stone); gl.uniform3fv(u.ec, add(C[E], t(sub(e.c, w.home.C[E])))); gl.uniform1f(u.er, e.r); for (const [k, v] of [['ex', e.x], ['ey', e.y], ['ez', e.z]]) gl.uniform3fv(u[k], t(v)); show(globe); }
    const a = fade(go); if (a > 0) { const u = use(skin); gl.uniform1f(u.breath, 0); ['light', 'normals', 'colour'].forEach((k, i) => gl.uniform1i(u[k], i)); parts.forEach((_, p) => { if (!wood[p]) return; for (let i = 0; i < 3; i++) bind(i, maps[p * 3 + i]); if (a < 1) { gl.colorMask(false, false, false, false); show(wood[p]); gl.colorMask(true, true, true, true); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, a); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); } show(wood[p]); gl.disable(gl.BLEND); gl.depthFunc(gl.LESS); }); }
  } };
}
