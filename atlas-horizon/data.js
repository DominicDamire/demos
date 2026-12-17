// Everything the site knows, and the only place money is worked out. Checked by tools/check.mjs.
// All hotels, prices, scores and reviews are invented examples.
//
// CITIES[id]   { name, line, centre, at: [longitude, latitude], sea?: 'west', dunes?: 'east', marks: [[name, km east, km north]] }   photo: img/<id>.webp
// HOTELS[]     { id, name, city, type: riad|hotel|camp, stars, at: [km east, km north] of the centre, area, line, text, pool, breakfast,
//                free: days before arrival you can still cancel (0 = never), cats: { clean, staff, comfort, place, value }, votes,
//                photos: [names in img/], rooms: [{ id, name, sleeps, beds, size, price: EUR a night, left }], has: { group: [things] }, rules, said: [[who, where, words]] }
//                km (from the centre) and score (the average of cats) are worked out below.
// VEHICLES[]   { id, name, seats, bags, start: EUR, km: EUR a kilometre }        AIRPORTS[code] { name, to: { city: [km, minutes] } }
// TRIPS[]      { id, name, city (where it starts), hours, price: EUR a person, text, includes }   photo: img/x-<id>.webp
// Money is whole euros everywhere. Dirhams are only for show: eur * MAD.
export const MAD = 10.8;            // one fixed sample rate
export const BREAKFAST = 9;         // a person a night, where it is not included
export const SAVER = .9;            // the rate you cannot cancel costs ten per cent less
export const PHONE = '+212 635 419 511', WA = '212635419511';

export const CITIES = {
  marrakech: { name: 'Marrakech', line: 'Red walls, roof terraces and the loudest square in the country', centre: 'Jemaa el-Fna', at: [-7.99, 31.63], marks: [['Koutoubia', -.5, -.1], ['Bahia Palace', .75, -.5], ['Majorelle garden', -1.3, 1.9], ['Airport', -4, -2.6]] },
  fes: { name: 'Fes', line: 'Nine thousand lanes, and tanneries you smell before you see', centre: 'Bab Bou Jeloud', at: [-5, 34.03], marks: [['Tanneries', 1.2, .3], ['Royal Palace', -1, -.9], ['Merenid tombs', .5, .9], ['Airport', 1.5, -12]] },
  chefchaouen: { name: 'Chefchaouen', line: 'A small blue town on the side of the Rif', centre: 'Uta el-Hammam square', at: [-5.27, 35.17], marks: [['Ras el-Maa spring', .5, .15], ['Spanish mosque', 1.2, -.1], ['Bus station', -1.1, -.6]] },
  essaouira: { name: 'Essaouira', line: 'Wind, gulls, blue boats and grilled sardines', centre: 'Moulay Hassan square', at: [-9.77, 31.51], sea: 'west', marks: [['Port', -.15, -.4], ['Sea wall', -.2, .45], ['The long beach', .7, -1.6], ['Airport', 9, -12]] },
  merzouga: { name: 'Merzouga', line: 'The road stops here and the big dunes start', centre: 'Merzouga village', at: [-4.01, 31.1], dunes: 'east', marks: [['Seasonal lake', -2.4, 1.2], ['Top of Erg Chebbi', 4.2, 1.6], ['Hassilabied', -.4, 4.6]] },
  agafay: { name: 'Agafay', line: 'Bare stone hills under the Atlas, an hour from Marrakech', centre: 'Agafay road junction', at: [-8.25, 31.45], marks: [['Takerkoust lake', 3.4, -5.2], ['Marrakech', 19, 18], ['Viewpoint', -1.5, .8]] },
};
export const TYPES = { riad: ['Riad', 'Riads'], hotel: ['Hotel', 'Hotels'], camp: ['Desert camp', 'Desert camps'] };
export const CATS = { clean: 'Cleanliness', staff: 'Staff', comfort: 'Comfort', place: 'Location', value: 'Value for money' };

const R = (id, name, sleeps, beds, size, price, left) => ({ id, name, sleeps, beds, size, price, left });
const five = (id, order = '12345') => [...order].map((n) => `${id}-${n}`);
const RULES = (from, until, extra = {}) => ({ in: `From ${from}`, out: `Until ${until}`, kids: 'Children of any age are welcome', pets: 'No pets', smoke: 'Only on the roof and in the courtyard', ...extra });

export const HOTELS = [
  { id: 'sefrina', name: 'Riad Sefrina', city: 'marrakech', type: 'riad', stars: 4, at: [.42, .5], area: 'Medina, north of the souks', line: 'A courtyard pool you can touch from the breakfast table',
    text: 'Eleven rooms around a blue pool, behind a door with no sign. The roof has straw parasols and a clear view of the Koutoubia. Cars stop two minutes away and someone walks down to carry the bags.',
    pool: true, breakfast: true, free: 3, cats: { clean: 9.4, staff: 9.7, comfort: 9.2, place: 9.5, value: 8.8 }, votes: 412, photos: five('sefrina'),
    rooms: [R('patio', 'Patio double', 2, 'One double bed', 18, 92, 4), R('arch', 'Arch room with courtyard window', 3, 'One double and one single bed', 26, 124, 2), R('roof', 'Roof suite with its own terrace', 4, 'One double and two single beds', 41, 188, 1)],
    has: { Food: ['Breakfast on the roof', 'Dinner, if you order by noon', 'Mint tea all day'], Water: ['Pool in the courtyard', 'Small hammam'], Rooms: ['Air conditioning', 'Wi-Fi in every room', 'Safe', 'Hairdryer'], Help: ['Bags carried from the car', 'Night porter'] },
    rules: RULES('14:00', '11:30'), said: [['Maud', 'Belgium', 'We were lost twice on the first day. Both times the riad sent someone to fetch us, laughing.'], ['Tom', 'Ireland', 'The pool is small and cold and perfect at six in the evening.']] },
  { id: 'tizwa', name: 'Riad Tizwa', city: 'marrakech', type: 'riad', stars: 3, at: [-.1, .62], area: 'Medina, by the dyers', line: 'Carved galleries and a blue carpet under the open sky',
    text: 'An old family house on three floors. Every room opens onto the gallery, so you hear the fountain all night. No pool and no lift, and the price says so.',
    pool: false, breakfast: true, free: 2, cats: { clean: 9, staff: 9.3, comfort: 8.4, place: 9.2, value: 9.3 }, votes: 286, photos: five('tizwa'),
    rooms: [R('gallery', 'Gallery double', 2, 'One double bed', 16, 64, 5), R('canopy', 'Canopy room', 2, 'One large double bed', 22, 81, 2), R('family', 'Family room on the ground floor', 4, 'Two double beds', 30, 118, 2)],
    has: { Food: ['Breakfast on the roof', 'Packed breakfast for early starts'], Water: ['Shower in every room'], Rooms: ['Air conditioning', 'Wi-Fi in every room', 'Heating in winter'], Help: ['Luggage storage', 'Hand-drawn maps'] },
    rules: RULES('14:00', '11:00'), said: [['Ines', 'Portugal', 'Simple, spotless, and the bread was still warm.'], ['Karl', 'Austria', 'Light sleepers should take the top floor. The fountain never stops.']] },
  { id: 'oumlil', name: 'Dar Oumlil and the Orange Tree House', city: 'marrakech', type: 'riad', stars: 4, at: [.78, .28], area: 'Medina, near the Bahia Palace', line: 'Two houses joined by one orange tree',
    text: 'Two small houses, one brick and one white, with a narrow green pool in the second. Six rooms in all, so it is quiet by ten.',
    pool: true, breakfast: false, free: 1, cats: { clean: 8.9, staff: 9.1, comfort: 8.7, place: 8.8, value: 8.6 }, votes: 173, photos: five('oumlil'),
    rooms: [R('brick', 'Brick house double', 2, 'One double bed', 17, 78, 3), R('white', 'White house double by the pool', 2, 'One large double bed', 21, 96, 2), R('whole', 'The whole white house', 6, 'Three double beds', 88, 264, 1)],
    has: { Food: ['Breakfast, extra charge', 'Shared kitchen'], Water: ['Plunge pool', 'Daybeds by the water'], Rooms: ['Air conditioning', 'Wi-Fi in every room', 'Desk'], Help: ['Laundry'] },
    rules: RULES('15:00', '11:00', { kids: 'Children aged six and over, because of the open pool' }), said: [['Nadia', 'France', 'We took the whole white house for a birthday. Nobody wanted to go out.'], ['Per', 'Sweden', 'Breakfast costs extra but the cafe on the corner is better anyway.']] },
  { id: 'azulan', name: 'Azulan Palmeraie', city: 'marrakech', type: 'hotel', stars: 5, at: [5.2, 5.4], area: 'Palmeraie, outside the walls', line: 'Palms, a long pool and a lot of space',
    text: 'A pink building in the palm groves, fifteen minutes by car from the old town. Three pools, rooms with fireplaces, and a shuttle that goes in at ten and comes back at six.',
    pool: true, breakfast: true, free: 7, cats: { clean: 9.5, staff: 9.2, comfort: 9.6, place: 8.3, value: 8.4 }, votes: 638, photos: five('azulan'),
    rooms: [R('garden', 'Garden double', 2, 'One large double bed', 36, 178, 5), R('corner', 'Corner room with fireplace', 3, 'One large double and a sofa bed', 48, 232, 3), R('suite', 'Palm suite', 4, 'Two large double beds', 72, 315, 2)],
    has: { Food: ['Breakfast buffet', 'Two restaurants', 'Bar by the pool'], Water: ['Three pools, one heated', 'Hammam and massage rooms'], Rooms: ['Air conditioning', 'Fireplace in winter', 'Wi-Fi in every room', 'Balcony'], Help: ['Shuttle to the old town', 'Free parking', '24-hour reception'] },
    rules: RULES('15:00', '12:00', { smoke: 'Only on the balconies' }), said: [['Leila', 'United Kingdom', 'Stay here if you want to rest. Stay in the medina if you want Marrakech.'], ['Jonas', 'Germany', 'The children did not leave the water for three days.']] },
  { id: 'ambrine', name: 'Riad Ambrine', city: 'fes', type: 'riad', stars: 4, at: [.55, .12], area: 'Old medina, on Talaa Kebira', line: 'A tall white courtyard with a garden hidden behind it',
    text: 'The front courtyard is all tile and light, the back one is a jungle. Eight rooms, four of them with beds built into the wall. The owner draws your route through the medina on a napkin.',
    pool: false, breakfast: true, free: 3, cats: { clean: 9.5, staff: 9.8, comfort: 9.1, place: 9.6, value: 9.2 }, votes: 351, photos: five('ambrine'),
    rooms: [R('niche', 'Blue niche double', 2, 'One double bed', 17, 74, 3), R('twin', 'Garden twin', 2, 'Two single beds', 19, 79, 2), R('salon', 'Salon suite', 4, 'One double bed and two sofa beds', 44, 142, 1)],
    has: { Food: ['Breakfast in the garden', 'Dinner cooked to order', 'Cooking lesson on request'], Water: ['Shower in every room'], Rooms: ['Air conditioning', 'Wi-Fi in every room', 'Thick walls'], Help: ['Guide for the medina', 'Bags carried from the gate'] },
    rules: RULES('13:00', '11:00'), said: [['Agnes', 'Hungary', 'The napkin map worked better than my phone.'], ['Luca', 'Italy', 'Ask for the garden side. You wake up to birds.']] },
  { id: 'merinia', name: 'Palais Merinia', city: 'fes', type: 'hotel', stars: 5, at: [-.35, -.95], area: 'Between the palace and the old town', line: 'Arcades, a star-shaped fountain and evening music',
    text: 'A grand house with thirty rooms and a courtyard the size of a small square. Cars reach the door, which is rare in Fes.',
    pool: false, breakfast: false, free: 5, cats: { clean: 9.2, staff: 9, comfort: 9.4, place: 8.7, value: 8.2 }, votes: 504, photos: five('merinia', '31245'),
    rooms: [R('classic', 'Classic double', 2, 'One double bed', 27, 138, 5), R('window', 'Twin-window room over the garden', 3, 'One double and one single bed', 34, 169, 3), R('royal', 'Arcade suite', 4, 'Two double beds', 61, 246, 1)],
    has: { Food: ['Restaurant in the courtyard', 'Breakfast, extra charge', 'Music on Fridays'], Water: ['Hammam', 'Massage rooms'], Rooms: ['Air conditioning', 'Wi-Fi in every room', 'Bath and shower', 'Minibar'], Help: ['Cars reach the door', 'Free parking', '24-hour reception'] },
    rules: RULES('15:00', '12:00'), said: [['Hanae', 'Netherlands', 'You step out of a taxi and into the lobby. After a week of medinas that felt like magic.'], ['Rui', 'Portugal', 'Big and a little formal. The fountain is worth it.']] },
  { id: 'azraq', name: 'Dar Azraq', city: 'chefchaouen', type: 'riad', stars: 3, at: [.22, .2], area: 'Upper old town', line: 'White inside, blue outside, and stairs everywhere',
    text: 'Seven rooms on four levels, with a living room painted white so your eyes can rest from all the blue. The roof terrace faces the mountain.',
    pool: false, breakfast: true, free: 2, cats: { clean: 9.3, staff: 9.6, comfort: 8.6, place: 9.4, value: 9.4 }, votes: 229, photos: five('azraq'),
    rooms: [R('small', 'Small blue double', 2, 'One double bed', 14, 52, 3), R('curtain', 'Canopy room', 2, 'One large double bed', 20, 69, 2), R('carved', 'Room with the carved chairs', 3, 'One double and one single bed', 25, 86, 1)],
    has: { Food: ['Breakfast on the roof', 'Goat cheese from next door'], Water: ['Shower in every room'], Rooms: ['Heating in winter', 'Wi-Fi in every room', 'Fan'], Help: ['Walking maps of the Rif', 'Bags carried up the stairs'] },
    rules: RULES('14:00', '11:00'), said: [['Sofie', 'Denmark', 'Forty-one steps to the room. I counted. Worth every one.'], ['Mateo', 'Spain', 'Go out at seven in the morning, before the day buses.']] },
  { id: 'rih', name: 'Riad Bab Rih', city: 'essaouira', type: 'riad', stars: 4, at: [.12, .3], area: 'Medina, behind the sea wall', line: 'White arcades, out of the wind',
    text: 'Rih means wind, and this is the one place in town without any. Nine rooms around white arcades, two minutes from the cannons on the wall.',
    pool: false, breakfast: true, free: 0, cats: { clean: 9.1, staff: 9.3, comfort: 8.9, place: 9.5, value: 8.9 }, votes: 198, photos: five('rih'),
    rooms: [R('linen', 'Linen double', 2, 'One double bed', 18, 76, 3), R('sea', 'Top room with a strip of sea', 2, 'One large double bed', 23, 102, 1), R('cats', 'Courtyard family room', 4, 'Two double beds', 33, 134, 2)],
    has: { Food: ['Breakfast with pancakes', 'Grilled fish on Thursdays'], Water: ['Shower in every room'], Rooms: ['Heating', 'Wi-Fi in every room', 'Wool blankets'], Help: ['Kite and bike hire next door', 'Luggage storage'] },
    rules: RULES('14:00', '11:00', { pets: 'Two cats live here already' }), said: [['Claire', 'France', 'The cat chose our room. We did not complain.'], ['Ewan', 'Scotland', 'You hear the sea but you do not feel the wind.']] },
  { id: 'bahia', name: 'Hotel Sidi Bahia', city: 'essaouira', type: 'hotel', stars: 4, at: [1.15, -1.5], area: 'On the long beach', line: 'The pool ends where the beach begins',
    text: 'Fifty-two rooms in a horseshoe around the pool, with a gate straight onto the sand. Town is a twenty-minute walk along the water.',
    pool: true, breakfast: false, free: 2, cats: { clean: 8.8, staff: 8.6, comfort: 8.7, place: 9, value: 8.5 }, votes: 467, photos: five('bahia'),
    rooms: [R('pool', 'Pool double', 2, 'One double bed', 24, 98, 5), R('beach', 'Beach double with balcony', 2, 'One large double bed', 28, 129, 4), R('four', 'Family room for four', 4, 'One double and two single beds', 38, 162, 3)],
    has: { Food: ['Breakfast, extra charge', 'Restaurant with sea view', 'Bar by the pool'], Water: ['Large pool', 'Gate to the beach'], Rooms: ['Air conditioning', 'Wi-Fi in every room', 'Balcony in most rooms'], Help: ['Free parking', 'Surfboard storage', '24-hour reception'] },
    rules: RULES('15:00', '12:00', { smoke: 'Only on the balconies' }), said: [['Greta', 'Germany', 'A normal, friendly hotel in the best spot on the beach.'], ['Yann', 'France', 'Take the beach side. The road side is a road.']] },
  { id: 'nila', name: 'Erg Nila Camp', city: 'merzouga', type: 'camp', stars: 4, at: [3.6, 2.2], area: 'In the dunes of Erg Chebbi', line: 'Twelve tents, no road, and a lot of stars',
    text: 'You leave the car in the village and go in by camel or by jeep. The tents have proper beds, a shower and a door that shuts. Dinner is by the fire and the sunrise is up to you.',
    pool: false, breakfast: true, free: 4, cats: { clean: 9.2, staff: 9.8, comfort: 8.9, place: 9.9, value: 8.9 }, votes: 324, photos: five('nila'),
    rooms: [R('dune', 'Dune tent', 2, 'One double bed', 24, 146, 4), R('yellow', 'Lantern tent', 3, 'One double and one single bed', 30, 187, 2), R('family', 'Family tent', 5, 'One double and three single beds', 46, 274, 1)],
    has: { Food: ['Breakfast and dinner', 'Tea on arrival'], Water: ['Hot shower in every tent'], Rooms: ['Heater and blankets', 'Power until midnight', 'No Wi-Fi, on purpose'], Help: ['Arrive by camel or jeep', 'Sandboards', 'Drummers by the fire'] },
    rules: RULES('15:00', '10:00', { pets: 'No pets, the camels mind', smoke: 'Only by the fire' }), said: [['Freya', 'Norway', 'I have never heard so little. Then the drums started and that was good too.'], ['Amir', 'Canada', 'It gets cold. They know it, the blankets weigh more than my bag.']] },
  { id: 'amerzou', name: 'Kasbah Amerzou', city: 'merzouga', type: 'hotel', stars: 4, at: [-.5, 1.3], area: 'Village edge, facing the dunes', line: 'Earth walls, one long pool and the dunes over the fence',
    text: 'A kasbah of packed earth with twenty rooms along a turquoise pool. The first dune starts behind the car park.',
    pool: true, breakfast: true, free: 3, cats: { clean: 8.9, staff: 9.4, comfort: 8.6, place: 9.2, value: 9.1 }, votes: 258, photos: five('amerzou'),
    rooms: [R('earth', 'Earth-wall double', 2, 'One double bed', 22, 86, 5), R('headboard', 'Carved-bed room', 3, 'One large double and one single bed', 29, 112, 3), R('tower', 'Tower room with dune view', 2, 'One large double bed', 26, 139, 1)],
    has: { Food: ['Breakfast by the pool', 'Dinner every evening', 'Bread from the garden oven'], Water: ['Long pool', 'Shower in every room'], Rooms: ['Air conditioning', 'Wi-Fi in every room', 'Terrace'], Help: ['Free parking', 'Camels and quads from the door'] },
    rules: RULES('14:00', '11:00'), said: [['Beate', 'Austria', 'Sit on the roof at five with a coffee. The dunes change colour like a slow film.'], ['Nico', 'Belgium', 'Good stop between two long drives, and then we stayed three nights.']] },
  { id: 'izourane', name: 'Izourane Camp', city: 'agafay', type: 'camp', stars: 5, at: [2.6, -2.9], area: 'Above Takerkoust lake', line: 'A dark pool, the lake and the Atlas behind',
    text: 'Ten rooms and tents on a bare hill, close enough to Marrakech for lunch and far enough for silence. Every bed looks at the lake or the mountains.',
    pool: true, breakfast: true, free: 5, cats: { clean: 9.6, staff: 9.5, comfort: 9.5, place: 9.3, value: 8.5 }, votes: 147, photos: five('izourane'),
    rooms: [R('lake', 'Lake room', 2, 'One large double bed', 32, 196, 3), R('tent', 'Hill tent with terrace', 2, 'One large double bed', 38, 228, 2), R('house', 'Stone house for four', 4, 'Two large double beds', 84, 372, 1)],
    has: { Food: ['Breakfast on the deck', 'Dinner every evening', 'Bar until eleven'], Water: ['Infinity pool', 'Massage tent'], Rooms: ['Air conditioning', 'Wi-Fi in the main house', 'Wood stove'], Help: ['Free parking', '24-hour reception', 'Telescope'] },
    rules: RULES('15:00', '12:00', { kids: 'Children aged eight and over' }), said: [['Oona', 'Finland', 'Swimming with snow in view. I took forty pictures of the same thing.'], ['Samir', 'United Kingdom', 'Not the Sahara and nobody pretends it is. We loved it.']] },
];
for (const h of HOTELS) { const c = Object.values(h.cats); h.km = Math.round(Math.hypot(...h.at) * 10) / 10; h.score = Math.round(c.reduce((a, b) => a + b) / c.length * 10) / 10; }

export const VEHICLES = [
  { id: 'saloon', name: 'Saloon car', seats: 3, bags: 3, start: 12, km: .52 },
  { id: 'jeep', name: 'Four-wheel drive', seats: 4, bags: 4, start: 20, km: .74 },
  { id: 'van', name: 'Van', seats: 7, bags: 8, start: 18, km: .68 },
  { id: 'minibus', name: 'Minibus', seats: 16, bags: 16, start: 36, km: 1.05 },
  { id: 'coach', name: 'Coach', seats: 40, bags: 40, start: 85, km: 1.7 },
];
export const AIRPORTS = {
  RAK: { name: 'Marrakech Menara', to: { marrakech: [6, 20], agafay: [35, 50], essaouira: [190, 165], merzouga: [560, 570] } },
  FEZ: { name: 'Fes Saiss', to: { fes: [15, 25], chefchaouen: [215, 225], merzouga: [470, 450] } },
  TNG: { name: 'Tangier', to: { chefchaouen: [125, 135], fes: [320, 225] } },
  ESU: { name: 'Essaouira', to: { essaouira: [17, 20], marrakech: [190, 165] } },
  CMN: { name: 'Casablanca', to: { marrakech: [215, 155], fes: [320, 210], essaouira: [385, 270] } },
};
export const TRIPS = [
  { id: 'camels', name: 'Camels into the dunes at sunset', city: 'merzouga', hours: 3, price: 28, text: 'An hour out, half an hour on top of a dune, an hour back in the dark.', includes: ['Camel and guide', 'Tea on the dune'] },
  { id: 'balloon', name: 'Balloon over the stone desert', city: 'marrakech', hours: 5, price: 165, text: 'Up before the sun, one hour in the air, breakfast in a tent after landing.', includes: ['Hotel pick-up', 'Breakfast', 'A new date if it is too windy'] },
  { id: 'falls', name: 'Ouzoud falls', city: 'marrakech', hours: 10, price: 39, text: 'Tall red cliffs, a boat into the spray, and monkeys who know what a bag is.', includes: ['Transport', 'Local guide'] },
  { id: 'ksar', name: 'Over the pass to Ait Ben Haddou', city: 'marrakech', hours: 12, price: 45, text: 'Across the High Atlas to the earth-built village you have seen in films.', includes: ['Transport', 'Local guide'] },
  { id: 'tanneries', name: 'Fes medina and the tanneries', city: 'fes', hours: 4, price: 32, text: 'Four hours on foot with someone who grew up in the lanes, and a sprig of mint for your nose.', includes: ['Guide', 'Tea stop'] },
  { id: 'quads', name: 'Quads across Agafay', city: 'agafay', hours: 2, price: 55, text: 'Two hours over bare hills, with the High Atlas straight ahead.', includes: ['Quad, helmet, goggles', 'Tea with a family'] },
  { id: 'port', name: 'A day in Essaouira', city: 'marrakech', hours: 11, price: 29, text: 'Out to the coast for the port, the sea wall and lunch off the grill.', includes: ['Transport'] },
  { id: 'tagine', name: 'Cook your own tagine', city: 'marrakech', hours: 4, price: 48, text: 'Buy it at the market, cook it on coals, eat it on the roof.', includes: ['All ingredients', 'Recipes to take home'] },
  { id: 'garden', name: 'The blue garden and the new town', city: 'marrakech', hours: 3, price: 34, text: 'In early, before the crowds, then coffee in the new town.', includes: ['Garden ticket', 'Guide'] },
  { id: 'gorge', name: 'Three days by the gorges to the dunes', city: 'marrakech', hours: 72, price: 240, text: 'Ait Ben Haddou, the bends of Dades, and one night in a camp at Merzouga.', includes: ['Transport', 'Two nights with breakfast and dinner', 'Camel ride'] },
  { id: 'akchour', name: 'A walk to the Akchour falls', city: 'chefchaouen', hours: 7, price: 36, text: 'Up a green valley in the Rif, over stepping stones, to a waterfall you can stand under.', includes: ['Transport', 'Local guide'] },
  { id: 'horses', name: 'Horses along the long beach', city: 'essaouira', hours: 2, price: 42, text: 'Wet sand, wind at your back and nobody in a hurry.', includes: ['Horse and helmet', 'Guide'] },
  { id: 'night', name: 'Jemaa el-Fna by night, plate by plate', city: 'marrakech', hours: 3, price: 38, text: 'Five stops in the smoke of the big square, with someone who knows every cook.', includes: ['Something to eat at each stop', 'Guide'] },
  { id: 'imlil', name: 'Imlil and the villages under Toubkal', city: 'marrakech', hours: 9, price: 44, text: 'Up where the road ends, on foot between walnut trees, with the highest mountain in North Africa in front.', includes: ['Transport', 'Mountain guide', 'Lunch in a village house'] },
];

/* --- dates: plain yyyy-mm-dd text, worked out at noon UTC so no clock change can move them --- */
const D = (s) => new Date(`${s}T12:00Z`);
export const iso = (d) => d.toISOString().slice(0, 10);
export const isDay = (s) => /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(+D(s)) && iso(D(s)) === s;
export const plus = (s, n) => iso(new Date(+D(s) + n * 864e5));
export const nights = (a, b) => Math.round((D(b) - D(a)) / 864e5);
export const day = (s, o = { weekday: 'short', day: 'numeric', month: 'short' }) => D(s).toLocaleDateString('en-GB', { timeZone: 'UTC', ...o }).replace(',', '');
export const weekday = (s) => (D(s).getUTCDay() + 6) % 7;            // Monday is 0

/* --- the sun: when it rises and sets in a town on a day, in minutes on a Moroccan clock. Morocco went back to GMT for good on 20 September 2026, Ramadan
   included, and many browsers do not know it yet: so this counts in UTC and never asks the browser for Africa/Casablanca --- */
const hhmm = (min) => { const m = ((Math.round(min) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }, toMin = (s) => +s.slice(0, 2) * 60 + +s.slice(3);
export function sunOn(d, city) {
  const [lon, lat] = CITIES[city].at, sin = (x) => Math.sin(x * Math.PI / 180), cos = (x) => Math.cos(x * Math.PI / 180), n = (D(d) - D('2000-01-01')) / 864e5 - lon / 360;
  const m = 357.5291 + .98560028 * n, l = m + 1.9148 * sin(m) + .02 * sin(2 * m) + 282.9372, noon = n + .0053 * sin(m) - .0069 * sin(2 * l), tilt = sin(l) * sin(23.4397);
  const half = Math.acos((sin(-.833) - sin(lat) * tilt) / (cos(lat) * Math.sqrt(1 - tilt * tilt))) / 2 / Math.PI, at = (x) => Math.round(((x + .5) % 1) * 1440);
  return { sunrise: at(noon - half), sunset: at(noon + half) };
}
// '09:30' stays as it is; 'sunset-105' is worked out for the day, to the nearest `step` minutes
const when = (s, d, city, step) => { const [, k, n] = s.match(/^(sunrise|sunset)([+-]\d+)$/) ?? []; return k ? Math.round((sunOn(d, city)[k] + +n) / step) * step : toMin(s); };
export const bySun = (t) => t.starts.some((s) => s.startsWith('sun'));
export const startsOn = (t, d) => t.starts.map((s) => hhmm(when(s, d, t.city, 15)));
// The start nearest to a time: the same ride on another day can start at another hour
export const startNear = (t, d, time) => { const gap = (x) => Math.abs(toMin(x) - toMin(time)); return startsOn(t, d).sort((a, b) => gap(a) - gap(b))[0]; };
// The plan as [minutes after the start, title, words]. A step can be told by the sun of its day: '1 sunset-75' is on the second day
export const planOn = (t, d, time) => t.plan.map(([x, ...words]) => { if (typeof x === 'number') return [x, ...words]; const [n, s, city = t.city] = x.split(' '); return [+n * 1440 + when(s, plus(d, +n), city, 5) - toMin(time), ...words]; });

/* --- money --- */
export const money = (eur, cur = 'EUR') => { const n = Math.round(Math.abs(eur) * (cur === 'MAD' ? MAD : 1)).toLocaleString('en-GB'); return `${eur < 0 ? '−' : ''}${cur === 'MAD' ? `${n} MAD` : `€${n}`}`; };
export const ride = (v, km) => Math.round((v.start + v.km * km) / 5) * 5;
// The nearest airport with a route to the city
export const airportFor = (city) => Object.entries(AIRPORTS).filter(([, a]) => a.to[city]).map(([code, a]) => ({ code, name: a.name, km: a.to[city][0], min: a.to[city][1] })).sort((a, b) => a.km - b.km)[0];
// The rates of a room: one you can cancel, and one that is cheaper and fixed
export const rates = (h) => (h.free ? [{ id: 'flex', by: 1 }, { id: 'fixed', by: SAVER }] : [{ id: 'fixed', by: 1 }]);
export const roomPrice = (h, room, rate) => Math.round(room.price * rates(h).find((r) => r.id === rate).by);

// The cheapest rooms that hold `guests` people in at least `rooms` rooms: { picks: { roomId: how many }, night }, or null if they do not fit
export function best(h, guests, rooms = 1) {
  let top = null;
  const walk = (i, picks, beds, n, night) => {
    if (top && night >= top.night) return;
    if (beds >= guests && n >= rooms) { top = { picks, night }; return; }
    const r = h.rooms[i]; if (!r) return;
    for (let k = r.left; k >= 0; k--) walk(i + 1, k ? { ...picks, [r.id]: k } : picks, beds + k * r.sleeps, n + k, night + k * r.price);
  };
  walk(0, {}, 0, 0, 0);
  return top;
}

// A booking: picks are [{ room, rate, n }]. Returns every line of the bill, and the total is their sum.
export function bill(h, { picks, stay, guests, breakfast = false, vehicle = '', trips = [] }) {
  const lines = picks.map(({ room, rate, n }) => { const r = h.rooms.find((x) => x.id === room); return { what: `${n > 1 ? `${n} × ` : ''}${r.name}`, eur: roomPrice(h, r, rate) * n * stay }; });
  if (breakfast && !h.breakfast) lines.push({ what: 'Breakfast', eur: BREAKFAST * guests * stay });
  const v = VEHICLES.find((x) => x.id === vehicle), a = v && airportFor(h.city);
  if (v) lines.push({ what: `${v.name} from ${a.name} airport`, eur: ride(v, a.km) });
  for (const id of trips) { const t = TRIPS.find((x) => x.id === id); lines.push({ what: t.name, eur: t.price * guests }); }
  return { lines, total: lines.reduce((s, l) => s + l.eur, 0) };
}

/* --- search --- */
export const SORTS = { pick: 'Recommended', price: 'Lowest price', score: 'Best score', near: 'Closest to the centre' };
export const SCORES = { 9: '9 and up', 8.5: '8.5 and up' };
export const EXTRAS = { breakfast: 'Breakfast included', pool: 'Pool', free: 'Free cancellation' };
export const word = (s) => (s >= 9.3 ? 'Superb' : s >= 9 ? 'Wonderful' : s >= 8.5 ? 'Very good' : 'Good');
// want: { city, guests, rooms, type: [], stars: [], score, min, max, extra: [], sort }. min and max are euros a night for the whole party.
const TESTS = {
  city: (h, w) => !w.city || h.city === w.city,
  type: (h, w) => !w.type?.length || w.type.includes(h.type),
  stars: (h, w) => !w.stars?.length || w.stars.includes(String(h.stars)),
  score: (h, w) => !w.score || h.score >= +w.score,
  extra: (h, w) => (w.extra ?? []).every((k) => h[k]),
  price: (h, w, night) => night >= (w.min || 0) && night <= (w.max || Infinity),
};
const ORDER = { pick: (a, b) => b.hotel.score - b.night / 120 - (a.hotel.score - a.night / 120), price: (a, b) => a.night - b.night, score: (a, b) => b.hotel.score - a.hotel.score || b.hotel.votes - a.hotel.votes, near: (a, b) => a.hotel.km - b.hotel.km };
// Returns [{ hotel, picks, night }]. `skip` leaves one test out: that is how the counts and the histogram are made.
export const find = (w, skip = '') => HOTELS.map((hotel) => ({ hotel, ...best(hotel, w.guests, w.rooms) })).filter((r) => r.picks && Object.entries(TESTS).every(([k, test]) => k === skip || test(r.hotel, w, r.night))).sort(ORDER[w.sort] ?? ORDER.pick);
// How many stays carry this option, with every other filter as it is
export const countIf = (w, key, value) => (key === 'extra' ? find({ ...w, extra: [...new Set([...(w.extra ?? []), value])] }) : find({ ...w, [key]: Array.isArray(w[key]) ? [value] : value })).length;

/* =====================================================================================================
   Transfers, excursions and the whole trip: for transfers.html, excursions.html, excursion.html and book.html
   ===================================================================================================== */
import { DETAILS } from './trips.js';
for (const t of TRIPS) Object.assign(t, DETAILS[t.id]);

/* --- roads: towns on the way, and the stretches between them as [from, to, km, minutes]. Simplified, for a price and a drawing --- */
export const TOWNS = {
  CMN: [-7.59, 33.37, 'Casablanca'], TNG: [-5.92, 35.73], chichaoua: [-8.76, 31.54, 'Chichaoua'], settat: [-7.62, 33, 'Settat'], eljadida: [-8.45, 33.2, 'El Jadida'], safi: [-9.18, 32.28, 'Safi'], rabat: [-6.78, 33.95, 'Rabat'], kenitra: [-6.5, 34.26, 'Kenitra'], larache: [-6.05, 35.15, 'Larache'], tetouan: [-5.4, 35.55, 'Tetouan'],
  ouezzane: [-5.58, 34.8, 'Ouezzane'], meknes: [-5.55, 33.89, 'Meknes'], azrou: [-5.22, 33.43, 'Azrou'], midelt: [-4.73, 32.68, 'Midelt'], errachidia: [-4.43, 31.93, 'Errachidia'], pass: [-7.38, 31.29, 'Tizi n’Tichka'], ouarzazate: [-6.91, 30.92, 'Ouarzazate'], tinghir: [-5.53, 31.51, 'Tinghir'], benimellal: [-6.35, 32.34, 'Beni Mellal'], khenifra: [-5.66, 32.94, 'Khenifra'],
};
const STRETCHES = [['RAK', 'marrakech', 6, 20], ['RAK', 'agafay', 35, 50], ['marrakech', 'agafay', 33, 50], ['RAK', 'chichaoua', 75, 60], ['marrakech', 'chichaoua', 78, 65], ['agafay', 'chichaoua', 70, 75], ['chichaoua', 'essaouira', 115, 105], ['ESU', 'essaouira', 17, 20], ['ESU', 'chichaoua', 112, 100],
  ['CMN', 'settat', 45, 30], ['settat', 'marrakech', 170, 125], ['settat', 'RAK', 172, 125], ['CMN', 'eljadida', 110, 75], ['eljadida', 'safi', 150, 100], ['safi', 'essaouira', 125, 95], ['CMN', 'rabat', 115, 80], ['rabat', 'kenitra', 45, 30], ['rabat', 'meknes', 145, 90], ['meknes', 'fes', 60, 40], ['meknes', 'FEZ', 62, 45], ['FEZ', 'fes', 15, 25],
  ['kenitra', 'larache', 125, 75], ['kenitra', 'ouezzane', 130, 110], ['larache', 'TNG', 80, 50], ['larache', 'ouezzane', 90, 70], ['TNG', 'tetouan', 65, 65], ['tetouan', 'chefchaouen', 60, 70], ['ouezzane', 'chefchaouen', 60, 80], ['ouezzane', 'fes', 150, 105], ['fes', 'azrou', 75, 80], ['FEZ', 'azrou', 65, 65], ['azrou', 'midelt', 125, 115], ['midelt', 'errachidia', 140, 125], ['errachidia', 'merzouga', 135, 130],
  ['marrakech', 'pass', 100, 125], ['RAK', 'pass', 102, 125], ['pass', 'ouarzazate', 95, 115], ['ouarzazate', 'tinghir', 170, 150], ['tinghir', 'merzouga', 195, 175], ['marrakech', 'benimellal', 200, 165], ['benimellal', 'khenifra', 130, 110], ['khenifra', 'azrou', 82, 75]];
// Anywhere a car can start or stop: an airport, a town or a stay. `node` is its point on the road net, `at` its km from that town's centre
export const place = (id) => {
  if (Object.hasOwn(AIRPORTS, id)) return { id, kind: 'air', name: `${AIRPORTS[id].name} airport`, node: id, at: [0, 0] };
  if (Object.hasOwn(CITIES, id)) return { id, kind: 'city', name: CITIES[id].name, node: id, at: [0, 0] };
  const h = HOTELS.find((x) => x.id === id); return h ? { id, kind: 'stay', name: h.name, node: h.city, at: h.at } : null;
};
// The way between two places: { km, min, nodes: [every point passed], via: [names of the towns on the way] }, or null when it is the same place
export function road(from, to) {
  const a = place(from), b = place(to); if (!a || !b || from === to) return null;
  if (a.node === b.node) { const km = Math.max(1, Math.round(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) * 1.3)); return { km, min: Math.ceil((8 + km * 2) / 5) * 5, nodes: [a.node], via: [] }; }
  const best = { [a.node]: { min: 0, km: 0, nodes: [a.node] } }, done = new Set(), cost = (w) => w.min + w.km / 1e4;
  for (;;) {                                                                      // the quickest way; of two equally quick ones the shorter, so there and back are the same
    const now = Object.keys(best).filter((k) => !done.has(k)).sort((x, y) => cost(best[x]) - cost(best[y]))[0]; if (now === b.node) break; done.add(now);
    for (const [x, y, km, min] of STRETCHES) { const next = x === now ? y : y === now ? x : ''; const way = next && { min: best[now].min + min, km: best[now].km + km, nodes: [...best[now].nodes, next] }; if (way && (!best[next] || cost(way) < cost(best[next]))) best[next] = way; }
  }
  const way = best[b.node], [km, min] = AIRPORTS[a.node]?.to[b.node] ?? AIRPORTS[b.node]?.to[a.node] ?? [way.km, way.min];       // the airport table comes first, so a price is the same on every page
  return { km, min, nodes: way.nodes, via: way.nodes.slice(1, -1).map((n) => TOWNS[n]?.[2] ?? CITIES[n]?.name).filter(Boolean) };
}

/* --- cars --- */
export const NIGHT = .2, BOTH = .1, CHILD_SEAT = 5, MOST = 60, MOST_BAGS = 80;    // 20% more at night, 10% off the return trip, EUR a child seat each way, and the most that two coaches take
export const late = (time) => time >= '22:00' || time < '06:00';
const car = (id) => VEHICLES.find((v) => v.id === id);
// What can carry you: [{ cars: [ids], seats, bags, eur, fits, why }]. Every single vehicle; when none is big enough, the three cheapest pairs come first
export function fleet(people, bags, km) {
  const one = VEHICLES.map((v) => ({ cars: [v.id], seats: v.seats, bags: v.bags, eur: ride(v, km), fits: v.seats >= people && v.bags >= bags, why: v.seats < people ? `${v.seats} seats, and there are ${people} of you` : v.bags < bags ? `You fit, but only ${v.bags} of your ${bags} bags do` : '' })).sort((a, b) => b.fits - a.fits || a.eur - b.eur);
  if (one.some((x) => x.fits)) return one;
  const two = VEHICLES.flatMap((v, i) => VEHICLES.slice(i).map((w) => ({ cars: [w.id, v.id], seats: v.seats + w.seats, bags: v.bags + w.bags, eur: ride(v, km) + ride(w, km), fits: v.seats + w.seats >= people && v.bags + w.bags >= bags, why: '' }))).filter((x) => x.fits).sort((a, b) => a.eur - b.eur).slice(0, 3);
  return [...two, ...one];
}
const TWO = { saloon: 'Two saloon cars', jeep: 'Two four-wheel drives', van: 'Two vans', minibus: 'Two minibuses', coach: 'Two coaches' };
export const carNames = ([a, b]) => (!b ? car(a).name : a === b ? TWO[a] : `${car(a).name} and ${car(b).name.toLowerCase()}`);
export function carBill({ from, to, cars, time, seats = 0, back = null }) {
  const { km } = road(from, to), one = cars.reduce((s, c) => s + ride(car(c), km), 0), night = Math.round(one * NIGHT), lines = [{ what: carNames(cars), eur: one, key: 'out' }];
  if (late(time)) lines.push({ what: 'Night pick-up, 20% more', eur: night, key: 'n1' });
  if (back) { lines.push({ what: 'Return trip', eur: one, key: 'back' }); if (late(back.time)) lines.push({ what: 'Night pick-up, return trip', eur: night, key: 'n2' }); lines.push({ what: '10% off the return trip', eur: -Math.round(one * BOTH), key: 'both' }); }
  if (seats) lines.push({ what: `${seats} child ${seats > 1 ? 'seats' : 'seat'}${back ? ', both trips' : ''}`, eur: seats * CHILD_SEAT * (back ? 2 : 1), key: 'seats' });
  return { lines, total: lines.reduce((s, l) => s + l.eur, 0) };
}

/* --- excursions --- */
export const KINDS = { desert: 'Desert', mountains: 'Mountains', coast: 'Coast', city: 'Towns', food: 'Food' };
export const LENGTHS = { short: 'Up to 5 hours', day: 'Full day', more: 'More than a day' };
export const TRIP_SORTS = { pick: 'Recommended', price: 'Lowest price', score: 'Best score', short: 'Shortest first' };
export const lengthOf = (t) => (t.hours <= 5 ? 'short' : t.hours < 24 ? 'day' : 'more');
export const KID = .5, CROWD = 16;                                                 // children up to 11 pay half; most people in one excursion
// Why it does not run on a day: 'off' (never on that weekday), 'full' (sold out: made up, but always the same days), or '' when it runs
export const shutOn = (t, d) => { if (t.off.includes(weekday(d))) return 'off'; const n = [...t.id].reduce((s, c) => Math.imul(s, 31) + c.charCodeAt(0), 7) + +d.replaceAll('-', ''); return Math.imul(n ^ n >>> 7, 2654435761) >>> 0 < 2 ** 32 / 8 ? 'full' : ''; };
export const nextRun = (t, d) => { while (shutOn(t, d)) d = plus(d, 1); return d; };
export function tripBill(t, { adults, kids = 0, own = false }) {
  const lines = [{ what: `${adults} ${adults === 1 ? 'adult' : 'adults'}`, eur: t.price * adults, key: 'adults' }];
  if (kids) lines.push({ what: `${kids} ${kids === 1 ? 'child' : 'children'}, half price`, eur: Math.round(t.price * KID) * kids, key: 'kids' });
  if (own) lines.push({ what: 'Private group', eur: t.solo, key: 'own' });
  return { lines, total: lines.reduce((s, l) => s + l.eur, 0) };
}
const TRIP_TESTS = {
  city: (t, w) => !w.city || t.city === w.city, kind: (t, w) => !w.kind?.length || t.kinds.some((k) => w.kind.includes(k)), len: (t, w) => !w.len?.length || w.len.includes(lengthOf(t)),
  pick: (t, w) => !w.pick || t.pick, price: (t, w) => t.price >= (w.min || 0) && t.price <= (w.max || Infinity),
};
const TRIP_ORDER = { price: (a, b) => a.price - b.price, score: (a, b) => b.score - a.score || b.votes - a.votes, short: (a, b) => a.hours - b.hours || a.price - b.price, pick: (a, b) => b.score + b.votes / 400 - (a.score + a.votes / 400) };
// want: { city, kind: [], len: [], pick, min, max, sort }. `skip` leaves one test out, as in find()
export const findTrips = (w, skip = '') => TRIPS.filter((t) => Object.entries(TRIP_TESTS).every(([k, test]) => k === skip || test(t, w))).sort(TRIP_ORDER[w.sort] ?? TRIP_ORDER.pick);
export const countTrips = (w, key, value) => findTrips({ ...w, [key]: Array.isArray(w[key]) ? [value] : value }).length;

/* --- the parts of a trip as short text for the address. Anything that cannot be booked reads as null --- */
const clock = (s) => (/^([01]\d|2[0-3])[0-5]\d$/.test(s) ? `${s.slice(0, 2)}:${s.slice(2)}` : ''), num = (s, min, max) => (/^\d{1,2}$/.test(s) && +s >= min && +s <= max ? +s : null), bare = (t) => t.replace(':', '');
export const carText = (c) => [c.from, c.to, c.cars.join('-'), c.day, bare(c.time), c.people, c.bags, c.seats, c.flight ?? '', ...(c.back ? [c.back.day, bare(c.back.time)] : [])].join('.');
export function readCar(text, today) {
  const [from, to, names = '', day, at, p, b, s, flight = '', backDay, backAt] = text.split('.'), cars = names.split('-'), time = clock(at), people = num(p, 1, MOST), bags = num(b, 0, MOST_BAGS), seats = num(s, 0, 6), room = cars.map(car), sum = (k) => room.reduce((n, v) => n + v[k], 0);
  if (!road(from, to) || cars.length > 2 || room.includes(undefined) || !isDay(day) || day < today || !time || people === null || bags === null || seats === null || (seats && seats >= people) || sum('seats') < people || sum('bags') < bags) return null;
  const back = backDay ? { day: backDay, time: clock(backAt) } : null; if (back && (!isDay(back.day) || !back.time || `${back.day}${back.time}` <= `${day}${time}`)) return null;
  return { from, to, cars, day, time, people, bags, seats, flight: /^[A-Z0-9]{0,8}$/.test(flight) ? flight : '', back };
}
export const dayText = (x) => [x.id, x.day, bare(x.time), x.adults, x.kids, ...(x.own ? ['own'] : [])].join('.');
export function readDay(text, today) {
  const [id, day, at, a, k, own] = text.split('.'), t = TRIPS.find((x) => x.id === id), time = clock(at), adults = num(a, 1, CROWD), kids = num(k, 0, CROWD - 1);
  if (!t || !isDay(day) || day <= today || shutOn(t, day) || !time || (!bySun(t) && !t.starts.includes(time)) || adults === null || kids === null || adults + kids > (own === 'own' ? CROWD : t.most)) return null;
  return { id, day, time: startNear(t, day, time), adults, kids, own: own === 'own' };        // a link from before may hold last season's hour
}
// The whole trip: { stay: { h, picks, nights, guests, breakfast } or null, cars: [], days: [] }. One group of lines for each part, and the total is their sum
export function tripTotal({ stay, cars = [], days = [] }) {
  const parts = [...(stay ? [{ kind: 'stay', ...bill(stay.h, { picks: stay.picks, stay: stay.nights, guests: stay.guests, breakfast: stay.breakfast }) }] : []), ...cars.map((c) => ({ kind: 'car', ...carBill(c) })), ...days.map((x) => ({ kind: 'day', ...tripBill(TRIPS.find((t) => t.id === x.id), x) }))];
  return { parts, total: parts.reduce((s, p) => s + p.total, 0) };
}
