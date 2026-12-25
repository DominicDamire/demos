import { FIRST, groundOf, priceOf, gbp } from './data.mjs';
import { fit as place, beside, OPENING } from './fit.mjs';
import { loading, stops } from './loading.js';

const $ = s => document.querySelector(s), making = $('#making'), stage = $('.stage'), canvas = stage.querySelector('canvas'), poster = $('.poster');
const steps = [...stage.querySelectorAll('.step')], top = $('.top'), LAST = steps.length - 1, REST = 0.22;
const clamp = x => Math.min(1, Math.max(0, x)), ease = t => t * t * (3 - 2 * t), calm = matchMedia('(prefers-reduced-motion: reduce)');
const choice = { ...FIRST };
const look = $('.look'), panel = $('.panel'), shut = $('.shut'), when = $('#when'), form = $('#choose'), block = $('.block'), line = $('.line'), leader = $('.leader'), outside = document.querySelectorAll('main > section:not(#making), .skip, .top, .block');
// what each note's leader line points at, in metres of the garden
const POINT = [[1.4, -0.4, 0.6], [-2, -0.4, 4], [-2.2, -0.9, -1.5], [-3.2, 0, 2.6], [2.6, 2.1, -1], [1.6, -0.4, 1.4], [3.9, 1.9, -2.3], [-3, 0, 2]];
let garden = null, flat = false, p = -1, last = 0, raf = 0, rooms = [], near = 0, scale = '', free = false; // free: explore mode, the slider leads instead of the scrolling

// Where the page is, as a chapter number. Every chapter stands still for a while before the next one starts
function aim() {
  if (free) return +when.value;
  const s = clamp(-making.getBoundingClientRect().top / (making.offsetHeight - innerHeight)) * LAST, i = Math.min(LAST - 1, Math.floor(s));
  return i + ease(clamp((s - i - REST) / (1 - 2 * REST)));
}
const seen = i => (free ? 0 : clamp(1.6 - Math.abs(p - i) * 8) * (1 - (garden?.near ?? 0))); // a note leaves before the next pieces fly in, and for a visitor who comes near
let now = -1;
function tell() {
  steps.forEach((el, i) => { const on = seen(i); el.style.opacity = on; el.inert = on < 0.5; });
  making.style.setProperty('--done', clamp((p - 1) / (LAST - 1)));
  const i = Math.round(p); if (i !== now) { now = i; for (const b of line.querySelectorAll('button')) { +b.dataset.go === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); b.classList.toggle('done', b.dataset.go <= i); } }
  const dusk = garden?.dusk ?? 0; making.style.setProperty('--dusk', dusk.toFixed(3)); making.style.setProperty('--night', +(dusk > 0.5)); point();
}
// The line from a note to the thing it is about: out along the rule under the headline, then straight to the spot. On an upright sheet it first drops past the words
function point() {
  const i = Math.round(Math.max(0, p)), el = steps[i], on = seen(i), h = el.firstElementChild; leader.style.opacity = on > 0 ? 1 : 0; if (!on || !garden?.scale) return;
  const [gx, gy, gz] = POINT[i], [x1, y1] = garden.spot(gx, gy, stacked() ? -Math.abs(gz) : gz) /* upright: the near side is the right one */, left = el.offsetLeft, right = left + el.offsetWidth, x0 = !stacked() && el.dataset.at === 'tr' ? left : right - 0.5, y0 = el.offsetTop + h.offsetTop + h.offsetHeight - 0.5, down = stacked() ? el.offsetTop + el.offsetHeight + 4 : y0;
  const x = x0 + (x1 - x0) * on, y = down + (y1 - down) * on; leader.firstElementChild.setAttribute('d', `M${x0} ${y0}V${down}L${x} ${y}`); leader.lastElementChild.setAttribute('transform', `translate(${x} ${y})`);
}
const stacked = () => getComputedStyle(document.documentElement).getPropertyValue('--stack') > 0;
function draw(t) {
  raf = 0;
  top.classList.toggle('ground', making.getBoundingClientRect().bottom < 120);
  if (flat) return;
  const to = calm.matches ? Math.round(aim()) : aim(), dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
  const next = p < 0 || calm.matches || Math.abs(to - p) < 0.0005 ? to : p + Math.max(-dt * 5, Math.min(dt * 5, (to - p) * (1 - Math.exp(-dt * 9)))); // however far the jump, the camera travels the way there
  if (next !== p) { p = next; garden?.making(p); if (p > 0.01) poster.classList.add('past'); fit(); tell(); }
  if (p !== to) ask();
}
const ask = () => { raf ||= requestAnimationFrame(draw); };
// The room each chapter leaves for the garden, in parts of the stage: the sheet inside its frame, less the note in its corner and the title block in the other
function room() {
  const W = stage.clientWidth, H = stage.clientHeight, gap = Math.min(18, W * 0.02), tall = stacked(), m = parseFloat(getComputedStyle(block).right), edge = { l: (m + gap) / W, r: 1 - (m + gap) / W, t: (m + gap) / H, b: 1 - (m + gap) / H }; if (!tall) edge.l = (look.offsetLeft + look.offsetWidth + gap / 2) / W;
  const low = el => [(W - el.offsetLeft + gap) / W, (H - el.offsetTop + gap) / H], high = el => [(W - el.offsetLeft + gap) / W, (el.offsetTop + el.offsetHeight + gap) / H];
  if (free) { garden?.place(tall ? { ...edge, tall, t: (shut.offsetTop + shut.offsetHeight + gap) / H, b: (panel.offsetTop - gap) / H } : { ...edge, br: low(panel), tr: high(shut) }); return ask(); }
  edge.t = (top.offsetTop + top.offsetHeight + gap) / H;
  rooms = steps.map((el, i) => {
    if (tall) return { ...edge, tall, t: (el.offsetTop + el.offsetHeight + gap) / H, b: (block.offsetTop - gap) / H, x: 0 };
    const at = el.dataset.at, r = { ...edge, br: low(block), [at]: [at[1] === 'l' ? (el.offsetLeft + el.offsetWidth + gap) / W : low(el)[0], at[0] === 't' ? high(el)[1] : low(el)[1]] }; return { ...r, x: garden ? garden.aside(i, r) : beside(x => place(OPENING.wide.points, W / H, { ...r, x })[2]) };
  });
  if (!garden && !flat) stand(W, H, tall); fit(); ask(); point();
}
// The still picture, exactly where the 3D will stand
function stand(W, H, tall) {
  const { points, taken: [tx, ty, tz] } = OPENING[tall ? 'tall' : 'wide'], [x, y, z] = place(points, W / H, rooms[0]), h = H * z / tz, w = h * (tall ? 860 / 1120 : 1600 / 1100);
  Object.assign(poster.style, { height: `${h}px`, left: `${(1 + x) / 2 * W - tx * w / 2}px`, top: `${(1 - y) / 2 * H + ty * h / 2}px` });
}
// Between two chapters the model moves over once the old note has gone, and is in place before the new one comes
function fit() {
  if (free || !garden || !rooms.length) return;
  const i = Math.min(LAST - 1, Math.max(0, Math.floor(p))), a = rooms[i], b = rooms[i + 1], k = ease(clamp((Math.max(0, p) - i - 0.2) / 0.6)), mix = (x, y) => x + (y - x) * k, now = { tall: a.tall };
  for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) if (n !== 'tall') { const [x, y] = [a[n], b[n]]; now[n] = typeof (x ?? y) === 'number' ? mix(x, y) : [mix((x ?? y)[0], (y ?? x)[0]), mix(x?.[1] ?? 0, y?.[1] ?? 0)]; }
  garden.place(now);
}
function show(part) {
  Object.assign(choice, part); garden?.set(choice);
  const g = groundOf(choice); $('#ground-head').textContent = g.head; $('#ground-text').textContent = g.text; line.querySelector('[data-go="5"]').textContent = g.stop;
  $('#kind').value = choice.layout; $('#price').textContent = gbp(priceOf(choice)); if (free) named(); room();
  for (const i of form.elements) if (i.name) i.checked = choice[i.name] === i.value;
}

$('#kind').addEventListener('change', e => show({ layout: e.target.value }));
line.addEventListener('click', e => { const b = e.target.closest('button'); if (b) scrollTo({ top: making.offsetTop + b.dataset.go / LAST * (making.offsetHeight - innerHeight), behavior: calm.matches ? 'instant' : 'smooth' }); });
form.addEventListener('change', e => show({ [e.target.name]: e.target.value }));
$('.plots').addEventListener('click', e => {
  const b = e.target.closest('[data-set]'); if (!b) return;
  show(JSON.parse(b.dataset.set)); scrollTo({ top: making.offsetHeight - innerHeight, behavior: 'instant' });
});
$('#ask').addEventListener('submit', e => { e.preventDefault(); e.target.querySelector('output').textContent = 'This is a concept site, so nothing was sent.'; });
// Explore mode: the stage takes the whole screen, the same choices move into its panel, the page behind waits
const named = () => { const el = steps[Math.min(LAST, Math.max(1, Math.round(+when.value)))], t = +when.value > LAST - 0.5 ? 'Finished' : el.querySelector('h2').textContent; $('.panel output').textContent = t; when.setAttribute('aria-valuetext', t); };
const home = form.parentNode, after = form.nextSibling;
function explore(on) {
  if (!garden || on === free) return; free = on; making.classList.toggle('exploring', on); document.documentElement.classList.toggle('held', on);
  panel.hidden = shut.hidden = !on; for (const el of outside) el.inert = on; on ? panel.append(form) : home.insertBefore(form, after); canvas.tabIndex = on ? 0 : -1;
  when.step = calm.matches ? 1 : 0.01; when.value = LAST; named(); garden.explore(on); tell(); room(); /* the garden builds itself on to the new step while the camera travels: never a cut */ (on ? canvas : look.firstElementChild).focus({ preventScroll: true });
}
look.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !garden) return; const k = b.dataset.look; k === 'home' ? garden.home() : k ? garden.zoom(k === 'in' ? 1.4 : 1 / 1.4) : explore(true); });
$('#menu').addEventListener('click', e => { if (e.target.closest('a')) e.currentTarget.hidePopover(); });
shut.addEventListener('click', () => explore(false)); when.addEventListener('input', () => { named(); ask(); });
addEventListener('keydown', e => {
  if (!free) return; if (e.key === 'Escape') return explore(false); if (e.target !== canvas) return;
  const go = { ArrowLeft: () => garden.nudge(0.14, 0), ArrowRight: () => garden.nudge(-0.14, 0), ArrowUp: () => garden.nudge(0, 0.1), ArrowDown: () => garden.nudge(0, -0.1), '+': () => garden.zoom(1.25), '=': () => garden.zoom(1.25), '-': () => garden.zoom(0.8), 0: () => garden.home() }[e.key];
  if (go && !e.metaKey && !e.ctrlKey) { e.preventDefault(); go(); }
});
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', room); document.fonts.ready.then(() => garden && p >= 0 && room()); calm.addEventListener('change', ask);

room();
try { // `load` moves the thin line at the top: the code has arrived, then the garden's own steps
  const load = f => { making.style.setProperty('--load', f.toFixed(3)); loading.to(0.55 * f); }, { Garden } = await import('./garden.js'), g = new Garden(canvas); load(0.3); g.loading = f => load(0.3 + 0.7 * f); g.behind = true; g.set(choice); await g.ready; g.set(choice); // chosen meanwhile
  loading.to(0.7); await loading.until(g.extra); loading.to(0.9); await loading.until(g.calm); await loading.each(stops(LAST), q => g.making(q).draw()); garden = g; g.behind = false; // the picture at rest and the whole job once, behind the loading screen
  p = calm.matches ? Math.round(aim()) : aim(); garden.making(p); room(); garden.draw(); tell(); garden.drawn = () => { if (garden.near > 0 || near > 0) { near = garden.near; tell(); } else point(); const s = `1:${Math.max(5, Math.round(garden.scale / 5) * 5)}`; if (s !== scale) $('#scale').textContent = scale = s; }; making.classList.add('live'); loading.done(canvas);
} catch (e) {
  loading.done();
  console.warn('No 3D here, showing the picture instead.', e);
  garden = null; flat = true; making.classList.add('flat'); poster.removeAttribute('style');
  for (const s of steps) { s.removeAttribute('style'); s.inert = false; }
  for (const b of document.querySelectorAll('.plots button')) b.hidden = true;
}
ask();
