// Cindermill Wharf: everything the pages know. Metres, pounds, floors. The drawings, the lists and the sums all read this.

// ---- Photographs ----------------------------------------------------------------------------------------------
// When a photograph arrives: python3 tools/cut.py photos DIR, then add its name to READY. That is all.
const READY = 'living kitchen bedroom bathroom balcony hall roof yard creek brick'.split(' ');
// name: [what the photograph shows, what the stand-in crop shows before that]
const PHOTOS = {
  living: ['The living room in the morning: bare brick round the window, an armchair and a low table', 'The living room of flat 501 at dusk, with the creek in the window'],
  kitchen: ['The kitchen counter, cut bread and a running tap', 'A low oak cabinet under the window with two mugs and a newspaper'],
  bedroom: ['A bedroom with rain on the window', 'An armchair in the corner with a coat over it'],
  bathroom: ['Green tiles and a steamed mirror', 'A lamp against the bare brick wall'],
  balcony: ['The iron balcony with tomato plants in the evening', 'The corner balcony of flat 501, lit from inside'],
  hall: ['The shared entrance: brick, brass letterboxes and a wet bicycle', 'The foot of the building, where the entrance is, seen from the creek'],
  roof: ['The roof garden in wind, with long grass in raised beds', 'The city behind the railway arches, from the fifth floor'],
  yard: ['The yard from above at noon, with three benches and two birches', 'The creek wall and the old workshops next door, from the fifth floor'],
  creek: ['Deptford Creek at low tide with boats on the mud', 'Two boats on the mud at low tide, from the fifth floor'],
  brick: ['The brickwork and a window corner in hard sun', 'The old warehouses behind the building'],
};
export const photo = (n) => READY.includes(n) ? { src: `img/photos/${n}.webp`, alt: PHOTOS[n][0] } : { src: `img/stand/${n}.webp`, alt: PHOTOS[n][1] };

// ---- The four kinds of flat -----------------------------------------------------------------------------------
// Plans are drawn with the window wall on top. Rooms are [key, name, x, y, width, depth] from wall middle to wall middle;
// they fill the flat exactly (tools/check.mjs adds them up). Windows are [x, width, sill, head, kind] along the window wall.
// Doors are [x, y, way the wall runs, width, hinge at the start?, which side it opens to].
export const TYPES = {
  skiff: { name: 'Skiff', beds: 0, side: 'street', end: 3, w: 4.75, d: 8.2, base: 335000, step: 5000, left: 'ssffsrff',
    what: 'One room with two tall windows, a shower room and a store you can stand up in. It has no balcony.',
    rooms: [['main', 'Living, kitchen, bed', 0, 0, 4.75, 5.6], ['shower', 'Shower room', 0, 5.6, 2.1, 2.6], ['hall', 'Hall', 2.1, 5.6, 1.45, 2.6], ['store', 'Store', 3.55, 5.6, 1.2, 2.6]],
    windows: [[.55, 1.35, .3, 2.5], [2.85, 1.35, .3, 2.5]], side_windows: [],
    doors: [[2.37, 8.2, 'h', .9, 1, -1, 'entry'], [2.42, 5.6, 'h', .8, 1, -1], [2.1, 5.8, 'v', .7, 1, -1], [3.55, 5.8, 'v', .7, 1, 1]],
    things: [['bed', .25, .35, 1.4, 1.95, 'l'], ['sofa', 2.2, 2.75, 1.75, .8, 'd'], ['table', 3.35, .5, .75, .75], ['counter', 4.1, 2.75, .6, 2.7], ['hob', 4.1, 4.35, .6, .6], ['sink', 4.1, 3.2, .6, .6], ['showertray', .08, 7.27, .85, .85], ['wc', 1.35, 7.5, .4, .6], ['basin', .08, 5.95, .42, .55], ['washer', 4.05, 7.45, .6, .6]] },
  wherry: { name: 'Wherry', beds: 1, side: 'creek', end: 2, w: 6.7, d: 7.6, base: 428000, step: 8000, left: 'sfsfrsff',
    what: 'A bedroom and a long living room, both on the creek. The kitchen is at the back of the living room, away from the window.',
    rooms: [['main', 'Living and kitchen', 0, 0, 3.8, 7.6], ['bed1', 'Bedroom', 3.8, 0, 2.9, 4.3], ['hall', 'Hall', 3.8, 4.3, 1.2, 3.3], ['store', 'Store', 5, 4.3, 1.7, 1.1], ['bath', 'Bathroom', 5, 5.4, 1.7, 2.2]],
    windows: [[.8, 2.2, 0, 2.5, 'door'], [4.55, 1.35, .3, 2.5]], side_windows: [], balcony: [.5, -1.2, 2.8, 1.2],
    doors: [[3.95, 7.6, 'h', .9, 1, -1, 'entry'], [4.02, 4.3, 'h', .8, 1, -1], [3.8, 4.55, 'v', .8, 1, -1], [5, 4.48, 'v', .7, 1, 1], [5, 5.65, 'v', .7, 1, 1]],
    things: [['sofa', .12, 1.3, .85, 1.9, 'l'], ['rug', 1.2, 1.2, 1.7, 2.1], ['table', 1.4, 4.45, 1.3, .8], ['counter', .06, 5.1, .6, 2.44], ['counter', .66, 6.94, 2.1, .6], ['hob', .06, 5.6, .6, .6], ['sink', 1.2, 6.94, .7, .6], ['bed', 5.1, 2.15, 1.5, 2, 'd'], ['tub', 5.08, 6.82, 1.55, .7], ['wc', 6.02, 6.1, .6, .4], ['basin', 6.2, 5.48, .42, .5], ['washer', 6.02, 4.5, .6, .6]] },
  lighter: { name: 'Lighter', beds: 2, side: 'creek', end: 1, w: 9.45, d: 7.6, cut: [0, 0, 2.4, 2.1], base: 565000, step: 9000, left: 'ssrsffrf',
    what: 'The corner flat. The big window is in the living room, and the kitchen opens on to a balcony cut into the corner of the building.',
    rooms: [['main', 'Living room', 2.4, 0, 4.2, 4.6], ['kitchen', 'Kitchen', 0, 2.1, 2.4, 2.5], ['bed1', 'Bedroom one', 6.6, 0, 2.85, 4.6], ['bed2', 'Bedroom two', 0, 4.6, 3.1, 3], ['hall', 'Hall', 3.1, 4.6, 4.6, 1.1], ['hall', '', 3.1, 5.7, 1.3, 1.9], ['bath', 'Bathroom', 4.4, 5.7, 2, 1.9], ['shower', 'Shower', 6.4, 5.7, 1.3, 1.9], ['store', 'Store', 7.7, 4.6, 1.75, 3]],
    joins: [[2.4, 2.1, 4.6]], windows: [[3.1, 2.9, .5, 2.4, 'big'], [7.35, 1.35, .3, 2.5]], side_windows: [['l', 5.3, 1.35]], balcony: [0, 0, 2.4, 2.1],
    doors: [[3.3, 7.6, 'h', .9, 1, -1, 'entry'], [5.5, 4.6, 'h', .8, 1, -1], [6.75, 4.6, 'h', .8, 1, -1], [3.1, 4.78, 'v', .8, 1, -1], [4.55, 5.7, 'h', .7, 1, 1], [6.55, 5.7, 'h', .7, 1, 1], [7.7, 4.78, 'v', .7, 1, 1]],
    things: [['cabinet', 3.75, .25, 1.6, .42], ['chair', 5.6, .5, .7, .7], ['sofa', 3.5, 3.1, 1.9, .85, 'd'], ['rug', 3.2, 1.1, 2.6, 1.8], ['counter', .06, 2.45, .6, 2.1], ['hob', .06, 2.65, .6, .6], ['sink', .06, 3.65, .6, .6], ['table', 1.25, 2.95, .8, 1.25], ['bed', 7.8, 1.9, 1.5, 2, 'd'], ['bed', .12, 6.35, 1.95, .95, 'l'], ['tub', 4.5, 6.82, 1.8, .7], ['wc', 5.3, 5.78, .4, .6], ['basin', 5.85, 5.78, .45, .42], ['showertray', 6.5, 6.6, .9, .9], ['washer', 8.75, 6.9, .6, .6]] },
  barge: { name: 'Barge', beds: 3, side: 'street', end: 4, w: 11.4, d: 8.2, base: 690000, step: 10000, left: 'sfrfsffs',
    what: 'Three bedrooms in a row along the street, and a living room with windows on two sides. The largest flat on each floor.',
    rooms: [['main', 'Living and kitchen', 7.55, 0, 3.85, 8.2], ['bed1', 'Bedroom one', 4.75, 0, 2.8, 4.45], ['bed2', 'Bedroom two', 2.15, 0, 2.6, 4.45], ['bed3', 'Bedroom three', 0, 0, 2.15, 4.45], ['hall', 'Hall', 0, 4.45, 7.55, 1.2], ['hall', '', 6.05, 5.65, 1.5, 2.55], ['bath', 'Bathroom', 3.55, 5.65, 2.5, 2.55], ['shower', 'Shower', 1.75, 5.65, 1.8, 2.55], ['store', 'Store', 0, 5.65, 1.75, 2.55]],
    windows: [[.4, 1.35, .3, 2.5], [2.75, 1.35, .3, 2.5], [5.45, 1.35, .3, 2.5], [8.35, 2.2, 0, 2.5, 'door']], side_windows: [['r', 1.9, 1.35], ['r', 5.2, 1.35]], balcony: [8, -1.2, 2.9, 1.2],
    doors: [[6.32, 8.2, 'h', .9, 1, -1, 'entry'], [7.55, 4.62, 'v', .8, 1, 1], [6.55, 4.45, 'h', .8, 1, -1], [3.85, 4.45, 'h', .8, 1, -1], [1.25, 4.45, 'h', .8, 1, -1], [4.95, 5.65, 'h', .7, 1, 1], [2.75, 5.65, 'h', .7, 1, 1], [.9, 5.65, 'h', .7, 1, 1]],
    things: [['sofa', 7.7, 1.3, .85, 2, 'l'], ['rug', 8.75, 1.3, 1.6, 2.1], ['table', 8.9, 4.4, 1, 1.7], ['counter', 8.2, 7.54, 3.14, .6], ['counter', 10.74, 6.7, .6, .84], ['hob', 9.1, 7.54, .6, .6], ['sink', 10, 7.54, .7, .6], ['bed', 4.95, 2.0, 1.5, 2, 'd'], ['bed', 2.35, 2.0, 1.4, 1.95, 'd'], ['bed', .1, 1.9, .95, 1.95, 'd'], ['tub', 3.65, 7.42, 1.75, .7], ['wc', 3.65, 6.5, .6, .4], ['basin', 3.65, 5.78, .42, .55], ['showertray', 1.85, 7.2, .95, .95], ['wc', 2.95, 7.5, .4, .6], ['washer', .1, 7.5, .6, .6]] },
};
for (const id in TYPES) {
  const t = TYPES[id]; t.id = id;
  t.area = t.w * t.d - (t.cut ? t.cut[2] * t.cut[3] : 0);            // floor inside the outer walls, balcony not counted
  t.m2 = Math.round(t.area);
  t.said = ['Studio', 'One bedroom', 'Two bedrooms', 'Three bedrooms'][t.beds];
}

// ---- The thirty-two flats ------------------------------------------------------------------------------------
export const FLOORS = 8, WALL = .25, WIDTH = TYPES.lighter.w + TYPES.wherry.w + WALL;
export const ORDER = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];
const STATUS = { f: 'free', r: 'reserved', s: 'sold' };
export const FLATS = [];
for (let floor = FLOORS; floor; floor--) for (const t of Object.values(TYPES).sort((a, b) => a.end - b.end))
  FLATS.push({ id: String(floor * 100 + t.end), floor, type: t, side: t.side, beds: t.beds, price: t.base + t.step * (floor - 1), status: STATUS[t.left[floor - 1]] });
export const LIT = '501';                                              // the window one flies in through
export const flat = (id) => FLATS.find((f) => f.id === String(id));
export const count = (s) => FLATS.filter((f) => f.status === s).length;
export const match = (f, { floor, beds, max, side, free }) =>
  (!floor || f.floor === +floor) && (beds === '' || beds == null || f.beds === +beds) && (!max || f.price <= +max) && (!side || f.side === side) && (!free || f.status === 'free');

// ---- Money ---------------------------------------------------------------------------------------------------
export const SERVICE = 46;                                             // pounds for a square metre for a year
export const pounds = (n, pence) => '£' + n.toLocaleString('en-GB', pence ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 });
const round = (n) => Math.round(n * 100) / 100;
export function monthly({ price, deposit, rate, years, m2, service = SERVICE }) {
  const down = round(price * deposit / 100), loan = round(price - down), r = rate / 1200, n = years * 12;
  const mortgage = round(r ? loan * r / (1 - (1 + r) ** -n) : loan / n), charge = round(m2 * service / 12);
  return { down, loan, n, mortgage, charge, interest: round(loan * r), total: round(mortgage + charge) };
}
// Stamp duty in England on an only home, as shown on gov.uk in December 2026
export function stampDuty(price, first) {
  const bands = first && price <= 500000 ? [[300000, 0], [500000, 5]] : [[125000, 0], [250000, 2], [925000, 5], [1500000, 10], [Infinity, 12]];
  let from = 0, sum = 0; for (const [to, pc] of bands) { if (price > from) sum += (Math.min(price, to) - from) * pc / 100; from = to; }
  return sum;
}

// ---- Walks ---------------------------------------------------------------------------------------------------
// Metres and seconds were looked up once, in December 2026, on OpenStreetMap's walking route from the west end of the
// Ha'penny Hatch footbridge. Minutes are always rounded up. The last part is the way the line takes on the drawn map.
const A = [51.4781, -.0207], HATCH = [51.4781, -.0176];
export const HOME = [51.4785, -.0211];
export const WALKS = [
  ['high', 'Deptford High Street', 'Street market and shops', 441, 353, 51.4775, -.0257, [A, [51.4776, -.0232]]],
  ['greenwich', 'Greenwich station', 'Trains and DLR', 622, 500, 51.4781, -.0143, [A, HATCH, [51.4774, -.0175], [51.4767, -.0168]]],
  ['bridge', 'Deptford Bridge', 'DLR', 639, 512, 51.47416, -.02239, [A, [51.4776, -.0232], [51.4745, -.0232]]],
  ['deptford', 'Deptford station', 'Trains', 798, 638, 51.47898, -.02664, [A, [51.4776, -.0232], [51.4775, -.0257]]],
  ['cutty', 'Cutty Sark', 'DLR, and the ship just after it', 1026, 821, 51.4819, -.0107, [A, HATCH, [51.4786, -.0176], [51.4792, -.0172], [51.4813, -.0148]]],
  ['market', 'Greenwich Market', 'Covered market', 1124, 901, 51.4815, -.0091, [A, HATCH, [51.4786, -.0176], [51.4792, -.0172], [51.4813, -.0148], [51.4819, -.0107]]],
  ['park', 'Greenwich Park', 'The gate at the foot of the hill', 1305, 1044, 51.4801, -.0063, [A, HATCH, [51.4774, -.0175], [51.4767, -.0168], [51.4779, -.0143], [51.4797, -.0113]]],
].map(([id, name, kind, m, s, lat, lon, via]) => ({ id, name, kind, m, min: Math.ceil(s / 60), at: [lat, lon], way: [HOME, ...via, [lat, lon]] }));

// ---- Viewings ------------------------------------------------------------------------------------------------
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const day = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const long = (s) => day(s).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
// Thursday to Sunday. Thursdays run late, so one can see the creek get dark. Which times have gone is made up, but always the same.
export function times(s) {
  const d = day(s), w = d.getDay(); if ([1, 2, 3].includes(w) || (d.getMonth() === 11 && d.getDate() > 23) || (d.getMonth() === 0 && d.getDate() === 1)) return [];
  const all = w === 4 ? [12, 13, 14, 15, 16, 17, 18, 19] : w === 0 ? [11, 12, 13, 14, 15] : [10, 11, 12, 13, 14, 15, 16];
  return all.map((h) => ({ at: `${h}:00`, gone: (d.getDate() * 7 + h * 5 + d.getMonth() * 3) % 4 === 0 }));
}
