// The only place with flavours, words about them and prices. Everything here is invented.
// a and b are the two colours of a flavour's world, ink is its text, pop the third colour on the can.
export const FLAVOURS = [
  { id: 'rhubarb', one: 'Rhubarb', two: 'Custard', line: 'Pudding, but it fights back.', a: '#ff6a9c', b: '#ffdf5e', ink: '#470322', pop: '#d3124f' },
  { id: 'orange', one: 'Orange', two: 'Chilli', line: 'Sunny start. Rude finish.', a: '#ff8a1f', b: '#ffc0d3', ink: '#470a05', pop: '#e8260c' },
  { id: 'gooseberry', one: 'Gooseberry', two: 'Mint', line: 'Sour enough to make you wink.', a: '#c8f135', b: '#22c088', ink: '#032b22', pop: '#0b7a4f' },
  { id: 'currant', one: 'Blackcurrant', two: 'Liquorice', line: 'The sweet shop after dark.', a: '#a98bff', b: '#ff9fdc', ink: '#210447', pop: '#5a17c9' },
  { id: 'lemon', one: 'Lemon', two: 'Sea salt', line: 'The seaside, minus the gulls.', a: '#4fb4ff', b: '#ffea3d', ink: '#04224f', pop: '#0b5fe0' },
];
export const NIGHT = { ground: '#0d0713', ink: '#fffdf6' }; // the dark stage of the first and the last picture
// PLACEHOLDERS, all of it: nobody has brewed or measured these drinks. sugar and salt are grams in 100 ml. The label and the facts beside the can both come from here, so they cannot disagree.
export const CAN = 330; // ml
export const BACK = {
  rhubarb: { fruit: 'rhubarb', share: 12, sugar: 4.6, salt: 0.01, rest: ['sugar', 'malic acid', 'custard flavouring', 'beetroot for colour'] },
  orange: { fruit: 'orange', share: 14, sugar: 4.8, salt: 0.01, rest: ['sugar', 'citric acid', 'chilli extract', 'paprika for colour'] },
  gooseberry: { fruit: 'gooseberry', share: 11, sugar: 4.4, salt: 0.01, rest: ['sugar', 'malic acid', 'mint oil', 'spinach for colour'] },
  currant: { fruit: 'blackcurrant', share: 13, sugar: 4.7, salt: 0.01, rest: ['sugar', 'citric acid', 'liquorice root', 'carrot for colour'] },
  lemon: { fruit: 'lemon', share: 10, sugar: 4.2, salt: 0.1, rest: ['sugar', 'citric acid', 'sea salt', 'safflower for colour'] },
};
export const KEEP = 'Keep cold and out of the sun. Once open, finish it the same day.';
export function nutrition(f) { // rows of [name, in 100 ml, in a can]
  const b = BACK[f.id], k = CAN / 100, carbs = b.sugar + 0.1, protein = 0.1, kj = 17 * (carbs + protein), kcal = 4 * (carbs + protein), g = (n, d = 1) => `${+n.toFixed(d)} g`;
  return [['Energy', `${Math.round(kj)} kJ / ${Math.round(kcal)} kcal`, `${Math.round(kj * k)} kJ / ${Math.round(kcal * k)} kcal`], ['Fat', '0 g', '0 g'], ['of which saturates', '0 g', '0 g'], ['Carbohydrate', g(carbs), g(carbs * k)], ['of which sugars', g(b.sugar), g(b.sugar * k)], ['Protein', g(protein), g(protein * k)], ['Salt', g(b.salt, 2), g(b.salt * k, 2)]];
}
export function facts(f) { // [place on the label, the number, the words], top of the label first
  const rows = nutrition(f), b = BACK[f.id]; return [['fruit', `${b.share}%`, `real ${b.fruit} juice, squashed hard`], ['energy', rows[0][2].match(/(\d+) kcal/)[1], 'kcal in the whole can'], ['sugar', rows[4][1], 'sugar in 100 ml, and no sweeteners. Not one.'], ['caffeine', '0 mg', 'caffeine. The bubbles do that job.']];
}
export const CRATE = { cans: 12, price: 18 }; // pounds for one crate, any mix
// the crate: twelve places, each the number of a flavour or null
export const START = [0, 1, 2, 3, 4, 0, 1, 2, 3, 4, null, null]; // the ten cans of the row fly into it, two places are left for you
export const packed = slots => slots.filter(f => f !== null).length;
export function add(slots, f) { const i = slots.indexOf(null); return i < 0 || !FLAVOURS[f] ? slots : slots.map((s, j) => j === i ? f : s); }
export const lift = (slots, i) => slots[i] === null || i < 0 || i >= slots.length ? slots : slots.map((s, j) => j === i ? null : s);
export const mixed = (any = Math.random) => { const all = FLAVOURS.map((_, i) => i), out = [...all, ...all]; while (out.length < CRATE.cans) out.push(Math.floor(any() * all.length)); for (let i = out.length - 1; i; i--) { const j = Math.floor(any() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; }; // at least two of each
export const gbp = n => `£${Number.isInteger(n) ? n : n.toFixed(2)}`;
export const full = f => `${f.one} & ${f.two.toLowerCase()}`;
export function contrast(a, b) {
  const l = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const [x, y] = [l(a), l(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05);
}
