// One renderer, one room: the whole animal is a single live mesh (tools/live.py makes live/*) and its tail is the bracelet's own (bracelet.js).  The skin has one square of baked light; the lamps' reflections,
// the turning head and eyes, the tail's curling, the touch that turns scales to gold and the change of stone are worked out as you look.  Where the tail has turned to gold bracelet.js draws it, scale by scale.
import { STONES, walk, lens, linear, nextJob, leave, mul, unit3, cross3, sub3, dot3, flip } from './core.mjs';
import { bracelet, LAMPS } from './bracelet.js';
const NOISE = `float hash(float n){return fract(sin(n*91.17)*4375.85);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float n=dot(i,vec3(1.,57.,113.));
return mix(mix(mix(hash(n),hash(n+1.),f.x),mix(hash(n+57.),hash(n+58.),f.x),f.y),mix(mix(hash(n+113.),hash(n+114.),f.x),mix(hash(n+170.),hash(n+171.),f.x),f.y),f.z);}`;
export const SHARED = NOISE + `
vec3 ramp(vec3 r[6],float p){p=clamp(p,0.,1.)*5.;int i=int(min(p,4.));return mix(r[i],r[i+1],p-float(i));}
vec3 stone(vec3 g[3],float l){l=clamp(l,0.,1.6);return l<.45?mix(g[0],g[1],l/.45):mix(g[1],g[2],min(1.,(l-.45)/.95));}
vec4 finish(vec3 u){u=u*(2.51*u+.03)/(u*(2.43*u+.59)+.14);u=pow(clamp(u,0.,1.),vec3(1./2.2));u+=(hash(dot(gl_FragCoord.xy,vec2(1.,.37)))-.5)/255.*1.5;return vec4(u,1.);}`;
/** Which part of the tail is gold already: 0 skin, more than 0 gold.  bracelet.js asks the same question of the same scale, so between them they always draw all of it. */
export const TURNED = `float turned(float gold,float id,float s,float v){return gold*1.42-.11*smoothstep(.10,.75,id*.8)*smoothstep(.07,.15,min(v,1.-v))*smoothstep(.46,.36,min(v,1.-v))-(1.-s)*1.12;}`; // v .5, the inner edge, turns in one line too: seen so flat, a late scale is only a speck. v 0: the outer edge with its thorns, which turns in one line; a late thorn hangs in the air beside the gold
const COLOUR = `uniform vec3 rampA[6],rampB[6],rimA,rimB,gemA[3],gemB[3];uniform vec4 front,place;in vec2 scr;
float schlick(float c,float f){return f+(1.-f)*pow(1.-clamp(c,0.,1.),5.);}
// the circle in which the new stone already holds; every scale is a little early or late
float fresh(float id){return 1.-smoothstep(front.z-.16,front.z,length((scr-front.xy)*vec2(front.w,1.))+(front.z>8.9?0.:.22*(id-.5)));}
const vec3 KEY=vec3(1.,.93,.83);uniform vec3 Lc[5],Lx[5],Ly[5],Ln[5],Lw[5];uniform vec2 Lh[5];`;
const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
`, SWING = `uniform vec4 place;uniform mat4 M;uniform vec3 piv,away;uniform vec2 head;out vec2 scr;
mat3 swing(float w){vec2 r=radians(head)*w;float a=cos(r.x),b=sin(r.x),c=cos(r.y),d=sin(r.y);return mat3(a,b,0,-b,a,0,0,0,1)*mat3(c,0,d,0,1,0,-d,0,c);}
void put(vec3 P){vec4 c=M*vec4(P,1.);vec2 s=c.xy/c.w*place.xy+place.zw;scr=s*.5+.5;gl_Position=vec4(s*c.w,c.z,c.w);}
`;
const VS = HEAD + SWING + `uniform sampler2D line,rest;uniform mat3 hangR,homeR,gaze[2];uniform vec3 hangO,ball;uniform float gone;
layout(location=0) in vec4 at;layout(location=1) in vec2 spot;layout(location=2) in vec4 run;layout(location=3) in vec3 round_;out vec2 uv,row;out vec3 P,P0,thorn;out mat3 F;out float kind,spike,neck,sit;
void frame(sampler2D L,float s,out vec3 c,out mat3 f,out vec3 more){int n=textureSize(L,0).x;float x=s*float(n-1);ivec2 i=ivec2(min(int(x),n-2),0);float e=x-float(i.x);
  #define G(k) mix(texelFetch(L,i+ivec2(0,k),0),texelFetch(L,i+ivec2(1,k),0),e)
  vec4 C=G(0),T=G(1),S=G(2);vec3 t=normalize(T.xyz),n0=normalize(S.xyz-t*dot(S.xyz,t));c=C.xyz;f=mat3(t,n0,cross(t,n0));more=vec3(C.w,T.w,S.w);}
void main(){P=P0=at.xyz*26./32767.;thorn=round_;spike=neck=0.;sit=1.;uv=spot;kind=at.w;row=vec2(-1);F=mat3(1.);
  if(run.x>=0.){vec3 c,c0,m;mat3 f,f0;float s=run.x/32767.;frame(rest,s,c0,f0,m);frame(line,s,c,f,m);vec2 o=run.yz/65534.;float a=atan(o.y,o.x)-m.z,q=length(o);a=mod(a+3.14159265,6.2831853)-3.14159265;
    float in_=smoothstep(1.948,2.513,abs(a))*gone;q=(m.y+(q-m.y)*(1.-.85*in_))*(1.-.10*in_)/q;f=hangR*f;f0=homeR*f0;P=hangR*c+hangO+f[1]*o.x*q+f[2]*o.y*q;F=f*transpose(f0);row=vec2(m.x,a);}
  else{if(kind<3.5){spike=run.y/32767.;float e_=smoothstep(-.85,-.6,P0.x);neck=smoothstep(-1.95,-.72,P0.x)*smoothstep(mix(-1.,-1.15,e_),mix(-.5,-.9,e_),P0.z); // how much the skin follows the head: all of the face, none of the feet
    if(kind>1.5){int e=kind<2.5?0:1;vec3 b=ball*vec3(1,e==0?1:-1,1);F=gaze[e];P=F*(P-b);sit=normalize(P).y*sign(b.y);P+=b;neck=1.;}mat3 S=swing(neck);P=S*(P-piv)+piv;F=S*F;}put(P+away);return;}
  put(P);}`;
const FS = HEAD + SHARED + TURNED + COLOUR.replace('uniform vec4 front,place', 'uniform vec4 front') + LAMPS + `uniform sampler2D light,normals,scale,heat,tailB;uniform vec3 eye;uniform float gold;in vec2 uv,row;in vec3 P,P0,thorn;in mat3 F;in float kind,spike,neck,sit;out vec4 o;uniform float far;
// how much of the key and of the rim a small flat piece gets, nothing in the way
vec2 lit(vec3 p,vec3 n){vec2 e=vec2(.5+.25*n.z,.15);for(int i=0;i<4;i++){vec3 v=Lc[i]-p;float d=dot(v,v);v/=sqrt(d);float a=4.*Lh[i].x*Lh[i].y*clamp(dot(n,v)*.85+.15,0.,1.)*max(-dot(v,Ln[i]),0.)/d;e+=a*vec2(Lw[i].x+.6*Lw[i].z,Lw[i].y);}return e;}
void main(){float away_=distance(P,eye)-far,dim=1.1+1.7*smoothstep(1.2,5.,away_),bark=step(3.5,kind);                 // what lies behind the place looked at is softer
  vec4 a=texture(light,uv,.55*dim);vec3 m=texture(normals,uv,.35*dim).xyz*2.-1.;float len=clamp(length(m),.2,1.),idx=texture(scale,uv,.25*dim).r;
  float near=0.;if(row.x>=0.&&gold>0.){float v=fract(row.y/6.2831853),at=turned(gold,textureLod(tailB,vec2(row.x,v),0.).r,row.x,v);if(at>.04)discard;near=smoothstep(-.34,-.02,at);} // near the gold the pink edge light would read as pale specks
  vec3 geo=normalize(cross(dFdx(P),dFdy(P)));float own=smoothstep(.25,.6,spike);vec3 n0=normalize(mix(m/len,normalize(thorn+1e-4),own)),n=normalize(F*n0),V=normalize(P-eye);
  vec2 L=pow(a.rg,vec2(2.2))*2.,shade=smoothstep(vec2(.06),vec2(.45),L/max(lit(P0,n0),1e-3));
  float form=pow(texture(light,uv,4.5).r,2.2)*2.;                                            // the light on the shape, without the scales
  if(distance(P,P0)+distance(n,n0)>.004){vec2 q=clamp(lit(P,n)/lit(P0,n0),.5,2.);L*=q;form*=q.r;}           // what has moved from the place it was baked in
  if(sit<1.){float s=smoothstep(.06,.28,sit);L*=mix(.06,1.,s);shade*=s;form*=mix(.06,1.,s);a.b*=mix(.15,1.,smoothstep(.04,.45,sit));}    // a turret is baked without the head: the shadow of its socket stays where the socket is, however it looks
  if(own>0.){float up=smoothstep(-.4,.4,n.z)*step(0.,P0.z);L=mix(L,min(lit(P,n)*mix(.16,.5,up),mix(vec2(.22,.05),vec2(1.,.8),up)),own);idx=mix(idx,.80+.07*vn(P0*7.),own);len=mix(len,.93,own);a.b=mix(a.b,.55,own);} // a spike has no place of its own on the square: its own gold, its own side
  float nv=max(-dot(n,V),0.);vec3 R=reflect(V,n);float rough=clamp((1.-len)/len,0.,1.),open=smoothstep(.05,.75,a.b);
  open*=smoothstep(-.25,.15,dot(R,geo));                 // a reflection cannot come from inside the skin
  float a2=mix(.17,.36,bark)+rough*.8;vec3 sp=lamps(P,R,a2,5)*open*schlick(nv,.05)*vec3(shade.xy,1.);
  float g=L.g+min(sp.g,1.1),b=min(sp.r+.8*sp.b,1.6);L=min(L,vec2(1.3,2.2));
  float limb=(1.-bark)*step(row.x,-.5),hind=smoothstep(-4.4,-4.8,P0.x),beyond=max(smoothstep(.1,-.18,P0.y)*smoothstep(-.1,-.6,P0.z),.92*smoothstep(mix(-1.1,-.85,hind),mix(-1.55,-1.3,hind),P0.z))*limb;g*=1.-.9*beyond;     // the legs on the far side and all four feet stay green in their shadow
  form=mix(form,L.r,max(own,bark));L.r=pow(min(max(L.r,1e-4)/max(form,.02),mix(20.,1.5,beyond)),.72)*form*mix(.42,1.,smoothstep(.04,.75,form))*mix(.68,1.,smoothstep(-.75,.35,n.z));                // the light falls off towards the jaw and the belly
  float glow=smoothstep(.10,.90,dot(n,vec3(-.72,.05,.69)))*mix(.45,1.,1.-nv)*(1.-beyond)*mix(.4,1.,open);
  float id=smoothstep(.10,.75,idx),k=fresh(id),flash=k*(1.-k)*4.;
  vec3 col=mix(ramp(rampA,idx),ramp(rampB,idx),k),rim=mix(rimA,rimB,k);col=mix(col,ramp(rampB,clamp(idx*.35+.62,0.,1.)),flash*.75);col=mix(col,mix(vec3(.034,.018,.009),vec3(.125,.083,.045),idx),bark);
  float along=row.x>=0.?row.x*8.16:-6.72-P0.x,calm=smoothstep(-2.7,-1.7,along)*mix(.55,1.,smoothstep(5.,2.,along))*(1.-bark)*(1.-own)*smoothstep(.80,.70,idx);col=mix(col,vec3(dot(col,vec3(.3,.6,.1)))*vec3(.96,1.,1.),.30*calm)*(1.-.26*calm);   // the tail keeps to the dusky tones of the flank, its gold specks stay
  vec3 c=col*beyond*open*(.075+.05*n.z)+col*L.r*mix(vec3(.80,.90,1.),KEY,smoothstep(.02,.5,L.r))*1.22+g*(1.-.85*near)*rim*(col*1.6+.24)*(1.-.90*bark)+glow*(1.-.85*near)*rim*(col*1.4+.62)*(1.-.90*bark)+b*KEY*(.42+col*1.2)*(1.-.55*bark)*(1.-.8*beyond)+col*flash*(L.r*1.6+.05)*(1.-bark);
  float h=texture(heat,scr).r;if(h>.02&&bark<.5){float G=smoothstep(.10+.46*id,.16+.46*id,h-.12*rough);vec3 s=lamps(P,R,.20+rough*.6,5);float q=min(dot(s,vec3(1.,.35,.8))*open*shade.x*.9,2.6)+L.r*.16;c=mix(c,q*vec3(1.,.555,.165)*(.62+.50*q/(1.+q))+G*(1.-G)*vec3(.5,.3,.1)+L.g*rim*vec3(.3,.2,.1),G);}
  o=finish(c);}`;
// ---- the eye: a cut stone round a dark pupil under a clear dome
const EV = HEAD + SWING + `uniform mat3 aim;uniform vec3 seat;layout(location=0) in vec4 at;out vec3 P,Q;out mat3 X;flat out float dark;void main(){Q=at.xyz;mat3 S=swing(1.);X=S*aim;P=S*(aim*Q+seat-piv)+piv;dark=at.w;put(P+away);}`;
const EF = HEAD + SHARED + COLOUR.replace('uniform vec4 front,place', 'uniform vec4 front') + LAMPS + `uniform vec3 eye;in vec3 P,Q;in mat3 X;flat in float dark;out vec4 o;uniform float size;
void main(){vec3 V=normalize(P-eye),n=normalize(cross(dFdx(P),dFdy(P))),q=Q/size;if(dot(n,V)>0.)n=-n;vec3 R=reflect(V,n),l=lamps(P,R,.16,5);float g=min((l.r+.35*l.g+.8*l.b)*.75,1.9),r=length(q.xy),turn=fresh(.3);
  float ray=.5+.5*cos(atan(q.y,q.x)*36.);vec3 c=stone(gemA,g*.80+.10);c=mix(c,stone(gemB,g*.80+.10),turn)*(1.+.35*ray*smoothstep(.30,.14,r));c=mix(c,vec3(.004),dark);
  vec3 dn=normalize(X*normalize(vec3(q.xy,.62))),s=lamps(P,reflect(V,dn),.05,5)*schlick(-dot(dn,V),.044)*mix(.1,1.,smoothstep(.10,.24,r));c*=.25+.75*smoothstep(.42,.30,r);o=finish(c+min(s.r+.8*s.b,1.6)*KEY*.9);}`;
function cut(r) {                                          // the stone of tools/render.py: rings of eighteen corners; the last number says whether it is the pupil
  const rings = [[.036, .940, 0], [.040, .925, 0], [.062, 1, .5], [.092, .985, 0], [.125, .93, .5]], K = 18, at = (k, i) => { const [a, z, o] = rings[k], w = ((i % K) + o) / K * 2 * Math.PI; return [a * Math.cos(w), a * Math.sin(w), r * z]; }, P = [], tri = (d, ...p) => p.forEach(q => P.push(...q, d));
  for (let i = 0; i < K; i++) { tri(1, [0, 0, r * .945], at(0, i), at(0, i + 1)); for (let k = 0; k < 4; k++) { const a = at(k, i), b = at(k, i + 1), c = at(k + 1, i), d = at(k + 1, i + 1), e = k ? 0 : 1; if (rings[k + 1][2] > rings[k][2]) { tri(e, a, c, b); tri(e, b, c, d); } else { tri(e, a, c, d); tri(e, a, d, b); } } } return new Float32Array(P);
}
/** A host that sends .gz as Content-Encoding has already unpacked it, so look for the gzip mark. */
export const gunzip = b => { const [x, y] = new Uint8Array(b, 0, 2); return x === 0x1f && y === 0x8b ? new Response(new Response(b).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; };
export const program = gl => (v, f) => {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); } return { p, u };
};
const on = (A, p) => A.map(r => dot3(r, p)), cols = m => m[0].map((_, j) => m.map(r => r[j])).flat(), REST = [[48, 0], [-45, 0]];
const gaze = ([az, el]) => { const a = az * Math.PI / 180, e = el * Math.PI / 180, g = [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)], x = unit3(cross3([0, 0, 1], g)); return flip([x, cross3(g, x), g]); };
/** where the tail hangs, said in the animal's room */
const hang = W => { const B = flip(W.body[0]); return [mul(B, W.tail[0]), on(B, sub3(W.tail[1], W.body[1]))]; };

/** `V` is data/view.json. Nothing is fetched here; `load` does that, in the order the reader needs. */
export function start(canvas, small, V, base = '') {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' }); if (!gl) throw Error('no webgl2');
  const prog = program(gl), skin = prog(VS, FS), gem = prog(EV, EF), quad = gl.createBuffer(), aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1]), gl.STATIC_DRAW);
  const quadVao = gl.createVertexArray(); gl.bindVertexArray(quadVao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  const get = async file => { const r = await fetch(base + file); if (!r.ok) throw Error(file + ' ' + r.status); return r; }, bin = async file => (await get(file)).arrayBuffer(), raw = async r => createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const wrap = (t, a) => { for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(t, p, a); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(t, p, gl.CLAMP_TO_EDGE); };

  // ---- the animal: live/animal.bin.gz (see `web` in tools/live.py) and its three squares
  const body = gl.createVertexArray(), maps = {}; let faces = 0, rig = null, eyes = null;
  const loadBody = async () => {
    const b = await gunzip(await bin('live/animal.bin.gz')), [n, m] = new Uint32Array(b, 0, 2), u8 = new Uint8Array(b), out = new ArrayBuffer(20 * n), I = new Int16Array(out), Q = new Uint16Array(out); let at = 8;
    [0, 1, 2, 4, 5, 6, 7, 8].forEach((to, c) => { const o = c === 3 || c === 4 ? Q : I; for (let i = 0, v = 0; i < n; i++) { v += u8[at + i] | u8[at + n + i] << 8; o[i * 10 + to] = v; } at += 2 * n; }); for (let i = 0; i < n; i++) I[i * 10 + 3] = u8[at + i]; at += n;
    const f = new Uint32Array(3 * m), k = 3 * m; for (let i = 0, a = 0; i < k; i++) { const d = (u8[at + i] | u8[at + k + i] << 8 | u8[at + 2 * k + i] << 16 | u8[at + 3 * k + i] << 24) >>> 0; a += d & 1 ? -(d >>> 1) - 1 : d >>> 1; f[i] = a; }
    // the spikes on back and chin: a smooth side for each, from the faces round every point
    const thorn = new Int8Array(4 * n), sum = new Map(), key = i => ((I[i * 10] + 32768) * 65536 + I[i * 10 + 1] + 32768) * 65536 + I[i * 10 + 2] + 32768, spiky = i => I[i * 10 + 3] === 0 && I[i * 10 + 7] > 0;
    for (let c = 0; c < k; c += 3) { const q = [f[c], f[c + 1], f[c + 2]]; if (!q.some(spiky)) continue; const [A, B, C] = q.map(i => [I[i * 10], I[i * 10 + 1], I[i * 10 + 2]]), w = cross3(sub3(B, A), sub3(C, A)); for (const i of q) { const s = sum.get(key(i)) ?? [0, 0, 0]; w.forEach((v, j) => { s[j] += v; }); sum.set(key(i), s); } }
    for (let i = 0; i < n; i++) if (I[i * 10 + 3] === 0) { const s = sum.get(key(i)); if (s) thorn.set(unit3(s).map(v => v * 127), i * 4); }
    if (gl.isContextLost()) return; gl.bindVertexArray(body); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, thorn, gl.STATIC_DRAW); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.BYTE, true, 4, 0); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, out, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, f, gl.STATIC_DRAW);
    [[4, gl.SHORT, false, 0], [2, gl.UNSIGNED_SHORT, true, 8], [4, gl.SHORT, false, 12]].forEach(([size, type, norm, off], l) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, type, norm, 20, off); }); gl.bindVertexArray(null); faces = 3 * m;
  };
  const loadMap = name => async () => {
    const img = await raw(await get(`live/${name}${small ? '-s' : ''}.avif`)); if (gl.isContextLost()) return; const t = gl.createTexture(), one = name === 'scale'; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texStorage2D(gl.TEXTURE_2D, 1 + Math.log2(img.width), one ? gl.R8 : gl.RGBA8, img.width, img.height); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, one ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); wrap(gl.TEXTURE_2D, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, small ? 4 : 8); img.close?.(); maps[name] = t;
  };
  const loadRig = async () => { const S = await (await get('live/studio.json')).json(), l = S.lamps.map(l => { const f = unit3(sub3(l.to, l.at)), y = unit3([0, 0, 1].map((u, i) => u - f[i] * f[2])); return { c: l.at, n: f, y, x: cross3(f, y), h: [l.w / 2, l.h / 2], w: l.colour.map(c => c * l.power / (Math.PI * l.w * l.h)) }; });
    rig = Object.fromEntries(['c', 'n', 'x', 'y', 'w', 'h'].map(k => ['L' + k, new Float32Array(l.flatMap(q => q[k]))])); const p = cut(S.eye.r), v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, p, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); eyes = { v, n: p.length / 4, ...S.eye }; };

  // ---- warmth: where the pointer has been, on a small grid
  const heat = gl.createTexture(), HW = 72, HH = 44, hot = new Float32Array(HW * HH), hot8 = new Uint8Array(HW * HH);
  gl.bindTexture(gl.TEXTURE_2D, heat); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, HW, HH, 0, gl.RED, gl.UNSIGNED_BYTE, hot8); wrap(gl.TEXTURE_2D, gl.LINEAR);

  let from = STONES.emerald, to = STONES.emerald; const film = bracelet({ gl, V, small, bin, sheet: async f => raw(await get(f)), prog, col: m => new Float32Array(cols(m)), SHARED: SHARED + TURNED, quadVao }), home = hang(walk(V, 0));
  // ---- everything there is to load, and when in the film it is wanted; level 0 has to be there first
  const TOP = [0, 2.1], jobs = [loadBody, loadRig, ...['light', 'normal', 'scale'].map(loadMap)].map(run => ({ at: TOP, level: 0, run })).concat(film.jobs), ready = () => !!(faces && rig && maps.light && maps.normal && maps.scale && film.line());
  return {
    V, gl, film, ready, faces: () => faces / 3,
    async load(where) { const lane = async () => { while (jobs.length && !gl.isContextLost()) { const [j] = jobs.splice(nextJob(jobs, where()), 1); try { await j.run(); } catch (e) { if (j.again) console.warn('picture skipped', String(e)); else jobs.push({ ...j, again: true, level: j.level + 1 }); } } }; await Promise.all([lane(), lane(), lane(), lane()]); },
    stones(a, b) { from = a; to = b; },
    warm(x, y, amt, dt) {
      const cool = Math.exp(-dt / .75); for (let i = 0; i < hot.length; i++) hot[i] *= cool;
      if (amt > 0) { const ar = canvas.width / canvas.height, rad = small ? .16 : .115; for (let j = 0; j < HH; j++) for (let i = 0; i < HW; i++) { const d = Math.hypot(((i + .5) / HW - x) * ar, (j + .5) / HH - (1 - y)) / rad; if (d < 1.6) hot[j * HW + i] = Math.max(hot[j * HW + i], amt * Math.exp(-d * d * 1.5) * 1.15); } }
      for (let i = 0; i < hot.length; i++) hot8[i] = Math.min(255, hot[i] * 255); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, heat); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, HW, HH, gl.RED, gl.UNSIGNED_BYTE, hot8);
    },
    /** s: place; walk (core.mjs' walk() of this moment, or null when only the bracelet is left); front [x, y, r, w/h] the circle in which the new stone already holds; animal { head: [yaw, pitch], eyes: [[az, el], [az, el]] } or null; film (film(t) with metal, grow and the hand's turn) */
    draw(s) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      const W = s.walk, gold = film.ready() ? s.film.gold : 0;
      if (W && s.animal && ready()) {
        const pose = film.pose(W.pose), H = hang(W), M = new Float32Array(cols(lens(W, W.body))), eyeAt = on(flip(W.body[0]), sub3([0, 0, W.far], W.body[1])), A = s.animal, aims = A.eyes.map(gaze), fl = a => new Float32Array(a.flatMap(linear));
        const dress = ({ p, u }) => { gl.useProgram(p); gl.uniformMatrix4fv(u.M, false, M); gl.uniform4fv(u.place, s.place); gl.uniform4fv(u.front, s.front); gl.uniform3fv(u.piv, V.pivot); gl.uniform2fv(u.head, A.head); gl.uniform3fv(u.away, leave(W.t)); gl.uniform3fv(u.eye, eyeAt); for (const k in rig) if (u[k]) gl[k === 'Lh' ? 'uniform2fv' : 'uniform3fv'](u[k], rig[k]);
          for (const [k, c] of [['A', from], ['B', to]]) { if (u['ramp' + k]) gl.uniform3fv(u['ramp' + k], fl(c.ramp)); if (u['rim' + k]) gl.uniform3fv(u['rim' + k], linear(c.rim)); if (u['gem' + k]) gl.uniform3fv(u['gem' + k], fl(c.gem)); } return u; }, tex = (u, i, t, k) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[k], i); };
        let u = dress(skin); [maps.light, maps.normal, maps.scale, heat, film.scales() ?? heat, pose, film.line()].forEach((t, i) => tex(u, i, t, ['light', 'normals', 'scale', 'heat', 'tailB', 'line', 'rest'][i]));
        gl.uniformMatrix3fv(u.hangR, false, cols(H[0])); gl.uniform3fv(u.hangO, H[1]); gl.uniformMatrix3fv(u.homeR, false, cols(home[0])); gl.uniformMatrix3fv(u.gaze, false, aims.flatMap((m, i) => cols(mul(m, flip(gaze(REST[i])))))); gl.uniform3fv(u.ball, eyes.c); gl.uniform1f(u.gold, gold); gl.uniform1f(u.far, W.far); gl.uniform1f(u.gone, film.gone(W.pose));
        gl.enable(gl.CULL_FACE); gl.bindVertexArray(body); gl.drawElements(gl.TRIANGLES, faces, gl.UNSIGNED_INT, 0); gl.disable(gl.CULL_FACE);
        if (s.eyes !== false) { u = dress(gem); gl.uniform1f(u.size, eyes.r); gl.bindVertexArray(eyes.v); aims.forEach((m, i) => { gl.uniformMatrix3fv(u.aim, false, cols(m)); gl.uniform3fv(u.seat, eyes.c.map((v, k) => k === 1 && i ? -v : v)); gl.drawArrays(gl.TRIANGLES, 0, eyes.n); }); }
      }
      if (gold > 0) film.draw({ ...s.film, ...(W && { walk: W, tail: W.pose }), place: s.place }, { from, to, front: s.front });
      gl.bindVertexArray(null);
    },
  };
}
