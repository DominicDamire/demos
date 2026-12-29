// Everything the page, the cans and the tests agree on. The brand, the drinks and the words are invented.
// a is the flavour's own colour, b the second colour of its world. facts are the two things in it you can point at: [the words on the page, the same thing in the ingredients list, one line].
export const FLAVOURS = [
  { id: 'scald', name: 'Scald', a: '#ff3d0c', b: '#ffab1a', taste: 'Blood orange. Red chilli.', line: 'Starts sweet. Doesn’t stay that way.', list: 'Carbonated water, sugar, blood orange juice, citric acid, caffeine, chilli extract, natural flavouring.',
    facts: [['Blood orange', 'blood orange juice,', 'Pressed dark. Tastes redder than it should.'], ['Red chilli', 'chilli extract,', 'Last to arrive. Last to leave.']] },
  { id: 'wince', name: 'Wince', a: '#ffd900', b: '#eef6ff', taste: 'Yuzu. Sea salt.', line: 'Sour enough to shut one eye.', list: 'Carbonated water, sugar, yuzu juice, citric acid, sea salt, caffeine, natural flavouring.',
    facts: [['Yuzu', 'yuzu juice,', 'A small hard lemon with a temper.'], ['Sea salt', 'sea salt,', 'Turns the sour up, not down.']] },
  { id: 'bruise', name: 'Bruise', a: '#8f45ff', b: '#ff3ea5', taste: 'Black grape. Sour plum.', line: 'Dark, heavy, in no hurry to leave.', list: 'Carbonated water, sugar, black grape juice, plum juice, malic acid, caffeine, natural flavouring.',
    facts: [['Black grape', 'black grape juice,', 'Skins in. The colour lives there.'], ['Sour plum', 'plum juice,', 'The sore spot under the sweet.']] },
  { id: 'numb', name: 'Numb', a: '#12d9e6', b: '#d8ffe0', taste: 'Lime. Menthol.', line: 'Cold on cold. Tongue goes first.', list: 'Carbonated water, sugar, lime juice, citric acid, caffeine, menthol, natural flavouring.',
    facts: [['Lime', 'lime juice,', 'Cut first, frozen after.'], ['Menthol', 'menthol,', 'You stop feeling your tongue. Normal.']] },
  { id: 'flinch', name: 'Flinch', a: '#9df2bd', b: '#2fc48a', say: '#c8ffdc', taste: 'Gooseberry. Garden mint.', line: 'You pull the face first. Then you like it.', list: 'Carbonated water, sugar, gooseberry juice, malic acid, caffeine, mint oil, natural flavouring.',
    facts: [['Gooseberry', 'gooseberry juice,', 'Picked before it was ready. On purpose.'], ['Garden mint', 'mint oil,', 'Clean, cold, gone.']] },
  { id: 'welt', name: 'Welt', a: '#ff4f9a', b: '#ffcf73', taste: 'Rhubarb. Burnt custard.', line: 'Soft for a second. Then it leaves a mark.', list: 'Carbonated water, sugar, rhubarb juice, malic acid, caffeine, burnt sugar, natural flavouring.',
    facts: [['Rhubarb', 'rhubarb juice,', 'Raw stalk. It bites back.'], ['Burnt custard', 'burnt sugar,', 'Sugar, taken one shade too far.']] },
];
// The film. The scene has twelve chapters, 0 to 11. The scroll has seventeen stops: the six flavours are six stops inside one chapter, WORLD.
export const CLOSE = 1, MACRO = 2, RING = 3, WORLD = 4, BACKS = 5, OPEN = 9, ROW = 10, LAST = 11, FALL = 0.24; // FALL: seconds a can falls before it lands. The word falls just as long
export const SIX = FLAVOURS.length, LONG = [0, 95, 95, 100, 80, ...FLAVOURS.slice(1).map(() => 66), 95, 85, 85, 85, 100, 95, 105], FROM = LONG.map((_, i) => LONG.slice(0, i + 1).reduce((a, b) => a + b)); // LONG: how much scroll leads to each stop, in hundredths of the window
export const STOPS = LONG.length - 1, SCROLL = FROM.at(-1), partOf = stop => FROM[stop] / SCROLL; // the height of .film in home.css is SCROLL + 160
export const stopAt = part => { const y = Math.min(1, Math.max(0, part)) * SCROLL; let i = 0; while (i < STOPS - 1 && y >= FROM[i + 1]) i++; return i + (y - FROM[i]) / LONG[i + 1]; };
export const chapter = stop => stop <= WORLD ? stop : Math.max(WORLD, stop - SIX + 1), stopOf = ch => ch <= WORLD ? ch : ch + SIX - 1, inWorld = stop => stop >= WORLD && stop < WORLD + SIX, flavourAt = stop => Math.min(SIX - 1, Math.max(0, stop - WORLD));

// Nobody has measured this drink, so neither the label nor the page gives a figure. What is true is what is in it, and where it stands: a list of ingredients runs from the most to the least.
export const table = f => [['Energy', 'Plenty'], ['Sugars', 'Real'], ['Salt', f.list.includes('sea salt') ? 'From the sea' : 'None added'], ['Caffeine', 'High']];
const rank = (f, what) => { const all = f.list.slice(0, -1).split(', '), n = all.indexOf(what.replace(',', '')) + 1; return `${n}${['', 'st', 'nd', 'rd'][n] ?? 'th'} of ${all.length} on the list`; };
// The four things the back of the can points at, top of the label first: [place on the label, headline, its place among the ingredients, line].
export const facts = f => [['fruit', f.facts[0][0], rank(f, f.facts[0][1]), f.facts[0][2]], ['kick', f.facts[1][0], rank(f, f.facts[1][1]), f.facts[1][2]], ['sugars', 'Sugar', rank(f, 'sugar'), 'Real sugar. We put it where you can find it.'], ['caffeine', 'Caffeine', rank(f, 'caffeine'), 'The reason you are here. Not for children.']];

// The crate: twelve places, each the number of a flavour or null. Two are left for you.
export const CANS = 12;
export const START = [0, 1, 2, 3, 4, 5, 0, 1, 2, 3, null, null];
export const packed = slots => slots.filter(f => f !== null).length;
export function add(slots, f) { const i = slots.indexOf(null); return i < 0 || !FLAVOURS[f] ? slots : slots.map((s, j) => j === i ? f : s); }
export const lift = (slots, i) => slots[i] == null ? slots : slots.map((s, j) => j === i ? null : s);
export function mixed(any = Math.random) { // one of each at least, the rest as it falls
  const out = Array.from({ length: CANS }, (_, i) => i < FLAVOURS.length ? i : Math.floor(any() * FLAVOURS.length));
  for (let i = CANS - 1; i; i--) { const j = Math.floor(any() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out;
}
export const told = slots => FLAVOURS.map((f, i) => [slots.filter(x => x === i).length, f.name]).filter(([n]) => n).map(([n, s]) => `${n} ${s}`).join(', ');

// The name, drawn as five machined blocks, 100 by 240 each. SVG on the page, canvas on the can.
const LETTERS = ['M0 0H36V96L62 0H100L67 120L100 240H62L36 144V240H0Z', 'M0 0H34L65 128V0H100V240H66L35 112V240H0Z', 'M0 0H36V204H64V0H100V220L84 240H16L0 220Z', 'M0 0H84L100 20V110L87 128L100 146V240H64V150L58 144H36V240H0ZM36 34V110H64V34Z', 'M0 0H36V204H100V240H0Z'];
export const WORD = { letters: LETTERS, step: 113, wide: 552, high: 240 };
// The mark: one tooth of the grip seen from above, a pyramid with four faces, one of them lit.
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
