// The room planner. Everything stands in metres on the real floor of the photograph, so it grows as it comes towards you.
import { PIECES, piece, price, choice, colourName } from './data.js';
import { CAMS, OURS, cutOf, src, place, lay, corners, at, back } from './room.js';
import { $, $$, gbp, thumb, add, slip } from './ui.js';

const KEY = 'holmwick-room', MOST = 14, box = $('.floorplan'), small = matchMedia('(max-width: 560px)');
const CAN = PIECES.filter((p) => p.cut), WIDE = { sofa: 2.25, lamp: .43, armchair: .95, table: 1.18, plant: .82, rug: 2.32 }, NEAREST = { sofa: .95, lamp: .5, armchair: 1, table: .85, plant: .6, rug: 1.75 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let cam = small.matches ? CAMS.tall : CAMS.wide, things = [], on = null, k = 1, ox = 0, oy = 0, n = 0;

const ours = () => Object.entries(OURS[cam === CAMS.tall ? 'tall' : 'wide']).map(([cut, [X, Z]]) => ({ id: CAN.find((p) => p.cut === cut).id, X, Z }));
const hold = (t) => {                                                    // inside the walls, on the floor
  const c = piece(t.id).cut, half = WIDE[c] / 2 * cam.grow, [l, r] = cam.x; t.Z = clamp(t.Z, NEAREST[c], cam.z); t.X = r - l > 2 * half ? clamp(t.X, l + half, r - half) : (l + r) / 2; return t;
};
function load() {
  let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* nothing kept */ }
  const good = Array.isArray(raw) ? raw.filter((t) => t && piece(t.id)?.cut && Number.isFinite(t.X) && Number.isFinite(t.Z)).slice(0, MOST) : null;
  things = (good ?? ours()).map((t) => hold({ id: t.id, colour: choice(piece(t.id), t).colour, X: t.X, Z: t.Z, flip: !!t.flip, key: ++n }));
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(things.map(({ id, colour, X, Z, flip }) => ({ id, colour, X: +X.toFixed(3), Z: +Z.toFixed(3), flip })))); } catch { /* private window */ } };
const name = (t) => { const p = piece(t.id), c = colourName(p, t.colour); return p.name + (c ? `, ${c.toLowerCase()}` : ''); };

/* --- draw --- */
function build() {
  $$('.stand, .shade', box).forEach((e) => e.remove());
  $('.ground', box).src = cam === CAMS.tall ? 'img/room-tall.webp' : 'img/room.webp';
  for (const t of things) {
    const p = piece(t.id), rug = p.cut === 'rug';
    t.el = document.createElement('button'); t.el.type = 'button'; t.el.className = `stand${rug ? ' rug' : ''}`; t.el.innerHTML = `<img src="${rug ? src(t.id, t.colour, '-flat') : src(t.id, t.colour)}" alt="" draggable="false">`; t.el.thing = t;
    t.shade = document.createElement('img'); t.shade.className = 'shade'; t.shade.alt = ''; t.shade.src = rug ? `img/sun-${cam === CAMS.tall ? 'tall' : 'wide'}.webp` : `img/${p.cut}-foot.webp`;
    box.append(t.shade, t.el); stand(t);
  }
  pick(on && things.includes(on) ? on : null); list();
}
function stand(t) {
  const p = piece(t.id), cut = cutOf(t.id), s = t.el.style, d = t.shade.style;
  if (p.cut === 'rug') {
    const q = corners(cam, t.X, t.Z, k).map(([x, y]) => [x + ox, y + oy]); Object.assign(s, { width: '1160px', height: '800px', transform: lay(1160, 800, q), zIndex: 1 });
    Object.assign(d, { width: `${cam.w * k}px`, height: `${cam.h * k}px`, transform: `translate(${ox}px,${oy}px)`, zIndex: 2, clipPath: `polygon(${[0, 1, 3, 2].map((i) => `${q[i][0] - ox}px ${q[i][1] - oy}px`).join()})` });
  } else {
    const f = place(cam, cut, t.X, t.Z), z = f.k * k, [bx, by] = cut.box, [fx, fy, fw, fh] = cut.foot, level = 10 + Math.round(t.Z * 100);
    Object.assign(s, { width: `${f.w * k}px`, height: `${f.h * k}px`, transform: `translate(${(ox + f.x * k).toFixed(1)}px,${(oy + f.y * k).toFixed(1)}px)`, zIndex: level });
    Object.assign(d, { width: `${fw * z}px`, height: `${fh * z}px`, transform: `translate(${(ox + f.x * k + (fx - bx) * z).toFixed(1)}px,${(oy + f.y * k + (fy - by) * z).toFixed(1)}px)`, zIndex: level - 1 });
    t.el.classList.toggle('flip', t.flip);
  }
  t.el.setAttribute('aria-label', `${name(t)}. Arrow keys move it, Delete takes it out.`);
}
const metres = (v) => `${v.toFixed(1)} m`;
function where(t) { const c = piece(t.id).cut, half = WIDE[c] / 2 * cam.grow, l = t.X - half - cam.x[0], r = cam.x[1] - t.X - half; return `${l < .06 ? 'Against the window wall' : `${metres(l)} from the window wall`}, ${r < .06 ? 'against the other one' : `${metres(r)} from the other one`}.`; }
function pick(t) {
  on = t; things.forEach((x) => x.el.setAttribute('aria-pressed', x === t));
  const b = $('.tools'); if (!t) { b.innerHTML = `<p class="quiet">${things.length ? 'Drag a piece, or pick one and use the arrow keys. Things at the front are nearer, so they look larger.' : 'An empty room. Put something in it from the list.'}</p>`; return; }
  const p = piece(t.id);
  b.innerHTML = `<div><b>${p.name}</b><span class="num">${gbp(price(p, t))}</span><p class="quiet" id="where">${where(t)}</p></div>${p.colours ? `<div class="swatches" role="radiogroup" aria-label="${p.colours.word}">${Object.keys(p.colours.add).map((c) => `<label class="swatch" style="--c:${p.colours.list[c][1]}" title="${p.colours.list[c][0]}"><input type="radio" name="tone" value="${c}"${c === t.colour ? ' checked' : ''}><i></i><span>${p.colours.list[c][0]}</span></label>`).join('')}</div>` : ''}${['armchair', 'plant'].includes(p.cut) ? '<button class="plain" data-do="flip">Turn it round</button>' : ''}<button class="plain" data-do="out">Take it out</button>`;
}
function list() {
  $('.store ul').innerHTML = CAN.map((p) => { const here = things.filter((t) => t.id === p.id).length; return `<li>${thumb(p, p.colours?.first ?? '')}<span><b>${p.name}</b><br><span class="quiet num">${gbp(price(p))}${here ? `, ${here === 1 ? 'one' : here === 2 ? 'two' : here} in the room` : ''}</span></span><button class="step" data-in="${p.id}" aria-label="Put in: ${p.name}"${here > 2 || things.length >= MOST ? ' disabled' : ''}>+</button></li>`; }).join('');
  $('#sum').textContent = gbp(things.reduce((s, t) => s + price(piece(t.id), t), 0)); $('#send').disabled = !things.length;
}
function size() { const r = box.getBoundingClientRect(); k = Math.max(r.width / cam.w, r.height / cam.h); ox = (r.width - cam.w * k) / 2; oy = r.height - cam.h * k; things.forEach(stand); }
function moved(t) { hold(t); stand(t); if ($('#where')) $('#where').textContent = where(t); }

/* --- move by hand --- */
let grip = null;
box.addEventListener('pointerdown', (e) => {
  const t = e.target.closest('.stand')?.thing; if (!t) { pick(null); return; } if (grip) return;
  const r = box.getBoundingClientRect(), b = at(cam, t.X, t.Z); grip = { t, id: e.pointerId, dx: b.x * k + ox - (e.clientX - r.left), dy: b.y * k + oy - (e.clientY - r.top) };
  t.el.setPointerCapture(e.pointerId); t.el.classList.add('held'); pick(t);
});
box.addEventListener('pointermove', (e) => {
  if (!grip || e.pointerId !== grip.id) return; const r = box.getBoundingClientRect(), { t, dx, dy } = grip, y = (e.clientY - r.top + dy - oy) / k;
  const p = back(cam, (e.clientX - r.left + dx - ox) / k, Math.max(at(cam, 0, .3).y, y)); t.X = p.X; t.Z = p.Z; hold(t);
  t.X = ((e.clientX - r.left + dx - ox) / k - cam.cx) / at(cam, 0, t.Z).s; moved(t);        // keep it under the finger sideways, also at the back wall
});
const drop = (e) => { if (!grip || e.pointerId !== grip.id) return; grip.t.el.classList.remove('held'); grip = null; save(); };
box.addEventListener('pointerup', drop); box.addEventListener('pointercancel', drop);

/* --- and by keyboard --- */
const out = (t) => { const i = things.indexOf(t); things.splice(i, 1); on = null; build(); save(); (things[Math.min(i, things.length - 1)]?.el ?? $('[data-in]')).focus(); };
box.addEventListener('keydown', (e) => {
  const t = e.target.closest('.stand')?.thing, go = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[e.key]; if (!t) return;
  if (go) { e.preventDefault(); if (on !== t) pick(t); t.X += go[0]; t.Z += go[1]; moved(t); save(); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); out(t); }
});
box.addEventListener('click', (e) => { const t = e.target.closest('.stand')?.thing; if (t && on !== t) pick(t); });
$('.tools').addEventListener('change', (e) => { if (!on) return; on.colour = e.target.value; const p = piece(on.id); $('img', on.el).src = p.cut === 'rug' ? src(on.id, on.colour, '-flat') : src(on.id, on.colour); stand(on); $('.tools .num').textContent = gbp(price(p, on)); list(); save(); });
$('.tools').addEventListener('click', (e) => { const d = e.target.closest('[data-do]')?.dataset.do; if (!on || !d) return; if (d === 'out') out(on); else { on.flip = !on.flip; stand(on); save(); } });
$('.store').addEventListener('click', (e) => {
  const id = e.target.closest('[data-in]')?.dataset.in; if (!id) return; const p = piece(id), free = [0, .55, -.6, 1.1, -1.1].find((x) => !things.some((t) => piece(t.id).cut !== 'rug' && Math.abs(t.X - x) < .35 && Math.abs(t.Z - 2.2) < .5)) ?? .2;
  const t = hold({ id, colour: p.colours?.first ?? '', X: p.cut === 'sofa' ? .02 : free, Z: p.cut === 'sofa' ? .98 : 2.2, flip: false, key: ++n }); things.push(t); build(); pick(t); save(); $(`[data-in="${id}"]`).focus();
});
$('#none').addEventListener('click', () => { things = []; on = null; build(); save(); }); $('#ours').addEventListener('click', () => { try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } on = null; load(); build(); });
$('#send').addEventListener('click', () => { add(things.map(({ id, colour }) => ({ id, colour }))); slip('The room is in your basket.'); });

small.addEventListener('change', () => { cam = small.matches ? CAMS.tall : CAMS.wide; load(); build(); size(); });
load(); build(); new ResizeObserver(size).observe(box);
