// Everything the page, the cans and the tests agree on. The brand, the drinks and the words are invented.
// a is the flavour's own colour, b the second colour of its world. facts are the two things in it you can point at: [the words on the page, the same thing in the ingredients list, one line].
export const FLAVOURS = [
  { id: 'scald', name: 'Scald', a: '#ff3d0c', b: '#ffab1a', taste: 'Blood orange. Red chilli.', line: 'Starts sweet. Doesn’t stay that way.', list: 'Carbonated water, sugar, blood orange juice, citric acid, caffeine, chilli extract, natural flavouring.',
    big: 'Blood orange', two: 'Red chilli', facts: [['Blood orange', 'blood orange juice,', 'Pressed dark. Tastes redder than it should.'], ['Red chilli', 'chilli extract,', 'Last to arrive. Last to leave.']] },
  { id: 'wince', name: 'Wince', a: '#ffd900', b: '#eef6ff', taste: 'Yuzu. Sea salt.', line: 'Sour enough to shut one eye.', list: 'Carbonated water, sugar, yuzu juice, citric acid, sea salt, caffeine, natural flavouring.',
    big: 'Yuzu', two: 'Sea salt', facts: [['Yuzu', 'yuzu juice,', 'A small hard lemon with a temper.'], ['Sea salt', 'sea salt,', 'Turns the sour up, not down.']] },
  { id: 'bruise', name: 'Bruise', a: '#8f45ff', b: '#ff3ea5', taste: 'Black grape. Sour plum.', line: 'Dark, heavy, in no hurry to leave.', list: 'Carbonated water, sugar, black grape juice, plum juice, malic acid, caffeine, natural flavouring.',
    big: 'Black grape', two: 'Sour plum', facts: [['Black grape', 'black grape juice,', 'Skins in. The colour lives there.'], ['Sour plum', 'plum juice,', 'The sore spot under the sweet.']] },
  { id: 'numb', name: 'Numb', a: '#12d9e6', b: '#d8ffe0', taste: 'Lime. Menthol.', line: 'Cold on cold. Tongue goes first.', list: 'Carbonated water, sugar, lime juice, citric acid, caffeine, menthol, natural flavouring.',
    big: 'Lime', two: 'Menthol', facts: [['Lime', 'lime juice,', 'Cut first, frozen after.'], ['Menthol', 'menthol,', 'You stop feeling your tongue. Normal.']] },
  { id: 'flinch', name: 'Flinch', a: '#9df2bd', b: '#2fc48a', taste: 'Gooseberry. Garden mint.', line: 'You pull the face first. Then you like it.', list: 'Carbonated water, sugar, gooseberry juice, malic acid, caffeine, mint oil, natural flavouring.',
    big: 'Gooseberry', two: 'Garden mint', facts: [['Gooseberry', 'gooseberry juice,', 'Picked before it was ready. On purpose.'], ['Garden mint', 'mint oil,', 'Clean, cold, gone.']] },
  { id: 'welt', name: 'Welt', a: '#ff4f9a', b: '#ffcf73', taste: 'Rhubarb. Burnt custard.', line: 'Soft for a second. Then it leaves a mark.', list: 'Carbonated water, sugar, rhubarb juice, malic acid, caffeine, burnt sugar, natural flavouring.',
    big: 'Rhubarb', two: 'Burnt custard', facts: [['Rhubarb', 'rhubarb juice,', 'Raw stalk. It bites back.'], ['Burnt custard', 'burnt sugar,', 'Sugar, taken one shade too far.']] },
];
export const TABLE = ['Energy', 'Sugars', 'Salt', 'Caffeine']; // nobody has measured this drink, so the label says [placeholder] beside each
// The four things the back of the can points at, top of the label first: [place on the label, headline, amount, line].
export const facts = f => [['fruit', f.facts[0][0], '[placeholder] % juice', f.facts[0][2]], ['kick', f.facts[1][0], 'Amount [placeholder]', f.facts[1][2]], ['sugars', 'Sugar', '[placeholder] g in 100 ml', 'Real sugar. We put it where you can find it.'], ['caffeine', 'Caffeine', '[placeholder] mg in 100 ml', 'The reason you are here. Not for children.']];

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
