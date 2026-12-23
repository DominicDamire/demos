// Everything the site states, once: facts, prices, words about the watches. build.mjs and home.js read it, no number is repeated elsewhere.
export const SHOP = {
  name: 'Wrenfold', street: '6 Pinwheel Yard', area: 'Clerkenwell, London EC1', phone: '020 7946 0417', // 020 7946 0xxx is Ofcom's range for drama, nobody has this number
  hours: 'Wednesday to Saturday, 11am to 6pm',
};

// One movement and one case size for every watch. Millimetres, beats an hour, hours, metres, rubies
export const WATCH = { across: 38, lugs: 46, strap: 20, movement: 30, beats: 18000, going: 48, water: 50, jewels: 17 };

// The watches for sale. look: what watch.js draws, the names are in LOOKS there
export const WATCHES = [
  { id: 'yard', name: 'The Yard', price: 6800, short: 'Silver dial, blued leaf hands', line: 'Morning light on brushed steel.', dial: 'Silver, printed figures', hands: 'Blued steel', case: 'Steel', strap: 'Chestnut calf',
    look: { dial: 'silver', marks: 'figures', hands: 'blue', shape: 'leaf', metal: 'steel', bezel: 'smooth', crown: 'plain', strap: 'chestnut' } },
  { id: 'night-post', name: 'The Night Post', price: 7200, short: 'Midnight dial, coin-edge bezel', line: 'The colour of the tunnel under the sorting office.', dial: 'Midnight blue, steel batons', hands: 'Polished steel', case: 'Steel', strap: 'Black calf',
    look: { dial: 'midnight', marks: 'batons', hands: 'steel', shape: 'baton', metal: 'steel', bezel: 'notched', crown: 'plain', strap: 'black' } },
  { id: 'reservoir', name: 'The Reservoir', price: 7200, short: 'Green dial, broad steel bezel', line: 'Still water under brick arches.', dial: 'Bottle green, engraved like rings on water', hands: 'Polished steel', case: 'Steel', strap: 'Steel bracelet',
    look: { dial: 'green', marks: 'figures', hands: 'steel', shape: 'dauphine', metal: 'steel', bezel: 'broad', crown: 'plain', strap: 'bracelet' } },
  { id: 'lamplighter', name: 'The Lamplighter', price: 15900, short: 'Cream dial, fluted gold bezel', line: 'Opal globes, lit one after another.', dial: 'Cream, gold batons', hands: 'Blued steel', case: '18ct yellow gold', strap: 'Dark brown calf',
    look: { dial: 'cream', marks: 'batons', hands: 'blue', shape: 'moon', metal: 'gold', bezel: 'fluted', crown: 'onion', strap: 'brown' } },
];
export const FIRST = WATCHES[0];

// The bench: work on a watch by any maker
export const BENCH = [
  ['Full service, hand-wound', 280],
  ['Full service, automatic', 340],
  ['Full service, chronograph', 620],
  ['New crystal', 85],
  ['New calf strap, fitted', 95],
];
export const gbp = n => '£' + n.toLocaleString('en-GB');
