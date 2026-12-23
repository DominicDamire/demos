// The four sets the watches stand in, and the ground between them. Millimetres, like the watch: these are small sets on a table, photographed.
// They light themselves: every surface has its own shader with the lamps of its room written in, so the watch's own light and shadows never touch them.
// The walk is Clerkenwell from the pavement down: a yard in the morning, the mail tunnel under it, the covered reservoir beside that, and the lamp store behind the reservoir's last arch.
import * as THREE from './vendor/three.module.min.js';
import { TAU, clamp, mix, smooth, slab, turned } from './shapes.js';
import { HANGS, STANDS, SIZE } from './cases.js';
import { letter } from './letters.js';
const { sin, cos, PI, max, min, floor, abs } = Math;

export const HOME = [[0, 0, 0], [0, -190, 0], [240, -190, 0], [240, -190, -520]]; // where the watch hangs in each room
export const STAND = 165, LIFTED = 13; // how far the camera stands from it, and how much higher it hangs in an upright window, where the words lie below
export const halfHigh = (w, h) => max(27.5 * h / w, clamp(118 * h / w, 44, 54)); // half of what the camera sees at the watch, in mm. The watch is 54 mm tall, 41 wide: about half the height of a wide window, 73% of the width of a phone
const OVER = 28.6; // where the giant names stand, mm above the middle: just clear of the straps
export const upright = (w, h) => w / h <= 1.25 || w < 700; // the same limit as in home.css

const KIT = `
varying vec3 vP; varying vec3 vN; varying float vTag;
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
const VERT = `attribute float tag; varying vec3 vP; varying vec3 vN; varying float vTag;
void main(){ vec4 p=vec4(position,1.); vec3 n=normal;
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
// half a tube seen from inside, along z: a vault
const vault = (r, x, y, z0, z1, n = 40) => { const p = [], q = []; for (let i = 0; i < n; i++) { const a = i / n * PI, b = (i + 1) / n * PI, A = [cos(a), sin(a)], B = [cos(b), sin(b)], v = (c, z) => [x + r * c[0], y + r * c[1], z]; p.push(...v(A, z0), ...v(B, z0), ...v(B, z1), ...v(A, z0), ...v(B, z1), ...v(A, z1)); for (const c of [A, B, B, A, B, A]) q.push(-c[0], -c[1], 0); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); return g; };
const arch = (r, x, y, n = 28) => Array.from({ length: n + 1 }, (_, i) => [x - r * cos(i / n * PI), y + r * sin(i / n * PI)]);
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
    fragmentShader: `varying vec3 vC; uniform float uDim; void main(){ gl_FragColor=vec4(${v(colour)}*max(0.,vC.z)*smoothstep(1.,0.,length(vC.xy))*uDim,1.);\n#include <colorspace_fragment>\n}` })); m.frustumCulled = false; k.group.add(m);
}

// ---------------------------------------------------------------- the yard: slabs of honed travertine leaning in the morning, on York stone, under a tree. Blued letters, like the hands
const PLATES = [[-215, -168, 44, -112], [-166, -128, 78, -100], [-126, -97, 52, -116], [-95, -58, 88, -104], [-56, -31, 40, -92], [-29, 8, 70, -114], [10, 52, 96, -102], [54, 78, 48, -94], [80, 121, 82, -110], [123, 151, 58, -98], [153, 216, 74, -114]]; // from, to, top, face
const SUN = `const vec3 SUN=vec3(-.52,.6,.608);`;
const YARD = SUN + `
vec3 sky(vec3 d){ vec3 c=mix(vec3(.93,.90,.85),vec3(.50,.63,.80),smoothstep(-.02,.75,d.y)); c=mix(c,vec3(.36,.35,.33),smoothstep(.02,-.22,d.y)); return c+vec3(1.,.86,.62)*.9*pow(max(dot(d,SUN),0.),6.); }
uniform sampler2D uWall, uFloor, uStone, uLeaf;
float disc(vec3 P){ vec3 q=P-SUN*(P.z/SUN.z); vec2 a=abs(q.xy)-vec2(9.,27.); return mix(.18,1.,smoothstep(-1.6,2.6,min(length(q.xy)-20.,max(a.x,a.y)))); }
float leaves(vec3 P){ vec2 p=(P.xy-SUN.xy*(P.z/SUN.z))/165.; float gust=.6+.4*sin(uTime*.31); vec2 s=gust*.013*vec2(sin(uTime*.83+p.y*7.),.6*sin(uTime*.61+p.x*8.+1.)); float near=texture2D(uLeaf,p+s,1.6).r, high=texture2D(uLeaf,p*.61+.37+s.yx*.8+gust*.01*sin(uTime*.37),3.6).r; return mix(.30,1.,near)*mix(.42,1.,high); }`; // two boughs along the sun: a near one, and one high up, softer. Both move in the wind
// the tree: leaves on twigs, drawn once. Black is shade. It repeats without a seam
function canopy() {
  const S = 1024, c = Object.assign(document.createElement('canvas'), { width: S, height: S }), x = c.getContext('2d', { willReadFrequently: true }); let n = 11; const r = () => (n = n * 16807 % 2147483647) / 2147483647; x.fillStyle = '#fff'; x.fillRect(0, 0, S, S); x.fillStyle = x.strokeStyle = '#000'; // no x.filter here: a blur on every leaf crashes the graphics process
  const tiled = draw => { for (const i of [-S, 0, S]) for (const j of [-S, 0, S]) { x.save(); x.translate(i, j); draw(); x.restore(); } };
  for (let b = 0; b < 17; b++) { let px = r() * S, py = r() * S, a = 0.5 + r() * 1.1; const twig = [[px, py]], on = [];
    for (let k = 0; k < 11; k++) { a += (r() - 0.5) * 0.5; px += cos(a) * 25; py += sin(a) * 25; twig.push([px, py]); on.push([px, py, a + (k % 2 ? 1 : -1) * (0.6 + r() * 0.5), 27 + r() * 20, 0.25 + r() * 0.17]); }
    tiled(() => { x.lineWidth = 2.6; x.beginPath(); twig.forEach(p => x.lineTo(...p)); x.stroke(); for (const [X, Y, t, l, w] of on) { x.save(); x.translate(X, Y); x.rotate(t); x.beginPath(); x.moveTo(3, 0); x.bezierCurveTo(l * 0.3, -l * w * 1.5, l * 0.75, -l * w, l * 1.12, 0); x.bezierCurveTo(l * 0.75, l * w, l * 0.3, l * w * 1.5, 3, 0); x.fill(); x.restore(); } }); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function* yard(k) {
  const boxes = PLATES.flatMap(([a, b, top, z]) => [new THREE.Vector4((a + b) / 2, (top - 31) / 2, z - 3, (b - a) / 2), new THREE.Vector4((top + 31) / 2, 3, 0, 0)]);
  const bake = (wall) => quadPass(k.r, wall ? 1536 : 768, wall ? 480 : 512, `varying vec2 vU; uniform vec4 uB[${boxes.length}]; ${SUN}
    bool hit(vec3 o, vec3 d){ for(int i=0;i<${PLATES.length};i++){ vec4 a=uB[i*2], b=uB[i*2+1]; vec3 c=a.xyz, h=vec3(a.w,b.x,b.y), m=1./d, n=m*(o-c), k=abs(m)*h, p=-n-k, q=-n+k; float s=max(max(p.x,p.y),p.z), e=min(min(q.x,q.y),q.z); if(s<e&&e>.02) return true; } return false; }
    void main(){ vec3 P, N; ${wall ? 'P=vec3(mix(-216.,216.,vU.x),mix(-31.,100.,vU.y),-150.); N=vec3(0.,0.,1.); for(int i=0;i<' + PLATES.length + ';i++) if(abs(P.x-uB[i*2].x)<uB[i*2].w+.9) P.z=uB[i*2].z+3.05;' : 'P=vec3(mix(-216.,216.,vU.x),-30.95,mix(-130.,110.,vU.y)); N=vec3(0.,1.,0.);'}
      float s=0., a=0.; vec3 e=normalize(cross(SUN,vec3(0.,0.,1.))), g=cross(SUN,e), T=N.zxy, B=cross(N,T); // the same turns for every point: no grain
      for(int i=0;i<40;i++){ float f=(float(i)+.5)/40., q=float(i)*2.39996, r=sqrt(f); vec2 c=vec2(cos(q),sin(q))*r; if(!hit(P+N*.1,normalize(SUN+(e*c.x+g*c.y)*.022))) s+=1.; if(!hit(P+N*.1,T*c.x+B*c.y+N*sqrt(1.-f))) a+=1.; } gl_FragColor=vec4(s/40.,a/40.,0.,1.); }`, { uB: { value: boxes } });
  const wall = bake(true); yield; const ground = bake(false); yield; const leaf = canopy(); yield; k.keep(wall, ground, leaf); Object.assign(k.u, { uWall: { value: wall.texture }, uFloor: { value: ground.texture }, uLeaf: { value: leaf }, uStone: { value: k.stone } }); k.r.initTexture(leaf); k.r.initTexture(k.stone); yield;
  k.add(sheet(1400, 454, 0, 143, -300), `vec3 c=mix(vec3(1.,.93,.82),vec3(.62,.74,.87),smoothstep(-20.,170.,vP.y+vP.x*.12)); c+=vec3(.3,.2,.08)*exp(-length(vP.xy-vec2(-150.,20.))/90.); c=mix(c,vec3(1.,.97,.92),.5*smoothstep(.45,.75,fbm(vP.xy*vec2(.006,.02)))); `, YARD);
  k.add(merge(PLATES.map(([a, b, top, z], i) => [block(a, b, -31, top, z - 6, z, 0.9), i])), `
    float t=vTag, v=h1(t*3.7+1.), flip=step(.5,h1(t+9.))*2.-1., front=step(.5,abs(N.z)); vec2 q=abs(N.x)>.7?vec2(vP.z,vP.y):abs(N.y)>.7?vP.xz:vP.xy; float tilt=(v-.5)*.16; q=mat2(1.,tilt,-tilt,1.)*q*vec2(flip,1.); // every slab is another piece of the stone
    vec3 alb=texture2D(uStone,q/165.+vec2(h1(t*5.1),h1(t*7.3))).rgb; float gray=dot(alb,vec3(.3,.6,.1)), dark=step(.5,h1(t*2.9+4.))*.75; alb=mix(vec3(gray),alb,.62)*mix(vec3(.98,.96,.93),vec3(1.04,1.03,1.02),v); alb=mix(alb,vec3(.60,.585,.565)*pow(gray,1.5)*1.25,dark); /* some warm, some silver */
    vec2 w2=vec2(.8,3.4); float px=fwidth(vP.y), pit=smoothstep(.80,.88,n2(q*w2+t*7.)*.75+.25*n2(q*w2*3.1))*smoothstep(.45,.7,n2(vec2(q.x*.05,q.y*.45)+t))*clamp(1.3-px*3.,0.,1.); alb*=1.-.45*pit; // the small open pores of travertine
    float jy=mix(8.,34.,v), dj=abs(vP.y-jy), joint=(1.-smoothstep(.10,.10+px,dj))*front*.8, lip=(1.-smoothstep(.2,.75+px,dj))*front; N=normalize(N+vec3((n2(q*1.7)-.5)*.02,sign(jy-vP.y)*-.25*lip*(1.-joint)+(n2(q*1.7+5.)-.5)*.02,0.));
    vec2 lm=texture2D(uWall,vec2((vP.x+216.)/432.,(vP.y+31.)/131.)).rg; if(front<.5) lm=vec2(.9,.75);
    float sun=lm.x*leaves(vP)*disc(vP), ao=lm.y*(1.-.75*exp(-(vP.y+31.)*.55))*(1.-.6*exp(-(vP.y+31.)*3.))*(1.-.75*joint);
    vec3 R=reflect(-V,N), c=alb*(mix(vec3(.50,.52,.55),vec3(.44,.52,.64),N.y*.5+.5)*ao+vec3(1.,.90,.74)*1.18*sun*(1.-joint)*max(dot(N,SUN),0.)); c+=sky(R)*(.022+.35*pow(1.-max(dot(V,N),0.),5.))*ao*(1.-pit);`, YARD); yield;
  k.add(sheet(432, 230, 0, -31, -15, -PI / 2), `
    vec2 p=vP.xz; float row=floor(p.y/26.); vec2 st=vec2(38.+10.*h1(row),26.), q=vec2(p.x+row*17.3+h1(row)*20.,p.y), id=floor(q/st), f=q-id*st, e=min(f,st-f); float d=min(e.x,e.y)+(n2(p*.8)-.5)*.35, w=fwidth(p.y)*.7, joint=1.-edge(d-.55,w+.12);
    float a=fbm(p*.11+id*3.), b=n2(p*1.6), tone=h2(id+3.); vec3 alb=mix(vec3(.55,.52,.46),vec3(.68,.655,.60),tone)*(.78+.36*a)*(.93+.14*b); alb=mix(alb,vec3(.20,.19,.165),joint*.85);
    N=normalize(vec3((n2(p*.5)-.5)*.10+(b-.5)*.07,1.,(n2(p*.5+9.)-.5)*.10)); float wet=smoothstep(.50,.66,fbm(p*.026+2.))*(1.-joint);
    vec2 lm=texture2D(uFloor,vec2((vP.x+216.)/432.,(vP.z+130.)/240.)).rg; float sun=lm.x*leaves(vP)*disc(vP)*foot(vP), ao=lm.y*(.30+.70*under(vP,21.))*foot(vP);
    vec3 R=reflect(-V,normalize(mix(N,vec3(0.,1.,0.),wet*.8))); float F=.04+.5*pow(1.-max(dot(V,N),0.),4.);
    vec3 c=alb*(vec3(.52,.60,.70)*ao*.85+vec3(1.,.9,.74)*1.35*sun*max(N.y*.62,0.))+sky(R)*F*(.12+.75*wet)*ao; `, YARD);
  k.word({ text: 'YARD', big: 17.5, z: -48, deep: 5 }, YARD, `
    vec3 R=reflect(-V,normalize(N+vec3((n2(vP.xy*.09)-.5)*.10,(n2(vP.xy*.09+5.)-.5)*.12,0.))); vec3 alb=mix(vec3(.05,.10,.30),vec3(.20,.12,.36),smoothstep(.75,.25,abs(N.z))); alb=mix(alb,vec3(.09,.19,.44),n2(vP.xy*.05));
    float sun=mix(.4,1.,leaves(vP))*disc(vP); vec3 c=sky(R)*alb*1.05+lit(N,V,SUN,alb*1.6,.26,1.)*vec3(1.,.9,.75)*sun*1.1;`);
  motes(k, 46, [130, 70, 90], [0, 6, -15], 0.3, [0.75, 0.66, 0.45]);
}

// ---------------------------------------------------------------- the night post: a cast iron mail tunnel, rings and bolts, two wet rails, one lamp far off and the red light of the last train
const NIGHT = `
vec3 lamp(vec3 P, vec3 N, vec3 V, vec3 alb, float ro, float me){ vec3 s=vec3(0.); float n=floor((P.z+20.)/104.+.5); for(int i=-1;i<=1;i++){ float z=min((n+float(i))*104.-20.,84.); vec3 l=vec3(-56.,60.,z)-P; float d=dot(l,l); s+=lit(N,V,normalize(l),alb,ro,me)*vec3(.42,.66,1.)*1900./(d+420.); }
  float q=fract(uTime/15.); vec3 w=vec3(48.,46.,mix(-560.,190.,q))-P; float dw=dot(w,w); s+=lit(N,V,w/sqrt(dw),alb,ro,me)*vec3(.62,.82,1.)*5200.*smoothstep(0.,.25,q)*smoothstep(1.,.85,q)/(dw+900.); // a light that goes slowly down the tunnel towards you
  vec3 e=vec3(0.,8.,-640.)-P; s+=lit(N,V,normalize(e),alb,ro,me)*vec3(.55,.78,1.)*.5; return s; }
vec3 air(vec3 c, float z){ float d=max(0.,-z); return mix(c,vec3(.045,.115,.30)*(1.+1.6*exp(-dot(vP.xy-vec2(0.,8.),vP.xy-vec2(0.,8.))/900.)),1.-exp(-d*.0021)); }`;
const R0 = 90;
function* night(k) {
  const ringed = turned(Array.from({ length: 31 }, (_, i) => { const z = 116 - i * 26; return [[R0, z], [R0, z - 22.6], [R0 - 4.4, z - 22.9], [R0 - 4.4, z - 25.7]]; }).flat(), 96, 0.95);
  k.add(merge([[ringed, 0], ...Array.from({ length: 16 }, (_, i) => { const a = (i + 0.5) / 16 * TAU, g = block(-1.4, 1.4, -R0 - 0.5, -R0 + 4, -690, 116, 0.3); return [g.rotateZ(a), 1]; })]).translate(0, 14, 0), `
    vec2 d=vP.xy-vec2(0.,14.); float a=atan(d.y,d.x)*90., z=vP.z, r=length(d); float g=fbm(vec2(a,z)*.09), f=n2(vec2(a,z)*.9), drip=smoothstep(.5,.8,n2(vec2(a*.28,1.)))*smoothstep(.2,.7,fbm(vec2(a*.3,z*.03)));
    float ph=mod(116.-z,26.), flange=smoothstep(87.5,86.5,r);
    vec2 bq=vec2(mod(a+4.418,8.836)-4.418,ph-20.4); float bd=length(bq), w=fwidth(a)+fwidth(z); float bolt=(1.-edge(bd-1.25,w*.6))*(1.-flange), fine=(n2(vec2(a,z)*2.7)-.5)*clamp(1.4-w*1.3,0.,1.);
    N=normalize(N+normalize(vec3(-d.y,d.x,0.))*((g-.5)*.10+fine*.10-bolt*bq.x*.55)+vec3(0.,0.,(g-.5)*.08+fine*.10+bolt*bq.y*.55)); vec3 alb=mix(vec3(.10,.13,.19),vec3(.17,.21,.29),smoothstep(.2,.8,g)); alb=mix(alb,vec3(.20,.105,.06),smoothstep(.62,.85,g+f*.12)*.8); alb*=(1.-.35*drip)*(1.+fine*.5)*mix(1.,.5,step(.5,vTag)); /* the long ribs stay dark: they run behind the name */
    float ro=mix(.62,.52,drip), ao=mix(.45,1.,smoothstep(0.,5.,min(ph,abs(22.6-ph)))+flange)*mix(.55,1.,smoothstep(-34.,-8.,vP.y)); ao*=1.-.4*exp(-max(bd-1.25,0.)*1.4)*(1.-bolt)*(1.-flange);
    vec3 c=lamp(vP,N,V,alb,ro,.2)*ao*mix(1.7,1.05,flange)+alb*vec3(.05,.09,.2)*ao; c=air(c*mix(.34,1.,smoothstep(-150.,10.,vP.z)),vP.z);`, NIGHT); yield;
  // the pipes run low and only the two near lamps have a bulb: seen from the camera, nothing may cross the giant name or stick out beside the strap
  // lamps in cages along the shoulder, a cable run, a lamp at the far end, a red one low on the track
  const run = []; for (const z of [84, -20]) run.push([new THREE.SphereGeometry(3.2, 20, 14).scale(1, 1, 1.7).translate(-59, 61, z), 1], [block(-65, -59.5, 58, 65, z - 6.5, z + 6.5), 0]); for (const [x, y, r] of [[-85, 11, 1.5], [-85.4, 6.6, 1.1], [84.6, 9, 2.2]]) run.push([new THREE.CylinderGeometry(r, r, 760, 10).rotateX(PI / 2).translate(x, y, -270), 0]);
  run.push([new THREE.CircleGeometry(92, 60).translate(0, 14, -688), 2], [new THREE.CircleGeometry(2.1, 20).translate(-13, -14, -600), 3], [new THREE.CircleGeometry(2.1, 20).translate(13, -14, -600), 3]);
  k.add(merge(run), `vec3 c; if(vTag>2.5) c=vec3(1.9,.10,.05); else if(vTag>1.5) { float d=length(vP.xy-vec2(0.,8.)); c=vec3(.035,.09,.24)+vec3(.10,.2,.42)*exp(-d/26.)+vec3(1.1,1.5,2.)*smoothstep(13.,10.,d); } else if(vTag>.5) c=vec3(.75,1.05,1.6)*(1.+.8*max(dot(N,V),0.)); else c=air(lamp(vP,N,V,vec3(.13,.15,.19),.4,.4)*1.6,vP.z);`, NIGHT);
  k.add(sheet(160, 810, 0, -32, -289, -PI / 2), `vec2 p=vP.xz; float far=clamp(1.5-fwidth(p.y)*1.4,0.,1.), a=fbm(p*.05), b=mix(.5,fbm(p*.33),far), pool=smoothstep(.40,.56,a+.10*b-.07*smoothstep(8.,24.,abs(abs(p.x)-19.))), sl=smoothstep(.5,.0,abs(mod(p.y,34.)-17.)-7.)*step(abs(p.x),30.);
    vec3 alb=mix(vec3(.10,.115,.14),vec3(.19,.21,.25),b*.5+a*.5)*mix(1.,.62,sl)*mix(1.,.45,pool); N=normalize(vec3((b-.5)*.2*(1.-pool),1.,(fbm(p*.33+5.)-.5)*.2*far*(1.-pool))); float F=mix(.07,.62,pool)*(.25+.75*pow(1.-max(V.y,0.),3.));
    vec3 c=lamp(vP,N,V,alb,mix(.6,.12,pool),0.)*1.7*mix(.6,1.,smoothstep(78.,46.,abs(p.x)))+alb*vec3(.03,.06,.15); vec2 bend=(vec2(fbm(p*.09),fbm(p*.09+7.))-.5)*mix(.03,.012,pool); c+=seen(vP,bend,mix(4.6,1.,pool)).rgb*F*1.25; c*=mix(.4,1.,under(vP,17.)); c=air(c,vP.z);`, NIGHT, { floor: true });
  k.add(merge([-19, 19].map(x => [slab([[[x - 1.6, -32], [x + 1.6, -32], [x + 0.7, -30.6], [x + 1.3, -29], [x - 1.3, -29], [x - 0.7, -30.6]]], -690, 116, 0.15)])), `float top=smoothstep(.5,.9,N.y); vec3 alb=mix(vec3(.16,.11,.09),vec3(.62,.68,.76),top); vec3 c=lamp(vP,N,V,alb,mix(.7,.22,top),top)*1.8; c+=top*vec3(.35,.6,1.)*(.10+.9*pow(1.-max(V.y,0.),14.))*1.0; c=air(c,vP.z*.8);`, NIGHT); yield;
  k.word({ text: 'NIGHT POST', big: 15.6, z: -34, deep: 3 }, NIGHT, `
    float face=smoothstep(.6,.9,N.z); vec3 enamel=vec3(.98,1.14,1.42)*(.80+.25*smoothstep(-40.,45.,vP.y))*(.94+.1*fbm(vP.xy*.12)); vec3 c=mix(lamp(vP,N,V,vec3(.2,.3,.5),.3,.6)*2.+vec3(.03,.07,.2),enamel,face);`);
  k.mirror = -32; motes(k, 46, [110, 70, 110], [0, 8, -20], 0.26, [0.3, 0.5, 0.95]);
}

// ---------------------------------------------------------------- the reservoir: brick arches over still green water, daylight through one hatch
const WATER = `
float wave(vec2 p){ return n2(p*.07+uTime*vec2(.10,.05))+.5*n2(p*.17-uTime*vec2(.09,.13)); }
float web(vec2 p){ float s=0.; for(int i=0;i<2;i++){ vec2 q=p*(i==0?.055:.093)+float(i)*4.; q+=1.3*vec2(n2(q*1.3+uTime*.22),n2(q.yx*1.3-uTime*.19)); vec2 f=fract(q)-.5; float a=abs(n2(q*2.)-.5); s+=pow(1.-min(a*2.2,1.),9.); } return s*.5; }
const vec3 HATCH=vec3(34.,84.,-112.);
vec3 brick(vec3 P, vec3 n, out vec3 bump, out float ro){ vec3 a=abs(n); float c0=abs(P.x)>66.?12.:14., rr=abs(P.x)>66.?30.5:55.5; vec2 o=vec2(P.x-(P.x>66.?97.:P.x<-66.?-97.:0.),P.y-c0); bool curved=P.y>c0&&a.x<.999&&a.z<.6; vec2 q=a.z>.6?P.xy:curved?vec2(P.z,c0+atan(o.y,abs(o.x))*rr):P.zy; /* round a vault the courses are measured along its curve */ float row=floor(q.y/3.4), sh=mod(row,2.)*5.2; vec2 s=vec2(10.4,3.4), f=vec2(mod(q.x+sh,s.x),q.y-row*s.y), id=vec2(floor((q.x+sh)/s.x),row), e=min(f,s-f); float w=fwidth(q.x)+fwidth(q.y);
  float d=min(e.x,e.y)+(n2(q*1.3)-.5)*.3, joint=(1.-edge(d-.32,.12+w*.6)), aa=clamp(1.5-w*.6,0.,1.); joint=mix(.22,joint,aa); float t=h2(id+17.); vec3 c=mix(vec3(.36,.20,.13),vec3(.50,.31,.20),t); c=mix(c,vec3(.30,.25,.20),step(.78,h2(id+4.))); c*=.78+.45*fbm(q*.35); c*=1.+(n2(q*vec2(3.1,4.3))-.5)*.5*clamp(1.4-w*1.8,0.,1.); /* sand in the clay */
  c=mix(c,vec3(.40,.375,.32),joint*.75); float damp=smoothstep(16.,-26.,P.y+14.*(fbm(q*.06)-.5)); c=mix(c,vec3(.055,.105,.05)*(1.+fbm(q*.4)),damp*.82); float salt=smoothstep(.60,.78,fbm(q*.045+8.))*(1.-damp); c=mix(c,vec3(.55,.53,.47),salt*.35); ro=mix(.85,.35,damp); vec3 u=a.z>.6?vec3(1.,0.,0.):vec3(0.,0.,1.), v=curved?normalize(vec3(o.x<0.?o.y:-o.y,abs(o.x),0.)):vec3(0.,1.,0.); bump=(u*(n2(q*.9)-.5)+v*((n2(q*.9+5.)-.5)+(f.y<.5?-.5:f.y>2.9?.5:0.)*aa))*(curved?.12:.30); return c; }
vec3 day(vec3 P, vec3 N, vec3 V, vec3 alb, float ro){ vec3 l=HATCH-P; float d=dot(l,l); vec3 L=normalize(l), c=lit(N,V,L,alb,ro,0.)*vec3(1.,1.,.90)*17500./(d+2600.); vec3 f=vec3(-70.,74.,60.)-P; c+=lit(N,V,normalize(f),alb,ro,0.)*vec3(.78,.86,.80)*3400./(dot(f,f)+3000.); vec3 g=vec3(0.,6.,-372.)-P; c+=lit(N,V,normalize(g),alb,ro,0.)*vec3(1.,.55,.20)*2600./(dot(g,g)+900.);
  float up=.55-.45*N.y; c+=alb*vec3(.060,.088,.074)*(.4+up); return c; }
vec3 deep(vec3 c, float z){ return mix(c,vec3(.012,.036,.030),1.-exp(-max(0.,-z-40.)*.0045)); }`;
function* reservoir(k) {
  const comb = [[132, -60], [132, 92], [-132, 92], [-132, -60], [-126, -60], ...arch(29, -97, 12), [-68, -60], [-54, -60], ...arch(54, 0, 14, 44), [54, -60], [68, -60], ...arch(29, 97, 12), [126, -60]], parts = [];
  for (const z of [-75, -150, -225]) parts.push([slab([comb], z - 14, z, 0.8, 0.9), 1]), yield;
  for (const z of [-89, -164, -239]) for (const [r, x, y] of [[55.5, 0, 14], [30.5, -97, 12], [30.5, 97, 12]]) parts.push([vault(r, x, y, z, z - 61.5), 2]);
  for (const s of [-1, 1]) parts.push([sheet(420, 170, s * 130, 25, -110, 0, -s * PI / 2), 3]);
  parts.push([slab([[[132, -60], [132, 92], [-132, 92], [-132, -60], [-34, -60], ...arch(34, 0, 10, 36), [34, -60]]], -345, -300, 0.8, 0.9), 4], [sheet(264, 180, 0, 92, 10, PI / 2), 5]);
  k.add(merge(parts), `vec3 b; float ro; vec3 alb=brick(vP,N,b,ro); vec3 N0=N; N=normalize(N+b); vec3 c=day(vP,N,V,alb,ro)*1.5; float low=smoothstep(66.,-24.,vP.y); c+=alb*vec3(.55,1.,.62)*web((abs(N0.z)>.6?vP.xy:abs(N0.x)>.5?vP.zy:vP.zx)*vec2(1.,1.4))*low*2600./(dot(vP-HATCH*vec3(1.,-.3,1.),vP-HATCH*vec3(1.,-.3,1.))+2400.)*1.5;
    c*=mix(.35,1.,smoothstep(-31.,-24.,vP.y))*mix(1.,.62,smoothstep(20.,90.,vP.y)); c=mix(deep(c,vP.z),c*.35,step(3.5,vTag)*step(vTag,4.5)*step(vP.z,-303.));`, WATER, { sides: true }); yield;
  k.add(sheet(264, 440, 0, -31, -120, -PI / 2), `vec2 p=vP.xz, h=vec2(.9,0.); float w=wave(p), dx=wave(p+h)-w, dz=wave(p+h.yx)-w; vec2 r=p-uPiece.xz+vec2(0.,14.); float d=length(r), rg=sin(d*.62-uTime*2.1)*exp(-d*.035)*.05; vec2 n=vec2(dx,dz)*.16+r/(d+.1)*rg; N=normalize(vec3(-n.x,1.,-n.y)); float nv=max(dot(N,V),0.), F=.03+.97*pow(1.-nv,4.2);
    vec3 body=vec3(.006,.045,.034)+vec3(.02,.12,.075)*exp(-dot(p-HATCH.xz,p-HATCH.xz)/2600.); body+=vec3(.05,.17,.09)*web(p*1.1)*.5*exp(-dot(p-HATCH.xz,p-HATCH.xz)/5000.); vec3 c=mix(body,seen(vP,n*vec2(.55,.9),.8).rgb*1.25*vec3(.86,1.,.92),clamp(F*1.35,.12,1.)); vec3 L=normalize(HATCH-vP); c+=vec3(.8,1.,.82)*pow(max(dot(reflect(-V,N),L),0.),260.)*1.6; c*=mix(.62,1.,under(vP,15.)); c=mix(c,deep(c,vP.z),.7);`, WATER, { floor: true });
  // the shaft of light, thin as breath, and the warm door at the far end
  k.add(new THREE.CylinderGeometry(15, 26, 116, 40, 1, true).translate(HATCHX, 27, -112), `float rim=pow(abs(dot(N,normalize(V*vec3(1.,0.,1.)))),1.6), a=rim*.115*smoothstep(-31.,30.,vP.y)*(.75+.5*n2(vP.xy*.05+uTime*.05)); vec3 c=vec3(.75,1.,.80)*a;`, WATER, { glow: true });
  k.add(sheet(80, 90, 0, 5, -346), `float d=length((vP.xy-vec2(0.,6.))/vec2(34.,40.)); vec3 c=vec3(.42,.20,.07)*exp(-d*d*2.4)*(1.-uOn);`, WATER, { glow: true });
  k.word({ text: 'RESERVOIR', big: 15.6, z: -52, deep: 4 }, WATER, `
    float face=smoothstep(.6,.9,N.z); vec3 alb=mix(vec3(.74,.75,.66),vec3(.62,.68,.56),fbm(vP.xy*.1)); vec3 c=day(vP,normalize(N+vec3(0.,.35,.0)),V,alb,.35)*mix(1.2,2.1,face)+alb*vec3(.42,.42,.36)*face; c+=vec3(.6,.8,.55)*web(vP.xy*1.3)*.28*face;`);
  k.mirror = -31; motes(k, 40, [120, 60, 90], [0, 12, -45], 0.32, [0.55, 0.75, 0.5]);
}
const HATCHX = 34;

// ---------------------------------------------------------------- the lamplighter: a dark lacquered store full of opal globes. They light one after another as you come in
const GLOBES = [[0, 4, -98, 36], [-86, 4, -92, 23], [67, -5, -98, 20], [-150, 22, -124, 30], [156, -4, -90, 19], [-46, -14, -132, 14], [40, -14, -130, 12]];
const LIT = [0.78, 0.55, 0.66, 0.45, 0.6, 0.72, 0.5]; // when each of them is lit, on the way in
const LAMPS = `
uniform vec4 uG[7]; uniform float uL[7]; const vec3 FIRE=vec3(1.,.72,.43);
vec3 warm(vec3 P, vec3 N, vec3 V, vec3 alb, float ro, float me){ vec3 s=vec3(0.); for(int i=0;i<7;i++){ vec3 l=uG[i].xyz-P; float d2=dot(l,l), r=uG[i].w; vec3 L=l/sqrt(d2); float a=max(ro,min(.9,r/sqrt(d2)*.55)); s+=(lit(N,V,L,alb,a,me)+alb*(1.-me)*.10*max(0.,dot(N,L)*.5+.5))*uL[i]*min(1.,r*r/(d2+1.)); } return s*FIRE*3.; }
vec3 mirrored(vec3 P, vec3 R, float ro){ vec3 s=vec3(.020,.011,.007)+vec3(.035,.022,.016)*smoothstep(-.2,.9,R.y); for(int i=0;i<7;i++){ vec3 o=P-uG[i].xyz; float b=dot(o,R); if(b>0.) continue; float d=sqrt(max(dot(o,o)-b*b,0.)), w=uG[i].w*.08-b*ro; s+=mix(vec3(.05,.045,.045),FIRE*vec3(1.5,1.7,2.)*1.25,uL[i])*smoothstep(w,-w,d-uG[i].w); } return s; }`;
function* lamplighter(k) {
  k.u.uG = { value: GLOBES.map(g => new THREE.Vector4(...g)) }; k.u.uL = { value: GLOBES.map(() => 1) };
  // the lacquered wall: tall panels with a moulding, dark oxblood
  k.add(sheet(560, 260, 0, 60, -168), `vec2 s=vec2(62.,150.), q=vec2(mod(vP.x+31.,s.x)-31.,vP.y-42.), a=abs(q)-vec2(23.,62.); float d=max(a.x,a.y), m=smoothstep(3.4,0.,abs(d)), g=sign(d)*m*(1.-m)*4.; vec2 dir=a.x>a.y?vec2(sign(q.x),0.):vec2(0.,sign(q.y)); N=normalize(vec3(dir*g*.62+(vec2(n2(vP.xy*.05),n2(vP.xy*.05+9.))-.5)*.05,1.));
    vec3 alb=mix(vec3(.125,.026,.020),vec3(.085,.016,.014),n2(vP.xy*vec2(.9,.05))*.6+n2(vP.xy*vec2(5.5,.16))*.4); vec3 R=reflect(-V,N); float F=.05+.6*pow(1.-max(dot(N,V),0.),4.); vec3 c=warm(vP,N,V,alb,.38,0.)*vec3(.92,.44,.36)*.62+mirrored(vP,R,.13)*F*.8; c*=mix(.45,1.,smoothstep(-34.,10.,vP.y));`, LAMPS); yield;
  // the counter: black polished wood that mirrors the lamps
  k.add(sheet(560, 330, 0, -33, -5, -PI / 2), `float gr=n2(vec2(vP.x*.03,vP.z*1.1))*.6+n2(vec2(vP.x*.08,vP.z*3.))*.4; vec3 alb=mix(vec3(.040,.018,.010),vec3(.085,.036,.018),gr); N=normalize(vec3((n2(vP.xz*.11)-.5)*.012,1.,(n2(vP.xz*.11+4.)-.5)*.02)); vec3 R=reflect(-V,N); float F=.05+.95*pow(1.-max(dot(N,V),0.),4.), sh=under(vP,18.); vec3 c=warm(vP,N,V,alb,.45,0.)*1.1*mix(.25,1.,sh)+mirrored(vP,R,.045)*F*mix(.35,1.,sh)*mix(.16,.8,smoothstep(52.,-70.,vP.z));`, LAMPS);
  // brass: gallery ring, burner, a fluted column, a stepped foot
  const brass = []; for (const [x, y, z, r] of GLOBES) { const f = -33, b = y - r, n = r * 0.42, up = g => g.rotateX(-PI / 2).translate(x, 0, z);
    if (b - f > 1) brass.push(up(turned([[n * 1.5, f], [n * 1.5, f + 0.8], [n * 1.2, f + 1.6], [n * 0.5, min(b - 1, f + 3)], [n * 0.3, min(b - 0.6, f + 4)], [n * 0.3, b - 0.5]], 48, 0.6)));
    brass.push(up(turned([[n * 0.3, b - 0.8], [n * 0.72, b - 0.4], [n * 1.06, b + r * 0.10], [n * 1.12, b + r * 0.13], [n * 1.12, b + r * 0.17], [n * 1.0, b + r * 0.2], [n * 0.8, b + r * 0.12]], 64, 0.7))); }
  k.add(merge(brass), `vec3 alb=vec3(.92,.62,.26); N=normalize(N+(n2(vP.xy*vec2(.3,2.))-.5)*.05); vec3 R=reflect(-V,N); vec3 c=mirrored(vP,R,.10)*alb*1.1+warm(vP,N,V,alb,.36,1.)*.6;`, LAMPS); yield;
  k.add(merge(GLOBES.map(([x, y, z, r], i) => [new THREE.SphereGeometry(r, 56, 40).translate(x, y, z), i])), `int i=int(vTag+.5); float on=0.; vec4 g=vec4(0.); for(int j=0;j<7;j++) if(j==i){ on=uL[j]; g=uG[j]; } float nv=max(dot(N,V),0.); vec3 o=(vP-g.xyz)/g.w; vec2 s=vec2(length(o.xz-0.*o.xz),o.y);
    vec3 e=normalize(uEye-g.xyz), side=normalize(cross(vec3(0.,1.,0.),e)); vec2 q=vec2(dot(o,side),o.y); float fl=.97+.03*sin(uTime*7.+vTag*3.)*sin(uTime*3.1+vTag), mantle=exp(-pow(length(vec2(q.x*2.1,(q.y+.12)*1.25)),2.)*2.6);
    vec3 glow=(FIRE*(.36+.44*nv)*vec3(1.1,1.02,.95)+vec3(1.15,.86,.50)*mantle*.95)*fl*mix(.82,1.,smoothstep(-1.,.2,o.y)); vec3 R=reflect(-V,N); float F=.04+.8*pow(1.-nv,4.); vec3 cold=vec3(.055,.048,.045)*(.35+.65*(o.y*.5+.5))+warm(vP,N,V,vec3(.42,.38,.34),.4,0.)*.35; vec3 c=mix(cold,glow,on)+mirrored(vP+N*g.w*.02,R,.04)*F*.6*(1.-on*.7);`, LAMPS);
  // what the lit globes give to the air around them
  k.add(merge(GLOBES.map(([x, y, z, r], i) => [new THREE.PlaneGeometry(r * 6.4, r * 6.4).translate(x, y, z + 2), i])), `int i=int(vTag+.5); float on=0.; vec4 g=vec4(0.); for(int j=0;j<7;j++) if(j==i){ on=uL[j]; g=uG[j]; } float d=length(vP.xy-g.xy)/g.w; vec3 c=FIRE*vec3(1.,.8,.6)*.11*on*pow(max(0.,1.-d/3.2),2.4);`, LAMPS, { glow: true });
  k.word({ text: 'LAMPLIGHTER', big: 15.6, z: -40, deep: 4 }, LAMPS, `
    vec3 alb=vec3(1.,.72,.34); vec3 M=normalize(N+vec3((vP.x)*.0016,.14+(vP.y-30.)*.012,0.)+vec3(0.,(n2(vP.xy*vec2(.05,2.2))-.5)*.07,0.)); vec3 R=reflect(-V,M); float face=smoothstep(.6,.9,N.z); vec3 c=mirrored(vP,R,.12)*alb*1.2+alb*vec3(1.,.72,.42)*face*(.50+.22*fbm(vP.xy*vec2(.05,.4)))*uOn+warm(vP,N,V,alb,.4,1.);`);
  motes(k, 46, [130, 70, 90], [0, 4, -30], 0.3, [0.8, 0.5, 0.22]);
}

// ---------------------------------------------------------------- what is between the rooms: Clerkenwell, cut open
const EARTH = `float inTunnel(vec2 p){ return length(p-vec2(0.,-176.))-90.; } float inHall(vec2 p){ p-=vec2(240.,-190.); float a=length(p-vec2(0.,14.))-70.; return max(p.y>14.?a:abs(p.x)-70.,-p.y-50.); }`;
function earth(k) {
  k.add(sheet(1000, 700, 120, -380.99, 100), `float t=inTunnel(vP.xy), h=inHall(vP.xy); if(t<0.||h<0.) discard; float y=-31.-vP.y+3.*(fbm(vP.xy*.03)-.5), n=fbm(vP.xy*.09), w=n2(vP.xy*.6); vec3 c=mix(vec3(.52,.49,.44),vec3(.62,.59,.53),h2(vec2(floor(vP.x/34.),1.)))*(.8+.3*w)*(1.-.7*smoothstep(1.,.0,min(mod(vP.x,34.),34.-mod(vP.x,34.))));
    c=mix(c,vec3(.55,.43,.27)*(.7+.5*w),smoothstep(7.2,7.8,y)); c=mix(c,vec3(.24,.17,.12)*(.6+.9*n),smoothstep(15.,17.,y)); float stone=smoothstep(.80,.84,n2(vP.xy*vec2(.62,.95)+3.)+.10*n2(vP.xy*2.6)); c=mix(c,vec3(.33,.27,.22)*(.7+.5*w),.6*stone*smoothstep(17.,20.,y)*smoothstep(50.,44.,y)); c=mix(c,vec3(.13,.155,.185)*(.55+.9*n),smoothstep(44.,50.,y)); c*=1.-.35*smoothstep(.5,.8,n2(vec2(vP.x*.02,y*.5)));
    c*=.72+.56*fbm(vP.xy*.55)+.22*(n2(vP.xy*2.6)-.5); float iron=smoothstep(5.2,4.6,t); c=mix(c,vec3(.13,.17,.24)*(.7+.6*w)*(1.+smoothstep(4.6,3.8,t)*smoothstep(3.,3.8,t)*1.6),iron); float ar=smoothstep(10.4,9.8,h), an=atan(vP.y+176.,vP.x-240.)*24.; vec3 br=mix(vec3(.34,.19,.12),vec3(.46,.28,.18),h2(vec2(floor(an/2.),floor(h/3.5))))*(1.-.5*smoothstep(.35,.1,min(mod(an,2.),mod(h,3.5)))); c=mix(c,br*(.7+.5*w),ar);
    vec2 e=vP.xy-uEye.xy; c*=1.05*exp(-dot(e,e)/2600.)+.06; c+=vec3(.05,.13,.30)*exp(-t/9.)*.7+vec3(.03,.14,.08)*exp(-h/11.)*.8;`, EARTH);
}

const MAKE = [yard, night, reservoir, lamplighter];
// ---------------------------------------------------------------- the walk. It keeps the room you are in and its neighbours, and gives the others back
export class Walk {
  root = new THREE.Group(); #r; #rooms = [null, null, null, null]; #ground; #busy = false; #size = [1, 1]; #want = 0; #cam = new THREE.PerspectiveCamera(); #dead = false; #stone; #heat; #told; #half = null;
  // heat(object): compiles it and sends it to the graphics card. told(): a room has been finished
  constructor(renderer, { slices, heat, told }) { this.#r = renderer; this.slices = slices; this.#heat = heat; this.#told = told; }
  async #make(i) {
    const group = new THREE.Group(), kept = [], r = this.#r, blank = this.blank ??= new THREE.DataTexture(new Uint8Array(4), 1, 1), u = { uEye: { value: new THREE.Vector3() }, uPiece: { value: new THREE.Vector3() }, uFoot: { value: new THREE.Vector2(HANGS[max(i, 0)].x, -STANDS.axis * SIZE * cos(HANGS[max(i, 0)].at[1])) }, uDim: { value: 1 }, uTime: { value: 0 }, uMirror: { value: 0 }, uLevel: { value: -1e4 }, uOn: { value: 1 }, uSeen: { value: blank }, uSeenM: { value: new THREE.Matrix4() } }; blank.needsUpdate = true;
    if (i === 0) await (this.#stone ??= new THREE.TextureLoader().loadAsync(new URL('./assets/travertine.webp', import.meta.url).href).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }));
    const k = { r, u, group, stone: i ? null : await this.#stone, floors: [], keep: (...a) => kept.push(...a), mirror: null, kept,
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
  // the letters of the names still to come, so that nobody waits for them on the way
  *letters() { for (const c of new Set('RESERVOIRLAMPLIGHTER')) { letter(c, 4 / 24, 0.009); yield; } }
  // the giant name behind the watch: as wide as the window lets it be, between the menu and the top of the strap
  *#set(k) {
    if (!k?.spec) return; const [w, h] = this.#size, high = halfHigh(w, h), s = k.spec, text = s.text, far = (STAND - s.z) / STAND, room = 2 * high * w / h * 0.9, big = min(s.big, high - OVER - (upright(w, h) ? LIFTED + 7 : 8)), key = [big.toFixed(1), room.toFixed(1)].join(); if (k.key === key) return; k.key = key;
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
        this.#rooms.forEach((k, i) => { if (k && abs(i - at) >= 2) { this.#free(k); this.#rooms[i] = null; } });
        if (next === undefined && this.#ground) break; if (this.#dead) break;
        if (next === undefined || (!this.#ground && this.#rooms[clamp(Math.round(at), 0, 3)])) this.#ground = await this.#make(-1); else { const k = await this.#make(next); if (this.#dead) { this.#free(k); break; } this.#rooms[next] = k; }
        this.#told();
      }
    } finally { this.#busy = false; }
  }
  // stops after the room you are in: the first picture needs no more
  async first(v) { const i = Math.round(v); this.#rooms[i] ??= await this.#make(i); }
  // the shaders of the rooms still to come: each room is made once while the page rests and given back. three.js keeps a shader until its material is disposed, so #free leaves the materials alone, and coming back to a room costs no compiling
  async ahead() {
    for (const i of MAKE.keys()) { if (this.#busy || this.#dead || this.#rooms[i]) continue; this.#busy = true; try { this.#free(await this.#make(i)); } finally { this.#busy = false; } if (!this.#dead) await this.tend(this.#want); }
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
      if (n === 3) { u.uOn.value = smooth(0.45, 0.95, v - 2); u.uL.value = LIT.map((a, j) => smooth(a, a + 0.13, v - 2) * (1 - 0.09 * (1 - cos(t * (0.42 + j * 0.06))))); /* gas breathes */ } if (n === 2) u.uOn.value = smooth(2.15, 2.6, v);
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
    for (const k of this.#rooms) {
      if (!k || k.mirror === null || !k.group.visible) continue; const t = this.#seen(k, w, h);
      if (t.width !== w || t.height !== h) t.setSize(w, h);
      c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse); c.position.set(0, 2 * (this.root.position.y + k.group.position.y + k.mirror), cam.position.z); c.updateMatrixWorld(true);
      k.floors.forEach(m => { m.visible = false; }); if (ground) this.#ground.group.visible = false; k.u.uMirror.value = 1; k.u.uLevel.value = k.mirror; k.u.uSeenM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).multiply(k.group.matrixWorld); k.u.uSeen.value = this.blank;
      r.setRenderTarget(t); r.clear(); r.render(scene, c); r.setRenderTarget(null); k.floors.forEach(m => { m.visible = true; }); if (ground) this.#ground.group.visible = true; k.u.uMirror.value = 0; k.u.uSeen.value = t.texture;
    }
  }
  dispose() { this.#dead = true; this.#stone?.then(t => t.dispose(), () => {}); [...this.#rooms, this.#ground].forEach(k => k && this.#free(k)); }
}
const UP = new THREE.Vector3(0, 1, 0), V1 = new THREE.Vector3(), V2 = new THREE.Vector3();
