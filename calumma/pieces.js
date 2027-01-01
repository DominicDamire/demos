// The ring, the earrings and the necklace: real meshes from tools/pieces.py, lit by the same lamps as the bracelet, plus one that follows the pointer.
// Each piece also has a coarse solid of itself, so its metal can see its own legs, tail and stone.
import { linear, clamp } from './core.mjs';
import { SHARED, program, gunzip } from './gl.js';
import { LAMPS, GEM, studio, cutStone, attitude } from './bracelet.js';

const VS = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 at; layout(location=1) in vec2 map; layout(location=2) in vec3 face;
uniform int part; uniform mat4 M; uniform vec4 place; uniform mat3 spin,seat; uniform vec3 centre,seatAt; uniform float size,big;
out vec3 P,O,N,grain; out vec2 uv,scr; flat out vec3 F;
void main(){vec3 p=part==0?at*2.5:at;N=face;F=face;grain=at;uv=map;
  if(part==1)p=seat*(at-vec3(0,0,.182))*big+seatAt;
  if(part==3){p=seat*at*big+seatAt;N=seat*face;}
  if(part==2)p.z-=big;
  O=p;P=spin*(p-centre)*size;vec4 c=M*vec4(P,1.);vec2 s=c.xy/c.w*place.xy+place.zw;gl_Position=vec4(s*c.w,c.z,c.w);scr=s*.5+.5;}`;
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
uniform int part,fine,was,is; uniform sampler2D A; uniform sampler3D S; uniform vec3 eye,Lc[9],Lx[9],Ly[9],Ln[9],Lw[9],metal,metalWas,gemA[3],gemB[3],lo,ext,seatAt; uniform vec2 Lh[9],edge; uniform vec4 F_[97]; uniform mat3 spin,seat; uniform float size,old,fade; uniform vec4 front,pour;
in vec3 P,O,N,grain; in vec2 uv,scr; flat in vec3 F; out vec4 o; vec3 tint;
${SHARED}
${LAMPS}
${GEM}
float solid(vec3 p){vec3 q=(p-lo)/ext,c=clamp(q,.006,.994);return (texture(S,c).r-.25)*.8+length((q-c)*ext);}
// how much of a ray the piece itself stops, and where
float self(vec3 p,vec3 r,float a,out vec3 q,out float far){float t=.06,k=1.;q=p;far=9.;for(int i=0;i<18;i++){float d=solid(p+r*t),e=d/(t*a+.014);if(e<k){k=e;q=p+r*t;far=t;}if(k<-.6||t>2.4)break;t+=max(d*.9,.03);}return 1.-smoothstep(-.6,1.,k);}
vec3 outward(vec3 p){vec2 e=vec2(.045,0);return normalize(vec3(solid(p+e.xyy)-solid(p-e.xyy),solid(p+e.yxy)-solid(p-e.yxy),solid(p+e.yyx)-solid(p-e.yyx))+1e-5);}
float schlick(float c,float f){return f+(1.-f)*pow(1.-clamp(c,0.,1.),5.);}
vec3 lampsOn(vec3 n,vec3 p,float wrap){vec3 E=vec3(0,0,.16+.12*n.z);for(int i=0;i<6;i++){vec3 v=Lc[i]-p;float d2=dot(v,v);v/=sqrt(d2);float a=max((dot(n,v)+wrap)/(1.+wrap),0.)*max(-dot(v,Ln[i]),0.);E+=Lw[i]*4.*Lh[i].x*Lh[i].y*a/d2/3.14159;}return E;}
// what it is made of just now: 0 finished metal, 1 carving wax, 2 raw from the mould
vec3 made(int what,vec3 n,vec3 no,float ao,float bumpy,vec3 V){
  float gr=vn(O*9.),speck=vn(O*70.);
  if(what==1){vec3 E=lampsOn(n,P,.45)*mix(.45,1.,ao);float thin=clamp(solid(O-no*.16)/.16+1.,0.,1.);vec3 r=reflect(V,n);float sp=dot(lamps(P,r,.34,6),WT)*schlick(-dot(n,V),.045)*ao;
    float l=E.r*.9+E.b*.5+E.g*.30;vec3 c=mix(vec3(.012,.055,.044),vec3(.035,.16,.115),clamp(.35+.5*gr*speck+.4*thin,0.,1.));return c*l*1.5+vec3(.02,.12,.085)*thin*(E.g*.55+E.b*.3)+vec3(.9,1.,.95)*min(sp,1.6)*.30;}
  float rough=what==2?.62:mix(.15,.29,smoothstep(.35,.65,gr));n=normalize(n+(vec3(speck,vn(O*70.+9.),vn(O*70.+21.))-.5)*(what==2?.5:.05));
  if(dot(n,V)>-.02)n=normalize(n-V*(dot(n,V)+.02));float al=sqrt(rough*rough*rough*rough+bumpy*.35),nv=-dot(n,V);vec3 R=reflect(V,n),q;float far,st=self(O+no*.012,transpose(spin)*R,.10+al*1.6,q,far);vec3 mm=spin*outward(q),Q=spin*(q-O)*size+P;
  float open=clamp(pow(nv+ao,exp2(-9.*al-1.))-1.+ao,0.,1.),g1=dot(lamps(P,R,2.*al,6),WT)*open*(1.-st),g2=(1.-open)*(1.-.7*st)*dot(lamps(P,normalize(n+R*.35),.9,6),WT)*.50*ao+st*(dot(lamps(Q,reflect(R,mm),.45,6),WT)*.55+.05)*mix(.35,1.,smoothstep(.0,.3,far));
  float fr=schlick(nv,.92);g1=min(g1*fr*1.16,3.2);g2=min(g2*fr*2.2,2.6);if(what==2){float b=vn(O*3.3+4.)*.6+vn(O*11.)*.4;return mix(tint,vec3(dot(tint,vec3(.33))),.35)*mix(.30,.62,b)*(g1+g2)*.95;}
  float g=g1+g2;vec3 warm=tint*tint/max(tint.r,.01),c=tint*g1*(.62+.50*g1/(1.+g1))+mix(tint,warm,.8)*g2*(.62+.50*g2/(1.+g2));c=mix(c,c*mix(vec3(1.),1./(tint+.12),.28),smoothstep(1.,3.,g));
  return c*1.12*mix(1.,.10+.90*smoothstep(.25,.85,ao),old);}
void main(){vec3 V=normalize(P-eye),c;float turn=1.-smoothstep(front.z-.16,front.z,length((scr-front.xy)*vec2(front.w,1.))),k_=1.-smoothstep(pour.z-.10,pour.z,length((scr-pour.xy)*vec2(pour.w,1.))+(pour.z>8.9?0.:.24*(vn(O*9.)-.5)));tint=mix(metalWas,metal,k_);  // the new stone and the new metal each hold inside a circle
  if(part==1){vec3 lv=transpose(seat)*(transpose(spin)*V),dx=dFdx(grain),dy=dFdy(grain);mat3 X=spin*seat;vec3 g=vec3(0);for(int i=0;i<fine;i++){vec2 j=fine==4?vec2(i==0?-.125:i==1?.375:i==2?.125:-.375,i==0?-.375:i==1?-.125:i==2?.375:.125):vec2(i==0?.25:-.25);vec3 h=gem(grain+dx*j.x+dy*j.y,lv,F,X);g+=vec3(min(h.x,2.6),min(h.y,3.),h.z);}g/=float(fine);
    float lit=.02+.46*g.x*g.x/(g.x+.50);vec3 heart=mix(gemA[1],gemB[1],turn);heart/=max(heart.r,max(heart.g,heart.b));c=mix(stone(gemA,lit),stone(gemB,lit),turn)*mix(vec3(1.05),.25+.45*heart,smoothstep(.1,.9,g.z))+mix(vec3(1.,.90,.74),heart,.30)*.34*g.y*g.y/(g.y+.8);}
  else{vec3 no;float ao=1.,bumpy=0.;if(part==0){vec4 t=texture(A,uv);no=t.xyz*2.-1.;float l=length(no);no/=max(l,.05);bumpy=clamp((1.-l)/max(l,.2)-.02,0.,.4);ao=t.a;}else no=normalize(N);
    vec3 n=normalize(spin*no);float at=dot(O,normalize(vec3(.45,.1,1.)))-edge.x,k=smoothstep(-edge.y,edge.y,at+(vn(O*14.)-.5)*.10);                   // the edge runs up the piece: below it the new state, above it the old one
    c=k<=0.?made(is,n,no,ao,bumpy,V):k>=1.?made(was,n,no,ao,bumpy,V):mix(made(is,n,no,ao,bumpy,V),made(was,n,no,ao,bumpy,V),k);
    if(was==1&&is==2){float hot=1.-smoothstep(0.,.55,-at);c+=(vec3(1.5,.42,.07)*hot*hot+vec3(1.,.7,.3)*pow(hot,6.))*(1.-k)*mix(.55,1.,ao);}}
  if(part!=1&&metal!=metalWas)c*=1.+3.2*k_*(1.-k_);o=finish(c)*fade;}`;
const PV = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(p*2.-1.,0,1);}`, PF = `#version 300 es
precision highp float;precision highp int;uniform highp sampler2D S;uniform int n;out vec4 o;float g(int x,int y){return texelFetch(S,ivec2(gl_FragCoord.xy)+ivec2(x*n,y*n),0).r;}
void main(){o=vec4(g(0,0),g(1,0),g(0,1),g(1,1));}`;

/** Corners and triangles are written as steps from one to the next, low and high bytes apart, which packs small. Gives six numbers a corner (place, a gap, place on the map) and the list of corners. */
export function unpackMesh(buf, n, m) {
  const b = new Uint8Array(buf), N = n * 5, out = new Int16Array(n * 6), idx = new Uint32Array(m * 3), fold = z => z >>> 1 ^ -(z & 1); let a;
  for (let c = 0; c < 5; c++) { a = 0; for (let i = 0; i < n; i++) { const k = c * n + i; a = (a + fold(b[k] | b[N + k] << 8)) << 16 >> 16; out[i * 6 + c + (c > 2 ? 1 : 0)] = a; } }
  const at = (k, i) => { const o = N * 2 + k * m * 3 + i; return fold(b[o] | b[o + m] << 8 | b[o + 2 * m] << 16); }; a = 0;
  for (let i = 0; i < m; i++) { a += at(0, i); idx[i * 3] = a; idx[i * 3 + 1] = a + at(1, i); idx[i * 3 + 2] = a + at(2, i); } return [out, idx];
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); };
const frame = (o, hint) => { const x = unit(cross(hint ?? (Math.abs(o[2]) < .9 ? [0, 0, 1] : [0, 1, 0]), o)); return new Float32Array([...x, ...cross(o, x), ...o]); };

/** `V` is data/view.json, `list` data/pieces.json. load(name) fetches one piece; draw([{ name, turn, tilt, place, size, ... }], look) paints them. */
export function cabinet(canvas, small, V, list) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'high-performance' }); if (!gl) throw Error('no webgl2');
  const prog = program(gl), main = prog(VS, FS), unpack = prog(PV, PF), u = main.u, cam = V.film.cam, M = new Float32Array([0, 1, 2, 3].flatMap(j => [0, 1, 2, 3].map(i => V.film.matrix[i][j]))), empty = gl.createVertexArray(), have = {}, coming = {}, aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const { right, spot } = studio(cam), flat3 = a => new Float32Array(a.flatMap(linear)), cols3 = m => new Float32Array([0, 1, 2].flatMap(j => [0, 1, 2].map(i => m[i][j]))), cut = cutStone(), planes = new Float32Array(cut.planes.flat());
  const buffer = (b, l, n, type, norm, stride, at) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, type, norm, stride, at); }, fill = (kind, data) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; };
  const body = (v, t) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const b = fill(gl.ARRAY_BUFFER, new Float32Array(v)); buffer(b, 0, 3, gl.FLOAT, false, 24, 0); buffer(b, 2, 3, gl.FLOAT, false, 24, 12); if (t) fill(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(t)); gl.bindVertexArray(null); return { vao, n: t ? t.length : v.length / 6 }; };
  const jewel = body(cut.tris.flat());
  // the way the metal goes in: a rod and the button left over in the crucible, turned on a lathe as [radius, height]
  const lathe = (P, N = 40) => { const v = [], t = []; P.forEach(([r, z], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nr = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; for (let j = 0; j <= N; j++) { const f = j / N * 2 * Math.PI, w = 1 + .02 * Math.sin(f * 3 + z * 5); v.push(r * w * Math.cos(f), r * w * Math.sin(f), z, nr * Math.cos(f), nr * Math.sin(f), nz); if (i && j < N) { const k = (i - 1) * (N + 1) + j; t.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2); } } }); return body(v, t); };
  const sprue = lathe([[.13, -1.13], [.10, -1.2], [.092, -1.32], [.092, -1.7], [.10, -1.80], [.16, -1.88], [.30, -1.95], [.42, -2.02], [.46, -2.08], [.47, -2.16], [.44, -2.22], [.30, -2.25], [0, -2.26]]);
  // one link of a chain, lying along z: an oval of round wire
  const link = (() => { const v = [], t = [], A = 36, B = 10; for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const a = i / A * 2 * Math.PI, b = j / B * 2 * Math.PI, n = unit([Math.sin(a) * 1.5, 0, Math.cos(a)]), r = .17; v.push(.62 * Math.sin(a) + n[0] * r * Math.cos(b), r * Math.sin(b), Math.cos(a) * .92 + n[2] * r * Math.cos(b), n[0] * Math.cos(b), Math.sin(b), n[2] * Math.cos(b)); if (i < A && j < B) { const k = i * (B + 1) + j; t.push(k, k + 1, k + B + 1, k + 1, k + B + 2, k + B + 1); } } return body(v, t); })();

  const get = async f => { const r = await fetch(f); if (!r.ok) throw Error(f + ' ' + r.status); return r; }, picture = async f => createImageBitmap(await (await get(f)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), tex = (kind, o) => { for (const k in o) gl.texParameteri(kind, gl['TEXTURE_' + k], gl[o[k]]); };
  async function fetchPiece(name) {
    const I = list[name], [mesh, sheet, deep] = await Promise.all([get(`data/${name}.bin.gz`).then(r => r.arrayBuffer()).then(gunzip), picture(`img/pieces/${name}${small ? '-s' : ''}.webp`), picture(`img/pieces/${name}-d.webp`)]); if (gl.isContextLost()) return;
    const [v, t] = unpackMesh(mesh, I.corners, I.triangles), vao = gl.createVertexArray(); gl.bindVertexArray(vao); const b = fill(gl.ARRAY_BUFFER, v); buffer(b, 0, 3, gl.SHORT, true, 12, 0); buffer(b, 1, 2, gl.SHORT, true, 12, 8); fill(gl.ELEMENT_ARRAY_BUFFER, t); gl.bindVertexArray(null);
    // four grey planes become one picture, with smaller copies for a distance
    const n = sheet.width / 2, src = gl.createTexture(), map = gl.createTexture(), fbo = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE0); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.bindTexture(gl.TEXTURE_2D, src); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, sheet); tex(gl.TEXTURE_2D, { MIN_FILTER: 'NEAREST', MAG_FILTER: 'NEAREST' }); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, map); gl.texStorage2D(gl.TEXTURE_2D, 5, gl.RGBA8, n, n);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0); gl.viewport(0, 0, n, n); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.useProgram(unpack.p); gl.uniform1i(unpack.u.S, 0); gl.uniform1i(unpack.u.n, n); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fbo); gl.deleteTexture(src); sheet.close();
    gl.generateMipmap(gl.TEXTURE_2D); tex(gl.TEXTURE_2D, { MIN_FILTER: 'LINEAR_MIPMAP_LINEAR' }); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    // the slices become a small solid
    const { dim: [X, Y, Z], cols } = I.solid, c = Object.assign(document.createElement('canvas'), { width: deep.width, height: deep.height }), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(deep, 0, 0); const px = x.getImageData(0, 0, c.width, c.height).data, vol = new Uint8Array(X * Y * Z); deep.close();
    for (let j = 0; j < Y; j++) for (let k = 0; k < Z; k++) for (let i = 0; i < X; i++) vol[(k * Y + j) * X + i] = px[(((j / cols | 0) * Z + k) * c.width + (j % cols) * X + i) * 4];
    const space = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, space); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.R8, X, Y, Z); gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, X, Y, Z, gl.RED, gl.UNSIGNED_BYTE, vol); tex(gl.TEXTURE_3D, { MIN_FILTER: 'LINEAR', MAG_FILTER: 'LINEAR', WRAP_S: 'CLAMP_TO_EDGE', WRAP_T: 'CLAMP_TO_EDGE', WRAP_R: 'CLAMP_TO_EDGE' });
    have[name] = { vao, n: t.length, map, space };
  }
  const set = (k, v) => { if (typeof v === 'number') gl.uniform1f(u[k], v); else gl[`uniform${v.length}fv`](u[k], v); }, paint = (part, b) => { gl.uniform1i(u.part, part); gl.bindVertexArray(b.vao); gl.drawElements(gl.TRIANGLES, b.n, gl.UNSIGNED_SHORT, 0); };
  return {
    gl, load: name => coming[name] ??= fetchPiece(name).catch(e => { delete coming[name]; throw e; }), has: name => !!have[name],
    draw(pieces, { from, to, metal, was = metal, front = [.5, .5, 9, 1], pour = front, old = 0, light = [0, 0] }) {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(main.p); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      const S = studio(cam, [[spot(4.2, clamp(light[0], -1, 1) * 4.6, 1.2 + clamp(light[1], -1, 1) * 3.4), [0, 0, 0], .9, .9, [1, 0, 0], 210]]);
      for (const k in S.L) gl.uniform3fv(u[k], S.L[k]); gl.uniform2fv(u.Lh, S.Lh); gl.uniform4fv(u.F_, planes); gl.uniformMatrix4fv(u.M, false, M); set('eye', cam); set('metal', metal); set('metalWas', was); set('front', front); set('pour', pour); set('old', old); gl.uniform3fv(u.gemA, flat3(from.gem)); gl.uniform3fv(u.gemB, flat3(to.gem));
      for (const p of pieces) {
        const H = have[p.name], I = list[p.name]; if (!H) continue; const lit = p.stones ?? 1;
        const R = cols3(attitude(p.turn, p.tilt || 0, right)); if (p.twin) for (let i = 0; i < 3; i++) R[i] = -R[i]; gl.uniformMatrix3fv(u.spin, false, R); set('place', p.place); set('centre', I.centre); set('size', 2.8 / I.tall); set('fade', p.fade ?? 1); set('lo', I.solid.lo); set('ext', I.solid.dim.map(n => n * I.solid.step)); gl.uniform1i(u.was, p.was || 0); gl.uniform1i(u.is, p.is || 0); set('edge', [p.edge ?? 9, .035]);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, H.map); gl.uniform1i(u.A, 1); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, H.space); gl.uniform1i(u.S, 2);
        gl.uniform1i(u.part, 0); gl.bindVertexArray(H.vao); gl.drawElements(gl.TRIANGLES, H.n, gl.UNSIGNED_INT, 0);
        if (p.sprue != null) { set('big', p.sprue * 2.2); paint(2, sprue); }
        for (const [i, c] of (I.chain ?? []).entries()) { set('big', I.link); gl.uniformMatrix3fv(u.seat, false, frame(c.slice(3), i % 2 ? [0, 1, .3] : [1, .2, .3])); set('seatAt', c.slice(0, 3)); paint(3, link); }
        if (lit > .001) for (const s of I.stones) {                                                            // each stone in its own seat; `lift` holds the large one above it
          const k = s.r / .158 * (s.eye ? clamp(lit * 2 - 1) : 1); if (k < .001) continue;
          gl.uniform1i(u.part, 1); gl.uniform1i(u.fine, small || s.eye ? 2 : 4); set('big', k); gl.uniformMatrix3fv(u.seat, false, frame(s.axis)); set('seatAt', s.at.map((v, i) => v + s.axis[i] * (s.eye ? 0 : p.lift || 0))); gl.bindVertexArray(jewel.vao); gl.drawArrays(gl.TRIANGLES, 0, jewel.n);
        }
      }
      gl.bindVertexArray(null);
    },
  };
}
