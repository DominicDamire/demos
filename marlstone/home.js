// The home page: it opens on the finished tower, where a floor is picked. The same tower goes up from the ground, like a film, for whoever asks to see it, and can be turned while it does.
// The time in the film is the only state of the story; the floor is the only state of the picker, and says which kind of flat it is; `off` and `tilt` are where you stand.
import { Tower, STILLS, level } from './tower.js';
import { BLADES } from './town.js';
import { PLACES as GROUND } from './playground.js';
import { SITE, FLOORS, GARDENS, SKY, FLATS, SHARED, SPEC, flatOn, placeOn, footOf, setOf, pageOf, nearest, floorsOf, priceOf, walkLink, gbp } from './data.mjs';
import { loading } from './loading.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, steps = $$('.step'), canvas = $('#building');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), stacked = matchMedia('(max-aspect-ratio: 4/5) and (min-width: 701px) and (max-width: 1199px), (max-aspect-ratio: 3/5) and (max-width: 700px)'); // the same rule as in home.css: words under the picture only when the window is upright
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = x => x * x * (3 - 2 * x);
const LAST = steps.length - 1; // steps 1..6 are the chapters of the film. Step 0 says what this is, and stands beside the picker, which is 7
let house = null, flying = false, p = 0, aim = 0, then = 0, frame = 0, leap = null, pick = { floor: 24, id: '' }, shown = null;
let mouse = null, moved = false; // where a mouse last was; whether the film has moved since
const stage = $('.stage'), sheet = $('.sheet'), bar = $('.top'), open = () => p > 6.4;

// ---- the film, only for somebody who asks for it: seconds in, p out. A little slower at each chapter than between two, so the camera has no corners in its path
const HOLD = 3.2, EACH = 4, UP = HOLD + LAST * EACH, END = UP + 2.8; // the finished tower first, then the chapters, then the finished tower again, and the picker opens
const story = t => { const s = clamp((t - HOLD) / EACH, 0, LAST); return s - Math.sin(s * 2 * Math.PI) / (2 * Math.PI) * 0.65 + ease(clamp((t - UP - 1.2) / 1.6)); };
let time = 0, on = false, scrub = null; const key = $('.play'), inView = () => sheet.getBoundingClientRect().top > innerHeight * 0.4;
const playing = v => { on = v && time < END; key.dataset.now = on ? 'pause' : 'play'; key.setAttribute('aria-label', on ? 'Pause the film' : 'Play the film'); go(); };
const seek = t => { time = clamp(t, 0, END); aim = story(time); if (calm.matches && time >= END) p = aim; if ((p < 0.05 && aim > 6.99) || (p > 6.99 && aim < 0.05)) { leap = aim > 1 ? 0 : 1; p = aim; if (calm.matches) leap = null; } if (time >= END) over(); go(); }; // from the finished tower to the picker and back there is nothing to build, only the evening comes
const film = { hold: () => playing(false), play: () => playing(true), at: q => { let a = 0, b = END; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; story(m) < q ? a = m : b = m; } time = q >= 7 ? END : q ? b : 0; playing(false); p = aim = q; leap = null; go(); }, get time() { return time; }, get on() { return on; }, END, turn: (a, b = 0) => { off = a; sway = swing(time); off -= sway; tilt = b; go(); }, get stood() { return [off + sway, tilt]; } }; // for fit.test.mjs
const chapter = i => i ? HOLD + i * EACH : 0;
key.addEventListener('click', () => playing(!on));
// What only the film shows is fetched and made when somebody comes near its button, and the button says so until it is ready. The film is a step of its own in the browser's history: Back leaves it, and so do its button and Escape
const watch = $('.watch'), back = $('.back'); let made = null, ready = false, wish = false; // wish: they pressed the button, and it is not ready yet
const busy = v => { watch.classList.toggle('busy', v); $$('b', watch).forEach((b, i) => b.toggleAttribute('hidden', i !== +v)); };
const make = () => made ||= house && house.film(k => watch.style.setProperty('--k', k)).then(() => { ready = true; }, e => { console.warn(e); made = house.whole = null; wish = false; busy(false); });
const roll = () => { if (flying) return; wish = true; if (!ready) busy(true); make()?.then(() => { const now = wish && ready && !flying && open(); wish = false; busy(false); if (now) begin(); }); };
const begin = () => {
  if (!history.state?.film) history.pushState({ film: 1 }, ''); scrollTo({ top: 0 }); if (document.activeElement === watch) setTimeout(() => key.focus({ preventScroll: true })); seek(HOLD - 1); playing(true);
  if (touched < 0) { setTimeout(() => hint.classList.toggle('on', touched < 0 && !flying && !open() && !covers()), 900); setTimeout(() => hint.classList.remove('on'), 7500); }
};
const over = () => { playing(false); if ([key, back].includes(document.activeElement)) setTimeout(() => watch.focus({ preventScroll: true }), 60); if (history.state?.film && !stepping) { stepping = true; history.back(); } }; // the film is over, however it came to its end
const leave = () => { scrollTo({ top: 0 }); seek(END); };
for (const k of ['pointerover', 'focus', 'pointerdown']) watch.addEventListener(k, e => { if (k !== 'pointerover' || e.pointerType === 'mouse') make(); });
watch.addEventListener('click', roll); back.addEventListener('click', leave);
addEventListener('keydown', e => { if (e.key === 'Escape' && time < END && !flying && inView()) leave(); });

// ---- where you stand. off, tilt: what you turned it yourself, in degrees. sway: the slow swing of the film, there and back, which stops while you turn
let off = 0, tilt = 0, sway = 0, speed = 0, touched = -1e9, goal = null, stood = null, sunk = 0; /* sunk: how much of the window's foot is kept for the playground; goal: [degrees, tilt] it turns to by itself; stood: how it was before that */ const SWAY = -55, swing = t => calm.matches ? 0 : SWAY * (1 - Math.cos(2 * Math.PI * clamp(t / END))) / 2;
const grip = () => { const [a, b] = house.girth(); return 90 / (b - a); }; // degrees to a pixel: the front goes a little slower than the finger
const turned = () => { goal = stood = null; touched = performance.now(); hint.classList.remove('on'); };
const swingBy = dt => {
  const was = sway, d = (swing(time) - sway) * (1 - Math.exp(-dt * 6)); sway = Math.abs(d) < 0.002 ? swing(time) : sway + d; if (held || speed || performance.now() - touched < 1500) off -= sway - was; // all of the step, the last bit too: with short frames every step is a last bit
  if (speed && !held) { off += speed * dt; speed *= Math.exp(-dt * 3.2); if (Math.abs(speed) < 1.5) speed = 0; }
  { const a = +(open() && !pick.floor) - sunk; sunk += a * (Math.abs(a) < 0.002 || calm.matches ? 1 : 1 - Math.exp(-dt * 3.2)); }
  if (goal) { const k = calm.matches ? 1 : 1 - Math.exp(-dt * 3.2), a = goal[0] - off, b = goal[1] - tilt; if (Math.abs(a) + Math.abs(b) < 0.05 || k === 1) { [off, tilt] = goal; goal = null; } else { off += a * k; tilt += b * k; } }
};
// the playground lies behind the tower as it first stands: chosen from the list it is turned to the front, and for a floor from the list it goes back. Pointing at something never turns anything
const facing = n => { if (!n && !stood) { stood = [off, tilt]; goal = [180 + Math.round((off - 180) / 360) * 360, 10]; } else if (n && stood) { goal = stood; stood = null; } speed = 0; go(); };

// where the tower stands: a third of the way across, or right of the middle in an upright window, between the lift and the words. Read once per resize, from the top of the stage: it may have been scrolled away
let free = null;
const measure = () => {
  const past = root.classList.contains('past'); root.classList.remove('past'); // the menu as it is over the picture
  const w = canvas.clientWidth, h = canvas.clientHeight, up = stage.getBoundingClientRect().top, box = (s, y = up) => { const r = (s.nodeType ? s : $(s)).getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top - y, bottom: r.bottom - y }; }, top = box('.top', 0), wide = !stacked.matches, gap = Math.min(w, h) * 0.02, left = box('.count').right + gap;
  const was = root.classList.contains('picking'); root.classList.remove('picking'); const back1 = box(back), film = steps.slice(1).map(s => box(s)); root.classList.add('picking'); const whole = box('.finder'), button = box(watch), number = box('.count'); // the page as it is while the film runs, and as it is when a floor is picked
  const words = box(steps[2]), from = box('.lift').right + gap, low = box('.count').bottom + gap, head = Math.max(words.bottom + gap, low), pit = !wide ? [from, low, w - gap, back1.top - gap] : h - head > h * 0.45 ? [from, head, back1.left - gap, h - gap * 2] : [from, low, words.left - gap, h - gap]; // the hole in the ground is wide and flat: it goes under the number, and under the words where there is room
  root.classList.toggle('past', past);
  const out = [{ left: film[0].left, top: Math.min(...film.map(b => b.top)) }, whole].map(words => {
    const right = wide ? words.left - gap : w - gap, need = Math.min(h * 0.17, (right - left) / 2), mid = clamp(w * (wide ? 0.36 : 0.57), left + need, right - need), half = Math.min(mid - left, right - mid), under = top.left < mid + need;
    return { box: [mid - half, under ? top.bottom + gap * 1.4 : gap * 1.5, mid + half, wide ? h - gap * 2 : words.top - gap], under };
  });
  const side = b => { const [mid, , high] = Tower.stands(b, w, h); return mid - high * 0.155; }; if (wide) { if (side(out[1].box) < button.right + gap) out[1].box[3] = button.top - gap; } else [back1, button].forEach((pane, i) => { const b = out[i].box; if (side(b) < pane.right) { b[3] = Math.min(b[3], Math.max(pane.top - gap, b[1] + 0.6 * Math.min(h, w * 2.75))); if (b[3] > pane.top) b[0] = Math.max(b[0], pane.right); } }); // a small window: the tower stands above the button beside it, and where it would get too small for that, to the right of it
  const edge = side(out[1].box); root.style.setProperty('--under', `${number.bottom}px`); root.style.setProperty('--beside', `${edge - number.left - gap - ((wide ? whole.left : w) - gap - 2 * Tower.stands(out[1].box, w, h)[0] + edge > 230 ? 74 : 0)}px`); const intro = box(steps[0]); root.classList.toggle('picking', was); // in a small window the first words stand in the sky under the number, as wide as the tower leaves them, and the names of its floors where those stand on this side (ride())
  return Object.assign(out, { pit, rest: { left: box('.lift').right + 8, right: (wide ? whole.left : w) - 8, top: 8, bottom: (wide ? h : whole.top) - 8, over: [number, top, intro], button, menu: top } }); // rest: what the label on the tower may use, and what it keeps clear of
};
// the picture that stands there until the tower is drawn: the same view, light and floor, so it only has to lie where the tower will. assets/tools/hero.mjs takes both of them
const upright = matchMedia('(max-aspect-ratio: 1/1)'), hang = () => { // the same rule as in index.html
  if (root.classList.contains('live')) return; const w = canvas.clientWidth, h = canvas.clientHeight, [mid, y, high] = Tower.stands((free ||= measure())[1].box, w, h), { at, top, foot, wide } = STILLS[+upright.matches], H = high / (foot - top); Object.assign($('.poster').style, { height: `${H}px`, top: `${y - top * H}px`, left: `${mid - at * wide * H}px` });
};
const room = () => { free ||= measure(); const k = leap !== null ? ease(leap) : ease(clamp((p - LAST) / (stacked.matches ? 0.4 : 1))); // upright, the tower is out of the way before the finder grows up to it
  const d = ease(clamp(1.25 - Math.abs(p - 2) * 1.5)), low = canvas.clientWidth > 700 || stacked.matches ? 0 : ease(clamp(1.25 - Math.abs(p - 3) * 1.5)); // the core is still lower than the number: in a small window it may stand under it, clear of the words
  return [...free[0].box.map((x, i) => mix(mix(mix(x, free[1].box[i], k), free.rest.left, i ? 0 : low), free.pit[i], d) - (i === 3 ? sunk * canvas.clientHeight * 0.13 : 0)), !stacked.matches && canvas.clientWidth > 420 && !free[0].under]; }; // the last says that the camera may go close. On a small phone it stays back, or the tower runs under the words, and where the menu hangs over the tower too, or it cuts off the core and the crane
const hint = $('.hint'), count = $('.count'), lift = $('.lift'), told = new Map(), put = (el, k, v) => { if (told.get(k) !== v) { told.set(k, v); el.style.setProperty(k, v); } };
const covers = () => p > 1.3 && canvas.clientWidth <= 860 && !stacked.matches; // in a small window that is not upright the hint to turn it would lie on the building site: it goes when the ground opens
const NAMES = ['Ground', 'Drawing', 'Piles', 'Core', 'Floors', 'Glass', 'Lights']; // the stops of the lift, seven floors apart, one for each chapter
const tell = () => {
  steps.forEach((s, i) => { // a chapter's words stay solid until the next ones take their place
    const d = p - i, on = clamp((!i ? p - 6.5 : i === 1 && d < 0 ? 1 : i === LAST && d > 0 ? 0.28 - d : 0.5 - Math.abs(d)) / 0.06), k = `o${i}`; if (told.get(k) !== on) { told.set(k, on); s.style.opacity = on; s.style.visibility = on ? 'visible' : 'hidden'; s.inert = on < 0.5; } });
  if (covers()) hint.classList.remove('on');
  const { night } = Tower.mood(p), picking = open(), at = picking ? pick.floor : Math.min(p, LAST) * 7, n = Math.round(at), own = picking && n < FLOORS[0] && SHARED[placeOn(n)].name, say = own || n; // with the finder open, the number and the lift say what it says
  put($('.car'), '--car', (at / 42).toFixed(4));
  if (told.get('n') !== say) { told.set('n', say); $('b', count).textContent = own || !n ? 'G' : n; $('span', count).textContent = own || (n ? 'Floor' : 'Ground'); } // the lobby and the playground are both on the ground, and neither is a floor with a number
  const stop = Math.min(LAST, Math.round(p)); if (told.get('stop') !== stop) { told.set('stop', stop); $$('a', lift).forEach((a, i) => (i === stop ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current'))); }
  root.classList.toggle('dusky', night > 0.5); root.classList.toggle('picking', picking); $('#floor').disabled = !picking;
  root.classList.toggle('past', sheet.getBoundingClientRect().top <= bar.offsetTop + bar.offsetHeight);
};
const draw = now => {
  const dt = clamp((now - then) / 1000 || 0.016, 0, 0.12); then = now; frame = 0; // a hidden tab has no frames, and a long one holds the film up: it does not skip
  const run = on && !scrub && inView() && !document.hidden; if (run) { time = Math.min(END, time + dt); if (time >= END) over(); }
  const was = p; aim = story(time); p = Math.abs(aim - p) < 0.0006 ? aim : p + (aim - p) * (1 - Math.exp(-dt * 9)); if (leap !== null) { leap = clamp(leap + (aim > 1 ? dt : -dt) / 0.8); if (leap === (aim > 1 ? 1 : 0)) leap = null; }
  moved ||= p !== was; swingBy(dt); pose(); light(); tell();
  if (run || p !== aim || leap !== null || (speed && !held) || goal || sunk !== +(open() && !pick.floor) || sway !== swing(time)) frame ||= requestAnimationFrame(draw); else { rested(); if (moved) { moved = false; under(); } }
};
const pose = () => house?.place(...room()).turn(off + sway, tilt).making(p, leap === null ? null : ease(leap));
const go = () => { if (flying || frame || root.classList.contains('nogl')) return; then = performance.now(); frame = requestAnimationFrame(draw); };
addEventListener('scroll', go, { passive: true }); document.addEventListener('visibilitychange', go); const anew = () => { free = null; hang(); go(); }; addEventListener('resize', anew); calm.addEventListener('change', go); stacked.addEventListener('change', anew); document.fonts?.ready.then(anew);
stage.addEventListener('focusin', e => { if (e.target.matches(':focus-visible') && e.target.getBoundingClientRect().bottom > sheet.getBoundingClientRect().top) scrollTo({ top: 0 }); }); // from the keyboard, back to something the sheet covers
lift.insertAdjacentHTML('afterbegin', NAMES.map((n, i) => `<a href="#flats" draggable="false" style="--at:${(i / LAST).toFixed(4)}"><span class="glass">${n}</span></a>`).join(''));
// the lift is the line of the film: press a stop, or take the car along
const along = e => { const r = lift.getBoundingClientRect(), end = parseFloat(getComputedStyle(lift, '::before').top), k = clamp((r.bottom - end - e.clientY) / (r.height - 2 * end)); return k < 0.02 ? 0 : mix(HOLD, UP, k); };
lift.addEventListener('pointerdown', e => { if (open() || e.button || !e.isPrimary) return; scrub = { y: e.clientY, way: false }; });
lift.addEventListener('touchmove', e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); // touch-action says the same, but on a busy phone the browser may miss it and scroll the page away under the finger
addEventListener('pointermove', e => { if (!scrub || !e.isPrimary) return; if (!scrub.way && Math.abs(e.clientY - scrub.y) > 5) { scrub.way = true; lift.classList.add('drag'); lift.setPointerCapture(e.pointerId); } if (scrub.way) seek(along(e)); });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { if (!scrub) return; lift.classList.remove('drag'); const { way } = scrub; scrub = null; if (way) { lift.dataset.moved = 1; setTimeout(() => delete lift.dataset.moved); } go(); });
lift.addEventListener('click', e => { const a = e.target.closest('a'); if (open()) return; e.preventDefault(); if (!lift.dataset.moved) seek(a ? chapter($$('a', lift).indexOf(a)) : along(e)); }); lift.addEventListener('dragstart', e => e.preventDefault());

// ---- the picker
let met = false; // nothing of the flats is fetched before the first sign that somebody is there: until then the line belongs to the tower
const light = (ms = 350) => { const n = open() ? pick.floor : null; if (n !== shown) { shown = n; house?.floor(n, calm.matches ? 0 : ms); tell(); } if (met && n !== null && pick.id) house?.room(pick.id); };
const plan = ({ plan: f }) => { // the plan of the walk-through itself, the same way up as in its corner: the main windows at the top
  if (f.open) return `<svg viewBox="-15.9 -10.4 31.8 20.8" preserveAspectRatio="xMinYMid meet" aria-hidden="true"><ellipse class="hall" rx="15" ry="10"/>${GROUND.map(p => `<circle class="spot" cx="${p.x}" cy="${p.z}" r="2.3"/>`).join('')}</svg>`; // the playground: its lawn and the places on it
  if (f.line) return `<svg viewBox="-.35 -.35 ${f.w + 0.7} ${f.d + 0.7}" preserveAspectRatio="xMinYMid meet" aria-hidden="true"><path class="hall" d="M${f.line.map(p => p.map(v => +v.toFixed(2))).join('L')}Z"/></svg>`; // a hall has no rooms to draw, only its edge
  const box = (x0, y0, x1, y1, c) => `<rect class="${c}" x="${x0}" y="${y0}" width="${+(x1 - x0).toFixed(2)}" height="${+(y1 - y0).toFixed(2)}"/>`, out = f.rooms.find(r => r.out), left = out ? out.x0 : 0;
  const line = f.rooms.map(r => box(r.x0, r.z0, r.x1, r.z1, r.out ? 'deck' : 'inner')).join(''), gaps = f.openings.map(o => { const a = o.c - o.w / 2, b = o.c + o.w / 2, [p, q] = o.at, c = o.glaze ? 'pane' : 'gap', e = o.glaze ? 0.1 : 0; return o.entry ? '' : o.axis === 'z' ? box(a, p + e, b, q - e, c) : box(p + e, a, q - e, b, c); }).join('');
  return `<svg viewBox="${left - 0.35} -.35 ${Math.max(f.w - left, 13) + 0.7} 8.7" preserveAspectRatio="xMinYMid meet" aria-hidden="true">${box(-0.3, -0.3, f.w + 0.3, f.d + 0.3, 'wall')}${line}${gaps}</svg>`;
};
const fits = () => { const n = $('form [name=floor]'); n.setCustomValidity(flatOn(+n.value) ? '' : 'not there'); }; // the floor says which flat it is, so only a floor without flats is wrong
$('.kinds').innerHTML = Object.entries(FLATS).map(([id, f]) => `<button type="button" data-id="${id}" data-to="${f.floors[0]}" aria-label="${f.name}, floors ${floorsOf(id)}">${f.short}</button>`).join('');
$('.commons').insertAdjacentHTML('beforeend', Object.entries(SHARED).map(([id, f]) => `<button type="button" data-id="${id}" data-to="${f.floors[0]}">${f.short}</button>`).join(''));
const LOW = 0, TOP = FLOORS.at(-1), PLACES = { ...FLATS, ...SHARED };
const called = n => SHARED[placeOn(n)]?.name || `Floor ${n}`; // the lobby, the gardens and the playground are places, not numbers
const step = by => { let n = pick.floor + by; while (n >= LOW && footOf(n) === pick.floor) n += by; return n < LOW || n > TOP ? null : footOf(n); }; // over both storeys of the lobby or a garden at once
// once a floor is picked and nothing moves its flat is opened behind the page: then it slides out at once when you ask for it
let early = 0; const rested = () => { clearTimeout(early); early = setTimeout(() => { if (met && !(made && !ready) && pick.id && house && open() && !flying && !frame && !held && !document.hidden && !navigator.connection?.saveData) open1(pick.id, pick.floor); }, 300); };
const SIGNS = ['pointermove', 'pointerdown', 'keydown'], meet = () => { SIGNS.forEach(k => removeEventListener(k, meet, true)); met = true; light(); rested(); }; SIGNS.forEach(k => addEventListener(k, meet, true));
// walk.js asks before every piece of work whether it has to wait: while you turn the tower or run through the floors
window.hush = () => !flying && !!(held || frame || (made && !ready) || house?.frame || house?.moves.size);
const say = () => {
  const n = pick.floor, id = placeOn(n), f = PLACES[id], r = $('#floor'); r.value = n; r.setAttribute('aria-valuetext', `${n < FLOORS[0] ? f.name : `Floor ${n}, ${f.name}`}${f.from ? '' : ', shared by all residents'}`); $$('[data-by]').forEach(b => { b.disabled = step(+b.dataset.by) === null; });
  if (id !== pick.id) { pick.id = id; $('.drawing').innerHTML = plan(f); $('[data-name]').textContent = f.name; $$('.kinds button, .commons button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id)); }
  $$('.zone, .lift .band').forEach(z => z.classList.toggle('on', n >= z.dataset.to && n <= z.dataset.top));
  $('.floors output').textContent = called(n); $('.facts').innerHTML = `<b>${f.area} m²</b> ${f.aspect}. ${id === 'garden' ? `${BLADES[0].belt === n ? 'West' : 'East'} side. ` : ''}${n > 1 ? `${Math.round(level(n))} metres up.` : n ? 'Straight in from the street.' : 'In the garden beside the tower.'}`;
  $('[data-more]').textContent = n >= FLOORS[0] ? `Floor ${n}` : n ? 'Ground floor' : 'On the ground'; $('[data-price]').textContent = f.from ? gbp(priceOf(id, n)) : '\u00a0'; link($('[data-walk]'));
  if (f.from) { $('form [name=flat]').value = id; $('form [name=floor]').value = n; fits(); } $$('.board li').forEach(li => { $('a', li).href = walkLink(li.dataset.id, nearest(pick.floor, FLATS[li.dataset.id].floors)); });
};
const link = a => { a.href = walkLink(pick.id, pick.floor); };
const choose = (n, ms, list = true) => { if (list) facing(n); pick.floor = n; say(); light(ms); tell(); label(); };
const jump = e => { const b = e.target.closest('[data-to]'); if (b) choose(+b.dataset.to, 600); }; // up or down to where that kind of flat, or the garden, begins
for (const q of ['.kinds', '.commons']) $(q).addEventListener('click', jump);
$('#floor').addEventListener('input', e => { const v = +e.target.value, n = footOf(v) === pick.floor && v > pick.floor ? step(1) : footOf(v); if (n !== pick.floor) choose(n, 220); else e.target.value = n; }); /* a key or a finger that leaves the lobby upwards comes to 2, which is still the lobby: on to the floor above it */ $('.floors').addEventListener('click', e => { const b = e.target.closest('[data-by]'); if (b) choose(step(+b.dataset.by)); });

// ---- the tower is the control. Point at a floor and it lights; click it and you go in. With a finger: tap it, or slide up and down it to light one first
let held = null, touch = matchMedia('(pointer: coarse)').matches, dwell = 0;
stage.insertAdjacentHTML('beforeend', `<div class="zones" aria-hidden="true">${[...Object.values(PLACES).filter(f => f !== SHARED.garden).map(f => [f.short, f.floors[0], f.floors.at(-1), !f.from]), ...SKY.map(s => ['Garden', ...s])].map(([name, a, b, own]) => `<i class="zone" data-to="${a}" data-top="${b}"><span>${name}${own ? '' : `<small>${a}\u2013${b}</small>`}</span></i>`).join('')}</div><i class="lead"></i><a class="tag glass" tabindex="-1" aria-hidden="true"></a>`); // for the eye and the pointer only: the finder says the same to everyone else
lift.insertAdjacentHTML('afterbegin', SKY.map(([a, b]) => `<i class="band" data-to="${a}" data-top="${b}" style="--lo:${a};--hi:${b}" aria-hidden="true">Garden</i>`).join(''));
const tag = $('.tag'), lead = $('.lead'), zones = $$('.zone'); let tw = 0, th = 0; $('.zones').addEventListener('click', jump);
const label = () => {
  rested();
  const n = pick.floor, f = PLACES[pick.id], own = called(n); link(tag);
  tag.innerHTML = `<p><b>${own}</b>${own === f.name ? '' : ` <span>${f.short}</span>`}</p><p><span>${f.from ? gbp(priceOf(pick.id, n)) : f.aspect}</span> <em>${touch ? 'Tap to walk in' : 'Click to walk in'}</em></p>`;
  tw = 0; ride();
};
const pin = (el, k, v) => { if (el[`_${k}`] !== v) el.style[k] = el[`_${k}`] = v; }; // write only what moved
const ride = () => { // after every frame the label rides beside the light, and the names of its parts stand along the other side
  if (!house || !open() || flying) return; const { rest: r } = free ||= measure(), S = house.girth(), W = [S[0], house.mark(level(3), level(43) - 0.2)[1], S[1]], gap = 22; // W: the room it takes all the way round, so nothing beside it moves while it is turned
  const yard = !pick.floor, right = r.right - W[2] > 262; if (told.get('side') !== right) { told.set('side', right); stage.classList.toggle('leftward', !right); tw = 0; } const room = right ? Math.floor(r.right - W[2] - gap) : 0; if (told.get('room') !== room) { told.set('room', room); tag.style.maxWidth = room ? `${room}px` : ''; tw = 0; } if (!tw) { tw = tag.offsetWidth; th = tag.offsetHeight; }
  const f = house.mark(undefined, undefined, right ? 1 : -1), mid = (f[1] + f[3]) / 2, x = right ? W[2] + gap : Math.max(r.left, W[0] - gap - tw), meets = b => x < b.right + 6 && x + tw > b.left - 6, top = Math.max(r.top, ...r.over.map(b => meets(b) ? b.bottom + 8 : 0)), y = clamp(yard ? f[1] - th - 26 : mid - th / 2, top, (meets(r.button) ? r.button.top - 8 : r.bottom) - th); // the playground lies on the ground, beside the tower or before it: its label stands higher, clear of it
  const names = right ? W[0] - 12 - 74 > r.left : W[2] + 12 + 54 < Math.min(r.right, W[1] < r.menu.bottom ? r.menu.left : 1e4), tight = !yard && !right && x + tw > W[0] - 4; if (told.get('fit') !== `${names} ${tight}`) { told.set('fit', `${names} ${tight}`); stage.classList.toggle('nameless', !names); stage.classList.toggle('tight', tight); } // a very small window: no room beside the tower, the finder says it all
  pin(tag, 'transform', `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`); const x0 = yard ? clamp(x + tw / 2, f[0] + 12, f[2] - 12) : right ? f[2] : f[0], y0 = yard ? mix(f[1], mid, 0.4) : mid, dx = yard ? clamp(x0, x + 14, x + tw - 14) - x0 : (right ? x : x + tw) - x0, dy = yard ? y + th - y0 : clamp(mid, y + 14, y + th - 14) - mid; pin(lead, 'transform', `translate(${x0.toFixed(1)}px,${y0.toFixed(1)}px) rotate(${Math.atan2(dy, dx).toFixed(3)}rad) scaleX(${Math.hypot(dx, dy).toFixed(1)})`);
  const spots = {}; zones.forEach(z => { const s = house.mark(level(+z.dataset.to), level(+z.dataset.top + 1), right ? -1 : 1); spots[z.dataset.to] = (s[1] + s[3]) / 2; pin(z, 'transform', `translate(${(right ? W[0] - 12 : W[2] + 12).toFixed(1)}px,${(s[1] + 2).toFixed(1)}px)`); pin(z, 'height', `${(s[3] - s[1] - 4).toFixed(1)}px`); });
  const crowded = !right || spots[0] - spots[1] < 21; if (told.get('crowded') !== crowded) { told.set('crowded', crowded); stage.classList.toggle('crowded', crowded); } // a low tower: "Playground" would run into "Lobby"
};
const point = n => { if (n !== null && (n = footOf(clamp(n, LOW, TOP))) !== pick.floor) choose(n, 220, false); canvas.style.cursor = placeOn(n) ? 'pointer' : ''; }; // label, light, number and finder never differ
// the film can end, or the tower stop turning, under a mouse that lies still: light that floor without waiting for it to move
const under = () => { if (mouse && !held && !flying && house && document.elementFromPoint(...mouse) === canvas) aimAt(...mouse); };
const aimAt = (x, y) => { if (p < 6.5) { canvas.style.cursor = ''; return null; } const n = house.hit(x, y); point(n); light(); return n; };
addEventListener('pointermove', e => { mouse = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null; }, { passive: true, capture: true });
canvas.addEventListener('touchstart', e => { if (p > 6.5 && e.touches.length === 1 && house?.hit(e.touches[0].clientX, e.touches[0].clientY)) e.preventDefault(); }, { passive: false }); // a finger that starts on the tower is for the floors; anywhere else it scrolls the page as always
// sideways turns the tower, all the time. While a floor is picked, up and down on the tower runs through the floors; everywhere else up and down is the page's, with a finger (touch-action), or tilts, with a mouse
canvas.addEventListener('pointerdown', e => {
  if (held || e.button || !e.isPrimary || !house) return; touch = e.pointerType === 'touch'; const n = footOf(house.hit(e.clientX, e.clientY)), f = house.mark(), picking = p > 6.5, caught = Math.abs(speed) > 10; speed = 0; // caught: a finger that stops it is not a tap
  held = { x: e.clientX, y: e.clientY, t: e.timeStamp, off, tilt, n, picking, from: pick.floor, way: '', path: [], caught, lit: n !== null && (n === pick.floor || placeOn(n) && Math.abs(e.clientY - canvas.getBoundingClientRect().top - (f[1] + f[3]) / 2) <= 12) }; canvas.setPointerCapture(e.pointerId); // lit: on the lit floor, or as near as a finger can be told to
  if (picking && placeOn(n)) { house.room(setOn(n)); fetchAll(setOn(n)); }
});
canvas.addEventListener('pointermove', e => {
  if (!held) { if (p > 6.5 && house && e.pointerType !== 'touch') { if (touch) { touch = false; label(); } const n = aimAt(e.clientX, e.clientY); clearTimeout(dwell); if (placeOn(n) && !calm.matches) dwell = setTimeout(() => fetchAll(setOn(n)), 400); } return; }
  if (!e.isPrimary) return; const dx = e.clientX - held.x, dy = e.clientY - held.y;
  if (!held.way && Math.hypot(dx, dy) > (touch ? 9 : 6)) { const down = Math.abs(dy) > Math.abs(dx); held.way = down && held.n && held.picking ? 'floors' : down && touch ? 'page' : 'turn'; if (held.way === 'turn') { held.x = e.clientX; held.y = e.clientY; stage.classList.add('turning'); turned(); } return; } // the first few pixels decide, and from there it starts: no jump
  if (held.way === 'turn') { const g = grip(), all = e.getCoalescedEvents?.() ?? []; off = held.off - dx * g; tilt = clamp(held.tilt + dy * 0.1, -3, 14); for (const c of all.length ? all : [e]) held.path.push([c.timeStamp, held.off - (c.clientX - held.x) * g]); while (held.path.length > 1 && e.timeStamp - held.path[0][0] > 90) held.path.shift(); touched = performance.now(); if (!frame) pose(); } // while the film runs its next frame does it
  else if (held.way === 'floors' && (!touch || e.timeStamp - held.t > 140)) { const n = house.hit(held.x, e.clientY); if (n) point(n); }
});
canvas.addEventListener('pointerup', e => {
  if (!e.isPrimary) return; const h = held; held = null; if (!h) return; stage.classList.remove('turning'); const dy = e.clientY - h.y, ms = e.timeStamp - h.t;
  if (h.way === 'turn') { const [a] = h.path, b = h.path.at(-1), t = a && b ? b[0] - a[0] : 0; if (t > 12 && e.timeStamp - b[0] < 60 && !calm.matches) speed = clamp((b[1] - a[1]) / t * 1000, -420, 420); touched = performance.now(); go(); } // it has some weight: let go of it and it runs on a little, and stays where it stops
  else if (!h.way) { if (h.caught) return;
    if (!h.picking) { if (ms > 500) return; if (p > 5.9 && h.n !== null) { choose(h.n, 350, false); seek(END); } else playing(!on); } // a tap on the film stops it and starts it; on the finished tower it goes on to the picker with that floor lit
    else if (touch && h.lit && pick.id) enter(); else { point(h.n); if (placeOn(h.n)) enter(); } // near the lit floor is the lit floor
  } else if (h.way === 'floors' && touch && ms < 400 && Math.abs(dy) > 50 && Math.abs(dy) / ms > 0.7) { choose(h.from); scrollBy({ top: clamp(-dy / ms * 500, -innerHeight, innerHeight) }); } // a flick is somebody on the way down the page, not choosing
});
canvas.addEventListener('pointercancel', () => { held = null; stage.classList.remove('turning'); go(); }); canvas.addEventListener('pointerleave', e => { clearTimeout(dwell); if (!held && e.pointerType !== 'touch') point(null); }); // a lifted finger also leaves: what it tapped stays named
addEventListener('keydown', e => { // left and right go round it
  const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!by || flying || !house || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !inView() || document.activeElement?.matches('input, select, textarea')) return;
  e.preventDefault(); turned(); if (calm.matches) off += by * 15; else speed = clamp(speed + by * 48, -160, 160); go();
});
addEventListener('keydown', e => { // up, down and Enter while the tower is there to pick from. Past the last floor the arrows scroll the page again
  const by = { ArrowUp: 1, ArrowDown: -1 }[e.key], on = document.activeElement, slider = on?.id === 'floor'; if ((!by && e.key !== 'Enter') || p < 6.9 || flying || !house || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || sheet.getBoundingClientRect().top < innerHeight * 0.6) return;
  if (!slider && on?.matches('input, select, textarea') || (!by && on?.matches('a, button'))) return; const n = by && step(by); if (by && n === null && !slider) return; e.preventDefault(); if (!by) enter(); else if (n !== null) choose(n, 220);
});

// ---- the flat you are about to walk into: its picture for the window, and its files, fetched while you point, press and fly so that walk.html finds them in the browser's cache
let list = null; const asked = new Set(), linkOf = e => e.target.closest?.('a[href^="walk.html"]'), flatOf = a => { const q = new URL(a.href).searchParams; return setOf(q.get('flat'), +q.get('floor')); }, setOn = n => setOf(placeOn(n), n);
const fetchAll = async id => {
  if (id === 'playground' /* it is drawn with what the tower has already */ || asked.has(id) || navigator.connection?.saveData) return; asked.add(id);
  try { const small = matchMedia('(pointer: coarse)').matches || innerWidth < 700, all = (await (list ||= fetch('assets/arrive/files.json').then(r => r.json())))[id].filter(f => !small || !f.endsWith('/view-far.webp')); await Promise.all(Array.from({ length: 6 }, async () => { while (all.length) await fetch(all.shift()).then(r => r.arrayBuffer()); })); } catch { asked.delete(id); /* walk.html fetches for itself */ }
};
for (const k of ['pointerover', 'pointerdown']) document.addEventListener(k, e => { const a = linkOf(e); if (!a || !house || calm.matches || (k === 'pointerover' && e.pointerType !== 'mouse')) return; house.room(flatOf(a)); fetchAll(flatOf(a)); if (k === 'pointerdown' || a.matches('.finder a')) { const q = new URL(a.href).searchParams; open1(q.get('flat'), +q.get('floor')); } });

// ---- a floor, then the flat from above, then inside. `at` is where you are and `aim2` where you want to be: 0 the tower, 1 above, 2 inside; it goes there one step at a time. The browser's own Back and Forward are the same three steps
// walk.html does the last two on a page of its own, laid over this one. Only a plain click, tap or Enter comes this way; every other way of following the link stays a link
document.addEventListener('click', e => { const a = linkOf(e); if (!a || !house || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); walkIn(a.href); });
const enter = () => { if (!pick.id) return; house.press(); tag.classList.add('press'); walkIn(walkLink(pick.id, pick.floor)); }; // from the tower itself, or Enter
let deck = null, at = 0, aim2 = 0, going = null, down = false, stepping = false, before = null; // down: the last step was a step back. stepping: one is on its way through the browser
const open1 = (id, n) => { // the page over the tower. It stays when you go back, so the same flat comes out at once the next time
  const set = pageOf(id, n); if (deck?.set === set) return deck; deck?.el.remove(); const el = Object.assign(document.createElement('iframe'), { className: 'above', title: `${PLACES[id].name}: ${FLATS[id] ? 'the flat ' : ''}from above, and inside`, src: `walk.html?flat=${id}&floor=${n}&above=1` }), me = deck = { el, set, id };
  me.ready = new Promise((ok, no) => { el.onload = async () => { try { const a = el.contentWindow.above; a.ask = by => { if (by < 0) { if (!aim2 || stepping || (going && down)) return; /* one step back at a time: the second Escape is not a second step, out of the site. Nor at the tower, where the page that has gone may still have the keys */ stepping = true; history.back(); } else if (at === 1 && !going && !stepping) { history.pushState({ ...history.state, above: 2 }, ''); climb(2); } }; await a.ready; ok(me.api = a); } catch (x) { no(x); } }; }); me.ready.catch(() => { if (deck === me) deck = null; el.remove(); }); document.body.append(el); return me;
};
const others = v => { for (const x of document.body.children) if (x !== deck?.el && !/^(SCRIPT|NOSCRIPT)$/.test(x.tagName)) x.inert = v; };
const walkIn = href => {
  if (flying) return; if (stepping) return void addEventListener('popstate', () => walkIn(href), { once: true }); /* the film is just leaving the history */ const q = new URL(href, location.href).searchParams, id = q.get('flat'), n = +q.get('floor'); before = document.activeElement; history[history.state?.film ? 'replaceState' : 'pushState']({ above: 1, id, n }, '', `walk.html?flat=${id}&floor=${n}`); climb(1);
};
const climb = to => { down = to < aim2; aim2 = to; deck?.api?.turn(to > 1); /* between above and inside it turns round on the way */ return going ||= (async () => { try { while (at !== aim2) { at = await (at < aim2 ? [up1, () => deck.api.enter()] : [, down1, () => deck.api.rise()])[at](); /* each says where it ended, which is not always where it was going */ if (at === 1) same(); } } catch (x) { console.warn(x); location.replace(location.href); } finally { going = null; } })(); }; // it cannot open here: the address is that of the walk by now, so that opens as a page of its own
const up1 = async () => {
  const { id, n } = history.state; if (p !== LAST + 1) { done(); pose(); } flying = true; speed = 0; cancelAnimationFrame(frame); frame = 0; root.classList.add('flying'); if (placeOn(n) === id) { pick.floor = n; say(); } shown = n;
  fetchAll(setOf(id, n)); const d = open1(id, n); others(true); d.el.classList.add('on'); if (await house.soar(id, n, d.ready.then(a => { a.to(n); return a; }), calm.matches) === 0) return ground(n); d.el.focus(); d.api.land(); return 1;
};
// back at 1 the address follows the floor you went to inside
const same = () => { const n = deck.api.floor; if (history.state?.above === 1) history.replaceState({ above: 1, id: deck.id, n }, '', `walk.html?flat=${deck.id}&floor=${n}`); };
const down1 = async () => {
  const d = deck, n = d.api.floor; await d.api.settle(); if (n !== pick.floor) { pick.floor = n; say(); } await house.soar(d.id, n, d.api, calm.matches, true);
  return ground(n);
};
const landed = () => { flying = false; root.classList.remove('flying'); tag.classList.remove('press'); if (!calm.matches) for (const e of $$('.top, .lift, .watch, .count, .finder, .step')) e.animate([{ opacity: 0 }, {}], 350); }; // what was away for the flight comes up softly
const ground = n => { // on the page again
  deck?.el.classList.remove('on'); others(false); landed(); shown = n; label(); go(); (before?.isConnected ? before : $('.finder [data-walk]')).focus?.({ preventScroll: true }); return 0;
};
addEventListener('popstate', () => { stepping = false; const s = history.state?.above || 0; if (!house) return; if (!s && !aim2) { if (!history.state?.film) { wish = false; if (time < END) seek(END); } else if (time >= END) roll(); return; } if (s === aim2) return; if (!s && !at && house.trip) house.trip.quit = true; climb(s); });
addEventListener('resize', () => { if (at && !going) house.size(); });
// ---- and out again: walk.html leaves its last picture and which flat it was. The camera goes back the way it came and the same floor is lit
const left = () => { try { const v = JSON.parse(sessionStorage.getItem('leave')); sessionStorage.removeItem('leave'); if (!v || placeOn(v.floor) !== v.id) return null; if (!/^data:image\/jpeg;base64,[\w+/=]+$/.test(v.shot || '')) v.shot = ''; return v; } catch { return null; } };
const done = () => { time = END; p = aim = 7; leap = null; off += sway; sway = 0; playing(false); }; // the end of the film at once
const stand = v => { // the page as it was: at the picker, on that floor, seen from the same side
  pick.floor = v.floor; say(); root.style.scrollBehavior = 'auto'; scrollTo(0, 0); root.style.scrollBehavior = ''; free = null; done(); if (!v.floor) { off = 180; tilt = 10; } // the side the playground is on
  try { const [a, b] = JSON.parse(sessionStorage.getItem('stood')).map(Number); if (Number.isFinite(a) && Number.isFinite(b)) { off = a; tilt = clamp(b, -3, 14); } } catch { /* the way it opens */ } // from the side you went in
};
const flyOut = async v => {
  mouse = null;
  let shot = $('#shot'); if (!shot && v.shot) { shot = new Image(); shot.id = 'shot'; shot.alt = ''; shot.src = v.shot; document.body.append(shot); }
  flying = true; cancelAnimationFrame(frame); frame = 0; root.classList.add('flying'); tag.classList.remove('press'); stand(v); await shot?.decode().catch(() => {}); house.land(); pose(); shown = pick.floor; tell(); await house.room(setOf(v.id, v.floor)); house.room(setOn(pick.floor));
  const gone = shot?.animate({ opacity: [1, 0] }, { duration: 280, fill: 'forwards' }).finished.then(() => shot.remove());
  if (calm.matches || SHARED[v.id]) house.floor(pick.floor, 0); else await house.fly(v.id, v.floor, 0, true).catch(console.warn);
  landed(); await gone; label(); go();
};
addEventListener('pageshow', e => { if (!e.persisted || !house) return; stepping = false; const v = left(); if (v) flyOut(v); else if (flying) { landed(); shown = null; house.land(); light(); go(); } }); // back again, from the browser's memory

// ---- the rest of the page
$('.board').innerHTML = Object.entries(FLATS).reverse().map(([id, f]) => `<li data-id="${id}"><p class="on"><span>Floors</span> <b>${floorsOf(id).replace(' to ', '\u2013')}</b></p><div><h3>${f.name}</h3><p>${f.area} m². ${f.aspect}.</p></div>${plan(f)}<p class="from"><span>From</span> <b>${gbp(f.from)}</b></p><a class="main" href="${walkLink(id, f.floors[0])}" aria-label="Walk inside: ${f.name}">Walk inside</a></li>`).join('');
$('#specification dl').innerHTML = SPEC.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
$('#visit address').innerHTML = `${SITE.street}, ${SITE.area}<br><a href="tel:+44${SITE.phone.replace(/\s/g, '').slice(1)}">${SITE.phone}</a>`;
$('form [name=flat]').innerHTML = Object.entries(FLATS).map(([id, f]) => `<option value="${id}">${f.name}</option>`).join('');
$('form [name=flat]').addEventListener('change', e => { const n = $('form [name=floor]'), on = FLATS[e.target.value].floors; n.value = nearest(+n.value, on); fits(); }); $('form [name=floor]').addEventListener('input', e => { const id = flatOn(+e.target.value); if (id) $('form [name=flat]').value = id; fits(); });
$$('a[href="#flats"]:not(.lift a)').forEach(a => a.addEventListener('click', e => { if (time < END) { e.preventDefault(); leave(); } if (!e.detail) setTimeout(() => ($('.kinds [aria-pressed=true]') || $('#floor')).focus({ preventScroll: true }), 50); })); // from the keyboard: on to the picker itself

$('form').addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, fields = [...f.elements], bad = fields.filter(x => x.willValidate && !x.checkValidity()); fields.forEach(x => bad.includes(x) ? x.setAttribute('aria-invalid', 'true') : x.removeAttribute('aria-invalid'));
  $('.answer').textContent = bad.length ? ({ name: 'Add your name so we know who is coming.', email: 'Check the email address, for example name@example.com.', floor: `Flats are on floors 3 to 42, except ${GARDENS.slice(0, -1).join(', ')} and ${GARDENS.at(-1)}, which are gardens.` })[bad[0].name] ?? 'Check the day you picked.' : 'This is a concept site, so nothing was sent. A real one would confirm your visit here.'; bad[0]?.focus();
});
const from = /walk\.html/.test(document.referrer) && performance.getEntriesByType('navigation')[0]?.type !== 'reload' || performance.getEntriesByType('navigation')[0]?.type === 'back_forward' ? left() : null; if (from) { history.scrollRestoration = 'manual'; stand(from); addEventListener('load', () => setTimeout(() => { history.scrollRestoration = 'auto'; })); }
if (history.state?.film) history.replaceState(null, ''); // loaded again in the middle of the film: it opens like any other visit
say(); if (!from) done(); hang(); go();

loading.to(0.5);
try {
  const first = new Tower(canvas); await first.ready; loading.to(0.9); house = first; shown = null; pose(); house.after = ride; window.house = house; window.film = film; const live = () => root.classList.add('live');
  if (from?.shot) { live(); await flyOut(from); } else { light(0); label(); live(); await loading.done(canvas); } if (wish) roll();
} catch (e) { loading.done(); console.warn(e); $('#shot')?.remove(); root.classList.remove('flying', 'picking', 'dusky'); root.classList.add('nogl'); steps.forEach(s => { s.removeAttribute('style'); s.inert = false; }); $('#flats').remove(); $('.finder').id = 'flats'; }
