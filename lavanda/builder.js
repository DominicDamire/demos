// «Соберите свой букет»: the visitor takes flowers one by one, the live 3D puts each into the bouquet (own() in bouquet.js). What is chosen stands in the address (own.js). Nothing is sent anywhere: the words can be copied, the shop is called or written to by the visitor
import { TILT, VIEWS } from './data.mjs';
import { FLOWERS, VESSELS, RIBBONS, PAPERS, sheet, goes, GROUPS, LEAST, blank, count, inGroup, stem, pic, refuses, add, drop, summary, plural, write, read } from './own.js';
const $ = s => document.querySelector(s), box = $('#own'), stage = $('.stage'), line = $('#own-line'), note = $('#own-note'), copy = $('#own-copy'), words = copy.innerHTML, again = $('#own-clear'), all = $('#own-all'), auto = $('#own-auto'), mixer = $('#own-mix'), hint = $('.stage .hint'), modes = document.querySelectorAll('#own [data-mode]'), views = document.querySelectorAll('#own [data-view]'), hand = $('#own .hand'), ring = $('.ring'), calm = matchMedia('(prefers-reduced-motion: reduce)'), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
let s = blank(), b = null, canvas = null, on = false, frame = 0, then = 0, yaw = 0, up = 0, spin = 0, held = null, pick = null, goal = null, placed = '', mixed = false, mode = 'look', edge = .8, title = 40, show1 = null, soon = 0, ease = 1, slow = 16, asker = null, back = null;
const tone = Object.fromEntries(Object.entries(FLOWERS).map(([k, f]) => [k, f.tones[0]]));

const round = a => a - 2 * Math.PI * Math.round(a / 2 / Math.PI), hands = new Map(); // every finger on the bouquet, or the mouse
const draw = now => {
  frame = 0; if (!on || !b?.mine) return; const dt = Math.min(.05, (now - then) / 1000 || .016), gap = now - then; then = now; let more = b.grow(now, dt); if (goal) { const k = calm.matches ? 1 : 1 - Math.exp(-dt * 5), d = goal[0] === null ? 0 : round(goal[0] - yaw), t = goal[1] === null ? 0 : goal[1] - up; yaw += d * k; up += t * k; if (Math.abs(d) + Math.abs(t) < .004) { yaw += d * (1 - k); up += t * (1 - k); goal = null; } more = true; } if (show1) more = act(now); b.moved = performance.now();
  if (!held && Math.abs(spin) > .01) { yaw += spin * dt; spin *= Math.exp(-dt * 3); more = true; } if (more && gap < 120) { slow += (gap - slow) * .06; if (slow > 40 && ease > .6) { ease *= .84; slow = 16; } }
  const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.2e6 / (w * h))) * (more || held ? ease : 1); b.shot(yaw, up, Math.round(w * k), Math.round(h * k), [(title + 6) / h, .05, .05]); table(h); mark(w, h); told(); if (more || held) ask(); // at rest it is drawn once in full
};
// The counter comes up with the view: its far edge is where the eye would see it (edge() in bouquet.js)
const table = h => { const on = Math.abs(up) > .002, H = stage.clientHeight; if (on) stage.style.setProperty('--slab', Math.max(0, 1 - (1 - b.edge(1 - 2 * edge)) / 2 * h / H).toFixed(4)); if (on !== stage.classList.contains('tilt')) stage.classList.toggle('tilt', on); };
const told = () => { const [y, u] = [goal?.[0] ?? yaw, goal?.[1] ?? up]; for (const q of views) { const [a, t] = VIEWS[q.dataset.view], on = `${!show1 && Math.abs(u - t) < .04 && (a === null || Math.abs(Math.abs(round(y)) - a) < .06)}`; if (q.getAttribute('aria-pressed') !== on) q.setAttribute('aria-pressed', on); } };
const turn = (dx, dy) => { yaw += dx * .0095; up = clamp(up + dy * .0068, ...TILT); };
const setMode = m => { mode = m; stage.classList.remove('over'); for (const q of modes) q.setAttribute('aria-pressed', q.dataset.mode === m); hint.textContent = m === 'look' ? 'Проведите: кругом и сверху' : 'Потяните цветок на новое место'; };
// The short show, once in a visit, as soon as two flowers stand: the bouquet tilts to its top and back, then one flower goes a little aside and home, a hand beside it. Any touch ends it
const seen = 'lavanda-look', later = () => { clearTimeout(soon); let had = calm.matches || s.stems.length < 2 || !b?.mine; try { had ||= !!sessionStorage.getItem(seen); } catch {} if (!had) soon = setTimeout(() => { if (!on || !b?.mine || held || goal || document.hidden || s.stems.length < 2) return; try { sessionStorage.setItem(seen, 1); } catch {} show1 = { t: performance.now(), yaw, up }; ask(); }, 1400); };
const point = (x, y, m) => { hand.style.translate = `${x}px ${y}px`; hand.classList.add('on'); for (const q of modes) q.classList.toggle('tell', q.dataset.mode === m); };
const act = now => {
  const t = (now - show1.t) / 1000, w = canvas.clientWidth, h = canvas.clientHeight, wave = x => Math.sin(Math.PI * clamp(x, 0, 1)) ** 2;
  if (t < 1.65) { const k = wave(t / 1.65); up = show1.up + (1.02 - show1.up) * k; yaw = show1.yaw + .4 * k; point(w * (.5 + .1 * k), h * (.34 + .3 * k), 'look'); return true; }
  if (!show1.id) { yaw = show1.yaw; up = show1.up; const id = show1.id = [[0, .25], [0, .1], [0, .4], [-.1, .2], [.1, .2]].map(p => b.find(...p)).find(Boolean) ?? s.stems[0].id; show1.at = b.where(id); b.take(id); b.aside(); }
  const k = wave((t - 1.75) / 1.05), { x, y } = show1.at; b.lead(show1.id, x + .17 * k, y + .13 * k); const p = b.where(show1.id); point((p.x + 1) / 2 * w, (1 - p.y) / 2 * h, 'move'); if (t > 2.85) end(); return true;
};
const end = () => { clearTimeout(soon); if (!show1) return; const { id, yaw: y, up: u } = show1; show1 = null; hand.classList.remove('on'); for (const q of modes) q.classList.remove('tell'); if (id && b?.mine) { b.take(null, true); show(); } goal = [y, u]; ask(); };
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
  mixer.disabled = !b || n < 2; auto.hidden = !b || !(mixed || s.stems.some(f => f.pin)); stage.classList.toggle('few', !n); if (!show1) later(); history.replaceState(null, '', location.pathname + location.search + write(s));
};
const refit = () => (b?.mine ? b.ready4([], [VESSELS[s.vessel][0]], sheet(s)) : Promise.resolve()).catch(() => {}).then(() => { if (on) show(); }); // a paper is folded when somebody chooses it
const fold = () => { all.hidden = !box.classList.contains('all') && line.scrollHeight <= line.clientHeight + 1; };
const choose = id => { pick = id; const f = s.stems.find(f => f.id === id); say(f ? `${FLOWERS[f.kind].title}: ${mode === 'move' ? 'двигайте стрелками или перетащите' : 'переставить можно стрелками или кнопкой «Двигать цветы»'}.` : ''); ask(); };
const face = id => { const f = s.stems.find(f => f.id === id); if (f?.n) { goal = [-Math.atan2(f.n.x, f.n.z), null]; spin = 0; } };
const next = list => list[(list.findIndex(f => f.id === pick) + 1) % list.length]?.id ?? null;
const drop1 = id => { b.mine.L.get(id).pin = true; b.take(null); show({ calm: true }); };
let hush; const say = t => { note.textContent = t || (s.stems.length && s.stems.length - inGroup(s, 'decor') < LEAST ? `Букет начинается с ${LEAST} стеблей.` : ''); clearTimeout(hush); if (t) hush = setTimeout(() => say(''), 6000); };

const turnTo = tab => { box.dataset.tab = tab; for (const o of box.querySelectorAll('button[data-tab]')) o.setAttribute('aria-pressed', o.dataset.tab === tab); }, firstOf = () => [...box.querySelectorAll('.more1')].find(q => q.checkVisibility()) ?? $('.stage');
box.addEventListener('click', e => {
  const q = e.target.closest('button'); if (!q) return; const li = q.closest('.flowers li'), k = li?.dataset.kind;
  if (q.classList.contains('more1')) { const no = refuses(s, k); if (!no) add(s, k, tone[k]); say(no); if (!no) show(); }
  else if (q.classList.contains('less')) { drop(s, k, tone[k]); say(''); show(); if (q.disabled) li.querySelector('.more1').focus({ preventScroll: true }); }
  else if (q.classList.contains('which')) { if (!count(s, k)) return li.querySelector('.more1').click(); if (b) { choose(next(s.stems.filter(f => f.kind === k))); face(pick); } }
  else if (q.dataset.mode) setMode(q.dataset.mode);
  else if (q.dataset.view) { const [a, t] = VIEWS[q.dataset.view]; goal = [a && round(yaw) < 0 ? -a : a, t]; spin = 0; ask(); }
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
// «Осмотреть»: a drag anywhere turns and tilts, a tap chooses a flower. «Двигать цветы»: a press on a flower takes it up, a drag beside it turns. Two fingers always turn and tilt
const spot = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2]; }, middle = () => { let x = 0, y = 0; for (const h of hands.values()) { x += h.x / hands.size; y += h.y / hands.size; } return { x, y, t: performance.now() }; };
stage.addEventListener('pointerdown', e => {
  if (e.button || hands.size > 1 || !hands.size && held || e.target.closest('button')) return; hands.set(e.pointerId, { x: e.clientX, y: e.clientY }); spin = 0; stage.classList.add('held');
  if (hands.size > 1) { if (held?.id && b?.mine) { b.take(null, true); show(); } goal = null; held = { ...middle(), go: true }; return ask(); } // a second finger: the flower goes back, both turn
  const [x, y] = spot(e), hit = b?.mine ? b.find(x, y) : null; held = { ...middle(), hit }; if (hit && mode === 'move') { const w = b.where(hit); Object.assign(held, { id: hit, dx: w.x - x, dy: w.y - y }); pick = goal = null; b.take(hit); b.aside(); } ask();
});
addEventListener('pointermove', e => {
  if (!on) return; const h = hands.get(e.pointerId); if (!h) { if (e.pointerType === 'mouse' && b?.mine) stage.classList.toggle('over', mode === 'move' && stage.contains(e.target) && !e.target.closest('button') && !!b.find(...spot(e))); return; }
  h.x = e.clientX; h.y = e.clientY; if (!held) return; const p = middle(), dx = p.x - held.x, dy = p.y - held.y; if (!held.go) { if (Math.hypot(dx, dy) < 5) return; held.go = true; goal = null; if (!held.id) return Object.assign(held, p); }
  if (held.id) { const [x, y] = spot(e); b.lead(held.id, x + held.dx, y + held.dy); return ask(); }
  turn(dx, dy); spin = clamp(dx * .0095 / Math.max(4, p.t - held.t) * 1000, -6, 6); Object.assign(held, p); ask();
});
const loose = e => { if (!hands.delete(e.pointerId) || !held) return; if (hands.size) { held = { ...middle(), go: true }; return; } const { id, go, hit, t } = held; held = null; stage.classList.remove('held'); if (id && b?.mine) { if (go) drop1(id); else { b.take(null, true); show(); choose(id); } } else if (go) { if (performance.now() - t > 90) spin = 0; } else if (hit || pick) choose(hit); ask(); }; addEventListener('pointerup', loose); addEventListener('pointercancel', loose);
addEventListener('pointerdown', end, true); addEventListener('keydown', end, true);
addEventListener('keydown', e => {
  if (!on) return; // on the page, not the box: opened from a link the box has no focus yet
  if (e.key === 'Escape') return pick ? choose(null) : close(true); if (e.target === stage && (e.key === 'Enter' || e.key === ' ') && b && s.stems.length) { e.preventDefault(); choose(next(s.stems)); return face(pick); }
  if (pick && b && /^Arrow/.test(e.key) && (e.target === stage || e.target.closest?.('.which'))) { e.preventDefault(); const d = { ArrowLeft: [-.16, 0], ArrowRight: [.16, 0], ArrowUp: [0, .13], ArrowDown: [0, -.13] }[e.key]; b.take(pick); b.push(pick, ...d); drop1(pick); return face(pick); }
  if (e.target === stage && /^Arrow/.test(e.key)) { e.preventDefault(); const d = { ArrowLeft: [-.25, 0], ArrowRight: [.25, 0], ArrowUp: [0, .14], ArrowDown: [0, -.14] }[e.key]; goal = [(goal?.[0] ?? yaw) + d[0], clamp((goal?.[1] ?? up) + d[1], ...TILT)]; ask(); }
  if (e.key === 'Tab') { const all = [...box.querySelectorAll('a, button:not(:disabled), [tabindex="0"]')].filter(q => q.checkVisibility({ visibilityProperty: true })), last = e.shiftKey ? all[0] : all.at(-1); if (document.activeElement === last || !box.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? all.at(-1) : all[0]).focus(); } }
});
const sized = () => { const c = getComputedStyle(stage), h = stage.querySelector('h2'); edge = parseFloat(c.getPropertyValue('--edge')); title = (h.offsetTop + h.offsetHeight) * c.getPropertyValue('--head'); }; new ResizeObserver(() => { if (on) { sized(); fold(); ask(); } }).observe(stage);

const KINDS = Object.entries(FLOWERS).map(([k, f]) => [f.as ?? k, f.cut ?? 0]), POTS = Object.values(VESSELS).map(v => v[0]);
// Behind the page, before anybody has opened it: the pictures, the shapes, and one bouquet with every flower drawn once in every vessel
export const warm = async (b, quiet) => { new Image().src = 'img/own.webp'; new Image().src = 'img/own-basket.webp'; await b.ready4(KINDS, POTS); const t = blank(); for (const k in FLOWERS) add(t, k, FLOWERS[k].tones[0]); await b.rehearse(t.stems.map(stem), POTS, quiet); };
// get(): the one Bouquet of the page as soon as it is there, or null where there is no WebGL. leave(): the page takes its canvas back
export async function open({ get, live, leave, hash = '' }) {
  if (on) return; on = true; canvas = live; back = leave; asker = document.activeElement; box.classList.add('pics'); turnTo('flowers');
  s = read(hash) ?? (s.stems.length ? s : blank()); pick = goal = held = null; hands.clear(); setMode(mode); placed = s.stems.length && s.stems.every(f => f.n) ? `${s.vessel}|${s.stems.map(f => f.id)}` : ''; for (const f of s.stems) tone[f.kind] = f.tone; document.documentElement.classList.add('building'); box.inert = false; show(); say(''); firstOf().focus({ preventScroll: true, focusVisible: false }); stage.classList.toggle('bare', !s.stems.length && write(s) === write(blank())); stage.classList.add('wait');
  try { b = await get(); if (!b) throw new Error('no 3D here'); b.hurry = true; await b.ready4(s.stems.map(stem).map(f => [f.kind, f.variant]), [VESSELS[s.vessel][0]], sheet(s)); if (!on) return; if (b.mine?.trial) b.mine = null; canvas.removeAttribute('style'); stage.prepend(canvas); then = performance.now(); b.shape = canvas.clientWidth / canvas.clientHeight; show(); b.hurry = false; const it = b; it.ready4(KINDS, POTS).catch(() => {}); } catch (e) { console.warn(e); stage.classList.add('none'); } stage.classList.remove('wait');
}
export function close(keys) { if (!on) return; end(); clearTimeout(soon); on = false; b = held = null; hands.clear(); stage.classList.remove('held', 'tilt'); ring.classList.remove('on'); cancelAnimationFrame(frame); frame = 0; document.documentElement.classList.remove('building'); box.inert = true; history.replaceState(null, '', location.pathname); back(); (asker?.isConnected && asker !== document.body && !asker.closest('[inert]') ? asker : $('.mine-btn')).focus({ preventScroll: true, focusVisible: keys === true }); }
