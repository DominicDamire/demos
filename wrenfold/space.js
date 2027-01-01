// One flight round a watch. The scroll says how far along it is, 0 to 8, the same numbers as FLIGHT in orbit.js: 0 before its world, 1 its side with the sun, 2 the dial, 3 and 4 its parts one above the other,
// 5 the balance, 6 the night side, 7 the choice, 8 the end. Which watch flies is `model`: choosing another changes the whole world, and the scroll stays where it is.
// A part can be taken out between APART[0] and APART[1]. While it is out the page does not scroll, and a drag turns the part and nothing else.
import { Watch } from './watch.js';
import { Orbit, PARTS } from './orbit.js';
import { LINE } from './space-line.js';
import { loading } from './loading.js';
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], { min, max, abs, floor, round, hypot } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const flight = $('#flight'), stage = $('.stage'), canvas = $('#watch'), steps = $$('.step'), rail = $('.worlds'), tags = $('.tags'), pointed = $('.pointed'), panel = $('.part'), words = $('.words'), body = document.body, head = $('header'), visit = $('#visit');
const calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer: coarse)'), low = matchMedia('(max-height: 560px)');

// How long each stretch of the flight is, in windows. The height of #flight in space.css is their sum and one window more
const LONG = [1.2, 1.2, 1.3, 1.6, 1.2, 1.2, 1.2, 1.1], LAST = LONG.length, ENDS = LONG.reduce((a, l) => [...a, a.at(-1) + l], [0]), ALL = ENDS[LAST];
const SPAN = [[-1, 0.3], [0.74, 1.42], [1.72, 2.28], [2.5, 2.8], [3.2, 4.4], [4.88, 5.44], [5.76, 6.6], [6.84, 7.42], [7.72, 9]]; // where the words of each step are read
const APART = [3.12, 5.5], NAMED = [3.24, 4.42]; // where a part can be taken out, and where the parts have name plates
const QUIET = [0, 1, 2, 2.7, 3.35, 4.3, 5, 6, 7, 8]; // the pictures of someone who wants nothing to move
const { watches: WATCHES } = LINE; let watch, orbit, model = max(0, WATCHES.findIndex(w => '#' + w.id === location.hash)), shown = 0, last = 0, raf = 0, top = 0, run = 1, over = null, next = null, from = null;

let floorOf = 0, edge = 0; // where the words beside the column begin, and how far they reach to the right: no name plate comes down to them
const measure = () => { floorOf = steps[4].firstElementChild.getBoundingClientRect().top - stage.getBoundingClientRect().top; edge = max(...[...steps[4].children].map(e => e.getBoundingClientRect().right)) + 8; top = flight.getBoundingClientRect().top + scrollY; run = flight.offsetHeight - stage.offsetHeight - $('.go').offsetHeight; };
const ease = (i, t) => i === 3 ? t : mix(t, t * t * (3 - 2 * t), 0.75); // past the column of parts at one pace, elsewhere a little slower at the stops
const where = () => { const s = clamp((scrollY - top) / run) * ALL; let i = 0; while (i < LAST - 1 && s > ENDS[i + 1]) i++; return i + ease(i, (s - ENDS[i]) / LONG[i]); };
const goTo = (d, now = calm.matches) => { const i = min(LAST - 1, floor(d)); let t = d - i; for (let k = 0; k < 30; k++) t += d - i - ease(i, t); scrollTo({ top: top + run * (ENDS[i] + t * LONG[i]) / ALL, behavior: now ? 'instant' : 'smooth' }); };

// ---- what the page says: of the place in the flight, and of the watch
const seen = steps.map(() => -1);
function tell(d) {
  steps.forEach((s, i) => { const [a, b] = SPAN[i], o = clamp(1 - max(a - d, d - b) / 0.13); if (o === seen[i]) return; seen[i] = o; s.style.opacity = o; s.style.transform = calm.matches ? '' : `translateY(${((d < a ? 1 : -1) * (1 - o) * 14).toFixed(1)}px)`; s.style.visibility = o ? 'visible' : 'hidden'; s.inert = o < 0.5; });
  const far = d > 6.7 && d < 7.6 || low.matches && d > 1.6 && d < 2.95 /* in a low window the dial reaches up to the rail */; rail.classList.toggle('away', far); rail.inert = far || !!orbit?.out;
}
function meet(i) {
  const w = WATCHES[model = i]; body.dataset.world = w.id; $$('.which').forEach(e => { e.textContent = w.name; }); $$('[data-say]').forEach(e => { e.textContent = w[e.dataset.say]; }); $('.tried').src = `img/space-${w.id}.webp`;
  $$('.worlds a').forEach((a, k) => { if (k === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); $$('.choose button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
}
const choose = i => { if (i === model) return; meet(i); history.replaceState(null, '', '#' + WATCHES[i].id); ask(); };

// ---- the name plates beside the column, left and right in turn
const plates = PARTS.filter(p => p.tag && p.id !== 'strap').map(p => { const b = document.createElement('button'); b.type = 'button'; b.dataset.part = p.id; b.innerHTML = p.short ? `${p.short}<i>${p.name.slice(p.short.length)}</i>` : p.name; if (p.tag[0] < 0) b.className = 'west'; b.addEventListener('click', () => { b.focus({ preventScroll: true }); /* Safari does not do it on a click */ take(p.id); }); for (const [n, id] of [['pointerenter', p.id], ['focus', p.id], ['pointerleave', null], ['blur', null]]) b.addEventListener(n, () => light(id)); tags.append(b); return [p.id, b]; });
function name(d) {
  const on = clamp(1 - max(NAMED[0] - d, d - NAMED[1]) / 0.08) * (orbit?.out ? 0 : 1); tags.style.opacity = on; tags.inert = on < 0.5; tags.style.visibility = on ? 'visible' : 'hidden'; if (!on) return false;
  const W = stage.clientWidth, tall = W / stage.clientHeight <= 1.1, at = new Map(orbit.spots().map(([p, x, y, r]) => [p.id, [x, y, r]]));
  for (const [id, b] of plates) { const p = at.get(id); if (!p) continue; let [x, y, r] = p; const side = b.classList.contains('west') ? -1 : 1, under = side > 0 && x + r + b.offsetWidth > W; b.classList.toggle('under', under); if (under) { y += 26; r = W - 6 - x - b.offsetWidth; } const H = tall || (side > 0 ? x + r : x - r - b.offsetWidth) < edge ? floorOf : stage.clientHeight, o = clamp((y - 58) / 20) * clamp((H - 24 - y) / 40); b.style.transform = `translate(${(x + side * r).toFixed(1)}px, ${y.toFixed(1)}px)`; b.style.opacity = o; b.style.visibility = o ? 'visible' : 'hidden'; }
  return true;
}
function light(id) { if (!watch || orbit.out) id = null; over = id; orbit?.light(id); for (const [n, b] of plates) b.classList.toggle('lit', n === id); canvas.style.cursor = id ? 'pointer' : 'grab'; if (!id) pointed.classList.remove('on'); }

// ---- a part in the hand
const can = () => watch?.whole && watch.at.d > APART[0] && watch.at.d < APART[1];
function take(id) {
  if (!can()) return; if (orbit.out) { next = id; orbit.back(); return; } light(null); if (!orbit.take(id)) return; const i = PARTS.findIndex(p => p.id === id), p = PARTS[i];
  $('.part h2').textContent = p.name; $('.part .about').textContent = p.words; $('.part .count').textContent = `Part ${i + 1} of ${PARTS.length}`; from ??= document.activeElement; panel.inert = false; words.inert = true; stage.classList.add('out'); watch.drag(false); canvas.style.cursor = 'grab'; canvas.style.touchAction = 'none'; if (!panel.contains(document.activeElement)) $('.put').focus({ preventScroll: true }); ask();
}
const back = () => { next = null; orbit?.back(); stage.classList.remove('out'); panel.inert = true; words.inert = false; ask(); };
const other = by => take(PARTS[(PARTS.findIndex(p => p.id === (next ?? orbit.out?.part.id)) + by + PARTS.length) % PARTS.length].id);
function gone() { if (next) { const id = next; next = null; take(id); if (orbit.out) return; } stage.classList.remove('out'); panel.inert = true; words.inert = false; canvas.style.touchAction = ''; watch.drag(true); name(watch.at.d); const e = document.activeElement; if (from?.isConnected && (e === body || panel.contains(e)) && !from.closest('[inert]')) from.focus({ preventScroll: true }); from = null; ask(); } // the plates are there again before one of them gets the focus back. With reduced motion the part is home in one frame, and the focus is still in the panel
$('.put').addEventListener('click', back); $$('.other').forEach(b => b.addEventListener('click', () => other(+b.dataset.by)));

// The pointer. A short press is a click on what is under it, anything longer turns the watch (watch.js does that) or the part that is out
const down = new Map(); let moved = 0, wide = 0, look = 0;
const place = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2]; };
canvas.addEventListener('pointerdown', e => { if (e.button) return; if (!down.size) moved = 0; down.set(e.pointerId, [e.clientX, e.clientY]); if (orbit?.out) { canvas.setPointerCapture(e.pointerId); orbit.hold(true); wide = 0; } });
canvas.addEventListener('mousedown', e => { if (orbit?.out) e.preventDefault(); }); // a tap sends it last of all, and it would take the focus out of the panel
addEventListener('pointermove', e => {
  const was = down.get(e.pointerId); if (was) {
    const dx = e.clientX - was[0], dy = e.clientY - was[1]; moved += hypot(dx, dy); down.set(e.pointerId, [e.clientX, e.clientY]); if (!orbit?.out) return;
    if (down.size > 1) { const [a, b] = [...down.values()], w = hypot(a[0] - b[0], a[1] - b[1]); if (wide) orbit.zoom(w / wide); wide = w; moved = 99; } else if (moved > 4) orbit.turn(dx * 0.0085, dy * 0.0085); return;
  }
  if (e.pointerType !== 'mouse' || look) return; const at = place(e), x = e.clientX, y = e.clientY, on = e.target === canvas;
  look = requestAnimationFrame(() => { look = 0; if (!watch || orbit.out) return; if (!on) { if (e.target === document || !e.target.closest?.('.tags')) light(null); return; } const p = can() ? orbit.pick(...at) : null; if ((p?.id ?? null) !== over) light(p?.id ?? null); if (p) { pointed.textContent = p.name; pointed.classList.add('on'); pointed.style.transform = `translate(${min(x + 14, innerWidth - pointed.offsetWidth - 8)}px, ${min(y + 22, innerHeight - 40)}px)`; } });
});
const up = e => {
  if (!down.delete(e.pointerId)) return; if (down.size) { wide = 0; return; } const short = e.type === 'pointerup' && moved < (e.pointerType === 'mouse' ? 8 : 14); if (!orbit) return;
  if (orbit.out) { orbit.hold(false); const [x, y] = place(e); if (short && hypot(x * min(1, innerWidth / innerHeight), y) > 0.66) back(); return; } // a click beside it
  if (short && can()) { const p = orbit.pick(...place(e), e.pointerType === 'mouse' ? 0 : 20); if (p) { from = body; take(p.id); } }
};
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, up);
addEventListener('wheel', e => { if (!orbit?.out) return; e.preventDefault(); orbit.zoom(Math.exp(-clamp(e.deltaY, -90, 90) * 0.0035)); }, { passive: false });
addEventListener('touchmove', e => { if (orbit?.out && e.cancelable) e.preventDefault(); }, { passive: false });
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key, out = orbit?.out; if (!out) return; if (k === 'Escape') back();
  const t = { ArrowLeft: [-0.16, 0], ArrowRight: [0.16, 0], ArrowUp: [0, -0.16], ArrowDown: [0, 0.16] }[k]; if (t) orbit.turn(...t); else if (k === '+' || k === '=') orbit.zoom(1.15); else if (k === '-') orbit.zoom(0.87);
  if (t || ['PageUp', 'PageDown', 'Home', 'End'].includes(k) || k === ' ' && !e.target.closest?.('button')) e.preventDefault();
});

// ---- time slows down as long as the button is held
{ const b = $('.slow'), hold = on => { if (orbit) orbit.slow = on; b.setAttribute('aria-pressed', on); }; b.addEventListener('pointerdown', () => hold(true)); for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => hold(false)); b.addEventListener('blur', () => hold(false)); b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true); } }); b.addEventListener('keyup', () => hold(false)); b.addEventListener('contextmenu', e => e.preventDefault()); }

function draw(t = 0) {
  raf = 0; let to = where(); if (calm.matches) to = QUIET.reduce((a, q) => abs(q - to) < abs(a - to) ? q : a); if (orbit?.out?.want && (abs(to - shown) > 0.3 || !can())) back();
  const dt = last ? min(0.1, (t - last) / 1000) : 0.016; shown = calm.matches || abs(to - shown) < 0.0006 ? to : shown + (to - shown) * (1 - Math.exp(-dt * 8)); last = t;
  watch?.go(model, shown); const d = watch?.at.d ?? shown; tell(d); head.classList.toggle('over', scrollY > top + run + 40); const named = watch ? name(d) : false; if (over && !can()) light(null);
  if (named || shown !== to || watch && abs(d - shown) > 0.001 && scrollY < top + run + innerHeight) ask(); else last = 0;
}
const ask = () => { raf ||= requestAnimationFrame(draw); }, fresh = () => { const was = run; measure(); if (abs(run - was) > 1 && shown > 0.01 && shown < LAST - 0.01) goTo(shown, true); ask(); } /* a phone that is turned stays where it was in the flight */, plain = e => body.classList.contains('still') || e.currentTarget.href && (e.metaKey || e.ctrlKey || e.shiftKey);
$$('[data-watch]').forEach(a => a.addEventListener('click', e => { if (plain(e)) return; e.preventDefault(); choose(+a.dataset.watch); }));
$$('a[href="#visit"]').forEach(a => a.addEventListener('click', e => { if (plain(e)) return; e.preventDefault(); shown = LAST; visit.scrollIntoView({ behavior: 'instant' }); visit.focus({ preventScroll: true }); })); // straight there, not through the whole flight
$$('[data-to-step]').forEach(b => b.addEventListener('click', () => goTo(+b.dataset.toStep)));
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', fresh); calm.addEventListener('change', ask); measure(); shown = where(); meet(model); draw(); loading.to(0.35);
let late = false; const soon = new Promise(ok => setTimeout(ok, 8000 - performance.now())).then(() => { late = true; }); // after 8 seconds the page opens with the first picture there is. Before that picture there is only black, so the loading screen stays, to its own 12 at most
try {
  const made = new Watch(canvas, { v: model, space: Orbit, line: LINE, asleep: true }); await made.ready; loading.to(0.7); await loading.until(Promise.race([made.full, soon]));
  // the whole flight once behind the loading screen, then each of the other worlds, so nothing is left to make while it is watched. The last picture is the one the page opens with
  await loading.each([...[1, 2, 2.7, 3.35, 4.3, 5, 6, 7].map(d => [model, d]), ...WATCHES.map((_, i) => [i, 0]).filter(([i]) => i !== model), [1, 6], [model, shown]], at => late || made.show(...at));
  if (late && made.whole) await made.show(model, shown); // the time ran out on another world: back to the chosen one, without a sweep
  watch = made; orbit = made.space; orbit.gone = gone; draw(); watch.wake(); watch.drag(true); ask(); body.classList.add('live'); loading.done(canvas); import('./switch.js').then(s => s.from(watch, () => { if (orbit.out) back(); scrollTo({ top, behavior: 'instant' }); shown = 0; draw(); return made.show(model, 0); })); watch.full.then(ask, e => console.warn('The movement could not be made.', e));
} catch (e) {
  loading.done(); console.warn('No 3D here, showing pictures instead.', e); watch = orbit = undefined; removeEventListener('scroll', ask); removeEventListener('resize', fresh); cancelAnimationFrame(raf); raf = 1; body.classList.add('still'); steps.forEach(s => { s.removeAttribute('style'); s.inert = false; });
}
