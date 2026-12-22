// The furnished flats as small files, one per room: assets/pack/<flat>.json and <flat>-<room>.bin. Written by assets/tools/shrink.mjs, read by walk.js.
// A .bin is gzip over streams of whole numbers: every number as the step from the one before (zigzag), its low, middle and high bytes apart. Positions step 0.1 mm, normals 0.2 degrees.
// A corner is written as how far it lies behind the newest point so far, 0 being the next new one; red and blue as their distance from green.
export const STEP = 1e-4, OCT = 511, UV = 1e-4, UVM = 1 / 4096, LM = 65535; // position in metres; normal; uv in metres; uv of a model; place in the light map
export const STREAMS = [['x', 3], ['y', 3], ['z', 3], ['a', 2], ['b', 2], ['u', 3], ['v', 3], ['i', 3], ['s', 2], ['t', 2], ['r', 1], ['g', 1], ['q', 1], ['m', 1]]; // name, bytes. s and t only for light-mapped surfaces, r to m (baked light) for every placed copy
const len = (room, k) => room.geos.reduce((n, g) => n + (k === 'i' ? g.i : k === 's' || k === 't' ? (g.lm ? g.n : 0) : g.n), 0), lights = (room) => room.parts.reduce((n, p) => n + (p.lm ? 0 : room.geos[p.g].n), 0);
export const sizes = (room) => STREAMS.map(([k, b]) => [k, b, 'rgqm'.includes(k) ? lights(room) : len(room, k)]);

// room: its entry in the .json; buf: the unzipped file. Gives { geos: [{ position, normal, uv, uv1, index }], light: [per part] } as typed arrays; a generator, so that the work can be spread over frames
export function* unpack(room, buf) {
  const B = new Uint8Array(buf), at = {}; let o = 0; for (const [k, b, n] of sizes(room)) { at[k] = { o, b, n, p: 0 }; o += b * n; } if (o !== B.length) throw new Error('pack does not fit its list');
  const read = (k, n, put) => { const s = at[k], { b, p, o } = s, one = s.n; let v = 0; for (let j = 0; j < n; j++) { const q = o + p + j; let z = B[q]; if (b > 1) z |= B[q + one] << 8; if (b > 2) z |= B[q + 2 * one] << 16; v += (z >>> 1) ^ -(z & 1); put(j, v); } s.p += n; };
  const geos = []; for (const g of room.geos) {
    const n = g.n, P = new Float32Array(3 * n), N = new Int16Array(4 * n), U = new Float32Array(2 * n), I = n > 65535 ? new Uint32Array(g.i) : new Uint16Array(g.i), st = STEP / g.s, a = new Int16Array(n), k = g.m ? UVM : UV;
    read('x', n, (j, v) => { P[3 * j] = v * st; }); read('y', n, (j, v) => { P[3 * j + 1] = v * st; }); read('z', n, (j, v) => { P[3 * j + 2] = v * st; });
    read('a', n, (j, v) => { a[j] = v; }); read('b', n, (j, v) => { let x = a[j] / OCT, y = v / OCT; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const t = x; x = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(t)) * (y < 0 ? -1 : 1); } const l = 32767 / Math.hypot(x, y, z); N[4 * j] = x * l; N[4 * j + 1] = y * l; N[4 * j + 2] = z * l; });
    read('u', n, (j, v) => { U[2 * j] = v * k; }); read('v', n, (j, v) => { U[2 * j + 1] = v * k; }); { const s = at.i, { p, o, n: one } = s; let top = 0; for (let j = 0; j < g.i; j++) { const q = o + p + j, back = B[q] | B[q + one] << 8 | B[q + 2 * one] << 16; I[j] = back ? top - back : top++; } s.p += g.i; }
    let L = null; if (g.lm) { L = new Float32Array(2 * n); read('s', n, (j, v) => { L[2 * j] = (v & LM) / LM; }); read('t', n, (j, v) => { L[2 * j + 1] = (v & LM) / LM; }); }
    geos.push({ position: P, normal: N, uv: U, uv1: L, index: I }); yield;
  }
  const light = []; for (const p of room.parts) { if (p.lm) { light.push(null); continue; } const n = room.geos[p.g].n, a = new Uint8Array(4 * n); 'rgqm'.split('').forEach((k, c) => read(k, n, (j, v) => { a[4 * j + c] = v; })); for (let j = 0; j < a.length; j += 4) { a[j] += a[j + 1]; a[j + 2] += a[j + 1]; } light.push(a); yield; }
  return { geos, light };
}
