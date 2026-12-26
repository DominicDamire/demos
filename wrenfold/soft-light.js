// Soft light from a photo, for any three.js scene. The light of the photo is gathered into a few directions, each direction keeps a small shadow picture of the object,
// and a surface asks all of them: how much of the light reaches me, and is what I mirror hidden by another part?
// Everything is kept in the object's own space, so an object that only sways needs almost no new shadow pictures, and one that stands still needs none.
//
//   const soft = new SoftLight(THREE, { renderer, scene, root, directions: 24 });
//   const sky = soft.paint(1024, 512, 'vec3 sky(vec3 d){ return ...; }', uniforms)   // or any equirectangular texture with linear light
//   soft.use(soft.read(sky));                      // scene.environment = that light's .env, so mirrors and shadows agree
//   soft.fit([x, y, z], radius);                   // the ball of `root` that casts and receives, in root's own units
//   material: Object.assign(shader.uniforms, soft.uniforms), then soft.vertex and soft.glsl in its shader, and softLight() where the environment is read
//   soft.update();                                 // once a frame before the picture. Only meshes with castShadow are drawn
const { min, max, sin, cos, asin, sqrt, ceil, floor, PI } = Math;

// A picture of all directions, w x h linear rgba, rows from the bottom up, as K directions and their light, the strongest first. The light adds up to all of it.
// Half of the pull is the light, half is even: a mirror has to know what is hidden in the dark places too
export function gather(px, w, h, K) {
  const P = []; let sum = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const e = ((y + 0.5) / h - 0.5) * PI, a = ((x + 0.5) / w - 0.5) * 2 * PI, s = cos(e) * PI / h * 2 * PI / w, o = (y * w + x) * 4, c = [px[o] * s, px[o + 1] * s, px[o + 2] * s], l = c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07; sum += l; P.push({ d: [cos(e) * cos(a), sin(e), cos(e) * sin(a)], c, l, s }); }
  let C = Array.from({ length: K }, (_, i) => { const y = 1 - (2 * i + 1) / K, r = sqrt(1 - y * y); return { d: [r * cos(i * 2.39996), y, r * sin(i * 2.39996)] }; });
  for (let round = 0; round < 15; round++) {
    const N = C.map(() => ({ d: [0, 0, 0], c: [0, 0, 0] })); for (const p of P) { let b = 0, m = -2; C.forEach(({ d }, i) => { const v = d[0] * p.d[0] + d[1] * p.d[1] + d[2] * p.d[2]; if (v > m) { m = v; b = i; } }); const k = p.l + p.s * sum / 4 / PI; for (let j = 0; j < 3; j++) { N[b].d[j] += p.d[j] * k; N[b].c[j] += p.c[j]; } }
    C = N.map((n, i) => { const l = Math.hypot(...n.d); return { d: l ? n.d.map(v => v / l) : C[i].d, c: n.c }; });
  }
  return C.map(({ d, c }) => ({ d, c, l: c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07 })).sort((a, b) => b.l - a.l);
}

export class SoftLight {
  #T; #r; #scene; #root; #extra; #K; #S; #every; #layer; #cols; #sheet; #cam; #was = []; #stale = 0; #next = 0; #odd = 0; #all = true; #want; #turn; #M; #X; #Y; #light = null;
  inside = []; // groups that need cast nothing now, because something else covers them: a movement in its case
  // extra: things beside `root` that also cast on it. tile: the side of one shadow picture. every: how many are drawn again per frame while something moves
  constructor(T, { renderer, scene, root, extra = [], directions: K = 24, tile = 512, every = 3, layer = 2 }) {
    Object.assign(this, { depth: new T.MeshDepthMaterial({ side: T.DoubleSide, colorWrite: false }) }); this.#T = T; this.#r = renderer; this.#scene = scene; this.#root = root; this.#extra = extra; this.#K = K; this.#S = tile; this.#every = every; this.#layer = layer;
    const cols = this.#cols = ceil(sqrt(K)), rows = ceil(K / cols), t = this.#sheet = new T.WebGLRenderTarget(cols * tile, rows * tile, { format: T.RedFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), d = t.depthTexture = new T.DepthTexture(cols * tile, rows * tile, T.UnsignedShortType);
    d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; t.scissorTest = true; renderer.initRenderTarget(t);
    const c = this.#cam = new T.OrthographicCamera(); c.layers.set(layer); c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; const vecs = k => Array.from({ length: K }, () => new T[k]()); this.#want = vecs('Vector3'); this.#turn = new T.Quaternion(); this.#M = new T.Matrix4(); this.#X = new T.Vector3(); this.#Y = new T.Vector3();
    this.uniforms = { uSheet: { value: d }, uSoftX: { value: vecs('Vector4') }, uSoftY: { value: vecs('Vector4') }, uSoftD: { value: vecs('Vector4') }, uSoftAt: { value: new T.Vector4(0, 0, 0, 1) }, uSoftIn: { value: new T.Matrix4() }, uSoftWide: { value: 1 } };
    this.vertex = 'varying vec3 vSoft; uniform mat4 uSoftIn;'; // and in main: vSoft = (uSoftIn * worldPosition).xyz
    this.glsl = `
varying vec3 vSoft; uniform highp sampler2DShadow uSheet; uniform vec4 uSoftX[${K}], uSoftY[${K}], uSoftD[${K}]; // the two sides of a shadow picture and, in w, where its middle lies in the sheet; the direction and its light
 uniform vec4 uSoftAt; uniform mat4 uSoftIn; uniform float uSoftWide;
float softLook(int i, vec3 q){ vec4 X=uSoftX[i], Y=uSoftY[i]; vec2 s=vec2(dot(q,X.xyz),dot(q,Y.xyz)); if(max(abs(s.x),abs(s.y))>.985) return 1.;
  vec2 at=s*vec2(${0.5 / cols},${0.5 / rows})+vec2(X.w,Y.w); float z=.4995-dot(q,uSoftD[i].xyz)/3.;
  if(i>(uSoftWide>1.5?5:1)) return textureLod(uSheet,vec3(at,z),0.); vec2 e=vec2(.75,.25)*uSoftWide/vec2(${cols * tile}.,${rows * tile}.); // the strongest lamps draw visible edges: four looks instead of one
  return .25*(textureLod(uSheet,vec3(at+e,z),0.)+textureLod(uSheet,vec3(at-e,z),0.)+textureLod(uSheet,vec3(at+vec2(-e.y,e.x),z),0.)+textureLod(uSheet,vec3(at+vec2(e.y,-e.x),z),0.)); }
// Everything in the space of the object. p: the place, g: which way the surface really faces, n: with its relief, r: where the mirrored light comes from, tight: 14 for a polish, 4 for a matt metal.
// x: the share of the light that reaches it, y: the share of the mirrored light that is not hidden
vec2 softLight(vec3 p, vec3 g, vec3 n, vec3 r, float tight){
  vec3 q=(p-uSoftAt.xyz)/uSoftAt.w+g*${(2.4 / tile).toFixed(5)}; float a=0., b=1e-5, c=0., d=1e-5;
  for(int i=0;i<${K};i++){ vec4 D=uSoftD[i]; if(dot(g,D.xyz)<=.02) continue; float e=max(0.,dot(n,D.xyz))*D.w, f=exp2((dot(r,D.xyz)-1.)*tight)*(D.w+.25); if(e+f<.004) continue; float v=softLook(i,q); a+=e*v; b+=e; c+=f*v; d+=f; }
  return vec2(a/b,c/d); }`;
  }
  // An equirectangular picture made by a shader: `sky` gives the light from the direction d
  paint(w, h, sky, uniforms = {}) {
    const T = this.#T, r = this.#r, t = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.RepeatWrapping }), m = new T.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `varying vec2 vU; ${sky}
      void main(){ vec2 a=(vU-.5)*vec2(6.2831853,3.1415927); gl_FragColor=vec4(sky(vec3(cos(a.y)*cos(a.x),sin(a.y),cos(a.y)*sin(a.x))),1.); }` });
    const o = new T.Mesh(new T.PlaneGeometry(2, 2), m), keep = r.getRenderTarget(); o.frustumCulled = false; t.texture.mapping = T.EquirectangularReflectionMapping; r.setRenderTarget(t); r.render(o, new T.Camera()); r.setRenderTarget(keep); o.geometry.dispose(); m.dispose(); return t;
  }
  // Reads the light once. Keep the result: `use` is free, this is not (about 10 ms)
  read({ texture = null, ...sky }) {
    const T = this.#T, r = this.#r, map = texture ?? sky, W = 64, H = 32, small = this.paint(W, H, `uniform sampler2D uMap; vec3 sky(vec3 d){ vec3 s=vec3(0.); for(int i=0;i<256;i++) s+=textureLod(uMap,vU+(vec2(i%16,i/16)+.5)/16./vec2(${W}.,${H}.)-.5/vec2(${W}.,${H}.),0.).rgb; return s/256.; }`, { uMap: { value: map } }), raw = new Uint16Array(W * H * 4);
    r.readRenderTargetPixels(small, 0, 0, W, H, raw); small.dispose(); const p = new T.PMREMGenerator(r), env = p.fromEquirectangular(map).texture; p.dispose(); return { env, lamps: gather(Array.from(raw, T.DataUtils.fromHalfFloat), W, H, this.#K) };
  }
  use(light) { if (light === this.#light) return; this.#light = light; const top = light.lamps.reduce((a, b) => a + b.l, 0) / this.#K; light.lamps.forEach(({ l }, i) => { this.uniforms.uSoftD.value[i].w = l / top; }); this.#all = true; }
  // wide: how far apart those looks are, in dots. Above 1.5 six lamps get them: for a pale dial between many lamps as strong as each other
  fit([x, y, z], radius, wide = 1) { this.uniforms.uSoftWide.value = wide; const u = this.uniforms.uSoftAt.value; if (u.x !== x || u.y !== y || u.z !== z || u.w !== radius) { u.set(x, y, z, radius); this.#all = true; } }
  #tile(i) {
    const r = this.#r, s = this.#scene, c = this.#cam, { x, y, z, w: R } = this.uniforms.uSoftAt.value, d = this.#want[i], X = this.#X, Y = this.#Y, D = this.uniforms.uSoftD.value[i], S = this.#S, v = [i % this.#cols * S, floor(i / this.#cols) * S, S, S]; D.set(d.x, d.y, d.z, D.w); X.set(1, 0, 0).addScaledVector(d, -d.x); if (X.lengthSq() < 0.05) X.set(0, 1, 0).addScaledVector(d, -d.y); X.normalize(); Y.crossVectors(d, X); this.uniforms.uSoftX.value[i].set(X.x, X.y, X.z, (i % this.#cols + 0.5) / this.#cols); this.uniforms.uSoftY.value[i].set(Y.x, Y.y, Y.z, (floor(i / this.#cols) + 0.5) * S / this.#sheet.height);
    c.matrixWorld.makeBasis(X, Y, d).setPosition(x, y, z).premultiply(this.#root.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert(); Object.assign(c, { left: -R, right: R, bottom: -R, top: R, near: -1.5 * R, far: 1.5 * R }); c.updateProjectionMatrix(); this.#sheet.viewport.set(...v); this.#sheet.scissor.set(...v); r.setRenderTarget(this.#sheet); r.render(s, c);
  }
  // Looks for what has moved and draws the shadow pictures again, a few a frame, the strongest lamp more often. all: every one now, for a still. Says how many it drew.
  // A part with userData.quiet casts, but its own movement asks for nothing: a small hand that always runs
  update(all = false) {
    if (!this.#light) return 0; const gone = this.inside.filter(o => o.visible); for (const o of gone) o.visible = false; const root = this.#root, was = this.#was, M = this.#M, into = this.uniforms.uSoftIn.value; root.updateWorldMatrix(true, true); into.copy(root.matrixWorld).invert();
    let n = 0, hit = false; const put = v => { if (was[n] !== v) { was[n] = v; hit = true; } n++; }, see = (o, k) => o.traverseVisible(q => { if (q === root || q.userData.quiet && !q.isMesh) return; if (q.isMesh) { if (!q.castShadow) return q.layers.disable(this.#layer); q.layers.enable(this.#layer); if (q.userData.quiet) return; } const m = k ? M.multiplyMatrices(into, q.matrixWorld).elements : q.matrix.elements, f = m[0] + m[1] * 3 + m[4] * 5 + m[5] * 7 + m[6] * 9 + m[12] * 11 + m[13] * 13 + m[14] * 17; put(q.id); put(Math.round(f * k || f * 200)); });
    see(root, 0); for (const o of this.#extra) { o.updateWorldMatrix(true, true); see(o, 2); } put(-n); // ponytail: extra casters stand still, so a coarse look at them is enough
    all ||= this.#all; this.#all = false; if (hit || all) this.#stale = this.#K; this.#turn.setFromRotationMatrix(M.extractRotation(into)); let left = all ? this.#K : this.#every, drawn = 0;
    const s = this.#scene, r = this.#r, keep = r.getRenderTarget(), over = s.overrideMaterial, own = s.matrixWorldAutoUpdate, sort = r.sortObjects, cut = r.getScissorTest(), go = i => { if (!drawn++) { s.updateMatrixWorld(); s.overrideMaterial = this.depth; s.matrixWorldAutoUpdate = r.sortObjects = false; r.setScissorTest(false); } this.#tile(i); left--; };
    this.#light.lamps.forEach(({ d }, i) => this.#want[i].set(...d).applyQuaternion(this.#turn)); if (this.#stale && !all && (left > 1 || this.#odd++ % 2)) go(0);
    for (let k = 0; k < this.#K && left > 0; k++) { const i = this.#next, D = this.uniforms.uSoftD.value[i], w = this.#want[i]; this.#next = (i + 1) % this.#K; if (this.#stale || D.x * w.x + D.y * w.y + D.z * w.z < 0.9996) go(i); this.#stale = max(0, this.#stale - 1); }
    if (drawn) { s.overrideMaterial = over; s.matrixWorldAutoUpdate = own; r.sortObjects = sort; r.setRenderTarget(keep); r.setScissorTest(cut); } for (const o of gone) o.visible = true; this.busy = this.#stale > 0; return drawn;
  }
  dispose() { this.#sheet.depthTexture.dispose(); this.#sheet.dispose(); this.depth.dispose(); }
}
