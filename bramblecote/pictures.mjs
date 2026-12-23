// The photographed surfaces, tex/ (README: credits). The page runs this file before three.js has arrived, so what the opening shows is already on the way when the garden asks for it.
// Not done with <link rel="preload" as="fetch">: on a slow line Chrome breaks a file off when the page takes it over half way (seen in 156)
export const FIRST_SEEN = ['wood', 'stone', 'gravel', 'turf', 'soil', 'cut'];
export const SMALL = !!globalThis.matchMedia && (matchMedia('(pointer: coarse)').matches || innerWidth < 700); // a phone or a narrow window: tex/small (256 px) is as fine as its picture of the whole garden can show, at a fifth of the weight
const ahead = {};
async function get(file) {
  const a = await fetch(new URL(`tex/${file}`, import.meta.url), { priority: 'low' }); if (!a.ok) throw new Error(`${a.status} ${file}`);
  return createImageBitmap(await a.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); // unpacked beside the page's own work
}
export function picture(file) { const p = ahead[file] ?? get(file); delete ahead[file]; return p; }
// The still picture first, then these: on a slow line they would hold it back
const still = globalThis.document?.querySelector('.poster'), seen = !still || still.complete ? Promise.resolve() : new Promise(ok => { still.addEventListener('load', ok); still.addEventListener('error', ok); });
seen.then(() => still?.classList.add('in')); // the sharp picture is there: its blurred stand-in (index.html) goes
if (globalThis.document) for (const f of ['sky.jpg', ...FIRST_SEEN.flatMap(k => ['', '-n'].map(n => `${SMALL ? 'small' : 'far'}/${k}${n}.webp`))]) (ahead[f] = seen.then(() => get(f))).catch(() => {}); // the garden hears of a failure when it asks
