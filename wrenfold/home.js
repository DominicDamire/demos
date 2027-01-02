// The scroll is one walk. 0 to 3 are the rooms of the four watches. From 3 on the making of one of them: 4 its strap, 5 to 10 the steps, 11 finished and back in its room.
// Which watch is made is `model`. "See it built" jumps from any room to 3, where the picture is the same, and scrolling back out of the making returns to that room.
import { Watch } from './watch.js';
import { WATCHES, gbp } from './data.mjs';
import { loading, stops } from './loading.js';
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const making = $('#making'), stage = $('.stage'), steps = $$('.step'), LAST = steps.length - 1, ROOMS = WATCHES.length - 1, DRAWN = ROOMS + 2, REST = 0.2, body = document.body, head = $('header'), rail = $('.rooms'), links = [...rail.children];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let watch, shown = 0, last = 0, raf = 0, model = ROOMS, now = -1, top = 0, run = 1; // top and run are read when the page changes size, never while scrolling

const measure = () => { ring($('.bezel').getBoundingClientRect(), stage.getBoundingClientRect()); glass = -1; top = making.getBoundingClientRect().top + scrollY; run = making.offsetHeight - stage.offsetHeight - $('.go').offsetHeight; };
// from the Night Post to the Reservoir the watch comes apart: that move gets MORE scroll than the others, so a small push does not throw it open. The rests before and after it stay as they are
const MORE = 1.6, MOVE = 1 - 2 * REST, far = v => v + MORE * clamp((v - 1 - REST) / MOVE), near = s => s < 1 + REST ? s : s < 1 + REST + MOVE + MORE ? 1 + REST + (s - 1 - REST) * MOVE / (MOVE + MORE) : s - MORE, spot = v => top + run * far(v) / far(LAST);
// where the scroll stands, 0 to LAST. Around every stop the picture rests for a while, so there is time to look and to read
const raw = () => near(clamp((scrollY - top) / run) * far(LAST)), rests = v => { const i = Math.min(LAST - 1, Math.floor(v)), t = clamp((v - i - REST) / (1 - 2 * REST)); return i + t * t * (3 - 2 * t); };
const jump = v => { scrollTo({ top: spot(v), behavior: 'instant' }); shown = v; ask(); }, goTo = v => calm.matches || Math.min(v, raw()) < 1.99 || Math.min(v, raw()) < ROOMS && v > ROOMS ? jump(v) /* from watch to watch it is the watch that takes its time, see #go in watch.js; only between the last two one walks */ : scrollTo({ top: spot(v), behavior: 'smooth' });
function build(i) { model = i; jump(ROOMS); requestAnimationFrame(() => goTo(DRAWN)); }

// The ring is the bezel of the making: round, or a tall oval in an upright window. It starts and ends at twelve, with a mark for every step. Inside it the parts are seen as through a loupe
const GAP = 9, TWELVE = 15, bezel = $('.bezel svg'), done = $('.done'), lens = $('.view'), COUNT = LAST - DRAWN; let frame, length = 1, glass = -1;
const marks = steps.slice(DRAWN).map((s, i) => { const b = document.createElement('button'), name = s.querySelector('h2').textContent, tip = document.createElement('span'); b.type = 'button'; b.setAttribute('aria-label', name); tip.textContent = name; b.append(tip); const baton = document.createElementNS('http://www.w3.org/2000/svg', 'path'); baton.setAttribute('d', 'M0-9V9'); bezel.append(baton); b.addEventListener('click', () => goTo(DRAWN + i)); $('.marks').append(b); return [b, baton]; });
function ring({ width: w, height: h, left, top: t }, s) {
  const oval = o => { const r = Math.min(w, h) / 2 + o, a = `A${r} ${r} 0 0 1 `; return `M${w / 2} ${-o}H${w + o - r}${a}${w + o} ${r - o}V${h + o - r}${a}${w + o - r} ${h + o}H${r - o}${a}${-o} ${h + o - r}V${r - o}${a}${r - o} ${-o}Z`; }, r = Math.min(w, h) / 2 - GAP, x = left - s.left, y = t - s.top;
  bezel.setAttribute('viewBox', `0 0 ${w} ${h}`); $('.line').setAttribute('d', oval(0)); done.setAttribute('d', oval(0)); $('.minutes').setAttribute('d', oval(6)); $('.minutes').setAttribute('pathLength', 240); length = done.getTotalLength(); done.setAttribute('stroke-dashoffset', -TWELVE);
  frame = { W: s.width, H: s.height, l: x + GAP, t: y + GAP, w: w - 2 * GAP, h: h - 2 * GAP, r, place: [(2 * x + w) / s.width - 1, 1 - (2 * y + h) / s.height, 2 * r / Math.min(s.width, s.height) * (h > w ? 1.06 : 1)] };
  marks.forEach(([b, baton], i) => { // the button lies on top, its baton is drawn behind it
    const at = TWELVE + (length - 2 * TWELVE) * i / COUNT, p = done.getPointAtLength(at), q = done.getPointAtLength(at + 1), o = done.getPointAtLength(at - 1);
    b.style.left = `${x + p.x}px`; b.style.top = `${y + p.y}px`; baton.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${Math.atan2(q.y - o.y, q.x - o.x) * 180 / Math.PI})`); b.classList.toggle('west', p.x < w / 2);
  });
}
// the room closes to the ring after the strap, and opens again at the end
function iris(d) {
  const c = smooth(1.02, 1.5, d) * (1 - smooth(7.45, 7.95, d)), { W, H, l, t, w, h, r } = frame; if (c === glass) return; glass = c; stage.style.setProperty('--glass', c.toFixed(3)); $('.marks').inert = c < 0.5;
  const L = l * c, T = t * c, w1 = W + (w - W) * c, h1 = H + (h - H) * c; lens.style.clipPath = c ? `inset(${T}px ${W - L - w1}px ${H - T - h1}px ${L}px round ${r * c}px)` : ''; watch?.loupe(c ? [L, H - T - h1, w1, h1] : null);
}
const seen = steps.map(() => -1); let chapter = -1;
function tell(p) { // p: where the words are, 0 to LAST. The words of a room are those of the watch in it
  steps.forEach((s, i) => { const d = p - i, o = clamp(1.18 - Math.abs(d) * 3.1); if (o === 0 && !seen[i]) return; seen[i] = o; s.style.opacity = o; s.style.transform = calm.matches ? '' : `translateY(${(-d * 20).toFixed(1)}px)`; s.style.visibility = o ? 'visible' : 'hidden'; s.inert = o < 0.5; });
  const q = p - DRAWN; done.setAttribute('stroke-dasharray', `${(length - 2 * TWELVE) * clamp(q / COUNT)} ${length * 2}`);
  if (Math.round(q) !== chapter) { chapter = Math.round(q); marks.forEach(([b, baton], i) => { baton.setAttribute('class', i === chapter ? 'baton now' : i < chapter ? 'baton past' : 'baton'); if (i === chapter) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }); }
}
function meet(i) { // the watch in front of the visitor: the finished one, the visit and the rail all speak of it
  if (i === now) return; now = i; const w = WATCHES[i]; $$('.which').forEach(e => { e.textContent = w.name; }); $$('.cost').forEach(e => { e.textContent = gbp(w.price); }); $('.tried').src = `img/${w.id}.webp`; links.forEach((a, k) => { if (k === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
}
// The paint on the Night Post shines in the dark. Whoever stops there sees it once by himself: the lamps go down, stay out for a while and come back halfway. After that, and when nothing may move by itself, it is up to the button
const NIGHT = WATCHES.findIndex(w => w.id === 'night-post'), lights = $('.lights'); let dark = false, wait = 0, known = false;
function lamps(on) { clearTimeout(wait); dark = !on; watch.lights(on); lights.textContent = on ? 'Lights off' : 'Lights on'; }
function dusk(v, d) { // where the picture is: in the tunnel, or on the way
  const here = Math.abs(v - NIGHT) < 0.1 && (d < 0.1 || d > 7.9); if (here !== lights.inert) return; lights.inert = !here; lamps(true);
  if (here && !known && !calm.matches) wait = setTimeout(() => { lamps(false); wait = setTimeout(() => { known = true; lamps(true); }, 5000); }, 350);
}
lights.addEventListener('click', () => { known = true; lamps(dark); });
function draw(t = 0) {
  raf = 0; let u = raw(); if (model !== ROOMS && rests(u) < ROOMS) { if (ROOMS - u < 1.5) u = Math.max(0, model - (ROOMS - u)); model = ROOMS; shown = u; scrollTo({ top: spot(u), behavior: 'instant' }); } // out of the making, back into the room of that watch
  const to = calm.matches ? Math.round(rests(u)) : rests(u), dt = last ? Math.min(0.1, (t - last) / 1000) : 0.016; shown = calm.matches || Math.abs(to - shown) < 0.0008 ? to : shown + (to - shown) * (1 - Math.exp(-dt * 9)); last = t;
  const inside = shown >= ROOMS, d = inside ? shown - ROOMS : 0, v = inside ? model : shown < 1 ? Math.round(shown) : shown; /* between the first two nothing stands halfway: a ring of light, see wave.js */ watch?.place(...frame.place); watch?.go(v, d);
  const a = watch?.at ?? { v, d, words: v }; iris(a.d); meet(Math.round(v)); tell(d < 0.5 ? a.words + (inside && model === ROOMS ? d : 0) : shown); // the picture may come after the words while a room is still being made
  if (watch) dusk(a.ring ? -1 : a.v, a.d); // not before the ring has passed
  const place = a.d > 1.2 && a.d < 7.7 ? 'bench' : WATCHES[Math.min(ROOMS, Math.floor(a.words + 0.68))].id; if (body.dataset.room !== place) body.dataset.room = place;
  rail.style.opacity = Math.max(1 - 1.6 * d, clamp(d - 7) * 2 - 1, 0); rail.inert = d > 0.4 && d < 7.6; head.classList.toggle('over', scrollY > top + run + 40);
  if (shown !== to || watch && (a.ring || Math.abs(a.v - v) > 0.001 || Math.abs(a.d - d) > 0.001) && scrollY < top + run + innerHeight) ask(); else last = 0;
}
const fresh = () => { measure(); ask(); }, ask = () => { raf ||= requestAnimationFrame(draw); }, plain = () => body.classList.contains('still');
$$('[data-watch]').forEach(a => a.addEventListener('click', e => { if (plain()) return; e.preventDefault(); model = ROOMS; goTo(WATCHES.findIndex(w => w.id === a.dataset.watch)); }));
$$('[data-built]').forEach(b => b.addEventListener('click', () => build(+b.dataset.built)));
$$('a[href="#visit"]').forEach(a => a.addEventListener('click', e => { if (plain()) return; e.preventDefault(); model = now; $('#visit').scrollIntoView({ behavior: 'instant' }); history.replaceState(null, '', '#visit'); })); // straight there, not through the whole making

addEventListener('scroll', ask, { passive: true }); addEventListener('resize', fresh); calm.addEventListener('change', ask); measure();
WATCHES.forEach((w, i) => steps[i].removeAttribute('id')); // or the browser scrolls to them after us. The page of pictures gets them back
{ const i = WATCHES.findIndex(w => '#' + w.id === location.hash); if (i > 0) jump(i); else shown = rests(raw()); } draw();
loading.to(0.35);
try {
  const made = new Watch($('#watch'), { v: Math.min(shown, ROOMS), asleep: true }); made.place(...frame.place); await made.ready; loading.to(0.7); await loading.until(made.full);
  await loading.each([...stops(ROOMS, 2).map(v => [v, 0]), [NIGHT, 0, 1], ...stops(LAST - ROOMS).map(d => [ROOMS, d])], at => made.show(...at)); // the whole walk once, behind the loading screen
  watch = made; draw(); watch.wake(); watch.drag(true); ask(); body.classList.add('live'); loading.done($('#watch')); import('./switch.js').then(s => s.from(watch, () => { const i = now; model = ROOMS; jump(i); return made.show(i, 0); })); watch.full.then(ask, e => console.warn('The movement could not be made.', e));
} catch (e) {
  loading.done();
  console.warn('No 3D here, showing pictures instead.', e); watch = undefined; WATCHES.forEach((w, i) => { steps[i].id = w.id; });
  removeEventListener('scroll', ask); removeEventListener('resize', fresh); calm.removeEventListener('change', ask); cancelAnimationFrame(raf); raf = 1;
  body.classList.add('still'); delete body.dataset.room; lens.style.clipPath = ''; steps.forEach(s => { s.removeAttribute('style'); s.inert = false; });
}
