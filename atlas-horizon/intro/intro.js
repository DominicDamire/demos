// The scroll intro: out of a riad before dawn, over a kasbah, and the sun stops as the O of HORIZON.
// One scroll position in, one set of transforms out: the same place always looks the same, up or down.
// Only transform and opacity are written, from one loop that sleeps when nothing moves.
//
//   import { intro } from './intro/intro.js';   intro(document.querySelector('#intro'), { skip: '#book' });
//   section.addEventListener('intro:end', ...)   once, when the last picture is reached (or the intro was skipped)
//   under(): how many pixels at the top lie under a bar (the name stays clear of them).   on(p): called with every picture drawn, 0 to 1
import LAYERS from './layers.js';

// ---- the numbers to tune ----
// depth: how far away a layer is, in "steps" of the camera. Near things grow and pass, far things hardly move.
// low: how far below its last place a layer starts, in % of the window height, before the camera comes down to the sand
const SETS = {
  wide: { eye: [50, 50], name: { width: .90, top: .135 }, sunFrom: -.075, ridge: .47, top: .36, walker: .076,
    cedar: .62, lantern: { depth: .84, at: [[25.2, 0], [74.8, 0]], width: 8.6, hang: 49 }, arch: 1,
    peaks: { depth: 46, low: -3 }, hills: { depth: 22, low: -1 }, kasbah: { depth: 10, low: 5 }, palms: { depth: 5.6, low: 24 }, dune: { depth: 4.4, low: 62 }, sand: { depth: 3.4, low: 88 },
    walk: [-6, 63], mist: [['peaks', 46, 60, 80, .62], ['hills', -14, 65, 92, .75], ['palms', 0, 54, 94, .5]] },
  tall: { eye: [50, 52], name: { width: .88, top: .115 }, sunFrom: .02, ridge: .44, top: .41, walker: .17,
    cedar: 0, lantern: { depth: .80, at: [[20, 0], [80, 0]], width: 17, hang: 33 }, arch: 1,
    peaks: { depth: 46, low: -2 }, hills: { depth: 22, low: 0 }, kasbah: { depth: 10, low: 4 }, palms: { depth: 5.6, low: 16 }, dune: { depth: 4.4, low: 56, lift: -10.5 }, sand: 0,
    walk: [-70, 72], mist: [['peaks', -30, 49, 150, .6], ['hills', -70, 54, 170, .7], ['palms', -25, 52.5, 150, .55]] },
};
const FAR = 2.1;                                            // how far the camera walks in all; the arch is 1 away
const DOWN = [.40, .93];                                   // it comes down to the sand
const SKY = { rose: [.16, .42], gold: [.38, .62], day: [.66, .92] }, NIGHT = [.12, .43], STARS = [.10, .36];
const SUN = [.36, .665], LETTERS = [.50, .68];             // the sun climbs and stops; the name lights up from the O outwards
const CARAVAN = [.60, 1], FOOT = [.80, .97], END = .985;
const FOCUS = [1.45, 2.5], PASS = [3.3, 5.4];              // the arch, in times its own size: it goes out of focus and dark here, and is gone here
const FRAMES = 16, STRIDE = .40;                            // pictures in one camel step, length of that step in camel lengths

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (v, [a, b]) => clamp((v - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;
// Speeds up, holds, slows down, never jumps: the distance walked at scroll p
const walked = (p) => {
  const up = .22, t = clamp(p), hold = .44, end = 1;
  const a = Math.min(t, up), b = clamp(t - up, 0, hold - up), c = clamp(t - hold, 0, end - hold);
  return (a * a / (2 * up) + b + c - c * c / (2 * (end - hold))) / (up / 2 + (hold - up) + (end - hold) / 2) * FAR;
};
const CAMELS = [[0, .00], [1, .37], [2, .71], [3, .18]];      // which camel, where in its step

const star = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const stars = (n) => Array.from({ length: n }, () => { const a = .35 + star() * .65, g = star() < .12 ? .6 : 0; return `${(star() * 100).toFixed(2)}cqw ${(star() ** 1.25 * 62).toFixed(2)}cqh 0 ${g}px rgba(${star() < .3 ? '255,228,196' : '226,234,255'},${a.toFixed(2)})`; }).join(',');
const bird = (x, y, w) => `<svg class="bird" style="left:${x}cqw;top:${y}cqh;width:max(${w}px,${w * .065}cqw);aspect-ratio:30/18" viewBox="0 0 30 18"><path d="M1 5c5-3 10-2 14 5 4-7 9-8 14-5"/></svg>`;

const NONE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';       // a phone does not load what only the wide picture shows, nor the other way round
const html = (base, skip) => {
  const pic = (n) => `<picture><source media="(orientation:portrait)" data-srcset="${base}img/tall/${n}.webp"><img data-src="${base}img/wide/${n}.webp" alt="" decoding="async"></picture>`;       // data-src: not asked for before its turn, see come()
  const layer = (n, cls = '') => `<div class="l ${cls}" data-l="${n}">${pic(n)}</div>`;
  const whole = (n) => `<div class="l tall-only" data-l="${n}t"><picture><source media="(orientation:landscape)" srcset="${NONE}"><img data-src="${base}img/tall/${n}.webp" alt=""></picture></div>`;
  const halves = (n, only = '') => `<div class="l half ${only}" data-l="${n}">${['', 'turned'].map((c) => `<picture class="${c}"><source media="(orientation:portrait)" srcset="${NONE}"><img data-src="${base}img/wide/${n}.webp" alt=""></picture>`).join('')}</div>`;
  const lamp = (n) => `<div class="l lantern ${n ? 'r' : ''}" data-l="lantern${n}"><div class="sway"><i class="flame"></i>${pic('lantern')}<i class="flame ember-core"></i></div></div>`;
  return `<div class="intro-pin">
  <div class="sky fill"><i class="night"></i><i class="rose" data-l="rose"></i><i class="gold" data-l="gold"></i><i class="day" data-l="day"></i></div>
  <div class="stars fill" data-l="stars"><b style="--s:${stars(90)}"></b><b style="--s:${stars(70)}"></b><b style="--s:${stars(60)}"></b></div>
  <div class="glow ember" data-l="ember"></div><div class="glow halo" data-l="halo"></div><div class="sun" data-l="sun"></div>
  <div class="birds fill" data-l="birds">${bird(0, 35, 24)}${bird(-3, 37.4, 19)}${bird(2.4, 39, 16)}</div>
  <div class="name fill"></div>
  <div class="scene">${layer('peaks')}<div class="l drift" data-l="mist0">${pic('mist')}</div>${layer('hills')}<div class="l drift b" data-l="mist1">${pic('mist')}</div>${layer('kasbah')}<div class="l drift" data-l="mist2">${pic('mist')}</div>${layer('palms')}</div>
  <div class="tint fill night-tint" data-l="night"></div><div class="tint fill rose-tint" data-l="dawn"></div>
  <div class="glow bloom" data-l="bloom"></div>
  <div class="scene windows"><div class="l" data-l="windows"></div></div>
  <div class="scene">${layer('dune')}<div class="l caravan" data-l="caravan"><svg class="rope" aria-hidden="true"><path/></svg>${CAMELS.map(() => '<i class="walker camel"></i>').join('')}<i class="walker man"></i></div><div class="l wide-only" data-l="sand"><picture><source media="(orientation:portrait)" srcset="${NONE}"><img data-src="${base}img/wide/sand.webp" alt="" decoding="async"></picture></div></div>
  <div class="sands" data-l="foot"></div>
  <div class="first fill"></div>
  <div class="scene riad">${whole('near')}${halves('near', 'wide-only')}${whole('arch')}${halves('arch', 'wide-only')}${lamp(0)}${lamp(1)}${halves('cedar', 'wide-only')}</div>
  <p class="hint" data-l="hint">Scroll to step outside<svg viewBox="0 0 16 10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 2l6 6 6-6"/></svg></p>
  <a class="skip-intro" data-l="skip" href="${skip}">Skip to booking</a></div>`;
};

export function intro(section, { skip = '#book', base = new URL('.', import.meta.url).href, under = () => 0, on = () => {} } = {}) {
  // The heading stays a real heading; its letters become spans for the light, the first O is the sun's place
  const h1 = section.querySelector('h1') || Object.assign(document.createElement('h1'), { textContent: 'Atlas Horizon' });
  const words = h1.textContent.trim().split(/\s+/); h1.setAttribute('aria-label', h1.textContent.trim());
  h1.innerHTML = words.map((w, i) => `<span class="w" aria-hidden="true">${[...w.toUpperCase()].map((c, j) => `<span class="c${i && c === 'O' && j === 1 ? ' o' : ''}">${c}</span>`).join('')}</span>`).join('');
  section.classList.add('intro'); section.innerHTML = html(base, skip); section.querySelector('.name').append(h1);

  const pin = section.firstElementChild, el = {}; pin.querySelectorAll('[data-l]').forEach((n) => (el[n.dataset.l] = n));
  const letters = [...h1.querySelectorAll('.c')], O = h1.querySelector('.o'), camels = [...pin.querySelectorAll('.camel')], man = pin.querySelector('.man'), rope = pin.querySelector('.rope path');
  const still = matchMedia('(prefers-reduced-motion: reduce)'), portrait = matchMedia('(orientation: portrait)');
  let vw = 1, vh = 1, sw = 1, sh = 1, off = 0, k, set, box, o = { x: 0, y: 0, d: 1 }, spread = [], at = 0, cur = -1, last = 0, frame = 0, ended = false;

  const put = (name, x, y, size = 1, opacity = 1) => {
    const s = el[name].style, gone = opacity < .004 || size <= 0;
    s.visibility = gone ? 'hidden' : '';
    if (gone) return;
    s.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${size.toFixed(5)})`; s.opacity = opacity.toFixed(3);
  };
  const fade = (name, opacity) => { const s = el[name].style; s.visibility = opacity < .004 ? 'hidden' : ''; s.opacity = opacity.toFixed(3); };
  // A layer at `depth` when the camera has gone z: 1 at its own place, bigger as we come near
  const near = (depth, z) => depth / (depth - z);

  const crestAt = (x) => { const c = box.crest, t = clamp((x - c[0][0]) / (c[c.length - 1][0] - c[0][0]) * (c.length - 1), 0, c.length - 1.001), i = Math.floor(t); return [mix(c[i][1], c[i + 1][1], t - i), Math.atan2((c[i + 1][1] - c[i][1]) * sh, (c[i + 1][0] - c[i][0]) * sw)]; };

  const draw = (p) => {
    const z = walked(p), down = 1 - smooth(range(p, DOWN));
    // --- the world outside, drawn for the end of the way
    const world = (name, l, opacity = 1) => put(name, 0, mix(l.lift ?? 0, l.low, down) * vh / 100, near(l.depth, z) / near(l.depth, FAR), opacity);
    for (const n of ['peaks', 'hills', 'kasbah', 'palms', 'dune']) world(n, k[n]);
    if (k.sand) world('sand', k.sand);
    k.mist.forEach(([n, , , , a], i) => put(`mist${i}`, 0, k[n].low * down * vh / 100, near(k[n].depth, z) / near(k[n].depth, FAR), a * (i < 2 ? 1 - .5 * range(p, [.62, .95]) : 1)));
    world('windows', k.kasbah, 1 - range(p, [.36, .58])); world('caravan', k.dune);

    // --- the room we walk out of
    const room = (name, depth, opacity = 1) => { const left = depth - z; put(name, 0, 0, left > .115 ? depth / left : 0, opacity * smooth(clamp((left - .115) / .05))); };
    const t = portrait.matches ? 't' : '', big = z < k.arch ? k.arch / (k.arch - z) : 99, soft = (a, b) => smooth(range(big, [a, b]));
    put(`near${t}`, 0, 0, big > PASS[1] ? 0 : big, soft(FOCUS[0] - .2, FOCUS[1] - .6) * (1 - soft(...PASS))); put(`arch${t}`, 0, 0, big > FOCUS[1] ? 0 : big, 1 - soft(...FOCUS)); if (k.cedar) room('cedar', k.cedar);
    room('lantern0', k.lantern.depth); room('lantern1', k.lantern.depth);

    // --- light
    for (const n of ['rose', 'gold', 'day']) fade(n, smooth(range(p, SKY[n])));
    fade('night', 1 - smooth(range(p, NIGHT))); fade('dawn', smooth(range(p, [.14, .36])) * (1 - smooth(range(p, [.48, .70]))) * .72); fade('stars', 1 - range(p, STARS));
    const up = range(p, SUN), climb = 1 - (1 - up) ** 2.1, x = o.x + k.sunFrom * vw * (1 - climb) ** 1.25, ridge = off + k.ridge * sh, y = mix(ridge + .25 * vh, o.y, climb);
    put('sun', x, y, 1, range(p, [SUN[0] - .04, SUN[0]])); const day = smooth(range(p, [.50, .72])), gy = Math.min(y, ridge);       // before it is up, its light stands over the ridge
    put('ember', x, gy, mix(.55, 1, smooth(range(p, [.1, .5]))), smooth(range(p, [.08, .34])) * (1 - day)); put('halo', x, gy, 1, day * mix(1, .8, range(p, [.7, 1])));
    put('bloom', x, gy, mix(.5, 1, smooth(range(p, [.1, .42]))), smooth(range(p, [.12, .40])) * (1 - smooth(range(p, [.46, .70]))) * .8);
    letters.forEach((c, i) => { const t = smooth(range(p, [LETTERS[0] + spread[i] * .09, LETTERS[0] + .09 + spread[i] * .09])); c.style.opacity = t.toFixed(3); });
    fade('birds', smooth(range(p, [.42, .52])));

    // --- the caravan: every foot stays where it stands, so the step follows from the distance
    const go = range(p, CARAVAN), lead = mix(k.walk[0], k.walk[1], go), size = k.walker * 100, spots = [];
    camels.forEach((c, i) => {
      const cx = lead - (i + .78) * size * 1.16, [cy, slope] = crestAt(cx), [row, phase] = CAMELS[i], w = size * sw / 100, f = Math.floor(((cx / (size * STRIDE) + phase) % 1 + 1) % 1 * FRAMES);
      c.style.transform = `translate3d(${(cx / 100 * sw - w / 2).toFixed(2)}px,${(cy / 100 * sh - w * .683).toFixed(2)}px,0) rotate(${(slope * .8).toFixed(4)}rad)`; c.style.backgroundPosition = `${(f / (FRAMES - 1) * 100).toFixed(3)}% ${(row / 3 * 100).toFixed(3)}%`; spots.push([cx / 100 * sw, cy / 100 * sh, slope]);
    });
    const [my] = crestAt(lead), mw = size * sw / 100 * .50, mf = Math.floor(((lead / (size * .30)) % 1 + 1) % 1 * 4);
    man.style.transform = `translate3d(${(lead / 100 * sw - mw * .60).toFixed(2)}px,${(my / 100 * sh - mw * 1.275).toFixed(2)}px,0)`; man.style.backgroundPosition = `${(mf / 3 * 100).toFixed(2)}% 0`;
    const u = size * sw / 100, a = [spots[0][0] + u * .405, spots[0][1] - u * .50 + Math.sin(spots[0][2]) * u * .33], b = [lead / 100 * sw - mw * .57, my / 100 * sh - mw * .50];
    rope.setAttribute('d', `M${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${((a[0] + b[0]) / 2).toFixed(1)} ${(Math.max(a[1], b[1]) + u * .05).toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`);

    fade('foot', smooth(range(p, FOOT))); fade('hint', 1 - range(p, [.015, .07])); fade('skip', 1 - range(p, [.86, .94]));
    if (p > .06) pin.classList.add('ready');                // on the way already: the blurred stand-in has done its work
    on(p); if (p > END) finish();
  };
  const finish = () => { if (ended) return; ended = true; section.dispatchEvent(new CustomEvent('intro:end', { bubbles: true })); };

  const where = () => clamp((parseFloat(getComputedStyle(pin).top) - section.getBoundingClientRect().top) / Math.max(1, section.offsetHeight - pin.offsetHeight));
  const step = (now) => {
    frame = 0; const dt = Math.min(64, now - last || 16); last = now;
    cur += (at - cur) * (1 - Math.exp(-dt / 85));            // a short follow: takes the steps out of a wheel
    if (Math.abs(at - cur) < .00004) cur = at;
    draw(cur);
    if (cur !== at) frame = requestAnimationFrame(step);
  };
  const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } };
  const onScroll = () => { if (still.matches) return; at = where(); if (at !== cur) wake(); };

  // Asks for pictures and fades each one in. Only what this shape of window shows; a turned phone asks for the others
  const ask = (which) => [...pin.querySelectorAll(which)].filter((i) => i.offsetParent).map((i) => {
    const s = i.previousElementSibling; if (s?.dataset.srcset) { s.srcset = s.dataset.srcset; delete s.dataset.srcset; } if (i.dataset.src) { i.src = i.dataset.src; delete i.dataset.src; } return i;
  });
  const come = (which) => Promise.allSettled(ask(which).map((i) => i.decode().catch(() => {}).then(() => i.classList.add('here'))));
  // Asks for `next` as soon as the first of `which` is in the browser, unpacked or not. Nothing is shown by this
  const after = (which, next) => { const i = ask(which)[0]; if (!i) return; if (i.complete) ask(next); else for (const e of ['load', 'error']) i.addEventListener(e, () => ask(next), { once: true }); };

  const measure = () => {
    if (set && set !== (portrait.matches ? 'tall' : 'wide')) requestAnimationFrame(() => come('img'));
    set = portrait.matches ? 'tall' : 'wide'; k = SETS[set]; box = LAYERS[set]; vw = pin.offsetWidth; vh = pin.offsetHeight;
    const st = pin.querySelector('.scene'); sw = st.offsetWidth; sh = st.offsetHeight; off = st.offsetTop;
    // sunFrom: where the sun starts, sideways from its place, in window widths. ridge, top: the saddle it rises from and the summit, on the stage (0 to 1)
    // The point we walk towards, on the stage, is the one that stands still
    const place = (name, [l, t, w], hgt) => { const s = el[name].style; s.left = l + '%'; s.top = t + '%'; s.width = w + '%'; if (hgt) s.height = hgt + '%'; s.transformOrigin = `${((k.eye[0] - l) / 100 * sw).toFixed(1)}px ${((k.eye[1] - t) / 100 * sh).toFixed(1)}px`; };
    for (const n of ['peaks', 'hills', 'kasbah', 'palms', 'dune']) place(n, box[n]);
    if (k.sand) place('sand', box.sand);
    k.mist.forEach(([, l, t, w], i) => place(`mist${i}`, [l, t, w]));
    place('windows', box.kasbah, box.kasbah[2] / 100 * sw * box.kasbah[4] / box.kasbah[3] / sh * 100); place('caravan', [0, 0, 100], 100);
    if (set === 'wide') for (const n of ['arch', 'near', 'cedar']) place(n, [100 - 2 * (50 - box[n][0]) - box[n][0], box[n][1], 2 * (50 - box[n][0])]); else for (const n of ['arch', 'near']) place(`${n}t`, box[n]);
    k.lantern.at.forEach(([x], i) => { const w = k.lantern.width, h = w / 100 * sw * box.lantern[4] / box.lantern[3] / sh * 100; place(`lantern${i}`, [x - w / 2, k.lantern.hang - h, w]); });
    camels.forEach((c) => { c.style.width = k.walker * sw + 'px'; c.style.height = k.walker * sw * 172 / 240 + 'px'; }); man.style.width = k.walker * sw * .5 + 'px'; man.style.height = k.walker * sw * .5 * 200 / 156 + 'px';
    // The name fills its width; the sun takes the place and the size of the first O
    h1.style.setProperty('--name', '100px'); const top = Math.max(k.name.top * vh, under() + .035 * vh); h1.style.setProperty('--name-top', top + 'px');
    const widest = Math.max(...(set === 'tall' ? [...h1.children].map((w) => w.offsetWidth) : [[...h1.children].reduce((s, w) => s + w.offsetWidth, 26)])), fs = Math.min(100 * vw * k.name.width / widest, (off + k.top * sh - top) / (set === 'tall' ? 2 : 1));      // never into the mountains
    h1.style.setProperty('--name', fs + 'px');
    const P = pin.getBoundingClientRect(), r = O.getBoundingClientRect(), base = r.top - P.top + r.height / 2;
    // Reem Kufi, weight 600: the O is 58 to 800 of 1000 wide and stands from -8 to 740 above the line; the middle of a 1em line box lies 350 above it
    o = { x: r.left - P.left + r.width / 2, y: base - (.366 - .35) * fs, d: .748 * fs }; pin.style.setProperty('--d', o.d + 'px');
    const far = Math.max(...letters.map((c) => Math.abs(c.getBoundingClientRect().left + c.offsetWidth / 2 - P.left - o.x))); spread = letters.map((c) => Math.abs(c.getBoundingClientRect().left + c.offsetWidth / 2 - P.left - o.x) / far);
    at = cur = still.matches ? 1 : where(); draw(cur);
  };
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', measure); still.addEventListener('change', measure);
  measure(); document.fonts.ready.then(measure);
  new IntersectionObserver(([e]) => section.classList.toggle('away', !e.isIntersecting)).observe(section);

  // Every link on the page to the same place lands on the last picture, with the first field ready
  document.querySelectorAll(`a[href="${skip}"]`).forEach((a) => a.addEventListener('click', (e) => {
    const to = document.querySelector(skip); if (!to) return; e.preventDefault(); finish();
    scrollTo({ top: section.offsetTop + section.offsetHeight - pin.offsetHeight, behavior: 'instant' }); (to.matches('a,button,input,select') ? to : to.querySelector('input,select,button,a') || to).focus({ preventScroll: true });
  }));
  // First the blurred stand-in (intro.css). Then the files one group after the other, or on a slow line the arch waits for the camels: the arch, the rest of the room and the valley, then all else.
  // Each picture fades in when it is ready; the stand-in goes when the valley is there
  const valley = '[data-l=peaks] img,[data-l=hills] img,[data-l=kasbah] img', groups = cur > .3 ? [valley] : ['[data-l^=arch] img,[data-l^=near] img', `.riad img,${valley}`];
  // The line is never left empty: the kasbah, the biggest, sets off beside the arch (one file only, or the arch comes later), the others when the arch is in. They still show in their turn
  if (groups[1]) { pin.querySelector('[data-l=kasbah] img').fetchPriority = 'low'; after('[data-l^=near] img', '[data-l=kasbah] img'); after('[data-l^=arch] img', groups[1]); }
  (async () => { for (const g of groups) await come(g); pin.classList.add('ready', 'rest'); come('img'); })();
}
