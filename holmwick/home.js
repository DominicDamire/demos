// The first page. One scroll position in, one arrangement of furniture out: up or down, the same place looks the same.
// Only the settling is real time: the moment a piece touches the floor it gives a little, as its weight asks for.
import { ROOM, CLOTH, piece, price, fits, PIECES } from './data.js';
import { CAMS, OURS, cutOf, src, place, lay, corners, at } from './room.js';
import { $, $$, gbp, still, card, picture, add, slip } from './ui.js';
import { doorway } from './draw.js';

/* --- how each piece is carried: how high above its place it arrives, in parts of the room's height, how it leans, and how it settles --- */
const ease = 'cubic-bezier(.3,0,.4,1)';
const HOW = {
  rug: { cap: 'Rug', side: -1 },
  sofa: { cap: 'Sofa', lift: .045, lean: -1.4, side: 1, set: [{ transform: 'none' }, { transform: 'scale(1.004,.972)', offset: .2, easing: ease }, { transform: 'scale(.999,1.008)', offset: .52, easing: ease }, { transform: 'none' }], ms: 560 },
  lamp: { cap: 'Floor lamp', lift: .085, lean: 3.4, side: 1, set: [{ transform: 'rotate(0)' }, { transform: 'rotate(2.1deg)', offset: .16 }, { transform: 'rotate(-1.5deg)', offset: .38 }, { transform: 'rotate(.8deg)', offset: .6 }, { transform: 'rotate(-.3deg)', offset: .8 }, { transform: 'rotate(0)' }], ms: 1050 },
  armchair: { cap: 'Armchair', lift: .06, lean: 2.2, side: 1, set: [{ transform: 'rotate(0)' }, { transform: 'rotate(1.1deg) scale(1.004,.982)', offset: .22, easing: ease }, { transform: 'rotate(-.3deg) scale(1,1.004)', offset: .6, easing: ease }, { transform: 'rotate(0)' }], ms: 520 },
  table: { cap: 'Low table', lift: .075, lean: -1.8, side: -1, set: [{ transform: 'rotate(0)' }, { transform: 'rotate(-.9deg)', offset: .18 }, { transform: 'rotate(.35deg)', offset: .45 }, { transform: 'rotate(0)' }], ms: 380 },
  plant: { cap: 'Fig tree', lift: .07, lean: -2, side: -1, set: [{ transform: 'none' }, { transform: 'skewX(1.9deg)', offset: .15 }, { transform: 'skewX(-1.5deg)', offset: .36 }, { transform: 'skewX(.9deg)', offset: .58 }, { transform: 'skewX(-.35deg)', offset: .79 }, { transform: 'none' }], ms: 1250 },
};
const TALL = OURS.tall;
const START = .05, EVERY = .137, TAKES = .165, DOWN = .60, TOUCH = .82;   // of the whole scroll; of one piece

const clamp = (v) => Math.min(1, Math.max(0, v)), range = (v, a, b) => clamp((v - a) / (b - a)), mix = (a, b, t) => a + (b - a) * t;
const glide = (t) => t * t * t * (t * (6 * t - 15) + 10);
const section = $('.carry'), stage = $('.stage'), room = $('.room'), things = $('.things'), tag = $('.tag');
const tall = matchMedia('(max-aspect-ratio: 1/1)');
const items = ROOM.map((id, i) => { const p = piece(id); return { id, i, p, name: p.cut, cut: cutOf(id), how: HOW[p.cut], cost: price(p), down: false }; });

const make = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
$('.bill').innerHTML = items.map((t) => `<li><span>${t.p.name}</span><span class="num">${gbp(t.cost)}</span></li>`).join('');
const rows = $$('.bill li'), says = $$('.say p'), total = $('.sum b');

function build() {
  things.replaceChildren();
  const t0 = tall.matches;
  for (const t of items) {
    const rug = t.name === 'rug'; t.sun = null;
    if (!rug) things.append(t.cast = make(`<img class="cast" src="img/${t.name}-${t0 ? 'foot' : 'cast'}.webp" alt="">`));
    things.append(t.el = make(`<a class="thing" href="piece.html?id=${t.id}" aria-label="${t.p.name}, ${gbp(t.cost)}" draggable="false"><img src="${rug && t0 ? 'img/rug-flat.webp' : src(t.id)}" alt="" draggable="false"></a>`)); t.pic = t.el.firstChild;
    if (rug) { if (t0) things.append(t.sun = make('<img class="cast" src="img/sun-tall.webp" alt="">')); things.append(t.roll = make('<img class="roll" src="img/rug-roll.webp" alt="">')); }
    if (!t0) things.append(t.cap = make(`<span class="cap">${t.how.cap}</span>`)); else t.cap = null;
    t.el.piece = t;
  }
}

/* --- sizes, once, and whenever the window changes --- */
let S, cam, k, ox, oy, cur = -1, want = 0, frame = 0, last = 0;
const css = (el, o) => Object.assign(el.style, o);
function measure() {
  const s = stage.getBoundingClientRect(), r = room.getBoundingClientRect();
  S = { w: s.width, h: s.height, l: r.left - s.left, rw: r.width, rh: r.height };
  cam = tall.matches ? CAMS.tall : CAMS.wide; k = Math.max(r.width / cam.w, r.height / cam.h); ox = S.l + (r.width - cam.w * k) / 2; oy = (r.height - cam.h * k) * (tall.matches ? .7 : 1);
  // The line-up under the room: everything at one scale, feet on one line
  const base = S.h - 2.6 * parseFloat(getComputedStyle(document.documentElement).fontSize), space = base - S.rh - 14, wide = items.map((t) => (t.name === 'rug' ? 400 : t.cut.box[2]));
  const sum = wide.reduce((a, b) => a + b, 0), q = Math.min(space / 363, (S.rw * .95) / (sum + 5 * 62)), gap = Math.min(150 * q, (S.rw * .95 - sum * q) / 5); let x = S.l + (S.rw - sum * q - gap * 5) / 2;
  items.forEach((t, i) => {
    const [, , w, h] = t.cut.box, rug = t.name === 'rug';
    const f = tall.matches && !rug ? place(cam, t.cut, ...TALL[t.name]) : { x: t.cut.box[0], y: t.cut.box[1], w, h };
    t.f = { x: ox + f.x * k, y: oy + f.y * k, w: f.w * k, h: f.h * k };
    t.from = tall.matches ? { x: t.how.side > 0 ? S.w + t.f.w * .75 : -t.f.w * .75, y: null, s: 1.04 } : { x: x + wide[i] * q / 2, y: base, s: wide[i] * q / t.f.w };
    if (t.cap) css(t.cap, { transform: `translate(${(t.from.x).toFixed(1)}px,${base + 5}px) translateX(-50%)` });
    x += wide[i] * q + gap;
    if (rug) {
      if (tall.matches) {
        const [X, Z] = TALL.rug, c = corners(cam, X, Z, k).map(([a, b]) => [ox + a, oy + b]); t.quad = c;
        css(t.el, { width: '1160px', height: '800px', transformOrigin: '0 0', transform: lay(1160, 800, c) }); css(t.sun, { width: `${cam.w * k}px`, height: `${cam.h * k}px`, transform: `translate(${ox}px,${oy}px)` });
        t.row = (u) => { const p = at(cam, X, Z - (1 - u) * 1.64 * cam.grow), m = p.s * k * cam.grow; return { x: ox + p.x * k, y: oy + p.y * k, w: 2.32 * m, m }; };
      } else { css(t.el, { width: `${t.f.w}px`, height: `${t.f.h}px`, transform: `translate(${t.f.x}px,${t.f.y}px)` }); t.row = (u) => { const p = at(cam, .022, 2.76 - (1 - u) * 1.64), m = p.s * k; return { x: ox + p.x * k, y: oy + p.y * k, w: 2.34 * m, m }; }; }
      css(t.roll, { width: '1160px', height: '96px', transformOrigin: '0 0' });
    } else {
      css(t.el, { width: `${t.f.w}px`, height: `${t.f.h}px` });
      const b = t.cut.box, c = tall.matches ? t.cut.foot : t.cut.cast, z = t.f.w / b[2]; t.c = { x: t.f.x + (c[0] - b[0]) * z, y: t.f.y + (c[1] - b[1]) * z }; css(t.cast, { width: `${c[2] * z}px`, height: `${c[3] * z}px` });
    }
  });
  want = cur = still.matches ? 1 : where(); draw(cur, true);
}

/* --- one picture --- */
const px = (n) => n.toFixed(1) + 'px';
function drawRug(t, v) {
  const { f, from } = t, u = glide(range(v, 0, .42)), open = range(v, .46, 1), o = open * (2 - open), r = t.row(o), top = t.row(0), end = t.row(1), thick = .25 * Math.sqrt(1 - .955 * o), side = from.y === null;
  const w0 = side ? r.w : from.s * f.w, y0 = from.y ?? top.y - S.rh * .06, w = mix(w0, r.w, u), h = mix(side ? thick * top.m : w0 * .083, thick * r.m, u), x = mix(from.x, r.x, u), y = mix(y0, r.y, u) - Math.sin(u * Math.PI) * S.rh * .03;
  css(t.roll, { transform: `translate(${px(x - w / 2)},${px(y - h * (u < 1 ? 1 : .82))}) scale(${(w / 1160).toFixed(4)},${(h / 96).toFixed(4)})`, opacity: range(open, 1, .97).toFixed(2), visibility: open === 1 || (v === 0 && side) ? 'hidden' : '' });
  const shown = side ? o : (r.y - top.y) / (end.y - top.y);
  t.pic.style.clipPath = open === 1 ? 'none' : `inset(-2% -2% ${(100 - shown * 100).toFixed(2)}% -2%)`; t.el.style.visibility = open > 0 ? '' : 'hidden';
  if (t.sun) {                                                            // the window's light falls on as much rug as there is
    const [bl, br, fl, fr] = t.quad, down = (a, b) => `${px(a[0] + (b[0] - a[0]) * (r.y - a[1]) / (b[1] - a[1]) - ox)} ${px(r.y - oy)}`, pt = (a) => `${px(a[0] - ox)} ${px(a[1] - oy)}`;
    t.sun.style.clipPath = `polygon(${pt(bl)},${pt(br)},${down(br, fr)},${down(bl, fl)})`; t.sun.style.visibility = open > 0 ? '' : 'hidden';
  }
}
function drawPiece(t, v) {
  const { f, from } = t, u = range(v, 0, DOWN), ux = glide(u), uy = glide(clamp(u * 1.18)), fall = range(v, DOWN, TOUCH) ** 1.7, lift = S.rh * t.how.lift, fx = f.x + f.w / 2, fy = f.y + f.h;
  const x = mix(from.x, fx, ux), y = mix(from.y ?? fy - lift, fy - lift, uy) + lift * fall, s = mix(mix(from.s, 1.025, ux), 1, fall), r = t.how.lean * Math.sin(Math.PI * clamp(ux * .92 + fall * .08));
  css(t.el, { transform: `translate(${(x - f.w / 2).toFixed(2)}px,${(y - f.h).toFixed(2)}px) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(4)})`, visibility: v === 0 && from.y === null ? 'hidden' : '', zIndex: v > 0 && v < TOUCH ? 9 : '' });
  const dark = range(ux, .8, 1) * .3 + fall * .7; css(t.cast, { opacity: dark.toFixed(3), transform: `translate(${px(t.c.x + (1 - fall) * lift * .7)},${px(t.c.y)})`, visibility: dark ? '' : 'hidden' });
}
function draw(p, quiet) {
  let landed = -1, money = 0;
  for (const t of items) {
    const a = START + t.i * EVERY, v = range(p, a, a + TAKES), rug = t.name === 'rug', down = v >= (rug ? .985 : TOUCH);
    (rug ? drawRug : drawPiece)(t, v);
    if (down) { landed = t.i; money += t.cost; }
    if (t.cap) t.cap.style.opacity = v > .04 ? 0 : 1;
    if (down && !t.down && !quiet && !rug && !still.matches) t.pic.animate(t.how.set, { duration: t.how.ms, easing: 'linear' });
    t.down = down;
  }
  const now = p >= .93 ? says.length - 1 : p < START + .02 ? 0 : Math.min(items.length, 1 + Math.floor((p - START - .02) / EVERY));
  says.forEach((e, i) => e.classList.toggle('on', i === now)); stage.classList.toggle('gone', p > START + .015);
  rows.forEach((e, i) => { e.classList.toggle('in', i <= landed); e.classList.toggle('last', i === landed); }); total.textContent = gbp(money);
  $('.ready').classList.toggle('on', p > .925);
}
const where = () => clamp(-section.getBoundingClientRect().top / Math.max(1, section.offsetHeight - stage.offsetHeight));
function tick(now) {
  frame = 0; const dt = Math.min(64, now - last || 16); last = now;
  cur += (want - cur) * (1 - Math.exp(-dt / 90)); if (Math.abs(want - cur) < .00005) cur = want;
  draw(cur); if (shown) point(shown); if (cur !== want) frame = requestAnimationFrame(tick);
}

/* --- point at a thing, or tap it: name and price. A second tap opens it --- */
let shown = null;
function point(t) {
  const r = t.el.getBoundingClientRect(), s = stage.getBoundingClientRect(), w = tag.offsetWidth, h = tag.offsetHeight;
  const y = t.name === 'rug' ? r.top - s.top + r.height * .62 - h / 2 : Math.max(70, r.top - s.top - h + (t.name === 'plant' || t.name === 'lamp' ? -8 : 12));
  tag.style.transform = `translate(${Math.round(Math.min(S.w - w - 10, Math.max(10, r.left - s.left + r.width / 2 - w / 2)))}px,${Math.round(y)}px)`;
}
function show(t) { shown = t; if (t) { tag.innerHTML = `<b>${t.p.name}</b><span>${gbp(t.cost)}</span>`; point(t); } tag.classList.toggle('up', !!t); }
let touch = false;
const thing = (e) => e.target.closest('.thing')?.piece ?? null;
things.addEventListener('pointerdown', (e) => { touch = e.pointerType !== 'mouse'; });
things.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') show(thing(e)); });
things.addEventListener('pointerout', (e) => { if (e.pointerType === 'mouse' && !e.relatedTarget?.closest?.('.thing')) show(null); });
things.addEventListener('focusin', (e) => { if (!touch) show(thing(e)); }); things.addEventListener('focusout', () => show(null));
things.addEventListener('click', (e) => { const t = thing(e); if (t && touch && shown !== t) { e.preventDefault(); show(t); } });
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.thing')) show(null); }); document.addEventListener('keydown', (e) => { if (e.key === 'Escape') show(null); });

addEventListener('scroll', () => { if (still.matches) return; want = where(); if (want !== cur && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }, { passive: true });
tall.addEventListener('change', () => { build(); measure(); }); still.addEventListener('change', measure);
build(); new ResizeObserver(measure).observe(stage);
$('#take').addEventListener('click', () => { add(ROOM.map((id) => ({ id }))); slip('The whole room is in your basket.'); });

/* --- the bar gets a ground of its own as soon as the room starts to move off --- */
new IntersectionObserver(([e]) => $('.top').classList.toggle('ground', !e.isIntersecting), { rootMargin: '-97% 0px 0px' }).observe(section);

/* --- one sofa, four cloths --- */
const sofa = piece('turville'), PAINTS = { moss: '#c7d6d7', rust: '#c6d0b4', oat: '#e3c3ae', slate: '#e5bd75' };
$('.cloths .swatches').innerHTML = Object.entries(CLOTH).map(([c, [name, hex]]) => `<label class="swatch" style="--c:${hex}"><input type="radio" name="cloth" value="${c}"${c === 'moss' ? ' checked' : ''}><i></i><span>${name}</span></label>`).join('');
function dress(c) { $('.cloths .pic').innerHTML = picture(sofa, { colour: c }); $('.cloths').style.setProperty('--paint', PAINTS[c]); $('#cloth-cost').textContent = gbp(price(sofa, { colour: c })); $('#cloth-go').href = `piece.html?id=turville&colour=${c}`; }
$('.cloths').addEventListener('change', (e) => dress(e.target.value)); dress('moss');
$('.cloths').addEventListener('pointerover', () => ['rust', 'oat', 'slate'].forEach((c) => { new Image().src = `img/sofa-three-${c}.webp`; }), { once: true });

$('.others .set').innerHTML = ['hambleden', 'fingest', 'bledlow', 'hughenden', 'penn'].map((id) => card(piece(id))).join('');

/* --- the door --- */
const BIG = PIECES.filter((p) => ['sofa', 'chair', 'table', 'bed'].includes(p.kind)).sort((a, b) => b.carry[0] - a.carry[0]);
function door() {
  const w = +$('#door').value; $('#door-w').textContent = `${w} cm`;
  $('#door-pic').innerHTML = doorway(sofa, w, fits(sofa, w));
  $('.fits').innerHTML = BIG.map((p) => { const f = fits(p, w); return `<li><a href="piece.html?id=${p.id}&door=${w}">${p.name}</a><span class="${f.how}">${f.how === 'yes' ? `${f.spare} cm to spare` : f.how === 'tight' ? 'Just. Take the door off' : `Too wide by ${-f.spare} cm`}</span></li>`; }).join('');
}
$('#door').addEventListener('input', door); door();
