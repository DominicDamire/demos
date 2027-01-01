// The snake: a living blue viper that turns to gold as the page moves, scale by scale, and then the bracelet, turned by hand: rendered pictures, one every 5 degrees.
// The blue and the gold picture are taken from one place, and a map says when each scale changes (tools/snake/blue.py). Without the drawing the page's own pictures stay, blue above gold, and the gold one can still be turned.
import { clamp, smooth, frameAt, SHED, shed, shedHead, shedPlace } from './core.mjs';
const WIDE = 1200, TALL = 760, WAY = 1;                                                                     // WAY: -1 if the pictures were taken the other way round, so that it always follows the hand
const VS = `#version 300 es
in vec2 pos;out vec2 uv;void main(){uv=vec2(pos.x,1.-pos.y);gl_Position=vec4(pos*2.-1.,0,1);}`;
const FS = `#version 300 es
precision highp float;uniform sampler2D blue,gold,map;uniform float p,time,life;uniform vec2 head;in vec2 uv;out vec4 o;const float W=.009;
void main(){vec2 d=(uv-head)/vec2(.17,.16),q=uv+life*exp(-dot(d,d))*vec2(.0012*sin(time*.7),.0042*sin(time*1.1));            // the head is never quite still
  vec4 b=texture(blue,q),g=texture(gold,q);float m=texture(map,q).r,x=(-W+p*(1.+2.*W)-m)/W,u=smoothstep(0.,1.,x*1.6+.5),run=(m-fract(time*.085)*1.5+.25)*8.;
  b.rgb*=1.+.26*life*exp(-run*run);                                                                        // a soft light goes along the living scales
  vec3 c=mix(b.rgb,g.rgb,u);float hot=.7*exp(-1.21*x*x)*smoothstep(0.,.01,p)*smoothstep(1.,.99,p);
  o=vec4(mix(c,vec3(1.,.70,.28)*min(.30*g.a+.9*max(g.r,max(g.g,g.b)),g.a),hot),g.a);}`;

/** One small drawing for both pictures. Gives add(blue, gold, map, width, height, head) and, from that, paint(pen, p, time). */
function painter(lost) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1600, height: 1120 }), g = canvas.getContext('webgl2', { antialias: false }); if (!g) throw Error('no WebGL 2');
  canvas.addEventListener('webglcontextlost', () => lost('the graphics were lost'));
  const prog = g.createProgram(), u = n => g.getUniformLocation(prog, n); for (const [k, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) { const x = g.createShader(k); g.shaderSource(x, s); g.compileShader(x); g.attachShader(prog, x); }
  g.linkProgram(prog); if (!g.getProgramParameter(prog, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(prog)); g.useProgram(prog); ['blue', 'gold', 'map'].forEach((n, i) => g.uniform1i(u(n), i));
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); const at = ['p', 'time', 'life', 'head'].map(u);
  return async (names, w, h, head) => {
    const tex = await Promise.all(names.map(async (n, i) => {
      const r = await fetch(`img/snake/${n}.webp`); if (!r.ok) throw Error(`${n} ${r.status}`); const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: i === 2 ? 'none' : 'premultiply', colorSpaceConversion: 'none' }), t = g.createTexture(), set = (k, v) => g.texParameteri(g.TEXTURE_2D, k, v), how = i === 2 ? g.NEAREST : g.LINEAR;       // the map is read as it is: no value between two scales
      g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, b); b.close(); set(g.TEXTURE_MIN_FILTER, how); set(g.TEXTURE_MAG_FILTER, how); set(g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); set(g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); return t;
    }));
    return (pen, p, time) => {
      tex.forEach((t, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); }); g.viewport(0, 1120 - h, w, h); g.uniform1f(at[0], p); g.uniform1f(at[1], time); g.uniform1f(at[2], 1 - smooth(.9, .985, p)); g.uniform2f(at[3], ...head); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      pen.clearRect(0, 0, w, h); pen.drawImage(canvas, 0, 0, w, h, 0, 0, w, h);
    };
  };
}

export function snake() {
  const all = document.querySelector('#snake'), box = all.querySelector('.spin'), front = box.querySelector('img'), paper = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }), canvas = paper(WIDE, TALL), pen = canvas.getContext('2d');
  const step = Math.min(screen.width, screen.height) < 700 ? 2 : 1, calm = matchMedia('(prefers-reduced-motion: reduce)'), says = { tabindex: 0, role: 'slider', 'aria-label': front.alt + '. Turn it with the arrow keys', 'aria-valuemin': 0, 'aria-valuemax': 355, 'aria-valuenow': 0, 'aria-valuetext': '0 degrees' };
  let pics = null, shown = -1, yaw = 0, v = 0, held = null, x = 0, last = 0, gliding = false, film = null; Object.entries(says).forEach(([k, s]) => box.setAttribute(k, s));
  const free = () => pics && (!film || film.gold());
  function draw() {
    const n = frameAt(yaw * WAY, step); if (n === shown) return; shown = n; pen.clearRect(0, 0, WIDE, TALL); pen.drawImage(pics[n / step], 0, 0, WIDE, TALL);
    box.setAttribute('aria-valuenow', n * 5); box.setAttribute('aria-valuetext', n * 5 + ' degrees');
  }
  const near = new IntersectionObserver(async es => {
    if (!es.some(e => e.isIntersecting)) return; near.disconnect(); await film?.load();
    const get = async i => { const p = new Image(); p.src = `img/snake/${String(i * step).padStart(2, '0')}.webp`; await p.decode(); return p; };
    try { pics = await Promise.all(Array.from({ length: 72 / step }, (_, i) => get(i).catch(() => get(i)))); }                         // one lost on the way is asked for once more
    catch (e) { console.warn('the snake stands still:', e); Object.keys(says).forEach(k => box.removeAttribute(k)); return; }
    if (!film) draw(); front.after(canvas); box.classList.add('ready');
  }, { rootMargin: '100% 0px' }); near.observe(all);
  if (document.body.classList.contains('live')) film = turning();

  function glide(time) { const dt = Math.min(.05, Math.max(0, time - last) / 1000); last = time; if (held !== null || Math.abs(v) < 4) { gliding = false; return; } yaw += v * dt; v *= Math.exp(-dt / .45); draw(); requestAnimationFrame(glide); }
  const go = () => { if (!gliding) { gliding = true; last = performance.now(); requestAnimationFrame(glide); } }, used = () => box.classList.add('used');
  box.addEventListener('pointerdown', e => { if (!free() || !e.isPrimary || e.button) return; held = e.pointerId; box.setPointerCapture(held); x = e.clientX; v = 0; last = performance.now(); });
  box.addEventListener('pointermove', e => { if (e.pointerId !== held) return; const t = performance.now(), by = (e.clientX - x) / box.clientWidth * 190, dt = Math.max(4, t - last) / 1000; x = e.clientX; last = t; yaw += by; v += (by / dt - v) * .35; if (by) used(); draw(); });
  const drop = e => { if (e.pointerId !== held) return; held = null; v = calm.matches || performance.now() - last > 90 ? 0 : clamp(v, -500, 500); go(); }; box.addEventListener('pointerup', drop); box.addEventListener('pointercancel', drop);
  box.addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!k || e.altKey || e.metaKey || e.ctrlKey) return; e.stopPropagation(); if (!free()) return; e.preventDefault(); used(); if (calm.matches) { yaw += k * 10; draw(); } else { v = clamp(v + k * 110, -400, 400); go(); } });      // stopped here, or the ring below would turn with it

  // ---- blue to gold: both pictures are pinned in turn, and the page drives them
  function turning() {
    const [first, worn] = all.querySelectorAll('.worn'), blue = first.querySelector('img'), figure = all.querySelector('figure'), [long, close] = all.querySelectorAll('.turns'), face = paper(1600, 1120), ink = face.getContext('2d'), clean = new AbortController(), on = { signal: clean.signal };
    let stop = false, ring = null, head = null, D = 0, E = -1, seen = false, was = performance.now(), vw = 0, vh = 0, place = 0, slot = [1, 0, 0];
    all.classList.add('pinned'); long.style.setProperty('--long', SHED.ring); close.style.setProperty('--long', SHED.head);
    function measure() { vw = long.clientWidth; vh = worn.offsetHeight; slot = [box.offsetWidth, box.offsetLeft, box.offsetTop]; Object.assign(blue.style, { width: slot[0] + 'px', left: slot[1] + 'px', top: slot[2] + 'px' }); }
    const where = e => -e.getBoundingClientRect().top / vh, gold = () => D >= SHED.gold;
    addEventListener('resize', () => { const h = vh, at = place; measure(); if (h !== vh && seen && at > 0 && at < SHED.ring + SHED.head + 2) requestAnimationFrame(() => scrollBy({ top: (at - where(all)) * vh, behavior: 'instant' })); }, on);         // the same moment, whatever the window; after the films have measured themselves
    worn.addEventListener('focusin', () => { if (!gold()) scrollTo({ top: scrollY + long.getBoundingClientRect().top + SHED.rest * vh + 2, behavior: 'instant' }); }, on);                                     // Tab reaches the bracelet from anywhere, and the page follows
    const eye = new IntersectionObserver(es => { const now = es.at(-1).isIntersecting; if (now && !seen && !stop) { was = performance.now(); requestAnimationFrame(frame); } seen = now; }); eye.observe(all); measure();
    function frame(time) {
      if (stop || !seen) return; requestAnimationFrame(frame); const dt = clamp((time - was) / 1000, 0, .05); was = time; place = where(all); const to = clamp(where(long), 0, SHED.ring), goal = yaw ? Math.max(to, SHED.gold) : to, ease = 1 - Math.exp(-dt / .11);
      if (ring || !goal) D += (goal - D) * ease; if (Math.abs(goal - D) < .0004) D = goal;
      if (to < SHED.gold && yaw) { held = null; v = 0; const h = 360 * Math.round(yaw / 360); yaw = h + (yaw - h) * Math.exp(-dt / .12); if (Math.abs(yaw - h) < 2.5) yaw = 0; draw(); }               // turned away by hand: it comes round to the front before any scale turns back
      const [w, l, t] = shedPlace(D, vw, vh, slot), lay = `translate(${l - slot[1]}px,${t - slot[2]}px) scale(${w / slot[0]})`, p = shed(D); blue.style.transform = box.style.transform = lay;
      first.lastElementChild.classList.toggle('on', D < .42); worn.lastElementChild.classList.toggle('on', D > SHED.rest - .03); box.classList.toggle('free', D > SHED.rest - .02);
      if (ring && (p < 1 || !pics)) { ring(pen, p, time / 1000); shown = -1; if (!canvas.parentNode) front.after(canvas); first.classList.add('drawn'); } else if (pics) draw();
      const near = where(close); if (head && near > -1) { const p = shedHead(near); E = E < 0 ? p : E + (p - E) * ease; head(ink, E, time / 1000); if (!face.parentNode) figure.firstElementChild.after(face); }
    }
    function fail(why) {
      if (stop) return; stop = true; film = null; console.warn('plain snake:', why); clean.abort(); eye.disconnect(); const next = all.nextElementSibling, top = next.getBoundingClientRect().top, here = all.getBoundingClientRect().top < innerHeight / 2 && top > 0, late = gold();
      all.classList.remove('pinned'); first.classList.remove('drawn'); face.remove(); blue.removeAttribute('style'); box.removeAttribute('style'); shown = -1; if (pics) draw(); else canvas.remove();
      if (here) (late ? worn : all).scrollIntoView({ behavior: 'instant' }); else if (top <= 0) scrollBy({ top: next.getBoundingClientRect().top - top, behavior: 'instant' });
    }
    return { gold, async load() { try { const add = painter(fail); ring = await add(['blue-00', '00', '00-map'], WIDE, TALL, [.60, .57]); head = await add(['blue-head', 'head', 'head-map'], 1600, 1120, [.58, .5]); } catch (e) { fail(e); } } };
  }
}
