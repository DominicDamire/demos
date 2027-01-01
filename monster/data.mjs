// Everything the page, the cans and the tests agree on. A flavour is one entry here: add one before the last and it gets its can, its place in the scroll, its button and its line in the crate.
// a is the flavour's own colour, b the second colour of its world, say the colour of its second line. coat: the paint of the can and how much bare metal shines through it.
// look: the drink (colour, how fast that deepens, the light on the right, the pour [turns, thickness, lumps, which way it takes, how torn], the spray [drop, mist, spread], pieces of ice). world: heat, rays, ink, frost, slats or custard; without one it is the grip itself, in the flavour's colour. fruit: whose fruit flies round it.
// idea: a taste of our own. Only those say what they taste of, and only those have a list of ingredients: facts are the two things in it you can point at, [the words on the page, the same thing in the list, one line]. The last flavour shows its back, so it has to be one of these.
export const FLAVOURS = [
  { id: 'classic', name: 'Classic', a: '#9be21c', b: '#e9f7cf', coat: ['#0d0e0d', 0], taste: 'Black can. Green drink.', line: 'One crack and the room turns round.',
    look: { drink: '#4fae08', deep: 5, rim: '#4d7a14', ribbon: [1.45, 0.14, 0.9, 21, 0.6], spray: [0.9, 1, 0.9], ice: 3 } },
  { id: 'white', name: 'White', a: '#d3dad9', b: '#f1f3ee', coat: ['#c3c6c3', 0.45], taste: 'White can. Pale drink.', line: 'Bright, cold, wide awake.',
    look: { drink: '#a9b7ae', deep: 2.6, body: 0.55, rim: '#7f8f96', ribbon: [1.35, 0.19, 0.9, 28, 0.6], spray: [0.8, 1.4, 1], ice: 3 } },
  { id: 'red', name: 'Red', a: '#f0202c', b: '#ffd9d2', coat: ['#7d0510', 0.5], taste: 'Red can. Red drink.', line: 'Turn it up until it hums.',
    look: { drink: '#b00312', deep: 6, body: 0.62, rim: '#8a1a1a', ribbon: [1.25, 0.21, 0.8, 19, 0.6], spray: [1, 0.9, 0.85], ice: 3 } },
  { id: 'yuzu', name: 'Yuzu', a: '#ffd900', b: '#eef6ff', coat: ['#0d0e0d', 0], world: 'rays', fruit: 'wince', idea: true, taste: 'Yuzu. Sea salt.', line: 'Sour enough to shut one eye.', list: 'Carbonated water, sugar, yuzu juice, citric acid, sea salt, caffeine, natural flavouring.',
    look: { drink: '#e3b000', deep: 5, rim: '#9c7a10', ribbon: [1.35, 0.12, 0.9, 35, 0.7], spray: [0.9, 0.9, 1], ice: 0 },
    facts: [['Yuzu', 'yuzu juice,', 'A small hard lemon with a temper.'], ['Sea salt', 'sea salt,', 'Turns the sour up, not down.']] },
  { id: 'grape', name: 'Grape', a: '#8f45ff', b: '#ff3ea5', coat: ['#0d0e0d', 0], world: 'ink', fruit: 'bruise', idea: true, taste: 'Black grape. Sour plum.', line: 'Dark, heavy, in no hurry to leave.', list: 'Carbonated water, sugar, black grape juice, plum juice, malic acid, caffeine, natural flavouring.',
    look: { drink: '#4212d0', deep: 10, rim: '#b0246c', ribbon: [1.3, 0.15, 0.6, 28, 0.5], spray: [1, 0.9, 0.7], ice: 0 },
    facts: [['Black grape', 'black grape juice,', 'Skins in. The colour lives there.'], ['Sour plum', 'plum juice,', 'The sore spot under the sweet.']] },
  { id: 'lime', name: 'Lime', a: '#12d9e6', b: '#d8ffe0', coat: ['#0d0e0d', 0], world: 'frost', fruit: 'numb', idea: true, taste: 'Lime. Menthol.', line: 'Cold on cold. Tongue goes first.', list: 'Carbonated water, sugar, lime juice, citric acid, caffeine, menthol, natural flavouring.',
    look: { drink: '#0fa3bd', deep: 6, rim: '#1f7f98', ribbon: [1.3, 0.12, 0.7, 28, 0.7], spray: [0.7, 1.9, 0.9], ice: 3 },
    facts: [['Lime', 'lime juice,', 'Cut first, frozen after.'], ['Menthol', 'menthol,', 'The cold stays after the can is empty.']] },
];
// The film. The scene has twelve chapters, 0 to 11. The scroll has more stops: every flavour is a stop inside one chapter, WORLD.
export const CLOSE = 1, MACRO = 2, RING = 3, WORLD = 4, BACKS = 5, OPEN = 9, ROW = 10, LAST = 11, FALL = 0.24; // FALL: seconds a can falls before it lands. The word falls just as long
export const SIX = FLAVOURS.length, BACKED = FLAVOURS.at(-1), LONG = [0, 95, 95, 100, 80, ...FLAVOURS.slice(1).map(() => 66), 95, 85, 85, 85, 100, 95, 105], FROM = LONG.map((_, i) => LONG.slice(0, i + 1).reduce((a, b) => a + b)); // LONG: how much scroll leads to each stop, in hundredths of the window
export const STOPS = LONG.length - 1, SCROLL = FROM.at(-1), partOf = stop => FROM[stop] / SCROLL; // site.js makes .film SCROLL + 160 high
export const stopAt = part => { const y = Math.min(1, Math.max(0, part)) * SCROLL; let i = 0; while (i < STOPS - 1 && y >= FROM[i + 1]) i++; return i + (y - FROM[i]) / LONG[i + 1]; };
export const chapter = stop => stop <= WORLD ? stop : Math.max(WORLD, stop - SIX + 1), stopOf = ch => ch <= WORLD ? ch : ch + SIX - 1, inWorld = stop => stop >= WORLD && stop < WORLD + SIX, flavourAt = stop => Math.min(SIX - 1, Math.max(0, stop - WORLD));

// The back of the can belongs to a taste of ours that nobody has made or measured, so neither the label nor the page gives a figure. What is true is what is in it, and where it stands: a list of ingredients runs from the most to the least.
export const table = f => [['Energy', 'Plenty'], ['Sugars', 'Real'], ['Salt', f.list.includes('sea salt') ? 'From the sea' : 'None added'], ['Caffeine', 'High']];
const rank = (f, what) => { const all = f.list.slice(0, -1).split(', '), n = all.indexOf(what.replace(',', '')) + 1; return `${n}${['', 'st', 'nd', 'rd'][n] ?? 'th'} of ${all.length} on the list`; };
// The four things the back of the can points at, top of the label first: [place on the label, headline, its place among the ingredients, line].
export const facts = f => [['fruit', f.facts[0][0], rank(f, f.facts[0][1]), f.facts[0][2]], ['kick', f.facts[1][0], rank(f, f.facts[1][1]), f.facts[1][2]], ['sugars', 'Sugar', rank(f, 'sugar'), 'Real sugar, and it says so.'], ['caffeine', 'Caffeine', rank(f, 'caffeine'), 'The reason you are here. Not for children.']];

// The crate: twelve places, each the number of a flavour or null. Two are left for you.
export const CANS = 12;
export const START = Array.from({ length: CANS }, (_, i) => i < CANS - 2 ? i % SIX : null);
export const packed = slots => slots.filter(f => f !== null).length;
export function add(slots, f) { const i = slots.indexOf(null); return i < 0 || !FLAVOURS[f] ? slots : slots.map((s, j) => j === i ? f : s); }
export const lift = (slots, i) => slots[i] == null ? slots : slots.map((s, j) => j === i ? null : s);
export function mixed(any = Math.random) { // one of each at least, the rest as it falls
  const out = Array.from({ length: CANS }, (_, i) => i < FLAVOURS.length ? i : Math.floor(any() * FLAVOURS.length));
  for (let i = CANS - 1; i; i--) { const j = Math.floor(any() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out;
}
export const told = slots => FLAVOURS.map((f, i) => [slots.filter(x => x === i).length, f.name]).filter(([n]) => n).map(([n, s]) => `${n} ${s}`).join(', ');

// Our own small sign: one tooth of the grip seen from above, a pyramid with four faces, one of them lit.
export const TOOTH = ['M0 -70L0 0L-50 0Z', 'M0 -70L50 0L0 0Z', 'M50 0L0 70L0 0Z', 'M0 70L-50 0L0 0Z'];

// Cans that stand side by side, each a weight on springs. The one under the finger rises and leans to it, the ones beside it are shoved, give way and rock back. Lengths in can widths (half a can is 1), `at`: where each can stands.
const FEEL = [[120, 9.5], [150, 9], [90, 9], [150, 9], [150, 11]]; // stiffness and damping of: lift, tilt to us, turn, lean, step aside
export class Sway {
  cans = []; at = []; on = -1; aim = [0, 0]; held = false; busy = false;
  constructor(n) { this.cans = Array.from({ length: n }, () => ({ s: [0, 0, 0, 0, 0], v: [0, 0, 0, 0, 0] })); }
  touch(i, aim = [0, 0], held = false) { // i: the can, -1 for none. aim: where on it, -1 to 1 across and up
    if (i >= 0 && (i !== this.on || (held && !this.held))) { const k = held ? 1 : 0.55; this.cans[i].v[0] += 6 * k; this.knock(i, k); }
    this.on = i; this.aim = aim; this.held = held; this.busy = true;
  }
  #from(i, j) { const a = this.at[i], b = this.at[j]; if (!a || !b || i === j) return null; const x = b[0] - a[0], z = b[2] - a[2], d = Math.hypot(x, (b[1] - a[1]) * 0.6, z); return d > 4.8 || Math.hypot(x, z) < 0.5 ? null : [x / d, z / d, Math.min(1, (2.2 / d) ** 2)]; }
  knock(i, k) { this.cans.forEach((c, j) => { const f = this.#from(i, j); if (!f) return; c.v[1] += f[1] * f[2] * k * 0.7; c.v[3] -= f[0] * f[2] * k * 0.95; c.v[4] += f[0] * f[2] * k * 0.6; }); }
  step(time, calm) {
    const { on, aim, held } = this; let busy = false;
    const want = this.cans.map((c, j) => { if (j === on) return [held ? 1.05 : 0.5, aim[1] * 0.06, aim[0] * 0.34, -aim[0] * 0.07, 0]; const f = on < 0 ? null : this.#from(on, j); return f ? [0, f[1] * f[2] * 0.03, 0, -f[0] * f[2] * 0.03, f[0] * f[2] * 0.06] : [0, 0, 0, 0, 0]; });
    if (calm) this.cans.forEach((c, j) => { c.v.fill(0); c.s = c.s.map((s, n) => { const to = n ? 0 : want[j][0] * 0.4, d = (to - s) * (1 - Math.exp(-time * 30)); if (Math.abs(to - s) < 0.002) return to; busy = true; return s + d; }); });
    else for (let left = Math.min(time, 0.1); left > 1e-6; left -= 1 / 120) { const dt = Math.min(left, 1 / 120); busy = false; this.cans.forEach((c, j) => { for (let n = 0; n < 5; n++) { const far = want[j][n] - c.s[n]; c.v[n] += (far * FEEL[n][0] - c.v[n] * FEEL[n][1]) * dt; c.s[n] += c.v[n] * dt; if (Math.abs(far) + Math.abs(c.v[n]) > 0.002) busy = true; }
      if (c.s[0] < 0) { const hit = -c.v[0]; c.s[0] = 0; c.v[0] = hit * 0.3; if (hit > 2.5) { this.knock(j, hit * 0.09); c.v[3] += (j % 2 ? 1 : -1) * hit * 0.05; } } }); } // set down again: it bounces a little, and the others feel it
    return this.busy = busy;
  }
}
