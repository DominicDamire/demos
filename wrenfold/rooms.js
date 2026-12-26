// The four sets the watches stand in, and the ground between them. Millimetres, like the watch: these are small sets on a table, photographed.
// They light themselves: every surface has its own shader with the lamps of its room written in, so the watch's own light and shadows never touch them.
// The walk is Clerkenwell from the pavement down: a yard in the morning, the mail tunnel under it, the covered reservoir beside that, and the lamp store behind the reservoir's last arch.
import * as THREE from './vendor/three.module.min.js';
import { TAU, clamp, mix, smooth, slab, turned } from './shapes.js';
import { HANGS, STANDS, SIZE } from './cases.js';
import { letter } from './letters.js';
import { baked, block as plinth, STONE } from './stands.js';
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
function* yard(k) {
  const { room, light, top, rest: [share, view] } = k.baked, leaf = canopy(); yield; k.keep(light, top, share, view, leaf); Object.assign(k.u, { uBake: { value: light }, uShare: { value: share }, uLeaf: { value: leaf }, uView: { value: view } }); for (const t of [light, share, leaf, view, top]) { k.r.initTexture(t); yield; }
  // walls, paving and sky carry their finished light. uShare: how much of it is sun, so that the tree and the piece can take that part away
  k.add(room, `vec3 c=texture2D(uBake,vU).rgb*2.; float sun=texture2D(uShare,vU).r; c*=1.-sun*(1.-leaves(vP)*disc(vP));`, YARD, { sides: true }); yield;
  plinth(k, 'yard', '');
  k.word({ text: 'YARD', big: 17.5, z: -48, deep: 5 }, YARD, `
    float face=smoothstep(.6,.9,abs(N.z)), worn=n2(vP.xy*.35)*.6+n2(vP.xy*2.1)*.4; N=normalize(N+face*vec3((n2(vP.xy*.05)-.5)*.10,(vP.y-38.)*.030+(n2(vP.xy*.05+5.)-.5)*.10,0.)); // cut from thick sheet, blued like the hands, and a little hollow: the top of a letter shows the ground, its foot the sky
    float roll=n2(vec2(vP.x*5.,vP.y*.22))*.6+n2(vec2(vP.x*13.,vP.y*.5+4.))*.4-.5, heat=n2(vP.xy*.075+2.); vec3 R=reflect(-V,normalize(N+vec3(roll*.05*face,0.,0.))), alb=mix(vec3(.034,.050,.125),mix(vec3(.020,.042,.122),vec3(.052,.040,.118),smoothstep(.45,.95,heat)*.35),face)*(.90+.12*worn+.30*roll*face); // the fire leaves it deep blue, towards violet where it was hotter, and the lines of the rolling show
   
    float sun=leaves(vP); vec3 m=view(R,2.4+worn); vec3 c=m*alb*mix(1.3,3.9,smoothstep(.12,.62,dot(m,vec3(.3,.5,.2))))*mix(1.,.62+.62*smoothstep(47.,30.,vP.y),face)+lit(N,V,SUN,alb*2.4,.30+.10*worn,1.)*vec3(1.,.87,.68)*sun*3.4+alb*vec3(.20,.24,.30);`);
  motes(k, 36, [130, 70, 90], [0, 6, -15], 0.26, [0.60, 0.52, 0.36]);
}

// ---------------------------------------------------------------- the night post: a cast iron mail tunnel, rings and bolts, two wet rails, and one lamp far off
const NIGHT = STONE + VIEW + `
uniform sampler2D uWet; uniform float uLamp; /* how much light its lamps still give */ float flake(vec2 p){ return n2(p*.62+3.)*.86+n2(p*1.7+8.)*.14; } const vec3 LAMP=vec3(-75.6,50.4,-355.), GLOW=vec3(1.,.66,.36), KEY=vec3(-.480,.527,.702);
// damp air: it takes the far end away, and round the lamp it glows. The glow is what the lamp gives to all the air between the eye and the wall
vec3 mist(vec3 c, vec3 P){ vec3 l=P-uEye; float d=length(l); l/=d; vec3 a=LAMP-uEye; float t=dot(a,l), h=sqrt(max(dot(a,a)-t*t,0.)+60.), glow=(atan((d-t)/h)+atan(t/h))/h, thick=.82+.36*n2(vec2(P.x*.012+uTime*.05,P.y*.022+P.z*.006));
  return (mix(c,vec3(.0125,.0185,.027),1.-exp(-pow(max(d-150.,0.)/430.*thick,2.1)))+GLOW*glow*.34*thick*uOn)*uLamp; }`;
function* night(k) {
  const { room, light, top, rest: [view, wet] } = k.baked; k.keep(light, top, view, wet); Object.assign(k.u, { uLamp: { value: 1 }, uBake: { value: light }, uView: { value: view }, uWet: { value: wet } }); for (const t of [light, view, wet, top]) { k.r.initTexture(t); yield; }
  // The iron and the concrete carry their finished light. Live are the running faces of the rails, which mirror the tunnel, and the bulb
  k.add(room, `vec3 c=texture2D(uBake,vU).rgb*.8; float head=abs(vP.x)-30.; if(abs(head)<1.35&&abs(vP.y+32.4)<.6){ vec3 G=normalize(cross(dFdx(vP),dFdy(vP))); G*=sign(G.y); if(G.y>.6){ vec3 M=normalize(vec3((n2(vP.xz*vec2(2.,.05))-.5)*.10,1.,(n2(vP.xz*vec2(3.,.09)+4.)-.5)*.03)); float worn=.35+.65*smoothstep(.25,.6,n2(vP.xz*vec2(1.1,.035)+9.)); c+=worn*(view(reflect(-V,M),2.6)*.9*vec3(.92,.96,1.)+lit(M,V,normalize(LAMP-vP),vec3(.55,.55,.56),.24,1.)*GLOW*.5); } }
    // what the resting camera never sees was not baked and is black: on the way in and out it gets a plain dark iron, and the rings behind that camera lose the glare of its lamps
    float off=smoothstep(10.,45.,length(uEye.xy)); if(off>0.){ float l=max(c.r,max(c.g,c.b)); c*=mix(1.,.3,off*smoothstep(24.,50.,vP.z)); c+=off*(1.-smoothstep(.002,.012,l))*vec3(.020,.027,.036)*(.5+n2(vP.xy*.2+vP.z*.3)); }
    c+=GLOW*1.6*smoothstep(4.6,3.2,length(vP-LAMP)); c=mist(c,vP);`, NIGHT, { sides: true }); yield;
  plinth(k, 'night', 'uniform float uLamp;', { level: 'uLamp' });
  // The water that stands on the floor. The floor under it is finished; this sheet only adds what the water mirrors, and is not there where it is dry
  k.add(sheet(98, 806, 0, -37.9, -287, -PI / 2), `vec2 p=vP.xz, h=vec2(.6,0.); float w=texture2D(uWet,vec2((p.x+60.)/120.,(116.-p.y)/806.)).r+(n2(p*1.3)-.5)*.05, pool=smoothstep(.52,.60,w), damp=smoothstep(.34,.56,w)*.10; if(pool+damp<.004) discard;
    float a=n2(p*.10+uTime*.05), b=n2((p+h)*.10+uTime*.05)-a, e=n2((p+h.yx)*.10+uTime*.05)-a; N=normalize(vec3(b*.05,1.,e*.05)); float nv=max(dot(N,V),0.), F=.02+.98*pow(1.-nv,5.), feet=smoothstep(0.,90.,p.y);
    vec3 s=seen(vP,vec2(b*.10,e*.16),mix(.8,1.8,feet)).rgb*.72+seen(vP,vec2(0.,.006),4.).rgb*.28, l=LAMP-vP; vec3 c=s*F*1.25*pool+seen(vP,vec2(0.),5.).rgb*damp*F*3.+lit(N,V,normalize(l),vec3(0.),.10,0.)*GLOW*.13*uLamp*(pool+damp*1.5); c*=beside(vP)*mix(.55,1.,under(vP,17.));`, NIGHT, { floor: true, glow: true }); yield;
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
vec3 day(vec3 P, vec3 N, vec3 V, vec3 alb, float ro){ vec3 l=HATCH-P; float d=dot(l,l); vec3 c=lit(N,V,normalize(l),alb,ro,0.)*vec3(1.,1.,.94)*15000./(d+2600.); vec3 f=vec3(-70.,74.,60.)-P; c+=lit(N,V,normalize(f),alb,ro,0.)*vec3(.86,.90,.86)*3400./(dot(f,f)+3000.); return c+alb*vec3(.060,.080,.070)*(.95-.45*N.y); }`;
function* reservoir(k) {
  const { room, light } = k.baked; k.keep(light, k.baked.top); k.u.uBake = { value: light }; k.r.initTexture(light); yield; k.r.initTexture(k.baked.top); yield;
  // the walls carry their finished light; only the glitter of the water on them is live
  k.add(room, `vec3 c=texture2D(uBake,vU).rgb*2.; c+=c*vec3(.75,1.,.85)*web(vec2(vP.x+vP.z*.8,vP.y*1.5))*smoothstep(34.,-34.,vP.y)*.7; c=mix(c,vec3(.010,.022,.019),1.-exp(-max(0.,-vP.z-60.)*.0011));`, WATER, { sides: true }); yield;
  plinth(k, 'reservoir', '');
  // calm dark water. What it shows is broken by the swells, drawn out downwards, and lost towards the feet of the visitor, where one looks into the water and not along it
  k.add(sheet(264, 440, 0, -36, -120, -PI / 2), `vec2 p=vP.xz, h=vec2(.7,0.); float w=wave(p), dx=wave(p+h)-w, dz=wave(p+h.yx)-w; float d=length(max(abs(p-uBlock.xy)-uBlock.zw,0.)), side=max(abs(p.x-uBlock.x)-uBlock.z,0.); vec2 n=vec2(dx,dz)*.36; N=normalize(vec3(-n.x,1.,-n.y)); float nv=max(dot(N,V),0.), F=.02+.98*pow(1.-nv,5.);
    vec2 bend=n*vec2(.60,.95)*mix(.18,1.,smoothstep(0.,14.,d)); float feet=smoothstep(-70.,70.,p.y), draw=mix(.002,.009,feet)*mix(.35,1.,smoothstep(0.,10.,d)), lod=mix(.4,1.8,feet); vec3 s=vec3(0.); for(int i=0;i<5;i++){ float q=float(i)-2.; s+=seen(vP,bend+vec2(0.,q*draw),lod).rgb*(.30-.07*abs(q)); }
    vec3 soft=seen(vP,bend,5.2).rgb*.8+seen(vP,bend,3.6).rgb*.2; s=mix(s,mix(max(s,soft),soft,.35),smoothstep(0.,5.,side)); /* a dark opening beside the block is filled by the light beside it: no hard black shapes */ vec3 body=vec3(.0022,.0085,.0062)+vec3(.010,.050,.034)*pools(p)*(1.+web(p*1.1)*.6); vec3 c=mix(body,s*1.10*vec3(.92,1.,.96),clamp(F*1.7+.22*exp(-side*.5)*(1.-feet),0.,1.)*mix(1.,.6,feet)+.26*feet*mine(vP,V)); c*=mix(.55,1.,beside(vP));`, WATER + `
// 1 where the still water would show the watch: only its picture is made easier to see, the water around it stays dark
float mine(vec3 P, vec3 V){ vec3 q=P-uPiece+vec3(-V.x,V.y,-V.z)*(P.z-uPiece.z)/max(V.z,.05); return smoothstep(23.,14.,abs(q.x))*smoothstep(-36.,-27.,q.y)*smoothstep(46.,34.,q.y); }`, { floor: true });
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
uniform sampler2D uBake, uShare; uniform vec3 uThree; uniform vec4 uG[7]; uniform float uL[7]; const vec3 FIRE=vec3(1.,.72,.43);
vec3 warm(vec3 P, vec3 N, vec3 V, vec3 alb, float ro, float me){ vec3 s=vec3(0.); for(int i=0;i<7;i++){ vec3 l=uG[i].xyz-P; float d2=dot(l,l), r=uG[i].w; vec3 L=l/sqrt(d2); float a=max(ro,min(.9,r/sqrt(d2)*.55)); s+=(lit(N,V,L,alb,a,me)+alb*(1.-me)*.10*max(0.,dot(N,L)*.5+.5))*uL[i]*min(1.,r*r/(d2+1.)); } return s*FIRE*3.; }
vec3 mirrored(vec3 P, vec3 R, float ro){ vec3 s=vec3(.020,.011,.007)+vec3(.035,.022,.016)*smoothstep(-.2,.9,R.y); for(int i=0;i<7;i++){ vec3 o=P-uG[i].xyz; float b=dot(o,R); if(b>0.) continue; float d=sqrt(max(dot(o,o)-b*b,0.)), w=uG[i].w*.08-b*ro; s+=mix(vec3(.05,.045,.045),FIRE*vec3(1.5,1.7,2.)*1.25,uL[i])*smoothstep(w,-w,d-uG[i].w); } return s; }`;
function* lamplighter(k) {
  const { room, counter, light, rest: [share] } = k.baked; k.keep(light, share, k.baked.top); Object.assign(k.u, { uG: { value: GLOBES.map(g => new THREE.Vector4(...g)) }, uL: { value: GLOBES.map(() => 1) }, uThree: { value: new THREE.Vector3(1, 1, 1) }, uBake: { value: light }, uShare: { value: share } }); for (const t of [light, share, k.baked.top]) { k.r.initTexture(t); yield; }
  // Walnut panels, the counter and the brass carry their finished light. The second picture says how much of it each group of lamps gives, so they can still be lit one after another
  const STORE = `vec3 store(){ return texture2D(uBake,vU).rgb*2.*max(0.,1.-dot(texture2D(uShare,vU).rgb,1.-uThree)); }`;
  k.add(room, `vec3 c=store();`, LAMPS + STORE, { sides: true }); yield;
  plinth(k, 'lamplighter', LAMPS.replace(STONE, ''), { level: '(.12+.88*dot(uThree,vec3(1./3.)))', polish: `float stone=step(vP.y,-34.87)+step(-34.07,vP.y); vec3 seenIn=mix(mirrored(vP,R,.09)*(.86+.28*n2(vP.xz*.35)),vec3(.020,.010,.006),strap); vec3 brass=vec3(1.,.72,.34); c*=mix(1.75,1.,step(-34.87,vP.y))*mix(1.,.34+.40*smoothstep(0.,2.6,max(abs(vP.x-uBlock.x)-uBlock.z+2.7,abs(vP.z-uBlock.y)-uBlock.w+2.7)),step(.9,N.y)*step(vP.y,-34.87)); /* the lower block stands clear of the dark counter; on its top lies the shade of the upper one */
    c=mix(c+brass*(mirrored(vP,R,.12)*.9+FIRE*(.16+1.1*exp(-pow((vP.x+11.)/7.,2.))+.55*exp(-pow((vP.x-13.)/3.5,2.)))*(.75+.5*n2(vec2(vP.x*.7,vP.y*26.)))*max(N.z,.25)*dot(uThree,vec3(1./3.))),c,stone); /* the brass line shows the lamps behind the visitor */
    c+=stone*(seenIn*F*.17*mix(.38,1.,step(-34.07,vP.y)) /* the upper block stands in the way */ *mix(1.,t.a,.35*here)+lit(N,V,normalize(vec3(-30.,30.,60.)),vec3(0.),.24,0.)*FIRE*.5*dot(uThree,vec3(1./3.)));` });
  k.add(counter, `vec2 p=vP.xz; N=normalize(vec3((n2(p*.11)-.5)*.010,1.,(n2(p*.11+4.)-.5)*.014)); float nv=max(dot(N,V),0.), F=.035+.80*pow(1.-nv,4.6); vec2 bend=N.xz*vec2(.35,.6); vec3 s=seen(vP,bend,1.2).rgb*.55+seen(vP,bend,3.6).rgb*.45; s*=mix(1.,.22,smoothstep(-5.,75.,p.y)); /* it fades towards the visitor, where the words lie on it */ vec3 c=(store()+s*1.35*F)*beside(vP)*mix(.55,1.,under(vP,24.));`, LAMPS + STORE, { floor: true }); yield;
  // opal glass: white glass blown inside clear. Brightest before the flame, dimmer and warmer where one looks along the wall, with the clear skin as a thin line round the edge
  k.add(merge(GLOBES.map(([x, y, z, r], i) => [new THREE.SphereGeometry(r, 64, 48).translate(x, y, z), i])), `int i=int(vTag+.5); float on=0.; vec4 g=vec4(0.); for(int j=0;j<7;j++) if(j==i){ on=uL[j]; g=uG[j]; } float nv=clamp(dot(N,V),0.,1.), rr=sqrt(1.-nv*nv); vec3 o=(vP-g.xyz)/g.w;
    vec3 e=normalize(uEye-g.xyz), side=normalize(cross(vec3(0.,1.,0.),e)); vec2 q=vec2(dot(o,side),dot(o,cross(e,side))); float fl=.985+.015*sin(uTime*7.+vTag*3.)*sin(uTime*3.1+vTag), flame=exp(-dot((q+vec2(0.,.10))*vec2(1.,.86),(q+vec2(0.,.10))*vec2(1.,.86))*3.1), body=pow(nv,.62), cloud=.96+.08*n2(o.xy*2.3+vTag*5.);
    vec3 glow=(mix(vec3(.50,.255,.105),vec3(.98,.68,.385),body)+vec3(.92,.74,.50)*flame)*fl*cloud*mix(.55,1.,smoothstep(-1.02,-.62,o.y))*mix(.90,1.,smoothstep(1.,.2,o.y)); float w=fwidth(rr)*1.2, skin=smoothstep(.955-w,.965+w,rr), lip=smoothstep(.982-w,.992+w,rr); glow*=1.-.24*skin; glow+=vec3(.26,.17,.09)*lip;
    vec3 R=reflect(-V,N); float F=.04+.8*pow(1.-nv,4.6); vec3 cold=vec3(.060,.053,.048)*(.35+.65*(o.y*.5+.5))*(1.-.4*skin)+warm(vP,N,V,vec3(.42,.38,.34),.4,0.)*.30; vec3 c=mix(cold,glow,on)+mirrored(vP+N*g.w*.02,R,.03)*F*mix(.7,.30,on);`, LAMPS); yield;
  // what the lit globes give to the air around them
  k.add(merge(GLOBES.map(([x, y, z, r], i) => [new THREE.PlaneGeometry(r * 6.4, r * 6.4).translate(x, y, z + 2), i])), `int i=int(vTag+.5); float on=0.; vec4 g=vec4(0.); for(int j=0;j<7;j++) if(j==i){ on=uL[j]; g=uG[j]; } float d=length(vP.xy-g.xy)/g.w; vec3 c=FIRE*vec3(1.,.92,.85)*.05*on*pow(max(0.,1.-d/3.2),3.);`, LAMPS, { glow: true });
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

const MAKE = [yard, night, reservoir, lamplighter];
// ---------------------------------------------------------------- the walk. It keeps the room you are in and its neighbours, and gives the others back
export class Walk {
  root = new THREE.Group(); lamp = 1; #r; #rooms = [null, null, null, null]; #ground; #busy = false; #size = [1, 1]; #want = 0; #cam = new THREE.PerspectiveCamera(); #dead = false; #heat; #told; #half = null;
  // heat(object): compiles it and sends it to the graphics card. told(): a room has been finished
  constructor(renderer, { slices, heat, told }) { this.#r = renderer; this.slices = slices; this.#heat = heat; this.#told = told; }
  async #make(i) {
    const group = new THREE.Group(), kept = [], r = this.#r, blank = this.blank ??= new THREE.DataTexture(new Uint8Array(4), 1, 1), u = { uEye: { value: new THREE.Vector3() }, uPiece: { value: new THREE.Vector3() }, uFoot: { value: new THREE.Vector2(HANGS[max(i, 0)].x, -STANDS.axis * SIZE * cos(HANGS[max(i, 0)].at[1])) }, uDim: { value: 1 }, uTime: { value: 0 }, uMirror: { value: 0 }, uLevel: { value: -1e4 }, uOn: { value: 1 }, uSeen: { value: blank }, uSeenM: { value: new THREE.Matrix4() } }; blank.needsUpdate = true;
    const k = { r, u, group, baked: i === 0 ? await baked('yard', 'yard-share', 'yard-view') : i === 1 ? await baked('night', 'night-view', 'night-wet') : i === 2 ? await baked('reservoir') : i === 3 ? await baked('lamplighter', 'lamplighter-share') : null, floors: [], keep: (...a) => kept.push(...a), mirror: null, kept,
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
  // the giant name behind the watch: as wide as the window lets it be, between the menu, whose words end 42 px down, and the top of the strap
  *#set(k) {
    if (!k?.spec) return; const [w, h] = this.#size, high = halfHigh(w, h), s = k.spec, text = s.text, far = (STAND - s.z) / STAND, room = 2 * high * w / h * 0.9, big = min(s.big, high - OVER - (upright(w, h) ? LIFTED + 7 : max(8, 84 * high / h))), key = [big.toFixed(1), room.toFixed(1)].join(); if (k.key === key) return; k.key = key;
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
      if (!k || k.mirror === null || !k.group.visible) continue; const t = this.#seen(k, w, h);
      if (t.width !== w || t.height !== h) t.setSize(w, h);
      c.projectionMatrix.copy(cam.projectionMatrix); if (n > 0) c.projectionMatrix.elements[9] *= -1; /* from below, the picture is shifted the other way: else the lower part of an upright window lies outside it */ c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.position.set(0, 2 * (this.root.position.y + k.group.position.y + k.mirror), cam.position.z); c.updateMatrixWorld(true);
      k.floors.forEach(m => { m.visible = false; }); if (ground) this.#ground.group.visible = false; k.u.uMirror.value = 1; k.u.uLevel.value = k.mirror; k.u.uSeenM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).multiply(k.group.matrixWorld); k.u.uSeen.value = this.blank;
      r.setRenderTarget(t); r.clear(); r.render(scene, c); r.setRenderTarget(null); k.floors.forEach(m => { m.visible = true; }); if (ground) this.#ground.group.visible = true; k.u.uMirror.value = 0; k.u.uSeen.value = t.texture;
    }
  }
  dispose() { this.#dead = true; [...this.#rooms, this.#ground].forEach(k => k && this.#free(k)); }
}
const UP = new THREE.Vector3(0, 1, 0), V1 = new THREE.Vector3(), V2 = new THREE.Vector3();
