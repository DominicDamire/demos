// The change of watch as a ring of light: the picture that is there is kept, and the next one opens in it from the middle of the dial.
// Space changes all its worlds this way (orbit.js), the Earth the Yard and the Night Post (watch.js). One shader for both, so they cannot drift apart.
import * as THREE from './vendor/three.module.min.js';

export const SPREAD = 1.5; // seconds
// needs p, the place on the picture (y from -1 to 1), and add and hide. uWave: middle x, y, how far it has come, how strong
export const WAVE = `if(uWave.w>0.){ vec2 q=p-uWave.xy; float r=length(q), e=r-uWave.z*(1.+.012*sin(atan(q.y,q.x)*7.)); hide=smoothstep(-.012,.012,e); vec2 push=q/max(r,1e-3)*.075*exp(-abs(e)*11.); vec2 u=(p-push)/vec2(uFrame.x,1.)*.5+.5; vec3 old=texture2D(tOld,u).rgb;
    float rim=exp(-abs(e)*70.)+.42*exp(-abs(e)*13.)+.16*exp(-max(-e,0.)*3.4)*step(e,0.); gl_FragColor=vec4(add*(1.-hide)+old*hide+uTint*rim*uWave.w,hide); return; }`;
// how far and how strong at t, 0 to 1, in a window a times as wide as high
export const spread = (t, a) => [0.02 + t * t * (3 - 2 * t) * (Math.hypot(a, 1) * 1.5 + 0.2), Math.min(1, 5 * (1 - t))];
// what is on the canvas now, as a texture. old: the one from last time
export function keep(r, old) {
  const { width: w, height: h } = r.domElement; if (!old || old.image.width !== w || old.image.height !== h) { old?.dispose(); old = new THREE.FramebufferTexture(w, h); old.minFilter = old.magFilter = THREE.LinearFilter; }
  r.copyFramebufferToTexture(old); return old;
}
// how it lies over the picture; what the canvas had for alpha stays
export const OVER = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

// the ring alone, for a page that draws nothing else over its picture
export class Ring {
  #r; #o; #old = null; #cam = new THREE.Camera(); #u = { tOld: { value: null }, uWave: { value: new THREE.Vector4() }, uTint: { value: new THREE.Vector3() }, uFrame: { value: new THREE.Vector3(1, 0, 1) } };
  constructor(r) {
    this.#r = r; this.#o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...OVER, uniforms: this.#u, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 vU; uniform sampler2D tOld; uniform vec4 uWave; uniform vec3 uTint, uFrame; void main(){ vec2 p=(vU*2.-1.)*vec2(uFrame.x,1.); vec3 add=vec3(0.); float hide=0.; ${WAVE} gl_FragColor=vec4(0.); }` })); this.#o.frustumCulled = false;
  }
  keep(tint) { this.#old = this.#u.tOld.value = keep(this.#r, this.#old); this.#u.uTint.value.set(...tint); }
  // t: 0 to 1. a: the shape of the window. x, y: where it starts, -1 to 1
  draw(t, a, x, y) { const r = this.#r, clear = r.autoClear; this.#u.uFrame.value.x = a; this.#u.uWave.value.set(x * a, y, ...spread(t, a)); r.autoClear = false; r.setRenderTarget(null); r.render(this.#o, this.#cam); r.autoClear = clear; }
  dispose() { this.#old?.dispose(); this.#o.geometry.dispose(); this.#o.material.dispose(); }
}
