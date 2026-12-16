// Everything the shop knows, once. Used by build.mjs (pages), shop.js (box) and ring.js / make.js (weights and prices).

export const SHOP = {
  name: 'Vellamere', street: '21 Bellhanger Row', area: 'Hockley, Birmingham', phone: '0121 496 0173', // 0121 496 0xxx is Ofcom's range for drama, nobody has this number
  open: [2, 3, 4, 5, 6], from: '10:00', to: '17:30', hours: 'Tuesday to Saturday, 10am to 5.30pm', // days: 0 is Sunday
};

// The pieces in the window. sizes: "!" in front = not in the shop today. at: the one chosen at first. pos: where the photo is cut
export const PIECES = [
  { id: 'single-diamond-ring', pos: '50% 50%', name: 'Single diamond ring', kind: 'ring', metal: 'yellow', made: '18ct yellow gold', weight: 3.1, more: 'Diamond, 0.25 ct', price: 2150, sizes: ['K', 'L', 'M', '!N'], at: 1,
    about: 'One round diamond held by six claws on a plain band. The claws are filed by hand, so nothing catches on a jumper.' },
  { id: 'court-wedding-rings', pos: '50% 50%', name: 'Court wedding rings', kind: 'ring', metal: 'yellow', made: '18ct yellow gold', weight: 9.4, more: 'Polished, 4 mm wide', price: 1980, sizes: ['!L and S', 'M and T', 'N and U'], at: 1,
    about: 'Two plain bands, rounded inside and out. That is what “court” means, and why they slide over a knuckle so easily.' },
  { id: 'harbour-ring-set', pos: '50% 50%', name: 'Harbour ring set', kind: 'ring', metal: 'platinum', made: 'Platinum', weight: 11.2, more: 'Diamond, 0.50 ct', price: 4650, sizes: ['J', 'K', 'L', 'M'], at: 2,
    about: 'A diamond ring with small stones along the shoulders, and a wide plain band to go with it. Platinum keeps its colour for good.' },
  { id: 'swallow-necklace', pos: '46% 50%', name: 'Swallow necklace', kind: 'neck', metal: 'rose', made: '9ct rose gold', weight: 2.2, more: 'Trace chain', price: 290, sizes: ['40 cm', '45 cm', '!50 cm'], at: 1,
    about: 'A small flying swallow, fixed to the chain at its head and its tail so it always lies flat.' },
  { id: 'spiral-heart-earrings', pos: '50% 48%', name: 'Spiral heart earrings', kind: 'ear', metal: 'yellow', made: '9ct yellow gold', weight: 4.6, more: 'Hook fitting', price: 540, sizes: ['Pair', 'Single'], at: 0,
    about: 'One length of wire wound into a heart, then flattened with a hammer. You can see every blow.' },
  { id: 'three-rib-band', pos: '50% 50%', name: 'Three-rib band', kind: 'ring', metal: 'yellow', made: '18ct yellow gold', weight: 5.3, more: 'Hand-finished edges', price: 1240, sizes: ['M', 'N', 'O', '!P'], at: 1,
    about: 'A wide band with three ribs filed into it. It gets better with scratches.' },
  { id: 'knotted-bangle', pos: '50% 50%', name: 'Knotted bangle', kind: 'wrist', metal: 'yellow', made: '9ct yellow gold', weight: 6.4, more: 'Slides to fit the wrist', price: 860, sizes: ['17 cm', '18 cm', '19 cm'], at: 1,
    about: 'Two knots slide along the wire, so it opens over the hand and closes on the wrist.' },
];

// ---- make your own ring
// density in g per cubic cm, rate in pounds per gram in the finished ring
export const METALS = {
  yellow: { name: '18ct yellow gold', short: 'Yellow gold', fineness: 750, density: 15.5, rate: 95 },
  rose: { name: '18ct rose gold', short: 'Rose gold', fineness: 750, density: 15.1, rate: 95 },
  platinum: { name: 'Platinum', short: 'Platinum', fineness: 950, density: 20.7, rate: 72 },
};
export const CUTS = { round: { name: 'Round', mm: [6.5, 6.5] }, oval: { name: 'Oval', mm: [7.7, 5.7] }, emerald: { name: 'Emerald', mm: [6.9, 5.0] } }; // mm: size of a 1 ct stone; other weights scale with the cube root
export const CARATS = { 0.25: 700, 0.5: 1900, 0.75: 3400, 1: 5600, 1.5: 10200 }; // laboratory-certificated, G colour, VS clarity
export const CUT_PRICE = { round: 1, oval: 0.88, emerald: 0.82 };
export const WIDTHS = [1.8, 2.1, 2.5, 3]; // of the band, mm
export const MAKING = 1155, ENGRAVING = 45, ENGRAVING_MAX = 18;
export const SIZES = [...'HIJKLMNOPQRSTUV'].flatMap(l => [l, l + '½']).slice(0, -1);

// UK ring sizes (BS 6820): A is 37.83 mm around, every letter adds 1.2557 mm
export const sizeLetter = mm => { const n = Math.ceil(((mm - 37.8252) / 1.2557) * 2 - 1e-6) / 2; return String.fromCharCode(65 + Math.floor(n)) + (n % 1 ? '½' : ''); };
export const sizeRound = size => 37.8252 + 1.2557 * (size.charCodeAt(0) - 65 + (size.endsWith('½') ? 0.5 : 0)); // mm around the finger

export const FIRST = { metal: 'yellow', cut: 'round', carat: 0.5, width: 2.1, size: 'L', words: '' };
export const THICK = 1.7; // of the band, mm

// grams: a rounded band of width x THICK, its middle line a little further out than the finger, plus the setting
export const grams = r => { const m = METALS[r.metal], mean = sizeRound(r.size) + Math.PI * THICK; return +((mean * r.width * THICK * 0.82 / 1000 + 0.022) * m.density).toFixed(1); };
export const priceOf = r => {
  const g = grams(r), metal = Math.round(g * METALS[r.metal].rate), stone = Math.round(CARATS[r.carat] * CUT_PRICE[r.cut] / 10) * 10, words = r.words?.trim() ? ENGRAVING : 0;
  return { grams: g, metal, stone, making: MAKING, words, total: metal + stone + MAKING + words };
};
export const ringName = r => `${CUTS[r.cut].name} diamond ring, ${METALS[r.metal].name.replace('Platinum', 'platinum')}`;

// A ring in an address: make.html?metal=rose&cut=oval&carat=1&width=2.1&size=L&words=...
export const readRing = q => {
  const r = { ...FIRST }, g = k => q.get(k);
  if (METALS[g('metal')]) r.metal = g('metal');
  if (CUTS[g('cut')]) r.cut = g('cut');
  if (CARATS[g('carat')]) r.carat = +g('carat');
  if (WIDTHS.includes(+g('width'))) r.width = +g('width');
  if (SIZES.includes(g('size'))) r.size = g('size');
  r.words = (g('words') || '').slice(0, ENGRAVING_MAX);
  return r;
};
export const writeRing = r => new URLSearchParams(Object.entries(r).filter(([, v]) => v !== '')).toString();

export const gbp = n => '£' + Math.round(n).toLocaleString('en-GB');

// ---- workshop
export const REPAIRS = [
  ['Make a ring smaller', 'from £45', 'One week'], ['Make a ring larger', 'from £65, plus the gold', 'One week'], ['Put a claw right', '£30 a claw', 'Three days'],
  ['Check and clean a setting', '£15', 'While you wait'], ['Mend a chain', 'from £25', 'Three days'], ['Set your own stone', 'from £120', 'Two weeks'],
];
