import { Garden } from './garden.js';
import { FIRST, LAYOUTS, priceOf, gbp } from './data.mjs';

const $ = s => document.querySelector(s), making = $('#making'), stage = $('.stage'), canvas = stage.querySelector('canvas');
const steps = [...stage.querySelectorAll('.step')], top = $('.top'), LAST = steps.length - 1, REST = 0.22;
const clamp = x => Math.min(1, Math.max(0, x)), ease = t => t * t * (3 - 2 * t), calm = matchMedia('(prefers-reduced-motion: reduce)');
const choice = { ...FIRST };
const look = $('.look'), panel = $('.panel'), shut = $('.shut'), when = $('#when'), form = $('#choose'), outside = document.querySelectorAll('main > section:not(#making), footer, .skip, .top, .strip');
let garden = null, flat = false, p = -1, last = 0, raf = 0, rooms = [], free = false; // free: explore mode, the slider leads instead of the scrolling

// Where the page is, as a chapter number. Every chapter stands still for a while before the next one starts
function aim() {
  if (free) return +when.value;
  const s = clamp(-making.getBoundingClientRect().top / (making.offsetHeight - innerHeight)) * LAST, i = Math.min(LAST - 1, Math.floor(s));
  return i + ease(clamp((s - i - REST) / (1 - 2 * REST)));
}
function tell() {
  steps.forEach((el, i) => {
    const d = p - i, on = clamp(1.8 - Math.abs(d) * 4.2);
    el.style.opacity = on; el.style.transform = calm.matches ? '' : `translateY(${-d * 46}px)`; el.inert = free || on < 0.5;
  });
  making.style.setProperty('--done', p / LAST);
  const dusk = garden?.dusk ?? 0; making.style.setProperty('--dusk', dusk.toFixed(3)); making.style.setProperty('--night', +(dusk > 0.5));
}
function draw(t) {
  raf = 0;
  top.classList.toggle('ground', making.getBoundingClientRect().bottom < 90);
  if (flat) return;
  const to = calm.matches ? Math.round(aim()) : aim(), dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
  const next = p < 0 || calm.matches || Math.abs(to - p) < 0.0005 ? to : p + Math.max(-dt * 5, Math.min(dt * 5, (to - p) * (1 - Math.exp(-dt * 9)))); // however far the jump, the camera travels the way there
  if (next !== p) { p = next; garden?.making(p); fit(); tell(); }
  if (p !== to) ask();
}
const ask = () => { raf ||= requestAnimationFrame(draw); };
// The room each chapter's words leave for the garden, in parts of the stage. Side by side the words hold the bottom left corner, stacked they hold the whole width
function room() {
  if (free) { const H = stage.clientHeight; look.style.setProperty('--up', `${panel.offsetHeight}px`); const wide = stage.clientWidth > H; garden?.place({ l: 0.015, r: 0.985, t: (wide ? 12 : shut.offsetTop + shut.offsetHeight + 8) / H, b: ((wide ? panel : look).offsetTop - 10) / H }); /* side by side the garden runs on behind the buttons in the corners */ return ask(); }
  const W = stage.clientWidth, H = stage.clientHeight, gap = Math.min(28, W * 0.03), stacked = getComputedStyle(document.documentElement).getPropertyValue('--stack') > 0;
  rooms = steps.map((el, i) => {
    const ty = (el.offsetTop - gap) / H, r = { l: gap / W, t: (top.offsetHeight + 4) / H, r: 1 - gap / W, b: ($('.strip').offsetTop - gap / 2) / H, tx: 0, ty };
    return stacked ? { ...r, b: ty, tx: 1 } : { ...r, tx: (el.offsetLeft + el.offsetWidth + gap) / W };
  });
  fit(); ask();
}
// Between two chapters it makes room before the next words come, and grows only after the last ones have gone
function fit() {
  if (free || !garden || !rooms.length) return;
  const i = Math.min(LAST - 1, Math.max(0, Math.floor(p))), a = rooms[i], b = rooms[i + 1], k = ease(clamp((Math.max(0, p) - i - (b.ty < a.ty ? 0.05 : 0.45)) / 0.5));
  garden.place(Object.fromEntries(Object.keys(a).map(n => [n, a[n] + (b[n] - a[n]) * k])));
}
function show(part) {
  Object.assign(choice, part); garden?.set(choice);
  $('#called').textContent = LAYOUTS[choice.layout].name; $('#price').textContent = `from ${gbp(priceOf(choice))}`;
  for (const i of form.elements) if (i.name) i.checked = choice[i.name] === i.value;
}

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
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', room); document.fonts.ready.then(room); calm.addEventListener('change', ask);

try {
  garden = new Garden(canvas); garden.set(choice); room();
  await garden.ready;
  p = calm.matches ? Math.round(aim()) : aim(); garden.making(p); fit(); tell(); garden.draw(); making.classList.add('live');
} catch (e) {
  console.warn('No 3D here, showing the picture instead.', e);
  garden = null; flat = true; making.classList.add('flat');
  for (const s of steps) { s.removeAttribute('style'); s.inert = false; }
  for (const b of document.querySelectorAll('.plots button')) b.hidden = true;
}
ask();
