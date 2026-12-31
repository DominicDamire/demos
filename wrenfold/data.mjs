// Everything the site states, once: facts, prices, words about the watches. build.mjs and home.js read it, no number is repeated elsewhere.
export const SHOP = {
  name: 'Wrenfold', street: '6 Pinwheel Yard', area: 'Clerkenwell, London EC1', phone: '020 7946 0417', // 020 7946 0xxx is Ofcom's range for drama, nobody has this number
  hours: 'Wednesday to Saturday, 11am to 6pm',
};

// One movement for every watch. Millimetres, beats an hour, hours, metres, rubies, seconds a day either way, years between services
export const WATCH = { movement: 30, beats: 18000, going: 48, water: 50, jewels: 17, rate: 5, service: 5 };

// The watches for sale. size: across, from end to end, and the strap at the case, in mm. look: what watch.js draws, the names are in LOOKS there
export const WATCHES = [
  { id: 'yard', name: 'The Yard', price: 6800, size: [38, 44, 20], short: 'Round and slim, wire lugs, onion crown', line: 'Dusk light on polished steel.', dial: 'Silver, printed figures', hands: 'Blued steel', case: 'Round, polished steel', strap: 'Chestnut calf',
    look: { case: 'round', dial: 'silver', marks: 'figures', hands: 'blue', shape: 'leaf', metal: 'steel', strap: 'chestnut' } },
  { id: 'night-post', name: 'The Night Post', price: 7200, size: [41, 46, 20], short: 'Cushion case, turning bezel, guarded crown', line: 'The colour of the tunnel under the sorting office.', dial: 'Midnight blue, markers that glow', hands: 'Steel, filled to glow', case: 'Steel cushion, turning bezel', strap: 'Black calf',
    look: { case: 'cushion', dial: 'midnight', marks: 'glow', hands: 'steel', shape: 'baton', metal: 'steel', strap: 'black' } },
  { id: 'reservoir', name: 'The Reservoir', price: 7200, size: [39.5, 46.4, 26], short: 'Eight sides, case and bracelet in one line', line: 'Still water under brick arches.', dial: 'Bottle green, engraved like rings on water', hands: 'Polished steel', case: 'Eight-sided, brushed steel', strap: 'Steel bracelet',
    look: { case: 'octagon', dial: 'green', marks: 'batons', hands: 'steel', shape: 'dauphine', metal: 'steel', strap: 'bracelet' } },
  { id: 'lamplighter', name: 'The Lamplighter', price: 15900, size: [34, 48.4, 17], short: 'Stepped gold case, shaped like a lantern', line: 'Lamps on wet stone, lit one after another.', dial: 'Cream, figures along the frame', hands: 'Blued steel', case: 'Stepped 18ct yellow gold', strap: 'Dark brown calf',
    look: { case: 'lantern', dial: 'cream', marks: 'deco', hands: 'blue', shape: 'moon', metal: 'gold', strap: 'brown' } },
];
export const measure = ({ size: [w, h], look }) => look.case === 'lantern' ? `${w} by ${h} mm` : `${w} mm`;
export const FIRST = WATCHES[0];
// The space watches: pounds, in the order of LINE.watches, and the two halves of their straps in mm, buckle side first
export const SPACE = { prices: [7900, 7900, 9200, 8400], straps: [75, 115] };

// The bench: work on a watch by any maker
export const BENCH = [
  ['Full service, hand-wound', 280],
  ['Full service, automatic', 340],
  ['Full service, chronograph', 620],
  ['New crystal', 85],
  ['New calf strap, fitted', 95],
];
export const gbp = n => '£' + n.toLocaleString('en-GB');
