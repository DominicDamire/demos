// Everything the site knows, once. Prices are invented. Checked by: node data.mjs
export const SITE = { name: 'Marlstone Rise', builder: 'Hallam & Pike', street: 'Great Jackson Street', area: 'Manchester', phone: '0161 496 0142' }; // 0161 496 0xxx is Ofcom's range for drama

// Sizes, floors and plans come from layouts.mjs, the same rooms you walk through, so the two cannot drift apart
import { FLATS as PLANS, FLOORS } from './layouts.mjs';
export { FLOORS }; // 3 to 42; the lobby takes the first two
// from: price on the lowest floor it is on. step: added for every floor above that
const flat = (id, more) => ({ name: PLANS[id].name, area: PLANS[id].size, floors: PLANS[id].floors, plan: PLANS[id], ...more });
export const FLATS = {
  studio: flat('studio', { from: 236000, step: 2400, aspect: 'Faces north-west' }),
  'one-bed': flat('one-bed', { from: 318000, step: 3400, aspect: 'Faces south-east' }),
  'two-bed': flat('two-bed', { from: 452000, step: 5200, aspect: 'South-east and south-west' }),
  'three-bed': flat('three-bed', { from: 1290000, step: 45000, aspect: 'South-east and north-east, terrace' }),
};
// A plain description of the tower as drawn in tower.js, plus what a flat comes with. No claims, no ratings
export const SPEC = [
  ['Front', 'Glass panels one storey high and 1.5 metres wide, with slim warm grey fins at every third joint.'],
  ['Shape', 'Two slim blocks with rounded corners, 42 and 38 floors, joined by a narrow glass link.'],
  ['Frame', 'Reinforced concrete on forty-eight piles, with the lifts and stairs in the core.'],
  ['Height', '151.6 metres to the tip of the crown. Each storey is 3.3 metres from floor to floor.'],
  ['Floors', 'Engineered oak in living rooms and bedrooms, porcelain tile in bathrooms.'],
  ['Kitchens', 'Oven, induction hob, extractor, fridge freezer and dishwasher, all fitted.'],
  ['Heating', 'Underfloor heating and hot water from heat pumps in the crown.'],
  ['Outside', 'Planted terraces round the shorter block at floor 14 and the taller at 27, a garden on the shorter roof, and a terrace with every three-bedroom flat.'],
];
export const flatsOn = floor => Object.keys(FLATS).filter(id => FLATS[id].floors.includes(floor));
export const floorsOf = id => { const f = FLATS[id].floors, runs = f.filter(n => !f.includes(n - 1)).map(n => { let e = n; while (f.includes(e + 1)) e++; return `${n} to ${e}`; }); return runs.join(' and '); };
export const priceOf = (id, floor) => { const f = FLATS[id]; return f.floors.includes(floor) ? f.from + f.step * (floor - f.floors[0]) : null; };
export const walkLink = (id, floor) => `walk.html?flat=${id}&floor=${floor}`;
export const gbp = n => '£' + n.toLocaleString('en-GB');

if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('data.mjs')) {
  const ok = (x, m) => { if (!x) throw Error(m); };
  for (const [id, f] of Object.entries(FLATS)) {
    ok(Math.abs(f.plan.w * f.plan.d - f.area) < 0.6, `${id}: outline is ${f.plan.w * f.plan.d} m2, not ${f.area}`);
    f.floors.slice(1).forEach(n => ok(priceOf(id, n) > priceOf(id, n - 1), `${id}: price does not rise`));
  }
  ok(FLOORS[0] === 3 && FLOORS.at(-1) === 42, 'flats are on 3 to 42'); ok(!flatsOn(38).includes('three-bed') && flatsOn(39).join() === 'studio,three-bed' && flatsOn(28).join() === 'studio,one-bed' && flatsOn(24).length === 3 && priceOf('two-bed', 28) === null, 'which flats are on which floor');
  ok(floorsOf('two-bed') === '3 to 26 and 29 to 38' && floorsOf('three-bed') === '39 to 42', 'floors in words');
  console.log('data ok');
}
