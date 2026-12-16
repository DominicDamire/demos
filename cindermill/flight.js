// The flight: from a boat on the creek, up and in through the lit window, then across the room to look out.
// One scroll position in, one picture out: the same place always looks the same, up or down.
// It is painted on one canvas, because the camera turns the building towards us while it comes closer.
//
// All places are in the pixels of the pictures (1344 x 756), which line up exactly.
const W = 1344, H = 756;
const HOLE = [[838, 360], [891, 344], [891, 380], [838, 393]], C = { x: 865, y: 369 };     // the lit window and its middle
const EYE = 565, CORNER = 963;                                       // our eye level from the boat; the corner of the building that is nearest to us
const GROW = .00147;                                                 // how much taller a floor gets for each pixel nearer to that corner
const FAR = 2.2;                                                     // the warehouses stand this many times as far away as the building
const ROOM = { wide: { src: 'room', w: W, h: H, glass: [364, 168, 979, 512], lamp: [165, 470], step: 1.8, look: [672, 350] },
  tall: { src: 'room-tall', w: 756, h: 1344, glass: [183, 469, 572, 831], lamp: [150, 760], step: 1.56, look: [500, 360] } };
// The scroll, 0 to 1, in order
const APPROACH = [.03, .47], NEAREST = 11, STEP = [.58, .86], TITLE = [.07, .17], SECOND = [.83, .92];
const BAR = 76;                                                      // the bar on top turns solid once we are in, so the big window hangs below it

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (v, a, b) => clamp((v - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

export function flight(section, onRoom) {
  const pin = section.querySelector('.pin'), cv = pin.querySelector('canvas'), g = cv.getContext('2d', { alpha: false });
  const title = pin.querySelector('.title'), second = pin.querySelector('.second'), hint = pin.querySelector('.hint');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const img = {}, load = async (n) => {                              // unpacked once and kept, so no frame has to wait for it
    if (n in img) return; img[n] = null; const i = new Image(); i.src = `img/flight/${n}.webp`;
    try { await i.decode(); img[n] = await createImageBitmap(i).catch(() => i); wake0(); } catch { /* the still colour of the sky stays */ }
  };
  let vw = 1, vh = 1, k = 1, ox = 0, oy = 0, room = ROOM.wide, kr = 1, at = 0, cur = 0, last = 0, frame = 0;
  const has = (...n) => n.every((x) => img[x]);

  // ---- the building, turned towards us by t (0 as in the picture, 1 square on) ----
  const tall = (x) => 1 + GROW * (Math.min(x, CORNER) - C.x);
  const turn = (x, y, t) => {
    const bx = x < CORNER ? C.x + (x - C.x) * (1 + .18 * t) : C.x + (CORNER - C.x) * (1 + .18 * t) + (x - CORNER) * (1 - .5 * t);
    return [bx, EYE - (EYE - y) * (1 + t * (1 / tall(x) - 1))];
  };
  // Upright strips: each keeps its straight edges, together they turn the wall
  const strips = (i, x0, y0, w, h, t, S, wx, wy, left, right, fine = 2) => {
    const n = t < .002 ? 1 : Math.ceil(w / fine), q = i.width / w, D = cv.width / vw;
    for (let j = 0; j < n; j++) {
      const a = x0 + w * j / n, b = x0 + w * (j + 1) / n, [ax, ay] = turn(a, y0, t), [bx] = turn(b, y0, t), mid = turn((a + b) / 2, y0, t)[1], low = turn((a + b) / 2, y0 + h, t)[1];
      const sx = wx + (ax - C.x) * S, ex = wx + (bx - C.x) * S; if (ex < left || sx > right) continue;
      const lap = j < n - 1 ? .7 : 0;                                // a hair over the next one, so no seam shows
      const top = n === 1 ? ay : mid, c = (a + b) / 2;
      // Inside a strip the floors still slope. Lean it by what is missing, or the ledges turn into stairs
      const lean = n > 1 && c < CORNER ? (EYE - C.y) * t * GROW / tall(c) ** 2 / (1 + .18 * t) : 0; g.setTransform(D, D * lean, 0, D, 0, -D * lean * (sx + ex) / 2);
      g.drawImage(i, (a - x0) * q, 0, (b - a + lap) * q, i.height, sx, wy + (top - C.y) * S, (ex - sx) * (1 + lap / (b - a)), (low - top) * S);
    }
    g.setTransform(D, 0, 0, D, 0, 0);
  };
  const flat = (i, x0, y0, w, h, S, wx, wy) => g.drawImage(i, wx + (x0 - C.x) * S, wy + (y0 - C.y) * S, w * S, h * S);

  // ---- the room with the creek behind its glass. m is where the middle of the glass is, s the size ----
  const inside = (mx, my, s) => {
    const r = room, [a, b, c, d] = r.glass, i = img[r.src], v = img.view, x = mx - (a + c) / 2 * s, y = my - (b + d) / 2 * s;
    const kv = Math.max(Math.max(vw / W, 0) * (r === ROOM.wide ? 1 : 0), (d - b) * kr * r.step * 1.12 / H);          // the far side of the creek does not grow when we walk to the window
    g.save(); g.beginPath(); g.rect(x + (a - 8) * s, y + (b - 8) * s, (c - a + 16) * s, (d - b + 16) * s); g.clip();
    g.drawImage(v, mx - r.look[0] * kv, my - r.look[1] * kv, W * kv, H * kv); g.restore();
    g.drawImage(i, x, y, r.w * s, r.h * s);
  };

  const goal = () => room === ROOM.wide ? (vh + BAR) / 2 : vh * .56;     // where the middle of the glass ends up

  const draw = (p) => {
    const u = range(p, ...APPROACH), S = Math.exp(Math.log(NEAREST) * u ** 1.75), z = 1 / S;
    const far = FAR / (FAR - 1 + z), pan = clamp((far - 1) / .42), t = smooth(range(Math.log(S), .25, 1.35));
    const wx = mix(ox + C.x * k, vw / 2, pan), wy = mix(oy + C.y * k, vh / 2, pan), K = S * k;
    const lead = 1 + 2.6 * smooth(range(S, 2.4, 7.5));              // the window opens ahead of its wall: we are in before the wall gets soft
    g.setTransform(cv.width / vw, 0, 0, cv.width / vw, 0, 0);
    const pts = HOLE.map(([x, y]) => turn(x, y, t)).map(([x, y]) => [wx + (x - C.x) * K * lead, wy + (y - C.y) * K * lead]);
    const sq = smooth(range(S, 1.8, 3.6)); for (const [i, j, n] of [[0, 1, 1], [3, 2, 1], [0, 3, 0], [1, 2, 0]]) { const m = (pts[i][n] + pts[j][n]) / 2; pts[i][n] = mix(pts[i][n], m, sq); pts[j][n] = mix(pts[j][n], m, sq); }      // and once it faces us, it is a true rectangle
    const hl = Math.min(pts[0][0], pts[3][0]), hr = pts[1][0], ht = Math.min(pts[0][1], pts[1][1]), hb = Math.max(pts[2][1], pts[3][1]);
    const covered = hl <= 0 && hr >= vw && Math.max(pts[0][1], pts[1][1]) <= 0 && Math.min(pts[2][1], pts[3][1]) >= vh;

    if (!covered) {
      g.drawImage(img.sky, -.03 * vw, 0, 1.06 * vw, wy + (H - C.y) * k * far);
      flat(img.skyline, 0, 400, W, 356, far * k, wx, wy);
      const rush = smooth(range(S, 2.6, 6)), n = rush ? 5 : 1;       // near the wall speed smears it outwards from the window, as a camera would
      for (let j = 0; j < n; j++) { g.globalAlpha = 1 / (j + 1); strips(img.tower, 724, 52, 514, 528, t, K * (1 + .03 * j * rush), wx, wy, 0, vw, rush ? 4 : 2); }
      g.globalAlpha = 1;
      const deep = wy + (EYE - C.y) * K, below = K * (1 + .6 * (S - 1));
      if (deep < vh + 60) g.drawImage(img.water, wx - C.x * K, deep + (530 - EYE) * K, W * K, (EYE - 530) * K + (H - EYE) * below);
      const dusk = smooth(range(S, 1.9, 5)) * .86;                  // our eyes get used to the light inside, so the wall goes dark
      if (dusk) { g.fillStyle = `rgba(10,16,27,${dusk})`; g.fillRect(0, 0, vw, vh); }
    }

    // The room behind the window. It stands further off than the wall, so at first it grows more slowly
    const r = room, [a, b, c, d] = r.glass, gx = (a + c) / 2, gy = (b + d) / 2;
    const home = [vw / 2 + (gx - r.w / 2) * kr, vh / 2 + (gy - r.h / 2) * kr], there = [vw / 2, goal()];
    if (u < 1) {
      const seenX = Math.max(wx - Math.max(hl, 0), Math.min(hr, vw) - wx), seenY = Math.max(wy - Math.max(ht, 0), Math.min(hb, vh) - wy);
      const s = Math.max(kr / (1 + 4.6 / S), 2 * seenX / r.w, 2 * seenY / r.h), q = smooth(range(s / kr, .4, 1)), hw = seenX / s, hh = seenY / s;   // always large enough to fill the opening
      const lx = clamp(mix(r.lamp[0], r.w / 2, q), hw, r.w - hw), ly = clamp(mix(r.lamp[1], r.h / 2, q), hh, r.h - hh);
      g.save(); g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.clip();
      inside(wx + (gx - lx) * s, wy + (gy - ly) * s, s);
      const warm = 1 - smooth(range(S, 2, 9)); if (warm) { g.globalCompositeOperation = 'soft-light'; g.fillStyle = `rgba(255,196,110,${.85 * warm})`; g.fillRect(hl, ht, hr - hl, hb - ht); g.globalCompositeOperation = 'source-over'; }
      const pane = 1 - smooth(range(S, 1.2, 2.7)); if (pane) { g.globalAlpha = pane; strips(img.lit, 832, 338, 65, 62, t, K, wx, wy, 0, vw); g.globalAlpha = 1; }
      g.restore();
      const line = clamp(S - 1.1, 0, 1) * Math.min(K * .9, vw * .02);                                                 // its metal frame, drawn, so it stays sharp at any size
      if (line > .3 && !covered) { g.lineJoin = 'miter'; for (const [w, col] of [[line, '#171d26'], [line * .28, '#3a4552']]) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.stroke(); } }
    } else {
      const e = smooth(range(p, ...STEP)); inside(mix(home[0], there[0], e), mix(home[1], there[1], e), kr * mix(1, r.step, e));
    }
    if (still.matches) return;
    const out = range(p, ...TITLE); title.style.opacity = 1 - out; title.style.transform = `translate3d(0,${(-out * 26).toFixed(1)}px,0)`; title.style.visibility = out === 1 ? 'hidden' : '';
    hint.style.opacity = 1 - range(p, .01, .05);
    const say = smooth(range(p, ...SECOND)); second.style.opacity = say; second.style.transform = `translate3d(0,${((1 - say) * 18).toFixed(1)}px,0)`; second.style.visibility = say ? 'visible' : 'hidden';
    onRoom?.(covered);
  };

  const ready = () => has('sky', 'skyline', 'tower', 'water', 'lit', 'view', room.src);
  const where = () => still.matches ? .62 : clamp(-section.getBoundingClientRect().top / Math.max(1, section.offsetHeight - pin.offsetHeight));
  const step = (now) => {
    frame = 0; if (!ready()) return;
    const dt = Math.min(64, now - last || 16); last = now;
    cur += (at - cur) * (1 - Math.exp(-dt / 85));                    // a short follow takes the steps out of a wheel
    if (Math.abs(at - cur) < .00004) cur = at;
    draw(cur); section.classList.add('ready');
    if (cur !== at) frame = requestAnimationFrame(step);
  };
  const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } };
  function wake0() { if (ready()) { at = cur = where(); wake(); } }
  const measure = () => {
    vw = cv.clientWidth; vh = cv.clientHeight; const portrait = vh > vw, dpr = Math.min(devicePixelRatio || 1, 2);
    const cw = Math.round(vw * dpr), ch = Math.round(vh * dpr); if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    g.imageSmoothingQuality = 'high';
    if (portrait) { const h = Math.min(vh * .72, vw / .385 * H / W); k = h / H; ox = vw * .53 - 980 * k; oy = vh - h; }       // the whole building stands in the window, with sky above it for the words
    else { k = Math.max(vw / W, vh / H); ox = (vw - W * k) / 2; oy = -Math.min(H * k - vh, .04 * H * k); }
    room = portrait ? ROOM.tall : ROOM.wide; kr = Math.max(vw / room.w, vh / room.h); load(room.src);
    second.style.top = `${Math.round(goal() - (room.glass[3] - room.glass[1]) / 2 * kr * room.step + vh * (portrait ? .022 : .05))}px`;             // in the sky, under the edge of the frame
    at = cur = where(); if (ready()) wake();
  };
  for (const n of ['sky', 'skyline', 'tower', 'water', 'lit', 'view']) load(n);
  addEventListener('scroll', () => { if (still.matches) return; at = where(); if (at !== cur) wake(); }, { passive: true });
  new ResizeObserver(measure).observe(cv); still.addEventListener('change', () => { [title, second, hint].forEach((n) => n.removeAttribute('style')); measure(); });
  measure();
}
