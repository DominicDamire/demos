// A worker: where every flower of a bouquet goes takes a second or more on a phone, so it is worked out here and the page never stands still for it
import { arrange } from './bouquet.js'; import { gather } from './data.mjs'; import { build } from './flora.js';
onmessage = ({ data }) => { if (typeof data === 'string') { const s = build(data); return postMessage(s, [...new Set([s.tile, s.index, ...Object.values(s.at ?? {})].filter(Boolean).map(a => a.buffer))]); } // the shape of a flower, see adopt() in flora.js
  const { v, ...plan } = arrange(gather(data)); postMessage({ seed: data, plan }); }; // v holds functions: they cannot be sent
