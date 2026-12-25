// One back garden, built in front of you. The API is in README.md. Units are metres.
// x runs from the house (-6) down the garden (6), z from the fence (-4) to the cut edge (4). y = 0 is the patio, the lawn lies PLOT.drop lower.
// Every piece carries its own time in an attribute, the shaders do the rest: making(p) only sets one number.
import * as THREE from 'three';
import { FIRST, PAVING, PLANTING, LAYOUTS, PLOT } from './data.mjs';
import { FIRST_SEEN, SMALL, picture } from './pictures.mjs';
import { clamp, mix, smooth, fit, beside } from './fit.mjs';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, sqrt, hypot, floor, PI } = Math;
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const LOW = -PLOT.drop, EDGE = -6 + PLOT.patio, DECK = LOW + 0.16;        // EDGE: where the patio ends and the wall stands
// The terrace: top(x) is its surface, level with y = 0 at the house and falling 1 in PLOT.fall to RIM at the wall. Under it slab, bed and sub-base; the steps share out what is left
const FALL = 1 / PLOT.fall, TILT = -Math.atan(FALL), top = x => -(x + 6) * FALL, RIM = top(EDGE), RISE = (PLOT.drop + RIM) / 3, BED = 0.03 + PLOT.bed / 1000, UNDER = BED + PLOT.subBase / 1000, DEEP = LOW - 0.34;
const DPC = PLOT.dpc / 1000;                                              // the damp-proof course, above the terrace at the house
export const BUILD = { top, RIM, RISE, UNDER, DPC, LOW, EDGE }; // for the tests
const DECKED = [2.5, 5.7, -3.7, -0.9], BOARDS = 19;                       // x0, x1, z0, z1
const RAISED = [-5.6, -2.75, -3.82, -3.05], HEDGE = [5.58, 5.92, -0.6, 3.0], COPING = EDGE - 0.28; // the raised bed on the terrace, the hedge, where the paving meets the coping
const BAYS = [-5.95, -4.7, -3.45, EDGE, -0.55, 1.1, 2.75, 4.36, 5.95];    // fence posts, never more than 1.8 m apart
const PERGOLA = [[DECKED[0] + 0.22, DECKED[1] - 0.22], [DECKED[2] + 0.24, DECKED[3] - 0.24]];
const POTS = [[-5.55, -2.25, 0.46], [-5.5, 2.95, 0.5], [-2.75, 3.45, 0.42]];
const FOV = 20, HALF = Math.tan(FOV / 2 * PI / 180);
const lots = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const wave = (x, z) => sin(x * 1.3 + z * 2.1) * 0.5 + sin(x * 2.7 - z * 1.7 + 1) * 0.3 + sin(x * 5.1 + z * 4.3) * 0.2;

// the tired garden, before anything is dug: it slopes away from the house. The plan is drawn on this surface
const oldY = (x, z) => -0.05 - 0.036 * (x + 6) + 0.035 * wave(x, z) * smooth(-6, -3, x);

// ---------------------------------------------------------------- when things come. T = [leaves, sets out, travels, way]
// A piece comes in from outside the picture, at its full size, and is set down. way: 1 lowered from above; 2 + c carried in from the side, c metres above its place; the same negative: from the side
// and then across, in under the pergola; 0 stays where it is (contact shadows, blades of grass). Taken away between 0 and 1, last in, first out.
// The page rests at whole numbers: there nothing may hang in the air. So what lands in a chapter lands in its last two thirds, and sets out in the same chapter
const LEFT = 0.28, when = t => { const i = Math.ceil(t) - 1; return i + 0.30 + 0.68 * (t - i); };
export const built = (b, takes, way = 1) => { const at = when(b + takes), go = way ? 0.30 : 0.05; return [0.02 + 0.28 * (1 - clamp((b - 1.5) / 4)), at - go, go, way]; };
const ALWAYS = [9, 0, 1, 0];

// ---------------------------------------------------------------- shaders: added to the standard material of three.js
const NOISE = /* glsl */`
uniform highp sampler3D tNoise;                      // 32 random numbers a side, repeating: one look-up where eight sums were
float noise(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return texture(tNoise,(i+f+.5)/32.).r; }
float fbm(vec3 p){ return noise(p)*.5+noise(p*2.1+7.)*.27+noise(p*4.3+3.)*.15+noise(p*8.9)*.08; }
vec3 bump(vec3 pos, vec3 n, float h, float face){ vec3 sx=dFdx(pos), sy=dFdy(pos), r1=cross(sy,n), r2=cross(n,sx); float det=dot(sx,r1)*face; vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*n-g); }
float fine(vec3 p){ return 1.-smoothstep(.25,.9,length(fwidth(p))); }     // small things fade out before they flicker
float band(float s, float w, float a, float b){ return clamp(min(s+w*.5,b)-max(s-w*.5,a),0.,w)/w; } // how much of a pixel a line covers
vec3 lawn(vec2 g){ float b=noise(vec3(g*3.,9.)), d=noise(vec3(g*17.,1.)), e=noise(vec3(g*70.,4.)); // measured on photographs of real lawns: a little yellower than one thinks. It changes from blade to blade; over a hand's width hardly at all, or the mown stripes drown
  return mix(vec3(.108,.198,.036),vec3(.146,.222,.047),smoothstep(.1,.9,b*.3+d*.25+e*.45))*(.76+.07*d+.32*e); }`;
const MAPS = /* glsl */`
vec3 onto(vec3 pos, vec3 n, vec2 uv, vec3 m, float str){ // a normal map without uv coordinates of its own
  vec3 dx=dFdx(pos), dy=dFdy(pos), a=cross(dy,n), b=cross(n,dx); vec2 ux=dFdx(uv), uy=dFdy(uv); vec3 T=a*ux.x+b*uy.x, B=a*ux.y+b*uy.y; float l=max(dot(T,T),dot(B,B)); if(l<=0.) return n;
  l=inversesqrt(l)*faceDirectionOf; m=m*2.-1.; return normalize(T*l*m.x*str+B*l*m.y*str+n*m.z); }`;
// Light from the sky is held back where something stands close by. TOP is the garden seen straight from above as a map of heights (#heights), drawn whenever a piece has moved;
// a point asks on two rings around it, a hand and a stride away, whether the map is higher there. No pass over the picture, and it holds in every chapter and from every side
const TOP = { x: -8.2, z: -4.3, w: 14.6, d: 8.6, lo: -1.75, hi: 1.75 };                // everything above `hi` (rafters, roof) is left out: it would count as solid to the ground
const FLIP = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide }; // the shadow map draws the other side
const HOLLOW = /* glsl */`
uniform sampler2D tTop; uniform int uRays; uniform float uRest; uniform vec4 uHaze; uniform float uFar;
float above(vec3 q, float lod){ vec2 u=(q.xz-vec2(${TOP.x},${TOP.z}))/vec2(${TOP.w},${TOP.d}); return mix(${TOP.lo},${TOP.hi},textureLod(tTop,1.-u,lod).r)-q.y; }
float hollow(vec3 p, vec3 n){
  vec3 a=normalize(cross(n,abs(n.y)>.7?vec3(1,0,0):vec3(0,1,0))), b=cross(n,a); float s=0., f=float(uRays);
  for(int i=0;i<uRays;i++){ float t=6.2832*(float(i)+.3)/f; vec3 d=n*.55+a*cos(t)+b*sin(t); s+=smoothstep(.01,.14,above(p+d*.15,.6))+.8*smoothstep(.03,.45,above(p+d*.5,2.2)); }
  return clamp(1.-s/f*.95,.12,1.); }`;
const SPECK = { value: new THREE.Data3DTexture(Uint8Array.from({ length: 32768 }, (r => () => r() * 256)(lots(5))), 32, 32, 32) };
Object.assign(SPECK.value, { format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true });
// The evening lamps are ours, not lights of three.js: those would need a second set of all shaders. By day the loop is skipped, and a lamp that does not reach a point costs nothing there
const BULBS = 8, BULB = `uniform float uLit; uniform vec4 uLampAt[${BULBS}]; uniform vec3 uLampCol[${BULBS}];`;
const LAMPS = THREE.ShaderChunk.lights_fragment_begin.replace('IncidentLight directLight;', `IncidentLight directLight;
  if(uLit>.5) for(int i=0;i<${BULBS};i++){ vec3 lv=(viewMatrix*vec4(uLampAt[i].xyz,1.)).xyz-geometryPosition; float ld=length(lv); if(ld>=uLampAt[i].w) continue;
    directLight.direction=lv/ld; directLight.color=uLampCol[i]*getDistanceAttenuation(ld,uLampAt[i].w,1.7); directLight.visible=true; RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight); }`);
// thin leaves and petals let the sun through: seen against the light they glow
const THROUGH = LAMPS.replace(/(NUM_DIR_LIGHTS > 0[\s\S]*?)(RE_Direct\()/, '$1reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(.30,.34,.11)*sqrt(max(0.,-dot(leafN,directLight.direction)*dot(leafN,geometryViewDir))); $2');
const lamplit = (mat, u) => { mat.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${BULB}`).replace('#include <lights_fragment_begin>', LAMPS); }; mat.customProgramCacheKey = () => 'lamplit'; return mat; }; // for a material with nothing else of its own
const TIME = /* glsl */`
uniform float uP,uLay,uFlat; uniform mat4 uPV; uniform vec3 uWay; // the camera; what counts as the side: x or z, and how far across
float come(float t, float a, float d){ return clamp((t-a)/d,0.,1.); }
vec3 way(float w, float k, vec2 at){ // how far from its place a piece is at k: at 0 just outside the picture, whatever the picture's shape
  float a=abs(w), q; if(k>=1.||a<.5) return vec3(0.);
  vec3 U=w==1.?vec3(0,1,0):vec3(uWay.x,0.,uWay.y); vec4 c=uPV*vec4(at.x,0.,at.y,1.), d=uPV*vec4(U,0.); vec2 g=w==1.?vec2(c.y,d.y):vec2(c.x,d.x)*sign(d.x);
  float h=clamp((c.w-g.x)/max(g.y-d.w,1e-3),0.,40.)+2.6; float far=0.;
#ifdef SHADE
  far=(w==1.?28.:17.)*(1.-smoothstep(0.,.36,k)); // the shadow sets out from further away still, so that it slides in too and is not suddenly there
#endif
  if(w==1.){ q=1.-k; return U*(h*q*q+far); }
  q=1.-min(k/.8,1.); vec3 o=U*(h*q*q+far); o.y+=(a-2.)*(1.-smoothstep(.62,1.,k)); if(w<0.) o.z+=uWay.z*(1.-smoothstep(.45,.82,k)); return o; }`;
const VERT = {                                       // block: a box of any size with the same soft edge everywhere. at: what the way in is measured from, one point for all that travels together
  block: ['attribute vec4 aT,aX; attribute vec3 aSize,aIn; varying vec3 vL,vW,vSz,vNl; varying float vSeed;', 'vec3 local=position*aSize+aIn*min(vec3(1.),aSize*24.);', 'vec3 root=instanceMatrix[3].xyz;', 'vL=local; vSz=aSize; vNl=normal; vSeed=aX.x;'],
  root: ['attribute vec4 aT,aX; attribute vec3 aRoot; varying vec3 vL,vW; varying float vSeed,vAo;', 'vec3 local=position;', 'vec3 root=aRoot;', 'vL=local; vSeed=aX.w;'],
};
const place = kind => /* glsl */`${VERT[kind][1]} ${VERT[kind][2]} ${VERT[kind][3]}
  bool stays=abs(aT.w)<.5; float k=uP<1.?1.-come(uP,aT.x,stays?.03:${LEFT}):come(uP,aT.y,aT.z), seed=${kind === 'block' ? 'aX.y' : 'fract(aRoot.x*7.3+aRoot.z*3.1)'}; k=min(k,stays?clamp(uLay*5.-4.,0.,1.):clamp((uLay*1.5-seed)*2.,0.,1.));
  vec4 wp=instanceMatrix*vec4(local,1.); if(stays) wp.xyz=root+(wp.xyz-root)*k; vW=wp.xyz; if(k<=0.${kind === 'block' ? '||uFlat<.5&&aSize.y<.12&&root.y>.3&&root.x<-5.6' : ''}) wp.xyz=vec3(0.,-90.,0.); else wp.xyz+=way(aT.w,k,${kind === 'block' ? 'aX.zw' : 'aRoot.xz'});`; // vW stays the place it is for: the grain of the stone must not swim while it travels. The window sill stays out of the map of heights: seen from above it would pass for a wall down to the ground
const FLAT = ' if(uFlat>.5) gl_Position.z=max(gl_Position.z,-gl_Position.w);';           // in the shadow map: what hangs above the map's reach still throws its shadow
function patch(mat, kind, surf = '', uni, o = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni, o.map, { tNoise: SPECK });
    if (kind) {
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${TIME}\n${VERT[kind][0]}`)
        .replace('#include <begin_vertex>', `vec3 transformed=position; ${place(kind)}`)
        .replace('#include <project_vertex>', `vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;${surf ? '' : FLAT}`)
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition=wp;');
      if (o.soft) s.vertexShader = s.vertexShader.replace('#include <defaultnormal_vertex>', // leaves are lit as the round thing they are part of
        'mat3 im=mat3(instanceMatrix); vec3 mid=(instanceMatrix*vec4(0.,.6,0.,1.)).xyz-aX.xyz; float ml=length(mid); vec3 transformedNormal=normalize(viewMatrix*vec4(normalize(im*vec3(0.,.1,1.))*.35+(ml>1e-3?mid/ml:vec3(0,1,0))+vec3(0.,.25,0.),0.)).xyz; vAo=ml;');
    } else if (o.vert) s.vertexShader = o.vert(s.vertexShader);
    if (o.cut) s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${o.cut}`).replace('#include <map_fragment>', FRONT);
    if (!surf) return;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uP,uDusk; varying vec3 vL,vW; ${kind === 'block' ? 'varying vec3 vSz,vNl;' : ''} ${kind ? 'varying float vSeed;' : ''} ${o.soft ? 'varying float vAo;' : ''} ${o.head || ''} ${BULB} uniform sampler2D tC,tN; uniform vec3 tMean;\n${CLOSE}\n${NOISE}\n${HOLLOW}\n${MAPS.replace('*faceDirectionOf', '')}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n float hgt=0., rgh=roughness; vec3 tan3=vec3(.5,.5,1.); vec2 tuv=vec2(0.); float tStr=0.; vec3 c=diffuseColor.rgb; ${surf.replace(/texture2D\((t[A-Z]\w*),([^()]*)\)\.rgb/g, 'close($1,$2)')} diffuseColor.rgb=c;`)
      .replace('#include <lights_fragment_begin>', o.soft ? THROUGH : LAMPS).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rgh,.05,1.);')
      .replace('#include <aomap_fragment>', o.soft || o.key === 'pad' ? '' : 'float dim=hollow(cameraPosition-vViewPosition*mat3(viewMatrix),nonPerturbedNormal*mat3(viewMatrix)); reflectedLight.indirectDiffuse*=dim; reflectedLight.indirectSpecular*=dim; reflectedLight.directDiffuse*=mix(1.,dim,.55*(1.-uRest)); reflectedLight.directSpecular*=dim;')
      .replace('#include <opaque_fragment>', o.key === 'pad' ? '#include <opaque_fragment>' : 'outgoingLight=mix(outgoingLight,uHaze.rgb,uHaze.a*smoothstep(-3.,9.,vViewPosition.z-uFar));\n#include <opaque_fragment>')
      .replace('#include <normal_fragment_maps>', o.soft ? '' : 'normal=bump(-vViewPosition,normal,hgt,faceDirection); if(tStr>0.) normal=onto(-vViewPosition,normal,tuv,tan3,tStr);');
    if (o.soft) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 leafN=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))), normal=normalize(normalize(vNormal)+leafN*.55); vec3 nonPerturbedNormal=normal;');
    if (o.glow) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', o.glow);
  };
  mat.customProgramCacheKey = () => [o.key, kind, surf.length, surf.slice(-60)].join();
  return mat;
}
// A visitor who comes nearer than a surface's picture is fine would see it stretched and soft. There the picture's own grain is laid over it once more, 3.7 times smaller and only its fine part (the picture over its own blur): sharp at any distance, and no larger pictures to fetch. Further off (m: the picture's points to one of the screen's) nothing changes
const CLOSE = `vec3 close(sampler2D t,vec2 uv){ vec3 a=texture2D(t,uv).rgb; vec2 w=fwidth(uv)*float(textureSize(t,0).x); float m=max(w.x,w.y); if(m<.8){ vec2 q=uv*3.7+.31; float l=max(log2(m*3.7),0.); a*=mix(vec3(1.),textureLod(t,q,l).rgb/max(textureLod(t,q,l+3.).rgb,vec3(.02)),.85*smoothstep(.8,.4,m)); } return a; }`;
const FRONT = `float q=(uAxis<.5?(vL.x+.5):(vL.z+.5)); q+=.07*(noise(vW*5.)-.5)+.03*(noise(vW*17.)-.5); if(uP<1.?uP>mix(uTime.x,uTime.x+.16,1.-q):uP<mix(uTime.y,uTime.z,q)||q>uLay*1.2) discard;`;
const SURF = {
  stone: `vec3 an=abs(vNl); vec2 fc=an.y>.6?vL.zx:an.x>.6?vL.zy:vL.xy; tuv=fc*.55*(vSeed>.5?1.:-1.)+vec2(vSeed*7.3,vSeed*3.9); vec3 tx=texture2D(tC,tuv).rgb/tMean; tan3=texture2D(tN,tuv*2.).xyz; tStr=.42;
    float n=fbm(vW*2.6+vSeed*31.), f=fine(vW*70.); c*=mix(vec3(1.),tx,1.5)*(.86+.26*n); c=mix(c,c*vec3(1.10,.95,.78),smoothstep(.48,.75,noise(vW*1.7+vSeed*53.))*.5); c*=1.+f*.13*(noise(vW*80.)-.5); hgt=f*.0006*noise(vW*70.); rgh=.74+.18*n;
    vec2 se=.5*vSz.xz-abs(vL.xz); float rim=min(se.x,se.y), old=noise(vW*vec3(9.,3.,9.)+3.), wet=smoothstep(.52,.78,fbm(vW*.8+4.)); if(an.y>.6){ c*=mix(1.,mix(.70,1.,smoothstep(0.,.02+.05*old,rim)),.85); c*=mix(vec3(1.),vec3(.80,.80,.79),wet*.8); rgh-=.20*wet; float rag=.001+.0085*old*noise(vW*31.)+.004*noise(vW*95.), off=smoothstep(rag+.0015,rag-.0015,rim); c=mix(c,c*vec3(.62,.58,.52),off*.8); hgt-=.004*off; }`,
  smoothstone: `float n=fbm(vW*2.+vSeed*31.); c*=.93+.13*n; c*=1.+fine(vW*90.)*.10*(noise(vW*95.)-.5); rgh=.40+.26*n; vec2 se=.5*vSz.xz-abs(vL.xz); c*=mix(.84,1.,smoothstep(0.,.03,min(se.x,se.y)));`,
  brick: `float n=fbm(vW*9.+vSeed*31.), f=fine(vW*60.); c*=.84+.32*n; c=mix(c,c*.62,smoothstep(.60,.80,noise(vW*6.+vSeed*77.))*.35); hgt=f*.0022*noise(vW*62.); rgh=.92;
    vec3 ab=abs(vNl); if(ab.y<.6){ vec2 bj=ab.x>.6?.5*vSz.zy-abs(vL.zy):.5*vSz.xy-abs(vL.xy); float bm=smoothstep(.0068,.0042,min(bj.x,bj.y)+.0026*(noise(vW*85.)-.5)); c=mix(c,vec3(.56,.49,.38)*(.72+.4*noise(vW*13.)),bm); hgt-=.004*bm*fine(vW*60.); }`,
  wood: `vec3 q=vL, an=abs(vNl); if(vSz.y>max(vSz.x,vSz.z)){ q=vL.yxz; an=an.yxz; } else if(vSz.z>vSz.x){ q=vL.zyx; an=an.zyx; } tuv=(an.y>.6?q.xz:q.xy)*vec2(.8,1.5)+vec2(vSeed*17.,vSeed*5.7); if(an.x>.6) tuv=q.yz*2.; vec3 tx=texture2D(tC,tuv).rgb/tMean; tan3=texture2D(tN,tuv).xyz; tStr=.8;
    c*=mix(vec3(1.),tx,.9)*(.90+.2*noise(q*vec3(1.4,9.,9.)+vSeed*9.)); if(an.x>.6){ vec2 rc=q.yz-vec2(vSeed-.5,-.35-.5*fract(vSeed*7.))*.16; float rr=length(rc)+.003*noise(vec3(q.yz*45.,vSeed)); c*=.74+.15*sin(rr*1150.)*fine(vec3(rr*300.,0.,0.))-.12*smoothstep(.55,.8,noise(vec3(atan(rc.y,rc.x)*14.,rr*6.,vSeed*9.))); } rgh=.62+.15*tx.g+.22*noise(q*vec3(2.,14.,14.)+vSeed*5.); float gr=smoothstep(.30,.78,fbm(vW*1.1+vSeed*3.)+.25*(noise(q*vec3(3.,40.,40.))-.5))*(vNl.y>.6?.24:.12); c=mix(c,vec3(dot(c,vec3(.32,.5,.18)))*vec3(1.12,1.02,.90),gr);`,
  plain: `float n=fbm(vW*2.3+vSeed*13.), f=fine(vW*45.); c*=.90+.18*n+f*.09*(noise(vW*48.)-.5); c*=mix(1.,.92,smoothstep(.55,.8,noise(vW*vec3(1.1,.5,1.1)+vSeed*7.))); hgt=f*.0007*noise(vW*52.); rgh=clamp(roughness+.3*(n-.5),.2,1.);
    float zw=max(fwidth(vW.z),1e-4), zs=(fract(vW.z/.42+.5)-.5)*.42; if(vSz.z>7.9&&vSz.x>1.5&&vSz.y<.1&&vNl.y>.6) c*=1.+.16*band(zs,zw,-.013,.013)-.46*band(zs,zw,.013,.040);`, // the seams of the zinc roof: a lit ridge and its shade
  leaf: `c*=mix(.42+.28*uRest,1.12,smoothstep(.0,.42,vAo))*(.74+.52*fract(vSeed*13.)); c=mix(c,c*vec3(1.35,1.14,.60),fract(vSeed*29.)*.34); c*=mix(.70,1.12,clamp(vL.y,0.,1.))*mix(vec3(.86,.90,.90),vec3(1.06,1.02,.90),noise(vW*.8)); rgh=.72;`,
  leafy: `c*=mix(.42+.28*uRest,1.12,smoothstep(.0,.42,vAo))*(.74+.52*fract(vSeed*13.)); c=mix(c,c*vec3(1.35,1.14,.60),fract(vSeed*29.)*.34); c*=mix(.70,1.12,clamp(vL.y,0.,1.)); rgh=.50; if(!gl_FrontFacing){ c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.02,1.10,.86),.35)*1.12; rgh=.8; }
    c*=texture(tLeaf,(vec2(step(.5,fract(vSeed*3.7)),step(.5,fract(vSeed*7.1)))+clamp(vec2(vL.x*1.05+.5,vL.y),.07,.95))*.5).rgb*4.63;`, // the skin of four real leaves, each stretched to fill its quarter of the picture
  blade: `c*=lawn(vW.xz)*mix(.45,1.75,vL.y*vL.y*.6+vL.y*.4)*(.68+.64*fract(vSeed*13.)); c=mix(c,vec3(.30,.26,.13),step(.955,fract(vSeed*41.))*.8); rgh=.75;`, // a blade is as green as the turf it stands in, dark at the foot
  inner: `float ia=noise(vW*46.), ib=noise(vW*110.+5.), il=smoothstep(.40,.80,ia*.6+ib*.4); c*=.35+2.6*il; hgt=.012*il*fine(vW*40.); rgh=.9;`, // the body behind the leaves: more leaves, further in
  bark: `c*=.80+.4*fbm(vW*14.); float pale=smoothstep(.30,.50,diffuseColor.g); c*=mix(1.,mix(.22,1.,smoothstep(.30,.42,noise(vW*vec3(13.,70.,13.)))),pale*.85)*mix(1.,mix(.45,1.,smoothstep(0.,.5,vW.y+.55+.2*noise(vW*20.))),pale); rgh=.85;`,
  bloom: `float br=length(vL.xz)*2.; c*=mix(.62,1.12,smoothstep(0.,.42,vAo+.18))*(.86+.3*fract(vSeed*13.)); c*=mix(.72,1.10,smoothstep(.15,1.,br)); c=mix(vec3(.50,.33,.05),c,smoothstep(.14,.30,br)); rgh=.7;`,
  pad: `vec2 pe=(.5-abs(vL.xz/vSz.xz))*vSz.xz; float pa=smoothstep(0.,vSz.y,pe.x)*smoothstep(0.,vSz.y,pe.y); diffuseColor.a=(.55-.35*uRest)*pa*pa; c=vec3(.03,.028,.02);`, // the soft dark where a thing meets the ground. height: how wide it fades
  round: `c*=.8+.4*fbm(vW*14.); rgh=.85; hgt=.004*noise(vW*40.)*fine(vW*30.);`,
  // the ground: tired grass, clay where it is dug, topsoil; on the cut sides the layers lie where they always lay
  ground: `float n=fbm(vW*1.5), f1=noise(vW*7.); vec3 gn=abs(normalize(cross(dFdx(vW),dFdy(vW)))); vec2 g=gn.y>.72?vW.xz:gn.x>gn.z?vW.zy:vW.xy; /* cut faces take the soil from the side, or it smears into planks */ vec3 dirt=texture2D(tSoil,g*.62).rgb*vec3(.80,1.02,1.45)*.74, clay=texture2D(tClay,g*.42).rgb*vec3(.74,.86,1.02)*(.78+.4*n);
    if(vSide>.5){ vec2 h=abs(vNs.z)>.5?vec2(vW.x,vW.y):vec2(vW.z+3.,vW.y); tuv=h*.62; float wob=.05*sin(vW.x*1.3+vW.z)+.06*f1, d=vH.x-.36+wob-vW.y; vec3 sub=texture2D(tC,tuv).rgb, top=texture2D(tSoil,h*.8).rgb*vec3(.42,.46,.55); tan3=texture2D(tN,tuv).xyz; tStr=1.1;
      sub=mix(sub*vec3(.62,.55,.50),sub*vec3(.80,.76,.72),smoothstep(.35,.85,d+.3*n)); c=mix(top,sub,smoothstep(-.05,.07,d));                 // dark topsoil, then subsoil, a little paler further down
      vec2 sg=h/.21, id=floor(sg), sr=fract(sin(vec2(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3))))*43758.5453), sq=sg-id-.3-.4*sr; float sz=fract(sr.x*17.+sr.y*31.);        // a few stones sit in it
      sq=mat2(.8,.6,-.6,.8)*sq*vec2(1.,1.5); float st=smoothstep(0.,.05,.07+.17*sz-length(sq)-.05*f1)*step(.62,fract(sr.x*7.3+sr.y*3.1))*smoothstep(-.12,.1,d); c=mix(c,mix(vec3(.13,.115,.095),vec3(.30,.27,.22),sz)*(.75+.5*n)*(1.+1.2*sq.y),st); tStr*=1.-.7*st; hgt=.012*st;
      if(vState.x<.5) c=mix(c,vec3(.10,.13,.04),smoothstep(.05,.015,vTop-vW.y+.03*f1)); else if(vState.y>.5&&vW.y>vH.y-.02) c=top; rgh=.95; }
    else { tuv=g*.5; vec3 old=texture2D(tTired,g*.36).rgb*vec3(1.05,1.,.85); old=mix(old,clay*.85,smoothstep(.58,.76,noise(vW*1.6+11.)+.18*(f1-.5))); c=mix(old,clay,vState.x); c=mix(c,dirt,vState.y); tan3=mix(mix(texture2D(tTiredN,g*.36).xyz,texture2D(tClayN,g*.42).xyz,vState.x),texture2D(tSoilN,g*.62).xyz,vState.y); tStr=1.3; hgt=.010*f1; float wet=smoothstep(.46,.70,fbm(vW*vec3(.7,0.,.7)+2.))*max(vState.x,vState.y); c*=mix(vec3(1.),vec3(.60,.56,.54),wet); rgh=.97-.30*wet; }`,
  // loose stuff: spread behind a ragged front
  sheet: `${FRONT}
    tuv=(abs(vN.y)>.5?vW.xz:abs(vN.x)>.5?vW.zy:vW.xy)*uGrain; vec3 tx=texture2D(tC,tuv).rgb/tMean; tan3=texture2D(tN,tuv).xyz; tStr=uGrain<1.?.3:1.3; c*=mix(vec3(1.),tx,uGrain<1.?.12:.95)*(.88+.24*noise(vW*2.)); if(uGrain<1.) c*=.9+.2*noise(vW*vec3(60.,60.,14.)); if(uGrain<1.) c=mix(c,vec3(.085,.105,.040),smoothstep(.56,.74,fbm(vW*1.4+2.))*.45); rgh=.95;`,
  turf: `if(vK<=0.) discard; if(uShape.w>0.){ if(vCoil<.5&&length(vG-uShape.xy)>uShape.w) discard; } if(vCoil<.5&&vG.x>${(DECKED[0] - .06).toFixed(2)}&&vG.y<${(DECKED[3] + .06).toFixed(2)}) discard;
    float ed=uShape.w>0.?uShape.w-length(vG-uShape.xy):min(min(vG.x-uEdge.x,uEdge.y-vG.x),min(vG.y-uEdge.z,uEdge.w-vG.y)); if(vCoil<.5&&ed<.055*noise(vec3(vG*8.,1.))) discard; tuv=vG*.9; vec3 tx=texture2D(tC,tuv).rgb/tMean; tan3=texture2D(tN,tuv).xyz; tStr=1.; c=lawn(vG)*mix(vec3(1.),tx,.9)*(1.+.115*vStripe)*mix(.62,1.,smoothstep(0.,.10,ed)); if(!gl_FrontFacing) c=vec3(.10,.066,.042)*(.5+.6*tx.g); rgh=.92;`,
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
    this.s.push(a, b, d); this.t.push(...T); this.x.push(this.rnd(), o.order || 0, ...(o.at ?? [x, z])); this.tone(c, o.vary); return this;
  }
  // a leaf, stick or bead: foot, direction, width, length, thickness; mid: the middle of what it belongs to; root: where it grows from; face: where its upper side looks, give or take `loose`
  leaf([x, y, z], dir, w, l, c, T, mid, root, o = {}) {
    if (this.grow) { w *= this.grow; l *= this.grow; } // fewer leaves, each a little larger
    D.set(...dir).normalize(); Q.setFromUnitVectors(UP, D); let roll = o.roll ?? this.rnd() * TAU; if (o.face) { S.set(...o.face).applyQuaternion(Q2.copy(Q).invert()); roll = Math.atan2(S.x, S.z) + (this.rnd() - 0.5) * (o.loose ?? 1); } Q2.setFromAxisAngle(UP, roll); Q.multiply(Q2);
    M4.compose(AT.set(x, y, z), Q, S.set(w, l, o.d ?? w)); this.m.push(...M4.elements); this.r.push(...root); this.t.push(...T); this.x.push(...mid, this.rnd()); this.tone(c, o.vary); return this;
  }
  mesh(geo, mat, kind, depth, o = {}) {
    const n = this.m.length / 16, g = geo.clone(), add = (k, a, s) => g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), s));
    add('aT', this.t, 4); add('aX', this.x, 4); kind === 'block' ? add('aSize', this.s, 3) : add('aRoot', this.r, 3);
    const m = new THREE.InstancedMesh(g, mat, n); m.instanceMatrix.array.set(this.m); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.c), 3);
    m.frustumCulled = false; m.castShadow = o.cast ?? true; m.receiveShadow = true; m.customDepthMaterial = depth;
    let gone = -9, first = 9; for (let i = 0; i < this.t.length; i += 4) { gone = max(gone, this.t[i] + LEFT); first = min(first, this.t[i + 1]); } m.userData.when = [gone, first]; return m;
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
  leaf: low => { const half = low ? [[0.42, 0.28], [0.36, 0.64]] : [[0.34, 0.20], [0.45, 0.46], [0.29, 0.77]], n = half.length, p = [0, 0.48, 0, 0, 0, 0], ix = []; for (const s of [1, -1]) for (const [x, y] of s > 0 ? half : [...half].reverse()) p.push(s * x, y, 0.26 * x - 0.22 * (y - 0.4) ** 2); p.splice((2 + n) * 3, 0, 0, 1, -0.12); for (let i = 1; i < 2 * n + 3; i++) ix.push(0, i, i === 2 * n + 2 ? 1 : i + 1); return shape(p, ix); }, // folded along its midrib and curled at the tip
  bloom: () => { const p = [], ix = []; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, at = (r, w, y) => p.push(cos(a) * r - sin(a) * w, y, sin(a) * r + cos(a) * w), o = i * 4; at(0, 0, 0); at(0.36, 0.2, 0.24); at(0.36, -0.2, 0.24); at(0.5, 0, 0.2); ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } return shape(p, ix); }, // five petals, open upwards
  plume: () => new THREE.LatheGeometry([[0, -0.5], [0.42, -0.22], [0.34, 0.15], [0, 0.5]].map(p => new THREE.Vector2(...p)), 5),
  pad: () => new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2),
  blade: () => shape([-0.5, 0, 0, 0.5, 0, 0, -0.42, 0.42, 0.06, 0.42, 0.42, 0.06, -0.28, 0.78, 0.24, 0.28, 0.78, 0.24, 0, 1, 0.52], [0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6]),
  grass: low => (low ? shape([-0.5, 0, 0, 0.5, 0, 0, 0, 1, 0.3], [0, 1, 2]) : shape([-0.5, 0, 0, 0.5, 0, 0, -0.36, 0.55, 0.5, 0.36, 0.55, 0.5, 0, 0.92, 2.2], [0, 1, 2, 2, 1, 3, 2, 3, 4])),
  bead: () => new THREE.IcosahedronGeometry(0.5, 1),
  core: () => new THREE.IcosahedronGeometry(0.5, 3),
  clod: () => new THREE.IcosahedronGeometry(0.5, 0),
  stick: () => { const g = new THREE.CylinderGeometry(0.42, 0.5, 1, 9, 1); g.translate(0, 0.5, 0); return g; },
  pot: () => new THREE.LatheGeometry([[0, 0], [0.34, 0], [0.36, 0.03], [0.46, 0.86], [0.5, 0.88], [0.5, 1], [0.44, 1], [0.42, 0.86], [0, 0.84]].map(p => new THREE.Vector2(...p)), 40),
};

// ---------------------------------------------------------------- the garden, piece by piece
const COLOUR = {
  sandstone: ['#c7b08c', '#bfa684', '#d2bf9d', '#b59d7f', '#c9b9a0', '#ad9a83'], porcelain: ['#a3a7a6', '#9b9f9f', '#abaeac'], brick: ['#96503a', '#7f4232', '#a65f45', '#8a4b3b', '#6f3c31'],
  house: ['#ab6549', '#a05b41', '#b57555', '#96543c', '#ad6b4b', '#8b4e39'], cedar: ['#b07a4c', '#a26d42', '#bd8a5a', '#97643d'], oak: ['#a98a62', '#9b7d57', '#b39670'], deck: ['#9c7c5a', '#8f7050', '#a88866'],
};
const inRect = (x, z, [a, b, c, d], m = 0) => x > a - m && x < b + m && z > c - m && z < d + m;

export function paving(b, style, [x0, x1, z0, z1], y, t0, t1, rnd, falls = false) {      // courses go from the house outwards, the picture of a hand laying row after row
  const lay = (a0, a1, c0, c1) => {
    a0 = max(a0, x0); a1 = min(a1, x1); c0 = max(c0, z0); c1 = min(c1, z1); if (a1 - a0 < 0.035 || c1 - c0 < 0.035) return;
    const order = ((a0 - x0) + (c0 - z0) / (z1 - z0) * 0.6) / (x1 - x0 + 0.6), j = { brick: 0.004, porcelain: 0.005, sandstone: 0.011 }[style], th = { brick: 0.05, porcelain: 0.02, sandstone: 0.03 }[style];
    b.block([(a0 + a1) / 2, y + (falls ? top((a0 + a1) / 2) : 0) - th / 2 + (rnd() - 0.5) * (style === 'sandstone' ? 0.005 : 0.002), (c0 + c1) / 2], [a1 - a0 - j, th, c1 - c0 - j], COLOUR[style], built(t0 > 2.5 || order < 0.68 ? mix(t0, t1, order) : 3.03 + (order - 0.68) * 0.4, 0.10, 2.9), { order, rz: (falls ? TILT : 0) + (style === 'sandstone' ? (rnd() - 0.5) * 0.005 : 0), ry: style === 'sandstone' ? (rnd() - 0.5) * 0.007 : 0, vary: style === 'porcelain' ? 0.03 : 0.07 });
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
    for (const [p, q] of parts) if (q - p > 0.03) { const m = (p + q) / 2, l = q - p, h = (y1 - y0) / n, /* half a mortar joint all round, drawn by the shader */ T = time(r / n, (m - from) / (to - from)); b.block(along === 'z' ? [at - out * th / 2, y, m] : [m, y, at - out * th / 2], along === 'z' ? [th, h, l] : [l, h, th], colour, T, { vary: 0.10 }); }
  }
}

// turf comes in rolls of 2.44 by 0.41 m, laid like brickwork: every other row starts with half a roll
export function rolls([x0, x1, z0, z1]) {
  const n = Math.round((z1 - z0) / 0.41), w = (z1 - z0) / n, out = [];
  for (let i = 0; i < n; i++) for (let a = x0 - (i % 2) * 1.22; a < x1 - 0.01; a += 2.44) { const x = max(a, x0); out.push({ row: i, x, z: z0 + i * w, l: min(a + 2.44, x1) - x, w }); }
  return out;
}

function layoutOf(layout) {                          // where lawn, beds and stepping stones lie
  const beds = [[EDGE + 0.42, 2.3, -3.82, layout === 'lawn' ? -2.25 : -2.0], [5.05, 5.9, -0.7, 3.9], [EDGE + 0.42, 5.0, 3.12, 3.9]];
  const lawn = layout === 'lawn' ? { rect: [-0.95, 4.95, -2.1, 3.0] } : layout === 'round' ? { rect: [-0.75, 3.35, -1.0, 3.1], disc: [1.3, 1.05, 2.0] } : null;
  const steps = layout === 'gravel' ? [[-0.55, -0.35], [0.2, -0.75], [0.95, -1.15], [1.75, -1.55]] : [[-0.6, -1.72], [0.12, -1.72], [0.84, -1.72], [1.56, -1.72], [2.2, -1.72]];
  const onLawn = (x, z, m = 0) => lawn && !inRect(x, z, DECKED, 0.06 + m) && (lawn.disc ? hypot(x - lawn.disc[0], z - lawn.disc[1]) < lawn.disc[2] - m : inRect(x, z, lawn.rect, -m));
  const landing = [EDGE + 0.72, EDGE + 1.32, -1.0, 0.8];
  const free = (x, z, m) => !inRect(x, z, DECKED, m) && !inRect(x, z, [EDGE, landing[1], landing[2], landing[3]], m) && !inRect(x, z, [EDGE - 1, EDGE + 0.4, -4, 4], m) && !steps.some(([a, c]) => abs(x - a) < 0.33 + m && abs(z - c) < 0.26 + m) && !onLawn(x, z, -m);
  return { beds, lawn, steps, onLawn, landing, free };
}

// ---------------------------------------------------------------- plants
const PAL = {
  cottage: { stem: ['#7f8d6c', '#72835e', '#8b9779', '#5d7a48'], green: ['#4f7a35', '#5d8a3f', '#3f6a33', '#6a9147'], flower: ['#7a5bb0', '#b7527f', '#e9e4ee', '#6a6fc2', '#d98fae'], grass: ['#a7a45a', '#8fa050', '#c2b06a'], tree: ['#6d9a3e', '#7da84a', '#5c8a38'] },
  green: { green: ['#2f5c33', '#3b6b38', '#4a7a3c', '#28502f'], flower: ['#eef0e6', '#dfe8c8', '#f4f4ee'], grass: ['#6f9a48', '#87ab55', '#5d8a42'], tree: ['#4f8238', '#5f9242', '#447434'] },
  dry: { green: ['#7e8f68', '#93a17c', '#6c8058', '#a0a886'], flower: ['#d9b23c', '#6f78bd', '#8a5fa8', '#e3d9b0'], grass: ['#cdb678', '#d8c48a', '#b89f60', '#c7a963'], tree: ['#879a6c', '#97a87c', '#76895e'] },
};
class Planter {
  constructor(p, pal, rnd, dense) { Object.assign(this, p); this.marks = []; this.pal = pal; this.rnd = rnd; this.dense = dense; }
  T(x) { return built(4.42 + 0.34 * clamp((x + 6) / 12) + this.rnd() * 0.08, 0.16); }
  cloud(mid, [rx, ry, rz], n, w, l, col, T, root, core = '#1c3018') { // leaves on a rounded body
    this.cores.leaf([mid[0], mid[1], mid[2]], [0, 1, 0], rx * 1.66, ry * 1.66, core, T, mid, root, { d: rz * 1.66, roll: 0 });
    n = floor(n * this.dense); const rnd = this.rnd;
    for (let i = 0; i < n; i++) { const u = 1 - 2 * (i + 0.5) / n, a = i * 2.39996 + rnd(), s = sqrt(1 - u * u), d = [s * cos(a), u, s * sin(a)], k = 0.78 + rnd() * 0.24;
      this.leaves.leaf([mid[0] + d[0] * rx * k, mid[1] + d[1] * ry * k, mid[2] + d[2] * rz * k], [d[0] * 0.55 + (rnd() - 0.5) * 1.7, d[1] * 0.55 + rnd() * 1.1 - 0.3, d[2] * 0.55 + (rnd() - 0.5) * 1.7], w * (0.65 + rnd() * 0.7), l * (0.65 + rnd() * 0.7), col, T, mid, root, { face: [d[0], d[1] + 0.45, d[2]], loose: 1.3 }); }
  }
  ball(x, y, z, r, col = this.pal.green, T = this.T(x)) { this.cloud([x, y + r * 0.92, z], [r, r, r], 5200 * r * r + 260, 0.026, 0.036, col, T, [x, y, z]); }
  mound(x, y, z, r, h, flower, T = this.T(x)) {
    const g = this.pal.green[floor(this.rnd() * this.pal.green.length)]; this.cloud([x, y + h * 0.42, z], [r, h * 0.55, r], 1000 * r + 70, 0.044, 0.080, [g, g, this.pal.green[0]], T, [x, y, z]);
    if (flower) for (let i = 0, n = 90 * r + 12; i < n; i++) { const a = this.rnd() * TAU, q = sqrt(this.rnd()), s = 0.028 + this.rnd() * 0.03; this.blooms.leaf([x + cos(a) * q * r, y + h * (0.47 + 0.58 * sqrt(1 - q * q * 0.9)), z + sin(a) * q * r], [cos(a) * q, 0.9, sin(a) * q], s * 1.35, s * 0.9, flower, T, [x, y, z], [x, y, z]); }
  }
  tuft(x, y, z, h, col = this.pal.grass, plume = true, T = this.T(x)) {
    const n = floor((70 + h * 60) * this.dense), c = col[floor(this.rnd() * col.length)], mid = [x, y - h * 0.1, z];
    for (let i = 0; i < n; i++) { const a = this.rnd() * TAU, t = 0.12 + 0.65 * this.rnd() ** 1.4; this.blades.leaf([x + cos(a) * 0.05, y, z + sin(a) * 0.05], [cos(a) * t, 1, sin(a) * t], 0.011 + h * 0.006, h * (0.6 + this.rnd() * 0.45), c, T, mid, [x, y, z], { roll: PI / 2 - a + (this.rnd() - 0.5), d: h * (0.5 + this.rnd() * 0.5) }); }
    if (plume) for (let i = 0; i < 12; i++) { const a = this.rnd() * TAU, t = 0.1 + this.rnd() * 0.28, d = V(cos(a) * t, 1, sin(a) * t).normalize(), l = h * (0.95 + this.rnd() * 0.3); this.sticks.leaf([x, y, z], d.toArray(), 0.006, l, '#b9a467', T, mid, [x, y, z]); this.plumes.leaf([x + d.x * l * 0.86, y + d.y * l * 0.86, z + d.z * l * 0.86], d.toArray(), 0.028, h * 0.32, '#d3bd86', T, mid, [x, y, z]); }
  }
  spires(x, y, z, r, h, flower, T = this.T(x)) {
    this.cloud([x, y + h * 0.18, z], [r, h * 0.26, r], 520 * r + 60, 0.018, 0.085, this.pal.stem ?? this.pal.green, T, [x, y, z]);
    for (let i = 0, n = floor(70 * r + 5); i < n; i++) { const a = this.rnd() * TAU, q = sqrt(this.rnd()) * r, X = x + cos(a) * q, Z = z + sin(a) * q, l = h * (0.72 + this.rnd() * 0.34), dx = cos(a) * q * 0.5, dz = sin(a) * q * 0.5; this.sticks.leaf([X, y, Z], [dx, l, dz], 0.007, l, '#61783f', T, [x, y, z], [x, y, z]);
      for (let j = 0; j < 20; j++) { const t = 0.46 + j / 20 * 0.54, s = 0.033 * (1.3 - t * 0.8), b = j * 2.4, u = 0.013 * (1.5 - t); this.blooms.leaf([X + dx * t + cos(b) * u, y + l * t, Z + dz * t + sin(b) * u], [cos(b), 0.35, sin(b)], s, s * 0.9, flower, T, [x, y, z], [x, y, z]); } }
  }
  globes(x, y, z, h, flower, T = this.T(x)) {        // alliums
    for (let i = 0; i < 6; i++) { const a = this.rnd() * TAU, q = this.rnd() * 0.24, X = x + cos(a) * q, Z = z + sin(a) * q, l = h * (0.75 + this.rnd() * 0.35), s = 0.05 + this.rnd() * 0.018; this.sticks.leaf([X, y, Z], [0, 1, 0], 0.009, l, '#6f8a4a', T, [x, y, z], [x, y, z]);
      for (let j = 0; j < 46; j++) { const u = 1 - 2 * (j + 0.5) / 46, b = j * 2.4, w = sqrt(1 - u * u); this.blooms.leaf([X + cos(b) * w * s * 0.8, y + l + u * s * 0.8, Z + sin(b) * w * s * 0.8], [cos(b) * w, u, sin(b) * w], 0.026, 0.03, flower, T, [X, y + l, Z], [x, y, z]); } }
  }
  fern(x, y, z, r, col = this.pal.green, T = this.T(x)) {
    for (let i = 0; i < 13; i++) { const a = i / 13 * TAU + this.rnd() * 0.4, up = 0.7 + this.rnd() * 0.7, l = r * (0.8 + this.rnd() * 0.4), c = col[floor(this.rnd() * col.length)];
      for (let j = 1; j < 11; j++) { const t = j / 11, px = x + cos(a) * l * t, pz = z + sin(a) * l * t, py = y + up * l * (t - t * t * 0.72), w = l * 0.30 * sin(PI * (0.15 + t * 0.82)); for (const s of [-1, 1]) this.leaves.leaf([px, py, pz], [-sin(a) * s + cos(a) * 0.6, 0.12, cos(a) * s + sin(a) * 0.6], l * 0.10, w, c, T, [x, y - r * 0.4, z], [x, y, z], { face: [0, 1, 0], loose: 0.6 }); } }
  }
  tree(x, y, z, h, r, col = this.pal.tree, T = this.T(x), stems = 3, bark = '#cfc8ba') {
    this.marks.push([x, z, r]); const root = [x, y, z], rnd = this.rnd, limb = (p, d, l, w, dep) => {
      let q = p.clone(), v = d.clone(); for (let i = 0; i < 3; i++) { const s = l / 3, e = q.clone().addScaledVector(v, s); this.sticks.leaf(q.toArray(), v.toArray(), w * (1 - i * 0.18), s * 1.03, bark, T, [q.x - 0.1, q.y, q.z], root, { vary: 0.12 }); q = e; v.add(V((rnd() - 0.5) * 0.28, 0.10, (rnd() - 0.5) * 0.28)).normalize(); if (dep < 2 && i > 0) for (let k = 0; k < 2; k++) { const a = rnd() * TAU; limb(q, V(cos(a) * 0.85, 0.75, sin(a) * 0.85).normalize(), l * 0.5, w * 0.5, dep + 1); } }
      if (dep) tips.push(q); }, tips = [];
    for (let i = 0; i < stems; i++) { const a = i / stems * TAU + 0.5, t = stems > 1 ? 0.20 : 0.02; limb(V(x + cos(a) * 0.05 * stems / 3, y, z + sin(a) * 0.05 * stems / 3), V(cos(a) * t, 1, sin(a) * t).normalize(), h * 0.68, stems > 1 ? 0.062 : 0.09, 0); }
    const mid = [x, y + h * 0.56, z], per = 8, n = floor(4600 * max(0.7, this.dense) / per); // thin twigs round every tip, the leaves sit along them, loose enough for the sun to come through (tested: 42% of it)
    for (let i = 0; i < n; i++) { const q = tips[i % tips.length], a = rnd() * TAU, d = V(cos(a), rnd() * 1.7 - 0.75, sin(a)).normalize(), l = r * (0.22 + 0.40 * rnd()); this.sticks.leaf(q.toArray(), d.toArray(), 0.004, l * 0.82, '#86735c', T, mid, root);
      for (let j = 0; j < per; j++) { const t = 0.10 + 0.95 * j / per, b = j * 2.4 + i, droop = 0.10 * t * t; this.leaves.leaf([q.x + d.x * l * t, q.y + d.y * l * t - droop, q.z + d.z * l * t], [d.x * 0.5 + cos(b) * 0.9, d.y * 0.4 - 0.45 + 0.5 * rnd(), d.z * 0.5 + sin(b) * 0.9], 0.044, 0.062, col, T, mid, root, { face: [rnd() - 0.5, 1, rnd() - 0.5], loose: 1.4 }); } }
  }
  hedge([x0, x1, z0, z1], y, h, col = this.pal.green) {
    const l = z1 - z0, k = Math.round(l / 0.5);
    for (let i = 0; i < k; i++) { const a = z0 + i * l / k, b = a + l / k, cx = (x0 + x1) / 2, cz = (a + b) / 2, T = this.T(5 + i / k), root = [cx, y, cz], c = [cx, y + h * 0.45, cz];
      this.hearts.block([cx, y + h * 0.48, cz], [x1 - x0 - 0.09, h * 0.90, b - a + 0.0], '#1d3319', T, { order: ((cx * 7.3 + cz * 3.1) % 1 + 1) % 1 });
      for (let j = 0, n = floor(1350 * this.dense); j < n; j++) { const f = this.rnd() * 3, u = this.rnd(), v = this.rnd(); let p, d; if (f < 1.15) { p = [mix(x0, x1, u), y + h, mix(a, b, v)]; d = [0, 1, 0]; } else if (f < 2.4) { const s = this.rnd() < 0.5; p = [s ? x0 : x1, y + h * u, mix(a, b, v)]; d = [s ? -1 : 1, 0.2, 0]; } else { const s = this.rnd() < 0.5; if (s ? i : i < k - 1) continue; p = [mix(x0, x1, v), y + h * u, s ? z0 : z1]; d = [0, 0.2, s ? -1 : 1]; }
        const w = 0.035 * noise2(p[2] * 5 + p[1] * 3, p[0] * 5 + p[1] * 6) - 0.025 + 0.02 * this.rnd() - 0.03 * smooth(h - 0.06, h, p[1] - y) * (1 - d[1] * (1 - 2 * abs(u - 0.5)) ** 0.3); // clipped by hand: never quite flat, the edges rounded
        p = p.map((q, i) => q + (i === 1 && d[1] < 1 ? 0 : d[i] * w)); this.leaves.leaf(p, [d[0] * 0.5 + (this.rnd() - 0.5) * 1.6, d[1] * 0.5 + this.rnd() * 1.1 - 0.3, d[2] * 0.5 + (this.rnd() - 0.5) * 1.6], 0.026 * (0.7 + 0.6 * this.rnd()), 0.038 * (0.7 + 0.6 * this.rnd()), col, T, [p[0] - d[0] * 0.4, p[1] - d[1] * 0.4 - 0.1, p[2] - d[2] * 0.4], root, { face: [d[0], d[1] + 0.35, d[2]], loose: 1.3 }); } }
  }
  cover([a, b, c, d], y, ok, per = 34) {              // between the plants: small rosettes and old leaves on the soil, so no bed lies bare
    const rnd = this.rnd, green = [...this.pal.green, '#5a6b3c', '#6f7b46'];
    for (let i = 0, n = floor((b - a) * (d - c) * per * this.dense); i < n; i++) { const x = mix(a, b, rnd()), z = mix(c, d, rnd()); if (!ok(x, z, 0.035)) continue; const T = this.T(x), g = green[floor(rnd() * green.length)], k = 5 + floor(rnd() * 4), s = 0.55 + rnd() * 0.85, root = [x, y, z];
      for (let j = 0; j < k; j++) { const q = j / k * TAU + rnd(); this.leaves.leaf([x + cos(q) * 0.008, y, z + sin(q) * 0.008], [cos(q), 0.30 + rnd() * 0.6, sin(q)], 0.034 * s, 0.066 * s, g, T, [x, y - 0.12, z], root, { face: [-cos(q) * 0.3, 1, -sin(q) * 0.3], loose: 0.6 }); }
      for (let j = 0; j < 2; j++) this.leaves.leaf([x + (rnd() - 0.5) * 0.2, y + 0.006, z + (rnd() - 0.5) * 0.2], [rnd() - 0.5, 0.05, rnd() - 0.5], 0.022, 0.034, ['#6b4a2e', '#80623e', '#4a3524'], T, [x, y - 0.3, z], root, { face: [0, 1, 0], loose: 0.4 }); }
  }
  fill(area, y, ok, count, tall, kinds, pal) {       // a bed: big ones first, then smaller ones between them
    const put = [], [a, b, c, d] = area, rnd = this.rnd, fl = pal.flower;
    for (let i = 0; i < count * 14 && put.length < count; i++) {
      const x = mix(a, b, rnd()), z = mix(c, d, rnd()), kind = kinds[put.length % kinds.length], back = tall(x, z), r = kind === 'ball' ? 0.17 + back * 0.17 : 0.15 + back * 0.13 + rnd() * 0.05;
      if (!ok(x, z, r * 0.75) || put.some(q => hypot(q[0] - x, q[1] - z) < (q[2] + r) * 0.58)) continue; put.push([x, z, r]); this.marks.push([x, z, r]); const f = fl[floor(rnd() * fl.length)];
      if (kind === 'ball') this.ball(x, y, z, r); if (kind === 'mound') this.mound(x, y, z, r, 0.22 + back * 0.30, rnd() < 0.75 && f); if (kind === 'tuft') this.tuft(x, y, z, 0.36 + back * 0.55); if (kind === 'low') this.tuft(x, y, z, 0.26 + back * 0.16, pal.green, false);
      if (kind === 'spires') this.spires(x, y, z, r, 0.38 + back * 0.55, f); if (kind === 'globes') { this.mound(x, y, z, r, 0.2, null); this.globes(x, y, z, 0.6 + back * 0.4, '#8558b0'); } if (kind === 'fern') this.fern(x, y, z, r * 1.7);
    }
  }
}
const KINDS = { cottage: ['spires', 'mound', 'tuft', 'mound', 'globes', 'spires', 'low', 'ball', 'mound'], green: ['ball', 'fern', 'mound', 'low', 'ball', 'fern', 'mound'], dry: ['tuft', 'spires', 'low', 'tuft', 'mound', 'tuft', 'globes'] };

// ---------------------------------------------------------------- the camera: yaw 0 looks at the fence, size is metres from top to bottom at `look` (it sets how near the camera stands)
// The whole garden stays in the picture in every chapter: the camera only turns and rises a little towards what is being built. tall: an upright screen sees it from the far end, so the long garden stands upright too
export const ROAD = [
  { yaw: 0.60, pitch: 0.50, tall: { yaw: 1.42, pitch: 0.86 } },    // finished
  { yaw: 0.46, pitch: 0.74, tall: { yaw: 1.36, pitch: 1.00 } },    // the drawing, from higher up
  { yaw: 0.42, pitch: 0.46, tall: { yaw: 1.42, pitch: 0.80 } },    // the cut side: sub-base, drain, layers
  { yaw: 0.62, pitch: 0.64, tall: { yaw: 1.38, pitch: 0.94 } },    // down on to the terrace
  { yaw: 0.80, pitch: 0.46, tall: { yaw: 1.46, pitch: 0.80 } },    // fence, deck and pergola
  { yaw: 0.52, pitch: 0.58, tall: { yaw: 1.38, pitch: 0.90 } },    // rolls and plants
  { yaw: 0.70, pitch: 0.46, tall: { yaw: 1.44, pitch: 0.82 } },    // evening
].map(r => ({ size: 11.6, look: [-0.9, 0, 0.1], ...r }));
// the outline of the whole model, in points
export const SHAPE = [[-8.1, 6.2].flatMap(x => [-4.2, 4.2].map(z => [x, -1.85, z])), [-7.95, -5.95].flatMap(x => [-4.05, 4.05].map(z => [x, 3.08, z])), [[6.05, LOW + 1.85, -4.05], [6, LOW + 0.75, 4], [6, LOW + 0.75, 0]],
  [2.35, 5.95].flatMap(x => [-3.95, -0.7].map(z => [x, DECK + 2.5, z])), [[-1.9, 2.1, -3.1], [0.1, 2.1, -3.1], [-0.9, 3.0, -3.1]]].flat().map(p => V(...p));
const STAND = ROAD.map(({ tall, ...r }) => ({ wide: r, tall: { ...r, ...tall } }));
const VIEWS = { hero: ROAD[0], plan: { yaw: 0.0, pitch: 1.45, size: 11, look: [-0.6, 0, 0] }, patio: { yaw: 0.95, pitch: 0.42, size: 6.4, look: [-3.4, 0.4, 0.2] }, lawn: { yaw: 0.35, pitch: 0.42, size: 7.6, look: [1.2, 0.2, -0.4] }, deck: { yaw: 0.5, pitch: 0.3, size: 5.4, look: [3.6, 0.6, -1.6] } };
// what a visitor cannot fly through, and from which step it stands there: ground and terrace, then house, fence, pergola, bench, table, raised bed, beds, hedge, tree
const SOLID = [[-8.1, 6.1, -2, LOW, -4.05, 4.05, 0], [-8.1, EDGE, -2, 0, -4.05, 4.05, 0], [-8.0, -5.95, -0.2, 3.1, -4.05, 4.05, 0], [-6, 6, LOW, 1.45, -4.02, -3.88, 3.5], [2.3, 5.9, DECK + 2.1, DECK + 2.5, -3.95, -0.65, 3.9], [2.9, 5.3, DECK, DECK + 0.75, -3.6, -2.8, 5.2], [-5, -3, 0, 0.85, 0.9, 2.9, 5.1], [-5.65, -2.7, 0, 0.8, -3.85, -3.0, 4.6], [EDGE + 0.42, 2.3, LOW, 0.2, -3.85, -2.5, 4.6], [EDGE + 0.42, 5, LOW, -0.1, 3.15, 3.9, 4.6], [5.55, 5.95, LOW, 0.15, -0.6, 3.9, 4.6], [-1.7, -0.1, 0.9, 2.8, -3.8, -2.4, 4.6]]
  .map(([a, b, c, d, e, f, from]) => ({ box: new THREE.Box3(V(a, c, e), V(b, d, f)), from }));
export const QUIET = p => (p > 0.6 && p <= 1.1 ? 1 : p < 0.02 || p > 6.62 ? 2 : p > 5.76 && p <= 6.1 ? 3 : 0); // stretches where only the camera moves: the shadows are still good
const REST = 8.3e6, MOVE = 1.8e6, HAND = [3.2e6, 0.63e6]; // the most pixels in one picture, standing still and moving; HAND: the same on phones and in narrow windows. Standing still, every pixel of the screen is drawn (up to two a point): fewer, stretched over the screen, is what looks soft
const FURTHEST = -0.5, NEAREST = 2.2, // explore mode: out to 60% of the opening size, in to 2.2 m from the thing looked at
  rested = () => ({ yaw: 0, pitch: 0, zoom: 0, x: 0, y: 0, z: 0 });
const DAY = { sun: rgb('#fff0d8'), power: 4.1, sky: rgb('#cfdff0'), earth: rgb('#7d7052'), fill: 0.80, env: 0.34, back: 1.7, haze: [0.46, 0.53, 0.60, 0.09] }, DUSK = { sun: rgb('#6f93d6'), power: 1.15, sky: rgb('#6f8fc4'), earth: rgb('#2c3440'), fill: 1.55, env: 0.26, back: 0.25, haze: [0.02, 0.05, 0.13, 0.28] };
// The picture at rest (#settle): how many drawings it is made of on a computer and on a phone, the light of the whole sky on open ground, how wide the sun's edge is, and what is left of the lights that stand in for the sky while things move
const CALM = { n: [64, 40], sky: 1.15, wide: 0.0047, fill: 0.35, env: 0.60, back: 0.42, cast: 0.28 };
const HIGH = [-4.6, 11, -6.4], EVENING = [-10, 6.5, -6.5];                 // where the sun stands by day, and as it goes down

const MEAN = { wood: [0.201, 0.128, 0.077], stone: [0.739, 0.601, 0.412], gravel: [0.282, 0.273, 0.193], turf: [0.060, 0.109, 0.023], soil: [0.098, 0.052, 0.021], clay: [0.311, 0.183, 0.084], cut: [0.151, 0.076, 0.024], tired: [0.332, 0.308, 0.111] }; // the average colour of each surface, so that a tint stays the tint
const pause = () => globalThis.scheduler?.yield?.() ?? new Promise(ok => setTimeout(ok)), idle = () => new Promise(ok => (globalThis.requestIdleCallback ?? setTimeout)(ok, { timeout: 500 }));

export class Garden {
  #c; #r; #scene; #cam; #u; #p = 0; #choice = { ...FIRST }; #place = [0, 0, 1]; #fixed = null; #glide = null; #raf = 0; #off = []; #dead = false; #seen = true; #dirty = true; #moved = false; #stale = true; #last = 0; #slow = 0;
  #lay = null; #ease = 1; #low; #still; #parts; #mats; #lamps = []; #up = false; #shown = false; #soft = false; #rest = 0; #told = 0; #pass = -1; #fine = false; #size = ''; #at = ''; #jit = [0, 0]; #t0 = 0; #weary = 0; #px = 1; #was = 0; #slack = 0; #heavy = 0;
  // the visitor's hand on top of the chapter's camera: #want is where it asks to be, #hand follows softly. zoom is a logarithm. x y z: in parts of the stage's height on the page, in metres in explore mode
  #free = false; #hand = rested(); #want = rested(); #back = false; #letGo = 0; #touch = new Map(); #pan = false; #now = null; #whence = null;
  #calm = matchMedia('(prefers-reduced-motion: reduce)');
  constructor(canvas, { quality = 'auto' } = {}) {
    this.#c = canvas; this.#low = quality === 'low' || quality === 'auto' && SMALL;
    this.ready = this.#start();
  }
  async #start() {
    const r = this.#r = new THREE.WebGLRenderer({ canvas: this.#c, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setClearColor(0, 0); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    this.#scene = new THREE.Scene(); this.#cam = new THREE.PerspectiveCamera(FOV, 1, 1, 100);
    this.#u = { uP: { value: 0 }, uDusk: { value: 0 }, uOn: { value: 0 }, uPV: { value: new THREE.Matrix4() }, uWay: { value: V(1, 0, 3.2) }, uLit: { value: 0 }, uLampAt: { value: [] }, uLampCol: { value: [] }, uFlat: { value: 1 }, uRays: { value: this.#low ? 4 : 8 }, uHaze: { value: new THREE.Vector4() }, uFar: { value: 33 }, tTop: { value: null }, uRest: { value: 0 } };
    this.#overhead();
    // Nothing is drawn before every shader it needs is ready: a draw that meets an unfinished one stops the page until the driver is done. Shaders do not depend on what is in the pictures, so they are made while those are on the way
    const pictures = this.#pictures(FIRST_SEEN); pictures.catch(() => {}); this.skyPic = await this.#picture('sky.jpg', true); if (this.#dead) return; this.#tell(); this.#lights(); this.#materials(); const wait = [];
    await this.#bits(this.#base()); if (this.#dead) return; this.#tell(); await this.#shaders(this.#still, wait);
    for (let built; built !== this.#choice;) { built = this.#choice; await this.#bits(this.#build()); if (this.#dead) return; } // a choice made meanwhile counts
    this.#tell(); await this.#shaders(this.#parts, wait); await Promise.all([pictures, ...wait]); await this.#made(this.asked, pause); if (this.#dead) return; this.#tell();
    this.#shoot(0, 64, 40, 1, [0, 0, 1]); const gl = r.getContext(), done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); // drawn once in advance: the driver finishes its own part of the shaders here, unseen
    do await new Promise(ok => setTimeout(ok, 8)); while (!this.#dead && !gl.isContextLost() && gl.getSyncParameter(done, gl.SYNC_STATUS) !== gl.SIGNALED);
    if (this.#dead) return; this.loading?.(1); this.#stale = this.#up = true; this.#listen(); this.#ask(); this.extra = this.#later().catch(e => console.warn('Some surfaces stay plain.', e)); this.calm = this.extra.then(() => this.#polish()).catch(e => console.warn('The picture at rest stays as it moves.', e));
  }
  #tell() { this.loading?.(++this.#told / 17); }      // how far the start is, for the page's line: the 12 first pictures and 4 steps of the building, the last one is `ready`
  // runs a job that stops at every `yield`, and lets the page breathe about once a frame
  async #bits(job) { for (let t = performance.now(); !job.next().done;) if (performance.now() - t > 10) { await pause(); if (this.#dead) return; t = performance.now(); } }
  // asks for the shaders of everything in `group`, those of the shadows too, a few at a time. wait: the promises that they are ready
  async #shaders(group, wait, all = false, into = null) {  // into: for drawing into this and not on the page, which takes other shaders
    const r = this.#r, dummy = this.dummy ??= new THREE.WebGLRenderTarget(1, 1), seen = into ? this.askedTo ??= new Map() : this.asked ??= new Map(), list = []; group.traverse(m => m.material && list.push(m));
    for (const m of list) for (const shade of into ? [false] : [false, true]) {
      const own = m.material, mat = shade ? m.castShadow && m.customDepthMaterial : own, key = mat && [mat.uuid, !!m.isInstancedMesh, !!m.instanceColor].join(); if (!mat || seen.has(key) || !all && (m === this.halos || this.plan?.includes(m))) continue; seen.set(key, mat); // one material takes another shader on many pieces than on one
      if (shade) { mat.side = FLIP[own.side]; m.material = mat; } r.setRenderTarget(shade ? dummy : into); wait.push(r.compileAsync(m, this.#cam, this.#scene)); if (shade) m.material = own; r.setRenderTarget(null);
      await (into ? this.#lull() : pause()); if (this.#dead) return;
    }
  }
  // compileAsync looks at the shader a material uses now, and a live picture in between puts another one there, so it can say yes too early: ask every shader itself.
  // The first question to a new shader stops the page for a moment: one at a time, each after a `gap`, not forty in one picture
  async #made(seen, gap) { for (const m of new Set(seen.values())) for (const q of [...this.#r.properties.get(m).programs?.values() ?? []]) { while (!this.#dead && !q.isReady()) await new Promise(ok => setTimeout(ok, 30)); await gap(); if (this.#dead) return; q.getUniforms(); } }
  // what the opening does not need, fetched while nobody waits for it: the old lawn and the clay under it, the shaders of the plan, the lamps' glow and the other paving
  async #later() {
    const wait = [], slabs = this.slabs, own = slabs.material; for (const m of Object.values(this.#mats.pave)) { slabs.material = m; const q = this.#shaders(slabs, wait); slabs.material = own; await q; }
    await this.#shaders(this.#scene, wait, true); await Promise.all(wait); await this.#made(this.asked, () => (this.behind ? pause() : idle())); if (this.#dead) return;
    for (const p of [0.9, 5.9]) { await idle(); if (this.#dead) return; const was = this.#p; this.#p = p; this.#stale = true; this.#shoot(0, 64, 40, 1, [0, 0, 1]); this.#p = was; this.#stale = true; this.draw(); } // drawn over at once, so nobody sees it
    await this.#pictures(Object.keys(MEAN).filter(k => !FIRST_SEEN.includes(k))); const t = await this.#picture('leaf.webp', true); if (this.#dead) return; this.#r.initTexture(t); this.skin.value.dispose(); this.skin.value = t; this.#moved = true; this.#ask();
  }
  // the shaders of the picture at rest, after everything else and one drawing in advance, as small as a stamp
  async #lull() { if (this.behind) return pause(); let y = scrollY, at = 0; do { await new Promise(ok => setTimeout(ok, 30)); if (scrollY !== y) { y = scrollY; at = performance.now(); } } while (!this.#dead && performance.now() - Math.max(this.#last, at) < 300); await idle(); } // until nothing has moved for a moment, the page below the garden included. behind: the page's loading screen is still up, so there is nothing to disturb
  async #polish() {
    const r = this.#r, gl = r.getContext(); if (this.#dead || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return;
    const to = this.#film(64, 40).one, wait = [], slabs = this.slabs, own = slabs.material; for (const m of Object.values(this.#mats.pave)) { slabs.material = m; const q = this.#shaders(slabs, wait, false, to); slabs.material = own; await q; if (this.#dead) return; }
    await this.#shaders(this.#scene, wait, true, to);
    for (const [k, into] of [['add', this.film.sum], ['show', null]]) { const q = this.#pane(k); r.setRenderTarget(into); wait.push(r.compileAsync(q, this.#cam)); r.setRenderTarget(null); this.askedTo.set(k, q.material); await this.#lull(); if (this.#dead) return; } await Promise.all(wait);
    await this.#made(this.askedTo, () => this.#lull()); if (this.#dead) return;
    for (const p of [0, 0.9, 2, 3, 4, 5.9, 7]) { await this.#lull(); if (this.#dead) return; const was = this.#p; this.#p = p; this.#expose(0, 64, 40, 1, [0, 0, 1]); this.#p = was; } // what a chapter shows is drawn once now, so the first rest there does not stop the scrolling
    await this.#lull(); if (this.#dead) return; this.#print(1); this.#wipe(); this.#stale = this.#fine = this.#moved = true; this.draw(); this.#ask(); // the last shader, the one that fades it in; the live picture goes over it at once
  }

  // photographed surfaces, tex/ (README: credits). Until one is there its average colour stands in. tex/far is as fine as the whole garden in the picture can show, tex/small the same on a phone; tex/ is for a visitor who comes near
  async #pictures(names, near) {
    this.tex ??= Object.fromEntries(Object.entries(MEAN).map(([k, m]) => { const plain = (v, space) => ({ value: this.#plain(v, space) }); return [k, { tC: plain(tint.setRGB(...m).convertLinearToSRGB().toArray().map(x => x * 255), THREE.SRGBColorSpace), tN: plain([128, 128, 255], ''), tMean: { value: V(...m) } }]; }));
    await Promise.all(names.flatMap(k => ['tC', 'tN'].map(async slot => {
      const t = await this.#picture(`${near ? '' : SMALL ? 'small/' : 'far/'}${k}${slot === 'tN' ? '-n' : ''}.webp`, slot === 'tC'); if (this.#shown) await idle(); if (this.#dead) return;
      this.#r.initTexture(t); this.tex[k][slot].value.dispose(); this.tex[k][slot].value = t; if (!this.#up) this.#tell(); if (this.#shown) { this.#moved = true; this.#ask(); } // on the card before anything is drawn with it
    })));
  }
  #plain(v, space) { const t = new THREE.DataTexture(new Uint8Array([...v, 255]), 1, 1); t.colorSpace = space; t.needsUpdate = true; return t; }
  async #picture(file, colour) {
    const t = new THREE.Texture(await picture(file));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = this.#low ? 4 : 16; if (colour) t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.needsUpdate = true; return t;
  }

  // ---- the map of heights behind `hollow`
  #overhead() {
    const n = this.#low ? 256 : 512, t = this.top = new THREE.WebGLRenderTarget(n, Math.round(n * TOP.d / TOP.w), { format: THREE.RedFormat, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true }), c = this.over = new THREE.OrthographicCamera(TOP.w / 2, -TOP.w / 2, TOP.d / 2, -TOP.d / 2, 0, TOP.hi - TOP.lo);
    c.position.set(TOP.x + TOP.w / 2, TOP.hi, TOP.z + TOP.d / 2); c.up.set(0, 0, -1); c.lookAt(c.position.x, 0, c.position.z); c.updateMatrixWorld(); c.layers.set(1); this.#u.tTop.value = t.texture;
  }
  #heights() {                                       // drawn with the shaders of the shadows and no others. Those show the backs of things, so the camera is mirrored, which turns the fronts into backs. Leaves are left out, the rounded hearts of the plants stand for them
    const r = this.#r, list = []; this.#scene.traverse(m => { if (m.isLight) m.layers.enable(1); else if (m.isMesh && m.castShadow && m.customDepthMaterial && !m.userData.airy) { m.layers.enable(1); if (m.visible) list.push([m, m.material]); } });
    for (const [m, own] of list) { m.material = m.customDepthMaterial; m.material.side = FLIP[own.side]; } this.#u.uFlat.value = 0; r.setRenderTarget(this.top); r.render(this.#scene, this.over); r.setRenderTarget(null); this.#u.uFlat.value = 1; for (const [m, own] of list) m.material = own;
  }

  // ---- light
  #lights() {
    const s = this.#scene, sun = this.sun = new THREE.DirectionalLight(), c = sun.shadow.camera; sun.castShadow = true; sun.shadow.mapSize.setScalar(this.#low ? 1536 : 2048); Object.assign(c, { near: 4, far: 44 }); sun.shadow.normalBias = 0.026; sun.shadow.bias = -0.0002; sun.shadow.radius = 1.6; s.add(sun, sun.target);
    this.sky = new THREE.HemisphereLight(); this.back = new THREE.DirectionalLight('#e9eef0'); this.back.position.set(9, 5, 8); s.add(this.sky, this.back); // back: what the bright surroundings throw on the shaded fronts
    const pm = new THREE.PMREMGenerator(this.#r); s.environment = pm.fromEquirectangular(this.skyPic).texture; pm.dispose();
    const cv = Object.assign(document.createElement('canvas'), { width: 24, height: 12 }), g2 = cv.getContext('2d'); g2.imageSmoothingQuality = 'high'; g2.drawImage(this.skyPic.image, 0, 0, 24, 12); this.skyPic.dispose(); // the same photograph as single lights, for the picture at rest: evenly spread over the upper half, each with the colour and strength of its own part of the sky
    const px = g2.getImageData(0, 0, 24, 12).data, N = CALM.n[+this.#low], n = N * 3 / 4; let sum = 0; this.dome = Array.from({ length: n }, (_, i) => { const y = 0.1 + 0.9 * (i + 0.5) / n, a = i * 2.39996, w = sqrt(1 - y * y), at = 4 * (floor((Math.asin(y) / PI + 0.5) * 12) * 24 + floor((a / TAU + 0.5) % 1 * 24)), c = new THREE.Color().setRGB(px[at] / 255, px[at + 1] / 255, px[at + 2] / 255, THREE.SRGBColorSpace); const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; sum += y * lum; c.lerp(new THREE.Color(lum * 1.05, lum, lum * 0.90), 0.75); return { d: V(cos(a) * w, y, sin(a) * w), c }; });
    for (const q of this.dome) q.c.multiplyScalar(CALM.sky * N / sum);
    // [place, candela, colour, reach, when it is switched on]
    for (const [at, power, col, far, on] of [[[-6.9, 1.9, -0.1], 11, '#ffc078', 7, 5.40], [[-5.75, 1.78, 2.35], 5.4, '#ffb869', 5, 5.50], [[-5.75, 1.78, -2.45], 4.8, '#ffb869', 5, 5.54], [[-1.6, -0.12, 0.0], 0.9, '#ffbf7a', 2.6, 5.60], [[4.1, 1.75, -2.3], 8.5, '#ffb765', 6.5, 5.68], [[-0.7, -0.25, -3.1], 3.6, '#ffc98e', 4.2, 5.74], [[5.4, -0.2, 0.3], 1.6, '#ffc98e', 3.0, 5.78], [[0.4, -0.15, 3.45], 1.3, '#ffc98e', 3.0, 5.80]]) {
      this.#u.uLampAt.value.push(new THREE.Vector4(...at, far)); this.#u.uLampCol.value.push(V(0, 0, 0)); this.#lamps.push({ col: V(...rgb(col)), power, on: when(on) });
    }
  }
  #materials() {
    const u = this.#u, std = o => new THREE.MeshStandardMaterial({ roughness: 0.8, ...o }), lay = () => ({ ...u, uLay: { value: 1 } }), P = this.lays = { fixed: lay(), paving: lay(), plants: lay() };
    const depth = (kind, uni) => { const m = patch(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), kind, '', uni); m.defines = { SHADE: 1 }; return m; };
    const T = this.tex, block = (s, uni = P.fixed, o) => patch(std(o), 'block', SURF[s], uni, { map: s === 'wood' ? T.wood : T.stone }), soft = o => patch(std({ side: THREE.DoubleSide, ...o }), 'root', SURF.leaf, P.plants, { soft: 1 });
    this.#mats = { stone: block('stone'), brick: block('brick'), wood: block('wood'), plain: block('plain'), metal: block('plain', P.fixed, { roughness: 0.5, metalness: 0.3 }), pave: { sandstone: block('stone', P.paving), porcelain: block('smoothstone', P.paving), brick: block('brick', P.paving) }, heart: block('inner', P.plants, { roughness: 1 }),
      leaf: soft(), leafy: patch(std({ side: THREE.DoubleSide }), 'root', SURF.leafy, P.plants, { soft: 1, key: 'leafy', head: 'uniform sampler2D tLeaf;', map: { tLeaf: this.skin = { value: this.#plain([128, 128, 128], THREE.SRGBColorSpace) } } }), grass: patch(std({ side: THREE.DoubleSide }), 'root', SURF.blade, P.plants, { soft: 1, key: 'grass' }), bloom: patch(std({ side: THREE.DoubleSide }), 'root', SURF.bloom, P.plants, { soft: 1, key: 'bloom' }),
      pad: patch(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), 'block', SURF.pad, P.fixed, { key: 'pad', head: '\n#define roughness 1.\n' }), core: patch(std({ roughness: 1 }), 'root', SURF.inner, P.plants), stick: patch(std(), 'root', SURF.bark, P.plants), thing: patch(std(), 'root', SURF.round, P.fixed),
      bulb: patch(std({ color: '#fff3dd', emissive: '#ffb45e' }), 'root', 'c*=1.;', P.fixed, { key: 'bulb', head: 'uniform float uOn;', glow: 'totalEmissiveRadiance*=5.*uOn;' }) };
    this.depth = { block: depth('block', P.fixed), blockPave: depth('block', P.paving), blockPlant: depth('block', P.plants), root: depth('root', P.plants), thing: depth('root', P.fixed) };
  }
  // what is tipped out: lumps falling from above. at(q): when the place q (0..1 along the sheet) is covered. Once down they lie under what they made
  #pour([x0, x1, z0, z1], y, colour, at, axis = 0, falls = false) {
    const L = this.loose, r = L.rnd; for (let i = 0, n = floor((x1 - x0) * (z1 - z0) * (this.#low ? 12 : 26)); i < n; i++) { const x = mix(x0 + 0.05, x1 - 0.05, r()), z = clamp(mix(z0 + 0.05, z1 - 0.05, r()), -3.86, 3.86), d = 0.03 + 0.045 * r(), t = at(axis ? (z - z0) / (z1 - z0) : (x - x0) / (x1 - x0)) + 0.02 * r(), go = max(Math.ceil(t) - 0.99, t - 0.28), p = [x, y + (falls ? top(x) : 0) - d * 0.6 - 0.012, z]; L.leaf(p, [r() - 0.5, r() - 0.5, r() - 0.5], d, d * 0.8, colour, [-1, go, t - go, 1], [0, 0, 0], p, { vary: 0.2 }); }
  }
  #poured() { const m = this.loose.mesh(GEO.clod(), this.#mats.thing, 'root', this.depth.thing); m.userData.when.push(5); return m; }
  #sheet([x0, x1, z0, z1], y0, y1, colour, [leaves, from, to], grain, axis = 0, uni = this.lays.fixed, falls = false) { // loose stone, mortar, bark. times = [leaves, from, to]
    const times = [leaves, when(from), when(to)]; this.#pour([x0, x1, z0, z1], y1, colour, q => mix(times[1], times[2], q), axis, falls);
    const own = { ...uni, uTime: { value: new THREE.Vector4(...times, 0) }, uAxis: { value: axis }, uGrain: { value: grain } }, head = 'varying vec3 vN; uniform vec4 uTime; uniform float uAxis,uGrain,uLay;';
    const vert = s => s.replace('#include <common>', '#include <common>\nvarying vec3 vL,vW,vN;').replace('#include <begin_vertex>', 'vec3 transformed=position; vL=position; vN=normal; vW=(modelMatrix*vec4(position,1.)).xyz;');
    const m = patch(new THREE.MeshStandardMaterial({ color: colour }), '', SURF.sheet, own, { key: 'sheet', map: this.tex.gravel, head, vert }), dm = patch(new THREE.MeshDepthMaterial(), '', '', own, { key: 'sheetdepth', vert, cut: `uniform float uP; varying vec3 vL,vW; ${head}\n${NOISE}` });
    const g = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m); g.scale.set(x1 - x0, y1 - y0, z1 - z0); g.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); if (falls) { g.position.y += top(g.position.x); g.rotation.z = TILT; } g.castShadow = g.receiveShadow = true; g.customDepthMaterial = dm; g.userData.when = [times[0] + 0.2, times[1]]; return g;
  }

  // ---- what never changes: ground, house, wall, fence, deck, pergola, the drawing
  *#base() {
    const s = this.#scene, u = this.#u, M = this.#mats, rnd = lots(7), F = this.#still = new THREE.Group(); s.add(F); this.loose = new Pieces(lots(9));
    F.add(this.#ground()); yield;
    const box = softBox(0.004), wide = softBox(0.012), pillow = softBox(0.035), stone = new Pieces(rnd), brick = new Pieces(rnd), wood = new Pieces(rnd), plain = new Pieces(rnd), metal = new Pieces(rnd), thing = new Pieces(rnd), pots = new Pieces(rnd), bulbs = new Pieces(rnd), cushion = new Pieces(rnd);
    const still = () => ALWAYS;
    // the house, cut off above the doors
    const doors = [-1.9, 1.7, DPC, 2.25], win = [2.62, 3.5, 1.05, 2.1];
    bricks(brick, 'z', -6, 1, -4, 4, -0.15, 3.0, COLOUR.house, still, [[...doors.slice(0, 2), DPC, 2.475], [win[0], win[1], win[2], 2.325]]);
    for (const [a, b, y] of [[doors[0] - 0.1, doors[1] + 0.1, 2.36], [win[0] - 0.075, win[1] + 0.075, 2.21]]) for (let z = a; z < b - 0.03; z += 0.075) brick.block([-6.045, y, z + 0.0375], [0.1, 0.225, 0.075], COLOUR.house, ALWAYS, { vary: 0.12 });
    const wall = (z0, z1, y0, y1) => { plain.block([-6.053, (y0 + y1) / 2, (z0 + z1) / 2], [0.09, y1 - y0, z1 - z0 - 0.002], '#b7ab98', ALWAYS); plain.block([-6.135, (y0 + y1) / 2, (z0 + z1) / 2], [0.075, y1 - y0, z1 - z0], '#d8c27c', ALWAYS); plain.block([-6.24, (y0 + y1) / 2, (z0 + z1) / 2], [0.135, y1 - y0, z1 - z0], '#d9d9d2', ALWAYS); };
    wall(-4, doors[0], -0.15, 3); wall(doors[1], win[0], -0.15, 3); wall(win[1], 4, -0.15, 3); wall(doors[0], doors[1], 2.25, 3); wall(win[0], win[1], -0.15, win[2]); wall(win[0], win[1], win[3], 3);
    plain.block([-6.155, 3.02, 0], [0.33, 0.05, 8.02], '#77817b', ALWAYS); plain.block([-7.12, 2.86, 0], [1.6, 0.2, 7.98], '#e9e8e1', ALWAYS); plain.block([-7.12, 3.0, 0], [1.6, 0.09, 8.0], '#77817b', ALWAYS); plain.block([-7.87, 1.45, 0], [0.1, 2.7, 7.98], '#e6e2d8', ALWAYS); plain.block([-7.1, 1.45, -3.95], [1.5, 2.7, 0.1], '#e6e2d8', ALWAYS);
    for (const [a, b] of [[-4, doors[0]], [doors[1], 4]]) metal.block([-6.047, DPC, (a + b) / 2], [0.1, 0.009, b - a], '#1c2021', ALWAYS); // the damp-proof course
    plain.block([-7.1, 0.04, 0], [1.65, 0.16, 7.99], '#cfcdc4', ALWAYS); for (let i = 0; i < 9; i++) wood.block([-7.79 + i * 0.18, 0.135, 0], [0.176, 0.03, 7.96], COLOUR.oak, ALWAYS);
    plain.block([-6.1, -0.75, 0], [0.6, 0.35, 7.99], '#b9b8b0', ALWAYS); plain.block([-6.15, -0.36, 0], [0.3, 0.45, 7.99], '#c9c8c0', ALWAYS);                    // footing
    wood.block([-0.95, -1.70, 0], [14.3, 0.1, 8.4], '#d3bb90', ALWAYS); // the board the model stands on
    // inside: a table lamp's worth of life
    wood.block([-7.35, 0.42, 2.6], [0.7, 0.09, 1.7], '#c8b08a', ALWAYS); for (const z of [1.9, 3.3]) wood.block([-7.35, 0.25, z], [0.6, 0.28, 0.08], '#a88f6a', ALWAYS); cushion.block([-7.55, 0.42, -1.6], [0.62, 0.32, 1.9], '#5d7a78', ALWAYS); cushion.block([-7.76, 0.70, -1.6], [0.18, 0.5, 1.9], '#54706e', ALWAYS); plain.block([-7.81, 1.65, -1.5], [0.03, 0.7, 1.1], '#7f9a9a', ALWAYS); plain.block([-7.81, 1.6, 2.4], [0.03, 0.9, 0.7], '#c59b57', ALWAYS);
    thing.leaf([-7.3, 1.95, 2.6], [0, 1, 0], 0.012, 0.8, '#222', ALWAYS, [0, 0, 0], [-7.3, 2.7, 2.6]); bulbs.leaf([-7.3, 1.85, 2.6], [0, 1, 0], 0.30, 0.22, '#fff', ALWAYS, [0, 0, 0], [-7.3, 1.85, 2.6]);
    // doors and window
    const frame = '#2b3533', pane = (z0, z1, y0, y1, n) => { const w = (z1 - z0) / n; for (let i = 0; i < n; i++) { const a = z0 + i * w, x = -6.11 + (i % 2) * 0.045; for (const z of [a + 0.03, a + w - 0.03]) metal.block([x, (y0 + y1) / 2, z], [0.05, y1 - y0, 0.055], frame, ALWAYS); for (const y of [y0 + 0.035, y1 - 0.035]) metal.block([x, y, a + w / 2], [0.05, 0.07, w], frame, ALWAYS); const g = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, y1 - y0 - 0.1), this.glass ??= lamplit(new THREE.MeshStandardMaterial({ color: '#8fa5a5', transparent: true, opacity: 0.22, roughness: 0.04, metalness: 0.5, depthWrite: false }), u)); g.rotation.y = PI / 2; g.position.set(x, (y0 + y1) / 2, a + w / 2); F.add(g); } };
    pane(...doors, 3); pane(...win, 1); stone.block([-5.99, win[2] - 0.03, (win[0] + win[1]) / 2], [0.2, 0.06, win[1] - win[0] + 0.1], '#c9c2b0', ALWAYS); stone.block([-5.98, DPC - 0.03, -0.1], [0.24, 0.06, 3.66], '#b9b3a4', ALWAYS);
    thing.leaf([-5.93, -0.02, -3.55], [0, 1, 0], 0.075, 3.0, '#2b3533', ALWAYS, [0, 0, 0], [-5.93, 0, -3.55]); for (const y of [0.6, 1.7, 2.7]) metal.block([-5.96, y, -3.55], [0.07, 0.03, 0.12], frame, ALWAYS);
    metal.block([-5.89, -0.004, -3.55], [0.2, 0.014, 0.2], frame, built(2.9, 0.1)); metal.block([-5.95, 0.62, 3.76], [0.1, 0.24, 0.17], frame, built(5.36, 0.12)); // the gully under the downpipe, the transformer of the garden lights
    for (const z of [2.17, -2.27]) { metal.block([-5.94, 1.86, z], [0.09, 0.20, 0.09], frame, built(5.36, 0.12)); for (const y of [1.75, 1.97]) bulbs.leaf([-5.94, y - 0.02, z], [0, 1, 0], 0.07, 0.03, '#fff', built(5.36, 0.12), [0, 0, 0], [-5.94, y, z]); }

    yield;
    // the wall's footing, the land drain behind it on the side that holds the terrace, a duct for the lights, then stone over all of it once the wall stands
    const back = EDGE - 0.195, cut = EDGE - 0.6, seam = -2.9, L4 = [-3.99, 3.99], pipe = DEEP + 0.115;
    plain.block([EDGE - 0.10, DEEP + 0.085, 0], [0.42, 0.17, 7.98], '#b9b8b0', built(1.54, 0.12, 3.3)); plain.block([EDGE + 0.32, LOW - 0.13, -0.1], [0.72, 0.16, 1.9], '#b9b8b0', built(1.60, 0.12, 3.3));
    F.add(this.#sheet([cut, EDGE - 0.32, ...L4], DEEP, DEEP + 0.06, '#a9a294', [0.36, 1.62, 1.72], 1.6, 1), this.#sheet([cut, back, ...L4], DEEP, RIM - UNDER, '#a9a294', [0.36, 2.30, 2.42], 1.6, 1), this.#sheet([EDGE + 0.02, EDGE + 0.42, ...L4], LOW - 0.17, LOW - 0.045, '#a9a294', [0.36, 2.46, 2.6], 1.6, 1));
    for (let i = 0; i < 10; i++) thing.leaf([EDGE - 0.45, pipe, -3.99 + i * 0.798], [0, 0.0001, 1], 0.11, 0.785, '#c9682f', built(1.68 + i * 0.012, 0.10, 3.4), [0, 0, 0], [EDGE - 0.45, pipe, -3.99 + i * 0.798]);
    for (const z of [1.7, 1.82]) thing.leaf([-5.9, 0.04 - UNDER, z], [1, -FALL, 0], 0.07, EDGE + 5.96, '#1d2122', built(1.5, 0.1, 2.8), [0, 0, 0], [-5.9, 0.04 - UNDER, z]);
    F.add(this.#sheet([-5.99, cut, ...L4], -UNDER, -BED, '#8f8c85', [0.36, 1.55, 1.95], 1.3, 0, undefined, true), this.#sheet([cut, back, ...L4], -UNDER, -BED, '#8f8c85', [0.36, 2.44, 2.52], 1.3, 0, undefined, true));
    F.add(this.#sheet([-5.99, seam, ...L4], -BED, -0.009, '#b3aa97', [0.36, 2.001, 2.5], 0.5, 0, undefined, true), this.#sheet([seam, back, ...L4], -BED, -0.009, '#b3aa97', [0.36, 3.001, 3.12], 0.5, 0, undefined, true)); // mortar goes down just ahead of the slabs
    F.add(this.#sheet([EDGE + 0.62, EDGE + 1.36, -1.05, 0.85], LOW - 0.12, LOW - 0.014, '#a39b8b', [0.36, 2.2, 2.4], 0.5), this.#sheet(DECKED, LOW - 0.10, LOW - 0.01, '#8f8c85', [0.36, 1.8, 2.0], 1.3));

    // the retaining wall and its steps
    const wt = (a, b) => (r, q) => built(a + (b - a) * r + 0.05 * q, 0.10, 2.45);
    for (const [a, b] of [[-3.99, -1.0], [0.8, 3.99]]) { bricks(brick, 'z', EDGE, 1, a, b, LOW - 0.17, RIM - 0.045, COLOUR.house, wt(2.10, 2.42)); for (let z = a + 0.6; z < b; z += 1.1) metal.block([EDGE, LOW + 0.055, z], [0.01, 0.065, 0.012], '#1d2122', built(2.46, 0.1, 2)); /* weep holes */ plain.block([EDGE - 0.13, (LOW + RIM - 0.215) / 2, (a + b) / 2], [0.12, RIM - LOW + 0.125, b - a], '#b7ab98', built(2.1, 0.1, 2.9)); const n = Math.round((b - a) / 0.6); for (let i = 0; i < n; i++) stone.block([EDGE - 0.10, RIM - 0.02, a + (i + 0.5) * (b - a) / n], [0.36, 0.05, (b - a) / n - 0.008], ['#cdbb9c', '#c5b393', '#d3c3a6'], built(2.62 + i * 0.02, 0.12, 2.6)); }
    for (let i = 0; i < 3; i++) { const x1 = EDGE + 0.35 * i, y = RIM - RISE * i, t = 2.32 + 0.12 * (2 - i); bricks(brick, 'z', x1, 1, -1.0, 0.8, LOW - 0.05, y - 0.045, COLOUR.house, wt(t, t + 0.05), [], 0.083); if (i) for (const [z, o] of [[0.8, 1], [-1.0, -1]]) bricks(brick, 'x', z, o, x1 - 0.35, x1, LOW - 0.05, y - 0.045, COLOUR.house, wt(t, t + 0.05), [], 0.083);
      for (let j = 0; j < 3; j++) stone.block([x1 - 0.165, y - 0.02, -1.0 + (j + 0.5) * 0.6], [0.39, 0.05, 0.594 + (j === 1 ? 0 : 0.02)], ['#cdbb9c', '#c5b393', '#d3c3a6'], built(t + 0.16 + j * 0.03, 0.12, 2.6)); }
    // sleepers round the raised bed on the terrace, also at the back: soil never leans on a fence
    const SB = RAISED; for (let r = 0; r < 3; r++) { const h = r ? 0.146 : 0.19, y = 0.148 + r * 0.15 - h / 2, t = built(2.72 + r * 0.06, 0.12); for (const z of [SB[3], SB[2] + 0.06]) wood.block([(SB[0] + SB[1]) / 2, y, z], [SB[1] - SB[0], h, 0.12], '#8a6c4a', t); for (const x of [SB[0] + 0.06, SB[1] - 0.06]) wood.block([x, y, (SB[2] + SB[3]) / 2 + 0.03], [0.12, h, SB[3] - SB[2] - 0.19], '#866846', t); }
    F.add(this.#sheet([SB[0] + 0.1, SB[1] - 0.1, SB[2] + 0.1, SB[3] - 0.05], 0.02, 0.40, '#3a281b', [0.09, 4.06, 4.2], 0.9));

    yield;
    // fence: posts, then boards from the ground up
    const y0 = x => (x < EDGE ? 0 : LOW), bays = BAYS, hole = PLOT.post / 1000, open = 5; // from bay `open` on the boards are still going up in the fourth chapter
    bays.forEach((x, i) => { const head = (x <= EDGE ? 0 : LOW) + 1.86, g = x < EDGE ? top(x) : LOW, foot = g - hole, cap = g - (x < EDGE ? UNDER + 0.01 : 0.10); wood.block([x, (head + foot) / 2, -3.96], [0.09, head - foot, 0.09], '#8c6b4a', built(3.02 + i * 0.026, 0.14)); plain.block([min(x, 5.84), (cap + foot - 0.04) / 2, -3.9], [0.3, cap - foot + 0.04, 0.216], '#b4b2a8', built(3.10 + i * 0.026, 0.1, 0)); });
    for (let i = 0; i < bays.length - 1; i++) { const a = bays[i], b = bays[i + 1], y = y0((a + b) / 2) + 0.07; for (let j = 0; j < 17; j++) wood.block([(a + b) / 2, y + 0.05 + j * 0.104, -3.90], [b - a - 0.012, 0.092, 0.02], COLOUR.cedar, built(i < open || j < 6 + (7 - i) * 4 ? 3.30 + i * 0.035 + j * 0.013 : 4.02 + i * 0.01 + (j - 6) * 0.012, 0.10)); wood.block([(a + b) / 2, y - 0.09, -3.90], [b - a - 0.012, 0.18, 0.03], '#7d6045', built(3.28 + i * 0.035, 0.10)); wood.block([(a + b) / 2, y + 1.782, -3.93], [b - a, 0.03, 0.12], '#a87749', built(i < open ? 3.56 + i * 0.035 : 4.2, 0.1)); }
    // deck and pergola
    const [dx0, dx1, dz0, dz1] = DECKED, dl = dx1 - dx0;
    for (let i = 0; i < 9; i++) { const x = dx0 + 0.06 + i * (dl - 0.12) / 8; for (const z of [dz0 + 0.2, (dz0 + dz1) / 2, dz1 - 0.2]) plain.block([x, LOW + 0.006, z], [0.2, 0.04, 0.2], '#b9b8b0', built(3.08 + i * 0.02, 0.10, 2.6)); wood.block([x, DECK - 0.081, (dz0 + dz1) / 2], [0.047, 0.106, dz1 - dz0 - 0.05], '#b99a6b', built(3.12 + i * 0.02, 0.10, 2.6)); }
    for (let i = 0; i < BOARDS; i++) { const z = dz0 + (i + 0.5) * (dz1 - dz0) / BOARDS, cut = (0.06 + (i % 2 ? 3 : 5) * (dl - 0.12) / 8) / dl; for (const [a, b] of [[0, cut], [cut, 1]]) wood.block([dx0 + dl * (a + b) / 2, DECK - 0.014, z], [dl * (b - a) - 0.004, 0.028, (dz1 - dz0) / BOARDS - 0.006], COLOUR.deck, built(3.34 + i * 0.013 + a * 0.02, 0.10)); } // every butt joint lands on a joist
    const skirt = (x, z, w, d) => wood.block([x, DECK - 0.066, z], [w, 0.10, d], '#93734f', built(3.68, 0.1)); skirt((dx0 + dx1) / 2, dz1 + 0.012, dl + 0.02, 0.024); skirt(dx0 - 0.012, (dz0 + dz1) / 2, 0.024, dz1 - dz0); skirt(dx1 + 0.012, (dz0 + dz1) / 2, 0.024, dz1 - dz0); // it stops short of the ground, so air gets under the deck
    // the pergola stands on its own footings, in steel shoes; the footings lie there first, the posts are let in through the boards
    const [px, pz] = PERGOLA, pt = DECK + 2.2; px.forEach((x, i) => pz.forEach((z, j) => { const t = 3.52 + (i + j) * 0.03; plain.block([x, LOW - 0.28, z], [0.36, 0.56, 0.36], '#b9b8b0', built(3.06, 0.1, 2.8)); metal.block([x, LOW + 0.03, z], [0.14, 0.07, 0.14], '#8d9492', built(t + 0.04, 0.14)); wood.block([x, (pt + LOW + 0.03) / 2, z], [0.12, pt - LOW - 0.03, 0.12], COLOUR.oak, built(t + 0.04, 0.14)); })); pz.forEach((z, i) => wood.block([(dx0 + dx1) / 2, pt + 0.09, z], [dl + 0.35, 0.18, 0.07], COLOUR.oak, built(3.74 + i * 0.02, 0.12)));
    for (let i = 0; i < 11; i++) wood.block([dx0 + 0.0 + i * dl / 10, pt + 0.235, (dz0 + dz1) / 2], [0.045, 0.13, dz1 - dz0 + 0.30], COLOUR.oak, built(i < 7 ? 3.80 + i * 0.013 : 4.02 + (i - 7) * 0.02, 0.09));

    yield;
    // chapter 6: furniture and lamps
    const f = (t, way) => built(5.06 + t, 0.13, way), tx = -4.0, tz = 1.9, ty = top(tx);
    for (let i = 0; i < 5; i++) wood.block([tx - 0.36 + i * 0.18, ty + 0.735, tz], [0.172, 0.035, 1.9], COLOUR.oak, f(0), { at: [tx, tz] }); for (const z of [tz - 0.7, tz + 0.7]) { for (const x of [tx - 0.34, tx + 0.34]) wood.block([x, ty + 0.36, z], [0.065, 0.72, 0.065], '#9b7d57', f(0), { at: [tx, tz] }); wood.block([tx, ty + 0.68, z], [0.7, 0.07, 0.045], '#9b7d57', f(0), { at: [tx, tz] }); }
    [[-0.72, -0.5, 0], [-0.72, 0.5, 0], [0.72, -0.5, 1], [0.72, 0.5, 1]].forEach(([x, z, side], i) => { const X = tx + x, Y = top(X), Z = tz + z, t = f(0.08 + i * 0.04), s = side ? 1 : -1, o = { at: [X, Z] }; for (const a of [-0.2, 0.2]) for (const b of [-0.2, 0.2]) metal.block([X + a, Y + (a * s > 0 ? 0.42 : 0.22), Z + b], [0.028, a * s > 0 ? 0.84 : 0.44, 0.028], '#39423f', t, o); cushion.block([X, Y + 0.46, Z], [0.46, 0.07, 0.46], '#cdcabc', t, o); for (let k = 0; k < 4; k++) metal.block([X + s * 0.205, Y + 0.60 + k * 0.07, Z], [0.018, 0.045, 0.43], '#39423f', t, o); });
    // bench seat under the pergola
    const bx = 4.1, bz = -3.2, at = [bx, bz], IN = -2.6; wood.block([bx, DECK + 0.2, bz], [2.3, 0.09, 0.72], '#9b7d57', f(0.14, IN), { at }); for (const x of [-1.05, 1.05]) wood.block([bx + x, DECK + 0.1, bz], [0.1, 0.2, 0.66], '#8d704d', f(0.14, IN), { at }); for (let i = 0; i < 3; i++) { cushion.block([bx - 0.75 + i * 0.75, DECK + 0.32, bz + 0.04], [0.73, 0.16, 0.66], '#d2cfc2', f(0.18 + i * 0.02, IN), { at }); cushion.block([bx - 0.75 + i * 0.75, DECK + 0.56, bz - 0.26], [0.70, 0.38, 0.15], '#c9c6b8', f(0.2 + i * 0.02, IN), { rx: -0.16, at }); } cushion.block([bx - 0.8, DECK + 0.54, bz - 0.08], [0.38, 0.34, 0.12], '#2f62a8', f(0.26, IN), { rx: -0.3, ry: 0.2, at }); cushion.block([bx + 0.85, DECK + 0.54, bz - 0.08], [0.38, 0.34, 0.12], '#c9953f', f(0.27, IN), { rx: -0.3, ry: -0.2, at });
    pots.leaf([bx - 0.1, DECK, bz + 1.02], [0, 1, 0], 0.62, 0.30, '#8d8f8a', f(0.24, IN), [0, 0, 0], [bx - 0.1, DECK, bz + 1.02]);
    for (const [x, z, w] of POTS) pots.leaf([x, top(x), z], [0, 1, 0], w, w * 1.02, w > 0.45 ? '#7c8582' : '#b5704c', f(0.1), [0, 0, 0], [x, top(x), z]);
    // string of lights under the rafters, and the low lamps
    const wire = (a, b, n, sag, t) => { const mid = V(...a).lerp(V(...b), 0.5).toArray(); let q; for (let i = 0; i <= n; i++) { const k = i / n, v = V(...a).lerp(V(...b), k); v.y -= sag * 4 * k * (1 - k); if (q) { const d = v.clone().sub(q); thing.leaf(q.toArray(), d.toArray(), 0.011, d.length(), '#20282a', t, [0, 0, 0], mid); } if (i % 2) bulbs.leaf([v.x, v.y - 0.075, v.z], [0, 1, 0], 0.062, 0.085, '#fff', t, [0, 0, 0], mid, { vary: 0 }); q = v; } };
    for (const [i, z] of [-3.2, -2.3, -1.4].entries()) wire([dx0 + 0.1, pt - 0.02, z], [dx1 - 0.1, pt - 0.02, z], 12, 0.16, f(0.28 + i * 0.03, 2));
    this.spots = [[-0.7, -2.75], [5.4, 0.55], [0.4, 3.3], [3.4, 3.35], [-1.35, 1.35]]; for (const [x, z] of this.spots) { thing.leaf([x, LOW, z], [0, 1, 0], 0.045, 0.30, '#2b3533', f(0.3), [0, 0, 0], [x, LOW, z]); thing.leaf([x, LOW + 0.33, z], [0, 1, 0], 0.15, 0.02, '#2b3533', f(0.3), [0, 0, 0], [x, LOW, z]); bulbs.leaf([x, LOW + 0.305, z], [0, 1, 0], 0.06, 0.03, '#fff', f(0.3), [0, 0, 0], [x, LOW, z]); }
    for (let i = 1; i < 3; i++) for (const z of [-0.6, 0.4]) bulbs.leaf([EDGE + 0.35 * i + 0.012, RIM - RISE * i - 0.075, z], [0, 0, 1], 0.02, 0.22, '#fff', f(0.3, 2), [0, 0, 0], [EDGE + 0.35 * i, RIM - RISE * i, z]);

    this.#pour([EDGE + 0.45, 5.95, -3.85, 3.95], LOW - 0.03, '#3a281b', q => 4.36 + 0.09 * q); F.add(this.pour = this.#poured()); // topsoil

    const pads = new Pieces(rnd), pad = (x, y, z, w, d, fade, T) => pads.block([x, (y || top(x)) + 0.004, z], [w + fade, fade, d + fade], '#000', [T[0], T[1] + T[2] * 0.7, T[2] * 0.3, 0], { vary: 0, rz: y ? 0 : TILT });
    for (const [x, z, w] of POTS) pad(x, 0, z, w * 0.72, w * 0.72, 0.26, f(0.1)); for (const [x, z] of [[-0.72, -0.5], [-0.72, 0.5], [0.72, -0.5], [0.72, 0.5]]) pad(tx + x, 0, tz + z, 0.42, 0.42, 0.24, f(0.12)); pad(tx, 0, tz, 0.7, 1.6, 0.5, f(0));
    for (const x of [-0.34, 0.34]) for (const z of [-0.7, 0.7]) pad(tx + x, 0, tz + z, 0.065, 0.065, 0.1, f(0)); pad(bx, DECK, bz, 2.3, 0.72, 0.34, f(0.14)); pad(bx - 0.1, DECK, bz + 1.02, 0.44, 0.44, 0.24, f(0.24));
    px.forEach((x, i) => pz.forEach((z, j) => pad(x, DECK, z, 0.12, 0.12, 0.16, built(3.66 + (i + j) * 0.03, 0.14)))); pad((SB[0] + SB[1]) / 2, 0, SB[3] + 0.02, SB[1] - SB[0], 0.1, 0.24, built(2.80, 0.1)); pad(-5.97, 0, 0, 0.06, 7.9, 0.34, built(2.45, 0.2));
    pad(dx0 - 0.02, LOW, (dz0 + dz1) / 2, 0.06, dz1 - dz0, 0.36, built(4.6, 0.2)); pad((dx0 + dx1) / 2, LOW, dz1 + 0.03, dl, 0.06, 0.36, built(4.6, 0.2));
    const shades = pads.mesh(GEO.pad(), M.pad, 'block', null, { cast: false }); shades.renderOrder = 2; F.add(shades);
    yield;
    F.add(stone.mesh(wide, M.stone, 'block', this.depth.block), brick.mesh(box, M.brick, 'block', this.depth.block), wood.mesh(box, M.wood, 'block', this.depth.block), plain.mesh(box, M.plain, 'block', this.depth.block), metal.mesh(box, M.metal, 'block', this.depth.block), cushion.mesh(pillow, M.plain, 'block', this.depth.block));
    F.add(thing.mesh(GEO.stick(), M.thing, 'root', this.depth.thing), pots.mesh(GEO.pot(), M.thing, 'root', this.depth.thing), bulbs.mesh(GEO.bead(), M.bulb, 'root', this.depth.thing, { cast: false }));
    // under it the dark of the block itself, closest and deepest at its foot; over that the sun's own shadow, which moves with everything that moves
    const flat = (m, y, order) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(40, 34).rotateX(-PI / 2), m); q.position.set(-0.95, y, 0); q.renderOrder = order; return q; };
    const foot = flat(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float uDusk,uRest; void main(){ float d=length(max(abs(v)-vec2(7.05,4.1),0.)), e=length(max(abs(v-vec2(.5,.6))-vec2(6.6,3.7),0.)); float a=.50*exp(-d*5.)+.30*exp(-e*1.15)+.10*exp(-e*.42); a*=smoothstep(12.,5.,e); a+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*.012*step(.002,a); gl_FragColor=vec4(vec3(.070,.060,.042)*(1.-.9*uRest),a); }' }), -1.765, -2);
    const cast = flat(new THREE.ShadowMaterial({ color: '#221f14', opacity: 0.28, depthWrite: false }), -1.76, -1); cast.receiveShadow = true; this.cast = cast.material; cast.material.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;').replace('( 1.0 - getShadowMask() )', '(1.-getShadowMask())*smoothstep(8.,2.,length(max(abs(vF)-vec2(7.,4.),0.)))'); };
    F.add(foot, cast, this.halos = this.#halos());
  }
  #halos() {                                         // the glow round every lamp, as the eye sees it
    const at = [[-5.94, 1.86, 2.17, 0.9], [-5.94, 1.86, -2.27, 0.9], [-7.3, 1.95, 2.6, 1.1], ...this.spots.map(([x, z]) => [x, LOW + 0.3, z, 0.55])], p = [], s = [];
    for (const z of [-3.2, -2.3, -1.4]) for (let i = 1; i < 12; i += 2) { const k = i / 12; at.push([mix(DECKED[0] + 0.1, DECKED[1] - 0.1, k), DECK + 2.14 - 0.64 * k * (1 - k), z, 0.42]); }
    at.forEach(([x, y, z, r]) => { p.push(x, y, z); s.push(r); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(s, 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { ...this.#u, uPx: { value: 1 } },
      vertexShader: 'attribute float aR; uniform float uPx; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); q.xyz*=1.-.12/length(q.xyz); gl_Position=projectionMatrix*q; gl_PointSize=aR*uPx/gl_Position.w; }', fragmentShader: 'uniform float uOn,uRest; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-d),2.6)*.55*uOn*(1.-.65*uRest); gl_FragColor=vec4(vec3(1.,.62,.26)*a,0.); }' })); m.frustumCulled = false; m.renderOrder = 5; return m;
  }
  #ground() {
    const nx = this.#low ? 96 : 150, nz = this.#low ? 56 : 88, X0 = -7.9, X1 = 6, bottom = -1.65, cut = EDGE - 0.62, beds = layoutOf('lawn').beds.map(b => [b[0], b[1], max(b[2], -3.6), b[3]]);
    const dug = (x, z) => (x < -6 ? -0.1 : x < cut ? top(x) - UNDER : (x < EDGE + 0.12 ? DEEP : inRect(x, z, DECKED) ? LOW - 0.10 : LOW - 0.022 - (beds.some(b => inRect(x, z, b, 0.12)) ? PLOT.bedSoil : PLOT.turfSoil) / 1000) + 0.012 * wave(x * 2, z * 2));
    const fin = (x, z) => (x < EDGE + 0.02 ? dug(x, z) : inRect(x, z, DECKED) ? LOW - 0.10 : x < EDGE + 0.45 ? LOW - 0.10 : LOW - 0.022 + 0.004 * wave(x * 3, z * 3)), H = [(x, z) => (x < -6 ? -0.1 : oldY(x, z)), dug, fin];
    const p = [], n = [], h = [], a = [], b = [], w = [], ix = [], e = 0.03, put = (x, z, nor, k) => { p.push(x, 0, z); n.push(...nor); h.push(...H.map(f => f(x, z))); const s = H.map(f => [(f(x + e, z) - f(x - e, z)) / 2 / e, (f(x, z + e) - f(x, z - e)) / 2 / e].map(q => clamp(q, -1.5, 1.5))); a.push(...s[0], ...s[1]); b.push(...s[2]); w.push(k); return p.length / 3 - 1; };
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) put(mix(X0, X1, i / nx), mix(-4, 4, j / nz), [0, 1, 0], 1);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const o = i * (nz + 1) + j; ix.push(o, o + 1, o + nz + 1, o + 1, o + nz + 2, o + nz + 1); }
    const side = (at, m, nor, flip) => { let q; for (let i = 0; i <= m; i++) { const [x, z] = at(i / m), t = put(x, z, nor, 1), d = put(x, z, nor, 0); if (q) flip ? ix.push(q[0], t, q[1], q[1], t, d) : ix.push(q[0], q[1], t, q[1], d, t); q = [t, d]; } };
    side(t => [mix(X0, X1, t), 4], nx * 2, [0, 0, 1]); side(t => [X1, mix(4, -4, t)], nz, [1, 0, 0]); side(t => [mix(X1, X0, t), -4], nx, [0, 0, -1]); side(t => [X0, mix(-4, 4, t)], 4, [-1, 0, 0]);
    const g = new THREE.BufferGeometry(); for (const [k, v, s] of [['position', p, 3], ['normal', n, 3], ['aH', h, 3], ['aA', a, 4], ['aB', b, 2], ['aW', w, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s)); g.setIndex(ix);
    const V0 = `attribute vec3 aH; attribute vec4 aA; attribute vec2 aB; attribute float aW; varying vec3 vL,vW,vH,vNs; varying float vSide,vTop; varying vec2 vState; uniform float uP;
      vec2 state(vec3 q){ float u=(q.x+6.)/12., w=.03*sin(q.z*1.9)+.02*sin(q.z*5.3+q.x*2.); if(uP<1.){ float o=smoothstep(0.,.10,uP-(.38+.10*(1.-u)+w)); return vec2(1.-o,1.-o); } return vec2(smoothstep(0.,.09,uP-(1.16+.36*(1.-u)+w)), smoothstep(0.,.08,uP-(4.30+.10*u+.5*w))); }`;
    const bend = 'vec2 st=state(position); float top=mix(mix(aH.x,aH.y,st.x),aH.z,st.y); vec3 transformed=vec3(position.x,mix(' + bottom.toFixed(2) + ',top,aW),position.z); vState=st; vTop=top; vH=aH; vL=transformed; vW=transformed; vNs=normal; vSide=1.-step(.5,normal.y);';
    const vert = s => s.replace('#include <common>', '#include <common>\n' + V0).replace('#include <beginnormal_vertex>', 'vec2 sn=state(position); vec2 sl=mix(mix(aA.xy,aA.zw,sn.x),aB,sn.y); vec3 objectNormal=normal.y>.5?normalize(vec3(-sl.x,1.,-sl.y)):normal;').replace('#include <begin_vertex>', bend);
    const m = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial(), '', SURF.ground, this.#u, { vert, key: 'ground', map: { ...this.tex.cut, tSoil: this.tex.soil.tC, tSoilN: this.tex.soil.tN, tClay: this.tex.clay.tC, tClayN: this.tex.clay.tN, tTired: this.tex.tired.tC, tTiredN: this.tex.tired.tN }, head: 'varying vec3 vH,vNs; varying float vSide,vTop; varying vec2 vState; uniform sampler2D tSoil,tSoilN,tClay,tClayN,tTired,tTiredN;' })); m.customDepthMaterial = patch(new THREE.MeshDepthMaterial(), '', '', this.#u, { vert, key: 'gd' }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
  }

  // ---- the plan, drawn over the tired plot
  // every line is read from the thing it stands for: the same slabs, boards, posts and plants that are built later
  #drawing(G, slabs, { lawn, steps, landing }, marks, hedge) {
    const A = [], B = [], K = [], words = [], up = (x, z) => oldY(clamp(x, -6, 6), clamp(z, -4, 4)) + 0.012, seg = (p, q, a, b, w) => { A.push(...p); B.push(...q); K.push(a, b, w); };
    const line = (x0, z0, x1, z1, a, b, w = 1) => { const n = Math.ceil(hypot(x1 - x0, z1 - z0) / 0.3), at = i => { const x = mix(x0, x1, i / n), z = mix(z0, z1, i / n); return [x, up(x, z), z]; }; for (let i = 0; i < n; i++) seg(at(i), at(i + 1), mix(a, b, i / n), mix(a, b, (i + 1) / n), w); }; // it lies on the ground, bump by bump
    const path = (p, t0, t1, w) => { for (let i = 1; i < p.length; i++) line(...p[i - 1], ...p[i], mix(t0, t1, (i - 1) / (p.length - 1)), mix(t0, t1, i / (p.length - 1)), w); };
    const rect = ([a, b, c, d], t0, t1, w = 1) => path([[a, c], [b, c], [b, d], [a, d], [a, c]], t0, t1, w), box = (x, z, a, b, t, w) => rect([x - a / 2, x + a / 2, z - b / 2, z + b / 2], t, t + 0.06, w);
    const ring = (x, z, r, t0, t1, w = 1) => { const n = r > 1.5 ? 72 : r > 0.6 ? 40 : 20; path(Array.from({ length: n + 1 }, (_, i) => [x + r * cos(i / n * TAU), z + r * sin(i / n * TAU)]), t0, t1, w); }, cross = (x, z, q, t, w) => { line(x - q, z, x + q, z, t, t + 0.05, w); line(x, z - q, x, z + q, t, t + 0.05, w); };
    rect([-6, 6, -4, 4], 0, 0.3, 1.8); line(EDGE, -4, EDGE, 4, 0.25, 0.36, 1.4); line(COPING, -4, COPING, 4, 0.3, 0.4, 0.6); rect(RAISED, 0.5, 0.6, 0.9);
    // the joints between the slabs. Clay pavers are too small for that: one corner shows the pattern, as on any paper plan
    for (let i = 0, n = slabs.s.length / 3; i < n; i++) { const x = slabs.m[i * 16 + 12], z = slabs.m[i * 16 + 14], a = slabs.s[i * 3] / 2 + 0.004, b = slabs.s[i * 3 + 2] / 2 + 0.004, t = 0.36 + 0.14 * (x + 6) / PLOT.patio; if (x > COPING || inRect(x, z, RAISED) || (slabs.s[i * 3 + 1] > 0.04 && !inRect(x, z, [COPING - 1.25, COPING, 2.7, 4]))) continue; if (x - a > -5.9) line(x - a, z - b, x - a, z + b, t, t + 0.04, 0.6); if (z - b > -3.9) line(x - a, z - b, x + a, z - b, t, t + 0.04, 0.6); }
    path([[EDGE, 0.8], [EDGE + 0.7, 0.8], [EDGE + 0.7, -1], [EDGE, -1]], 0.46, 0.54, 1); line(EDGE + 0.35, -1, EDGE + 0.35, 0.8, 0.5, 0.56, 0.8); rect(landing, 0.5, 0.58, 0.8); for (const [x, z] of steps) box(x, z, 0.55, 0.42, 0.56, 0.8);
    rect(DECKED, 0.45, 0.6, 1.4); for (let i = 1; i < BOARDS; i++) { const z = mix(DECKED[2], DECKED[3], i / BOARDS); line(DECKED[0], z, DECKED[1], z, 0.55, 0.62, 0.5); }
    for (const x of PERGOLA[0]) for (const z of PERGOLA[1]) box(x, z, 0.12, 0.12, 0.62, 1.2); for (const x of BAYS) box(x, -3.955, 0.09, 0.09, 0.42 + 0.02 * (x + 6), 1); if (hedge) rect(HEDGE, 0.62, 0.7, 0.9);
    if (lawn?.disc) { const [x, z, r] = lawn.disc; ring(x, z, r + 0.01, 0.55, 0.72, 1.2); ring(x, z, r + 0.11, 0.58, 0.75, 0.7); } else if (lawn) { const [a, b, c, d] = lawn.rect; path([[DECKED[0], c], [a, c], [a, d], [b, d], [b, DECKED[3]]], 0.55, 0.72, 1.2); } // the lawn stops at the deck
    else path([[EDGE + 0.42, -4], [EDGE + 0.42, 4]], 0.55, 0.7, 1.2);
    for (const [x, z, r] of [...marks, ...POTS.map(([x, z, w]) => [x, z, w / 2])]) { const t = 0.64 + 0.016 * (x + 6); ring(x, z, r, t, t + 0.1, r > 0.5 ? 1 : 0.65); if (r > 0.5) cross(x, z, 0.14, t + 0.06, 0.9); }
    // the measures stand off the two edges that have nothing behind them, level with the ground there
    const dim = (x0, z0, x1, z1, ox, oz, t, text) => { const P = [[x0, z0], [x1, z1]].map(([x, z]) => k => [x + ox * k, up(x, z), z + oz * k]), s = ox ? -1 : 1; seg(P[0](1), P[1](1), t, t + 0.12, 1); for (const p of P) { seg(p(0.12), p(1.2), t, t + 0.03, 0.6); const [x, y, z] = p(1); seg([x - 0.1, y, z - 0.1 * s], [x + 0.1, y, z + 0.1 * s], t, t + 0.05, 1.6); } const a = P[0](1), b = P[1](1); words.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, text, t + 0.08, 1]); };
    const m = n => n.toFixed(1) + ' m'; dim(-6, -4, EDGE, -4, 0, -0.6, 0.62, m(PLOT.patio)); dim(EDGE, -4, 6, -4, 0, -0.6, 0.70, m(PLOT.long - PLOT.patio)); dim(6, -4, 6, 4, 1.1, 0, 0.76, m(PLOT.wide));
    const name = (x, z, text, t) => words.push([x, up(x, z), z, text, t, 0]); name((-6 + EDGE) / 2, 0, 'Terrace', 0.6); name((DECKED[0] + DECKED[1]) / 2, (DECKED[2] + DECKED[3]) / 2, 'Deck', 0.7);
    lawn?.disc ? name(lawn.disc[0], lawn.disc[1], 'Lawn', 0.7) : lawn ? name((lawn.rect[0] + lawn.rect[1]) / 2, (DECKED[3] + lawn.rect[3]) / 2, 'Lawn', 0.7) : name((EDGE + 0.42 + 6) / 2, (DECKED[3] + 4) / 2, 'Gravel', 0.7);
    const uni = this.ink ??= { uDraw: { value: 0 }, uFade: { value: 1 }, uRes: { value: new THREE.Vector2() }, uPx: { value: 1 }, uInk: { value: new THREE.Color('#1d3b8f') } }, flat = { transparent: true, depthWrite: false, uniforms: uni };
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); for (const [k, v] of [['aA', A], ['aB', B], ['aK', K]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(v), 3)); g.instanceCount = A.length / 3;
    const lines = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...flat, side: THREE.DoubleSide, vertexShader: `attribute vec3 aA,aB,aK; uniform vec2 uRes; uniform float uDraw,uPx; varying float vS,vWd;
      void main(){ float t=clamp((uDraw-aK.x)/max(aK.y-aK.x,.001),0.,1.); vec4 a=projectionMatrix*viewMatrix*vec4(aA,1.), b=projectionMatrix*viewMatrix*vec4(mix(aA,aB,t),1.); vec2 d=(b.xy/b.w-a.xy/a.w)*uRes; d=length(d)>1e-4?normalize(d):vec2(1,0); vWd=aK.z*uPx; float w=t<=0.?0.:vWd*.75+1.; vec4 q=mix(a,b,position.x); q.xy+=vec2(-d.y,d.x)*position.y*w*2./uRes*q.w*.5; vS=position.y*w; q.z-=.0012*q.w; gl_Position=q; }`, fragmentShader: 'varying float vS,vWd; uniform vec3 uInk; uniform float uFade; void main(){ float a=clamp(vWd*.75+.5-abs(vS),0.,1.)*uFade; if(a<.01) discard; gl_FragColor=vec4(uInk,a);\n#include <colorspace_fragment>\n }' }));
    // the words are the page's own letters, set on the points they name (#name): sharp on every screen and at any size, which a picture of letters is not
    const sign = this.words ??= this.#c.parentNode.insertBefore(Object.assign(document.createElement('div'), { className: 'words', hidden: true }), this.#c.nextSibling); sign.setAttribute('aria-hidden', 'true');
    sign.replaceChildren(...words.map(([, , , text, , paper]) => Object.assign(document.createElement('span'), { textContent: text, className: paper ? 'on' : '' }))); this.named = words;
    lines.frustumCulled = false; lines.renderOrder = 9; G.add(lines); this.plan = [lines];
  }

  // ---- what the choices change: paving, lawn or gravel, planting
  *#build() {
    const { paving: style, planting, layout } = this.#choice, M = this.#mats, rnd = lots(21), where = layoutOf(layout), pal = PAL[planting], G = new THREE.Group(), deep = this.depth; this.loose = new Pieces(lots(9));
    const slabs = new Pieces(rnd); paving(slabs, style, [-5.99, COPING, -3.985, 3.985], 0, 2.12, 2.72, rnd, true); paving(slabs, style, where.landing, LOW + 0.002, 2.66, 2.78, rnd); where.steps.forEach(([x, z], i) => slabs.block([x, LOW - 0.018, z], [0.55, 0.05, 0.42], COLOUR[style], built(4.30 + i * 0.015, 0.1), { order: 0.7 }));
    if (where.lawn?.disc) { const [x, z, r] = where.lawn.disc; for (let i = 0, n = 64; i < n; i++) { const a = i / n * TAU; slabs.block([x + cos(a) * (r + 0.06), LOW - 0.02, z + sin(a) * (r + 0.06)], [0.1, 0.075, 0.196], style === 'porcelain' ? COLOUR.porcelain : COLOUR.brick, built(4.27 + i * 0.002, 0.08), { ry: -a }); } }
    G.add(this.slabs = slabs.mesh(softBox(style === 'brick' ? 0.005 : 0.004), M.pave[style], 'block', deep.blockPave)); yield;
    const list = () => new Pieces(rnd), pl = new Planter({ leaves: Object.assign(list(), { grow: this.#low ? 1.18 : 1.08 }), blades: list(), blooms: list(), plumes: list(), cores: list(), sticks: list(), hearts: list() }, pal, rnd, this.#low ? 0.42 : 0.8), grass = list(), S0 = LOW - 0.03;
    // lawn: rolls of turf, side by side
    if (where.lawn) {
      const [x0, x1, z0, z1] = where.lawn.rect, L = x1 - x0, D3 = where.lawn.disc, R = rolls(where.lawn.rect).flatMap(q => { // each roll as long as its place: none is carried in to be thrown away
          let a = q.x, b = q.x + q.l; if (q.z + q.w < DECKED[3]) b = min(b, DECKED[0] - 0.06); if (D3) { const h = sqrt(max(0, D3[2] ** 2 - max(0, q.z - D3[1], D3[1] - q.z - q.w) ** 2)); a = max(a, D3[0] - h); b = min(b, D3[0] + h); } return b - a > 0.08 ? [{ ...q, x: a, l: b - a }] : []; }), n = R.at(-1).row + 1, w = R[0].w, seg = 70, p = [], ix = [], row = i => [0.12, i > n - 4 ? 4.72 + (i - n + 4) * 0.055 : 4.47 + 0.18 * ((i * 5) % n) / n, 0.30, 0], T = [], I = [];
      for (let i = 0; i <= seg; i++) p.push(i / seg, 0, 0, i / seg, 0, 1); for (let i = 0; i < seg; i++) { const o = i * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(ix); for (const q of R) { const t = row(q.row); T.push(t[0], t[1] + t[2] * (q.x - x0) / L, t[2] * q.l / L, q.row % 2); I.push(q.x, q.z, q.l, q.w); } g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(T), 4)); g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(I), 4)); g.instanceCount = R.length;
      const vert = s => s.replace('#include <common>', `#include <common>\n${TIME}\nattribute vec4 aT,aI; varying vec3 vL,vW,vN; varying vec2 vG; varying float vK,vSeed,vStripe,vCoil;
        vec3 roll(out vec3 nn){ float k=min(uP<1.?1.-come(uP,aT.x,.14):come(uP,aT.y,aT.z),clamp(uLay*2.-1.,0.,1.)), L=aI.z, u=position.x*L, s=k*L, d=u-s; vK=min(uP<1.?1.-come(uP,aT.x+.14,.18):come(uP,aT.y-.28,.28),clamp(uLay*2.,0.,1.)); vec3 far=vK<=0.?vec3(0.):way(aI.y<-.95?1.:3.1,vK,vec2(aI.x,aI.y)); vG=vec2(aI.x+u,aI.y+position.z*aI.w); nn=vec3(0,1,0); vec3 q=vec3(u,0.,0.); vCoil=d>0.?1.:0.; if(d>0.){ float th=.03, R=sqrt(.0036+max(L-s,0.)*th/3.1416), r=sqrt(max(R*R-d*th/3.1416,.0016)), a=6.2832*(R-r)/th; q=vec3(s+r*sin(a),R-r*cos(a),0.); nn=vec3(-sin(a),cos(a),0.); } vSeed=aI.y+aI.x*3.1; vStripe=1.-2.*aT.w; return vK<=0.?vec3(0.,-50.,0.):vec3(aI.x+q.x,${(LOW).toFixed(3)}+q.y,vG.y)+far; }`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal; vec3 transformed=roll(objectNormal); vL=vW=transformed; vN=objectNormal;').replace('#include <begin_vertex>', '');
      const uni = { ...this.lays.plants, uEdge: { value: new THREE.Vector4(...where.lawn.rect) }, uShape: { value: new THREE.Vector4(...(where.lawn.disc ? [where.lawn.disc[0], where.lawn.disc[1], 0, where.lawn.disc[2]] : [0, 0, 0, 0])) } }, cut = 'if(vCoil<.5&&uShape.w>0.&&length(vG-uShape.xy)>uShape.w) discard; if(vCoil<.5&&vG.x>2.44&&vG.y<-.84) discard; if(vK<=0.) discard;';
      const m = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), '', SURF.turf, uni, { vert, key: 'turf', map: this.tex.turf, head: 'varying vec3 vN; varying vec2 vG; varying float vK,vSeed,vStripe,vCoil; uniform vec4 uShape,uEdge;' }));
      const dm = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); dm.defines = { SHADE: 1 }; dm.onBeforeCompile = s => { Object.assign(s.uniforms, uni); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vert('#include <common>').slice(18)).replace('#include <begin_vertex>', 'vec3 nn; vec3 transformed=roll(nn); vL=vW=transformed; vN=nn;').replace('#include <project_vertex>', '#include <project_vertex>' + FLAT); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vG; varying float vK,vCoil; uniform vec4 uShape;').replace('#include <map_fragment>', cut); }; dm.customProgramCacheKey = () => 'turfdepth';
      m.customDepthMaterial = dm; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; G.add(m);
      for (let i = 0, N = this.#low ? 8000 : 32000, E = N * 0.12; i < N + E; i++) { if (i % 3000 === 0) yield; let x = mix(x0, x1, rnd()), z = mix(z0, z1, rnd()), a = rnd() * TAU, lean = 0.55 * rnd(), long = 0;
        if (i > N) { long = 0.022; lean = 0.8 + 0.7 * rnd(); if (i % 4 === 0) { const [p, q] = where.steps[i / 4 % where.steps.length], s = rnd() < 0.5 ? 1 : -1; if (rnd() < 0.55) { x = p + (rnd() - 0.5) * 0.55; z = q + s * 0.215; a = -s * PI / 2; } else { x = p + s * 0.28; z = q + (rnd() - 0.5) * 0.42; a = s > 0 ? PI : 0; } } // longer ones lean over the edges and over the stepping stones
          else if (D3) { a = rnd() * TAU; x = D3[0] + cos(a) * (D3[2] - 0.015 - 0.03 * rnd()); z = D3[1] + sin(a) * (D3[2] - 0.015 - 0.03 * rnd()); } else { const s = rnd() < 0.5 ? 1 : -1, in_ = 0.012 + 0.045 * rnd(); if (rnd() < 0.54) { z = s > 0 ? z1 - in_ : z0 + in_; a = s * PI / 2; } else { x = s > 0 ? x1 - in_ : x0 + in_; a = s > 0 ? 0 : PI; } } a += rnd() - 0.5; }
        if (!where.onLawn(x, z, 0.01) || where.steps.some(([a, c]) => abs(x - a) < 0.275 && abs(z - c) < 0.21)) continue; const j = min(n - 1, floor((z - z0) / w)), t = row(j), q = R.find(q => q.row === j && x <= q.x + q.l + 1e-6); if (!q) continue; grass.leaf([x, LOW - 0.002, z], [cos(a) * lean, 1, sin(a) * lean], this.#low ? 0.010 : 0.0078, (0.024 + rnd() * 0.026) * (0.75 + 0.6 * noise2(x * 2, z * 2)) + long * (0.6 + rnd()), j % 2 ? '#e5e5e5' : '#fff', [t[0] + 0.14 * (1 - (x - q.x) / q.l) - 0.03, t[1] + t[2] * (x - x0) / L, 0.02, 0], [x, LOW - 1, z], [x, LOW, z], { vary: 0, roll: PI / 2 - a + (rnd() - 0.5) * 1.6 }); }
    } else {
      G.add(this.#sheet([EDGE + 0.42, 5.99, -3.86, 3.985], LOW - 0.06, LOW - 0.006, '#c9b48e', [0.36, 4.2, 4.42], 1.25, 0, this.lays.plants)); G.add(this.#poured());
    }
    // trees first, then the beds between them
    const soil = LOW - 0.02, trees = layout === 'gravel' ? [[-0.6, -3.05, 3.1, 1.0, 3], [5.45, 0.5, 2.1, 0.62, 3]] : [[-0.9, -3.1, 3.3, 1.15, 3]]; for (const [x, z, h, r, n] of trees) pl.tree(x, soil, z, h, r, pal.tree, built(4.78, 0.16), n, planting === 'dry' ? '#8d8272' : '#d6d0c4');
    const clear = m => (x, z, r) => where.free(x, z, r) && !trees.some(([a, b]) => hypot(x - a, z - b) < 0.22 + r) && !this.spots.some(([a, b]) => hypot(x - a, z - b) < 0.10 + r * 0.7) && x + r < 5.97 && z + r < 3.97 && m;
    const K = KINDS[planting], front = (x, z) => clamp((3.0 - z) * 0.2) * 0.5; yield; pl.fill(where.beds[0], soil, clear(1), 50, (x, z) => clamp((-2.3 - z) / 1.3), K, pal);
    if (planting !== 'dry') { pl.hedge(HEDGE, soil, 0.62); yield; pl.fill([5.05, 5.5, -0.7, 3.2], soil, clear(1), 20, () => 0.12, K, pal); } else pl.fill(where.beds[1], soil, clear(1), 12, () => 0.35, K, pal);
    yield; pl.fill(where.beds[2], soil, clear(1), 54, () => 0.14, K, pal); yield; pl.fill([5.05, 5.9, 3.1, 3.9], soil, clear(1), 5, () => 0.2, K, pal);
    if (layout === 'round') { yield; pl.fill([EDGE + 0.5, 5.0, -0.75, 3.2], soil, clear(1), 24, () => 0.22, K, pal); } if (layout === 'gravel') { yield; pl.fill([-0.9, 5.0, -0.9, 3.2], soil, (x, z, r) => clear(1)(x, z, r) && !(x < 0.6 && z < 0.9 && z > -1.4), 17, (x, z) => 0.10 + 0.45 * noise2(x, z), K, pal); }
    if (layout === 'lawn') for (let i = 0; i < 7; i++) { const x = EDGE + 0.72 + (i % 2) * 0.3, z = 1.12 + i * 0.29; if (!this.spots.some(([a, b]) => hypot(x - a, z - b) < 0.2)) pl.spires(x, soil, z, 0.17, 0.36, pal.flower[0]); }
    yield; for (const [a, b, c, d] of [...where.beds, ...(layout === 'gravel' ? [] : [[EDGE + 0.42, -0.9, -2.1, 3.2]])]) pl.cover([a, b, c, d], soil, (x, z, r) => clear(1)(x, z, r) && !(planting !== 'dry' && inRect(x, z, HEDGE)), layout === 'gravel' ? 12 : 34);
    pl.cover([-5.45, -2.9, -3.68, -3.12], 0.40, () => true); pl.fill([-5.45, -2.9, -3.66, -3.15], 0.38, () => true, 15, (x, z) => clamp((-3.1 - z) / 0.7) * 0.7, K, pal);
    for (const [x, z, w] of POTS) { const T = built(5.2, 0.14); w > 0.45 ? pl.ball(x, w * 0.86 + top(x), z, w * 0.52, pal.green, T) : pl.mound(x, w * 0.86 + top(x), z, w * 0.5, 0.3, pal.flower[0], T); }
    yield;
    this.green = []; const g = [[pl.leaves, GEO.leaf(this.#low), M.leafy], [pl.blades, GEO.blade(), M.leaf], [grass, GEO.grass(this.#low), M.grass, false], [pl.blooms, GEO.bloom(), M.bloom, !this.#low], [pl.plumes, GEO.plume(), M.leaf], [pl.cores, GEO.core(), M.core], [pl.sticks, GEO.stick(), M.stick]]; for (const [l, geo, mat, cast] of g) if (l.m.length) { yield; const m = l.mesh(geo, mat, 'root', deep.root, { cast }); m.userData.airy = l === pl.leaves || l === pl.blades || l === pl.blooms || l === pl.plumes; this.green.push(m); G.add(m); }
    if (pl.hearts.m.length) G.add(pl.hearts.mesh(softBox(0.02), M.heart, 'block', deep.blockPlant));
    yield; this.#drawing(G, slabs, where, pl.marks, planting !== 'dry');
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
  #ask() { if (!this.#raf && this.#up && !this.#dead) this.#raf = requestAnimationFrame(t => this.#tick(t)); }
  #tick(t) {
    this.#raf = 0; if (!this.#seen || this.#dead) { this.#last = 0; return; }
    const gap = this.#last ? t - this.#last : 16, dt = min(0.05, gap / 1000); let live = false;
    if (this.#lay) { const k = clamp((t - this.#lay.t0) / 2400); for (const n of this.#lay.names) this.lays[n].uLay.value = k; this.#dirty = true; if (k < 1) live = true; else this.#lay = null; }
    if (this.#glide) { if (t - this.#glide.t0 < this.#glide.ms) live = true; else this.#glide = null; }
    const k = this.#calm.matches ? 1 : 1 - Math.exp(-dt * (this.#back ? 3.2 : 13)); let far = 0; for (const n in this.#want) { const d = this.#want[n] - this.#hand[n]; far = max(far, abs(d)); this.#hand[n] += d * k; } if (far > 0.0008 && k < 1) live = true; else Object.assign(this.#hand, this.#want);
    const size = [this.#c.clientWidth, this.#c.clientHeight, devicePixelRatio].join(), moving = live || far > 0 || this.#dirty || this.#moved || !!this.#touch.size || size !== this.#size; clearTimeout(this.#rest);
    if (!moving && this.#pass >= 0) return this.#settle(t); this.#size = size;
    // fewer pixels while it moves, all of them when it stops. Where the machine keeps up (not on phones), already when it has slowed to a crawl: a glide takes a second to come to rest, too long to look at a soft picture
    const fast = this.#low || this.#heavy > 5 || !!this.#touch.size || !!this.#lay || !!this.#glide || this.#dirty || far * k > 0.036 * dt || abs(this.#p - this.#was) > 0.3 * dt; this.#was = this.#p; this.#slack = fast ? 0 : this.#slack + 1;
    this.#soft = moving && this.#shown && this.#slack < 2; if (moving) this.#rest = setTimeout(() => this.#ask(), 120); if (!this.#soft && moving && this.#slack > 3 && gap > 24 && gap < 200) this.#heavy++; // too slow at full size: not again
    this.#shown = true; this.#stale ||= this.#dirty; this.#dirty = this.#moved = false; this.draw(t); this.drawn?.();
    if (this.#soft && gap > 24 && gap < 200) this.#slow++; else this.#slow = max(0, this.#slow - 0.5);          // too slow for a while: fewer still
    if (this.#slow > 16 && this.#ease > 0.3) { this.#ease *= 0.75; this.#slow = 0; }
    this.#last = t; if (live) this.#ask(); else if (!moving && this.#fine && !this.#lay && !this.plan?.[0].visible) { this.#keepsake(); this.#pass = 0; this.#ask(); }
  }

  // ---- the picture at rest. While things move there is one sun, one shadow and a guess at the sky (`hollow`). Once nothing moves the garden is drawn again, once a frame and unseen: a quarter of the drawings lit by the sun, each from a slightly other point of its disc, the others by one piece of the sky each, every one with its own shadow and the picture moved by a part of a pixel. Their average fades in over the live picture, and then nothing is drawn at all until something moves
  #settle(t) {
    const N = CALM.n[+this.#low], { width: W, height: H } = this.#c, gap = t - this.#last; if (this.#pass > N) return; this.#last = t;
    if (this.#pass < N) { if (this.#pass && gap > 160 && gap < 1500 && ++this.#weary > 8) { this.#fine = false; this.#pass = N + 1; this.#wipe(); return; } this.film ?? this.#film(W, H); this.#expose(this.#pass, W, H, this.#px, this.#place); if (++this.#pass === N) this.#t0 = t; } // a machine that needs an age for it keeps the live picture
    else { const k = smooth(0, 1, (t - this.#t0) / 700); this.#print(k); if (k === 1) { this.#pass = N + 1; this.#wipe(); return; } }
    this.#ask();
  }
  #film(w, h) { const r = this.#r, o = { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }; this.film = { one: new THREE.WebGLRenderTarget(w, h, o), sum: new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: false }) }; r.setRenderTarget(this.film.sum); r.clear(); r.setRenderTarget(null); return this.film; }
  #wipe() { this.film?.one.dispose(); this.film?.sum.dispose(); this.film = null; this.base?.dispose(); this.base = null; }
  #keepsake() { const { width: W, height: H } = this.#c; this.#wipe(); this.base = new THREE.FramebufferTexture(W, H); this.#r.copyFramebufferToTexture(this.base); } // the live picture, to fade from
  #pane(mat) { const q = this.quad ??= new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), make = (uniforms, fragmentShader, more) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `varying vec2 v; ${fragmentShader}`, ...more }); q.frustumCulled = false;
    this.lab ??= { add: make({ tA: { value: null } }, 'uniform sampler2D tA; void main(){ gl_FragColor=texture2D(tA,v); }', { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }), show: make({ tA: { value: null }, tB: { value: null }, uK: { value: 1 }, uN: { value: 1 } }, 'uniform sampler2D tA,tB; uniform float uK,uN; void main(){ vec4 s=texture2D(tA,v)/uN; vec3 c=linearToOutputTexel(vec4(toneMapping(s.rgb/max(s.a,1e-4)),1.)).rgb; gl_FragColor=mix(texture2D(tB,v),vec4(c*s.a,s.a),uK); }', { blending: THREE.NoBlending }) }; q.material = this.lab[mat]; return q; }
  #print(k) { const q = this.#pane('show'), u = q.material.uniforms; u.tA.value = this.film.sum.texture; u.tB.value = this.base; u.uK.value = this.base ? k : 1; u.uN.value = CALM.n[+this.#low]; this.#r.render(q, this.#cam); }
  #expose(i, W, H, px, place) {
    const r = this.#r, u = this.#u, sun = this.sun, N = CALM.n[+this.#low], suns = N / 4, by = (n, b) => { let f = 1, v = 0; for (; n; n = floor(n / b)) v += n % b * (f /= b); return v - 0.5; }, q = this.dome[i - suns], one = this.film.one;
    this.#jit = [by(i + 1, 2) * 2.4 / W, by(i + 1, 3) * 2.4 / H]; u.uRest.value = 1; this.#prepare(); const k = smooth(0, 1, this.dusk), low = sin(PI * this.dusk);
    this.sky.intensity *= CALM.fill; this.back.intensity *= CALM.back; this.#scene.environmentIntensity *= CALM.env;
    if (q) { sun.color.copy(q.c).lerp(new THREE.Color(...DUSK.sky).multiplyScalar(1.5 * DUSK.fill), k); sun.intensity = 1; this.#aim(low, q.d); this.cast.opacity = 0.8 * q.d.y; } else { sun.intensity *= 4; this.#aim(low, null, [by(i + 1, 2), by(i + 1, 3), by(i + 1, 5)]); this.cast.opacity = min(1, CALM.cast * 4); }
    const blur = sun.shadow.radius; if (!q) sun.shadow.radius = 0.8; // sixteen suns soften the edge by themselves
    r.shadowMap.needsUpdate = true; this.#camera(0, W, H, place); this.ink.uRes.value.set(W, H); this.ink.uPx.value = px; r.setRenderTarget(one); r.render(this.#scene, this.#cam);
    const add = this.#pane('add'); add.material.uniforms.tA.value = one.texture; r.autoClear = false; r.setRenderTarget(this.film.sum); r.render(add, this.#cam); r.autoClear = true; r.setRenderTarget(null);
    sun.shadow.radius = blur; this.#jit = [0, 0]; u.uRest.value = 0; this.cast.opacity = CALM.cast; r.shadowMap.needsUpdate = true; // the next live picture draws the sun's shadow again
  }

  // Where the camera stands: { yaw, pitch, d, look } and x y z, what is done to the picture afterwards (shift, enlarge)
  #road(tall) {
    if (this.#fixed) return this.#fixed; const i = min(6, floor(this.#p)), k = smooth(0, i === 6 ? 1 : 0.9, this.#p - i), [a, b] = [STAND[i], STAND[(i + 1) % 7]].map(r => (tall ? r.tall : r.wide));
    return { yaw: mix(a.yaw, b.yaw, k), pitch: mix(a.pitch, b.pitch, k), size: a.size ** (1 - k) * b.size ** k, look: a.look.map((x, i) => mix(x, b.look[i], k)) };
  }
  #stand({ yaw, pitch, d, look: [x, y, z] }, a) { const c = this.#cam; c.position.set(x + d * sin(yaw) * cos(pitch), y + d * sin(pitch), z + d * cos(yaw) * cos(pitch)); c.near = max(0.15, d - 26); c.far = d + 18; c.aspect = a; c.lookAt(x, y, z); c.updateProjectionMatrix(); c.updateMatrixWorld(); return c; }
  #pose(a, place) {
    const h = this.#hand; if (this.#free) { const b = this.#whole(a, place); return { ...b, yaw: b.yaw + h.yaw, pitch: b.pitch + h.pitch, d: b.d / Math.exp(h.zoom), look: [b.look[0] + h.x, b.look[1] + h.y, b.look[2] + h.z] }; }
    const q = this.#road(place.tall), P = { yaw: q.yaw + h.yaw, pitch: clamp(q.pitch + h.pitch, 0.05, 1.5), d: q.size / 2 / HALF, look: q.look }; this.#stand(P, a);
    const [x, y, z] = place.l === undefined ? [place[0], place[1], place[2] * min(1, a / 1.38)] : this.#fit(a, place, h); return { ...P, x, y, z };
  }
  // explore mode starts from here: all of the garden, on a real camera that can walk up to it
  #whole(a, place) {
    const key = [a.toFixed(3), ...Object.values(place)].join(); if (this.#whence?.key === key) return this.#whence; const tall = a < 1, look = [-0.9, 0, 0.1], B = { key, yaw: tall ? 1.0 : 0.6, pitch: tall ? 0.8 : 0.5, d: 40, look, x: 0, y: 0, z: 1 };
    for (let i = 0; i < 4; i++) { this.#stand(B, a); const f = this.#fit(a, place); B.x = f[0]; B.y = f[1]; B.d /= f[2]; } return this.#whence = B;
  }
  // As large as the whole model can be inside `room` (l t r b, parts of the canvas), while its outline stays clear of what stands in the corners:
  // tl tr bl br, each [width, height]. It stands in the middle, moved by `x`; everything here changes smoothly with the camera, so the picture never shakes
  #fit(a, { l, t, r, b, x: aside = 0, ...corner }, hand) {
    const flat = p => { D.copy(p).project(this.#cam); return [D.x * a / 2, -D.y / 2]; };
    const out = smooth(0.4, 0.8, this.#p) * (1 - smooth(1.2, 1.5, this.#p)), hang = out > 0 ? [[-6, -4.75], [7.1, -4.75], [7.35, 0], [7.1, 4]].map(([x, z]) => { const X = clamp(x, -6, 6), Z = clamp(z, -4, 4); return flat(AT.set(mix(X, x, out), oldY(X, Z), mix(Z, z, out))); }) : []; // the drawing's measures hang over the edge
    return fit([...SHAPE.map(flat), ...hang], a, { l, t, r, b, x: aside, ...corner }, hand);
  }
  #camera(t, W, H, place) {
    const a = W / H; let P = this.#pose(a, place); if (this.#glide) { const A = this.#glide.from, k = smooth(0, 1, (t - this.#glide.t0) / this.#glide.ms), g = n => A[n] ** (1 - k) * P[n] ** k, m = n => mix(A[n], P[n], k); P = { yaw: m('yaw'), pitch: m('pitch'), d: g('d'), z: g('z'), x: m('x'), y: m('y'), look: P.look.map((q, i) => mix(A.look[i], q, k)) }; }
    this.#now = P; const c = this.#stand(P, a), { x, y, z } = P;
    c.projectionMatrix.premultiply(new THREE.Matrix4().set(z, 0, 0, x + this.#jit[0], 0, z, 0, y + this.#jit[1], 0, 0, 1, 0, 0, 0, 0, 1)); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    this.halos.material.uniforms.uPx.value = H / 2 * z / HALF; this.#u.uFar.value = P.d;
  }

  // ---- the visitor's hand
  #hold() { this.#back = false; clearTimeout(this.#letGo); }
  #release() { clearTimeout(this.#letGo); if (!this.#free) this.#letGo = setTimeout(() => this.home(), 2600); this.#ask(); }
  #solid() { return SOLID.filter(o => this.#p >= o.from || this.#p < 0.3); }
  #eye(w = this.#want) { const b = this.#whence, y = b.yaw + w.yaw, q = b.pitch + w.pitch, d = b.d / Math.exp(w.zoom); return V(b.look[0] + w.x + d * sin(y) * cos(q), b.look[1] + w.y + d * sin(q), b.look[2] + w.z + d * cos(y) * cos(q)); }
  #keep(was) {                                       // what a visitor may do. Explore: above the ground, outside every solid thing, near the plot
    const w = this.#want; if (w.zoom > 0.3) this.fine ??= this.extra?.then(() => this.#pictures(Object.keys(MEAN), true)).catch(() => {}); // near: the fine pictures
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

  // the sun, and a shadow map cut exactly to the model as the sun sees it
  #aim(low, d, off) {                                // d: another direction, off: a step aside
    const s = this.sun, c = s.shadow.camera; s.position.set(...HIGH.map((q, i) => mix(q, EVENING[i], low))).normalize(); if (d) s.position.copy(d); if (off) s.position.add(D.set(...off).multiplyScalar(2 * CALM.wide)); s.position.setLength(24); D.copy(s.position).normalize(); AT.crossVectors(UP, D).normalize(); S.crossVectors(D, AT);
    for (const [v, lo, hi] of [[AT, 'left', 'right'], [S, 'bottom', 'top']]) { const m = -0.95 * v.x + 0.65 * v.y, r = 7.3 * abs(v.x) + 2.5 * abs(v.y) + 4.35 * abs(v.z); c[lo] = m - r; c[hi] = m + r; } S.set(1, 1, 1); c.updateProjectionMatrix();
  }
  #prepare() {                                       // everything that follows from p
    const p = this.#p, u = this.#u, dusk = this.dusk = smooth(5.15, 5.75, p) * (1 - smooth(6.1, 6.6, p)), on = smooth(5.64, 5.88, p) * (1 - smooth(6.1, 6.45, p)), k = smooth(0, 1, dusk), low = sin(PI * dusk), sun = this.sun;
    u.uP.value = p; u.uDusk.value = dusk; u.uOn.value = on;
    this.#aim(low); this.back.intensity = mix(DAY.back, DUSK.back, k); sun.color.setRGB(...DAY.sun.map((c, i) => mix(c, DUSK.sun[i], k))); if (low > 0.01 && p < 6) sun.color.lerp(new THREE.Color('#ff9a52'), low * 0.6); sun.intensity = mix(DAY.power, DUSK.power, k);
    this.sky.color.setRGB(...DAY.sky.map((c, i) => mix(c, DUSK.sky[i], k))); this.sky.groundColor.setRGB(...DAY.earth.map((c, i) => mix(c, DUSK.earth[i], k))); this.sky.intensity = mix(DAY.fill, DUSK.fill, k); this.#scene.environmentIntensity = mix(DAY.env, DUSK.env, k); u.uHaze.value.set(...DAY.haze.map((c, i) => mix(c, DUSK.haze[i], k)));
    u.uLit.value = +(p > 5.57 && p < 6.45); this.#lamps.forEach(({ col, power, on: at }, i) => u.uLampCol.value[i].copy(col).multiplyScalar(power * smooth(at, at + 0.07, p) * (1 - smooth(6.1, 6.45, p))));
    const draw = p < 1 ? smooth(0.58, 0.99, p) : 1, fade = 1 - smooth(1.02, 1.16, p); this.ink.uDraw.value = draw * 1.0; this.ink.uFade.value = fade; for (const m of this.plan) m.visible = p > 0.58 && p < 1.16; this.halos.visible = on > 0;
    this.#scene.traverse(m => { const w = m.userData.when; if (w) m.visible = p < 1 ? p < w[0] : p > w[1] && p < (w[2] ?? 9); });      // what is not there yet, or lies buried, costs nothing
    for (const m of this.green) m.visible &&= p < 1 || p > 4;
    if (this.#stale) { this.#heights(); this.#r.shadowMap.needsUpdate = true; this.#stale = false; } // drawn again only when a piece or the sun has moved, and then in the same picture
  }
  #shoot(t, W, H, px, place) { this.#prepare(); this.#camera(t, W, H, place); const q = this.#hand; if (!this.#free && !this.#glide && !(q.yaw || q.pitch || q.zoom || q.x || q.y)) { this.#u.uPV.value.multiplyMatrices(this.#cam.projectionMatrix, this.#cam.matrixWorldInverse); place.tall ? this.#u.uWay.value.set(0, 1, 0) : this.#u.uWay.value.set(1, 0, 3.2); } // the ways in belong to the chapter's own camera, not to the visitor's hand
     this.ink.uRes.value.set(W, H); this.ink.uPx.value = px * (W / px < 600 ? 0.8 * min(1, H / px / 560) : 1); this.#r.render(this.#scene, this.#cam); }
  draw(t = performance.now()) {
    const c = this.#c, w = c.clientWidth || c.width, h = c.clientHeight || c.height, [rest, move] = this.#low ? HAND : [REST, MOVE], most = this.#soft ? move * this.#ease : rest, px = min(devicePixelRatio || 1, 2, sqrt(most / (w * h))), W = Math.round(w * px), H = Math.round(h * px); if (!W || !H) return;
    if (c.width !== W || c.height !== H) this.#r.setSize(W, H, false); this.#shoot(t, W, H, this.#px = px, this.#place); this.#pass = -1; this.#name(px);
  }
  #name(px) {                                        // the plan's words, each on its point
    const box = this.words, on = !!this.plan?.[0].visible; if (!box || !on && box.hidden) return; box.hidden = !on; if (!on) return;
    const d = this.ink.uDraw.value, f = this.ink.uFade.value; box.style.setProperty('--s', (this.ink.uPx.value / px).toFixed(3));
    [...box.children].forEach((el, i) => { const [x, y, z, , t] = this.named[i], [a, b] = this.spot(x, y, z), o = smooth(t, t + 0.1, d) * f; el.style.opacity = o.toFixed(3); if (o) el.style.transform = `translate(${Math.round(a)}px,${Math.round(b)}px) translate(-50%,-50%)`; });
  }

  // ---------------------------------------------------------------- for the pages
  set(part) {
    const next = { ...this.#choice, ...part }, was = this.#choice; if (!PAVING[next.paving] || !PLANTING[next.planting] || !LAYOUTS[next.layout]) throw new RangeError('This garden cannot be built: ' + JSON.stringify(part));
    if (['paving', 'planting', 'layout'].every(k => next[k] === was[k])) return this;
    this.#choice = next; if (!this.#parts) return this; for (const _ of this.#build());
    const names = [...(next.paving !== was.paving ? ['paving'] : []), ...(next.planting !== was.planting || next.layout !== was.layout ? ['plants'] : [])]; for (const n of ['paving', 'plants']) this.lays[n].uLay.value = 1;
    if (this.#shown && !this.#calm.matches && this.#seen) { for (const n of names) this.lays[n].uLay.value = 0; this.#lay = { names, t0: performance.now() }; } else this.#lay = null;
    this.#dirty = true; this.#ask(); return this;
  }
  making(p) { p = clamp(+p || 0, 0, 7); if (this.#calm.matches) p = Math.round(p); if (p !== this.#p) { this.#stale ||= !QUIET(p) || QUIET(p) !== QUIET(this.#p); this.#p = p; this.#moved = true; if (this.#free) this.#keep(); else if (Object.values(this.#want).some(n => n)) { this.#touch.clear(); this.home(); } this.#ask(); } return this; }
  #go(ms) { this.#glide = this.#now && this.#shown && ms && !this.#calm.matches ? { from: this.#now, t0: performance.now(), ms } : null; this.#moved = true; this.#ask(); return this; }
  view(v, ms = 700) { v = typeof v === 'string' ? VIEWS[v] ?? VIEWS.hero : v; this.#fixed = v || null; return this.#go(ms); }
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
  place(x, y, scale) { this.#place = typeof x === 'object' ? x : [x, y, scale]; const at = JSON.stringify(this.#place); if (at !== this.#at) { this.#at = at; this.#moved = true; this.#ask(); } return this; }
  // how far beside the middle the model is largest in this room, at step p. For the page's layout, once per window size
  aside(p, room) {
    if (!this.#cam) return 0; const was = this.#p, c = this.#c, a = c.clientWidth / c.clientHeight; this.#p = p; const q = this.#road(room.tall); this.#stand({ ...q, d: q.size / 2 / HALF }, a); const best = beside(x => this.#fit(a, { ...room, x })[2]); this.#p = was; return best;
  }
  // a point of the garden, in pixels of the canvas, as last drawn. And the scale there: how many times smaller than life on a screen of 96 pixels to the inch
  spot(x, y, z) { D.set(x, y, z).project(this.#cam); return [(D.x + 1) / 2 * this.#c.clientWidth, (1 - D.y) / 2 * this.#c.clientHeight]; }
  get scale() { const P = this.#now; return P ? 2 * HALF * P.d / (P.z * this.#c.clientHeight) * 96 / 0.0254 : 0; }
  get near() { return smooth(0, 0.35, this.#hand.zoom); }
  async still(width, height, place = [0, 0, 0.94]) { // the garden as it stands now, in the middle of its own picture
    await this.ready; this.#soft = false; const out = document.createElement('canvas'), lay = this.#lay; out.width = width; out.height = height; if (lay) { for (const n of lay.names) this.lays[n].uLay.value = 1; this.#lay = null; this.#dirty = true; }
    await this.calm; this.#r.setSize(width, height, false); this.#shoot(performance.now(), width, height, width / 700, place); if (this.#fine && !this.plan?.[0].visible) { this.#wipe(); this.#film(width, height); for (let i = 0; i < CALM.n[+this.#low]; i++) this.#expose(i, width, height, width / 700, place); this.#print(1); this.#wipe(); } out.getContext('2d').drawImage(this.#c, 0, 0); this.draw(); this.#moved = true; this.#ask();
    return new Promise((ok, no) => out.toBlob(b => (b ? ok(b) : no(new Error('No picture')))));
  }
  dispose() { this.#dead = true; cancelAnimationFrame(this.#raf); clearTimeout(this.#rest); clearTimeout(this.#letGo); this.#off.forEach(f => f()); this.#scene?.traverse(o => { o.geometry?.dispose(); [o.material ?? []].flat().forEach(m => m.dispose()); }); this.#scene?.environment?.dispose(); this.words?.remove(); Object.values(this.tex ?? {}).forEach(t => { t.tC.value.dispose(); t.tN.value.dispose(); }); this.dummy?.dispose(); this.top?.dispose(); this.#wipe(); this.quad?.geometry.dispose(); for (const m of Object.values(this.lab ?? {})) m.dispose(); this.#r?.dispose(); }
}
const noise2 = (x, z) => clamp(0.5 + 0.6 * wave(x * 0.9, z * 0.9));
