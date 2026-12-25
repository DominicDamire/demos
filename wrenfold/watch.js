// One hand-wound watch, made in front of you. The API is in README.md. Units are millimetres.
// The dial faces +z. The movement is built from behind, so it lives in a group turned round, and there +z points at the bridges.
import * as THREE from './vendor/three.module.min.js';
import { WATCH, WATCHES, FIRST } from './data.mjs';
import { Walk, STAND, LIFTED, halfHigh, upright } from './rooms.js';
import { ROUND, CUSHION, OCTAGON, LANTERN, CASES, FALL, HANGS, STANDS, SIZE, SWAY, rise, HAZE, ray } from './cases.js';
import { TAU, clamp, mix, smooth, disc, bar, join, cut, both, outline, ring, slab, turned, blade, mirror, teeth, windows, escape, TRAIN, MESH, angles, WINDING, MOTION, motion, CLUB, SWING, FORK, PIN, PINR, JEWELS, PHASE, escapement, untilRest, lug, BAR, flankAt, caster, shrink, off, flat, skin, hood } from './shapes.js';

const { sin, cos, PI, abs, exp, floor, sign, pow, hypot, max, min } = Math;
const STEEL = 0xc8c9c9, SILVER = 0xb3b1ab, BRASS = 0xdcb060, GOLD = 0xe6b566, BLUE = 0x14307f, RUBY = 0xb3062f, INK = 0xe6d3a6;
export const LOOKS = {
  dial: { silver: [0xcfd0ce, 0x141d38], midnight: [0x122457, 0xeef1f4], green: [0x0d3f2f, 0xeff1ea], cream: [0xf6eedc, 0x2b2016] }, // the dial, and what is printed on it
  hands: { blue: BLUE, steel: 0xe4e8ea }, metal: { steel: STEEL, gold: GOLD }, marks: { figures: 1, glow: 1, batons: 1, deco: 1 },
  shape: { leaf: 1, baton: 1, dauphine: 1, moon: 1 }, case: CASES, // the hands; the case, and with it the bezel, the back and the crown
  strap: { chestnut: [0x74401f, 0xe9d3ad], black: [0x17181b, 0x6d7076], slate: [0x3a4650, 0xb9c4ca], brown: [0x3a2115, 0xc9a77c], bracelet: [STEEL, STEEL] }, // leather, thread
};
// how the camera stands at every step: turn, tilt, how many millimetres around the middle have to fit; then the point it looks at (in the watch, seen from the dial), its roll, and how shallow the focus is.
// The camera keeps its distance: a part is always seen with what stands around it
const at = (x, y, z) => [-x, y, -3 - z]; // a place in the movement, seen from the bridges
const END = 20; // on the way back to its room the camera is about this near. How much it sees there says halfHigh in rooms.js
const POSES = [
  [0.5, 0.98, 23.5, 1.5, 22.5, -8, -0.62, 0.4],
  [0, 0, 30, 0, 0, 0, 0, 0],
  [PI + 0.08, -0.48, 22, ...at(-0.3, -0.5, 2), 0.2, 0.25],
  [PI + 0.32, -0.72, 20, ...at(-0.3, 0.1, 1), -0.16, 0.28],
  [PI + 0.3, -0.24, 19.5, ...at(1.6, -1.1, 1), -0.6, 0.16],
  [TAU + 0.3, -0.5, 20.5, 0, -0.6, 0.2, 0.06, 0.4],
  [TAU - 0.5, 0.16, 31, 2.5, 0, -4, 0, 0.2],
  [TAU, 0, END, 0, 0, 0, 0, HAZE]]; // the last: how the watch hangs in its room. #stand fills it in, every model has its own
const LIFT = [0.2, 0, 0.1, 0.2, 0.7, 0.3, 0.1]; // how far the camera draws back on its way to the next step, so it glides round the watch and not through it
const pad = a => [...a, 0, 0, 0, 0, 0].slice(0, 8);
// The light on the watch in each room: where the lamp stands, its colour and strength; then what the metal mirrors: the tint of the photographed studio, the light from everywhere, and panels of light [width, height, place, colour]
const AIR = [
  { sun: [[-52, 60, 61], 0xffe6c4, 1.35], room: [0.72, 0.7, 0.66], fill: [0.34, 0.36, 0.4], lamps: [[15, 9, [-9, 11, 9], [1.7, 1.5, 1.25]], [40, 8, [0, -12, 6], [0.42, 0.38, 0.32]]] },
  { sun: [[-41, 45, 60], 0xbcd6ff, 0.9], room: [0.34, 0.44, 0.64], fill: [0.075, 0.1, 0.155], lamps: [[4, 13, [-12, 8, 9], [2.1, 3.1, 4.6]], [3, 10, [13, 3, 7], [0.7, 1.15, 2]], [16, 3, [3, 13, 6], [1.2, 1.7, 2.5]]] },
  { sun: [[34, 74, 44], 0xf6fff0, 1.05], room: [0.5, 0.54, 0.5], fill: [0.13, 0.155, 0.14], lamps: [[8, 8, [6, 13, 7], [3, 3.1, 2.8]], [13, 5, [-12, 4, 8], [1.1, 1.3, 1.15]], [40, 9, [0, -12, 4], [0.05, 0.14, 0.09]]] },
  { sun: [[-30, 30, 60], 0xffe2bd, 0.8], room: [0.58, 0.49, 0.38], fill: [0.13, 0.1, 0.075], lamps: [[8, 8, [-11, 5, 8], [3.2, 2.5, 1.7]], [6, 6, [12, 6, 6], [2.7, 2.1, 1.4]], [9, 5, [2, 13, 7], [2.5, 2.1, 1.6]], [40, 7, [0, -12, 5], [0.12, 0.05, 0.03]]] }];
const STUDIO = { sun: [[-22, 46, 62], 0xffffff, 0.45], room: [0.74, 0.77, 0.82], fill: [0.085, 0.09, 0.1], lamps: [[15, 8, [-3, 12, 9], [1.9, 1.9, 1.9]], [22, 6, [0, -9, 8], [0.12, 0.12, 0.12]]] }; // and on the bench
const REST = 9e6, SMALL = 2.5e6, MOVING = 2.6e6; // how many pixels a picture may have, standing still and while the page scrolls: 1920 x 1080 on a Retina screen is 8.3 million, so the picture there is never stretched. SMALL: the limit on phones
const BEATS = WATCH.beats / 3600, SHOWN = (10 * 60 + 8) * 60 + 36, OUT = 1; // beats a second; the time on the dial when the page opens

// ---------------------------------------------------------------- finishes, written into the standard metal
const TOOLS = `
varying vec3 vP; varying vec3 vN0; varying float vWy; varying vec2 vStrap; uniform vec2 uWipe; uniform float uShade; uniform float uPat; uniform vec2 uMid; uniform mat3 normalMatrix;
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
  turned: `{ vec2 d=vP.xy-uMid; float r=length(d); diffuseColor.rgb*=1.+.28*brush(normalize(abs(vN0.z)>.5?vec3(-d.y,d.x,1e-4):vec3(-vN0.y,vN0.x,1e-4)),abs(vN0.z)>.5?r*22.:vP.z*22.,.45,normal,roughnessFactor); }`,
  perlage: `if(vN0.z>.9){ vec2 q=vP.xy/.8, best=vec2(0.); float top=-1.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 c=floor(q)+vec2(i,j); vec2 m=c+.5+vec2(mod(c.y,2.)*.5-.25,0.); vec2 d=q-m;
    float o=c.x+c.y*40.+4000.; if(length(d)<.74&&o>top){ top=o; best=d; } } float r=length(best); brush(vec3(normalize(vec2(-best.y,best.x)+1e-4),0.),r*14.,.13,normal,roughnessFactor); diffuseColor.rgb*=.74+.26*smoothstep(.76,.6,r); }`,
  frosted: `{ float w=clamp(1.-fwidth(vP.x)*7.,0.,1.); vec2 g=vec2(n2(vP.xy*9.)-.5,n2(vP.yx*9.+7.)-.5); normal=normalize(normal+normalMatrix*vec3(g*.09*w,0.)); }`,
  // the four dials: rays from the middle; fine grain that falls into the dark; rings on water; and rays turned on a rose engine
  dial: `if(abs(vN0.z)>.9){ vec2 d=vP.xy; float r=length(d), a=atan(d.y,d.x);
    if(uPat<.5) brush(vec3(normalize(d+1e-4),0.),a*150.,.5,normal,roughnessFactor);
    else if(uPat<1.5){ float w=clamp(1.-fwidth(d.x)*9.,0.,1.); normal=normalize(normal+normalMatrix*vec3(n2(d*13.)-.5,n2(d.yx*13.+7.)-.5,0.)*(.05+.2*w)); roughnessFactor=.42; diffuseColor.rgb*=mix(1.5,.22,smoothstep(4.,15.8,r)); }
    else if(uPat<2.5){ vec2 q=d-vec2(4.6,8.2); float s=length(q), w=clamp(1.-fwidth(s)*1.1,0.,1.); normal=normalize(normal+normalMatrix*vec3(q/(s+.01),0.)*(sin(s*5.2)*.17*w*smoothstep(.0,1.,s))); roughnessFactor=.27; diffuseColor.rgb*=(.86+.3*w*(.5+.5*cos(s*5.2)))*mix(1.25,.62,smoothstep(3.,16.,r)); }
    else { float k=abs(fract(a*6.6845+.5*step(.5,fract(r*.36)))-.5)*2.-.5, w=clamp(1.-fwidth(a)*20.,0.,1.); vec2 t=vec2(-d.y,d.x)/(r+.01); normal=normalize(normal+normalMatrix*vec3(t,0.)*(sign(sin(a*42.+3.1416*floor(r*.62)))*.10*w*smoothstep(3.6,4.4,r))); roughnessFactor=.36; metalnessFactor=.42; diffuseColor.rgb*=1.-.13*w*smoothstep(.93,1.,abs(sin(1.5708+3.1416*fract(r*.62))))*step(3.6,r); } }`,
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
function studio(renderer, photo, { room, fill, lamps }) {
  const s = new THREE.Scene(), put = ([w, h, at, v]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...v), side: THREE.DoubleSide })); m.position.set(...at); m.lookAt(0, 0, 0); s.add(m); };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(30, 64, 32).scale(-1, 1, 1), new THREE.MeshBasicMaterial({ map: photo, color: new THREE.Color(...room) })); if (photo) ball.material.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <map_fragment>', `vec2 q=vMapUv*vec2(1024.,512.)-.5; ivec2 i=ivec2(floor(q)); q=fract(q); vec3 light=vec3(0.);
    for(int k=0;k<4;k++){ ivec2 o=ivec2(k&1,k>>1); vec2 w=mix(1.-q,q,vec2(o)); light+=w.x*w.y*(exp2(texelFetch(map,clamp(i+o,ivec2(0),ivec2(1023,511)),0).rgb*15.0335)-1.)/64.; } diffuseColor.rgb*=light;`); }; ball.rotation.y = 1.05; s.add(ball);
  s.add(new THREE.Mesh(new THREE.SphereGeometry(29, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(...fill), side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))); // no corner of the room is quite black
  lamps.forEach(put); const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.01).texture; p.dispose(); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); return t;
}
const picture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const file = f => new URL('./assets/' + f, import.meta.url).href;
const frame = () => new Promise(requestAnimationFrame), pause = () => new Promise(go => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); go(); }; c.port2.postMessage(0); }); // lets the browser paint and scroll. A timer would add 4 ms each time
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

const V = new THREE.Vector3(), M4 = new THREE.Matrix4(), RAKE = new THREE.Vector3(-58, 6, 20); // for the strap the light comes in low, from the side
export class Watch {
  #canvas; #r; #scene = new THREE.Scene(); #cam = new THREE.PerspectiveCamera(20, 1, 10, 900); #w = new THREE.Group(); #m = new THREE.Group(); #g = {}; #mat = {}; #lines = []; #letter; #inkA = { value: 0 }; #inkB = { value: 0 }; #now;
  #u = { uWipe: { value: new THREE.Vector2(1e4, 1) }, uShade: { value: 0.4 }, uCoil: { value: 0 }, uPat: { value: 0 } };
  #p = 0; #v = 0; #d = 0; #to = [0, 0]; #model = 0; #late = false; #behind = false; #jump = 0; #walk; #air = []; #photo; #varied = false; #time = 0; #look = { ...FIRST.look }; #place = [0, 0, 1]; #pose = null; #drag = false; #pull = [0, 0]; #held = null;
  #beat = 0.5; #spin = 0; #clock = SHOWN; #stale = false; #lean = [0, 0]; #away = new THREE.Vector3(); #aim = [0, 0]; #level = null; #last = 0; #raf = 0; #timer = 0; #size = null; #rt; #lens; #half; #corners; #sun; #cap = 1; #most = REST; #still = false; #low = 1; #slow = 0; #flow = false; #moved = 0; #at = pad([0, 0, 28.5]); #seen = true; #dead = false; #box = null; #later = new THREE.Group(); #warmed = new Set(); whole = false; #off = []; #calm = matchMedia('(prefers-reduced-motion: reduce)');

  // v: the room to begin in, 0 to 3
  constructor(canvas, { quality = 'auto', v = 0 } = {}) {
    this.#canvas = canvas; this.#v = this.#to[0] = Math.round(v); this.#model = this.#v; this.#look = { ...WATCHES[this.#v].look };
    const r = this.#r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' }), phone = matchMedia('(pointer: coarse)').matches || min(innerWidth, innerHeight) < 500;
    this.#cap = quality === 'low' ? 1 : 2; this.#most = phone ? SMALL : REST; r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = r.localClippingEnabled = true;
    // the scene is drawn here first, smoothed and with its depth, and the lens puts it on the page. isXRRenderTarget: three writes finished colours, as it does on the canvas
    const t = this.#rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, colorSpace: THREE.SRGBColorSpace, depthTexture: new THREE.DepthTexture(4, 4) }); t.isXRRenderTarget = t.scissorTest = true; t.texture.internalFormat = 'RGBA8';
    const half = this.#half = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); half.scissorTest = true;
    const uniforms = { tC: { value: t.texture }, tD: { value: t.depthTexture }, tA: { value: half.texture }, uK: { value: new THREE.Vector4() }, uPart: { value: new THREE.Vector2(1, 1) }, uPx: { value: new THREE.Vector2() }, uMost: { value: 1 }, uTan: { value: new THREE.Vector4() }, uReach: { value: 1 } };
    const over = (TAPS, fragmentShader) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ defines: { TAPS }, uniforms, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false })); o.frustumCulled = false; return o; };
    this.#corners = over(phone ? 8 : 14, CORNERS); this.#lens = over(phone ? 16 : 26, LENS);
    this.#walk = new Walk(r, { slices: g => this.#slices(g, this.whole ? frame : pause), told: () => this.#ask(), heat: async o => { await this.#compile(o); await this.#slices(this.#warm([], o)); } }); this.#scene.add(this.#walk.root); this.#walk.size(canvas.clientWidth || 1, canvas.clientHeight || 1);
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
  async #slices(work, wait = pause) { let t = performance.now(); for (const _ of work) if (performance.now() - t > 7) { await wait(); if (this.#dead) throw new Error('Taken apart'); t = performance.now(); } }
  #calf(small) { const load = (f, colour) => new THREE.TextureLoader().loadAsync(file(`leather_${f}${small}.webp`)).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t; }).catch(() => null); return Promise.all([load('tone', true), load('normal'), load('rough')]); }
  // First what the opening picture shows: case, dial, hands and strap. A missing file costs some beauty, not the page
  async #build() {
    const photo = new THREE.TextureLoader().loadAsync(file('studio.webp')).then(t => { t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; }).catch(() => null), calf = this.#calf('_first');
    await document.fonts.load('500 40px "Ysabeau"', 'Wrenfold 0123456789').catch(() => null);
    const s = this.#scene, W = this.#w; s.add(W); W.add(this.#m, this.#later); this.#m.rotation.y = PI; this.#m.position.z = -3; // the top of the mainplate lies 3 behind the dial, which leaves 1 under the dial for the motion work
    const l = new THREE.DirectionalLight(0xffffff, 0.45); l.castShadow = true; l.layers.enable(1); l.shadow.mapSize.set(1024, 1024); l.shadow.radius = 2.4; l.shadow.bias = -0.0012; this.#sun = l;
    Object.assign(l.shadow.camera, { near: 10, far: 190 }); s.add(l); this.#materials();
    for (const n of LATER) { const o = this.#g[n] = new THREE.Group(); o.userData.at = [0, 0, 0]; } // empty places, until the parts are made
    await this.#slices(this.#front()); await this.#slices(this.#casing()); await this.#slices(this.#weld([W]));
    const [map, normalMap, roughnessMap] = await calf; Object.assign(this.#mat.leather, { map, normalMap, roughnessMap }); this.#photo = await photo; this.#lit(this.#v); await pause(); if (this.#v) await this.#slices(this.#variants()); await this.#walk.first(this.#v);
    this.#paint(this.#colours(this.#look)); await this.#compile(); await this.#slices(this.#warm()); this.#fit(); this.#shoot(this.#size); this.#events();
  }
  // Then, while the visitor reads the first words, the movement, the motion work, the drawing and the fine leather
  async #rest() {
    await pause(); if (!this.#varied) { await this.#slices(this.#variants()); await this.#compile(); await this.#slices(this.#warm()); } this.#ask(); await this.#walk.tend(this.#to[0]); this.#lit(4); await pause(); await this.#slices(this.#movement()); await this.#slices(this.#motion()); await this.#slices(this.#weld([this.#m, this.#later])); await this.#slices(this.#drawing());
    const calf = await this.#calf(''), leather = this.#mat.leather; await this.#compile(); await this.#slices(this.#warm(calf));
    ['map', 'normalMap', 'roughnessMap'].forEach((n, i) => { if (calf[i] && leather[n]) { leather[n].dispose(); leather[n] = calf[i]; } });
    this.whole = true; this.#ask(); await this.#slices(this.#walk.letters(), frame); for (const n of WATCHES.keys()) { await frame(); if (this.#dead) return; this.#lit(n); } this.#ask(); await this.#walk.ahead(); // the names and the reflections of the rooms still to come
  }

  #materials() {
    const k = (...a) => this.#metal(...a), soft = { metalness: 0 };
    this.#mat = {
      floor: k(SILVER, 0.3, 'perlage'), plate: k(SILVER, 0.44, 'frosted'), bridge: k(SILVER, 0.2, 'stripes'), edge: k(0xe2dfd8, 0.1), brass: k(BRASS, 0.22, 'turned'), brassEdge: k(0xefcb80, 0.14),
      steel: k(STEEL, 0.12), grain: k(STEEL, 0.24, 'grain'), ratchet: k(STEEL, 0.2, 'sunray'), blue: k(BLUE, 0.2, 'turned'), coil: k(0x2a55c8, 0.25, 'polished', { coil: true, side: THREE.DoubleSide }), gold: k(GOLD, 0.12),
      ruby: k(RUBY, 0.05, 'ruby', { more: { metalness: 0, emissive: 0x200006 } }), dark: k(0x0a0d16, 0.6, 'polished', { more: { metalness: 0.2 } }),
      dial: k(0xffffff, 0.34, 'dial', { more: { metalness: 0.9 } }), sub: k(0xffffff, 0.3, 'turned', { mid: TRAIN.fourth.at, more: { metalness: 0.9 } }), hands: k(BLUE, 0.13), print: k(0xffffff, 0.8, 'polished', { more: { metalness: 0 } }), marks: k(STEEL, 0.1),
      ray: k(STEEL, 0.22, 'sunray'), insert: k(0x070c1a, 0.2, 'polished', { more: { metalness: 0.3 } }), lume: k(0xd5e8dc, 0.55, 'polished', { more: { metalness: 0, emissive: 0x1c3a34 } }), sapphire: k(0x17349e, 0.05, 'polished', { more: { metalness: 0.25 } }),
      caseTop: k(STEEL, 0.05), caseSide: k(STEEL, 0.24, 'turned'), satin: k(STEEL, 0.26, 'satin'), inner: k(STEEL, 0.3, 'turned'), leather: k(0xffffff, 0.95, 'leather', { side: THREE.DoubleSide, more: { ...soft, normalScale: new THREE.Vector2(0.8, 0.8) } }), links: k(STEEL, 0.25, 'satin'), linkEdge: k(STEEL, 0.07), keeper: k(0xffffff, 0.62, 'polished', { more: soft }), thread: k(0xffffff, 0.7, 'polished', { more: soft }),
      // sapphire adds its reflections and nothing else. It is coated against glare, as on a real watch, so they stay faint
      crystal: new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.02, metalness: 0, ior: 1.77, specularIntensity: 0.24, specularColor: 0xdfe7ff, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, clippingPlanes: [new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e4)] }),
    };
    // rim: how far a point lies from the edge of the glass. At the rim the light goes through the wall of the crystal and bends: seen from above there is a pale band, and a dark line where the bevel starts
    this.#mat.crystal.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float rim; varying float vRim;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRim=rim;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRim;').replace('#include <opaque_fragment>', `{ float line=exp(-pow((vRim-.34)/.06,2.)), band=(1.-smoothstep(1.05,1.3,vRim))*.16+(1.-smoothstep(.2,.4,vRim))*.26, a=max(band,line*.5);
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
  // print is lacquer that stands a hair above the dial, cut from the outlines of the letters, so it stays sharp however close you look
  *#text(home, s, size, X, Y, z = 0) { const cast = this.#letter, wide = [...s].map(c => cast.wide(c) * size), print = this.#mat.print; let x = X - wide.reduce((a, b) => a + b, 0) / 2; for (const [i, c] of [...s].entries()) { this.#mesh(cast(c, size), [print, print], home, [x + wide[i] / 2, Y, z]); x += wide[i]; yield; } }
  // a flat bar w wide and l long, its middle at x, y, turned by a. It can carry another one, narrower, that glows
  #dash(home, w, l, [x, y, z = 0], a = 0, mat = this.#mat.print, high = 0.03, b = 0.01) { const o = this.#mesh(slab([[[-w / 2, -l / 2], [w / 2, -l / 2], [w / 2, l / 2], [-w / 2, l / 2]]], 0, high, b), [mat, mat], home, [x, y, z]); o.rotation.z = -a; o.castShadow = high > 0.1; return o; }
  #ticks(home, r, long, short, wide, thin, [X, Y] = [0, 0], z = 0) { for (let i = 0; i < 60; i++) { const h = i % 5 === 0, l = h ? long : short, a = i / 60 * TAU; this.#dash(home, h ? wide : thin, l, [X + sin(a) * (r - l / 2), Y + cos(a) * (r - l / 2), z], a); } }
  #ring(home, r0, r1, z = 0) { this.#mesh(slab([ring(r1, 220), Object.assign(ring(r0, 220), { hole: true })], z, z + 0.03, 0.008), [this.#mat.print, this.#mat.print], home).castShadow = false; }
  *#front() {
    const W = this.#w, m = this.#mat, S = TRAIN.fourth.at, dial = this.#group('dial', W), track = this.#group('track-round', dial), figures = this.#group('marks-figures', dial), hole = ring(4.25, 120, ...S); hole.hole = true;
    this.#mesh(slab([ring(16.3, 220), hole], -0.36, 0, 0.09), [m.dial, m.dial], this.#group('plate-round', dial)); this.#mesh(slab([ring(4.4, 96, ...S)], -0.38, -0.24, 0.02), [m.sub, m.sub], dial);
    yield; this.#letter = caster('500 180px Ysabeau, sans-serif'); this.#ticks(track, 15.6, 1.1, 0.75, 0.26, 0.11); this.#ring(track, 15.57, 15.64); yield* this.#text(dial, 'Wrenfold', 2.05, 0, 6.35); yield* this.#text(dial, 'London', 1, 0, 4.65);
    for (let h = 1; h <= 12; h++) if (h !== 6) yield* this.#text(figures, String(h), 3.5, 12.35 * sin(h / 12 * TAU), 12.35 * cos(h / 12 * TAU) - 0.12);
    this.#ticks(dial, 4, 0.62, 0.34, 0.09, 0.09, S, -0.24); for (const [i, c] of ['60', '15', '30', '45'].entries()) yield* this.#text(dial, c, 1.15, S[0] + 2.72 * sin(i * PI / 2), S[1] + 2.72 * cos(i * PI / 2) - 0.05, -0.24);
    const hand = (name, z, at, prof, h, hub, top) => { const o = this.#group(name, W, [...at, 0]); this.#mesh(blade(prof, z, h), m.hands, name === 'second' ? o : this.#group(name + '-leaf', o)); this.#mesh(turned([[0, z - 0.02], [hub, z - 0.02], [hub, z + top - 0.08], [hub - 0.08, z + top], [0, z + top]], 40), m.hands, o); };
    yield; hand('hour', 0.42, [0, 0], [[-2.2, 0.28], [0, 0.42], [2, 0.36], [5.2, 0.86], [9.1, 0.03]], 0.2, 0.95, 0.24);
    hand('minute', 0.76, [0, 0], [[-2.8, 0.24], [0, 0.36], [3.4, 0.3], [8, 0.68], [14.3, 0.03]], 0.17, 0.78, 0.3);
    hand('second', -0.08, S, [[-1.3, 0.16], [0, 0.12], [3.7, 0.035]], 0.05, 0.36, 0.2);
  }

  // ---------------------------------------------------------------- case, crystal, crown, strap
  // the crystal. rims: how far each ring of it lies from its edge
  #glass(g, rims, home) { const n = rims.length - 1, K = g.attributes.position.count / 6 / n, a = new Float32Array(n * K * 6); for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) a.set([rims[i], rims[i], rims[i + 1], rims[i], rims[i + 1], rims[i + 1]], (i * K + k) * 6); g.setAttribute('rim', new THREE.BufferAttribute(a, 1)); const o = this.#mesh(g, this.#mat.crystal, home); o.castShadow = o.receiveShadow = false; o.renderOrder = 5; }
  // the crown's tube stands in the flank, with its seal. x: where the flank of a round case would be, moved by
  #tube(home, x) { const m = this.#mat, mid = this.#g.crown.userData.at[2]; for (const [prof, mat] of [[[[1.3, 18], [1.3, 19.28], [1.18, 19.4], [1.0, 19.4]], m.caseTop], [[[0.98, 18.6], [0.98, 19.62], [0.9, 19.7], [0.7, 19.7]], m.caseTop], [[[1.06, 19.5], [1.06, 19.6]], m.dark]]) this.#mesh(turned(prof, 48), mat, home, [x, 0, mid]).rotation.y = PI / 2; }
  // a crown, its parts standing along x: [geometry, metal, where]
  #knob(name, x, parts) { const o = this.#group('crown-' + name, this.#g.crown); for (const [g, mat, at] of [...parts, [turned([[0.7, -4.2], [0.7, 0.1]], 24), this.#mat.steel, 0]]) this.#mesh(g, mat, o, [19.7 + x + at, 0, 0]).rotation.y = PI / 2; }
  *#casing() {
    const W = this.#w, m = this.#mat, body = this.#group('case', W), top = this.#group('top', W), mid = this.#m.position.z - WINDING.stem.z; this.#group('tips', W); this.#group('crown', W, [0, 0, mid]);
    { // the Yard: a slim round case with bowed flanks, polished all over
      const o = this.#group('case-round', body); this.#mesh(turned([[17.9, -0.42], [16.5, -0.42], [16.5, -6.5]], 200), m.inner, o); // the bore, open at the back
      this.#mesh(turned([[16.5, -6.5], [17.7, -6.5], [18.35, -6.05], [18.8, -5.2], [19, -4.1], [18.95, -3], [18.7, -1.9], [18.3, -1], [17.9, -0.42]], 220), m.caseTop, o); this.#tube(o, 0); yield;
      const { x, y, r, z } = ROUND.wire; for (const s of [1, -1]) this.#mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[x, 13, z + 0.5], [x, 16, z + 0.4], [x, y - 1.7, z + 0.05], [x - 0.5, y - 0.5, z], [x - 1.7, y, z], [0, y, z], [1.7 - x, y, z], [0.5 - x, y - 0.5, z], [-x, y - 1.7, z + 0.05], [-x, 16, z + 0.4], [-x, 13, z + 0.5]].map(([a, b, c]) => new THREE.Vector3(a, s * b, c)), false, 'centripetal'), 150, r, 18), m.caseTop, o); // one bent wire at each end
    }
    yield; // the case back is a part of its own: a neck in the bore, a fine gap all round, six screws
    const back = this.#group('back-round', this.#group('back', W)), out = new THREE.Group(), at6 = Array.from({ length: 6 }, (_, i) => [14.2 * cos((i + 0.5) / 6 * TAU), 14.2 * sin((i + 0.5) / 6 * TAU)]); out.rotation.y = PI; back.add(out);
    this.#mesh(turned([[16.4, -6.1], [16.1, -6.1], [16.1, -7.05], [0, -7.05]], 200), m.inner, back); this.#mesh(turned([[15.6, -7.88], [16.2, -7.88], [16.45, -7.62]], 200), m.caseTop, back); this.#mesh(turned([[16.45, -7.62], [17.5, -7.4]], 200), m.caseSide, back); this.#mesh(turned([[17.5, -7.4], [17.95, -6.98], [17.95, -6.6], [16.4, -6.6], [16.4, -6.1]], 200), m.caseTop, back);
    this.#mesh(slab([ring(15.62, 200), ...at6.map(q => Object.assign(ring(1.05, 40, ...q), { hole: true }))], 7.3, 7.9, 0.09), [m.caseSide, m.caseTop], out); at6.forEach((q, i) => this.#screw(out, q, 7.72, 0.5 + i * 1.3, 0.92, m.caseTop));
    yield; { // a thin polished bezel, and a box of glass over it
      const o = this.#group('top-round', top); this.#mesh(turned([[16.35, -0.34], [17.86, -0.34], [17.92, -0.22], [17.8, 0.12], [17.55, 0.5], [17.25, 0.75], [16.95, 0.86], [16.85, 0.8], [16.85, 0.6], [16.35, 0.02], [16.35, -0.34]], 220), m.caseTop, o);
      const p = [[16.8, 0.6], [16.8, 1.7], [16.46, 2.02], [15.6, 2.24], [13, 2.5], [9, 2.72], [4.5, 2.84], [0, 2.88]]; this.#glass(turned(p, 160), p.map(q => 16.8 - q[0]), o); }
    yield; { // the onion crown
      const p = [], ix = [], U = 26, V = 168, prof = t => t < 0.12 ? 1.5 + t * 5 : 2.62 * Math.sqrt(max(0, 1 - pow((t - 0.42) / 0.6, 2))) + 0.12; for (let i = 0; i <= U; i++) for (let j = 0; j < V; j++) { const t = i / U, a = j / V * TAU, r = prof(min(t, 1)) * (1 + 0.075 * pow(abs(cos(a * 7)), 0.7) * smooth(0, 0.2, t) * smooth(1, 0.75, t)) * (t > 0.999 ? 0.02 : 1); p.push(-r * cos(a), r * sin(a), 0.1 + 3.3 * t); }
      for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * V + j, b = i * V + (j + 1) % V; ix.push(a, a + V, b, b, a + V, b + V); } const f = points(p); f.setIndex(ix); f.computeVertexNormals(); this.#knob('round', 0, [[f, m.caseTop, 0]]); }
    yield; const stand = this.#group('stand', this.#scene); stand.rotation.x = -PI / 2; this.#mesh(turned(STANDS.body, 120), m.caseSide, stand); this.#mesh(turned(STANDS.top, 120), m.caseTop, stand);
    yield; // the strap closes behind, as it does on a wrist: the short half ends in a buckle, the long half goes through it and lies over
    const NV = 28, TILE = 30;
    for (const [s, name] of [[1, 'strapA'], [-1, 'strapB']]) {
      const path = new THREE.CatmullRomCurve3(FALL.calf[s > 0 ? 0 : 1].map(([y, z]) => new THREE.Vector3(0, y, z))), L = path.getLength(), NU = 130, long = s < 0, home = this.#group(name, W), st = this.#group(name + '-calf', home), pos = [], uv = [], along = [], ix = [], LA = 68, n = floor((long ? L - 14 : L - 9) / 1.55), seam = 3.4 + (n - 0.3) * 1.55;
      const wide = d => mix(9.85, 8.4, smooth(0, 0.8, d / LA)), tip = d => long ? Math.sqrt(clamp(1 - clamp((d - L + 9) / 9) ** 2, 0.0004)) : 1, pad = (d, x) => mix(1.75, 1, smooth(0, 0.4, d / LA)) * (1 + 0.16 * (1 - x * x)), frame = d => { const p = path.getPointAt(clamp(d / L)), q = path.getTangentAt(clamp(d / L)); return { y: p.y, z: p.z, ny: -q.z, nz: q.y }; };
      for (let i = 0; i <= NU; i++) { const d = i / NU * L, f = frame(d); for (let j = 0; j < NV; j++) { const a = j / NV * TAU, x = sign(cos(a)) * pow(abs(cos(a)), 0.22), X = x * wide(d) * tip(d), H = pad(d, x) * (i ? 1 : 0.72) * sign(sin(a)) * pow(abs(sin(a)), 0.55); pos.push(X, s * (f.y + f.ny * H), f.z + f.nz * H); uv.push(X / TILE + 0.5, d / TILE * -s + (long ? 0.37 : 0)); along.push(d, seam); } }
      for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * NV + j, b = i * NV + (j + 1) % NV; ix.push(a, b, a + NV, b, b + NV, a + NV); }
      for (const [d, row, flip] of [[0, 0, 0], [L, NU * NV, 1]]) { const e = pos.length / 3, f = frame(d); pos.push(0, s * f.y, f.z); uv.push(0.5, 0); along.push(0, 0); for (let j = 0; j < NV; j++) { const a = row + j, b = row + (j + 1) % NV; ix.push(e, ...(flip ? [a, b] : [b, a])); } }
      if (s < 0) for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; // mirrored, so the triangles turn round
      const g = points(pos); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('along', new THREE.Float32BufferAttribute(along, 2)); g.setIndex(ix); g.computeVertexNormals(); this.#mesh(g, m.leather, st);
      yield; const I = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.15, 0.8, 4, 8), m.thread, n * 2), o = new THREE.Object3D();
      const lay = (d, x, k, out = 0) => { const f = frame(d), H = k * (pad(d, x) * pow(1 - pow(abs(x), 2 / 0.22), 0.275) + out); o.position.set(x * wide(d), s * (f.y + f.ny * H), f.z + f.nz * H); o.rotation.set(s * Math.atan2(-f.ny, f.nz), 0, 0); o.updateMatrix(); return o; };
      for (let i = 0; i < n; i++) for (const k of [-1, 1]) { lay(3.4 + i * 1.55, k * (1 - 1.25 / wide(3.4 + i * 1.55)), OUT, -0.05); I.setMatrixAt(i * 2 + (k > 0), o.matrix); }
      I.receiveShadow = true; I.frustumCulled = false; st.add(I); this.#mesh(turned([[0, -10.6], [0.3, -10.6], [0.3, -9.9], [0.55, -9.9], [0.55, 9.9], [0.3, 9.9], [0.3, 10.6], [0, 10.6]], 24), m.steel, home, [0, s * BAR[0], BAR[1]]).rotation.y = PI / 2; // its spring bar
      yield; // small parts lie on the strap in its own plane: x across, y along, z outwards
      const on = (mesh, d, out, tilt = 0) => { lay(d, 0, OUT, out); mesh.position.copy(o.position); mesh.rotation.x = o.rotation.x + tilt; return mesh; };
      { yield; const rally = this.#group('rally' + (long ? 'B' : 'A') + '-cushion', st); for (let i = 0; i < 3; i++) { const o = on(new THREE.Group(), 6.4 + i * 7.6, 0), r = 1.7 - i * 0.12; rally.add(o); this.#mesh(turned([[r + 0.5, -0.2], [r + 0.42, 0.06], [r + 0.1, 0.1], [r, -0.05]], 40), m.keeper, o); this.#mesh(turned([[r, 0.02], [0, 0.02]], 40), m.dark, o); } } // big punched holes, for the Night Post only
      if (long) for (let i = 0; i < 6; i++) on(this.#mesh(turned([[0.62, -0.3], [0.62, 0.05], [0, 0.05]], 28), m.dark, st), L - 13 - i * 5.2, 0);
      else {
        const box = (w, h, q) => (x, y) => { const a = abs(x) - w + q, b = abs(y) - h + q; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - q; }, loop = (w, h, t, q) => outline(cut(0.02, box(w, h, q), box(w - t, h - t, q * 0.6)), 14, 0.09);
        yield; on(this.#mesh(slab(loop(10.6, 4.4, 1.3, 1.6), -0.65, 0.65, 0.35), [m.caseTop, m.caseTop], st), L + 0.0, -0.2); on(this.#mesh(new THREE.CapsuleGeometry(0.5, 7.6, 6, 16), m.caseTop, st), L - 0.4, 1.1);
        for (const d of [L - 9, L - 22]) { yield; on(this.#mesh(slab(loop(9.2, 2.7, 0.55, 0.9), -1.9, 1.9, 0.2), [m.keeper, m.keeper], st), d, 0, PI / 2); } // two keepers hold the long end down
      }
    }
  }

  // ---------------------------------------------------------------- the other three watches: their cases, dials, hands, crowns, and the bracelet
  *#variants() {
    const g = this.#g, m = this.#mat, fresh = [], grp = (n, home) => { const o = this.#group(n, home); fresh.push(o); return o; }, S = TRAIN.fourth.at, seat = Object.assign(ring(4.25, 120, ...S), { hole: true }), bore = r => Object.assign(ring(r, 200), { hole: true });
    const plain = x => [[slab([teeth(40, 0.135)], 0, 2.5, 0.2, 0.7), m.caseTop, 0], [turned([[2.3, 0], [2.12, 0.18], [1.9, 0.18], [1.8, 0.06]], 80), m.caseTop, 2.48], [turned([[1.8, 0.06], [0, 0.06]], 80), m.caseSide, 2.48], [this.#letter('W', 2.5).clone().scale(1, 1, 3.4), m.caseTop, 2.52]].map(([a, b, c]) => [a, a.groups.length > 1 ? [b, b] : b, c]);
    // ---- hands: filled batons, dauphines, and moons, which are shorter: they turn inside a narrow frame
    for (const [name, z, wall] of [['hour', 0.42, 0.2], ['minute', 0.76, 0.17]]) {
      const hour = name === 'hour', o = grp(name + '-baton', g[name]), dart = grp(name + '-dauphine', g[name]), moon = grp(name + '-moon', g[name]); let L = hour ? 8.9 : 13.7, w = hour ? 0.78 : 0.6;
      const sword = (w, a, b, n) => [[-n, a], [n, a], [n, 1.5], [w, 2.4], [w, b - w * 1.3], [0, b], [-w, b - w * 1.3], [-w, 2.4], [-n, 1.5]]; this.#mesh(slab([sword(w, -2.5, L, 0.3)], z, z + 0.16, 0.06), [m.hands, m.hands], o); this.#mesh(slab([[[-w + 0.2, 2.75], [w - 0.2, 2.75], [w - 0.2, L - w * 1.3 - 0.15], [0, L - 0.45], [0.2 - w, L - w * 1.3 - 0.15]]], z + 0.12, z + 0.19, 0.02), [m.lume, m.lume], o).castShadow = false; yield;
      L = hour ? 9.1 : 14.2; this.#mesh(blade([[-2.6, 0.04], [0.9, hour ? 1.12 : 0.82], [L, 0.02]], z, wall * 1.7), m.hands, dart); yield;
      L = hour ? 7.9 : 12; w = hour ? 0.46 : 0.34; const y = L * 0.72, R = hour ? 1.02 : 0.74; this.#mesh(blade([[-2.4, w * 0.55], [0, w * 0.75], [y - R * 0.9, w * 0.5]], z, wall * 0.8), m.hands, moon); this.#mesh(blade([[y + R * 0.9, w * 0.62], [L, 0.03]], z, wall * 0.8), m.hands, moon);
      this.#mesh(slab([ring(R, 60, 0, y), Object.assign(ring(R * 0.62, 48, 0, y + R * 0.16), { hole: true })], z, z + 0.08 + wall * 0.8, 0.05), [m.hands, m.hands], moon); yield;
    }
    // ---- the Night Post: a cushion, brushed in rays on top, with a bezel that turns
    { const L = CUSHION.outline(), o = grp('case-cushion', g.case), t = grp('top-cushion', g.top), tips = grp('tips-cushion', g.tips); yield;
      this.#mesh(skin([[off(L, -0.7), -6.5], [L, -5.8]]), m.caseTop, o); this.#mesh(skin([[L, -5.8], [L, -1.2]]), m.caseSide, o); this.#mesh(skin([[L, -1.2], [off(L, -0.65), -0.55]]), m.caseTop, o); yield;
      this.#mesh(slab([flat(off(L, -0.65)), bore(16.5)], -0.7, -0.55, 0.004), [m.ray, m.ray], o); this.#mesh(slab([flat(off(L, -0.7)), bore(16.5)], -6.5, -6.4, 0.004), [m.caseSide, m.caseSide], o); this.#mesh(turned([[16.5, -0.55], [16.5, -6.5]], 160), m.inner, o); this.#tube(o, 1.4); yield;
      // four lugs, and in each a drilled hole with a countersink. The tips of the spring bars show in them once the strap is on
      const horn = lug(), to = new THREE.Matrix4().makeRotationZ(-Math.atan(0.1375)).multiply(new THREE.Matrix4().makeRotationY(PI / 2)).setPosition(flankAt(BAR[0]), ...BAR), into = prof => turned(prof, 32).applyMatrix4(to);
      const sink = into([[0.6, 0], [0.46, -0.14]]), drill = into([[0.46, -0.14], [0.46, -1.2], [0, -1.2]]), tip = into([[0.34, -1.1], [0.34, -0.42], [0.28, -0.36], [0, -0.36]]);
      for (const x of [1, -1]) for (const y of [1, -1]) { this.#mesh(mirror(horn, x, y), [m.satin, m.caseTop], o); this.#mesh(mirror(sink, x, y), m.caseTop, o); this.#mesh(mirror(drill, x, y), m.dark, o); this.#mesh(mirror(tip, x, y), m.steel, tips); } yield;
      this.#mesh(slab([teeth(120, 0.31), bore(17)], -0.5, 0.52, 0.14, 0.6), [m.caseTop, m.caseTop], t); yield; this.#mesh(turned([[18.2, 0.5], [18.12, 0.64], [17.98, 0.66]], 200), m.caseTop, t); this.#mesh(turned([[17.98, 0.63], [15.98, 1.12]], 200), m.insert, t); this.#mesh(turned([[15.98, 1.12], [15.94, 1.24], [15.82, 1.28], [15.72, 1.2], [15.3, 0.02], [15.3, -0.3], [16.35, -0.3]], 200), m.caseTop, t); yield;
      for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, q = new THREE.Group(), n = new THREE.Group(); q.rotation.z = -a; n.position.set(0, 16.98, 0.875); n.rotation.x = -Math.atan(0.245); q.add(n); t.add(q); if (i % 10 === 0 && i) { yield* this.#text(n, String(i), 1.85, 0, -0.03); } else if (i % 5 === 0 && i) this.#dash(n, 0.34, 1.15, [0, 0]); else if (!i) { this.#mesh(slab([[[-0.95, 0.72], [0, -0.8], [0.95, 0.72]]], 0, 0.06, 0.02), [m.lume, m.lume], n); } else if (i < 15) this.#dash(n, 0.13, 0.7, [0, 0.2]); }
      const p = [[15.8, 1.1], [15.8, 1.75], [15.46, 2.05], [14.6, 2.26], [12, 2.56], [8, 2.8], [4, 2.92], [0, 2.96]]; this.#glass(turned(p, 160), p.map(q => 15.8 - q[0]), t); this.#knob('cushion', 1.4, plain()); yield;
      const track = grp('track-cushion', g.dial), marks = grp('marks-glow', g.dial); this.#ticks(track, 15.1, 0.01, 0.75, 0.01, 0.12); yield;
      for (let h = 0; h < 12; h++) for (const dx of h ? [0] : [-0.78, 0.78]) { const a = h / 12 * TAU, l = h === 6 ? 2.6 : h % 3 ? 3 : 3.8, r = 15 - l / 2, at = [sin(a) * r + dx * cos(a), cos(a) * r - dx * sin(a)]; this.#dash(marks, 1.3, l, at, a, m.marks, 0.24, 0.07); this.#dash(marks, 0.9, l - 0.4, [...at, 0.2], a, m.lume, 0.08, 0.02); } yield; }
    // ---- the Reservoir: eight flat sides, brushed, with a polished edge between them, and shoulders that run into the bracelet
    { const E = OCTAGON, o = grp('case-octagon', g.case), t = grp('top-octagon', g.top), side = d => E.side(E.half - d);
      this.#mesh(skin([[side(0.6), -6.5], [side(0), -5.9]]), m.caseTop, o); this.#mesh(skin([[side(0), -5.9], [side(0), -1.1]]), m.caseSide, o); this.#mesh(skin([[side(0), -1.1], [side(0.65), -0.45]]), m.caseTop, o);
      this.#mesh(slab([flat(side(0.65)), bore(16.5)], -0.6, -0.45, 0.004), [m.ray, m.ray], o); this.#mesh(slab([flat(side(0.6)), bore(16.5)], -6.5, -6.4, 0.004), [m.caseSide, m.caseSide], o); this.#mesh(turned([[16.5, -0.45], [16.5, -6.5]], 160), m.inner, o); this.#tube(o, 0.65); yield;
      const s = hood(E.shoulder); this.#mesh(s, [m.satin, m.caseTop], o); this.#mesh(mirror(s, 1, -1), [m.satin, m.caseTop], o); yield;
      const B = d => E.side(E.bezel - d); this.#mesh(skin([[B(0.15), -0.42], [B(0), -0.27], [B(0), 0.3], [B(0.45), 0.72]]), m.caseTop, t); this.#mesh(skin([[B(0.45), 0.72], [B(2.35), 1.2]]), m.ray, t); this.#mesh(skin([[B(2.35), 1.2], [B(2.8), 0.95], [B(3.35), 0.02], [B(3.35), -0.3]]), m.caseTop, t); yield;
      const G = [[2.78, 0.95], [2.78, 1.5], [3.12, 1.84], [4.2, 1.92], [16.5, 1.96]]; this.#glass(skin(G.map(([d, z]) => [B(d), z])), G.map(([d]) => d - 2.78), t);
      this.#mesh(slab([flat(E.side(16.1)), seat], -0.36, 0, 0.09), [m.dial, m.dial], grp('plate-octagon', g.dial)); yield;
      const eight = d => E.side(d, 0.2); this.#knob('octagon', 0.65, [[skin([[eight(2.1), 0], [eight(2.45), 0.3], [eight(2.45), 1.9], [eight(2), 2.4]]), m.caseTop, 0], [skin([[eight(2), 2.4], [eight(0.01), 2.4]]), m.caseSide, 0], [this.#letter('W', 2.3).clone().scale(1, 1, 3.4), [m.caseTop, m.caseTop], 2.38]]); yield;
      const marks = grp('marks-batons', g.dial); for (let h = 0; h < 12; h++) { const r0 = h === 6 ? 11.5 : 10.2, q = new THREE.Group(); q.rotation.z = -h / 12 * TAU; marks.add(q); for (const dx of h ? [0] : [-0.66, 0.66]) this.#mesh(blade([[r0, 0.02], [r0 + 0.25, 0.5], [13.85, 0.5], [14.1, 0.02]], 0, 0.34, 0.24), m.marks, q, [dx, 0, 0]); } yield; }
    // ---- the Lamplighter: a gold lantern. Its frame goes up in three steps, and the glass has their shape
    { const N = LANTERN, o = grp('case-lantern', g.case), t = grp('top-lantern', g.top), back = grp('back-lantern', g.back), F = N.frame;
      this.#mesh(skin([[N.body(0.6), -6.5], [N.body(0), -5.9]]), m.caseTop, o); for (const [a, b] of [[-5.9, -3.95], [-2.95, -0.95]]) this.#mesh(skin([[N.body(0), a], [N.body(0), b]]), m.caseSide, o); this.#mesh(skin([[N.body(0), -3.95], [N.body(0.4), -3.7], [N.body(0.4), -3.2], [N.body(0), -2.95]], 0.99), m.caseTop, o); this.#mesh(skin([[N.body(0), -0.95], [N.body(0.5), -0.45]]), m.caseTop, o); yield;
      this.#mesh(slab([flat(N.body(0.5)), bore(15.9)], -0.6, -0.45, 0.004), [m.satin, m.satin], o); this.#mesh(slab([flat(N.body(0.6)), bore(15.9)], -6.5, -6.4, 0.004), [m.satin, m.satin], o); this.#mesh(turned([[15.9, -0.45], [15.9, -6.5]], 160), m.inner, o); this.#tube(o, -2.1); yield;
      this.#mesh(skin([[F(0.12), -0.45], [F(0), -0.33], [F(0), 0.5], [F(0.22), 0.72]]), m.caseTop, t); this.#mesh(skin([[F(0.22), 0.72], [F(1), 0.72]]), m.satin, t); this.#mesh(skin([[F(1), 0.72], [F(1), 1.4], [F(1.22), 1.62], [F(1.95), 1.62], [F(2.15), 1.45], [F(2.5), 0.02], [F(2.5), -0.3]]), m.caseTop, t); yield;
      const G = [[2.12, 1.4], [2.12, 1.85], [2.46, 2.18], [3.4, 2.26], [8, 2.3]]; this.#glass(skin(G.map(([d, z]) => [F(d), z])), G.map(([d]) => d - 2.12), t); { const c = F(8), p = []; for (const [a, b, u, v] of [[-7.7, -6.1, 7.7, 6.1], [-5, 6.1, 5, 9.7], [-5, -9.7, 5, -6.1]]) p.push(a, b, 2.3, u, b, 2.3, u, v, 2.3, a, b, 2.3, u, v, 2.3, a, v, 2.3); const lid = points(p), n = p.length / 3; lid.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => +(i % 3 === 2)), 3)); this.#glass(lid, Array(n / 6 + 1).fill(6), t); }
      const out = new THREE.Group(); out.rotation.y = PI; back.add(out); this.#mesh(slab([flat(F(-0.3))], 6.5, 7.5, 0.4), [m.satin, m.caseTop], out); this.#mesh(turned([[15.8, -6.1], [15.8, -6.55]], 120), m.inner, back); [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([x, y], i) => { this.#screw(out, [x * 11.3, y * 15.9], 7.46, 0.5 + i * 1.3, 0.85, m.caseTop); }); yield;
      this.#knob('lantern', -2.1, [[slab([teeth(22, 0.19)], 0, 2.1, 0.25, 0.6), [m.caseTop, m.caseTop], 0], [turned([[1.75, 2.1], [1.7, 2.35], [1.45, 2.4]], 60), m.caseTop, 0], [turned([[1.45, 2.3], [1.4, 2.62], [1.1, 2.98], [0.6, 3.2], [0, 3.27]], 60), m.sapphire, 0]]); yield;
      this.#mesh(slab([flat(shrink(N.pane(0), 0.2 - 0.35)), seat], -0.36, 0, 0.09), [m.dial, m.dial], grp('plate-lantern', g.dial)); const track = grp('track-lantern', g.dial), marks = grp('marks-deco', g.dial), rail = (a, b) => { this.#mesh(slab([N.pane(a), Object.assign(N.pane(b), { hole: true })], 0, 0.03, 0.008), [m.print, m.print], track).castShadow = false; }; rail(0.95, 1.03); rail(1.75, 1.83); yield;
      for (let i = 0; i < 60; i++) { const [x, y, a] = ray(N.pane(1.39), i / 60 * TAU); this.#dash(track, i % 5 ? 0.1 : 0.42, 0.78, [x, y], a); } yield;
      for (let h = 1; h <= 12; h++) if (h !== 6) { const [x, y] = ray(N.pane(3.75), h / 12 * TAU), q = new THREE.Group(); q.position.set(x, y, 0); q.scale.y = 1.32; marks.add(q); yield* this.#text(q, String(h), 2.9, 0, -0.1); } yield; }
    // ---- the bracelet: broad brushed links that grow narrower, a pair of small polished ones in every gap, and a clasp that closes it behind
    { const wide = d => mix(1, 0.62, smooth(0, 46, d)), brick = (w, l, t) => { const p = slab([[[t / 2, -l / 2], [t / 2, l / 2], ...Array.from({ length: 11 }, (_, i) => { const q = 1 - i / 5; return [l * 0.11 * q * q - t / 2, q * l / 2]; })]], -w / 2, w / 2, 0.22, 0.9); p.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1)); return p.setAttribute('own', p.attributes.position); }, STEP = 4.5, link = brick(26, 4.05, 2.6), pin = brick(3.4, 2.6, 1.9);
      for (const s of [1, -1]) {
        const st = grp(s > 0 ? 'strapA-bracelet' : 'strapB-bracelet', s > 0 ? g.strapA : g.strapB), path = new THREE.CatmullRomCurve3(FALL.bracelet[s > 0 ? 0 : 1].map(([y, z]) => new THREE.Vector3(0, y, z)), false, 'centripetal'), L = path.getLength(), n = Math.round((L - 4.4) / STEP) + 1, step = (L - 4.4) / (n - 1), M = new THREE.Matrix4(), S = new THREE.Vector3();
        const lay = (I, i, d, x) => { const t = clamp(d / L), p = path.getPointAt(t), q = path.getTangentAt(t); I.setMatrixAt(i, M.makeRotationX(s > 0 ? Math.atan2(q.z, q.y) : Math.atan2(q.z, -q.y) + PI).scale(S.set(wide(d), 1, 1)).setPosition(x * wide(d), s * p.y, p.z)); };
        for (const [geo, mats, count, each] of [[link, [m.linkEdge, m.links], n, (I, i) => lay(I, i, 2.4 + i * step, 0)], [pin, [m.linkEdge, m.linkEdge], n * 2, (I, i) => lay(I, i, 0.15 + floor(i / 2) * step, i % 2 ? 6.2 : -6.2)]]) { const I = new THREE.InstancedMesh(geo, mats, count); for (let i = 0; i < count; i++) each(I, i); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; st.add(I); }
        if (s < 0) { const [a, b] = FALL.bracelet.map((l, i) => { const [y, z] = l.at(-1); return [i ? -y : y, z]; }), o = this.#mesh(brick(16.4, hypot(a[0] - b[0], a[1] - b[1]) + 1, 2.3), [m.linkEdge, m.links], st, [0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); o.rotation.x = Math.atan2(a[1] - b[1], a[0] - b[0]) + PI; o.rotation.y = 0; } yield;
      } }
    yield* this.#weld(fresh); this.#varied = true; if (this.#now) this.#paint(this.#now);
  }

  // ---------------------------------------------------------------- the drawing: the same outlines, inked flat
  *#drawing() {
    const D = this.#group('drawing', this.#later, [0, 0, -2.2]), P = [], A = [], Q = [];
    const seg = (out, a, b, w) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2, ex = dx / l * w * 0.3, ey = dy / l * w * 0.3, q = [[a[0] + nx - ex, a[1] + ny - ey], [a[0] - nx - ex, a[1] - ny - ey], [b[0] - nx + ex, b[1] - ny + ey], [b[0] + nx + ex, b[1] + ny + ey]]; for (const i of [0, 1, 2, 0, 2, 3]) out.push(...q[i], 0); };
    const line = (l, w, a, closed = false) => { const n0 = P.length; for (let i = 0; i < l.length - (closed ? 0 : 1); i++) seg(P, l[i], l[(i + 1) % l.length], w); for (let i = n0; i < P.length; i += 3) A.push(a); };
    for (const [loops, name, at = TRAIN[name]?.at || [0, 0]] of this.#lines) { const wheel = !!TRAIN[name]; for (const l of loops) line(l.map(([x, y]) => [-(x + at[0]), y + at[1]]), wheel ? 0.085 : 0.07, wheel ? 0.95 : 0.5, true); yield; } // seen from the front, so left is right
    for (const [r, w, a] of [[15, 0.12, 0.9]]) line(ring(r, 200), w, a, true);
    for (const [a, b] of [[[0, 21], [0, -21]], [[-21, 0], [21, 0]]]) for (let i = 0, at = t => [mix(a[0], b[0], t), mix(a[1], b[1], t)]; i < 26; i++) line([at(i / 26), at((i + (i % 2 ? 0.2 : 0.78)) / 26)], 0.06, 0.55);
    const ink = (pos, alpha, parent, uO) => { const g = points(pos); g.setAttribute('aA', new THREE.Float32BufferAttribute(alpha, 1)); parent.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(INK) }, uO },
      vertexShader: 'attribute float aA; varying float vA; void main(){ vA=aA; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float vA; uniform vec3 uC; uniform float uO; void main(){ gl_FragColor=vec4(uC,vA*uO);\n#include <colorspace_fragment>\n}' }))); };
    ink(P, A, D, this.#inkA); const dims = this.#g.dims = new THREE.Group(), v3 = (p, z = 0) => [...p, z]; D.add(dims);
    // each case, and its dimensions
    const four = (x, y) => [[x, y], [-x, y], [x, -y], [-x, -y]], cap = (x, r, l = 2.6) => { line([[x - 0.8, r - 0.3], [x, r], [x + l, r], [x + l, -r], [x, -r], [x - 0.8, 0.3 - r]], 0.17, 1); for (let i = -2; i <= 2; i++) line([[x + 0.1, i], [x + l - 0.1, i]], 0.07, 0.7); };
    const SIDES = {
      round: () => { const { x, y, r } = ROUND.wire; line(ring(19, 200), 0.17, 1, true); line(ring(17.2, 200), 0.09, 0.8, true); for (const s of [1, -1]) for (const o of [r, -r]) line([[x + o, 15.2 - o], [x + o, y - 1.4], [x + o - 0.5, y + o - 0.4], [x - 1.4 + o * 0.4, y + o], [1.4 - x - o * 0.4, y + o], [0.5 - x - o, y + o - 0.4], [-x - o, y - 1.4], [-x - o, 15.2 - o]].map(([a, b]) => [a, s * b]), 0.14, 1); cap(19.8, 2.7, 3.2); },
      cushion: () => { line(flat(CUSHION.outline()), 0.17, 1, true); line(ring(18.8, 200), 0.12, 0.9, true); line(ring(15.8, 200), 0.09, 0.8, true); for (const [sx, sy] of four(1, 1)) line([[10.05, 20.3], [10.05, 23], [12.6, 23], [13, 20.2]].map(([a, b]) => [a * sx, b * sy]), 0.17, 1); cap(21.1, 2.8, 2.5); },
      octagon: () => { for (const [d, w, a] of [[0, 0.17, 1], [0.65, 0.09, 0.8], [3.4, 0.1, 0.9]]) line(flat(OCTAGON.side(OCTAGON.half - d)), w, a, true); const h = OCTAGON.shoulder.half; for (const s of [1, -1]) line([[h(13.4), 13.4], [h(17), 17], [h(20), 20], [h(23.2), 23.2], [-h(23.2), 23.2], [-h(20), 20], [-h(17), 17], [-h(13.4), 13.4]].map(([a, b]) => [a, s * b]), 0.17, 1); cap(20.4, 2.4, 2.4); },
      lantern: () => { line(flat(LANTERN.body(0)), 0.17, 1, true); for (const d of [0, 1, 2.2]) line(flat(LANTERN.frame(d)), 0.1, 0.85, true); cap(17.6, 2.1, 3); } };
    for (const { size: [w, h, strap], look } of WATCHES) {
      yield; const home = this.#group('drawing-' + look.case, D), marks = this.#group('dims-' + look.case, dims); P.length = A.length = Q.length = 0; SIDES[look.case](); ink(P, A, home, this.#inkA);
      // a dimension from a to b with its words in the middle; off: how far the witness lines reach back to the part
      for (const [a, b, s, off, turn] of [[[-w / 2, -26.8], [w / 2, -26.8], w, 5, 0], [[-26.4, -h / 2], [-26.4, h / 2], h, -11, PI / 2], [[-strap / 2, 26.8], [strap / 2, 26.8], strap, -3, 0]]) {
        const l = hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], v = [-u[1], u[0]], go = (p, k, j = 0) => [p[0] + u[0] * k + v[0] * j, p[1] + u[1] * k + v[1] * j]; seg(Q, a, go(a, l / 2 - 3.2), 0.08); seg(Q, go(a, l / 2 + 3.2), b, 0.08);
        for (const [p, k] of [[a, 1], [b, -1]]) { Q.push(...v3(p), ...v3(go(p, k * 1.3, 0.32)), ...v3(go(p, k * 1.3, -0.32))); seg(Q, go(p, 0, off), go(p, 0, -0.8 * sign(off)), 0.05); }
        const map = picture(320, 128, x => { x.font = '500 84px Ysabeau, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#e6d3a6'; x.fillText(`${s} mm`, 160, 66); });
        const o = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.4), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })); o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0); o.rotation.z = turn; marks.add(o);
      }
      ink(Q, Array(Q.length / 3).fill(1), marks, this.#inkB);
    }
    if (this.#now) this.#paint(this.#now);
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
  async #compile(what = this.#scene) { const r = this.#r; r.setRenderTarget(this.#rt); const done = r.compileAsync(what, this.#cam, this.#scene); r.setRenderTarget(null); await done; }
  *#warm(pictures = [], what = this.#w) {
    for (const t of pictures) if (t) { this.#r.initTexture(t); yield; }
    const cam = this.#cam, r = this.#r, t = this.#rt, fresh = []; what.traverse(o => { if (o.isMesh && !this.#warmed.has(o)) { fresh.push(o); this.#warmed.add(o); } });
    while (fresh.length) {
      const some = [], all = []; let size = 0; while (fresh.length && some.length < 8 && size < 30000) { const o = fresh.pop(); some.push([o, o.frustumCulled]); size += o.geometry.attributes.position.count; }
      if (what === this.#w) this.#stand(0.5); what.traverse(o => { all.push([o, o.visible]); o.visible = true; }); for (const [o] of some) { o.layers.enable(1); o.frustumCulled = false; }
      cam.layers.set(1); t.viewport.set(0, 0, 1, 1); t.scissor.set(0, 0, 1, 1); r.setRenderTarget(t); r.shadowMap.autoUpdate = what === this.#w; r.render(this.#scene, cam); r.shadowMap.autoUpdate = true; r.setRenderTarget(null); cam.layers.set(0); for (const [o, v] of all) o.visible = v; for (const [o, f] of some) { o.layers.disable(1); o.frustumCulled = f; } yield;
    }
  }

  // ---------------------------------------------------------------- how it looks
  #colours(l) { const c = v => new THREE.Color(v); return { dial: c(LOOKS.dial[l.dial][0]), print: c(LOOKS.dial[l.dial][1]), pat: Object.keys(LOOKS.dial).indexOf(l.dial), hands: c(LOOKS.hands[l.hands]), metal: c(LOOKS.metal[l.metal]), strap: c(LOOKS.strap[l.strap][0]), thread: c(LOOKS.strap[l.strap][1]) }; }
  #paint(c) {
    const m = this.#mat, g = this.#g; m.dial.color.copy(c.dial); m.sub.color.copy(c.dial).multiplyScalar(0.94); m.print.color.copy(c.print); m.hands.color.copy(c.hands); for (const k of ['marks', 'caseTop', 'caseSide', 'ray', 'satin', 'inner', 'links', 'linkEdge']) m[k].color.copy(c.metal); m.leather.color.copy(c.strap); m.keeper.color.copy(c.strap).multiplyScalar(0.55); m.thread.color.copy(c.thread);
    const l = this.#look, own = CASES[l.case], on = (what, now) => { for (const k in g) if (k.startsWith(what + '-')) g[k].visible = k === `${what}-${now}`; }; this.#now = c; this.#u.uPat.value = c.pat;
    for (const what of ['case', 'top', 'crown', 'tips', 'drawing', 'dims', 'rallyA', 'rallyB']) on(what, l.case); for (const what of ['back', 'plate', 'track']) on(what, own[what]); on('marks', l.marks); on('hour', l.shape); on('minute', l.shape);
    for (const [n, s] of [['strapA', 1], ['strapB', -1]]) { const [x, y, z] = own.strap, o = g[n + '-calf']; on(n, l.strap === 'bracelet' ? 'bracelet' : 'calf'); o.scale.x = x; o.position.set(0, s * y, z); }
  }

  // ---------------------------------------------------------------- what stands where at P. No memory: the same P, the same picture
  #stand(P) {
    const g = this.#g, u = this.#u, p = P < 1 ? 7 : P, i = min(6, floor(P)), go = i === 4 ? smooth(0, 0.6, P - 4) : P - i, pose = this.#pose || this.#at, share = this.#share(), own = HANGS[this.#model], [tilt, turn] = own.at, hang = [turn, tilt, 0, 0, 0, 0, 0, HAZE], next = k => POSES[i + 1][k] + (i === 6 && k !== 2 && k !== 7 ? hang[k] : 0);
    if (!this.#pose) { for (let k = 0; k < 8; k++) pose[k] = mix(POSES[i][k], next(k), go); pose[2] = POSES[i][2] * pow(POSES[i + 1][2] / POSES[i][2], go) * exp(LIFT[i] * 4 * go * (1 - go)); if (i === 1) pose[7] *= smooth(1.6, 1.95, P); if (this.#d < 1) for (let k = 0; k < 8; k++) if (k !== 2) pose[k] = mix(pose[k], hang[k], share); pose[7] *= 1 - 0.75 * sin(PI * (this.#v % 1)) * share; } // towards 5 it turns first, so the wheels under the dial can be seen before the dial covers them
    // a part flies in from `far` between a and b; with c and d it first waits at `near` and closes up later
    const bring = (n, a, b, far, near = [0, 0, 0], c = 0, d = 1) => { const o = g[n], h = o.userData.at, t = smooth(a, b, p), k = smooth(c, d, p); o.visible = t > 0; o.position.set(h[0] + mix(far[0], near[0] * (1 - k), t), h[1] + mix(far[1], near[1] * (1 - k), t), h[2] + mix(far[2], near[2] * (1 - k), t)); };
    // the drawing: the watch is wiped away downwards and leaves its lines, then the plate comes over the lines the same way
    const dims = smooth(0.55, 0.95, P) * (1 - smooth(1, 1.25, P)); g.drawing.visible = P > 0 && P < 2; this.#inkA.value = 1 - smooth(1.3, 1.8, P); this.#inkB.value = dims; g.dims.visible = dims > 0; g.dims.traverse(o => { if (o.material?.map) o.material.opacity = dims; });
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
    const b8 = escapement(this.#beat), q = angles((this.#clock + b8.step / BEATS) * TAU / 60 + this.#spin), under = motion(-q.centre); // the hands are on the wheels: seen from the dial everything turns the other way
    for (const k in q) g[k].rotation.z = q[k];
    g.balance.rotation.z = u.uCoil.value = SWING * sin(PI * this.#beat); g.fork.rotation.z = FORK.dir + b8.fork;
    g.cannon.rotation.z = g.settingWheel.rotation.z = g.minute.rotation.z = under.cannon; g.minuteWheel.rotation.z = under.minute; g.hourWheel.rotation.z = g.hour.rotation.z = under.hour; g.second.rotation.z = -q.fourth;
    // in its room it only ever turns about its upright axis: a little by itself, a little towards the pointer, and more when it comes and goes. The pointer never tips it
    const W = this.#w, bare = !!this.#pose, k = bare ? 0 : share, away = clamp(2 * (this.#v - this.#model), -1, 1), yaw = pose[0] + this.#pull[0] + k * (SWAY[0] * sin(this.#time * TAU / SWAY[1]) + this.#lean[0] * 0.07 + away * away * (away < 0 ? own.from : own.to)), size = bare ? 1 : mix(1, SIZE, share), S = STANDS.axis * size;
    W.rotation.set(pose[1] + this.#pull[1], yaw, pose[6]); W.scale.setScalar(size);
    W.position.set(pose[3], pose[4], pose[5]).multiplyScalar(size).applyEuler(W.rotation).negate(); this.#away.set(own.x + S * sin(yaw), own.floor + rise(WATCHES[this.#model].look), S * (cos(yaw) - cos(turn))).multiplyScalar(k); W.position.add(this.#away);
    return pose;
  }
  #share(d = this.#d) { return d < 1 ? 1 - smooth(0, 1, d) : smooth(7, 8, d); } // 1: the watch hangs in its room, 0: the camera is close to it
  // the light of room n, or of the bench, 4. Each is worked out once, when it is first needed
  #lit(n) { const a = n > 3 ? STUDIO : AIR[n], t = this.#air[n] ??= studio(this.#r, this.#photo, a), l = this.#sun; this.#scene.environment = t; l.color.set(a.sun[1]); l.intensity = a.sun[2]; return a.sun[0]; }
  #shoot([w, h], [x, y, s] = this.#place, q = 1) {
    // which watch: the one of the room behind or before us. Between rooms it changes where nobody can see it, behind the ground or in the dark
    const m = clamp(floor(this.#v + (this.#v > 2 ? 0.55 : 0.5)), 0, 3); if (m !== this.#model || !this.#now) { this.#model = m; this.#stale = true; this.set(WATCHES[m].look); }
    const d = this.#d, v = this.#v, P = this.#p = clamp(d - 1, 0, 7), bare = !!this.#pose, share = bare ? 0 : this.#share(), pose = this.#stand(P), c = this.#cam, tall = upright(w, h), H = halfHigh(w, h), tan10 = Math.tan(PI / 18), wide = max(1, h / w);
    // the ring of the page takes over between the strap and the first step, and gives the picture back at the end
    const loupe = bare ? 1 : smooth(1, 1.9, d) * (1 - smooth(7, 8, d)), close = bare ? 0 : (1 - share) * (1 - loupe) * (d < 7), S = mix(1, s, loupe), half = exp(mix(Math.log(pose[2] / S * wide), Math.log(H), share)), z = exp(mix(Math.log(half / tan10), Math.log(STAND), share));
    x = x * loupe + (tall ? 0.2 : 0.6) * close; y = y * loupe + (tall ? 0.3 : 0) * close + (tall ? LIFTED / H : 0) * share;
    c.fov = Math.atan(half / z) * 360 / PI; c.aspect = w / h; c.position.z = z; const dim = bare ? 0 : (d < 1.5 ? 1 - smooth(1, 1.3, d) : smooth(7.45, 7.95, d)) * (1 - this.#jump); c.near = dim ? 8 : max(4, z - 130); c.far = dim ? 1500 : z + 160; c.updateProjectionMatrix();
    c.projectionMatrix.elements[8] = -x; c.projectionMatrix.elements[9] = -y; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const W = this.#w, [hang, turn] = this.#walk.stand(v, m, dim, this.#time, z, V.copy(W.position).sub(this.#away).toArray()); // the room stays put, only the piece moves in it
    W.position.add(V.set(...hang)); if (turn) W.rotation.y += turn;
    // the stand is under the strap whichever way the watch is turned. For the making it goes down out of the picture, and comes up again at the end
    const foot = this.#g.stand, yaw = W.rotation.y, back = STANDS.axis * SIZE; foot.position.set(W.position.x - back * sin(yaw), W.position.y - rise(WATCHES[m].look) - 60 * (1 - share), W.position.z - back * cos(yaw));
    // on the way to the lamp store the light goes out and the lamps there bring it back. At the end of the bench it dips for a moment, while the room's own takes over
    const f = v - 2, bench = !bare && P > 0.96 && P < 6.55 && this.whole, night = f > 0 && f < 1 ? 1 - smooth(0.24, 0.42, f) * (1 - smooth(0.56, 0.86, f)) * 0.97 : 1, dip = P > 6 ? 1 - 0.92 * exp(-pow((P - 6.55) / 0.1, 2)) : 1, sun = this.#lit(bench || bare ? 4 : m), l = this.#sun, rake = P > 0 ? 0 : 1 - share; this.#scene.environmentIntensity = night * dip * (1 - 0.45 * rake); l.intensity *= night * dip * (1 + 3.4 * rake) * (1 - this.#jump);
    l.target.position.copy(W.position).multiplyScalar(share); l.target.updateMatrixWorld(); l.position.set(...sun).lerp(RAKE, rake).add(l.target.position); W.visible = this.#jump < 0.5 || dim > 0; foot.visible = W.visible && !bare && share > 0;
    // the light looks only at what the camera sees, so a small shadow map is sharp enough at any distance
    const e = min(34, half * max(1, c.aspect) * 1.25 + 3), k = l.shadow.camera; if (abs(k.right - e) > 1e-4) { k.right = k.top = e; k.left = k.bottom = -e; k.updateProjectionMatrix(); l.shadow.normalBias = e * 0.0022; }
    this.#draw(q, z, pose[7], min(half, 40), x, y);
  }
  // in the close-ups the page shows only what is inside the ring: leave the rest out
  #cut(w, h) {
    const b = this.#box, t = this.#rt, r = this.#r; if (!b) { t.scissor.set(0, 0, w, h); r.setScissorTest(false); return; }
    const [W, H] = this.#size, edge = h * 0.0125 + 3, x = max(0, floor(b[0] / W * w - edge)), y = max(0, floor(b[1] / H * h - edge)); t.scissor.set(x, y, min(w - x, b[2] / W * w + 2 * edge), min(h - y, b[3] / H * h + 2 * edge)); r.setScissor(b[0] - 2, b[1] - 2, b[2] + 4, b[3] + 4); r.setScissorTest(true);
  }
  // q: draw on a part of the buffer only and stretch it. A new buffer in the middle of a scroll would cost a hitch, this costs nothing
  #draw(q, z, blur, high, x, y) {
    const r = this.#r, t = this.#rt, u = this.#lens.material.uniforms, W = t.width, H = t.height, w = max(1, floor(W * q)), h = max(1, floor(H * q)), c = this.#cam; t.viewport.set(0, 0, w, h); r.setScissorTest(false); this.#walk.reflect(this.#scene, c, w, h); this.#cut(w, h); r.setRenderTarget(t); r.render(this.#scene, c); r.setRenderTarget(null);
    u.uK.value.set(c.near, c.far, z, blur * h * 0.075); u.uMost.value = h * 0.0125; u.uPart.value.set(w / W, h / H); u.uPx.value.set(1 / W, 1 / H);
    const g = this.#half, k = t.scissor, tan = Math.tan(c.fov * PI / 360); u.uTan.value.set(tan * c.aspect, tan, x, y); u.uReach.value = high * 0.17; g.viewport.set(0, 0, w / 2, h / 2); g.scissor.set(k.x / 2, k.y / 2, k.z / 2, k.w / 2); r.setRenderTarget(g); r.render(this.#corners, c); r.setRenderTarget(null); r.render(this.#lens, c);
  }
  #scale(w, h, k = min(devicePixelRatio || 1, this.#cap, Math.sqrt(this.#most / (w * h)))) { this.#r.setPixelRatio(k); this.#r.setSize(w, h, false); this.#rt.setSize(max(1, floor(w * k)), max(1, floor(h * k))); this.#half.setSize(max(1, this.#rt.width >> 1), max(1, this.#rt.height >> 1)); this.#walk.size(w, h); }
  #fit() { const c = this.#canvas; this.#size = [c.clientWidth || 1, c.clientHeight || 1]; this.#scale(...this.#size); }
  #ask() { if (!this.#raf && !this.#dead && this.#size) this.#raf = requestAnimationFrame(t => this.#frame(t)); }
  #frame(t) {
    this.#raf = 0; clearTimeout(this.#timer); if (!this.#seen || document.hidden) { this.#last = 0; return; }
    if (this.#still && this.#last && t - this.#last < 25 && this.#to[0] === this.#v && this.#to[1] === this.#d) { this.#ask(); return; } // at rest the watch and its room only drift: every second frame, in full
    const dt = this.#last ? min(0.25, (t - this.#last) / 1000) : 0, calm = this.#calm.matches; this.#last = t; let more = this.#go(dt, calm); const d = this.#d, p = clamp(d - 1, 0, 7), out = d < 2 || p > 6.6;
    if (calm) { if (!this.#held) this.#pull = [0, 0]; }
    else {
      this.#time += dt; for (let i = 0; i < 2; i++) this.#lean[i] += (this.#aim[i] - this.#lean[i]) * (1 - exp(-dt * 2.6)); if (!out) this.#stale = true; else if (this.#stale && (p > 6.55 || p < 0.5)) this.#set(); const run = smooth(2.8, 2.98, p) * (1 - smooth(3.1, 3.34, p)); if (p < 1 || p > 3.95) this.#beat += dt * BEATS; if (run) { this.#spin += dt * run * 0.62; more = true; }
      if (p > 3.95 && p < 4.95) more = true; // the balance is in sight
      if (!this.#held) { const a = this.#pull; for (let i = 0; i < 2; i++) { a[i] = abs(a[i]) < 1e-3 ? 0 : a[i] * exp(-dt * 3.2); if (a[i]) more = true; } }
    }
    const still = !calm && !more && !this.#moved && out && this.#walk.alive; if (still !== this.#still) { this.#still = still; this.#slow = 0; } if (still) more = true;
    // while the page scrolls the picture may be a little coarser, and more so when it comes too slowly. When the scroll rests, it goes up in full again
    if (dt && dt < 0.2 && this.#flow) this.#slow = this.#slow * 0.8 + dt * 0.2; if (this.#slow > (still ? 0.045 : 0.0195) && this.#low > 0.6) { this.#low -= 0.1; this.#slow = still ? 0.033 : 0.0167; }
    let q = this.#low; if (this.#moved) { if (t - this.#moved > 120) { q = this.#low = 1; this.#slow = this.#moved = 0; } else { q = min(q, Math.sqrt(MOVING / (this.#rt.width * this.#rt.height))); more = true; } }
    this.#shoot(this.#size, this.#place, q);
    this.#flow = more; // a pause between two beats is not a slow frame
    if (more) this.#ask(); else if (!calm && (p < 1 || p > 4.7)) this.#timer = setTimeout(() => this.#ask(), out ? untilRest(this.#beat) * 1000 / BEATS + 1 : 1000 / BEATS / 3); else this.#last = 0; // only the seconds hand moves: one picture a beat, when it has stepped, and three while the balance may still be seen from the side
  }
  // in its room a watch shows eight past ten, as in a shop window: the hands stand clear of the name on the dial. The seconds are the real ones. Whole teeth of the escape wheel, 0.4 s, so the lever still meets one
  #set() { const now = SHOWN - 36 + Date.now() / 1000 % 60; this.#clock = Math.round((now - escapement(this.#beat).step / BEATS) / 0.4) * 0.4; this.#spin = 0; this.#stale = false; }
  // Goes to where the page says. A room or a part that is not there yet is waited for, and then the camera comes after at its own pace. A jump over a whole room is a short blackout
  #go(dt, calm) {
    const [v, d] = this.#to, from = this.#v, was = this.#d, can = this.whole ? d : d >= 7.99 ? 0 : min(d, 1), there = this.#varied || v < 0.45; this.#walk.tend(v); let V = from, D = can, more = false;
    if (abs(v - from) > 1.2 || this.#jump && v !== from) { this.#jump = calm ? 1 : min(1, this.#jump + dt * 5); more = true; if (this.#jump === 1 && there && this.#walk.has(v)) V = v; }
    else { if (this.#jump) { this.#jump = calm ? 0 : max(0, this.#jump - dt * 3.4); more = this.#jump > 0; } const ok = there && this.#walk.has(v); if (!ok) this.#late = true; else if (!this.#late || calm || abs(v - from) < 0.004) { V = v; if (this.#v === v) this.#late = false; } else { V = from + sign(v - from) * min(abs(v - from), dt * 1.5); more = true; } }
    if (D !== d) this.#behind = true; else if (this.#behind && !calm && abs(d - was) > 0.004) { D = was + sign(d - was) * min(abs(d - was), dt * max(1.2, abs(d - was) * 4)); more = true; } else this.#behind = false;
    if (V !== from || D !== was) { this.#v = V; this.#d = D; this.#moved = this.#last; more = true; } return more;
  }
  #events() {
    const c = this.#canvas, on = (t, n, f) => { t.addEventListener(n, f); this.#off.push(() => t.removeEventListener(n, f)); };
    const ro = new ResizeObserver(() => { this.#fit(); this.#shoot(this.#size); this.#ask(); }), io = new IntersectionObserver(l => { this.#seen = l.at(-1).isIntersecting; this.#last = 0; if (this.#seen) { this.#stale = true; this.#ask(); } }); ro.observe(c); io.observe(c); this.#off.push(() => { ro.disconnect(); io.disconnect(); });
    on(document, 'visibilitychange', () => { this.#last = 0; this.#stale = true; this.#ask(); }); this.#set();
    on(window, 'pointermove', e => { if (e.pointerType === 'mouse') this.#aim = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; }); on(document.documentElement, 'pointerleave', () => { this.#aim = [0, 0]; });
    on(window, 'deviceorientation', e => { if (e.gamma === null) return; const q = this.#level ??= [e.gamma, e.beta]; this.#aim = [e.gamma, e.beta].map((a, i) => { q[i] += (a - q[i]) * 0.01; return clamp((a - q[i]) / 18, -1, 1); }); }); // where the phone is held becomes level after a while
    on(this.#calm, 'change', () => this.#ask());
    on(c, 'pointerdown', e => { if (!this.#drag || e.button) return; this.#held = [e.clientX, e.clientY, ...this.#pull]; c.setPointerCapture(e.pointerId); });
    on(c, 'pointermove', e => { const h = this.#held; if (!h) return; this.#pull = [clamp(h[2] + (e.clientX - h[0]) * 0.006, -1.1, 1.1), e.pointerType === 'mouse' ? clamp(h[3] + (e.clientY - h[1]) * 0.005, -0.5, 0.7) : 0]; this.#ask(); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) on(c, n, () => { this.#held = null; this.#ask(); });
  }

  // ---------------------------------------------------------------- for the pages
  set(part) { const next = { ...this.#look, ...part }; for (const k in next) if (!LOOKS[k] || !(next[k] in LOOKS[k])) throw new RangeError('This watch cannot be made: ' + JSON.stringify(part)); this.#look = next; if (this.#now) this.#paint(this.#colours(next)); }
  // v: the room, 0 to 3, and the way between them. d: 0 the watch in its room, 1 close to its strap, 2 to 7 the making, 8 finished, in its room again. No memory: the same v and d, the same picture
  go(v, d = 0) { v = clamp(v, 0, 3); d = clamp(d, 0, 8); if (this.#calm.matches) { v = Math.round(v); d = Math.round(d); } if (v !== this.#to[0] || d !== this.#to[1]) { this.#to = [v, d]; this.#ask(); } }
  get at() { return { v: this.#v, d: this.#d, model: this.#model, rooms: this.#walk.loaded }; }
  drag(on) { this.#drag = !!on; this.#canvas.style.cursor = on ? 'grab' : ''; if (!on) this.#held = null; }
  loupe(box) { this.#box = box; } // the part of the canvas the page shows: left, bottom, width, height in pixels, or null for all of it. Say it before `go`
  place(...at) { if (at.some((v, i) => v !== this.#place[i])) { this.#place = at; this.#ask(); } }
  // A picture of a room, or with a `pose` of the bare watch on a transparent ground. Drawn on the live canvas and put back before the browser paints, so nobody sees it
  async still(width, height, { look, v = this.#v, d = this.#d, pose = null, place = [0, 0, 0.96], beat = 0.5, time = 0, type = 'image/png', quality } = {}) {
    await this.full; while (!this.#walk.has(v)) { this.#to[0] = v; await this.#walk.tend(v); await pause(); } const box = this.#box; this.#box = null; const keep = [this.#look, this.#v, this.#d, this.#pose, this.#pull, this.#beat, this.#spin, this.#model, this.#clock, this.#time, this.#lean, this.#jump];
    this.#v = v; this.#d = d; this.#pose = pose && pad(pose); this.#pull = [0, 0]; this.#beat = beat; this.#spin = 0; this.#clock = SHOWN; this.#time = time; this.#lean = [0, 0]; this.#jump = 0; const size = this.#size; this.#size = [width, height]; if (look) this.set(look); this.#scale(width, height, 1); this.#shoot([width, height], place);
    const c = document.createElement('canvas'); c.width = width; c.height = height; c.getContext('2d').drawImage(this.#canvas, 0, 0); const look2 = keep[0];
    [, this.#v, this.#d, this.#pose, this.#pull, this.#beat, this.#spin, this.#model, this.#clock, this.#time, this.#lean, this.#jump] = keep; this.#size = size; this.set(look2); this.#box = box; this.#fit(); this.#shoot(this.#size);
    return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('No picture'))), type, quality));
  }
  // for the loading screen: draws the canvas as it will be at v, d, so that everything in that picture is on the graphics card. The next go() puts the page's own place back
  async show(v, d = 0) { while (!this.#walk.has(v)) { await this.#walk.tend(v); await pause(); } this.#to = [this.#v, this.#d] = [v, d]; this.#jump = 0; this.#shoot(this.#size); }
  // where the whole watch stands on the page: left, top, right, bottom in parts of the canvas. The tests ask
  bounds() {
    const c = this.#cam, b = [9, 9, -9, -9], p = new THREE.Vector3(); this.#w.updateMatrixWorld(true); c.updateMatrixWorld(true);
    this.#w.traverseVisible(o => { const a = o.isMesh && o.geometry.attributes.position; if (!a) return; for (let k = 0, n = o.isInstancedMesh ? o.count : 1; k < n; k++) for (let i = 0; i < a.count; i += 7) { p.fromBufferAttribute(a, i); if (o.isInstancedMesh) { o.getMatrixAt(k, M4); p.applyMatrix4(M4); } p.applyMatrix4(o.matrixWorld).project(c); const x = p.x / 2 + 0.5, y = 0.5 - p.y / 2; b[0] = min(b[0], x); b[1] = min(b[1], y); b[2] = max(b[2], x); b[3] = max(b[3], y); } }); return b;
  }
  dispose() {
    this.#dead = true; cancelAnimationFrame(this.#raf); clearTimeout(this.#timer); this.#off.forEach(f => f()); this.#walk.dispose(); this.#air.forEach(t => t?.dispose()); this.#photo?.dispose();
    this.#scene.traverse(o => { o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) { m.map?.dispose(); m.dispose(); } }); this.#rt.depthTexture.dispose(); this.#rt.dispose(); this.#half.dispose(); for (const o of [this.#lens, this.#corners]) { o.geometry.dispose(); o.material.dispose(); } this.#r.dispose();
  }
}
