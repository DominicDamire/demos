// The cutting board, seen at the size of a room: the cloth unrolled, the paper pattern laid on it, chalked round and cut. Units here are centimetres, x across the cloth, y along it.
// The cloth is folded double along its length, as a cutter lays it, so every piece is cut twice.
import * as THREE from 'three';
import { linear, clamp, mix, smooth, hash, wave, LIGHT, LITE } from './yarn.js';
import { LAMP, WOOL, YARN_, weave } from './jacket.js';

const { sin, cos, abs, min, max, hypot, floor, PI } = Math;
export const WIDE = 77, LONG = 178, INLAY = 1.6; // cloth on the board; the spare cloth left outside the chalk
// name: [across, along, outline]. Outlines run round once: M start, L line, Q curve. The top of the coat is up the cloth, so every piece hangs with the warp
export const PIECES = {
  forepart: [6, 5, 'M9 0 L27 0 Q25.6 18 25 30 Q25.2 39 27 46 Q22.4 47 21.6 53.5 Q21.2 61 24 67.5 L10.5 72.5 L7.6 65.4 L1.2 63.6 L-3 61.6 Q-2.4 49 .5 34 L.5 22 Q.8 3 9 0'],
  side: [37, 5, 'M0 0 L12 0 Q11 17 10.6 28 Q11 38 12.6 47 Q8.6 42.4 .8 44 Q1.6 28 0 0'],
  back: [53, 5, 'M0 0 L20 0 Q18.5 18 17.8 28 Q18.4 39 20.6 48 Q17.4 55 18.6 62.4 L19.8 64.6 L7.6 70.6 Q4 68.9 1.2 69 Q2.5 50 1.9 30 Q1 14 0 0'],
  top: [4, 83, 'M3 0 L15 0 Q19.2 22 20.6 45 Q20.2 51 17 57 Q12 64.8 7.4 62 Q2.2 57 0 46 Q3 24 3 0'],
  under: [28.5, 83, 'M2.5 0 L12 0 Q15.8 22 16.2 46.5 Q12.6 42.6 8 41.4 Q3.4 41 .4 45 Q2.9 22 2.5 0'],
  facing: [52, 83, 'M5 0 L13 0 Q8.8 15 8.6 34 Q9.6 52 14 68 L7.4 65.6 L1 63.8 L-2.6 62 Q-2.2 49 .4 34 L.4 22 Q.6 3 5 0'],
  collar: [3.5, 152, 'M0 0 Q11 -1.8 21 1.4 L23 8.4 Q11 5.4 0 6.8 L0 0'],
  flap: [28, 135, 'M1.6 0 L15.8 0 Q17.4 .1 17.4 1.6 L17.6 6 L0 6 L0 1.6 Q0 .1 1.6 0'],
  welt: [30, 146.5, 'M0 0 L11.4 .8 L11.6 3.9 L.2 3.1 L0 0'],
};
const NAMES = Object.keys(PIECES);
const SPOT = { forepart: [4.5, 53], back: [17, 45], top: [5, 42], side: [10.9, 23.6], facing: [8.1, 42], under: [10.6, 30.6], collar: [5, 3.4], flap: [3, 3], welt: [2, 2] }; // where the thin line from a name ends: on bare card, clear of what is drawn there
// a wide picture shows the cloth lying down. There the lines end at the edge of a piece, or bend between the pieces, so that none crosses another
const WIDELY = { forepart: [[25, 5.4]], side: [[43, 5.4]], back: [[63, 5.4]], under: [[36, 83.4]], flap: [[29, 139.6], [21, 148.4], [1, 148.4]], welt: [[41.2, 148.4], [48, 155], [84, 173]] };
const TALLY = { side: [[43, 5.4], [43, 2.4]], under: [[36, 83.4], [40, 79.6]], flap: [[31, 140.4], [26, 147.8]], welt: [[40, 150], [46, 154.6]] }; // the same in a tall picture
const outline = ([ox, oy, d]) => { const s = new THREE.Shape(); for (const [, c, a] of d.matchAll(/([MLQ])([^MLQ]+)/g)) { const n = a.trim().split(/\s+/).map((v, i) => +v + (i % 2 ? oy : ox)); c === 'M' ? s.moveTo(...n) : c === 'L' ? s.lineTo(...n) : s.quadraticCurveTo(...n); } return s.getPoints(14).map(p => [p.x, p.y]); };

// distance to the nearest outline (less than nothing inside), how far round the piece, which piece: from this the shader draws chalk, paper and cut at any size
const C = 0.16; let laid;
function lie() {
  if (laid) return laid; const W = Math.ceil(WIDE / C), H = Math.ceil(LONG / C), D = new Float32Array(W * H).fill(9), S = new Uint8Array(W * H), A = new Float32Array(W * H), I = new Float32Array(W * H).fill(-1), box = [], mid = [], R = 4;
  NAMES.forEach((name, id) => {
    const P = outline(PIECES[name]), xs = P.map(p => p[0]), ys = P.map(p => p[1]), B = [min(...xs), min(...ys), max(...xs), max(...ys)]; box.push(B); let all = 0, s = 0; for (let k = 1; k < P.length; k++) all += hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]);
    for (let j = max(0, floor(B[1] / C)); j <= min(H - 1, B[3] / C); j++) { const y = (j + 0.5) * C, X = []; for (let k = 1; k < P.length; k++) { const [a, b] = [P[k - 1], P[k]]; if (a[1] > y !== b[1] > y) X.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } X.sort((a, b) => a - b); for (let k = 0; k + 1 < X.length; k += 2) for (let i = max(0, Math.ceil(X[k] / C - 0.5)); i <= min(W - 1, X[k + 1] / C - 0.5); i++) { S[j * W + i] = 1; if (I[j * W + i] < 0) I[j * W + i] = id; } }
    for (let k = 1; k < P.length; k++) { const [a, b] = [P[k - 1], P[k]], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy); if (l < 1e-6) continue;
      for (let j = max(0, floor((min(a[1], b[1]) - R) / C)); j <= min(H - 1, (max(a[1], b[1]) + R) / C); j++) for (let i = max(0, floor((min(a[0], b[0]) - R) / C)); i <= min(W - 1, (max(a[0], b[0]) + R) / C); i++) { const x = (i + 0.5) * C - a[0], y = (j + 0.5) * C - a[1], u = clamp((x * dx + y * dy) / l / l), d = hypot(x - dx * u, y - dy * u), o = j * W + i; if (d < D[o]) { D[o] = d; A[o] = (s + u * l) / all; I[o] = id; } } s += l; }
    mid.push([(B[0] + B[2]) / 2, (B[1] + B[3]) / 2]);
  });
  const d = new Uint16Array(W * H * 4), h = THREE.DataUtils.toHalfFloat; for (let o = 0; o < W * H; o++) { d[o * 4] = h(S[o] ? -D[o] : D[o]); d[o * 4 + 1] = h(A[o]); d[o * 4 + 2] = h(I[o]); d[o * 4 + 3] = h(1); }
  const map = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.HalfFloatType); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true; return laid = { map, box, mid, ink: ink() };
}
// what the cutter has drawn on the paper: grain line, dart, pockets, balance marks, a hole to hang it by
function ink() {
  const K = LITE ? 14 : 20, c = document.createElement('canvas'); c.width = WIDE * K; c.height = LONG * K; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.setTransform(K, 0, 0, -K, 0, c.height); g.strokeStyle = '#1d2530'; g.lineCap = 'round';
  const line = (n, w, ...P) => { const [ox, oy] = PIECES[n]; g.lineWidth = w; g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x + ox, y + oy) : g.moveTo(x + ox, y + oy))); g.stroke(); }, arrow = (n, x, a, b) => { line(n, 0.3, [x, a], [x, b]); line(n, 0.3, [x - 0.8, b - 1.6], [x, b], [x + 0.8, b - 1.6]); line(n, 0.3, [x - 0.8, a + 1.6], [x, a], [x + 0.8, a + 1.6]); }, ring = (n, x, y) => { const [ox, oy] = PIECES[n]; g.fillStyle = '#1a1512'; g.beginPath(); g.arc(x + ox, y + oy, 0.6, 0, 7); g.fill(); g.lineWidth = 0.12; g.stroke(); };
  arrow('forepart', 18, 4, 19); arrow('side', 9.6, 6, 38); arrow('back', 15, 8, 54); arrow('top', 15, 8, 50); arrow('under', 12, 8, 36); arrow('facing', 7, 14, 50); arrow('collar', 18.5, 2, 6); arrow('flap', 14.5, 0.9, 5.1);
  for (const [n, x, y] of [['forepart', 16, 62], ['side', 6, 41], ['back', 10, 62], ['top', 10, 56], ['under', 11, 39], ['facing', 5, 57]]) ring(n, x, y);
  line('forepart', 0.32, [10.4, 21.8], [21.6, 23]); line('forepart', 0.26, [10.4, 22.6], [21.6, 23.8]); line('forepart', 0.32, [10.8, 49], [21, 50.2], [21, 52.6], [10.8, 51.4], [10.8, 49]); line('forepart', 0.28, [14.2, 24], [13.4, 34], [14.6, 45]); line('forepart', 0.28, [14.2, 24], [15.1, 34], [14.6, 45]); // pocket, welt, dart
  for (const [n, ...P] of [['forepart', [23.4, 32.5], [25, 32.5]], ['forepart', [21, 58], [22.6, 58]], ['side', [9.2, 27.5], [10.6, 27.5]], ['back', [16.2, 28], [17.8, 28]], ['top', [18.6, 45], [20.6, 45]], ['top', [1.7, 28], [3.4, 28]], ['under', [14.4, 40], [15.9, 40]], ['facing', [0.4, 32.5], [2, 32.5]]]) line(n, 0.55, ...P); // balance marks
  g.setLineDash([1.6, 1.1]); line('forepart', 0.3, [0.5, 32.5], [9.4, 70]); line('forepart', 0.22, [0.5, 32.5], [23, 32.5]); line('side', 0.22, [1, 27.5], [9, 27.5]); line('back', 0.22, [1.9, 28], [16, 28]); line('top', 0.22, [3.4, 28.6], [19.5, 28.6]); line('under', 0.22, [2.4, 29.4], [15.5, 29.4]); g.setLineDash([]);
  const say = (n, x, y, t, size = 4.2) => { const [ox, oy] = PIECES[n]; g.save(); g.translate(x + ox, y + oy); g.scale(1, -1); g.rotate(-PI / 2); g.fillStyle = '#141a22'; g.font = `italic ${size}px Georgia, serif`; g.fillText(t, 0, 0); g.restore(); }; // the numbers are those of the key beside the picture
  say('forepart', 8.6, 9, '1'); say('forepart', 8.6, 13, 'Forepart'); say('forepart', 21.4, 34.6, 'cut two', 3); say('back', 9.6, 6, '2  Back'); say('back', 9.6, 31, 'cut two', 3); say('top', 10, 4, '3  Top sleeve', 4); say('top', 10, 31, 'cut two', 3); say('side', 5.8, 4, '4  Side body', 3.6); say('side', 5.8, 29.4, 'cut two', 2.8); say('facing', 4.8, 13, '5  Facing', 3.6); say('facing', 4.8, 33, 'cut two', 2.8); say('under', 8.2, 3, '6  Under sleeve', 3.5); say('under', 8.2, 31, 'cut two', 2.8); say('collar', 11, 1.6, '7', 4.4); say('flap', 9.6, 1.6, '8', 4.4); say('welt', 6.6, 1.2, '9', 2.8);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

const VERT = 'uniform vec2 uAt; varying vec3 vP,vN; varying vec2 vC,vB; void main(){ vB=uv; vC=uv-uAt; vN=normalize(mat3(modelMatrix)*normal); vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }';
const HEAD = /* glsl */`uniform sampler2D uD,uInk; uniform float uKind,uId,uChalk,uCut,uFront,uShear,uGape; const vec2 SIZE=vec2(${WIDE}.,${LONG}.); const float INLAY=${INLAY};
// kind: 0 the cloth, 1 a piece cut from it, 2 paper, 3 the roll
vec3 near_(vec2 b){ return texture2D(uD,b/SIZE).rgb; }
// how much of the pixel is cloth: the edge is as soft as one pixel, never a staircase
// uCut 1: the shears are on their way along the hem and have come to uShear. Behind them the two edges part a little (gap_), and the table shows between them
float frays(vec2 b){ return uCut>1.5?0.:.006*sin(b.x*61.+2.*sin(b.x*23.))+.012*sin(b.x*1.7); }
float gap_(vec2 b){ return uGape*.21*smoothstep(0.,3.6,uShear-b.x)*(1.+.12*sin(b.x*.9+1.)); }
float trim(vec2 b){ if(uKind>1.5) return 1.; vec3 n=near_(b); float w=max(.012,length(fwidth(b))*.5), a=1., on=uCut>1.5?1.:step(b.x,min(uShear,35.)), end=frays(b); if(uKind<.5){ if(b.y>uFront) discard; if(uCut>.5&&on>.5) a=smoothstep(-w,w,n.x-INLAY-end); } else { if(on<.5||abs(n.z-uId)>.4) discard; a=smoothstep(-w,w,INLAY-n.x-end); } if(a<.02) discard; return a; }`;
const FRAG = /* glsl */`${LAMP}
varying vec2 vB; ${YARN_} uniform float uYarn,uDown[9]; uniform vec2 uBand; ${HEAD}
void main(){
  if(uKind<.5&&ign(gl_FragCoord.xy)<smoothstep(uBand.x,uBand.y,vP.y)) discard;                                       // here the yarns of the loom are shown instead
  float whole=trim(vB); vec3 V=normalize(cameraPosition-vP), N=normalize(vN), G=N; if(!gl_FrontFacing) N=G=-N; vec3 n=near_(vB); float ao=1., px=length(fwidth(vB))*.7;
  if(uKind>1.5&&uKind<2.5){ // brown pattern card, with a pale cut edge
    vec3 k=vec3(.40,.272,.145)*(.9+.12*vn(vB*vec2(1.6,.5))+.12*vn(vB*vec2(9.,30.))*(1.-smoothstep(.03,.12,px))); vec3 q=texture2D(uInk,vB/SIZE,-.7).rgb; float side=1.-smoothstep(.3,.7,abs(N.z)); k=mix(k*mix(vec3(.07,.075,.1),vec3(1.),q),vec3(.5,.37,.22),side); k*=1.+.18*(1.-side)*smoothstep(-.3-px,-.1,n.x); gl_FragColor=vec4(lit(k,N,V,shade(vP,G),1.,8.,vec3(.03),.1),1.); return; }
  ${WOOL('vec2(.5)')}
  if(uKind<1.5){
    if(uKind>.5) col*=.72+.28*smoothstep(0.,.25,INLAY-n.x);
    float slot=0.; if(uCut>.5&&uCut<1.5&&vB.x<min(uShear,35.)&&n.x<INLAY+1.&&abs(n.x-INLAY)<1.){ // the cut: each edge rolls over a little, and between them lies the table in the shade of the upper one
      float e=n.x-INLAY-frays(vB), o_=gap_(vB), w=max(.012,length(fwidth(vB))*.5), in_=uKind<.5?e-o_:-e; vec2 d=vec2(near_(vB+vec2(.2,0.)).x-near_(vB-vec2(.2,0.)).x,near_(vB+vec2(0.,.2)).x-near_(vB-vec2(0.,.2)).x); d/=max(length(d),.01);
      if(uKind<.5) slot=1.-smoothstep(-w,w,in_); float roll=(1.-smoothstep(0.,.09,in_))*(1.-slot)*smoothstep(0.,.05,o_); N=normalize(N+vec3(d*(uKind<.5?-1.:1.)*roll*.9,0.)); col*=1.+.35*roll;
      vec3 deal=vec3(.088,.058,.038)*(.7+.6*vn(vec2(vB.x*1.6,vB.y*22.)))*mix(.05,1.,smoothstep(.07,.17,e)); col=mix(col,deal,slot); g_*=1.-slot; ys=mix(ys,1.,slot); ao*=1.-.5*slot; }
    if(vB.x>SIZE.x-1.1) col=mix(col,vec3(.42,.41,.38),.5*mix(step(.5,fract(vB.x*2.2)),.4,smoothstep(.04,.16,px)));                                       // the selvedge
    float under=0.; if(uKind<.5){ vec3 s=near_(vB+vec2(-.75,.5)); int i=int(clamp(s.z+.5,0.,8.)), h=int(clamp(n.z+.5,0.,8.)); under=max(.72*uDown[i]*(1.-smoothstep(-.7,1.1,s.x)),.42*uDown[h]*(1.-smoothstep(-.2,1.5,n.x))); col*=1.-under; ao*=1.-.6*under; } // the shade a sheet of card throws on the cloth it lies on
    if(uKind<.5&&uCut>.5&&uCut<1.5){ vec2 q=(vB-vec2(uShear-.667,3.4))*7.5; float up=.35+max(0.,q.x)*.1, d=abs(q.y)+max(0.,q.x-46.); under=.62*exp(-d/(1.4+up*.8))/(1.+.35*up)*smoothstep(-50.,-8.,q.x); col*=1.-under; ao*=1.-.7*under; } // and the shears, darkest where the edge meets the cloth
    float o=smoothstep(.05,.2,px), w=.13+px*.62, g=.62+.4*vn(vB*vec2(5.,5.))-.3*vn(vB*31.)*(1.-smoothstep(.02,.1,px)), ch=(1.-smoothstep(w*.6,w,abs(n.x-o*(.1+px*.5))))*step(n.y,uChalk*1.02-.01)*step(-.5,n.z)*g; // from afar the line stands clear of the card
    ch*=mix(1.,(.62+.4*vn(vec2(vB.x*1.3+vB.y*.9,4.)))*smoothstep(-.1,.55,.6*vn(vB*vec2(9.,11.))+.4*vn(vB*vec2(23.,21.))),1.-smoothstep(.03,.13,px)); // from further off, a line pressed harder here than there
    if(near>0.){ float gn=.5*vn(vB*vec2(34.,41.))+.5*vn(vB*vec2(90.,83.)), r=abs(n.x)/w, body=1.-smoothstep(.3,1.3,r+.9*(vn(vB*6.)-.5)+.6*(vn(vB*23.)-.5)), press=.3+.7*smoothstep(.2,.7,vn(vec2(vB.x*1.3+vB.y*.9,4.))), dust=body*press*smoothstep(.5,.78,gn*.62+.42*smoothstep(.1,.8,hy)); dust=dust*.85+.13*body*gn+.4*smoothstep(.76,.88,vn(vB*62.))*(1.-smoothstep(.8,3.4,r)); ch=mix(ch,step(n.y,uChalk*1.02-.01)*step(-.5,n.z)*clamp(dust,0.,.9),near); } // close by it is dust, on the crowns of the yarns and thin in the hollows
    col=mix(col,vec3(.66,.67,.65),clamp(ch*1.02,0.,.9)); ao=mix(ao,1.,ch*.6); g_*=1.-.45*ch; }
  else { if(abs(N.y)<.2&&abs(N.z)<.3) col*=.5+.5*sin(length(vB)*9.); }
  N=normalize(N-T*g_.x-B*g_.y); gl_FragColor=vec4(lit(col,N,V,shade(vP,G)*mix(1.,ys,.8),ao,9.,vec3(.035),1.),whole);
}`;
const WOOD = /* glsl */`${LAMP}
varying vec2 vB; uniform float uFront; float box(vec2 p,vec2 a,vec2 b){ vec2 q=max(max(a-p,p-b),0.); return length(q); } float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); } void main(){ vec3 V=normalize(cameraPosition-vP), N=normalize(vN), G=N; if(!gl_FrontFacing) N=G=-N; float px=length(fwidth(vB)), f=1.-smoothstep(.1,.5,px), plank=floor(vB.x/17.), a=vn(vec2(vB.x*.5+plank*7.,vB.y*.03))*4.+vn(vec2(vB.x*3.,vB.y*.09+plank*3.)), r=.5+.5*sin(a*6.); vec3 c=mix(vec3(.058,.034,.02),vec3(.098,.06,.035),r*.55+.3*vn(vec2(vB.x*14.,vB.y*.7))*f+.12*h21(vec2(plank,3.))); float gap=1.-smoothstep(.05,.09+px,abs(fract(vB.x/17.)-.5)*-17.+8.5); c*=1.-.6*gap; float pore=smoothstep(.55,.8,vn(vec2(vB.x*9.+plank*5.,vB.y*.35)))*f, worn=vn(vB*.06+3.)*.6+vn(vB*vec2(.35,.12)+8.)*.4; c*=(.82+.24*worn)*(1.-.35*pore)*(.88+.24*h21(vec2(plank,8.)));
  float hx=(vn(vec2(vB.x*3.+.25,vB.y*.09+plank*3.))-vn(vec2(vB.x*3.-.25,vB.y*.09+plank*3.)))*.5+(vn(vec2(vB.x*9.+.4+plank*5.,vB.y*.35))-vn(vec2(vB.x*9.-.4+plank*5.,vB.y*.35)))*.35*f; if(G.z>.5) N=normalize(N-vec3(hx*.5,(vn(vec2(vB.x*.2,vB.y*.4))-.5)*.05,0.)); // the grain stands up a little
  float ao=1.; if(G.z>.5){ float w=2.2; ao-=.5*exp(-box(vB,vec2(0.),vec2(77.,uFront))/w)+.55*exp(-box(vB,vec2(-.8,uFront-4.),vec2(77.8,uFront+4.))/4.)+.4*exp(-box(vB,vec2(78.,16.),vec2(81.2,116.))/.8); float d=min(seg(vB,vec2(89.,143.),vec2(94.,159.7)),seg(vB,vec2(89.,143.),vec2(88.2,160.))); d=min(d,min(abs(seg(vB,vec2(88.7,131.),vec2(88.7,131.))-3.),abs(seg(vB,vec2(83.,132.),vec2(83.,132.))-3.))); ao-=.35*exp(-d/.9)+.45*exp(-min(length(vB-vec2(-8.,84.)),length(vB-vec2(-12.,91.)))/2.4); } ao=max(ao,.25);
  float wax=(1.-.75*pore)*(.5+.8*worn); gl_FragColor=vec4(lit(c*mix(.55,1.,ao),N,V,shade(vP,G),ao,mix(14.,44.,worn),vec3(.17,.15,.13)*wax*ao,.2),1.); }`;
const RULE = /* glsl */`${LAMP}
varying vec2 vB; void main(){ vec3 V=normalize(cameraPosition-vP), N=normalize(vN); float px=length(fwidth(vB)), y=vB.y, t=1.-smoothstep(.04,.06+px,abs(fract(y)-.5)*-1.+.5), ten=1.-smoothstep(.06,.1+px,abs(fract(y/10.)-.5)*-10.+5.); vec3 c=vec3(.55,.42,.22)*(.9+.15*vn(vB*vec2(9.,.6))); c*=1.-.75*max(t*step(vB.x,.9),ten*step(vB.x,1.9)); gl_FragColor=vec4(lit(c,N,V,shade(vP,N),1.,30.,vec3(.12),.1),1.); }`;

// 0 steel, 1 black enamel, 2 chalk, 3 the tape
const TOOL = /* glsl */`${LAMP}
varying vec2 vB; uniform float uKind; void main(){ vec3 V=normalize(cameraPosition-vP), N=normalize(vN), c; if(!gl_FrontFacing) N=-N; float px=length(fwidth(vB)), sh=shade(vP,N);
  if(uKind<.5){ float g=vn(vec2(vB.x*.5,vB.y*26.))-.5; vec3 M=normalize(N+vec3(.16*sin(vB.x*.33)+g*.05,.3*vB.y*.3+g*.12,0.)); c=vec3(0.); for(int i=-1;i<2;i++) c+=studio(reflect(-V,normalize(M+vec3(0.,float(i)*.13,0.))),.3); c*=vec3(.115,.118,.122)*(1.+.5*g)*mix(.45,1.,sh); } // ground lengthwise
  else if(uKind<1.5) c=lit(vec3(.016,.017,.019),N,V,sh,1.,40.,vec3(.5),.2);
  else if(uKind<2.5) c=lit(vec3(.62,.62,.59)*(.85+.2*vn(vB*4.)),N,V,sh,1.,6.,vec3(.02),.2);
  else { float t=(1.-smoothstep(.05,.07+px,abs(fract(vB.y)-.5)*-1.+.5))*step(0.,vB.x), e=smoothstep(.9,.98,abs(vB.x)); c=lit(mix(vec3(.55,.40,.10),vec3(.03),max(t*.85,e*.4)),N,V,sh,1.,20.,vec3(.08),.2); }
  gl_FragColor=vec4(c,1.); }`;
const poly = (...P) => new THREE.Shape(P.map(p => new THREE.Vector2(...p))), solid = (shapes, depth, bevel = 0) => new THREE.ExtrudeGeometry(shapes, { depth, curveSegments: 20, bevelEnabled: !!bevel, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 });
const bow = (x, y, a, b, t, turn) => { const s = new THREE.Shape().absellipse(x, y, a, b, 0, 2 * PI, false, turn); s.holes.push(new THREE.Path().absellipse(x, y, a - t, b - t, 0, 2 * PI, true, turn)); return s; };
// a sheet of pattern card, cut to its true outline
const TH = 0.22;
function card(P, [ox, oy]) { const g = solid(poly(...(hypot(P[0][0] - P.at(-1)[0], P[0][1] - P.at(-1)[1]) < 1e-3 ? P.slice(0, -1) : P)), TH), p = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < p.count; i++) { U.setXY(i, p.getX(i), p.getY(i)); p.setXYZ(i, p.getX(i) - ox, p.getY(i) - oy, p.getZ(i) + 0.32); } return g; }

const ripple = (x, y) => { const c = 1 - smooth(20, 6, hypot(x - 24, y - 4.3)); return c * (0.16 * wave(x * 0.11 + y * 0.05, 2) + 0.12 * wave(y * 0.13, 5)); }; // it never lies quite flat, except where the camera goes close
function plane([x0, y0, x1, y1], nx, ny, z, o = [0, 0]) { // a flat piece as a grid; uv is its place on the board in centimetres
  const g = new THREE.PlaneGeometry(1, 1, nx, ny), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { const x = mix(x0, x1, P.getX(i) + 0.5), y = mix(y0, y1, P.getY(i) + 0.5); U.setXY(i, x, y); P.setXYZ(i, x - o[0], y - o[1], z(x, y)); } g.computeVertexNormals(); return g;
}
function slab(x0, y0, x1, y1, z, thick) { // the top of the board, with its edges
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, thick).translate((x0 + x1) / 2, (y0 + y1) / 2, z - thick / 2), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) + (abs(N.getX(i)) > 0.5 ? P.getZ(i) : 0), P.getY(i) + (abs(N.getY(i)) > 0.5 ? P.getZ(i) : 0)); return g;
}
export const SCALE = 7.5, ORIGIN = [24, 5 - 5.6 / SCALE]; // the hem of the forepart runs through the close-up of the cutting: its chalk line lies 5.6 yarns up
export function board(c) {
  const L = lie(), w = weave(c), scene = new THREE.Group(), all = new THREE.Group(); all.scale.setScalar(SCALE); all.position.set(-ORIGIN[0] * SCALE, -ORIGIN[1] * SCALE, 0.2); all.updateMatrix(); scene.add(all);
  const share = { ...LIGHT, uM: { value: new THREE.Matrix3().set(1, 0, 0, 0, 0, 1, 0, 1, 0) }, uSilk: { value: new THREE.Vector3(...linear(c.silk)) }, ...w.own, uYarn: { value: 1 / SCALE }, uBand: { value: new THREE.Vector2(1e6, 2e6) }, uShear: { value: 0 }, uGape: { value: 1 }, uD: { value: L.map }, uInk: { value: L.ink }, uChalk: { value: 0 }, uCut: { value: 0 }, uFront: { value: LONG }, uDown: { value: new Array(9).fill(0) }, uAt: { value: new THREE.Vector2(...ORIGIN) } };
  const make = (g, kind, id = -1, F = FRAG, cast = true) => { const uniforms = { ...share, uKind: { value: kind }, uId: { value: id } }, o = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: F, side: THREE.DoubleSide, alphaToCoverage: F === FRAG })); o.name = `table ${kind}`; o.frustumCulled = false; o.renderOrder = 5;
    if (cast) o.userData.depth = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: F === FRAG ? `varying vec2 vB; ${HEAD} void main(){ trim(vB); gl_FragColor=vec4(1.); }` : 'void main(){ gl_FragColor=vec4(1.); }', side: THREE.DoubleSide }); all.add(o); return o; };
  const cloth = make(plane([0, 0, WIDE, LONG], 40, 90, ripple), 0), top = make(slab(-90, -60, 128, 222, -0.55, 5), 0, -1, WOOD, false); top.renderOrder = 6;
  const roll = (() => { const g = new THREE.CylinderGeometry(6.2, 6.2, WIDE + 1.6, 64, 1).rotateZ(PI / 2), U = g.attributes.uv, P = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < P.count; i++) U.setXY(i, ...(abs(n.getX(i)) > 0.5 ? [P.getY(i), P.getZ(i)] : [P.getX(i) + WIDE / 2, U.getX(i) * 39])); return make(g, 3); })();
  const rule = make(new THREE.BoxGeometry(3.2, 100, 0.5), 0, -1, RULE); { const U = rule.geometry.attributes.uv, P = rule.geometry.attributes.position; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) + 1.6, P.getY(i) + 50); } rule.position.set(79.6, 66, -0.25);
  // what else lies on the board: shears, two pieces of chalk, a tape
  const tool = (g, kind, x, y, z, a = 0) => { const o = make(g, kind, -1, TOOL); o.position.set(x, y, z - 0.55); o.rotation.z = a; return o; };
  for (const [k, a] of [[1, 1.28], [-1, 1.62]]) { const f = P => P.map(([x, y]) => [x, y * k]); tool(solid(poly(...f([[-3, -0.2], [-1.5, -1.3], [3, -1.35], [17.5, 0.1], [17.2, 0.45], [2, 0.8], [-3, 0.9]])), 0.3, 0.08), 0, 89, 143, k > 0 ? 0.55 : 0.12, a); tool(solid([poly(...f([[-2.4, -0.6], [-2.4, 0.8], [-8.4, 3], [-8.8, 1.6]])), bow(-12, 3.4 * k, 4.6, k > 0 ? 2.7 : 2.4, 0.95, -0.24 * k)], 0.7, 0.14), 1, 89, 143, k > 0 ? 0.35 : 0.2, a); }
  tool(solid(poly([-2.6, -1.6], [2.6, -1.6], [1.7, 1.7], [-1.7, 1.7]), 0.5, 0.12), 2, -8, 84, 0.12, 0.5); tool(solid(poly([-2.6, -1.6], [2.6, -1.6], [1.7, 1.7], [-1.7, 1.7]), 0.5, 0.12), 2, -12, 91, 0.12, -0.9);
  { const M = 160, at = t => [-10 + 4.2 * sin(t * 5.2) - 3 * t, 2 + 66 * t + 3 * sin(t * 9)], g = new THREE.PlaneGeometry(1, 1, M, 1), P = g.attributes.position, U = g.attributes.uv, run = [0]; for (let i = 1; i <= M; i++) { const a = at((i - 1) / M), b = at(i / M); run.push(run[i - 1] + hypot(b[0] - a[0], b[1] - a[1])); }
    for (let i = 0; i < P.count; i++) { const c = i % (M + 1), s = i > M ? 1 : -1, t = c / M, a = at(t - 0.002), b = at(t + 0.002), l = hypot(b[0] - a[0], b[1] - a[1]), p = at(t); P.setXYZ(i, p[0] - (b[1] - a[1]) / l * s * 0.95, p[1] + (b[0] - a[0]) / l * s * 0.95, 0.1); U.setXY(i, s, run[c]); } g.computeVertexNormals(); tool(g, 3, 0, 0, 0); }
  const cut = [], paper = []; NAMES.forEach((n, id) => { const B = L.box[id], m = L.mid[id], b = [max(0, B[0] - 2), max(0, B[1] - 2), min(WIDE, B[2] + 2), min(LONG, B[3] + 2)]; const a = make(plane(b, 14, 26, (x, y) => ripple(x, y), m), 1, id), p = make(card(outline(PIECES[n]), m), 2, id); cut.push(a); paper.push(p); });
  const turn = NAMES.map((_, i) => (hash(i, 3) - 0.5));
  const apart = (i, k) => { const m = L.mid[i]; return [m[0] + (m[0] - 38) * 0.17 * k, m[1] + (m[1] - 82) * 0.1 * k, k * (4.5 + 3 * hash(i, 9))]; };
  return { scene, update() {}, dispose() { w.dispose(); },
    // open: how far the roll has gone; lay, lift: the paper comes down and goes away; chalk; cut: 1 once the shears are through; part: the pieces come away
    stage({ open = 1, lay = 0, lift = 0, chalk = 0, cut: done = false, part = 0, shear = null, gape = 1, band = null, fine = true }) {
      const f = mix(34, 176, open); share.uYarn.value = fine ? 1 / 16 : 1 / SCALE; share.uShear.value = shear ?? 0; share.uGape.value = gape; share.uBand.value.set(...(band ?? [1e6, 2e6])); roll.visible = top.visible = !band; share.uFront.value = f; roll.position.set(WIDE / 2, f, 6.1); roll.rotation.x = -f / 6.2; share.uChalk.value = chalk; share.uCut.value = done ? 2 : shear !== null ? 1 : 0;
      cut.forEach((o, i) => { o.visible = done || shear !== null; const k = smooth(0.06 * i / 8, 0.75 + 0.25 * i / 8, part), p = apart(i, k); o.position.set(...p); o.rotation.set(0.05 * turn[i] * k, 0.09 * turn[(i + 3) % 9] * k, 0.12 * turn[i] * k); });
      paper.forEach((o, i) => { const a = smooth(i * 0.075, i * 0.075 + 0.4, lay), b = smooth(i * 0.05, i * 0.05 + 0.6, lift), m = L.mid[i], s = m[0] < 38 ? -1 : 1; o.visible = a > 0 && b < 1; share.uDown.value[i] = smooth(0.82, 1, a) * (1 - smooth(0, 0.12, b)); const up = 1 - a + b; o.position.set(m[0] + s * 170 * (1 - a) ** 1.5 + s * 200 * b, m[1] + 40 * (1 - a), 46 * sin(min(1, up) * PI / 2)); o.rotation.set(0.5 * up * turn[i], s * 0.55 * up, turn[i] * 1.4 * up); });
    },
    view(name, asp) { const [w, h, x, y, yaw, tilt] = (asp >= 1 ? { cloth: [172, 128, 42, 104, 58, 46], pattern: [166, 108, 38, 82, 87, 12], apart: [186, 119, 41.5, 85, 78, 24], leave: [128, 112, 44, 100, 21, 14] } : { cloth: [104, 178, 40, 92, 14, 40], pattern: [108, 170, 38.5, 82, 0, 8], apart: [108, 198, 38.5, 86, -10, 20], leave: [112, 178, 44, 96, 21, 14] })[name], size = max(h * min(1, asp), w / max(1, asp)) * SCALE, at = [(x - ORIGIN[0]) * SCALE, (y - ORIGIN[1]) * SCALE, 0]; return { at, focus: at, yaw, tilt, size, ap: name === 'pattern' ? 0.003 : 0.008, ex: 1.25, light: [-0.62, 0.42, 0.62] }; },
    marks: (n, asp) => (n === 2 ? [['roll', [30, 176, 12.2]], ['selvedge', [WIDE - 0.5, 128, 0]]] : n === 4 ? [['inlay', 'facing', [61.4, 118]], ['chalk', 'forepart', [6.6, 45]]].map(([n, of, q]) => { const i = NAMES.indexOf(of), p = apart(i, 1), m = L.mid[i]; return [n, [q[0] + p[0] - m[0], q[1] + p[1] - m[1], p[2]]]; }) : NAMES.map((n, i) => { const [a, ...via] = (asp >= 1 ? WIDELY : TALLY)[n] || [[PIECES[n][0] + SPOT[n][0], PIECES[n][1] + SPOT[n][1]]]; return [n, [...a, 0.5], share.uDown.value[i], via.map(q => [...q, 0.5])]; })).map(([n, p, on = 1, via = []]) => { const put = p => p.map((v, k) => (k < 2 ? v - ORIGIN[k] : v) * SCALE); return [n, put(p), on, via.map(put)]; }) };
}
