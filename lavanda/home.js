// The first screen: the shop's ten bouquets in a row on one counter, the middle one in front, all turning. In the row they are a film of the 3D itself (img/turn-<i>, see README.md); the middle one at rest and the one brought forward are live 3D, taken over at the same angle and in the same light.
import { RANGES, TURN, TILT, VIEWS, gather, another } from './data.mjs';

const $ = s => document.querySelector(s), root = document.documentElement, range = $('#range'), wall = $('.wall'), shelf = $('.shelf'), sheet = $('#turn'), canvas = $('#live'), near = $('#near'), card = $('.card'), again = $('#again'), film = $('.film video'), top = $('.top'), spot = $('.spot'), counter = $('.counter'), low = $('.low'), [slab, edge] = counter.children, looks = near.querySelectorAll('[data-view]'), hand = near.querySelector('.hand');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), mouse = matchMedia('(hover: hover) and (pointer: fine)'), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2, SPIN = TAU * TURN.fps / TURN.frames, ASPECT = TURN.cell[0] / TURN.cell[1], FOOT = .92, FACE = 1800, N = RANGES.length;
const items = [...wall.querySelectorAll('button')].map((el, i) => ({ el, i, seed: +el.dataset.seed, video: null, at: 0, stamp: 0, fresh: false, born: 0 })); // at: where its film is, and when (stamp) that frame was on
let pos = TURN.first, goal = pos, speed = 0, held = false, still = 0, out = 0; // pos: which bouquet is in the middle, counted on without end. goal: where it goes. still: since when it stands. out: 0 the row, 1 one brought forward
let cur = -1, seed = 0, seen = true, frame = 0, then = 0, dirty = true, S = { x: 0, y: 0, w: 1, W: 1, H: 1 }; // cur: brought forward, or -1. S: the place in the middle
const open = () => cur >= 0, wrap = i => ((i % N) + N) % N, away = i => { const d = wrap(i - pos + N / 2) - N / 2; return d; }, centre = () => wrap(Math.round(pos)), moving = () => held || Math.abs(goal - pos) > .002;

// ---- the row, drawn by one small canvas: ten pictures, one texture each. No WebGL: the same from the still pictures
let ratio = 1;
const pens = {
  gl() {
    const gl = sheet.getContext('webgl', { antialias: false, powerPreference: 'high-performance' }); if (!gl) return null;
    const p = gl.createProgram(), add = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); };
    add(gl.VERTEX_SHADER, 'attribute vec2 at; uniform vec4 box; varying vec2 v; void main() { v = at; gl_Position = vec4((box.xy + at * box.zw) * vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }');
    const [cw, ch] = TURN.cell, F = TURN.floor, all = ch * 2 + F, n = x => x.toFixed(5);
    add(gl.FRAGMENT_SHADER, `precision highp float; uniform sampler2D pic; uniform float clear, reel, mist; uniform vec2 dot; varying vec2 v;
      vec4 one(vec2 q) { if (reel < .5) return texture2D(pic, q); q.y = clamp(q.y, .0015, .9985) * ${n(ch / all)}; float a = clamp(texture2D(pic, q + vec2(0., ${n(ch / all)})).g * 1.07 - .035, 0., 1.); return vec4(texture2D(pic, q).rgb * a, a); }
      vec4 dark(vec2 o) { vec2 q = vec2(clamp(v.x + o.x, .004, .996) * .5, ${n(ch * 2 / all)} + clamp((v.y + o.y - ${n(1 - F / ch)}) * ${n(ch / all)}, ${n(1 / all)}, ${n((F - 1) / all)})); float a = max(0., texture2D(pic, q).g * 1.015 - .015); return vec4(texture2D(pic, q + vec2(.5, 0.)).rgb * a, a); }
      void main() { vec4 c = (one(v + dot * vec2(.125, .375)) + one(v + dot * vec2(-.375, .125)) + one(v + dot * vec2(-.125, -.375)) + one(v + dot * vec2(.375, -.125))) * .25;
        if (reel > .5 && v.y > ${n(1 - F / ch)}) { vec2 s = vec2(${n(1.6 / cw)}, ${n(1 / ch)}); c += (dark(s) + dark(-s) + dark(vec2(s.x, -s.y)) + dark(vec2(-s.x, s.y))) * .25 * (1. - c.a); }
        c.rgb = mix(c.rgb, vec3(.985, .915, .945) * c.a, mist); gl_FragColor = c * clear; }`); // reel: a picture of the film, in the three parts told in data.mjs. dot: one point of the screen, looked at in four places, or the small ones further back get steps along their outline. mist: further back it is paler
    gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); const at = gl.getAttribLocation(p, 'at'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const U = Object.fromEntries(['box', 'clear', 'reel', 'mist', 'dot'].map(k => [k, gl.getUniformLocation(p, k)]));
    return {
      take(t, src, reel) { if (!t.tex) { gl.bindTexture(gl.TEXTURE_2D, t.tex = gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); } else gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); t.reel = reel; },
      start() { gl.viewport(0, 0, sheet.width, sheet.height); gl.clear(gl.COLOR_BUFFER_BIT); },
      put(t, x, y, w, h, a, mist) { gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.uniform4f(U.box, x / S.W, y / S.H, w / S.W, h / S.H); gl.uniform2f(U.dot, S.W / w / sheet.width, S.H / h / sheet.height); gl.uniform1f(U.clear, a); gl.uniform1f(U.reel, t.reel); gl.uniform1f(U.mist, mist); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
    };
  },
  flat() { root.classList.add('still'); const g = sheet.getContext('2d'); return { take(t, src) { t.tex = src; }, start() { g.setTransform(ratio, 0, 0, ratio, 0, 0); g.clearRect(0, 0, S.W, S.H); }, put(t, x, y, w, h, a, mist) { g.globalAlpha = a * (1 - mist * .6); g.drawImage(t.tex, x, y, w, h); } }; },
}, pen = pens.gl() ?? pens.flat();
// where one stands, in the section: the middle one in front, the others further and further back on the same counter. All stand on their foot
const rest = t => { const d = away(t.i), a = Math.abs(d), s = a < 1 ? mix(1, .6, a * a * (3 - 2 * a)) : mix(.6, .42, clamp(a - 1)), w = S.w * TURN.size[t.i] * s, step = clamp(S.W * .35, S.w * .62, S.w * .98), x = Math.sign(d) * (a < 1 ? a : 1 + (a - 1) * .72) * step * (1 + out * .7); return { x: S.x + x - w / 2, y: S.y - (1 - s) * S.deep * .62 - w / ASPECT * FOOT, w, a }; };
// and where the one in front stands: as large as it can between the header and the foot of the window, clear of the card
const stand = () => { const W = root.clientWidth, H = innerHeight, k = S.card, head = S.head, foot = k.low ? H - k.h : H, left = k.low ? 0 : k.w, fill = mix(1.02, 1.42, clamp((TURN.size[cur < 0 ? centre() : cur] - .71) / .29)), h = Math.min((foot - head) * fill, (W - left) / ASPECT * 1.04), w = h * ASPECT; return { x: Math.max(left - w * .02, (W - w) / 2), y: foot - w / ASPECT * FOOT - H * .065 - Math.max(0, (foot - head) - h / fill) * .4, w }; };
const placeOf = t => { const p = rest(t); if (out > 0 && t.i === (open() ? cur : centre())) { const f = stand(); return { x: mix(p.x, f.x, out), y: mix(p.y, f.y, out), w: mix(p.w, f.w, out), a: 0 }; } return p; };
const paint = () => { dirty = false; if (!root.classList.contains('turning')) return; pen.start(); const mid = open() ? cur : centre(), front = L.i >= 0;
  for (const [t, p] of items.map(t => [t, placeOf(t)]).sort((a, b) => b[1].a - a[1].a)) { if (!t.tex) continue; let a = clamp(3.4 - p.a); if (t.i !== mid) a *= clamp(1 - out * 1.6); if (front && L.i === t.i) a *= L.other ? 1 - L.a : L.over ? 1 : 0; else if (front && open() && out > .5) a = 0; const age = calm.matches ? 1 : clamp((performance.now() - t.born) / 350); if (age < 1) { a *= age; dirty = true; ask(); } if (a > .004 && p.x < S.W && p.x + p.w > 0) { pen.put(t, p.x, p.y, p.w, p.w / ASPECT, a, .14 * clamp(p.a) + .12 * clamp(p.a - 1)); t.fresh = false; } }
};
const measure = () => {
  const r = range.getBoundingClientRect(), b = spot.getBoundingClientRect(), k = card.getBoundingClientRect(), W = range.clientWidth, H = range.clientHeight; ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(5e6 / (W * H))); const w = Math.round(W * ratio), h = Math.round(H * ratio); if (sheet.width !== w || sheet.height !== h) { sheet.width = w; sheet.height = h; sheet.style.width = `${W}px`; sheet.style.height = `${H}px`; }
  S = { x: b.left - r.left + b.width / 2, y: b.top - r.top + b.height * FOOT, w: b.width, W, H, deep: edge.offsetTop, back: counter.offsetTop, head: top.offsetHeight, card: { low: k.width > root.clientWidth * .8 || k.left > 40, h: k.height, w: k.right + 8 }, free: near.querySelector('.look').getBoundingClientRect().top - 6 }; paint(); ask();
};

// ---- the live one. i: whose place it has. other: a bouquet that is not in the range. v: how fast it turns. face: until when it keeps its front to the visitor
const L = { b: null, i: -1, seed: 0, other: false, yaw: 0, up: 0, v: 0, a: 1, slide: 0, face: 0, own: false, dir: 1, held: false, touched: false, goal: null, show: null, size: 0, wide: 1, slow: 16, ease: 1, warm: true, over: false, made: null }; // over: it is only just coming, its film still stands under it. made: the Bouquet as soon as there is one, b: when it can be shown
const playing = t => t.video && !t.video.paused, angle = (t, now) => TURN.start[t.i] + (t.at + (playing(t) ? clamp((now - t.stamp) / 1000, 0, .1) : 0)) * SPIN, round = a => a - TAU * Math.round(a / TAU);
const take = (i, s) => { L.b.set({ seed: s }); L.i = i; L.seed = s; L.other = s !== items[i].seed; L.v = 0; if (!open()) L.up = 0; L.face = performance.now() + FACE; dirty = true; };
// the counter comes up with the view: both its edges are where the eye would see them (edge() in bouquet.js)
let tilted = false; const lift = () => { const f = stand(); return (f.y + f.w / ASPECT * FOOT - S.y) * out; }, table = () => { const on = L.i >= 0 && Math.abs(L.up) > .002; if (on !== tilted) { counter.classList.toggle('tilt', tilted = on); if (!on) slab.style.transform = edge.style.transform = ''; } if (!on) return; const p = placeOf(items[L.i]), h = p.w / ASPECT, y = S.back + lift(), to = q => p.y + (1 - L.b.edge(1 - 2 * (q - p.y) / h)) / 2 * h, a = to(y), z = to(y + S.deep); slab.style.transform = `translateY(${a - y}px) scaleY(${(z - a) / 1000})`; edge.style.transform = `translateY(${z - y - S.deep}px)`; };
// the short show, once in a visit: the first bouquet brought forward tilts to its top and back, a hand beside it
const SEEN = 'lavanda-look-near', act = now => { const t = (now - L.show) / 1750, k = Math.sin(Math.PI * clamp(t)) ** 2, p = placeOf(items[L.i]); L.face = now + FACE; L.up = 1.02 * k; hand.style.translate = `${p.x + p.w * (.5 + .08 * k)}px ${p.y + p.w / ASPECT * (.4 + .24 * k)}px`; hand.classList.add('on'); if (t >= 1) end(); }, end = () => { if (!L.show) return; L.show = null; hand.classList.remove('on'); if (!L.goal) L.goal = [null, 0]; ask(); };
const facing = () => { for (const q of looks) { const [a, t] = VIEWS[q.dataset.view], on = `${!L.show && (L.touched || q.dataset.view === 'top') && Math.abs((L.goal?.[1] ?? L.up) - t) < .04 && (a === null || Math.abs(Math.abs(round(L.goal?.[0] ?? L.yaw)) - a) < .06)}`; if (q.getAttribute('aria-pressed') !== on) q.setAttribute('aria-pressed', on); } };
const live = (now, dt) => { // true: something still moves
  // it stands for the one brought forward, and, where there is a mouse, for the middle one too as soon as the row is at rest: the film gives way to the real thing at the same angle
  const want = open() ? cur : mouse.matches && !L.warm && !moving() && now - still > 260 ? centre() : -1, w = open() ? seed : want >= 0 ? items[want].seed : 0;
  if (L.i < 0) { if (want < 0 || !L.b?.has(w)) return false; const t = items[want]; L.yaw = angle(t, now); L.slide = 0; take(want, w); L.a = 0; L.over = !L.other && !calm.matches; if (!L.other && !L.over) L.a = 1; root.classList.remove('making'); }
  if (L.over) { dirty = true; L.a = Math.min(1, L.a + dt / .3); if (L.a === 1) L.over = false; }
  const mine = L.i === want && L.seed === w, t = items[L.i], ease = q => calm.matches ? 1 : 1 - Math.exp(-dt * q);
  if (L.over && !L.held && mine) { L.yaw = angle(t, now); L.face = now + FACE; } // the same angle as its film, until that is covered
  else if (open() && !mine) { if (!L.slide && !L.b.has(w)) return true; L.over = false; // another one is asked for: as soon as it is ready this one steps aside
    L.slide -= calm.matches ? 1 : dt / .11 * L.dir; L.a = clamp(1 - Math.abs(L.slide)); if (L.a <= 0) { if (!L.b.has(w)) return true; take(cur, w); L.slide = calm.matches ? 0 : L.dir; L.yaw = calm.matches ? 0 : -L.dir * 1.1; }
  } else {
    L.slide = Math.abs(L.slide) < .003 ? 0 : L.slide * (1 - ease(9));
    if (!open()) { // in the row: at the angle where its film is by now
      const off = round(L.yaw - angle(t, now)), k = ease(out > .01 || Math.abs(off) > .03 ? 9 : 60); L.yaw = angle(t, now) + off * (1 - k); L.up *= 1 - k; L.a = L.other ? clamp(L.a - dt * 5) : mix(L.a, 1, k);
      if (L.other ? L.a <= 0 : !mine && Math.abs(off) < .02 && out < .004) { L.i = -1; L.other = false; dirty = true; return true; }
    } else {
      L.a = mix(L.a, 1, ease(9));
      if (L.show === null && !L.touched && out === 1 && L.a > .99 && !L.slide && !calm.matches && now > L.face - FACE + 700) { let had; try { had = sessionStorage.getItem(SEEN); sessionStorage.setItem(SEEN, 1); } catch {} L.show = had ? 0 : now; }
      if (L.show) act(now);
      if (L.goal && !L.held && L.a > .97) { const k = ease(5), [a, t] = L.goal, d = a === null ? 0 : round(a - L.yaw); L.yaw += d * k; L.up += (t - L.up) * k; if (Math.abs(d) + Math.abs(t - L.up) < .004) { L.yaw += d * (1 - k); L.up = t; L.goal = null; } }
      else if (!L.held) { if (L.touched) { L.yaw += L.v * dt; L.v = Math.abs(L.v) < .004 ? 0 : L.v * (1 - ease(2.5)); } else if (now < L.face || calm.matches) L.yaw -= round(L.yaw) * ease(7); else { L.v += (SPIN - L.v) * ease(1.6); L.yaw += L.v * dt; } }
    }
  }
  // drawn as fine as it will stand, and less so where that is too slow
  const goal = Math.max(stand().w, open() ? 0 : S.w * TURN.size[L.i]), px = Math.round(Math.min(goal * clamp(devicePixelRatio || 1, 1.4, 2), 1300) * L.ease / 2) * 2, box = placeOf(t); if (L.size !== px || Math.abs(L.wide - goal) > .5) { L.size = px; L.wide = goal; canvas.style.width = `${goal}px`; canvas.style.height = `${goal / ASPECT}px`; }
  const high = box.w / ASPECT, free = q => clamp(q / high, .03, .3); L.b.show(L.yaw, L.up, px, Math.round(px / ASPECT), [free(S.head + 8 - box.y), free(box.y + high - S.free), .03]); if (open()) facing(); canvas.style.transform = `translate(${box.x + L.slide * box.w * .22}px, ${box.y}px) scale(${box.w / L.wide})`; canvas.style.opacity = L.a;
  if (dt < .05 && !L.warm) L.slow = mix(L.slow, dt * 1000, .05); if (L.slow > 26 && L.ease > .72) { L.ease *= .84; L.slow = 16; } return seen && (mine || open() || !L.other) ? L.held || !(mine && !L.slide && out % 1 === 0 && L.a > .99 && !L.goal && !L.show && (calm.matches || open() && L.touched && !L.v)) : true;
};

const tick = now => {
  frame = 0; if (L.own) return; const dt = Math.min(.05, (now - then) / 1000 || .016); then = now; let more = false;
  if (!held && pos !== goal) { pos = calm.matches || Math.abs(goal - pos) < .0008 ? goal : mix(pos, goal, 1 - Math.exp(-dt * 6.5)); still = now; dirty = more = true; if (pos === goal) films(); } if (held) more = dirty = true;
  const to = open() ? 1 : 0; if (out !== to) { out = calm.matches || Math.abs(to - out) < .003 ? to : mix(out, to, 1 - Math.exp(-dt * 8)); counter.style.transform = `translateY(${lift()}px)`; dirty = more = true; }
  const l = live(now, dt); table(); more ||= l || !open() && mouse.matches && !!L.b && !L.warm && L.i < 0; if (dirty || L.other || items.some(t => t.fresh)) paint(); canvas.style.visibility = L.i < 0 ? 'hidden' : 'visible'; if (more && seen && !document.hidden) ask();
};
const ask = () => { if (!L.own) frame ||= requestAnimationFrame(tick); };

// ---- along the row
let told = -1; const tell = i => { if (i === told) return; told = i; const b = gather(items[i].seed); $('#now-title').textContent = b.title; $('#now-name').textContent = b.name; $('#now-price').textContent = b.price; items.forEach(t => { if (t.i === i) t.el.setAttribute('aria-current', 'true'); else t.el.removeAttribute('aria-current'); }); const e = items[i].el; shelf.scrollTo({ left: e.offsetLeft + e.offsetWidth / 2 - shelf.clientWidth / 2, behavior: calm.matches ? 'auto' : 'smooth' }); };
const go = g => { goal = g; still = performance.now(); tell(wrap(Math.round(g))); films(); ask(); }, nearest = i => goal + (wrap(i - Math.round(goal) + N / 2) - N / 2); // the shorter way round
// ---- to the front and back
const words = () => { const b = gather(seed); $('#title').textContent = b.title; $('#name').textContent = b.name; $('#line').textContent = seed === items[cur].seed ? items[cur].el.dataset.line : b.line; $('#price').textContent = b.price; history.replaceState(null, '', `?b=${seed}`); };
let asker = null; const show = (i, s = items[i].seed, dir = 1) => {
  const first = !open(); cur = i; seed = s; L.dir = dir; L.touched = false; L.goal = null; L.show &&= 0; L.face = performance.now() + FACE; go(nearest(i)); if (!first) pos = goal; words(); if (L.b) { L.b.hurry = true; L.b.prepare(s).catch(e => console.warn(e)).then(() => { L.b.hurry = false; }); } start(true); if (!L.b && !root.classList.contains('still')) root.classList.add('making'); ask();
  if (first) { asker = document.activeElement; root.classList.add('open'); near.inert = false; range.inert = true; scrollTo({ top: 0, behavior: 'instant' }); near.querySelector('.main').focus({ preventScroll: true, focusVisible: false }); }
};
const hide = keys => { if (!open()) return; cur = -1; L.held = false; L.goal = null; end(); L.goal = null; root.classList.remove('open'); near.inert = true; range.inert = false; history.replaceState(null, '', location.pathname); (range.contains(asker) ? asker : $('.closer')).focus({ preventScroll: true, focusVisible: keys === true }); ask(); };
const step = d => { if (!open()) return go(Math.round(goal) + d); const i = wrap(cur + d); show(i, items[i].seed, d); };
items.forEach(t => t.el.addEventListener('click', () => go(nearest(t.i)))); document.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => step(+b.dataset.step))); $('.winter').addEventListener('click', () => go(nearest(0))); $('.closer').addEventListener('click', () => show(wrap(goal))); $('.back').addEventListener('click', hide);
addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || L.own) return; const x = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (x && seen) { e.preventDefault(); step(x); const t = document.activeElement; if (wall.contains(t)) items[wrap(goal)].el.focus({ preventScroll: true }); }
  if (open()) {
    if (e.key === 'Escape') hide(true);
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); look(null, clamp((L.goal?.[1] ?? L.up) + (e.key === 'ArrowUp' ? .14 : -.14), ...TILT)); }
    else if (e.key === 'Tab') { const all = [...near.querySelectorAll('a, button:not([inert])')], last = e.shiftKey ? all[0] : all.at(-1); if (document.activeElement === last || !near.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? all.at(-1) : all[0]).focus(); } }
  }
});
// a drag or a swipe over the row moves it along; a tap brings the middle one forward, or one from the side to the middle
let row = null; const under = (x, y) => items.map(t => [t, rest(t)]).filter(([, p]) => Math.abs(x - p.x - p.w / 2) < p.w * .4 && y > p.y + p.w / ASPECT * .3 && y < p.y + p.w / ASPECT).sort((a, b) => a[1].a - b[1].a)[0]?.[0];
range.addEventListener('pointerdown', e => { if (e.button || e.target.closest('button, a, .low')) return; row = { id: e.pointerId, x: e.clientX, y: e.clientY, px: e.clientX, t: performance.now(), from: pos, v: 0, go: false }; });
addEventListener('pointermove', e => {
  if (row?.id === e.pointerId) { const now = performance.now(), dx = e.clientX - row.x; if (!row.go && Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(e.clientY - row.y)) { row.go = held = true; root.classList.add('drag'); } if (row.go) { row.v = mix(row.v, (e.clientX - row.px) / Math.max(4, now - row.t), .4); pos = goal = row.from - dx / (clamp(S.W * .35, S.w * .62, S.w * .98)); still = now; tell(centre()); ask(); } row.px = e.clientX; row.t = now; }
  else if (!open() && !row && e.pointerType === 'mouse') { const r = range.getBoundingClientRect(); root.classList.toggle('on', !e.target.closest?.('button, a, .low') && !!under(e.clientX - r.left, e.clientY - r.top)); }
});
const drop = e => { if (row?.id !== e.pointerId) return; const f = row; row = null; root.classList.remove('drag'); if (f.go) { held = false; const v = performance.now() - f.t > 90 ? 0 : f.v, g = Math.round(pos - clamp(v * 1.1, -1.4, 1.4)); go(Math.abs(v) > .3 && g === Math.round(f.from) ? g - Math.sign(v) : g); return; } if (e.type === 'pointercancel' || Math.hypot(e.clientX - f.x, e.clientY - f.y) > 8) return; const r = range.getBoundingClientRect(), t = under(f.x - r.left, f.y - r.top); if (t) t.i === wrap(goal) ? show(t.i) : go(nearest(t.i)); };
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
let rolled = 0; range.addEventListener('wheel', e => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.2) return; e.preventDefault(); const now = performance.now(); if (Math.abs(e.deltaX) > 12 && now - rolled > 420) { rolled = now; step(Math.sign(e.deltaX)); } }, { passive: false }); // two fingers sideways
// in front: a drag on the bouquet turns and tilts it, two fingers do so anywhere; a swipe beside it or on the card goes to the next; a tap beside it goes back to all of them
let from = null; const fingers = new Map(), middle = () => { let x = 0, y = 0; for (const f of fingers.values()) { x += f.x / fingers.size; y += f.y / fingers.size; } return { px: x, py: y, t: performance.now() }; }, look = (yaw, up) => { L.goal = [yaw, up]; L.touched = true; L.v = 0; near.classList.add('known'); ask(); };
for (const q of looks) q.addEventListener('click', () => { const [a, t] = VIEWS[q.dataset.view]; look(a && round(L.yaw) < 0 ? -a : a, t); });
near.addEventListener('pointerdown', e => { end(); if (e.button || fingers.size > 1) return; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); const two = fingers.size > 1, b = stand(), h = b.w / ASPECT, on = two || e.target === near && Math.hypot((e.clientX - b.x - b.w / 2) / (b.w * .5), (e.clientY - b.y - h * .55) / (h * .46)) < 1; if (two && L.i < 0) return; from = { ...middle(), x: e.clientX, y: e.clientY, on, bare: e.target === near && !two }; if (on) { L.held = L.touched = true; L.v = 0; L.goal = null; near.classList.add('held'); ask(); } });
addEventListener('pointermove', e => { const f = fingers.get(e.pointerId); if (!f) return; f.x = e.clientX; f.y = e.clientY; if (!from?.on || !open()) return; const m = middle(), dx = (m.px - from.px) * .0095, dt = Math.max(4, m.t - from.t) / 1000; L.yaw += dx; L.v = mix(L.v, clamp(dx / dt, -7, 7), .4); L.up = clamp(L.up + (m.py - from.py) * .0068, ...TILT); if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > 12) near.classList.add('known'); Object.assign(from, m); });
const loose = e => { if (!fingers.delete(e.pointerId) || !from) return; if (fingers.size) { Object.assign(from, middle()); return; } const f = from, x = e.clientX - f.x, y = e.clientY - f.y; from = null; near.classList.remove('held'); if (f.on) { L.held = false; if (performance.now() - f.t > 90) L.v = 0; ask(); return; } if (!open() || e.type === 'pointercancel') return; if (Math.abs(x) > 45 && Math.abs(x) > 1.3 * Math.abs(y)) step(x < 0 ? 1 : -1); else if (f.bare && Math.hypot(x, y) < 8) hide(); };
addEventListener('pointerup', loose); addEventListener('pointercancel', loose); near.addEventListener('wheel', e => e.preventDefault(), { passive: false });
// «Собрать другой»: one that has not been seen yet, worked out ahead
let spare = 0; const next = () => { again.inert = true; spare = another(spare || items[0].seed); L.b.prepare(spare, false).then(() => { again.inert = !L.b.has(spare); }); }; again.addEventListener('click', () => { const s = spare; show(s % 10, s, 1); next(); });

// ---- films: the middle one first, then its neighbours, then the garden behind them, then the others one by one. Fetched whole, so the loop has no gap and any server will do
const run = () => { garden(); films(); if (seen && !document.hidden) ask(); };
// the garden can be skipped: it fades to one sharp picture (the film's own first frame) and stands still, so nothing of it is decoded. The choice holds for the visit; without one, whoever asked for less motion or less data begins with the picture and is sent no film
const KEPT = 'lavanda-film', clip = $('.clip'); let wanted = !calm.matches && !navigator.connection?.saveData; try { const had = sessionStorage.getItem(KEPT); if (had) wanted = had === 'on'; } catch {}
const garden = () => { clip.textContent = wanted ? 'Пропустить' : 'Смотреть фильм'; wanted ? clip.setAttribute('aria-label', 'Пропустить фильм') : clip.removeAttribute('aria-label'); const here = wanted && !!film.src; film.classList.toggle('on', here); here && seen && !L.own && !document.hidden ? film.play().catch(() => {}) : film.pause(); };
const films = () => { const on = seen && !L.own && !document.hidden && !calm.matches; for (const t of items) if (t.video) { const d = Math.min(Math.abs(away(t.i)), Math.abs(wrap(t.i - goal + N / 2) - N / 2)); if (on && d < 1.9 && (!open() || t.i === cur)) { if (t.video.paused) t.video.play().catch(() => {}); } else if (!t.video.paused) t.video.pause(); } }; // only what is in view runs
const plays = async (type, w, h) => { try { const r = await navigator.mediaCapabilities.decodingInfo({ type: 'file', video: { contentType: type, width: w, height: h, bitrate: 1.5e6, framerate: 30 } }); return r.supported && (r.powerEfficient || w < 1500); } catch { return false; } };
// a file, whole, and how much of it has come so far
const bytes = async (url, got) => { const r = await fetch(url); if (!r.ok) throw new Error(url); if (!r.body?.getReader) return r.blob(); const all = +r.headers.get('content-length') || 0, from = r.body.getReader(), had = []; let n = 0; for (;;) { const { done, value } = await from.read(); if (done) break; had.push(value); got(n += value.length, all); } return new Blob(had, { type: r.headers.get('content-type') ?? '' }); };
const load = async (v, name, w, h, got = () => {}) => { const kind = await plays('video/webm; codecs="av01.0.12M.08"', w, h) ? 'webm' : 'mp4', b = await bytes(`img/${name}.${kind}`, got); await new Promise((ok, no) => { v.muted = v.loop = v.playsInline = true; v.onloadeddata = ok; v.onerror = () => no(new Error(`${name}.${kind}`)); v.src = URL.createObjectURL(b); v.load(); }); };
const picture = async t => { if (t.tex) return; const i = new Image(); i.src = `img/turn-${t.i}.webp`; await i.decode(); if (!t.tex) { pen.take(t, i, 0); t.born = t === beside[0] ? -1e9 : performance.now(); dirty = true; ask(); } };
const reel = async (t, told) => { if (t.video || root.classList.contains('still') || calm.matches) return; const v = t.video = document.createElement('video'), [w, h] = TURN.cell; try { await load(v, `turn-${t.i}`, w, h * 2 + TURN.floor, told); } catch (e) { t.video = null; throw e; }
  let n = 0; const got = (now, m) => { if (n++) { t.at = m?.mediaTime ?? v.currentTime; t.stamp = m?.expectedDisplayTime ?? now ?? performance.now(); if (!(L.i === t.i && !L.other && !L.over && out === 0 || L.i >= 0 && open() && out === 1)) { pen.take(t, v, 1); t.fresh = true; ask(); } } v.requestVideoFrameCallback?.(got); }; /* never the first one: a film that has not run yet comes upside down in Chrome, a black flash over the still */ if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(got); else setInterval(() => { if (!v.paused) got(performance.now()); }, 33); films(); };
const beside = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5].map(d => items[wrap(TURN.first + d)]);
const row0 = async () => { const e = items[TURN.first].el; shelf.scrollLeft = e.offsetLeft + e.offsetWidth / 2 - shelf.clientWidth / 2; await picture(beside[0]); root.classList.add('turning'); measure(); await Promise.all(beside.slice(1, 5).map(picture)); if (calm.matches || root.classList.contains('still')) return; await after(); root.classList.add('filming'); try { await reel(beside[0], (n, all) => { if (all) root.style.setProperty('--f', (n / all).toFixed(3)); }); } finally { root.classList.remove('filming'); } };
const after = () => rush && three; // somebody has asked for the 3D: the films let it pass
const later = async () => { await after(); for (const t of beside.slice(5)) await picture(t); if (!navigator.connection?.saveData) for (const t of beside.slice(3)) await reel(t); };
const both = async () => { for (const t of beside.slice(1, 3)) { await after(); await reel(t); } };
let made = null; const make = () => wanted && !root.classList.contains('still') ? made ??= (async () => { await after(); const tall = innerWidth / innerHeight < 13 / 12; await load(film, tall ? 'film-tall' : 'film', tall ? 540 : 1280, tall ? 960 : 800); run(); })().catch(e => { console.warn(e); made = null; wanted = false; run(); }) : null; // it did not come: the picture stays and the button offers it again
// ---- the live 3D: fetched after the first films, on phones too, or at once when it is asked for (now). --p is what is really here: the files, then the steps of the setting up. Set up in the spare moments of the page, so nothing stands still for it
const parts = JSON.parse(canvas.dataset.parts), have = { files: 0, set: 0 }, tellP = () => root.style.setProperty('--p', (have.files * .6 + have.set * .4).toFixed(3));
const bring = async () => { const all = parts.reduce((n, p) => n + p[1], 0); let n = 0; await Promise.all(parts.map(async ([f, size]) => { let had = 0; const to = k => { k = Math.min(k, size); n += k - had; had = k; have.files = n / all; tellP(); }; try { await bytes(f, to); } catch { /* whoever needs it asks again */ } to(size); })); };
let begun = null, rush = false, own = null; const builder = () => own ??= (async () => { for (let i = 0; ; i++) try { return await import(i ? `./builder.js?${i}` : './builder.js'); } catch (e) { if (i > 2) { own = null; throw e; } await new Promise(r => setTimeout(r, 400 * 3 ** i)); } })(); // a file lost on the way is asked for again: without it a link to a bouquet stayed on this page
const start = now => { if (now) { rush = true; if (L.made) L.made.hurry = true; } return begun ??= (async () => { if (root.classList.contains('still')) return; await bring(); const { Bouquet } = await import('./bouquet.js'), b = L.made = new Bouquet(canvas, { alone: true }); b.hurry = rush; b.told = x => { have.set = x; tellP(); }; await b.ready; const first = open() ? cur : centre(); await b.first(open() ? seed : items[first].seed); have.set = 1; tellP(); b.hurry = false; L.b = b; got(b); if (open()) b.prepare(seed); ask();
  const pause = () => new Promise(r => setTimeout(r, 90)), free = () => !L.own && L.i < 0 && !moving() && !open() && !document.hidden, quiet = async () => { while (b.working || !free()) await pause(); };
  // «Свой букет» next: its file, its pictures and each of its flowers and vessels once, behind the page
  const { warm } = await builder(); await warm(b, quiet);
  for (let k = 0; k < N; k++) await b.prepare(items[(first + k) % N].seed, k === 0);
  // each is set up and drawn once, very small and unseen, while nobody has asked for one: the first time costs, and would be felt under the finger
  for (const t of items) { await quiet(); b.set({ seed: t.seed }); await pause(); if (free()) b.show(0, 0, 54, 60); await pause(); } L.warm = false; next(); ask(); })().catch(e => { console.warn(e); root.classList.remove('making'); got(null); }); };
// ---- «Собрать свой букет»: its own file, fetched when it is asked for. It borrows the live canvas and gives it back
const leave = () => { sheet.after(canvas); L.own = false; L.i = -1; L.size = 0; L.other = false; range.inert = false; still = performance.now(); measure(); run(); };
let got; const three = new Promise(r => { got = r; }); const build = async (hash = '') => { if (open()) hide(); L.own = true; canvas.style.visibility = 'hidden'; range.inert = true; run(); rush = true; let m; try { m = await builder(); } catch (e) { console.warn(e); return leave(); } if (root.classList.contains('still')) got(null); /* the window and its two pictures first, they are small */ Promise.allSettled(['own-basket', 'own'].map(f => { const i = new Image(); i.fetchPriority = 'high'; i.src = `img/${f}.webp`; return i.decode(); })).then(() => start(true)); m.open({ hash, live: canvas, get: () => three, leave }); };
document.querySelectorAll('[data-own]').forEach(q => q.addEventListener('click', () => build())); for (const q of document.querySelectorAll('[data-own], .closer')) for (const e of ['pointerenter', 'focus']) q.addEventListener(e, () => start(), { once: true }); // a hand near the button: begin
const called = () => { if (location.hash.startsWith('#svoy') && !L.own) build(location.hash); }; addEventListener('hashchange', called);

clip.addEventListener('click', () => { wanted = !wanted; try { sessionStorage.setItem(KEPT, wanted ? 'on' : 'off'); } catch {} if (wanted) { film.currentTime = 0; make(); } run(); }); garden();
new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }, { rootMargin: '-15% 0px 0px' }).observe(range); document.addEventListener('visibilitychange', run); calm.addEventListener('change', () => { if (calm.matches) wanted = false; run(); }); new ResizeObserver(measure).observe(range); addEventListener('resize', measure); addEventListener('scroll', () => top.classList.toggle('ground', range.getBoundingClientRect().bottom < innerHeight * .5), { passive: true });
const asked = Number(new URLSearchParams(location.search).get('b')); if (Number.isInteger(asked) && asked >= 1000 && asked <= 9999) { measure(); show(asked % 10, asked); } called();
row0().catch(e => console.warn(e)).then(() => { if (!navigator.connection?.saveData) start(); return both(); }).catch(e => console.warn(e)).then(make).then(later).catch(e => console.warn(e))
