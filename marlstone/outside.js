// The town as you see it from inside a flat (walk.js), and standing in the playground (tower.js, town.here). Metres; x is east, z is south, as in town.js.
// The real buildings of city/city.json at their true size and place, seen from the height of the floor, in front of the photograph, which is only the far distance and the sky.
// Close to the tower stand streets, trees and cars (city/make-streets.py). Fronts are photographed tiles and brick (city/make-fronts.py) cut to whole windows.
// Everything is lit by the sun of the flat, throws shadows once worked out on the card (shade), and is lost in the haze of the photograph.
import * as THREE from 'three';
import { BLADES, RAD, bayOf, level } from './town.js';
import { PLAY, playground } from './playground.js';

const { PI, hypot, sin, cos, max, min, round, floor } = Math;
const WIDE = 400;                                                                     // the shadow map covers 2 x WIDE metres
const rnd = (n) => { const v = sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const inside = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const COPE = 0.9;                                                                     // the parapet stands this much above the roof

// walls with their place along the wall, so that every front has whole windows, roofs behind a parapet, and lift rooms and plant on the bigger ones
function bodies(list, boxes = 620) { // boxes: how far off there are still things on the roofs
  const pos = [], nor = [], wall = [], look = [], idx = []; let n = 0;
  const quad = (p, N, w, l) => { for (let i = 0; i < 4; i++) { pos.push(...p[i]); nor.push(...N); wall.push(...w[i]); look.push(...l); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; };
  const near = list.map((b, i) => ({ ...b, r: rnd(i + 1), d: hypot(b.pts[0][0], b.pts[0][1]) })).sort((a, b) => a.d - b.d); // the near ones first: what they hide is not worked out
  for (const { h, pts, r, d } of near) {
    let area = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; }
    const o = area > 0 ? pts.slice().reverse() : pts, k = o.length, cope = h > 6 ? COPE : 0.2; area = Math.abs(area) / 2;
    // 0 brick with cut windows, 1 to 4 photographed fronts, 5 glass
    const kind = h >= 90 ? 5 : h >= 45 ? (r < 0.5 ? 3 : 4) : h > 12 ? (r < 0.3 ? 1 : r < 0.5 ? 2 : r < 0.68 ? 3 : 0) : r < 0.62 ? 0 : r < 0.76 ? 1 : r < 0.92 ? 2 : 4;
    for (let i = 0; i < k; i++) { const [x, z] = o[i], [X, Z] = o[(i + 1) % k], l = hypot(X - x, Z - z) || 1; quad([[x, 0, z], [X, 0, Z], [X, h, Z], [x, h, z]], [-(Z - z) / l, 0, (X - x) / l], [[0, l], [l, l], [l, l], [0, l]], [h, r, kind]); }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(o.map((p) => new THREE.Vector2(p[0], -p[1])), [])) idx.push(n + a, n + b, n + c); for (const [x, z] of o) { pos.push(x, h - cope, z); nor.push(0, 1, 0); wall.push(0, 0); look.push(h, r, 6); } n += k;
    if (area < 140 || d > boxes || h < 6) continue;
    const xs = o.map((p) => p[0]), zs = o.map((p) => p[1]), x0 = min(...xs), z0 = min(...zs), W = max(...xs) - x0, D = max(...zs) - z0, e = o.reduce((m, p, i) => { const q = o[(i + 1) % k], l = hypot(q[0] - p[0], q[1] - p[1]); return l > m.l ? { l, x: (q[0] - p[0]) / l, z: (q[1] - p[1]) / l } : m; }, { l: 0 }), set = [];
    for (let t = 0, want = min(9, 2 + area / 260); t < 40 && set.length < want; t++) {
      const s = r * 97 + t * 3.1, x = x0 + W * rnd(s), z = z0 + D * rnd(s + 1), big = !set.length, a = (big ? 2.2 : 0.7) + 1.4 * rnd(s + 2), b = (big ? 1.7 : 0.6) + 0.9 * rnd(s + 3), t0 = h - cope, t1 = t0 + (big ? 2.6 : 0.9 + 0.8 * rnd(s + 4));
      const c = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [x + u * e.x - v * e.z, z + u * e.z + v * e.x]); if (![[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]].every(([u, v]) => inside(x + u * a * e.x - v * b * e.z, z + u * a * e.z + v * b * e.x, o)) || set.some((q) => hypot(q[0] - x, q[1] - z) < q[2] + a)) continue;
      set.push([x, z, a]); const l = [t1, rnd(s + 5), big ? 7 : 8], w = [[0, 0], [1, 0], [1, 1], [0, 1]];
      for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4], m = hypot(q[0] - p[0], q[1] - p[1]); quad([[q[0], t0, q[1]], [p[0], t0, p[1]], [p[0], t1, p[1]], [q[0], t1, q[1]]], [(q[1] - p[1]) / m, 0, -(q[0] - p[0]) / m], w, l); }
      quad([c[3], c[2], c[1], c[0]].map((p) => [p[0], t1, p[1]]), [0, 1, 0], w, l);
    }
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['aWall', wall, 2], ['aLook', look, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(idx); return g;
}

// a hatchback, side view pushed out to its width; the shader tells paint, glass and lamps apart by place
function carShape(fine) {
  const s = new THREE.Shape(), top = new THREE.SplineCurve([[-2.12, 0.6], [-2.06, 0.9], [-1.9, 1.02], [-1.62, 1.3], [-1.3, 1.43], [-0.7, 1.48], [0, 1.45], [0.42, 1.33], [0.85, 1.06], [1.1, 0.96], [1.6, 0.88], [1.95, 0.76], [2.1, 0.58], [2.1, 0.4]].map((p) => new THREE.Vector2(...p))).getPoints(fine ? 26 : 8); s.moveTo(-2.06, 0.3); for (const p of top) s.lineTo(p.x, p.y); s.lineTo(2.02, 0.28); s.closePath();
  const body = new THREE.ExtrudeGeometry(s, { depth: 1.44, bevelThickness: 0.16, bevelSize: 0.12, bevelOffset: -0.12, bevelSegments: fine ? 2 : 1, steps: 1 }).translate(0, 0, -0.72), P = body.attributes.position;
  for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) * (1 - 0.26 * max(0, P.getY(i) - 0.9) / 0.55 - 0.1 * max(0, Math.abs(P.getX(i)) - 1.5) / 0.6)); // the cabin leans in, the ends draw together
  const all = [soft(body)]; for (const x of [-1.3, 1.3]) for (const z of [-0.76, 0.76]) all.push(new THREE.CylinderGeometry(0.33, 0.33, 0.24, fine ? 12 : 5).rotateX(PI / 2).translate(x, 0.33, z).toNonIndexed());
  return join(all, (i) => (i ? 1 : 0));
}
// round where neighbouring faces turn by less than 40 degrees, sharp elsewhere
function soft(g) {
  g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal, at = new Map(), v = (i) => [N.getX(i), N.getY(i), N.getZ(i)], old = Array.from({ length: P.count }, (_, i) => v(i));
  const key = (i) => [P.getX(i), P.getY(i), P.getZ(i)].map((a) => round(a * 500)).join(); for (let i = 0; i < P.count; i++) { const k = key(i); at.has(k) ? at.get(k).push(i) : at.set(k, [i]); }
  for (let i = 0; i < P.count; i++) { const n = [0, 0, 0], o = old[i]; for (const j of at.get(key(i))) { const q = old[j]; if (o[0] * q[0] + o[1] * q[1] + o[2] * q[2] > 0.77) for (let a = 0; a < 3; a++) n[a] += q[a]; } const l = hypot(...n); N.setXYZ(i, n[0] / l, n[1] / l, n[2] / l); } return g;
}
const post = () => join([new THREE.CylinderGeometry(0.05, 0.09, 8, 6).translate(0, 4, 0), new THREE.CylinderGeometry(0.035, 0.035, 1.5, 5).rotateZ(PI / 2).translate(0.75, 8, 0), new THREE.BoxGeometry(0.7, 0.1, 0.26).translate(1.6, 7.98, 0)].map((g) => g.toNonIndexed()), (i) => i);
function join(list, part) {
  const pos = [], nor = [], p = []; list.forEach((g, i) => { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (let k = 0; k < g.attributes.position.count; k++) p.push(part(i)); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(p, 1)); return g;
}
const many = (g, list) => { const i = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) i.setAttribute(k, g.attributes[k]); i.setIndex(g.index); i.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4)); i.instanceCount = list.length; return i; };

// page: only for the playground, which the tower page draws under its own sky: { head: GLSL with  vec3 far(vec3 dir, float degrees_up, float lod)  what stands there in the sky,  vec3 veiled(vec3 c, vec3 place)  its haze,  h1, and the light: SUN, SKY, WARM, LEAF (how much of it the trees take);  plot: the tower's own ground, which that page has already }
// art: { ground, street, tree: textures, streets: city/streets.json }. The photographed fronts follow with town.paint(picture, run): run is given the pieces of the work one by one
export function outlook(renderer, city, art, view, sun, low, page) {
  const { ground, street, tree } = art, r0 = city.tower.rotY, yard = ([x, z]) => [x * cos(r0) - z * sin(r0) - PLAY.x, x * sin(r0) + z * cos(r0) - PLAY.z], off = (t) => { if (!page) return true; const [x, z] = yard(t), P = page.plot; return x + PLAY.x < P.x0 - 1 || x + PLAY.x > P.x1 + 1 || z + PLAY.z < P.z0 - 1 || z + PLAY.z > P.z1 + 1; }, streets = { ...art.streets, cars: art.streets.cars.filter(off), lamps: art.streets.lamps.filter(off), trees: art.streets.trees.filter((t) => { const [x, z] = yard(t); return off(t) && hypot(x / PLAY.path[1], z / (PLAY.path[1] - 5)) > 1.09; }) }, N = low ? 1024 : 2048; // N: points along one side of the shadow map
  const board = (data, S, n) => Object.assign(new THREE.DataArrayTexture(data, S, S, n), { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: low ? 2 : 4, needsUpdate: true });
  const U = { ...view, uGround: { value: ground }, uStreet: { value: street }, uTree: { value: tree }, uFronts: { value: board(new Uint8Array(20).fill(90), 1, 5) }, uShade: { value: null }, uSun: { value: sun.clone() }, uTurnN: { value: new THREE.Matrix3() } };
  const LIT = `${page ? page.head : `uniform sampler2D uView; uniform float uTurn, uHalf;
    float h1(vec3 p) { p = fract(p * vec3(.1031, .103, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
    const vec3 SUN = vec3(3.7, 2.45, 1.38), SKY = vec3(.74, .82, .95), WARM = vec3(.5, .39, .27); // the low sun, the sky, and light thrown back by sunlit streets
    const float LEAF = 1.;
    vec3 far(vec3 d, float e, float lod) { return textureLod(uView, vec2(atan(d.z, d.x) * .15915494 + .5 + uTurn, (e + 62.) / 124.), lod - uHalf).rgb; }
    vec3 veiled(vec3 c, vec3 w) { vec3 d = w - cameraPosition; float l = length(d), e = clamp(asin(d.y / l) * 57.3, -12., 1.), q = l / 900.; return mix(c, far(d, e, 5.) * mix(1., .8, smoothstep(-3., 1., e)), 1. - exp(-q - q * q * q * q)); } // towards what the photograph shows in that direction, so the two meet in one colour`}
    uniform sampler2D uShade; uniform vec3 uSun; uniform mat3 uTurnN; uniform float uGain;
    float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h1(vec3(i, 1.)), h1(vec3(i + vec2(1., 0.), 1.)), f.x), mix(h1(vec3(i + vec2(0., 1.), 1.)), h1(vec3(i + 1., 1.)), f.x), f.y); }
    // the sun at a place in the town, 0 to 1: under the height in the map it is in shadow. which: 0 buildings only, 1 with trees and cars
    float sunAt(vec3 p, int which) { vec2 q = p.xz / ${WIDE * 2}. + .5, e = abs(q - .5); float h = texture2D(uShade, q)[which], k = smoothstep(.46, .5, max(e.x, e.y)); return mix(smoothstep(-.2, .4, p.y - h), smoothstep(4., 24., p.y), k); }
    float sunEdge(vec3 p) { const float m = ${(2 * WIDE / N).toFixed(6)}; vec2 g = p.xz / m - .5, f = fract(g); g -= f - .5; vec4 s; for (int i = 0; i < 4; i++) s[i] = sunAt(vec3((g + vec2(i & 1, i >> 1)) * m, p.y).xzy, 0); return mix(mix(s.x, s.y, f.x), mix(s.z, s.w, f.x), f.y); } // the same between the four nearest points of the map: on a flat roof the edge of a tall shadow would show its steps
    vec3 light(vec3 N, float s, float open) { return (SKY * (.68 + .16 * N.y) + WARM * (.6 - .4 * N.y)) * open + SUN * max(dot(N, uSun), 0.) * s; }
    // what a window shows: sky above the skyline, the dark town under it
    vec3 mirror(vec3 R, float lod) { float e = asin(clamp(R.y, -1., 1.)) * 57.3; vec3 sky = far(R, clamp(e, 1.5, 60.), lod); float a = atan(R.z, R.x) * 40., sk = 3. + 9. * h1(vec3(floor(a), 5., 2.)) * h1(vec3(floor(a * .37), 1., 9.)); sky += SUN * .5 * pow(max(dot(R, uSun), 0.), 60.); return mix(sky, vec3(.1, .1, .105), smoothstep(sk + 1., sk - 1., e) * .75); }`;
  const fade = page ? { blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 } : {}; // it comes over the shadows of the same houses, as strong as town.here() says
  const mat = (vertexShader, main, more = {}) => new THREE.ShaderMaterial({ uniforms: U, vertexShader, toneMapped: !!page, ...more, ...fade, fragmentShader: `precision highp sampler2DArray; ${LIT}\n${main}`.replace('OUT;', `gl_FragColor.rgb *= uGain;\n${page ? '#include <tonemapping_fragment>\n' : ''}#include <colorspace_fragment>\n`) });

  const walls = mat(`attribute vec2 aWall; attribute vec3 aLook; varying vec3 vP, vN, vW; varying vec2 vWall; flat varying vec3 vLook; void main() { vP = position; vN = normal; vWall = aWall; vLook = aLook; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `
    uniform sampler2DArray uFronts; varying vec3 vP, vN, vW; varying vec2 vWall; flat varying vec3 vLook;
    float bar(float x, float a, float b, float w) { return smoothstep(a - w, a + w, x) - smoothstep(b - w, b + w, x); }
    void main() {
      float top = vLook.x, r = vLook.y; int kind = int(vLook.z + .5); vec3 n = normalize(vN), N = normalize(uTurnN * n), V = normalize(vW - cameraPosition), col; float D = length(vW - cameraPosition);
      if (kind >= 6) { // roofs and what stands on them
        float s = sunEdge(vP + vec3(0., 1.1, 0.) + n * .4); vec3 skin = kind == 6 ? mix(vec3(.17, .165, .16), vec3(.31, .3, .28), r) : kind == 7 ? mix(vec3(.3, .31, .32), vec3(.24, .13, .09), step(.6, r)) : vec3(.42, .43, .44);
        if (kind == 7 && n.y < .5) skin *= .7 + .3 * smoothstep(.3, .6, fract(vP.y * 3.)); if (kind == 6) { skin *= .78 + .3 * vn(vP.xz * .35) + .14 * vn(vP.xz * 2.3); vec2 f = abs(fract(vP.xz * mat2(.88, .47, -.47, .88) / vec2(1.1, 9.)) - .5); skin *= 1. - .16 * smoothstep(.46, .49, max(f.x, f.y)) * smoothstep(160., 60., D); }
        else if (n.y < .5) { float y = fract(vP.y * 7.); skin *= kind == 8 ? .55 + .45 * smoothstep(.2, .5, y) : 1.; }
        col = skin * light(N, s, 1.);
      } else if (!gl_FrontFacing) { col = vec3(.28, .25, .22) * light(-N, sunAt(vP - n * .8 + vec3(0., 1., 0.), 0), .8); } // the back of the parapet
      else {
        float u = vWall.x, L = vWall.y, H = top - .7, y = vP.y; vec2 size = kind == 0 ? vec2(2.7 + 1.1 * r, 3.5) : kind == 5 ? vec2(1.5, 3.3) : kind == 3 ? vec2(3.7, 3.2) : kind == 4 ? vec2(3., 3.2) : vec2(3.4, 3.4);
        vec2 num = max(vec2(1.), floor(vec2(L, H) / size + .5)), cell = vec2(L, H) / num, c = vec2(u, y) / cell, f = fract(c), id = floor(c), w = fwidth(c) + 1e-4; float seed = floor(r * 991.) + floor(n.x * 13.) * 7., k1 = h1(vec3(id, seed)), k2 = h1(vec3(id, seed + 31.)), k3 = h1(vec3(id.yx, seed + 57.));
        vec3 T = vec3(n.z, 0., -n.x); vec3 v = vec3(dot(inverse(uTurnN) * V, T), V.y, -dot(V, N)); // the look in the axes of the wall: along, up, in
        float glass = 0., still = smoothstep(.25, .8, max(w.x, w.y)), lamp = 0., open = mix(.62, 1., smoothstep(0., 9., y)), s = sunAt(vP + n * 1.1, 0), wash = .84 + .3 * vn(vec2(u * .13 + seed, y * .1)); vec3 skin, pane = vec3(.05); bool cope = y > H;
        if (kind >= 1 && kind <= 4) {
          vec2 grid = kind <= 2 ? vec2(6.) : kind == 3 ? vec2(6., 12.) : vec2(8., 12.); vec2 pick = floor(vec2(k1, k2) * grid), at = vec2(pick.x + f.x, pick.y + 1. - f.y) / grid, dx = dFdx(c) / grid, dy = dFdy(c) / grid; dx.y = -dx.y; dy.y = -dy.y;
          vec4 t = textureGrad(uFronts, vec3(cope ? vec2(at.x, .001) : at, float(kind - 1)), dx, dy); skin = t.rgb * (kind == 4 ? 2.1 : kind == 3 ? 1.5 : 1.25) * wash; if (kind == 1 && r > .7) skin = mix(skin, vec3(dot(skin, vec3(.33))) * vec3(1.15, 1.08, .95) * 1.5, .8); glass = cope ? 0. : clamp((1. - t.a) * 1.65, 0., 1.); pane = t.rgb * 1.3;
          if (y < cell.y && !cope) { float g = bar(f.x, .07, .93, w.x) * bar(f.y, .1, .82, w.y); skin = mix(skin * .8, vec3(.05, .055, .06), g * .9); glass = max(glass * (1. - g), g); pane = mix(pane, vec3(.12, .1, .08), g); lamp = g * step(.55, k3) * .35; } // shop fronts and lobbies
        } else if (kind == 0) { // brick: windows cut a brick deep into the wall
          bool arch = r < .34, wideW = r > .5; vec2 a = wideW ? vec2(.17, .24) : vec2(.27, .22), b = wideW ? vec2(.83, .78) : vec2(.73, .84); vec2 deep = v.xy / max(v.z, .12) * .24 / cell, g = f + deep;
          #define HOLE(q) (bar(q.x, a.x, b.x, w.x * .7) * bar(q.y, a.y, b.y - (arch ? .13 * pow(abs(q.x - .5) / (b.x - .5), 2.) : 0.), w.y * .7))
          float hole = cope ? 0. : HOLE(f), back = hole * HOLE(g); vec3 br = texture(uFronts, vec3(u, y, 0.) / vec3(1.9, -1.9, 1.) + vec3(seed * .37, 0., 4.)).rgb; vec3 base = r < .2 ? vec3(1.02, .8, .7) : r < .42 ? vec3(.86, .66, .58) : r < .54 ? vec3(1.25, 1.12, .92) : vec3(.95, .86, .82);
          skin = mix(br, vec3(dot(br, vec3(.33))), r > .42 && r < .54 ? .55 : .12) * base * wash; skin *= 1. - .25 * bar(f.y, a.y - .16, a.y - .02, .05) * bar(f.x, a.x, b.x, .03) * (1. - still); // stains under the sills
          vec3 stone = vec3(.42, .37, .3) * wash; float sill = bar(f.y, a.y - .045, a.y, w.y) * bar(f.x, a.x - .04, b.x + .04, w.x), lintel = bar(f.y, b.y, b.y + .06, w.y) * bar(f.x, a.x - .03, b.x + .03, w.x) * (arch ? 0. : 1.), band = bar(y, cell.y * 1. - .18, cell.y * 1. + .12, .04) + bar(y, H - .35, H + .02, .04); skin = mix(skin, stone, clamp(sill + lintel + band * step(.3, r), 0., 1.) * (1. - .6 * still)); if (r > .72 && y < cell.y) skin = stone * (1. - .3 * smoothstep(.93, .97, fract(y * 2.2)));
          if (cope) skin = mix(skin, stone, smoothstep(top - .28, top - .22, y));
          vec2 p = (g - a) / (b - a), q = fract(p * vec2(wideW ? 3. : 2., arch ? 4. : 3.)), qw = w / (b - a) * 3.; float bars = 1. - bar(q.x, .06, .94, qw.x) * bar(q.y, .05, .95, qw.y); bars = mix(bars, .2, smoothstep(.2, .7, max(qw.x, qw.y)));
          vec2 pick = floor(vec2(k1, k2) * 6.); vec3 room = textureGrad(uFronts, vec3((pick + vec2(.24) + clamp(vec2(p.x, 1. - p.y), 0., 1.) * .5) / 6., 0.), dFdx(c) / 12., dFdy(c) / 12.).rgb; pane = mix(room * .8, r < .5 ? vec3(.33, .33, .31) : vec3(.05, .055, .06), bars);
          skin = mix(skin, skin * .42, hole * (1. - back)); skin = mix(skin, pane, back); glass = back * (1. - bars);
          s *= 1. - .7 * hole * (1. - smoothstep(.0, .1, dot(N, uSun) - .55)); 
        } else { // a glass tower: panels from floor to floor, metal between, a dark band at each slab
          float g = bar(f.x, .045, .955, w.x) * bar(f.y, .13, .985, w.y); g = mix(g, .8, still); vec2 pick = floor(vec2(k1, k2) * 6.); vec3 room = textureGrad(uFronts, vec3((pick + vec2(.24) + f * vec2(.5, -.5) + vec2(0., .5)) / 6., 0.), dFdx(c) / 12., dFdy(c) / 12.).rgb;
          skin = vec3(.2, .21, .215) * (.8 + .4 * r); pane = mix(vec3(.05, .065, .075), room, .45) * (.8 + .4 * k3); if (k3 > .84) pane = vec3(.13, .15, .16); glass = g; if (cope) { glass = 0.; skin *= .8; }
        }
        if (k3 > .93 && y > cell.y) lamp = kind == 5 ? .45 : .8;
        col = skin * light(N, s, open);
        if (glass > .003) { vec3 M = normalize(N + (vec3(h1(vec3(id, seed + 5.)), h1(vec3(id, seed + 6.)), h1(vec3(id, seed + 7.))) - .5) * .035), R = reflect(V, M); float fr = .1 + .9 * pow(1. - max(-dot(V, N), 0.), 4.); fr = max(fr, kind == 5 ? .34 : .16);
          vec3 in_ = pane * light(N, s * .7, open) * .75 + vec3(1.05, .66, .32) * lamp * (.12 + 2.2 * dot(pane, vec3(.33))) * (.6 + .5 * f.y); col = mix(col, mix(in_, mirror(R, 4.) * mix(1., .75, float(kind != 5)), fr), glass); }
      }
      gl_FragColor = vec4(veiled(col, vW), 1.); OUT; }`, { side: THREE.DoubleSide });

  const land = mat(`varying vec3 vP, vW; void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `
    uniform sampler2D uGround, uStreet; varying vec3 vP, vW;
    void main() { float r = length(vP.xz); if (r > 880.) discard;${page ? ` { vec2 q = vec2(vP.x * ${cos(r0).toFixed(5)} - vP.z * ${sin(r0).toFixed(5)}, vP.x * ${sin(r0).toFixed(5)} + vP.z * ${cos(r0).toFixed(5)}); if (q.x > ${page.plot.x0}. - .4 && q.x < ${page.plot.x1}. + .4 && q.y > ${page.plot.z0}. - .4 && q.y < ${page.plot.z1}. + .4) discard; } /* the kerb and its gutter are the tower page's */` : ''} vec3 V = vW - cameraPosition; float D = length(V); vec3 g = texture2D(uGround, clamp(vP.xz / 1800. + .5, .001, .999)).rgb; vec2 p = vP.xz, e = abs(p) / ${streets.half}.;
      float k = 1. - smoothstep(.9, 1., max(e.x, e.y)); vec3 c = vec3(0.);
      if (k < 1.) { float turf = smoothstep(.42, .56, vn(p / 34.) * .75 + vn(p / 9.) * .25); c = mix(vec3(.118, .115, .058), vec3(.078, .1, .034), turf); c = mix(c, vec3(.05, .066, .026), .7 * smoothstep(.55, .8, vn(p / 21. + 7.))); c = mix(c, vec3(.13, .124, .112), smoothstep(.95, .78, g.r) * (.35 + .65 * smoothstep(.35, .6, vn(p / 13. + 3.)))); c = mix(c, vec3(.066, .066, .07), smoothstep(.2, .7, g.g)); c *= .8 + .4 * vn(p / 5.); } // beyond the picture of the streets: dry and fresh grass, rough patches, yards beside the houses, streets
      if (k > 0.) c = mix(c, texture2D(uStreet, p / ${streets.half * 2}. + .5).rgb, k);
      float fine = smoothstep(90., 15., D) * (c.g > c.r * 1.08 ? 1. : .3); c *= 1. + fine * (.34 * (vn(p * 9.) - .5) + .3 * (vn(p * 27.) - .5));
      float s = 0.; for (int i = 0; i < 4; i++) s += sunAt(vec3(p.x + (i < 2 ? -.3 : .3), .5, p.y + (i % 2 == 0 ? -.3 : .3)), 1) * .25; float open = mix(.38, 1., g.r); vec3 col = c * light(vec3(0., 1., 0.), s, open);
      float water = smoothstep(.45, .6, g.b); if (water > 0.) { vec3 R = normalize(vec3(V.x, -V.y, V.z)) + vec3(vn(p * .9) - .5, 0., vn(p * .9 + 40.) - .5) * .06; float fr = .06 + .94 * pow(1. - max(-V.y / D, 0.), 4.); col = mix(col, mix(vec3(.022, .028, .024), mirror(normalize(R), 4.), fr), water); }
      gl_FragColor = vec4(veiled(col, vW), ${page ? '1.' : '1. - smoothstep(620., 870., r)'}); OUT; }`, { transparent: !page }); // on foot its far edge lies in the haze, behind the houses

  const PUT = 'attribute float aPart; attribute vec4 aAt; varying vec3 vL, vO, vN, vW; varying float vPart, vR; void main() { vL = position; vPart = aPart; vR = aAt.w; float a = cos(aAt.z), b = sin(aAt.z); mat3 m = mat3(b, 0., a, 0., 1., 0., -a, 0., b); vO = m * position + vec3(aAt.x, 0., aAt.y); vN = mat3(modelMatrix) * m * normal; vec4 w = modelMatrix * vec4(vO, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }'; // aAt.z is the bearing the front points to: sin along x, cos along z
  const cars = mat(PUT, `varying vec3 vL, vO, vN, vW; varying float vPart, vR;
    void main() { vec3 N = normalize(vN), V = normalize(vW - cameraPosition); float y = vL.y, x = vL.x, s = sunAt(vec3(vO.x, y + .7, vO.z), 0), q = fract(vR * 7.3); vec3 paint = q < .24 ? vec3(.5, .5, .49) : q < .46 ? vec3(.018, .019, .022) : q < .66 ? vec3(.13, .135, .14) : q < .78 ? vec3(.26, .27, .28) : q < .88 ? vec3(.025, .055, .14) : q < .96 ? vec3(.26, .02, .018) : vec3(.05, .09, .06);
      float side = step(.7, abs(normalize(cross(dFdx(vL), dFdy(vL))).z)), roofed = smoothstep(1.4, 1.36, y); float glass = side > .5 ? step(.95, y) * step(y, 1.35) * step(-1.62 + (y - .95) * .5, x) * step(x, .98 - (y - .95) * 1.25) * step(.04, abs(x + .3)) : step(1., y) * roofed * step(.35, abs(x + .5)); vec3 col = paint * light(N, s, .9); float shine = .05 + .6 * pow(1. - max(-dot(V, N), 0.), 4.);
      if (vPart > .5) { col = vec3(.02) * light(N, s, .8); if (length(vec2(abs(x) - 1.3, y - .33)) < .2) col = vec3(.25) * light(N, s, .7); shine = 0.; } else { if (glass > .5) { col = vec3(.015); shine = .14 + .8 * pow(1. - max(-dot(V, N), 0.), 4.); } if (y < .42) { col *= .35; shine *= .3; } if (y > .6 && y < .8 && abs(vL.z) > .42 && (x > 1.88 || x < -2.)) col = x > 0. ? vec3(.3, .31, .32) : vec3(.3, .015, .012); if (side < .5 && x > 2. && y < .56) col = vec3(.02); if (side > .5 && length(vec2(abs(x) - 1.3, y - .33)) < .4) { col = vec3(.01); shine = 0.; } }
      col += mirror(reflect(V, N), 5.) * shine; gl_FragColor = vec4(veiled(col, vW), 1.); OUT; }`);
  const lamps = mat(PUT, `varying vec3 vL, vO, vN, vW; varying float vPart, vR; void main() { vec3 N = normalize(vN); vec3 col = vec3(.07, .072, .075) * light(N, sunAt(vO + vec3(0., .5, 0.), 0), 1.); if (vPart > 1.5 && N.y < -.5) col = vec3(1.3, 1., .65); gl_FragColor = vec4(veiled(col, vW), 1.); OUT; }`);
  // trees: a picture that turns to you, taken level (row 0) and from 45 degrees up (row 1), the one passing into the other as you look down more steeply. Lengths are in half a picture, 3.841 m of the tree it was taken of.
  // The crown hangs where it truly is, CROWN over the ground, and the trunk runs from under it to the true foot, so a tree stands on its spot from every angle. Lit as a ball of leaves, with the sun shining through
  const TREE = { half: 3.841, high: 6.382, crown: 0.93 }, green = mat(`attribute vec4 aAt; varying vec2 vQ; varying vec3 vW, vR, vU, vF, vT; flat varying vec4 vTree; flat varying float vFoot;
    void main() { float S = aAt.z * ${(TREE.half / TREE.high).toFixed(4)}, seed = aAt.w, H = ${TREE.crown} * S; vec4 m = modelMatrix * vec4(aAt.x, H, aAt.y, 1.); vec3 d = cameraPosition - m.xyz; float D = length(d); vF = d / D; vR = normalize(vec3(vF.z, 0., -vF.x)); vU = cross(vF, vR);
      vFoot = -${TREE.crown} * vU.y * D / (D + H * vF.y) - .05 * vF.y; vQ = vec2(position.x * .8, position.y * .91 - .09); // where the foot is seen, under the middle of the crown
      vec3 w = m.xyz + (vR * vQ.x * (.92 + .3 * fract(seed * 29.)) + vU * vQ.y) * S; w += (cameraPosition - w) * .3 * S * abs(vF.y) / D; // a little nearer, or a wall behind it would cut the top
      vTree = vec4(floor(seed * 4.), fract(seed * 13.) < .5 ? -1. : 1., smoothstep(.45, .8, asin(vF.y)), fract(seed * 17.)); vW = w; vT = vec3(aAt.x, H + vQ.y * vU.y * S, aAt.y); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, `
    uniform sampler2D uTree; varying vec2 vQ; varying vec3 vW, vR, vU, vF, vT; flat varying vec4 vTree; flat varying float vFoot;
    // one of the two pictures at this place: the crown as it is, down to its last leaves, and under it the trunk of the level picture, as long as it is seen
    vec4 seen(float row, vec4 g) { const float top = -.58; float y = vQ.y + .1, k = (vQ.y - vFoot) / max(top - .1 - vFoot, .001), trunk = step(y, top); y = mix(y, mix(-.83, top, k), trunk); row *= 1. - trunk; vec4 t = textureGrad(uTree, vec2((vTree.x + vQ.x * vTree.y * .5 + .5) / 4., (1. - row + y * .5 + .5) / 2.), g.xy, g.zw); t.a *= 1. - trunk * max(step(k, 0.), step(.11, abs(vQ.x))); return t; }
    // only the picture that shows is read, both while they pass over
    void main() { vec2 at = vQ * vec2(vTree.y / 8., .25); vec4 g = vec4(dFdx(at), dFdy(at)), none = vec4(0.); float k = vTree.z; vec4 t0 = k < 1. ? seen(0., g) : none, t = k > 0. ? seen(1., g) : none; float e = mix(t0.a, t.a, k); t = vec4(mix(t0.rgb, t.rgb, k * t.a / max(e, .001)), e); float a = (t.a - .42) / max(fwidth(t.a), .08) + .5; if (a < .3) discard;
      vec2 p = vec2(vQ.x, vQ.y + .1), q = (p - vec2(0., .22)) / vec2(.72, .62); float z = sqrt(max(0., 1. - dot(q, q))); vec3 N = normalize(vR * q.x + vU * q.y + vF * (z + .25)); float leaf = smoothstep(-.6, -.55, p.y);
      vec3 skin = LEAF * t.rgb * mix(vec3(1.2), mix(vec3(1.05, 1.25, .8), vec3(1.6, 1.3, .7), vTree.w * .6), leaf); float s = sunAt(vT, 0), clump = clamp(dot(t.rgb, vec3(9.)), .35, 1.3); vec3 V = normalize(vW - cameraPosition); float through = pow(max(dot(V, uSun), 0.), 3.) * (1. - .75 * z) * .7 + .1;
      vec3 col = skin * (light(N, s * .85, .55 + .45 * smoothstep(-.6, .7, p.y)) + SUN * s * leaf * through * vec3(.75, .85, .3) * clump); gl_FragColor = vec4(veiled(col, vW), clamp(a, 0., 1.)); OUT; }`, { alphaToCoverage: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });

  const flat4 = new THREE.PlaneGeometry(2, 2), put = (l) => l.map(([x, z, a], i) => [x, z, a, rnd(i + 3)]), further = Array.from({ length: floor((streets.far?.length || 0) / 3 * (low ? 0.4 : 1)) }, (_, i) => [streets.far[i * 3], streets.far[i * 3 + 1], streets.far[i * 3 + 2] / 10]).filter((t) => !page || hypot(...yard(t)) < 480) /* on foot the rest stands behind these */, plane = new THREE.PlaneGeometry(1800, 1800).rotateX(-PI / 2), body = bodies(city.buildings, page ? 260 : 620), far = (t) => hypot(...yard(t)), seen = (l) => (page ? l.filter((t) => far(t) < 280) : l) /* cars and lamps on foot */, trees = [...streets.trees, ...put(further)]; if (page) trees.sort((a, b) => far(a) - far(b)); // the near ones first, and before the walls behind them
  const town = new THREE.Group(), add = (g, m, o) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = o; x.matrixAutoUpdate = false; town.add(x); return x; }; // after the rooms, so that only what shows through the glass is worked out
  const near = (c) => { if (!page) return hypot(c[0] - city.tower.x, c[1] - city.tower.z) < 60; const p = yard(c); return hypot(...p) < 80; }, all = seen(put(streets.cars)); for (const fine of [true, false]) add(many(carShape(fine), all.filter((c) => near(c) === fine)), cars, 1); /* the full shape only where it can be told apart */ add(many(post(), seen(put(streets.lamps))), lamps, 1); const wood = many(flat4, trees); add(body, walls, 2); add(wood, green, page ? 1.5 : 3); add(plane, land, page ? 4 : -9); town.matrixAutoUpdate = false; town.small = town.children.filter((o) => o.renderOrder === 1);

  // once, after the first stand(): a flat always faces the same way. The height under which the sun does not reach, over the whole town: every step looks twice as far towards the sun as the one before
  town.shade = async (run) => {
    if (play) { await run(() => play.shine(sun.clone().applyMatrix3(U.uTurnN.value.clone().transpose()).applyAxisAngle(new THREE.Vector3(0, 1, 0), -r0))); await run(() => play.sky()); }
    let s, cam, a, b, d, l, tan, full, m; await run(() => {
    const rt = () => new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }); a = rt(); b = rt(); s = new THREE.Scene(); cam = new THREE.Camera(); d = sun.clone().applyMatrix3(U.uTurnN.value.clone().transpose()); l = hypot(d.x, d.z); tan = d.y / l; const blend = { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, side: THREE.DoubleSide };
    const over = (g, at, h) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...blend, vertexShader: `attribute vec3 aLook; attribute vec4 aAt; varying vec2 vQ; varying float vH; void main() { vQ = position.xy; ${at} }`, fragmentShader: `varying vec2 vQ; varying float vH; void main() { ${h} }` })); m.frustumCulled = false; s.add(m); };
    const self = BLADES.map((t) => { const r = city.tower.rotY; return { h: level(t.top + 1), pts: [[t.x0, t.z0], [t.x1, t.z0], [t.x1, t.z1], [t.x0, t.z1]].map(([x, z]) => [x * cos(r) + z * sin(r), z * cos(r) - x * sin(r)]) }; }), roof = 'vH = aLook.x; gl_Position = vec4(position.xz / ' + WIDE + '., 0., 1.);';
    for (const g of [page?.shade ? bodies(page.shade(city.buildings)) : body, bodies(self)]) over(g, roof, 'gl_FragColor = vec4(vH, vH, 0., 1.);');
    over(wood, `vH = aAt.z; gl_Position = vec4((aAt.xy + position.xy * aAt.z * .46) / ${WIDE}., 0., 1.);`, 'float q = length(vQ), n = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.99, 78.2))) * 43758.5); if (q > .72 + .28 * n || n > .86) discard; gl_FragColor = vec4(0., vH * (1. - .3 * q * q), 0., 1.);');
    over(many(flat4, put(streets.cars)), `float c = cos(aAt.z), e = sin(aAt.z); vec2 p = position.xy * vec2(2., .82); vH = 1.3; gl_Position = vec4((aAt.xy + vec2(p.x * e - p.y * c, p.x * c + p.y * e)) / ${WIDE}., 0., 1.);`, 'gl_FragColor = vec4(0., vH, 0., 1.);');
    m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() }, f: { value: 0 } }, vertexShader: 'varying vec2 vU; void main() { vU = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; uniform vec2 d; uniform float f; varying vec2 vU; void main() { gl_FragColor = max(texture2D(t, vU), texture2D(t, vU + d) - f); }' }); full = new THREE.Scene(); const tri = new THREE.Mesh(flat4, m); tri.frustumCulled = false; full.add(tri);
    }); // its shaders are made beside everything else, then it is drawn in one go
    let wait; await run(() => { const was = renderer.getRenderTarget(); renderer.setRenderTarget(a); wait = Promise.all([renderer.compileAsync(s, cam), renderer.compileAsync(full, cam)]); renderer.setRenderTarget(was); }); await wait;
    await run(() => {
    const was = renderer.getRenderTarget(), clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(); renderer.setClearColor(0, 0); renderer.setRenderTarget(a); renderer.clear(); renderer.render(s, cam);
    for (let k = 0, step = 2 * WIDE / N; step < 420; k++, step *= 2) { m.uniforms.t.value = a.texture; m.uniforms.d.value.set(d.x / l, d.z / l).multiplyScalar(step / (2 * WIDE)); m.uniforms.f.value = step * tan; renderer.setRenderTarget(b); renderer.render(full, cam); [a, b] = [b, a]; }
    renderer.setRenderTarget(was); renderer.setClearColor(clear, alpha); b.dispose(); m.dispose(); s.children.forEach((c) => c.material.dispose()); U.uShade.value = a.texture; });
  };
  // the children's playground, only for a flat that looks out over it. Its axes are the tower's, the sun is the one of this flat
  const yardLight = `${LIT}
    float pgFar(vec3 p) { p.xz += vec2(${PLAY.x}., ${PLAY.z}.); return sunAt(vec3(p.x * ${cos(r0).toFixed(5)} + p.z * ${sin(r0).toFixed(5)}, p.y + .5, p.z * ${cos(r0).toFixed(5)} - p.x * ${sin(r0).toFixed(5)}), 0); }
    vec3 pgEnv(vec3 d, float rough) { d = uTurnN * vec3(d.x * ${cos(r0).toFixed(5)} + d.z * ${sin(r0).toFixed(5)}, d.y, d.z * ${cos(r0).toFixed(5)} - d.x * ${sin(r0).toFixed(5)}); return mirror(normalize(d), 3. + rough * 3.); }
    vec4 pgOut(vec3 c, float a, vec3 w, float ground) { return linearToOutputTexel(vec4(veiled(c * .62, w) * uGain, a)); }`;
  let play = null; const garden = () => { const m = new THREE.Matrix4().makeRotationY(r0).multiply(new THREE.Matrix4().makeTranslation(PLAY.x, 0, PLAY.z)); // seen, if the ray to some part of its rim leaves the window less than 70 degrees off straight out
    let best = 0; for (let i = 0; i < 24; i++) { const p = new THREE.Vector3(cos(i * PI / 12) * PLAY.path[1], 0, sin(i * PI / 12) * (PLAY.path[1] - 5)).applyMatrix4(m).applyMatrix4(town.matrix); best = max(best, -p.z / hypot(p.x, p.y, p.z)); } if (best < .34) return;
    play = playground(renderer, { uniforms: U, head: yardLight, toned: false }, { low }); play.U.pgSunCol.value.set(3.7, 2.45, 1.38); play.U.pgSkyCol.value.set(.72, .77, .85); play.U.pgEarth.value.set(.1, .08, .06);
    for (const [k, o] of Object.entries(play.parts)) { o.renderOrder = k === 'ground' ? -8 : 2; o.matrixAutoUpdate = false; o.matrix.copy(m); town.add(o); } };
  // the tower's own storeys over the hall, as you see them from the street: dark glass, a pale band at every floor and bronze fins, nothing more. Only the lobby has them: from a flat you see out, not up. And a garden, which is open to the side, the block next to it, from the street up
  const above = (blades = BLADES, low0 = 6.5, back = 1) => { const have = town.children.length, pos = [], nor = [], at = [], idx = [], r = city.tower.rotY, turn = (x, z) => [x * cos(r) + z * sin(r), z * cos(r) - x * sin(r)], quad = (p, q, n, y0, y1, u, v) => { const i = pos.length / 3, N = turn(...n); for (const [c, y, w] of [[p, y0, u], [q, y0, v], [q, y1, v], [p, y1, u]]) { const [x, z] = turn(...c); pos.push(x, y, z); nor.push(N[0], 0, N[1]); at.push(w, y); } idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    for (const b of blades) { const R = RAD, pts = [], top = level(b.top + 1) + 0.9; [[b.x1 - R, b.z1 - R], [b.x1 - R, b.z0 + R], [b.x0 + R, b.z0 + R], [b.x0 + R, b.z1 - R]].forEach(([x, z], c) => { for (let i = 0; i <= 5; i++) { const a = PI / 2 * (c + i / 5), n = [sin(a), cos(a)]; pts.push([x + n[0] * R, z + n[1] * R, ...n]); } });
      let u = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], l = hypot(q[0] - p[0], q[1] - p[1]), k = max(1, round(l / 1.5)), d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], n = [-d[1], d[0]], s = n[0] * p[2] + n[1] * p[3] < 0 ? -1 : 1; quad(p, q, [n[0] * s, n[1] * s], low0, top, u, u + k);
        for (let j = 0; j < k; j++, u++) if (u % 3 === 0) { const c = [p[0] + d[0] * l * j / k, p[1] + d[1] * l * j / k], o = [n[0] * s, n[1] * s], e = (a, b) => [c[0] + d[0] * a + o[0] * b, c[1] + d[1] * a + o[1] * b]; quad(e(-0.085, 0.4), e(0.085, 0.4), o, low0, top, -9, -9); for (const f of [-1, 1]) quad(e(f * 0.085, 0), e(f * 0.085, 0.4), [d[0] * f, d[1] * f], low0, top, -9, -9); } });
      const m = pos.length / 3; [[(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2], ...pts].forEach((p) => { const [x, z] = turn(p[0], p[1]); pos.push(x, low0, z); nor.push(0, -1, 0); at.push(-20, 6.5); }); pts.forEach((_, i) => idx.push(m, m + 1 + i, m + 1 + (i + 1) % pts.length)); } // and the underside, plain plaster where the bent glass leaves the corners of the soffit open
    quad([-1.05, 4.06 * back], [1.05, 4.06 * back], [0, back], low0 - 0.18, level(39), 0.3, 1.7); // not lower: the raised oval in the lobby's ceiling is under it
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 2)); g.setIndex(idx);
    add(g, mat('attribute vec2 aAt; varying vec3 vP, vN, vW; varying vec2 vAt; void main() { vP = position; vN = normal; vAt = aAt; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', `varying vec3 vP, vN, vW; varying vec2 vAt;
      void main() { vec3 N = normalize(uTurnN * vN), V = normalize(vW - cameraPosition); float s = sunAt(vP + vN * 1.1, 0); vec3 col;
        if (vAt.x < -5.) col = vAt.x < -15. ? vec3(.36, .33, .28) * light(N, 0., .8) : vec3(.15, .118, .09) * light(N, s * .55, .8);
        else { vec2 w = fwidth(vAt) + 1e-4; float y = mod(vAt.y + .36, 3.3), band = smoothstep(-w.y, w.y, .4 - y) + smoothstep(3.3 - w.y, 3.3 + w.y, y), roofed = step(7., vAt.y) /* the lowest band is the roof's own edge */, j = abs(fract(vAt.x) - .5), bar = smoothstep(.482 - w.x, .482 + w.x, j) * min(1., .05 / w.x), room = h1(vec3(floor(vAt.x / 3.), floor((vAt.y + .36) / 3.3), 7.)), c = max(0., -dot(V, N)); vec3 R = reflect(V, N); R.y = max(R.y, .06);
          col = vec3(.022, .024, .026) * (.7 + .8 * room) + mirror(R, 3.) * (.2 + .5 * pow(1. - c, 4.)) * (.93 + .14 * h1(vec3(floor(vAt), 3.))); col = mix(col, vec3(.045, .04, .036), bar * .8); col = mix(col, vec3(.4, .36, .3) * light(N, s * .4, .85), min(1., band) * roofed); }
        gl_FragColor = vec4(veiled(col, vW), 1.); OUT; }`, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 8 /* the roof's edge lies in the plane of the glass */ }), 2); return town.children.slice(have); };
  // the walk's own axes: x to the right as you look out, z into the building, the origin at the left end of the front, c along it to the middle of the bay
  town.stand = (id, floor, c) => { // the lobby has its own floor and paving: the street lies a step below them, or the two would fight for the same height
    const b = bayOf(id, floor), r = city.tower.rotY, az = b.side + r, o = [sin(az), cos(az)], X = [b.x * cos(r) + b.z * sin(r), b.z * cos(r) - b.x * sin(r)], x = [-o[1], o[0]], z = [-o[0], -o[1]];
    town.matrix.set(x[0], 0, x[1], c - X[0] * x[0] - X[1] * x[1], 0, 1, 0, -level(floor) - (id === 'lobby' ? 0.06 : 0), z[0], 0, z[1], -0.3 - X[0] * z[0] - X[1] * z[1], 0, 0, 0, 1); U.uTurnN.value.setFromMatrix4(town.matrix); if (!town.over && id === 'lobby') town.over = above(); if (!town.over && id === 'garden') town.over = above(BLADES.filter((o) => o !== b.b), 0, b.side ? -1 : 1); if (!play) garden(); town.updateMatrixWorld(true); };
  town.paint = async (img, run) => { const S = img.width, n = img.height / S, data = new Uint8Array(S * S * 4 * n), c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true });
    for (let k = 0; k < n; k++) await run(() => { x.clearRect(0, 0, S, S); x.drawImage(img, 0, -k * S); data.set(x.getImageData(0, 0, S, S).data, k * S * S * 4); });
    await run(() => { const t = board(data, S, n); t.onUpdate = () => { t.image.data = null; }; renderer.initTexture(t); U.uFronts.value.dispose(); U.uFronts.value = t; }); };
  town.here = (k) => { town.visible = k > 0; for (const { material: m } of town.children) { m.blendAlpha = k; if (!m.alphaToCoverage) m.blending = k < 1 ? THREE.CustomBlending : THREE.NoBlending; } /* once it is all there, nothing is mixed: a hidden wall costs nothing */ }; // the playground: 0 shadows, 1 the town
  town.dispose = () => { U.uShade.value?.dispose(); U.uFronts.value.dispose(); for (const t of [ground, street, tree]) t.dispose(); };
  return town;
}
