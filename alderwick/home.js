// The home page: one suit is made as the visitor scrolls. #making is tall, its stage stays put, the scroll position is the only state.
import { CLOTHS, FIRST, gbp } from './data.mjs';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const making = $('#making'), stage = $('.stage'), steps = $$('.step'), strip = $('.strip'), form = $('#visit form'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => x * x * (3 - 2 * x), LAST = steps.length - 1, REST = 0.14;
let cloth = null, p = 0, aim = 0, then = 0, frame = 0;

// every chapter rests a little, the making happens between two rests
const road = () => (making.offsetHeight - stage.offsetHeight) * 0.965; // the last picture stands still for the rest
// the first chapter has twice the road of the others
const at = () => { const w = clamp(-making.getBoundingClientRect().top / road()) * (LAST + 1), s = Math.max(w / 2, w - 1), i = Math.min(LAST - 1, Math.floor(s)); return i + clamp((s - i - REST) / (1 - 2 * REST)); };
const tell = () => {
  steps.forEach((s, i) => { const d = p - i, on = ease(clamp((d + (i === 1 ? 0.7 : 0.84)) / 0.12)) * ease(clamp(((i ? 0.14 : 0.24) - d) / 0.1)); s.style.opacity = on.toFixed(3); s.inert = on < 0.5; }); // the words come as soon as the work begins
  stage.style.setProperty('--done', (p / LAST).toFixed(4));
};
const draw = now => {
  const dt = Math.min(0.12, (now - then) / 1000 || 0.016); then = now;
  p = calm.matches ? Math.round(aim) : Math.abs(aim - p) < 0.0005 ? aim : p + (aim - p) * (1 - Math.exp(-dt * 8)); // a wheel goes in jumps, the cloth does not
  cloth?.making(p); tell(); frame = p === aim || calm.matches ? 0 : requestAnimationFrame(draw);
};
const go = () => { if (making.classList.contains('still')) return; aim = at(); if (!frame) { then = performance.now(); frame = requestAnimationFrame(draw); } };
addEventListener('scroll', go, { passive: true }); addEventListener('resize', go); calm.addEventListener('change', go); go();

// one choice of cloth for the film, the strip and the form
const pick = id => {
  const c = CLOTHS.find(x => x.id === id) ?? FIRST; cloth?.set(c.id); $('[data-name]').textContent = c.name; $('[data-kind]').textContent = `${c.kind}, ${c.weight} g`; $('[data-price]').textContent = gbp(c.price); $('[data-woven]').textContent = c.woven;
  form.elements.cloth.value = c.id; document.documentElement.style.setProperty('--cloth', c.colour.warp[0]); document.documentElement.style.setProperty('--silk', c.colour.silk);
};
const chosen = () => $('.tile :checked').value;
$('.tiles').addEventListener('change', e => pick(e.target.value)); pick(chosen()); // a browser may bring the old choice back after a reload
$('[data-watch]').addEventListener('click', e => { if (making.classList.contains('still')) return; e.preventDefault(); scrollTo({ top: making.offsetTop + road() * 3.15 / (LAST + 1), behavior: 'instant' }); });

// the form is part of the concept: it checks what you typed and sends nothing
const day = form.elements.day, d = new Date(); day.min = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
form.addEventListener('submit', e => { e.preventDefault(); const bad = $$(':invalid', form).find(x => x.name); $('[role=status]', form).textContent = bad ? `Please check this one: ${bad.labels[0].firstChild.textContent.toLowerCase()}.` : 'Thank you. This is a concept site, so nothing was sent.'; bad?.focus(); });

// without WebGL the picture stays and the words stand one after another
const still = () => { cancelAnimationFrame(frame); making.classList.add('still'); making.classList.remove('live'); steps.forEach(s => { s.removeAttribute('style'); s.inert = false; }); };
try {
  const { Cloth } = await import('./cloth.js'); cloth = new Cloth($('#cloth')); addEventListener('lost', still); making.addEventListener('lost', still); window.alderwick = cloth;
  pick(chosen()); cloth.making(p); await cloth.ready; making.classList.add('live');
} catch (e) { console.warn('No live film:', e.message); cloth = null; still(); }
