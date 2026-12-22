// Everything the company knows, once. Used by build.mjs (the page), home.js (the strip) and garden.js (sizes and choices).

export const FIRM = {
  name: 'Bramblecote', yard: 'The Old Nursery Yard', area: 'near Godalming, Surrey', phone: '01632 960 173', // 01632 960xxx is Ofcom's range for drama, nobody has this number
  hours: 'Monday to Friday, 8am to 5pm', covers: 'Surrey and the near edges of Sussex and Hampshire',
};

// The plot in metres: the garden in the picture is really this size, the drawing in the first chapter reads its numbers from here
export const PLOT = { long: 12, wide: 8, patio: 3.8, drop: 0.45, fall: 80, dpc: 150, subBase: 150, bed: 40, post: 600, turfSoil: 150, bedSoil: 300, weeks: 'six to eight' };
// fall: 1 in 80. In mm: the terrace below the damp-proof course, MOT Type 1 and mortar under it, fence posts in the ground, topsoil under turf and in the beds. weeks: on site

// rate: pounds per square metre of paving, laid
export const PAVING = {
  sandstone: { name: 'Sawn sandstone', short: 'Sandstone', rate: 165 },
  porcelain: { name: 'Grey porcelain', short: 'Porcelain', rate: 180 },
  brick: { name: 'Clay pavers', short: 'Clay pavers', rate: 195 },
};
export const PLANTING = { cottage: 'Cottage borders', green: 'Evergreens and ferns', dry: 'Dry planting' };
// base: everything except the paving
export const LAYOUTS = {
  lawn: { name: 'Terrace and lawn garden', base: 43400 },
  round: { name: 'Round lawn garden', base: 45200 },
  gravel: { name: 'Gravel garden', base: 38600 },
};
// The fifth step, by what goes on the ground
export const GROUND = {
  turf: { stop: 'Turf', head: 'Turf rolls out', text: `First topsoil: ${PLOT.turfSoil} mm under the turf, ${PLOT.bedSoil} mm in the beds. The rolls are staggered like brickwork and need about three weeks to root.` },
  gravel: { stop: 'Gravel', head: 'Gravel goes down', text: `First topsoil: ${PLOT.bedSoil} mm in the beds. Then the gravel is tipped, raked level and planted straight through.` },
};
export const groundOf = g => GROUND[g.layout === 'gravel' ? 'gravel' : 'turf'];
export const FIRST = { paving: 'sandstone', planting: 'cottage', layout: 'lawn' };

const paved = PLOT.patio * PLOT.wide;
export const priceOf = g => Math.round((LAYOUTS[g.layout].base + paved * PAVING[g.paving].rate) / 500) * 500;
export const gbp = n => '£' + n.toLocaleString('en-GB');

// The tiles below the story: pictures of the same plot, img/<id>.webp (README says how to take them again)
export const GARDENS = [
  { id: 'cottage', set: { paving: 'sandstone', planting: 'cottage', layout: 'round' }, name: 'Round lawn, deep borders', about: 'Lavender, hardy geraniums and alliums take most of the plot. The lawn is a circle with a brick edge, so there are no corners to mow.' },
  { id: 'gravel', set: { paving: 'brick', planting: 'dry', layout: 'gravel' }, name: 'Gravel and grasses', about: 'No lawn at all. Feather grass, lavender and alliums grow straight through the gravel. On heavy clay we dig in grit first.' },
  { id: 'evergreen', set: { paving: 'porcelain', planting: 'green', layout: 'lawn' }, name: 'Green all year', about: 'Clipped yew, ferns and pale porcelain, each slab primed on the back so the mortar holds it. It looks much the same in January.' },
];

export const STEPS = [
  ['Visit', 'We walk the garden with you, measure it and ask how you want to use it. The first visit is free.'],
  ['Design', 'You get a scaled plan, a planting list and samples of the stone and timber to put down outside.'],
  ['Fixed quote', 'One price for the plan you agreed. It changes only if you change the plan.'],
  ['Build', `One team from the first spade to the last plant, ${PLOT.weeks} weeks on site for a garden this size. We come back after the first season to replace anything that did not take.`],
];
