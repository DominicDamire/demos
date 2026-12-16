// One engagement ring, made in front of you. The API is in README.md. Units are millimetres.
// The finger runs along z, the stone stands on top (+y), the girdle of the stone is the origin of the stone.
import * as THREE from 'three';
import { METALS, CUTS, THICK, FIRST, sizeRound } from './data.mjs';

const TAU = Math.PI * 2, RAD = Math.PI / 180;
const { sin, cos, tan, abs, min, max, sqrt, hypot, PI } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a * (1 - t) + b * t;   // exact at both ends
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const norm = v => { const l = hypot(...v) || 1; return v.map(x => x / l); };

const INNER = 0.55;                                  // how much of THICK lies inside the middle line: the court profile
const COLOUR = { yellow: [1, 0.665, 0.29], rose: [0.96, 0.545, 0.395], platinum: [0.83, 0.81, 0.78] }; // reflectance, linear
const MAKER = 'VJ', DATE_LETTER = 'b';               // b is 2026 in the British cycle that began with a in 2025

// ---------------------------------------------------------------- the stone: 89 planes [nx, ny, nz, d], inside is n·p <= d
const TABLE = 0.57, CROWN = 34.5 * RAD, PAVILION = 40.75 * RAD, GIRDLE = 0.025;
export const PLANES = 1 + 8 + 8 + 16 + 16 + 8 + 32;

function plane3(a, b, c) {
  const u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]);
  let n = norm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
  let d = n[0] * a[0] + n[1] * a[1] + n[2] * a[2];
  if (d < 0) { n = n.map(x => -x); d = -d; }
  return [...n, d];
}
// round brilliant of radius 1 with the real angles
function brilliant() {
  const at = (deg, r, y) => [r * cos(deg * RAD), y, r * sin(deg * RAD)], c8 = cos(22.5 * RAD);
  const tableY = GIRDLE + (1 - TABLE) * tan(CROWN), starR = (TABLE * c8 + 1) / 2, starY = GIRDLE + (1 - starR * c8) * tan(CROWN);
  const lowR = 0.23, lowY = -GIRDLE - (1 - lowR * c8) * tan(PAVILION), out = [[0, 1, 0, tableY]];
  const bezel = [], star = [], upper = [], lower = [], main = [], girdle = [];
  for (let k = 0; k < 8; k++) {
    const a = k * 45, h = a + 22.5, dir = at(a, 1, 0);
    bezel.push([dir[0] * sin(CROWN), cos(CROWN), dir[2] * sin(CROWN), sin(CROWN) + GIRDLE * cos(CROWN)]);
    main.push([dir[0] * sin(PAVILION), -cos(PAVILION), dir[2] * sin(PAVILION), sin(PAVILION) + GIRDLE * cos(PAVILION)]);
    star.push(plane3(at(a, TABLE, tableY), at(a + 45, TABLE, tableY), at(h, starR, starY)));
    for (const s of [a, h]) {
      upper.push(plane3(at(h, starR, starY), at(s, 1, GIRDLE), at(s + 22.5, 1, GIRDLE)));
      lower.push(plane3(at(h, lowR, lowY), at(s, 1, -GIRDLE), at(s + 22.5, 1, -GIRDLE)));
    }
  }
  for (let j = 0; j < 32; j++) girdle.push([...at(j * 11.25, 1, 0), 1]);
  return out.concat(bezel, star, upper, lower, main, girdle);
}
// emerald cut, half width 1, in the same order of planes, so one cut can turn into the other
function steps(ratio) {
  const corner = 0.32, side = k => ((k % 8) + 8) % 8;
  const dist = k => (side(k) % 2 ? (1 + ratio - corner) / Math.SQRT2 : side(k) % 4 ? ratio : 1);
  const cut = (k, list, n, up) => {                  // step n of a list of [inset, angle]
    let inset = 0, h = GIRDLE; for (let i = 0; i < n; i++) { inset += list[i][0]; h += list[i][0] * tan(list[i][1] * RAD); }
    const a = list[n][1] * RAD, az = k * 45 * RAD;
    return [cos(az) * sin(a), up * cos(a), sin(az) * sin(a), sin(a) * (dist(k) - inset) + cos(a) * h];
  };
  const C = [[0.13, 47], [0.12, 38], [0.11, 29]], P = [[0.24, 58], [0.33, 46], [0.5, 38]];
  const tableY = GIRDLE + C.reduce((s, [i, a]) => s + i * tan(a * RAD), 0), out = [[0, 1, 0, tableY]], k8 = [...Array(8).keys()];
  for (const k of k8) out.push(cut(k, C, 0, 1));
  for (const k of k8) out.push(cut(k, C, 2, 1));
  for (const k of k8) out.push(cut(k, C, 1, 1), cut(k + 1, C, 1, 1));
  for (const k of k8) out.push(cut(k, P, 0, -1), cut(k + 1, P, 1, -1));
  for (const k of k8) out.push(cut(k, P, 2, -1));
  for (let j = 0; j < 32; j++) { const k = Math.round(j / 4), a = k * 45 * RAD; out.push([cos(a), 0, sin(a), dist(k)]); }
  return out;
}
const ROUND = brilliant();

// Everything that gives the ring its shape, as plain numbers, so that two rings can be blended
export function spec(r) {
  const s = Math.cbrt(r.carat), rz = CUTS[r.cut].mm[0] / 2 * s, rx = CUTS[r.cut].mm[1] / 2 * s, em = r.cut === 'emerald' ? 1 : 0;
  const ry = min(rx, rz), P = new Float32Array(PLANES * 4), C = new Float32Array(32);
  (em ? steps(rz / rx) : ROUND).forEach((p, i) => {
    let [a, b, c, d] = p;
    if (em) d *= rx; else { a /= rx; b /= ry; c /= rz; const l = hypot(a, b, c); a /= l; b /= l; c /= l; d /= l; } // stretched
    P.set([a, b, c, d], i * 4);
  });
  for (let i = 0; i < 8; i++) {                      // claws: where they touch the girdle, and which way is out
    let x, z, nx, nz;
    if (em) {
      const q = (i >> 1), sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? 1 : -1, c = 0.32 * rx, t = (i + q) % 2 ? 1.02 : -0.02; // two at every corner
      x = sx * (rx - c * t); z = sz * (rz - c * (1 - t)); nx = sx * (t > 0.5 ? 0.55 : 0.84); nz = sz * (t > 0.5 ? 0.84 : 0.55);
    } else { const a = [0, 60, 120, 180, 180, 240, 300, 360][i] * RAD; x = rx * cos(a); z = rz * sin(a); nx = cos(a) / rx; nz = sin(a) / rz; }
    C.set([x, z, ...norm([nx, nz])], i * 4);
  }
  const v = facets(P).flatMap(f => f.points), deep = -min(...v.map(p => p[1]));
  return { f: [sizeRound(r.size) / TAU, r.width, rx, rz, em, deep, P[3], ...COLOUR[r.metal]], P, C };
}
const blend = (a, b, t) => ({ f: a.f.map((x, i) => mix(x, b.f[i], t)), C: a.C.map((x, i) => mix(x, b.C[i], t)), P: a.P.map((x, i) => mix(x, b.P[i], t)) });

// the facets of a convex stone: a large square on every plane, cut by all the others
export function facets(P) {
  const out = [];
  for (let i = 0; i < PLANES; i++) {
    const l = hypot(P[i * 4], P[i * 4 + 1], P[i * 4 + 2]), n = [P[i * 4] / l, P[i * 4 + 1] / l, P[i * 4 + 2] / l], d = P[i * 4 + 3] / l;
    const u = norm(abs(n[1]) > 0.9 ? [0, -n[2], n[1]] : [n[2], 0, -n[0]]), w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    let poly = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => n.map((x, j) => x * d + 40 * (a * u[j] + b * w[j])));
    for (let k = 0; k < PLANES && poly.length; k++) if (k !== i) {
      const o = k * 4, e = poly.map(p => P[o] * p[0] + P[o + 1] * p[1] + P[o + 2] * p[2] - P[o + 3]);
      if (!e.some(x => x > 1e-5)) continue;
      const next = [];
      poly.forEach((p, j) => {
        const q = (j + 1) % poly.length, a = e[j], b = e[q];
        if (a <= 1e-5) next.push(p);
        if ((a <= 1e-5) !== (b <= 1e-5)) { const t = a / (a - b); next.push(p.map((x, m) => mix(x, poly[q][m], t))); }
      });
      poly = next;
    }
    if (poly.length > 2) out.push({ n, points: poly });
  }
  return out;
}

// ---------------------------------------------------------------- what is to be seen at p. Pure, so the same p is the same picture
export function stageAt(p) {
  p = clamp(p, 0, 7);
  const i = min(6, Math.floor(p)), f = p - i, part = (a, b) => clamp((f - a) / (b - a));
  const s = { i, f, strike: i === 0 || i === 6 ? 5 : 0, close: 1, stone: 1, lift: 0, edges: 0, dims: 0, base: 0, words: 1 };
  if (i === 0) { s.stone = 1 - smooth(0.5, 0.85, f); s.edges = smooth(0.45, 0.8, f); s.dims = part(0.4, 1); s.base = 1 - smooth(0, 0.6, f); }
  if (i === 1) { s.close = 1 - smooth(0.4, 0.7, f); s.stone = 0; s.edges = 1 - smooth(0.3, 0.6, f); s.dims = 1 - part(0, 0.45); }
  if (i === 2 || i === 3) { s.close = 0; s.stone = 0; }
  if (i === 4) { const e = part(0, 0.72); s.stone = smooth(0.04, 0.2, f); s.lift = (1 - e) ** 2 * (1 + 2 * e); s.close = smooth(0.68, 0.96, f); }
  if (i === 5) s.strike = part(0.4, 0.97) * 5;
  if (i === 6) s.base = smooth(0, 1, f);
  return s;
}

// ---------------------------------------------------------------- the studio. One function lights gold, wax and stone
// [where, up, half size, colour x strength, only for the stone]. The lights stand still beside the camera, the ring turns
const LIGHTS = [
  [[-0.30, 0.92, 0.22], [1, 0, 0.2], [0.62, 0.36], [4.4, 3.95, 3.45]],      // large soft box above
  [[0.93, 0.22, 0.30], [0, 1, 0], [0.80, 0.15], [3.6, 4.2, 5.2]],           // cool strip, right
  [[-0.94, 0.08, 0.36], [0, 1, 0], [0.70, 0.24], [2.9, 2.25, 1.6]],         // warm panel, left
  [[0.10, 0.60, -0.79], [1, 0, 0], [0.75, 0.30], [2.3, 2.1, 1.95]],         // behind and above, draws the far edge
  [[0.10, -0.74, 0.66], [1, 0, 0], [0.85, 0.26], [0.95, 0.74, 0.56]],       // card in front of the ring, low
  [[-0.62, 0.52, 0.58], [1, 0, 1], [0.95, 0.70], [0.46, 0.36, 0.27]],       // dim walls: the middle tones of the gold
  [[0.70, -0.25, 0.66], [0, 1, 0], [0.80, 0.55], [0.26, 0.22, 0.20]],
  [[0.35, 0.80, 0.50], [1, 0, -0.5], [0.10, 0.10], [22, 21, 20], 1],
  [[-0.55, 0.62, 0.56], [1, 0, 1], [0.09, 0.09], [20, 18, 15], 1],
  [[0.62, 0.70, -0.35], [1, 0, 1], [0.12, 0.08], [14, 16, 20], 1],
  [[-0.62, 0.55, -0.56], [1, 0, -1], [0.12, 0.08], [17, 15, 12], 1],
  [[0.05, 0.55, 0.83], [1, 0, 0], [0.06, 0.06], [16, 16, 16], 1],
];
const g3 = v => `vec3(${v.map(x => x.toFixed(5)).join(',')})`;
const light = ([dir, up, h, col]) => {
  const c = norm(dir), k = up[0] * c[0] + up[1] * c[1] + up[2] * c[2], u = norm(up.map((x, i) => x - k * c[i]));
  return `c += ${g3(col)}*box(o,d,${g3(c)},${g3(u)},vec2(${h[0].toFixed(3)},${h[1].toFixed(3)}),s);`;
};
const STUDIO = /* glsl */`
uniform vec2 uE; uniform float uExp;
float cdf(float x){ return smoothstep(-1.,1.,x); }
float box(vec3 o, vec3 d, vec3 c, vec3 u, vec2 h, float s){       // a soft box, blurred by s
  float k=dot(d,c); if(k<.05) return 0.;
  vec3 p=o+d*((1.-dot(o,c))/k);
  vec2 q=vec2(dot(p,u),dot(p,cross(c,u)));
  vec2 m=vec2(cdf((q.x+h.x)/s)-cdf((q.x-h.x)/s), cdf((q.y+h.y)/s)-cdf((q.y-h.y)/s));
  vec2 e=q/(h+s); return m.x*m.y*smoothstep(.05,.3,k)*(1.-.62*min(1.,dot(e,e)*.62));
}
uniform vec2 uR;
vec3 turnE(vec3 v){ v.xy=vec2(uR.x*v.x+uR.y*v.y,uR.x*v.y-uR.y*v.x); return vec3(uE.x*v.x-uE.y*v.z, v.y, uE.y*v.x+uE.x*v.z); }
vec3 room(vec3 d){                                                  // the dark room itself, wine red behind the ring
  return mix(vec3(.020,.012,.009),vec3(.060,.046,.038),smoothstep(-.6,.9,d.y))+vec3(.080,.034,.030)*smoothstep(.2,-1.,d.z)*(1.-.6*abs(d.y));
}
vec3 studio(vec3 o, vec3 d, float s){
  o=turnE(o)/95.; d=turnE(d); s=max(s,.012); vec3 c=room(d);
  ${LIGHTS.filter(l => !l[4]).map(light).join('\n  ')}
  return c;
}
vec3 studioS(vec3 o, vec3 d, float s){
  vec3 c=studio(o,d,s); o=turnE(o)/95.; d=turnE(d); s=max(s,.012);
  c*=mix(.05,1.55,smoothstep(-.12-s,.12+s,sin(d.x*7.5+.9)*sin(d.z*6.5-.5)+.22));   // black cards between the lamps give the stone its darks
  ${LIGHTS.filter(l => l[4]).map(light).join('\n  ')}
  return c;
}
vec3 film(vec3 c){ c*=uExp; c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);
  c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
  return c+(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.0058))))-.5)/255.; }
float hash(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;

// where the front of each step stands. k: millimetres past the front, the new material is where k > 0
const FRONT = /* glsl */`
uniform vec4 uBand; uniform vec2 uHead; uniform float uStep, uT;    // Ri, width, Ro, girdle height / top, middle radius
float wobble(vec3 p){ return sin(p.x*1.7+p.z*2.)*.5+sin(p.y*2.3+p.z*3.1+1.)*.3+sin(p.x*4.1-p.y*3.3)*.2; }
float front(vec3 p, vec4 s){
  float up=(p.y-uBand.z)/(uHead.x-uBand.z), L=3.14159*uHead.y;
  float q=s.z>0. ? -.34*up : abs(s.x)/3.14159;                      // 0 at the head, 1 at the bottom, below 0 in the claws
  if(uStep<1.5) return (q-mix(1.06,-.40,uT))*L+(uStep>.5?wobble(p)*.45:0.);
  if(uStep<2.5) return mix(-uBand.z-1.2,uHead.x+1.6,uT)-p.y+wobble(p*.8)*.22;
  if(uStep<3.5){ float g=s.z>0. ? 1.+.18*clamp(up,0.,1.) : fract(s.x/6.28318); return (mix(-.04,1.22,uT)-g)*2.*L; }
  return 1e3;
}`;

const GOLD_V = /* glsl */`
attribute vec4 aS; varying vec3 vP,vN; varying vec4 vS;
${FRONT}
void main(){
  vec3 p=position; vS=aS; vN=normal;
  if(uStep>.5&&uStep<1.5){ float k=front(p,aS), r=aS.z>0.?aS.z*.95:.5; float g=1.-clamp(k/(r*2.2),0.,1.); p-=normal*r*(1.-sqrt(max(0.,1.-g*g))); } // wax ends round
  vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;

const GOLD_F = /* glsl */`
varying vec3 vP,vN; varying vec4 vS;
uniform vec3 uCam,uF0,uCream; uniform vec4 uStone; uniform float uPx,uStrike,uDeep; uniform vec4 uMarks; uniform vec2 uWords; uniform vec3 uMap; uniform sampler2D tMarks;
${STUDIO}${FRONT}

vec3 bandNormal(float th, float ph){
  float w=uBand.y*(1.-.24*exp(-th*th/.25))*.5, c=cos(ph), s=sin(ph), o=step(0.,s);
  float e=mix(1.5,1.13,o), b=mix(${INNER},${(THICK - INNER).toFixed(3)},o);
  float nx=sign(c)*pow(abs(c),e)/w, nr=sign(s)*pow(abs(s),e)/b; vec2 n=normalize(vec2(nx,nr));
  return vec3(sin(th)*n.y,cos(th)*n.y,n.x);
}
// what a mirror of gold sees: the studio, or first the band or the stone, which see the studio
vec3 mirror(vec3 P, vec3 N, vec3 R, float s){
  vec3 sky=studio(P,R,s); float hw=uBand.y*.5, a=dot(R.xy,R.xy)+1e-6, b=dot(P.xy,R.xy), r2=dot(P.xy,P.xy);
  if(vS.z==0.&&dot(N.xy,P.xy)<0.){                                  // inside of the band: its own far side
    float q=b*b-a*(r2-uBand.x*uBand.x); if(q>0.){ float t=(-b+sqrt(q))/a, z=P.z+R.z*t, w=smoothstep(hw+.08+s,hw-.12-s,abs(z))*step(.2,t);
      if(w>0.){ vec3 H=P+R*t, n=normalize(vec3(-H.xy/uBand.x,z/hw*.45)); sky=mix(sky,uF0*studio(H,reflect(R,n),s*1.6+.04),w); } } }
  else { float q=b*b-a*(r2-uBand.z*uBand.z); if(q>0.&&b<0.){ float t=(-b-sqrt(q))/a, z=P.z+R.z*t, w=smoothstep(hw+.05+s,hw-.15-s,abs(z))*step(.05,t);
      if(w>0.){ vec3 H=P+R*t, n=normalize(vec3(H.xy/uBand.z,z/hw*.9)); sky=mix(sky,uF0*studio(H,reflect(R,n),s*1.6+.04),w); } } }
  if(uStone.w>0.){ vec3 k=1./uStone.xyz, o=(P-vec3(0,uBand.w-uStone.y*.35,0))*k, d=R*k; float A=dot(d,d),B=dot(o,d),C=dot(o,o)-1.,q=B*B-A*C;
    if(C>.0&&B<0.&&q>0.){ vec3 H=o+d*((-B-sqrt(q))/A), n=normalize(H*k); float f=smoothstep(0.,.25,q/A)*smoothstep(0.,.14,C);
      sky=mix(sky,vec3(.07,.065,.06)+.45*studio(P,reflect(R,n),s+.10),f*uStone.w); } }
  return sky;
}
vec3 metal(vec3 P, vec3 N, vec3 V, float s){
  float v=clamp(dot(N,V),0.,1.); vec3 R=reflect(-V,N), d=min(fwidth(R),vec3(.16));                                // an outline thinner than a pixel must not glitter
  vec3 F=uF0+(1.-uF0)*pow(1.-v,5.)*(1.-.8*min(1.,s*1.6))*(1.-smoothstep(.08,.26,length(d))); float ao=1.;
  if(vS.z==0.){ float x=vS.x*uBand.z/uStone.x; ao=1.-.45*exp(-x*x*1.4)*step(0.,dot(N.xy,P.xy)); }
  else ao=mix(.55,1.,smoothstep(uBand.z-.1,uBand.w,P.y));
  float g=v*v, rim=smoothstep(.4,1.8,g/max(fwidth(g),1e-7));                                                     // where the surface turns away inside one pixel: one calm tone, a chance reflection would leave dots
  vec3 m=mirror(P,N,R,s+length(d)), q=studio(P,N,1.1); float white=.85*smoothstep(.6,.9,uF0.b/uF0.r);              // gold may drink the wine red of the room, platinum would look like copper
  m=mix(m,dot(m,vec3(.2126,.7152,.0722))*vec3(.97,1.,1.05),white); q=mix(q,vec3(dot(q,vec3(.2126,.7152,.0722))),white);
  return mix(.18*uF0*q,F*m,rim)*ao;
}
// the marks: how deep the punch went at this place, 0 none
float struck(float x){
  if(x<uMarks.w){ float i=x<uMarks.x?0.:x<uMarks.y?1.:x<uMarks.z?2.:3.; return smoothstep(.25,.75,uStrike-i); }
  return smoothstep(0.,.25,mix(uWords.x,uWords.y+.3,uStrike-4.)-x);
}
void main(){
  vec3 N=normalize(vN), V=normalize(uCam-vP); float k=front(vP,vS); bool gone=uStep<.5?k>0.:uStep<1.5&&k<0.;
  if(gone){                                                         // the drawing: one clean line along every outline
    if(!gl_FrontFacing) discard;
    float x=dot(N,V); x*=x; float a=1.-smoothstep(uPx*1.15-.5,uPx*1.15+.5,x/max(fwidth(x),1e-7));
    if(a<.02) discard; gl_FragColor=vec4(uCream*a,a)*.95; return;
  }
  vec3 c; float s=.0;
  if(!gl_FrontFacing){ if(uStep>1.5||abs(k)>3.5||uT<.001) discard; vec3 t=vS.z>0.?vec3(0,-1,0):normalize(vec3(cos(vS.x),-sin(vS.x),0.)*sign(vS.x)); N=normalize(t+V*.15); }
  bool wax=uStep<1.5&&uStep>.5||uStep>1.5&&uStep<2.5&&k<0.;
  if(wax){
    vec3 n=N;
    if(vS.z==0.){                                                   // flats left by the knife, long along the band
      vec2 g=vec2(vS.x/6.28318*30.,vS.y/6.28318*11.), id=floor(g), best=vec2(0); float m=9., m2=9.;
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 o=id+vec2(i,j), h=vec2(mod(o.x+30.,30.),mod(o.y+11.,11.));
        vec2 q=o+.5+.8*(vec2(hash(vec3(h,1.)),hash(vec3(h,7.)))-.5), e=(g-q)*vec2(1.,.8); float d=dot(e,e); if(d<m){m2=m;m=d;best=q;}else m2=min(m2,d); }
      vec3 f=bandNormal(best.x*6.28318/30.,best.y*6.28318/11.);
      n=normalize(mix(N,f,.72)+.05*(vec3(hash(vec3(best,2.)),hash(vec3(best,3.)),hash(vec3(best,4.)))-.5));
      float line=noise(vec3(vS.y*26.+vS.x*3.,best*3.)); n=normalize(n+.13*(line-.5)*vec3(0,0,1));   // fine tracks of the blade
    } else n=normalize(N+.16*(vec3(noise(vP*5.),noise(vP*5.+9.),noise(vP*5.+20.))-.5));
    vec3 R=reflect(-V,n); float v=clamp(dot(n,V),0.,1.), F=.05+.45*pow(1.-v,5.);
    vec3 body=vec3(.009,.066,.034), deep=vec3(.010,.125,.052);
    c=body*studio(vP,n,1.1)*1.7+deep*studio(vP,normalize(-n+V*.2+vec3(0,.5,0)),1.2)*.5+F*.8*studio(vP,R,.24)*(.7+.6*noise(vP*14.));
    c+=body*.10*(1.+v);
    if(uStep>1.5) c+=body*vec3(26.,5.,1.)*exp(k/.9)+vec3(.7,.16,.02)*exp(k/.28);
  } else {
    float rough=0.; vec3 n=N, hot=vec3(0.), dull=vec3(1.);
    if(uStep<3.5&&uStep>1.5){                                       // as it came out of the mould, then polished
      float done=uStep>2.5?smoothstep(-.4,1.1,k):0., w=1.-done, px=length(fwidth(vP));
      vec3 g=vec3(noise(vP*9.),noise(vP*9.+31.),noise(vP*9.+77.))-.5, g2=vec3(noise(vP*23.),noise(vP*23.+31.),noise(vP*23.+77.))-.5;
      n=normalize(N+w*(.05*g+.11*g2*smoothstep(.10,.03,px)));
      if(uStep>2.5&&vS.z==0.) n=normalize(n+vec3(0,0,1)*(noise(vec3(vS.y*34.,vS.x*2.,0.))-.5)*.5*w*done*4.);      // strokes of the wheel
      rough=.85*w; dull=mix(vec3(1.),vec3(.98,.95,.92)*(.86+.28*noise(vP*31.))*(.9+.2*noise(vP*2.2)),w);
      if(uStep<2.5){ float h=exp(-k/1.15); rough=mix(rough,.16,h); dull=mix(dull,vec3(1.),h);
        hot=vec3(1.,.20,.025)*1.5*h+vec3(1.,.46,.10)*5.*h*h*h+vec3(1.,.85,.5)*4.*smoothstep(.30,.0,k); }
    }
    n=normalize(n+.006*(vec3(noise(vP*.55),noise(vP*.55+40.),noise(vP*.55+80.))-.5));   // made by hand
    float ink=0.;
    if(uStrike>0.&&vS.z==0.&&dot(N.xy,vP.xy)<0.&&vP.y<0.){
      float x=atan(vP.x,-vP.y)*uBand.x, e=1.6/128.; vec2 uv=vec2(x/uMap.x+.5,.5-vP.z/uMap.y);
      if(abs(uv.x-.5)<.5&&abs(uv.y-.5)<.5){ float dp=struck(x);
        float h=texture2D(tMarks,uv).r, hx=texture2D(tMarks,uv+vec2(e/uMap.x,0)).r-texture2D(tMarks,uv-vec2(e/uMap.x,0)).r, hy=texture2D(tMarks,uv+vec2(0,e/uMap.y)).r-texture2D(tMarks,uv-vec2(0,e/uMap.y)).r;
        n=normalize(n+dp*1.5*(hx*normalize(vec3(-vP.y,vP.x,0))+hy*vec3(0,0,-1))); ink=h*dp; rough=max(rough,ink*.20); }
    }
    c=metal(vP,n,V,gl_FrontFacing?rough:.3)*dull*(1.-.70*ink)+hot;
  }
  gl_FragColor=vec4(film(c),1.);
}`;

const GEM_F = bounces => /* glsl */`
varying vec3 vP; varying vec3 vN; uniform vec4 uPl[${PLANES}]; uniform vec3 uCamS,uF0; uniform float uAlpha; uniform int uSpp,uN; uniform vec2 uCyl;
${STUDIO}
const vec3 IOR=vec3(2.405,2.42,2.452);                              // red, green, blue
float fresnel(float ci, float eta){ float s=eta*eta*(1.-ci*ci); if(s>=1.) return 1.; float ct=sqrt(1.-s), a=(eta*ci-ct)/(eta*ci+ct), b=(ci-eta*ct)/(ci+eta*ct); return .5*(a*a+b*b); }
vec3 outside(vec3 p, vec3 d){                                       // below the stone there is gold
  float g=smoothstep(.02,-.22,d.y); d.y=abs(d.y); vec3 v=normalize(uCamS-p);
  return studioS(p,d,.02+.3*g)*mix(vec3(1.),uF0*.40,g)*(1.-.92*smoothstep(.90,.965,dot(normalize(d),v)));
}
vec3 gem(vec3 o, vec3 n, vec3 r){
  float f=fresnel(dot(-r,n),1./2.42); vec3 c=f*.16*studio(o,reflect(r,n),.015);                         // the lamps are flagged off the table, or it turns to milk
  vec3 d=refract(r,n,1./2.42), p=o; float T=1.-f;
  for(int b=0;b<${bounces};b++){
    float t=1e9; vec3 m=n;
    if(uCyl.x>0.){ vec2 e=d.xz*uCyl, g=p.xz*uCyl; float A=dot(e,d.xz), B=dot(g,d.xz), C=dot(g,p.xz)-1.; t=(-B+sqrt(max(B*B-A*C,0.)))/max(A,1e-6); vec2 h=(p.xz+d.xz*t)*uCyl; m=vec3(h.x,0.,h.y); }
    for(int i=0;i<${PLANES};i++){ if(i>=uN) break; float q=dot(uPl[i].xyz,d); if(q>1e-4){ float h=(uPl[i].w-dot(uPl[i].xyz,p))/q; if(h<t){ t=h; m=uPl[i].xyz; } } }
    p+=d*max(t,0.); m=normalize(m); float ci=dot(d,m), R=fresnel(ci,2.42);
    vec3 k=1.-IOR*IOR*(1.-ci*ci);
    if(k.r>0.){ vec3 x;                                             // blue stays in longer than red: that is the fire
      vec3 a=d*IOR.r+m*(sqrt(k.r)-IOR.r*ci), e=d*IOR.b+m*(sqrt(max(k.b,0.))-IOR.b*ci), g=d*IOR.g+m*(sqrt(max(k.g,0.))-IOR.g*ci);
      x.r=outside(p,a).r*(1.-fresnel(ci,IOR.r)); x.g=k.g>0.?outside(p,g).g*(1.-R):0.; x.b=k.b>0.?outside(p,e).b*(1.-fresnel(ci,IOR.b)):0.;
      c+=T*x; }
    T*=R; if(T<.03) break;
    d=reflect(d,m);
  }
  return c+T*vec3(.05);
}
void main(){
  vec3 n=normalize(vN), dx=dFdx(vP), dy=dFdy(vP), c=vec3(0.);
  for(int i=0;i<uSpp;i++){ vec2 j=uSpp==1?vec2(0.):uSpp==2?vec2(i*2-1)*.25:vec2(i==0?-.125:i==1?.375:i==2?.125:-.375, i==0?-.375:i==1?-.125:i==2?.375:.125);
    vec3 o=vP+dx*j.x+dy*j.y; c+=min(gem(o,n,normalize(o-uCamS)),vec3(6.)); }
  gl_FragColor=vec4(film(c/float(uSpp)),1.)*uAlpha;
}`;
const GEM_V = 'varying vec3 vP,vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';

// lines and words of the drawing, always the same thickness on the screen
const LINE_V = /* glsl */`
attribute vec3 aA,aB; attribute vec4 aM; uniform vec2 uRes; uniform float uPx,uDims,uEdges,uGirdle; varying float vA,vS;
void main(){
  vec3 a=aA,b=aB; float al=aM.z;
  if(aM.w>.5){ a.y+=uGirdle; b.y+=uGirdle; al*=uEdges; } else { float t=clamp((uDims-aM.x)/(aM.y-aM.x),0.,1.); b=mix(a,b,t); al*=step(.001,t); }
  vec4 A=projectionMatrix*viewMatrix*vec4(a,1.), B=projectionMatrix*viewMatrix*vec4(b,1.);
  vec2 d=(B.xy/B.w-A.xy/A.w)*uRes; d=length(d)>1e-4?normalize(d):vec2(1,0);
  vec4 P=mix(A,B,position.x); P.xy+=vec2(-d.y,d.x)*position.y*(uPx+1.)/uRes*P.w; vS=position.y*(uPx+1.); vA=al; gl_Position=P;
}`;
const LINE_F = 'varying float vA,vS; uniform vec3 uCream; uniform float uPx; void main(){ float a=vA*clamp(uPx*.55+.5-abs(vS),0.,1.); if(a<.01) discard; gl_FragColor=vec4(uCream*a,a); }';
const WORD_V = /* glsl */`
attribute vec2 aO; attribute float aT; uniform vec2 uRes; uniform float uPx,uDims; varying vec2 vU; varying float vA;
void main(){ vU=uv; vA=smoothstep(aT,aT+.12,uDims); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); gl_Position.xy+=aO*uPx*2./uRes*gl_Position.w; }`;
const WORD_F = 'uniform sampler2D tWords; uniform vec3 uCream; varying vec2 vU; varying float vA; void main(){ float a=texture2D(tWords,vU).a*vA; if(a<.01) discard; gl_FragColor=vec4(uCream*a,a); }';

// ---------------------------------------------------------------- shapes
const sp = (x, e) => Math.sign(x) * abs(x) ** e;
function bandShape(Ri, W, geo) {
  const T = 400, N = 72, mid = Ri + INNER, n = (T + 1) * (N + 1);
  const pos = geo?.attributes.position.array ?? new Float32Array(n * 3), nor = geo?.attributes.normal.array ?? new Float32Array(n * 3), s = geo?.attributes.aS.array ?? new Float32Array(n * 4);
  for (let i = 0, v = 0; i <= T; i++) {
    const th = (i / T - 0.5) * TAU, at = ((i % T) / T - 0.5) * TAU, st = sin(at), ct = cos(at),       // the last point is the first, to the last bit
      w = W * (1 - 0.24 * Math.exp(-th * th / 0.25)) / 2;
    for (let j = 0; j <= N; j++, v++) {
      const ph = j / N * TAU, c = cos(j % N / N * TAU), q = sin(j % N / N * TAU), out = q >= 0, b = out ? THICK - INNER : INNER, e = out ? 2.3 : 4; // flatter inside, rounder outside
      const x = w * sp(c, 2 / e), r = mid + b * sp(q, 2 / e), nx = sp(c, 2 - 2 / e) / w, nr = sp(q, 2 - 2 / e) / b, l = hypot(nx, nr);
      pos.set([st * r, ct * r, x], v * 3); nor.set([st * nr / l, ct * nr / l, nx / l], v * 3); s.set([th, ph, 0, 0], v * 4);
    }
  }
  if (geo) { for (const a of Object.values(geo.attributes)) a.needsUpdate = true; return geo; }
  const ix = [];
  for (let i = 0; i < T; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  return buffer({ position: [pos, 3], normal: [nor, 3], aS: [s, 4] }, ix);
}
function buffer(attrs, ix) {
  const g = new THREE.BufferGeometry();
  for (const [k, [a, n]] of Object.entries(attrs)) g.setAttribute(k, new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), n));
  if (ix) g.setIndex(ix);
  return g;
}
// tubes: rings of points round a line. rows: [x, y, z, radius, how far the end is rounded 0..1]
function tube(out, rows, side, M = 14) {
  const first = out.pos.length / 3;
  rows.forEach((p, i) => {
    const a = rows[max(0, i - 1)], b = rows[min(rows.length - 1, i + 1)], t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const n = norm([t[1] * side[2] - t[2] * side[1], t[2] * side[0] - t[0] * side[2], t[0] * side[1] - t[1] * side[0]]), e = p[4] || 0, r = p[3] * sqrt(max(0, 1 - e * e));
    for (let j = 0; j <= M; j++) {
      const f = j / M * TAU, c = cos(j % M / M * TAU), s = sin(j % M / M * TAU), d = [0, 1, 2].map(k => c * n[k] + s * side[k]), z = sqrt(1 - e * e);
      out.pos.push(...d.map((x, k) => p[k] + x * r + t[k] * p[3] * e)); out.nor.push(...d.map((x, k) => x * z + t[k] * e)); out.s.push(i, f, p[3], 1);
      if (i && j < M) { const q = first + i * (M + 1) + j, o = q - M - 1; out.ix.push(o, q, o + 1, o + 1, q, q + 1); }
    }
  });
}
const END = [0.25, 0.5, 0.7, 0.86, 0.95, 1];         // the round end of a claw

function outline(s, t) {                             // the edge of the stone seen from above
  const [, , rx, rz, em] = s.f, c = cos(t), q = sin(t), x = rx * c, z = rz * q;
  if (em < 0.001) return [x, z];
  const l = hypot(x, z), a = abs(x / l), b = abs(z / l), k = 26, d = (rx + rz - 0.32 * rx) / Math.SQRT2;
  const r = ((a / rx) ** k + (b / rz) ** k + ((a + b) / Math.SQRT2 / d) ** k) ** (-1 / k);
  return [mix(x, x / l * r, em), mix(z, z / l * r, em)];
}
const crownAt = (s, x, z) => { let y = 99; for (let i = 0; i < PLANES; i++) { const n = s.P[i * 4 + 1]; if (n > 0.1) y = min(y, (s.P[i * 4 + 3] - s.P[i * 4] * x - s.P[i * 4 + 2] * z) / n); } return y; };
const levels = s => { const [Ri, , , , , deep, crown] = s.f, Ro = Ri + THICK, girdle = Ro + 0.1 + deep; return { Ri, Ro, girdle, top: girdle + crown }; };

function headShape(s, close) {
  const out = { pos: [], nor: [], s: [], ix: [] }, [, , rx, rz, em, deep, crown] = s.f, { Ro, girdle } = levels(s), size = (min(rx, rz) / 2.58) ** 0.45;
  for (const [drop, k, add, r] of [[0.34, 0.72, 0.13, 0.17], [0.74, 0.34, 0.18, 0.15], [0.97, 0.06, 0.24, 0.22]]) {   // two thin rails and the collar on the band
    const rows = [];
    for (let i = 0; i <= 96; i++) { const [x, z] = outline(s, i % 96 / 96 * TAU), l = hypot(x, z); rows.push([x * k + x / l * add * size, girdle - deep * drop, z * k + z / l * add * size, r * size]); }
    rows.push(rows[1]); rows.unshift(rows[95]);      // so that the two ends point the same way
    tube(out, rows, [0, 1, 0], 12);
  }
  const R = mix(0.31, 0.27, em) * size;
  for (let i = 0; i < 8; i++) {
    const [x, z, dx0, dz0] = s.C.subarray(i * 4, i * 4 + 4), l = hypot(dx0, dz0) || 1, dx = dx0 / l, dz = dz0 / l;
    const at = (k, off, y, r) => [x * k + dx * off * size, y, z * k + dz * off * size, r * R];
    const over = k => girdle + crownAt(s, x * k, z * k), open = [at(1.0, 0.20, girdle + crown * 0.75, 0.94), at(1.0, 0.24, girdle + crown * 1.35, 0.9)];
    const shut = [at(0.955, 0.10, over(0.955) + 0.10 * size, 0.98), at(0.80, 0, over(0.80) + 0.07 * size, 0.94)];
    const key = [at(0.05, 0.05, Ro - 0.3, 0.66), at(0.28, 0.21, girdle - deep * 0.78, 0.74), at(0.70, 0.24, girdle - deep * 0.39, 0.86), at(0.92, 0.24, girdle - deep * 0.14, 0.95), at(0.995, 0.18, girdle + 0.02, 1),
      ...open.map((o, j) => o.map((v, m) => mix(v, shut[j][m], close)))];
    const line = new THREE.CatmullRomCurve3(key.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal'), rows = [], n = 30;
    for (let j = 0; j <= n; j++) { const t = j / n, v = line.getPoint(t), q = min(5, Math.floor(t * 6)); rows.push([v.x, v.y, v.z, mix(key[q][3], key[q + 1][3], smooth(0, 1, t * 6 - q))]); }
    const last = rows[n], before = rows[n - 1], t = norm([last[0] - before[0], last[1] - before[1], last[2] - before[2]]);
    rows.push(...END.map(e => [last[0] + t[0] * e * 0.001, last[1] + t[1] * e * 0.001, last[2] + t[2] * e * 0.001, last[3], e]));
    tube(out, rows, [-dz, 0, dx]);
  }
  return buffer({ position: [out.pos, 3], normal: [out.nor, 3], aS: [out.s, 4] }, out.ix);
}

function stoneShape(list) {
  const p = [], n = [];
  for (const f of list) for (let i = 2; i < f.points.length; i++) {
    const [a, b, c] = [f.points[0], f.points[i - 1], f.points[i]], u = b.map((x, k) => x - a[k]), v = c.map((x, k) => x - a[k]);
    const out = (u[1] * v[2] - u[2] * v[1]) * f.n[0] + (u[2] * v[0] - u[0] * v[2]) * f.n[1] + (u[0] * v[1] - u[1] * v[0]) * f.n[2] > 0;
    p.push(...a, ...(out ? b : c), ...(out ? c : b)); n.push(...f.n, ...f.n, ...f.n);
  }
  return buffer({ position: [p, 3], normal: [n, 3] });
}

// the lines of the drawing. Every number comes from the data
const mm = x => x.toFixed(1);
function drawing(s, list) {
  const { Ri, Ro, girdle, top } = levels(s), [, W, rx, rz] = s.f, L = [], T = [];
  const seg = (a, b, t0, t1, al = 0.8) => L.push([...a, ...b, t0, t1, al, 0]), dim = (a, b, t) => {
    const m = a.map((x, i) => (x + b[i]) / 2), d = norm(b.map((x, i) => x - a[i])), q = [-d[1], d[0], 0];
    seg(m, a, t, t + 0.22); seg(m, b, t, t + 0.22);
    for (const [p, k] of [[a, 1], [b, -1]]) for (const w of [-1, 1]) seg(p, p.map((x, i) => x + (d[i] * k * 0.62 + q[i] * w * 0.16)), t + 0.2, t + 0.26);
  };
  const dash = (a, b, t0, t1) => { const n = 23; for (let i = 0; i < n; i += 2) { const f = k => a.map((x, j) => mix(x, b[j], k)), u = i / n, long = i % 4 ? 0.5 : 1.5; seg(f(u), f(min(1, u + long / n)), mix(t0, t1, u), mix(t0, t1, u) + 0.05, 0.3); } };
  dash([0, -Ro - 1.6, 0], [0, top + 1.2, 0], 0, 0.35); dash([-Ro - 1.6, 0, 0], [Ro + 1.6, 0, 0], 0, 0.35);
  dim([-Ri, -2.2, 0], [Ri, -2.2, 0], 0.3); T.push([[0, -2.2, 0], 0, 1, `⌀ ${mm(Ri * 2)} mm`, 0.5]);                                  // finger
  const y = top + 1.5; for (const k of [-1, 1]) seg([k * rx, girdle + 0.3, 0], [k * rx, y + 0.5, 0], 0.4, 0.6, 0.4);
  dim([-rx, y, 0], [rx, y, 0], 0.5); T.push([[0, y, 0], 0, 1, abs(rx - rz) < 0.05 ? `${mm(rx * 2)} mm` : `${mm(rz * 2)} × ${mm(rx * 2)} mm`, 0.7]);  // stone
  const d = k => [cos(-0.5) * k, sin(-0.5) * k, 0];                                                                                  // thickness
  seg(d(Ro + 2.6), d(Ro + 0.1), 0.55, 0.75); seg(d(Ri - 1.6), d(Ri - 0.1), 0.55, 0.75);
  for (const [r, k] of [[Ro + 0.1, 1], [Ri - 0.1, -1]]) for (const w of [-1, 1]) seg(d(r), d(r + 0.62 * k).map((v, i) => v + [sin(0.5), cos(0.5), 0][i] * w * 0.16), 0.72, 0.8);
  T.push([d(Ro + 2.8), 1, 0, `${mm(THICK)} mm`, 0.75]);
  const cx = -Ro - 2.2, cy = -Ro + 1.6, pts = [];                                                                                    // the band cut through, beside it
  for (let j = 0; j <= 48; j++) { const ph = j / 48 * TAU, c = cos(ph), q = sin(ph), o = q >= 0, e = o ? 2.3 : 4; pts.push([cx + W / 2 * sp(c, 2 / e), cy + (o ? THICK - INNER : INNER) * sp(q, 2 / e), 0]); }
  for (let j = 0; j < 48; j++) seg(pts[j], pts[j + 1], 0.5 + j / 48 * 0.2, 0.52 + j / 48 * 0.2, 0.95);
  for (let x = -W; x < W; x += 0.34) {                                                                                               // hatching
    const inside = []; for (let k = 0; k <= 40; k++) { const u = x + k / 40 * 2.2, v = -INNER + k / 40 * THICK, o = v > 0, e = o ? 2.3 : 4; if ((abs(u) / (W / 2)) ** e + (abs(v) / (o ? THICK - INNER : INNER)) ** e < 0.97) inside.push([cx + u, cy + v, 0]); }
    if (inside.length > 1) seg(inside[0], inside.at(-1), 0.72, 0.85, 0.5);
  }
  for (const k of [-1, 1]) seg([cx + k * W / 2, cy - 0.1, 0], [cx + k * W / 2, cy - 1.75, 0], 0.6, 0.7, 0.4);
  dim([cx - W / 2, cy - 1.4, 0], [cx + W / 2, cy - 1.4, 0], 0.66); T.push([[cx, cy - 1.4, 0], 0, -1, `${mm(W)} mm`, 0.85]);
  const seen = new Set(), key = p => p.map(x => Math.round(x * 200)).join();
  for (const f of list) f.points.forEach((a, i) => {                                                                                 // edges of the facets
    const b = f.points[(i + 1) % f.points.length], k = [key(a), key(b)].sort().join('|');
    if (key(a) === key(b) || seen.has(k) || abs(f.n[1]) < 0.01 && abs(a[1] - b[1]) > 0.02) return;
    seen.add(k); L.push([...a, ...b, 0, 1, 0.85, 1]);
  });
  const P = [], A = [], B = [], M = [], ix = [];
  L.forEach((l, i) => { for (const [e, w] of [[0, -1], [0, 1], [1, -1], [1, 1]]) { P.push(e, w, 0); A.push(...l.slice(0, 3)); B.push(...l.slice(3, 6)); M.push(...l.slice(6)); } const o = i * 4; ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); });
  return { lines: buffer({ position: [P, 3], aA: [A, 3], aB: [B, 3], aM: [M, 4] }, ix), words: T };
}

// ---------------------------------------------------------------- the ring
const FONTS = [['Vellamere Serif', 'crimson-400.woff2'], ['Vellamere Sans', 'instrument-400.woff2']];
const Z = new THREE.Vector3(0, 0, 1), FOV = 20, HALF = tan(FOV / 2 * RAD);

export class Ring {
  #c; #r; #scene = new THREE.Scene(); #cam = new THREE.PerspectiveCamera(FOV, 1, 1, 400); #u; #m = {}; #low; #dpr; #raf = 0; #last = 0; #slow = 0; #off = [];
  #ring = { ...FIRST }; #now; #from; #to; #t0 = 0; #shown = false; #dirty = { band: 1, head: 1, stone: 1, marks: 1 }; #close = -1; #p = 0; #calm; #seen = true; #dead = false;
  #view = { from: 'hero', to: 'hero', t0: 0, ms: 0, hold: false }; #spin = 0; #turning = false; #dragging = false; #grab = null; #dy = 0; #dx = 0; #place = [0, 0, 1];

  constructor(canvas, { quality = 'auto' } = {}) {
    this.#c = canvas;
    this.#calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.ready = this.#start(quality);
    this.ready.catch(() => {});                      // the page decides what to show instead
  }

  async #start(quality) {
    const gl = this.#c.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL 2 is missing');
    this.#low = quality === 'low' || quality === 'auto' && (matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) < 4);
    this.#dpr = this.#low ? min(devicePixelRatio || 1, 2) : 2;   // on a plain screen 2 is smoothing
    const r = this.#r = new THREE.WebGLRenderer({ canvas: this.#c, context: gl, alpha: true, antialias: true });
    r.setClearColor(0, 0);
    const u = this.#u = Object.fromEntries(Object.entries({
      uE: new THREE.Vector2(1, 0), uR: new THREE.Vector2(1, 0), uExp: 0.95, uBand: new THREE.Vector4(), uHead: new THREE.Vector2(), uStep: 0, uT: 0, uCam: new THREE.Vector3(), uF0: new THREE.Vector3(), uStone: new THREE.Vector4(),
      uCream: new THREE.Vector3(0.953, 0.910, 0.831), uPx: 1, uStrike: 5, uDeep: 1, uMarks: new THREE.Vector4(), uWords: new THREE.Vector2(), uMap: new THREE.Vector3(), tMarks: null,
      uRes: new THREE.Vector2(1, 1), uDims: 0, uEdges: 0, uGirdle: 0, tWords: null,
    }).map(([k, value]) => [k, { value }]));
    this.#m.gemE = { value: new THREE.Vector2(1, 0) };
    const over = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, flat = { ...over, depthTest: false, depthWrite: false, side: THREE.DoubleSide };
    const gold = new THREE.ShaderMaterial({ uniforms: u, vertexShader: GOLD_V, fragmentShader: GOLD_F, side: THREE.DoubleSide, forceSinglePass: true, ...over });
    const gem = new THREE.ShaderMaterial({ uniforms: { ...u, uE: this.#m.gemE, uPl: { value: [...Array(PLANES)].map(() => new THREE.Vector4()) }, uCamS: { value: new THREE.Vector3() }, uAlpha: { value: 1 }, uSpp: { value: 1 }, uN: { value: PLANES }, uCyl: { value: new THREE.Vector2() } },
      vertexShader: GEM_V, fragmentShader: GEM_F(this.#low ? 4 : 7), ...over });
    const mesh = (name, mat, order) => { const m = this.#m[name] = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.frustumCulled = false; m.renderOrder = order; this.#scene.add(m); };
    mesh('band', gold, 0); mesh('head', gold, 0); mesh('stone', gem, 1);
    mesh('lines', new THREE.ShaderMaterial({ uniforms: u, vertexShader: LINE_V, fragmentShader: LINE_F, ...flat }), 2);
    mesh('words', new THREE.ShaderMaterial({ uniforms: u, vertexShader: WORD_V, fragmentShader: WORD_F, ...flat }), 3);
    this.#now = this.#to = spec(this.#ring);
    await Promise.allSettled(FONTS.map(async ([name, file]) => { const f = await new FontFace(name, `url(${new URL('fonts/' + file, import.meta.url)})`).load(); document.fonts.add(f); }));
    if (this.#dead) return;
    this.#prepare(); await r.compileAsync(this.#scene, this.#cam);
    if (this.#dead) return;
    this.#listen(); this.#ask();
  }

  #listen() {
    const on = (t, e, f, o) => { t.addEventListener(e, f, o); this.#off.push(() => t.removeEventListener(e, f, o)); }, c = this.#c;
    const size = new ResizeObserver(() => this.#ask()), see = new IntersectionObserver(e => { this.#seen = e.at(-1).isIntersecting; if (this.#seen) this.#ask(); });
    size.observe(c); see.observe(c); this.#off.push(() => { size.disconnect(); see.disconnect(); });
    on(c, 'webglcontextrestored', () => { this.#dirty = { band: 1, head: 1, stone: 1, marks: 1 }; this.#ask(); });
    on(c, 'pointerdown', e => { if (this.#dragging && this.#free()) { this.#grab = [e.clientX, e.clientY, this.#dx, this.#dy]; c.setPointerCapture(e.pointerId); c.style.cursor = 'grabbing'; this.#ask(); } });
    on(c, 'pointermove', e => { if (!this.#grab) return; const [x, y, dx, dy] = this.#grab; this.#dx = dx - (e.clientX - x) * 0.009; this.#dy = clamp(dy + (e.clientY - y) * 0.006, -0.5, 0.9); this.#ask(); });
    const drop = () => { if (this.#grab) { this.#grab = null; c.style.cursor = 'grab'; this.#ask(); } };
    on(c, 'pointerup', drop); on(c, 'pointercancel', drop);
  }
  #free() { return this.#p <= 0 || this.#p >= 7; }
  #ask() { if (!this.#raf && this.#u && !this.#dead) this.#raf = requestAnimationFrame(t => this.#tick(t)); }

  #tick(t) {
    this.#raf = 0;
    if (!this.#seen || this.#dead) { this.#last = 0; return; }
    const gap = this.#last ? t - this.#last : 16, dt = min(0.05, gap / 1000); let live = false;
    if (this.#from) { const k = clamp((t - this.#t0) / 520); this.#now = k < 1 ? blend(this.#from, this.#to, smooth(0, 1, k)) : this.#to; if (k < 1) live = true; else this.#from = null; Object.assign(this.#dirty, { band: 1, head: 1, stone: 1 }); }
    const v = this.#view; if (v.ms && t - v.t0 < v.ms) live = true;
    if (this.#free()) {
      if (this.#turning && !this.#calm.matches && !this.#grab) { this.#spin = (this.#spin + dt * 0.2) % TAU; live = true; }
      else if (!this.#turning && this.#spin) { const k = this.#spin > PI ? this.#spin - TAU : this.#spin, n = k * Math.exp(-dt * 3); this.#spin = abs(n) < 0.0005 ? 0 : (n + TAU) % TAU; live = true; }
      if (!this.#grab && (this.#dx || this.#dy)) { const k = Math.exp(-dt * 2.2); this.#dx *= k; this.#dy *= k; if (hypot(this.#dx, this.#dy) < 0.0005) this.#dx = this.#dy = 0; live = true; }
    }
    this.#shown = true; this.draw(t);
    if (live) {                                       // too slow for a while: fewer pixels
      if (this.#last && gap > 23 && gap < 200) this.#slow++; else this.#slow = max(0, this.#slow - 0.5);
      if (this.#slow > 20 && this.#dpr > 1) { this.#dpr = max(1, this.#dpr * 0.8); this.#slow = 0; }
      this.#last = t; this.#ask();
    } else this.#last = 0;
  }

  // ---- camera
  #pose(v) {                                         // size: millimetres from top to bottom of the picture
    if (typeof v !== 'string') return v;
    const s = this.#now, { Ri, Ro, girdle, top } = levels(s), [, , rx, rz, , , crown] = s.f, H = top + Ro, mid = (top - Ro) / 2, up = crown * 0.35 + 0.5;       // up: open claws stand higher than the stone
    return {
      hero: { yaw: 0.62, pitch: 0.33, size: H * 1.07, look: [0, mid, 0] }, front: { yaw: 0, pitch: 0.04, size: H * 1.06, look: [0, mid, 0] }, side: { yaw: 1.36, pitch: 0.13, size: H * 1.06, look: [0, mid, 0] },
      top: { yaw: 0.5, pitch: 1.28, size: rz * 4.4, look: [0, girdle, 0] }, stone: { yaw: 0.46, pitch: 0.62, size: rz * 2 + 4.6, look: [0, girdle - 0.35, 0] }, inside: { yaw: 0, pitch: 0.74, size: 9.4, look: [0, -Ri, 0.1], roll: this.#along(Ri), narrow: max(1, (this.#u.uWords.value.y - this.#u.uWords.value.x + 4.6) / 9.4) },
      drawing: { yaw: 0, pitch: 0, size: H + 6.4, narrow: 1.22, look: [-0.4, mid + 0.7, 0] }, wax: { yaw: -0.55, pitch: 0.30, size: (H + up) * 1.08, look: [0, mid + up / 2, 0] }, pour: { yaw: -0.36, pitch: 0.16, size: (H + up) * 1.08, look: [0, mid + up / 2, 0] },
      polish: { yaw: 0.55, pitch: 0.26, size: (H + up) * 1.07, look: [0, mid + up / 2, 0] }, setting: { yaw: 0.44, pitch: 0.46, size: H * 0.56, look: [0, girdle - H * 0.07, 0] },
    }[v] ?? this.#pose('hero');
  }
  #along(Ri) {                                       // how far round the band the punch has come
    const u = this.#u, st = stageAt(this.#p), [w0, w1] = [u.uWords.value.x, u.uWords.value.y]; if (w1 <= w0) return 0;
    const marks = (u.uMarks.value.w - this.marksWidth / 2) / 2, words = mix((w0 + w1) / 2, marks, 0.22);
    return mix(marks, words, st.i === 5 ? smooth(3.6, 4.6, st.strike) : 1) / Ri;
  }
  #between(a, b, t) { a = this.#pose(a); b = this.#pose(b); return { yaw: mix(a.yaw, b.yaw, t), pitch: mix(a.pitch, b.pitch, t), size: a.size ** (1 - t) * b.size ** t, look: a.look.map((x, i) => mix(x, b.look[i], t)), roll: mix(a.roll || 0, b.roll || 0, t), narrow: mix(a.narrow || 1, b.narrow || 1, t) }; }
  #base(t) { const v = this.#view; return v.ms ? this.#between(v.from, v.to, smooth(0, 1, (t - v.t0) / v.ms)) : this.#pose(v.to); }
  #camera(t, st, aspect, place) {
    const own = this.#base(t), road = [own, 'drawing', 'wax', 'pour', 'polish', 'setting', 'inside', own], free = this.#view.hold ? 1 : st.base;
    const v = this.#view.hold ? own : this.#between(road[st.i], road[st.i + 1], st.i === 6 ? smooth(0, 1, st.f) : smooth(0, st.i === 5 ? 0.42 : st.i === 4 ? 0.6 : 0.8, st.f));
    if (st.i === 5 && !this.#view.hold) v.size *= 1 + 0.75 * sin(PI * smooth(0, 0.42, st.f));             // step back on the way into the band
    const spin = (this.#spin > PI ? this.#spin - TAU : this.#spin) + this.#dx, yaw = v.yaw + spin * free, pitch = clamp(v.pitch + this.#dy * free, -0.5, 1.45), dist = v.size / 2 / HALF, c = this.#cam, [x, y, k] = place, z = k * min(1, aspect) / mix(v.narrow || 1, 1, smooth(0.8, 1.3, aspect));
    c.position.set(v.look[0] + dist * sin(yaw) * cos(pitch), v.look[1] + dist * sin(pitch), v.look[2] + dist * cos(yaw) * cos(pitch));
    const roll = v.roll || 0; c.position.applyAxisAngle(Z, roll); c.up.set(-sin(roll), cos(roll), 0); this.#u.uR.value.set(cos(roll), sin(roll));
    c.near = dist * 0.4; c.far = dist * 2; c.aspect = aspect; c.lookAt(new THREE.Vector3(...v.look).applyAxisAngle(Z, roll)); c.updateProjectionMatrix();
    c.projectionMatrix.premultiply(new THREE.Matrix4().set(z, 0, 0, x, 0, z, 0, y, 0, 0, 1, 0, 0, 0, 0, 1)); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld();
    return yaw;
  }

  // ---- brings shapes and numbers up to date for this p
  #prepare() {
    const s = this.#now, d = this.#dirty, m = this.#m, u = this.#u, st = stageAt(this.#p), { Ri, Ro, girdle, top } = levels(s), [, W, rx, rz, , deep, , r, g, b] = s.f;
    if (d.band) { const key = Ri + '|' + W; if (key !== this.bandKey) { this.bandKey = key; const has = m.band.geometry.attributes.position; m.band.geometry = bandShape(Ri, W, has && m.band.geometry); } }
    if (d.head || abs(st.close - this.#close) > 1e-4) { m.head.geometry.dispose(); m.head.geometry = headShape(s, this.#close = st.close); }
    if (d.stone) {
      const list = facets(s.P), dr = drawing(s, list);
      m.stone.geometry.dispose(); m.stone.geometry = stoneShape(list); m.lines.geometry.dispose(); m.lines.geometry = dr.lines; this.#label(dr.words);
      const g = m.stone.material.uniforms, curved = s.f[4] === 0, seen = []; let n = 0;                                   // a plane that is there twice is traced once
      for (let i = 0; i < (curved ? PLANES - 32 : PLANES); i++) {
        const q = s.P.slice(i * 4, i * 4 + 4), l = hypot(q[0], q[1], q[2]), v = [...q].map(x => x / l);
        if (!seen.some(w => w.every((x, j) => abs(x - v[j]) < 1e-5))) { seen.push(v); g.uPl.value[n++].fromArray(v); }
      }
      g.uN.value = n; curved ? g.uCyl.value.set(1 / rx ** 2, 1 / rz ** 2) : g.uCyl.value.set(0, 0);
    }
    if (d.marks || d.band) this.#engrave(Ri, W);
    this.#dirty = {};
    u.uBand.value.set(Ri, W, Ro, girdle); u.uHead.value.set(top, Ri + THICK / 2); u.uF0.value.set(r, g, b); u.uGirdle.value = girdle;
    u.uStep.value = st.i; u.uT.value = st.f; u.uStrike.value = st.strike; u.uDims.value = st.dims; u.uEdges.value = st.edges; u.uStone.value.set(rx, deep * 0.62, rz, st.lift > 0.02 ? 0 : st.stone);
    const ink = st.i === 0 && st.f > 0 || st.i === 1, gold = m.band.material;                                          // only the lines need blending; on solid metal it leaves black specks
    gold.transparent = ink; gold.blending = ink ? THREE.CustomBlending : THREE.NoBlending;
    m.stone.visible = st.stone > 0.002; m.stone.material.uniforms.uAlpha.value = st.stone; m.lines.visible = st.dims > 0 || st.edges > 0; m.words.visible = st.dims > 0;
    m.stone.position.y = girdle + st.lift * 8.5; m.stone.rotation.y = st.lift * 1.3; m.stone.updateMatrixWorld();
    return st;
  }

  draw(t = performance.now()) {
    const c = this.#c, w = c.clientWidth || c.width, h = c.clientHeight || c.height, W = Math.round(w * this.#dpr), H = Math.round(h * this.#dpr);
    if (!W || !H) return;
    if (c.width !== W || c.height !== H) this.#r.setSize(W, H, false);
    this.#shoot(t, W, H, this.#dpr, this.#place);
  }
  #shoot(t, W, H, px, place, fine = this.#low || H / this.#base(t).size * this.#now.f[3] * 2 * place[2] > 420 ? 1 : 2) { // samples in the stone: more when it is small
    const st = this.#prepare(), u = this.#u, yaw = this.#camera(t, st, W / H, place), gem = this.#m.stone, spin = gem.rotation.y;
    u.uE.value.set(cos(yaw), sin(yaw)); this.#m.gemE.value.set(cos(yaw - spin), sin(yaw - spin));
    u.uCam.value.copy(this.#cam.position); gem.material.uniforms.uCamS.value.copy(gem.worldToLocal(this.#cam.position.clone()));
    u.uRes.value.set(W, H); u.uPx.value = px; gem.material.uniforms.uSpp.value = fine;
    this.#r.render(this.#scene, this.#cam);
  }

  // ---- words of the drawing
  #label(list) {
    const c = this.#m.paper ??= document.createElement('canvas'), x = c.getContext('2d'), row = 56, P = [], O = [], U = [], T = [], ix = [];
    c.width = 400; c.height = row * 4; x.font = '30px "Vellamere Sans", sans-serif'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
    list.forEach(([at, ax, ay, text, t], i) => {     // ax: 0 centred, 1 to the right; ay: 1 above, -1 below
      x.fillText(text, 4, row * (i + 0.5)); const w = min(392, x.measureText(text).width + 8), pw = w / 2, left = ax ? 0 : -pw / 2, mid = ay * 15;
      for (const [e, f] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { P.push(...at); O.push(left + e * pw, mid + (f - 0.5) * row / 2); U.push(e * w / 400, 1 - (i + 1 - f) / 4); T.push(t); }
      const o = i * 4; ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
    });
    const m = this.#m.words; m.geometry.dispose(); m.geometry = buffer({ position: [P, 3], aO: [O, 2], uv: [U, 2], aT: [T, 1] }, ix);
    this.#u.tWords.value?.dispose(); this.#u.tWords.value = new THREE.CanvasTexture(c);
  }

  // ---- the marks, as a map of depth: 1 is struck deep, 0 untouched
  #engrave(Ri, W) {
    const words = (this.#ring.words || '').trim(), fine = String(METALS[this.#ring.metal].fineness), key = [words, fine, Ri.toFixed(2), W.toFixed(2)].join('|'); if (key === this.marksKey) return; this.marksKey = key;
    const D = 128, hm = min(1.5, W * 0.56), LX = 34, LZ = 2, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = LX * D; c.height = LZ * D;
    const serif = '"Vellamere Serif", Georgia, serif', sans = '"Vellamere Sans", sans-serif', cut = hm * 0.2, gap = hm * 0.42;
    x.scale(D, D); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = `100px ${serif}`;
    const wordsW = words ? x.measureText(words).width / 100 * hm * 1.12 : 0, sizes = [hm * 1.5, hm * 1.45, hm * 0.95, hm * 0.88], marksW = sizes.reduce((a, b) => a + b) + gap * 3, all = marksW + (words ? gap * 2.4 + wordsW : 0);
    let at = -all / 2; const ends = [];
    const shape = p => { x.beginPath(); p.forEach(([a, b]) => x.lineTo(a, b)); x.closePath(); x.fillStyle = '#fff'; x.fill(); x.fillStyle = '#2a2a2a'; x.strokeStyle = '#2a2a2a'; };
    const type = (s, f, size, y) => { x.save(); x.font = `100px ${f}`; x.scale(size / 100, size / 100); x.fillText(s, 0, y * 100); x.restore(); };
    sizes.forEach((w, i) => {
      const a = w / 2, b = hm / 2; x.save(); x.translate(at + a + LX / 2, LZ / 2);
      if (i === 0) { shape([[-a, 0], [0, -b * 1.08], [a, 0], [0, b * 1.08]]); type(MAKER, serif, hm * 0.60, 0.31); }
      if (i === 1) { fine === '950' ? shape([[-a, b], [-a, -b * 0.35], [0, -b * 1.05], [a, -b * 0.35], [a, b]]) : shape([[-a + cut, -b], [a - cut, -b], [a, -b + cut], [a, b - cut], [a - cut, b], [-a + cut, b], [-a, b - cut], [-a, -b + cut]]); type(fine, sans, hm * (fine === '950' ? 0.62 : 0.72), fine === '950' ? 0.52 : 0.35); }
      if (i === 2) {                                  // the anchor of the Birmingham office
        shape([[-a + cut, -b], [a - cut, -b], [a, -b + cut], [a, b - cut], [a - cut, b], [-a + cut, b], [-a, b - cut], [-a, -b + cut]]);
        x.lineWidth = hm * 0.085; x.lineCap = 'round'; x.beginPath(); x.arc(0, -hm * 0.31, hm * 0.075, 0, TAU); x.moveTo(0, -hm * 0.22); x.lineTo(0, hm * 0.36); x.moveTo(-hm * 0.16, -hm * 0.11); x.lineTo(hm * 0.16, -hm * 0.11); x.stroke();
        x.beginPath(); x.arc(0, hm * 0.06, hm * 0.29, 0.12 * PI, 0.88 * PI); x.stroke();
      }
      if (i === 3) { x.beginPath(); x.moveTo(-a, -b); x.lineTo(a, -b); x.lineTo(a, b * 0.35); x.quadraticCurveTo(a, b * 0.8, 0, b * 1.08); x.quadraticCurveTo(-a, b * 0.8, -a, b * 0.35); x.closePath(); x.fillStyle = '#fff'; x.fill(); x.fillStyle = '#2a2a2a'; type(DATE_LETTER, serif, hm * 0.98, 0.27); }
      x.restore(); at += w; ends.push(at + gap / 2); at += gap;
    });
    const from = at + gap * 1.4;
    if (words) { x.save(); x.translate(LX / 2 + from, LZ / 2); x.scale(hm * 1.12 / 100, hm * 1.12 / 100); x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = `100px ${serif}`; x.fillText(words, 0, 24); x.restore(); }
    const img = x.getImageData(0, 0, c.width, c.height).data, n = c.width * c.height; let a = new Float32Array(n), b = new Float32Array(n);
    for (let i = 0; i < n; i++) a[i] = img[i * 4] * img[i * 4 + 3] / 255;
    for (const step of [1, c.width, 1, c.width]) { for (let i = step * 2; i < n - step * 2; i++) b[i] = (a[i - step * 2] + a[i - step] + a[i] + a[i + step] + a[i + step * 2]) / 5; [a, b] = [b, a]; } // sloping walls
    const u = this.#u, data = new Uint8Array(n); for (let y = 0; y < c.height; y++) for (let i = 0; i < c.width; i++) data[(c.height - 1 - y) * c.width + i] = a[y * c.width + i];
    u.tMarks.value?.dispose(); const t = u.tMarks.value = new THREE.DataTexture(data, c.width, c.height, THREE.RedFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
    u.uMarks.value.set(...ends); u.uWords.value.set(from, from + wordsW); u.uMap.value.set(LX, LZ, 0); this.marksWidth = all;
  }

  // ---------------------------------------------------------------- for the pages
  set(part) {
    const next = { ...this.#ring, ...part };
    if (!METALS[next.metal] || !CUTS[next.cut] || !(next.carat > 0) || !(next.width > 0) || !(sizeRound(String(next.size)) > 0)) throw new RangeError('This ring cannot be made: ' + JSON.stringify(part));
    const old = this.#ring; this.#ring = next; this.#dirty.marks = 1;
    if (['metal', 'cut', 'carat', 'width', 'size'].some(k => next[k] !== old[k])) {
      this.#to = spec(next);
      if (!this.#shown || this.#calm.matches) { this.#now = this.#to; this.#from = null; Object.assign(this.#dirty, { band: 1, head: 1, stone: 1 }); }
      else { this.#from = this.#now; this.#t0 = performance.now(); }
    }
    this.#ask(); return this;
  }
  making(p) { p = clamp(+p || 0, 0, 7); if (this.#calm?.matches) p = Math.round(p); if (p !== this.#p) { this.#p = p; this.#grab = null; this.#ask(); } return this; }
  view(v, ms = 700, hold = false) {                   // hold: keep this view at any p (only for checking)
    if (v?.pos) { const d = v.pos.map((x, i) => x - v.look[i]), l = hypot(...d); v = { yaw: Math.atan2(d[0], d[2]), pitch: Math.asin(d[1] / l), size: l * 2 * HALF, look: v.look }; }
    const t = performance.now(), from = this.#now ? this.#base(t) : 'hero', jump = !this.#shown || !ms || this.#calm.matches;
    this.#view = { from, to: v, t0: t, ms: jump ? 0 : ms, hold }; this.#ask(); return this;
  }
  turn(on) { this.#turning = !!on; this.#ask(); return this; }
  drag(on) { this.#dragging = !!on; this.#c.style.cursor = on ? 'grab' : ''; this.#c.style.touchAction = on ? 'pan-y' : ''; return this; }
  place(x, y, scale) { this.#place = [x, y, scale]; this.#ask(); return this; }
  async still(width, height) {                        // the ring as it stands now, in the middle of its own picture
    await this.ready;
    const r = this.#r, rt = new THREE.WebGLRenderTarget(width, height, { samples: 4 }), data = new Uint8Array(width * height * 4), out = document.createElement('canvas'); out.width = width; out.height = height;
    r.setRenderTarget(rt); r.clear(); this.#shoot(performance.now(), width, height, 1, [0, 0, 0.96], 4); r.setRenderTarget(null);
    r.readRenderTargetPixels(rt, 0, 0, width, height, data); rt.dispose(); this.#ask();
    const img = new ImageData(width, height);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const a = ((height - 1 - y) * width + x) * 4, b = (y * width + x) * 4, k = data[a + 3]; for (let j = 0; j < 3; j++) img.data[b + j] = k ? data[a + j] * 255 / k : 0; img.data[b + 3] = k; }
    out.getContext('2d').putImageData(img, 0, 0);
    return new Promise((ok, no) => out.toBlob(b => (b ? ok(b) : no(new Error('No picture')))));
  }
  dispose() {
    this.#dead = true; cancelAnimationFrame(this.#raf); this.#off.forEach(f => f());
    this.#scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); this.#u?.tMarks.value?.dispose(); this.#u?.tWords.value?.dispose(); this.#r?.dispose();
  }
}
