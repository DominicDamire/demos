// The living blue viper.  Its light is baked (tools/snake/viper_*.py, packed by viper_pack.sh into live/viper/), so the animal and its lamps stand still and the eye walks round them.
// The neck is bent along its middle line on the graphics chip: every section turns a little more than the one behind it, so nothing tears and no piece is stretched. The head is the end of that line and stays whole.
import { SHARED, program, gunzip } from './gl.js';
import { LAMPS } from './bracelet.js';
const { sin, cos, min, max, PI, hypot, atan2, exp, abs, round, tan, random } = Math, RAD = PI / 180;
const clamp = (v, a, b) => min(b, max(a, v)), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = hypot(...a) || 1; return a.map(v => v / l); };
const about = (v, k, a) => { const c = cos(a), s = sin(a), x = cross(k, v), d = dot(k, v) * (1 - c); return v.map((q, i) => q * c + x[i] * s + k[i] * d); }, UP = [0, 0, 1];

// ---- how far it may go: degrees from the way it rests (looking left, a little towards the reader). tests/viper.test.mjs walks through all of it
export const YAW = [-34, 104], PITCH = [-12, 10], RISE = [-4, -2], FREE = 98, TRAIL = .62, LAG = 16;
/** how the neck goes with the head: down with it, and a little down too when it looks up, so the head stays in the picture */
export const lift = nod => nod < 0 ? nod / PITCH[0] * RISE[0] : nod / PITCH[1] * RISE[1];
/** keeps any wish inside the limits */
export const limit = (turn, nod) => [clamp(turn, ...YAW), clamp(nod, ...PITCH)];
/** the thick part of the neck follows the head, never far from its share of the turn */
export const follow = (lead, trail) => clamp(trail, TRAIL * lead - LAG, TRAIL * lead + LAG);
/** line: live/viper/line.json. lead: where the head has turned, trail: where the neck behind it is still; nod: the head tips, rise: the neck lifts and the head stays level; swing: the neck goes aside and comes back.
    Gives for every step of the free line where its middle is and how it is turned: [x, y, z, yaw, pitch] */
export function pose({ C, T0, O0 }, { lead = 0, trail = TRAIL * lead, nod = 0, rise = 0, swing = 0 } = {}) {
  const across = unit(cross(O0, T0)), out = new Array(FREE + 1), turn = s => { const w = 1 - ss(2.7, 9.6, s), h = 1 - ss(2.7, 7.4, s), q = clamp((s - 2.7) / 6.9, 0, 1), g = sin(PI * q) ** 2; return [(w * trail + h * (lead - trail) + swing * sin(2 * PI * q) * sin(PI * q)) * RAD, ((1 - ss(2.7, 6.2, s)) * nod + g * rise) * RAD]; };
  out[FREE] = [...C[FREE], 0, 0];
  for (let i = FREE - 1; i >= 0; i--) { const [y, p] = turn(i / 10 + .05), d = about(about(sub(C[i], C[i + 1]), across, p), UP, y); out[i] = [...add(out[i + 1].slice(0, 3), d), ...turn(i / 10)]; }
  out.across = across; return out;
}
/** a point of the head, moved with it */
export const carried = (line, now, p, direction = false) => { const [x, y, z, a, b] = now[0], r = about(about(direction ? p : sub(p, line.C[0]), now.across, b), UP, a); return direction ? r : add(r, [x, y, z]); };

// ---- what the chip draws
const TOP = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
`, LU = `uniform vec3 Lc[5],Lx[5],Ly[5],Ln[5],Lw[5];uniform vec2 Lh[5];uniform vec3 eye;const vec3 KEY=vec3(1.,.93,.83);float schlick(float c,float f){return f+(1.-f)*pow(1.-clamp(c,0.,1.),5.);}
`, BEND = `uniform mat4 M;uniform sampler2D line;uniform vec3 across;
mat3 spin(vec3 k,float a){float c=cos(a),s=sin(a),d=1.-c;return mat3(c+k.x*k.x*d,k.x*k.y*d+k.z*s,k.x*k.z*d-k.y*s,k.x*k.y*d-k.z*s,c+k.y*k.y*d,k.y*k.z*d+k.x*s,k.x*k.z*d+k.y*s,k.y*k.z*d-k.x*s,c+k.z*k.z*d);}
void bend(float s,out vec3 c0,out vec3 c,out mat3 F){float q=clamp(s*10.,0.,329.99);int i=int(q);float f=q-float(i);vec4 a=mix(texelFetch(line,ivec2(i,0),0),texelFetch(line,ivec2(i+1,0),0),f),b=mix(texelFetch(line,ivec2(i,1),0),texelFetch(line,ivec2(i+1,1),0),f);c0=a.xyz;c=b.xyz;F=spin(vec3(0,0,1),a.w)*spin(across,b.w);}
`;
const VS = TOP + BEND + `layout(location=0) in vec3 at;layout(location=1) in float far;layout(location=2) in vec2 spot;uniform float breath;out vec3 P,P0;out vec2 uv;out float bark;out mat3 F;
void main(){P=P0=at*10.;uv=spot;float s=far*41.;bark=step(40.5,s);F=mat3(1.);if(bark<.5){vec3 c0,c;bend(s,c0,c,F);P=c+F*(P0-c0)*(1.+breath*smoothstep(5.,10.,s)*smoothstep(25.,18.,s));}gl_Position=M*vec4(P,1.);}`;
// the look of tools/snake/viper_still.html, line for line; new is only what happens to light that was baked where the piece no longer is
const FS = TOP + SHARED + LU + LAMPS + `uniform sampler2D light,normals,colour;in vec3 P,P0;in vec2 uv;in float bark;in mat3 F;out vec4 o;uniform mat4 M;uniform sampler2D heat,who;
vec2 lit(vec3 p,vec3 n){vec2 e=vec2(.5+.25*n.z,.15);for(int i=0;i<4;i++){vec3 v=Lc[i]-p;float d=dot(v,v);v/=sqrt(d);float a=4.*Lh[i].x*Lh[i].y*clamp(dot(n,v)*.85+.15,0.,1.)*max(-dot(v,Ln[i]),0.)/d;e+=a*vec2(Lw[i].x+.6*Lw[i].z,Lw[i].y);}return e;}
void main(){
 vec4 a=texture(light,uv,-.4);vec3 m=texture(normals,uv,-.6).xyz*2.-1.;float len=clamp(length(m),.2,1.);vec3 col=pow(texture(colour,uv,-.5).rgb,vec3(2.2)),n0=m/len,n=normalize(F*n0),V=normalize(P-eye),geo=normalize(cross(dFdx(P),dFdy(P)));
 vec2 L=pow(a.rg,vec2(2.2))*2.;float form=pow(texture(light,uv,4.5).r,2.2)*2.,nv=max(-dot(n,V),0.);
 if(distance(P,P0)>.03){vec2 q=mix(vec2(1.),clamp(lit(P,n)/lit(P0,n0),.45,2.2),smoothstep(.03,.3,distance(P,P0)));L*=q;form*=q.r;}
 vec3 R=reflect(V,n);float rough=clamp((1.-len)/len,0.,1.),open=smoothstep(.05,.75,a.b)*smoothstep(-.25,.15,dot(R,geo)),a2=mix(.21,.36,bark)+rough*.8;
 vec3 sp=lamps(P,R,a2,5)*open*schlick(nv,.05)*vec3(smoothstep(.03,.5,L.r),smoothstep(.03,.5,L.g),1.);sp*=smoothstep(.02,.07,col.g);float g=L.g+min(sp.g,1.1),b=min(sp.r+.8*sp.b,1.6);L=min(L,vec2(1.3,2.2));form=mix(form,L.r,bark);
 L.r=pow(min(max(L.r,1e-4)/max(form,.02),20.),.72)*form*mix(.42,1.,smoothstep(.04,.75,form))*mix(.68,1.,smoothstep(-.75,.35,n.z));
 vec3 cool=vec3(.42,.62,.78),c=col*L.r*mix(vec3(.80,.90,1.),KEY,smoothstep(.02,.5,L.r))*1.22+g*cool*(col*1.1+.02)*.42*(1.-.75*bark)+b*KEY*(.25+col*1.2)*(1.-.55*bark)+col*mix(.035,.06,1.-bark)*mix(vec3(.55,.85,1.15),vec3(1.),open)*(.35+.65*a.b);
 if(bark<.5){vec4 w=texture(who,uv);vec4 q=M*vec4(P+F*((w.rgb-.5)*3.),1.);float id=clamp((w.a-.1)/.9,0.,1.),h=texture(heat,q.xy/q.w*.5+.5).r,G=smoothstep(.10+.46*id,.16+.46*id,h);if(G>0.){vec3 s=lamps(P,R,.20+rough*.6,5);float k=min(dot(s,vec3(1.,.35,.8))*open*smoothstep(.03,.5,L.r)*.9,2.6)+L.r*.16;c=mix(c,k*vec3(1.,.555,.165)*(.62+.50*k/(1.+k))+G*(1.-G)*vec3(.5,.3,.1)+L.g*cool*vec3(.3,.2,.1),G);}}   // the chameleon's touch of gold (gl.js); the warmth is asked for at the middle of the scale, so that a scale turns whole
 o=finish(c);}`;
const EV = TOP + `uniform mat4 M;uniform vec3 ec;uniform float er;layout(location=0) in vec3 at;out vec3 P;void main(){P=ec+at*er;gl_Position=M*vec4(P,1.);}`;
const EF = TOP + SHARED + LU + LAMPS + `uniform vec3 ec,eu,el;in vec3 P;out vec4 o;void main(){vec3 n=normalize(P-ec),V=normalize(P-eye),s=cross(el,eu);float u=dot(n,eu),v=dot(n,s),w=max(dot(n,el),0.);
 vec2 q=vec2(u,v)-.16*vec2(dot(V,eu),dot(V,s))*w;float r=length(q),an=atan(q.y,q.x),slit=smoothstep(.0,.05,abs(q.y)-.085*sqrt(max(1.-pow(q.x/.60,2.),0.))+step(.60,abs(q.x))),fib=vn(vec3(an*9.,r*5.,1.))*.6+vn(vec3(an*26.,r*9.,4.))*.4;
 vec3 iris=mix(vec3(.10,.009,.005),vec3(.34,.030,.010),smoothstep(.25,.85,fib)*smoothstep(.95,.30,r));iris*=mix(.35,1.,smoothstep(.98,.72,r));iris=mix(vec3(.30,.07,.018),iris,smoothstep(.0,.05,abs(q.y)-.095));iris=mix(vec3(.003),iris,slit);
 vec3 l=lamps(P,n,.9,5);float k=(l.r+.6*l.b)*.55+.10*l.g,lid=smoothstep(1.02,.50,length(vec2(u,v)))*mix(.35,1.,smoothstep(.75,.15,u));vec3 R=reflect(V,n),sp=lamps(P,R,.05,5)*schlick(-dot(n,V),.045);o=finish(iris*(k+.10)*lid*1.6+min(sp.r+.8*sp.b+.25*sp.g,1.8)*KEY*smoothstep(.1,.5,lid)*.9);}`;
// the tongue (viper_tongue.py) lies straight in the head's own room: pulled back into it, slid out through the notch of the lip, curled only once it is outside, its two tips together until then
const TV = TOP + BEND + `layout(location=0) in vec3 at;layout(location=1) in vec3 run;uniform mat3 room;uniform vec3 root,way,up;uniform vec4 tongue;uniform float fat;out vec3 P,N;out float along_;
void main(){float u=run.x,len=tongue.z,a=run.x*len-tongue.x,s=max(a-tongue.w,0.),k=tongue.y,t=k*s;vec3 p=at*2.,mid=root+way*u*len,off=p-mid;float side=off.x,high=dot(off,up),grow=1.+(fat-1.)*smoothstep(-.05,.09,a),kind=run.z*2.-1.,w=6.2831853*run.y;if(abs(kind)>.5){float c=kind*.0125,apart=side-c;side=c+apart*mix(.0,1.,smoothstep(.02,.34,s))+cos(w)*.008*(1.-smoothstep(.02,.34,s));}
 vec3 d=way*cos(t)+up*sin(t),y=up*cos(t)-way*sin(t),c=root+way*min(a,tongue.w)+(abs(k)<.001?way*s:(way*sin(t)+up*(1.-cos(t)))/k);P=c+(vec3(1,0,0)*(side+cos(w)*.006)+y*(high+sin(w)*.004))*grow;N=vec3(1,0,0)*cos(w)*.5+y*sin(w);
 vec3 c0,c1;mat3 F;bend(0.,c0,c1,F);P=c1+F*(room*P);N=normalize(F*(room*N));along_=u;gl_Position=M*vec4(P,1.);}`;
const TF = TOP + SHARED + LU + LAMPS + `uniform vec3 base,tip;in vec3 P,N;in float along_;out vec4 o;void main(){vec3 V=normalize(P-eye),n=normalize(N);n=normalize(n-V*max(dot(n,V)+.02,0.));vec3 l=lamps(P,n,.9,5),s=lamps(P,reflect(V,n),.3,5)*schlick(max(-dot(n,V),.45),.05);float k=l.r+.7*l.b+.35*l.g;o=finish(mix(base,tip,smoothstep(.12,.55,along_))*(k*.75+.10)+min(s.r+s.b+.5*s.g,1.2)*KEY*.10);}`;

// ---- the hiss: filtered noise, made on the spot, only after the reader has pressed something
export function hisser() {
  let ac = null, noise = null, on = true;
  const wake = () => { if (!on) return; ac ??= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); if (!noise) { noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1; } };
  for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, wake, { passive: true });
  return { get on() { return on; }, get state() { return ac?.state ?? 'none'; }, set(v) { on = v; if (v) wake(); else ac?.suspend(); },
    play(long = 1) { if (!on || ac?.state !== 'running' || !noise) return false; const t = ac.currentTime, s = ac.createBufferSource(), b = ac.createBiquadFilter(), h = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = 'bandpass'; b.frequency.setValueAtTime(4800, t); b.frequency.linearRampToValueAtTime(6400, t + long); b.Q.value = .8; h.type = 'highpass'; h.frequency.value = 2600;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.022, t + .18 * long); g.gain.linearRampToValueAtTime(.014, t + .6 * long); g.gain.linearRampToValueAtTime(0, t + long); s.connect(b).connect(h).connect(g).connect(ac.destination); s.start(t, random() * .8, long + .05); return true; } };
}

const AT = [-2.3, .5, -.35], FAR = 20, LOW = 4.5;       // where the eye looks, from how far, how high (the approved still)
/** the eye: spin in degrees round the animal, aspect of the picture */
export function camera(spin, asp, { at = AT, low = LOW, wide = max(9.75, 7.4 * asp), far = FAR, shift = [0, 0] } = {}) {
  const a = (48 + spin) * RAD, e = low * RAD, z = [cos(a) * cos(e), sin(a) * cos(e), sin(e)], x = unit(cross(UP, z)), y = cross(z, x), f = 2 * far / wide, n_ = far - 12, r_ = far + 14, eye = add(at, z, far);
  const p = [f, f * asp], A = -(r_ + n_) / (r_ - n_), B = -2 * r_ * n_ / (r_ - n_), M = []; for (let c = 0; c < 3; c++) M.push(x[c] * p[0] - z[c] * shift[0], y[c] * p[1] - z[c] * shift[1], A * z[c], -z[c]); M.push(-dot(x, eye) * p[0] + dot(z, eye) * shift[0], -dot(y, eye) * p[1] + dot(z, eye) * shift[1], -A * dot(z, eye) + B, dot(z, eye));
  return { M, eye, x, y, z, half: [1 / p[0], 1 / p[1]], see: q => { const d = sub(q, eye), k = -dot(d, z); return [dot(d, x) * p[0] / k, dot(d, y) * p[1] / k, k]; } };
}

/** how far the head comes towards the edge of the picture: 1 touches it */
export const edge = (line, now, c) => max(...[0, 5, 10, 15, 20, 40, 60].map(i => { const [x, y, k] = c.see(now[i]), r = line.r[i]; return max(abs(x) + r / k / c.half[0], abs(y) + r / k / c.half[1]); }));
/** the eye never steps back: instead, for every turn of the whole animal, how far the head may go and stay in the picture. Worked out once for a shape of screen; gives (spin) => [least, most] */
export function room(line, asp) {
  const N = 48, step = 360 / N, leads = []; for (let l = YAW[0]; l <= YAW[1]; l += 4.6) leads.push(l); const poses = leads.flatMap(lead => [[0, -4], [0, 4], [PITCH[1], 0]].map(([nod, swing]) => pose(line, { lead, nod, rise: lift(nod), swing }))), zero = leads.findIndex(l => l > 0);
  const raw = Array.from({ length: N }, (_, k) => { const c = camera(k * step, asp), ok = leads.map((_, i) => [0, 1, 2].every(j => edge(line, poses[i * 3 + j], c) < .975)); let a = zero, b = zero; while (a && ok[a - 1]) a--; while (b < leads.length - 1 && ok[b + 1]) b++; return [leads[a], leads[b]]; });
  const calm = raw.map((_, k) => [0, 1].map(e => (e ? min : max)(...raw.map((v, j) => { const d = min((j - k + N) % N, (k - j + N) % N) * step * 1.6; return v[e] + (e ? d : -d); }))));      // no cliffs: a hand turning it slowly moves the head slowly
  return spin => { const q = ((spin / step) % N + N) % N, i = q | 0, f = q - i; return [0, 1].map(e => calm[i][e] * (1 - f) + calm[(i + 1) % N][e] * f); };
}

export async function start(canvas, { small = false, still = false, base = 'live/viper/', hiss = null } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' }); if (!gl) throw Error('no webgl2');
  const W = { spin: 0, aid: 0, lead: 0, trail: 0, nod: 0, rise: 0, swing: 0, look: [0, 0], out: 0, curl: 0, breath: 0, fps: 0, still: 0, go: 0, rest: 0, yaw: 0, slot: [0, 0, 1] }, whole = { spin: 0, aid: 0, lead: 0, trail: 0, nod: 0, rise: 0, swing: 0, breath: 0 }; let dirty = true, goal = null, goalAt = 0, box = canvas.getBoundingClientRect();
  // ---- the hand, listening before anything has loaded
  let held = null, run = 0, moved = 0;
  canvas.addEventListener('pointerdown', e => { if (e.button) return; held = { id: e.pointerId, x: e.clientX, t: e.timeStamp }; run = 0; canvas.setPointerCapture(e.pointerId); canvas.classList.add('held'); if (e.pointerType !== 'mouse') look(e); });
  const look = e => { goal = [(e.clientX - box.left) / box.width * 2 - 1, 1 - (e.clientY - box.top) / box.height * 2]; goalAt = performance.now() / 1000; dirty = true; wake(); };
  addEventListener('pointermove', e => { if (held?.id === e.pointerId) { const d = (e.clientX - held.x) * -260 / clamp(box.width, 320, 900), dt = max(1, e.timeStamp - held.t) / 1000; W.spin += d; run = .6 * run + .4 * d / dt; held.x = e.clientX; held.t = moved = e.timeStamp; dirty = true; wake(); } if (e.pointerType === 'mouse') look(e); }, { passive: true });
  const drop = e => { if (held?.id !== e.pointerId) return; held = null; canvas.classList.remove('held'); run = still || e.type === 'pointercancel' || e.timeStamp - moved > 90 ? 0 : clamp(run, -200, 200); wake(); }; canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop); document.documentElement.addEventListener('mouseleave', () => { goal = null; });
  canvas.addEventListener('keydown', e => { const k = { ArrowLeft: 12, ArrowRight: -12 }[e.key]; if (k) { e.preventDefault(); W.spin += k; dirty = true; wake(); } });

  // ---- what it is made of
  let bytes = 0; const get = async (n, as) => { const r = await fetch(base + n); if (!r.ok) throw Error(n + ' ' + r.status); const b = await r[as](); bytes += b.size ?? b.byteLength ?? 0; return b; }, pic = async n => createImageBitmap(await get(`${n}${small ? '-s' : ''}.avif`, 'blob'), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), bin = async n => gunzip(await get(n + '.bin.gz', 'arrayBuffer'));
  const parts = ['still', 'move'], kinds = ['light', 'normal', 'col'], make = program(gl), [line, rig, tg, studio, tongueBin, ...rest] = await Promise.all([get('line.json', 'json'), get('rig.json', 'json'), get('tongue.json', 'json'), fetch(base + '../studio.json').then(r => r.json()), bin('tongue'), ...parts.map(bin), ...parts.flatMap(p => kinds.map(k => pic(`${k}-${p}`)))]);
  const skin = make(VS, FS), ball = make(EV, EF), lick = make(TV, TF), an = gl.getExtension('EXT_texture_filter_anisotropic');
  const shape = b => { const u = new Uint8Array(b), [n, m] = new Uint32Array(b, 0, 2), v = new Uint16Array(n * 6), f = new Uint32Array(m); let at = 8; for (let c = 0; c < 6; c++) { for (let i = 0, a = 0; i < n; i++) v[i * 6 + c] = a += u[at + i] | u[at + n + i] << 8; at += 2 * n; } for (let i = 0, a = 0; i < m; i++) { const d = (u[at + i] | u[at + m + i] << 8 | u[at + 2 * m + i] << 16 | u[at + 3 * m + i] << 24) >>> 0; f[i] = a += d & 1 ? -((d + 1) / 2) : d / 2; } return [v, f]; };
  const put = (v, f, stride, ...a) => { const o = gl.createVertexArray(); gl.bindVertexArray(o); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); a.forEach(([n, t, off], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, t !== gl.FLOAT, stride, off); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, f, gl.STATIC_DRAW); gl.bindVertexArray(null); return { o, n: f.length }; };
  const S = gl.SHORT, H = gl.UNSIGNED_SHORT, shapes = parts.map((_, i) => shape(rest[i])), body = shapes.map(s => put(...s, 12, [3, S, 0], [1, H, 6], [2, H, 8])), tongue = put(...shape(tongueBin), 12, [3, S, 0], [3, H, 6]), globe = (() => { const v = [], f = [], N = 40; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const a = i / N * PI, b = j / N * 2 * PI; v.push(sin(a) * cos(b), sin(a) * sin(b), cos(a)); if (i < N && j < N) { const k = i * (N + 1) + j; f.push(k, k + 1, k + N + 2, k, k + N + 2, k + N + 1); } } return put(new Float32Array(v), new Uint32Array(f), 12, [3, gl.FLOAT, 0]); })();
  const upload = p => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, p); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, small ? 4 : 8); p.close(); return t; }, maps = rest.slice(2).map(upload);
  const n = line.C.length, strip = new Float32Array(n * 8), lineT = gl.createTexture(); line.C.forEach((c, i) => { strip.set(c, i * 4); strip.set(c, (n + i) * 4); }); gl.bindTexture(gl.TEXTURE_2D, lineT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n, 2, 0, gl.RGBA, gl.FLOAT, strip); for (const a of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, a, gl.NEAREST);
  const lam = studio.lamps.map(l => { const f = unit(sub(l.to, l.at)), y = unit(UP.map((u, i) => u - f[i] * f[2])); return { Lc: l.at, Ln: f, Ly: y, Lx: cross(f, y), Lh: [l.w / 2, l.h / 2], Lw: l.colour.map(c => c * l.power / (PI * l.w * l.h)) }; }), lamps = Object.fromEntries(Object.keys(lam[0]).map(k => [k, lam.flatMap(l => l[k])]));
  const ac = unit(cross(line.O0, line.T0)), skull = [ac, line.O0, line.T0].flatMap(v => v.map(x => x * line.scale)), REACH = tg.length - .23, LIP = .29;      // REACH: how far back it has to go to be wholly inside
  const aim = line.T0.map(v => -v), restYaw = atan2(aim[1], aim[0]) / RAD; let now = pose(line), cam = camera(0, 1.6);
  let free, shape_;
  const lens = () => { box = canvas.getBoundingClientRect(); const k = min(devicePixelRatio || 1, 2), w = max(1, round(box.width * k)), h = max(1, round(box.height * k)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } if (shape_ !== (shape_ = (w / h).toFixed(2))) free = room(line, w / h); dirty = true; };

  // ---- warmth: where the pointer has been, on a small grid, with the chameleon's numbers (gl.js, warm()). viper_touch.py says which spot belongs to which scale
  const HW = 72, HH = 44, hot = new Float32Array(HW * HH), hot8 = new Uint8Array(HW * HH), heat = gl.createTexture(), who = [], touch = { x: 0, y: 0, at: -9, on: false, hover: false, left: 0 }, fine = matchMedia('(hover:hover) and (pointer:fine)');
  const grid = () => { gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, heat); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, HW, HH, 0, gl.RED, gl.UNSIGNED_BYTE, hot8); }; grid(); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  Promise.all(parts.map(p => pic('scale-' + p))).then(a => { a.forEach((m, i) => { who[i] = upload(m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); }); dirty = true; wake(); }).catch(e => console.warn('no touch of gold', String(e)));       // without the map it only stays blue
  const feel = e => { touch.x = (e.clientX - box.left) / box.width; touch.y = 1 - (e.clientY - box.top) / box.height; touch.at = performance.now() / 1000; touch.on = true; wake(); }, cool = () => { touch.on = false; }, soft = { passive: true };
  addEventListener('pointermove', feel, soft); addEventListener('pointerdown', feel, soft); addEventListener('touchmove', e => feel(e.touches[0]), soft); addEventListener('touchend', cool, soft); addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') cool(); }); document.documentElement.addEventListener('mouseleave', cool);
  function warm(t, dt) {                                                                                                    // once it is on its way into the ring nothing is warmed any more, and what was warm cools as it goes
    const amt = who.length && W.go <= 0 && (t - touch.at < .25 || touch.on && fine.matches && t - touch.at < 1.2) ? 1 - W.still : 0; if (!amt && !touch.left) return false; const fall = exp(-dt / .75) ** (W.go > 0 ? 4 : 1), ar = box.width / box.height, rad = (small ? .16 : .115) * min(1, ar / .85); let top = 0;
    for (let j = 0, n = 0; j < HH; j++) for (let i = 0; i < HW; i++, n++) { let v = hot[n] * fall; if (amt) { const d = hypot(((i + .5) / HW - touch.x) * ar, (j + .5) / HH - touch.y) / rad; if (d < 1.6) v = max(v, amt * exp(-d * d * 1.5) * 1.15); } hot[n] = v; top = max(top, v); hot8[n] = min(255, v * 255); }
    touch.left = top > .02 ? top : 0; grid(); dirty = true; return true; }

  // ---- what it wants
  let t0 = 0, began = 0, pace = { aid: 0, lead: 0, trail: 0, nod: 0, rise: 0 }, wish = [0, 0], wander = [0, 0], turnAt = 0, flick = -1, flickAt = 2.5, flicked = -9, near = false;
  const head = () => cam.see(carried(line, now, line.C[6]));
  function want(t) {                                                                                                       // [turn, nod, how much the whole animal helps]
    const [lo, hi] = free(W.spin + W.aid), low = max(lo, YAW[0]), high = min(hi, YAW[1]);
    if (goal && (matchMedia('(hover:hover)').matches || t - goalAt < 5)) {                                                // pointer at the left: it looks left, in the middle: at the reader, at the right: right; as if the animal had not helped yet
      const mid = 35, y = ((48 + W.spin + 84 * clamp(goal[0], -1, 1) - restYaw - mid + 540) % 360 + 360) % 360 - 180, back = ss(178, 125, abs(y)), full = y + mid, help = still ? 0 : -clamp(full - clamp(full, YAW[0], 84), -38, 38) * back;
      return [clamp((full + W.aid) * back + wish[0] * (1 - back), low, high), clamp((goal[1] - .5) * 20, ...PITCH), help]; }
    if (still) return [clamp(0, low, high), 0, 0]; if (t > turnAt) { turnAt = t + 3 + 3.5 * random(); wander = canvas.width < canvas.height ? [14 + random() * 42, -6 + random() * 14] : [-22 + random() * 74, -8 + random() * 18]; } return [clamp(wander[0], low, high), wander[1], 0]; }
  const spring = (k, to, w, dt) => { const a = w * w * (to - W[k]) - 2 * w * pace[k]; pace[k] += a * dt; W[k] += pace[k] * dt; };                      // soft start, soft stop, never past the mark
  function step(t) {
    const dt = clamp(t - t0, .001, .034); t0 = t; began ||= t; const w = want(t), e = 1 - exp(-dt * 5); wish = wish.map((v, i) => v + clamp((w[i] - v) * e, -42 * dt, 42 * dt)); if (!held && abs(run) <= 3) spring('aid', w[2], .9, dt); else pace.aid = 0;
    spring('lead', wish[0], 2.6, dt); spring('trail', TRAIL * W.lead, 3.4, dt); W.trail = follow(W.lead, W.trail); { const [lo, hi] = free(W.spin + W.aid), l = clamp(W.lead, lo, hi); if (l !== W.lead) { W.lead = l; pace.lead = 0; } } spring('nod', wish[1], 2.2, dt); spring('rise', lift(wish[1]), 1.5, dt); const q = 1 - exp(-dt * 10); W.look = [W.look[0] + (clamp((w[0] - W.lead) * .22, -9, 9) - W.look[0]) * q, W.look[1] + (clamp((w[1] - W.nod) * .3, -5, 5) - W.look[1]) * q];
    if (still) { W.out = 0; return abs(pace.lead) + abs(pace.trail) + abs(pace.nod) + abs(pace.rise) + abs(pace.aid) + abs(w[0] - W.lead) > .05; }
    W.swing = 2.6 * sin(t * .47) + 1.5 * sin(t * .83 + 1); W.breath = .017 * (sin(t * 1.35) + .25 * sin(t * 2.7 + .6));
    const h = head(), close = goal && hypot((goal[0] - h[0]) * box.width / 2, (goal[1] - h[1]) * box.height / 2) < 120; if (close && !near && flick < 0) flickAt = min(flickAt, max(t, flicked + 1.6) - began); near = close; if (flick < 0 && t - began > flickAt) { flick = t; hiss?.play(1.25); } 
    if (flick >= 0) { const k = t - flick; if (k > 1.25) { flick = -1; flicked = t; flickAt = t - began + 4 + 5 * random(); W.out = 0; } else { W.out = ss(0, .2, k) * (1 - ss(1.02, 1.25, k)); W.curl = .35 - 1.35 * sin((k - .12) * 2 * PI * 3) * ss(.1, .3, k) * (1 - ss(.9, 1.15, k)); } } return true; }

  let gold = null;                                                                                                        // viper-ring.js, once it has come
  function draw() {
    // before it leaves the branch it comes to rest: W.still goes to 1 with the page, and nothing of its own movement is left
    const k = 1 - W.still, asp = canvas.width / canvas.height, L = { ...W, look: W.look.map(v => v * k), out: W.out * k }; for (const a in whole) L[a] = W[a] * k; const spin = L.spin = (W.spin - 360 * round(W.spin / 360)) * k + 360 * round(W.spin / 360); now = pose(line, L); cam = gold && W.go > 0 ? camera(0, asp, gold.look(W.go, W.rest, asp, W.slot)) : camera(spin + L.aid, asp); now.forEach((p, i) => { strip[i * 4 + 3] = p[3]; strip.set(p.slice(0, 3), (n + i) * 4); strip[(n + i) * 4 + 3] = p[4]; });
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, lineT); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, 2, gl.RGBA, gl.FLOAT, strip);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    const use = ({ p, u }) => { gl.useProgram(p); gl.uniformMatrix4fv(u.M, false, cam.M); gl.uniform3fv(u.eye, cam.eye); if (u.line) gl.uniform1i(u.line, 3); if (u.heat) { gl.uniform1i(u.heat, 6); gl.uniform1i(u.who, 7); } if (u.across) gl.uniform3fv(u.across, now.across); for (const k in lamps) if (u[k]) gl[k === 'Lh' ? 'uniform2fv' : 'uniform3fv'](u[k], lamps[k]); return u; }, show = s => { gl.bindVertexArray(s.o); gl.drawElements(gl.TRIANGLES, s.n, gl.UNSIGNED_INT, 0); };
    if (gold && W.go > 0) { gold.draw(W, cam, use, skin, ball, globe); gl.bindVertexArray(null); dirty = false; return; }
    let u = use(skin); gl.uniform1f(u.breath, L.breath); ['light', 'normals', 'colour'].forEach((k, i) => gl.uniform1i(u[k], i)); parts.forEach((_, p) => { for (let i = 0; i < 3; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, maps[p * 3 + i]); } gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, who[p] ?? null); show(body[p]); });
    u = use(ball); for (const e of rig.eyes) { const turn = v => carried(line, now, about(about(v, now.across, L.look[1] * RAD), UP, L.look[0] * RAD), true), l = unit(turn(e.look)), up = turn(e.up); gl.uniform3fv(u.ec, carried(line, now, e.c)); gl.uniform1f(u.er, e.r); gl.uniform3fv(u.el, l); gl.uniform3fv(u.eu, unit(add(up, l, -dot(up, l)))); show(globe); }
    if (L.out > .01) { u = use(lick); gl.uniformMatrix3fv(u.room, false, skull); for (const k of ['root', 'way', 'up']) gl.uniform3fv(u[k], tg[k]); gl.uniform3fv(u.base, [.085, .004, .008]); gl.uniform3fv(u.tip, [.006, .004, .006]); gl.uniform1f(u.fat, canvas.width < canvas.height ? 2.9 : 2.1); gl.uniform4f(u.tongue, (1 - L.out) * REACH, W.curl, tg.length, LIP); show(tongue); }
    gl.bindVertexArray(null); dirty = false; }

  // ---- the clock: runs only while the picture is on the screen and something moves
  let seen = true, asleep = false, hand = false, raf = 0, ticks = 0, from = 0;
  const frame = ms => { raf = 0; if (!seen || asleep || document.hidden || hand || gl.isContextLost()) return; const t = ms / 1000, dt = clamp(t - t0, .001, .05); if (!held && abs(run) > 3) { W.spin += run * dt; run *= exp(-dt / .5); dirty = true; } const glow = warm(t, dt), busy = (W.go > 0 ? (t0 = t, false) : step(t)) || glow; if (busy || dirty) draw(); if (ticks++ === 60) { W.fps = 60000 / (ms - from); ticks = 1; } if (ticks === 1) from = ms; if (busy || held || abs(run) > 3) raf = requestAnimationFrame(frame); };
  function wake() { if (!raf && cam && seen && !asleep && !document.hidden && !hand) { ticks = 0; raf = requestAnimationFrame(frame); } }
  new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; wake(); }).observe(canvas); document.addEventListener('visibilitychange', wake); new ResizeObserver(() => { lens(); if (hand) draw(); wake(); }).observe(canvas); addEventListener('scroll', () => { box = canvas.getBoundingClientRect(); }, { passive: true }); lens(); draw(); wake();
  // ponytail: a lost graphics context leaves the last picture until the page is opened again; rebuild here if phones show it
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  /** for pictures and tests: hold(state) stops the clock and shows that state, hold(null) lets it live again */
  return { W, line, gl, async gild() { const { ring } = await import('./viper-ring.js'); gold = await ring({ gl, make, put, shape, get, pic, bin, parts, shapes, maps, upload, rig, studio, TOP, SHARED, LAMPS, FS, who, show: s => { gl.bindVertexArray(s.o); gl.drawElements(gl.TRIANGLES, s.n, gl.UNSIGNED_INT, 0); } }); dirty = true; wake(); },
    /** the page says how far it is: { still, go, rest, yaw, slot } */
    set(s) { for (const k in s) if (String(W[k]) !== String(s[k])) { W[k] = s[k]; dirty = true; } if (dirty) wake(); }, bytes: () => bytes, running: () => !!raf, warmth: () => touch.left, sleep(v) { if (asleep !== v) { asleep = v; wake(); } }, head, flick() { flickAt = 0; }, hold(s) { hand = !!s; if (s) { Object.assign(W, { spin: 0, aid: 0, lead: 0, trail: TRAIL * (s.lead ?? 0), nod: 0, rise: 0, swing: 0, look: [0, 0], out: 0, curl: .35, breath: 0 }, s); lens(); draw(); } else wake(); },
    timed(k = 60) { const b = new Uint8Array(4), t = performance.now(); for (let i = 0; i < k; i++) { W.spin += 3; draw(); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); return (performance.now() - t) / k; } };
}
