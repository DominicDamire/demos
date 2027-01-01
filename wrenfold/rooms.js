// The four sets the watches stand in, and the ground between them. Millimetres, like the watch: these are small sets on a table, photographed.
// They light themselves: every surface has its own shader with the lamps of its room written in, so the watch's own light and shadows never touch them.
// The walk is Clerkenwell from the pavement down: a market lane at dusk, the mail tunnel under it, the covered reservoir beside that. The last one, the wet square of the Lamplighter, lies behind the reservoir's last arch, and far from London.
import * as THREE from './vendor/three.module.min.js';
import { TAU, clamp, mix, smooth, slab } from './shapes.js';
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
function merge(list) { // [geometry, tag] into one mesh; tag tells a part from its neighbour
  list = list.map(e => { const [g, t = 0] = Array.isArray(e) ? e : [e]; return [g.index ? g.toNonIndexed() : g, t]; }); const n = list.reduce((s, [g]) => s + g.attributes.position.count, 0);
  const p = new Float32Array(n * 3), q = new Float32Array(n * 3), t = new Float32Array(n); let k = 0;
  for (const [g, tag] of list) { p.set(g.attributes.position.array, k * 3); q.set(g.attributes.normal.array, k * 3); t.fill(tag, k, k += g.attributes.position.count); g.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('tag', new THREE.BufferAttribute(t, 1)); return g;
}
// dust in the light: n specks in a box round a place, each on a slow path of its own
function motes(k, n, box, at, size, colour) {
  let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, p = [], q = []; for (let i = 0; i < n; i++) { const c = box.map(b => (r() - 0.5) * b), o = r(); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { p.push(...c); q.push(x, y, o); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('corner', new THREE.Float32BufferAttribute(q, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p, 3)); const v = a => `vec3(${a.map(x => x.toFixed(3))})`;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: k.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `attribute vec3 corner; uniform float uTime, uMirror; varying vec3 vC; void main(){ float o=corner.z*40.; vec3 b=${v(box)}, c=mod(position+vec3(sin(uTime*.11+o)*5.+uTime*.5,uTime*(.35+.3*corner.z)+sin(uTime*.17+o*2.)*2.,sin(uTime*.09+o*3.)*5.)+b*.5,b)-b*.5; vec3 e=1.-smoothstep(.36,.5,abs(c/b)); vC=vec3(corner.xy,e.x*e.y*e.z*(.45+.55*sin(uTime*(.5+corner.z)+o))*(1.-uMirror)); vec4 q=modelViewMatrix*vec4(c+${v(at)},1.); q.xy+=corner.xy*${size.toFixed(3)}*(.6+.9*fract(o)); gl_Position=projectionMatrix*q; }`,
    fragmentShader: `varying vec3 vC; uniform float uDim, uLamp; void main(){ gl_FragColor=vec4(${v(colour)}*max(0.,vC.z)*smoothstep(1.,0.,length(vC.xy))*uDim${k.u.uLamp ? '*uLamp' : ''},1.);\n#include <colorspace_fragment>\n}` })); m.frustumCulled = false; k.group.add(m);
}

// ---------------------------------------------------------------- the yard: a market lane in the City at dusk, the shops lit, granite underfoot. Blued letters, like the hands
const VIEW = `
uniform sampler2D uBake, uView; vec3 view(vec3 d, float lod){ return (exp2(textureLod(uView,vec2(.5+atan(d.x,-d.z)*.15915494,.5+asin(clamp(d.y,-1.,1.))*.31830989),lod).rgb*15.0335)-1.)/64.; }`; // the room itself, all round, as the metal shows it
// The yard, the tunnel and the square are pictures (bake: lane.py, tunnel.py, square.py), thrown from where the eye rests on to what stands there. So each is right to the dot from there, and near things still pass far ones when the camera moves
const SHOT = VIEW + `
uniform vec2 uCut; uniform vec3 uPost; vec3 shot(vec3 P){ vec3 e=P-vec3(0.,0.,165.); if(P.y<-36.9&&e.z>-83.) e.z=-166.-e.z; /* nearer than the picture begins, the ground runs on turned round */
  vec2 q=(e.xy*165./max(-e.z,.01)-vec2(-130.,-75.))/vec2(260.,131.), r=vec2((q.x-uCut.x)/uCut.y,q.y), o=max(abs(r-.5)-.5,0.); return texture2D(uBake,1.-abs(1.-mod(r,2.)),min(6.,o.y*110.)).rgb*exp(-2.2*o.x*uCut.y-5.*o.y); }
float near(vec3 P, float r){ return (1.-.30*exp(-length(max(abs(P.xz-uBlock.xy)-uBlock.zw,0.))*.11))*(1.-.78*exp(-max(length(P.xz-uPost.xz)-r,0.)*.9))*(1.-.3*exp(-max(length(P.xz-uPost.xz)-r,0.)*.16)); } // the sky is wide and soft: round what stands on the ground it gets dark slowly
vec3 dusk(vec3 N, vec3 V, vec3 alb, float ro, float me){ vec3 F=mix(vec3(.04),alb,me); F+=(1.-F)*pow(1.-max(dot(N,V),0.),5.)*(1.-ro); return alb*(1.-me)*view(N,6.)+view(reflect(-V,N),1.+ro*5.)*F; } /* the light of the photograph itself, for what is not in it */`;
const POSTED = VERT.replace('void main(){', 'uniform vec3 uPost; void main(){').replace('position,1.', 'position+uPost,1.'); // what stands beside the piece is moved nearer to it, and further back, in an upright window
// ground, two walls through two places each (x, z), and the far end. The walls run round into the far end in a wide bend: in a sharp corner the lens finds shade (CORNERS in watch.js) and draws an upright line on the photographed sky
function street(F, left, right, E) {
  const T = 600, N = 184, at = ([[a, b], [c, d]], z) => a + (z - b) * (c - a) / (d - b), l = at(left, E), r = at(right, E), b = (r - l) * 0.4;
  const bend = (w, x, to) => Array.from({ length: 25 }, (_, i) => { const t = i / 24, p = (1 - t) * (1 - t), q = 2 * t * (1 - t); return [p * at(w, E + b) + q * x + t * t * to, p * (E + b) + (1 - p) * E]; });
  const line = [[at(left, N), N], ...bend(left, l, l + b), ...bend(right, r, r - b).reverse(), [at(right, N), N]], walls = line.slice(1).map(([x, z], i) => { const [u, v] = line[i]; return [[u, F, v], [x, F, z], [x, T, z], [u, T, v]]; });
  const make = list => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(([a, b, c, d]) => [...a, ...b, ...c, ...a, ...c, ...d]), 3)); g.computeVertexNormals(); return g; }; return [make(walls), make([[[-700, F, N], [700, F, N], [700, F, E], [-700, F, E]]])];
}
// a room that is a photograph: its pictures, and the whole one as soon as a phone is turned on its side. slice: which part of it the file for phones is, where it begins and how wide (bake prints it)
function* photo(k, name, slice, wide, tall) {
  const { light, top, rest: [view] } = k.baked; light.anisotropy = 8; k.keep(light, top, view); const u = Object.assign(k.u, { uBake: { value: light }, uView: { value: view }, uCut: { value: new THREE.Vector2(...(SLIM ? slice : [0, 1])) }, uPost: { value: new THREE.Vector3(...wide) } }); for (const t of [light, view, top]) { k.r.initTexture(t); yield; }
  let asked = !SLIM; k.fit = (w, h) => { u.uPost.value.set(...(upright(w, h) ? tall : wide)); if (asked || w / h <= 0.7) return; asked = true; whole(name).then(t => { t.anisotropy = 8; k.keep(t); k.r.initTexture(t); u.uBake.value = t; u.uCut.value.set(0, 1); }).catch(() => { asked = false; }); };
}
const lathe = (n, line) => new THREE.LatheGeometry(line.map(q => new THREE.Vector2(...q)), n);
function* yard(k) {
  yield* photo(k, 'yard', [0.300048828125, 0.39990234375], [44, -37, 3], [31, -37, -50]); const [walls, ground] = street(-37, [[-55, 48], [-71, -390]], [[68, 48], [66, -290]], -700);
  k.add(walls, 'if(uMirror>.5) discard; /* the damp stone in the picture shows them already */ vec3 c=shot(vP)*GAIN;', LANE, { sides: true }); yield;
  // the damp ground. The lane is in the picture; the watch, its stand, the bollard and the letters are mirrored live, drawn out downwards and broken by the stones. There is no more of them than the film of water shows
  k.add(ground, `vec3 c=shot(vP)*GAIN*beside(vP)*near(vP,2.2); float wet=.35+.65*smoothstep(.35,.62,fbm(vP.xz*.045+3.)), w=n2(vP.xz*.55); vec2 bend=vec2((w-.5)*.014+(n2(vP.xz*1.9)-.5)*.008,(n2(vP.xz*.35+7.)-.5)*.02); float nv=max(dot(N,V),0.), F=.02+.98*pow(1.-nv,5.);
    vec4 m=vec4(0.); for(int i=0;i<5;i++){ float q=float(i)-2.; m+=seen(vP,bend+vec2(0.,q*.013),3.)*(.30-.07*abs(q)); } m/=1.08; m*=(.15+.85*smoothstep(.06,.34,dot(c,vec3(.33))))*(1.-.8*smoothstep(8.,46.,vP.z)); /* only the wet crowns of the stones show it, and near the eye hardly: there one looks down into the joints */ c=c*(1.-m.a*.55*wet)+m.rgb*F*wet*1.7;`, LANE, { floor: true, sides: true }); yield;
  // an iron bollard, as the City sets them along its kerbs: black paint over a hundred years of black paint
  const iron = k.add(lathe(56, [[0, 0], [2.35, 0], [2.4, 0.25], [2.4, 2.3], [2.25, 2.6], [2.05, 2.75], [2.0, 3.1], [1.82, 3.5], [1.74, 4.2], [1.5, 19.6], [1.52, 19.9], [1.78, 20.15], [1.86, 20.45], [1.78, 20.75], [1.5, 21], [1.42, 21.3], [1.4, 22.5], [1.55, 22.8], [1.9, 23.05], [1.98, 23.35], [1.9, 23.65], [1.5, 23.95], [1.2, 24.2], [1.24, 24.5], [1.5, 25], [1.62, 25.7], [1.55, 26.4], [1.25, 27.05], [0.75, 27.5], [0.3, 27.68], [0, 27.7]]), `float h=vP.y+37., a=atan(vP.x-uPost.x,vP.z-uPost.z), run=fbm(vec2(a*1.1,h*.22)), chip=smoothstep(.70,.74,fbm(vec2(a*4.+4.,h*1.7))+.12*smoothstep(5.,0.,h));
    N=normalize(N+(vec3(n2(vec2(a*2.,h*.9)),n2(vec2(a*2.+9.,h*.9)),n2(vec2(a*2.+19.,h*.9)))-.5)*.07); vec3 alb=mix(vec3(.020,.021,.023),vec3(.060,.040,.030),chip*.7)*(.8+.4*run); vec3 c=dusk(N,V,alb,.62+.15*run,0.)*vec3(.92,1.,1.12)*1.6*mix(.25,1.,smoothstep(0.,3.,h))*(1.-.35*smoothstep(3.,0.,h));`, LANE); iron.material.vertexShader = POSTED; yield;
  k.mirror = -37; plinth(k, 'yard', '', { level: 'mix(vec3(1.5,1.52,1.85),vec3(1.55,1.58,1.68),smoothstep(-37.,-31.5,vP.y))' });
  k.word({ text: 'YARD', big: 17.5, z: -48, deep: 5 }, LANE, `
    float face=smoothstep(.6,.9,abs(N.z)), worn=n2(vP.xy*.35)*.6+n2(vP.xy*2.1)*.4; N=normalize(N+face*vec3((n2(vP.xy*.05)-.5)*.10,(vP.y-38.)*.030+(n2(vP.xy*.05+5.)-.5)*.10,0.)); // cut from thick sheet, blued like the hands, and a little hollow: the top of a letter shows the ground, its foot the sky
    float roll=n2(vec2(vP.x*5.,vP.y*.22))*.6+n2(vec2(vP.x*13.,vP.y*.5+4.))*.4-.5, heat=n2(vP.xy*.075+2.); vec3 R=reflect(-V,normalize(N+vec3(roll*.05*face,0.,0.))), alb=mix(vec3(.034,.050,.125),mix(vec3(.020,.042,.122),vec3(.052,.040,.118),smoothstep(.45,.95,heat)*.35),face)*(.90+.12*worn+.30*roll*face); // the fire leaves it deep blue, towards violet where it was hotter, and the lines of the rolling show
    vec3 m=view(R,2.4+worn), c=m*alb*2.7*mix(1.,.62+.62*smoothstep(47.,30.,vP.y),face)+lit(N,V,vec3(-.35,.66,.66),alb*2.4,.34+.10*worn,1.)*vec3(.90,.92,1.)*1.1+alb*vec3(.24,.26,.30);`);
}
const LANE = STONE + SHOT + 'const float GAIN=1.6;';

const dice = s => () => (s = s * 16807 % 2147483647) / 2147483647;
// what the sun and the sky do not reach on the ground: drawn once, looking along the sun (red the small things, blue the stone) and straight down (green)
function shades(r, small, stone, along, down) {
  const t = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), scene = new THREE.Scene(), all = [[small, [1, 0, 0], 1], [small, [0, 1, 0], 0], [stone, [0, 0, 1], 1]].map(([g, colour, sun]) => new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { colour: { value: new THREE.Vector3(...colour) }, sun: { value: sun } }, // one program for the three
    vertexShader: `uniform float sun; void main(){ vec3 p=position; p.xz-=${along}*max(p.y+${down},0.)*sun; gl_Position=vec4((p.xz-vec2(10.,-10.))/vec2(60.,50.),0.,1.); }`, fragmentShader: 'uniform vec3 colour; void main(){ gl_FragColor=vec4(colour,1.); }' })));
  for (const o of all) { o.frustumCulled = false; scene.add(o); } scene.background = new THREE.Color(0); r.setRenderTarget(t); r.render(scene, new THREE.Camera()); r.setRenderTarget(null); all.forEach(o => o.material.dispose()); return t;
}

// ---------------------------------------------------------------- the night post: the Post Office Railway under Mount Pleasant, warm lamps far off, water between the rails
// Built whole in Blender (bake/tunnel.py) and rendered from where the eye rests; that picture is thrown from there on to the same tunnel, drawn simply: its lining, its floor, the rails, the wall at its end and the two small tunnels behind that
const NIGHT = STONE + SHOT + `const float GAIN=1.6; uniform float uLamp; /* how much light its lamps still give */ float flake(vec2 p){ return n2(p*.62+3.)*.86+n2(p*1.7+8.)*.14; } const vec3 LAMP=vec3(53.,36.,-204.), DEEP=vec3(-140.5,33.,-273.6), GLOW=vec3(1.,.60,.28), KEY=vec3(-.480,.527,.702);
float haze(vec3 l, float d, vec3 at){ vec3 a=at-uEye; float t=dot(a,l), h=sqrt(max(dot(a,a)-t*t,0.)+90.); return (atan((d-t)/h)+atan(t/h))/h; }
vec3 mist(vec3 c, vec3 P){ vec3 l=P-uEye; float d=length(l); l/=d; return (c+GLOW*(haze(l,d,LAMP)+haze(l,d,DEEP))*.05*n2(vec2(P.x*.012+uTime*.05,P.y*.022+P.z*.006))*uOn)*uLamp; }`; // damp air drifts: the glow round the lamps is in the picture, this only moves in it
const SLOPE = 0.25, WALL = -440, TRACK = 40.7, POOLS = [[4, 36, 19, 27, 0.95], [-4, -78, 17, 44, 0.90], [42, 6, 6.6, 46, 0.78], [42, -150, 6.6, 66, 0.74], [-42, 34, 6.6, 34, 0.76], [-42, -84, 6.6, 52, 0.74], [76, -52, 10, 30, 0.66], [-78, -92, 11, 34, 0.66], [4, -236, 19, 70, 0.84], [0, -390, 22, 50, 0.74]]; // the same numbers as in bake/tunnel.py
const POOLED = `float pooled(vec2 p){ float x=p.x+2.2*sin(p.y*.11+1.)+1.1*sin(p.y*.37+p.x*.21)+.45*sin(p.y*.93+p.x*.67+2.), z=p.y+4.*sin(p.x*.13+2.)+1.6*sin(p.x*.41+p.y*.17)+.6*sin(p.x*1.1+p.y*.52+1.), u=x-z*${SLOPE}; float g=0.; vec2 q; ${POOLS.map(([x, z, a, b, k]) => `q=vec2(u-(${x.toFixed(1)}),z-(${z.toFixed(1)}))/vec2(${a.toFixed(1)},${b.toFixed(1)}); g+=${k.toFixed(2)}*exp(-dot(q,q));`).join(' ')} return g; }`;
const NIGHT_SLICE = [0.322998046875, 0.35400390625]; // night-s.webp
function tunnel() { // along its own axis, then turned: the lining and what lies behind the wall, the rails; and the floors for themselves. Where the camera falls into it, it is as wide as the hole in the ground (EARTH) and straight in front
  const F = -38, turn = Math.atan(SLOPE), list = [], floors = [], bend = z => { const t = max(0, WALL - z) / 620; return [-620 * (1 - cos(t)), z < WALL ? WALL - 620 * sin(t) : z]; };
  const sheetOf = (rows, n) => { const p = rows.flat(2), ix = []; for (let j = 1; j < rows.length; j++) for (let i = 1; i <= n; i++) { const k = j * (n + 1) + i; ix.push(k - n - 2, k - 1, k - n - 1, k - n - 1, k - 1, k); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const flat = g.toNonIndexed(); flat.computeVertexNormals(); return flat; };
  const pipe = (r, y, x, zs, n) => { const rings = [], low = []; for (const z of zs) { const m = smooth(30, 98, z), R = mix(r, 90, m), a0 = Math.acos((F - y) / R), [dx, w] = bend(z), X = x + dx - z * SLOPE * m; rings.push(Array.from({ length: n + 1 }, (_, i) => { const a = mix(-a0, a0, i / n); return [X + R * sin(a), y + R * cos(a), w]; })); low.push([1, 0].map(e => [X + R * sin(a0) * (e ? -1 : 1), F, w])); } list.push([sheetOf(rings, n), 0]); floors.push([sheetOf(low, 1), 0]); };
  pipe(108, 14, 0, [98, 86, 74, 62, 46, 30, 0, -40, -90, -160, -240, -330, WALL], 48); for (const s of [-1, 1]) pipe(34, -12, s * TRACK, [WALL, -470, -500, -530, -560, -590, -620, -650, -690], 24);
  const wall = new THREE.Shape().absarc(0, 14, 109, 0, 2 * PI); for (const s of [-1, 1]) wall.holes.push(new THREE.Path().absarc(s * TRACK, -12, 34, 0, 2 * PI)); list.push([new THREE.ShapeGeometry(wall, 64).translate(0, 0, WALL), 0]);
  for (const s of [-TRACK, TRACK]) { list.push([new THREE.PlaneGeometry(90, 80).translate(s - 49, -12, -684), 0]); for (const g of [-8.73, 8.73]) list.push([new THREE.BoxGeometry(1.24, 2.93, 80 - WALL).translate(s + g, F + 1.465, (80 + WALL) / 2), 0]); }
  return [list, floors].map(l => { const g = merge(l).rotateY(turn); g.computeVertexNormals(); return g; });
}
function* night(k) {
  yield* photo(k, 'night', NIGHT_SLICE, [0, 0, 0], [0, 0, 0]); k.u.uLamp = { value: 1 }; const u = k.u, stone = k.baked.block, [iron, floor_] = tunnel();
  const dark = shades(k.r, stone, stone, 'vec2(-.68,1.33)', '38.'); k.keep(dark); u.uCast = { value: dark.texture }; yield;
  k.add(iron, 'if(uMirror>.5) discard; /* the water in the picture shows it already */ vec3 c=mist(shot(vP)*GAIN,vP);', NIGHT, { sides: true }); yield;
  // the floor. The tunnel mirrored in it is in the picture; the watch, its stand and the letters are mirrored live: clear in standing water, drawn out and broken where it is only damp
  k.add(floor_, `float g=pooled(vP.xz), pool=smoothstep(.40,.47,g), a=n2(vP.xz*.10+uTime*.05), b=n2((vP.xz+vec2(.6,0.))*.10+uTime*.05)-a, e=n2((vP.xz+vec2(0.,.6))*.10+uTime*.05)-a; vec2 rip=vec2(b,e)*pool; vec3 s=shot(vP+vec3(rip.x*5.,0.,rip.y*14.));
    vec2 at=(vP.xz-vec2(10.,-10.))/vec2(120.,100.)+.5; vec3 c=s*GAIN*beside(vP)*mix(1.-.62*textureLod(uCast,at,3.).b,1.,pool*.8); float nv=max(dot(N,V),0.), F=.02+.98*pow(1.-nv,5.), wet=.30+.45*smoothstep(.10,.40,g), w=n2(vP.xz*.55);
    vec4 m=vec4(0.); vec2 bend=vec2((w-.5)*.012+(n2(vP.xz*1.9)-.5)*.007,(n2(vP.xz*.35+7.)-.5)*.02); for(int i=0;i<5;i++){ float q=float(i)-2.; m+=seen(vP,bend+vec2(0.,q*.013),2.6)*(.30-.07*abs(q)); } m/=1.08; vec4 clear_=seen(vP,vec2(rip.x*.10,rip.y*.16),1.);
    c=mix(c*(1.-m.a*wet*.55)+m.rgb*F*wet*1.2,c*(1.-clear_.a*.94)+clear_.rgb*F*1.5,pool); c=mist(c,vP);`, NIGHT + POOLED + 'uniform sampler2D uCast;', { floor: true, sides: true }); yield;
  plinth(k, 'night', 'uniform float uLamp;', { level: 'uLamp' });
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
  k.add(sheet(80, 90, 0, 5, -346), `float d=length((vP.xy-vec2(0.,-4.))/vec2(34.,40.)); vec3 c=vec3(.50,.25,.09)*exp(-d*d*2.2)*(1.-max(uOn,0.));`, WATER, { glow: true });
  k.add(sheet(80, 90, 0, 5, -347), `if(uOn>=0.) discard; vec3 c=vec3(.020,.011,.006)*(.7+.6*n2(vec2(vP.x*.16,floor(vP.y/2.6)*7.)));`, WATER); // with the watch apart one looks right at the door, and the square behind it is not drawn while we stand here
  k.word({ text: 'RESERVOIR', big: 15.6, z: -52, deep: 4 }, WATER, `
    float face=smoothstep(.6,.9,N.z); vec3 alb=mix(vec3(.74,.75,.69),vec3(.64,.68,.60),fbm(vP.xy*.1)); vec3 c=day(vP,normalize(N+vec3(0.,.35,.0)),V,alb,.35)*mix(1.2,2.1,face)+alb*vec3(.44,.45,.41)*face; c+=vec3(.6,.75,.62)*web(vP.xy*1.3)*.22*face;`);
  k.mirror = -36; motes(k, 40, [120, 60, 90], [0, 12, -45], 0.32, [0.55, 0.66, 0.55]);
}

// ---------------------------------------------------------------- the lamplighter: a wet square at blue hour. Its lamps light one after another as you come in
const POSTS = [[60, -22], [-64, -70], [76, -190], [-86, -250], [76, -370], [-86, -430], [76, -560], [-86, -640], [76, -770]], FLAME = 12; // where its lamps stand (bake/square.py): x, z, and how high they burn
const SQUARE = SHOT + ` const float GAIN=1.6;`;
function* lamplighter(k) {
  const lamps = k.baked.rest[1]; lamps.colorSpace = THREE.SRGBColorSpace; lamps.anisotropy = 4; k.u.uLamps = { value: lamps }; k.keep(lamps); k.r.initTexture(lamps); yield;
  yield* photo(k, 'lamplighter', [0.322998046875, 0.35400390625], [0, 0, 0], [0, 0, 0]); const [walls, ground] = street(-38, [[-250, 0], [-250, -900]], [[232, 0], [232, -900]], -940);
  k.add(walls, 'if(uMirror>.5) discard; /* the wet stone in the picture shows them already */ vec3 c=shot(vP)*GAIN*mix(.16,1.,uOn);', STONE + SQUARE, { sides: true }); yield;
  // the wet ground. The square is in the picture; the watch, its stand and the letters are mirrored live, drawn out downwards and broken by the stones
  k.add(ground, `vec3 s=shot(vP), c=s*GAIN*mix(.16,1.,uOn)*beside(vP); float wet=smoothstep(.02,.22,dot(s,vec3(.33)))*.55+.45, w=n2(vP.xz*.55);
    vec2 bend=vec2((w-.5)*.012+(n2(vP.xz*1.9)-.5)*.006,(n2(vP.xz*.35+7.)-.5)*.02); float nv=max(dot(N,V),0.), F=.02+.98*pow(1.-nv,5.); vec4 m=vec4(0.); for(int i=0;i<5;i++){ float q=float(i)-2.; m+=seen(vP,bend+vec2(0.,q*.012),2.4)*(.30-.07*abs(q)); } m/=1.08; float pool=smoothstep(.0,.35,1.-s.r/max(s.b,1e-4)); /* where the picture shows the sky in standing water, what stands before the sky hides it; and it takes most of the glow from the wet stones */ c=c*(1.-m.a*mix(.74,.86,pool))+m.rgb*F*wet*2.3;`, STONE + SQUARE, { floor: true, sides: true }); yield;
  // the lamps are shapes of their own, so that near ones pass far ones when the camera moves. Their light is in their own picture, thrown on to them from where the eye rests
  const post = k.baked.post; post.computeVertexNormals(); const all = merge(POSTS.map(([x, z], j) => post.clone().rotateY(0.3 * j + 0.35).translate(x, -38, z)));
  k.add(all, `if(uMirror>.5) discard; vec3 e=vP-vec3(0.,0.,165.); vec3 c=texture2D(uLamps,(e.xy*165./-e.z-vec2(-130.,-75.))/vec2(260.,131.)).rgb*GAIN*mix(.12,1.,uOn);`, STONE + SQUARE + 'uniform sampler2D uLamps;', { sides: true }); yield;
  // damp air round each of them
  k.add(merge(POSTS.map(([x, z], j) => [new THREE.CircleGeometry(26, 32).translate(x, FLAME, z), j])), `if(uMirror>.5) discard; float at[${POSTS.length * 2}]=float[](${POSTS.flat().map(n => n.toFixed(1))}); int i=int(vTag+.5)*2; float d=max(0.,1.-length(vP-vec3(at[i],${FLAME.toFixed(1)},at[i+1]))/26.); vec3 c=vec3(1.,.62,.30)*uOn*(.10*d*d+.22*pow(d,5.));`, STONE + SQUARE, { glow: true }); yield;
  plinth(k, 'lamplighter', SQUARE, { level: '(.10+.90*uOn)', polish: `float stone=step(vP.y,-34.87)+step(-34.07,vP.y); vec3 brass=vec3(1.,.72,.34), seenIn=mix(view(R,1.6),vec3(.020,.010,.006),strap)*uOn;
    c=mix(c+brass*view(normalize(R+vec3(0.,.12*(n2(vec2(vP.x*.7,vP.y*26.))-.5),0.)),3.)*uOn,c,stone); c+=stone*seenIn*F*.45*mix(.38,1.,step(-34.07,vP.y)) /* the upper block stands in the way */ *mix(1.,t.a,.35*here);` }); yield;
  k.mirror = -38; k.word({ text: 'LAMPLIGHTER', big: 15.6, z: -40, deep: 4 }, STONE + SQUARE, `
    vec3 alb=vec3(1.,.72,.34); vec3 M=normalize(N+vec3((vP.x)*.0016,.14+(vP.y-30.)*.012,0.)+vec3(0.,(n2(vP.xy*vec2(.05,2.2))-.5)*.07,0.)); vec3 R=reflect(-V,M); float face=smoothstep(.6,.9,N.z); vec3 s=view(R,2.6), c=mix(s,vec3(1.,.86,.70)*dot(s,vec3(.33)),.75)*alb*1.2*uOn+alb*vec3(1.,.72,.42)*face*(.62+.24*fbm(vP.xy*vec2(.05,.4)))*uOn;`);
}

// ---------------------------------------------------------------- what is between the rooms: Clerkenwell, cut open
const EARTH = `float inTunnel(vec2 p){ return length(p-vec2(0.,-176.))-90.; } float inHall(vec2 p){ p-=vec2(240.,-190.); float a=length(p-vec2(0.,14.))-70.; return max(p.y>14.?a:abs(p.x)-70.,-p.y-50.); }`;
function earth(k) {
  k.add(sheet(1000, 700, 120, -386.99, 100), `float t=inTunnel(vP.xy), h=inHall(vP.xy); if(t<0.||h<0.) discard; float y=-37.-vP.y+3.*(fbm(vP.xy*.03)-.5), n=fbm(vP.xy*.09), w=n2(vP.xy*.6); vec3 c=mix(vec3(.52,.49,.44),vec3(.62,.59,.53),h2(vec2(floor(vP.x/34.),1.)))*(.8+.3*w)*(1.-.7*smoothstep(1.,.0,min(mod(vP.x,34.),34.-mod(vP.x,34.))));
    c=mix(c,vec3(.55,.43,.27)*(.7+.5*w),smoothstep(7.2,7.8,y)); c=mix(c,vec3(.24,.17,.12)*(.6+.9*n),smoothstep(15.,17.,y)); float stone=smoothstep(.80,.84,n2(vP.xy*vec2(.62,.95)+3.)+.10*n2(vP.xy*2.6)); c=mix(c,vec3(.33,.27,.22)*(.7+.5*w),.6*stone*smoothstep(17.,20.,y)*smoothstep(50.,44.,y)); c=mix(c,vec3(.13,.155,.185)*(.55+.9*n),smoothstep(44.,50.,y)); c*=1.-.35*smoothstep(.5,.8,n2(vec2(vP.x*.02,y*.5)));
    c*=.72+.56*fbm(vP.xy*.55)+.22*(n2(vP.xy*2.6)-.5); float iron=smoothstep(5.2,4.6,t); c=mix(c,vec3(.13,.17,.24)*(.7+.6*w)*(1.+smoothstep(4.6,3.8,t)*smoothstep(3.,3.8,t)*1.6),iron); float ar=smoothstep(10.4,9.8,h), an=atan(vP.y+176.,vP.x-240.)*24.; vec3 br=mix(vec3(.34,.19,.12),vec3(.46,.28,.18),h2(vec2(floor(an/2.),floor(h/3.5))))*(1.-.5*smoothstep(.35,.1,min(mod(an,2.),mod(h,3.5)))); c=mix(c,br*(.7+.5*w),ar);
    vec2 e=vP.xy-uEye.xy; c*=1.05*exp(-dot(e,e)/2600.)+.06; c+=vec3(.05,.13,.30)*exp(-t/9.)*.7+vec3(.03,.14,.08)*exp(-h/11.)*.8;`, EARTH);
}

const MAKE = [yard, night, reservoir, lamplighter], NEEDS = [['yard', 'yard-view'], ['night', 'night-view'], ['reservoir'], ['lamplighter', 'lamplighter-view', 'lamplighter-posts']];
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
    group.position.set(...(i < 0 ? [0, 0, 0] : HOME[i])); group.visible = true; group.traverse(o => { o.frustumCulled = o !== k.type && o.frustumCulled; }); this.root.add(group); await this.#heat(group); if (k.mirror !== null && this.#half) this.#seen(k, ...this.#half); group.visible = false; return k;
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
      if (n === 3) { u.uOn.value = smooth(0.45, 0.95, v - 2); } if (n === 2) u.uOn.value = rest ? -1 : smooth(2.15, 2.6, v); if (n === 1) u.uLamp.value = this.lamp;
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
      if (!k || k.mirror === null || !k.group.visible) continue; const t = this.#seen(k, w, h);
      if (t.width !== w || t.height !== h) t.setSize(w, h);
      c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrix.elements[9] *= -1; /* from below, the picture is shifted the other way: else the lower part of an upright window lies outside it */ c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.position.set(0, 2 * (this.root.position.y + k.group.position.y + k.mirror), cam.position.z); c.updateMatrixWorld(true);
      k.floors.forEach(m => { m.visible = false; }); if (ground) this.#ground.group.visible = false; k.u.uMirror.value = 1; k.u.uLevel.value = k.mirror; k.u.uSeenM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).multiply(k.group.matrixWorld); k.u.uSeen.value = this.blank;
      // a floor shows only what lies above its far edge: the rest of this picture nobody ever sees, so it is not drawn. The seventh part of the height is kept below it for the swells and the blur
      let far = 0; for (const { geometry: g } of k.floors) { g.boundingBox ?? g.computeBoundingBox(); far = min(far, g.boundingBox.min.z); } const e = k.u.uSeenM.value.elements, y = (e[5] * k.mirror + e[9] * far + e[13]) / (e[7] * k.mirror + e[11] * far + e[15]), from = max(0, min(h - 1, floor(h * (y * 0.5 + 0.5 - 1 / 7)))) || 0;
      t.scissorTest = false; r.setRenderTarget(t); r.clear(); t.scissor.set(0, from, w, h - from); t.scissorTest = true; r.setRenderTarget(t); r.render(scene, c); r.setRenderTarget(null); k.floors.forEach(m => { m.visible = true; }); if (ground) this.#ground.group.visible = true; k.u.uMirror.value = 0; k.u.uSeen.value = t.texture;
    }
  }
  dispose() { this.#dead = true; [...this.#rooms, this.#ground].forEach(k => k && this.#free(k)); }
}
const UP = new THREE.Vector3(0, 1, 0), V1 = new THREE.Vector3(), V2 = new THREE.Vector3();
