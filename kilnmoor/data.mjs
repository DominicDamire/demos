// Everything the studio knows, once. Used by build.mjs (the page), pot.js (outlines and glazes) and home.js (the strip).

export const SHOP = {
  name: 'Kilnmoor', street: '14 Saggar Yard', area: 'Burslem, Stoke-on-Trent', phone: '01632 960173', // 01632 960xxx is Ofcom's range for drama, nobody has this number
  hours: 'Thursday to Sunday, 10am to 4pm', open: [4, 5, 6, 0], from: '10am', to: '4pm', // days: 0 is Sunday
};

// Outlines of the fired pots in centimetres, [radius, height], from the foot to the lip. wall: how thick. line: where the glaze stops
export const SHAPES = {
  vase: { name: 'Shoulder vase', wall: 0.6, line: 1.7, out: [[4.7, 0.2], [5.2, 1.4], [6.5, 6], [8.2, 12.5], [9.1, 18], [8.7, 22], [6.5, 25], [4.1, 26.8], [3.35, 28], [3.55, 29.1], [4.35, 30]] },
  bottle: { name: 'Long-necked bottle', wall: 0.5, line: 1.4, out: [[3.8, 0.2], [4.5, 1.4], [6.3, 4.6], [7, 8], [6, 11.6], [3.5, 14.6], [2.1, 17.6], [1.75, 21], [1.9, 23.4], [2.7, 25]] },
  bowl: { name: 'Wide bowl', wall: 0.55, line: 1.5, out: [[4, 0.2], [4.1, 1.2], [6.2, 2.2], [9.2, 4.6], [11.2, 7.4], [12.2, 10]] },
  beaker: { name: 'Beaker', wall: 0.4, line: 1.3, out: [[2.9, 0.2], [3.1, 1.1], [3.9, 2.4], [4.2, 5], [4.1, 7.6], [4.35, 10]] },
  jar: { name: 'Round jar', wall: 0.55, line: 1.6, out: [[4.6, 0.2], [5.2, 1.4], [8, 4.4], [9.6, 9], [9, 13.4], [6.8, 16.2], [5.5, 17.2], [5.5, 18.2], [5.9, 19]] },
};
export const heightOf = shape => SHAPES[shape].out.at(-1)[1];

// raw: the powder before the fire, powder: its colour in words. deep, mid, thin: the glass where it pools, where it lies even, where it breaks over an edge. milk: the cloudy streaks, and how many. craze, ran, breaks: a net of fine cracks, ash that ran down in rivulets, rust on every ridge
export const GLAZES = {
  blue: { name: 'Night blue', word: 'blue', raw: '#aea4b0', powder: 'lilac', deep: '#04152e', mid: '#0f3d6c', thin: '#8c4a20', milk: '#4b8db3', cloud: 0.36, chip: '#124570' },
  tenmoku: { name: 'Tenmoku', word: 'tenmoku', raw: '#9c7a6b', powder: 'pinkish brown', deep: '#040303', mid: '#130806', thin: '#94400f', milk: '#3a1509', cloud: 0.18, breaks: 1, chip: '#21100a' },
  celadon: { name: 'Celadon', word: 'celadon', raw: '#b7b8b4', powder: 'pale grey', deep: '#3a5548', mid: '#84907f', thin: '#a3a390', milk: '#98a494', cloud: 0, craze: 1, chip: '#93a596' },
  ash: { name: 'Ash white', word: 'white', raw: '#cbbfae', powder: 'cream', deep: '#8f8468', mid: '#c6b8a1', thin: '#8a5530', milk: '#d8cebd', cloud: 0.35, ran: 1, chip: '#dcd5c2' },
};
export const FIRST = { shape: 'vase', glaze: 'blue' };

// On the shelf. The outline and the glaze make the picture, so the words always match it
export const PIECES = [
  { id: 'vase', shape: 'vase', glaze: 'blue', price: 165 },
  { id: 'bowl', shape: 'bowl', glaze: 'celadon', price: 74 },
  { id: 'bottle', shape: 'bottle', glaze: 'tenmoku', price: 110 },
  { id: 'beaker', shape: 'beaker', glaze: 'ash', price: 26 },
  { id: 'jar', shape: 'jar', glaze: 'tenmoku', price: 128 },
];

// The vase as it is made: how much bigger than the fired one it stands, and what the strip says. Stoneware loses 10 to 13 % of its size on the way
export const WET = 1.13, LEATHER = 1.08, DRY = 1.065, BISQUE = 1.06;
export const CLAY_KG = 3;
export const MAKING = [ // [from which p of pot.making(), words, size]
  [0, '', 1], [0.5, `${CLAY_KG} kg of wet clay`], [1.5, 'Centred and opened'], [2.5, 'Thrown, still wet', WET], [3.7, 'Leather-hard', LEATHER], [4.3, 'Bone dry', DRY],
  [4.62, 'In the first firing', DRY], [4.95, 'Fired once', BISQUE], [5.5, 'Raw glaze', BISQUE], [6.45, 'In the glaze kiln', 1], [7.5, '', 1],
];

export const CLASSES = [
  ['Two hours on the wheel', 'For a first go. You keep one pot and we glaze it for you.', 48],
  ['Six Thursday evenings', 'Throwing, trimming and glazing, from the first lump to the last firing.', 210],
  ['Open wheel, half a day', 'For people who can already centre. Clay and firing are included.', 35],
];

export const gbp = n => '£' + Math.round(n).toLocaleString('en-GB');
export const potName = ({ shape, glaze }) => `${GLAZES[glaze].name} ${SHAPES[shape].name.toLowerCase()}`;
export const WIDE = { vase: 26, bowl: 32, bottle: 22, beaker: 17, jar: 28 }, TALL = 34; // centimetres of shelf in each picture: all at one scale
