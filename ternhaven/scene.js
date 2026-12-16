// The flight. One scroll position in, one set of transforms out: the same place always looks the same,
// up or down. Only transform and opacity are written, from one loop that sleeps when nothing moves.

// How far each layer drops, in % of the window height, while we climb to the middle of the cloud.
// Far things move little, near things a lot. The cloud bank hangs above us at first: it comes down past the window
// at its own speed and ends as the sea of cloud, `sea` % lower than in its picture.
const SETS = {
  wide: { sky: 2, mountains: 12, mist: 60, chimneys: 78, title: 96, fade: [.34, .42], cliff: 205, bank: 80, sea: 5,
    balloon: { at: [74.3, 38], lift: -7, end: [-3, -6], size: .55 } },
  tall: { sky: 2, mountains: 9, mist: 52, chimneys: 70, title: 78, fade: [.10, .19], cliff: 170, bank: 92, sea: 4,
    balloon: { at: [69.5, 49], lift: -7, end: [-5, -3], size: .66 } },
};
// The scroll, 0 to 1, in order
const LIFT = [.03, .26], STEADY = .60, TOP = .86;         // we start moving, reach full speed, slow down, stop
const FOG = [.33, .45, .50, .62], HAZE = .42;              // the haze over the balloon thickens, is thickest, thins, is gone; how thick
const SECOND = [.655, .75];                               // the line above the clouds
// Clouds that pass the camera: which one, how high it hangs, how fast it goes by, its size, its shift sideways
const NEAR = [['near-a', .80, 205, 1.75, -10], ['near-b', .95, 240, 1.9, 28], ['near-c', 1.06, 290, 1.7, 14]];

const clamp = (v) => Math.min(1, Math.max(0, v));
const range = (v, a, b) => clamp((v - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

// Height: speed ramps up, holds, ramps down. 1 is the middle of the cloud, at half way.
const climbed = (p) => {
  const [a, b] = LIFT, up = Math.min(Math.max(p - a, 0), b - a), level = Math.min(Math.max(p - b, 0), STEADY - b), q = TOP - STEADY, down = Math.min(Math.max(p - STEADY, 0), q);
  return up * up / (2 * (b - a)) + level + down - down * down / (2 * q);
};
export const height = (p) => climbed(p) / climbed(.5);

export function flight(section) {
  const pin = section.querySelector('.pin'), el = {};
  section.querySelectorAll('[data-l]').forEach((n) => (el[n.dataset.l] = n));
  const still = matchMedia('(prefers-reduced-motion: reduce)'), portrait = matchMedia('(orientation: portrait)');
  let vh = 1, vw = 1, at = 0, cur = -1, last = 0, frame = 0;

  const put = (name, x, y, size = 1, opacity = 1) => {
    const s = el[name].style, gone = opacity < .004 || y > 150 || y < -190;
    s.visibility = gone ? 'hidden' : '';
    if (gone) return;
    s.transform = `translate3d(${(x * vw / 100).toFixed(2)}px,${(y * vh / 100).toFixed(2)}px,0) scale(${size.toFixed(4)})`;
    s.opacity = opacity.toFixed(3);
  };

  const draw = (p) => {
    const k = portrait.matches ? SETS.tall : SETS.wide, h = height(p), b = k.balloon;
    const fog = smooth(range(p, FOG[0], FOG[1])) * (1 - smooth(range(p, FOG[2], FOG[3])));
    put('sky', 0, h * k.sky, 1.045);
    put('mountains', 0, h * k.mountains, 1 + .02 * h);
    put('bank', 0, k.sea - (height(1) - h) * k.bank, 1, smooth(range(p, .18, .36)));
    put('chimneys', 0, h * k.chimneys, 1 + .09 * h);
    put('mist', 0, h * k.mist, 1 + .2 * h);
    put('title', 0, h * k.title, 1, 1 - range(p, ...k.fade));      // on a phone before the balloon gets there
    put('cliff', 0, h * k.cliff, 1 + .16 * h);
    put('hint', 0, h * k.cliff, 1, 1 - range(p, 0, .05));
    // The balloon leaves first, we catch it up, and above the cloud it has drifted further off
    const go = smooth(range(p, LIFT[0], .30)), off = smooth(range(p, .22, TOP));
    put('balloon', off * b.end[0] + 1.3 * Math.sin(h * 3.4) * go, go * b.lift + off * b.end[1], mix(1, b.size, off));
    put('fog', 0, 0, 1, fog * HAZE);
    put('foot', 0, 0, 1, range(p, .84, .97));
    for (const [name, hangs, speed, size, x] of NEAR) put(name, x, (h - hangs) * speed, size);
    const s = smooth(range(p, SECOND[0], SECOND[1]));
    put('second', 0, (1 - s) * -9 + range(p, .84, 1) * 3, 1, s);
  };

  const where = () => clamp(-section.getBoundingClientRect().top / Math.max(1, section.offsetHeight - pin.offsetHeight));
  const step = (now) => {
    frame = 0;
    const dt = Math.min(64, now - last || 16); last = now;
    cur += (at - cur) * (1 - Math.exp(-dt / 85));            // a short follow: takes the steps out of a wheel, lags by about a tenth of a second
    if (Math.abs(at - cur) < .00004) cur = at;
    draw(cur);
    if (cur !== at) frame = requestAnimationFrame(step);
  };
  const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } };
  const onScroll = () => { if (still.matches) return; at = where(); if (at !== cur) wake(); };
  const measure = () => {
    vh = pin.offsetHeight; vw = pin.offsetWidth;
    const k = portrait.matches ? SETS.tall : SETS.wide; el.balloon.style.transformOrigin = k.balloon.at.map((v) => v + '%').join(' ');
    if (still.matches) Object.values(el).forEach((n) => n.removeAttribute('style'));
    // Measured, not guessed: another serif may be wider, and the line must never run off the window
    for (const n of [el.title, el.second]) { n.style.fontSize = ''; const room = vw - 2 * n.offsetLeft; if (n.offsetWidth > room) n.style.fontSize = `${parseFloat(getComputedStyle(n).fontSize) * room / n.offsetWidth}px`; }
    if (still.matches) return;
    at = cur = where(); draw(cur);
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', measure); still.addEventListener('change', measure);
  measure(); document.fonts.ready.then(measure);

  // Show the picture whole, not layer by layer
  Promise.allSettled([...pin.querySelectorAll('img')].map((i) => i.decode())).then(() => section.classList.add('ready'));
}
