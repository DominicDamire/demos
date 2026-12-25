// The 3D stage: four cans, a clamp, a wall of light and smoke, a wet floor, sparks. The scroll place p (0 to 8) decides everything but the taps, the sparks and the drift.
import * as T from './vendor/three.module.min.js';
import { FLAVOURS, SLOTS } from './data.mjs';
import { label, water, lid, noise, W, H, BACK } from './label.js';
import * as S from './shapes.js';
const { PI, sin, cos, min, max, floor, abs, tan, exp } = Math, TAU = PI * 2, VIEW = 10, FOV = 28, FAR = VIEW / 2 / tan(FOV / 2 * PI / 180);
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), lerp = (a, b, t) => a + (b - a) * t, part = (v, a, b) => clamp((v - a) / (b - a)), ease = t => t * t * (3 - 2 * t), hit = t => t * t * t; // hit: falls faster and faster, stops dead
export const LINE = 7, LAST = 8, DROP = 0.34, REST = 5; // REST: seconds the can drifts on after the last touch
const breathe = () => new Promise(ok => { const c = new MessageChannel; c.port1.onmessage = ok; c.port2.postMessage(0); });

// Where the first can stands at each stage: x in half widths of the window, y and size in units (the window is 10 high), then its turns. home.css puts the still at HERO.
const WIDE = [
  { x: 0.40, y: -0.05, s: 1.66, rx: 0.2, ry: -0.42, rz: -0.24 }, { x: 0.42, y: 7.0, s: 4.7, rx: 0, ry: 0.5, rz: -0.12 }, { x: 0.36, y: 0, s: 1.74, rx: 0, ry: PI, rz: 0 },
  { x: 0.42, y: 0, s: 1.6, rx: 0.12, ry: TAU - 0.3, rz: -0.14 }, { x: 0.42, y: 0, s: 1.6, rx: 0.12, ry: TAU * 2 - 0.3, rz: 0.12 }, { x: 0.42, y: 0, s: 1.6, rx: 0.12, ry: TAU * 3 - 0.3, rz: -0.14 }, { x: 0.42, y: 0, s: 1.6, rx: 0.12, ry: TAU * 4 - 0.3, rz: 0.12 }];
const TALL = [
  { x: 0.12, y: 1.72, s: 1.06, rx: 0.2, ry: -0.42, rz: -0.24 }, { x: 0, y: 5.3, s: 2.4, rx: 0, ry: 0.5, rz: -0.12 }, { x: 0, y: 1.2, s: 1.24, rx: 0, ry: PI, rz: 0 },
  { x: 0.3, y: 1.78, s: 0.94, rx: 0.12, ry: TAU - 0.3, rz: -0.12 }, { x: 0.3, y: 1.78, s: 0.94, rx: 0.12, ry: TAU * 2 - 0.3, rz: 0.1 }, { x: 0.3, y: 1.78, s: 0.94, rx: 0.12, ry: TAU * 3 - 0.3, rz: -0.12 }, { x: 0.3, y: 1.78, s: 0.94, rx: 0.12, ry: TAU * 4 - 0.3, rz: 0.1 }];
const END = { wide: { gap: 2.75, s: 0.94, y: -0.8, pack: { x: 0.42, y: -0.7, s: 0.98 } }, tall: { gap: 1.13, s: 0.51, y: -1.3, pack: { x: 0, y: 2.25, s: 0.52 } } };

const time = { value: 0 }, soot = { value: null }, wet = { value: null };
const GLSL = `
float saw(float x){ return abs(fract(x)-.5)*2.; }
float side(float x){ float w = max(fwidth(x)*1.2,.03), f = fract(x); return clamp((f-.5)/w,-1.,1.)*clamp((.5-abs(f-.5))/w,0.,1.); }
`;
// the paint: matt black, gloss black, two inks that stand a hair above it, and bare black metal where the grip is cut
function skin(own) {
  const m = new T.MeshStandardMaterial({ color: '#fff', roughness: 0.5, metalness: 0 }); m.defines = { USE_UV: '' }; m.customProgramCacheKey = () => 'can';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, own, { time, soot, wet });
    s.vertexShader = 'varying vec3 vUp, vAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = normalMatrix*vec3(0.,1.,0.); vAt = (modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = `uniform sampler2D inkA, inkB, wet, soot; uniform vec3 hueA, hueB; uniform float cut, damp, crowd, lit; uniform vec3 heart; varying vec3 vUp, vAt;
#define LOW ${S.vOf(S.GRIP.low).toFixed(5)}
#define HIGH ${S.vOf(S.GRIP.high).toFixed(5)}
#define PANEL vec3(${(BACK.w / 2 / W).toFixed(5)},${S.vOf(BACK.foot).toFixed(5)},${S.vOf(BACK.top).toFixed(5)})
#define LONG ${S.LENGTH.toFixed(5)}
${GLSL}\n` + s.fragmentShader
      .replace('#include <map_fragment>', `
  vec3 N0 = normalize(vNormal), Up = normalize(vUp), Tn = normalize(cross(Up,N0)), Bn = cross(N0,Tn); vec2 at = vUv, px = fwidth(at);
  float band = smoothstep(LOW-px.y,LOW+px.y,at.y)*smoothstep(HIGH+px.y,HIGH-px.y,at.y);
  float read = step(abs(fract(at.x+.5)-.5),PANEL.x)*step(PANEL.y,at.y)*step(at.y,PANEL.z); /* the small print is nearly dry, so that it can be read */ vec4 w4 = texture2D(wet, at); vec2 slope = w4.xy*2.-1.; slope *= smoothstep(.0002,.002,dot(slope,slope))*damp*(1.-band)*(1.-.92*read); float frost = w4.b*damp*(.7+.6*texture2D(soot,at*vec2(5.,3.)).r), drop = smoothstep(.0,.04,dot(slope,slope));
  vec2 see = at - slope*vec2(.006,.007);
  float edge = at.y + .012*saw(at.x*${S.GRIP.teeth}.), over = smoothstep(cut-px.y,cut+px.y,edge), burn = exp(-abs(edge-cut)*70.);
  vec2 dot1 = vec2(1./${W}.,1./${H}.); vec4 ink = mix(texture2D(inkA,see),texture2D(inkB,see),over), inkX = mix(texture2D(inkA,see+vec2(dot1.x*1.6,0.)),texture2D(inkB,see+vec2(dot1.x*1.6,0.)),over), inkY = mix(texture2D(inkA,see+vec2(0.,dot1.y*1.6)),texture2D(inkB,see+vec2(0.,dot1.y*1.6)),over);
  vec3 hue = mix(hueA,hueB,over); vec2 lift = vec2(max(inkX.r,inkX.g)-max(ink.r,ink.g), max(inkY.r,inkY.g)-max(ink.r,ink.g))*(1.-read);
  float crisp = clamp(dot1.x/max(px.x,1e-6)*1.1,1.,6.); ink = clamp((ink-.5)*crisp+.5,0.,1.); ink *= 1.-band; float printed = max(ink.r,ink.g), gloss = ink.b*(1.-printed);
  vec2 g2 = vec2(at.x*${S.GRIP.teeth}., (at.y-LOW)*LONG/${S.GRIP.tall}); float a = g2.x+g2.y, b = g2.x-g2.y, ta = saw(a), tb = saw(b), tw = max(max(fwidth(a),fwidth(b))*1.5,.03), pick = smoothstep(-tw,tw,tb-ta), near = smoothstep(.55,.18,max(fwidth(a),fwidth(b)));
  vec2 face = mix(vec2(side(b),-side(b)), vec2(side(a),side(a)), pick)*near; float high = mix(.55, mix(tb,ta,pick), near), rim = smoothstep(0.,.012,min(at.y-LOW,HIGH-at.y));
  float grain = texture2D(soot,at*vec2(60.,47.)).g-.5, fine = smoothstep(.004,.001,px.x);
  diffuseColor.rgb = vec3(.0105); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.006), gloss); diffuseColor.rgb = mix(diffuseColor.rgb, hue, ink.r); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82,.81,.78), ink.g);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30,.31,.33)*mix(.3,1.,smoothstep(.0,.35,high)), band); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5,.55,.58), frost*.05*(1.-band));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.5+.12*grain*fine,.13,gloss); roughnessFactor = mix(roughnessFactor,.24,printed); roughnessFactor = mix(roughnessFactor,.3+.2*(1.-near),band); roughnessFactor = mix(roughnessFactor,.75,frost*(1.-band)); roughnessFactor = mix(roughnessFactor,.05,drop);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = band*(1.-drop);')
      .replace('#include <normal_fragment_maps>', `normal = N0 - Tn*(lift.x*.5*(1.-band) + band*rim*face.x*.62 + grain*.05*fine*(1.-gloss)*(1.-printed)*(1.-band)) - Bn*(lift.y*.5*(1.-band) + band*rim*face.y*.42); normal = normalize(normal + (Tn*slope.x + Bn*slope.y)*1.5);`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular *= mix(.5,1.,max(max(gloss,printed),max(band,drop))); /* matt black stays black */')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nvec3 jx = dFdx(normal), jy = dFdy(normal); material.roughness = sqrt(min(1., material.roughness*material.roughness + min(.18,.35*(dot(jx,jx)+dot(jy,jy)))));')
      .replace('#include <opaque_fragment>', `vec2 out2 = heart.xz-vAt.xz; vec3 nw = inverseTransformDirection(N0, viewMatrix); float inner = dot(normalize(out2+1e-5),nw.xz); outgoingLight *= mix(1., mix(1.,.12,smoothstep(.1,.95,inner)), crowd);
  outgoingLight *= mix(.4,1.,smoothstep(0.,.05,at.y))*mix(1.,mix(.35,1.,rim*smoothstep(0.,.3,high+.12)),band);
  outgoingLight += hue*ink.r*.1*(1.-drop) + mix(hueA,hueB,.5)*burn*step(-.04,cut)*step(cut,1.04)*3.; outgoingLight *= lit;\n#include <opaque_fragment>`); };
  return m;
}
const FULL = 'varying vec2 at; void main(){ at = position.xy; gl_Position = vec4(position.xy,1.,1.); }';
// the wall behind: one huge tooth of the grip, lit on one face, with smoke in front of it
const WALL = `uniform sampler2D soot; uniform float time, wide, power, turn, dim; uniform vec3 hue; uniform vec3 tooth; varying vec2 at;
void main(){ vec2 q = at*vec2(wide,1.)*5., p = (q-tooth.xy)/tooth.z; p.y /= 1.4; float d = abs(p.x)+abs(p.y), aa = fwidth(d);
  vec2 s = q*.045; float m1 = texture2D(soot, s+vec2(time*.012,-time*.02)).r, m2 = texture2D(soot, s*2.1+vec2(-time*.02,-time*.034)+m1*.25).r, smoke = smoothstep(.28,.85,m1*.6+m2*.5);
  vec3 c = mix(vec3(.0035),vec3(.013,.0135,.015),smoothstep(-5.,5.,q.y)); float right = smoothstep(-aa,aa,p.x), top = smoothstep(-aa,aa,p.y), in_ = smoothstep(1.+aa,1.-aa,d);
  float lamp = mix(mix(.10,.0,right),mix(1.,.24,right),top); lamp = mix(lamp, mix(mix(1.,.24,right),mix(.24,.03,right),top), turn); lamp *= .35+.65*smoothstep(.1,1.,d); vec3 face = mix(vec3(.02),hue*.62,lamp)*(.55+.6*smoke);
  float line = smoothstep(3.*aa+.012,.0,abs(d-1.)); c = mix(c, c*.6+face, in_*power); c += hue*line*.5*power*(.3+.7*smoke); c += hue*exp(-max(0.,d-1.)*2.6)*.09*power*(1.-in_)*(.3+smoke);
  c += vec3(.028,.029,.032)*smoke*smoothstep(4.,-5.,q.y); c *= dim*(1.-.35*dot(at,at)*.5); c += (fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.0016;
  gl_FragColor = vec4(max(c,0.),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const FLOORV = 'varying vec3 vAt; void main(){ vec4 w = modelMatrix*vec4(position,1.); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }';
const FLOOR = `uniform sampler2D soot; uniform vec3 hue; uniform vec4 feet[4]; uniform vec3 glow; uniform float show; varying vec3 vAt;
void main(){ vec2 p = vAt.xz; float n = texture2D(soot,p*.06).r, n2 = texture2D(soot,p*.31).r, g = texture2D(soot,p*1.7).g, d = length((p-glow.xy)/glow.z);
  vec3 c = vec3(.014,.0145,.016)*(.6+.8*n)*(.85+.3*g); c += hue*(.13*exp(-d*d*1.4))*(.45+.8*smoothstep(.35,.7,n*.6+n2*.5)); c += vec3(.05)*exp(-d*d*3.);
  float shade = 1.; for(int i=0;i<4;i++){ float r = length(p-feet[i].xy)/feet[i].z; shade *= 1.-feet[i].w*(.94*smoothstep(1.35,.82,r)+.45*smoothstep(2.6,.9,r))/1.39; }
  c *= shade; float a = show*smoothstep(-26.,-7.,p.y)*smoothstep(17.,9.,abs(p.x)); gl_FragColor = vec4(c,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
// what the wet floor gives back of a can: its print upside down, softer the deeper it lies
const MIRRORV = 'varying vec2 vUv; varying vec3 vN, vAt; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }';
const MIRROR = `uniform sampler2D inkA, soot; uniform vec3 hueA; uniform float level, show; varying vec2 vUv; varying vec3 vN, vAt;
void main(){ float deep = level-vAt.y; vec2 q = vUv + (texture2D(soot,vAt.xz*.4+vAt.y*.2).r-.5)*.02*deep; vec4 m = texture2D(inkA,q,1.5+deep*2.2); float band = smoothstep(${S.vOf(S.GRIP.low).toFixed(4)},${S.vOf(S.GRIP.low + 0.03).toFixed(4)},vUv.y)*smoothstep(${S.vOf(S.GRIP.high).toFixed(4)},${S.vOf(S.GRIP.high - 0.03).toFixed(4)},vUv.y), z = max(vN.z,0.), e = pow(1.-z,3.);
  vec3 c = (hueA*m.r+vec3(.8)*m.g)*(1.-band)*(.1+.35*z)+vec3(.045)*band*(.3+z)+vec3(.35)*e*.4; gl_FragColor = vec4(c, show*.75*exp(-deep*1.1)*step(0.,deep)*(.55+.7*texture2D(soot,vAt.xz*.13).r));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const SPARKV = `attribute vec2 corner; attribute vec4 seed; uniform float age, force; uniform vec3 from; varying float heat; varying vec2 at;
vec3 fly(float t){ float a = seed.x*6.283, up = seed.y*1.5-.35; vec3 d = normalize(vec3(cos(a),up,sin(a)*.6)); float v = (3.+15.*seed.z*seed.z)*force; return from + d*v*(1.-exp(-3.2*t))/3.2 + vec3(0.,-5.*t*t,0.); }
void main(){ float life = .25+.65*seed.w, t = clamp(age/life,0.,1.); vec4 a = viewMatrix*vec4(fly(age),1.), b = viewMatrix*vec4(fly(max(0.,age-.028)),1.); vec2 way = a.xy-b.xy; float l = max(length(way),1e-4); way /= l; heat = (1.-t)*step(age,life)*step(.0001,age);
  vec4 p = mix(b,a,corner.y*.5+.5); p.xy += vec2(-way.y,way.x)*corner.x*(.012+.014*seed.y); at = corner; gl_Position = heat > 0. ? projectionMatrix*p : vec4(2.,2.,2.,1.); }`;
const SPARK = 'uniform vec3 hue; varying float heat; varying vec2 at; void main(){ float a = (1.-at.x*at.x)*(.3+.7*(at.y*.5+.5))*heat; gl_FragColor = vec4(mix(hue,vec3(1.,.93,.8),heat*.75)*a*1.6,a); }';

export class Scene {
  #r; #cam; #scene = new T.Scene; #calm; #p = 0; #tall = false; #wide = 1.6; #raf = 0; #seen = true; #dead = false; #made = false; #last = 0; #busy = 0; #step; #spin = 0; #spinTo = 0; #spinV = 0; #shake = 0; #age = 9; #lock = 0; #lockT = 9; #locked = false; #swap = [9, 9, 9, 9]; #want = [...SLOTS]; #slow = 0; #ratio; #was = 0; #clean = false; #look = [0, 0]; #lookTo = [0, 0]; #idle = 0; #rate = 1;
  constructor(canvas, { calm, step }) {
    this.canvas = canvas; this.#calm = calm; this.#step = () => { step?.(); return breathe(); }; this.small = min(screen.width, screen.height) < 700 || innerWidth < 700;
    const r = this.#r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.setClearColor(0, 0); r.debug.checkShaderErrors = location.hash === '#still';
    this.#cam = new T.PerspectiveCamera(FOV, 1, 1, 90); this.#ratio = min(devicePixelRatio, this.small ? 1.75 : 2);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.dispose(); this.onlost?.(); });
    this.ready = this.#make();
  }
  async #make() {
    const r = this.#r, scene = this.#scene, tex = (c, srgb) => { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }, wide = this.small ? 1536 : W;
    await document.fonts.load('900 40px Shoulders'); await document.fonts.load('700 40px Shoulders'); await this.#step();
    // the room: black, one hard strip behind each shoulder, the left one in the flavour's colour, a thin one in front, a small one overhead
    const pm = new T.PMREMGenerator(r); this.env = [];
    for (const f of FLAVOURS) {
      const room = new T.Scene, lamp = (turn, up, w, h, c, power) => { const a = turn * PI / 180, b = up * PI / 180, m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(power), side: T.DoubleSide })); m.position.set(sin(a) * cos(b), sin(b), cos(a) * cos(b)).multiplyScalar(11); m.lookAt(0, 0, 0); room.add(m); };
      room.background = new T.Color(0.012, 0.012, 0.014); lamp(-112, 4, 5.5, 20, f.a, 26); lamp(116, 4, 4.4, 20, '#f3f6ff', 22); lamp(48, 6, 1.1, 15, '#ffffff', 7); lamp(-38, 14, 2.6, 9, '#ffffff', 1.5); lamp(0, 78, 9, 3, '#ffffff', 6);
      this.env.push(pm.fromScene(room, 0.008, 1, 40).texture); room.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); await this.#step();
    }
    pm.dispose();
    const key = new T.DirectionalLight('#fff', 1.5); key.position.set(-4, 5, 9); scene.add(key); const fill = new T.DirectionalLight('#cfe0ff', 0.35); fill.position.set(6, -1, 7); scene.add(fill);
    soot.value = tex(noise()); soot.value.wrapS = soot.value.wrapT = T.RepeatWrapping; r.initTexture(soot.value); await this.#step();
    const drops = water(wide); await this.#step(); wet.value = tex(drops); wet.value.wrapS = T.RepeatWrapping; r.initTexture(wet.value); await this.#step();
    const top = tex(lid(this.small ? 512 : 1024), true); r.initTexture(top); await this.#step();
    this.inks = []; for (const f of FLAVOURS) { const c = label(f, undefined, wide); await this.#step(); const t = tex(c); t.wrapS = T.RepeatWrapping; r.initTexture(t); this.inks.push(t); await this.#step(); }
    this.hues = FLAVOURS.map(f => new T.Color(f.a));
    const wall = S.body(); await this.#step(); const steel = S.metal(this.small ? 64 : 96); await this.#step(); const pull = S.tab(); await this.#step();
    const level = { value: 0 }, show = { value: 0 }; this.level = level; this.show2 = show; this.heart = { value: new T.Vector3 };
    this.cans = FLAVOURS.map((f, i) => {
      const own = { inkA: { value: this.inks[i] }, inkB: { value: this.inks[i] }, hueA: { value: this.hues[i].clone() }, hueB: { value: this.hues[i].clone() }, cut: { value: 2 }, damp: { value: 1 }, crowd: { value: 0 }, lit: { value: 1 }, heart: this.heart };
      const g = new T.Group, paint = skin(own), black = new T.MeshStandardMaterial({ color: '#3a3c41', metalness: 1, roughness: 0.32, map: top }), ring = new T.MeshStandardMaterial({ color: this.hues[i].clone(), metalness: 0.85, roughness: 0.3 });
      g.add(new T.Mesh(wall, paint), new T.Mesh(steel, black), new T.Mesh(pull, ring)); g.rotation.order = 'ZXY'; g.children[0].userData.slot = i;
      const under = new T.Mesh(wall, new T.ShaderMaterial({ uniforms: { inkA: own.inkA, hueA: own.hueA, soot, level, show }, vertexShader: MIRRORV, fragmentShader: '#include <common>\n' + MIRROR, transparent: true })); under.matrixAutoUpdate = false; under.renderOrder = 2; under.visible = false;
      scene.add(g, under); return { g, own, under, mats: [paint, black, ring], ring, f: -1 };
    });
    const quad = new T.BufferGeometry; quad.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.wall = { soot, time, wide: { value: 1.6 }, power: { value: 1 }, turn: { value: 0 }, dim: { value: 1 }, hue: { value: this.hues[0].clone() }, tooth: { value: new T.Vector3(3, 0, 4.4) } };
    this.back = new T.Mesh(quad, new T.ShaderMaterial({ uniforms: this.wall, vertexShader: FULL, fragmentShader: '#include <common>\n' + WALL, depthTest: false, depthWrite: false })); this.back.frustumCulled = false; this.back.renderOrder = -9; scene.add(this.back);
    this.ground = { soot, hue: this.wall.hue, show, glow: { value: new T.Vector3(0, 0, 6) }, feet: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, 0, 1, 0)) } };
    this.floor = new T.Mesh(new T.PlaneGeometry(60, 60).rotateX(-PI / 2), new T.ShaderMaterial({ uniforms: this.ground, vertexShader: FLOORV, fragmentShader: '#include <common>\n' + FLOOR, transparent: true, depthWrite: false })); this.floor.renderOrder = 1; scene.add(this.floor);
    this.clamp = new T.Mesh(S.clamp4(), new T.MeshStandardMaterial({ color: '#0c0c0e', roughness: 0.42, metalness: 0.1 })); this.clamp.material.envMapIntensity = 1.2; scene.add(this.clamp); await this.#step();
    const n = this.small ? 60 : 110, s = new T.InstancedBufferGeometry; s.setAttribute('corner', new T.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)); s.setIndex([0, 1, 2, 0, 2, 3]); let q = 91; s.setAttribute('seed', new T.InstancedBufferAttribute(new Float32Array(n * 4).map(() => (q = q * 48271 % 2147483647) / 2147483647), 4)); s.instanceCount = n;
    this.spark = { age: { value: 9 }, force: { value: 1 }, from: { value: new T.Vector3 }, hue: this.wall.hue }; this.sparks = new T.Mesh(s, new T.ShaderMaterial({ uniforms: this.spark, vertexShader: SPARKV, fragmentShader: SPARK, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); this.sparks.frustumCulled = false; this.sparks.renderOrder = 5; scene.add(this.sparks);
    for (let i = 0; i < 4; i++) this.#dress(i, i); this.clamp.material.envMap = this.env[0];
    this.fit(); await r.compileAsync(scene, this.#cam); await this.#step();
    // compiled is not yet ready to draw: the card finishes a program at its first drawing. So every part is drawn once, small, before anything shows
    r.setSize(8, 8, false); const all = scene.children.filter(o => !o.isLight), was = all.map(o => o.visible); for (const o of all) { all.forEach(x => { x.visible = x === o; }); r.render(scene, this.#cam); await this.#step(); } all.forEach((o, i) => { o.visible = was[i]; });
    if (this.#dead) return; this.#made = true; this.fit(); this.#pose(); r.render(scene, this.#cam); await this.#step();
  }
  #dress(i, f) { const c = this.cans[i]; if (c.f === f) return; c.f = f; c.own.inkA.value = c.own.inkB.value = this.inks[f]; c.own.hueA.value.copy(this.hues[f]); c.own.hueB.value.copy(this.hues[f]); c.ring.color.copy(this.hues[f]); c.own.cut.value = 2; for (const m of c.mats) m.envMap = this.env[f]; }
  fit() { const { clientWidth: w, clientHeight: h } = this.canvas; if (!w || !h) return; this.#wide = w / h; this.#tall = this.#wide < 0.85; this.#r.setPixelRatio(this.#ratio); this.#r.setSize(w, h, false); this.#cam.aspect = this.#wide; this.#cam.updateProjectionMatrix(); if (this.wall) this.wall.wide.value = this.#wide; this.ask(); }
  film(p) { // sparks fly where the can lands, on the way down only
    for (const s of [3, 4, 5, 6, 7, 8]) if (this.#was < s - 0.12 && p >= s - 0.12) this.burst(s < 7 ? 0.8 : 0.6, s < 7 ? null : [0, this.level?.value ?? -3, 1.5]);
    this.#was = this.#p = p; this.ask();
  }
  burst(force = 1, at) { if (this.#calm.matches || !this.#made) return; const g = this.cans[0].g.position; this.spark.from.value.set(...(at ?? [g.x, g.y - 1.6, 1.8])); this.spark.force.value = force; this.#age = 0; this.#shake = force; this.ask(); }
  look(x, y) { this.#lookTo = [x, y]; if (!this.#calm.matches) this.ask(); }
  spin(d) { this.#spinTo += d; this.#spinV = d; this.ask(); }
  pack(want) { want.forEach((f, i) => { if (f !== this.#want[i]) { this.#swap[i] = this.#calm.matches ? 9 : 0; } }); this.#want = [...want]; this.ask(); }
  lock(on) { if (on === this.#locked) return; this.#locked = on; this.#lockT = this.#calm.matches ? 9 : 0; this.ask(); }
  pick(x, y) { const ray = new T.Raycaster; ray.setFromCamera(new T.Vector2(x, y), this.#cam); const h = ray.intersectObjects(this.cans.map(c => c.g.children[0]))[0]; return h ? h.object.userData.slot : -1; }
  show(on) { this.#seen = on; this.ask(); }
  ask() { this.#idle = 0; this.#next(); } // something happened: draw, and keep the clock going a while
  #next() { if (!this.#raf && this.#made && !this.#dead && this.#seen && !document.hidden) this.#raf = requestAnimationFrame(t => this.#draw(t)); }
  dispose() { this.#dead = true; cancelAnimationFrame(this.#raf); this.#r.dispose(); }

  #pose() {
    const p = this.#p, tall = this.#tall, K = tall ? TALL : WIDE, E = tall ? END.tall : END.wide, half = VIEW / 2 * this.#wide, t = time.value, still = this.#calm.matches || this.#clean ? 0 : 1, hero = this.cans[0].g;
    const line = part(p, LINE - 1, LINE), pack = part(p, LINE, LAST), i = min(5, floor(p)), k = min(1, p - i), a = K[i], b = K[min(6, i + 1)], mix = n => lerp(a[n], b[n], k);
    // the flavour of the first can: a hot edge runs down it while it spins
    const F = min(3, max(0, floor(p - 3))), G = min(3, F + 1), go = p < 3 ? 0 : clamp(p - 3 - F), c0 = this.cans[0]; if (p < LINE) { const own = c0.own; own.inkA.value = this.inks[F]; own.inkB.value = this.inks[G]; own.hueA.value.copy(this.hues[F]); own.hueB.value.copy(this.hues[G]); own.cut.value = go <= 0 || F === G ? 2 : lerp(1.08, -0.08, part(go, 0.2, 0.8)); const lead = go > 0.5 ? G : F; c0.f = -1; c0.ring.color.copy(this.hues[lead]); for (const m of c0.mats) m.envMap = this.env[lead]; }
    const hue = this.wall.hue.value.copy(this.hues[F]).lerp(this.hues[G], ease(part(go, 0.35, 0.65))); this.wall.turn.value = lerp(F % 2, G % 2, ease(go)); if (p < 3) this.wall.turn.value = 0;
    // the first can
    const drift = still * (1 - line), low = this.#look; hero.position.set(mix('x') * half, mix('y'), 0); hero.scale.setScalar(mix('s')); hero.rotation.set(mix('rx') + drift * (0.02 * sin(t * 0.9) + low[1] * 0.05), mix('ry') + drift * (0.05 * sin(t * 0.6) + low[0] * 0.12), mix('rz') + drift * 0.012 * sin(t * 0.7));
    // all four in a row, then in the pack. Order in the row: Scald, Wince, Bruise, Numb; the first can has become Numb by then
    const seat = this.#spin + 0.3, P = E.pack, floorAt = lerp(E.y - S.HALF * E.s, P.y - S.HALF * P.s, ease(pack)), row = [3, 0, 1, 2]; this.level.value = floorAt; this.heart.value.set(P.x * half, 0, 0);
    this.cans.forEach((c, n) => {
      const slot = row[n], lx = (slot - 1.5) * E.gap, on = n ? hit(part(line, 0.1 + slot * 0.13, 0.62 + slot * 0.13)) : 1; c.g.visible = !n || line > 0.02; if (n || p >= LINE) { if (this.#swap[slot] >= 0.16) this.#dress(n, pack > 0.4 ? this.#want[slot] : slot); }
      let x = lx, y = E.y, z = tall ? 0 : [0, 0.5, 0.5, 0][slot], s = E.s, rx = 0, ry = (slot - 1.5) * -0.1 - 0.16, rz = 0;
      if (n) { y += (1 - on) * 9; ry += (1 - on) * 3; rz = (1 - on) * 0.5; } else { const q = ease(line), g = c.g; x = lerp(g.position.x, x, q); y = lerp(g.position.y, y, q); z *= q; s = lerp(g.scale.x, s, q); rx = lerp(g.rotation.x, 0, q); ry = lerp(g.rotation.y, TAU * 4 + ry, q); rz = lerp(g.rotation.z, 0, q); }
      if (pack > 0) { // a quarter turn each in the row's order, up over the edge and down into place
        const q = ease(part(pack, slot * 0.08, 0.72 + slot * 0.08)), gx = [-1, 1, -1, 1][slot] * S.GAP, gz = [-1, -1, 1, 1][slot] * S.GAP, w = this.#swap[slot], up = w < 0.16 ? hit(w / 0.16) * 9 : w < DROP ? (1 - hit((w - 0.16) / (DROP - 0.16))) * 9 : w < DROP + 0.2 ? 0.16 * sin((w - DROP) / 0.2 * PI) * exp(-(w - DROP) * 9) : 0;
        x = lerp(x, P.x * half + (gx * cos(seat) + gz * sin(seat)) * P.s, q); z = lerp(z, (-gx * sin(seat) + gz * cos(seat)) * P.s, q); y = lerp(y, P.y, q) + sin(q * PI) * 1.4 + up; s = lerp(s, P.s, q); ry = lerp(ry, (n ? 0 : TAU * 4) + [-0.35, 0.3, -0.3, 0.35][slot] + this.#spin, q); rz = (1 - q) * rz + (up > 1 ? (up - 1) * 0.03 : 0);
      }
      c.g.position.set(x, y, z); c.g.scale.setScalar(s); c.g.rotation.set(rx, ry, rz); c.slot = slot; c.g.children[0].userData.slot = slot; c.own.crowd.value = ease(part(pack, 0.6, 1)); c.under.visible = line > 0.25 && c.g.visible;
      if (c.under.visible) { c.g.updateMatrixWorld(); c.under.matrix.makeScale(1, -1, 1).setPosition(0, floorAt * 2, 0).multiply(c.g.matrixWorld); c.under.matrixWorldNeedsUpdate = true; }
      const lift = max(0, y - S.HALF * s - floorAt); this.ground.feet.value[n].set(x, z, s, exp(-lift * 1.6) * ease(part(line, 0.5, 1)));
    });
    this.show2.value = ease(part(line, 0.35, 0.9)); this.floor.visible = this.show2.value > 0; this.floor.position.y = floorAt; this.ground.glow.value.set(lerp(0, P.x * half, pack), lerp(-1.5, 0, pack), (tall ? 4.2 : 8) * lerp(1, 0.75, pack));
    // the clamp hangs over the pack, and falls
    const l = this.#lockT, down = this.#locked ? hit(clamp(l / 0.17)) : 1 - (1 - (1 - clamp(l / 0.22)) ** 3), hang = (tall ? 0.45 : 0.8) / P.s; this.#lock = down; this.clamp.visible = pack > 0.45; this.clamp.scale.setScalar(P.s); this.clamp.rotation.y = seat; this.clamp.position.set(P.x * half, P.y + (lerp(hang, 0, down) + (1 - hit(part(pack, 0.45, 1))) * 7 + still * (1 - down) * 0.04 * sin(t * 2)) * P.s, 0);
    // the wall
    const w = this.wall, g = hero.position, wx = lerp(lerp(g.x * 0.86, 0, ease(line)), P.x * half, ease(pack)); w.tooth.value.set(wx, lerp(lerp(clamp(g.y, -0.5, 1.4), tall ? 0.4 : 0.6, ease(line)), P.y + 0.8, ease(pack)), (tall ? 2.6 : 4.1) * lerp(1, tall ? 0.95 : 1.5, line * (1 - pack))); const macro = clamp(1 - abs(p - 1)); w.power.value = lerp(1, 0.35, macro) * (p > 1 && p < 3 ? lerp(1, 0.55, clamp(1 - abs(p - 2))) : 1) * lerp(1, 0.75, line);
    // the camera looks down on the pack a little, and takes the blows
    const pitch = lerp(lerp(0, 0.05, line), 0.58, ease(pack)), aim = lerp(0, P.y, 0), sh = this.#shake * exp(-this.#age * 16) * still * 0.09; this.#cam.position.set(sin(this.#age * 95) * sh, aim + sin(pitch) * FAR + cos(this.#age * 80) * sh, cos(pitch) * FAR); this.#cam.lookAt(this.#cam.position.x, aim + cos(this.#age * 80) * sh, 0);
  }
  #draw(now) {
    this.#raf = 0; if (this.#dead) return; const dt = this.#last ? min(0.05, (now - this.#last) / 1000) : 0.016, gap = now - this.#last; this.#last = now; const calm = this.#calm.matches; this.#idle += dt; this.#rate += ((this.#idle < REST ? 1 : 0) - this.#rate) * (1 - exp(-dt * 3)); if (!calm) time.value += dt * this.#rate; this.#age += dt; this.spark.age.value = this.#age; this.sparks.visible = this.#age < 1;
    this.#look = this.#look.map((v, i) => v + (this.#lookTo[i] - v) * (1 - exp(-dt * 8)));
    if (!calm && this.#p > LINE + 0.5) { this.#spinTo += this.#spinV * (this.held ? 0 : 1); this.#spinV *= exp(-dt * 5); } this.#spin += (this.#spinTo - this.#spin) * (calm ? 1 : 1 - exp(-dt * 18));
    this.#swap.forEach((w, i) => { if (w >= 9) return; const n = w + dt, can = this.cans.find(c => c.slot === i); this.#swap[i] = n > 1 ? 9 : n; if (w < DROP && n >= DROP) this.burst(0.7, [can.g.position.x, this.level.value + 0.1, can.g.position.z + 0.6]); });
    if (this.#lockT < 9) { const w = this.#lockT; this.#lockT += dt; if (this.#locked && w < 0.17 && this.#lockT >= 0.17) { const P = this.clamp.position; this.#pose(); this.burst(1.25, [P.x, P.y + S.TOP * this.clamp.scale.x, 1.2]); } if (this.#lockT > 1) this.#lockT = 9; }
    if (!calm && gap < 120) { this.#slow += gap > 24 ? 1 : -0.5; this.#slow = max(0, this.#slow); if (this.#slow > 45 && this.#ratio > 1) { this.#ratio = max(1, this.#ratio * 0.8); this.#slow = 0; this.fit(); } } // a slow card gets fewer dots
    this.#pose(); this.#r.render(this.#scene, this.#cam); 
    // left alone, the clock runs down and drawing stops until something happens
    if (calm || (this.#idle > REST && this.#rate < 0.005 && this.#age > 1 && this.#lockT >= 9 && this.#swap.every(w => w >= 9) && abs(this.#spinTo - this.#spin) < 0.0005)) this.#last = 0; else this.#next();
  }
  // for the stills in img/: the can alone, on nothing. home.js?#still
  shot(p, w, h, only) { this.#clean = true; this.#p = p; this.#look = [0, 0]; this.#r.setPixelRatio(1); this.#r.setSize(w, h, false); this.#wide = w / h; this.#tall = this.#wide < 0.85; this.#cam.aspect = this.#wide; this.#cam.updateProjectionMatrix(); this.#pose(); if (only !== undefined) { this.cans.forEach(c => { c.g.visible = false; c.under.visible = false; }); const c = this.cans[0]; c.g.visible = true; this.#dress(0, only); c.g.position.set(0, 0, 0); c.g.scale.setScalar(1.8); c.g.rotation.set(0.1, -0.25, 0); } this.back.visible = this.sparks.visible = this.floor.visible = this.clamp.visible = false; this.#r.render(this.#scene, this.#cam); const c = document.createElement('canvas'), x = only === undefined ? (this.#tall ? TALL : WIDE)[0].x : 0; c.width = c.height = h; c.getContext('2d').drawImage(this.canvas, w / 2 + x * w / 2 - h / 2, 0, h, h, 0, 0, h, h); this.back.visible = true; return c; }
}
export const HERO = [WIDE[0].x, TALL[0].x];
