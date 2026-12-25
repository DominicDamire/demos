// «Соберите свой букет»: the visitor takes flowers one by one, the live 3D puts each into the bouquet (own() in bouquet.js). What is chosen stands in the address (own.js). Nothing is sent anywhere: the words can be copied, the shop is called or written to by the visitor
import { FLOWERS, VESSELS, RIBBONS, PAPERS, sheet, goes, GROUPS, LEAST, blank, count, inGroup, stem, pic, refuses, add, drop, summary, plural, write, read } from './own.js';
const $ = s => document.querySelector(s), box = $('#own'), stage = $('.stage'), line = $('#own-line'), note = $('#own-note'), copy = $('#own-copy'), words = copy.innerHTML, again = $('#own-clear'), all = $('#own-all'), auto = $('#own-auto'), mixer = $('#own-mix'), hint = $('.hint'), ring = $('.ring'), calm = matchMedia('(prefers-reduced-motion: reduce)'), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
let s = blank(), b = null, canvas = null, on = false, frame = 0, then = 0, yaw = 0, up = 0, spin = 0, held = null, pick = null, goal = null, placed = '', mixed = false, moved = false, ease = 1, slow = 16, asker = null, back = null;
const tone = Object.fromEntries(Object.entries(FLOWERS).map(([k, f]) => [k, f.tones[0]]));

const draw = now => {
  frame = 0; if (!on || !b?.mine) return; const dt = Math.min(.05, (now - then) / 1000 || .016), gap = now - then; then = now; let more = b.grow(now, dt); if (goal !== null) { const d = Math.atan2(Math.sin(goal - yaw), Math.cos(goal - yaw)); yaw += d * (calm.matches ? 1 : 1 - Math.exp(-dt * 6)); if (Math.abs(d) < .005) goal = null; more = true; } b.moved = performance.now();
  if (!held && Math.abs(spin) > .01) { yaw += spin * dt; spin *= Math.exp(-dt * 3); more = true; } if (more && gap < 120) { slow += (gap - slow) * .06; if (slow > 40 && ease > .6) { ease *= .84; slow = 16; } }
  const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.2e6 / (w * h))) * (more || held ? ease : 1); b.shot(yaw, up, Math.round(w * k), Math.round(h * k)); mark(w, h); if (more || held) ask(); // at rest it is drawn once in full
};
const ask = () => { if (!frame) { frame = requestAnimationFrame(draw); } };
const mark = (w, h) => { const id = held?.id ?? pick, p = id && b.where(id); ring.classList.toggle('on', !!p); if (!p) return; const r = p.r * h / 2 * (held?.id ? 1.1 : 1); ring.style.cssText = `width:${2 * r}px;height:${2 * r}px;translate:${(p.x + 1) / 2 * w - r}px ${(1 - p.y) / 2 * h - r}px`; }; // round the one that is chosen or in the hand
const show = ({ still = false, calm: gently = false } = {}) => { // the words, the numbers and the bouquet, after every change
  if (pick && !s.stems.some(f => f.id === pick)) pick = null;
  for (const li of box.querySelectorAll('.flowers li')) { const k = li.dataset.kind, t = tone[k], n = count(s, k, t), any = count(s, k) > 0; li.querySelector('output').textContent = n; li.querySelector('.less').disabled = !n; li.querySelector('.which').setAttribute('aria-label', `${any ? 'Выбрать в букете' : 'Добавить'}: ${FLOWERS[k].title}`); li.classList.toggle('some', any); li.querySelector('.pic').style.cssText = pic(`${k}.${t}`); for (const q of li.querySelectorAll('[data-tone]')) { const m = count(s, k, q.dataset.tone); q.setAttribute('aria-pressed', q.dataset.tone === t); q.classList.toggle('in', m > 0); } }
  for (const [name, now] of [['vessel', s.vessel], ['ribbon', s.ribbon], ['paper', sheet(s)]]) for (const q of box.querySelectorAll(`[data-${name}]`)) q.setAttribute('aria-pressed', q.dataset[name] === now);
  $('#own-vessel').textContent = VESSELS[s.vessel][2]; $('#own-ribbon').textContent = RIBBONS[s.ribbon][1]; $('#own-paper').textContent = PAPERS[sheet(s)][0].replace(/[ -]бумага/, '').replace('без бумаги', 'не нужна'); for (const q of box.querySelectorAll('[data-paper]')) q.hidden = !goes(s.vessel, q.dataset.paper); for (const g in GROUPS) { const n = inGroup(s, g), q = box.querySelector(`button[data-tab=${g}]`); q.querySelector('i').textContent = n || ''; q.setAttribute('aria-label', `${GROUPS[g]}${n ? `, в букете ${n}` : ''}`); }
  const n = s.stems.length, more = inGroup(s, 'decor'), stems = n - more; line.textContent = summary(s) || 'Пока пусто. Возьмите первый цветок.'; copy.disabled = again.disabled = !n; $('#own-count').textContent = [stems && `${stems} ${['стебель', 'стебля', 'стеблей'][plural(stems)]}`, more && `${more} ${['украшение', 'украшения', 'украшений'][plural(more)]}`].filter(Boolean).join(', ') || 'Ваш букет'; fold();
  if (b) { const key = `${s.vessel}|${s.stems.map(f => f.id)}`, how = gently ? { step: s.step, calm: true } : key === placed ? { step: s.step, keep: true } : {}; if (key !== placed) mixed = false; placed = key;
    s.step = b.own(s.stems.map(stem), { container: VESSELS[s.vessel][0], ribbon: RIBBONS[s.ribbon][0], paper: sheet(s) }, { yaw, still: still || calm.matches, side: innerWidth / innerHeight > 13 / 12, ...how }).step; for (const f of s.stems) { const g = b.mine.L.get(f.id); f.n = { x: g.n.x, y: g.n.y, z: g.n.z }; f.pin = !!g.pin; } ask(); }
  mixer.disabled = !b || n < 2; auto.hidden = !b || !(mixed || s.stems.some(f => f.pin)); hint.textContent = n > 1 && !moved ? 'Перетащите цветок, чтобы переставить' : 'Потяните, чтобы повернуть'; history.replaceState(null, '', location.pathname + location.search + write(s));
};
const refit = () => (b?.mine ? b.ready4([], [VESSELS[s.vessel][0]], sheet(s)) : Promise.resolve()).catch(() => {}).then(() => { if (on) show(); }); // a paper is folded when somebody chooses it
const fold = () => { all.hidden = !box.classList.contains('all') && line.scrollHeight <= line.clientHeight + 1; };
const choose = id => { pick = id; const f = s.stems.find(f => f.id === id); say(f ? `${FLOWERS[f.kind].title}: двигайте стрелками или перетащите.` : ''); ask(); };
const face = id => { const f = s.stems.find(f => f.id === id); if (f?.n) { goal = -Math.atan2(f.n.x, f.n.z); spin = 0; } };
const next = list => list[(list.findIndex(f => f.id === pick) + 1) % list.length]?.id ?? null;
const drop1 = id => { b.mine.L.get(id).pin = true; b.take(null); if (!moved) { moved = true; try { localStorage.setItem('lavanda-moved', 1); } catch {} } show({ calm: true }); };
try { moved = !!localStorage.getItem('lavanda-moved'); } catch {}
let hush; const say = t => { note.textContent = t || (s.stems.length && s.stems.length - inGroup(s, 'decor') < LEAST ? `Букет начинается с ${LEAST} стеблей.` : ''); clearTimeout(hush); if (t) hush = setTimeout(() => say(''), 6000); };

const turnTo = tab => { box.dataset.tab = tab; for (const o of box.querySelectorAll('button[data-tab]')) o.setAttribute('aria-pressed', o.dataset.tab === tab); }, firstOf = () => [...box.querySelectorAll('.more1')].find(q => q.checkVisibility()) ?? $('.stage');
box.addEventListener('click', e => {
  const q = e.target.closest('button'); if (!q) return; const li = q.closest('.flowers li'), k = li?.dataset.kind;
  if (q.classList.contains('more1')) { const no = refuses(s, k); if (!no) add(s, k, tone[k]); say(no); if (!no) show(); }
  else if (q.classList.contains('less')) { drop(s, k, tone[k]); say(''); show(); if (q.disabled) li.querySelector('.more1').focus({ preventScroll: true }); }
  else if (q.classList.contains('which')) { if (!count(s, k)) return li.querySelector('.more1').click(); if (b) { choose(next(s.stems.filter(f => f.kind === k))); face(pick); } }
  else if (q.dataset.tab) { turnTo(q.dataset.tab); box.scrollTop = 0; }
  else if (q === all) { const on = box.classList.toggle('all'); all.setAttribute('aria-expanded', on); all.textContent = on ? 'свернуть' : 'ещё'; fold(); }
  else if (q === mixer) { b.scatter(() => { const y = Math.random(), a = Math.random() * 6.283, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r]; }); placed = ''; show(); mixed = true; auto.hidden = false; }
  else if (q === auto) { b.scatter(); placed = ''; show(); mixer.focus({ preventScroll: true }); }
  else if (q.dataset.tone) { tone[k] = q.dataset.tone; show(); }
  else if (q.dataset.vessel) { s.vessel = q.dataset.vessel; refit(); } else if (q.dataset.paper) { s.paper = q.dataset.paper; refit(); } else if (q.dataset.ribbon) { s.ribbon = q.dataset.ribbon; show(); }
  else if (q === again) { s = { ...s, stems: [] }; say(''); show(); firstOf().focus({ preventScroll: true }); }
  else if (q === copy) { const done = () => { copy.textContent = 'Скопировано'; say('Ссылка на этот букет скопирована.'); setTimeout(() => { copy.innerHTML = words; }, 2200); }, by = () => say('Скопируйте ссылку из адресной строки.'); navigator.clipboard ? navigator.clipboard.writeText(location.href).then(done, by) : by(); }
  else if (q.classList.contains('leave')) close(true);
});
// A press on a flower takes it up, a press beside it turns the bouquet. A flower that has not moved by the time it is let go is only chosen
const spot = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2]; };
stage.addEventListener('pointerdown', e => { if (e.button || held || e.target.closest('button')) return; spin = 0; goal = null; held = { x: e.clientX, y: e.clientY, t: performance.now(), of: e.pointerId }; const [x, y] = spot(e), id = b?.mine ? b.find(x, y) : null; if (id) { const w = b.where(id); Object.assign(held, { id, dx: w.x - x, dy: w.y - y, x0: e.clientX, y0: e.clientY }); pick = null; b.take(id); b.aside(); } stage.classList.add('held'); ask(); });
addEventListener('pointermove', e => { if (!on) return; if (!held) { if (e.pointerType === 'mouse' && b?.mine) stage.classList.toggle('over', stage.contains(e.target) && !e.target.closest('button') && !!b.find(...spot(e))); return; } if (e.pointerId !== held.of) return;
  if (held.id) { if (!held.go && Math.hypot(e.clientX - held.x0, e.clientY - held.y0) < 5) return; held.go = true; const [x, y] = spot(e); b.lead(held.id, x + held.dx, y + held.dy); return ask(); }
  const now = performance.now(), dx = (e.clientX - held.x) * .0095; yaw += dx; spin = clamp(dx / Math.max(4, now - held.t) * 1000, -6, 6); if (e.pointerType === 'mouse') up = clamp(up + (e.clientY - held.y) * .004, -.1, .6); Object.assign(held, { x: e.clientX, y: e.clientY, t: now }); ask(); });
const loose = e => { if (!held || e.pointerId !== held.of) return; const { id, go, t } = held; held = null; stage.classList.remove('held'); if (id && b?.mine) { if (go) drop1(id); else { b.take(null, true); show(); choose(id); } } else { if (performance.now() - t > 90) spin = 0; if (pick) choose(null); } ask(); }; addEventListener('pointerup', loose); addEventListener('pointercancel', loose);
addEventListener('keydown', e => {
  if (!on) return; // on the page, not the box: opened from a link the box has no focus yet
  if (e.key === 'Escape') return pick ? choose(null) : close(true); if (e.target === stage && (e.key === 'Enter' || e.key === ' ') && b && s.stems.length) { e.preventDefault(); choose(next(s.stems)); return face(pick); }
  if (pick && b && /^Arrow/.test(e.key) && (e.target === stage || e.target.closest?.('.which'))) { e.preventDefault(); const d = { ArrowLeft: [-.16, 0], ArrowRight: [.16, 0], ArrowUp: [0, .13], ArrowDown: [0, -.13] }[e.key]; b.take(pick); b.push(pick, ...d); drop1(pick); return face(pick); }
  if (e.target === stage && /^Arrow/.test(e.key)) { e.preventDefault(); const d = { ArrowLeft: [-.25, 0], ArrowRight: [.25, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; yaw += d[0]; up = clamp(up + d[1], -.1, .6); ask(); }
  if (e.key === 'Tab') { const all = [...box.querySelectorAll('a, button:not(:disabled), [tabindex="0"]')].filter(q => q.checkVisibility({ visibilityProperty: true })), last = e.shiftKey ? all[0] : all.at(-1); if (document.activeElement === last || !box.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? all.at(-1) : all[0]).focus(); } }
});
new ResizeObserver(() => { if (on) { fold(); ask(); } }).observe(stage);

const KINDS = Object.entries(FLOWERS).map(([k, f]) => [f.as ?? k, f.cut ?? 0]), POTS = Object.values(VESSELS).map(v => v[0]);
// Behind the page, before anybody has opened it: the pictures, the shapes, and one bouquet with every flower drawn once in every vessel
export const warm = async (b, quiet) => { new Image().src = 'img/own.webp'; new Image().src = 'img/own-basket.webp'; await b.ready4(KINDS, POTS); const t = blank(); for (const k in FLOWERS) add(t, k, FLOWERS[k].tones[0]); await b.rehearse(t.stems.map(stem), POTS, quiet); };
// get(): the one Bouquet of the page as soon as it is there, or null where there is no WebGL. leave(): the page takes its canvas back
export async function open({ get, live, leave, hash = '' }) {
  if (on) return; on = true; canvas = live; back = leave; asker = document.activeElement; box.classList.add('pics'); turnTo('flowers');
  s = read(hash) ?? (s.stems.length ? s : blank()); pick = goal = held = null; placed = s.stems.length && s.stems.every(f => f.n) ? `${s.vessel}|${s.stems.map(f => f.id)}` : ''; for (const f of s.stems) tone[f.kind] = f.tone; document.documentElement.classList.add('building'); box.inert = false; show(); say(''); firstOf().focus({ preventScroll: true, focusVisible: false }); stage.classList.toggle('bare', !s.stems.length && write(s) === write(blank())); stage.classList.add('wait');
  try { b = await get(); if (!b) throw new Error('no 3D here'); b.hurry = true; await b.ready4(s.stems.map(stem).map(f => [f.kind, f.variant]), [VESSELS[s.vessel][0]], sheet(s)); if (!on) return; if (b.mine?.trial) b.mine = null; canvas.removeAttribute('style'); stage.prepend(canvas); then = performance.now(); b.shape = canvas.clientWidth / canvas.clientHeight; show(); b.hurry = false; const it = b; it.ready4(KINDS, POTS).catch(() => {}); } catch (e) { console.warn(e); stage.classList.add('none'); } stage.classList.remove('wait');
}
export function close(keys) { if (!on) return; on = false; b = held = null; ring.classList.remove('on'); cancelAnimationFrame(frame); frame = 0; document.documentElement.classList.remove('building'); box.inert = true; history.replaceState(null, '', location.pathname); back(); (asker?.isConnected && asker !== document.body && !asker.closest('[inert]') ? asker : $('.mine-btn')).focus({ preventScroll: true, focusVisible: keys === true }); }
