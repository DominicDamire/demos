// The home page: the tower goes up by itself, like a film, and can be turned while it does; then the same tower is where a floor is picked.
// The time in the film is the only state of the story; the floor is the only state of the picker, and says which kind of flat it is; `off` and `tilt` are where you stand.
import { Tower, level } from './tower.js';
import { BLADES } from './town.js';
import { SITE, FLOORS, GARDENS, SKY, FLATS, SPEC, flatOn, setOf, nearest, floorsOf, priceOf, walkLink, gbp } from './data.mjs';
import { loading, stops } from './loading.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, steps = $$('.step'), canvas = $('#building');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), stacked = matchMedia('(max-aspect-ratio: 4/5) and (min-width: 701px) and (max-width: 1199px), (max-aspect-ratio: 3/5) and (max-width: 700px)'); // the same rule as in home.css: words under the picture only when the window is upright
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = x => x * x * (3 - 2 * x);
const LAST = steps.length - 1; // steps 0..6, and 7 is the picker
let house = null, flying = false, p = 0, aim = 0, then = 0, frame = 0, leap = null, pick = { floor: 24, id: '' }, shown = 0;
let mouse = null, moved = false; // where a mouse last was; whether the film has moved since
const stage = $('.stage'), sheet = $('.sheet'), bar = $('.top'), open = () => p > 6.4;

// ---- the film: seconds in, p out. A little slower at each chapter than between two, so the camera has no corners in its path
const HOLD = 3.2, EACH = 4, UP = HOLD + LAST * EACH, END = UP + 2.8; // the finished tower first, then the chapters, then the finished tower again, and the picker opens
const story = t => { const s = clamp((t - HOLD) / EACH, 0, LAST); return s - Math.sin(s * 2 * Math.PI) / (2 * Math.PI) * 0.65 + ease(clamp((t - UP - 1.2) / 1.6)); };
let time = 0, on = false, scrub = null; const key = $('.play'), inView = () => sheet.getBoundingClientRect().top > innerHeight * 0.4;
const playing = v => { on = v && time < END; const say = on ? 'Pause the film' : time < END ? 'Play the film' : 'Play the film again'; key.dataset.now = on ? 'pause' : time < END ? 'play' : 'again'; key.setAttribute('aria-label', say); go(); };
const seek = t => { time = clamp(t, 0, END); aim = story(time); if ((p < 0.05 && aim > 6.99) || (p > 6.99 && aim < 0.05)) { leap = aim > 1 ? 0 : 1; p = aim; if (calm.matches) leap = null; } if (time >= END) playing(false); go(); }; // from the finished tower to the picker and back there is nothing to build, only the evening comes
const film = { hold: () => playing(false), play: () => playing(true), at: q => { let a = 0, b = END; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; story(m) < q ? a = m : b = m; } time = q >= 7 ? END : q ? b : 0; playing(false); p = aim = q; leap = null; go(); }, get time() { return time; }, get on() { return on; }, END, turn: (a, b = 0) => { off = a; sway = swing(time); off -= sway; tilt = b; go(); }, get stood() { return [off + sway, tilt]; } }; // for fit.test.mjs
const chapter = i => i ? HOLD + i * EACH : 0;
key.addEventListener('click', () => { if (time >= END) seek(HOLD - 1); playing(!on); });

// ---- where you stand. off, tilt: what you turned it yourself, in degrees. sway: the slow swing of the film, there and back, which stops while you turn
let off = 0, tilt = 0, sway = 0, speed = 0, touched = -1e9; const SWAY = -55, swing = t => calm.matches ? 0 : SWAY * (1 - Math.cos(2 * Math.PI * clamp(t / END))) / 2;
const grip = () => { const [a, b] = house.girth(); return 90 / (b - a); }; // degrees to a pixel: the front goes a little slower than the finger
const turned = () => { touched = performance.now(); hint.classList.remove('on'); };
const swingBy = dt => {
  const was = sway, d = (swing(time) - sway) * (1 - Math.exp(-dt * 6)); sway = Math.abs(d) < 0.002 ? swing(time) : sway + d; if (held || speed || performance.now() - touched < 1500) off -= sway - was; // all of the step, the last bit too: with short frames every step is a last bit
  if (speed && !held) { off += speed * dt; speed *= Math.exp(-dt * 3.2); if (Math.abs(speed) < 1.5) speed = 0; }
};

// where the tower stands: a third of the way across, or right of the middle in an upright window, between the lift and the words. Read once per resize, from the top of the stage: it may have been scrolled away
let free = null;
const measure = () => {
  const past = root.classList.contains('past'); root.classList.remove('past'); // the menu as it is over the picture
  const w = canvas.clientWidth, h = canvas.clientHeight, up = stage.getBoundingClientRect().top, box = (s, y = up) => { const r = (s.nodeType ? s : $(s)).getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top - y, bottom: r.bottom - y }; }, top = box('.top', 0), wide = !stacked.matches, gap = Math.min(w, h) * 0.02, left = box('.count').right + gap;
  const was = root.classList.contains('picking'); root.classList.remove('picking'); const shut = box('.finder').left || w; root.classList.add('picking'); const whole = box('.finder'); root.classList.toggle('picking', was); // the finder as it is when shut (the smallest windows hide it, and then its left is 0), and as it will be when it is open
  const words = box(steps[2]), from = box('.lift').right + gap, low = box('.count').bottom + gap, head = Math.max(words.bottom + gap, low), pit = !wide ? [from, low, w - gap, words.top - gap] : h - head > h * 0.45 ? [from, head, shut - gap, h - gap * 2] : [from, low, words.left - gap, h - gap]; // the hole in the ground is wide and flat: it goes under the number, and under the words where there is room
  root.classList.toggle('past', past);
  return Object.assign([box('.step'), whole].map(words => {
    const right = wide ? words.left - gap : w - gap, need = Math.min(h * 0.17, (right - left) / 2), mid = clamp(w * (wide ? 0.36 : 0.57), left + need, right - need), half = Math.min(mid - left, right - mid), under = top.left < mid + need;
    return { box: [mid - half, under ? top.bottom + gap * 1.4 : gap * 1.5, mid + half, wide ? h - gap * 2 : words.top - gap], under };
  }), { pit, rest: { left: box('.lift').right + 8, right: (wide ? whole.left : w) - 8, top: 8, bottom: (wide ? h : whole.top) - 8, count: box('.count'), menu: top } }); // rest: what the label on the tower may use
};
const room = () => { free ||= measure(); const k = leap !== null ? ease(leap) : ease(clamp((p - LAST) / (stacked.matches ? 0.4 : 1))); // upright, the tower is out of the way before the finder grows up to it
  const d = ease(clamp(1.25 - Math.abs(p - 2) * 1.5)), low = canvas.clientWidth > 700 || stacked.matches ? 0 : ease(clamp(1.25 - Math.abs(p - 3) * 1.5)); // the core is still lower than the number: in a small window it may stand under it, clear of the words
  return [...free[0].box.map((x, i) => mix(mix(mix(x, free[1].box[i], k), free.rest.left, i ? 0 : low), free.pit[i], d)), !stacked.matches && canvas.clientWidth > 420]; }; // the last says that the camera may go close. On a small phone it stays back, or the tower runs under the words
const hint = $('.hint'), count = $('.count'), lift = $('.lift'), told = new Map(), put = (el, k, v) => { if (told.get(k) !== v) { told.set(k, v); el.style.setProperty(k, v); } };
const covers = () => p > 1.3 && canvas.clientWidth <= 860 && !stacked.matches; // in a small window that is not upright the hint to turn it would lie on the building site: it goes when the ground opens
const NAMES = ['Ground', 'Drawing', 'Piles', 'Core', 'Floors', 'Glass', 'Lights']; // the stops of the lift, seven floors apart, one for each chapter
const tell = () => {
  steps.forEach((s, i) => { // a chapter's words stay solid until the next ones take their place
    const d = p - i, on = clamp((i === LAST && d > 0 ? 0.28 - d : 0.5 - Math.abs(d)) / 0.06), k = `o${i}`; if (told.get(k) !== on) { told.set(k, on); s.style.opacity = on; s.style.visibility = on ? 'visible' : 'hidden'; s.inert = on < 0.5; } });
  if (covers()) hint.classList.remove('on');
  const { night } = Tower.mood(p), picking = open(), at = picking ? pick.floor : Math.min(p, LAST) * 7, n = Math.round(at); // with the finder open, the number and the lift say what it says
  put($('.car'), '--car', (at / 42).toFixed(4));
  if (told.get('n') !== n) { told.set('n', n); $('b', count).textContent = n || 'G'; $('span', count).textContent = n ? 'Floor' : 'Ground'; }
  const stop = Math.min(LAST, Math.round(p)); if (told.get('stop') !== stop) { told.set('stop', stop); $$('a', lift).forEach((a, i) => (i === stop ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current'))); }
  root.classList.toggle('dusky', night > 0.5); root.classList.toggle('picking', picking); $('#floor').disabled = !picking;
  root.classList.toggle('past', sheet.getBoundingClientRect().top <= bar.offsetTop + bar.offsetHeight);
};
const draw = now => {
  const dt = clamp((now - then) / 1000 || 0.016, 0, 0.12); then = now; frame = 0; // a hidden tab has no frames, and a long one holds the film up: it does not skip
  const run = on && !scrub && inView() && !document.hidden; if (run) { time = Math.min(END, time + dt); if (time >= END) playing(false); }
  const was = p; aim = story(time); p = Math.abs(aim - p) < 0.0006 ? aim : p + (aim - p) * (1 - Math.exp(-dt * 9)); if (leap !== null) { leap = clamp(leap + (aim > 1 ? dt : -dt) / 0.8); if (leap === (aim > 1 ? 1 : 0)) leap = null; }
  moved ||= p !== was; swingBy(dt); pose(); light(); tell();
  if (run || p !== aim || leap !== null || (speed && !held) || sway !== swing(time)) frame ||= requestAnimationFrame(draw); else { rested(); if (moved) { moved = false; under(); } }
};
const pose = () => house?.place(...room()).turn(off + sway, tilt).making(p, leap === null ? null : ease(leap));
const go = () => { if (flying || frame || root.classList.contains('nogl')) return; then = performance.now(); frame = requestAnimationFrame(draw); };
addEventListener('scroll', go, { passive: true }); document.addEventListener('visibilitychange', go); const anew = () => { free = null; go(); }; addEventListener('resize', anew); calm.addEventListener('change', go); stacked.addEventListener('change', anew); document.fonts?.ready.then(anew);
$('[data-start]').addEventListener('click', () => { if (time < HOLD) seek(HOLD); playing(true); });
stage.addEventListener('focusin', e => { if (e.target.matches(':focus-visible') && e.target.getBoundingClientRect().bottom > sheet.getBoundingClientRect().top) scrollTo({ top: 0 }); }); // from the keyboard, back to something the sheet covers
lift.insertAdjacentHTML('afterbegin', NAMES.map((n, i) => `<a href="#flats" draggable="false" style="--at:${(i / LAST).toFixed(4)}"><span class="glass">${n}</span></a>`).join(''));
// the lift is the line of the film: press a stop, or take the car along
const along = e => { const r = lift.getBoundingClientRect(), end = parseFloat(getComputedStyle(lift, '::before').top), k = clamp((r.bottom - end - e.clientY) / (r.height - 2 * end)); return k < 0.02 ? 0 : mix(HOLD, UP, k); };
lift.addEventListener('pointerdown', e => { if (open() || e.button || !e.isPrimary) return; scrub = { y: e.clientY, way: false }; });
addEventListener('pointermove', e => { if (!scrub || !e.isPrimary) return; if (!scrub.way && Math.abs(e.clientY - scrub.y) > 5) { scrub.way = true; lift.classList.add('drag'); lift.setPointerCapture(e.pointerId); } if (scrub.way) seek(along(e)); });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { if (!scrub) return; lift.classList.remove('drag'); const { way } = scrub; scrub = null; if (way) { lift.dataset.moved = 1; setTimeout(() => delete lift.dataset.moved); } go(); });
lift.addEventListener('click', e => { const a = e.target.closest('a'); if (open()) return; e.preventDefault(); if (!lift.dataset.moved) seek(a ? chapter($$('a', lift).indexOf(a)) : along(e)); }); lift.addEventListener('dragstart', e => e.preventDefault());

// ---- the picker
const light = (ms = 350) => { const n = open() ? pick.floor : 0; if (n !== shown) { shown = n; house?.floor(n, calm.matches ? 0 : ms); tell(); } if (n && pick.id) house?.room(pick.id); };
const plan = ({ plan: f }) => { // the plan of the walk-through itself, the same way up as in its corner: the main windows at the top
  const box = (x0, y0, x1, y1, c) => `<rect class="${c}" x="${x0}" y="${y0}" width="${+(x1 - x0).toFixed(2)}" height="${+(y1 - y0).toFixed(2)}"/>`, out = f.rooms.find(r => r.out), left = out ? out.x0 : 0;
  const line = f.rooms.map(r => box(r.x0, r.z0, r.x1, r.z1, r.out ? 'deck' : 'inner')).join(''), gaps = f.openings.map(o => { const a = o.c - o.w / 2, b = o.c + o.w / 2, [p, q] = o.at, c = o.glaze ? 'pane' : 'gap', e = o.glaze ? 0.1 : 0; return o.entry ? '' : o.axis === 'z' ? box(a, p + e, b, q - e, c) : box(p + e, a, q - e, b, c); }).join('');
  return `<svg viewBox="${left - 0.35} -.35 ${Math.max(f.w - left, 13) + 0.7} 8.7" preserveAspectRatio="xMinYMid meet" aria-hidden="true">${box(-0.3, -0.3, f.w + 0.3, f.d + 0.3, 'wall')}${line}${gaps}</svg>`;
};
const fits = () => { const n = $('form [name=floor]'); n.setCustomValidity(flatOn(+n.value) ? '' : 'not there'); }; // the floor says which flat it is, so only a floor without flats is wrong
$('.kinds').innerHTML = Object.entries(FLATS).map(([id, f]) => `<button type="button" data-id="${id}" data-to="${f.floors[0]}" aria-label="${f.name}, floors ${floorsOf(id)}">${f.short}</button>`).join('');
const LOW = FLOORS[0], TOP = FLOORS.at(-1), GARDEN = { name: 'Sky garden', short: 'Sky garden' }; // on a garden floor there is no flat: pick.id is empty, and with it go the price, the plan and the way in
const views = {}, view = a => views[a] ||= Object.assign(new Image(1040, 520), { decoding: 'sync', alt: `The planted terrace on floors ${a} and ${a + 1}`, src: `img/garden-${a}.webp` }); // each garden from outside, taken by assets/tools/gardens.mjs. One picture kept for good, so it never blinks
const roomy = matchMedia('(min-width: 701px) and (min-height: 471px), (max-aspect-ratio: 3/5) and (min-width: 380px) and (min-height: 761px)'); roomy.onchange = () => say(); // where the finder has a drawing it has room for that picture. The same rule is in home.css
const step = by => { const n = pick.floor + by; return n < LOW || n > TOP ? 0 : n; };
// once a floor is picked and nothing moves its flat is opened behind the page: then it slides out at once when you ask for it
let early = 0; const rested = () => { clearTimeout(early); early = setTimeout(() => { if (pick.id && house && open() && !flying && !frame && !held && !document.hidden && !navigator.connection?.saveData) open1(pick.id, pick.floor); }, 300); };
// walk.js asks before every piece of work whether it has to wait: while you turn the tower or run through the floors
window.hush = () => !flying && !!(held || frame || house?.frame || house?.moves.size);
const say = () => {
  const n = pick.floor, id = flatOn(n) || '', f = FLATS[id] || GARDEN, r = $('#floor'); r.value = n; r.setAttribute('aria-valuetext', `Floor ${n}, ${f.name}${id ? '' : ', shared by all residents'}`); $$('[data-by]').forEach(b => { b.disabled = !step(+b.dataset.by); });
  if (id !== pick.id) { pick.id = id; $('.finder').classList.toggle('garden', !id); $('.drawing').innerHTML = id && plan(f); $('[data-name]').textContent = f.name; $$('.kinds button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id)); }
  $$('.zone, .lift .band').forEach(z => z.classList.toggle('on', n >= z.dataset.to && n <= z.dataset.top));
  const [a, b] = SKY.find(([a, b]) => n >= a && n <= b) || []; $('.floors output').textContent = `Floor ${n}`; $('.facts').innerHTML = id ? `<b>${f.area} m²</b> ${f.aspect}. ${Math.round(level(n))} metres up.` : `<b>${f.name}</b> <span>${BLADES[0].belt === a ? 'West' : 'East'} side, floors ${a}-${b}, ${Math.round(level(a))} metres up.</span> <span>Shared by all residents.</span>`; if (a && roomy.matches) $('.facts').prepend(view(a));
  $('[data-more]').textContent = `Floor ${n}`; $('[data-price]').textContent = id ? gbp(priceOf(id, n)) : '\u00a0'; link($('[data-walk]'));
  if (id) { $('form [name=flat]').value = id; $('form [name=floor]').value = n; fits(); } $$('.board li').forEach(li => { $('a', li).href = walkLink(li.dataset.id, nearest(pick.floor, FLATS[li.dataset.id].floors)); });
};
const link = a => { if (pick.id) a.href = walkLink(pick.id, pick.floor); else a.removeAttribute('href'); };
const choose = (n, ms) => { pick.floor = n; if (roomy.matches) SKY.forEach(([a, b]) => { if (n > a - 4 && n < b + 4) view(a); }); say(); light(ms); tell(); label(); };
const jump = e => { const b = e.target.closest('[data-to]'); if (b) choose(+b.dataset.to, 600); }; // up or down to where that kind of flat, or the garden, begins
$('.kinds').addEventListener('click', jump);
$('#floor').addEventListener('input', e => { const n = +e.target.value; if (n !== pick.floor) choose(n, 220); }); $('.floors').addEventListener('click', e => { const b = e.target.closest('[data-by]'); if (b) choose(step(+b.dataset.by)); });

// ---- the tower is the control. Point at a floor and it lights; click it and you go in. With a finger: tap it, or slide up and down it to light one first
let held = null, touch = matchMedia('(pointer: coarse)').matches, dwell = 0;
stage.insertAdjacentHTML('beforeend', `<div class="zones" aria-hidden="true">${[...Object.values(FLATS).map(f => [f.short, f.floors[0], f.floors.at(-1)]), ...SKY.map(s => ['Garden', ...s])].map(([name, a, b]) => `<i class="zone" data-to="${a}" data-top="${b}"><span>${name}<small>${a}\u2013${b}</small></span></i>`).join('')}</div><i class="lead"></i><a class="tag glass" tabindex="-1" aria-hidden="true"></a>`); // for the eye and the pointer only: the finder says the same to everyone else
lift.insertAdjacentHTML('afterbegin', SKY.map(([a, b]) => `<i class="band" data-to="${a}" data-top="${b}" style="--lo:${a};--hi:${b}" aria-hidden="true">Garden</i>`).join(''));
const tag = $('.tag'), lead = $('.lead'), zones = $$('.zone'); let tw = 0, th = 0; $('.zones').addEventListener('click', jump);
const label = () => {
  rested();
  const n = pick.floor, f = FLATS[pick.id] || GARDEN; link(tag);
  tag.innerHTML = `<p><b>Floor ${n}</b> <span>${f.short}</span></p><p>${pick.id ? `<span>${gbp(priceOf(pick.id, n))}</span> <em>${touch ? 'Tap to walk in' : 'Click to walk in'}</em>` : '<span>Shared by all residents</span>'}</p>`;
  tw = 0; ride();
};
const pin = (el, k, v) => { if (el[`_${k}`] !== v) el.style[k] = el[`_${k}`] = v; }; // write only what moved
const ride = () => { // after every frame the label rides beside the light, and the names of its parts stand along the other side
  if (!house || !open() || flying) return; const { rest: r } = free ||= measure(), S = house.girth(), W = [S[0], house.mark(level(3), level(43) - 0.2)[1], S[1]], gap = 22; // W: the room it takes all the way round, so nothing beside it moves while it is turned
  const right = r.right - W[2] > 262; if (told.get('side') !== right) { told.set('side', right); stage.classList.toggle('leftward', !right); tw = 0; } if (!tw) { tw = tag.offsetWidth; th = tag.offsetHeight; }
  const f = house.mark(undefined, undefined, right ? 1 : -1), mid = (f[1] + f[3]) / 2, x = right ? W[2] + gap : Math.max(r.left, W[0] - gap - tw), meets = b => x < b.right + 6 && x + tw > b.left - 6, top = Math.max(r.top, meets(r.count) ? r.count.bottom + 8 : 0, meets(r.menu) ? r.menu.bottom + 8 : 0), y = clamp(mid - th / 2, top, r.bottom - th);
  const names = right ? W[0] - 12 - 74 > r.left : W[2] + 12 + 54 < Math.min(r.right, W[1] < r.menu.bottom ? r.menu.left : 1e4), tight = !right && x + tw > W[0] - 4; if (told.get('fit') !== `${names} ${tight}`) { told.set('fit', `${names} ${tight}`); stage.classList.toggle('nameless', !names); stage.classList.toggle('tight', tight); } // a very small window: no room beside the tower, the finder says it all
  pin(tag, 'transform', `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`); const x0 = right ? f[2] : f[0], dx = (right ? x : x + tw) - x0, dy = clamp(mid, y + 14, y + th - 14) - mid; pin(lead, 'transform', `translate(${x0.toFixed(1)}px,${mid.toFixed(1)}px) rotate(${Math.atan2(dy, dx).toFixed(3)}rad) scaleX(${Math.hypot(dx, dy).toFixed(1)})`);
  zones.forEach(z => { const s = house.mark(level(+z.dataset.to), level(+z.dataset.top + 1), right ? -1 : 1); pin(z, 'transform', `translate(${(right ? W[0] - 12 : W[2] + 12).toFixed(1)}px,${(s[1] + 2).toFixed(1)}px)`); pin(z, 'height', `${(s[3] - s[1] - 4).toFixed(1)}px`); });
};
const point = n => { if (n && (n = clamp(n, LOW, TOP)) !== pick.floor) choose(n, 220); canvas.style.cursor = flatOn(n) ? 'pointer' : ''; }; // the lobby gives the first floor with flats: label, light, number and finder never differ
// the film can end, or the tower stop turning, under a mouse that lies still: light that floor without waiting for it to move
const under = () => { if (mouse && !held && !flying && house && document.elementFromPoint(...mouse) === canvas) aimAt(...mouse); };
const aimAt = (x, y) => { if (p < 6.5) { canvas.style.cursor = ''; return 0; } const n = house.hit(x, y); point(n); light(); return n; };
addEventListener('pointermove', e => { mouse = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null; }, { passive: true, capture: true });
canvas.addEventListener('touchstart', e => { if (p > 6.5 && e.touches.length === 1 && house?.hit(e.touches[0].clientX, e.touches[0].clientY)) e.preventDefault(); }, { passive: false }); // a finger that starts on the tower is for the floors; anywhere else it scrolls the page as always
// sideways turns the tower, all the time. While a floor is picked, up and down on the tower runs through the floors; everywhere else up and down is the page's, with a finger (touch-action), or tilts, with a mouse
canvas.addEventListener('pointerdown', e => {
  if (held || e.button || !e.isPrimary || !house) return; touch = e.pointerType === 'touch'; const n = house.hit(e.clientX, e.clientY), f = house.mark(), picking = p > 6.5, caught = Math.abs(speed) > 10; speed = 0; // caught: a finger that stops it is not a tap
  held = { x: e.clientX, y: e.clientY, t: e.timeStamp, off, tilt, n, picking, from: pick.floor, way: '', path: [], caught, lit: n > 0 && (n === pick.floor || flatOn(n) && Math.abs(e.clientY - canvas.getBoundingClientRect().top - (f[1] + f[3]) / 2) <= 12) }; canvas.setPointerCapture(e.pointerId); // lit: on the lit floor, or as near as a finger can be told to; a garden is only ever itself
  if (picking && flatOn(n)) { house.room(setOn(n)); fetchAll(setOn(n)); }
});
canvas.addEventListener('pointermove', e => {
  if (!held) { if (p > 6.5 && house && e.pointerType !== 'touch') { if (touch) { touch = false; label(); } const n = aimAt(e.clientX, e.clientY); clearTimeout(dwell); if (flatOn(n) && !calm.matches) dwell = setTimeout(() => fetchAll(setOn(n)), 400); } return; }
  if (!e.isPrimary) return; const dx = e.clientX - held.x, dy = e.clientY - held.y;
  if (!held.way && Math.hypot(dx, dy) > (touch ? 9 : 6)) { const down = Math.abs(dy) > Math.abs(dx); held.way = down && held.n && held.picking ? 'floors' : down && touch ? 'page' : 'turn'; if (held.way === 'turn') { held.x = e.clientX; held.y = e.clientY; stage.classList.add('turning'); turned(); } return; } // the first few pixels decide, and from there it starts: no jump
  if (held.way === 'turn') { const g = grip(), all = e.getCoalescedEvents?.() ?? []; off = held.off - dx * g; tilt = clamp(held.tilt + dy * 0.1, -3, 14); for (const c of all.length ? all : [e]) held.path.push([c.timeStamp, held.off - (c.clientX - held.x) * g]); while (held.path.length > 1 && e.timeStamp - held.path[0][0] > 90) held.path.shift(); touched = performance.now(); if (!frame) pose(); } // while the film runs its next frame does it
  else if (held.way === 'floors' && (!touch || e.timeStamp - held.t > 140)) { const n = house.hit(held.x, e.clientY); if (n) point(n); }
});
canvas.addEventListener('pointerup', e => {
  if (!e.isPrimary) return; const h = held; held = null; if (!h) return; stage.classList.remove('turning'); const dy = e.clientY - h.y, ms = e.timeStamp - h.t;
  if (h.way === 'turn') { const [a] = h.path, b = h.path.at(-1), t = a && b ? b[0] - a[0] : 0; if (t > 12 && e.timeStamp - b[0] < 60 && !calm.matches) speed = clamp((b[1] - a[1]) / t * 1000, -420, 420); touched = performance.now(); go(); } // it has some weight: let go of it and it runs on a little, and stays where it stops
  else if (!h.way) { if (h.caught) return;
    if (!h.picking) { if (ms > 500) return; if (p > 5.9 && h.n >= LOW) { choose(h.n); seek(END); } else playing(!on); } // a tap on the film stops it and starts it; on the finished tower it goes on to the picker with that floor lit
    else if (touch && h.lit && pick.id) enter(); else { point(h.n); if (flatOn(h.n)) enter(); } // near the lit floor is the lit floor
  } else if (h.way === 'floors' && touch && ms < 400 && Math.abs(dy) > 50 && Math.abs(dy) / ms > 0.7) { choose(h.from); scrollBy({ top: clamp(-dy / ms * 500, -innerHeight, innerHeight) }); } // a flick is somebody on the way down the page, not choosing
});
canvas.addEventListener('pointercancel', () => { held = null; stage.classList.remove('turning'); go(); }); canvas.addEventListener('pointerleave', e => { clearTimeout(dwell); if (!held && e.pointerType !== 'touch') point(0); }); // a lifted finger also leaves: what it tapped stays named
addEventListener('keydown', e => { // left and right go round it
  const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!by || flying || !house || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !inView() || document.activeElement?.matches('input, select, textarea')) return;
  e.preventDefault(); turned(); if (calm.matches) off += by * 15; else speed = clamp(speed + by * 48, -160, 160); go();
});
addEventListener('keydown', e => { // up, down and Enter while the tower is there to pick from. Past the last floor the arrows scroll the page again
  const by = { ArrowUp: 1, ArrowDown: -1 }[e.key], on = document.activeElement, slider = on?.id === 'floor'; if ((!by && e.key !== 'Enter') || p < 6.9 || flying || !house || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || sheet.getBoundingClientRect().top < innerHeight * 0.6) return;
  if (!slider && on?.matches('input, select, textarea') || (!by && on?.matches('a, button'))) return; const n = by && step(by); if (by && !n && !slider) return; e.preventDefault(); if (!by) enter(); else if (n) choose(n, 220);
});

// ---- the flat you are about to walk into: its picture for the window, and its files, fetched while you point, press and fly so that walk.html finds them in the browser's cache
let list = null; const asked = new Set(), linkOf = e => e.target.closest?.('a[href^="walk.html"]'), flatOf = a => { const q = new URL(a.href).searchParams; return setOf(q.get('flat'), +q.get('floor')); }, setOn = n => setOf(flatOn(n), n);
const fetchAll = async id => {
  if (asked.has(id) || navigator.connection?.saveData) return; asked.add(id);
  try { const small = matchMedia('(pointer: coarse)').matches || innerWidth < 700, all = (await (list ||= fetch('assets/arrive/files.json').then(r => r.json())))[id].filter(f => !small || !f.endsWith('/view-far.webp')); await Promise.all(Array.from({ length: 6 }, async () => { while (all.length) await fetch(all.shift()).then(r => r.arrayBuffer()); })); } catch { asked.delete(id); /* walk.html fetches for itself */ }
};
for (const k of ['pointerover', 'pointerdown']) document.addEventListener(k, e => { const a = linkOf(e); if (!a || !house || calm.matches || (k === 'pointerover' && e.pointerType !== 'mouse')) return; house.room(flatOf(a)); fetchAll(flatOf(a)); if (k === 'pointerdown' || a.matches('.finder a')) { const q = new URL(a.href).searchParams; open1(q.get('flat'), +q.get('floor')); } });

// ---- a floor, then the flat from above, then inside. `at` is where you are and `aim2` where you want to be: 0 the tower, 1 above, 2 inside; it goes there one step at a time. The browser's own Back and Forward are the same three steps
// walk.html does the last two on a page of its own, laid over this one. Only a plain click, tap or Enter comes this way; every other way of following the link stays a link
document.addEventListener('click', e => { const a = linkOf(e); if (!a || !house || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); walkIn(a.href); });
const enter = () => { if (!pick.id) return; house.press(); tag.classList.add('press'); walkIn(walkLink(pick.id, pick.floor)); }; // from the tower itself, or Enter
let deck = null, at = 0, aim2 = 0, going = null, before = null;
const open1 = (id, n) => { // the page over the tower. It stays when you go back, so the same flat comes out at once the next time
  const set = setOf(id, n); if (deck?.set === set) return deck; deck?.el.remove(); const el = Object.assign(document.createElement('iframe'), { className: 'above', title: `${FLATS[id].name}: the flat from above, and inside`, src: `walk.html?flat=${id}&floor=${n}&above=1` }), me = deck = { el, set, id };
  me.ready = new Promise((ok, no) => { el.onload = async () => { try { const a = el.contentWindow.above; a.ask = by => { if (by < 0) history.back(); else if (at === 1 && !going) { history.pushState({ ...history.state, above: 2 }, ''); climb(2); } }; await a.ready; ok(me.api = a); } catch (x) { no(x); } }; }); me.ready.catch(() => { if (deck === me) deck = null; el.remove(); }); document.body.append(el); return me;
};
const others = v => { for (const x of document.body.children) if (x !== deck?.el && !/^(SCRIPT|NOSCRIPT)$/.test(x.tagName)) x.inert = v; };
const walkIn = href => {
  if (flying) return; const q = new URL(href, location.href).searchParams, id = q.get('flat'), n = +q.get('floor'); before = document.activeElement; history.pushState({ above: 1, id, n }, '', `walk.html?flat=${id}&floor=${n}`); climb(1);
};
const climb = to => { aim2 = to; return going ||= (async () => { try { while (at !== aim2) await (at < aim2 ? [up1, () => deck.api.enter()][at] : [, down1, () => deck.api.rise().then(same)][at])().then(v => { at = v ?? (at < aim2 ? at + 1 : at - 1); }); } catch (x) { console.warn(x); location.replace(location.href); } finally { going = null; } })(); }; // it cannot open here: the address is that of the walk by now, so that opens as a page of its own
const up1 = async () => {
  const { id, n } = history.state; if (p !== LAST + 1) { done(); pose(); } flying = true; speed = 0; cancelAnimationFrame(frame); frame = 0; root.classList.add('flying'); if (flatOn(n) === id) { pick.floor = n; say(); } shown = n;
  fetchAll(setOf(id, n)); const d = open1(id, n); others(true); d.el.classList.add('on'); if (await house.soar(id, n, d.ready.then(a => { a.to(n); return a; }), calm.matches) === 0) return ground(n); d.el.focus(); d.api.land(); return 1;
};
// back at 1 the address follows the floor you went to inside
const same = () => { const n = deck.api.floor; if (history.state?.above === 1) history.replaceState({ above: 1, id: deck.id, n }, '', `walk.html?flat=${deck.id}&floor=${n}`); };
const down1 = async () => {
  const d = deck, n = d.api.floor; await d.api.settle(); if (n !== pick.floor) { pick.floor = n; say(); } await house.soar(d.id, n, d.api, calm.matches, true);
  return ground(n);
};
const ground = n => { // on the page again
  deck?.el.classList.remove('on'); others(false); flying = false; root.classList.remove('flying'); tag.classList.remove('press'); shown = n; label(); go(); (before?.isConnected ? before : $('.finder [data-walk]')).focus?.({ preventScroll: true }); return 0;
};
addEventListener('popstate', () => { const s = history.state?.above || 0; if (s === aim2 || !house) return; if (!s && !at && house.trip) house.trip.quit = true; climb(Math.min(s, at + 1)); });
addEventListener('resize', () => { if (at && !going) house.size(); });
// ---- and out again: walk.html leaves its last picture and which flat it was. The camera goes back the way it came and the same floor is lit
const left = () => { try { const v = JSON.parse(sessionStorage.getItem('leave')); sessionStorage.removeItem('leave'); if (!v || flatOn(v.floor) !== v.id) return null; if (!/^data:image\/jpeg;base64,[\w+/=]+$/.test(v.shot || '')) v.shot = ''; return v; } catch { return null; } };
const done = () => { time = END; p = aim = 7; leap = null; off += sway; sway = 0; playing(false); }; // the end of the film at once
const stand = v => { // the page as it was: at the picker, on that floor, seen from the same side
  pick.floor = v.floor; say(); root.style.scrollBehavior = 'auto'; scrollTo(0, 0); root.style.scrollBehavior = ''; free = null; done();
  try { const [a, b] = JSON.parse(sessionStorage.getItem('stood')).map(Number); if (Number.isFinite(a) && Number.isFinite(b)) { off = a; tilt = clamp(b, -3, 14); } } catch { /* the way it opens */ } // from the side you went in
};
const flyOut = async v => {
  mouse = null;
  let shot = $('#shot'); if (!shot && v.shot) { shot = new Image(); shot.id = 'shot'; shot.alt = ''; shot.src = v.shot; document.body.append(shot); }
  flying = true; cancelAnimationFrame(frame); frame = 0; root.classList.add('flying'); tag.classList.remove('press'); stand(v); await shot?.decode().catch(() => {}); house.land(); pose(); shown = pick.floor; tell(); await house.room(setOf(v.id, v.floor)); house.room(setOn(pick.floor));
  const gone = shot?.animate({ opacity: [1, 0] }, { duration: 280, fill: 'forwards' }).finished.then(() => shot.remove());
  if (calm.matches) house.floor(pick.floor, 0); else await house.fly(v.id, v.floor, 0, true).catch(console.warn);
  flying = false; root.classList.remove('flying'); await gone; label(); go();
};
addEventListener('pageshow', e => { if (!e.persisted || !house) return; const v = left(); if (v) flyOut(v); else if (flying) { flying = false; root.classList.remove('flying'); tag.classList.remove('press'); shown = 0; house.land(); light(); go(); } }); // back again, from the browser's memory

// ---- the rest of the page
$('.board').innerHTML = Object.entries(FLATS).reverse().map(([id, f]) => `<li data-id="${id}"><p class="on"><span>Floors</span> <b>${floorsOf(id).replace(' to ', '\u2013')}</b></p><div><h3>${f.name}</h3><p>${f.area} m². ${f.aspect}.</p></div>${plan(f)}<p class="from"><span>From</span> <b>${gbp(f.from)}</b></p><a class="main" href="${walkLink(id, f.floors[0])}" aria-label="Walk inside: ${f.name}">Walk inside</a></li>`).join('');
$('#specification dl').innerHTML = SPEC.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
$('#visit address').innerHTML = `${SITE.street}, ${SITE.area}<br><a href="tel:+44${SITE.phone.replace(/\s/g, '').slice(1)}">${SITE.phone}</a>`;
$('form [name=flat]').innerHTML = Object.entries(FLATS).map(([id, f]) => `<option value="${id}">${f.name}</option>`).join('');
$('form [name=flat]').addEventListener('change', e => { const n = $('form [name=floor]'), on = FLATS[e.target.value].floors; n.value = nearest(+n.value, on); fits(); }); $('form [name=floor]').addEventListener('input', e => { const id = flatOn(+e.target.value); if (id) $('form [name=flat]').value = id; fits(); });
$$('a[href="#flats"]:not(.lift a)').forEach(a => a.addEventListener('click', e => { seek(END); if (!e.detail) setTimeout(() => ($('.kinds [aria-pressed=true]') || $('#floor')).focus({ preventScroll: true }), 50); })); // from the keyboard: on to the picker itself

$('form').addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, fields = [...f.elements], bad = fields.filter(x => x.willValidate && !x.checkValidity()); fields.forEach(x => bad.includes(x) ? x.setAttribute('aria-invalid', 'true') : x.removeAttribute('aria-invalid'));
  $('.answer').textContent = bad.length ? ({ name: 'Add your name so we know who is coming.', email: 'Check the email address, for example name@example.com.', floor: `Flats are on floors 3 to 42, except ${GARDENS.slice(0, -1).join(', ')} and ${GARDENS.at(-1)}, which are gardens.` })[bad[0].name] ?? 'Check the day you picked.' : 'This is a concept site, so nothing was sent. A real one would confirm your visit here.'; bad[0]?.focus();
});
const from = /walk\.html/.test(document.referrer) && performance.getEntriesByType('navigation')[0]?.type !== 'reload' || performance.getEntriesByType('navigation')[0]?.type === 'back_forward' ? left() : null; if (from) { history.scrollRestoration = 'manual'; stand(from); addEventListener('load', () => setTimeout(() => { history.scrollRestoration = 'auto'; })); }
playing(false); say(); if (!from && location.hash === '#flats') done(); go();

loading.to(0.5);
try {
  const first = new Tower(canvas); await first.ready; loading.to(0.75); await loading.until(first.whole); await loading.until(first.room(setOn(pick.floor)));
  await loading.each(stops(LAST + 1), q => first.making(q).draw()); house = first; // the whole story once, behind the loading screen
  shown = 0; pose(); house.after = ride; if (from?.shot) { root.classList.add('live'); window.house = house; window.film = film; await flyOut(from); } else { light(); label(); root.classList.add('live'); window.house = house; window.film = film; await loading.done(canvas); if (time < END) { setTimeout(() => hint.classList.toggle('on', touched < 0 && !flying && !covers()), 900); setTimeout(() => hint.classList.remove('on'), 7500); await first.whole; if (!calm.matches && time < END) playing(true); } }
} catch (e) { loading.done(); console.warn(e); $('#shot')?.remove(); root.classList.remove('flying'); root.classList.add('nogl'); steps.forEach(s => { s.removeAttribute('style'); s.inert = false; }); $('#flats').remove(); $('.finder').id = 'flats'; }
