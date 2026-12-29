// What was worked out beforehand for the four rooms, and the blocks their pieces stand on. Shapes and light come from Blender (Cycles): room.bin holds places and picture coordinates, the picture holds the finished light.
import * as THREE from './vendor/three.module.min.js';

export const PICK = { yard: 'a', reservoir: 'b', lamplighter: 'a', night: 'a' }; // yard: a worn block of stone. night: the end of an old timber sleeper. reservoir: a, a split block of dark stone. b, a ledge of old brick. lamplighter: a, two steps of dark marble with a brass line. b, walnut on brass
export const BLOCK = { yard: [2, -14.9, 20.5, 15, -0.4], reservoir: [2, -14.9, 20.5, 15, -0.4], lamplighter: [-2, -14.9, 23, 16.5, 0.4], night: [-2, -14.9, 21.5, 14.25, 0.4] }; // middle and half size on the ground: x, z, x, z. Then how far the piece is turned
const at = f => new URL('./assets/' + f, import.meta.url).href;

// Files can be asked for before anybody needs them. Whoever needs one takes it, there already or still on its way; one that did not come is asked for again
const asked = new Map(), taken = new Set(), ask = url => { let p = asked.get(url); if (!p) { asked.set(url, p = fetch(url).then(r => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.blob(); })); p.catch(() => asked.delete(url)); } return p; };
export const take = url => { const p = ask(url); asked.delete(url); taken.add(url); return p; };
// group after group, the next when the one before it is there: what is needed first has the line for itself
export async function early(...groups) { for (const g of groups) await Promise.allSettled(g.map(at).filter(u => !taken.has(u)).map(ask)); }

async function shapes(name) {
  const b = await new Response((await take(at(name + '.bin'))).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), long = new DataView(b).getUint32(0, true), out = {}; let o = 4 + long;
  for (const { name: part, n, i, wide, lo, sz } of JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, long)))) {
    const q = new Uint16Array(b, o, n * 3), p = new Float32Array(n * 3).map((_, k) => lo[k % 3] + q[k] / 65535 * sz[k % 3]), g = out[part] = new THREE.BufferGeometry();
    const u = new THREE.BufferAttribute(new Uint16Array(b, o + n * 6, n * 2), 2, true), ix = new (wide === 4 ? Uint32Array : Uint16Array)(b.slice(o + n * 10, o + n * 10 + i * wide)); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', u); g.setIndex(new THREE.BufferAttribute(ix, 1)); o += Math.ceil((n * 10 + i * wide) / 4) * 4;
  }
  return out;
}
// A picture is unpacked beside the page. With an <img> the browser unpacks it in the middle of the upload, and the page stands still for it: up to 240 ms for one picture. The unpacked one is large (16 MB for 2048 dots), so it goes as soon as the graphics card has it, and the small file stays, in case the card loses everything
// ponytail: only in browsers made from Chromium, where it was tested. Safari and Firefox go on with the <img>; widen it when somebody has compared the pictures there
const BESIDE = !!globalThis.navigator?.userAgentData && typeof createImageBitmap === 'function', AS_IT_IS = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, held = new Map();
const image = async b => { const url = URL.createObjectURL(b); try { return await new THREE.ImageLoader().loadAsync(url); } finally { URL.revokeObjectURL(url); } };
export async function texture(url) {
  const b = await take(url), t = new THREE.Texture(), beside = BESIDE && await createImageBitmap(b, AS_IT_IS).catch(() => null);
  t.image = beside || await image(b); t.needsUpdate = true; if (!beside) return t;
  t.userData.shape = beside.width / beside.height; /* the picture itself is gone after the upload */ t.flipY = false; t.onUpdate = () => { t.image?.close(); t.image = null; }; held.set(t, b); t.addEventListener('dispose', () => held.delete(t)); return t;
}
// after the graphics card has lost everything: unpacks the pictures again
export const again = () => Promise.all([...held].map(async ([t, b]) => { const i = await createImageBitmap(b, AS_IT_IS); if (held.has(t)) { t.image = i; t.needsUpdate = true; } else i.close(); }));
const picture = (name, light = true) => texture(at(name + '.webp')).then(t => { t.anisotropy = 4; if (light) t.colorSpace = THREE.SRGBColorSpace; return t; });

// everything one room needs, all at once. A phone in a tunnel gets three more tries, further and further apart
export async function baked(...what) { for (let n = 0; ; n++) try { return await open(...what); } catch (e) { if (n > 2) throw e; await new Promise(go => setTimeout(go, 1000 * 2 ** n)); } }
const stand = room => `${room}-stand-${PICK[room]}`;
// The yard and the tunnel are photographs on plain walls, the lamp store a photographed wall: they have no shapes of their own. Of the first two an upright phone gets only the part that it sees. The page asks for the same one early, by the same question (home.html)
export const UPRIGHT = '(max-aspect-ratio: 7/10)', SLIM = !!globalThis.matchMedia?.(UPRIGHT).matches;
const flat = room => room !== 'reservoir', sight = room => room + (SLIM && (room === 'yard' || room === 'night') ? '-s' : '');
export const files = (room, ...more) => [...(flat(room) ? [] : [room + '.bin']), stand(room) + '.bin', ...[sight(room), stand(room), ...more].map(f => f + '.webp')]; // their names
export const whole = room => picture(room); // for a phone that is turned on its side
async function open(room, ...more) {
  const own = stand(room), [walls, light, block, top, ...rest] = await Promise.all([flat(room) ? {} : shapes(room), picture(sight(room)), shapes(own), picture(own), ...more.map(m => picture(m, false))]);
  return { ...walls, light, block: block.stand, top, rest };
}

// The block. Its shade under the piece is a layer of its own (alpha), so that it goes when the piece goes
export const STONE = `uniform sampler2D uTop; uniform vec4 uBlock;
float beside(vec3 P){ return 1.-.72*exp(-length(max(abs(P.xz-uBlock.xy)-uBlock.zw,0.))*.42); }`;
// where the strap lies on it: half its width, how far before the middle of the block, half of the flat part, then the curve by which it leaves the stone (half axes of an ellipse), and the height of the top
const LIES = { yard: [9.4, 0.7, 2.6, 15, 10.5, -28.3], reservoir: [11.6, 0.7, 3, 15.5, 17, -28.3], lamplighter: [7, 0.1, 2.6, 15, 10.5, -30.31], night: [9.4, 0.7, 2.6, 15, 10.5, -29.31] };
// the lower step of the marble came without its top, because the upper one stands on it. Round the edge it is seen, so it is put back: the same stone, on the same picture
function lid(g, y) {
  g.computeBoundingBox(); const { min: a, max: b } = g.boundingBox, n = g.attributes.position.count, e = 0.3, more = (t, add) => { const x = new t.array.constructor(t.array.length + add.length); x.set(t.array); x.set(add, t.array.length); return new THREE.BufferAttribute(x, t.itemSize, t.normalized); };
  g.setAttribute('position', more(g.attributes.position, [a.x + e, y, a.z + e, b.x - e, y, a.z + e, b.x - e, y, b.z - e, a.x + e, y, b.z - e])); g.setAttribute('uv', more(g.attributes.uv, [0.03, 0.565, 0.9, 0.565, 0.9, 0.335, 0.03, 0.335].map(v => v * 65535))); g.setIndex(more(g.index, [n, n + 3, n + 2, n, n + 2, n + 1]));
}
export const block = (k, room, head, { level = '1.', polish = '' } = {}) => {
  const [x, z, w, d, turn] = BLOCK[room], [half, mid, flat, a, b, top] = LIES[room], f = n => `(${n.toFixed(4)})`; Object.assign(k.u, { uTop: { value: k.baked.top }, uBlock: { value: new THREE.Vector4(x, z, w, d) } }); if (polish) { lid(k.baked.block, -34.9); k.baked.block.computeVertexNormals(); }
  k.add(k.baked.block, `vec4 t=texture2D(uTop,vU); float here=exp(-dot(uPiece.xz,uPiece.xz)/260.); const mat2 T=mat2(${f(Math.cos(turn))},${f(Math.sin(turn))},${f(-Math.sin(turn))},${f(Math.cos(turn))}); vec2 p=T*(vP.xz-uBlock.xy)-vec2(0.,${f(mid)});
    float off=length(max(abs(p)-vec2(${f(half)},${f(flat)}),0.)), touch=1.-here*(.74*exp(-off*.95)+.24*exp(-off*.24)); // the dark line where the strap touches, and how it lets go
    vec3 c=t.rgb*2.*mix(1.,t.a,here)*touch*${level};
    ${polish && `// the polish. A ray that leaves the stone meets the strap standing on it, or goes on to the globes
    vec3 R=reflect(-V,N); vec2 r=T*R.xz; float y=max(vP.y-${f(top)},0.), F=.04+.96*pow(1.-max(dot(N,V),0.),5.), A=r.y*r.y/${f(a * a)}+R.y*R.y/${f(b * b)}, B=p.y*r.y/${f(a * a)}+(y-${f(b)})*R.y/${f(b * b)}, C=p.y*p.y/${f(a * a)}+(y-${f(b)})*(y-${f(b)})/${f(b * b)}-1., D=B*B-A*C, way=(-B-sqrt(max(D,0.)))/A, strap=here*step(0.,D)*step(0.,way)*smoothstep(${f(half + 0.6)},${f(half - 0.8)},abs(p.x+r.x*way))*mix(1.,smoothstep(.3,3.,y+R.y*way),smoothstep(${f(half - 0.8)},${f(half)},abs(p.x))); // beside the strap the reflection lets go softly: no black point runs out from under it
    ${polish}`}`, STONE + head, { sides: true }); };
