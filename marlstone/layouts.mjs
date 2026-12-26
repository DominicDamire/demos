// The four flats, in metres. x runs along the street front, z into the building, outside is z < 0.
// Rooms are the clear floor inside the plaster. The gaps between them are the walls.
// axis is the direction you walk through an opening. at is the wall it crosses. c is its centre along that wall.
export const HEIGHT = 2.7;
export const STOREY = 3.3;
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
// One kind of flat to each part of the tower, smallest at the bottom. The limits are the building's own: the planted floors, 14 and 15 on the east block and 27 and 28 on the west,
// belong to everyone, and above 38 only the west block goes on, with a terrace on each floor for the three-bedroom flat
export const GARDENS = [14, 15, 27, 28];

const door = (axis, at, c, hinge, into, angle = 90, w = 0.84) => ({ axis, at, c, w, h: 2.06, sill: 0, hinge, into, angle });
const entry = (at, c) => ({ axis: 'z', at, c, w: 0.94, h: 2.1, sill: 0, entry: true });
const open = (axis, at, c, w, h = 2.36) => ({ axis, at, c, w, h, sill: 0, open: true });
const glass = (axis, at, c, w) => ({ axis, at, c, w, h: HEIGHT, sill: 0, glaze: true }); // curtain wall, floor to ceiling
// view: where a jump from the plan puts you and what you look at, [x, z, x, z, tilt]. Without one: just inside the door, facing across the room
const room = (id, name, x0, z0, x1, z1, more) => ({ id, name, x0, z0, x1, z1, ...more });


export const FLATS = {
  studio: {
    name: 'Studio', short: 'Studio', size: 39, w: 5.6, d: 7, floors: span(3, 13),
    rooms: [
      room('main', 'Living, kitchen and bed', 0, 0, 5.6, 4.85),
      room('hall', 'Hall', 2.3, 4.95, 4.4, 7, { view: [3.6, 6.6, 3.05, 4.9] }),
      room('bath', 'Shower room', 0, 4.95, 2.2, 7, { wet: true, view: [1.9, 6.5, 0.75, 5.35] }),
      room('store', 'Storage', 4.5, 4.95, 5.6, 7, { dim: 1.3, view: [4.95, 5.5, 5.1, 7] }),
    ],
    openings: [
      door('z', [4.85, 4.95], 2.95, 'lo', 1),
      door('x', [2.2, 2.3], 6.4, 'hi', -1),
      door('x', [4.4, 4.5], 5.6, 'lo', 1, 90, 0.74),
      entry([7, 7.2], 3.5),
      glass('z', [-0.3, 0], 2.8, 5.6),
    ],
    start: [3.3, 6.3, 0],
  },
  'one-bed': {
    name: 'One bedroom', short: '1 bed', size: 52, w: 8, d: 6.5, floors: span(16, 26),
    rooms: [
      room('living', 'Living and kitchen', 0, 0, 4.4, 6.5),
      room('bed', 'Bedroom', 4.5, 0, 8, 3.4),
      room('hall', 'Hall', 4.5, 3.5, 5.75, 6.5, { view: [5.25, 6.1, 4.95, 3.5] }),
      room('store', 'Storage', 5.85, 3.5, 8, 4.4, { dim: 1.3, view: [6.1, 3.95, 8, 3.95] }),
      room('bath', 'Bathroom', 5.85, 4.5, 8, 6.5, { wet: true, view: [6.15, 4.95, 7.25, 6.05] }),
    ],
    openings: [
      door('x', [4.4, 4.5], 4.2, 'lo', -1, 172),
      door('z', [3.4, 3.5], 5.1, 'lo', -1),
      door('x', [5.75, 5.85], 3.95, 'lo', 1, 90, 0.74),
      door('x', [5.75, 5.85], 5.02, 'lo', 1),
      entry([6.5, 6.7], 5.12),
      glass('z', [-0.3, 0], 2.2, 4.4), glass('z', [-0.3, 0], 6.25, 3.5),
    ],
    start: [5.1, 5.6, 0.5],
  },
  'two-bed': {
    name: 'Two bedrooms', short: '2 bed', size: 74, w: 10.6, d: 7, floors: span(29, 38),
    rooms: [
      room('living', 'Living and kitchen', 0, 0, 4.6, 7),
      room('bed', 'Main bedroom', 4.7, 0, 7.7, 3.9),
      room('bed2', 'Second bedroom', 7.8, 0, 10.6, 3.9, { view: [8.6, 3.55, 9.55, 0.9] }),
      room('hall', 'Hall', 4.7, 4, 10.6, 5.05),
      room('lobby', 'Entrance', 4.7, 5.15, 6, 7, { view: [5.1, 6.6, 5.5, 4] }),
      room('bath', 'Bathroom', 6.1, 5.15, 8.4, 7, { wet: true, view: [6.5, 5.5, 8, 6.4] }),
      room('store', 'Storage', 8.5, 5.15, 10.6, 7, { dim: 1.3, view: [8.95, 5.45, 10.1, 7] }),
    ],
    openings: [
      door('x', [4.6, 4.7], 4.5, 'hi', -1, 90),
      door('z', [3.9, 4], 5.25, 'lo', -1),
      door('z', [3.9, 4], 8.35, 'lo', -1),
      door('z', [5.05, 5.15], 6.6, 'lo', 1),
      door('z', [5.05, 5.15], 9, 'lo', 1),
      open('z', [5.05, 5.15], 5.35, 1.3),
      entry([7, 7.2], 5.35),
      glass('z', [-0.3, 0], 2.3, 4.6), glass('x', [-0.3, 0], 4.75, 2.6),
      glass('z', [-0.3, 0], 6.2, 3), glass('z', [-0.3, 0], 9.2, 2.8),
    ],
    start: [5.35, 6.3, 0],
  },
  'three-bed': {
    name: 'Three bedrooms', short: '3 bed', size: 104, w: 13, d: 8, floors: span(39, 42),
    rooms: [
      room('living', 'Living and kitchen', 0, 0, 5.2, 8),
      room('bed', 'Main bedroom', 5.3, 0, 9.3, 4.2),
      room('bed2', 'Second bedroom', 9.4, 0, 13, 4.2),
      room('hall', 'Hall', 5.3, 4.3, 11.7, 5.3),
      room('store', 'Storage', 11.8, 4.3, 13, 5.3, { dim: 1.3, view: [11.86, 4.8, 13, 4.8, -0.5] }),
      room('lobby', 'Entrance', 5.3, 5.4, 6.7, 8, { view: [6.3, 7.5, 5.8, 4.6] }),
      room('bath', 'Bathroom', 6.8, 5.4, 8.7, 8, { wet: true, view: [7.2, 5.75, 8.4, 7] }),
      room('shower', 'Shower room', 8.8, 5.4, 10, 8, { wet: true, dim: 1.8, view: [9.25, 5.7, 9.6, 7.6] }),
      room('bed3', 'Third bedroom', 10.1, 5.4, 13, 8, { view: [10.75, 7.5, 12.4, 6, -0.2] }),
      room('terrace', 'Roof terrace', -3.8, 0, -0.3, 8, { out: true, view: [-1.3, 7.2, -2.7, 1] }),
    ],
    openings: [
      door('x', [5.2, 5.3], 4.8, 'hi', -1, 90),
      door('z', [4.2, 4.3], 5.85, 'lo', -1),
      door('z', [4.2, 4.3], 9.95, 'lo', -1),
      door('x', [11.7, 11.8], 4.8, 'lo', 1, 90, 0.74),
      door('z', [5.3, 5.4], 7.35, 'lo', 1),
      door('z', [5.3, 5.4], 9.35, 'lo', 1, 90, 0.76),
      door('z', [5.3, 5.4], 10.65, 'lo', 1),
      open('z', [5.3, 5.4], 6, 1.4),
      entry([8, 8.2], 6),
      { axis: 'x', at: [-0.3, 0], c: 1.95, w: 3.5, h: 2.6, sill: 0, slide: true },
      glass('z', [-0.3, 0], 2.6, 5.2), glass('z', [-0.3, 0], 7.3, 4), glass('z', [-0.3, 0], 11.2, 3.6),
      glass('x', [13, 13.3], 6.7, 2.6),
    ],
    start: [6, 7.3, 0],
  },
};

export const FLOORS = Object.values(FLATS).flatMap((f) => f.floors); // every floor with flats, from the bottom
export const flatOn = (n) => Object.keys(FLATS).find((id) => FLATS[id].floors.includes(n)); // undefined for the lobby and the gardens
// Neighbours are furnished differently: on odd floors these flats have a second arrangement with colours, light and pictures of its own, <id>-b in furnish.js and in every file name
export const setOf = (id, n) => (['studio', 'one-bed'].includes(id) && n % 2 ? id + '-b' : id);
export const nearest = (n, on = FLOORS) => on.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));

export const area = (f) => f.w * f.d; // gross internal area: rooms plus the partitions, as agents measure it
export const holesOn = (f, r, side) => {
  const x = side === 'w' || side === 'e';
  const p = { n: r.z0, s: r.z1, w: r.x0, e: r.x1 }[side];
  const [a, b] = x ? [r.z0, r.z1] : [r.x0, r.x1];
  return f.openings.filter((o) => (o.axis === 'x') === x && o.at.some((q) => Math.abs(q - p) < 1e-6) && o.c > a && o.c < b);
};
