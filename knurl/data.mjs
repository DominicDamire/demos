// Everything the page, the cans and the tests agree on. The brand, the drinks and the words are invented.
export const FLAVOURS = [
  { id: 'scald', name: 'Scald', a: '#ff3d0c', taste: 'Blood orange. Red chilli.', line: 'Starts sweet. Doesn’t stay that way.', list: 'Carbonated water, sugar, blood orange juice, citric acid, caffeine, chilli extract, natural flavouring.' },
  { id: 'wince', name: 'Wince', a: '#ffd900', taste: 'Yuzu. Sea salt.', line: 'Sour enough to shut one eye.', list: 'Carbonated water, sugar, yuzu juice, citric acid, sea salt, caffeine, natural flavouring.' },
  { id: 'bruise', name: 'Bruise', a: '#8f45ff', taste: 'Black grape. Sour plum.', line: 'Dark, heavy, in no hurry to leave.', list: 'Carbonated water, sugar, black grape juice, plum juice, malic acid, caffeine, natural flavouring.' },
  { id: 'numb', name: 'Numb', a: '#12d9e6', taste: 'Lime. Menthol.', line: 'Cold on cold. Tongue goes first.', list: 'Carbonated water, sugar, lime juice, citric acid, caffeine, menthol, natural flavouring.' },
];
export const TABLE = ['Energy', 'Sugars', 'Salt', 'Caffeine']; // nobody has measured this drink, so the label says [placeholder] beside each
export const SLOTS = [0, 1, 2, 3]; // the four-pack as it arrives: one of each. Back left, back right, front left, front right
export const next = (pack, i) => pack.map((f, n) => n === i ? (f + 1) % FLAVOURS.length : f);
export const told = pack => FLAVOURS.map((f, i) => [pack.filter(x => x === i).length, f.name]).filter(([n]) => n).map(([n, s]) => `${n} ${s}`).join(', ');

// The name, drawn as five machined blocks, 100 by 240 each. SVG on the page, canvas on the can.
const LETTERS = ['M0 0H36V96L62 0H100L67 120L100 240H62L36 144V240H0Z', 'M0 0H34L65 128V0H100V240H66L35 112V240H0Z', 'M0 0H36V204H64V0H100V220L84 240H16L0 220Z', 'M0 0H84L100 20V110L87 128L100 146V240H64V150L58 144H36V240H0ZM36 34V110H64V34Z', 'M0 0H36V204H100V240H0Z'];
export const WORD = { letters: LETTERS, step: 113, wide: 552, high: 240 };
// The mark: one tooth of the grip seen from above, a pyramid with four faces, one of them lit.
export const TOOTH = ['M0 -70L0 0L-50 0Z', 'M0 -70L50 0L0 0Z', 'M50 0L0 70L0 0Z', 'M0 70L-50 0L0 0Z'];
