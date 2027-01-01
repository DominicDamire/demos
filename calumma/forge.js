// How it is made: one bracelet, one camera, one light.  Its states (wax, raw casting, chased, polished) are path traced from the same place and lie on each other;
// the edge between two of them runs along the tail, scale by scale, the way the green turned to gold.  tools/forge.py makes the pictures, tools/pack.py packs them.
import { METALS, MAKING, MAKING_LENGTH, made, clamp } from './core.mjs';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

const VS = `#version 300 es
layout(location=0) in vec4 pos;uniform vec4 look;out vec2 uv;void main(){uv=(pos.xy*2.-1.-look.xy)/look.zw+.5;gl_Position=vec4(pos.xy*2.-1.,0,1);}`;   // look: where the middle of the picture lies on the screen, how large it is
const FS = `#version 300 es
precision highp float;uniform sampler2D wax,raw,chased,last,map,rodwax,rodraw,gemA,gemB;uniform vec4 cell;uniform vec2 rod,axis,menu;uniform float pour,sawn,chase,polish,low,lift,rim,turn,have;uniform vec3 tint;in vec2 uv;out vec4 o;
vec4 at(sampler2D t,vec2 p){return texture(t,vec2(p.x,1.-p.y))*step(0.,min(min(p.x,p.y),1.-max(p.x,p.y)));}
vec4 on(vec4 a,vec4 b){return b+a*(1.-b.a);}                                    // b over a, both multiplied by their alpha
// the metal the reader has picked: only what is gold in the picture changes, never the stone or the wax
vec4 metal(vec4 c){vec3 q=pow(max(c.rgb/max(c.a,1e-3),0.),vec3(2.2));float g=q.g/max(q.r,1e-3),k=smoothstep(.10,.26,g)*smoothstep(1.02,.94,g);return vec4(pow(q*mix(vec3(1.),tint/vec3(1.,.555,.165),k),vec3(1./2.2))*c.a,c.a);}
// the stone's own pictures, four by two: alone at four heights, in its seat while the rim closes over it, finished
vec4 gem(sampler2D t,vec2 p,float i){vec2 q=(p-cell.xy)/cell.zw,e=step(0.,q)*step(q,vec2(1.));q=clamp(vec2(q.x,1.-q.y),.003,.997);return texture(t,vec2((mod(i,4.)+q.x)/4.,(floor(i/4.)+q.y)/2.))*e.x*e.y;}
vec4 stone(vec2 p,float i){return mix(gem(gemA,p,i),gem(gemB,p,i),turn);}
void main(){vec2 E=(uv-cell.xy)/cell.zw;float in_=smoothstep(0.,.06,min(min(E.x,E.y),1.-max(E.x,E.y)));vec3 m=at(map,uv).rgb;float away=abs(m.r-low)/max(low,1.-low),late=.10*m.g;
  vec4 a=at(wax,uv);float hot=0.,lit=0.;
  if(have>1.){float e=pour*1.5-.16-away-late,k=smoothstep(0.,.02,e);a=mix(a,metal(at(raw,uv)),k);hot=k*(1.-smoothstep(0.,.20,e));}
  if(have>2.){float e=chase*1.2-(1.-m.r)-late,k=smoothstep(0.,.02,e);a=mix(a,metal(at(chased,uv)),k);lit=k*(1.-smoothstep(.01,.05,e));}
  if(have>3.){vec4 f=metal(at(last,uv));
    if(in_>0.){if(rim>0.){vec4 s=mix(stone(uv,4.),stone(uv,5.),smoothstep(0.,.5,rim));s=mix(s,stone(uv,6.),smoothstep(.5,1.,rim));a=mix(a,metal(s),smoothstep(0.,.12,rim)*in_);}f=mix(f,metal(stone(uv,7.)),in_);}
    float e=polish*1.2-m.r-late,k=smoothstep(0.,.02,e);a=mix(a,f,k);lit=max(lit,k*(1.-smoothstep(.01,.05,e)));}
  a.rgb+=(mix(vec3(.52,.05,.01),vec3(1.,.33,.045),hot*hot)*hot*(.24+1.9*dot(a.rgb,vec3(.333)))+vec3(.18,.13,.065)*lit)*a.a;
  if(sawn<1.){vec2 p=uv+vec2(0.,sawn*sawn*.42);vec4 r=mix(at(rodwax,p),metal(at(rodraw,p)),have>1.?smoothstep(-.03,.03,rod.x+pour*4.*(rod.y-rod.x)-uv.y):0.);r.rgb+=vec3(1.,.30,.035)*smoothstep(0.,.10,pour)*(1.-smoothstep(.12,.5,pour))*.6*r.a;a=on(a,r*(1.-smoothstep(.45,1.,sawn)));}
  if(have>3.&&lift>=0.&&rim<.12){float i=clamp((1.-lift)*3.,0.,3.),n=min(floor(i),2.);vec4 g=mix(stone(uv-axis*(lift-(1.-n/3.)),n),stone(uv-axis*(lift-(1.-(n+1.)/3.)),n+1.),i-n);a=on(a,g*smoothstep(1.35,1.05,lift)*(1.-smoothstep(0.,.12,rim)));}
  o=a*smoothstep(menu.x,menu.y,gl_FragCoord.y);}`;                                      // what runs out above is gone before it reaches the words of the menu

/** `start` is what the reader has picked: { stone, metal }.  Gives change(stone), stop(why). */
export function making(start, small) {
  const box = $('#making'), stage = $('.stage', box), canvas = $('canvas', box), says = $$('.say', box), marks = Object.values(MAKING), warm = $('.ground b', box), clean = [], u = {}; let stop = false, gl = null, S = null, have = 0;
  const listen = (to, type, f, o) => { to.addEventListener(type, f, o); clean.push(() => to.removeEventListener(type, f, o)); };
  const pins = says.map((s, i) => { const pin = document.createElement('i'); pin.className = 'pin'; pin.id = s.id; s.removeAttribute('id'); pin.style.setProperty('--at', marks[i]); box.append(pin); return [pin, s]; });
  let vw = 0, vh = 0, top = 0, bar = 0, D = 0, goal = 0; const now = () => (scrollY - top) / vh;
  function measure() { vw = stage.clientWidth; vh = stage.clientHeight; top = box.offsetTop; bar = $('header').offsetHeight + 4; const k = Math.min(devicePixelRatio || 1, 2), w = Math.round(vw * k), h = Math.round(vh * k); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } }
  measure(); D = goal = now();
  listen(window, 'resize', () => { const at = goal, h = vh; measure(); if (h !== vh && at > 0 && at < MAKING_LENGTH) scrollTo({ top: top + at * vh, behavior: 'instant' }); });

  // ---- the pictures, fetched only when the reader is near
  const tex = [], from = small ? 'img/forge/s/' : 'img/forge/', FIRST = 7; let shown = 0, blend = 1, wanted = start.stone;                   // texture places 7 and 8: the stone that goes and the one that comes
  async function picture(name, unit, flat) {
    const r = await fetch(from + name); if (!r.ok) throw Error(name + ' ' + r.status); const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: flat ? 'none' : 'premultiply', colorSpaceConversion: 'none' }); if (stop) return;
    const g = gl, set = (k, v) => g.texParameteri(g.TEXTURE_2D, k, v); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, tex[unit] ??= g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, b); b.close();
    if (!flat) g.generateMipmap(g.TEXTURE_2D); set(g.TEXTURE_MIN_FILTER, flat ? g.NEAREST : g.LINEAR_MIPMAP_LINEAR); set(g.TEXTURE_MAG_FILTER, flat ? g.NEAREST : g.LINEAR); set(g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); set(g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
  }
  async function gems(name) { wanted = name; const next = 1 - shown; await picture(`gem-${name}.avif`, FIRST + next); if (!stop && wanted === name) { shown = next; blend = 0; } }
  async function open() {
    try {
      S = await (await fetch('data/forge.json')).json(); gl = canvas.getContext('webgl2', { antialias: false }); if (!gl) throw Error('no WebGL 2');
      const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); gl.useProgram(p);
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
      ['wax', 'raw', 'chased', 'last', 'map', 'rodwax', 'rodraw', 'gemA', 'gemB'].forEach((n, i) => gl.uniform1i(u[n], i)); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      listen(canvas, 'webglcontextlost', e => { e.preventDefault(); api.stop('the graphics were lost'); });
      await Promise.all([picture('map.webp', 4, true), picture('rod-wax.avif', 5), picture('wax.avif', 0)]); have = 1;
      await Promise.all([picture('rod-raw.avif', 6), picture('raw.avif', 1)]); have = 2; await picture('chased.avif', 2); have = 3;
      await Promise.all([picture('final.avif', 3), gems(wanted)]); blend = 1; have = 4; box.dataset.ready = 'all';
    } catch (e) { api.stop(e); }
  }

  const tint = [...METALS[start.metal].tint]; let last = performance.now(), on = -2, called = false;
  function step(time) {
    if (stop) return; requestAnimationFrame(step); const dt = Math.min(.05, (time - last) / 1000); if (dt <= 0) return; last = time; goal = now();
    if (!called && goal > -3.2) { called = true; open(); } if (document.hidden) return;
    if (Math.abs(goal - D) > 1.5) D = goal; D += (goal - D) * (1 - Math.exp(-dt / .11)); if (Math.abs(goal - D) < .0004) D = goal; if (goal < -1.1 || goal > MAKING_LENGTH + 1.1) return;
    const k = 1 - Math.exp(-dt / .22); METALS[start.metal].tint.forEach((v, i) => tint[i] += (v - tint[i]) * k); blend = Math.min(1, blend + dt / .9);
    let is = -1; marks.forEach((m, i) => { if (Math.abs(D - m) < .46) is = i; }); if (is !== on) { on = is; says.forEach((s, i) => s.classList.toggle('on', i === on)); }
    if (!have) return; const M = made(clamp(D, 0, MAKING_LENGTH), S, vw / vh, (bar + .035 * vh) / vh, vw < vh ? Math.min(.36, 172 / vh) : .035), line = canvas.height * (1 - bar / vh - Math.max(0, goal - MAKING_LENGTH)), soft = canvas.height * (.034 + clamp((M.look[1] + .4375 * M.look[3] - 1 + 2 * bar / vh) * .4, 0, .11));   // soft: a longer way out when more of the ring is above
    warm.style.opacity = (.28 * M.polish).toFixed(3);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform4f(u.look, ...M.look); gl.uniform4f(u.cell, ...S.cell); gl.uniform2f(u.rod, ...S.rod); gl.uniform2f(u.axis, ...S.axis); gl.uniform2f(u.menu, line, line - soft); gl.uniform3f(u.tint, ...tint); gl.uniform1f(u.low, S.low); gl.uniform1f(u.have, have);
    for (const n of ['pour', 'sawn', 'chase', 'polish', 'lift', 'rim']) gl.uniform1f(u[n], M[n]);
    gl.uniform1i(u.gemA, FIRST + 1 - shown); gl.uniform1i(u.gemB, FIRST + shown); gl.uniform1f(u.turn, blend); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  requestAnimationFrame(step);
  const api = {
    change(n) { if (have === 4) gems(n).catch(e => api.stop(e)); else wanted = n; },
    stop(why) { if (stop) return; stop = true; console.warn('plain making:', why); clean.forEach(f => f()); const here = goal > -.6 && goal < MAKING_LENGTH + .9, at = on; box.classList.add('plain'); pins.forEach(([pin, s]) => { s.id = pin.id; pin.remove(); }); warm.removeAttribute('style'); if (here) says[Math.max(0, at)].scrollIntoView({ behavior: 'instant' }); },
  };
  window.making = { get D() { return D; }, get have() { return have; } }; return api;
}
