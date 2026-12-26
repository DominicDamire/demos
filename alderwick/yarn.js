// Thread as geometry. A Yarns object holds many strands; each strand is a row of points in a float texture,
// the vertex shader twists the plies round it and lays loose fibres on it. World units: one yarn spacing (about a third of a millimetre).
import * as THREE from 'three';
import { ROOM } from './room.js';

export const { sin, cos, tan, abs, min, max, sqrt, hypot, floor, round, exp, PI, sign, atan2 } = Math;
export const TAU = PI * 2, RAD = PI / 180;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a * (1 - t) + b * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const hash = (a, b = 0) => { const s = sin(a * 127.1 + b * 311.7) * 43758.5453; return s - floor(s); };
export const wave = (x, seed) => (sin(x * 1.0 + seed * 9.1) + sin(x * 2.17 + seed * 5.3) * 0.6 + sin(x * 0.43 + seed * 3.7)) / 2.6; // slow, smooth, never repeats soon
export const linear = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

// A smooth line through a few points, as m points
export function spline(P, m) {
  const out = new Array(m), n = P.length - 1;
  for (let k = 0; k < m; k++) {
    const u = k / (m - 1) * n, i = min(n - 1, floor(u)), t = u - i, a = P[max(0, i - 1)], b = P[i], c = P[i + 1], d = P[min(n, i + 2)];
    out[k] = [0, 1, 2].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t));
  }
  return out;
}

// ---------------------------------------------------------------- shared by every surface
// phones and small windows get fewer fibres and fewer shadow samples
export const LITE = matchMedia('(max-width: 599px), (pointer: coarse)').matches;
export const LIGHT = {                                // one lamp, low and to the side; one weak cool lamp behind
  uL: { value: new THREE.Vector3(-0.72, 0.42, 0.5).normalize() }, uLc: { value: new THREE.Vector3(3.5, 3.3, 3.0) },
  uL2: { value: new THREE.Vector3(0.75, 0.55, 0.35).normalize() }, uLc2: { value: new THREE.Vector3(0.42, 0.5, 0.6) },
  uSky: { value: new THREE.Vector3(0.44, 0.47, 0.5) }, uGround: { value: new THREE.Vector3(0.07, 0.07, 0.075) },
  uSh: { value: null }, uShM: { value: new THREE.Matrix4() }, uShR: { value: 0.004 }, uShZ: { value: 60 }, uPx: { value: 0.01 }, ...ROOM,
};
export const LIT = /* glsl */`
vec3 mean_(sampler2D t){ return max(textureLod(t,vec2(.5),12.).rgb,vec3(1e-4)); } // the smallest picture of a photograph is its mean colour: see SCAN in room.js
uniform vec3 uL,uLc,uL2,uLc2,uSky,uGround; uniform sampler2D uSh,uRoom; uniform mat4 uShM; uniform mat3 uTurn; uniform float uShR,uShZ,uRest,uLit; uniform vec2 uHold;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float sharp_(vec3 c,float bias){                      // one of the many lights of the finished picture: from one point only. The softness comes from their number
  vec2 x=.8/vec2(textureSize(uSh,0)); float a=ign(gl_FragCoord.xy+uRest*5.3)*6.2832, s=0.; for(int i=0;i<4;i++){ float t=a+float(i)*1.5708; s+=step(c.z-bias,texture2D(uSh,c.xy+x*vec2(cos(t),sin(t))).r); } return s*.25; }
float shadow(vec3 p,vec3 n){                          // soft with distance: sharp where a yarn touches, wide where it stands off
  vec3 c=(uShM*vec4(p+n*.07,1.)).xyz*.5+.5; if(any(lessThan(c,vec3(0)))||any(greaterThan(c,vec3(1)))) return 1.; if(uRest>.5) return sharp_(c,.0006);
  float a=ign(gl_FragCoord.xy)*6.2832, b=0., k=0.;
  for(int i=0;i<${LITE ? 3 : 5};i++){ float r=sqrt((float(i)+.5)/${LITE ? 3 : 5}.)*uShR*2.6, t=a+float(i)*2.39996; float d=texture2D(uSh,c.xy+r*vec2(cos(t),sin(t))).r; if(d<c.z-.0006){ b+=d; k+=1.; } }
  if(k<.5) return 1.; float pen=clamp((c.z-b/k)*uShZ*.34,.28,2.6)*uShR, s=0.;
  for(int i=0;i<${LITE ? 5 : 9};i++){ float r=sqrt((float(i)+.5)/${LITE ? 5 : 9}.)*pen, t=a+float(i)*2.39996; s+=step(c.z-.0006,texture2D(uSh,c.xy+r*vec2(cos(t),sin(t))).r); }
  return s/${LITE ? 5 : 9}.;
}
vec3 studio(vec3 r,float rough){                      // what polished steel sees: the room on the photograph. Until that is here, a dark room, one long window, one strip
  if(uLit>.5){ vec3 d=uTurn*r; d=textureLod(uRoom,vec2(fract(-atan(d.y,d.x)/6.28318),acos(clamp(d.z,-1.,1.))/3.14159),max(0.,log2(rough*49.))).rgb; return mix(d,vec3(dot(d,vec3(.3,.6,.1)))*vec3(.97,1.,1.04),.7); } // the wood of that room is left out: steel under a window is white and grey

  float e=.04+rough*.6; vec3 c=mix(vec3(.05,.055,.06),vec3(.34,.37,.4),smoothstep(-.4,1.,r.z));
  c+=vec3(3.6,3.5,3.3)*smoothstep(.5-e,.5+e,r.z)*smoothstep(-.12-e,-.12+e,-r.x-.1)*smoothstep(.95+e,.95-e,r.z);
  c+=vec3(1.4,1.6,1.8)*smoothstep(.62-e,.62+e,r.x)*smoothstep(.9+e,.9-e,r.x); c+=vec3(.9,.95,1.)*smoothstep(.1+e,.02,abs(r.y-.55))*step(0.,r.z);
  return c;
}
`;

// uKeep: how much is left, and the soft line (y from, y to) under which the drawn cloth takes over. Of every pixel one of the two is shown, never both. uUnder: what lies between two bites is under the cloth
const KEEP = 'uniform vec3 uKeep; uniform vec2 uUnder; void kept(){ if(ign(gl_FragCoord.xy)>=uKeep.x*smoothstep(uKeep.y,uKeep.z,vP.y)||vP.y>uUnder.x&&vP.y<uUnder.y) discard; }';
const MAP = /* glsl */`
uniform highp sampler2D uY; uniform float uN;
vec4 F(int k,int r){ return texelFetch(uY,ivec2(clamp(k,0,int(uN)-1),r),0); }
`;
// kind: 0 wool, 1 silk, 2 cotton, 3 horsehair
const PLY_V = /* glsl */`
attribute vec2 aId; uniform float uPlies; ${MAP}
varying vec3 vN,vP,vT,vC; varying vec4 vS; varying vec2 vK;
void main(){
  int k=int(position.x), r=int(aId.x)*3; vec4 A=F(k,r),B=F(k,r+1),A0=F(k-1,r),A1=F(k+1,r),L=F(0,r+2),R=F(1,r+2);
  float ds=max(1e-4,F(k+1,r+1).w-F(k-1,r+1).w);
  vec3 T=A1.xyz-A0.xyz; T=length(T)>1e-5?normalize(T):vec3(0,1,0); vec3 rf=R.xyz, N=rf-T*dot(rf,T); N=length(N)>1e-3?normalize(N):normalize(cross(T,vec3(.3,.5,.8))); vec3 Bn=cross(T,N);
  float ph=A.w+aId.y*6.28318/uPlies, rad=B.x, ro=uPlies>1.5?rad*(uPlies>2.5?.52:.47):0., rp=uPlies>1.5?rad*(uPlies>2.5?.5:.56):rad;
  vec3 O=cos(ph)*N+sin(ph)*Bn, W=-sin(ph)*N+cos(ph)*Bn; float dph=(A1.w-A0.w)/ds;
  vec3 Tp=normalize(T+W*ro*dph), S=normalize(cross(Tp,O)); O=cross(S,Tp);
  float a=position.y; vec3 n=cos(a)*O+sin(a)*S, d=ro*(cos(ph)*N+sin(ph)*Bn)+rp*n; float q=dot(d,rf); d+=rf*q*(R.w-1.); n=normalize(n+rf*dot(n,rf)*(1./R.w-1.));
  if(rad<1e-4) d=vec3(0.);
  vP=(modelMatrix*vec4(A.xyz+d,1.)).xyz; vN=n; vT=Tp; vC=L.rgb; vS=vec4(B.w,a,uPlies>1.5?dot(n,cos(ph)*N+sin(ph)*Bn):1.,rp); vK=vec2(L.w,B.z);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); vH=B.y+d.z;
}`.replace('varying vec2 vK;', 'varying vec2 vK; varying float vH;');
const PLY_F = /* glsl */`
${LIT}
varying vec3 vN,vP,vT,vC; varying vec4 vS; varying vec2 vK; varying float vH; uniform float uSing, uDye, uFine; uniform vec3 uEcru;
${KEEP}
void main(){ kept();
  vec3 N=normalize(vN),T=normalize(vT),V=normalize(cameraPosition-vP); T=normalize(T-N*dot(T,N)); vec3 B=cross(N,T); float kind=vK.x;
  // the fibres of one ply wind round it the other way than the plies wind round each other
  float r=max(vS.w,.02), q=vS.y*r+vS.x*uSing, s=vS.x, f=uFine*(kind>.5&&kind<1.5?1.5:1.);
  float e=.02, n0=vn(vec2(q*f,s*.55))+.5*vn(vec2(q*f*2.3+7.,s*.9)), n1=vn(vec2((q+e)*f,s*.55))+.5*vn(vec2((q+e)*f*2.3+7.,s*.9));
  float fade=clamp(1.5-fwidth(q)*f*1.2,0.,1.), amp=(kind<.5?.055:kind<1.5?.022:.045)*fade; float g=(n1-n0)/e/f*4.;
  vec3 Tf=normalize(T+B*uSing*.9); N=normalize(N-B*g*amp*3.2);
  vec3 alb=vC; if(kind<.5) alb=mix(uEcru*(.86+.28*vn(vec2(q*3.,s*.3))),alb,smoothstep(uDye-9.,uDye+9.,vP.x+vn(vec2(q*2.6,s*.12))*9.-4.5)); // the dye has climbed along the fibres so far: raw wool on the left, dyed on the right
  alb*=mix(1.,.62+.5*n0,fade*(kind<1.5&&kind>.5?.35:.8));
  float ch=0.; if(vK.y>.01){                            // chalk is dust: it rubs off on the crowns of the yarns, in grains, and leaves the hollows dark
    float top=smoothstep(.15,.8,normalize(vN).z)*smoothstep(-.05,.5,vH), off=vC.b*917., gr=vn(vec2(s*2.1+off,q*4.))*.3+vn(vec2(s*17.+off,q*19.))*.35+vn(vec2(s*43.+off,q*47.))*.35, need=1.-vK.y*top*.6;
    ch=clamp(smoothstep(need-.08,need+.16,gr*.9+n0*.1)*.5+vK.y*top*.2,0.,1.); alb=mix(alb,vec3(.5,.52,.53),ch); }
  float ao=mix(.22,1.,smoothstep(-.8,.5,vH))*mix(.45,1.,smoothstep(-.75,.35,vS.z)), away=dot(normalize(vN),uL), nl=dot(N,uL), sh=away<-.1&&nl<-.1?1.:shadow(vP,normalize(vN)); // the side turned from the lamp needs no shadow
  float  nv=max(dot(N,V),0.), w=kind<.5?.28:.14, d=max(0.,(nl+w)/(1.+w)), d2=max(0.,dot(N,uL2)*.8+.2); d*=d<1.?mix(1.,d,.25):1.;
  vec3 col=alb*(uLc*d*mix(1.,sh,smoothstep(-.1,.25,away))+uLc2*d2*ao+mix(uGround,uSky,N.z*.5+.5)*ao*1.15);
  vec3 H=normalize(uL+V),H2=normalize(uL2+V); float th=dot(Tf,H), th2=dot(Tf,H2), an=sqrt(max(0.,1.-th*th)), an2=sqrt(max(0.,1.-th2*th2)), lit=sh*smoothstep(-.1,.35,nl);
  if(kind<.5||kind>1.5&&kind<2.5){ float z=pow(1.-nv,3.5); col+=(alb*1.4+.035)*z*(uSky*ao+uLc*.22*lit)*(1.-ch); col+=(alb*.5+.018)*pow(an,26.)*uLc*lit*.55*(1.-ch); }
  else { float hd=kind<1.5?1.:.45; col+=(alb*.9+.05)*pow(an,130.)*uLc*lit*1.15*hd*(.6+.7*n0*.7)+(alb*1.6+.02)*pow(an,22.)*uLc*lit*.5*hd+(alb+.06)*pow(an2,60.)*uLc2*1.6*ao*hd; }
  gl_FragColor=vec4(col,1.);
}`;
const FIB_V = /* glsl */`
attribute vec4 aF; attribute vec4 aG; uniform float uPlies,uFr,uPx,uSing,uCut; ${MAP}
varying vec3 vN,vP,vT,vC; varying vec3 vS; varying vec2 vK;
vec3 C,O,S,T; vec4 B_; float rp;
vec3 at(float t){                                     // a point of the fibre
  int r=int(aF.x)*3; float raw=aF.z+t*aF.w, u=clamp(raw,0.,1.); float past=(raw-u)*uCut; u*=uN-1.001; int k=int(u); float f=u-float(k);
  vec4 A=F(k,r),A1=F(k+1,r); B_=mix(F(k,r+1),F(k+1,r+1),f); vec4 R=F(1,r+2); T=A1.xyz-A.xyz; T=length(T)>1e-5?normalize(T):vec3(0,1,0); vec3 rf=R.xyz,N=rf-T*dot(rf,T); N=length(N)>1e-3?normalize(N):vec3(1,0,0); vec3 Bn=cross(T,N);
  float ph=mix(A.w,A1.w,f)+aF.y*6.28318/uPlies, rad=B_.x, ro=uPlies>1.5?rad*(uPlies>2.5?.52:.47):0.; rp=uPlies>1.5?rad*(uPlies>2.5?.5:.56):rad;
  O=cos(ph)*N+sin(ph)*Bn; S=cross(T,O); C=mix(A.xyz,A1.xyz,f)+ro*O; if(past!=0.) C+=T*past*F(int(uN)-1,r+1).w;      // past a cut end it goes straight on
  float th=aG.x-uSing*B_.w/max(rp,.05), loop=aG.w>.5?sin(t*3.14159):smoothstep(.35,1.,t), lift=aG.y+aG.z*loop;
  vec3 n=cos(th)*O+sin(th)*S, d=ro*0.*O+n*rp*lift; float q=dot(d,rf); d+=rf*q*(R.w-1.); O=n;
  float w=aG.z*rp*loop; d+=w*.7*vec3(sin(t*9.+aG.x*7.),sin(t*7.+aG.x*13.),sin(t*8.+aG.x*3.)*.6);
  return C+d;
}
void main(){
  vec3 p=at(position.x), q=at(position.x+.02), t=q-p; p+=modelMatrix[3].xyz; t=length(t)>1e-6?normalize(t):T; vec4 L=F(0,int(aF.x)*3+2);
  vec3 v=normalize(cameraPosition-p), sd=normalize(cross(t,v)); float px=uPx*distance(cameraPosition,p), r=uFr*(L.w>.5&&L.w<1.5?.6:1.)*(1.-.5*position.x*position.x), w=max(r,px*.6);
  if(B_.x<1e-3||r<px*.16) w=0.; p+=sd*position.y*w; vP=p; vN=normalize(mix(O,v,.25)); vT=t; vC=L.rgb*(.8+.55*fract(aG.x*7.77)); vS=vec3(position.y,r/w,B_.y); vK=vec2(L.w,B_.z);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const FIB_F = /* glsl */`
${LIT}
varying vec3 vN,vP,vT,vC; varying vec3 vS; varying vec2 vK; uniform float uDye; uniform vec3 uEcru;
${KEEP}
void main(){ kept();
  vec3 V=normalize(cameraPosition-vP),T=normalize(vT),B=normalize(cross(T,V)),N=normalize(vN+B*vS.x*.9); float a=vS.y*(1.-.35*vS.x*vS.x);
  vec3 alb=vC; if(vK.x<.5) alb=mix(uEcru*(.85+.3*fract(vC.r*99.)),alb,smoothstep(uDye-9.,uDye+9.,vP.x+fract(vC.r*77.)*9.-4.5));
  alb=mix(alb,vec3(.5,.52,.53),clamp(vK.y*.35,0.,.35));
  float sh=shadow(vP,vN), nl=dot(N,uL), d=max(0.,nl*.65+.35); vec3 H=normalize(uL+V); float th=dot(T,H),an=sqrt(max(0.,1.-th*th));
  vec3 col=alb*(uLc*d*mix(.25,1.,sh)+uLc2*max(0.,dot(N,uL2)*.6+.4)+mix(uGround,uSky,N.z*.5+.5)*mix(.4,1.,smoothstep(-.7,.4,vS.z)));
  float back=pow(max(0.,dot(-V,uL)*.5+.5),3.); col+=(alb*1.2+.02)*uLc*sh*(pow(an,40.)*.45+back*.35);
  if(a<ign(gl_FragCoord.xy+3.)*.0+.02) discard; gl_FragColor=vec4(col,a);
}`;
const DEPTH_F = 'void main(){ gl_FragColor=vec4(1.); }';

export class Yarns {
  // n strands of m points. plies: 1 to 3. fuzz: loose fibres for the whole object. fr: radius of one fibre. sing: how steeply the fibres wind round a ply, always against the fold (Z in S, as worsted is spun)
  constructor(n, m, { plies = 2, sides = 6, fuzz = 0, stray = 0.35, loft = 1.1, fr = 0.028, long = 5, sing = 0.2, fine = 9, seed = 1, segs = 18, shadowFuzz = false, step = 1 } = {}) {
    if (LITE) { fuzz = floor(fuzz * 0.4); segs = min(segs, 18); } this.n = n; this.m = m; this.data = new Float32Array(m * n * 3 * 4); this.long = long;
    this.tex = new THREE.DataTexture(this.data, m, n * 3, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    this.own = { uY: { value: this.tex }, uN: { value: m }, uPlies: { value: plies }, uFr: { value: fr }, uSing: { value: -sing }, uFine: { value: fine }, uDye: { value: -1e6 }, uCut: { value: 0 }, uKeep: { value: new THREE.Vector3(1, -1e6, -1e6 + 1) }, uUnder: { value: new THREE.Vector2(1e6, 1e6) }, uEcru: { value: new THREE.Vector3(0.72, 0.62, 0.46) } };
    const uniforms = { ...LIGHT, ...this.own }, mk = (v, f, o = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: v, fragmentShader: f, ...o });
    // tubes: every ply of every strand is one instance
    const g = new THREE.InstancedBufferGeometry(), pos = [], idx = [], M = floor((m - 1) / step) + 1;
    for (let k = 0; k < M; k++) for (let a = 0; a <= sides; a++) pos.push(min(m - 1, k * step), a / sides * TAU, 0);
    for (let k = 0; k < M - 1; k++) for (let a = 0; a < sides; a++) { const i = k * (sides + 1) + a, j = i + sides + 1; idx.push(i, i + 1, j, i + 1, j + 1, j); }
    // a second, coarser skin over the same points, for the shadow only: the shadow map cannot tell them apart
    const whole = idx.length, w = sides < 8 ? 1 : sides % 2 ? (sides % 3 ? 1 : 3) : 2; for (let k = 0; k < M - 1; k += 2) for (let a = 0; a < sides; a += w) { const i = k * (sides + 1) + a, j = min(M - 1, k + 2) * (sides + 1) + a; idx.push(i, i + w, j, i + w, j + w, j); }
    g.setDrawRange(0, whole); g.userData.shade = [[whole, idx.length - whole], [0, whole]];
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const id = new Float32Array(n * plies * 2); for (let i = 0; i < n; i++) for (let p = 0; p < plies; p++) id.set([i, p], (i * plies + p) * 2);
    g.setAttribute('aId', new THREE.InstancedBufferAttribute(id, 2)); g.instanceCount = n * plies;
    this.tube = new THREE.Mesh(g, mk(PLY_V, PLY_F, { side: THREE.DoubleSide })); this.tube.userData.depth = mk(PLY_V, DEPTH_F, { side: THREE.DoubleSide });
    this.group = new THREE.Group(); this.group.add(this.tube); this.tube.frustumCulled = false;
    if (fuzz) {
      const R = rng(seed), h = new THREE.InstancedBufferGeometry(), p = [], ix = [];
      for (let k = 0; k <= segs; k++) p.push(k / segs, -1, 0, k / segs, 1, 0);
      for (let k = 0; k < segs; k++) ix.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
      h.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); h.setIndex(ix);
      const F = new Float32Array(fuzz * 4), G = new Float32Array(fuzz * 4);
      for (let i = 0; i < fuzz; i++) {
        const loose = R() < stray, back = R() < 0.5;
        F.set([i % n, floor(R() * plies), R(), 0.05 * (back ? -1 : 1)], i * 4);
        G.set([R() * TAU, loose ? 0.95 : 0.96 + R() * 0.1, loose ? loft * R() ** 2.2 * 2.4 : 0.03 * R(), loose && R() < 0.35 ? 1 : 0], i * 4);
      }
      this.F = F; h.setAttribute('aF', this.aF = new THREE.InstancedBufferAttribute(F, 4)); h.setAttribute('aG', new THREE.InstancedBufferAttribute(G, 4)); h.instanceCount = fuzz;
      this.fuzz = new THREE.Mesh(h, mk(FIB_V, FIB_F, { side: THREE.DoubleSide, alphaToCoverage: true })); this.fuzz.frustumCulled = false; this.fuzz.renderOrder = 1;
      this.fuzz.userData.depth = shadowFuzz ? mk(FIB_V, DEPTH_F, { side: THREE.DoubleSide }) : null; this.group.add(this.fuzz);
    }
    this.len = new Float32Array(n); this.first = true;
  }
  look(i, colour, kind = 0, ref = [0, 0, 1], flat = 1) { const o = (i * 3 + 2) * this.m * 4; this.data.set([...colour, kind, ...ref, flat], o); }
  // one strand from a function k -> [x, y, z, radius, height in the cloth, chalk]; twist in radians per unit of length (minus is S, plus is Z)
  lay(i, fn, twist = 0, phase = 0) {
    const m = this.m, D = this.data, a = i * 3 * m * 4, b = a + m * 4; let s = 0, px = 0, py = 0, pz = 0;
    for (let k = 0; k < m; k++) {
      const p = fn(k, k / (m - 1)), x = p[0], y = p[1], z = p[2]; if (k) s += hypot(x - px, y - py, z - pz); px = x; py = y; pz = z;
      const q = a + k * 4, r = b + k * 4; D[q] = x; D[q + 1] = y; D[q + 2] = z; D[q + 3] = phase + twist * s; D[r] = p[3]; D[r + 1] = p[4] ?? 0.6; D[r + 2] = p[5] ?? 0; D[r + 3] = s;
    }
    this.len[i] = s; this.tex.needsUpdate = true;
  }
  // the same strand, but only the points between two places along it: for cloth that moves in one spot
  touch(i, fn, k0, k1) {
    const m = this.m, D = this.data, a = i * 3 * m * 4, b = a + m * 4; for (let k = max(0, k0); k <= min(m - 1, k1); k++) { const p = fn(k, k / (m - 1)), q = a + k * 4, r = b + k * 4; D[q] = p[0]; D[q + 1] = p[1]; D[q + 2] = p[2]; D[r] = p[3]; D[r + 1] = p[4]; D[r + 2] = p[5]; } this.tex.needsUpdate = true;
  }
  hide(i) { const m = this.m, b = (i * 3 + 1) * m * 4; for (let k = 0; k < m; k++) this.data[b + k * 4] = 0; this.tex.needsUpdate = true; }
  // fibres keep their true length whatever the strand's
  comb() { if (!this.F) return; const F = this.F; for (let i = 0; i < F.length; i += 4) F[i + 3] = sign(F[i + 3]) * this.long * (0.45 + hash(i) * 0.9) / max(1, this.len[F[i]]); this.aF.needsUpdate = true; }
  dispose() { this.tex.dispose(); this.group.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); o.userData.depth?.dispose?.(); }); }
}

// ---------------------------------------------------------------- free fibres: tangled wool that a comb draws parallel
export function fibres(count, { long = 34, r = 0.05, wide = 7, seed = 3, colour = [0.74, 0.64, 0.47] }) {
  if (LITE) count = floor(count * 0.6); const R = rng(seed), segs = LITE ? 72 : 110, h = new THREE.InstancedBufferGeometry(), p = [], ix = [], A = new Float32Array(count * 4), B = new Float32Array(count * 4), C = new Float32Array(count * 4);
  for (let k = 0; k <= segs; k++) p.push(k / segs, -1, 0, k / segs, 1, 0);
  for (let k = 0; k < segs; k++) ix.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  h.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); h.setIndex(ix);
  const gauss = () => (R() + R() + R() - 1.5) / 1.5;
  for (let i = 0; i < count; i++) {
    const an = R() * TAU, ra = sqrt(R());
    A.set([i < count * 0.87 ? (R() - 0.5) * 74 : 35 + 26 * R() ** 1.4, cos(an) * ra * wide, sin(an) * ra * 2.3, R()], i * 4);           // its place in the sliver
    B.set([gauss() * 1.4, gauss() * 1.3, gauss() * 0.7, R()], i * 4);                          // which way it lay before
    C.set([gauss() * 9, gauss() * 5, R(), R()], i * 4);
  }
  h.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); h.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4)); h.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 4)); h.instanceCount = count;
  const own = { uX: { value: -40 }, uLen: { value: long }, uFr: { value: r }, uCol: { value: new THREE.Vector3(...colour) }, uGlow: { value: 1 }, uDye: { value: 1e6 }, uDyed: { value: new THREE.Vector3() } }, uniforms = { ...LIGHT, ...own };
  const V = /* glsl */`
attribute vec4 aA,aB,aC; uniform float uX,uLen,uFr,uPx; varying vec3 vP,vT; varying vec4 vS;
vec3 at(float t){
  float u=(t-.5)*uLen*(.75+.5*aC.w), cr=1.6+aC.z*.5, ph=aC.w*40.;                             // crimp: merino is wavy even when combed
  float X=aA.x+u, thin=1.-.2*smoothstep(4.,26.,X), sp=smoothstep(12.,42.,X), tw=.012*pow(max(0.,X-28.),2.);
  vec3 a=vec3(aA.x+u, aA.y*thin+.10*sin(u*cr+ph)+.35*sin(u*.13+ph), aA.z*thin+.10*cos(u*cr*1.03+ph)+.2*sin(u*.17+ph*2.));
  // drawn out to the right it parts into two slivers, and each begins to turn: there the two singles of spinning() come up from inside it
  vec2 o=vec2(abs(aA.y)/3.5-1.,aA.z/2.3); o/=max(1.,length(o)); o=mat2(cos(tw),sin(tw),-sin(tw),cos(tw))*o*(2.62+.12*aC.w+step(.95,aC.z)*2.4*(t-.5)*(t-.5)*4.);
  a=mix(a,vec3(X,(aA.y<0.?-3.66:3.66)+o.x+.05*sin(u*cr+ph),o.y+.05*cos(u*cr*1.03+ph)),sp);
  float k=u*.55; vec3 d=normalize(vec3(.55+aB.x,aB.y,aB.z)); vec3 e=normalize(cross(d,vec3(.2,.3,1.)));
  vec3 b=vec3(aA.x,aA.y*1.45,aA.z*1.35)+d*u*.62+e*(2.6*sin(k*.62+ph)+1.1*sin(k*1.7+ph*3.))+vec3(0,0,1)*(1.1*sin(k*.9+ph*2.)+.5*cos(k*2.1+ph))+vec3(0.,aC.y*.5,0.)+vec3(.12*sin(u*2.4+ph),.12*cos(u*2.1+ph),.1*sin(u*2.6));
  float c=smoothstep(uX+3.+aC.x*.35,uX-5.+aC.x*.35,mix(b.x,a.x,.5)); return mix(b,a,c);
}
void main(){ vec3 p=at(position.x),q=at(position.x+.01),t=normalize(q-p); p+=modelMatrix[3].xyz; vec3 v=normalize(cameraPosition-p),sd=normalize(cross(t,v)); float px=uPx*distance(cameraPosition,p),r=uFr*(.7+.6*aC.z),w=max(r,px*.6);
  p+=sd*position.y*w; vP=p; vT=t; vS=vec4(position.y,r/w,position.x*uLen,aA.w); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
  const F = /* glsl */`
${LIT} varying vec3 vP,vT; varying vec4 vS; uniform vec3 uCol,uDyed; uniform float uGlow,uDye;
void main(){ vec3 V=normalize(cameraPosition-vP),T=normalize(vT),B=normalize(cross(V,T)); float x=vS.x; vec3 N=normalize(V*sqrt(max(.02,1.-x*x))-B*x);
  float sc=fract(vS.z*3.1+.35*sin(x*3.+vS.w*30.)+.2*x), fade=clamp(1.4-fwidth(vS.z*3.1)*3.,0.,1.); vec3 alb=mix(uCol,uDyed,smoothstep(uDye-9.,uDye+9.,vP.x+fract(vS.w*77.)*9.-4.5))*(.72+.5*vS.w)*mix(1.,.8+.25*smoothstep(0.,.25,sc),fade);  // the scales of a wool fibre
  float sh=shadow(vP,N), d=max(0.,dot(N,uL)*.7+.3), z=smoothstep(-3.2,1.6,vP.z); vec3 H=normalize(uL+V); float th=dot(T,H),an=sqrt(max(0.,1.-th*th)), th2=dot(T,normalize(uL2+V));
  vec3 c=alb*(uLc*d*mix(.12,1.,sh)+uLc2*max(0.,dot(N,uL2)*.6+.4)*z+mix(uGround,uSky,N.z*.5+.5)*mix(.25,1.,z))+(alb*.6+.05)*uLc*sh*pow(an,70.)*.6+(alb+.05)*uLc2*pow(sqrt(max(0.,1.-th2*th2)),50.)*.7;
  gl_FragColor=vec4(c*uGlow,vS.y); }`;
  const mesh = new THREE.Mesh(h, new THREE.ShaderMaterial({ uniforms, vertexShader: V, fragmentShader: F, side: THREE.DoubleSide, alphaToCoverage: true })); mesh.frustumCulled = false;
  mesh.userData.depth = new THREE.ShaderMaterial({ uniforms, vertexShader: V, fragmentShader: DEPTH_F, side: THREE.DoubleSide });
  return { mesh, own };
}

// ---------------------------------------------------------------- steel, chalk, and the dark layer under the cloth
export function solid(geometry, { kind = 0, colour = [0.62, 0.63, 0.64], bed = [0.03, 0.04, 0.06], count = 0 } = {}) {
  const own = { uK: { value: kind }, uC: { value: new THREE.Vector3(...colour) }, uBed: { value: new THREE.Vector3(...bed) }, uKeep: { value: new THREE.Vector3(1, -1e6, -1e6 + 1) }, uUnder: { value: new THREE.Vector2(1e6, 1e6) } }, uniforms = { ...LIGHT, ...own };
  const V = `varying vec3 vN,vP,vO; void main(){ mat4 m=modelMatrix; ${count ? 'm=m*instanceMatrix;' : ''} vO=position; vN=normalize(mat3(m)*normal); vec4 p=m*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`;
  const F = /* glsl */`
${LIT} varying vec3 vN,vP,vO; uniform float uK; uniform vec3 uC;
${KEEP}
// The shears, ground lengthwise (3), and their screw, turned on a lathe (4). The scratches spread what the steel mirrors across them: lamp, room, and under the horizon the cloth (uBed)
uniform vec3 uBed;
vec3 around(vec3 r){ return mix(uBed*(2.8+2.8*smoothstep(-1.,0.,r.z))/(1.+16.*uBed.g)+.07,min(studio(r,.24)*1.25,vec3(3.)),smoothstep(-.6,.35,r.z)); }
vec3 ground(vec3 N,vec3 V,float sh){
  vec3 up=vec3(0.,0.,1.); float ao=1., s, edge=0.;
  if(uK>3.5){ float r=length(vO.xz); up=vec3(vO.x,0.,vO.z)/max(r,.01); s=vn(vec2(r*22.,2.)); N=normalize(N+up*(smoothstep(1.3,1.68,r)*.9+(s-.5)*.12)); ao=1.-.35*smoothstep(1.5,1.72,r); }
  else { float z=abs(vO.z), h=max(.4,8.5*(1.-pow(clamp(vO.x/46.,0.,1.),1.7))), q=abs(N.y)<.6?vO.y*2.:vO.z, w=max(fwidth(q),1e-4); s=.5+(vn(vec2(vO.x*.05,q*3.1))-.5)*.5*(1.-smoothstep(.1,.3,w))+(vn(vec2(vO.x*.09+9.,q*8.3))-.5)*.7*(1.-smoothstep(.04,.13,w))+(vn(vec2(vO.x*.16+4.,q*27.))-.5)*.6*(1.-smoothstep(.012,.04,w)); edge=1.-smoothstep(.85,1.,z);
    N=normalize(N+up*((clamp(z/h,0.,1.2)-.45)*1.15+edge*.7+(s-.5)*.3)+vec3(.12*sin(vO.x*.1+1.),0.,0.)); // hollow in the middle, with a fine bevel along the cutting edge
    ao=1.-.6*exp(-max(0.,length(vO.xz-vec2(-3.,4.6))-1.8)/.45); ao*=1.-.45*(1.-smoothstep(.0,.07,abs(z-1.))); }
  vec3 c=vec3(0.); float w=0.; for(int i=-3;i<4;i++){ float o=float(i)*.17, k=exp(-o*o*5.); c+=k*around(reflect(-V,normalize(N+up*o))); w+=k; } c/=w;
  vec3 H=normalize(uL+V), T=uK>3.5?normalize(cross(up,vec3(0.,1.,0.))):vec3(1.,0.,0.); float th=dot(T,H); c=c*mix(.5,1.,sh)+uSky*.12+uLc*sh*.05*max(0.,dot(N,uL)+.3)+mix(1.,.5,step(.5,uRest))*uLc*sh*pow(sqrt(max(0.,1.-th*th)),uK>3.5?60.:28.)*max(0.,dot(N,uL))*.4;
  return c*mix(uC,vec3(1.),pow(1.-max(dot(N,V),0.),5.))*ao*(.62+.76*s)*(.93+.14*vn(vO.xz*vec2(.12,.5))); }
void main(){ kept(); vec3 N=normalize(vN),V=normalize(cameraPosition-vP); if(dot(N,V)<0.) N=-N; float sh=shadow(vP,N); vec3 c;
  if(uK>4.5){                                              // the handles: black japan, baked on in coats. Deep and smooth, it mirrors the window, the room and the cloth, more so where it turns away
    vec3 W=normalize(N+.035*vec3(vn(vO.xz*.7)-.5,vn(vO.zx*.6+7.)-.5,0.)), R=reflect(-V,W), H=normalize(uL+V); float f=.075+.925*pow(1.-max(dot(W,V),0.),5.), nh=max(dot(W,H),0.);
    c=uC*(uLc*max(0.,dot(N,uL))*sh+uSky)+f*mix(uBed*2.2+.03,studio(R,.16)*1.25,smoothstep(-.3,.25,R.z))*mix(.5,1.,sh)+uLc*sh*(pow(nh,240.)*.75*(1.-step(.5,uRest))+pow(nh,26.)*.045)+uLc2*(pow(max(dot(W,normalize(uL2+V)),0.),40.)*.28+pow(1.-max(dot(N,V),0.),3.)*max(0.,dot(N,uL2)+.2)*.4); }
  else if(uK>2.5) c=ground(N,V,sh);
  else if(uK<.5){                                          // polished steel, with the faint lines the wheel leaves
    float l=vn(vec2(vO.x*.35,vO.y*38.+vO.z*38.))-.5; N=normalize(N+vec3(0.,.6,.8)*l*.045); vec3 R=reflect(-V,N); float f=pow(1.-max(dot(N,V),0.),5.);
    float rest=step(.5,uRest); c=mix(uC,vec3(1.),f)*mix(uBed*1.6+.02,min(studio(R,.05)*1.25,vec3(6.)),smoothstep(-.35,.1,R.z))*mix(.4,.95,sh)*mix(mix(.4,1.,smoothstep(-.1,.95,dot(N,uL))),1.,rest)*(.94+.12*l); vec3 H=normalize(uL+V); c+=uC*uLc*sh*pow(max(dot(N,H),0.),180.)*1.6*(1.-rest); }
  else if(uK<1.5){ float g=vn(vO.xy*3.+vO.z)*.5+vn(vO.xz*11.)*.3+vn(vO.yz*29.)*.2; c=uC*(.8+.35*g)*(uLc*max(0.,dot(N,uL)*.8+.2)*mix(.15,1.,sh)+uLc2*max(0.,dot(N,uL2))+mix(uGround,uSky,N.z*.5+.5)); }
  else c=uC*(uLc*max(0.,dot(N,uL))*sh*.6+uSky*.35);
  gl_FragColor=vec4(c,1.); }`;
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: V, fragmentShader: F, side: THREE.DoubleSide });
  const mesh = count ? new THREE.InstancedMesh(geometry, mat, count) : new THREE.Mesh(geometry, mat); mesh.frustumCulled = false;
  mesh.userData.depth = kind === 2 ? null : new THREE.ShaderMaterial({ uniforms, vertexShader: V, fragmentShader: DEPTH_F, side: THREE.DoubleSide });
  return mesh;
}

// A sewing needle along +x, tip at 0, eye at -length. The eye is a real hole.
export function needle(length = 34, r = 0.42) {
  const g = new THREE.Group(), eye = 5.2, body = [], n = 40;
  for (let k = 0; k <= n; k++) { const x = (k / n) ** 1.6 * (length - eye); body.push(new THREE.Vector2(r * min(1, 0.04 + (x / 11) ** 0.72), x)); }
  const b = new THREE.LatheGeometry(body, 20); b.rotateZ(PI / 2); // y -> -x
  const s = new THREE.Shape(), w = r * 1.12; s.moveTo(0, -r * 0.8); s.bezierCurveTo(-1, -w, -2, -w, -eye + 1, -w * 0.92); s.bezierCurveTo(-eye - 0.1, -w * 0.8, -eye - 0.1, w * 0.8, -eye + 1, w * 0.92); s.bezierCurveTo(-2, w, -1, w, 0, r * 0.8); s.closePath();
  const o = new THREE.Path(); o.absellipse(-eye + 2.35, 0, 1.45, r * 0.46, 0, TAU, true); s.holes.push(o);
  const t = r * 0.95, e = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: r * 0.3, bevelSize: r * 0.16, bevelSegments: 3, curveSegments: 20 }); e.translate(-(length - eye) + 0.05, 0, -t / 2);
  g.add(solid(b), solid(e)); g.userData.eye = length - 2.6; return g;
}
export const aim = (o, tip, dir) => { o.position.set(...tip); o.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(...dir).normalize()); };
