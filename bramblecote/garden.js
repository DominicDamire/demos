// One back garden, built in front of you. The API is in README.md. Units are metres.
// x runs from the house (-6) down the garden (6), z from the fence (-4) to the cut edge (4). y = 0 is the patio, the lawn lies PLOT.drop lower.
// Every piece carries its own time in an attribute, the shaders do the rest: making(p) only sets one number.
import * as THREE from 'three';
import { FIRST, PAVING, PLANTING, LAYOUTS, PLOT } from './data.mjs';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, sqrt, hypot, floor, PI } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a * (1 - t) + b * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const LOW = -PLOT.drop, EDGE = -6 + PLOT.patio, DECK = LOW + 0.16;        // EDGE: where the patio ends and the wall stands
// The terrace: top(x) is its surface, level with y = 0 at the house and falling 1 in PLOT.fall to RIM at the wall. Under it slab, bed and sub-base; the steps share out what is left
const FALL = 1 / PLOT.fall, TILT = -Math.atan(FALL), top = x => -(x + 6) * FALL, RIM = top(EDGE), RISE = (PLOT.drop + RIM) / 3, BED = 0.03 + PLOT.bed / 1000, UNDER = BED + PLOT.subBase / 1000, DEEP = LOW - 0.34;
const DPC = PLOT.dpc / 1000;                                              // the damp-proof course, above the terrace at the house
export const BUILD = { top, RIM, RISE, UNDER, DPC, LOW, EDGE }; // for the tests
const DECKED = [2.5, 5.7, -3.7, -0.9];                                    // x0, x1, z0, z1
const FOV = 20, HALF = Math.tan(FOV / 2 * PI / 180);
const lots = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const wave = (x, z) => sin(x * 1.3 + z * 2.1) * 0.5 + sin(x * 2.7 - z * 1.7 + 1) * 0.3 + sin(x * 5.1 + z * 4.3) * 0.2;

// ---------------------------------------------------------------- when things come. T = [leaves, comes, takes, drop]
// built: there at 0, taken away between 0 and 1 (last in, first out), comes back at `b`. old: comes for the drawing, goes at `b`
const built = (b, takes, drop = 0) => [0.04 + 0.52 * (1 - clamp((b - 2) / 4)), b, takes, drop];
const old = (a, b, takes = 0.14, drop = 0) => [a, -b, takes, drop];
const ALWAYS = [9, 0, 1, 0];

// ---------------------------------------------------------------- shaders: added to the standard material of three.js
const NOISE = /* glsl */`
uniform highp sampler3D tNoise;                      // 32 random numbers a side, repeating: one look-up where eight sums were
float noise(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return texture(tNoise,(i+f+.5)/32.).r; }
float fbm(vec3 p){ return noise(p)*.5+noise(p*2.1+7.)*.27+noise(p*4.3+3.)*.15+noise(p*8.9)*.08; }
vec3 bump(vec3 pos, vec3 n, float h, float face){ vec3 sx=dFdx(pos), sy=dFdy(pos), r1=cross(sy,n), r2=cross(n,sx); float det=dot(sx,r1)*face; vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*n-g); }
float fine(vec3 p){ return 1.-smoothstep(.25,.9,length(fwidth(p))); }`;   // small things fade out before they flicker
const MAPS = /* glsl */`
vec3 onto(vec3 pos, vec3 n, vec2 uv, vec3 m, float str){ // a normal map without uv coordinates of its own
  vec3 dx=dFdx(pos), dy=dFdy(pos), a=cross(dy,n), b=cross(n,dx); vec2 ux=dFdx(uv), uy=dFdy(uv); vec3 T=a*ux.x+b*uy.x, B=a*ux.y+b*uy.y; float l=max(dot(T,T),dot(B,B)); if(l<=0.) return n;
  l=inversesqrt(l)*faceDirectionOf; m=m*2.-1.; return normalize(T*l*m.x*str+B*l*m.y*str+n*m.z); }`;
const SPECK = { value: new THREE.Data3DTexture(Uint8Array.from({ length: 32768 }, (r => () => r() * 256)(lots(5))), 32, 32, 32) };
Object.assign(SPECK.value, { format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true });
// a lamp that does not reach a point costs nothing there
const LAMPS = THREE.ShaderChunk.lights_fragment_begin.replace(/(getPointLightInfo[\s\S]*?)(RE_Direct\()/, '$1if(directLight.visible) $2');
const TIME = /* glsl */`
uniform float uP; uniform float uLay;
float come(float t, float a, float d){ return clamp((t-a)/d,0.,1.); }
float shown(vec4 T){ return T.y<0. ? come(uP,T.x,T.z)*(1.-come(uP,-T.y,T.z)) : uP<1. ? 1.-come(uP,T.x,T.z*1.4) : come(uP,T.y,T.z); }`;
const VERT = {                                       // block: a box of any size with the same soft edge everywhere. root: grows out of, or drops onto, its root
  block: ['attribute vec4 aT,aX; attribute vec3 aSize,aIn; varying vec3 vL,vW,vSz,vNl; varying float vSeed;', 'vec3 local=position*aSize+aIn*min(vec3(1.),aSize*24.);', 'vec3 root=instanceMatrix[3].xyz;', 'vL=local; vSz=aSize; vNl=normal; vSeed=aX.x;'],
  root: ['attribute vec4 aT,aX; attribute vec3 aRoot; varying vec3 vL,vW; varying float vSeed,vAo;', 'vec3 local=position;', 'vec3 root=aRoot;', 'vL=local; vSeed=aX.w;'],
};
const place = kind => /* glsl */`${VERT[kind][1]} ${VERT[kind][2]} ${VERT[kind][3]}
  float k=shown(aT)${kind === 'block' ? '; k=min(k,clamp((uLay*1.3-aX.y)/.3,0.,1.));' : '*clamp((uLay*1.3-fract(vSeed*7.)*.9)/.4,0.,1.);'} float e=1.-(1.-k)*(1.-k)*(1.-k);
  float gone=k<=0.?0.:1., size=aT.w>0.?smoothstep(0.,.3,k):e;
  vec4 wp=instanceMatrix*vec4(local,1.); wp.xyz=root+(wp.xyz-root)*size*gone; wp.y+=aT.w*(1.-e); vW=wp.xyz;`;
function patch(mat, kind, surf = '', uni, o = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni, o.map, { tNoise: SPECK });
    if (kind) {
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${TIME}\n${VERT[kind][0]}`)
        .replace('#include <begin_vertex>', `vec3 transformed=position; ${place(kind)}`)
        .replace('#include <project_vertex>', 'vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;')
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition=wp;');
      if (o.soft) s.vertexShader = s.vertexShader.replace('#include <defaultnormal_vertex>', // leaves are lit as the round thing they are part of
        'mat3 im=mat3(instanceMatrix); vec3 mid=(instanceMatrix*vec4(0.,.6,0.,1.)).xyz-aX.xyz; float ml=length(mid); vec3 transformedNormal=normalize(viewMatrix*vec4(normalize(im*vec3(0.,.1,1.))*.35+(ml>1e-3?mid/ml:vec3(0,1,0))+vec3(0.,.25,0.),0.)).xyz; vAo=ml;');
    } else if (o.vert) s.vertexShader = o.vert(s.vertexShader);
    if (!surf) return;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uP,uDusk; varying vec3 vL,vW; ${kind === 'block' ? 'varying vec3 vSz,vNl;' : ''} ${kind ? 'varying float vSeed;' : ''} ${o.soft ? 'varying float vAo;' : ''} ${o.head || ''} uniform sampler2D tC,tN; uniform vec3 tMean;\n${NOISE}\n${MAPS.replace('*faceDirectionOf', '')}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n float hgt=0., rgh=roughness; vec3 tan3=vec3(.5,.5,1.); vec2 tuv=vec2(0.); float tStr=0.; vec3 c=diffuseColor.rgb; ${surf} diffuseColor.rgb=c;`)
      .replace('#include <lights_fragment_begin>', LAMPS).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rgh;')
      .replace('#include <normal_fragment_maps>', o.soft ? '' : 'normal=bump(-vViewPosition,normal,hgt,faceDirection); if(tStr>0.) normal=onto(-vViewPosition,normal,tuv,tan3,tStr);');
    if (o.soft) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;');
    if (o.glow) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', o.glow);
  };
  mat.customProgramCacheKey = () => [o.key, kind, surf.length, surf.slice(-60)].join();
  return mat;
}
const SURF = {
  stone: `vec3 an=abs(vNl); vec2 fc=an.y>.6?vL.zx:an.x>.6?vL.zy:vL.xy; tuv=fc*.55*(vSeed>.5?1.:-1.)+vec2(vSeed*7.3,vSeed*3.9); vec3 tx=texture2D(tC,tuv).rgb/tMean; tan3=texture2D(tN,tuv*2.).xyz; tStr=.16;
    float n=fbm(vW*2.6+vSeed*31.), f=fine(vW*70.); c*=mix(vec3(1.),tx,1.5)*(.86+.26*n); c=mix(c,c*vec3(1.10,.95,.78),smoothstep(.48,.75,noise(vW*1.7+vSeed*53.))*.5); c*=1.+f*.13*(noise(vW*80.)-.5); hgt=f*.0006*noise(vW*70.); rgh=.74+.18*n;`,
  smoothstone: `float n=fbm(vW*2.+vSeed*31.); c*=.93+.13*n; c*=1.+fine(vW*90.)*.10*(noise(vW*95.)-.5); rgh=.46+.14*n;`,
  brick: `float n=fbm(vW*9.+vSeed*31.), f=fine(vW*60.); c*=.84+.32*n; c=mix(c,c*.62,smoothstep(.60,.80,noise(vW*6.+vSeed*77.))*.35); hgt=f*.0022*noise(vW*62.); rgh=.92;`,
  wood: `vec3 q=vL, an=abs(vNl); if(vSz.y>max(vSz.x,vSz.z)){ q=vL.yxz; an=an.yxz; } else if(vSz.z>vSz.x){ q=vL.zyx; an=an.zyx; } tuv=(an.y>.6?q.xz:q.xy)*vec2(.8,1.5)+vec2(vSeed*17.,vSeed*5.7); if(an.x>.6) tuv=q.yz*2.; vec3 tx=texture2D(tC,tuv).rgb/tMean; tan3=texture2D(tN,tuv).xyz; tStr=.8;
    c*=mix(vec3(1.),tx,.9)*(.90+.2*noise(q*vec3(1.4,9.,9.)+vSeed*9.)); if(an.x>.6){ vec2 rc=q.yz-vec2(vSeed-.5,-.35-.5*fract(vSeed*7.))*.16; float rr=length(rc)+.003*noise(vec3(q.yz*45.,vSeed)); c*=.74+.15*sin(rr*1150.)*fine(vec3(rr*300.,0.,0.))-.12*smoothstep(.55,.8,noise(vec3(atan(rc.y,rc.x)*14.,rr*6.,vSeed*9.))); } rgh=.70+.15*tx.g;`,
  plain: `c*=.96+.08*noise(vW*40.);`,
  leaf: `c*=mix(.42,1.12,smoothstep(.0,.42,vAo))*(.80+.42*fract(vSeed*13.)); c=mix(c,c*vec3(1.25,1.12,.62),fract(vSeed*29.)*.28); c*=mix(.70,1.12,clamp(vL.y,0.,1.)); rgh=.72;`,
  leafy: `c*=mix(.42,1.12,smoothstep(.0,.42,vAo))*(.80+.42*fract(vSeed*13.)); c=mix(c,c*vec3(1.25,1.12,.62),fract(vSeed*29.)*.28); c*=mix(.70,1.12,clamp(vL.y,0.,1.)); rgh=.62;
    float lf=1.-smoothstep(.04,.22,fwidth(vL.y)), ax=abs(vL.x); c*=1.+lf*(.10*sign(vL.x)+.10*sin((vL.y-ax*.9)*46.)*smoothstep(.02,.08,ax)); c=mix(c,c*vec3(1.35,1.3,1.1),lf*(1.-smoothstep(.015,.045,ax)));`, // midrib and veins, once near enough
  bloom: `float br=length(vL.xz)*2.; c*=mix(.62,1.12,smoothstep(0.,.42,vAo+.18))*(.86+.3*fract(vSeed*13.)); c*=mix(.72,1.10,smoothstep(.15,1.,br)); c=mix(vec3(.50,.33,.05),c,smoothstep(.14,.30,br)); rgh=.7;`,
  pad: `vec2 pe=(.5-abs(vL.xz/vSz.xz))*vSz.xz; float pa=smoothstep(0.,vSz.y,pe.x)*smoothstep(0.,vSz.y,pe.y); diffuseColor.a=.55*pa*pa; c=vec3(.03,.028,.02);`, // the soft dark where a thing meets the ground. height: how wide it fades
  round: `c*=.8+.4*fbm(vW*14.); rgh=.85; hgt=.004*noise(vW*40.)*fine(vW*30.);`,
  // the ground: tired grass, clay where it is dug, topsoil; on the cut sides the layers lie where they always lay
  ground: `float n=fbm(vW*1.5), f1=noise(vW*7.); vec3 gn=abs(normalize(cross(dFdx(vW),dFdy(vW)))); vec2 g=gn.y>.72?vW.xz:gn.x>gn.z?vW.zy:vW.xy; /* cut faces take the soil from the side, or it smears into planks */ vec3 dirt=texture2D(tSoil,g*.62).rgb*vec3(.80,1.02,1.45)*1.05, clay=texture2D(tClay,g*.42).rgb*vec3(.74,.86,1.02)*(.78+.4*n);
    if(vSide>.5){ vec2 h=abs(vNs.z)>.5?vec2(vW.x,vW.y):vec2(vW.z+3.,vW.y); tuv=h*.62; float wob=.05*sin(vW.x*1.3+vW.z)+.06*f1, d=vH.x-.36+wob-vW.y; vec3 sub=texture2D(tC,tuv).rgb, top=texture2D(tSoil,h*.8).rgb*vec3(.42,.46,.55); tan3=texture2D(tN,tuv).xyz; tStr=1.1;
      sub=mix(sub*vec3(.62,.55,.50),sub*vec3(.80,.76,.72),smoothstep(.35,.85,d+.3*n)); c=mix(top,sub,smoothstep(-.05,.07,d));                 // dark topsoil, then subsoil, a little paler further down
      vec2 sg=h/.21, id=floor(sg), sr=fract(sin(vec2(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3))))*43758.5453), sq=sg-id-.3-.4*sr; float sz=fract(sr.x*17.+sr.y*31.);        // a few stones sit in it
      sq=mat2(.8,.6,-.6,.8)*sq*vec2(1.,1.5); float st=smoothstep(0.,.05,.07+.17*sz-length(sq)-.05*f1)*step(.62,fract(sr.x*7.3+sr.y*3.1))*smoothstep(-.12,.1,d); c=mix(c,mix(vec3(.13,.115,.095),vec3(.30,.27,.22),sz)*(.75+.5*n)*(1.+1.2*sq.y),st); tStr*=1.-.7*st; hgt=.012*st;
      if(vState.x<.5) c=mix(c,vec3(.10,.13,.04),smoothstep(.05,.015,vTop-vW.y+.03*f1)); else if(vState.y>.5&&vW.y>vH.y-.02) c=top; rgh=.95; }
    else { tuv=g*.5; vec3 old=texture2D(tTired,g*.36).rgb*vec3(1.05,1.,.85); old=mix(old,clay*.85,smoothstep(.58,.76,noise(vW*1.6+11.)+.18*(f1-.5))); c=mix(old,clay,vState.x); c=mix(c,dirt,vState.y); tan3=mix(mix(texture2D(tTiredN,g*.36).xyz,texture2D(tClayN,g*.42).xyz,vState.x),texture2D(tSoilN,g*.62).xyz,vState.y); tStr=1.2; hgt=.010*f1; rgh=.96; }`,
  // loose stuff: spread behind a ragged front
  sheet: `float q=(uAxis<.5?(vL.x+.5):(vL.z+.5)); q+=.07*(noise(vW*5.)-.5)+.03*(noise(vW*17.)-.5); float d=uTime.w; bool on=uP<1.?uP<mix(uTime.x,uTime.x+.2,1.-q):uP>mix(uTime.y,uTime.z,q); if(!on) discard;
    tuv=(abs(vN.y)>.5?vW.xz:abs(vN.x)>.5?vW.zy:vW.xy)*uGrain; vec3 tx=texture2D(tC,tuv).rgb/tMean; tan3=texture2D(tN,tuv).xyz; tStr=uGrain<1.?.3:1.3; c*=mix(vec3(1.),tx,uGrain<1.?.12:.95)*(.88+.24*noise(vW*2.)); if(uGrain<1.) c*=.9+.2*noise(vW*vec3(60.,60.,14.)); rgh=.95;`,
  turf: `if(vK<=0.) discard; if(uShape.w>0.){ if(length(vG-uShape.xy)>uShape.w) discard; } if(vG.x>${(DECKED[0] - .06).toFixed(2)}&&vG.y<${(DECKED[3] + .06).toFixed(2)}) discard;
    float n=noise(vec3(vG*2.,vSeed)); tuv=vG*.9; vec3 tx=texture2D(tC,tuv).rgb/tMean; tan3=texture2D(tN,tuv).xyz; tStr=1.; c=vec3(.115,.200,.040)*(.82+.32*n)*mix(vec3(1.),tx,.8)*(1.+.12*vStripe)*(.97+.06*fract(vSeed*7.7)); if(!gl_FrontFacing) c=vec3(.10,.066,.042)*(.5+.6*tx.g); rgh=.92;`,
};

// ---------------------------------------------------------------- lists of pieces, one draw call each
const tint = new THREE.Color(), rgb = c => { tint.set(c); return [tint.r, tint.g, tint.b]; };
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = V(1, 1, 1), AT = V(), D = V();
export class Pieces {
  m = []; t = []; x = []; r = []; s = []; c = [];
  constructor(rnd) { this.rnd = rnd; }
  tone(c, vary = 0.08) { const k = 1 + (this.rnd() - 0.5) * 2 * vary; const v = Array.isArray(c) && typeof c[0] !== 'number' ? c[floor(this.rnd() * c.length)] : c; (typeof v === 'number' || typeof v === 'string' ? rgb(v) : v).forEach(q => this.c.push(q * k)); }
  // a block: middle, size, colour, T, more = { ry, rz, order, vary }
  block([x, y, z], [a, b, d], c, T, o = {}) {
    Q.setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)); M4.compose(AT.set(x, y, z), Q, S.set(1, 1, 1)); this.m.push(...M4.elements);
    this.s.push(a, b, d); this.t.push(...T); this.x.push(this.rnd(), o.order || 0, 0, 0); this.tone(c, o.vary); return this;
  }
  // a leaf, stick or bead: foot, direction, width, length, thickness; mid: the middle of what it belongs to; root: where it grows from
  leaf([x, y, z], dir, w, l, c, T, mid, root, o = {}) {
    D.set(...dir).normalize(); Q.setFromUnitVectors(UP, D); Q2.setFromAxisAngle(UP, o.roll ?? this.rnd() * TAU); Q.multiply(Q2);
    M4.compose(AT.set(x, y, z), Q, S.set(w, l, o.d ?? w)); this.m.push(...M4.elements); this.r.push(...root); this.t.push(...T); this.x.push(...mid, this.rnd()); this.tone(c, o.vary); return this;
  }
  mesh(geo, mat, kind, depth, o = {}) {
    const n = this.m.length / 16, g = geo.clone(), add = (k, a, s) => g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), s));
    add('aT', this.t, 4); add('aX', this.x, 4); kind === 'block' ? add('aSize', this.s, 3) : add('aRoot', this.r, 3);
    const m = new THREE.InstancedMesh(g, mat, n); m.instanceMatrix.array.set(this.m); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.c), 3);
    m.frustumCulled = false; m.castShadow = o.cast ?? true; m.receiveShadow = true; m.customDepthMaterial = depth; return m;
  }
}
function softBox(b) {                                // corners at ±.5, aIn pulls the faces in by the width of the edge
  const p = [], n = [], q = [], ix = [], face = (v, nor) => { const o = p.length / 3; v.forEach(([c, i]) => { p.push(...c.map(x => x * 0.5)); q.push(...i.map((x, j) => -x * c[j] * b)); n.push(...nor); }); for (let i = 2; i < v.length; i++) ix.push(o, o + i - 1, o + i); };
  const turn = (v, nor) => { const P = v.map(([c, i]) => V(...c.map((x, j) => x * (1 - i[j] * 0.1)))); return P[1].clone().sub(P[0]).cross(P[2].clone().sub(P[0])).dot(V(...nor)) < 0 ? v.reverse() : v; };
  const put = (v, nor) => face(turn(v, nor), nor), H = Math.SQRT1_2, K = 1 / sqrt(3), I = a => [0, 1, 2].map(j => (j === a ? 0 : 1));
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const u = (a + 1) % 3, w = (a + 2) % 3, at = (x, y) => { const c = []; c[a] = s; c[u] = x; c[w] = y; return c; }, nor = [0, 0, 0]; nor[a] = s;
    put([[at(-1, -1), I(a)], [at(1, -1), I(a)], [at(1, 1), I(a)], [at(-1, 1), I(a)]], nor);
    for (const r of [-1, 1]) { const c = z => { const v = []; v[a] = z; v[u] = s; v[w] = r; return v; }, k = [0, 0, 0]; k[u] = s * H; k[w] = r * H; put([[c(-1), I(u)], [c(1), I(u)], [c(1), I(w)], [c(-1), I(w)]], k); }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) put([0, 1, 2].map(a => [[x, y, z], I(a)]), [x * K, y * K, z * K]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aIn', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix); return g;
}
const shape = (p, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
const GEO = {
  leaf: () => shape([0, 0, 0, -0.42, 0.28, 0.1, 0.42, 0.28, 0.1, -0.36, 0.62, 0.12, 0.36, 0.62, 0.12, 0, 1, -0.05], [0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]),
  bloom: () => { const p = [], ix = []; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, at = (r, w, y) => p.push(cos(a) * r - sin(a) * w, y, sin(a) * r + cos(a) * w), o = i * 4; at(0, 0, 0); at(0.36, 0.2, 0.24); at(0.36, -0.2, 0.24); at(0.5, 0, 0.2); ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } return shape(p, ix); }, // five petals, open upwards
  plume: () => new THREE.LatheGeometry([[0, -0.5], [0.42, -0.22], [0.34, 0.15], [0, 0.5]].map(p => new THREE.Vector2(...p)), 5),
  pad: () => new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2),
  blade: () => shape([-0.5, 0, 0, 0.5, 0, 0, -0.42, 0.42, 0.06, 0.42, 0.42, 0.06, -0.28, 0.78, 0.24, 0.28, 0.78, 0.24, 0, 1, 0.52], [0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6]),
  grass: () => shape([-0.5, 0, 0, 0.5, 0, 0, 0, 1, 0.3], [0, 1, 2]),
  bead: () => new THREE.IcosahedronGeometry(0.5, 1),
  core: () => new THREE.IcosahedronGeometry(0.5, 3),
  stick: () => { const g = new THREE.CylinderGeometry(0.42, 0.5, 1, 9, 1); g.translate(0, 0.5, 0); return g; },
  pot: () => new THREE.LatheGeometry([[0, 0], [0.34, 0], [0.36, 0.03], [0.46, 0.86], [0.5, 0.88], [0.5, 1], [0.44, 1], [0.42, 0.86], [0, 0.84]].map(p => new THREE.Vector2(...p)), 40),
};

// ---------------------------------------------------------------- the garden, piece by piece
const COLOUR = {
  sandstone: ['#c7b08c', '#bfa684', '#d2bf9d', '#b59d7f', '#c9b9a0', '#ad9a83'], porcelain: ['#a3a7a6', '#9b9f9f', '#abaeac'], brick: ['#96503a', '#7f4232', '#a65f45', '#8a4b3b', '#6f3c31'],
  house: ['#a0634a', '#985a43', '#a86e53', '#8f5441', '#a4684f', '#875041'], cedar: ['#b07a4c', '#a26d42', '#bd8a5a', '#97643d'], oak: ['#a98a62', '#9b7d57', '#b39670'], deck: ['#9c7c5a', '#8f7050', '#a88866'],
};
const inRect = (x, z, [a, b, c, d], m = 0) => x > a - m && x < b + m && z > c - m && z < d + m;

export function paving(b, style, [x0, x1, z0, z1], y, t0, t1, rnd, falls = false) {      // courses go from the house outwards, the picture of a hand laying row after row
  const lay = (a0, a1, c0, c1) => {
    a0 = max(a0, x0); a1 = min(a1, x1); c0 = max(c0, z0); c1 = min(c1, z1); if (a1 - a0 < 0.035 || c1 - c0 < 0.035) return;
    const order = ((a0 - x0) + (c0 - z0) / (z1 - z0) * 0.6) / (x1 - x0 + 0.6), j = { brick: 0.004, porcelain: 0.005, sandstone: 0.008 }[style], th = { brick: 0.05, porcelain: 0.02, sandstone: 0.03 }[style];
    b.block([(a0 + a1) / 2, y + (falls ? top((a0 + a1) / 2) : 0) - th / 2 + (rnd() - 0.5) * 0.002, (c0 + c1) / 2], [a1 - a0 - j, th, c1 - c0 - j], COLOUR[style], built(t0 > 2.5 || order < 0.68 ? mix(t0, t1, order) : 3.03 + (order - 0.68) * 0.75, 0.10, 0.7), { order, rz: falls ? TILT : 0, vary: style === 'porcelain' ? 0.03 : 0.07 });
  };
  if (style === 'brick') {                            // herringbone, 200 x 100
    const w = 0.1; for (let i = -90; i < 90; i++) for (let j = -90; j < 90; j++) { const k = ((i - j) % 4 + 4) % 4, x = x0 + i * w, z = z0 + j * w; if (k === 0) lay(x, x + 2 * w, z, z + w); if (k === 3) lay(x, x + w, z, z + 2 * w); }
    return;
  }
  let x = x0, row = 0;
  while (x < x1 - 0.02) {
    const d = style === 'porcelain' ? 0.6 : [0.6, 0.45, 0.6, 0.3][row % 4], end = x1 - x - d < 0.12 ? x1 : x + d; let z = z0 - (style === 'porcelain' ? (row % 3) * 0.3 : rnd() * 0.5);
    while (z < z1) { const w = style === 'porcelain' ? 0.9 : [0.9, 0.6, 0.6, 0.45][floor(rnd() * 4)]; lay(x, end, z, z1 - z - w < 0.14 ? z1 : z + w); z += w; if (z1 - z < 0.14) break; }
    x = end; row++;
  }
}
// a face of stretcher bond. along: 'z' or 'x'; at: where the face is; out: which way it looks
function bricks(b, along, at, out, from, to, y0, y1, colour, time, holes = [], pitch = 0.075) {
  const L = 0.225, n = Math.round((y1 - y0) / pitch), th = 0.1;
  for (let r = 0; r < n; r++) for (let a = from - (r % 2) * L / 2; a < to - 0.01; a += L) {
    let parts = [[max(a, from), min(a + L, to)]]; const y = y0 + (r + 0.5) * (y1 - y0) / n;
    for (const [h0, h1, k0, k1] of holes) if (y > k0 && y < k1) parts = parts.flatMap(([p, q]) => [[p, min(q, h0)], [max(p, h1), q]]).filter(([p, q]) => q > p);
    for (const [p, q] of parts) if (q - p > 0.03) { const m = (p + q) / 2, l = q - p - 0.010, h = (y1 - y0) / n - 0.010, T = time(r / n, (m - from) / (to - from)); b.block(along === 'z' ? [at - out * th / 2, y, m] : [m, y, at - out * th / 2], along === 'z' ? [th, h, l] : [l, h, th], colour, T, { vary: 0.12 }); }
  }
}

// turf comes in rolls of 2.44 by 0.41 m, laid like brickwork: every other row starts with half a roll
export function rolls([x0, x1, z0, z1]) {
  const n = Math.round((z1 - z0) / 0.41), w = (z1 - z0) / n, out = [];
  for (let i = 0; i < n; i++) for (let a = x0 - (i % 2) * 1.22; a < x1 - 0.01; a += 2.44) { const x = max(a, x0); out.push({ row: i, x, z: z0 + i * w, l: min(a + 2.44, x1) - x, w }); }
  return out;
}

function plan(layout) {                              // where lawn, beds and stepping stones lie
  const beds = [[EDGE + 0.42, 2.3, -3.82, layout === 'lawn' ? -2.25 : -2.0], [5.05, 5.9, -0.7, 3.9], [EDGE + 0.42, 5.0, 3.12, 3.9]];
  const lawn = layout === 'lawn' ? { rect: [-0.95, 4.95, -2.1, 3.0] } : layout === 'round' ? { rect: [-0.75, 3.35, -1.0, 3.1], disc: [1.3, 1.05, 2.0] } : null;
  const steps = layout === 'gravel' ? [[-0.55, -0.35], [0.2, -0.75], [0.95, -1.15], [1.75, -1.55]] : [[-0.6, -1.72], [0.12, -1.72], [0.84, -1.72], [1.56, -1.72], [2.2, -1.72]];
  const onLawn = (x, z, m = 0) => lawn && !inRect(x, z, DECKED, 0.06 + m) && (lawn.disc ? hypot(x - lawn.disc[0], z - lawn.disc[1]) < lawn.disc[2] - m : inRect(x, z, lawn.rect, -m));
  const landing = [EDGE + 0.72, EDGE + 1.32, -1.0, 0.8];
  const free = (x, z, m) => !inRect(x, z, DECKED, m) && !inRect(x, z, landing, m) && !inRect(x, z, [EDGE - 1, EDGE + 0.4, -4, 4], m) && !steps.some(([a, c]) => abs(x - a) < 0.33 + m && abs(z - c) < 0.26 + m) && !onLawn(x, z, -m);
  return { beds, lawn, steps, onLawn, landing, free };
}

// ---------------------------------------------------------------- plants
const PAL = {
  cottage: { green: ['#4f7a35', '#5d8a3f', '#3f6a33', '#6a9147'], flower: ['#7a5bb0', '#b7527f', '#e9e4ee', '#6a6fc2', '#d98fae'], grass: ['#a7a45a', '#8fa050', '#c2b06a'], tree: ['#6d9a3e', '#7da84a', '#5c8a38'] },
  green: { green: ['#2f5c33', '#3b6b38', '#4a7a3c', '#28502f'], flower: ['#eef0e6', '#dfe8c8', '#f4f4ee'], grass: ['#6f9a48', '#87ab55', '#5d8a42'], tree: ['#4f8238', '#5f9242', '#447434'] },
  dry: { green: ['#7e8f68', '#93a17c', '#6c8058', '#a0a886'], flower: ['#d9b23c', '#6f78bd', '#8a5fa8', '#e3d9b0'], grass: ['#cdb678', '#d8c48a', '#b89f60', '#c7a963'], tree: ['#879a6c', '#97a87c', '#76895e'] },
};
class Planter {
  constructor(p, pal, rnd, dense) { Object.assign(this, p); this.pal = pal; this.rnd = rnd; this.dense = dense; }
  T(x) { return built(4.42 + 0.34 * clamp((x + 6) / 12) + this.rnd() * 0.08, 0.16); }
  cloud(mid, [rx, ry, rz], n, w, l, col, T, root, core = '#1c3018') { // leaves on a rounded body
    this.cores.leaf([mid[0], mid[1], mid[2]], [0, 1, 0], rx * 1.66, ry * 1.66, core, T, mid, root, { d: rz * 1.66, roll: 0 });
    n = floor(n * this.dense); const rnd = this.rnd;
    for (let i = 0; i < n; i++) { const u = 1 - 2 * (i + 0.5) / n, a = i * 2.39996 + rnd(), s = sqrt(1 - u * u), d = [s * cos(a), u, s * sin(a)], k = 0.78 + rnd() * 0.24;
      this.leaves.leaf([mid[0] + d[0] * rx * k, mid[1] + d[1] * ry * k, mid[2] + d[2] * rz * k], [d[0] + (rnd() - 0.5) * 1.5, d[1] + rnd() * 0.9, d[2] + (rnd() - 0.5) * 1.5], w * (0.7 + rnd() * 0.6), l * (0.7 + rnd() * 0.6), col, T, mid, root); }
  }
  ball(x, y, z, r, col = this.pal.green, T = this.T(x)) { this.cloud([x, y + r * 0.92, z], [r, r, r], 2300 * r * r + 160, 0.035, 0.055, col, T, [x, y, z]); }
  mound(x, y, z, r, h, flower, T = this.T(x)) {
    const g = this.pal.green[floor(this.rnd() * this.pal.green.length)]; this.cloud([x, y + h * 0.42, z], [r, h * 0.55, r], 900 * r + 60, 0.045, 0.085, [g, g, this.pal.green[0]], T, [x, y, z]);
    if (flower) for (let i = 0, n = 90 * r + 12; i < n; i++) { const a = this.rnd() * TAU, q = sqrt(this.rnd()), s = 0.028 + this.rnd() * 0.03; this.blooms.leaf([x + cos(a) * q * r, y + h * (0.47 + 0.58 * sqrt(1 - q * q * 0.9)), z + sin(a) * q * r], [cos(a) * q, 0.9, sin(a) * q], s * 1.35, s * 0.9, flower, T, [x, y, z], [x, y, z]); }
  }
  tuft(x, y, z, h, col = this.pal.grass, plume = true, T = this.T(x)) {
    const n = floor((70 + h * 60) * this.dense), c = col[floor(this.rnd() * col.length)], mid = [x, y - h * 0.1, z];
    for (let i = 0; i < n; i++) { const a = this.rnd() * TAU, t = 0.12 + 0.65 * this.rnd() ** 1.4; this.blades.leaf([x + cos(a) * 0.05, y, z + sin(a) * 0.05], [cos(a) * t, 1, sin(a) * t], 0.011 + h * 0.006, h * (0.6 + this.rnd() * 0.45), c, T, mid, [x, y, z], { roll: PI / 2 - a + (this.rnd() - 0.5), d: h * (0.5 + this.rnd() * 0.5) }); }
    if (plume) for (let i = 0; i < 12; i++) { const a = this.rnd() * TAU, t = 0.1 + this.rnd() * 0.28, d = V(cos(a) * t, 1, sin(a) * t).normalize(), l = h * (0.95 + this.rnd() * 0.3); this.sticks.leaf([x, y, z], d.toArray(), 0.006, l, '#b9a467', T, mid, [x, y, z]); this.plumes.leaf([x + d.x * l * 0.86, y + d.y * l * 0.86, z + d.z * l * 0.86], d.toArray(), 0.028, h * 0.32, '#d3bd86', T, mid, [x, y, z]); }
  }
  spires(x, y, z, r, h, flower, T = this.T(x)) {
    this.cloud([x, y + h * 0.18, z], [r, h * 0.26, r], 260 * r + 40, 0.03, 0.09, this.pal.green, T, [x, y, z]);
    for (let i = 0, n = floor(70 * r + 5); i < n; i++) { const a = this.rnd() * TAU, q = sqrt(this.rnd()) * r, X = x + cos(a) * q, Z = z + sin(a) * q, l = h * (0.72 + this.rnd() * 0.34), dx = cos(a) * q * 0.5, dz = sin(a) * q * 0.5; this.sticks.leaf([X, y, Z], [dx, l, dz], 0.007, l, '#61783f', T, [x, y, z], [x, y, z]);
      for (let j = 0; j < 17; j++) { const t = 0.46 + j / 17 * 0.54, s = 0.040 * (1.3 - t * 0.8), b = j * 2.4, u = 0.013 * (1.5 - t); this.blooms.leaf([X + dx * t + cos(b) * u, y + l * t, Z + dz * t + sin(b) * u], [cos(b), 0.35, sin(b)], s, s * 0.9, flower, T, [x, y, z], [x, y, z]); } }
  }
  globes(x, y, z, h, flower, T = this.T(x)) {        // alliums
    for (let i = 0; i < 6; i++) { const a = this.rnd() * TAU, q = this.rnd() * 0.24, X = x + cos(a) * q, Z = z + sin(a) * q, l = h * (0.75 + this.rnd() * 0.35), s = 0.05 + this.rnd() * 0.018; this.sticks.leaf([X, y, Z], [0, 1, 0], 0.009, l, '#6f8a4a', T, [x, y, z], [x, y, z]);
      for (let j = 0; j < 46; j++) { const u = 1 - 2 * (j + 0.5) / 46, b = j * 2.4, w = sqrt(1 - u * u); this.blooms.leaf([X + cos(b) * w * s * 0.8, y + l + u * s * 0.8, Z + sin(b) * w * s * 0.8], [cos(b) * w, u, sin(b) * w], 0.026, 0.03, flower, T, [X, y + l, Z], [x, y, z]); } }
  }
  fern(x, y, z, r, col = this.pal.green, T = this.T(x)) {
    for (let i = 0; i < 13; i++) { const a = i / 13 * TAU + this.rnd() * 0.4, up = 0.7 + this.rnd() * 0.7, l = r * (0.8 + this.rnd() * 0.4), c = col[floor(this.rnd() * col.length)];
      for (let j = 1; j < 11; j++) { const t = j / 11, px = x + cos(a) * l * t, pz = z + sin(a) * l * t, py = y + up * l * (t - t * t * 0.72), w = l * 0.30 * sin(PI * (0.15 + t * 0.82)); for (const s of [-1, 1]) this.leaves.leaf([px, py, pz], [-sin(a) * s + cos(a) * 0.6, 0.12, cos(a) * s + sin(a) * 0.6], l * 0.10, w, c, T, [x, y - r * 0.4, z], [x, y, z]); } }
  }
  tree(x, y, z, h, r, col = this.pal.tree, T = this.T(x), stems = 3, bark = '#cfc8ba') {
    const root = [x, y, z], rnd = this.rnd, limb = (p, d, l, w, dep) => {
      let q = p.clone(), v = d.clone(); for (let i = 0; i < 3; i++) { const s = l / 3, e = q.clone().addScaledVector(v, s); this.sticks.leaf(q.toArray(), v.toArray(), w * (1 - i * 0.18), s * 1.03, bark, T, [q.x - 0.1, q.y, q.z], root, { vary: 0.12 }); q = e; v.add(V((rnd() - 0.5) * 0.28, 0.10, (rnd() - 0.5) * 0.28)).normalize(); if (dep < 2 && i > 0) for (let k = 0; k < 2; k++) { const a = rnd() * TAU; limb(q, V(cos(a) * 0.85, 0.75, sin(a) * 0.85).normalize(), l * 0.5, w * 0.5, dep + 1); } }
      if (dep) tips.push(q); }, tips = [];
    for (let i = 0; i < stems; i++) { const a = i / stems * TAU + 0.5, t = stems > 1 ? 0.20 : 0.02; limb(V(x + cos(a) * 0.05 * stems / 3, y, z + sin(a) * 0.05 * stems / 3), V(cos(a) * t, 1, sin(a) * t).normalize(), h * 0.68, stems > 1 ? 0.062 : 0.09, 0); }
    const mid = [x, y + h * 0.56, z], n = floor(5200 * this.dense), g = k => (rnd() + rnd() + rnd() - 1.5) * r * k;
    for (let i = 0; i < n; i++) { const q = tips[i % tips.length]; this.leaves.leaf([q.x + g(0.36), q.y + g(0.26), q.z + g(0.36)], [(rnd() - 0.5) * 2, -0.3 + rnd() * 0.8, (rnd() - 0.5) * 2], 0.048, 0.078, col, T, mid, root); }
  }
  hedge([x0, x1, z0, z1], y, h, col = this.pal.green) {
    const l = z1 - z0, k = Math.round(l / 0.5);
    for (let i = 0; i < k; i++) { const a = z0 + i * l / k, b = a + l / k, cx = (x0 + x1) / 2, cz = (a + b) / 2, T = this.T(5 + i / k), root = [cx, y, cz], c = [cx, y + h * 0.45, cz];
      this.hearts.block([cx, y + h * 0.48, cz], [x1 - x0 - 0.06, h * 0.93, b - a + 0.0], '#1d3319', T);
      for (let j = 0, n = floor(620 * this.dense); j < n; j++) { const f = this.rnd() * 3, u = this.rnd(), v = this.rnd(); let p, d; if (f < 1.15) { p = [mix(x0, x1, u), y + h, mix(a, b, v)]; d = [0, 1, 0]; } else if (f < 2.4) { const s = this.rnd() < 0.5; p = [s ? x0 : x1, y + h * u, mix(a, b, v)]; d = [s ? -1 : 1, 0.2, 0]; } else { const s = this.rnd() < 0.5; if (s ? i : i < k - 1) continue; p = [mix(x0, x1, v), y + h * u, s ? z0 : z1]; d = [0, 0.2, s ? -1 : 1]; }
        this.leaves.leaf(p, [d[0] + (this.rnd() - 0.5) * 1.3, d[1] + (this.rnd() - 0.2), d[2] + (this.rnd() - 0.5) * 1.3], 0.032, 0.05, col, T, [p[0] - d[0] * 0.4, p[1] - d[1] * 0.4 - 0.1, p[2] - d[2] * 0.4], root); } }
  }
  fill(area, y, ok, count, tall, kinds, pal) {       // a bed: big ones first, then smaller ones between them
    const put = [], [a, b, c, d] = area, rnd = this.rnd, fl = pal.flower;
    for (let i = 0; i < count * 14 && put.length < count; i++) {
      const x = mix(a, b, rnd()), z = mix(c, d, rnd()), kind = kinds[put.length % kinds.length], back = tall(x, z), r = kind === 'ball' ? 0.17 + back * 0.17 : 0.15 + back * 0.13 + rnd() * 0.05;
      if (!ok(x, z, r * 0.75) || put.some(q => hypot(q[0] - x, q[1] - z) < (q[2] + r) * 0.70)) continue; put.push([x, z, r]); const f = fl[floor(rnd() * fl.length)];
      if (kind === 'ball') this.ball(x, y, z, r); if (kind === 'mound') this.mound(x, y, z, r, 0.22 + back * 0.30, rnd() < 0.75 && f); if (kind === 'tuft') this.tuft(x, y, z, 0.36 + back * 0.55); if (kind === 'low') this.tuft(x, y, z, 0.26 + back * 0.16, pal.green, false);
      if (kind === 'spires') this.spires(x, y, z, r, 0.38 + back * 0.55, f); if (kind === 'globes') { this.mound(x, y, z, r, 0.2, null); this.globes(x, y, z, 0.6 + back * 0.4, '#8558b0'); } if (kind === 'fern') this.fern(x, y, z, r * 1.7);
    }
  }
}
const KINDS = { cottage: ['spires', 'mound', 'tuft', 'mound', 'globes', 'spires', 'low', 'ball', 'mound'], green: ['ball', 'fern', 'mound', 'low', 'ball', 'fern', 'mound'], dry: ['tuft', 'spires', 'low', 'tuft', 'mound', 'tuft', 'globes'] };

// ---------------------------------------------------------------- the camera: yaw 0 looks at the fence, size is metres from top to bottom at `look` (it sets how near the camera stands)
// box: the part of the garden the chapter is about, [x0, x1, y0, y1, z0, z1]; it fills the room the words leave. No box: the whole model. tall: other numbers for an upright screen
const ROAD = [
  { yaw: 0.60, pitch: 0.50, size: 11.6, look: [-0.9, 0.0, 0.1], tall: { yaw: 0.98, pitch: 0.80 } },                                                  // finished
  { yaw: 0.40, pitch: 0.92, size: 9.5, look: [-1.5, 0, 1.5], box: [-6.2, 3.2, -0.1, 0.1, -1.6, 4.9], tall: { box: [-6.0, 0.6, -0.1, 0.1, -2.6, 4.9] } },   // the drawing
  { yaw: 0.52, pitch: 0.36, size: 6.5, look: [-2.6, -0.4, 3.4], box: [-5.0, -0.2, -1.2, 0.1, 1.6, 4.0], tall: { yaw: 0.34, pitch: 0.42, box: [-3.9, -0.9, -1.3, 0.3, 1.4, 4.0] } },     // the cut: sub-base, drain, layers
  { yaw: 0.52, pitch: 0.74, size: 5.2, look: [-2.8, -0.2, 3.1], box: [-4.2, -1.6, -0.5, 0.05, 2.0, 4.0], tall: { yaw: 0.36, pitch: 0.55, box: [-3.9, -1.6, -0.5, 0.05, 1.4, 4.0] } }, // slabs on their bed
  { yaw: 1.95, pitch: 0.36, size: 5.0, look: [4.3, 1.0, -2.4], box: [2.4, 6.0, -0.7, 2.4, -4.0, -0.8] }, // fence and pergola
  { yaw: 0.45, pitch: 0.43, size: 5.4, look: [3.5, -0.2, 2.8], box: [1.6, 5.4, -0.5, 0.3, 1.4, 4.0], tall: { yaw: 0.36, box: [2.9, 5.6, -0.5, 0.3, 1.0, 4.0] } }, // rolls and plants
  { yaw: 0.68, pitch: 0.33, size: 7.0, look: [-3.6, 0.5, 0.8], box: [-6.0, -1.3, -0.2, 2.2, -1.9, 3.3], tall: { box: [-6.0, -2.2, -0.3, 2.2, -0.2, 3.3] } }, // evening
];
// the outline of the whole model, in points
const SHAPE = [[-8.1, 6.2].flatMap(x => [-4.2, 4.2].map(z => [x, -1.85, z])), [-7.95, -5.95].flatMap(x => [-4.05, 4.05].map(z => [x, 3.08, z])), [[6.05, LOW + 1.85, -4.05], [6, LOW + 0.75, 4], [6, LOW + 0.75, 0]],
  [2.35, 5.95].flatMap(x => [-3.95, -0.7].map(z => [x, DECK + 2.5, z])), [[-1.9, 2.1, -3.1], [0.1, 2.1, -3.1], [-0.9, 3.0, -3.1]]].flat().map(p => V(...p));
const FOOT = SHAPE.slice(0, 4);                       // the board's corners: nothing of the model hangs lower on the screen
const ready = v => ({ ...v, pts: v.box ? SHAPE.map(p => V(clamp(p.x, v.box[0], v.box[1]), clamp(p.y, v.box[2], v.box[3]), clamp(p.z, v.box[4], v.box[5]))) : SHAPE });
const STAND = ROAD.map(r => ({ wide: ready(r), tall: ready({ ...r, ...r.tall }) }));
const VIEWS = { hero: ROAD[0], plan: { yaw: 0.0, pitch: 1.45, size: 11, look: [-0.6, 0, 0] }, patio: { yaw: 0.95, pitch: 0.42, size: 6.4, look: [-3.4, 0.4, 0.2] }, lawn: { yaw: 0.35, pitch: 0.42, size: 7.6, look: [1.2, 0.2, -0.4] }, deck: { yaw: 0.5, pitch: 0.3, size: 5.4, look: [3.6, 0.6, -1.6] } };
// what a visitor cannot fly through, and from which step it stands there: ground and terrace, then house, fence, pergola, bench, table, raised bed, beds, hedge, tree
const SOLID = [[-8.1, 6.1, -2, LOW, -4.05, 4.05, 0], [-8.1, EDGE, -2, 0, -4.05, 4.05, 0], [-8.0, -5.95, -0.2, 3.1, -4.05, 4.05, 0], [-6, 6, LOW, 1.45, -4.02, -3.88, 3.5], [2.3, 5.9, DECK + 2.1, DECK + 2.5, -3.95, -0.65, 3.9], [2.9, 5.3, DECK, DECK + 0.75, -3.6, -2.8, 5.2], [-5, -3, 0, 0.85, 0.9, 2.9, 5.1], [-5.65, -2.7, 0, 0.8, -3.85, -3.0, 4.6], [EDGE + 0.42, 2.3, LOW, 0.2, -3.85, -2.5, 4.6], [EDGE + 0.42, 5, LOW, -0.1, 3.15, 3.9, 4.6], [5.55, 5.95, LOW, 0.15, -0.6, 3.9, 4.6], [-1.7, -0.1, 0.9, 2.8, -3.8, -2.4, 4.6]]
  .map(([a, b, c, d, e, f, from]) => ({ box: new THREE.Box3(V(a, c, e), V(b, d, f)), from }));
const REST = 2.5e6, MOVE = 1.15e6;                     // the most pixels in one picture, standing still and moving: a big window costs no more than a small one
const FURTHEST = -0.5, NEAREST = 2.2, // explore mode: out to 60% of the opening size, in to 2.2 m from the thing looked at
  rested = () => ({ yaw: 0, pitch: 0, zoom: 0, x: 0, y: 0, z: 0 });
const DAY = { sun: rgb('#fff0d8'), power: 3.5, sky: rgb('#dbe8f2'), earth: rgb('#8d8468'), fill: 1.15, env: 0.35 }, DUSK = { sun: rgb('#6f93d6'), power: 1.15, sky: rgb('#6f8fc4'), earth: rgb('#2c3440'), fill: 1.55, env: 0.26 };

export class Garden {
  #c; #r; #scene; #cam; #u; #p = 0; #choice = { ...FIRST }; #place = [0, 0, 1]; #fixed = null; #glide = null; #raf = 0; #off = []; #dead = false; #seen = true; #dirty = true; #stale = true; #turn = 0; #last = 0; #slow = 0;
  #lay = null; #ease = 1; #low; #still; #parts; #mats; #lamps = []; #shown = false; #soft = false; #rest = 0;
  // the visitor's hand on top of the chapter's camera: #want is where it asks to be, #hand follows softly. zoom is a logarithm. x y z: in parts of the stage's height on the page, in metres in explore mode
  #free = false; #hand = rested(); #want = rested(); #back = false; #letGo = 0; #touch = new Map(); #pan = false; #now = null; #whence = null;
  #calm = matchMedia('(prefers-reduced-motion: reduce)');
  constructor(canvas, { quality = 'auto' } = {}) {
    this.#c = canvas; this.#low = quality === 'low' || quality === 'auto' && (matchMedia('(pointer: coarse)').matches || innerWidth < 700);
    this.ready = this.#start();
  }
  async #start() {
    const r = this.#r = new THREE.WebGLRenderer({ canvas: this.#c, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setClearColor(0, 0); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    this.#scene = new THREE.Scene(); this.#cam = new THREE.PerspectiveCamera(FOV, 1, 1, 100);
    this.#u = { uP: { value: 0 }, uDusk: { value: 0 }, uOn: { value: 0 } };
    await this.#pictures(); if (this.#dead) return; this.#lights(); this.#materials(); this.#base(); this.#build();
    for (const lit of [true, false]) { for (const { l } of this.#lamps) l.visible = lit; await r.compileAsync(this.#scene, this.#cam); if (this.#dead) return; } // by day the lamps cost nothing: two sets of shaders, both ready before the first picture
    for (const p of [6, 5, 0]) { this.#p = p; this.#shoot(0, 64, 40, 1, [0, 0, 1]); } this.#stale = true; this.#listen(); this.#ask(); // drawn once in advance: the first evening must not stop to think
  }

  async #pictures() {                                // photographed surfaces, tex/ (README: credits). mean: the average colour, so that a tint stays the tint
    const mean = { wood: [0.201, 0.128, 0.077], stone: [0.739, 0.601, 0.412], gravel: [0.282, 0.273, 0.193], turf: [0.060, 0.109, 0.023], soil: [0.098, 0.052, 0.021], clay: [0.311, 0.183, 0.084], cut: [0.151, 0.076, 0.024], tired: [0.332, 0.308, 0.111] }, L = new THREE.TextureLoader(), get = async (f, colour) => { const t = await L.loadAsync(new URL(`tex/${f}`, import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = this.#low ? 4 : 8; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t; };
    this.tex = {}; await Promise.all([...Object.entries(mean).map(async ([k, m]) => { const [c, n] = await Promise.all([get(k + '.webp', true), get(k + '-n.webp')]); this.tex[k] = { tC: { value: c }, tN: { value: n }, tMean: { value: V(...m) } }; }), get('sky.jpg', true).then(t => { this.skyPic = t; })]);
  }

  // ---- light
  #lights() {
    const s = this.#scene, sun = this.sun = new THREE.DirectionalLight(), c = sun.shadow.camera; sun.castShadow = true; sun.shadow.mapSize.setScalar(this.#low ? 1536 : 3072); Object.assign(c, { left: -9, right: 9, top: 7, bottom: -7, near: 1, far: 40 }); sun.shadow.normalBias = 0.022; sun.shadow.bias = -0.0002; sun.shadow.radius = 2.2; s.add(sun, sun.target);
    this.sky = new THREE.HemisphereLight(); s.add(this.sky);
    const pm = new THREE.PMREMGenerator(this.#r); s.environment = pm.fromEquirectangular(this.skyPic).texture; pm.dispose(); this.skyPic.dispose();
    // [place, candela, colour, reach, when it is switched on]
    for (const [at, power, col, far, on] of [[[-6.9, 1.9, -0.1], 11, '#ffc078', 7, 5.40], [[-5.75, 1.78, 2.35], 3.4, '#ffb869', 4.5, 5.50], [[-5.75, 1.78, -2.45], 3.0, '#ffb869', 4.5, 5.54], [[-1.6, -0.12, 0.0], 0.9, '#ffbf7a', 2.6, 5.60], [[4.1, 1.75, -2.3], 8.5, '#ffb765', 6.5, 5.68], [[-0.7, -0.25, -3.1], 3.6, '#ffc98e', 4.2, 5.74], [[5.4, -0.2, 0.3], 1.6, '#ffc98e', 3.0, 5.78], [[0.4, -0.15, 3.45], 1.3, '#ffc98e', 3.0, 5.80]]) {
      const l = new THREE.PointLight(col, 0, far, 1.7); l.position.set(...at); s.add(l); this.#lamps.push({ l, power, on });
    }
  }
  #materials() {
    const u = this.#u, std = o => new THREE.MeshStandardMaterial({ roughness: 0.8, ...o }), lay = () => ({ ...u, uLay: { value: 1 } }), P = this.lays = { fixed: lay(), paving: lay(), plants: lay() };
    const depth = (kind, uni) => { const m = patch(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), kind, '', uni); return m; };
    const T = this.tex, block = (s, uni = P.fixed, o) => patch(std(o), 'block', SURF[s], uni, { map: s === 'wood' ? T.wood : T.stone }), soft = o => patch(std({ side: THREE.DoubleSide, ...o }), 'root', SURF.leaf, P.plants, { soft: 1 });
    this.#mats = { stone: block('stone'), brick: block('brick'), wood: block('wood'), plain: block('plain'), metal: block('plain', P.fixed, { roughness: 0.5, metalness: 0.3 }), pave: { sandstone: block('stone', P.paving), porcelain: block('smoothstone', P.paving), brick: block('brick', P.paving) }, heart: block('plain', P.plants, { roughness: 1 }),
      leaf: soft(), leafy: patch(std({ side: THREE.DoubleSide }), 'root', SURF.leafy, P.plants, { soft: 1, key: 'leafy' }), bloom: patch(std({ side: THREE.DoubleSide }), 'root', SURF.bloom, P.plants, { soft: 1, key: 'bloom' }),
      pad: patch(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), 'block', SURF.pad, P.fixed, { key: 'pad', head: '\n#define roughness 1.\n' }), core: patch(std({ roughness: 1 }), 'root', SURF.round, P.plants, { key: 'core' }), stick: patch(std(), 'root', SURF.round, P.plants, { key: 'st' }), thing: patch(std(), 'root', SURF.round, P.fixed, { key: 'th' }),
      bulb: patch(std({ color: '#fff3dd', emissive: '#ffb45e' }), 'root', 'c*=1.;', P.fixed, { key: 'bulb', head: 'uniform float uOn;', glow: 'totalEmissiveRadiance*=5.*uOn;' }) };
    this.depth = { block: depth('block', P.fixed), blockPave: depth('block', P.paving), blockPlant: depth('block', P.plants), root: depth('root', P.plants), thing: depth('root', P.fixed) };
  }
  #sheet([x0, x1, z0, z1], y0, y1, colour, times, grain, axis = 0, uni = this.lays.fixed, falls = false) { // loose stone, mortar, bark. times = [leaves, from, to]
    const m = patch(new THREE.MeshStandardMaterial({ color: colour }), '', SURF.sheet, { ...uni, uTime: { value: new THREE.Vector4(...times, 0) }, uAxis: { value: axis }, uGrain: { value: grain } }, { key: 'sheet', map: this.tex.gravel, head: 'varying vec3 vN; uniform vec4 uTime; uniform float uAxis,uGrain;',
      vert: s => s.replace('#include <common>', '#include <common>\nvarying vec3 vL,vW,vN;').replace('#include <begin_vertex>', 'vec3 transformed=position; vL=position; vN=normal; vW=(modelMatrix*vec4(position,1.)).xyz;') });
    const g = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m); g.scale.set(x1 - x0, y1 - y0, z1 - z0); g.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); if (falls) { g.position.y += top(g.position.x); g.rotation.z = TILT; } g.receiveShadow = true; return g;
  }

  // ---- what never changes: ground, house, wall, fence, deck, pergola, the drawing
  #base() {
    const s = this.#scene, u = this.#u, M = this.#mats, rnd = lots(7), F = this.#still = new THREE.Group(); s.add(F);
    F.add(this.#ground());
    const box = softBox(0.004), wide = softBox(0.012), pillow = softBox(0.035), stone = new Pieces(rnd), brick = new Pieces(rnd), wood = new Pieces(rnd), plain = new Pieces(rnd), metal = new Pieces(rnd), thing = new Pieces(rnd), pots = new Pieces(rnd), bulbs = new Pieces(rnd), cushion = new Pieces(rnd);
    const still = () => ALWAYS;
    // the house, cut off above the doors
    const doors = [-1.9, 1.7, DPC, 2.25], win = [2.62, 3.5, 1.05, 2.1];
    bricks(brick, 'z', -6, 1, -4, 4, -0.15, 3.0, COLOUR.house, still, [[...doors.slice(0, 2), DPC, 2.475], [win[0], win[1], win[2], 2.325]]);
    for (const [a, b, y] of [[doors[0] - 0.1, doors[1] + 0.1, 2.36], [win[0] - 0.075, win[1] + 0.075, 2.21]]) for (let z = a; z < b - 0.03; z += 0.075) brick.block([-6.045, y, z + 0.0375], [0.1, 0.215, 0.065], COLOUR.house, ALWAYS, { vary: 0.12 });
    const wall = (z0, z1, y0, y1) => { plain.block([-6.053, (y0 + y1) / 2, (z0 + z1) / 2], [0.09, y1 - y0, z1 - z0 - 0.002], '#b7ab98', ALWAYS); plain.block([-6.135, (y0 + y1) / 2, (z0 + z1) / 2], [0.075, y1 - y0, z1 - z0], '#d8c27c', ALWAYS); plain.block([-6.24, (y0 + y1) / 2, (z0 + z1) / 2], [0.135, y1 - y0, z1 - z0], '#d9d9d2', ALWAYS); };
    wall(-4, doors[0], -0.15, 3); wall(doors[1], win[0], -0.15, 3); wall(win[1], 4, -0.15, 3); wall(doors[0], doors[1], 2.25, 3); wall(win[0], win[1], -0.15, win[2]); wall(win[0], win[1], win[3], 3);
    plain.block([-6.155, 3.02, 0], [0.33, 0.05, 8.02], '#77817b', ALWAYS); plain.block([-7.12, 2.86, 0], [1.6, 0.2, 7.98], '#e9e8e1', ALWAYS); plain.block([-7.12, 3.0, 0], [1.6, 0.09, 8.0], '#77817b', ALWAYS); plain.block([-7.87, 1.45, 0], [0.1, 2.7, 7.98], '#e6e2d8', ALWAYS); plain.block([-7.1, 1.45, -3.95], [1.5, 2.7, 0.1], '#e6e2d8', ALWAYS);
    for (const [a, b] of [[-4, doors[0]], [doors[1], 4]]) metal.block([-6.047, DPC, (a + b) / 2], [0.1, 0.009, b - a], '#1c2021', ALWAYS); // the damp-proof course
    plain.block([-7.1, 0.04, 0], [1.65, 0.16, 7.99], '#cfcdc4', ALWAYS); for (let i = 0; i < 9; i++) wood.block([-7.79 + i * 0.18, 0.135, 0], [0.176, 0.03, 7.96], COLOUR.oak, ALWAYS);
    plain.block([-6.1, -0.75, 0], [0.6, 0.35, 7.99], '#b9b8b0', ALWAYS); plain.block([-6.15, -0.36, 0], [0.3, 0.45, 7.99], '#c9c8c0', ALWAYS);                    // footing
    // inside: a table lamp's worth of life
    wood.block([-7.35, 0.42, 2.6], [0.7, 0.09, 1.7], '#c8b08a', ALWAYS); for (const z of [1.9, 3.3]) wood.block([-7.35, 0.25, z], [0.6, 0.28, 0.08], '#a88f6a', ALWAYS); cushion.block([-7.55, 0.42, -1.6], [0.62, 0.32, 1.9], '#5d7a78', ALWAYS); cushion.block([-7.76, 0.70, -1.6], [0.18, 0.5, 1.9], '#54706e', ALWAYS); plain.block([-7.81, 1.65, -1.5], [0.03, 0.7, 1.1], '#7f9a9a', ALWAYS); plain.block([-7.81, 1.6, 2.4], [0.03, 0.9, 0.7], '#c59b57', ALWAYS);
    thing.leaf([-7.3, 1.95, 2.6], [0, 1, 0], 0.012, 0.8, '#222', ALWAYS, [0, 0, 0], [-7.3, 2.7, 2.6]); bulbs.leaf([-7.3, 1.85, 2.6], [0, 1, 0], 0.30, 0.22, '#fff', ALWAYS, [0, 0, 0], [-7.3, 1.85, 2.6]);
    // doors and window
    const frame = '#2b3533', pane = (z0, z1, y0, y1, n) => { const w = (z1 - z0) / n; for (let i = 0; i < n; i++) { const a = z0 + i * w, x = -6.11 + (i % 2) * 0.045; for (const z of [a + 0.03, a + w - 0.03]) metal.block([x, (y0 + y1) / 2, z], [0.05, y1 - y0, 0.055], frame, ALWAYS); for (const y of [y0 + 0.035, y1 - 0.035]) metal.block([x, y, a + w / 2], [0.05, 0.07, w], frame, ALWAYS); const g = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, y1 - y0 - 0.1), this.glass ??= new THREE.MeshStandardMaterial({ color: '#8fa5a5', transparent: true, opacity: 0.22, roughness: 0.04, metalness: 0.5, depthWrite: false })); g.rotation.y = PI / 2; g.position.set(x, (y0 + y1) / 2, a + w / 2); F.add(g); } };
    pane(...doors, 3); pane(...win, 1); stone.block([-5.99, win[2] - 0.03, (win[0] + win[1]) / 2], [0.2, 0.06, win[1] - win[0] + 0.1], '#c9c2b0', ALWAYS); stone.block([-5.98, DPC - 0.03, -0.1], [0.24, 0.06, 3.66], '#b9b3a4', ALWAYS);
    thing.leaf([-5.93, -0.02, -3.55], [0, 1, 0], 0.075, 3.0, '#2b3533', ALWAYS, [0, 0, 0], [-5.93, 0, -3.55]); for (const y of [0.6, 1.7, 2.7]) metal.block([-5.96, y, -3.55], [0.07, 0.03, 0.12], frame, ALWAYS);
    metal.block([-5.89, -0.004, -3.55], [0.2, 0.014, 0.2], frame, built(2.9, 0.1)); metal.block([-5.95, 0.62, 3.76], [0.1, 0.24, 0.17], frame, built(5.36, 0.12, 0.2)); // the gully under the downpipe, the transformer of the garden lights
    for (const z of [2.17, -2.27]) { metal.block([-5.94, 1.86, z], [0.09, 0.20, 0.09], frame, built(5.36, 0.12, 0.2)); for (const y of [1.75, 1.97]) bulbs.leaf([-5.94, y - 0.02, z], [0, 1, 0], 0.07, 0.03, '#fff', built(5.36, 0.12, 0.2), [0, 0, 0], [-5.94, y, z]); }

    // chapter 1 and 2: what was there, pegs and strings
    for (let i = 0; i < 5; i++) for (let j = 0; j < 9; j++) if (rnd() < 0.86 && !(i > 3 && j > 5)) { const x = -5.55 + i * 0.62, z = -2.6 + j * 0.62; plain.block([x + rnd() * 0.05, -0.035 - (x + 6) * 0.03 + rnd() * 0.03, z + rnd() * 0.05], [0.59 - (rnd() < 0.2 ? 0.2 : 0), 0.05, 0.59], ['#a7a49a', '#96948a', '#b0aca0', '#8b8a80'], old(0.55 + rnd() * 0.15, 1.14 + i * 0.05 + rnd() * 0.05, 0.12, 0.9), { ry: (rnd() - 0.5) * 0.10, rx: (rnd() - 0.5) * 0.07, rz: (rnd() - 0.5) * 0.07 }); }
    for (let i = 0; i < 6; i++) { const x = -4.9 + i * 1.86, lean = (rnd() - 0.5) * 0.16; if (i === 3) continue; for (let j = 0; j < 12; j++) wood.block([x - 0.8 + j * 0.146, this.oldY(x, -3.9) + 0.72 + (rnd() - 0.5) * 0.09, -3.93 + lean * 0.3], [0.13, 1.45, 0.02], ['#8d877a', '#7e786c', '#999284'], old(0.6 + rnd() * 0.12, 1.10 + i * 0.05 + rnd() * 0.05, 0.12, 0.8), { rz: lean * 0.6 + (rnd() - 0.5) * 0.05, rx: lean * 0.6 }); }
    const pegs = [[-2.2, 3.7], [-2.2, -3.6], [4.95, 3.0], [-0.95, 3.0], [4.95, -0.5], [2.5, -0.9], [2.5, -3.6]], peg = (a, b) => old(1.62 + 0.04 * a, 2.12, 0.12, b);
    pegs.forEach(([x, z], i) => wood.block([x, LOW + 0.12, z], [0.045, 0.62, 0.045], '#d8bd8c', peg(i, 0.5)));
    for (const [a, b] of [[0, 1], [2, 3], [2, 4], [5, 6], [4, 5]]) { const [x0, z0] = pegs[a], [x1, z1] = pegs[b], l = hypot(x1 - x0, z1 - z0); thing.leaf([x0, LOW + 0.36, z0], [x1 - x0, 0.0001, z1 - z0], 0.014, l, '#2f62d9', peg(a + 2, 0), [0, 0, 0], [x0, LOW + 0.36, z0]); }

    // the wall's footing, the land drain behind it on the side that holds the terrace, a duct for the lights, then stone over all of it once the wall stands
    const back = EDGE - 0.195, cut = EDGE - 0.6, seam = -2.9, L4 = [-3.99, 3.99], pipe = DEEP + 0.115;
    plain.block([EDGE - 0.10, DEEP + 0.085, 0], [0.42, 0.17, 7.98], '#b9b8b0', built(1.54, 0.12)); plain.block([EDGE + 0.32, LOW - 0.13, -0.1], [0.72, 0.16, 1.9], '#b9b8b0', built(1.60, 0.12));
    F.add(this.#sheet([cut, EDGE - 0.32, ...L4], DEEP, DEEP + 0.06, '#a9a294', [0.45, 1.62, 1.72], 1.6, 1), this.#sheet([cut, back, ...L4], DEEP, RIM - UNDER, '#a9a294', [0.45, 2.30, 2.42], 1.6, 1), this.#sheet([EDGE + 0.02, EDGE + 0.42, ...L4], LOW - 0.17, LOW - 0.045, '#a9a294', [0.45, 2.46, 2.6], 1.6, 1));
    for (let i = 0; i < 10; i++) thing.leaf([EDGE - 0.45, pipe, -3.99 + i * 0.798], [0, 0.0001, 1], 0.11, 0.785, '#c9682f', built(1.68 + i * 0.012, 0.10, 0.6), [0, 0, 0], [EDGE - 0.45, pipe, -3.99 + i * 0.798]);
    for (const z of [1.7, 1.82]) thing.leaf([-5.9, 0.04 - UNDER, z], [1, -FALL, 0], 0.07, EDGE + 5.96, '#1d2122', built(1.5, 0.1, 0.4), [0, 0, 0], [-5.9, 0.04 - UNDER, z]);
    F.add(this.#sheet([-5.99, cut, ...L4], -UNDER, -BED, '#8f8c85', [0.45, 1.55, 1.95], 1.3, 0, undefined, true), this.#sheet([cut, back, ...L4], -UNDER, -BED, '#8f8c85', [0.45, 2.44, 2.52], 1.3, 0, undefined, true));
    F.add(this.#sheet([-5.99, seam, ...L4], -BED, -0.014, '#b3aa97', [0.42, 2.0, 2.5], 0.5, 0, undefined, true), this.#sheet([seam, back, ...L4], -BED, -0.014, '#b3aa97', [0.42, 3.0, 3.16], 0.5, 0, undefined, true)); // mortar goes down just ahead of the slabs
    F.add(this.#sheet([EDGE + 0.62, EDGE + 1.36, -1.05, 0.85], LOW - 0.12, LOW - 0.014, '#a39b8b', [0.45, 2.2, 2.4], 0.5), this.#sheet(DECKED, LOW - 0.10, LOW - 0.01, '#8f8c85', [0.45, 1.8, 2.0], 1.3));

    // the retaining wall and its steps
    const wt = (a, b) => (r, q) => built(a + (b - a) * r + 0.05 * q, 0.10, 0.45);
    for (const [a, b] of [[-3.99, -1.0], [0.8, 3.99]]) { bricks(brick, 'z', EDGE, 1, a, b, LOW - 0.17, RIM - 0.045, COLOUR.house, wt(2.10, 2.42)); for (let z = a + 0.6; z < b; z += 1.1) metal.block([EDGE, LOW + 0.055, z], [0.01, 0.065, 0.012], '#1d2122', built(2.46, 0.1)); /* weep holes */ plain.block([EDGE - 0.13, (LOW + RIM - 0.215) / 2, (a + b) / 2], [0.12, RIM - LOW + 0.125, b - a], '#b7ab98', built(2.1, 0.1)); const n = Math.round((b - a) / 0.6); for (let i = 0; i < n; i++) stone.block([EDGE - 0.10, RIM - 0.02, a + (i + 0.5) * (b - a) / n], [0.36, 0.05, (b - a) / n - 0.008], ['#cdbb9c', '#c5b393', '#d3c3a6'], built(2.62 + i * 0.02, 0.12, 0.5)); }
    for (let i = 0; i < 3; i++) { const x1 = EDGE + 0.35 * i, y = RIM - RISE * i, t = 2.32 + 0.12 * (2 - i); bricks(brick, 'z', x1, 1, -1.0, 0.8, LOW - 0.05, y - 0.045, COLOUR.house, wt(t, t + 0.05), [], 0.083); if (i) for (const [z, o] of [[0.8, 1], [-1.0, -1]]) bricks(brick, 'x', z, o, x1 - 0.35, x1, LOW - 0.05, y - 0.045, COLOUR.house, wt(t, t + 0.05), [], 0.083);
      for (let j = 0; j < 3; j++) stone.block([x1 - 0.165, y - 0.02, -1.0 + (j + 0.5) * 0.6], [0.39, 0.05, 0.594 + (j === 1 ? 0 : 0.02)], ['#cdbb9c', '#c5b393', '#d3c3a6'], built(t + 0.16 + j * 0.03, 0.12, 0.5)); }
    // sleepers round the raised bed on the terrace, also at the back: soil never leans on a fence
    const SB = [-5.6, -2.75, -3.82, -3.05]; for (let r = 0; r < 3; r++) { const h = r ? 0.146 : 0.19, y = 0.148 + r * 0.15 - h / 2, t = built(2.72 + r * 0.06, 0.12, 0.5); for (const z of [SB[3], SB[2] + 0.06]) wood.block([(SB[0] + SB[1]) / 2, y, z], [SB[1] - SB[0], h, 0.12], '#8a6c4a', t); for (const x of [SB[0] + 0.06, SB[1] - 0.06]) wood.block([x, y, (SB[2] + SB[3]) / 2 + 0.03], [0.12, h, SB[3] - SB[2] - 0.19], '#866846', t); }
    F.add(this.#sheet([SB[0] + 0.1, SB[1] - 0.1, SB[2] + 0.1, SB[3] - 0.05], 0.02, 0.40, '#3a281b', [0.4, 4.06, 4.2], 0.9));

    // fence: posts, then boards from the ground up
    const y0 = x => (x < EDGE ? 0 : LOW), bays = [-5.95, -4.7, -3.45, EDGE, -0.55, 1.1, 2.75, 4.36, 5.95], hole = PLOT.post / 1000, open = 5; // never more than 1.8 m apart; from bay `open` on the boards are still going up in the fourth chapter
    bays.forEach((x, i) => { const head = (x <= EDGE ? 0 : LOW) + 1.86, g = x < EDGE ? top(x) : LOW, foot = g - hole, cap = g - (x < EDGE ? UNDER + 0.01 : 0.10); wood.block([x, (head + foot) / 2, -3.96], [0.09, head - foot, 0.09], '#8c6b4a', built(3.02 + i * 0.026, 0.14, 1.0)); plain.block([min(x, 5.84), (cap + foot - 0.04) / 2, -3.9], [0.3, cap - foot + 0.04, 0.216], '#b4b2a8', built(3.10 + i * 0.026, 0.1)); });
    for (let i = 0; i < bays.length - 1; i++) { const a = bays[i], b = bays[i + 1], y = y0((a + b) / 2) + 0.07; for (let j = 0; j < 17; j++) wood.block([(a + b) / 2, y + 0.05 + j * 0.104, -3.90], [b - a - 0.012, 0.092, 0.02], COLOUR.cedar, built(i < open || j < 6 + (7 - i) * 4 ? 3.30 + i * 0.035 + j * 0.013 : 4.02 + i * 0.01 + (j - 6) * 0.012, 0.10, 0.5)); wood.block([(a + b) / 2, y - 0.09, -3.90], [b - a - 0.012, 0.18, 0.03], '#7d6045', built(3.28 + i * 0.035, 0.10, 0.4)); wood.block([(a + b) / 2, y + 1.782, -3.93], [b - a, 0.03, 0.12], '#a87749', built(i < open ? 3.56 + i * 0.035 : 4.2, 0.1, 0.4)); }
    // deck and pergola
    const [dx0, dx1, dz0, dz1] = DECKED, dl = dx1 - dx0;
    for (let i = 0; i < 9; i++) { const x = dx0 + 0.06 + i * (dl - 0.12) / 8; for (const z of [dz0 + 0.2, (dz0 + dz1) / 2, dz1 - 0.2]) plain.block([x, LOW + 0.006, z], [0.2, 0.04, 0.2], '#b9b8b0', built(3.08 + i * 0.02, 0.10)); wood.block([x, DECK - 0.081, (dz0 + dz1) / 2], [0.047, 0.106, dz1 - dz0 - 0.05], '#b99a6b', built(3.12 + i * 0.02, 0.10, 0.6)); }
    for (let i = 0; i < 19; i++) { const z = dz0 + (i + 0.5) * (dz1 - dz0) / 19, cut = (0.06 + (i % 2 ? 3 : 5) * (dl - 0.12) / 8) / dl; for (const [a, b] of [[0, cut], [cut, 1]]) wood.block([dx0 + dl * (a + b) / 2, DECK - 0.014, z], [dl * (b - a) - 0.004, 0.028, (dz1 - dz0) / 19 - 0.006], COLOUR.deck, built(3.38 + i * 0.013 + a * 0.02, 0.10, 0.6)); } // every butt joint lands on a joist
    const skirt = (x, z, w, d) => wood.block([x, DECK - 0.066, z], [w, 0.10, d], '#93734f', built(3.68, 0.1, 0.3)); skirt((dx0 + dx1) / 2, dz1 + 0.012, dl + 0.02, 0.024); skirt(dx0 - 0.012, (dz0 + dz1) / 2, 0.024, dz1 - dz0); skirt(dx1 + 0.012, (dz0 + dz1) / 2, 0.024, dz1 - dz0); // it stops short of the ground, so air gets under the deck
    // the pergola stands on its own footings, in steel shoes; its posts go up before the boards are laid round them
    const px = [dx0 + 0.22, dx1 - 0.22], pz = [dz0 + 0.24, dz1 - 0.24], pt = DECK + 2.2; px.forEach((x, i) => pz.forEach((z, j) => { const t = 3.14 + (i + j) * 0.03; plain.block([x, LOW - 0.28, z], [0.36, 0.56, 0.36], '#b9b8b0', built(t - 0.06, 0.1)); metal.block([x, LOW + 0.03, z], [0.14, 0.07, 0.14], '#8d9492', built(t, 0.1)); wood.block([x, (pt + LOW + 0.03) / 2, z], [0.12, pt - LOW - 0.03, 0.12], COLOUR.oak, built(t + 0.04, 0.14, 1.2)); })); pz.forEach((z, i) => wood.block([(dx0 + dx1) / 2, pt + 0.09, z], [dl + 0.35, 0.18, 0.07], COLOUR.oak, built(3.74 + i * 0.02, 0.12, 0.8)));
    for (let i = 0; i < 11; i++) wood.block([dx0 + 0.0 + i * dl / 10, pt + 0.235, (dz0 + dz1) / 2], [0.045, 0.13, dz1 - dz0 + 0.42], COLOUR.oak, built(i < 7 ? 3.80 + i * 0.013 : 4.02 + (i - 7) * 0.02, 0.09, 0.7));

    // chapter 6: furniture and lamps
    const f = (t, d = 0.7) => built(5.06 + t, 0.13, d), tx = -4.0, tz = 1.9, ty = top(tx);
    for (let i = 0; i < 5; i++) wood.block([tx - 0.36 + i * 0.18, ty + 0.735, tz], [0.172, 0.035, 1.9], COLOUR.oak, f(0.02)); for (const z of [tz - 0.7, tz + 0.7]) { for (const x of [tx - 0.34, tx + 0.34]) wood.block([x, ty + 0.36, z], [0.065, 0.72, 0.065], '#9b7d57', f(0)); wood.block([tx, ty + 0.68, z], [0.7, 0.07, 0.045], '#9b7d57', f(0)); }
    [[-0.72, -0.5, 0], [-0.72, 0.5, 0], [0.72, -0.5, 1], [0.72, 0.5, 1]].forEach(([x, z, side], i) => { const X = tx + x, Y = top(X), Z = tz + z, t = f(0.08 + i * 0.04), s = side ? 1 : -1; for (const a of [-0.2, 0.2]) for (const b of [-0.2, 0.2]) metal.block([X + a, Y + (a * s > 0 ? 0.42 : 0.22), Z + b], [0.028, a * s > 0 ? 0.84 : 0.44, 0.028], '#39423f', t); cushion.block([X, Y + 0.46, Z], [0.46, 0.07, 0.46], '#dfe0d6', t); for (let k = 0; k < 4; k++) metal.block([X + s * 0.205, Y + 0.60 + k * 0.07, Z], [0.018, 0.045, 0.43], '#39423f', t); });
    // bench seat under the pergola
    const bx = 4.1, bz = -3.2; wood.block([bx, DECK + 0.2, bz], [2.3, 0.09, 0.72], '#9b7d57', f(0.14)); for (const x of [-1.05, 1.05]) wood.block([bx + x, DECK + 0.1, bz], [0.1, 0.2, 0.66], '#8d704d', f(0.14)); for (let i = 0; i < 3; i++) { cushion.block([bx - 0.75 + i * 0.75, DECK + 0.32, bz + 0.04], [0.73, 0.16, 0.66], '#e2e2d9', f(0.18 + i * 0.02)); cushion.block([bx - 0.75 + i * 0.75, DECK + 0.56, bz - 0.26], [0.70, 0.38, 0.15], '#d9dad0', f(0.2 + i * 0.02), { rx: -0.16 }); } cushion.block([bx - 0.8, DECK + 0.54, bz - 0.08], [0.38, 0.34, 0.12], '#2f62a8', f(0.26), { rx: -0.3, ry: 0.2 }); cushion.block([bx + 0.85, DECK + 0.54, bz - 0.08], [0.38, 0.34, 0.12], '#c9953f', f(0.27), { rx: -0.3, ry: -0.2 });
    pots.leaf([bx - 0.1, DECK, bz + 1.02], [0, 1, 0], 0.62, 0.30, '#8d8f8a', f(0.24), [0, 0, 0], [bx - 0.1, DECK, bz + 1.02]);
    this.pots = [[-5.55, -2.25, 0.46], [-5.5, 2.95, 0.5], [-2.75, 3.45, 0.42]]; for (const [x, z, w] of this.pots) pots.leaf([x, top(x), z], [0, 1, 0], w, w * 1.02, w > 0.45 ? '#7c8582' : '#b5704c', f(0.1, 0.6), [0, 0, 0], [x, top(x), z]);
    // string of lights under the rafters, and the low lamps
    const wire = (a, b, n, sag, t) => { let q; for (let i = 0; i <= n; i++) { const k = i / n, v = V(...a).lerp(V(...b), k); v.y -= sag * 4 * k * (1 - k); if (q) { const d = v.clone().sub(q); thing.leaf(q.toArray(), d.toArray(), 0.011, d.length(), '#20282a', t, [0, 0, 0], q.toArray()); } if (i % 2) bulbs.leaf([v.x, v.y - 0.075, v.z], [0, 1, 0], 0.062, 0.085, '#fff', t, [0, 0, 0], [v.x, v.y, v.z], { vary: 0 }); q = v; } };
    for (const [i, z] of [-3.2, -2.3, -1.4].entries()) wire([dx0 + 0.1, pt - 0.02, z], [dx1 - 0.1, pt - 0.02, z], 12, 0.16, f(0.28 + i * 0.03, 0.3));
    this.spots = [[-0.7, -2.75], [5.4, 0.55], [0.4, 3.3], [3.4, 3.35], [-1.35, 1.35]]; for (const [x, z] of this.spots) { thing.leaf([x, LOW, z], [0, 1, 0], 0.045, 0.30, '#2b3533', f(0.3, 0.3), [0, 0, 0], [x, LOW, z]); thing.leaf([x, LOW + 0.33, z], [0, 1, 0], 0.15, 0.02, '#2b3533', f(0.3, 0.3), [0, 0, 0], [x, LOW, z]); bulbs.leaf([x, LOW + 0.305, z], [0, 1, 0], 0.06, 0.03, '#fff', f(0.3, 0.3), [0, 0, 0], [x, LOW, z]); }
    for (let i = 1; i < 3; i++) for (const z of [-0.6, 0.4]) bulbs.leaf([EDGE + 0.35 * i + 0.012, RIM - RISE * i - 0.075, z], [0, 0, 1], 0.02, 0.22, '#fff', f(0.3, 0.1), [0, 0, 0], [EDGE + 0.35 * i, RIM - RISE * i, z]);

    const pads = new Pieces(rnd), pad = (x, y, z, w, d, fade, T) => pads.block([x, (y || top(x)) + 0.004, z], [w + fade, fade, d + fade], '#000', T, { vary: 0, rz: y ? 0 : TILT });
    for (const [x, z, w] of this.pots) pad(x, 0, z, w * 0.72, w * 0.72, 0.26, f(0.1)); for (const [x, z] of [[-0.72, -0.5], [-0.72, 0.5], [0.72, -0.5], [0.72, 0.5]]) pad(tx + x, 0, tz + z, 0.42, 0.42, 0.24, f(0.12)); pad(tx, 0, tz, 0.7, 1.6, 0.5, f(0.02));
    for (const x of [-0.34, 0.34]) for (const z of [-0.7, 0.7]) pad(tx + x, 0, tz + z, 0.065, 0.065, 0.1, f(0)); pad(bx, DECK, bz, 2.3, 0.72, 0.34, f(0.14)); pad(bx - 0.1, DECK, bz + 1.02, 0.44, 0.44, 0.24, f(0.24));
    px.forEach((x, i) => pz.forEach((z, j) => pad(x, DECK, z, 0.12, 0.12, 0.16, built(3.66 + (i + j) * 0.03, 0.14)))); pad((SB[0] + SB[1]) / 2, 0, SB[3] + 0.02, SB[1] - SB[0], 0.1, 0.24, built(2.80, 0.1)); pad(-5.97, 0, 0, 0.06, 7.9, 0.34, built(2.45, 0.2));
    pad(dx0 - 0.02, LOW, (dz0 + dz1) / 2, 0.06, dz1 - dz0, 0.36, built(4.6, 0.2)); pad((dx0 + dx1) / 2, LOW, dz1 + 0.03, dl, 0.06, 0.36, built(4.6, 0.2));
    const shades = pads.mesh(GEO.pad(), M.pad, 'block', null, { cast: false }); shades.renderOrder = 2; F.add(shades);
    F.add(stone.mesh(wide, M.stone, 'block', this.depth.block), brick.mesh(box, M.brick, 'block', this.depth.block), wood.mesh(box, M.wood, 'block', this.depth.block), plain.mesh(box, M.plain, 'block', this.depth.block), metal.mesh(box, M.metal, 'block', this.depth.block), cushion.mesh(pillow, M.plain, 'block', this.depth.block));
    F.add(thing.mesh(GEO.stick(), M.thing, 'root', this.depth.thing), pots.mesh(GEO.pot(), M.thing, 'root', this.depth.thing), bulbs.mesh(GEO.bead(), M.bulb, 'root', this.depth.thing, { cast: false }));
    // the board the model stands on, and its shadow on the table
    const board = new THREE.Mesh(new THREE.BoxGeometry(14.3, 0.1, 8.4), new THREE.MeshStandardMaterial({ color: '#d9c7a4', roughness: 0.7 })); board.position.set(-0.95, -1.70, 0); board.receiveShadow = true;
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(26, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float uDusk; void main(){ vec2 q=abs(v+vec2(.35,-.2))-vec2(6.9,4.0); float d=length(max(q,0.)); float a=.50*exp(-d*1.6)+.12*exp(-d*.55); vec2 e=smoothstep(vec2(13.,10.),vec2(9.,6.5),abs(v)); gl_FragColor=vec4(vec3(.05,.085,.075),a*e.x*e.y*mix(1.,.9,uDusk)); }' })); shade.rotation.x = -PI / 2; shade.position.set(-0.95, -1.76, 0); shade.renderOrder = -1;
    F.add(board, shade, this.halos = this.#halos()); this.#drawing(F);
  }
  #halos() {                                         // the glow round every lamp, as the eye sees it
    const at = [[-5.94, 1.86, 2.17, 0.9], [-5.94, 1.86, -2.27, 0.9], [-7.3, 1.95, 2.6, 1.1], ...this.spots.map(([x, z]) => [x, LOW + 0.3, z, 0.55])], p = [], s = [];
    for (const z of [-3.2, -2.3, -1.4]) for (let i = 1; i < 12; i += 2) { const k = i / 12; at.push([mix(DECKED[0] + 0.1, DECKED[1] - 0.1, k), DECK + 2.14 - 0.64 * k * (1 - k), z, 0.42]); }
    at.forEach(([x, y, z, r]) => { p.push(x, y, z); s.push(r); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(s, 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { ...this.#u, uPx: { value: 1 } },
      vertexShader: 'attribute float aR; uniform float uPx; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); q.xyz*=1.-.12/length(q.xyz); gl_Position=projectionMatrix*q; gl_PointSize=aR*uPx/gl_Position.w; }', fragmentShader: 'uniform float uOn; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-d),2.6)*.55*uOn; gl_FragColor=vec4(vec3(1.,.62,.26)*a,0.); }' })); m.frustumCulled = false; m.renderOrder = 5; return m;
  }
  oldY(x, z) { return -0.05 - 0.036 * (x + 6) + 0.035 * wave(x, z) * smooth(-6, -3, x); }
  #ground() {
    const nx = this.#low ? 96 : 150, nz = this.#low ? 56 : 88, X0 = -7.9, X1 = 6, bottom = -1.65, cut = EDGE - 0.62, beds = plan('lawn').beds.map(b => [b[0], b[1], max(b[2], -3.6), b[3]]);
    const dug = (x, z) => (x < -6 ? -0.1 : x < cut ? top(x) - UNDER : (x < EDGE + 0.12 ? DEEP : inRect(x, z, DECKED) ? LOW - 0.10 : LOW - 0.022 - (beds.some(b => inRect(x, z, b, 0.12)) ? PLOT.bedSoil : PLOT.turfSoil) / 1000) + 0.012 * wave(x * 2, z * 2));
    const fin = (x, z) => (x < EDGE + 0.02 ? dug(x, z) : inRect(x, z, DECKED) ? LOW - 0.10 : x < EDGE + 0.45 ? LOW - 0.10 : LOW - 0.022 + 0.004 * wave(x * 3, z * 3)), H = [(x, z) => (x < -6 ? -0.1 : this.oldY(x, z)), dug, fin];
    const p = [], n = [], h = [], a = [], b = [], w = [], ix = [], e = 0.03, put = (x, z, nor, k) => { p.push(x, 0, z); n.push(...nor); h.push(...H.map(f => f(x, z))); const s = H.map(f => [(f(x + e, z) - f(x - e, z)) / 2 / e, (f(x, z + e) - f(x, z - e)) / 2 / e].map(q => clamp(q, -1.5, 1.5))); a.push(...s[0], ...s[1]); b.push(...s[2]); w.push(k); return p.length / 3 - 1; };
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) put(mix(X0, X1, i / nx), mix(-4, 4, j / nz), [0, 1, 0], 1);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const o = i * (nz + 1) + j; ix.push(o, o + 1, o + nz + 1, o + 1, o + nz + 2, o + nz + 1); }
    const side = (at, m, nor, flip) => { let q; for (let i = 0; i <= m; i++) { const [x, z] = at(i / m), t = put(x, z, nor, 1), d = put(x, z, nor, 0); if (q) flip ? ix.push(q[0], t, q[1], q[1], t, d) : ix.push(q[0], q[1], t, q[1], d, t); q = [t, d]; } };
    side(t => [mix(X0, X1, t), 4], nx * 2, [0, 0, 1]); side(t => [X1, mix(4, -4, t)], nz, [1, 0, 0]); side(t => [mix(X1, X0, t), -4], nx, [0, 0, -1]); side(t => [X0, mix(-4, 4, t)], 4, [-1, 0, 0]);
    const g = new THREE.BufferGeometry(); for (const [k, v, s] of [['position', p, 3], ['normal', n, 3], ['aH', h, 3], ['aA', a, 4], ['aB', b, 2], ['aW', w, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s)); g.setIndex(ix);
    const V0 = `attribute vec3 aH; attribute vec4 aA; attribute vec2 aB; attribute float aW; varying vec3 vL,vW,vH,vNs; varying float vSide,vTop; varying vec2 vState; uniform float uP;
      vec2 state(vec3 q){ float u=(q.x+6.)/12., w=.03*sin(q.z*1.9)+.02*sin(q.z*5.3+q.x*2.); if(uP<1.){ float o=smoothstep(0.,.10,uP-(.52+.22*(1.-u)+w)); return vec2(1.-o,1.-o); } return vec2(smoothstep(0.,.09,uP-(1.16+.36*(1.-u)+w)), smoothstep(0.,.08,uP-(4.04+.22*u+w))); }`;
    const bend = 'vec2 st=state(position); float top=mix(mix(aH.x,aH.y,st.x),aH.z,st.y); vec3 transformed=vec3(position.x,mix(' + bottom.toFixed(2) + ',top,aW),position.z); vState=st; vTop=top; vH=aH; vL=transformed; vW=transformed; vNs=normal; vSide=1.-step(.5,normal.y);';
    const vert = s => s.replace('#include <common>', '#include <common>\n' + V0).replace('#include <beginnormal_vertex>', 'vec2 sn=state(position); vec2 sl=mix(mix(aA.xy,aA.zw,sn.x),aB,sn.y); vec3 objectNormal=normal.y>.5?normalize(vec3(-sl.x,1.,-sl.y)):normal;').replace('#include <begin_vertex>', bend);
    const m = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial(), '', SURF.ground, this.#u, { vert, key: 'ground', map: { ...this.tex.cut, tSoil: this.tex.soil.tC, tSoilN: this.tex.soil.tN, tClay: this.tex.clay.tC, tClayN: this.tex.clay.tN, tTired: this.tex.tired.tC, tTiredN: this.tex.tired.tN }, head: 'varying vec3 vH,vNs; varying float vSide,vTop; varying vec2 vState; uniform sampler2D tSoil,tSoilN,tClay,tClayN,tTired,tTiredN;' })); m.customDepthMaterial = patch(new THREE.MeshDepthMaterial(), '', '', this.#u, { vert, key: 'gd' }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
  }

  // ---- the plan, drawn over the tired plot
  #drawing(F) {
    const A = [], B = [], K = [], words = [], y = 0.02, line = (x0, z0, x1, z1, a, b, w = 1) => { A.push(x0, y, z0); B.push(x1, y, z1); K.push(a, b, w); };
    const rect = ([a, b, c, d], t0, t1, w = 1) => { const s = (t1 - t0) / 4; line(a, c, b, c, t0, t0 + s, w); line(b, c, b, d, t0 + s, t0 + 2 * s, w); line(b, d, a, d, t0 + 2 * s, t0 + 3 * s, w); line(a, d, a, c, t0 + 3 * s, t1, w); };
    const ring = (x, z, r, t0, t1, w = 1) => { const n = 40; for (let i = 0; i < n; i++) line(x + r * cos(i / n * TAU), z + r * sin(i / n * TAU), x + r * cos((i + 1) / n * TAU), z + r * sin((i + 1) / n * TAU), mix(t0, t1, i / n), mix(t0, t1, (i + 1) / n), w); };
    rect([-6, 6, -4, 4], 0, 0.3, 1.8); rect([-6, EDGE, -4, 4], 0.25, 0.4, 1.4); for (let i = 1; i < 6; i++) line(-6 + i * 0.63, -4, -6 + i * 0.63, 4, 0.35 + i * 0.02, 0.5 + i * 0.02, 0.5); for (let i = 1; i < 9; i++) for (let j = 0; j < 6; j++) { const z = -4 + i * 0.9 - (j % 2) * 0.45; line(-6 + j * 0.63, z, -6 + (j + 1) * 0.63, z, 0.42 + j * 0.02, 0.46 + j * 0.02, 0.5); }
    for (let i = 0; i < 3; i++) line(EDGE + 0.35 * i, -1, EDGE + 0.35 * i, 0.8, 0.5, 0.56); line(EDGE, -1, EDGE + 0.7, -1, 0.5, 0.56); line(EDGE, 0.8, EDGE + 0.7, 0.8, 0.5, 0.56);
    rect(DECKED, 0.45, 0.6, 1.4); for (let i = 1; i < 10; i++) line(DECKED[0], DECKED[2] + i * 0.28, DECKED[1], DECKED[2] + i * 0.28, 0.55, 0.62, 0.4);
    const L = [[-0.95, 3.0], [4.95, 3.0], [4.95, -0.84], [2.44, -0.84], [2.44, -2.1], [-0.95, -2.1], [-0.95, 3.0]]; for (let i = 0; i < 6; i++) line(...L[i], ...L[i + 1], 0.55 + i * 0.03, 0.58 + i * 0.03, 1.2);
    for (const [x, z, r] of [[-0.9, -3.1, 1.15], [1.9, -3.2, 0.5], [0.6, -2.9, 0.42], [5.5, 3.4, 0.45], [5.45, 0.2, 0.35], [2.4, 3.5, 0.35], [-1.2, 3.5, 0.38], [-4.2, -3.45, 0.35]]) { ring(x, z, r, 0.62, 0.82, 0.8); line(x - 0.12, z, x + 0.12, z, 0.7, 0.75, 0.8); line(x, z - 0.12, x, z + 0.12, 0.7, 0.75, 0.8); }
    const dim = (x0, z0, x1, z1, ox, oz, t, text) => { line(x0 + ox, z0 + oz, x1 + ox, z1 + oz, t, t + 0.12, 0.9); for (const [x, z] of [[x0, z0], [x1, z1]]) { line(x + ox * 0.25, z + oz * 0.25, x + ox * 1.25, z + oz * 1.25, t, t + 0.03, 0.6); line(x + ox - 0.1, z + oz + 0.1, x + ox + 0.1, z + oz - 0.1, t, t + 0.05, 1.4); } words.push([(x0 + x1) / 2 + ox, (z0 + z1) / 2 + oz, text, t + 0.08, 1]); };
    const m = n => n.toFixed(1) + ' m'; dim(-6, 4, EDGE, 4, 0, 0.55, 0.62, m(PLOT.patio)); dim(EDGE, 4, 6, 4, 0, 0.55, 0.70, m(PLOT.long - PLOT.patio)); dim(6, 4, 6, -4, 0.6, 0, 0.76, m(PLOT.wide));
    words.push([-4.1, 1.9, 'Terrace', 0.6, 0], [1.6, 1.0, 'Lawn', 0.7, 0], [4.1, -2.3, 'Deck', 0.7, 0]);
    const uni = this.ink = { uDraw: { value: 0 }, uFade: { value: 1 }, uRes: { value: new THREE.Vector2() }, uPx: { value: 1 }, uInk: { value: new THREE.Color('#1f45b8') } }, flat = { transparent: true, depthTest: false, depthWrite: false, uniforms: uni };
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); for (const [k, v] of [['aA', A], ['aB', B], ['aK', K]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(v), 3)); g.instanceCount = A.length / 3;
    const lines = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...flat, side: THREE.DoubleSide, vertexShader: `attribute vec3 aA,aB,aK; uniform vec2 uRes; uniform float uDraw,uPx; varying float vS,vWd;
      void main(){ float t=clamp((uDraw-aK.x)/max(aK.y-aK.x,.001),0.,1.); vec4 a=projectionMatrix*viewMatrix*vec4(aA,1.), b=projectionMatrix*viewMatrix*vec4(mix(aA,aB,t),1.); vec2 d=(b.xy/b.w-a.xy/a.w)*uRes; d=length(d)>1e-4?normalize(d):vec2(1,0); vWd=aK.z*uPx; float w=t<=0.?0.:vWd*.75+1.; vec4 q=mix(a,b,position.x); q.xy+=vec2(-d.y,d.x)*position.y*w*2./uRes*q.w*.5; vS=position.y*w; gl_Position=q; }`, fragmentShader: 'varying float vS,vWd; uniform vec3 uInk; uniform float uFade; void main(){ float a=clamp(vWd*.75+.5-abs(vS),0.,1.)*uFade; if(a<.01) discard; gl_FragColor=vec4(uInk,a);\n#include <colorspace_fragment>\n }' }));
    const c = document.createElement('canvas'), x = c.getContext('2d'), row = 64; c.width = 320; c.height = row * words.length; const draw = () => { x.clearRect(0, 0, c.width, c.height); x.font = '700 38px "National Park", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; words.forEach(([, , t, , paper], i) => { const w = x.measureText(t).width + 26; x.fillStyle = paper ? '#e3e9e4' : 'rgba(227,233,228,.86)'; x.fillRect(160 - w / 2, i * row + 6, w, row - 12); x.fillStyle = '#1f45b8'; x.fillText(t, 160, (i + 0.54) * row); }); }; draw();
    const tex = new THREE.CanvasTexture(c); document.fonts?.load('700 38px "National Park"').then(() => { draw(); tex.needsUpdate = true; this.#ask(); }, () => {});
    const P = [], O = [], U = [], T = [], ix = []; words.forEach(([a, z, , t], i) => { for (const [e, f] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { P.push(a, y, z); O.push((e - 0.5) * 160, (f - 0.5) * 32); U.push(e, 1 - (i + 1 - f) / words.length); T.push(t); } const o = i * 4; ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); });
    const wg = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', P, 3], ['aO', O, 2], ['uv', U, 2], ['aT', T, 1]]) wg.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); wg.setIndex(ix); uni.tW = { value: tex };
    const label = new THREE.Mesh(wg, new THREE.ShaderMaterial({ ...flat, vertexShader: 'attribute vec2 aO; attribute float aT; uniform vec2 uRes; uniform float uPx,uDraw; varying vec2 vU; varying float vA; void main(){ vU=uv; vA=smoothstep(aT,aT+.1,uDraw); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); gl_Position.xy+=aO*uPx*2./uRes*gl_Position.w; }', fragmentShader: 'uniform sampler2D tW; uniform float uFade; varying vec2 vU; varying float vA; void main(){ vec4 t=texture2D(tW,vU); t.a*=vA*uFade; if(t.a<.01) discard; gl_FragColor=t; }' }));
    for (const m of [lines, label]) { m.frustumCulled = false; m.renderOrder = 9; F.add(m); } label.renderOrder = 10; this.plan = [lines, label];
  }

  // ---- what the choices change: paving, lawn or gravel, planting
  #build() {
    const { paving: style, planting, layout } = this.#choice, M = this.#mats, rnd = lots(21), where = plan(layout), pal = PAL[planting], G = new THREE.Group(), deep = this.depth;
    const slabs = new Pieces(rnd); paving(slabs, style, [-5.99, EDGE - 0.28, -3.985, 3.985], 0, 2.12, 2.72, rnd, true); paving(slabs, style, where.landing, LOW + 0.002, 2.66, 2.78, rnd); where.steps.forEach(([x, z], i) => slabs.block([x, LOW - 0.018, z], [0.55, 0.05, 0.42], COLOUR[style], built(2.78 + i * 0.03, 0.12, 0.6), { order: 0.7 }));
    if (where.lawn?.disc) { const [x, z, r] = where.lawn.disc; for (let i = 0, n = 64; i < n; i++) { const a = i / n * TAU; slabs.block([x + cos(a) * (r + 0.06), LOW - 0.02, z + sin(a) * (r + 0.06)], [0.1, 0.075, 0.196], style === 'porcelain' ? COLOUR.porcelain : COLOUR.brick, built(4.18 + i * 0.002, 0.08, 0.3), { ry: -a }); } }
    G.add(slabs.mesh(softBox(style === 'brick' ? 0.005 : 0.004), M.pave[style], 'block', deep.blockPave));
    const list = () => new Pieces(rnd), pl = new Planter({ leaves: list(), blades: list(), blooms: list(), plumes: list(), cores: list(), sticks: list(), hearts: list() }, pal, rnd, this.#low ? 0.6 : 1), grass = list(), S0 = LOW - 0.03;
    // lawn: rolls of turf, side by side
    if (where.lawn) {
      const [x0, x1, z0, z1] = where.lawn.rect, L = x1 - x0, R = rolls(where.lawn.rect), n = R.at(-1).row + 1, w = R[0].w, seg = 70, p = [], ix = [], row = i => built(i > n - 4 ? 4.72 + (i - n + 4) * 0.055 : 4.34 + 0.2 * ((i * 5) % n) / n, 0.30), T = [], I = [];
      for (let i = 0; i <= seg; i++) p.push(i / seg, 0, 0, i / seg, 0, 1); for (let i = 0; i < seg; i++) { const o = i * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(ix); for (const q of R) { const t = row(q.row); T.push(t[0], t[1] + t[2] * (q.x - x0) / L, t[2] * q.l / L, q.row % 2); I.push(q.x, q.z, q.l, q.w); } g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(T), 4)); g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(I), 4)); g.instanceCount = R.length;
      const vert = s => s.replace('#include <common>', `#include <common>\n${TIME}\nattribute vec4 aT,aI; varying vec3 vL,vW,vN; varying vec2 vG; varying float vK,vSeed,vStripe;
        vec3 roll(out vec3 nn){ float k=min(shown(aT),uLay), L=aI.z, u=position.x*L, s=k*L, d=u-s; vK=k; vG=vec2(aI.x+u,aI.y+position.z*aI.w); nn=vec3(0,1,0); vec3 q=vec3(u,0.,0.); if(d>0.){ float th=.03, R=sqrt(.0036+max(L-s,0.)*th/3.1416), r=sqrt(max(R*R-d*th/3.1416,.0016)), a=6.2832*(R-r)/th; q=vec3(s+r*sin(a),R-r*cos(a),0.); nn=vec3(-sin(a),cos(a),0.); } vSeed=aI.y+aI.x*3.1; vStripe=1.-2.*aT.w; return vec3(aI.x+q.x,${(LOW).toFixed(3)}+q.y,vG.y); }`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal; vec3 transformed=roll(objectNormal); vL=vW=transformed; vN=objectNormal;').replace('#include <begin_vertex>', '');
      const uni = { ...this.lays.plants, uShape: { value: new THREE.Vector4(...(where.lawn.disc ? [where.lawn.disc[0], where.lawn.disc[1], 0, where.lawn.disc[2]] : [0, 0, 0, 0])) } }, cut = 'if(uShape.w>0.&&length(vG-uShape.xy)>uShape.w) discard; if(vG.x>2.44&&vG.y<-.84) discard; if(vK<=0.) discard;';
      const m = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), '', SURF.turf, uni, { vert, key: 'turf', map: this.tex.turf, head: 'varying vec3 vN; varying vec2 vG; varying float vK,vSeed,vStripe; uniform vec4 uShape;' }));
      const dm = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); dm.onBeforeCompile = s => { Object.assign(s.uniforms, uni); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vert('#include <common>').slice(18)).replace('#include <begin_vertex>', 'vec3 nn; vec3 transformed=roll(nn); vL=vW=transformed; vN=nn;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vG; varying float vK; uniform vec4 uShape;').replace('#include <map_fragment>', cut); }; dm.customProgramCacheKey = () => 'turfdepth';
      m.customDepthMaterial = dm; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; G.add(m);
      for (let i = 0, N = this.#low ? 9000 : 34000; i < N; i++) { const x = mix(x0, x1, rnd()), z = mix(z0, z1, rnd()); if (!where.onLawn(x, z, 0.01) || where.steps.some(([a, c]) => abs(x - a) < 0.285 && abs(z - c) < 0.22)) continue; const j = min(n - 1, floor((z - z0) / w)), t = row(j); grass.leaf([x, LOW - 0.002, z], [(rnd() - 0.5) * 0.9, 1, (rnd() - 0.5) * 0.9], 0.011, 0.034 + rnd() * 0.026, j % 2 ? '#5d8a2c' : '#6f9c37', [t[0], t[1] + t[2] * (x - x0) / L, 0.05, 0], [x, LOW - 1, z], [x, LOW, z], { vary: 0.16 }); }
    } else {
      G.add(this.#sheet([EDGE + 0.42, 5.99, -3.86, 3.985], LOW - 0.06, LOW - 0.006, '#c9b48e', [0.4, 4.2, 4.42], 1.25, 0, this.lays.plants));
    }
    // trees first, then the beds between them
    const soil = LOW - 0.02, trees = layout === 'gravel' ? [[-0.6, -3.05, 3.1, 1.0, 3], [5.45, 0.5, 2.1, 0.62, 3]] : [[-0.9, -3.1, 3.3, 1.15, 3]]; for (const [x, z, h, r, n] of trees) pl.tree(x, soil, z, h, r, pal.tree, pl.T(x), n, planting === 'dry' ? '#8d8272' : '#d6d0c4');
    const clear = m => (x, z, r) => where.free(x, z, r) && !trees.some(([a, b]) => hypot(x - a, z - b) < 0.22 + r) && !this.spots.some(([a, b]) => hypot(x - a, z - b) < 0.10 + r * 0.7) && x + r < 5.97 && z + r < 3.97 && m;
    const K = KINDS[planting], front = (x, z) => clamp((3.0 - z) * 0.2) * 0.5; pl.fill(where.beds[0], soil, clear(1), 34, (x, z) => clamp((-2.3 - z) / 1.3), K, pal);
    if (planting !== 'dry') { pl.hedge([5.58, 5.92, -0.6, 3.0], soil, 0.62); pl.fill([5.05, 5.5, -0.7, 3.2], soil, clear(1), 14, () => 0.12, K, pal); } else pl.fill(where.beds[1], soil, clear(1), 12, () => 0.35, K, pal);
    pl.fill(where.beds[2], soil, clear(1), 34, () => 0.14, K, pal); pl.fill([5.05, 5.9, 3.1, 3.9], soil, clear(1), 5, () => 0.2, K, pal);
    if (layout === 'round') { pl.fill([EDGE + 0.5, 5.0, -0.75, 3.2], soil, clear(1), 24, () => 0.22, K, pal); } if (layout === 'gravel') { pl.fill([-0.9, 5.0, -0.9, 3.2], soil, (x, z, r) => clear(1)(x, z, r) && !(x < 0.6 && z < 0.9 && z > -1.4), 17, (x, z) => 0.10 + 0.45 * noise2(x, z), K, pal); }
    if (layout === 'lawn') for (let i = 0; i < 7; i++) { const x = EDGE + 0.72 + (i % 2) * 0.3, z = 1.12 + i * 0.29; if (!this.spots.some(([a, b]) => hypot(x - a, z - b) < 0.2)) pl.spires(x, soil, z, 0.17, 0.36, pal.flower[0]); }
    pl.fill([-5.45, -2.9, -3.66, -3.15], 0.38, () => true, 11, (x, z) => clamp((-3.1 - z) / 0.7) * 0.7, K, pal);
    for (const [x, z, w] of this.pots) { const T = built(5.2, 0.14); w > 0.45 ? pl.ball(x, w * 0.86 + top(x), z, w * 0.52, pal.green, T) : pl.mound(x, w * 0.86 + top(x), z, w * 0.5, 0.3, pal.flower[0], T); }
    this.green = []; const g = [[pl.leaves, GEO.leaf(), M.leafy], [pl.blades, GEO.blade(), M.leaf], [grass, GEO.grass(), M.leaf, false], [pl.blooms, GEO.bloom(), M.bloom, false], [pl.plumes, GEO.plume(), M.leaf, false], [pl.cores, GEO.core(), M.core], [pl.sticks, GEO.stick(), M.stick]]; for (const [l, geo, mat, cast] of g) if (l.m.length) { const m = l.mesh(geo, mat, 'root', deep.root, { cast }); this.green.push(m); G.add(m); }
    if (pl.hearts.m.length) G.add(pl.hearts.mesh(softBox(0.02), M.heart, 'block', deep.blockPlant));
    if (this.#parts) { this.#scene.remove(this.#parts); this.#parts.traverse(o => o.geometry?.dispose()); } this.#parts = G; this.#scene.add(G); this.#dirty = true;
  }

  #listen() {
    const on = (t, e, f, o) => { t.addEventListener(e, f, o); this.#off.push(() => t.removeEventListener(e, f, o)); }, c = this.#c;
    const size = new ResizeObserver(() => this.#ask()), see = new IntersectionObserver(e => { this.#seen = e.at(-1).isIntersecting; if (this.#seen) this.#ask(); });
    size.observe(c); see.observe(c); this.#off.push(() => { size.disconnect(); see.disconnect(); });
    on(c, 'webglcontextrestored', () => { this.#dirty = true; this.#ask(); });
    // mouse: drag turns, right or shift drag moves. Touch steers only in explore mode, on the page it belongs to the scrolling
    const at = () => { const p = [...this.#touch.values()], m = p.reduce(([x, y], q) => [x + q[0] / p.length, y + q[1] / p.length], [0, 0]); return [...m, p.length > 1 ? hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0]; };
    on(c, 'mousedown', e => e.preventDefault()); on(c, 'contextmenu', e => e.preventDefault());
    on(c, 'pointerdown', e => { if (e.pointerType === 'touch' && !this.#free) return; this.#touch.set(e.pointerId, [e.clientX, e.clientY]); this.#pan = e.button === 2 || e.shiftKey; c.setPointerCapture(e.pointerId); c.style.cursor = 'grabbing'; this.#hold(); });
    on(c, 'pointermove', e => { if (!this.#touch.has(e.pointerId)) return; const a = at(); this.#touch.set(e.pointerId, [e.clientX, e.clientY]); const b = at(), dx = b[0] - a[0], dy = b[1] - a[1];
      if (this.#touch.size > 1) { this.pan(dx, dy); if (a[2] && b[2]) this.zoom(b[2] / a[2], b[0], b[1]); } else this.#pan ? this.pan(dx, dy) : this.nudge(-dx * 0.005, dy * 0.004); });
    const drop = e => { if (this.#touch.delete(e.pointerId) && !this.#touch.size) { c.style.cursor = 'grab'; this.#release(); } }; for (const n of ['pointerup', 'pointercancel']) on(c, n, drop); c.style.cursor = 'grab';
    this.#off.push(() => c.parentNode?.removeEventListener('wheel', this.#wheel));
  }
  #wheel = e => { e.preventDefault(); this.zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -120, 120) * (e.ctrlKey ? 0.012 : 0.0022)), e.clientX, e.clientY); }; // only listens in explore mode, so the page never waits for it; on the whole stage, so it also works over the buttons and the panel
  #ask() { if (!this.#raf && this.#parts && !this.#dead) this.#raf = requestAnimationFrame(t => this.#tick(t)); }
  #tick(t) {
    this.#raf = 0; if (!this.#seen || this.#dead) { this.#last = 0; return; }
    const gap = this.#last ? t - this.#last : 16, dt = min(0.05, gap / 1000); let live = false;
    if (this.#lay) { const k = clamp((t - this.#lay.t0) / 1300); for (const n of this.#lay.names) this.lays[n].uLay.value = k; this.#dirty = true; if (k < 1) live = true; else this.#lay = null; }
    if (this.#glide) { if (t - this.#glide.t0 < this.#glide.ms) live = true; else this.#glide = null; }
    const k = this.#calm.matches ? 1 : 1 - Math.exp(-dt * (this.#back ? 3.2 : 13)); let far = 0; for (const n in this.#want) { const d = this.#want[n] - this.#hand[n]; far = max(far, abs(d)); this.#hand[n] += d * k; } if (far > 0.0008 && k < 1) live = true; else Object.assign(this.#hand, this.#want);
    const moving = live || this.#dirty || !!this.#touch.size; clearTimeout(this.#rest); this.#soft = moving && this.#shown; if (this.#soft) this.#rest = setTimeout(() => this.#ask(), 160); // fewer pixels while it moves, all of them when it stops
    this.#shown = true; this.#stale ||= this.#dirty; this.#dirty = false; this.draw(t);
    if (this.#soft && gap > 24 && gap < 200) this.#slow++; else this.#slow = max(0, this.#slow - 0.5);          // too slow for a while: fewer still
    if (this.#slow > 16 && this.#ease > 0.3) { this.#ease *= 0.75; this.#slow = 0; }
    this.#last = t; if (live) this.#ask();
  }

  // Where the camera stands: { yaw, pitch, d, look } and x y z, what is done to the picture afterwards (shift, enlarge)
  #road(tall) {
    if (this.#fixed) return this.#fixed; const i = min(6, floor(this.#p)), k = smooth(0, i === 6 ? 1 : 0.9, this.#p - i), [a, b] = [STAND[i], STAND[(i + 1) % 7]].map(r => (tall ? r.tall : r.wide));
    return { yaw: mix(a.yaw, b.yaw, k), pitch: mix(a.pitch, b.pitch, k), size: a.size ** (1 - k) * b.size ** k, look: a.look.map((x, i) => mix(x, b.look[i], k)), pts: a.pts.map((p, i) => p.clone().lerp(b.pts[i], k)) };
  }
  #stand({ yaw, pitch, d, look: [x, y, z] }, a) { const c = this.#cam; c.position.set(x + d * sin(yaw) * cos(pitch), y + d * sin(pitch), z + d * cos(yaw) * cos(pitch)); c.near = max(0.15, d - 15); c.far = d + 18; c.aspect = a; c.lookAt(x, y, z); c.updateProjectionMatrix(); c.updateMatrixWorld(); return c; }
  #pose(a, place) {
    const h = this.#hand; if (this.#free) { const b = this.#whole(a, place); return { ...b, yaw: b.yaw + h.yaw, pitch: b.pitch + h.pitch, d: b.d / Math.exp(h.zoom), look: [b.look[0] + h.x, b.look[1] + h.y, b.look[2] + h.z] }; }
    const q = this.#road(place.tx === 1), P = { yaw: q.yaw + h.yaw, pitch: clamp(q.pitch + h.pitch, 0.05, 1.5), d: q.size / 2 / HALF, look: q.look }; this.#stand(P, a);
    const [x, y, z] = place.l === undefined ? [place[0], place[1], place[2] * min(1, a / 1.38)] : this.#fit(a, place, q.pts, h); return { ...P, x, y, z };
  }
  // explore mode starts from here: all of the garden, on a real camera that can walk up to it
  #whole(a, place) {
    const key = [a.toFixed(3), ...Object.values(place)].join(); if (this.#whence?.key === key) return this.#whence; const tall = a < 1, look = [-0.9, 0, 0.1], B = { key, yaw: tall ? 1.0 : 0.6, pitch: tall ? 0.8 : 0.5, d: 40, look, x: 0, y: 0, z: 1 };
    for (let i = 0; i < 4; i++) { this.#stand(B, a); const f = this.#fit(a, place, SHAPE); B.x = f[0]; B.y = f[1]; B.d /= f[2]; } return this.#whence = B;
  }
  // As large as `pts` can be inside `room` while the model's own edge stays clear of the words, which hold everything left of `tx` and below `ty`
  #fit(a, { l, t, r, b, tx = 0, ty = 1 }, pts, hand) {
    const flat = p => { D.copy(p).project(this.#cam); return [D.x * a / 2, -D.y / 2]; }, q = pts.map(flat), xs = q.map(p => p[0]), ys = q.map(p => p[1]), x0 = min(...xs), x1 = max(...xs), y0 = min(...ys), y1 = max(...ys);
    const e = 0.9 * smooth(0.4, 0.8, this.#p) * (1 - smooth(1.2, 1.5, this.#p)), foot = FOOT.map(p => flat(AT.set(p.x > 0 ? p.x + e : p.x, p.y, p.z > 0 ? p.z + e : p.z))); // the drawing's measures hang over the edge
    const low = (X0, X1) => { let m = -9; for (const [i, [xa, ya]] of foot.entries()) { if (xa >= X0 && xa <= X1) m = max(m, ya); for (const [xb, yb] of foot.slice(i + 1)) for (const X of [X0, X1]) if ((xa - X) * (xb - X) < 0) m = max(m, mix(ya, yb, (X - xa) / (xb - xa))); } return m; }; // the lowest point of the model between two uprights
    const over = (z, cx, cy) => (tx > 0 ? low(-cx / z, (tx * a - cx) / z) * z + cy - ty : -1), at = (z, sx, sy) => [r * a - x1 * z - sx, t - y0 * z + sy], fits = (z, sx = 0, sy = 0) => { const [cx, cy] = at(z, sx, sy); return x0 * z + cx >= l * a - 1e-6 && y1 * z + cy <= b + 1e-6 && over(z, cx, cy) <= 0; };
    const most = (hi, ok) => { let lo = 0; if (ok(hi)) return hi; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; ok(m) ? lo = m : hi = m; } return lo; };
    let z = most(6, k => k > 0 && fits(k)); const sx = most(max(0, ((r - l) * a - (x1 - x0) * z) / 2), k => fits(z, k)), sy = most(max(0, (b - t - (y1 - y0) * z) / 2), k => fits(z, sx, k)); let [cx, cy] = at(z, sx, sy);
    if (hand && (hand.zoom || hand.x || hand.y)) { const k = Math.exp(hand.zoom), mx = (x0 + x1) / 2 * z + cx, my = (y0 + y1) / 2 * z + cy; cx = mx - (mx - cx) * k + hand.x; cy = my - (my - cy) * k + hand.y; z *= k; cy -= max(0, over(z, cx, cy)); } // however far the visitor goes, the words stay free
    return [cx / a * 2 - 1, 1 - cy * 2, z];
  }
  #camera(t, W, H, place) {
    const a = W / H; let P = this.#pose(a, place); if (this.#glide) { const A = this.#glide.from, k = smooth(0, 1, (t - this.#glide.t0) / this.#glide.ms), g = n => A[n] ** (1 - k) * P[n] ** k, m = n => mix(A[n], P[n], k); P = { yaw: m('yaw'), pitch: m('pitch'), d: g('d'), z: g('z'), x: m('x'), y: m('y'), look: P.look.map((q, i) => mix(A.look[i], q, k)) }; }
    this.#now = P; const c = this.#stand(P, a), { x, y, z } = P;
    c.projectionMatrix.premultiply(new THREE.Matrix4().set(z, 0, 0, x, 0, z, 0, y, 0, 0, 1, 0, 0, 0, 0, 1)); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    this.halos.material.uniforms.uPx.value = H / 2 * z / HALF;
  }

  // ---- the visitor's hand
  #hold() { this.#back = false; clearTimeout(this.#letGo); }
  #release() { clearTimeout(this.#letGo); if (!this.#free) this.#letGo = setTimeout(() => this.home(), 2600); this.#ask(); }
  #solid() { return SOLID.filter(o => this.#p >= o.from || this.#p < 0.3); }
  #eye(w = this.#want) { const b = this.#whence, y = b.yaw + w.yaw, q = b.pitch + w.pitch, d = b.d / Math.exp(w.zoom); return V(b.look[0] + w.x + d * sin(y) * cos(q), b.look[1] + w.y + d * sin(q), b.look[2] + w.z + d * cos(y) * cos(q)); }
  #keep(was) {                                       // what a visitor may do. Explore: above the ground, outside every solid thing, near the plot
    const w = this.#want;
    if (!this.#free) { w.zoom = clamp(w.zoom, -0.3, 0.9); w.yaw = clamp(w.yaw, -0.6, 0.65); w.pitch = clamp(w.pitch, -0.35, 0.6); w.x = clamp(w.x, -0.4, 0.4); w.y = clamp(w.y, -0.4, 0.4); }
    else if (this.#whence) {
      const b = this.#whence, L = b.look; w.zoom = clamp(w.zoom, FURTHEST, Math.log(b.d / NEAREST)); w.pitch = clamp(w.pitch, 0.03 - b.pitch, 1.52 - b.pitch); w.x = clamp(w.x, -6.5 - L[0], 6 - L[0]); w.z = clamp(w.z, -4 - L[2], 4 - L[2]); w.y = clamp(w.y, LOW - L[1], 2.4 - L[1]);
      const solid = this.#solid().slice(2), hit = e => solid.some(o => o.box.distanceToPoint(e) < 0.24), floorAt = e => (abs(e.z) > 4.3 || e.x > 6.3 || e.x < -8.3 ? -1.45 : e.x < EDGE + 0.15 ? 0.2 : LOW + 0.2);
      for (let i = 0; i < 80 && this.#eye().y < floorAt(this.#eye()); i++) w.pitch = min(w.pitch + 0.02, 1.52 - b.pitch);
      if (was !== undefined && w.zoom > was) { const to = w.zoom; for (w.zoom = was; w.zoom < to;) { const z = w.zoom; w.zoom = min(to, z + 0.03); if (hit(this.#eye())) { w.zoom = z; break; } } }
      for (let i = 0; i < 90 && w.zoom > FURTHEST && hit(this.#eye()); i++) w.zoom -= 0.04;
    }
    if (!this.#touch.size) this.#release(); this.#ask(); return this;
  }

  #prepare() {                                       // everything that follows from p
    const p = this.#p, u = this.#u, dusk = this.dusk = smooth(5.05, 5.6, p) * (1 - smooth(6.1, 6.6, p)), on = smooth(5.4, 5.8, p) * (1 - smooth(6.1, 6.45, p)), k = smooth(0, 1, dusk), low = sin(PI * dusk), sun = this.sun;
    u.uP.value = p; u.uDusk.value = dusk; u.uOn.value = on;
    sun.position.set(mix(9, 12.5, low), mix(13, 5.5, low * 0.9), mix(5.5, 3, low)); sun.color.setRGB(...DAY.sun.map((c, i) => mix(c, DUSK.sun[i], k))); if (low > 0.01 && p < 6) sun.color.lerp(new THREE.Color('#ff9a52'), low * 0.6); sun.intensity = mix(DAY.power, DUSK.power, k);
    this.sky.color.setRGB(...DAY.sky.map((c, i) => mix(c, DUSK.sky[i], k))); this.sky.groundColor.setRGB(...DAY.earth.map((c, i) => mix(c, DUSK.earth[i], k))); this.sky.intensity = mix(DAY.fill, DUSK.fill, k); this.#scene.environmentIntensity = mix(DAY.env, DUSK.env, k);
    for (const { l, power, on: at } of this.#lamps) l.intensity = power * smooth(at, at + 0.07, p) * (1 - smooth(6.1, 6.45, p));
    const draw = p < 1 ? smooth(0.42, 1, p) : 1, fade = 1 - smooth(1.02, 1.3, p); this.ink.uDraw.value = draw * 1.0; this.ink.uFade.value = fade; for (const m of this.plan) m.visible = p > 0.42 && p < 1.3; this.halos.visible = on > 0;
    for (const m of this.green) m.visible = p < 1 || p > 4;      // nothing grows between the first spade and the topsoil
    for (const { l } of this.#lamps) l.visible = p > 5 && p < 6.7;
    if (this.#stale && (!this.#soft || this.#turn++ % 3 === 0)) { this.#r.shadowMap.needsUpdate = true; this.#stale = false; } // while things move the shadows follow every third picture
  }
  #shoot(t, W, H, px, place) { this.#prepare(); this.#camera(t, W, H, place); this.ink.uRes.value.set(W, H); this.ink.uPx.value = px * (W / px < 600 ? 0.8 : 1); this.#r.render(this.#scene, this.#cam); }
  draw(t = performance.now()) {
    const c = this.#c, w = c.clientWidth || c.width, h = c.clientHeight || c.height, most = (this.#soft ? MOVE * this.#ease : REST) * (this.#low ? 0.55 : 1), px = min(devicePixelRatio || 1, 2, sqrt(most / (w * h))), W = Math.round(w * px), H = Math.round(h * px); if (!W || !H) return;
    if (c.width !== W || c.height !== H) this.#r.setSize(W, H, false); this.#shoot(t, W, H, px, this.#place);
  }

  // ---------------------------------------------------------------- for the pages
  set(part) {
    const next = { ...this.#choice, ...part }, was = this.#choice; if (!PAVING[next.paving] || !PLANTING[next.planting] || !LAYOUTS[next.layout]) throw new RangeError('This garden cannot be built: ' + JSON.stringify(part));
    if (['paving', 'planting', 'layout'].every(k => next[k] === was[k])) return this;
    this.#choice = next; if (!this.#parts) return this; this.#build();
    const names = [...(next.paving !== was.paving ? ['paving'] : []), ...(next.planting !== was.planting || next.layout !== was.layout ? ['plants'] : [])]; for (const n of ['paving', 'plants']) this.lays[n].uLay.value = 1;
    if (this.#shown && !this.#calm.matches && this.#seen) { for (const n of names) this.lays[n].uLay.value = 0; this.#lay = { names, t0: performance.now() }; } else this.#lay = null;
    this.#ask(); return this;
  }
  making(p) { p = clamp(+p || 0, 0, 7); if (this.#calm.matches) p = Math.round(p); if (p !== this.#p) { this.#p = p; this.#dirty = true; if (this.#free) this.#keep(); else if (Object.values(this.#want).some(n => n)) { this.#touch.clear(); this.home(); } this.#ask(); } return this; }
  #go(ms) { this.#glide = this.#now && this.#shown && ms && !this.#calm.matches ? { from: this.#now, t0: performance.now(), ms } : null; this.#ask(); return this; }
  view(v, ms = 700) { v = typeof v === 'string' ? VIEWS[v] ?? VIEWS.hero : v; this.#fixed = v ? ready(v) : null; return this.#go(ms); }
  // free look
  explore(on, ms = 1100) { this.#free = !!on; this.#touch.clear(); this.#hold(); this.#hand = rested(); this.#want = rested(); this.#whence = null; this.#c.style.touchAction = on ? 'none' : ''; this.#c.parentNode[on ? 'addEventListener' : 'removeEventListener']('wheel', this.#wheel, { passive: false }); return this.#go(ms); }
  nudge(yaw, pitch) { this.#hold(); this.#want.yaw += yaw; this.#want.pitch += pitch; return this.#keep(); }
  pan(dx, dy) {                                      // in pixels of the page: what lies under the finger comes along
    const w = this.#want, H = this.#c.clientHeight, P = this.#now; this.#hold(); if (!this.#free) { w.x += dx / H; w.y += dy / H; return this.#keep(); }
    const k = P.d * 2 * HALF / H, s = sin(P.yaw), c = cos(P.yaw), up = dy * k; w.x -= dx * k * c; w.z += dx * k * s; if (P.pitch > 0.5) { w.x -= up / sin(P.pitch) * s; w.z -= up / sin(P.pitch) * c; } else w.y += up; return this.#keep();
  }
  zoom(k, cx, cy) {                                  // towards the point of the page under the pointer
    const w = this.#want, was = w.zoom, b = this.#c.getBoundingClientRect(); this.#hold(); w.zoom += Math.log(k); this.#keep(was);
    if (this.#free && w.zoom > was && cx !== undefined) { const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((cx - b.left) / b.width * 2 - 1, 1 - (cy - b.top) / b.height * 2), this.#cam); const from = ray.ray.origin, hit = this.#solid().map(o => ray.ray.intersectBox(o.box, V())).filter(Boolean).sort((p, q) => p.distanceTo(from) - q.distanceTo(from))[0];
      if (hit) { const f = 1 - Math.exp(was - w.zoom), L = this.#whence.look; w.x += (hit.x - L[0] - w.x) * f; w.y += (hit.y - L[1] - w.y) * f; w.z += (hit.z - L[2] - w.z) * f; this.#keep(); } }
    else if (this.#free && w.zoom < was) { const f = Math.exp((w.zoom - was) * 0.7); w.x *= f; w.y *= f; w.z *= f; this.#keep(); }
    return this;
  }
  home() { this.#hold(); this.#back = true; this.#want = rested(); this.#hand.yaw -= Math.round(this.#hand.yaw / TAU) * TAU; this.#ask(); return this; }
  place(x, y, scale) { this.#place = typeof x === 'object' ? x : [x, y, scale]; this.#ask(); return this; }
  async still(width, height, place = [0, 0, 0.94]) { // the garden as it stands now, in the middle of its own picture
    await this.ready; this.#soft = false; const out = document.createElement('canvas'), lay = this.#lay; out.width = width; out.height = height; if (lay) { for (const n of lay.names) this.lays[n].uLay.value = 1; this.#lay = null; this.#dirty = true; }
    this.#r.setSize(width, height, false); this.#shoot(performance.now(), width, height, width / 700, place); out.getContext('2d').drawImage(this.#c, 0, 0); this.draw();
    return new Promise((ok, no) => out.toBlob(b => (b ? ok(b) : no(new Error('No picture')))));
  }
  dispose() { this.#dead = true; cancelAnimationFrame(this.#raf); clearTimeout(this.#rest); clearTimeout(this.#letGo); this.#off.forEach(f => f()); this.#scene?.traverse(o => { o.geometry?.dispose(); [o.material ?? []].flat().forEach(m => m.dispose()); }); this.#scene?.environment?.dispose(); this.ink?.tW.value.dispose(); Object.values(this.tex ?? {}).forEach(t => { t.tC.value.dispose(); t.tN.value.dispose(); }); this.#r?.dispose(); }
}
const noise2 = (x, z) => clamp(0.5 + 0.6 * wave(x * 0.9, z * 0.9));
