// Everything the site knows, once. Prices are invented. Checked by: node data.mjs
export const SITE = { name: 'Marlstone Rise', builder: 'Hallam & Pike', street: 'Great Jackson Street', area: 'Manchester', phone: '0161 496 0142' }; // 0161 496 0xxx is Ofcom's range for drama

// Sizes, floors and plans come from layouts.mjs, the same rooms you walk through, so the two cannot drift apart
import { FLATS as PLANS, FLOORS, GARDENS, SKYROOM, flatOn, setOf, pageOf, nearest } from './layouts.mjs';
export { FLOORS, GARDENS, flatOn, setOf, pageOf, nearest };
// from: price on the lowest floor it is on. step: added for every floor above that
const flat = (id, more) => ({ name: PLANS[id].name, short: PLANS[id].short, area: PLANS[id].size, floors: PLANS[id].floors, plan: PLANS[id], ...more });
export const FLATS = {
  studio: flat('studio', { from: 236000, step: 2400, aspect: 'Faces north-west' }),
  'one-bed': flat('one-bed', { from: 362000, step: 3400, aspect: 'Faces south-east' }),
  'two-bed': flat('two-bed', { from: 587000, step: 5200, aspect: 'South-east and south-west' }),
  'three-bed': flat('three-bed', { from: 1290000, step: 45000, aspect: 'South-east and north-east, terrace' }),
};
// What everybody who lives here shares. It lights, opens and is walked through like a flat, but it has no price and is in no count: whatever lists FLATS or FLOORS leaves it out. floors: the storeys it fills. Storeys that follow each other are one level: lit together, and called by the lowest of them. The garden is two such levels, 14 and 27
export const SHARED = { playground: flat('playground', { aspect: 'Shared by all residents' }), lobby: flat('lobby', { floors: [1, 2], aspect: 'Shared by all residents' }), garden: flat('garden', { floors: [...GARDENS], aspect: 'Shared by all residents' }) }; // 0: on the ground beside the tower
export const placeOn = n => flatOn(n) || Object.keys(SHARED).find(id => SHARED[id].floors.includes(n)); // what you can go into on that storey
export const footOf = n => { while (SHARED[placeOn(n)] && placeOn(n - 1) === placeOn(n)) n--; return n; };
// A plain description of the tower as drawn in tower.js, plus what a flat comes with. No claims, no ratings
export const SPEC = [
  ['Front', 'Glass panels one storey high and 1.5 metres wide, with slim warm grey fins at every third joint.'],
  ['Shape', 'Two slim blocks with rounded corners, 42 and 38 floors, joined by a narrow glass link.'],
  ['Frame', 'Reinforced concrete on forty-eight piles, with the lifts and stairs in the core.'],
  ['Height', '151.6 metres to the tip of the crown. Each storey is 3.3 metres from floor to floor.'],
  ['Floors', 'Engineered oak in living rooms and bedrooms, porcelain tile in bathrooms.'],
  ['Kitchens', 'Oven, induction hob, extractor, fridge freezer and dishwasher, all fitted.'],
  ['Heating', 'Underfloor heating and hot water from heat pumps in the crown.'],
  ['Outside', 'Open planted sky gardens, two storeys high, round the shorter block at floor 14 and the taller at 27, a garden on the shorter roof, and a terrace with every three-bedroom flat.'],
];
export const floorsOf = id => `${FLATS[id].floors[0]} to ${FLATS[id].floors.at(-1)}`;
export const priceOf = (id, floor) => { const f = FLATS[id]; return f.floors.includes(floor) ? f.from + f.step * (floor - f.floors[0]) : null; };
export const SKY = GARDENS.filter(n => !GARDENS.includes(n - 1)).map(n => [n, n + 1]); // the gardens, two storeys each: bottom and top floor
export const walkLink = (id, floor) => `walk.html?flat=${id}&floor=${floor}`;
export const gbp = n => '£' + n.toLocaleString('en-GB');

if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('data.mjs')) {
  const ok = (x, m) => { if (!x) throw Error(m); };
  for (const [id, f] of Object.entries(FLATS)) {
    ok(Math.abs(f.plan.w * f.plan.d - f.area) < 0.6, `${id}: outline is ${f.plan.w * f.plan.d} m2, not ${f.area}`);
    f.floors.slice(1).forEach(n => ok(priceOf(id, n) > priceOf(id, n - 1), `${id}: price does not rise`));
  }
  // one kind of flat to a floor, in unbroken parts from the bottom, with the gardens left out
  ok(Object.keys(FLATS).map(floorsOf).join() === '3 to 13,16 to 26,29 to 38,39 to 42', 'the four parts of the tower');
  for (let n = 1; n <= 43; n++) { const on = Object.keys(FLATS).filter(id => FLATS[id].floors.includes(n)); ok(on.length === (n > 2 && n < 43 && !GARDENS.includes(n) ? 1 : 0) && on[0] === flatOn(n), `floor ${n} has ${on.length} kinds of flat`); }
  FLOORS.slice(1).forEach((n, i) => ok(priceOf(flatOn(n), n) > priceOf(flatOn(FLOORS[i]), FLOORS[i]), `floor ${n} is not dearer than the one below`));
  ok(priceOf('two-bed', 24) === null && priceOf('one-bed', 24) === 389200 && nearest(14) === 13 && nearest(15) === 16 && nearest(24, FLATS['three-bed'].floors) === 39, 'prices and nearest floors');
  ok(SKY.flat().join() === GARDENS.join(), 'every garden floor belongs to a garden');
  ok(placeOn(0) === 'playground' && footOf(0) === 0 && placeOn(null) === undefined && footOf(null) === null && Math.abs(SHARED.playground.area - Math.PI * 15 * 10) < 1, 'the playground is not the place on the ground');
  ok(placeOn(1) === 'lobby' && placeOn(2) === 'lobby' && footOf(2) === 1 && footOf(3) === 3 && placeOn(3) === 'studio' && !FLOORS.includes(1), 'the lobby is one level, and not a flat');
  ok(SKY.every(([a, b]) => placeOn(a) === 'garden' && placeOn(b) === 'garden' && footOf(a) === a && footOf(b) === a && !FLOORS.includes(a) && placeOn(a - 1) !== 'garden' && placeOn(b + 1) !== 'garden') && footOf(29) === 29 && SKY.map(s => s[0]).join() === PLANS.garden.floors.join(), 'a garden is two levels you can go into, and not a flat');
  { const e = SKYROOM.rail, q = SKYROOM.r - e; ok(Math.abs(SHARED.garden.area - ((SKYROOM.w - 2 * e) * (SKYROOM.d - e) - 2 * (1 - Math.PI / 4) * q * q)) < 1, 'the size of the garden is not that of its deck'); }
  console.log('data ok');
}
