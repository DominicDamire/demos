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

// The lobby is made, baked and walked like a flat, but it is not for sale: nothing that lists FLATS finds it (finder, lift, prices, plans). `high` is its clear height; without it a set is HEIGHT high.
// Metres of the tower: x = 17 - x, z = 14 - z. Its rooms are one hall (walk.js never hides one), and its glass stands inside the lines of the blades (tower.js, `low`), so no opening is at 0. `out` of a pane is the side the street is on
const bow = (x, z, a0) => [0, 1, 2, 3].map((i) => { const a = a0 + i / 3 * Math.PI / 2; return [x + 2.4 * Math.cos(a), z + 2.4 * Math.sin(a)]; }); // three panels to a corner, as in the tower
export const LOBBY = { columns: [['lounge', 3.93, 3.93], ['lounge', 12.07, 3.93], ['lounge', 3.6, 11], ['lounge', 12.4, 9.5], ['lifts', 21.6, 9.6], ['post', 30.07, 9.93]], // the line of its glass, seen from above
  lounge: [[2.6, 13], [2.6, 12.5], [2.6, 11], [2.6, 9.5], [2.6, 8], [2.6, 6.5], ...bow(5, 5, Math.PI), [6.5, 2.6], [8, 2.6], [9.5, 2.6], ...bow(11, 5, -Math.PI / 2), [13.4, 6.5], [13.4, 8], [13.4, 8.8]],
  lifts: [[20.6, 8.6], [21.8, 8.6], [23, 8.6], [24.5, 8.6], [26, 8.6]], post: [[26, 8.6], [27.5, 8.6], ...bow(29, 11, -Math.PI / 2), [31.4, 12.5], [31.4, 13]],
};
const run = (axis, at, c, w, h = 5.9) => ({ axis, at, c, w, h, sill: 0, glaze: true });
Object.defineProperty(FLATS, 'lobby', { value: {
  name: 'Lobby', short: 'Lobby', size: 175, w: 34, d: 13, high: 5.9, floors: [1], columns: LOBBY.columns, line: [...LOBBY.lounge, [15.15, 8.8], [15.15, 5.75], [18.85, 5.75], [18.85, 8.8], ...LOBBY.lifts, ...LOBBY.post], // line: the edge of its floor, all but the back wall
  rooms: [
    room('reception', 'Reception', 13.4, 8.8, 20.6, 13, { view: [14.5, 9.35, 18.9, 12.6, -0.03] }),
    room('lounge', 'Lounge', 2.6, 2.6, 13.4, 13, { view: [12.2, 11.6, 6.5, 6, -0.04] }),
    room('lifts', 'Lifts', 20.6, 8.6, 26, 13, { view: [21.1, 9.9, 23.3, 13, 0] }),
    room('post', 'Post room', 26, 8.6, 31.4, 13, { view: [26.4, 11.6, 30, 9.6, -0.04] }),
    room('doors', 'Entrance', 15.2, 5.8, 18.8, 8.7, { porch: true, view: [17, 6.4, 17, 13, 0] }),
  ],
  openings: [
    run('z', [5.7, 5.8], 17, 3.6, 3.3),
    open('z', [8.7, 8.8], 17, 1.64, 3.1),
    open('x', [13.4, 13.4], 10.9, 4.2, 5.9), open('x', [20.6, 20.6], 10.9, 4.2, 5.9), open('x', [26, 26], 10.8, 4.4, 5.9),
    run('z', [2.5, 2.6], 8, 6), run('x', [2.5, 2.6], 9, 8), run('x', [13.4, 13.5], 6.9, 3.8),
    run('z', [8.7, 8.8], 14.32, 1.84), run('z', [8.7, 8.8], 19.68, 1.84),
    run('z', [8.5, 8.6], 23.3, 5.4), run('z', [8.5, 8.6], 27.5, 3), run('x', [31.4, 31.5], 12, 2),
  ],
  start: [14.5, 9.3, -2.42],
} });

// The playground is a place like the lobby, but under the open sky and made by code (playground.js): no walls, no windows, no pictures of its own. box: what has to be seen of it from above, its middle is 0, 0 and z is south. yard.js walks in it
Object.defineProperty(FLATS, 'playground', { value: { name: 'Playground', short: 'Playground', size: 471, w: 30, d: 20, high: 2.6, open: true, box: { x0: -15.6, x1: 15.6, z0: -10.6, z1: 10.6 }, floors: [0], rooms: [], openings: [] } });

// A sky garden is the free end of a block, round the corners and open to the air, two storeys high. There are two and they are the same room: the north end of the taller block (27) is the south end of the shorter one (14) turned half round.
// Metres: x along the edge, 0 at the left corner as you look out, z from the edge into the building. skyEdge: a line d metres inside that edge, from the back wall round to the back wall
export const SKYROOM = { w: 16, d: 10, r: 5, bed: 0.8, rail: 0.86, high: 6.2, mid: 2.93, ledge: 1.8, columns: [[5, 1.5], [11, 1.5], [2.53, 2.53], [13.47, 2.53], [1.5, 5], [14.5, 5]] }; // bed: how wide the planted trough at the edge is, mid: the underside of the planted ledge over it. All as tower.js draws it
export const skyEdge = (d, n = 8) => { const { w, r, d: back } = SKYROOM, q = r - d, arc = (x, a) => Array.from({ length: n + 1 }, (_, i) => { const t = a + i / n * Math.PI / 2; return [x + q * Math.cos(t), r + q * Math.sin(t)]; }); return [[d, back], ...arc(r, Math.PI), ...arc(w - r, -Math.PI / 2), [w - d, back]]; };
{ const { w, d, rail: e, high, columns } = SKYROOM, a = 5.2, b = 10.8, x = w - e;
  Object.defineProperty(FLATS, 'garden', { value: {
    name: 'Sky garden', short: 'Garden', size: 123 /* inside the rail: data.mjs checks it */, w, d, high, floors: GARDENS.filter((n) => !GARDENS.includes(n - 1)), columns: columns.map(([x, z]) => [x < a ? 'benches' : x > b ? 'trees' : 'table', x, z]), line: skyEdge(0),
    rooms: [
      room('table', 'Long table', a, e, b, d, { view: [8, 8.7, 8, 0, -0.07] }),
      room('benches', 'Benches', e, e, a, d, { view: [4.7, 8.6, 1.6, 2.2, -0.05] }),
      room('trees', 'Trees', b, e, x, d, { view: [11.2, 8.7, 14.2, 2.4, -0.02] }),
    ],
    openings: [run('z', [0, e], w / 2, 10), run('x', [0, e], 7.2, 5), run('x', [x, w], 7.2, 5), open('x', [a, a], 5.6, 8.6, high), open('x', [b, b], 5.6, 8.6, high)],
    start: [8, 8.7, 0],
  } }); }

export const FLOORS = Object.values(FLATS).flatMap((f) => f.floors); // every floor with flats, from the bottom
export const flatOn = (n) => Object.keys(FLATS).find((id) => FLATS[id].floors.includes(n)); // undefined for what everybody shares
// Neighbours are furnished differently: on odd floors these flats have a second arrangement with colours, light and pictures of its own, <id>-b in furnish.js and in every file name
export const setOf = (id, n) => (['studio', 'one-bed'].includes(id) && n % 2 ? id + '-b' : id);
export const pageOf = (id, n) => setOf(id, n) + (id === 'garden' && n !== FLATS.garden.floors[0] ? '-' + n : ''); // what walk.html has to be loaded anew for: the two gardens are one set, but they look out of opposite ends of the tower, and the shadows of the town are worked out once
export const frontOf = (f) => f.openings.find((o) => o.glaze && o.axis === 'z' && (f.high || o.at[0] < 0.01) && o.c > f.rooms[0].x0 && o.c < f.rooms[0].x1); // the glass you come in through: the main room's, or the doors of the lobby
export const nearest = (n, on = FLOORS) => on.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a));

export const area = (f) => f.w * f.d; // gross internal area: rooms plus the partitions, as agents measure it
export const holesOn = (f, r, side) => {
  const x = side === 'w' || side === 'e';
  const p = { n: r.z0, s: r.z1, w: r.x0, e: r.x1 }[side];
  const [a, b] = x ? [r.z0, r.z1] : [r.x0, r.x1];
  return f.openings.filter((o) => (o.axis === 'x') === x && o.at.some((q) => Math.abs(q - p) < 1e-6) && o.c > a && o.c < b);
};
