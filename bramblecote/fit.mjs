// Where the garden stands on the page. No three.js in here, so home.js can put the still picture in exactly the same place before the 3D has arrived
const { min, max, abs } = Math;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a * (1 - t) + b * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// the outline of flat points, without the ones inside it
const hull = pts => { const s = [...pts].sort((p, q) => p[0] - q[0] || p[1] - q[1]), half = l => { const h = []; for (const p of l) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) <= (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0])) h.pop(); h.push(p); } return h.slice(0, -1); }; return [...half(s), ...half(s.reverse())]; };

// The largest the model can be in its room, clear of the words in the corners. points: the model on a picture one high, its middle at 0 0. Gives x, y (middle 0, edges 1) and scale
export function fit(points, a, { l, t, r, b, x: aside = 0, ...corner }, hand) {
  const q = hull(points), xs = q.map(p => p[0]), ys = q.map(p => p[1]), x0 = min(...xs), x1 = max(...xs), y0 = min(...ys), y1 = max(...ys);
  const reach = (X0, X1, s) => { let m = -9; for (const [i, [xa, ya]] of q.entries()) { const [xb, yb] = q[(i + 1) % q.length]; if (xa >= X0 && xa <= X1) m = max(m, ya * s); for (const X of [X0, X1]) if ((xa - X) * (xb - X) < 0) m = max(m, mix(ya, yb, (X - xa) / (xb - xa)) * s); } return m; }; // how far down (s 1) or up (s -1) the model comes between two uprights
  const near = hand ? smooth(0, 0.35, hand.zoom) : 0, held = Object.entries(corner).filter(([k, v]) => v?.[1] > 0 && 'tl tr bl br'.includes(k)).map(([k, [w, h]]) => (k === 'br' ? [k, w, h] : [k, w, h * (1 - near)])); // the words step aside for a visitor who comes near
  const span = (z, cx, lo, hi) => { for (const [k, w, h] of held) { const s = k[0] === 'b' ? 1 : -1, m = (k[1] === 'l' ? reach(-9, (w * a - cx) / z, s) : reach(((1 - w) * a - cx) / z, 9, s)); if (m > -9) s > 0 ? hi = min(hi, 1 - h - m * z) : lo = max(lo, h + m * z); } return [lo, hi]; };
  const at = z => clamp(((l + r) / 2 + aside) * a - (x0 + x1) / 2 * z, l * a - x0 * z, max(l * a - x0 * z, r * a - x1 * z)), room = z => span(z, at(z), t - y0 * z, b - y1 * z);
  let lo = 0, hi = (r - l) * a / (x1 - x0); for (let i = 0; i < 30; i++) { const z = (lo + hi) / 2, [p, q] = room(z); p <= q ? lo = z : hi = z; }
  let z = lo, cx = at(z), cy = clamp((t + b) / 2 - (y0 + y1) / 2 * z, ...room(z));
  if (hand && (hand.zoom || hand.x || hand.y)) { const k = Math.exp(hand.zoom), mx = (x0 + x1) / 2 * z + cx, my = (y0 + y1) / 2 * z + cy; cx = mx - (mx - cx) * k + hand.x; cy = my - (my - cy) * k + hand.y; z *= k; const [p, q] = span(z, cx, -9, 9); cy = min(max(cy, p), q); } // however far the visitor goes, the words stay free
  return [cx / a * 2 - 1, 1 - cy * 2, z];
}
// how far beside the middle it can be largest. scale(x): the scale it has there
export function beside(scale) {
  let best = 0, most = 0; for (let i = 0; i <= 40; i++) { const x = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.01, z = scale(x) * (1 - 0.25 * abs(x)); if (z > most + 1e-4) { most = z; best = x; } } return best;
}

// The opening, for the still picture: the model's outline (SHAPE as ROAD[0] sees it, the test compares them) and the place= that img/poster*.webp was taken with
export const OPENING = {
  wide: { points: [[-0.2463,-0.1421],[-0.6811,0.107],[0.7041,0.1567],[0.3683,0.5369],[-0.2599,-0.4677],[-0.7122,-0.2697],[-0.1401,-0.4387],[-0.5842,-0.2289],[0.7208,-0.0883],[0.3737,0.3368],[0.5547,0.1509],[0.425,-0.2277],[0.2885,-0.1267],[0.7177,-0.1525],[0.5966,-0.0393],[0.0802,-0.2762],[0.2214,-0.2388],[0.1517,-0.3274]], taken: [0, 0.1, 0.72] },
  tall: { points: [[0.2283,-0.3369],[-0.3778,-0.2738],[0.5004,0.568],[-0.2889,0.6765],[0.243,-0.6199],[-0.4054,-0.5588],[0.2771,-0.5192],[-0.3956,-0.4533],[0.5258,0.3904],[-0.2872,0.552],[0.1141,0.4986],[0.4315,0.0511],[0.1242,0.0876],[0.5248,0.3367],[0.192,0.3797],[0.2649,-0.2183],[0.3034,-0.0902],[0.29,-0.2128]], taken: [0.06, 0.02, 0.66] },
};
