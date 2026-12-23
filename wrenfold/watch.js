// One hand-wound watch, made in front of you. The API is in README.md. Units are millimetres.
// The dial faces +z. The movement is built from behind, so it lives in a group turned round, and there +z points at the bridges.
import * as THREE from './vendor/three.module.min.js';
import { WATCH, FIRST } from './data.mjs';
import { TAU, clamp, mix, smooth, disc, bar, join, cut, both, outline, ring, slab, turned, blade, mirror, teeth, windows, escape, TRAIN, MESH, angles, WINDING, MOTION, motion, CLUB, SWING, FORK, PIN, PINR, JEWELS, PHASE, escapement, untilRest, lug, BAR, flankAt } from './shapes.js';

const { sin, cos, PI, abs, exp, floor, sign, pow, hypot, max, min } = Math;
const STEEL = 0xc8c9c9, SILVER = 0xb3b1ab, BRASS = 0xdcb060, GOLD = 0xe6b566, BLUE = 0x14307f, RUBY = 0xb3062f, INK = 0xe6d3a6;
export const LOOKS = {
  dial: { silver: [0xcfd0ce, 0x141d38], midnight: [0x122457, 0xeef1f4], green: [0x0d3a2c, 0xeff1ea] }, // the dial, and what is printed on it
  hands: { blue: BLUE, steel: 0xe4e8ea }, metal: { steel: STEEL, gold: GOLD }, marks: { figures: 1, batons: 1 },
  strap: { chestnut: [0x74401f, 0xe9d3ad], black: [0x17181b, 0x6d7076], slate: [0x3a4650, 0xb9c4ca], brown: [0x3a2115, 0xc9a77c] }, // leather, thread
};
// how the camera stands at every step: turn, tilt, how many millimetres around the middle have to fit; then the point it looks at (in the watch, seen from the dial), its roll, and how shallow the focus is.
// Only the first and the last show the whole watch, the rest is macro
const at = (x, y, z) => [-x, y, -3 - z]; // a place in the movement, seen from the bridges
const POSES = [
  [0.26, -0.26, 28.5, 0, 0, 0, 0, 0],
  [0, 0, 11.5, ...at(1.6, 0.4, -0.8), 0, 0],
  [PI + 0.08, -0.48, 7.4, ...at(-1.4, -4.6, 3), 0.35, 0.8],
  [PI + 0.32, -0.8, 7.4, ...at(-0.6, 0.6, 1), -0.2, 0.9],
  [PI + 0.35, -0.15, 3.1, ...at(6.1, -4.5, 0.7), -1.13, 0.4],
  [TAU + 0.3, -0.6, 8, 3.4, -5, 0.2, 0.1, 0.9],
  [TAU - 0.75, -0.4, 11.8, 18, 7.6, -2.4, 0, 0.35],
  [TAU + 0.26, -0.26, 28.5, 0, 0, 0, 0, 0]];
const LIFT = [0, -0.6, 0.12, 0.3, 1.2, 0.5, 0]; // how far the camera draws back on its way to the next step, so it glides round the watch and not through it. Below 0 it goes in closer: round the rim of the plate, which is thin
const pad = a => [...a, 0, 0, 0, 0, 0].slice(0, 8), NAMED = { hero: POSES[0], front: pad([0, 0, 28.5]), dial: pad([0.1, -0.22, 18]), back: pad([PI, -0.3, 18]), side: pad([1.35, -0.2, 32]) };
const REST = 2.5e6, MOVING = 1.6e6; // how many pixels a picture may have, standing still and while the page scrolls: a big Retina window would ask for nine million
const BEATS = WATCH.beats / 3600, SHOWN = (10 * 60 + 8) * 60 + 36, OUT = 1; // beats a second; the time on the dial when the page opens

// ---------------------------------------------------------------- finishes, written into the standard metal
const TOOLS = `
varying vec3 vP; varying vec3 vN0; varying float vWy; varying vec2 vStrap; uniform vec2 uWipe; uniform float uShade; uniform vec2 uMid; uniform mat3 normalMatrix;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n1(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
float hide(vec2 p){ return n2(p*3.2)*.6+n2(p*8.)*.4; }
// scratches along g: the reflection spreads across them. s is the coordinate over the scratches, a how strong
float brush(vec3 g, float s, float a, inout vec3 nrm, inout float ro){
  vec3 G=normalize(normalMatrix*g), V=normalize(vViewPosition), across=normalize(cross(G,nrm)); vec3 b=normalize(V-G*dot(V,G)); if(dot(b,nrm)<0.) b=-b;
  float w=fwidth(s), k=(n1(s)-.5)*clamp(1.-w*1.2,0.,1.)+(n1(s*.31)-.5)*clamp(1.-w*.4,0.,1.);
  nrm=normalize(mix(nrm,b,a)+across*k*.07); ro=clamp(ro+k*.12,.05,1.); return k;
}`;
// no metal is quite even: a cloth leaves soft clouds in a polish, and light spreads a little more there than beside them. Blue oxide turns violet when seen from the side
const WEAR = `if(metalness>.95){ vec2 q=vP.xy+vP.z*vec2(.73,-.41); float a=n2(q*.9), b=n2(q*vec2(5.,6.)+3.);
  roughnessFactor=clamp(roughnessFactor*(.8+.4*a)+.06*smoothstep(.45,.95,a*.6+b*.4),.04,1.); normal=normalize(normal+normalMatrix*vec3(a-.5,b-.5,0.)*.006);
  float e=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.); diffuseColor.r+=max(0.,diffuseColor.b-diffuseColor.r)*e*e*.5; }`;
const WORK = {
  polished: '',
  sunray: `if(abs(vN0.z)>.9){ vec2 d=vP.xy-uMid; brush(vec3(normalize(d+1e-4),0.),atan(d.y,d.x)*150.,.5,normal,roughnessFactor); }`,
  stripes: `if(vN0.z>.9){ vec2 u=vec2(.83,.56); float t=dot(vP.xy,u)/2.1, f=fract(t)-.5; vec2 arc=vec2(-u.y,u.x); float s=dot(vP.xy,arc)+f*f*2.6;
    normal=normalize(normal+normalize(normalMatrix*vec3(u,0.))*(f*.2*smoothstep(.5,.4,abs(f))+(n1(s*16.)-.5)*.05*clamp(1.-fwidth(s)*14.,0.,1.))); diffuseColor.rgb*=mix(.7,1.06,f+.5); }`,
  turned: `{ vec2 d=vP.xy-uMid; float r=length(d); diffuseColor.rgb*=1.+.28*brush(normalize(vec3(-d.y,d.x,1e-4)),abs(vN0.z)>.5?r*22.:vP.z*22.,.45,normal,roughnessFactor); }`,
  perlage: `if(vN0.z>.9){ vec2 q=vP.xy/.8, best=vec2(0.); float top=-1.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 c=floor(q)+vec2(i,j); vec2 m=c+.5+vec2(mod(c.y,2.)*.5-.25,0.); vec2 d=q-m;
    float o=c.x+c.y*40.+4000.; if(length(d)<.74&&o>top){ top=o; best=d; } } float r=length(best); brush(vec3(normalize(vec2(-best.y,best.x)+1e-4),0.),r*14.,.13,normal,roughnessFactor); diffuseColor.rgb*=.74+.26*smoothstep(.76,.6,r); }`,
  frosted: `{ float w=clamp(1.-fwidth(vP.x)*7.,0.,1.); vec2 g=vec2(n2(vP.xy*9.)-.5,n2(vP.yx*9.+7.)-.5); normal=normalize(normal+normalMatrix*vec3(g*.09*w,0.)); }`,
  // small steel parts are drawn over a stone in one direction
  grain: `if(abs(vN0.z)>.9){ float s=vP.y*34.+n1(vP.x*.8)*1.2; diffuseColor.rgb*=1.+.2*brush(vec3(1.,0.,0.),s,.4,normal,roughnessFactor); }`,
  // a ruby is lit from within: what enters at the top comes back from the sloping underside, redder the longer its way
  ruby: `{ vec3 V=normalize(vViewPosition), T=refract(-V,normal,.568), up=normalize(normalMatrix*vec3(0.,0.,1.)), side=normalize(normalMatrix*vec3(vP.xy+1e-4,0.)), light=vec3(0.);
    #ifdef ENVMAP_TYPE_CUBE_UV
    for(int i=0;i<2;i++){ vec3 u=normalize(up+side*(i==0?-.34:.62)), o=reflect(T,u); light+=min(textureCubeUV(envMap,envMapRotation*inverseTransformDirection(normalize(o+normal*.35),viewMatrix),.16).rgb,vec3(1.7))*(i==0?.6:.4); }
    #endif
    float way=1.+1.3*(1.-abs(dot(T,up)))+.5*n2(vP.xy*2.3); totalEmissiveRadiance=(light*.62+.03)*pow(vec3(.8,.03,.085),vec3(way)); diffuseColor.rgb*=.4; }`,
  // brushed lengthways: the lugs
  satin: `{ bool side=abs(vN0.x)>.8; diffuseColor.rgb*=1.+.14*brush(side?vec3(0.,1.,0.):normalize(cross(vN0,vec3(1.,0.,0.))+1e-4),side?vP.z*20.:vP.x*20.,.45,normal,roughnessFactor); }`,
  // calf: darker towards the edge, pressed in along the stitches, a hole wherever the thread goes through, and the cut edge painted. vStrap: how far along in millimetres, and where the stitches end
  leather: `{ float x=abs(vP.x), h=mix(9.85,8.4,smoothstep(0.,54.4,vStrap.x)), e=x-h+1.25, k=exp(-pow(e/.27,2.)), q=(fract((vStrap.x-3.4)/1.55)-.5)*1.55, w=fwidth(x)+fwidth(vStrap.x);
    float hole=smoothstep(.24+w,.15,length(vec2(e,q*.8)))*step(2.6,vStrap.x)*step(vStrap.x,vStrap.y), paint=smoothstep(h-.34-w,h-.3,x);
    diffuseColor.rgb*=mix(.6,1.,smoothstep(h-.3,h-1.1,x))*(1.-.38*k)*(1.-.9*hole); diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*.16,paint); { float w2=clamp(1.-w*9.,0.,1.), po=n2(vec2(vP.x,vStrap.x)*9.)*n2(vec2(vP.x,vStrap.x)*17.+5.); diffuseColor.rgb*=mix(1.,.72+.75*po,w2); } diffuseColor.rgb*=.86+.28*n2(vec2(vP.x*.16,vStrap.x*.11)+3.); roughnessFactor=mix(roughnessFactor*(.66+.3*n2(vec2(vP.x,vStrap.x)*.5)),.34,paint);
    normal=normalize(mix(normal,normalize(vNormal)*faceDirection,paint)+normalMatrix*vec3(sign(vP.x)*(e*1.5*k-.5*exp(-pow((x-h+.36)/.07,2.))),0.,0.)); }`,
};

// ---------------------------------------------------------------- the studio: a real one, photographed, with a soft box and a dark card of our own
// studio.webp holds light from 0 to 524 as log2(1 + 64 x) / 15.0335, so it fits in an ordinary picture. The four nearest points are decoded first and mixed after: mixing the logarithms would dim the edges of the lamps
function studio(renderer, photo) {
  const s = new THREE.Scene(), put = (w, h, at, v) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: THREE.DoubleSide })); m.position.set(...at); m.lookAt(0, 0, 0); s.add(m); };
  const room = new THREE.Mesh(new THREE.SphereGeometry(30, 64, 32).scale(-1, 1, 1), new THREE.MeshBasicMaterial({ map: photo, color: new THREE.Color(0.74, 0.77, 0.82) })); if (photo) room.material.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <map_fragment>', `vec2 q=vMapUv*vec2(1024.,512.)-.5; ivec2 i=ivec2(floor(q)); q=fract(q); vec3 light=vec3(0.);
    for(int k=0;k<4;k++){ ivec2 o=ivec2(k&1,k>>1); vec2 w=mix(1.-q,q,vec2(o)); light+=w.x*w.y*(exp2(texelFetch(map,clamp(i+o,ivec2(0),ivec2(1023,511)),0).rgb*15.0335)-1.)/64.; } diffuseColor.rgb*=light;`); }; room.rotation.y = 1.05; s.add(room);
  s.add(new THREE.Mesh(new THREE.SphereGeometry(29, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.085, 0.09, 0.1), side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))); // no corner of the room is quite black
  put(15, 8, [-3, 12, 9], 1.9); put(22, 6, [0, -9, 8], 0.12);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.01).texture; p.dispose(); photo?.dispose(); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); return t;
}
const picture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const file = f => new URL('./assets/' + f, import.meta.url).href;
const pause = () => new Promise(go => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); go(); }; c.port2.postMessage(0); }); // lets the browser paint and scroll. A timer would add 4 ms each time
const LATER = ['plate', 'barrel', 'centre', 'third', 'fourth', 'escape', 'trainBridge', 'barrelBridge', 'forkBridge', 'winding', 'stem', 'fork', 'balance', 'spring', 'cock', 'cannon', 'minuteWheel', 'hourWheel', 'settingWheel', 'drawing', 'dims'];
const points = p => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g; };

// the lens: what is out of focus gets spread, by its distance from the plane of focus. One pass over the finished picture
// first, at half the size: how little light gets into a corner (red), what is bright enough to flare (green) and how blurred a point is (blue). Its mipmaps do the spreading
const DEPTH = `varying vec2 vU; uniform sampler2D tC; uniform sampler2D tD; uniform vec4 uK; uniform vec2 uPart; uniform vec2 uPx; uniform float uMost;
float deep(vec2 u){ return uK.x*uK.y/(uK.y-texture2D(tD,u).x*(uK.y-uK.x)); }
float soft(vec2 u, out float z){ z=deep(u); return min(uMost,uK.w*abs(z-uK.z)/z); }`;
const CORNERS = DEPTH + `uniform vec4 uTan; uniform float uReach;
vec3 spot(vec2 u){ u=(floor(u/uPx)+.5)*uPx; float z=deep(u); return vec3((u/uPart*2.-1.-uTan.zw)*uTan.xy*z,-z); }
void main(){ vec2 u=vU*uPart, edge=uPart-uPx; vec3 C=texture2D(tC,min(u,edge)).rgb; u=(floor(u/uPx+.25)+.5)*uPx; float z, c=soft(u,z); // here a point lies on the border of four pixels: take the middle of one, or its neighbours may turn out to be itself
  float glint=smoothstep(.988,1.,max(C.r,max(C.g,C.b))); if(z>uK.y*.97){ gl_FragColor=vec4(1.,glint,0.,1.); return; }
  vec3 P=spot(u), l=P-spot(u-vec2(uPx.x,0.)), r=spot(u+vec2(uPx.x,0.))-P, d=P-spot(u-vec2(0.,uPx.y)), t=spot(u+vec2(0.,uPx.y))-P, n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(t.z)?d:t));
  vec2 g=mod(floor(gl_FragCoord.xy),4.); float a=.3927*(g.x*4.+g.y), sum=0.; // sixteen turns in a square of four by four, and the lens takes the mean of just such a square
  vec2 far=uReach/(2.*z*uTan.xy)*uPart;
  for(int i=0;i<TAPS;i++){ a+=2.39996; vec3 v=spot(clamp(u+vec2(cos(a),sin(a))*far*(float(i)+.5)/float(TAPS),uPx,edge))-P; float q=dot(v,v), f=max(0.,1.-q/(uReach*uReach)); sum+=f*max(0.,dot(v,n)-.025*uReach)/sqrt(q+1e-5); }
  gl_FragColor=vec4(max(0.,1.-3.1*sum/float(TAPS)),glint,c/uMost,1.); }`;
// then the lens: what is out of focus gets spread, by its distance from the plane of focus, corners go darker and true glints bleed a little. The points to look at lie only as far out as the blur here reaches
const LENS = DEPTH + `uniform sampler2D tA;
vec4 lin(vec2 u){ vec4 c=texture2D(tC,u); c.rgb*=c.rgb; return c; }
void main(){ vec2 u=vU*uPart, edge=uPart-uPx; float z, c=soft(u,z); vec4 sum=lin(min(u,edge)); float n=1.;
  if(uK.w>0.){ float R=clamp(1.6*max(c,textureLod(tA,u,2.5).b*uMost),0.,uMost), a=2.4*fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))));
    if(R>.6) for(int i=0;i<TAPS;i++){ float r=sqrt((float(i)+.5)/float(TAPS))*R, zs; a+=2.39996; vec2 v=clamp(u+vec2(cos(a),sin(a))*r*uPx,vec2(0.),edge); float s=soft(v,zs); if(zs>z) s=min(s,c*1.5); sum+=mix(sum/n,lin(v),smoothstep(r-1.,r+1.,s)); n+=1.; } }
  sum/=n; float dark=0., most=0.; for(int i=0;i<4;i++){ vec2 v=u+(vec2(i&1,i>>1)*2.-1.)*uPx*2.; float k=1./(.02+abs(deep(v)-z)); dark+=k*textureLod(tA,v,clamp(c*.25-.5,0.,2.)).r; most+=k; }
  float top=max(sum.r,max(sum.g,sum.b)), ao=mix(dark/most,1.,smoothstep(.6,1.,top)*.7), glow=0.; vec2 w=uPx*7.; float wide=0.; for(int i=0;i<4;i++){ vec2 v=u+(vec2(i&1,i>>1)*2.-1.)*w; glow+=.07*textureLod(tA,v,1.5).g+.05*textureLod(tA,v,2.8).g; wide+=.25*textureLod(tA,u+(v-u)*4.,4.).g; }
  glow*=1.-smoothstep(.03,.25,wide); // a point flares, a lit surface does not
  sum.rgb*=mix(vec3(ao),vec3(1.),sum.rgb*(1.-ao)*.8); // light that bounces about in a corner takes the colour of the metal
  gl_FragColor=vec4(sqrt(sum.rgb+glow*vec3(.3,.31,.33)),sum.a); }`;

export class Watch {
  #canvas; #r; #scene = new THREE.Scene(); #cam = new THREE.PerspectiveCamera(20, 1, 10, 900); #w = new THREE.Group(); #m = new THREE.Group(); #g = {}; #mat = {}; #lines = []; #letter; #inkA = { value: 0 }; #inkB = { value: 0 }; #now;
  #u = { uWipe: { value: new THREE.Vector2(1e4, 1) }, uShade: { value: 0.4 }, uCoil: { value: 0 } };
  #p = 0; #look = { ...FIRST.look }; #from = null; #t0 = 0; #place = [0, 0, 1]; #pose = null; #poseTo = null; #turning = false; #swing = 0; #phase = 0; #sway = 0; #drag = false; #pull = [0, 0]; #held = null;
  #beat = 0.5; #spin = 0; #last = 0; #raf = 0; #timer = 0; #size = null; #rt; #lens; #half; #corners; #sun; #cap = 1; #low = 1; #slow = 0; #flow = false; #moved = 0; #at = pad([0, 0, 28.5]); #seen = true; #dead = false; #box = null; #want = 0; #later = new THREE.Group(); #warmed = new Set(); whole = false; #off = []; #calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(canvas, { quality = 'auto' } = {}) {
    this.#canvas = canvas;
    const r = this.#r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' }), phone = matchMedia('(pointer: coarse)').matches || min(innerWidth, innerHeight) < 500;
    this.#cap = quality === 'low' ? 1 : phone ? 2 : 1.5; r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = r.localClippingEnabled = true;
    // the scene is drawn here first, smoothed and with its depth, and the lens puts it on the page. isXRRenderTarget: three writes finished colours, as it does on the canvas
    const t = this.#rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, colorSpace: THREE.SRGBColorSpace, depthTexture: new THREE.DepthTexture(4, 4) }); t.isXRRenderTarget = t.scissorTest = true; t.texture.internalFormat = 'RGBA8';
    const half = this.#half = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); half.scissorTest = true;
    const uniforms = { tC: { value: t.texture }, tD: { value: t.depthTexture }, tA: { value: half.texture }, uK: { value: new THREE.Vector4() }, uPart: { value: new THREE.Vector2(1, 1) }, uPx: { value: new THREE.Vector2() }, uMost: { value: 1 }, uTan: { value: new THREE.Vector4() }, uReach: { value: 1 } };
    const over = (TAPS, fragmentShader) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ defines: { TAPS }, uniforms, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false })); o.frustumCulled = false; return o; };
    this.#corners = over(phone ? 8 : 14, CORNERS); this.#lens = over(phone ? 16 : 26, LENS);
    this.ready = this.#build(); this.full = this.ready.then(() => this.#rest()); this.full.catch(() => {}); // whoever needs the whole watch waits for `full`
  }

  // ---- a metal, or anything else that stands in the light
  #metal(color, rough = 0.2, finish = 'polished', o = {}) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 1, side: o.side ?? THREE.FrontSide, ...o.more }), mid = new THREE.Vector2(...(o.mid || [0, 0])), u = this.#u;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u, { uMid: { value: mid } });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vP; varying vec3 vN0; varying float vWy; varying vec2 vStrap; uniform float uCoil; attribute vec3 own;${finish === 'leather' ? '\nattribute vec2 along;' : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vP=own; vN0=normal; vStrap=${finish === 'leather' ? 'along' : 'vec2(0.)'}; ${o.coil ? 'float ck=uCoil*(1.-smoothstep(.6,2.7,length(transformed.xy))); transformed.xy=mat2(cos(ck),sin(ck),-sin(ck),cos(ck))*transformed.xy;' : ''}
          vec4 wq=vec4(transformed,1.);
          #ifdef USE_INSTANCING
          wq=instanceMatrix*wq;
          #endif
          vWy=(modelMatrix*wq).y;`);
      s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\n' + TOOLS)
        .replace('void main() {', 'void main() {\n if((vWy-uWipe.x)*uWipe.y>0.) discard;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + WORK[finish] + WEAR)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float sh=mix(uShade,1.,getShadowMask()); reflectedLight.indirectSpecular*=sh; reflectedLight.indirectDiffuse*=sh;' + (finish === 'leather' ? ' float e=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.); reflectedLight.indirectDiffuse*=1.+1.6*e*e*e;' : '') + ' }')
        .replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,vec3(.85,.66,.32),smoothstep(.22,0.,abs(vWy-uWipe.x)));\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'wrenfold-' + finish + (o.coil ? '-coil' : '');
    return m;
  }
  #mesh(geometry, material, parent, at) { const m = new THREE.Mesh(geometry, material); m.castShadow = m.receiveShadow = true; if (at) m.position.set(...at); parent?.add(m); return m; }
  #group(name, parent, at = [0, 0, 0]) { const o = this.#g[name] = new THREE.Group(); o.position.set(...at); o.userData.at = at; parent.add(o); return o; }

  // The work is cut into short pieces, so the page can scroll and paint in between. Every `yield` below is a place to stop
  async #slices(work) { let t = performance.now(); for (const _ of work) if (performance.now() - t > 7) { await pause(); if (this.#dead) throw new Error('Taken apart'); t = performance.now(); } }
  #calf(small) { const load = (f, colour) => new THREE.TextureLoader().loadAsync(file(`leather_${f}${small}.webp`)).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t; }).catch(() => null); return Promise.all([load('tone', true), load('normal'), load('rough')]); }
  // First what the opening picture shows: case, dial, hands and strap. A missing file costs some beauty, not the page
  async #build() {
    const photo = new THREE.TextureLoader().loadAsync(file('studio.webp')).then(t => { t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; }).catch(() => null), calf = this.#calf('_first');
    await document.fonts.load('500 40px "Ysabeau"', 'Wrenfold 0123456789').catch(() => null);
    const s = this.#scene, W = this.#w; s.add(W); W.add(this.#m, this.#later); this.#m.rotation.y = PI; this.#m.position.z = -3; // the top of the mainplate lies 3 behind the dial, which leaves 1 under the dial for the motion work
    const l = new THREE.DirectionalLight(0xffffff, 0.45); l.position.set(-22, 46, 62); l.castShadow = true; l.layers.enable(1); l.shadow.mapSize.set(1024, 1024); l.shadow.radius = 2.4; l.shadow.bias = -0.0012; this.#sun = l;
    Object.assign(l.shadow.camera, { near: 10, far: 150 }); s.add(l); this.#materials();
    for (const n of LATER) { const o = this.#g[n] = new THREE.Group(); o.userData.at = [0, 0, 0]; } // empty places, until the parts are made
    await this.#slices(this.#front()); await this.#slices(this.#casing()); await this.#slices(this.#weld([W]));
    const [map, normalMap, roughnessMap] = await calf; Object.assign(this.#mat.leather, { map, normalMap, roughnessMap }); s.environment = studio(this.#r, await photo); await pause();
    this.#paint(this.#colours(this.#look)); await this.#compile(); await this.#slices(this.#warm()); this.#fit(); this.#shoot(this.#size); this.#events();
  }
  // Then, while the visitor reads the first words, the movement, the motion work, the drawing and the fine leather
  async #rest() {
    await pause(); await this.#slices(this.#movement()); await this.#slices(this.#motion()); await this.#slices(this.#weld([this.#m, this.#later])); await this.#slices(this.#drawing());
    const calf = await this.#calf(''), leather = this.#mat.leather; await this.#compile(); await this.#slices(this.#warm(calf));
    ['map', 'normalMap', 'roughnessMap'].forEach((n, i) => { if (calf[i] && leather[n]) { leather[n].dispose(); leather[n] = calf[i]; } });
    this.whole = true; this.making(this.#want); this.#ask();
  }

  #materials() {
    const k = (...a) => this.#metal(...a), soft = { metalness: 0 };
    this.#mat = {
      floor: k(SILVER, 0.3, 'perlage'), plate: k(SILVER, 0.44, 'frosted'), bridge: k(SILVER, 0.2, 'stripes'), edge: k(0xe2dfd8, 0.1), brass: k(BRASS, 0.22, 'turned'), brassEdge: k(0xefcb80, 0.14),
      steel: k(STEEL, 0.12), grain: k(STEEL, 0.24, 'grain'), ratchet: k(STEEL, 0.2, 'sunray'), blue: k(BLUE, 0.2, 'turned'), coil: k(0x2a55c8, 0.25, 'polished', { coil: true, side: THREE.DoubleSide }), gold: k(GOLD, 0.12),
      ruby: k(RUBY, 0.05, 'ruby', { more: { metalness: 0, emissive: 0x200006 } }), dark: k(0x0a0d16, 0.6, 'polished', { more: { metalness: 0.2 } }),
      dial: k(0xffffff, 0.34, 'sunray', { more: { metalness: 0.9 } }), sub: k(0xffffff, 0.3, 'turned', { mid: TRAIN.fourth.at, more: { metalness: 0.9 } }), hands: k(BLUE, 0.13), print: k(0xffffff, 0.42, 'polished', { more: { metalness: 0 } }), marks: k(STEEL, 0.1),
      caseTop: k(STEEL, 0.05), caseSide: k(STEEL, 0.24, 'turned'), satin: k(STEEL, 0.26, 'satin'), inner: k(STEEL, 0.3, 'turned'), leather: k(0xffffff, 0.95, 'leather', { side: THREE.DoubleSide, more: { ...soft, normalScale: new THREE.Vector2(0.8, 0.8) } }), keeper: k(0xffffff, 0.62, 'polished', { more: soft }), thread: k(0xffffff, 0.7, 'polished', { more: soft }),
      // sapphire adds its reflections and nothing else. It is coated against glare, as on a real watch, so they stay faint
      crystal: new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.02, metalness: 0, ior: 1.77, specularIntensity: 0.24, specularColor: 0xdfe7ff, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, clippingPlanes: [new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e4)] }),
    };
    // at its rim the light goes through the wall of the crystal and bends: seen from above there is a pale band, and a dark line where the bevel starts
    this.#mat.crystal.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <opaque_fragment>', `{ float r=length(vQ.xy), line=exp(-pow((r-16.46)/.06,2.)), band=smoothstep(15.5,15.75,r)*.16+smoothstep(16.4,16.6,r)*.26, a=max(band,line*.5);
        outgoingLight+=mix(vec3(.5,.6,.68),vec3(.05,.08,.12),line)*a; diffuseColor.a=a; }\n#include <opaque_fragment>`); };
  }

  // ---------------------------------------------------------------- the movement
  #jewel(parent, [x, y], z, r = 0.62, cap = false) { // a hole jewel with its oil cup, or the cap over it, on which the balance runs
    const m = this.#mat; if (cap) { this.#mesh(turned([[r, z - 0.3], [r, z - 0.04], [r * 0.9, z + 0.02], [r * 0.5, z + 0.05], [0, z + 0.06]], 64), m.ruby, parent, [x, y, 0]); return; } this.#mesh(turned([[r * 0.24, z - 0.3], [r, z - 0.3], [r, z - 0.03], [r * 0.9, z + 0.02], [r * 0.62, z], [r * 0.5, z - 0.05], [r * 0.38, z - 0.12], [r * 0.3, z - 0.2], [r * 0.24, z - 0.3]], 64), m.ruby, parent, [x, y, 0]);
  }
  #screw(parent, [x, y], z, turn = 0.6, r = 0.78, metal = this.#mat.blue) { // the head is two halves with a real slot between them
    const m = this.#mat, a = Math.asin(0.15), half = Array.from({ length: 25 }, (_, i) => { const t = mix(a, PI - a, i / 24); return [r * cos(t), r * sin(t)]; });
    this.#mesh(turned([[0, z - 0.4], [r, z - 0.4], [r, z - 0.02], [0, z - 0.02]], 48), m.dark, parent, [x, y, 0]);
    for (const k of [0, PI]) this.#mesh(slab([half], z - 0.1, z + 0.14, 0.055), metal, parent, [x, y, 0]).rotation.z = turn + k;
  }
  *#movement() {
    const M = this.#m, m = this.#mat, T = TRAIN, lines = this.#lines, grp = (n, at) => this.#group(n, M, at && [...at, 0]), both1 = [m.grain, m.steel], B = T.balance.at;
    // the mainplate: a grained floor, and a frosted top with the hollows cut out of it
    const V = WINDING, slot = bar(V.pinion.x, -1.55, V.pinion.x, 1.55, 0.42), plate = grp('plate'), land = join(0.2, cut(0.3, disc(0, 0, 15), disc(...T.barrel.at, 7.15), disc(...B, 5.35), disc(0, 0, 5.7), disc(...T.fourth.at, 4.5)), disc(...T.third.at, 1), disc(...T.escape.at, 1), bar(...T.escape.at, ...T.fork.at, 0.85)), hollow = outline(cut(0.02, land, slot), 15.4, 0.1), through = outline(slot, 11, 0.08)[0]; through.hole = true; yield;
    this.#mesh(slab([ring(14.98, 220), through], -1.6, -0.55, 0.12), [m.floor, m.edge], plate); this.#mesh(slab(hollow, -0.56, 0, 0.12), [m.plate, m.edge], plate);
    yield; for (const [k, z] of [['centre', -0.48], ['third', 0.06], ['fourth', -0.48], ['escape', 0.06], ['fork', 0.06], ['balance', -0.48]]) this.#jewel(plate, T[k].at, z, 0.62, k === 'balance');
    yield; { const u = new THREE.Group(); u.rotation.y = PI; plate.add(u); for (const k of JEWELS.plate.slice(1)) this.#jewel(u, [-T[k].at[0], T[k].at[1]], 1.64, 0.62, k === 'balance'); } // the same arbors, seen from the dial
    yield; this.#mesh(turned([[0, -0.45], [1.5, -0.45], [1.5, -0.6]].reverse(), 40), m.steel, plate, [...T.barrel.at, 0]);

    const wheel = (name, N, mod, z, thick, arms, hub, w) => { const l = [teeth(N, mod), ...windows(arms, hub, N * mod / 2 - mod * 1.2 - 0.62, w)]; this.#mesh(slab(l, z, z + thick, 0.035), [m.brass, m.brassEdge], this.#g[name]); lines.push([l, name]); };
    const pinion = (name, mesh, z0, z1) => { this.#mesh(slab([teeth(T[name].leaves, mesh.m)], z0, z1, 0.04, 0.6), both1, this.#g[name]).rotation.z = mesh.leaf; };
    // lo and hi: the pivots, which end in the jewels
    const arbor = (name, z0, z1, r = 0.32, lo = z0, hi = z1) => { this.#mesh(turned([[0, lo], [0.12, lo], [0.12, hi - 0.03], [0.09, hi], [0, hi]], 20), m.steel, this.#g[name]); return this.#mesh(turned([[0, z0], [r * 0.6, z0], [r * 0.6, z0 + 0.25], [r, z0 + 0.3], [r, z1 - 0.3], [r * 0.6, z1 - 0.25], [r * 0.6, z1], [0, z1]], 24), m.steel, this.#g[name]); };
    yield; const drum = [teeth(80, MESH[0].m)], barrel = grp('barrel', T.barrel.at); this.#mesh(slab(drum, 0.42, 0.85, 0.04), [m.brass, m.brassEdge], barrel); lines.push([[...drum, ring(6)], 'barrel']);
    yield; this.#mesh(turned([[6.02, 0.8], [6.02, 1.9], [5.9, 2.02], [5.35, 2.02], [5.3, 1.94], [1.5, 1.94], [1.45, 2.05], [0.8, 2.05], [0.8, 2.25], [0, 2.25]], 160), m.brass, barrel);
    yield; grp('centre', T.centre.at); wheel('centre', 80, MESH[1].m, 0.08, 0.2, 5, 1.25, 0.62); pinion('centre', MESH[0], 0.34, 1.0); arbor('centre', -1.7, 2.8, 0.5, -1.7, 3.14);
    yield; grp('third', T.third.at); wheel('third', 75, MESH[2].m, 0.86, 0.18, 5, 0.95, 0.5); pinion('third', MESH[1], 0.05, 0.7); arbor('third', 0, 1.7, 0.32, -1.66, 2.02);
    yield; grp('fourth', T.fourth.at); wheel('fourth', 80, MESH[3].m, 1.16, 0.17, 5, 0.9, 0.46); pinion('fourth', MESH[2], 0.72, 1.12); arbor('fourth', -2.95, 1.7, 0.32, -2.95, 2.02); // long enough to reach the small seconds hand
    yield; const club = [escape(CLUB), ...windows(4, 0.5, 1.4, 0.26)]; this.#mesh(slab(club, 0.5, 0.72, 0.03, 0.9), both1, grp('escape', T.escape.at)).rotation.z = PHASE; pinion('escape', MESH[3], 1.02, 1.4); arbor('escape', 0.08, 1.7, 0.24, -1.66, 2.02); lines.push([club, 'escape']);

    const SET = { balance: 1.02, centre: 0.66, third: 0.66, fourth: 0.66, escape: 0.34, fork: 0.42 }; // the jewels, smaller for the light parts
    // the bridges stand on feet, under their screws
    const bridge = (name, f, z0, z1, screws, jewels, b = 0.2) => {
      const G = grp(name), loops = outline(cut(0.02, f, ...screws.map(q => disc(...q, 0.95)), ...jewels.map(q => disc(...T[q].at, SET[q] * 1.18))), 15.2, 0.08);
      this.#mesh(slab(loops, z0, z1, b), [m.bridge, m.edge], G); lines.push([loops, name]);
      screws.forEach((q, i) => { this.#screw(G, q, z1 - 0.06, 0.6 + i * 1.1); this.#mesh(turned([[1.2, 0.01], [1.2, z0 + 0.02]], 40), m.edge, G, [...q, 0]); });
      jewels.forEach(q => this.#jewel(G, T[q].at, z1 - 0.05, SET[q], q === 'balance')); return G;
    };
    const trim = disc(0, 0, 14.4);
    yield; bridge('trainBridge', both(0.3, trim, join(0.6, join(1.6, bar(-13, -5.6, ...T.third.at, 1.5), bar(...T.third.at, ...T.fourth.at, 1.35), bar(...T.fourth.at, -2.6, -13.4, 1.5)), bar(-2, -11.6, 4.5, -10.4, 0.62), bar(4.5, -10.4, ...T.escape.at, 0.42), disc(...T.escape.at, 0.78))), 1.5, 2.08, [[-12.1, -5.3], [-2.4, -12.4]], ['third', 'fourth', 'escape'], 0.12);
    yield; const bb = bridge('barrelBridge', cut(0.8, both(0.5, trim, join(2.2, (x, y) => (1.5 + 0.16 * x - y) / 1.013, disc(0, 0, 1.9), disc(...V.second.at, 3.3))), disc(...B, 5.7), disc(...V.second.at, 2.46), slot), 2.42, 3.2, [[-12.6, 4.6], [-5.6, 11.9], [10.6, 7.9]], ['centre']);
    yield; { const map = picture(1024, 512, x => { x.fillStyle = '#3a2c12'; x.textAlign = 'center'; x.font = '500 235px Ysabeau, sans-serif'; x.fillText('Wrenfold', 512, 235); x.font = '500 150px Ysabeau, sans-serif'; x.fillText('London', 512, 420); });
      const o = this.#mesh(new THREE.PlaneGeometry(6.6, 3.3), new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.6, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), bb, [9.0, 4.6, 3.21]); o.castShadow = false; }
    yield; bridge('forkBridge', join(0.8, bar(...T.fork.at, 8.35, -5.3, 0.56), bar(8.35, -5.3, 8.2, -8, 0.56), disc(7.9, -8.2, 1.05)), 1.02, 1.42, [[7.9, -8.3]], ['fork'], 0.09);
    // on the barrel bridge: two crown wheels take the turn of the stem to the ratchet wheel, and that winds the spring
    yield; const winding = grp('winding'), keyless = grp('stem'), flat = (w, r) => { const l = teeth(w.N, V.m); this.#mesh(slab([l], 3.24, 3.58, 0.06), [m.ratchet, m.steel], winding, [...w.at, 0]).rotation.z = w.turn; this.#screw(winding, w.at, 3.62, 1.1 + w.turn, r); lines.push([[l.map(([x, y]) => [x * cos(w.turn) - y * sin(w.turn), x * sin(w.turn) + y * cos(w.turn)])], 'winding', w.at]); };
    yield; flat(V.ratchet, 1.35); flat(V.first, 1); flat(V.second, 1);
    // the second one has cogs underneath, over the winding pinion. It sits in the bridge, on a floor with a post
    yield; const [x2] = V.second.at, seat = slab(outline(cut(0.02, disc(x2, 0, 2.9), slot), 11, 0.08), 2.43, 2.68, 0.03); this.#mesh(seat, [m.bridge, m.edge], bb); this.#mesh(turned([[1.1, 2.6], [1.1, 3.22], [0, 3.22]], 40), m.steel, bb, [x2, 0, 0]);
    const cog = slab([[[0.15, 0.36], [-0.15, 0.36], [-0.11, 0], [-0.06, -0.137], [0.06, -0.137], [0.11, 0]]], V.cogs.r - 0.21, V.cogs.r + 0.2, 0.02), cogs = new THREE.InstancedMesh(cog, [m.steel, m.steel], 30), M4 = new THREE.Matrix4();
    for (let i = 0; i < 30; i++) { const a = V.second.turn + i / 30 * TAU; cogs.setMatrixAt(i, M4.set(-sin(a), 0, cos(a), x2, cos(a), 0, sin(a), 0, 0, 1, 0, V.cogs.z, 0, 0, 0, 1)); } cogs.castShadow = cogs.receiveShadow = true; winding.add(cogs);
    yield; this.#mesh(turned([[V.cogs.r - 0.21, 3.26], [V.cogs.r - 0.21, 3.05], [V.cogs.r + 0.2, 3.05], [V.cogs.r + 0.2, 3.26]], 80), m.steel, winding, [x2, 0, 0]);
    // the stem with its pinion, lying along the plate between two bearings
    yield; const S = V.stem, lying = (g, x, turn, mat) => this.#mesh(g, mat, keyless, [x, 0, S.z]).rotation.set(0, PI / 2, turn); lying(slab([teeth(V.pinion.N, V.pinion.m)], -0.27, 0.27, 0.04, 0.6), V.pinion.x, V.pinion.turn, both1);
    lying(turned([[0, S.to], [S.r, S.to], [S.r, S.from - 0.4], [0.26, S.from - 0.36], [0.26, S.from], [0, S.from]], 32), 0, 0, m.steel); lying(turned([[0, 0], [0.85, 0], [0.85, 0.3], [0, 0.3]], 32), V.pinion.x - 0.57, 0, m.steel);
    // the sliding pinion on the square of the stem, with a groove for the yoke. Pulled in, its teeth meet the setting wheel, which goes through the plate to the minute wheel
    yield; { const { N, m: k, from, to } = V.slide, r = N * k / 2; for (const x of [from + 0.12, to - 0.12]) lying(slab([teeth(N, k)], -0.12, 0.12, 0.03, 0.6), x, 0, both1); lying(turned([[0, from], [r * 0.72, from], [r * 0.72, to], [0, to]], 32), 0, 0, m.steel); }
    yield; this.#mesh(slab([teeth(V.setting.N, V.slide.m)], 0.04, 0.24, 0.03, 0.6), both1, plate, [...V.setting.at, 0]);
    yield; for (const [x, w, d, z, h, home] of [[-6.95, 0.4, 1, 0.76, 2.45, bb], [-13, 1.5, 2.2, -0.02, S.z + 0.75, plate]]) this.#mesh(slab([[[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]], z, h, 0.08), [m.plate, m.edge], home, [x, 0, 0]);
    // the click lets the ratchet wheel go one way only, its spring presses it into the teeth
    yield; this.#mesh(slab(outline(V.click.shape, 4.8, 0.05), 3.24, 3.55, 0.05), [m.ratchet, m.steel], winding, [...V.click.at, 0]); this.#screw(winding, V.click.at, 3.6, 2, 0.5);
    yield; { const at = [8.7, 10.1], run = [[0, 0], [-0.75, -1.05], [-1.7, -1.45], [-2.55, -1.1], [-2.86, -0.55]], f = join(0.12, disc(0, 0, 0.62), ...run.slice(1).map((p, i) => bar(...run[i], ...p, 0.09))); this.#mesh(slab(outline(f, 3.4, 0.04), 3.24, 3.46, 0.03), both1, winding, [...at, 0]); this.#screw(winding, at, 3.52, 0.4, 0.42); }

    // the lever with its two pallets, the balance with its spring, and the cock over them
    yield; const F = T.fork.at, dir = FORK.dir, fork = grp('fork', F); this.#mesh(slab(outline(FORK.lever, 3, 0.03), 0.5, 0.72, 0.03), both1, fork); this.#mesh(slab(outline(FORK.dart, 3, 0.03), 0.24, 0.52, 0.02), both1, fork); // the lever, and the guard pin under its notch
    yield; for (const [x, y] of FORK.pins) this.#mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.32, 14), m.steel, plate, [F[0] + x * cos(dir) - y * sin(dir), F[1] + x * sin(dir) + y * cos(dir), 0.1]).rotation.x = PI / 2; // two banking pins stop it
    yield; for (const l of FORK.stones) this.#mesh(slab([[...l].reverse()], 0.47, 0.77, 0.02), [m.ruby, m.ruby], fork);
    yield; arbor('fork', 0.08, 1.1, 0.2, -1.66, 1.36);
    yield; const bal = grp('balance', B), rim = [ring(4.55, 160), ...windows(3, 0.85, 3.95, 0.5)], a0 = dir + PI; this.#mesh(slab(rim, 2.2, 2.62, 0.07), [m.brass, m.brassEdge], bal); lines.push([rim, 'balance']);
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU; this.#mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.42, 16), m.gold, bal, [4.68 * cos(a), 4.68 * sin(a), 2.41]).rotation.z = a - PI / 2; }
    yield; this.#mesh(turned([[0, -0.5], [0.1, -0.5], [0.1, -0.2], [0.2, -0.1], [0.2, 1.5], [0.98, 1.5], [0.98, 1.72], [0.3, 1.72], [0.3, 2.72], [0.58, 2.72], [0.58, 2.98], [0.2, 2.98], [0.1, 3.2], [0.1, 3.5], [0, 3.5]], 40), m.steel, bal); // staff, roller, and the collet that holds the inner end of the spring
    yield; this.#mesh(slab(outline(FORK.roller, 0.8, 0.02), 0.22, 0.44, 0.02), both1, bal).rotation.z = a0; this.#mesh(new THREE.CylinderGeometry(PINR, PINR, 1.05, 16), m.ruby, bal, [PIN * cos(a0), PIN * sin(a0), 1.02]).rotation.x = PI / 2;
    // the hairspring is a ribbon on edge: its side, and a top edge a little wider than life so it can be seen
    yield; const side = [], top = [], N = 900, at = (j, z, d = 0) => { const t = j / N, a = t * TAU * 11, r = mix(0.6, 2.75, t) + d; return [r * cos(a), r * sin(a), z]; };
    for (let i = 0; i < N; i++) { side.push(...at(i, 2.74), ...at(i + 1, 2.74), ...at(i + 1, 2.96), ...at(i, 2.74), ...at(i + 1, 2.96), ...at(i, 2.96)); top.push(...at(i, 2.96, -0.035), ...at(i, 2.96, 0.035), ...at(i + 1, 2.96, 0.035), ...at(i, 2.96, -0.035), ...at(i + 1, 2.96, 0.035), ...at(i + 1, 2.96, -0.035)); }
    const spring = grp('spring', B); for (const p of [side, top]) { const g = points(p); g.computeVertexNormals(); this.#mesh(g, m.coil, spring).castShadow = false; }
    yield; const cock = bridge('cock', both(0.3, trim, join(1.4, bar(...B, 10, -9.2, 1.25), disc(...B, 1.95), disc(9.9, -9.4, 1.9))), 3.1, 3.8, [[9.9, -9.6]], ['balance']);
    yield; this.#mesh(turned([[1.0, 3.76], [1.35, 3.76], [1.35, 3.92], [1.0, 3.92], [1.0, 3.76]], 48), m.gold, cock, [...B, 0]); // the setting around its jewel
    // the outer end of the spring hangs from a stud. The regulator takes it between two pins a little before that: moved towards F the free part gets shorter and the watch runs faster
    yield; { const ray = (a, r) => [r * cos(a), r * sin(a)], foot = -1.47, pin = -0.6, on = [...B, 0], post = (r, z0, z1, q) => this.#mesh(turned([[0, z0], [r, z0], [r, z1 - 0.03], [r - 0.03, z1], [0, z1]], 20), m.steel, cock, [B[0] + q[0], B[1] + q[1], 0]);
      this.#mesh(slab(outline(cut(0.02, join(0.3, disc(0, 0, 1.8), bar(1.6, 0, 2.75, 0, 0.3)), disc(0, 0, 1.42)), 3.2, 0.05), 3.79, 3.91, 0.03), both1, cock, on); post(0.2, 2.7, 3.97, ray(0, 2.8));
      this.#mesh(slab(outline(cut(0.02, join(0.3, disc(0, 0, 1.68), bar(...ray(pin, 1.5), ...ray(pin, 2.8), 0.17), bar(...ray(foot, 1.5), ...ray(foot, 3.3), 0.09)), disc(0, 0, 1.42)), 3.6, 0.05), 3.92, 4.02, 0.025), both1, cock, on); for (const r of [2.63, 2.86]) post(0.05, 2.72, 3.95, ray(pin, r));
      const map = picture(512, 224, x => { x.fillStyle = x.strokeStyle = '#2c2417'; x.lineWidth = 7; x.textAlign = 'center'; x.font = '500 110px Ysabeau, sans-serif'; x.fillText('F', 60, 190); x.fillText('S', 452, 190); for (let i = -4; i <= 4; i++) { x.beginPath(); x.moveTo(256 + i * 34, 40 + i * i * 1.2); x.lineTo(256 + i * 38, (i ? 86 : 110) + i * i * 1.2); x.stroke(); } });
      const o = this.#mesh(new THREE.PlaneGeometry(2.1, 0.92), new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.6, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), cock, [B[0] + 3.85 * cos(foot), B[1] + 3.85 * sin(foot), 3.81]); o.rotation.z = foot + PI / 2; o.castShadow = false; }
  }

  // ---------------------------------------------------------------- the motion work: under the dial, from the centre arbor to the hands
  *#motion() {
    const W = this.#later, m = this.#mat, M = MOTION, both = [m.grain, m.steel], tooth = (N, k, z0, z1, mats, parent, turn = 0) => { this.#mesh(slab([teeth(N, k)], z0, z1, 0.03, 0.6), mats, parent).rotation.z = turn; }, pipe = (r, z0, z1, parent) => this.#mesh(turned([[0, z0], [r, z0], [r, z1 - 0.06], [r - 0.06, z1], [0, z1]], 40), m.steel, parent);
    const wheel = (N, k, z0, z1, parent, turn) => { this.#mesh(slab([teeth(N, k), ...windows(4, 1.2, N * k / 2 - k * 1.2 - 0.45, 0.5)], z0, z1, 0.03), [m.brass, m.brassEdge], parent).rotation.z = turn; };
    const cannon = this.#group('cannon', W); tooth(12, M.m1, -1.36, -0.92, both, cannon); pipe(0.5, -1.36, 0.9, cannon);
    yield; const minute = this.#group('minuteWheel', W, [...M.at, 0]); wheel(36, M.m1, -1.32, -1.12, minute, M.minute.turn); tooth(10, M.m2, -1.12, -0.6, both, minute); pipe(0.3, -1.4, -0.5, minute);
    yield; const hour = this.#group('hourWheel', W); wheel(40, M.m2, -0.84, -0.64, hour, M.hour.turn); const set = this.#group('settingWheel', W, [...M.set.at, 0]); tooth(M.set.N, M.m1, -1.34, -1.1, both, set, M.set.turn); pipe(0.3, -1.6, -1, set);
    pipe(0.78, -0.9, 0.5, hour);
  }

  // ---------------------------------------------------------------- dial and hands
  *#front() {
    const W = this.#w, m = this.#mat, g = this.#g, S = TRAIN.fourth.at, dial = this.#group('dial', W), hole = ring(4.25, 120, ...S); hole.hole = true;
    this.#mesh(slab([ring(16.3, 220), hole], -0.36, 0, 0.09), [m.dial, m.dial], dial); this.#mesh(slab([ring(4.4, 96, ...S)], -0.38, -0.24, 0.02), [m.sub, m.sub], dial);
    yield; // the print is lacquer that stands a hair above the dial, cut from the outlines of the letters, so it stays sharp however close you look
    const E = 256, pen = Object.assign(document.createElement('canvas'), { width: E, height: E }).getContext('2d', { willReadFrequently: true }), cast = new Map(); pen.font = '500 180px Ysabeau, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    const letter = (c, size) => { const key = c + size; if (cast.has(key)) return cast.get(key); pen.clearRect(0, 0, E, E); pen.fillText(c, E / 2, E / 2); const d = pen.getImageData(0, 0, E, E).data, k = 180 / size, a = (i, j) => i < 0 || j < 0 || i >= E || j >= E ? 0 : d[(j * E + i) * 4 + 3];
      const g = slab(outline((x, y) => { const X = E / 2 + x * k - 0.5, Y = E / 2 - y * k - 0.5, i = floor(X), j = floor(Y), u = X - i, v = Y - j; return 0.5 - mix(mix(a(i, j), a(i + 1, j), u), mix(a(i, j + 1), a(i + 1, j + 1), u), v) / 255; }, size * 0.68, size * 0.012, false), 0, 0.012 + size * 0.012, min(0.02, size * 0.006)); cast.set(key, g); return g; };
    this.#letter = letter; const mesh = (...a) => this.#mesh(...a), text = function* (home, s, size, X, Y, z = 0) { const wide = [...s].map(c => pen.measureText(c).width * size / 180); let x = X - wide.reduce((a, b) => a + b, 0) / 2; for (const [i, c] of [...s].entries()) { mesh(letter(c, size), [m.print, m.print], home, [x + wide[i] / 2, Y, z]); x += wide[i]; yield; } };
    const ticks = (r, long, short, wide, thin, [X, Y] = [0, 0], z = 0) => { for (let i = 0; i < 60; i++) { const h = i % 5 === 0, w = (h ? wide : thin) / 2, y = r - (h ? long : short), o = this.#mesh(slab([[[-w, y], [w, y], [w, r], [-w, r]]], 0, 0.03, 0.01), [m.print, m.print], dial, [X, Y, z]); o.rotation.z = -i / 60 * TAU; o.castShadow = false; } };
    yield; ticks(15.6, 1.1, 0.75, 0.26, 0.11); this.#mesh(slab([ring(15.64, 220), Object.assign(ring(15.57, 220), { hole: true })], 0, 0.03, 0.008), [m.print, m.print], dial).castShadow = false; yield* text(dial, 'Wrenfold', 2.05, 0, 6.35); yield* text(dial, 'London', 1, 0, 4.65);
    g.figures = new THREE.Group(); dial.add(g.figures); for (let h = 1; h <= 12; h++) if (h !== 6) yield* text(g.figures, String(h), 3.5, 12.35 * sin(h / 12 * TAU), 12.35 * cos(h / 12 * TAU) - 0.12);
    ticks(4, 0.62, 0.34, 0.09, 0.09, S, -0.24); for (const [i, c] of ['60', '15', '30', '45'].entries()) yield* text(dial, c, 1.15, S[0] + 2.72 * sin(i * PI / 2), S[1] + 2.72 * cos(i * PI / 2) - 0.05, -0.24);
    yield; g.batons = new THREE.Group(); dial.add(g.batons);
    for (let h = 0; h < 12; h++) { const r0 = h === 6 ? 11.5 : 10.6, o = new THREE.Group(); o.rotation.z = -h / 12 * TAU; g.batons.add(o); for (const dx of h ? [0] : [-0.62, 0.62]) this.#mesh(blade([[r0, 0.02], [r0 + 0.25, 0.42], [13.85, 0.42], [14.1, 0.02]], 0, 0.3, 0.22), m.marks, o, [dx, 0, 0]); }
    const hand = (name, z, at, prof, h, hub, top) => { const o = this.#group(name, W, [...at, 0]); this.#mesh(blade(prof, z, h), m.hands, o); this.#mesh(turned([[0, z - 0.02], [hub, z - 0.02], [hub, z + top - 0.08], [hub - 0.08, z + top], [0, z + top]], 40), m.hands, o); };
    yield; hand('hour', 0.42, [0, 0], [[-2.2, 0.28], [0, 0.42], [2, 0.36], [5.2, 0.86], [9.1, 0.03]], 0.2, 0.95, 0.24);
    hand('minute', 0.76, [0, 0], [[-2.8, 0.24], [0, 0.36], [3.4, 0.3], [8, 0.68], [14.3, 0.03]], 0.17, 0.78, 0.3);
    hand('second', -0.08, S, [[-1.3, 0.16], [0, 0.12], [3.7, 0.035]], 0.05, 0.36, 0.2);
  }

  // ---------------------------------------------------------------- case, crystal, crown, strap
  *#casing() {
    const W = this.#w, m = this.#mat, body = this.#group('case', W);
    this.#mesh(turned([[18.42, -0.42], [16.5, -0.42], [16.5, -6.5]], 200), m.inner, body); // the bore, open at the back
    this.#mesh(turned([[16.5, -6.5], [18.2, -6.5], [18.86, -5.84]], 200), m.caseTop, body); this.#mesh(turned([[18.86, -5.84], [18.97, -4.6], [19, -3.4], [18.97, -2.2], [18.88, -0.92]], 200), m.caseSide, body); this.#mesh(turned([[18.88, -0.92], [18.42, -0.42]], 200), m.caseTop, body); // a brushed band between two polished chamfers
    yield; // the case back is a part of its own: a neck in the bore, a fine gap all round, six screws
    const back = this.#group('back', W), out = new THREE.Group(), at6 = Array.from({ length: 6 }, (_, i) => [14.2 * cos((i + 0.5) / 6 * TAU), 14.2 * sin((i + 0.5) / 6 * TAU)]); out.rotation.y = PI; back.add(out);
    this.#mesh(turned([[16.4, -6.1], [16.1, -6.1], [16.1, -7.05], [0, -7.05]], 200), m.inner, back); this.#mesh(turned([[15.6, -7.88], [16.2, -7.88], [16.45, -7.62]], 200), m.caseTop, back); this.#mesh(turned([[16.45, -7.62], [17.5, -7.4]], 200), m.caseSide, back); this.#mesh(turned([[17.5, -7.4], [17.95, -6.98], [17.95, -6.6], [16.4, -6.6], [16.4, -6.1]], 200), m.caseTop, back);
    this.#mesh(slab([ring(15.62, 200), ...at6.map(q => Object.assign(ring(1.05, 40, ...q), { hole: true }))], 7.3, 7.9, 0.09), [m.caseSide, m.caseTop], out); at6.forEach((q, i) => this.#screw(out, q, 7.72, 0.5 + i * 1.3, 0.92, m.caseTop));
    yield; // four lugs, and in each a drilled hole with a countersink. The tips of the spring bars show in them once the strap is on
    const horn = lug(), tips = this.#group('tips', W), to = new THREE.Matrix4().makeRotationZ(-Math.atan(0.1375)).multiply(new THREE.Matrix4().makeRotationY(PI / 2)).setPosition(flankAt(BAR[0]), ...BAR), into = prof => turned(prof, 32).applyMatrix4(to);
    const sink = into([[0.6, 0], [0.46, -0.14]]), drill = into([[0.46, -0.14], [0.46, -1.2], [0, -1.2]]), tip = into([[0.34, -1.1], [0.34, -0.42], [0.28, -0.36], [0, -0.36]]);
    for (const x of [1, -1]) for (const y of [1, -1]) { this.#mesh(mirror(horn, x, y), [m.satin, m.caseTop], body); this.#mesh(mirror(sink, x, y), m.caseTop, body); this.#mesh(mirror(drill, x, y), m.dark, body); this.#mesh(mirror(tip, x, y), m.steel, tips); }
    yield; // the crown's tube stands in the band, with its seal
    const mid = this.#m.position.z - WINDING.stem.z; for (const [prof, mat] of [[[[1.3, 18.6], [1.3, 19.28], [1.18, 19.4], [1.0, 19.4]], m.caseTop], [[[0.98, 18.6], [0.98, 19.62], [0.9, 19.7], [0.7, 19.7]], m.caseTop], [[[1.06, 19.5], [1.06, 19.6]], m.dark]]) this.#mesh(turned(prof, 48), mat, body, [0, 0, mid]).rotation.y = PI / 2;
    yield; // the bezel goes up in two steps: a polished wall, a narrow brushed ledge, then a polished shoulder that closes on the crystal
    const top = this.#group('top', W); this.#mesh(turned([[16.35, -0.34], [18.1, -0.34], [18.2, -0.24], [18.2, 0.14], [18.08, 0.26]], 220), m.caseTop, top); this.#mesh(turned([[18.08, 0.26], [17.5, 0.26]], 220), m.caseSide, top);
    this.#mesh(turned([[17.5, 0.26], [17.5, 0.72], [17.44, 0.98], [17.3, 1.2], [17.1, 1.36], [16.9, 1.42], [16.85, 1.36], [16.85, 1.1], [16.35, 0.02], [16.35, -0.34]], 220), m.caseTop, top);
    const glass = this.#mesh(turned([[16.8, 1.1], [16.8, 1.96], [16.46, 2.24], [15.6, 2.42], [13, 2.66], [9, 2.86], [4.5, 2.97], [0, 3]], 160), m.crystal, top); glass.castShadow = glass.receiveShadow = false; glass.renderOrder = 5;
    yield; const crown = this.#group('crown', W, [0, 0, mid]); for (const [g, mat, x] of [[slab([teeth(40, 0.135)], 0, 2.5, 0.2, 0.7), [m.caseTop, m.caseTop], 19.7], [turned([[2.3, 0], [2.12, 0.18], [1.9, 0.18], [1.8, 0.06]], 80), m.caseTop, 22.18], [turned([[1.8, 0.06], [0, 0.06]], 80), m.caseSide, 22.18], [this.#letter('W', 2.5).clone().scale(1, 1, 3.4), [m.caseTop, m.caseTop], 22.22], [turned([[0.7, -4.2], [0.7, 0.1]], 24), m.steel, 19.7]]) this.#mesh(g, mat, crown, [x, 0, 0]).rotation.y = PI / 2;
    yield; // the strap closes behind, as it does on a wrist: the short half ends in a buckle, the long half goes through it and lies over
    const run = [[19.7, -2.9], [22.6, -4.1], [25.6, -7.4], [27.2, -13], [27.2, -21], [24.6, -32], [16.5, -42]], NV = 28, TILE = 30;
    for (const [s, name, end] of [[1, 'strapA', [[0, -46.5]]], [-1, 'strapB', [[8, -46.6], [0, -48.9], [-8.5, -48], [-17.5, -43.4], [-24, -35.5]]]]) {
      const path = new THREE.CatmullRomCurve3([...run, ...end].map(([y, z]) => new THREE.Vector3(0, y, z))), L = path.getLength(), NU = 130, long = s < 0, st = this.#group(name, W), pos = [], uv = [], along = [], ix = [], LA = 68, n = floor((long ? L - 14 : L - 9) / 1.55), seam = 3.4 + (n - 0.3) * 1.55;
      const wide = d => mix(9.85, 8.4, smooth(0, 0.8, d / LA)), tip = d => long ? Math.sqrt(clamp(1 - clamp((d - L + 9) / 9) ** 2, 0.0004)) : 1, pad = (d, x) => mix(1.75, 1, smooth(0, 0.4, d / LA)) * (1 + 0.16 * (1 - x * x)), frame = d => { const p = path.getPointAt(clamp(d / L)), q = path.getTangentAt(clamp(d / L)); return { y: p.y, z: p.z, ny: -q.z, nz: q.y }; };
      for (let i = 0; i <= NU; i++) { const d = i / NU * L, f = frame(d); for (let j = 0; j < NV; j++) { const a = j / NV * TAU, x = sign(cos(a)) * pow(abs(cos(a)), 0.22), X = x * wide(d) * tip(d), H = pad(d, x) * (i ? 1 : 0.72) * sign(sin(a)) * pow(abs(sin(a)), 0.55); pos.push(X, s * (f.y + f.ny * H), f.z + f.nz * H); uv.push(X / TILE + 0.5, d / TILE * -s + (long ? 0.37 : 0)); along.push(d, seam); } }
      for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * NV + j, b = i * NV + (j + 1) % NV; ix.push(a, b, a + NV, b, b + NV, a + NV); }
      for (const [d, row, flip] of [[0, 0, 0], [L, NU * NV, 1]]) { const e = pos.length / 3, f = frame(d); pos.push(0, s * f.y, f.z); uv.push(0.5, 0); along.push(0, 0); for (let j = 0; j < NV; j++) { const a = row + j, b = row + (j + 1) % NV; ix.push(e, ...(flip ? [a, b] : [b, a])); } }
      if (s < 0) for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; // mirrored, so the triangles turn round
      const g = points(pos); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('along', new THREE.Float32BufferAttribute(along, 2)); g.setIndex(ix); g.computeVertexNormals(); this.#mesh(g, m.leather, st);
      yield; const I = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.15, 0.8, 4, 8), m.thread, n * 2), o = new THREE.Object3D();
      const lay = (d, x, k, out = 0) => { const f = frame(d), H = k * (pad(d, x) * pow(1 - pow(abs(x), 2 / 0.22), 0.275) + out); o.position.set(x * wide(d), s * (f.y + f.ny * H), f.z + f.nz * H); o.rotation.set(s * Math.atan2(-f.ny, f.nz), 0, 0); o.updateMatrix(); return o; };
      for (let i = 0; i < n; i++) for (const k of [-1, 1]) { lay(3.4 + i * 1.55, k * (1 - 1.25 / wide(3.4 + i * 1.55)), OUT, -0.05); I.setMatrixAt(i * 2 + (k > 0), o.matrix); }
      I.receiveShadow = true; I.frustumCulled = false; st.add(I); this.#mesh(turned([[0, -10.6], [0.3, -10.6], [0.3, -9.9], [0.55, -9.9], [0.55, 9.9], [0.3, 9.9], [0.3, 10.6], [0, 10.6]], 24), m.steel, st, [0, s * BAR[0], BAR[1]]).rotation.y = PI / 2; // its spring bar
      yield; // small parts lie on the strap in its own plane: x across, y along, z outwards
      const on = (mesh, d, out, tilt = 0) => { lay(d, 0, OUT, out); mesh.position.copy(o.position); mesh.rotation.x = o.rotation.x + tilt; return mesh; };
      if (long) for (let i = 0; i < 6; i++) on(this.#mesh(turned([[0.62, -0.3], [0.62, 0.05], [0, 0.05]], 28), m.dark, st), L - 13 - i * 5.2, 0);
      else {
        const box = (w, h, q) => (x, y) => { const a = abs(x) - w + q, b = abs(y) - h + q; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - q; }, loop = (w, h, t, q) => outline(cut(0.02, box(w, h, q), box(w - t, h - t, q * 0.6)), 14, 0.09);
        yield; on(this.#mesh(slab(loop(10.6, 4.4, 1.3, 1.6), -0.65, 0.65, 0.35), [m.caseTop, m.caseTop], st), L + 0.0, -0.2); on(this.#mesh(new THREE.CapsuleGeometry(0.5, 7.6, 6, 16), m.caseTop, st), L - 0.4, 1.1);
        for (const d of [L - 9, L - 22]) { yield; on(this.#mesh(slab(loop(9.2, 2.7, 0.55, 0.9), -1.9, 1.9, 0.2), [m.keeper, m.keeper], st), d, 0, PI / 2); } // two keepers hold the long end down
      }
    }
  }

  // ---------------------------------------------------------------- the drawing: the same outlines, inked flat
  *#drawing() {
    const D = this.#group('drawing', this.#later, [0, 0, -2.2]), P = [], A = [], Q = [];
    const seg = (out, a, b, w) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2, ex = dx / l * w * 0.3, ey = dy / l * w * 0.3, q = [[a[0] + nx - ex, a[1] + ny - ey], [a[0] - nx - ex, a[1] - ny - ey], [b[0] - nx + ex, b[1] - ny + ey], [b[0] + nx + ex, b[1] + ny + ey]]; for (const i of [0, 1, 2, 0, 2, 3]) out.push(...q[i], 0); };
    const line = (l, w, a, closed = false) => { const n0 = P.length; for (let i = 0; i < l.length - (closed ? 0 : 1); i++) seg(P, l[i], l[(i + 1) % l.length], w); for (let i = n0; i < P.length; i += 3) A.push(a); };
    for (const [loops, name, at = TRAIN[name]?.at || [0, 0]] of this.#lines) { const wheel = !!TRAIN[name]; for (const l of loops) line(l.map(([x, y]) => [-(x + at[0]), y + at[1]]), wheel ? 0.085 : 0.07, wheel ? 0.95 : 0.5, true); yield; } // seen from the front, so left is right
    for (const [r, w, a] of [[19, 0.17, 1], [17, 0.09, 0.8], [15, 0.12, 0.9]]) line(ring(r, 200), w, a, true);
    for (const x of [1, -1]) for (const y of [1, -1]) line([[10.05, 16.2], [10.05, 23], [12.6, 23], [13.7, 15], [13.7, 13.2]].map(([a, b]) => [a * x, b * y]), 0.17, 1);
    line([[19, 2.6], [19.7, 2.9], [22.4, 2.9], [22.4, -2.9], [19.7, -2.9], [19, -2.6]], 0.17, 1); for (let i = -2; i <= 2; i++) line([[19.8, i], [22.3, i]], 0.07, 0.7);
    for (const [a, b] of [[[0, 21], [0, -21]], [[-21, 0], [21, 0]]]) for (let i = 0, at = t => [mix(a[0], b[0], t), mix(a[1], b[1], t)]; i < 26; i++) line([at(i / 26), at((i + (i % 2 ? 0.2 : 0.78)) / 26)], 0.06, 0.55);
    const dims = this.#g.dims = new THREE.Group(), v3 = (p, z = 0) => [...p, z]; D.add(dims);
    // a dimension from a to b with its words in the middle; off: how far the witness lines reach back to the part
    for (const [a, b, s, off, turn] of [[[-19, -26.4], [19, -26.4], WATCH.across, 5, 0], [[-26.4, -23], [-26.4, 23], WATCH.lugs, -11, PI / 2], [[-10, 26.4], [10, 26.4], WATCH.strap, -3, 0]]) {
      const l = hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], v = [-u[1], u[0]], go = (p, k, j = 0) => [p[0] + u[0] * k + v[0] * j, p[1] + u[1] * k + v[1] * j]; seg(Q, a, go(a, l / 2 - 3.2), 0.08); seg(Q, go(a, l / 2 + 3.2), b, 0.08);
      for (const [p, k] of [[a, 1], [b, -1]]) { Q.push(...v3(p), ...v3(go(p, k * 1.3, 0.32)), ...v3(go(p, k * 1.3, -0.32))); seg(Q, go(p, 0, off), go(p, 0, -0.8 * sign(off)), 0.05); }
      const map = picture(320, 128, x => { x.font = '500 84px Ysabeau, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#e6d3a6'; x.fillText(`${s} mm`, 160, 66); });
      const o = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.4), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })); o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0); o.rotation.z = turn; dims.add(o);
    }
    const ink = (pos, alpha, parent) => { const g = points(pos); g.setAttribute('aA', new THREE.Float32BufferAttribute(alpha, 1)); const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(INK) }, uO: { value: 1 } },
      vertexShader: 'attribute float aA; varying float vA; void main(){ vA=aA; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float vA; uniform vec3 uC; uniform float uO; void main(){ gl_FragColor=vec4(uC,vA*uO);\n#include <colorspace_fragment>\n}' })); parent.add(o); return o.material.uniforms.uO; };
    this.#inkA = ink(P, A, D); this.#inkB = ink(Q, Array(Q.length / 3).fill(1), dims);
  }
  // Parts that move together and are of one metal become one mesh. `own` keeps the place in the part itself, for the pattern of the finish
  *#weld(roots) {
    const named = new Set(Object.values(this.#g)), metals = new Set(Object.values(this.#mat)), heaps = new Map(), gone = [], all = [], M = new THREE.Matrix4(), N = new THREE.Matrix3(); this.#w.updateMatrixWorld(true); for (const q of roots) q.traverse(o => { if (o.isMesh) all.push(o); });
    for (const o of all) {
      const g = o.geometry; if (!g.attributes.own) g.setAttribute('own', g.attributes.position);
      const mats = [o.material].flat(); if (o.isInstancedMesh || !mats.every(m => metals.has(m)) || mats.some(m => m === this.#mat.leather || m === this.#mat.crystal || m === this.#mat.coil)) continue;
      let home = o.parent; while (!named.has(home)) home = home.parent; const flat = g.index ? g.toNonIndexed() : g;
      for (const { start, count, materialIndex } of mats.length > 1 ? flat.groups : [{ start: 0, count: flat.attributes.position.count, materialIndex: 0 }]) {
        const m = mats[materialIndex], key = home.uuid + m.uuid + o.castShadow; if (!heaps.has(key)) heaps.set(key, { home, m, cast: o.castShadow, size: 0, bits: [] }); const h = heaps.get(key); h.bits.push([o, flat.attributes, start, count]); h.size += count * 3;
      }
      gone.push(o);
    }
    for (const { home, m, cast, size, bits } of heaps.values()) {
      const p = new Float32Array(size), n = new Float32Array(size), own = new Float32Array(size); let k = 0; home.updateWorldMatrix(true, true); const back = home.matrixWorld.clone().invert();
      for (const [o, { position: { array: P }, normal: { array: Q } }, start, count] of bits) {
        const e = M.multiplyMatrices(back, o.matrixWorld).elements, f = N.getNormalMatrix(M).elements;
        for (let i = start * 3, end = i + count * 3; i < end; i += 3, k += 3) {
          const x = own[k] = P[i], y = own[k + 1] = P[i + 1], z = own[k + 2] = P[i + 2], a = Q[i], b = Q[i + 1], c = Q[i + 2]; p[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; p[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; p[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          const u = f[0] * a + f[3] * b + f[6] * c, v = f[1] * a + f[4] * b + f[7] * c, w = f[2] * a + f[5] * b + f[8] * c, l = Math.sqrt(u * u + v * v + w * w) || 1; n[k] = u / l; n[k + 1] = v / l; n[k + 2] = w / l;
        }
      }
      const g = new THREE.BufferGeometry(); for (const [name, a] of [['position', p], ['normal', n], ['own', own]]) g.setAttribute(name, new THREE.BufferAttribute(a, 3)); this.#mesh(g, m, home).castShadow = cast; yield;
    }
    gone.forEach(o => { o.removeFromParent(); o.geometry.dispose(); });
  }
  // The shaders are made beside the page, then every buffer and picture goes to the graphics card a few at a time, not in the middle of the scroll
  async #compile() { const r = this.#r; r.setRenderTarget(this.#rt); const done = r.compileAsync(this.#scene, this.#cam); r.setRenderTarget(null); await done; }
  *#warm(pictures = []) {
    for (const t of pictures) if (t) { this.#r.initTexture(t); yield; }
    const cam = this.#cam, r = this.#r, t = this.#rt, fresh = []; this.#w.traverse(o => { if (o.isMesh && !this.#warmed.has(o)) { fresh.push(o); this.#warmed.add(o); } });
    while (fresh.length) {
      const some = [], all = []; let size = 0; while (fresh.length && some.length < 8 && size < 30000) { const o = fresh.pop(); some.push([o, o.frustumCulled]); size += o.geometry.attributes.position.count; }
      this.#stand(0.5); this.#w.traverse(o => { all.push([o, o.visible]); o.visible = true; }); for (const [o] of some) { o.layers.enable(1); o.frustumCulled = false; }
      cam.layers.set(1); t.viewport.set(0, 0, 1, 1); t.scissor.set(0, 0, 1, 1); r.setRenderTarget(t); r.render(this.#scene, cam); r.setRenderTarget(null); cam.layers.set(0); for (const [o, v] of all) o.visible = v; for (const [o, f] of some) { o.layers.disable(1); o.frustumCulled = f; } yield;
    }
  }

  // ---------------------------------------------------------------- how it looks
  #colours(l) { const c = v => new THREE.Color(v); return { dial: c(LOOKS.dial[l.dial][0]), print: c(LOOKS.dial[l.dial][1]), hands: c(LOOKS.hands[l.hands]), metal: c(LOOKS.metal[l.metal]), strap: c(LOOKS.strap[l.strap][0]), thread: c(LOOKS.strap[l.strap][1]) }; }
  #paint(c) {
    const m = this.#mat, g = this.#g; m.dial.color.copy(c.dial); m.sub.color.copy(c.dial).multiplyScalar(0.94); m.print.color.copy(c.print); m.hands.color.copy(c.hands); for (const k of ['marks', 'caseTop', 'caseSide', 'satin', 'inner']) m[k].color.copy(c.metal); m.leather.color.copy(c.strap); m.keeper.color.copy(c.strap).multiplyScalar(0.55); m.thread.color.copy(c.thread);
    this.#now = c; g.figures.visible = this.#look.marks === 'figures'; g.batons.visible = !g.figures.visible;
  }

  // ---------------------------------------------------------------- what stands where at P. No memory: the same P, the same picture
  #stand(P) {
    const g = this.#g, u = this.#u, p = P < 1 ? 7 : P, i = min(6, floor(P)), go = i === 4 ? smooth(0, 0.6, P - 4) : P - i, pose = this.#pose || this.#at;
    if (!this.#pose) { for (let k = 0; k < 8; k++) pose[k] = mix(POSES[i][k], POSES[i + 1][k], go); pose[2] = POSES[i][2] * pow(POSES[i + 1][2] / POSES[i][2], go) * exp(LIFT[i] * 4 * go * (1 - go)); if (i === 1) pose[7] *= smooth(1.6, 1.95, P); } // towards 5 it turns first, so the wheels under the dial can be seen before the dial covers them
    // a part flies in from `far` between a and b; with c and d it first waits at `near` and closes up later
    const bring = (n, a, b, far, near = [0, 0, 0], c = 0, d = 1) => { const o = g[n], h = o.userData.at, t = smooth(a, b, p), k = smooth(c, d, p); o.visible = t > 0; o.position.set(h[0] + mix(far[0], near[0] * (1 - k), t), h[1] + mix(far[1], near[1] * (1 - k), t), h[2] + mix(far[2], near[2] * (1 - k), t)); };
    // the drawing: the watch is wiped away downwards and leaves its lines, then the plate comes over the lines the same way
    const dims = smooth(0.55, 0.95, P) * (1 - smooth(1, 1.25, P)); g.drawing.visible = P > 0 && P < 2; this.#inkA.value = 1 - smooth(1.3, 1.8, P); this.#inkB.value = dims; g.dims.visible = dims > 0; g.dims.children.forEach(o => { if (o.material.map) o.material.opacity = dims; });
    if (P > 0 && P < 1) u.uWipe.value.set(mix(32, -32, smooth(0.12, 0.92, P)), 1); else if (P > 1 && P < 2) u.uWipe.value.set(mix(50, -50, clamp((P - 1.12) / 0.75)), -1); else u.uWipe.value.set(1e4, 1);
    this.#mat.crystal.clippingPlanes[0].constant = P < 1 ? u.uWipe.value.x : 1e4; // the glass goes with the same edge
    g.plate.visible = P !== 1; this.#m.visible = P !== 1 && P > 0 && P < 6.6; this.#later.visible = P > 0 && P < 6.6; // once the case is shut nobody sees the movement
    // the bridges: first held over the plate, taken off for the wheels, then screwed down
    for (const [n, h, s, a, b] of [['forkBridge', 1.6, 0, 3.5, 3.7], ['trainBridge', 1.6, 0.05, 3.05, 3.35], ['barrelBridge', 2.2, 0.1, 3.12, 3.45], ['cock', 2.2, 0.15, 3.72, 3.97]]) {
      const o = g[n]; if (p < 2.8) { const t = smooth(1.45 + s, 1.85 + s, p), k = smooth(2.17 - s, 2.45 - s, p); o.visible = t > 0 && k < 1; o.position.set(0, 46 * (1 - t + k), h + 4 * (1 - t)); }
      else { const t = smooth(a, b, p); o.visible = t > 0; o.position.set(0, 46 * (1 - clamp(t * 1.6)) ** 2, 9 * (1 - clamp(t * 2.2 - 1.2))); }
    }
    ['barrel', 'centre', 'third', 'fourth', 'escape'].forEach((n, k) => bring(n, 2.22 + k * 0.11, 2.52 + k * 0.11, [0, 44, 14]));
    bring('winding', 3.3, 3.6, [0, 46, 9]); bring('stem', 3.3, 3.6, [-34, 0, 0]); bring('fork', 3.3, 3.52, [0, -40, 9]); bring('balance', 3.55, 3.85, [0, -44, 10]); bring('spring', 3.55, 3.85, [0, -44, 10]);
    bring('settingWheel', 4.06, 4.28, [0, 50, 8]); bring('cannon', 4.08, 4.3, [0, 50, 8]); bring('minuteWheel', 4.14, 4.36, [0, 50, 8]); bring('hourWheel', 4.2, 4.42, [0, 50, 8]);
    bring('dial', 4.66, 4.86, [0, -60, 14]); bring('hour', 4.76, 4.93, [0, 50, 8]); bring('minute', 4.8, 4.96, [0, 50, 8]); bring('second', 4.84, 4.99, [0, -50, 8]);
    const y = smooth(5.05, 5.45, p), z = smooth(5.4, 5.75, p); g.case.visible = y > 0; g.case.position.set(0, -80 * (1 - y), -14 * (1 - z));
    bring('back', 5.6, 5.95, [0, -70, -30], [0, 0, -4], 6.1, 6.5); bring('top', 5.45, 5.9, [0, 70, 13], [0, 0, 2.6], 6.12, 6.55); bring('crown', 5.6, 5.95, [45, 0, 0], [2.4, 0, 0], 6.2, 6.6); g.tips.visible = p > 6.8; bring('strapA', 5.55, 5.95, [0, 70, 0], [0, 6, -2], 6.35, 6.85); bring('strapB', 5.6, 6, [0, -70, 0], [0, -6, -2], 6.35, 6.85);
    // the going train: the lever lets the escape wheel through, and that one number turns every wheel and every hand
    const b8 = escapement(this.#beat), q = angles((SHOWN + b8.step / BEATS) * TAU / 60 + this.#spin), under = motion(-q.centre); // the hands are on the wheels: seen from the dial everything turns the other way
    for (const k in q) g[k].rotation.z = q[k];
    g.balance.rotation.z = u.uCoil.value = SWING * sin(PI * this.#beat); g.fork.rotation.z = FORK.dir + b8.fork;
    g.cannon.rotation.z = g.settingWheel.rotation.z = g.minute.rotation.z = under.cannon; g.minuteWheel.rotation.z = under.minute; g.hourWheel.rotation.z = g.hour.rotation.z = under.hour; g.second.rotation.z = -q.fourth;
    this.#w.rotation.set(pose[1] + this.#pull[1], pose[0] + this.#pull[0] + (this.#pose ? 0 : this.#sway), pose[6]);
    const full = smooth(16, 26, pose[2]), lean = sin(pose[0] + this.#pull[0]) - sin(pose[0]); this.#w.position.set(pose[3], pose[4], pose[5]).applyEuler(this.#w.rotation).negate(); this.#w.position.x += (lean > 0 ? 37 : 8) * lean * smooth(5.55, 5.95, p) * full; // dragged side-on, the strap reaches far to one side: keep all of it in the picture
    return pose;
  }
  #shoot([w, h], [x, y, s] = this.#place, q = 1) {
    const pose = this.#stand(this.#p), c = this.#cam, half = pose[2] / s * (h / min(w, h)), z = half / Math.tan(c.fov * PI / 360); c.aspect = w / h; c.position.z = z; c.near = max(4, z - 130); c.far = z + 160; c.updateProjectionMatrix();
    c.projectionMatrix.elements[8] = -x; c.projectionMatrix.elements[9] = -y; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    // the light looks only at what the camera sees, so a small shadow map is sharp enough at any distance
    const e = min(34, half * max(1, c.aspect) * 1.25 + 3), l = this.#sun.shadow, k = l.camera; if (abs(k.right - e) > 1e-4) { k.right = k.top = e; k.left = k.bottom = -e; k.updateProjectionMatrix(); l.normalBias = e * 0.0022; }
    this.#draw(q, z, pose[7], half, x, y);
  }
  // in the close-ups the page shows only what is inside the ring: leave the rest out
  #cut(w, h) {
    const b = this.#box, t = this.#rt, r = this.#r; if (!b) { t.scissor.set(0, 0, w, h); r.setScissorTest(false); return; }
    const [W, H] = this.#size, edge = h * 0.0125 + 3, x = max(0, floor(b[0] / W * w - edge)), y = max(0, floor(b[1] / H * h - edge)); t.scissor.set(x, y, w - 2 * x, h - 2 * y); r.setScissor(b[0] - 2, b[1] - 2, W - 2 * b[0] + 4, H - 2 * b[1] + 4); r.setScissorTest(true);
  }
  // q: draw on a part of the buffer only and stretch it. A new buffer in the middle of a scroll would cost a hitch, this costs nothing
  #draw(q, z, blur, high, x, y) {
    const r = this.#r, t = this.#rt, u = this.#lens.material.uniforms, W = t.width, H = t.height, w = max(1, floor(W * q)), h = max(1, floor(H * q)), c = this.#cam; t.viewport.set(0, 0, w, h); this.#cut(w, h); r.setRenderTarget(t); r.render(this.#scene, c); r.setRenderTarget(null);
    u.uK.value.set(c.near, c.far, z, blur * h * 0.075); u.uMost.value = h * 0.0125; u.uPart.value.set(w / W, h / H); u.uPx.value.set(1 / W, 1 / H);
    const g = this.#half, k = t.scissor, tan = Math.tan(c.fov * PI / 360); u.uTan.value.set(tan * c.aspect, tan, x, y); u.uReach.value = high * 0.17; g.viewport.set(0, 0, w / 2, h / 2); g.scissor.set(k.x / 2, k.y / 2, k.z / 2, k.w / 2); r.setRenderTarget(g); r.render(this.#corners, c); r.setRenderTarget(null); r.render(this.#lens, c);
  }
  #scale(w, h, k = min(devicePixelRatio || 1, this.#cap, Math.sqrt(REST / (w * h)))) { this.#r.setPixelRatio(k); this.#r.setSize(w, h, false); this.#rt.setSize(max(1, floor(w * k)), max(1, floor(h * k))); this.#half.setSize(max(1, this.#rt.width >> 1), max(1, this.#rt.height >> 1)); }
  #fit() { const c = this.#canvas; this.#size = [c.clientWidth || 1, c.clientHeight || 1]; this.#scale(...this.#size); }
  #ask() { if (!this.#raf && !this.#dead && this.#size) this.#raf = requestAnimationFrame(t => this.#frame(t)); }
  #frame(t) {
    this.#raf = 0; clearTimeout(this.#timer); if (!this.#seen || document.hidden) { this.#last = 0; return; }
    const dt = this.#last ? min(0.25, (t - this.#last) / 1000) : 0, calm = this.#calm.matches, p = this.#p; this.#last = t; let more = false;
    if (calm) { this.#sway = 0; if (!this.#held) this.#pull = [0, 0]; }
    else {
      const run = smooth(2.8, 2.98, p) * (1 - smooth(3.1, 3.34, p)); if (p < 1 || p > 3.95) this.#beat += dt * BEATS; if (run) { this.#spin += dt * run * 0.62; more = true; }
      if (p > 3.95 && p < 4.95) more = true;   // the balance is in sight
      this.#swing += ((this.#turning && !this.#held ? 1 : 0) - this.#swing) * (1 - exp(-dt * 2)); if (this.#swing > 0.002) { this.#phase += dt * 0.55 * this.#swing; more = true; } this.#sway = sin(this.#phase) * 0.17 * this.#swing; if (this.#turning) more = true;
      if (!this.#held) { const a = this.#pull; for (let i = 0; i < 2; i++) { a[i] = abs(a[i]) < 1e-3 ? 0 : a[i] * exp(-dt * 3.2); if (a[i]) more = true; } }
    }
    if (this.#from) { const k = calm ? 1 : clamp((t - this.#t0) / 450), to = this.#colours(this.#look), c = {}; for (const n in to) c[n] = this.#from[n].clone().lerp(to[n], smooth(0, 1, k)); this.#paint(c); if (k < 1) more = true; else this.#from = null; }
    if (this.#poseTo) { const { from, to, t0, ms } = this.#poseTo, k = calm || !ms ? 1 : clamp((t - t0) / ms); this.#pose = from.map((v, i) => mix(v, to[i], smooth(0, 1, k))); if (k < 1) more = true; else this.#poseTo = null; }
    // while the page scrolls the picture may be a little coarser, and more so when it comes too slowly. When the scroll rests, it goes up in full again
    if (dt && dt < 0.2 && this.#flow) this.#slow = this.#slow * 0.8 + dt * 0.2; if (this.#slow > 0.0195 && this.#low > 0.6) { this.#low -= 0.1; this.#slow = 0.0167; }
    let q = this.#low; if (this.#moved) { if (t - this.#moved > 220) { q = this.#low = 1; this.#slow = this.#moved = 0; } else { q = min(q, Math.sqrt(MOVING / (this.#rt.width * this.#rt.height))); more = true; } }
    this.#shoot(this.#size, this.#place, q);
    this.#flow = more; // a pause between two beats is not a slow frame
    if (more) this.#ask(); else if (!calm && (p < 1 || p > 4.7)) this.#timer = setTimeout(() => this.#ask(), p < 1 || p >= 6.6 ? untilRest(this.#beat) * 1000 / BEATS + 1 : 1000 / BEATS / 3); else this.#last = 0; // only the seconds hand moves: one picture a beat, when it has stepped, and three while the balance may still be seen from the side
  }
  #events() {
    const c = this.#canvas, on = (t, n, f) => { t.addEventListener(n, f); this.#off.push(() => t.removeEventListener(n, f)); };
    const ro = new ResizeObserver(() => { this.#fit(); this.#shoot(this.#size); this.#ask(); }), io = new IntersectionObserver(l => { this.#seen = l.at(-1).isIntersecting; this.#last = 0; if (this.#seen) this.#ask(); }); ro.observe(c); io.observe(c); this.#off.push(() => { ro.disconnect(); io.disconnect(); });
    on(document, 'visibilitychange', () => { this.#last = 0; this.#ask(); }); on(this.#calm, 'change', () => this.#ask());
    on(c, 'pointerdown', e => { if (!this.#drag || e.button) return; this.#held = [e.clientX, e.clientY, ...this.#pull]; c.setPointerCapture(e.pointerId); });
    on(c, 'pointermove', e => { const h = this.#held; if (!h) return; this.#pull = [clamp(h[2] + (e.clientX - h[0]) * 0.006, -1.1, 1.1), e.pointerType === 'mouse' ? clamp(h[3] + (e.clientY - h[1]) * 0.005, -0.5, 0.7) : 0]; this.#ask(); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) on(c, n, () => { this.#held = null; this.#ask(); });
  }

  // ---------------------------------------------------------------- for the pages
  set(part) {
    const next = { ...this.#look, ...part }; for (const k in next) if (!LOOKS[k] || !(next[k] in LOOKS[k])) throw new RangeError('This watch cannot be made: ' + JSON.stringify(part));
    this.#look = next; if (this.#now) { this.#from = this.#now; this.#t0 = performance.now(); this.#ask(); }
  }
  making(p) { p = this.#want = clamp(p, 0, 7); if (!this.whole) return; /* the movement is still being made */ if (this.#calm.matches) p = Math.round(p); if (p !== this.#p) { this.#p = p; this.#moved = performance.now(); this.#ask(); } }
  view(name, ms = 600) { const to = Array.isArray(name) ? pad(name) : NAMED[name]; if (to) this.#poseTo = { from: this.#pose || POSES[0], to, t0: performance.now(), ms }; else this.#pose = this.#poseTo = null; this.#ask(); }
  turn(on) { this.#turning = !!on; this.#ask(); }
  drag(on) { this.#drag = !!on; this.#canvas.style.cursor = on ? 'grab' : ''; if (!on) this.#held = null; }
  loupe(x, y) { this.#box = x || y ? [x, y] : null; } // how many pixels of the canvas the page hides, left and right, top and bottom. Say it before `making`
  place(...at) { if (at.some((v, i) => v !== this.#place[i])) { this.#place = at; this.#ask(); } }
  // A picture with a transparent ground. Drawn on the live canvas and put back before the browser paints, so nobody sees it
  async still(width, height, { look, p = this.#p, pose = this.#pose, place = [0, 0, 0.96], type = 'image/png', quality } = {}) {
    await this.full; const box = this.#box; this.#box = null; const keep = [this.#look, this.#p, this.#pose, this.#pull, this.#sway, this.#beat, this.#spin, this.#now];
    this.#look = { ...this.#look, ...look }; this.#p = p; this.#pose = pose && pad(pose); this.#pull = [0, 0]; this.#sway = 0; this.#beat = 0.5; this.#spin = 0; this.#paint(this.#colours(this.#look)); this.#scale(width, height, 1); this.#shoot([width, height], place);
    const c = document.createElement('canvas'); c.width = width; c.height = height; c.getContext('2d').drawImage(this.#canvas, 0, 0);
    [this.#look, this.#p, this.#pose, this.#pull, this.#sway, this.#beat, this.#spin] = keep; this.#box = box; this.#paint(keep[7]); this.#fit(); this.#shoot(this.#size);
    return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('No picture'))), type, quality));
  }
  dispose() {
    this.#dead = true; cancelAnimationFrame(this.#raf); clearTimeout(this.#timer); this.#off.forEach(f => f());
    this.#scene.traverse(o => { o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) { m.map?.dispose(); m.dispose(); } }); this.#scene.environment?.dispose(); this.#rt.depthTexture.dispose(); this.#rt.dispose(); this.#half.dispose(); for (const o of [this.#lens, this.#corners]) { o.geometry.dispose(); o.material.dispose(); } this.#r.dispose();
  }
}
