// The four sets the watches stand in, and the ground between them. Millimetres, like the watch: these are small sets on a table, photographed.
// They light themselves: every surface has its own shader with the lamps of its room written in, so the watch's own light and shadows never touch them.
// The walk is Clerkenwell from the pavement down: a yard in the morning, the mail tunnel under it, the covered reservoir beside that, and the lamp store behind the reservoir's last arch.
import * as THREE from './vendor/three.module.min.js';
import { TAU, clamp, mix, smooth, slab, turned } from './shapes.js';
import { HANGS, STANDS, SIZE } from './cases.js';
import { letter } from './letters.js';
import { baked, files, whole, block as plinth, SLIM, STONE } from './stands.js';
const { sin, cos, PI, max, min, floor, abs } = Math;

export const HOME = [[0, 0, 0], [0, -190, 0], [240, -190, 0], [240, -190, -520]]; // where the watch hangs in each room
export const STAND = 165, LIFTED = 13; // how far the camera stands from it, and how much higher it hangs in an upright window, where the words lie below
export const halfHigh = (w, h) => max(27.5 * h / w, clamp(118 * h / w, 44, 54)); // half of what the camera sees at the watch, in mm. The watch is 54 mm tall, 41 wide: about half the height of a wide window, 73% of the width of a phone
const OVER = 28.6; // where the giant names stand, mm above the middle: just clear of the straps
export const upright = (w, h) => w / h <= 1.25 || w < 700; // the same limit as in home.css

const KIT = `
varying vec3 vP; varying vec3 vN; varying float vTag; varying vec2 vU;
uniform vec3 uEye, uPiece; uniform vec2 uFoot; uniform float uDim, uTime, uMirror, uLevel, uOn; uniform sampler2D uSeen; uniform mat4 uSeenM;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
const mat2 TURN=mat2(1.63,1.22,-1.22,1.63); // each finer layer is turned as well, or the squares of the grid show
float fbm(vec2 p){ float s=n2(p)*.5; p=TURN*p+7.; s+=n2(p)*.25; p=TURN*p+3.; s+=n2(p)*.125; return s+n2(TURN*p)*.0625+.03; }
vec3 lit(vec3 N, vec3 V, vec3 L, vec3 alb, float ro, float me){ float nl=max(dot(N,L),0.); vec3 H=normalize(L+V); float a=ro*ro, nh=max(dot(N,H),0.), d=nh*nh*(a*a-1.)+1., k=a*.5+.01, nv=max(dot(N,V),0.)+.02;
  vec3 F0=mix(vec3(.04),alb,me), F=F0+(1.-F0)*pow(1.-max(dot(V,H),0.),5.); return (alb*(1.-me)+F*min(a*a/(d*d),60.)*.25/(mix(nl,1.,k)*mix(nv,1.,k)))*nl; }
float edge(float d, float w){ return smoothstep(-w,w,d); }
float foot(vec3 P){ return 1.-.8*exp(-max(length(P.xz-uPiece.xz-uFoot)-14.,0.)*.42); } // the thin dark line where the stand meets the ground
float under(vec3 P, float r){ vec2 d=(P.xz-uPiece.xz+vec2(0.,22.))/vec2(r,r*1.25); return (1.-exp(-dot(d,d))*step(P.y,uPiece.y))*foot(P); } // the shade below the watch
vec4 seen(vec3 P, vec2 bend, float lod){ vec4 q=uSeenM*vec4(P,1.); vec4 c=textureLod(uSeen,q.xy/q.w*.5+.5+bend,lod); return vec4(c.rgb*c.rgb*(.3*c.rgb+.7),c.a); }
`;
const VERT = `attribute float tag; varying vec3 vP; varying vec3 vN; varying float vTag; varying vec2 vU;
void main(){ vU=uv; vec4 p=vec4(position,1.); vec3 n=normal;
#ifdef USE_INSTANCING
p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
#endif
vP=p.xyz; vN=n; vTag=tag; gl_Position=projectionMatrix*modelViewMatrix*p; }`;
const END = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.rgb+=(h2(gl_FragCoord.xy)-.5)/170.;`;

// ---------------------------------------------------------------- small helpers
const block = (x0, x1, y0, y1, z0, z1, b = 0.6) => slab([[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]], z0, z1, b);
const sheet = (w, h, x, y, z, rx = 0, ry = 0) => new THREE.PlaneGeometry(w, h).rotateX(rx).rotateY(ry).translate(x, y, z);
function shared(list) { // [geometry, tag] into one mesh with an index: a point is worked out once and not for each of its six triangles
  const g = new THREE.BufferGeometry(), t = [], ix = []; for (const [q, tag = 0] of list) { const at = t.length; for (const i of q.index?.array ?? Array(q.attributes.position.count).keys()) ix.push(at + i); for (let i = 0; i < q.attributes.position.count; i++) t.push(tag); }
  for (const n of ['position', 'normal']) { const a = new Float32Array(t.length * 3); let k = 0; for (const [q] of list) { a.set(q.attributes[n].array, k); k += q.attributes[n].array.length; } g.setAttribute(n, new THREE.BufferAttribute(a, 3)); }
  g.setAttribute('tag', new THREE.Float32BufferAttribute(t, 1)); g.setIndex(ix); list.forEach(([q]) => q.dispose()); return g;
}
function merge(list) { // [geometry, tag] into one mesh; tag tells a part from its neighbour
  list = list.map(e => { const [g, t = 0] = Array.isArray(e) ? e : [e]; return [g.index ? g.toNonIndexed() : g, t]; }); const n = list.reduce((s, [g]) => s + g.attributes.position.count, 0);
  const p = new Float32Array(n * 3), q = new Float32Array(n * 3), t = new Float32Array(n); let k = 0;
  for (const [g, tag] of list) { p.set(g.attributes.position.array, k * 3); q.set(g.attributes.normal.array, k * 3); t.fill(tag, k, k += g.attributes.position.count); g.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('tag', new THREE.BufferAttribute(t, 1)); return g;
}
const quadPass = (renderer, w, h, fragment, uniforms) => { // light that never changes is worked out once and kept as a picture
  const t = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: fragment, depthTest: false, toneMapped: false })); m.frustumCulled = false;
  renderer.setRenderTarget(t); renderer.render(m, new THREE.Camera()); renderer.setRenderTarget(null); m.geometry.dispose(); m.material.dispose(); return t;
};

// dust in the light: n specks in a box round a place, each on a slow path of its own
function motes(k, n, box, at, size, colour) {
  let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, p = [], q = []; for (let i = 0; i < n; i++) { const c = box.map(b => (r() - 0.5) * b), o = r(); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { p.push(...c); q.push(x, y, o); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('corner', new THREE.Float32BufferAttribute(q, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p, 3)); const v = a => `vec3(${a.map(x => x.toFixed(3))})`;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: k.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `attribute vec3 corner; uniform float uTime, uMirror; varying vec3 vC; void main(){ float o=corner.z*40.; vec3 b=${v(box)}, c=mod(position+vec3(sin(uTime*.11+o)*5.+uTime*.5,uTime*(.35+.3*corner.z)+sin(uTime*.17+o*2.)*2.,sin(uTime*.09+o*3.)*5.)+b*.5,b)-b*.5; vec3 e=1.-smoothstep(.36,.5,abs(c/b)); vC=vec3(corner.xy,e.x*e.y*e.z*(.45+.55*sin(uTime*(.5+corner.z)+o))*(1.-uMirror)); vec4 q=modelViewMatrix*vec4(c+${v(at)},1.); q.xy+=corner.xy*${size.toFixed(3)}*(.6+.9*fract(o)); gl_Position=projectionMatrix*q; }`,
    fragmentShader: `varying vec3 vC; uniform float uDim, uLamp; void main(){ gl_FragColor=vec4(${v(colour)}*max(0.,vC.z)*smoothstep(1.,0.,length(vC.xy))*uDim${k.u.uLamp ? '*uLamp' : ''},1.);\n#include <colorspace_fragment>\n}` })); m.frustumCulled = false; k.group.add(m);
}

// ---------------------------------------------------------------- the yard: stock brick and York stone in the morning, the sun over the left shoulder, a plane tree somewhere above. Blued letters, like the hands
const VIEW = `
uniform sampler2D uBake, uView; vec3 view(vec3 d, float lod){ return (exp2(textureLod(uView,vec2(.5+atan(d.x,-d.z)*.15915494,.5+asin(clamp(d.y,-1.,1.))*.31830989),lod).rgb*15.0335)-1.)/64.; }`; // the room itself, all round, as the metal shows it
const YARD = STONE + VIEW + `
const vec3 SUN=vec3(-.52,.6,.608); uniform sampler2D uShare, uLeaf;
float disc(vec3 P){ vec3 q=P-uPiece; q-=SUN*(q.z/SUN.z); vec2 a=abs(q.xy)-vec2(9.6,27.); return mix(.10,1.,smoothstep(-1.4,1.7,min(length(q.xy)-19.6,max(a.x,a.y)))); } // the shadow of the piece
// two boughs along the sun, a near one and one high up. So far from the wall a leaf has no edge any more: the sun draws round spots. Both move in the wind
float leaves(vec3 P){ vec2 p=(P.xy-SUN.xy*(P.z/SUN.z))/165.; float gust=.6+.4*sin(uTime*.31); vec2 s=gust*.010*vec2(sin(uTime*.83+p.y*7.),.6*sin(uTime*.61+p.x*8.+1.)); float near=texture2D(uLeaf,p+s,2.6).r, high=texture2D(uLeaf,p*.61+.37+s.yx*.8+gust*.01*sin(uTime*.37),3.4).r; return mix(1.,mix(.22,1.,near)*mix(.45,1.,high),smoothstep(.36,.62,n2(p*1.7+vec2(3.4,1.2)))); }`;
// the tree: leaves on twigs, drawn once. Black is shade. It repeats without a seam
function canopy() {
  const S = 1024, c = Object.assign(document.createElement('canvas'), { width: S, height: S }), x = c.getContext('2d', { willReadFrequently: true }); let n = 11; const r = () => (n = n * 16807 % 2147483647) / 2147483647; x.fillStyle = '#fff'; x.fillRect(0, 0, S, S); x.fillStyle = x.strokeStyle = '#000'; // no x.filter here: a blur on every leaf crashes the graphics process
  const tiled = draw => { for (const i of [-S, 0, S]) for (const j of [-S, 0, S]) { x.save(); x.translate(i, j); draw(); x.restore(); } };
  for (let b = 0; b < 17; b++) { let px = r() * S, py = r() * S, a = 0.5 + r() * 1.1; const twig = [[px, py]], on = [];
    for (let k = 0; k < 11; k++) { a += (r() - 0.5) * 0.5; px += cos(a) * 25; py += sin(a) * 25; twig.push([px, py]); on.push([px, py, a + (k % 2 ? 1 : -1) * (0.6 + r() * 0.5), 27 + r() * 20, 0.25 + r() * 0.17]); }
    tiled(() => { x.lineWidth = 2.6; x.beginPath(); twig.forEach(p => x.lineTo(...p)); x.stroke(); for (const [X, Y, t, l, w] of on) { x.save(); x.translate(X, Y); x.rotate(t); x.beginPath(); x.moveTo(3, 0); x.bezierCurveTo(l * 0.3, -l * w * 1.5, l * 0.75, -l * w, l * 1.12, 0); x.bezierCurveTo(l * 0.75, l * w, l * 0.3, l * w * 1.5, 3, 0); x.fill(); x.restore(); } }); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
// The yard is a photograph of a London mews (bake/yard2.py; who took it and its licence: README), thrown from where the eye rests on to what stands there: the ground, a wall on either side and the far end. So it is right to the dot from there, and near things still pass far ones when the camera sinks
function mews() {
  const F = -37, T = 600, E = -915, left = z => -92 - 0.227 * (z - 32.9), right = z => 71.4 - 0.2637 * (z - 10.1), p = [], N = 165, wall = x => [[x(N), F, N], [x(E), F, E], [x(E), T, E], [x(N), T, N]];
  for (const [a, b, c, d] of [wall(left), wall(right), [[-300, F, N], [500, F, N], [500, F, E], [-300, F, E]], [[-100, F, E], [500, F, E], [500, T, E], [-100, T, E]]]) p.push(...a, ...b, ...c, ...a, ...c, ...d);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g.translate(0, 0, -STAND);
}
// ---- What is no picture: a few leaves of the plane tree, grit, moss and grass round the stone, and the setts right before the camera, which come into sight when it sinks. As large as they are in the photograph
const SLICE = [0.453857421875, 0.39990234375]; // which part of the picture yard-s.webp is: where it begins, how wide (bake/yard2.py prints it)
const STREET = YARD + `uniform vec2 uTurn, uCut; uniform sampler2D uCast;
vec4 shot(vec3 P, float flat_){ vec3 e=P-vec3(0.,0.,165.); e.xz=vec2(e.x*uTurn.x+e.z*uTurn.y,e.z*uTurn.x-e.x*uTurn.y); if(flat_>.5&&e.z>-83.) e.z=-166.-e.z; /* nearer than the picture begins, the ground runs on turned round: under the setts */
  vec2 q=(e.xy*165./max(-e.z,.01)-vec2(-130.,-75.))/vec2(260.,131.); return vec4(texture2D(uBake,vec2((q.x-uCut.x)/uCut.y,q.y)).rgb*2.,texture2D(uShare,q).r); } // the photograph there, and how much of its light is sun
vec3 day(vec3 N, vec3 alb, float sun){ return alb*(vec3(1.35,1.02,.72)*max(dot(N,SUN),0.)*sun+vec3(.35,.40,.46)*(.6+.4*N.y)+vec3(.17,.12,.08)*(.5-.5*N.y)); } // the same light for what is not in the photograph
vec3 lost(vec3 P){ vec2 g=(P.xz-vec2(10.,-10.))/vec2(120.,100.)+.5; return vec3(1.-.9*textureLod(uCast,g,1.).r,1.-.62*textureLod(uCast,g,2.6).g,1.-.92*textureLod(uCast,g,3.4).b); } // the shadows of the small things, the dark where they touch the ground, the shadow of the stone
const vec3 GRIT=vec3(.47,.385,.29);`;
const NEAR = [102, 114]; // from here on, mm before the eye, the setts are real
// one sett: worn round at the edges. Its middle lies at 0, its top at 1
function sett() {
  const p = [], ix = [], ring = (a, y, c = 0.2) => p.push(a - c, y, -a, a, y, -a + c, a, y, a - c, a - c, y, a, -a + c, y, a, -a, y, a - c, -a, y, -a + c, -a + c, y, -a); ring(0.5, -1.5); ring(0.485, 0.45); ring(0.43, 0.85, 0.17); ring(0.3, 0.98, 0.12); p.push(0, 1.04, 0);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) { const a = r * 8 + i, b = r * 8 + (i + 1) % 8; if (r < 3) ix.push(a, a + 8, b, b, a + 8, b + 8); else ix.push(a, 32, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const dice = s => () => (s = s * 16807 % 2147483647) / 2147483647;
// a dry leaf: of a plane tree with five lobes, or a plain oval one. Its uv say where on the leaf a point lies
function leaf(r, plane) {
  const R = 7, A = 56, p = [], u = [], ix = [], [c1, c2, c3, bend] = [r() * TAU, r() * TAU, 0.10 + r() * 0.12, r() * 0.5 - 0.1], lobes = [[0, 1], [0.95, 0.86], [-0.95, 0.88], [1.95, 0.5], [-1.95, 0.52]];
  for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) {
    const a = i / A * TAU - PI, q = j / R; let l; if (plane) { l = 0.30; for (const [m, h] of lobes) { const d = abs(a - m); l = max(l, h * max(0, 1 - (d / 0.62) ** 1.5)); } l = max(l, 0.36 - 0.2 * max(0, abs(a) - 2.4)) * (1 + 0.07 * (i % 4 < 2 ? 1 : -1) * (l > 0.4 ? 1 : 0.3)); } else l = (0.86 / Math.hypot(cos(a), sin(a) / 0.56)) * (1 + 0.18 * max(0, cos(a)) ** 9) * (1 + 0.025 * (i % 2 ? 1 : -1));
    const e = q * l, x = e * cos(a), z = e * sin(a), rib = plane ? abs(sin(a * 1.62)) : min(1, abs(z) * 5);
    p.push(x, c3 * e * (0.25 + 0.95 * e) + 0.07 * e * rib + 0.10 * e * e * sin(2 * a + c1) + 0.05 * e * sin(5 * a + c2) + 0.5 * bend * max(0, x) ** 2, z); u.push(x, z); if (j < R && i < A) { const n = j * (A + 1) + i; ix.push(n, n + 1, n + A + 1, n + 1, n + A + 2, n + A + 1); }
  }
  let n = p.length / 3; const s = plane ? 0 : -0.84; for (let i = 0; i < 8; i++) { const t = i / 7, x = s - t * 0.85, w = 0.022 + 0.018 * t ** 6, y = 0.02 + 0.32 * t * t * (c3 + 0.4), z = 0.16 * sin(t * 2 + c1) * t; for (const [dy, dz] of [[w * 1.4, 0], [-w * 0.6, w], [-w * 0.6, -w]]) { p.push(x, y + dy, z + dz); u.push(9, 9); } if (i) for (let m = 0; m < 3; m++) { const a = n + (i - 1) * 3 + m, b = n + (i - 1) * 3 + (m + 1) % 3; ix.push(a, b, a + 3, b, b + 3, a + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const LEAVES = [[23.9, 3.4, 2.5, 2.5, 1], [28.3, -1.6, 0.5, 2.0, 0], [-21.4, -4.4, 4.0, 2.4, 1], [-24.6, 3.6, 1.1, 1.7, 0], [-8.5, 9.5, 5.4, 2.1, 1], [36.5, 13.5, 3.5, 2.3, 1], [-33, -26, 0.4, 2.4, 1], [39, -33, 2.0, 2.2, 1], [-41, 11, 5.9, 1.9, 0], [14.5, 21, 1.9, 1.8, 0], [51, -8, 4.4, 2.2, 1]]; // right, before, how it is turned, how large, of a plane tree. The first one stirs in the wind
const STIRS = [23.9, 3.4];
function* litter() { // all in one: grit 0, leaves 1, grass 2, moss 3, the leaf that stirs 5. After the point: what makes each of them different
  const r = dice(4711), list = [], F = -37, up = new THREE.Vector3(0, 1, 0), put = (g, tag) => { if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); list.push([g.index ? g.toNonIndexed() : g, tag]); };
  for (const [i, [x, z, a, s, plane]] of LEAVES.entries()) { const g = leaf(r, plane).scale(s, s, s).rotateX((r() - 0.5) * 0.3).rotateZ((r() - 0.5) * 0.24).rotateY(a); g.computeBoundingBox(); g.translate(x, F + 0.03 - g.boundingBox.min.y * 0.9, z); put(g, (i ? 1 : 5) + (plane ? 0 : 0.5) + r() * 0.49); if (i % 3 === 2) yield; }
  const foot = () => { const e = r(); return e < 0.45 ? [[-15.5, -6, 3.5, 17][floor(r() * 4)] + (r() + r() + r() - 1.5) * 5, 0.4 + r() * r() * 2.6] : e < 0.7 ? [-18.8 - r() * r() * 2.4, -r() * 28] : e < 0.92 ? [22.9 + r() * r() * 2.6, -r() * 28] : [mix(-34, 46, r()), mix(-26, 30, r())]; }; // where the wind and the broom leave it: along the stone
  for (let i = 0; i < 74; i++) { const [x, z] = foot(), s = 0.07 + 0.36 * r() ** 4, g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, n = g.attributes.normal, seed = r() * 40; for (let j = 0; j < p.count; j++) { const [a, b, c] = [p.getX(j), p.getY(j), p.getZ(j)], w = 1 + 0.20 * sin(a * 3.1 + seed) + 0.17 * sin(b * 4.3 + c * 2.7 + seed * 1.7); p.setXYZ(j, a * w, b * w, c * w); n.setXYZ(j, a, b, c); } const own = n.clone(); g.computeVertexNormals(); for (let j = 0; j < p.count; j++) { V1.fromBufferAttribute(g.attributes.normal, j).multiplyScalar(0.8).add(V2.fromBufferAttribute(own, j)).normalize(); g.attributes.normal.setXYZ(j, V1.x, V1.y, V1.z); }
    g.scale(s * (1 + r() * 0.5), s * (0.55 + r() * 0.3), s).rotateY(r() * 6).translate(x, F + s * 0.32, z); put(g, r() * 0.98); if (i % 16 === 15) yield; }
  for (const [x, z, n, tall] of [[-18.3, 0.7, 15, 3.1], [-15.9, 0.8, 7, 1.7], [23.1, -4.6, 13, 2.6], [23.0, -16, 9, 2.2], [11.2, 0.75, 8, 1.6], [-19.2, -19, 11, 2.8], [-27.5, 13, 6, 1.4], [30.5, 7.4, 6, 1.3]]) for (let i = 0; i < n; i++) { // grass: narrow blades that bend over
    const a = r() * TAU, l = tall * (0.45 + 0.55 * r()), w = 0.07 + 0.05 * r(), lean = 0.25 + r() * 0.75, X = x + (r() - 0.5) * 1.5, Z = z + (r() - 0.5) * 0.7, p = [], u = [], at = t => [X + cos(a) * lean * l * t * t, F - 0.1 + l * (t - 0.32 * lean * t * t), Z + sin(a) * lean * l * t * t], side = t => w * (1 - t ** 2.2);
    for (let j = 0; j < 5; j++) { const [s, t] = [j / 5, (j + 1) / 5], [A, B] = [at(s), at(t)], q = (P, m, v) => { p.push(P[0] - sin(a) * m * side(v), P[1], P[2] + cos(a) * m * side(v)); u.push(v, m); }; q(A, -1, s); q(B, 1, t); q(A, 1, s); if (j < 4) { q(A, -1, s); q(B, -1, t); q(B, 1, t); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); put(g, 2 + r() * 0.98); } yield;
  for (let i = 0; i < 58; i++) { const e = i / 58, [x, z] = e < 0.4 ? [mix(-18, -3, r() ** 1.4), 0.35 + r() * 0.35] : e < 0.55 ? [mix(9, 22, r()), 0.35 + r() * 0.3] : e < 0.8 ? [22.75 + r() * 0.35, mix(-24, -1, r())] : [-18.75 - r() * 0.3, mix(-26, -1, r())], s = 0.22 + 0.42 * r() * r(); // moss: low cushions in the corner between stone and street
    const g = new THREE.IcosahedronGeometry(1, 2), n = g.attributes.normal, p = g.attributes.position; for (let j = 0; j < p.count; j++) { n.setXYZ(j, p.getX(j), p.getY(j) * 1.6, p.getZ(j)); const w = 1 + 0.16 * sin(p.getX(j) * 7 + i) * sin(p.getZ(j) * 8 + i * 2) + 0.10 * sin(p.getY(j) * 11 + i); p.setXYZ(j, p.getX(j) * w, p.getY(j) * w, p.getZ(j) * w); } g.scale(s * (1 + r()), s * 0.5, s * 0.8).rotateY(e < 0.55 ? (r() - 0.5) * 0.4 : 1.57).translate(x, F, z); put(g, 3 + r() * 0.98); if (i % 16 === 15) yield; }
  const g = merge(list.map(([q, t]) => [q.clone(), t])), uv = new Float32Array(g.attributes.position.count * 2); let o = 0; for (const [q] of list) { uv.set(q.attributes.uv.array, o); o += q.attributes.uv.array.length; q.dispose(); } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
// what the sun and the sky do not reach on the ground: drawn once, looking along the sun (red the small things, blue the stone) and straight down (green)
function shades(r, small, stone, along = 'vec2(-.52,.608)/.6', down = '37.') {
  const t = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), scene = new THREE.Scene(), all = [[small, [1, 0, 0], 1], [small, [0, 1, 0], 0], [stone, [0, 0, 1], 1]].map(([g, colour, sun]) => new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { colour: { value: new THREE.Vector3(...colour) }, sun: { value: sun } }, // one program for the three
    vertexShader: `uniform float sun; void main(){ vec3 p=position; p.xz-=${along}*max(p.y+${down},0.)*sun; gl_Position=vec4((p.xz-vec2(10.,-10.))/vec2(60.,50.),0.,1.); }`, fragmentShader: 'uniform vec3 colour; void main(){ gl_FragColor=vec4(colour,1.); }' })));
  for (const o of all) { o.frustumCulled = false; scene.add(o); } scene.background = new THREE.Color(0); r.setRenderTarget(t); r.render(scene, new THREE.Camera()); r.setRenderTarget(null); all.forEach(o => o.material.dispose()); return t;
}
function* yard(k) {
  const { light, top, block: stone, rest: [share, view] } = k.baked, tree = canopy(); yield; light.anisotropy = 8; k.keep(light, top, share, view, tree); const u = Object.assign(k.u, { uBake: { value: light }, uShare: { value: share }, uLeaf: { value: tree }, uView: { value: view }, uTurn: { value: new THREE.Vector2(1, 0) }, uCut: { value: new THREE.Vector2(...(SLIM ? SLICE : [0, 1])) }, uCast: { value: null } }); for (const t of [light, share, tree, view, top]) { k.r.initTexture(t); yield; }
  const small = yield* litter(), dark = shades(k.r, small, stone); k.keep(dark); u.uCast.value = dark.texture; yield;
  // walls, paving and sky carry their finished light. uShare: how much of it is sun, so that the tree, the piece and what lies about can take that part away
  const place = mews(), set = k.add(place.clone(), `float down=step(.5,abs(N.y)); vec4 s=shot(vP,down); vec3 c=s.rgb, dark=down>.5?lost(vP):vec3(1.); c*=1.-s.a*(1.-mix(1.,leaves(vP),(1.-down)*smoothstep(-150.,-40.,vP.z))*disc(vP)*min(dark.x,dark.z));
    if(down>.5){ if(vP.z>45.){ float d=165.-vP.z+(n2(vP.xz*.45)-.5)*7., bare=smoothstep(${NEAR[1].toFixed(1)},${NEAR[0].toFixed(1)},d), moss=smoothstep(.66,.80,n2(vP.xz*.21+3.)+.22*n2(vP.xz*1.7)-.08); vec3 g=GRIT*(.45+.5*fbm(vP.xz*2.6)+.35*n2(vP.xz*9.)); g=mix(g,vec3(.150,.155,.060)*(.6+.9*n2(vP.xz*6.)),moss*.85); c=mix(c,g*.95,bare); } c*=beside(vP)*dark.y; }`, STREET, { sides: true }); yield;
  // the setts before the camera: rows across the street, no two alike. Where the photograph takes over they sink into it and take its colour
  const r = dice(97), rows = []; for (let d = 4, odd = 0; d < NEAR[1] + 6; odd++) { const deep = 2.1 + r() * 0.5; for (let x = -(12 + d * 0.8) - r() * 4; x < 12 + d * 0.8;) { const w = 2.7 + r() * 1.7; rows.push([x + w / 2, STAND - d - deep / 2 + (r() - 0.5) * 0.16, w - 0.28 - r() * 0.14, deep - 0.25 - r() * 0.14, 0.22 + r() * 0.15 - 0.66 * smooth(NEAR[0] - 3, NEAR[1] + 3, d + (r() - 0.5) * 9), (r() - 0.5) * 0.05, (r() - 0.5) * 0.10, (r() - 0.5) * 0.07, r()]); x += w; } d += deep; }
  yield; const one = sett(); one.setAttribute('tag', new THREE.InstancedBufferAttribute(new Float32Array(rows.map(q => q[8])), 1)); one.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(66), 2));
  const plain = k.add(one, `float d=165.-vP.z, t=smoothstep(${(NEAR[0] - 5).toFixed(1)},${(NEAR[1] - 2).toFixed(1)},d+(fract(vTag*7.3)-.5)*8.), h=vP.y+37., grain=fbm(vP.xz*3.1+vTag*50.), speck=n2(vP.xz*13.+vTag*9.);
    vec3 own=mix(mix(vec3(.292,.238,.198),vec3(.358,.300,.248),fract(vTag*13.7)),vec3(.285,.250,.224),step(.80,vTag)); own*=.66+.5*grain+.24*speck; N=normalize(N+.42*vec3(n2(vP.xz*2.3+vTag*30.)-.5,0.,n2(vP.xz*2.3+vTag*30.+17.)-.5)); float sun=disc(vP)*smoothstep(-.16,.12,h);
    vec3 c=day(N,own,sun)*mix(.62,1.,smoothstep(-.12,.2,h))+lit(N,V,SUN,vec3(.04),.52+.2*grain,0.)*vec3(1.35,1.02,.72)*sun*.9; c=mix(c,GRIT*(.8+.4*grain),.85*smoothstep(.2,.03,h)); vec4 s=shot(vP,1.); c=mix(c,s.rgb,t);`, STREET);
  plain.material.vertexShader = VERT.replace('n=mat3(instanceMatrix)*n;', 'mat3 im=mat3(instanceMatrix); n=im*(n/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])));'); // they are flat: a stretched shape needs its normals the other way round
  const setts = new THREE.InstancedMesh(one, plain.material, rows.length); setts.castShadow = setts.receiveShadow = false; setts.frustumCulled = false; k.group.remove(plain); k.group.add(setts); yield;
  const lie = new THREE.Object3D(), lay = a => rows.forEach(([x, z, w, l, h, rx, ry, rz], i) => { const X = x, Z = z - STAND; lie.position.set(X * cos(a) + Z * sin(a), -37 + h * 0.5 - 0.15, -X * sin(a) + Z * cos(a) + STAND); lie.rotation.set(rx, ry + a, rz); lie.scale.set(w, max(0.05, 0.15 + h * 0.5), l); lie.updateMatrix(); setts.setMatrixAt(i, lie.matrix); });
  // leaves, grit, grass, moss
  const lies = k.add(small, `float kind=floor(vTag), own=fract(vTag); if(kind>4.) kind=1.; float sun=disc(vP); vec3 c, alb;
    if(kind<.5){ alb=mix(vec3(.17,.145,.12),vec3(.34,.29,.235),own*own)*(.7+.6*n2(vP.xz*7.+vP.y*5.)); c=day(N,alb,sun)*mix(.5,1.,smoothstep(-37.05,-36.8,vP.y)); }
    else if(kind<1.5){ bool plane=own<.5; float hue=fract(own*2.); vec2 p=vU; float edge_, rib=0., a=atan(p.y,p.x), l=length(p), side; vec2 ax=vec2(1.,0.);
      if(plane){ float m=a>.475?(a>1.45?1.95:.95):a<-.475?(a<-1.45?-1.95:-.95):0.; ax=vec2(cos(m),sin(m)); } float along=dot(p,ax), off=abs(p.x*ax.y-p.y*ax.x); rib=smoothstep(.030,.008,off/(1.25-.6*along)); float v=fract((along-off*.85)*(plane?6.5:7.5)+(plane?0.:.3)); rib=max(rib,.62*smoothstep(.13,.02,abs(v-.5))*smoothstep(.55,.2,off)); edge_=smoothstep(.35,1.,l);
      alb=mix(mix(vec3(.33,.185,.085),vec3(.40,.285,.135),smoothstep(.1,.6,hue)),vec3(.225,.130,.075),smoothstep(.45,.9,hue)); float blot=n2(p*3.1+own*70.)*.6+n2(p*9.+own*30.)*.4; alb*=.62+.72*blot; alb=mix(alb,alb*vec3(.55,.46,.42),smoothstep(.45,.9,edge_*.7+blot*.45)); alb=mix(alb,alb*1.35+vec3(.05,.035,.012),rib*.75); if(vU.x>5.) alb=vec3(.27,.15,.07);
      N=normalize(N+.35*rib*vec3(ax.y,0.,-ax.x)*sign(p.y+.001)+.3*vec3(n2(p*11.+own*9.)-.5,0.,n2(p*11.+own*9.+5.)-.5)); float thin=max(dot(-N,SUN),0.); if(!gl_FrontFacing) alb=mix(alb,vec3(dot(alb,vec3(.4)))*vec3(1.1,.95,.75),.35)*1.12; c=day(N,alb,sun)+alb*alb*vec3(2.4,1.7,.8)*thin*sun+lit(N,V,SUN,vec3(.04),.45,0.)*vec3(1.35,1.02,.72)*sun*.6; }
    else if(kind<2.5){ alb=mix(vec3(.10,.150,.030),vec3(.235,.235,.075),own*.7+.4*vU.x*vU.x)*(.8+.35*step(0.,vU.y)); c=day(N,alb,sun)*mix(.35,1.,smoothstep(0.,.45,vU.x))+alb*vec3(.8,.85,.3)*max(dot(-N,SUN),0.)*sun; }
    else { float f=n2(vP.xz*16.+own*20.)*.6+n2(vec2(vP.x*33.,vP.y*33.+vP.z*31.))*.4; alb=mix(vec3(.060,.076,.024),vec3(.165,.172,.058),f*f*1.25+.15*own); N=normalize(N+.9*vec3(f-.5,.2,n2(vP.zx*18.)-.5)); c=day(N,alb,sun)*mix(.45,1.,smoothstep(-37.,-36.7,vP.y)); }`, STREET, { sides: true });
  // the wind: the grass bends, and one leaf lifts a little on its stalk. The time stands still for whoever asked for less movement
  lies.material.vertexShader = VERT.replace('void main(){', 'uniform float uTime; void main(){').replace('vP=p.xyz;', `float gust=.6+.4*sin(uTime*.31); gust*=gust; if(tag>4.9){ float a=gust*(.13+.06*sin(uTime*4.7)+.035*sin(uTime*7.9+1.)); vec2 d=vec2(${cos(2.5).toFixed(4)},${(-sin(2.5)).toFixed(4)}); vec3 o=vec3(${STIRS[0].toFixed(2)},-37.,${STIRS[1].toFixed(2)})-vec3(d.x,0.,d.y)*1.9, q=p.xyz-o; float w=dot(q.xz,d), e=w*cos(a)-q.y*sin(a); if(w>0.){ p.xyz=o+vec3(q.x+d.x*(e-w),w*sin(a)+q.y*cos(a),q.z+d.y*(e-w)); } } else if(tag>=2.&&tag<3.) p.xz+=uv.x*uv.x*gust*vec2(.16,-.10)*sin(uTime*2.1+position.x*3.+tag*9.); vP=p.xyz;`);
  // an upright window sees only a slice of it: there it is turned about the eye until the menu has the sky behind it. A phone turned on its side then needs the whole picture
  let asked = !SLIM; k.fit = (w, h) => { const a = upright(w, h) ? -clamp(0.187 + (halfHigh(w, h) * w / h - 27.5) * 0.0056, 0.187, 0.25) : 0; u.uTurn.value.set(cos(a), sin(a)); set.geometry.copy(place.clone().rotateY(a).translate(0, 0, STAND)); set.geometry.setAttribute('tag', new THREE.BufferAttribute(new Float32Array(24), 1)); lay(a); setts.instanceMatrix.needsUpdate = true;
    if (!asked && w / h > 0.7) { asked = true; whole('yard').then(t => { t.anisotropy = 8; k.keep(t); k.r.initTexture(t); u.uBake.value = t; u.uCut.value.set(0, 1); }).catch(() => { asked = false; }); } };
  plinth(k, 'yard', '');
  k.word({ text: 'YARD', big: 17.5, z: -48, deep: 5 }, YARD, `
    float face=smoothstep(.6,.9,abs(N.z)), worn=n2(vP.xy*.35)*.6+n2(vP.xy*2.1)*.4; N=normalize(N+face*vec3((n2(vP.xy*.05)-.5)*.10,(vP.y-38.)*.030+(n2(vP.xy*.05+5.)-.5)*.10,0.)); // cut from thick sheet, blued like the hands, and a little hollow: the top of a letter shows the ground, its foot the sky
    float roll=n2(vec2(vP.x*5.,vP.y*.22))*.6+n2(vec2(vP.x*13.,vP.y*.5+4.))*.4-.5, heat=n2(vP.xy*.075+2.); vec3 R=reflect(-V,normalize(N+vec3(roll*.05*face,0.,0.))), alb=mix(vec3(.034,.050,.125),mix(vec3(.020,.042,.122),vec3(.052,.040,.118),smoothstep(.45,.95,heat)*.35),face)*(.90+.12*worn+.30*roll*face); // the fire leaves it deep blue, towards violet where it was hotter, and the lines of the rolling show
   
    float sun=leaves(vP); vec3 m=view(R,2.4+worn); vec3 c=m*alb*mix(1.3,3.9,smoothstep(.12,.62,dot(m,vec3(.3,.5,.2))))*mix(1.,.62+.62*smoothstep(47.,30.,vP.y),face)+lit(N,V,SUN,alb*2.4,.30+.10*worn,1.)*vec3(1.,.87,.68)*sun*3.4+alb*vec3(.20,.24,.30);`);
  motes(k, 36, [130, 70, 90], [0, 6, -15], 0.26, [0.60, 0.52, 0.36]);
}

// ---------------------------------------------------------------- the night post: the Post Office Railway under Mount Pleasant, lamps far off, water between the rails
// A photograph too (bake/night2.py), thrown from where the eye rests on to a tube, its floor and its far end
const NIGHT = STONE + VIEW + `
uniform float uLamp; /* how much light its lamps still give */ float flake(vec2 p){ return n2(p*.62+3.)*.86+n2(p*1.7+8.)*.14; } const vec3 LAMP=vec3(48.,29.,-131.), DEEP=vec3(-166.,46.,-355.), GLOW=vec3(1.,.66,.36), KEY=vec3(-.480,.527,.702);
float haze(vec3 l, float d, vec3 at){ vec3 a=at-uEye; float t=dot(a,l), h=sqrt(max(dot(a,a)-t*t,0.)+90.); return (atan((d-t)/h)+atan(t/h))/h; }
vec3 mist(vec3 c, vec3 P){ vec3 l=P-uEye; float d=length(l); l/=d; return (c+GLOW*(haze(l,d,LAMP)+haze(l,d,DEEP))*.07*(.7+.6*n2(vec2(P.x*.012+uTime*.05,P.y*.022+P.z*.006)))*uOn)*uLamp; }`; // damp air: round the lamps it glows
const TUNNEL = NIGHT + `uniform vec2 uCut; uniform sampler2D uCast;
vec3 shot(vec3 P){ vec3 e=P-vec3(0.,0.,165.); vec2 q=(e.xy*165./max(-e.z,.01)-vec2(-130.,-86.))/vec2(260.,146.), r=vec2((q.x-uCut.x)/uCut.y,q.y), o=max(abs(r-.5)-.5,0.); return texture2D(uBake,1.-abs(1.-mod(r,2.)),min(6.,o.y*110.)).rgb*exp(-2.2*o.x*uCut.y-16.*o.y); } // beyond its sides and above it the iron runs on turned round, above also softer and softer, and it gets dark
vec3 lost(vec3 P){ vec2 g=(P.xz-vec2(10.,-10.))/vec2(120.,100.)+.5; return vec3(1.-.6*textureLod(uCast,g,1.6).r,1.-.75*textureLod(uCast,g,2.2).g,1.-.7*textureLod(uCast,g,4.).b); }`;
const TUBE_SLICE = [0.322998046875, 0.41552734375]; // night-s.webp (bake/night2.py prints it)
function tube() { // wide where the camera falls into it and where the letters stand, then as narrow as the real one, which bears to the left
  const F = -38, A = 40, D = [64, 72, 82, 100, 130, 170, 205, 230, 260, 300, 350, 420, 510, 653], p = [], ix = [], W = A + 1;
  for (const d of D) { const e = smooth(205, 350, d), R = mix(mix(90, 114, smooth(64, 110, d)), 70, e), y = mix(14, 3, e), x = -0.245 * max(0, d - 135) * smooth(150, 300, d), a0 = Math.acos((F - y) / R); for (let i = 0; i <= A; i++) { const a = mix(-a0, a0, i / A); p.push(x + R * sin(a), y + R * cos(a), STAND - d); } }
  for (let j = 0; j < D.length - 1; j++) for (let i = 0; i <= A; i++) { const a = j * W + i, b = j * W + (i + 1) % W; ix.push(a, a + W, b, b, a + W, b + W); } // from the last point back to the first: the floor
  const c = (D.length - 1) * W; for (let i = 1; i < A; i++) ix.push(c, c + i, c + i + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const n = g.toNonIndexed(); n.computeVertexNormals(); return n;
}
// What is no picture: the two rails beside the piece, which run on from those in the photograph, what holds them, three old bolts, and grit and rust
const RAILS = [33, 51], SLOPE = 0.32, RISE = 36 / 38; // on the ground, as the photograph shows them: x at z = 0, and how it changes along z. The eye sees the tops of the rails, 2 mm up, so they stand that much nearer
const rail = (u, z) => [RISE * (u + SLOPE * z), STAND - RISE * (STAND - z)];
function* iron() { // rail 0, what holds it 1, loose bolts 2, grit and rust 3
  const F = -38, r = dice(1927), list = [], turn = Math.atan(SLOPE), half = [[0.85, 0], [0.85, 0.16], [0.24, 0.36], [0.2, 1.3], [0.5, 1.46], [0.5, 1.88], [0.42, 1.98], [0.22, 2.02]], cut = new THREE.Shape([...half, ...half.map(([x, y]) => [-x, y]).reverse()].map(q => new THREE.Vector2(...q)));
  const hex = (R, h, n = 6) => new THREE.CylinderGeometry(R * 0.94, R, h, n), at = (g, x, y, z) => g.translate(x, F + y, z);
  for (const u of RAILS) { const [x0, z0] = rail(u, -78), [x1, z1] = rail(u, 150); list.push([at(new THREE.ExtrudeGeometry(cut, { depth: Math.hypot(x1 - x0, z1 - z0), bevelEnabled: false }).rotateY(turn), x0, 0.12, z0), 0]);
    for (let z = -66; z < 100; z += 21) { const [x, w] = rail(u, z + r() * 3), put = (g, a, y, b) => list.push([at(g.translate(a, 0, b).rotateY(turn), x, y, w), 1 + r() * 0.9]); put(block(-1.9, 1.9, 0, 0.2, -1.1, 1.1, 0.06), 0, 0, 0); for (const s of [-1, 1]) { put(block(-0.45, 0.45, 0, 0.28, -0.55, 0.55, 0.08), s * 1.05, 0.2, 0); put(hex(0.34, 0.3).rotateY(r() * 6), s * 1.12, 0.62, 0); put(hex(0.16, 0.24, 8), s * 1.12, 0.86, 0); } } yield; }
  { const [x, z] = rail(RAILS[0], 31), put = (g, a, y, b) => list.push([at(g.translate(a, 0, b).rotateY(turn), x, y, z), 1.3]); for (const s of [-1, 1]) { put(block(-0.13, 0.13, 0.5, 1.35, -4.2, 4.2, 0.05), s * 0.36, 0.12, 0); for (const b of [-3.1, -1.1, 1.1, 3.1]) put(hex(0.3, 0.26).rotateZ(PI / 2).rotateX(r()), s * 0.6, 1.05, b); } } // where two rails meet: a plate on either side, four bolts
  for (const [x, z, a, l] of [[24.6, 6.5, 0.5, 3.6], [-25.2, 5.5, 2.3, 4.2], [26.6, 9.6, 1.9, 3.3]]) { const put = g => list.push([at(g.rotateZ(PI / 2 - 0.09).rotateY(a), x, 0.44, z), 2 + r() * 0.9]); put(hex(0.27, l, 12)); put(hex(0.55, 0.42).translate(0, l / 2, 0)); if (l > 3.5) put(hex(0.52, 0.4).rotateY(0.4).translate(0, -l * 0.28, 0)); } yield;
  for (let i = 0; i < 150; i++) { const e = r(), flat_ = r() < 0.4, [x, z] = e < 0.4 ? [-2 + (r() < 0.5 ? -1 : 1) * (21.8 + r() * r() * 5), -20 + r() * 24] : e < 0.7 ? [-24 + r() * 46, 0.3 + r() * r() * 7] : (([a, b]) => [a + (r() < 0.5 ? -1 : 1) * (1.1 + r() * r() * 3), b])(rail(RAILS[floor(r() * 2)], mix(-40, 60, r()))), s = 0.09 + 0.38 * r() ** 3, g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, o = r() * 40;
    for (let j = 0; j < p.count; j++) { const w = 1 + 0.24 * sin(p.getX(j) * 3.1 + o) + 0.2 * sin(p.getY(j) * 4.3 + p.getZ(j) * 2.7 + o); p.setXYZ(j, p.getX(j) * w, p.getY(j) * w, p.getZ(j) * w); } g.scale(s * (1 + r()), s * (flat_ ? 0.18 : 0.62), s * (0.8 + r() * 0.5)).rotateZ((r() - 0.5) * 0.4).rotateY(r() * 6); list.push([at(g, x, s * (flat_ ? 0.16 : 0.36), z), 3 + (flat_ ? 0.5 : 0) + r() * 0.49]); if (i % 40 === 39) yield; }
  const g = merge(list); g.computeVertexNormals(); return g;
}
function* night(k) {
  const { light, top, block: stone, rest: [view] } = k.baked; light.anisotropy = 8; k.keep(light, top, view); const u = Object.assign(k.u, { uLamp: { value: 1 }, uBake: { value: light }, uView: { value: view }, uCut: { value: new THREE.Vector2(...(SLIM ? TUBE_SLICE : [0, 1])) }, uCast: { value: null } }); for (const t of [light, view, top]) { k.r.initTexture(t); yield; }
  const small = yield* iron(), dark = shades(k.r, small, stone, 'vec2(-.91,1.33)', '38.'); k.keep(dark); u.uCast.value = dark.texture; yield;
  k.add(tube(), `vec3 c=shot(vP); if(vP.y<-37.9){ vec3 s=lost(vP); c*=beside(vP)*s.x*s.y*s.z; } c=mist(c,vP);`, TUNNEL, { sides: true }); yield;
  k.add(small, `float kind=floor(vTag), own=fract(vTag), h=vP.y+38., spot=fbm(vec2(vP.z*.9+own*30.,h*1.7)), fine=n2(vec2(vP.x*3.+vP.z*7.,h*8.+vP.x*5.)); vec3 alb=mix(vec3(.088,.058,.042),vec3(.050,.045,.045),smoothstep(.35,.7,spot))*(.6+.7*fine); float ro=.62, me=.35;
    if(kind<.5){ float worn=smoothstep(1.98,2.06,h)*smoothstep(.62,.5,abs(N.y-1.)+.0)*(.45+.55*smoothstep(.2,.6,n2(vP.xz*vec2(1.1,.12)))); alb=mix(alb,vec3(.36,.37,.39),worn*.9); ro=mix(ro,.26,worn); me=mix(me,1.,worn); N=normalize(N+vec3(n2(vP.xz*vec2(3.,.3))-.5,0.,n2(vP.xz*vec2(2.,.2)+7.)-.5)*.10); }
    else if(kind>2.5) alb=own>.5?vec3(.150,.066,.030)*(.5+.8*fine):vec3(.115,.108,.100)*(.6+.7*fine);
    vec3 way=LAMP-vP, R=reflect(-V,N); float near=2600./(dot(way,way)+2600.); vec3 c=alb*(vec3(.55,.72,.86)*max(dot(N,KEY),0.)*.75+vec3(.10,.125,.15)*(.6+.4*N.y))+(lit(N,V,normalize(way),alb,ro,me)*3.2*near+lit(N,V,normalize(DEEP-vP),alb,ro,me)*.22)*GLOW*uOn+view(R,1.5+ro*6.)*mix(vec3(.03),alb,me)*1.4;
    c*=mix(.35,1.,smoothstep(.0,.7,h))*beside(vP); c*=mix(1.,.45,smoothstep(50.,110.,vP.z)); if(kind<1.5) c=mix(c,shot(vP),smoothstep(-34.,-66.,vP.z)); c=mist(c,vP);`, TUNNEL, { sides: true }); yield;
  // a phone turned on its side needs the whole picture
  let asked = !SLIM; k.fit = (w, h) => { if (asked || w / h <= 0.7) return; asked = true; whole('night').then(t => { t.anisotropy = 8; k.keep(t); k.r.initTexture(t); u.uBake.value = t; u.uCut.value.set(0, 1); }).catch(() => { asked = false; }); };
  plinth(k, 'night', 'uniform float uLamp;', { level: 'uLamp' });
  // The water that stands on the floor, between the rails. This sheet only adds what the water mirrors, and is not there where it is dry
  k.add(sheet(130, 150, 10, -37.9, 15, -PI / 2), `vec2 p=vP.xz, h=vec2(.6,0.), a1=(p-vec2(31.,27.))/vec2(12.,17.), a2=(p-vec2(-15.,34.))/vec2(10.,15.); float u=p.x-.32*p.y, strip=max(smoothstep(10.5,7.,abs(u-21.5)),smoothstep(9.5,6.,abs(u+25.)));
    float w=.30*n2(p*.13+4.)+.16*n2(p*.5)+.05*n2(p*1.9)+.42*exp(-dot(a1,a1))+.40*exp(-dot(a2,a2))-.6*(1.-strip), pool=smoothstep(.47,.52,w), damp=smoothstep(.30,.50,w)*.12; if(pool+damp<.004) discard;
    float a=n2(p*.10+uTime*.05), b=n2((p+h)*.10+uTime*.05)-a, e=n2((p+h.yx)*.10+uTime*.05)-a; N=normalize(vec3(b*.05,1.,e*.05)); float nv=max(dot(N,V),0.), F=.02+.98*pow(1.-nv,5.);
    vec3 s=seen(vP,vec2(b*.10,e*.16),1.).rgb*.75+seen(vP,vec2(0.,.006),4.).rgb*.25; vec3 c=s*F*2.8*pool+seen(vP,vec2(0.),5.).rgb*damp*F*3.+(lit(N,V,normalize(LAMP-vP),vec3(0.),.12,0.)*.25+lit(N,V,normalize(DEEP-vP),vec3(0.),.12,0.)*.12)*GLOW*uLamp*(pool+damp*1.5); c*=beside(vP)*mix(.55,1.,under(vP,17.));`, NIGHT, { floor: true, glow: true }); yield;
  // enamel on sheet iron, like the plates of the lines above: fired by hand, so never flat; greyed by a hundred years of brake dust, and chipped down to the rust along its edges
  k.word({ text: 'NIGHT POST', big: 15.6, z: -34, deep: 3 }, NIGHT, `
    float face=smoothstep(.6,.9,N.z), n=fbm(vP.xy*.10), f=n2(vP.xy*1.9), run=smoothstep(.45,.85,fbm(vec2(vP.x*.42,vP.y*.045+3.))), spot=flake(vP.xy), soft=fwidth(spot)*.7+.02, chip=smoothstep(.875-soft,.875+soft,spot), rim=smoothstep(.79,.87,spot), lip=(flake(vP.xy+vec2(-.09,.12))-spot)*rim*face;
    N=normalize(N+face*vec3((n2(vP.xy*.07)-.5)*.22+(f-.5)*.02,(n2(vP.xy*.07+5.)-.5)*.22,0.)); vec3 alb=mix(vec3(.60,.615,.575),vec3(.47,.475,.43),n)*(1.-.34*run)*(.95+.10*f); alb*=1.-vec3(.10,.17,.24)*rim*rim; alb=mix(alb,vec3(.105,.062,.042)*(.6+.8*f),chip*.92); alb*=1.+clamp(lip*7.,-.6,.9); // the light comes from the upper left: that wall of a flake lies in shade, the other one catches it
    alb=mix(vec3(.16,.17,.17)*(.7+.6*n),alb,face);
    vec3 R=reflect(-V,N), q=vP-vec2(-30.,52.).xyy*vec3(1.,1.,0.); float pool=.52+.62*exp(-dot(q.xy,q.xy)/4200.), F=(.04+.96*pow(1.-max(dot(N,V),0.),5.))*(1.-chip); vec3 c=alb*(vec3(.80,.94,1.06)*1.22*max(dot(N,KEY),0.)*pool+vec3(.050,.064,.082))+view(R,1.5+f)*F*1.6+lit(N,V,KEY,vec3(0.),.30,0.)*vec3(.8,.94,1.)*.7*(1.-chip); c=mist(c,vP);`);
  k.mirror = -38; motes(k, 40, [110, 70, 110], [0, 8, -20], 0.24, [0.26, 0.32, 0.4]);
}

// ---------------------------------------------------------------- the reservoir: brick arches over still green water, daylight through one hatch
const WATER = STONE + `
uniform sampler2D uBake;
float wave(vec2 p){ return n2(p*vec2(.026,.070)+uTime*vec2(.05,.035))+.35*n2(p*vec2(.060,.19)-uTime*vec2(.05,.08))+.10*n2(p*vec2(.16,.52)+uTime*vec2(.09,-.12)); } // long low swells that lie across the view
float web(vec2 p){ float s=0.; for(int i=0;i<2;i++){ vec2 q=p*(i==0?.055:.093)+float(i)*4.; q+=1.3*vec2(n2(q*1.3+uTime*.22),n2(q.yx*1.3-uTime*.19)); float a=abs(n2(q*2.)-.5); s+=pow(1.-min(a*2.2,1.),9.); } return s*.5; }
const vec3 HATCH=vec3(24.,60.,-110.);
float pools(vec2 p){ vec2 a=p-HATCH.xz, b=p-vec2(-100.,-116.), d=p-vec2(100.,-196.); return exp(-dot(a,a)/1500.)*.8+exp(-dot(b,b)/2200.)+exp(-dot(d,d)/2200.)*.6; } // where the daylight falls into the water
vec3 day(vec3 P, vec3 N, vec3 V, vec3 alb, float ro){ vec3 l=HATCH-P; float d=dot(l,l); vec3 c=lit(N,V,normalize(l),alb,ro,0.)*vec3(1.,1.,.94)*15000./(d+2600.); vec3 f=vec3(-70.,74.,60.)-P; c+=lit(N,V,normalize(f),alb,ro,0.)*vec3(.86,.90,.86)*3400./(dot(f,f)+3000.); return c+alb*vec3(.060,.080,.070)*(.95-.45*N.y); }
// how far a place on the water is from the nearest fallen piece, and how far beside its picture in the water
const vec4 LIE[3]=vec4[3](vec4(-20.3,10.6,4.9,3.2),vec4(-11.4,12.2,2.7,3.2),vec4(-46.5,-64.,4.4,3.2)); const vec2 LAID[3]=vec2[3](vec2(.814,.581),vec2(.582,-.813),vec2(.878,.479)); // middle, half size, and the turn of each (FALLEN below)
vec2 fell(vec2 p){ vec2 d=vec2(99.); if(max(abs(p.x+17.)-20.,abs(p.y-20.)-26.)<0.||max(abs(p.x+46.5)-16.,abs(p.y+56.)-24.)<0.) for(int i=0;i<3;i++){ vec4 l=LIE[i]; vec2 q=p-l.xy, t=LAID[i], b=max(abs(vec2(q.x*t.x-q.y*t.y,q.x*t.y+q.y*t.x))-l.zw,0.); d=min(d,vec2(dot(b,b),max(abs(q.x)-dot(abs(t),l.zw),0.)+max(-q.y,0.)+max(q.y-18.,0.))); } return vec2(sqrt(d.x),d.y); } // most of the water is far from them all, and does not ask
// a drop falls from the vault every seven seconds: the ring it makes on the water
const vec2 DROP=vec2(29.,-24.); vec2 ring(vec2 p){ vec2 q=p-DROP; if(uTime==0.||dot(q,q)>2000.) return vec2(0.); float t=mod(uTime+4.,7.)-1., d=length(q), w=d-t*8.; return t<0.?vec2(0.):q/(d+.3)*sin(w*1.9)*exp(-w*w*.12-t*.75)*smoothstep(0.,.25,t); }`;
// What is no picture: two bricks broken off the ledge, a lump of the vault that came down beside the pier, and an old mooring ring in the ledge. No files: the bricks wear the faces of the ledge's own bricks, the lump a piece of the wall (uv below), each divided by the light that lies on it there
const FALLEN = [ // where, how large, how turned about y, z and x, where it is broken off, how the break leans
  { at: [-18.8, -35.7, 9.6], size: [13.6, 3.9, 6.5], turn: [0.62, 0.17, 0.10], gone: 3.6, slant: [0.5, 0.35], from: 0 },
  { at: [-9, -36.4, 15.5], size: [13.6, 3.9, 6.5], turn: [-0.95, -0.12, 0.16], gone: 8.2, slant: [-0.6, 0.3], from: 3 },
  { at: [-46.5, -34.7, -64], size: [9.4, 7.2, 6.4], turn: [0.5, -0.3, 0.12], ends: [1.6, 0, 1.2], from: 7 }];
const rough = (y, z, n) => sin(y * 1.3 + z * 0.9 + n) * 0.42 + sin(z * 2.1 - y * 1.1 + n * 2.3) * 0.26 + sin(y * 3.7 + z * 2.9 + n * 4.1) * 0.15 + sin(z * 5.3 - y * 4.1 + n) * 0.09;
// smooth where the surface bends, sharp where it breaks
function creased(p, u, t) {
  const at = new Map(), f = new Float32Array(p.length / 3), n = new Float32Array(p.length), key = i => floor(p[i] * 200 + 0.5) * 4e10 + floor(p[i + 1] * 200 + 0.5) * 2e5 + floor(p[i + 2] * 200 + 0.5);
  for (let i = 0; i < p.length; i += 9) { V1.fromArray(p, i + 3).sub(V2.fromArray(p, i)); const a = V1.clone(); V1.fromArray(p, i + 6).sub(V2); a.cross(V1).toArray(f, i / 3); for (const j of [i, i + 3, i + 6]) { const q = key(j); at.has(q) ? at.get(q).push(i / 3) : at.set(q, [i / 3]); } }
  for (let i = 0; i < p.length; i += 3) { const o = floor(i / 9) * 3, x = f[o], y = f[o + 1], z = f[o + 2], l = Math.hypot(x, y, z); V1.set(0, 0, 0); for (const q of at.get(key(i))) if (x * f[q] + y * f[q + 1] + z * f[q + 2] >= 0.8 * l * Math.hypot(f[q], f[q + 1], f[q + 2])) V1.add(V2.fromArray(f, q)); V1.normalize().toArray(n, i); }
  const g = new THREE.BufferGeometry(); for (const [name, a, w] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['tag', t, 1]]) g.setAttribute(name, new THREE.BufferAttribute(a, w)); return g;
}
function* fallen() {
  const P = [], U = [], T = [], put = (g, tag) => { g = g.index ? g.toNonIndexed() : g; P.push(...g.attributes.position.array); U.push(...g.attributes.uv.array); for (let i = 0; i < g.attributes.position.count; i++) T.push(tag(i)); };
  for (const { at, size: [w, h, d], turn, gone, slant, ends, from } of FALLEN) {
    const X = 22, Y = ends ? 12 : 8, Z = 12, g = new THREE.BoxGeometry(w, h, d, X, Y, Z).toNonIndexed(), p = g.attributes.position, u = g.attributes.uv, side = [Y * Z, Y * Z, X * Z, X * Z, X * Y, X * Y].flatMap((n, i) => Array(n * 6).fill(i)), r = ends ? 0.25 : 0.34;
    for (let i = 0; i < p.count; i++) {
      let [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)]; const s = side[i], wear = r * (1 + 1.5 * max(0, rough(a * 0.8 + from, b + c, 5))), q = [[a, w], [b, h], [c, d]].map(([v, l]) => clamp(v, wear - l / 2, l / 2 - wear)), e = [a - q[0], b - q[1], c - q[2]], l = Math.hypot(...e) || 1;
      a = q[0] + e[0] / l * wear + 0.05 * rough(b * 2 + a, c * 2, from); b = q[1] + e[1] / l * wear + 0.07 * rough(a * 0.7, c, from + 2); c = q[2] + e[2] / l * wear + 0.07 * rough(a * 0.7, b * 2, from + 4);
      const row = ends ? clamp(floor((h / 2 - b) / 2.4 + 1e-6), 0, 2) : 0, stop = ends ? w / 2 - ends[row] + rough(b * 2, c, from) * 0.45 : w / 2 - gone + b * slant[0] + c * slant[1] + rough(b * 0.8, c * 0.7, from) * 1.2; a = min(a, stop); if (ends) a = max(a, -w / 2 + [0.2, 2.2, 0.3][row] + rough(b * 2, c, from + 3) * 0.4);
      p.setXYZ(i, a, b, c); const [m, n] = s < 2 ? [c, b] : s < 4 ? [a, c] : [a, b];
      if (ends) u.setXY(i, (1573 + (m + w / 2) * 6.9) / 2560, 1 - (1515.6 + (3.6 - n) * 6.9) / 2560); else if (s === 2) u.setXY(i, 0.01654 * (a - 8.6) + 0.25643, 0.74618 - 0.00695 * (c - 4.2)); else if (s < 2) u.setXY(i, 0.2945 - 0.01654 * (n - 30.2), 0.25641 + 0.01654 * (m + 5.4)); else u.setXY(i, 0.01654 * (n * (s === 3 ? 0.55 : 1) - 30.2) + 1.22413, 0.21471 - 0.01654 * (m - 8.6));
    }
    put(g.rotateX(turn[2]).rotateZ(turn[1]).rotateY(turn[0]).translate(...at), i => ends ? 3 : side[i] === 2 ? 1 : side[i] === 0 ? 2 : 0); yield;
  }
  put(new THREE.TorusGeometry(1.75, 0.24, 8, 36).rotateX(-0.13).rotateY(0.16).translate(16.6, -32.55, -0.72), () => 4); put(new THREE.TorusGeometry(0.5, 0.2, 8, 16).rotateY(PI / 2).translate(16.6, -30.75, -0.95), () => 4); yield;
  return creased(new Float32Array(P), new Float32Array(U), new Float32Array(T));
}
function* reservoir(k) {
  const { room, light } = k.baked; k.keep(light, k.baked.top); k.u.uBake = { value: light }; k.r.initTexture(light); yield; k.r.initTexture(k.baked.top); yield;
  // the walls carry their finished light; only the glitter of the water on them is live
  k.add(room, `vec3 c=texture2D(uBake,vU).rgb*2.; if(vP.y<34.) c+=c*vec3(.75,1.,.85)*web(vec2(vP.x+vP.z*.8,vP.y*1.5))*smoothstep(34.,-34.,vP.y)*.7; c=mix(c,vec3(.010,.022,.019),1.-exp(-max(0.,-vP.z-60.)*.0011));`, WATER, { sides: true }); yield;
  plinth(k, 'reservoir', '');
  // calm dark water. What it shows is broken by the swells, drawn out downwards, and lost towards the feet of the visitor, where one looks into the water and not along it
  k.add(sheet(264, 440, 0, -36, -120, -PI / 2), `vec2 p=vP.xz, h=vec2(.7,0.); float w=wave(p), dx=wave(p+h)-w, dz=wave(p+h.yx)-w; float d=length(max(abs(p-uBlock.xy)-uBlock.zw,0.)), side=max(abs(p.x-uBlock.x)-uBlock.z,0.); vec2 lie=fell(p); float by=lie.x; d=min(d,by*1.4); side=min(side,lie.y*1.6); vec2 n=vec2(dx,dz)*.36+ring(p)*.16; N=normalize(vec3(-n.x,1.,-n.y)); float nv=max(dot(N,V),0.), F=.02+.98*pow(1.-nv,5.);
    vec2 bend=n*vec2(.60,.95)*mix(.18,1.,smoothstep(0.,14.,d)); float feet=smoothstep(-70.,70.,p.y), draw=mix(.002,.009,feet)*mix(.35,1.,smoothstep(0.,10.,d)), lod=mix(.4,1.8,feet); vec3 s=vec3(0.); for(int i=0;i<5;i++){ float q=float(i)-2.; s+=seen(vP,bend+vec2(0.,q*draw),lod).rgb*(.30-.07*abs(q)); }
    vec3 soft=seen(vP,bend,5.2).rgb*.8+seen(vP,bend,3.6).rgb*.2; s=mix(s,mix(max(s,soft),soft,.35),smoothstep(0.,5.,side)); /* a dark opening beside the block is filled by the light beside it: no hard black shapes */ vec3 body=vec3(.0022,.0085,.0062)+vec3(.010,.050,.034)*pools(p)*(1.+web(p*1.1)*.6)+vec3(.012,.011,.005)*exp(-by*.8); /* the foot of a fallen piece, seen through the water */ vec3 c=mix(body,s*1.10*vec3(.92,1.,.96),clamp(F*1.7+.22*exp(-side*.5)*(1.-feet),0.,1.)*mix(1.,.6,feet)+.26*feet*mine(vP,V)); c*=mix(.55,1.,beside(vP)*(1.-.8*exp(-by*.7)));`, WATER + `
// 1 where the still water would show the watch: only its picture is made easier to see, the water around it stays dark
float mine(vec3 P, vec3 V){ vec3 q=P-uPiece+vec3(-V.x,V.y,-V.z)*(P.z-uPiece.z)/max(V.z,.05); return smoothstep(23.,14.,abs(q.x))*smoothstep(-36.,-27.,q.y)*smoothstep(46.,34.,q.y); }`, { floor: true });
  // the fallen pieces: the light of the room as it lies on the ledge, wet as far as the water climbs in them, a line of lime above that, as on the walls
  k.add(yield* fallen(), `float room=step(2.5,vTag), iron=step(3.5,vTag), top=step(.5,vTag)*step(vTag,1.5), raw=step(1.5,vTag)*step(vTag,2.5); vec2 w=vU*mix(60.,371.,room); vec3 t=(room>.5?pow(texture2D(uBake,vU).rgb/.15*2.,vec3(1.2))*vec3(.62,.66,.68):texture2D(uTop,vU).rgb/mix(.37,1.7,top))*2.;
    float g=n2(w*2.3)*.5+n2(w.yx*5.7+3.)*.3+n2(w*13.)*.2, h=vP.y+36., line=h+(n2(vP.xz*.55+7.)-.5)*1.1+(g-.5)*.5, wet=smoothstep(1.75,1.05,line); vec3 alb=t; if(top>.5) alb=mix(t*vec3(.40,.34,.31),vec3(.21,.105,.065),smoothstep(.62,.38,n2(w*.23+3.)+(g-.5)*.5)*.8); alb*=mix(vec3(1.),vec3(1.2,1.,.88),raw)*(.62+.76*g); alb=mix(alb,vec3(.055,.032,.022)*(.5+g),iron);
    alb=mix(alb,vec3(.42,.42,.36)*(.5+.8*g),.38*(1.-iron)*smoothstep(.45,.7,g+.12)*smoothstep(1.45,1.9,line)*smoothstep(2.9,2.,line)); alb*=mix(vec3(1.),vec3(.20,.25,.16),wet); float ro=mix(.8,.36+.2*raw,wet)-.25*iron;
    vec3 e=vec3(n2(w*3.1),n2(w*3.1+20.),n2(w*9.+20.))-.5; N=normalize(N+e*mix(.25,.75,raw)+e.zxy*.25); vec3 l=HATCH-vP;
    vec3 c=lit(N,V,normalize(l),alb,ro,iron*.6)*vec3(.95,1.,.92)*18600./(dot(l,l)+2600.)+lit(N,V,vec3(-.349,.908,.23),alb,ro,iron*.6)*1.1*mix(.42,1.,smoothstep(-70.,-5.,vP.z))+alb*(.10+.10*N.y); c+=c*vec3(.75,1.,.85)*web(vec2(vP.x+vP.z*.8,vP.y*1.5))*.5; c*=mix(.4,1.,smoothstep(0.,.5,h)); c+=vec3(.014,.020,.015)*smoothstep(.16,.04,h)*(.3+n2(vP.xz*1.3)); /* the skin of the water draws up on them */`, WATER); yield;
  // the warm door at the far end
  k.add(sheet(80, 90, 0, 5, -346), `float d=length((vP.xy-vec2(0.,-4.))/vec2(34.,40.)); vec3 c=vec3(.50,.25,.09)*exp(-d*d*2.2)*(1.-uOn);`, WATER, { glow: true });
  k.word({ text: 'RESERVOIR', big: 15.6, z: -52, deep: 4 }, WATER, `
    float face=smoothstep(.6,.9,N.z); vec3 alb=mix(vec3(.74,.75,.69),vec3(.64,.68,.60),fbm(vP.xy*.1)); vec3 c=day(vP,normalize(N+vec3(0.,.35,.0)),V,alb,.35)*mix(1.2,2.1,face)+alb*vec3(.44,.45,.41)*face; c+=vec3(.6,.75,.62)*web(vP.xy*1.3)*.22*face;`);
  k.mirror = -36; motes(k, 40, [120, 60, 90], [0, 12, -45], 0.32, [0.55, 0.66, 0.55]);
}

// ---------------------------------------------------------------- the lamplighter: a dark lacquered store full of opal globes. They light one after another as you come in
export const GLOBES = [[0, 4, -98, 36], [-86, 4, -92, 23], [67, -5, -98, 20], [-150, 22, -124, 30], [156, -4, -90, 19], [-46, -14, -132, 14], [40, -14, -130, 12]];
const LIT = [0.78, 0.55, 0.66, 0.45, 0.6, 0.72, 0.5]; // when each of them is lit, on the way in
const LAMPS = STONE + `
uniform sampler2D uBake, uRelief; uniform vec3 uThree; uniform vec4 uG[7]; uniform float uL[7]; const vec3 FIRE=vec3(1.,.72,.43);
vec3 warm(vec3 P, vec3 N, vec3 V, vec3 alb, float ro, float me){ vec3 s=vec3(0.); for(int i=0;i<7;i++){ vec3 l=uG[i].xyz-P; float d2=dot(l,l), r=uG[i].w; vec3 L=l/sqrt(d2); float a=max(ro,min(.9,r/sqrt(d2)*.55)); s+=(lit(N,V,L,alb,a,me)+alb*(1.-me)*.10*max(0.,dot(N,L)*.5+.5))*uL[i]*min(1.,r*r/(d2+1.)); } return s*FIRE*3.; }
vec3 mirrored(vec3 P, vec3 R, float ro){ float all=0., lit_=0.; for(int i=0;i<7;i++){ vec3 o=P-uG[i].xyz; float b=dot(o,R); if(b>0.) continue; float r=uG[i].w, w=r*.08-b*ro, d2=max(dot(o,o)-b*b,0.); if(d2>(r+w)*(r+w)) continue; /* it does not reach this dot */ float k=smoothstep(w,-w,sqrt(d2)-r); all+=k; lit_+=k*uL[i]; } return vec3(.020,.011,.007)+vec3(.035,.022,.016)*smoothstep(-.2,.9,R.y)+vec3(.05,.045,.045)*(all-lit_)+FIRE*vec3(1.5,1.7,2.)*1.25*lit_; }`;
// the same for wood, which is dull: the seven are first added up to one light. It changes so slowly that the points of a grid, 5 mm apart, are enough to ask for it: the wall and the counter fill the window, and every dot of them asked seven lamps
const WOOD = LAMPS + `varying vec4 vS; vec3 soft(vec3 N, vec3 V, vec3 alb, float ro){ vec3 S=vS.xyz; float m=length(S); return (lit(N,V,S/max(m,1e-4),alb,ro,0.)*m+alb*.05*max(0.,vS.w+dot(N,S)))*FIRE*3.; }`;
const GRID = 5, wood = (m, more = '') => { m.material.vertexShader = VERT.replace('void main(){', 'uniform vec4 uG[7]; uniform float uL[7]; uniform vec3 uEye; varying vec4 vS; ' + KIT.match(/vec3 lit\([^]*?\n[^]*?\n/)[0] + 'void main(){').replace('vP=p.xyz;', 'vP=p.xyz; vS=vec4(0.); for(int i=0;i<7;i++){ vec3 l=uG[i].xyz-vP; float d2=dot(l,l); vS+=vec4(l*inversesqrt(d2),1.)*uL[i]*min(1.,uG[i].w*uG[i].w/(d2+1.)); } ' + more); m.renderOrder = 1; }; // drawn after the rest, so that nothing is worked out behind the globes
// what is the same for a whole globe, or changes evenly over it, is worked out at its points and not in every dot
const each = (m, names, code) => { m.material.vertexShader = VERT.replace('void main(){', `uniform vec4 uG[7]; uniform float uL[7]; uniform vec3 uEye; uniform float uTime; ${names} void main(){`).replace('vP=p.xyz;', `vP=p.xyz; vec4 g=uG[int(tag+.5)]; float on=uL[int(tag+.5)]; ${code}`); };
const fine = (w, h, x, y, z, rx = 0) => new THREE.PlaneGeometry(w, h, Math.ceil(w / GRID), Math.ceil(h / GRID)).rotateX(rx).translate(x, y, z);
// the brass feet, turned on a lathe: how far from the middle, how high, in parts of the globe's own size. Small ones stand on the same foot, only lower
function* feet() {
  const list = [], F = -38; for (const [x, y, z, r] of GLOBES) { const rim = y - r * 0.87 - F, s = min(1, (rim - r * 0.2) / (r * 0.24)), up = h => rim - (0.52 - h) * r, low = h => h * r * s;
    const line = [[0, 0], [0.655, 0], [0.665, 0.012], [0.665, 0.032], [0.65, 0.045], [0.61, 0.05], [0.595, 0.062], [0.58, 0.066], [0.46, 0.088], [0.33, 0.12], [0.235, 0.158], [0.205, 0.178], [0.215, 0.186], [0.215, 0.202], [0.175, 0.212], [0.142, 0.235]].map(([a, h]) => [a * r, low(h)]).concat([[0.135, 0.33], [0.155, 0.335], [0.165, 0.348], [0.155, 0.361], [0.165, 0.368], [0.25, 0.382], [0.36, 0.415], [0.46, 0.455], [0.545, 0.505], [0.60, 0.53], [0.612, 0.54], [0.612, 0.572], [0.60, 0.582], [0.53, 0.575]].map(([a, h]) => [a * r, up(h)]));
    list.push(new THREE.LatheGeometry(line.map(q => new THREE.Vector2(...q)), 72).translate(x, F, z)); // the three screws that hold the glass
    for (let i = 0; i < 3; i++) { const a = 0.5 + i * TAU / 3 + x; list.push(new THREE.CylinderGeometry(r * 0.012, r * 0.012, r * 0.10, 10).rotateX(PI / 2).translate(0, F + up(0.556), r * 0.60).rotateY(a).translate(x, 0, z), new THREE.CylinderGeometry(r * 0.032, r * 0.032, r * 0.028, 18).rotateX(PI / 2).translate(0, F + up(0.556), r * 0.655).rotateY(a).translate(x, 0, z)); } yield; }
  return shared(list.map(g => [g]));
}
// The picture of the lit wall. In the middle, 300 x 110 mm, its dots lie exactly on those of the photograph, so that nothing gets softer; outside of it, seen only on the way in, there are a quarter as many. Kept as roots: the dark steps stay fine
const LAID = 'vec2 laid(vec2 p){ vec2 q=vec2(p.x,p.y-17.), m=vec2(150.,55.), i=clamp(q,-m,m); return ((i+(q-i)*.25)*2048./270.+vec2(1422.8,417.748))/vec2(2848.,988.); }';
function boards(k, live) {
  const t = new THREE.WebGLRenderTarget(2848, 988, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), g = fine(600, 190, 0, 57, -170), still = live.clone(); g.setAttribute('tag', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); k.keep(t); k.u.uWall = { value: t.texture };
  still.uniforms = { ...k.u, uEye: { value: new THREE.Vector3(0, 0, STAND) }, uMirror: { value: 0 }, uL: { value: GLOBES.map(() => 1) } }; still.depthTest = false; still.vertexShader = live.vertexShader.replace('void main(){', LAID + 'void main(){').replace(/gl_Position=[^;]*;/, 'gl_Position=vec4(laid(p.xy)*2.-1.,0.,1.);'); still.fragmentShader = live.fragmentShader.replace(/gl_FragColor=[^]*/, 'gl_FragColor=vec4(sqrt(clamp(c/.7,0.,1.))+(h2(gl_FragCoord.xy)-.5)/255.,1.); }');
  const m = new THREE.Mesh(g, still), cam = new THREE.Camera(), r = k.r; m.frustumCulled = false; let card; k.paint = () => { if (card === r.properties) return; card = r.properties; r.setRenderTarget(t); r.render(m, cam); r.setRenderTarget(null); }; // asked for again when the graphics card has lost its pictures
  k.ready = async () => { r.setRenderTarget(t); const done = r.compileAsync(m, cam); r.setRenderTarget(null); await done; k.paint(); };
  const wall = k.add(g, 'vec3 c=texture2D(uWall,vU).rgb; c*=c*vTag;', 'uniform sampler2D uWall;', { sides: true }); wall.renderOrder = 1;
  wall.material.vertexShader = VERT.replace('void main(){', 'uniform vec4 uG[7]; uniform float uL[7]; ' + LAID + 'void main(){').replace('vU=uv;', 'vU=laid(position.xy);').replace('vTag=tag;', 'float on=.014, all=.014; for(int i=0;i<7;i++){ vec3 l=uG[i].xyz-vP; float d2=dot(l,l), e=(max(l.z,0.)*inversesqrt(d2)*1.05+.05)*min(1.,uG[i].w*uG[i].w/(d2+1.)); all+=e; on+=e*uL[i]; } vTag=.7*on/all;');
}
function* lamplighter(k) {
  const { light, rest: [relief] } = k.baked; for (const t of [light, relief]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; } k.keep(light, relief, k.baked.top); Object.assign(k.u, { uG: { value: GLOBES.map(g => new THREE.Vector4(...g)) }, uL: { value: GLOBES.map(() => 1) }, uThree: { value: new THREE.Vector3(1, 1, 1) }, uBake: { value: light }, uRelief: { value: relief } }); for (const t of [light, relief, k.baked.top]) { k.r.initTexture(t); yield; }
  // The wall is a real one, photographed with its relief (bake/lamplighter2.py), 270 mm of it and then again. Its light is worked out once, as the visitor sees it who stands before the watch, and kept as a picture; the points of the grid know how much of it each globe gives, so each of them can wake its own part of the wood. Before it runs a real skirting, lit live
  const skirt = new THREE.ExtrudeGeometry(new THREE.Shape([[0, -38], [-4.6, -38], [-4.6, -30.6], [-4.2, -30], [-3.2, -29.7], [-2.9, -29.2], [-2.7, -28.2], [-1.6, -27.4], [-1.2, -26.6], [0, -26.4]].map(q => new THREE.Vector2(...q))), { depth: 600, steps: 600 / GRID, bevelEnabled: false }).rotateY(PI / 2).translate(-300, 0, -170);
  const rail = k.add(shared([[skirt, 1]]), `bool rail=vTag>.5; vec2 q=rail?vec2(.18+.04*clamp((vP.y+38.)/12.+(vP.z+165.)*.03,0.,1.),vP.x/270.):vec2(vP.x/270.+.1,(vP.y+27.)/270.); vec3 r=texture2D(uRelief,q).rgb, alb=texture2D(uBake,q).rgb*.30; vec2 n=(r.xy*2.-1.)*1.25; N=normalize(N+(rail?vec3(n.y,n.x,0.)*.5:vec3(n,0.)));
    float ro=.26+.42*r.b, F=.04+.5*pow(1.-max(dot(N,V),0.),5.); vec3 c=soft(N,V,alb,ro)*1.5+mirrored(vP,reflect(-V,N),.34)*F*.9+alb*vec3(.05,.042,.04); c*=mix(.42,1.,smoothstep(-38.,-24.,vP.y))*mix(1.,.34,smoothstep(38.,96.,vP.y));`, WOOD, { sides: true }); wood(rail); yield; boards(k, rail.material); yield;
  k.add(yield* feet(), `vec3 brass=vec3(1.,.70,.33)*(.80+.30*fbm(vP.xy*.35+vP.z)); N=normalize(N+(n2(vec2(vP.y*9.,3.))-.5)*vec3(0.,.05,0.)); vec3 R=reflect(-V,N); vec3 c=mirrored(vP,R,.09)*brass*1.05+warm(vP,N,V,brass,.30,1.)*.55+brass*.012; c*=mix(.45,1.,smoothstep(-38.,-36.6,vP.y));`, LAMPS, { sides: true }); yield;
  plinth(k, 'lamplighter', LAMPS.replace(STONE, ''), { level: '(.12+.88*dot(uThree,vec3(1./3.)))', polish: `float stone=step(vP.y,-34.87)+step(-34.07,vP.y); vec3 seenIn=mix(mirrored(vP,R,.09)*(.86+.28*n2(vP.xz*.35)),vec3(.020,.010,.006),strap); vec3 brass=vec3(1.,.72,.34); c*=mix(1.75,1.,step(-34.87,vP.y))*mix(1.,.34+.40*smoothstep(0.,2.6,max(abs(vP.x-uBlock.x)-uBlock.z+2.7,abs(vP.z-uBlock.y)-uBlock.w+2.7)),step(.9,N.y)*step(vP.y,-34.87)); /* the lower block stands clear of the dark counter; on its top lies the shade of the upper one */
    c=mix(c+brass*(mirrored(vP,R,.12)*.9+FIRE*(.16+1.1*exp(-pow((vP.x+11.)/7.,2.))+.55*exp(-pow((vP.x-13.)/3.5,2.)))*(.75+.5*n2(vec2(vP.x*.7,vP.y*26.)))*max(N.z,.25)*dot(uThree,vec3(1./3.))),c,stone); /* the brass line shows the lamps behind the visitor */
    c+=stone*(seenIn*F*.17*mix(.38,1.,step(-34.07,vP.y)) /* the upper block stands in the way */ *mix(1.,t.a,.35*here)+lit(N,V,normalize(vec3(-30.,30.,60.)),vec3(0.),.24,0.)*FIRE*.5*dot(uThree,vec3(1./3.)));` });
  wood(k.add(fine(600, 354, 0, -38, 7, -PI / 2), `vec2 p=vP.xz; float near=1.; if(p.y<-45.) for(int i=0;i<7;i++){ /* no globe stands nearer than that */ vec2 a=(p-uG[i].xz)/uG[i].w; float d=dot(a,a); if(d<1.7) near*=1.-.6*exp(-max(sqrt(d)-.655,0.)*11.); } vec3 wood=(mix(vec3(.050,.021,.010),vec3(.105,.047,.021),fbm(vec2(p.x*.03,p.y*.6)))*vS.x+vS.y)*FIRE*1.5*near*mix(1.,.15,smoothstep(-70.,40.,p.y)); N=normalize(vec3((n2(p*.11)-.5)*.010,1.,(n2(p*.11+4.)-.5)*.014)); float nv=max(dot(N,V),0.), F=.035+.80*pow(1.-nv,4.6); vec2 bend=N.xz*vec2(.35,.6); vec3 s=seen(vP,bend,1.2).rgb*.55+seen(vP,bend,3.6).rgb*.45; s*=mix(1.,.22,smoothstep(-5.,75.,p.y)); /* it fades towards the visitor, where the words lie on it */ vec3 c=(wood+s*1.35*F)*beside(vP)*mix(.55,1.,under(vP,24.));`, WOOD, { floor: true }), 'vec3 S=vS.xyz, up=vec3(0.,1.,0.), V=normalize(uEye-vP); float m=length(S), shine=lit(up,V,S/max(m,1e-4),vec3(0.),.5,0.).x*m; vS=vec4(max(S.y,0.)+.05*max(0.,vS.w+S.y),shine,0.,0.);'); yield; // flat and dull, so its shine can be asked for at the points as well // it runs on to the water of the reservoir: through the arch no gap is seen between them
  // opal glass: white glass blown inside clear. Brightest before the flame, dimmer and warmer where one looks along the wall, with the clear skin as a thin line round the edge
  const own = 'varying vec3 vO; varying vec4 vQ; varying float vR;', glow = 'varying vec3 vO;';
  each(k.add(shared(GLOBES.map(([x, y, z, r], i) => [new THREE.SphereGeometry(r, 64, 48).translate(x, y, z), i])), `float on=vQ.z, fl=vQ.w; vec3 o=vO; vec2 q=vQ.xy; float nv=clamp(dot(N,V),0.,1.), rr=sqrt(1.-nv*nv);
    float flame=exp(-dot((q+vec2(0.,.10))*vec2(1.,.86),(q+vec2(0.,.10))*vec2(1.,.86))*3.1), body=pow(nv,.62), cloud=.96+.08*n2(o.xy*2.3+vTag*5.);
    vec3 glow=(mix(vec3(.50,.255,.105),vec3(.98,.68,.385),body)+vec3(.92,.74,.50)*flame)*fl*cloud*mix(.55,1.,smoothstep(-1.02,-.62,o.y))*mix(.90,1.,smoothstep(1.,.2,o.y)); float w=fwidth(rr)*1.2, skin=smoothstep(.955-w,.965+w,rr), lip=smoothstep(.982-w,.992+w,rr); glow*=1.-.24*skin; glow+=vec3(.26,.17,.09)*lip;
    vec3 R=reflect(-V,N); float F=.04+.8*pow(1.-nv,4.6); vec3 cold=vec3(0.); if(on<1.) cold=vec3(.060,.053,.048)*(.35+.65*(o.y*.5+.5))*(1.-.4*skin)+warm(vP,N,V,vec3(.42,.38,.34),.4,0.)*.30; vec3 c=mix(cold,glow,on)+mirrored(vP+N*vR*.02,R,.03)*F*mix(.7,.30,on);`, LAMPS + own), own, 'vec3 o=(vP-g.xyz)/g.w, e=normalize(uEye-g.xyz), side=normalize(cross(vec3(0.,1.,0.),e)); vO=o; vR=g.w; vQ=vec4(dot(o,side),dot(o,cross(e,side)),on,.985+.015*sin(uTime*7.+tag*3.)*sin(uTime*3.1+tag));'); yield;
  // what the lit globes give to the air around them
  each(k.add(merge(GLOBES.map(([x, y, z, r], i) => [new THREE.CircleGeometry(r * 3.2 / cos(PI / 24), 24).translate(x, y, z + 2), i])), `float d=max(0.,1.-length(vO.xy)); vec3 c=FIRE*vec3(1.,.92,.85)*.05*vO.z*d*d*d;`, LAMPS + glow, { glow: true }), glow, 'vO=vec3((vP.xy-g.xy)/g.w/3.2,on);');
  k.mirror = -38; k.word({ text: 'LAMPLIGHTER', big: 15.6, z: -40, deep: 4 }, LAMPS, `
    vec3 alb=vec3(1.,.72,.34); vec3 M=normalize(N+vec3((vP.x)*.0016,.14+(vP.y-30.)*.012,0.)+vec3(0.,(n2(vP.xy*vec2(.05,2.2))-.5)*.07,0.)); vec3 R=reflect(-V,M); float face=smoothstep(.6,.9,N.z); vec3 c=mirrored(vP,R,.12)*alb*1.2+alb*vec3(1.,.72,.42)*face*(.50+.22*fbm(vP.xy*vec2(.05,.4)))*uOn+warm(vP,N,V,alb,.4,1.);`);
  motes(k, 46, [130, 70, 90], [0, 4, -30], 0.3, [0.8, 0.5, 0.22]);
}

// ---------------------------------------------------------------- what is between the rooms: Clerkenwell, cut open
const EARTH = `float inTunnel(vec2 p){ return length(p-vec2(0.,-176.))-90.; } float inHall(vec2 p){ p-=vec2(240.,-190.); float a=length(p-vec2(0.,14.))-70.; return max(p.y>14.?a:abs(p.x)-70.,-p.y-50.); }`;
function earth(k) {
  k.add(sheet(1000, 700, 120, -386.99, 100), `float t=inTunnel(vP.xy), h=inHall(vP.xy); if(t<0.||h<0.) discard; float y=-37.-vP.y+3.*(fbm(vP.xy*.03)-.5), n=fbm(vP.xy*.09), w=n2(vP.xy*.6); vec3 c=mix(vec3(.52,.49,.44),vec3(.62,.59,.53),h2(vec2(floor(vP.x/34.),1.)))*(.8+.3*w)*(1.-.7*smoothstep(1.,.0,min(mod(vP.x,34.),34.-mod(vP.x,34.))));
    c=mix(c,vec3(.55,.43,.27)*(.7+.5*w),smoothstep(7.2,7.8,y)); c=mix(c,vec3(.24,.17,.12)*(.6+.9*n),smoothstep(15.,17.,y)); float stone=smoothstep(.80,.84,n2(vP.xy*vec2(.62,.95)+3.)+.10*n2(vP.xy*2.6)); c=mix(c,vec3(.33,.27,.22)*(.7+.5*w),.6*stone*smoothstep(17.,20.,y)*smoothstep(50.,44.,y)); c=mix(c,vec3(.13,.155,.185)*(.55+.9*n),smoothstep(44.,50.,y)); c*=1.-.35*smoothstep(.5,.8,n2(vec2(vP.x*.02,y*.5)));
    c*=.72+.56*fbm(vP.xy*.55)+.22*(n2(vP.xy*2.6)-.5); float iron=smoothstep(5.2,4.6,t); c=mix(c,vec3(.13,.17,.24)*(.7+.6*w)*(1.+smoothstep(4.6,3.8,t)*smoothstep(3.,3.8,t)*1.6),iron); float ar=smoothstep(10.4,9.8,h), an=atan(vP.y+176.,vP.x-240.)*24.; vec3 br=mix(vec3(.34,.19,.12),vec3(.46,.28,.18),h2(vec2(floor(an/2.),floor(h/3.5))))*(1.-.5*smoothstep(.35,.1,min(mod(an,2.),mod(h,3.5)))); c=mix(c,br*(.7+.5*w),ar);
    vec2 e=vP.xy-uEye.xy; c*=1.05*exp(-dot(e,e)/2600.)+.06; c+=vec3(.05,.13,.30)*exp(-t/9.)*.7+vec3(.03,.14,.08)*exp(-h/11.)*.8;`, EARTH);
}

const MAKE = [yard, night, reservoir, lamplighter], NEEDS = [['yard', 'yard-share', 'yard-view'], ['night', 'night-view'], ['reservoir'], ['lamplighter', 'lamplighter-relief']];
// ---------------------------------------------------------------- the walk. It keeps the room you are in and its neighbours, and gives the others back
export class Walk {
  root = new THREE.Group(); lamp = 1; #r; #rooms = [null, null, null, null]; #ground; #busy = false; #size = [1, 1]; #want = 0; #cam = new THREE.PerspectiveCamera(); #dead = false; #heat; #told; #half = null;
  // heat(object): compiles it and sends it to the graphics card. told(): a room has been finished
  constructor(renderer, { slices, heat, told }) { this.#r = renderer; this.slices = slices; this.#heat = heat; this.#told = told; }
  async #make(i) {
    const group = new THREE.Group(), kept = [], r = this.#r, blank = this.blank ??= new THREE.DataTexture(new Uint8Array(4), 1, 1), u = { uEye: { value: new THREE.Vector3() }, uPiece: { value: new THREE.Vector3() }, uFoot: { value: new THREE.Vector2(HANGS[max(i, 0)].x, -STANDS.axis * SIZE * cos(HANGS[max(i, 0)].at[1])) }, uDim: { value: 1 }, uTime: { value: 0 }, uMirror: { value: 0 }, uLevel: { value: -1e4 }, uOn: { value: 1 }, uSeen: { value: blank }, uSeenM: { value: new THREE.Matrix4() } }; blank.needsUpdate = true;
    const k = { r, u, group, baked: i < 0 ? null : await baked(...NEEDS[i]), floors: [], keep: (...a) => kept.push(...a), mirror: null, kept,
      add: (g, body, head = '', { floor = false, glow = false, sides = false } = {}) => { if (!g.attributes.tag) g.setAttribute('tag', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
        const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, side: glow || sides ? THREE.DoubleSide : THREE.FrontSide, transparent: glow, depthWrite: !glow, blending: glow ? THREE.CustomBlending : THREE.NoBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
          fragmentShader: KIT + head + `\nvoid main(){ if(uMirror>.5&&vP.y<uLevel+.05) discard; vec3 N=normalize(vN), V=normalize(uEye-vP);${sides ? ' if(!gl_FrontFacing) N=-N;' : ''}\n${body}\ngl_FragColor=vec4(max(c,0.),1.);${glow ? END.replace(/gl_FragColor\.rgb\+=.*/, '') + '\ngl_FragColor*=uDim;' : END + '\ngl_FragColor=vec4(gl_FragColor.rgb*uDim,uDim);'} }` })); m.castShadow = m.receiveShadow = false; if (floor) k.floors.push(m); group.add(m); return m; },
      word: (spec, head, body) => { k.spec = spec; k.letters = [...new Set(spec.text.replace(' ', ''))]; k.type = k.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(9, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(9, 3)), body, head); },
    };
    if (i < 0) earth(k); else {
      await this.slices(MAKE[i](k)); await this.slices((function* () { for (const c of k.letters) { letter(c, k.spec.deep / 24, 0.009); yield; } })()); await this.slices(this.#set(k));
    }
    group.position.set(...(i < 0 ? [0, 0, 0] : HOME[i])); group.visible = true; group.traverse(o => { o.frustumCulled = o !== k.type && o.frustumCulled; }); this.root.add(group); await this.#heat(group); if (k.mirror !== null && this.#half) this.#seen(k, ...this.#half); group.visible = false; await k.ready?.(); return k;
  }
  files(i) { return files(...NEEDS[i]); }
  // the letters of the names still to come, so that nobody waits for them on the way
  *letters() { for (const c of new Set('RESERVOIRLAMPLIGHTER')) { letter(c, 4 / 24, 0.009); yield; } }
  // the giant name behind the watch: as wide as the window lets it be, between the menu, whose words end 42 px down, and the top of the strap
  *#set(k) {
    if (!k?.spec) return; const [w, h] = this.#size; k.fit?.(w, h); const high = halfHigh(w, h), s = k.spec, text = s.text, far = (STAND - s.z) / STAND, room = 2 * high * w / h * 0.9, big = min(s.big, high - OVER - (upright(w, h) ? LIFTED + 7 : max(8, 84 * high / h))), key = [big.toFixed(1), room.toFixed(1)].join(); if (k.key === key) return; k.key = key;
    const parts = [], cap = 0.7, wide = [...text].map(c => letter.wide(c) + 0.045), long = wide.reduce((a, b) => a + b, 0) - 0.045, em = min(big / cap, room / long) * far; let x = -long / 2;
    for (const [i, c] of [...text].entries()) { if (c === ' ') { x += wide[i]; continue; } const g = letter(c, s.deep / 24, 0.009).clone().scale(em, em, em); g.translate((x + (wide[i] - 0.045) / 2) * em, OVER * far + em * cap / 2, s.z); parts.push(g); x += wide[i]; yield; }
    const whole = merge(parts); k.type.geometry.dispose(); k.type.geometry = whole; k.type.frustumCulled = false; yield;
  }
  size(w, h) { this.#size = [w, h]; this.#rooms.forEach(k => { for (const _ of this.#set(k)); }); }
  // is everything there that can be seen at v?
  has(v) { return [floor(v), Math.ceil(v)].every(i => this.#rooms[clamp(i, 0, 3)]) && (v % 1 === 0 || !!this.#ground); }
  async tend(v) {
    this.#want = v; if (this.#busy) return; this.#busy = true;
    try {
      for (;;) {
        const at = this.#want, near = [Math.round(at), floor(at), Math.ceil(at), floor(at) + 1, floor(at + 0.001) - 1].filter(i => i >= 0 && i < 4), next = near.find(i => !this.#rooms[i]);
        if (next === undefined && this.#ground) break; if (this.#dead) break;
        if (next === undefined || (!this.#ground && this.#rooms[clamp(Math.round(at), 0, 3)])) this.#ground = await this.#make(-1); else { const k = await this.#make(next); if (this.#dead) { this.#free(k); break; } this.#rooms[next] = k; }
        this.#told();
      }
    } finally { this.#busy = false; }
  }
  // stops after the room you are in: the first picture needs no more
  async first(v) { const i = Math.round(v); this.#rooms[i] ??= await this.#make(i); }
  // the rooms still to come, made while the page rests. A room that is there stays: a few megabytes, and nothing is built again on the way back
  async ahead() {
    for (const i of MAKE.keys()) { if (this.#busy || this.#dead || this.#rooms[i]) continue; this.#busy = true; try { const k = await this.#make(i); if (this.#dead) this.#free(k); else this.#rooms[i] = k; } finally { this.#busy = false; } if (!this.#dead) await this.tend(this.#want); }
  }
  #free(k) { this.root.remove(k.group); k.group.traverse(o => { o.geometry?.dispose(); }); k.kept.forEach(t => t.dispose()); }
  get alive() { return this.#rooms.some(k => k?.group.visible); }
  get loaded() { return this.#rooms.flatMap((k, i) => k ? [i] : []); }
  // The camera goes to v and looks a little into the way it goes. m: which watch is in sight. lean: how far a close-up has moved the picture under the camera, z: how far the camera stands. Returns where the watch hangs, as the camera sees it, and the turn of the world
  stand(v, m, dim, t, z = STAND, lean = [0, 0, 0]) {
    const i = min(2, floor(v)), f = v - i, e = smooth(0, 1, f), at = HOME[i].map((a, k) => mix(a, HOME[i + 1][k], e)), along = i === 2, yaw = i === 1 ? -0.16 * sin(PI * e) : 0, root = this.root;
    root.rotation.y = yaw; root.position.set(-at[0], -at[1], -at[2]).applyAxisAngle(UP, yaw); const piece = along ? at : HOME[m], hangs = V2.set(...piece).applyAxisAngle(UP, yaw).add(root.position).toArray(); root.position.add(V1.set(...lean));
    const eye = V1.set(0, 0, z).sub(root.position).applyAxisAngle(UP, -yaw), rest = f < 1e-4 || f > 1 - 1e-4;
    [...this.#rooms, this.#ground].forEach((k, n) => {
      if (!k) return; const g = n > 3, home = g ? [0, 0, 0] : HOME[n], u = k.u; k.group.visible = dim > 0.004 && (g ? !rest && !along : rest ? n === Math.round(v) : n === i || n === i + 1); if (!k.group.visible) return;
      u.uEye.value.set(eye.x - home[0], eye.y - home[1], eye.z - home[2]); u.uPiece.value.set(piece[0] - home[0], piece[1] - home[1], piece[2] - home[2]); u.uDim.value = dim; u.uTime.value = t;
      if (n === 3) { u.uOn.value = smooth(0.45, 0.95, v - 2); const on = u.uL.value = LIT.map((a, j) => smooth(a, a + 0.13, v - 2) * (1 - 0.09 * (1 - cos(t * (0.42 + j * 0.06))))); /* gas breathes */ u.uThree.value.set(on[0], (on[1] + on[3] + on[5]) / 3, (on[2] + on[4] + on[6]) / 3); } if (n === 2) u.uOn.value = smooth(2.15, 2.6, v); if (n === 1) u.uLamp.value = this.lamp;
    });
    return [hangs, yaw];
  }
  // the picture of a mirror. Made with the room, not in the middle of the scroll
  #seen(k, w, h) {
    if (!k.seen) { const t = k.seen = new THREE.WebGLRenderTarget(w, h, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); t.isXRRenderTarget = true; t.texture.internalFormat = 'RGBA8'; k.kept.push(t); this.#r.initRenderTarget(t); }
    return k.seen;
  }
  // what the wet floor and the water show: the same scene from below their surface. The picture is not turned over, the floor looks up its own place in it
  reflect(scene, cam, W, H) {
    const r = this.#r, c = this.#cam, [w, h] = this.#half = [max(2, W >> 1), max(2, H >> 1)], ground = this.#ground?.group.visible; this.root.updateMatrixWorld(true);
    for (const [n, k] of this.#rooms.entries()) {
      if (!k || k.mirror === null || !k.group.visible) continue; k.paint?.(); const t = this.#seen(k, w, h);
      if (t.width !== w || t.height !== h) t.setSize(w, h);
      c.projectionMatrix.copy(cam.projectionMatrix); if (n > 0) c.projectionMatrix.elements[9] *= -1; /* from below, the picture is shifted the other way: else the lower part of an upright window lies outside it */ c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.position.set(0, 2 * (this.root.position.y + k.group.position.y + k.mirror), cam.position.z); c.updateMatrixWorld(true);
      k.floors.forEach(m => { m.visible = false; }); if (ground) this.#ground.group.visible = false; k.u.uMirror.value = 1; k.u.uLevel.value = k.mirror; k.u.uSeenM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).multiply(k.group.matrixWorld); k.u.uSeen.value = this.blank;
      // a floor shows only what lies above its far edge: the rest of this picture nobody ever sees, so it is not drawn. The seventh part of the height is kept below it for the swells and the blur
      let far = 0; for (const { geometry: g } of k.floors) { g.boundingBox ?? g.computeBoundingBox(); far = min(far, g.boundingBox.min.z); } const e = k.u.uSeenM.value.elements, y = (e[5] * k.mirror + e[9] * far + e[13]) / (e[7] * k.mirror + e[11] * far + e[15]), from = max(0, min(h - 1, floor(h * (y * 0.5 + 0.5 - 1 / 7)))) || 0;
      t.scissorTest = false; r.setRenderTarget(t); r.clear(); t.scissor.set(0, from, w, h - from); t.scissorTest = true; r.setRenderTarget(t); r.render(scene, c); r.setRenderTarget(null); k.floors.forEach(m => { m.visible = true; }); if (ground) this.#ground.group.visible = true; k.u.uMirror.value = 0; k.u.uSeen.value = t.texture;
    }
  }
  dispose() { this.#dead = true; [...this.#rooms, this.#ground].forEach(k => k && this.#free(k)); }
}
const UP = new THREE.Vector3(0, 1, 0), V1 = new THREE.Vector3(), V2 = new THREE.Vector3();
