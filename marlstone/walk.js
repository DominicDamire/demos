// Walk-inside page: walk.html?flat=<id>&floor=<3-42>. Room geometry is in flat.js, furniture in furnish.js.
// Bounced light is baked (assets/bake). The sun, its shadows and the reflections are live.
import * as THREE from 'three';
import { Reflector } from './vendor/addons/objects/Reflector.js';
import { FLATS, FLOORS, GARDENS, SKYROOM, skyEdge, flatOn, setOf, pageOf, nearest, frontOf } from './layouts.mjs';
import { Kit, TILE } from './flat.js';
import { outlook } from './outside.js';
import { unpack } from './pack.mjs';
import { V } from './assets/pack/v.js';
import { inR, stride } from './step.js';
import { highOf, cutOf, fixOf, TOP, EL as TILT, NEAR, fit, rest as hangs, middle, tray, names, landing, dive, along } from './above.js';
import { placeOn } from './data.mjs';
import { level } from './town.js';

const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), OVER = q.has('above') && parent !== self; // OVER: this page lies over the tower (home.js), which shows the flat from above first
const id = Object.hasOwn(FLATS, q.get('flat') || '') ? q.get('flat') : flatOn(+q.get('floor')) || 'one-bed', flat = FLATS[id], HIGH = highOf(flat), CUT = cutOf(flat), FIX = fixOf(flat);
let floor = nearest(parseInt(q.get('floor'), 10) || 24, flat.floors); const set = setOf(id, floor), page = pageOf(id, floor); // page: what is taken from this very place, looking out. each part of the tower has one kind of flat: the kind in the address wins over the floor
const still = matchMedia('(prefers-reduced-motion: reduce)');
const low = matchMedia('(pointer: coarse)').matches || innerWidth < 700, late = low || OVER; // late: the shaders for mirrors, reflections and clear glass come after you are in; until then the reflections are read from a file
const EYE = 1.6, EL = 20 * Math.PI / 180, SUN = new THREE.Vector3(-0.7071 * Math.cos(EL), Math.sin(EL), -0.7071 * Math.cos(EL)); // the bearing of the sun in the photograph, higher so it reaches the floor
const VIEWTURN = 0.534; // turns the panorama so that the city stands in front of the main windows
const LIGHT = { expo: 1, dim: 2.35, sun: 9, out: 1 }; // exposure, how far the eye opens in a room without a window, sun strength, brightness of the view

// peek.js has the page until the room is ready: the still picture, the last frame of the flight, and a picture of the room that turns
const P = window.peek, arrive = P.arrive; // arrive: flown in from the tower
const note = (shot) => { if (OVER) return; try { sessionStorage.setItem('leave', JSON.stringify({ id, floor, shot })); } catch { /* storage off or full: the tower opens as usual */ } }; // for the tower page: which flat and floor you come back from, and at the end your last picture
if (document.prerendering) document.addEventListener('prerenderingchange', () => note(), { once: true }); else note();

// ---- page furniture ----
const SHARED = !!flat.high /* a room of the whole building, not one of its flats */, GROUND = floor < FLOORS[0] /* the lobby has no number */, named = () => (GROUND ? flat.name : `${flat.name}, floor ${floor}`);
const facts = () => { document.title = `${GROUND ? flat.name : `${flat.name} on floor ${floor}`} | Marlstone Rise`; if (OVER) { $('what').children[0].textContent = named(); $('what').children[1].textContent = `${flat.size} m². ${matchMedia('(pointer: coarse)').matches ? 'Drag to turn it, tap' : 'Drag to turn it, W A S D to move, click'} a ${SHARED ? 'place' : 'room'} to go in.`; } };
const links = () => { $('flat').innerHTML = Object.entries(FLATS).map(([k, f]) => `<a${OVER ? ' target="_parent"' : ''} href="?flat=${k}&floor=${k === id ? floor : f.floors[0]}" aria-label="${f.name}, floors ${f.floors[0]} to ${f.floors.at(-1)}"${k === id ? ' aria-current="page"' : ''}>${f.short}</a>`).join(''); };
// the lift runs the whole tower. Inside this part of it only the view changes; past its ends it takes you to the next kind of flat
const STOPS = [0, 1, ...FLOORS, ...FLATS.garden.floors].sort((a, b) => a - b) /* the playground, the lobby, every floor with flats and the two gardens, as on the tower. The first two are both G */, beside = (n, by) => STOPS[STOPS.indexOf(n) + by], lift = $('floor'), storey = (n) => { const k = placeOn(n), f = FLATS[k], own = n < FLOORS[0]; $('count').textContent = own ? 'G' : n; $('car').style.setProperty('--car', n / 42); lift.setAttribute('aria-valuetext', own ? f.name : `Floor ${n}, ${f.name}`); $('fact').textContent = `${f.name}, ${f.size} m²`; document.querySelectorAll('.band').forEach((b) => b.classList.toggle('on', b.dataset.id === k)); document.querySelectorAll('[data-by]').forEach((b) => { b.disabled = beside(n, +b.dataset.by) === undefined; }); };
lift.insertAdjacentHTML('beforebegin', Object.entries(FLATS).map(([k, f]) => `<i class="band" data-id="${k}" style="--lo:${f.floors[0]};--hi:${f.floors.at(-1)}" aria-hidden="true">${f.short}</i>`).join('') + GARDENS.filter((n) => !GARDENS.includes(n - 1)).map((n) => `<i class="band" data-id="garden" style="--lo:${n};--hi:${n + 1}" aria-hidden="true">Garden</i>`).join('')); 
lift.min = 0; lift.style.setProperty('--lo', 0); lift.max = FLOORS.at(-1); lift.value = floor; storey(floor); links();
const pickOf = () => { const v = +lift.value, n = nearest(v, STOPS); return n === floor && v !== floor ? beside(floor, Math.sign(v - floor)) ?? floor : n; }; /* an arrow key steps over the upper storey of a garden */ lift.oninput = () => storey(pickOf());
const moveTo = (n) => { if (pageOf(placeOn(n), n) === page) return true; (OVER ? parent : window).location.href = new URL(`?flat=${placeOn(n)}&floor=${n}`, location.href); }; // another kind of flat, or the same one furnished differently, is another page
addEventListener('pageshow', (e) => { if (e.persisted) { lift.value = floor; storey(floor); } });
$('lt').textContent = named(); $('title').textContent = `Walk inside: ${flat.name}`; facts();
const fail = (msg) => { $('load').classList.remove('off', 'shot', 'peek'); document.body.classList.remove('flying', 'live'); $('still')?.remove(); $('peek')?.remove(); $('load').classList.add('fail'); $('ls').textContent = msg; above?.fail(msg); };
const above = OVER ? window.above = {} : null; if (above) { above.ready = new Promise((ok, no) => { above.ok = ok; above.fail = (m) => no(new Error(m)); }); $('back').addEventListener('click', (e) => { e.preventDefault(); above.ask(-1); }); } // what home.js drives: pose, enter, rise, settle, to

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, alpha: OVER, powerPreference: 'high-performance' }); } catch { fail('This browser cannot show 3D (WebGL is off or missing). Try another browser, or turn on hardware acceleration in its settings.'); }
if (renderer) start().catch((e) => { console.error(e); fail('The flat did not load. Check your connection and reload the page.'); });

async function start() {
  renderer.debug.checkShaderErrors = q.has('debug'); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = LIGHT.expo;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const px = { still: low ? 1.4e6 : 8.4e6, move: low ? 4.5e5 : 1.3e6 }, fullMove = px.move; let sharp = true, cw = 1, ch = 1, loss = false; // pixels per frame, whatever the window size: sharp when still, lighter while you move. cw, ch: the part of the canvas that is drawn on (resize). loss: moving is less sharp than standing still
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(64, 1, 0.05, 9000); camera.rotation.order = 'YXZ'; camera.layers.enable(1);

  // ---- loading: what the first room needs, then the other rooms in the order you would walk. The files come from assets/tools/shrink.mjs ----
  if (q.has('export')) return (await import('./assets/tools/export.js')).run(set);
  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy()), sharpFar = !low && renderer.capabilities.maxTextureSize >= 8192;
  let entered = false, got = 0, all = 0; const bar = () => { const v = got / all; $('fill').style.transform = `scaleX(${v})`; $('track').setAttribute('aria-valuenow', Math.round(v * 100)); $('ls').textContent = P.shown ? 'Drag to look round. You can walk in a moment.' : `${got} of ${all} files`; };
  const get = async (url, as) => { const first = !entered; if (first) all++; const r = await fetch(`${url}?v=${V}`, { cache: 'force-cache' }) /* the name changes with the contents, so a second visit asks for nothing */; if (!r.ok) throw new Error(`${url}: ${r.status}`); const v = await r[as](); if (first) { got++; bar(); } return v; };
  // pieces of work: one after another before you enter, one per frame afterwards, so that nothing stutters
  const hush = () => OVER && !!parent.hush?.(); // the tower is being used and this page is only getting ready behind it: wait
  const soon = (f) => new Promise((ok, no) => { const go = () => { if (hush()) return requestAnimationFrame(go); try { ok(f()); } catch (e) { no(e); } }; setTimeout(go); }), jobs = [], later = (f) => new Promise((ok, no) => jobs.push(() => { try { ok(f()); } catch (e) { no(e); } })), run = (f) => (entered ? later : soon)(f);
  const slices = async (it) => { for (;;) { const r = await run(() => { const t = performance.now(); let r; do r = it.next(); while (!r.done && performance.now() - t < 6); return r; }); if (r.done) return r.value; } };
  // pictures are unpacked off the main thread; Safari before 17 cannot turn them over while it does
  const ua = navigator.userAgent, whole = typeof createImageBitmap === 'function' && !(/^((?!chrome|android).)*safari/i.test(ua) && +(ua.match(/Version\/(\d+)/)?.[1] ?? 17) < 17);
  const pic = async (url, flip) => { const b = await get(url, 'blob'); if (whole) return createImageBitmap(b, { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); const u = URL.createObjectURL(b), i = new Image(); i.src = u; await i.decode(); return i; };
  // a surface starts with one flat pixel in each place and gets its picture when that is there, without a new shader
  const flatPx = (c) => { const e = document.createElement('canvas'); e.width = e.height = 1; const x = e.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return e; };
  const tex = {}, owner = new Map(), hold = (key, url, px, how = {}, flip = true, small = null) => { if (tex[key]) return tex[key]; const t = Object.assign(new THREE.Texture(flatPx(px)), how); t.flipY = flip && !whole; t.needsUpdate = true; const e = { t, copies: [t], small, file: () => tex[key].coming ||= pic(url, flip) , sketch: () => pic(small, flip) }; owner.set(t, e); return tex[key] = e; };
  const fill = (e, img) => { e.t.image = img; for (const c of e.copies) c.dispose(); /* all let go first: copies share one texture on the card */ e.t.needsUpdate = true; for (const c of e.copies) { if (c !== e.t) c.version++; renderer.initTexture(c); } img.close?.(); };
  $('view').addEventListener('webglcontextrestored', () => location.reload()); // the pictures are let go once they are on the card
  // a very big one holds the page for a tenth of a second: it goes in strips, one per frame, and is shown when all of it is there
  const strips = async (e, img) => { const { t } = e, mips = t.generateMipmaps, { width: w, height: h } = img, high = Math.ceil(5e5 / w), to = new THREE.Vector2(); await run(() => { t.dispose(); t.image = img; t.source.dataReady = false; t.needsUpdate = true; renderer.initTexture(t); });
    for (let y = 0; y < h; y += high) { const some = new THREE.Texture(await createImageBitmap(img, 0, y, w, Math.min(high, h - y), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); await run(() => { t.generateMipmaps = mips && y + high >= h; renderer.copyTextureToTexture(some, t, null, to.set(0, y)); t.generateMipmaps = mips; some.image.close(); }); } t.source.dataReady = true; img.close(); };
  const full = async (e) => { const img = await e.file(); await ((entered || OVER) && whole && e.copies.length === 1 && img.width * img.height > 2e6 ? strips(e, img) : run(() => fill(e, img))); }, owing = [];
  const bring = (e) => e.here ||= (async () => { if (entered || !e.small) return full(e); const img = await e.sketch(); await run(() => fill(e, img)); owing.push(e); })(); // before you enter, small pictures will do
  const RGB = { colorSpace: THREE.SRGBColorSpace }, REP = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping };
  // the town takes 0.9 MB: until it is there, a picture of it stands in the windows, taken from the start on the middle floor of this kind of flat
  const atlas = hold('atlas', `assets/bake/${set}.webp`, '#888', { generateMipmaps: false, minFilter: THREE.LinearFilter }, false), ahead = hold('ahead', `assets/pack/${page}-out.webp`, '#9ab', { ...RGB, wrapS: THREE.RepeatWrapping }), base = [bring(atlas), bring(ahead).catch(() => {})];
  const view = hold('view', 'assets/t/view-s.webp', '#9ab', { ...RGB, wrapS: THREE.RepeatWrapping }), far = sharpFar && hold('far', 'assets/t/view-far.webp', '#9ab', { ...RGB, wrapS: THREE.RepeatWrapping });
  const land = hold('land', low ? 'assets/pack/s/ground.webp' : 'city/ground.webp', '#000', { anisotropy: aniso }, false), street = hold('street', `city/street${low ? '-s' : ''}.webp`, '#444', { ...RGB, anisotropy: aniso }, false), tree = hold('tree', low ? 'assets/pack/s/tree.webp' : 'city/tree.webp', '#454', RGB);
  const bins = {}, bin = (n) => bins[n] ||= get(`assets/pack/${set}-${n}.bin`, 'blob').then((b) => new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const now = arrive ? 'in' : 'start', then = arrive ? 'start' : 'in', opening = ['shell', 'first', now]; /* the walls, and what is seen from where you come in */ for (const p of [...base, ...opening.map(bin)]) p.catch(() => {}); // a failure is told where it is waited for
  const list = await get(`assets/pack/${set}.json`, 'json'), kit = Object.assign(new Kit(set, undefined, floor), { solids: list.solids, mirrors: list.mirrors.map((d) => ({ ...d, M: new THREE.Matrix4().fromArray(d.M) })) });
  const shared = { uTop: { value: OVER ? FIX : 99 }, uIn: { value: 0 } /* the hanging lamps: 0 gone, 1 there */, uMap: { value: atlas.t }, uV: { value: list.light[0] }, uLo: { value: Math.log2(list.light[1]) }, uSpan: { value: Math.log2(list.light[2] / list.light[1]) } };

  // ---- outside: one photographed city, so far off that it does not move as you walk. The band round the horizon, the only part seen from near enough, is there twice as sharp ----
  const BAND = [-12.0043, 5.9801], outU = { uView: { value: ahead.t }, uFar: { value: far ? far.t : view.t }, uHalf: { value: 0 }, uGain: { value: LIGHT.out }, uHdr: { value: 0 }, uTurn: { value: VIEWTURN }, uLod: { value: 0 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: outU,
    vertexShader: 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D uView, uFar; uniform float uGain, uHdr, uTurn, uLod, uHalf; varying vec3 vP;
      void main() { vec3 d = normalize(vP - cameraPosition); float e = asin(clamp(d.y, -1.0, 1.0)) * 57.29578;
        float a = atan(d.z, d.x) * 0.15915494 + 0.5 + uTurn, k = uHalf * smoothstep(${BAND[0]}, ${BAND[0] + 1.5}, e) * smoothstep(${BAND[1]}, ${BAND[1] - 1.5}, e); vec3 c = textureLod(uView, vec2(a, clamp((e + 62.0) / 124.0, 0.002, 0.998)), max(0.0, uLod - uHalf)).rgb;
        if (k > 0.0) c = mix(c, textureLod(uFar, vec2(a, (e - (${BAND[0]})) / ${(BAND[1] - BAND[0]).toFixed(4)}), uLod).rgb, k);
        float l = dot(c, vec3(0.3, 0.59, 0.11)); gl_FragColor = vec4(c * uGain * (1.0 + uHdr * l * l * 4.0), 1.0);
        #include <colorspace_fragment>
      }` }));
  dome.frustumCulled = false; dome.renderOrder = 4; dome.onBeforeRender = (_, __, c) => { dome.position.setFromMatrixPosition(c.matrixWorld); dome.updateMatrixWorld(); dome.modelViewMatrix.multiplyMatrices(c.matrixWorldInverse, dome.matrixWorld); }; scene.add(dome);
  // the streets below: the real buildings round the plot, seen from this floor and this side of the tower. The photograph stays level behind them
  let town = null; const setFloor = () => town?.stand(id, floor, flat.openings.find((o) => o.glaze && o.axis === 'z').c);

  // ---- sun ----
  const sun = new THREE.DirectionalLight('#ffd8a6', LIGHT.sun * (flat.high ? 0.78 : 1)), mid = new THREE.Vector3(flat.w / 2 - (flat.rooms.some((r) => r.out) ? 2 : 0), 1, flat.d / 2), R = Math.hypot(flat.w + (flat.rooms.some((r) => r.out) ? 4.5 : 1), flat.d + 1) / 2 + 0.3;
  sun.position.copy(mid).addScaledVector(SUN, 25); sun.target.position.copy(mid); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 5, far: 45 }); sun.shadow.mapSize.setScalar(low ? 2048 : 4096); sun.shadow.normalBias = 0.012; sun.shadow.bias = -0.0002; sun.shadow.radius = flat.high ? 3.6 : 2.2; scene.add(sun, sun.target);
  if (flat.high) { const X = new THREE.Vector3(0, 1, 0).cross(SUN).normalize(), Y = SUN.clone().cross(X), reach = (a) => { const v = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => a.dot(new THREE.Vector3(i & 1 ? flat.w : 0, i & 2 ? HIGH : 0, i & 4 ? flat.d : 0).sub(mid))); return [Math.min(...v) - 0.3, Math.max(...v) + 0.3]; }; [sun.shadow.camera.left, sun.shadow.camera.right] = reach(X); [sun.shadow.camera.bottom, sun.shadow.camera.top] = reach(Y); } // a long low hall: the map holds no more than it, so its edges stay fine
  // Walls are single sheets, and within 2 cm behind one the shadow map's bias lets the sun through: a bright line up the far corner. A slab nobody sees, inside the wall there, throws the shadow from its outer face
  { const g = new THREE.BoxGeometry(0.05, HIGH, 0.7), m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.FrontSide }); for (const r of flat.rooms) if (!r.out && !flat.high) { const p = new THREE.Mesh(g, m); p.position.set(r.x0 - 0.035, HIGH / 2, r.z1 - 0.3); p.castShadow = true; scene.add(p); } }

  // ---- materials ----
  const rooms = Object.fromEntries(flat.rooms.map((r) => [r.id, { r, mats: [], colour: new Set(), relief: new Set(), ready: false, u: { uP: { value: new THREE.Vector3((r.x0 + r.x1) / 2, 1.35, (r.z0 + r.z1) / 2) }, uA: { value: new THREE.Vector3(r.x0 - (r.out ? 60 : 0.02), r.out ? -80 : -0.02, r.z0 - (r.out ? 60 : 0.02)) }, uB: { value: new THREE.Vector3(r.x1 + (r.out ? 0 : 0.02), r.out ? 200 : HIGH + 0.02, r.z1 + (r.out ? 60 : 0.02)) }, uRef: { value: 1 }, uFull: { value: 0.4 } /* the light an open floor gets here: more where there is a window */, uLift: { value: 1 }, uHang: { value: [0, 1, 2].map(() => new THREE.Vector3(0, 0, -1)) } } }]));
  rooms.out = rooms[flat.rooms.find((r) => r.out)?.id] || rooms[flat.rooms[0].id];
  const envPars = THREE.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = inverseTransformDirection( reflectVec, viewMatrix );', `reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
    vec3 bq = max((uB - vWp) / reflectVec, (uA - vWp) / reflectVec); reflectVec = vWp + reflectVec * max(min(min(bq.x, bq.y), bq.z), 0.0) - uP;`);
  // cloth lets the sun through: light from behind, read a hand's width nearer the sun so a curtain does not shade its own back
  const CLOTH = `#include <lights_fragment_begin>
    #if NUM_DIR_LIGHTS > 0
    { float back = saturate(-dot(geometryNormal, directionalLights[0].direction)); vec3 s = directionalLights[0].color * back * 0.3;
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      s *= getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowIntensity, directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]);
      #endif
      reflectedLight.directDiffuse += s * BRDF_Lambert(material.diffuseColor) * vec3(1.0, 0.9, 0.76); }
    #endif`;
  // glass: only its reflection is drawn, stronger at a slant
  const PANE = 'float fr = 0.04 + 0.96 * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 5.0); gl_FragColor = vec4(totalSpecular * 0.9, 0.03 + 0.5 * fr);';
  // cloth has a pale edge where its fibres stand up; a lamp is brightest where the bulb is. A number each (x cloth, y shade, z globe), so it is still one shader
  const FUZZ = /velvet|linen|poplin|wool|terry|Fabric|Carpet/;
  // nothing made by hand is one even tone: a slow drift in shine and a slighter one in colour, by place in the room
  const DRIFT = `float dn(vec3 p) { vec3 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); vec4 h = vec4(0.0, 57.0, 113.0, 170.0) + dot(i, vec3(1.0, 57.0, 113.0)), a = fract(sin(mod(h, 6283.1)) * 4375.5), b = fract(sin(mod(h + 1.0, 6283.1)) * 4375.5); vec4 m = mix(a, b, f.x); vec2 n = mix(m.xz, m.yw, f.y); return mix(n.x, n.y, f.z); }`;
  // the hall's shadows fall far and are seen close: sixteen looks at the map instead of five, over a wider ring, so an edge is soft and not a saw
  const SOFT = flat.high && THREE.ShaderChunk.shadowmap_pars_fragment.replace(/shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5[\s\S]*?\) \* 0\.2;/, 'shadow = 0.0; for (int i = 0; i < 16; i++) shadow += texture(shadowMap, vec3(shadowCoord.xy + vogelDiskSample(i, 16, phi) * radius, shadowCoord.z)); shadow *= 0.0625;');
  // ribs seen from the far end of the hall are a pixel wide, and light faces and dark sides would beat against the screen in waves: from 4 pixels a rib down, both ease to the tone they make together
  const RIBS = `{ vec3 q = normalize(vViewPosition), n = inverseTransformDirection(nonPerturbedNormal, viewMatrix), v = cameraPosition - vWp; float px = length(dFdx(q)) * dot(v, v) / max(abs(v.z), 0.01), far = smoothstep(0.2, 0.55, px / 0.08);
          outgoingLight *= mix(1.0, mix(n.x > 0.0 ? 5.0 : 3.6, 0.7, smoothstep(0.2, 0.9, -n.z)), far); }`;
  const patch = (m, kind, u, how, soft = [0, 0, 0]) => {
    m.onBeforeCompile = (s) => {
      if (flat.high && kind === 'lm') s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(0.08));'); // towards the low sun the glare on stone would wash out its joints
      if (SOFT) s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', SOFT);
      Object.assign(s.uniforms, shared, u, { uSoft: { value: new THREE.Vector3(...soft) }, uFix: { value: soft[3] } });
      if (how === 'cloth') { s.vertexShader = s.vertexShader.replace('#include <shadowmap_vertex>', `worldPosition.xyz += vec3(${SUN.toArray().map((v) => (v * 0.11).toFixed(4))});\n#include <shadowmap_vertex>`); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', CLOTH); }
      if (how === 'pane' || how === 'sheet') s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', how === 'pane' ? PANE : PANE.replace('* 0.9', '* 0.35')).replace('#include <premultiplied_alpha_fragment>', '');
      else s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>${low ? '' : `
        { float d = dn(vWp * 1.7) * 0.6 + dn(vWp * 6.3) * 0.4; roughnessFactor = clamp(roughnessFactor * (0.78 + 0.44 * d), 0.04, 1.0); diffuseColor.rgb *= 0.965 + 0.07 * dn(vWp * 2.3 + 9.0); }`}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #ifdef USE_NORMALMAP
        { float nv = abs(dot(normal, normalize(vViewPosition))), y = (vNormalMapUv.y - 0.42) / 0.34; totalEmissiveRadiance *= mix(vec3(1.0), vec3(1.0, 0.93, 0.84) * (0.45 + 0.85 * exp(-y * y)), uSoft.y) * mix(vec3(1.0), mix(vec3(0.42, 0.29, 0.17), vec3(1.0), nv), uSoft.z); }
        #endif`).replace('#include <opaque_fragment>', `
        outgoingLight += diffuseColor.rgb * bE * uSoft.x * 0.22 * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
        ${OVER ? 'outgoingLight *= uLift;' : ''}
        { float l = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722)) * ${LIGHT.expo.toFixed(3)}, a = ${flat.high ? '0.58' : '0.8'} + uSoft.y + uSoft.z; if (l > a) outgoingLight *= (a + (l - a) / (1.0 + (l - a) / ${flat.high ? '0.5' : '0.9'})) / l; } // white cloth in the sun keeps its folds: the brightest part is eased down before the tone curve
        ${how === 'ribs' ? RIBS : ''}
        #include <opaque_fragment>`);
      const V = kind === 'vx';
      s.vertexShader = `varying vec3 vWp; ${V ? 'attribute vec4 bk; varying vec3 vBk; uniform float uV;' : 'attribute vec2 uvb; varying vec2 vUvb;'}\n` + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz; ${V ? 'vBk = bk.rgb * bk.a * bk.a * uV;' : 'vUvb = uvb;'}`);
      s.fragmentShader = `varying vec3 vWp; uniform vec3 uP, uA, uB, uSoft; uniform float uRef, uFull; ${OVER ? 'uniform float uLift, uTop, uIn, uFix; uniform vec3 uHang[3]; bool hangs() { return vWp.y > 1.25 && vWp.z < ' + (flat.high ? flat.d - 0.15 : 99).toFixed(2) + ' && (distance(vWp.xz, uHang[0].xy) < uHang[0].z || distance(vWp.xz, uHang[1].xy) < uHang[1].z || distance(vWp.xz, uHang[2].xy) < uHang[2].z); }' : ''} ${low ? '' : DRIFT} ${V ? 'varying vec3 vBk;' : 'varying vec2 vUvb; uniform sampler2D uMap; uniform float uLo, uSpan;'}\n` + s.fragmentShader.replace('#include <clipping_planes_fragment>', OVER ? '#include <clipping_planes_fragment>\nif (uTop < 9.0 && ((uFix > 0.5 && vWp.y > uTop) || (uIn <= 0.0 && hangs()))) discard; // from above: what is fixed to the ceiling is gone with it' : '#include <clipping_planes_fragment>').replace('#include <opaque_fragment>', OVER ? '#include <opaque_fragment>\n#ifndef OPAQUE\nif (uTop < 9.0 && uIn < 1.0 && hangs()) gl_FragColor.a *= uIn; // on the way a hanging lamp fades in\n#endif' : '#include <opaque_fragment>').replace('#include <envmap_physical_pars_fragment>', envPars).replace('#include <lights_fragment_maps>', `
        vec3 bE = ${V ? 'vBk' : 'exp2(texture2D(uMap, vUvb).rgb * uSpan + uLo)'};
        float bL = dot(bE, vec3(0.3, 0.59, 0.11));
        ${V ? '' : 'if (dot(geometryNormal, viewMatrix[1].xyz) > 0.9) bE *= clamp(pow(bL / uFull, 0.5), 0.4, 1.0);'} // what stands on a floor shades it: a little deeper than the bake
        #if defined(USE_NORMALMAP_TANGENTSPACE)
        bE *= clamp(1.0 + 0.8 * dot(geometryNormal - nonPerturbedNormal, (viewMatrix * vec4(0.0, 0.45, -0.9, 0.0)).xyz), 0.6, 1.5); // light mostly comes from the window side, so the weave catches it
        #endif
        irradiance += bE;
        radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * clamp(pow(bL / uRef, 0.75), 0.06, 1.0);`);
    };
    m.customProgramCacheKey = () => kind + low + how;
  };
  const canvasTex = (draw) => { const c = document.createElement('canvas'); c.width = 384; c.height = 512; draw(c.getContext('2d'), 384, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const kitTex = (room, n, s, k = 1) => { const e = hold(n + s, low && list.half.includes(`${n}_${s}`) ? `assets/pack/s/${n}_${s}.webp` : `assets/t/${n}_${s}.webp`, s === 'n' ? '#8080ff' : s === 'r' ? '#c0c0c0' : list.means[n], { ...REP, anisotropy: aniso, ...(s === 'c' && RGB) }, true, s === 'c' && list.small.includes(n + '_c') ? `assets/pack/s/${n}_c.webp` : null); e.t.repeat.setScalar(1 / TILE[n]); (s === 'c' ? room.colour : room.relief).add(e); if (k === 1) return e.t;
    const c = (e.fine ||= {})[k]; if (c) return c; const t = e.fine[k] = e.t.clone(); t.repeat.multiplyScalar(k); t.version = 1; /* the picture itself is not sent again */ e.copies.push(t); return t; };
  const modelTex = (room, n, colour) => { const e = hold(n, `assets/pack/${n}.webp`, colour ? '#fff' : list.means[n] || /* no relief */ '#8080ff', { ...REP, ...(colour && RGB) }, false, colour && list.small.includes(n) ? `assets/pack/s/${n}.webp` : null); (colour ? room.colour : room.relief).add(e); return e.t; };
  // clear glass bends what is behind it, and for that three.js draws the whole flat a second time in every frame. From above, where a glass is a few pixels, and until its shaders are there, it is plain see-through
  let glassOn = !late; const bend = new Map(), clearly = (on = glassOn && !up) => { for (const [m, k] of bend) if (m.transmission !== (on ? k : 0)) { m.transmission = on ? k : 0; m.transparent = !on; m.opacity = on ? 1 : 0.24; m.depthWrite = on; m.needsUpdate = true; } };
  const art = {}, cache = new Map(), LID = new Set(['ceiling', 'skin', flat.high ? 'soffit' : 'coping', 'slat', 'spots', 'canopy', ...(flat.high ? ['globe'] : [])]), lids = []; let up = OVER, trip = null; // up: seen from above, with the lid off. It is still there for the sun
  const lid = (on) => { up = !on; renderer.setClearAlpha(on ? 1 : 0); /* from above the tower is seen through this canvas; inside nothing may be: a tree writes its colour but keeps the alpha it finds, and over an empty canvas it was a white ghost of the page behind */ shared.uTop.value = on ? 99 : FIX; for (const m of lids) m.colorWrite = m.depthWrite = on; storeys(); clearly(); show(null); if (box) box.visible = up; };
  const storeys = () => town?.over?.forEach((m) => { m.visible = !up; }); let box = null; // storeys: from above you would look down through the ones over the hall
  const even = (type, v) => { const t = new THREE.DataTexture(v, 1, 1, THREE.RGBAFormat, type); t.needsUpdate = true; return t; }, flush = even(THREE.FloatType, new Float32Array([0.5, 0.5, 1, 1])), rough1 = even(THREE.UnsignedByteType, new Uint8Array([255, 255, 255, 255]));
  const material = (p, kind) => {
    const key = (p.mat || p.src) + '|' + p.room + kind; if (cache.has(key)) return cache.get(key);
    const d = p.mat ? kit.mats[p.mat] : list.mats[p.src], room = rooms[p.room]; let m;
    if (p.mat) {
      m = new THREE.MeshStandardMaterial({ color: d.color || '#fff', roughness: d.rough ?? 1, metalness: d.metal || 0, transparent: !!d.transparent, opacity: d.opacity ?? 1, side: d.side || 0 });
      if (d.emissive) { m.emissive.set(d.emissive); m.emissiveIntensity = d.ei; } if (d.env) m.envMapIntensity = d.env; /* a glaze or a polish that shows more of the room */
      if (d.tex) { m.map = kitTex(room, d.tex, 'c'); m.normalMap = kitTex(room, d.tex, 'n'); m.roughnessMap = kitTex(room, d.tex, 'r'); m.normalScale.setScalar(d.n ?? 1); }
      if (d.fold) { m.normalMap = kitTex(room, 'linen_folds', 'n'); m.normalScale.setScalar(d.fold); }
      if (d.nr) { m.normalMap = kitTex(room, d.nr, 'n', d.k); m.roughnessMap = kitTex(room, d.nr, 'r', d.k); m.normalScale.setScalar(d.n); }
      if (d.draw) m.map = art[p.mat] ||= canvasTex(d.draw);
      if (d.transparent) m.depthWrite = false;
    } else {
      const { color, physical: ph, map, normalMap, roughnessMap, normalScale, ...rest } = d; m = new THREE[ph ? 'MeshPhysicalMaterial' : 'MeshStandardMaterial'](rest); m.color.fromArray(color); if (ph) { const { specularColor, ...more } = ph; Object.assign(m, more); m.specularColor.fromArray(specularColor); }
      if (map) m.map = modelTex(room, map, true); if (normalMap) { m.normalMap = modelTex(room, normalMap); m.normalScale.fromArray(normalScale); } if (roughnessMap) m.roughnessMap = m.metalnessMap = modelTex(room, roughnessMap);
      if (m.transparent && m.opacity === 1 && m.map) { m.transparent = false; m.alphaTest = 0.5; }
    }
    if (flat.high && ['frame', 'dark', 'skirt'].includes(p.mat)) m.shadowSide = THREE.FrontSide; /* three.js throws shadows from the far side of a solid: under a low rail on the floor that starts too late and the sun shows as teeth */
    m.dithering = true; m.envMap = room.env; const how = ['curtain', 'blind'].includes(p.mat) ? 'cloth' : p.mat === 'glass' ? 'pane' : p.mat === 'glassSheet' ? 'sheet' : /^rib\d/.test(p.mat) ? 'ribs' : ''; if (how === 'pane' || how === 'sheet') m.premultipliedAlpha = true; else if (!how && !m.normalMap && !m.roughnessMap) { m.normalMap = flush; m.roughnessMap = rough1; } /* exactly flat: the same picture from one shader less to make */ patch(m, kind, room.u, how, [+FUZZ.test(p.mat ? d.tex || d.nr || '' : d.map || ''), +(p.mat === 'shade'), +(p.mat === 'globe'), +['plastic', 'glow'].includes(p.mat)]); room.mats.push(m); m.userData.see = !!m.transparent; if (OVER && ['pendant', 'black', 'glow', 'globe'].includes(p.mat)) m.transparent = true; /* a hanging lamp can fade */ if (m.transmission > 0) { bend.set(m, m.transmission); clearly(); } if (OVER && (LID.has(p.mat) || flat.high && (p.room === 'out' || p.room === 'doors' && p.mat === 'glow'))) { /* with the lid of a hall goes the street before it: canopy, roof edge, paving */ lids.push(m); m.colorWrite = m.depthWrite = !up; } if (flat.high && p.mat === 'coping') m.colorWrite = m.depthWrite = false; /* the slab over a hall only keeps the sun out: the storeys above it are in outside.js */ cache.set(key, m); return m;
  };

  // ---- meshes ----
  const shell = [], solid = [], own = (n, p) => ({ ...p, room: p.room || n }), stand = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)).setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3)) /* without normals three.js makes another shader */, rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  // shaders are made by the card beside everything else, for the screen and for the reflections, before anything is drawn with them: a first use would hold up the page. A phone gets its room reflections from a file, so there the second kind waits for the mirrors
  const shaders = async (meshes, screen = true, glass = !late) => { const wait = [], make = (l) => { const g = new THREE.Group(); g.children = l; if (screen) wait.push(renderer.compileAsync(g, camera, scene)); if (!glass) return; renderer.setRenderTarget(rt); wait.push(renderer.compileAsync(g, camera, scene)); renderer.setRenderTarget(null); }, side = (l, v) => l.forEach((o) => { o.material.side = v; o.material.needsUpdate = true; });
    for (let i = 0; i < meshes.length; i += 4) await run(() => { const some = meshes.slice(i, i + 4), thick = some.filter((o) => o.material.transmission > 0 && o.material.side === THREE.DoubleSide); make(some); if (thick.length) { side(thick, THREE.BackSide); make(thick); side(thick, THREE.DoubleSide); } /* three.js draws the far side of clear glass on its own */ }); await Promise.all(wait); };
  const dress = async (n) => { const had = cache.size; await run(() => { for (const p of list.rooms[n].parts) material(own(n, p), p.lm ? 'lm' : 'vx'); }); await shaders([...cache.values()].slice(had).map((m) => new THREE.Mesh(stand, m)).concat(new THREE.Sprite(glow))); };
  // the air round a lit lamp: one soft disc for each shade, where its points are
  const glow = new THREE.SpriteMaterial({ map: canvasTex((c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(255,255,255,${(1 - i / 8) ** 2.4})`); c.setTransform(1, 0, 0, h / w, 0, 0); c.translate(0, (w - h) / 2); c.fillStyle = g; c.fillRect(0, 0, w, h); }), color: '#ffc27a', opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false });
  const clumps = (m, gap = 0.12, high = 1) => { const v = new THREE.Vector3(), P = m.geometry.attributes.position, each = []; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrix); v.y *= high; let b = each.find((b) => b.distanceToPoint(v) < gap); if (!b) each.push(b = new THREE.Box3()); b.expandByPoint(v); } return each; };
  const halo = (m) => { const v = new THREE.Vector3(); return clumps(m).map((b) => { const s = new THREE.Sprite(glow); b.getCenter(s.position); s.scale.setScalar(b.getSize(v).length() * 1.7); s.raycast = () => {}; s.renderOrder = 6; s.userData.room = m.userData.room; return s; }); };
  const build = async (n) => {
    const R = list.rooms[n], { geos, light } = await slices(unpack(R, await bin(n))); delete bins[n]; const A = (a, k, norm) => a && new THREE.BufferAttribute(a, k, norm);
    const G = geos.map((g, i) => { const b = new THREE.BufferGeometry(); b.setAttribute('position', A(g.position, 3)); b.setAttribute('normal', A(g.normal, 4, true)); b.setAttribute('uv', A(g.uv, 2)); if (g.uv1) b.setAttribute('uvb', A(g.uv1, 2)); b.setIndex(A(g.index, 1)); return b; });
    const halos = [], made = R.parts.map((q, i) => {
      const p = own(n, q); let g = G[p.g]; if (!p.lm) { const b = new THREE.BufferGeometry(); for (const k in g.attributes) b.setAttribute(k, g.attributes[k]); b.setIndex(g.index); b.setAttribute('bk', A(light[i], 4, true)); g = b; }
      const m = new THREE.Mesh(g, material(p, p.lm ? 'lm' : 'vx')); if (p.M) m.matrix.fromArray(p.M); m.matrixAutoUpdate = false; m.matrixWorld.copy(m.matrix);
      m.castShadow = !m.material.userData.see && !['shade', 'globe', 'glow'].includes(p.mat); m.receiveShadow = true; if (m.material.userData.see) m.renderOrder = 5; m.userData.room = p.room; m.userData.k = q.k; if (p.lm) shell.push(m); if (p.mat === 'shade' || p.mat === 'globe') halos.push(...halo(m)); if (OVER && (p.mat === 'globe' || p.mat === 'pendant')) clumps(m, 0.4, 0).slice(0, 3).forEach((b, i) => { const c = b.getCenter(new THREE.Vector3()); rooms[p.room].u.uHang.value[i].set(c.x, c.z, b.max.x - c.x + 0.03); if (p.mat === 'globe') halos.at(-1).userData.hang = true; }); return m;
    }); return made.concat(halos);
  };
  // first use of a mesh: its points go to the card and its shader is tied to them. A few at a time, on a few pixels, before the room is shown
  const warm = async (meshes) => { for (let i = 0; i < meshes.length; i += 16) await run(() => { const was = scene.children, some = meshes.slice(i, i + 16), cut = some.map((m) => m.frustumCulled), v = renderer.getViewport(new THREE.Vector4()), px = renderer.getPixelRatio(); renderer.shadowMap.needsUpdate = !sun.shadow.map; scene.children = [sun, sun.target, ...some]; for (const m of some) { m.frustumCulled = false; m.visible = true; } if (glassOn) { renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); } renderer.setViewport(0, 0, 4 / px, 4 / px); renderer.render(scene, camera); renderer.setViewport(v); some.forEach((m, j) => { m.frustumCulled = cut[j]; }); /* the trees and cars of the town are placed by their shader and must never be left out */ scene.children = was; dirty = true; }); };
  const put = (meshes) => { for (const m of meshes) { scene.add(m); solid.push(m); } };

  // ---- mirrors: a real reflection while you are near, the room probe otherwise ----
  const mirrors = kit.mirrors.map((d) => {
    const r = new Reflector(d.round ? new THREE.CircleGeometry(d.w / 2, 64) : new THREE.PlaneGeometry(d.w, d.h), { textureWidth: low ? 384 : 1024, textureHeight: low ? 384 : Math.round(1024 * Math.min(1.5, d.h / d.w)), multisample: low ? 0 : 4, clipBias: 0.001, color: 0xf2f5f4 });
    d.M.decompose(r.position, r.quaternion, r.scale); r.updateMatrixWorld(); r.visible = false; r.userData = { tall: Math.min(1.5, d.h / d.w), w: d.w / 2, p: r.position.clone(), n: new THREE.Vector3(0, 0, 1).applyQuaternion(r.quaternion) }; scene.add(r); return r;
  });

  // ---- only what can be seen: follow the line of sight from room to room through the doorways ----
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), glazed = new Set(), doors = [];
  const roomAt = (x, z) => flat.rooms.find((r) => x > r.x0 - 0.06 && x < r.x1 + 0.06 && z > r.z0 - 0.06 && z < r.z1 + 0.06), openAir = flat.rooms.some((r) => r.out);
  for (const o of flat.openings) {
    const [a, b] = o.at, side = (v) => (o.axis === 'z' ? roomAt(o.c, v) : roomAt(v, o.c)), A = side(a - 0.1), B = side(b + 0.1), m = (a + b) / 2;
    if (o.glaze) { for (const r of [A, B]) if (r) rooms[r.id].u.uFull.value = 1.2; if (A) glazed.add(A.id); if (B) glazed.add(B.id); } else if (A && B && !o.entry) doors.push({ A: A.id, B: B.id, p: [-1, 1].map((q) => { const e = o.c + q * (o.w / 2 + 0.08); return o.axis === 'z' ? [e, m] : [m, e]; }) });
  }
  const arc = (x, z, [p, q]) => { const a = Math.atan2(p[0] - x, p[1] - z), h = wrap(Math.atan2(q[0] - x, q[1] - z) - a) / 2; return [a + h, Math.abs(h) + 0.01]; };
  const look = (seen, id, x, z, mid, half, from) => {
    if (flat.high) { for (const r of flat.rooms) seen.add(r.id); return seen.add('out'); } // one hall, and the street before it
    seen.add(id);
    for (const d of doors) {
      if (d === from || (d.A !== id && d.B !== id)) continue; const next = d.A === id ? d.B : d.A, [p, q] = d.p;
      if (Math.hypot((p[0] + q[0]) / 2 - x, (p[1] + q[1]) / 2 - z) < 0.75) { look(seen, next, x, z, mid, half, d); continue; } // standing in the doorway
      const [m, h] = arc(x, z, d.p), k = wrap(m - mid), lo = Math.max(-half, k - h), hi = Math.min(half, k + h); if (lo < hi) look(seen, next, x, z, mid + (lo + hi) / 2, (hi - lo) / 2, d);
    }
    return seen;
  };
  const show = (seen) => { for (const m of solid) { const o = rooms[m.userData.room]; m.visible = !seen || !o || !!o.r.out || seen.has(m.userData.room); if (up && m.userData.hang) m.visible = false; } outside = dome.visible = up ? false : !seen || openAir || [...seen].some((r) => glazed.has(r)); };
  // the town is drawn only when a window is in the picture, asked again for every mirror; mirrors leave out the cars and lamps
  let outside = true; const sees = new THREE.Frustum(), m4 = new THREE.Matrix4(), panes = flat.openings.filter((o) => o.glaze).map((o) => { const [a, b] = o.at, [l, r] = [o.c - o.w / 2, o.c + o.w / 2]; return new THREE.Box3(new THREE.Vector3(...(o.axis === 'z' ? [l, 0, a] : [a, 0, l])), new THREE.Vector3(...(o.axis === 'z' ? [r, o.h, b] : [b, o.h, r]))); });
  scene.onBeforeRender = (_, __, c) => { sees.setFromProjectionMatrix(m4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); if (town) town.visible = outside && (openAir || up || c.matrixWorld.elements[14] < 0 || panes.some((b) => sees.intersectsBox(b))); if (town) for (const o of town.small) o.visible = c === camera; };
  const sight = () => {
    const at = !up && roomAt(me.x, me.z); if (!at || at.out) { mirrors.forEach((m) => { m.visible = false; }); return show(null); }
    const tan = Math.tan(camera.fov * Math.PI / 360), half = Math.min(Math.PI, Math.atan(tan * camera.aspect) + Math.abs(me.pitch) * 0.9 + 0.05), seen = look(new Set(), at.id, me.x, me.z, me.yaw + Math.PI, half), own = [...seen];
    for (const m of mirrors) {
      const { p, n, w } = m.userData, d = n.dot(v3.subVectors(camera.position, p)), room = roomAt(p.x + n.x * 0.1, p.z + n.z * 0.1); m.visible = glassOn && d > 0.02 && v3.length() < 4.5 && !!room && own.includes(room.id); if (!m.visible) continue;
      const x = me.x - 2 * d * n.x, z = me.z - 2 * d * n.z; look(seen, room.id, x, z, ...arc(x, z, [[p.x - n.z * w, p.z + n.x * w], [p.x + n.z * w, p.z - n.x * w]]));
    }
    show(renderer.shadowMap.needsUpdate || trip ? null : seen); // walls out of sight still keep the sun out
  };

  // ---- reflections: one probe per room, captured from the finished scene ----
  const pm = new THREE.PMREMGenerator(renderer), size = low ? 128 : 256;
  const lod = () => { outU.uLod.value = Math.max(0, Math.log2((outU.uHalf.value ? 8192 : 4096) / 6.2832 * 2 * Math.tan(camera.fov * Math.PI / 360) / ch)); };
  const setEnv = (room, t) => { room.env = t; room.mats.forEach((m) => { m.envMap = t; }); };
  { const t = pm.fromScene(new THREE.Scene(), 0, 0.1, 10, { size }).texture; Object.values(rooms).forEach((r) => setEnv(r, t)); } // the shaders need to know that there is one
  const skyOnly = () => { const s = new THREE.Scene(); s.add(dome); const t = pm.fromScene(s, 0, 0.1, 9000, { size }).texture; scene.add(dome); Object.values(rooms).forEach((r) => setEnv(r, t)); };
  const capture = (room, shadows) => { // with everything in it that is there by now
    if (up) { lid(true); const t = capture(room, shadows); lid(false); return t; }
    show(null); outU.uHdr.value = 1; outU.uLod.value = 3; /* reflections need the sky's real range */ renderer.shadowMap.needsUpdate = !!shadows; const vis = mirrors.map((m) => m.visible); mirrors.forEach((m) => { m.visible = false; });
    const t = pm.fromScene(scene, 0, 0.05, 9000, { size, position: room.u.uP.value }); mirrors.forEach((m, i) => { m.visible = vis[i]; }); outU.uHdr.value = 0; lod(); return t;
  };
  const wear = (room, t) => { room.probe?.dispose(); room.probe = t; setEnv(room, t.texture); dirty = true; };
  // phones: the same reflections, caught beforehand by a computer (assets/tools/firsts.py). A row of six sides for each room, as logarithms from 2^-9 to 2^7
  const stored = async () => { const img = await pic(`assets/pack/${page}-env.webp`, false), t = Object.assign(new THREE.Texture(img), { flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter, needsUpdate: true }), row = { value: 0 }, s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ side: THREE.BackSide, toneMapped: false, uniforms: { t: { value: t }, row }, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `uniform sampler2D t; uniform float row; varying vec3 d;
      void main() { vec3 a = abs(d); vec2 u; float f; if (a.z >= a.x && a.z >= a.y) { u = vec2(d.z < 0.0 ? d.x : -d.x, d.y) / a.z; f = d.z < 0.0 ? 0.0 : 2.0; } else if (a.x >= a.y) { u = vec2(d.x > 0.0 ? d.z : -d.z, d.y) / a.x; f = d.x > 0.0 ? 1.0 : 3.0; } else { u = vec2(d.x, d.y > 0.0 ? d.z : -d.z) / a.y; f = d.y > 0.0 ? 4.0 : 5.0; }
        u = clamp(u / 1.008 * vec2(0.5, -0.5) + 0.5, 0.004, 0.996); gl_FragColor = vec4(exp2(textureLod(t, vec2((f + u.x) / 6.0, (row + u.y) / ${flat.rooms.length}.0), 0.0).rgb * 16.0 - 9.0), 1.0); }` })));
    for (const [i, r] of flat.rooms.entries()) await run(() => { row.value = i; setEnv(rooms[r.id], pm.fromScene(s, 0, 0.1, 10, { size }).texture); }); t.dispose(); img.close?.(); dirty = true; };
  let round = 0; const probes = async () => { if (low || !glassOn) return; const my = ++round, next = []; for (const r of flat.rooms) { const t = await run(() => (my === round ? capture(rooms[r.id]) : null)); if (!t) return next.forEach(([, o]) => o.dispose()); next.push([rooms[r.id], t]); } await run(() => next.forEach(([r, t]) => wear(r, t))); }; // all rooms change together

  // ---- where you can stand ----
  const pass = flat.openings.filter((o) => !o.entry && !o.glaze).map((o) => { const a = [o.at[0] - 0.26, o.at[1] + 0.26], b = [o.c - o.w / 2 + 0.2, o.c + o.w / 2 - 0.2]; return o.axis === 'z' ? [b[0], a[0], b[1], a[1]] : [a[0], b[0], a[1], b[1]]; });
  const rects = flat.rooms.map((r) => [r.x0, r.z0, r.x1, r.z1]);
  const ok = (x, z) => (rects.some((r) => inR(x, z, r, -0.24)) || pass.some((r) => inR(x, z, r))) && !kit.solids.some((s) => inR(x, z, s, 0.17));
  const C = 0.05, ox = Math.min(...rects.map((r) => r[0])), oz = Math.min(...rects.map((r) => r[1])), nx = Math.ceil((Math.max(...rects.map((r) => r[2])) - ox) / C) + 1, nz = Math.ceil((Math.max(...rects.map((r) => r[3])) - oz) / C) + 1;
  const free = new Uint8Array(nx * nz), mark = (r, e, v) => { for (let j = Math.max(0, Math.floor((r[1] - e - oz) / C)); j < nz && oz + j * C < r[3] + e; j++) for (let i = Math.max(0, Math.floor((r[0] - e - ox) / C)); i < nx && ox + i * C < r[2] + e; i++) if (inR(ox + i * C, oz + j * C, r, e)) free[j * nx + i] = v; }; for (const r of rects) mark(r, -0.24, 1); for (const r of pass) mark(r, 0, 1); for (const s of kit.solids) mark(s, 0.17, 0); // the same as asking ok() everywhere
  const cell = (x, z) => { let best = -1, bd = 1e9; const ci = (x - ox) / C, cj = (z - oz) / C; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (reach[j * nx + i]) { const d = (i - ci) ** 2 + (j - cj) ** 2; if (d < bd) { bd = d; best = j * nx + i; } } return best; };
  const flood = (s) => { const from = new Int32Array(nx * nz).fill(-1), Q = [s]; from[s] = s; for (let k = 0; k < Q.length; k++) { const c = Q[k], i = c % nx; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const e = c + a + b * nx; if (i + a < 0 || i + a >= nx || e < 0 || e >= free.length || !free[e] || from[e] >= 0) continue; from[e] = c; Q.push(e); } } return from; };
  let reach = free; { const s = cell(flat.start[0], flat.start[1]); reach = flood(s).map((v) => +(v >= 0)); }
  const xy = (c) => [ox + (c % nx) * C, oz + Math.floor(c / nx) * C];
  const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.04); for (let i = 1; i < n; i++) if (!ok(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false; return true; };
  // ponytail: breadth-first on a 5 cm grid then pulled straight; weighted search if flats get much bigger
  const route = (x, z) => { const s = cell(me.x, me.z), t = cell(x, z), from = flood(s), p = [xy(t)]; if (from[t] < 0) return []; for (let c = t; c !== s; c = from[c]) p.unshift(xy(from[c])); const out = []; let a = [me.x, me.z]; for (let i = 0; i < p.length;) { let k = p.length - 1; while (k > i && !clear(a, p[k])) k--; out.push(a = p[k]); i = k + 1; } return out; };

  // ---- you ----
  const me = { x: 0, z: 0, yaw: 0, pitch: -0.06 }; let path = [], dirty = true, here = null, speed = 0, turnTo = null, side = 0; const keys = new Set();
  const place = (x, z) => { [me.x, me.z] = xy(cell(x, z)); }; place(flat.start[0], flat.start[1]); me.yaw = flat.start[2];
  // arrival: the pose the tower page ends on (HANDOFF-HOME.md), then through the glass into the main room
  let fly = null; const main = flat.rooms[0], front = frontOf(flat), gate = { from: [front.c, Math.min(...front.at) - 1.7], to: xy(cell(front.c, Math.max(...front.at) + 1.5)) }, come = () => { fly = { t: -0.27, ...gate }; me.yaw = Math.PI; }; if (arrive) come();
  const glide = (dt) => { fly.t = Math.min(1, fly.t + dt / (fly.fast || keys.size ? 0.4 : 1.1)); const k = Math.max(0, fly.t), e = k * k * (3 - 2 * k) /* stand still for the 0.3 s of the dissolve: the two pictures are the same only from the same place */, [a, b] = [fly.from, fly.to]; me.x = a[0] + (b[0] - a[0]) * e; me.z = a[1] + (b[1] - a[1]) * e; if (!fly.held) me.pitch = -0.06 * e; const w = innerWidth < innerHeight ? 74 : 60; camera.fov = 64 + (w - 64) * e; camera.updateProjectionMatrix(); dirty = true; if (fly.t > 0.55) document.body.classList.remove('flying'); if (fly.t === 1) { fly = null; path = []; } };
  // and out: back through the same glass to the same pose, where the tower page takes over. From another room it cuts to the main one first
  let out = null; const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const part = (dt) => { out.t = Math.min(1, out.t + dt / 1.25); const { t, x, z, yaw, pitch, fov } = out, k = smooth(0, 0.62, t), e = smooth(0, 1, t); me.x = x + (gate.from[0] - x) * k; me.z = z + (gate.from[1] - z) * e; me.yaw = yaw + (Math.PI - yaw) * k; me.pitch = pitch * (1 - k); camera.fov = fov + (64 - fov) * e; camera.updateProjectionMatrix(); dirty = true; if (t === 1 && !out.gone) { out.gone = true; setTimeout(home); } };
  const farewell = () => { const f = camera.fov, s = px.still; px.still = Math.min(s, 2.5e6); sharp = true; resize(); px.still = s; camera.fov = f; camera.updateProjectionMatrix(); draw(); note(renderer.domElement.toDataURL('image/jpeg', 0.86)); };
  const home = () => { if (entered) farewell(); if (history.state?.tower) history.back(); else location.href = $('back').href; };
  const leave = () => { if (OVER) return above.ask(-1); if (out) return; if (still.matches || !entered) return home(); const go = () => { fly = null; path = []; turnTo = null; keys.clear(); const y = Math.PI + Math.atan2(Math.sin(me.yaw - Math.PI), Math.cos(me.yaw - Math.PI)); out = { t: 0, x: me.x, z: me.z, yaw: y, pitch: me.pitch, fov: camera.fov }; };
    ring.visible = false; document.body.classList.add('flying'); if (fly || roomAt(me.x, me.z)?.id === main.id) return go(); $('cut').classList.add('on'); setTimeout(() => { [me.x, me.z] = gate.to; me.yaw = Math.PI; me.pitch = 0; go(); $('cut').classList.remove('on'); }, 170); };
  if (!OVER) $('back').addEventListener('click', (e) => { if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); leave(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') leave(); });
  // whichever way you go, by the link or by the browser's own Back, the tower page gets the last picture and the floor. Read by home.js
  addEventListener('pagehide', () => { if (OVER) renderer.forceContextLoss(); else if (entered && !out) farewell(); });
  addEventListener('pageshow', (e) => { if (!e.persisted || OVER) return; if (out) { out = null; if (still.matches) place(flat.start[0], flat.start[1]); else come(); } document.body.classList.toggle('flying', !!fly); note(); dirty = true; });
  const face = (r) => { const [x, z, cx, cz, tilt] = landing(flat, r); place(x, z); me.yaw = Math.atan2(me.x - cx, me.z - cz); me.pitch = tilt ?? ((r.x1 - r.x0) * (r.z1 - r.z0) < 6 ? -0.26 : -0.08); /* small rooms: look down at what stands in them */ path = []; turnTo = null; dirty = true; };
  const jump = (r) => { const go = () => { fly = null; document.body.classList.remove('flying'); face(r); $('cut').classList.remove('on'); }, there = rooms[r.id].ready; if (still.matches && there) return go(); $('cut').classList.add('on'); const p = furnish(r.id); setTimeout(() => (there ? go() : p.then(go, go)), 170); };

  // ---- corner plan ----
  const svg = (t, a, p) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in a) e.setAttribute(k, a[k]); p?.append(e); return e; };
  const S = svg('svg', { viewBox: `${ox - 0.15} ${oz - 0.15} ${nx * C + 0.3} ${nz * C + 0.3}`, role: 'group', 'aria-label': 'Floor plan. Pick a room to go there.' }, $('plan'));
  const rim = id === 'garden' && { d: `M${skyEdge(SKYROOM.rail).map((p) => p.map((v) => +v.toFixed(2))).join('L')}Z` }; if (rim) svg('path', rim, svg('clipPath', { id: 'edge' }, S)); // the end of the block is round: its places are cut to the rail, as on the card of the tower page
  for (const r of flat.rooms) { const g = svg('g', { tabindex: 0, role: 'button', 'aria-label': 'Go to ' + r.name, class: r.out ? 'out' : '' }, S); svg('title', {}, g).textContent = r.name; svg('rect', { x: r.x0, y: r.z0, width: r.x1 - r.x0, height: r.z1 - r.z0, ...(rim && { 'clip-path': 'url(#edge)' }) }, g); g.onclick = () => jump(r); g.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jump(r); } }; rooms[r.id].g = g; }
  for (const o of flat.openings) if (!o.entry && !(rim && o.glaze)) { const m = (o.at[0] + o.at[1]) / 2, a = o.c - o.w / 2, b = o.c + o.w / 2, e = o.glaze ? (o.at[0] < 0 ? 0 : o.at[0]) : m; svg('line', { ...(o.axis === 'z' ? { x1: a, x2: b, y1: e, y2: e } : { y1: a, y2: b, x1: e, x2: e }), class: o.glaze ? 'pane' : 'gap' }, S); }
  if (rim) svg('path', { ...rim, class: 'edge' }, S);
  const cone = svg('path', { class: 'cone', d: 'M0 0L-0.95 -1.5A1.8 1.8 0 0 1 0.95 -1.5Z' }, S), dot = svg('circle', { class: 'me', r: 0.24 }, S);

  // ---- input ----
  const el = $('view'), ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), ring = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.155, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false })); ring.visible = false; ring.layers.set(1); scene.add(ring);
  const spot = (e) => { v2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(v2, camera); return ray.intersectObjects(shell, false).find((h) => h.object.material.side === 2 || h.face.normal.dot(ray.ray.direction) < 0)?.point; };
  // one picture gives way to another: both are seen in part and added up (walk.css), for one lying over the other would darken what is half clear, and from above the tower shows through there
  let melts = [], kept = null; const bare = () => { for (const a of melts) a.cancel(); melts = []; document.querySelector('.veil')?.remove(); }, copy = (c) => { if (!c || c.isConnected || c.width !== cw || c.height !== ch) c = Object.assign(document.createElement('canvas'), { className: 'veil', width: cw, height: ch }); const x = c.getContext('2d'); x.globalCompositeOperation = 'copy'; x.drawImage(el, 0, el.height - ch, cw, ch, 0, 0, cw, ch); return c; };
  const melt = (c, ms) => { bare(); el.after(c); melts = [c.animate({ opacity: [1, 0] }, ms), el.animate({ opacity: [0, 1] }, ms)]; melts[0].onfinish = bare; };
  const light = () => { if (!sharp) return; sharp = false; if (loss && kept && !still.matches) melt(kept, 260); resize(); }; // a glide begins: `kept` is the sharp picture it leaves (draw)
  let down = null; const quiet = () => $('hint').classList.add('off');
  el.addEventListener('pointerdown', (e) => { if (e.button || !entered || up || trip) return; // until then peek.js has the finger
    el.setPointerCapture(e.pointerId); down = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 }; });
  el.addEventListener('pointermove', (e) => { if (up || trip) return;
    if (down && e.pointerId === down.id) { const dx = e.clientX - down.x, dy = e.clientY - down.y; down.far += Math.abs(dx) + Math.abs(dy); if (down.far > 6) { if (fly) fly.held = true; el.classList.add('drag'); ring.visible = false; turnTo = null; const k = camera.fov * Math.PI / 180 / innerHeight * 1.15; me.yaw += dx * k; me.pitch = Math.max(-1.2, Math.min(1.1, me.pitch + dy * k)); dirty = true; if (down.far > 60) quiet(); } down.x = e.clientX; down.y = e.clientY; } else if (entered && e.pointerType === 'mouse') { const p = spot(e), on = !!p && p.y < 0.05; if (on || ring.visible) { ring.visible = on; if (on) { const c = xy(cell(p.x, p.z)); ring.position.set(c[0], 0.02, c[1]); } dirty = true; } }
  });
  const release = (e) => { if (!down || e.pointerId !== down.id) return; const tap = down.far <= 6 && e.type === 'pointerup'; down = null; el.classList.remove('drag'); if (!tap) return; if (fly) fly.fast = true; tapped(e); }, tapped = (e) => { const p = !fly && !out && spot(e); if (!p) return; quiet(); const to = route(p.x, p.z); if (!to.length) return; if (still.matches) { [me.x, me.z] = to.at(-1); } else path = to; dirty = true; };
  el.addEventListener('pointerup', release); el.addEventListener('pointercancel', release); el.addEventListener('pointerleave', () => { if (ring.visible) { ring.visible = false; dirty = true; } });
  const K = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr' };
  addEventListener('keydown', (e) => { const k = K[e.code]; if (!k || trip || posed || e.metaKey || e.ctrlKey || e.altKey || (e.code.startsWith('Arrow') && (up || document.activeElement === lift))) return; e.preventDefault(); keys.add(k); path = []; turnTo = null; quiet(); dirty = true; }); addEventListener('keyup', (e) => keys.delete(K[e.code])); addEventListener('blur', () => keys.clear());
  { const b = $('go'), stop = () => { b.classList.remove('on'); keys.delete('f'); }; b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); b.classList.add('on'); keys.add('f'); path = []; quiet(); dirty = true; }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = stop; b.oncontextmenu = (e) => e.preventDefault(); }
  document.querySelectorAll('[data-by]').forEach((b) => { b.onclick = () => { const n = beside(floor, +b.dataset.by); if (n !== undefined) { lift.value = n; lift.onchange(); } }; });
  lift.onchange = () => { const n = pickOf(); if (!moveTo(n)) return; floor = n; lift.value = floor; storey(floor); links(); { const w = OVER ? parent : window; w.history.replaceState(w.history.state, '', `walk.html?flat=${id}&floor=${floor}`); } note(); facts(); setFloor();
    for (const n of kit.wear(floor)) { const d = kit.mats[n], t = art[n]; if (t) { d.draw(t.image.getContext('2d')); t.dispose(); t.needsUpdate = true; } for (const [q, m] of cache) if (q.startsWith(n + '|')) m.color.set(d.color); } // its pictures and beds, on the canvases that are there
    probes(); dirty = true; };
  const resize = () => { const w = innerWidth, h = innerHeight, was = renderer.getSize(new THREE.Vector2()); const r = Math.min(devicePixelRatio, 2, Math.sqrt(px.still / (w * h))), k = Math.min(1, Math.sqrt(px.move / (w * h)) / r); if (renderer.getPixelRatio() !== r) renderer.setPixelRatio(r); if (was.x !== w || was.y !== h) renderer.setSize(w, h, false); /* each of the two makes the canvas anew, and that holds the page for a tenth of a second. So it stays as big as the sharpest picture: while you move only its lower left part is drawn on, and the page stretches that over the window */
    loss = k < 1; cw = Math.round(el.width * (sharp ? 1 : k)); ch = Math.round(el.height * (sharp ? 1 : k)); renderer.setViewport(0, 0, cw / r, ch / r); el.style.transform = sharp || !loss ? '' : `scale(${el.width / cw}, ${el.height / ch})`; for (const m of mirrors) { const k = low ? 384 : sharp ? 1024 : 512; const t = m.getRenderTarget(); t.samples = low || !sharp ? 0 : 4; t.setSize(k, low ? k : Math.round(k * m.userData.tall)); } if (!up && !trip) { camera.aspect = w / h; camera.fov = w < h ? 74 : 60; camera.updateProjectionMatrix(); } lod(); dirty = true; }; addEventListener('resize', resize); resize();

  // ---- every frame, but draw only when something changed ----
  // the eye opens up in a room without a window, over about half a second. The view outside is not affected
  const wants = () => { const r = roomAt(me.x, me.z); return LIGHT.expo * (!r || r.out || glazed.has(r.id) ? 1 : LIGHT.dim * (r.dim || 1)); };
  const adapt = (dt) => { if (up || trip) return; const w = wants(), e = renderer.toneMappingExposure; if (Math.abs(w / e - 1) < 0.004) { if (e !== w) { renderer.toneMappingExposure = w; dirty = true; } return; } renderer.toneMappingExposure = still.matches ? w : e * (w / e) ** Math.min(1, dt * 5); dirty = true; };
  const step = (dt) => { adapt(dt); if (trip) return sail(dt); if (up) return pan(dt);
    if (out) return part(dt); if (fly) return glide(dt);
    if (keys.size) {
      const t = (keys.has('tl') ? 1 : 0) - (keys.has('tr') ? 1 : 0), f = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0), s = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); me.yaw += t * dt * 1.7; speed = Math.min(1.9, speed + dt * 7);
      if (f || s) { const l = Math.hypot(f, s), dx = (-Math.sin(me.yaw) * f + Math.cos(me.yaw) * s) / l * speed * dt, dz = (-Math.cos(me.yaw) * f - Math.sin(me.yaw) * s) / l * speed * dt; side = stride(ok, kit.solids, me, dx, dz, side); } dirty = true;
    } else if (path.length) {
      const left = path.reduce((a, p, i) => a + Math.hypot(p[0] - (i ? path[i - 1][0] : me.x), p[1] - (i ? path[i - 1][1] : me.z)), 0); speed = Math.min(2.0, speed + dt * 4, 0.25 + left * 2.4); let go = speed * dt;
      while (path.length && go > 0) { const [x, z] = path[0], d = Math.hypot(x - me.x, z - me.z); if (d <= go) { me.x = x; me.z = z; go -= d; path.shift(); } else { me.x += (x - me.x) / d * go; me.z += (z - me.z) / d * go; go = 0; if (!down && path.length > 1) { const a = Math.atan2(me.x - x, me.z - z), e = Math.atan2(Math.sin(a - me.yaw), Math.cos(a - me.yaw)); me.yaw += e * Math.min(1, dt * 2.2); } } } dirty = true;
    } else speed = side = 0;
  };
  let last = 0, slow = 0.016, busy = 0, moved = 0; const v3 = new THREE.Vector3();
  const draw = () => {
    if (!up && !trip) { camera.position.set(me.x, EYE, me.z); camera.rotation.set(me.pitch, me.yaw, 0); camera.updateMatrixWorld(); } else if (up && !trip && !posed) hang();
    sight();
    if (trip && up) both(trip.k || 0); else renderer.render(scene, camera); if (entered && P.shown) { P.turn = me.yaw - from; P.pitch = me.pitch; P.draw(); } /* while it fades */ if (OVER && sharp && loss && !trip && !posed) kept = copy(kept);
    const r = flat.rooms.find((v) => me.x > v.x0 - 0.06 && me.x < v.x1 + 0.06 && me.z > v.z0 - 0.06 && me.z < v.z1 + 0.06); if (r && r !== here) { here && rooms[here.id].g.classList.remove('on'); here = r; rooms[r.id].g.classList.add('on'); $('room').textContent = r.name; }
    const deg = -me.yaw * 180 / Math.PI; dot.setAttribute('cx', me.x); dot.setAttribute('cy', me.z); cone.setAttribute('transform', `translate(${me.x} ${me.z}) rotate(${deg})`);
  };

  // ---- from above (above.js). While it slides the tower leads the camera, frame by frame; then it hangs here and you turn it; then it goes down into a room, and up again ----
  const top = { ...hangs(id, innerWidth, innerHeight), zoom: 1, x: 0, z: 0 }, mix = (a, b, k) => a + (b - a) * k, hand = new Map(); let posed = false, arrived; const landed = new Promise((ok) => { arrived = ok; }); let label = null, last1 = flat.rooms[0];
  const high = (k) => { for (const r of flat.rooms) rooms[r.id].u.uLift.value = 1 + (r.out || glazed.has(r.id) ? 0 : LIGHT.dim * (r.dim || 1) - 1) * k; renderer.toneMappingExposure = mix(wants(), LIGHT.expo * TOP, k); }; // from above every room is seen at once, so the eye cannot open for one of them: the rooms without a window are lifted instead
  const near = () => { camera.near = Math.max(0.05, (camera.position.y - HIGH) * 0.5); }; // nothing is nearer than the tops of the walls. With 5 cm from 25 m away the depth buffer could not tell a rug from the floor under it
  const hang = () => { const w = innerWidth, h = innerHeight, g = fit(flat, w, h, top.th, top.el), d = g.d * top.zoom, c = camera; c.fov = g.fov; c.aspect = w / h; c.position.set(g.cx + top.x - Math.sin(top.th) * Math.cos(top.el) * d, Math.sin(top.el) * d, g.cz + top.z - Math.cos(top.th) * Math.cos(top.el) * d); near(); c.setViewOffset(w, h, g.ox, g.oy, w, h); c.lookAt(g.cx + top.x, 0, g.cz + top.z); c.updateMatrixWorld(); };
  /* a narrow room shows only its walls from above, so its name stands higher in it than that of a wide one */ const lay = (settle) => label?.((r) => { v3.set((r.x0 + r.x1) / 2, r.out ? 0 : CUT * Math.max(0.1, Math.min(1, 1.5 - Math.min(r.x1 - r.x0, r.z1 - r.z0) / 3)), (r.z0 + r.z1) / 2).project(camera); return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight]; }, innerWidth, innerHeight, settle && ['#what', '.bar', '#in'].map((n) => { const b = document.querySelector(n).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }));
  const reach1 = () => { const g = fit(flat, innerWidth, innerHeight, top.th, top.el), k = Math.min(1, Math.max(0, 1.5 - top.zoom) * 1.1); top.x = Math.max(-flat.w / 2 * k, Math.min(flat.w / 2 * k, top.x)); top.z = Math.max(-flat.d / 2 * k, Math.min(flat.d / 2 * k, top.z)); return g; }; // the closer, the further from the middle you may go
  const swing = (dx, dy, k = 1, x = innerWidth / 2, y = innerHeight / 2) => { // turn, tilt, and come nearer to what is under the finger
    top.th += dx; top.el = Math.max(TILT[0], Math.min(TILT[1], top.el + dy)); if (k !== 1) { const z = Math.max(0.38, Math.min(1.15, top.zoom * k)), q = z / top.zoom; hang(); const p = floorAt(x, y); top.zoom = z; if (p) { const g = fit(flat, innerWidth, innerHeight, top.th, top.el); top.x = p.x + (g.cx + top.x - p.x) * q - g.cx; top.z = p.z + (g.cz + top.z - p.z) * q - g.cz; } } reach1(); hang(); lay(false); dirty = true; clearTimeout(top.rest); top.rest = setTimeout(() => { if (up && !trip && !hand.size) lay(true); }, 160); };
  const pan = (dt) => { const f = keys.has('f') - keys.has('b'), s = keys.has('r') - keys.has('l'); if (!f && !s) { speed = 0; return; } speed = Math.min(1, speed + dt * 5); const go = 4.5 * top.zoom * speed * dt / Math.hypot(f, s), a = Math.sin(top.th), b = Math.cos(top.th); top.x += (a * f - b * s) * go; top.z += (b * f + a * s) * go; swing(0, 0); }; // W A S D from above: over the plan, the way you look
  const floorAt = (x, y) => { v2.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(v2, camera); const { origin: o, direction: d } = ray.ray; return d.y < 0 ? { x: o.x - d.x * o.y / d.y, z: o.z - d.z * o.y / d.y } : null; };
  const under = (x, y) => { floorAt(x, y); const { origin: o, direction: d } = ray.ray; for (let h = CUT; d.y < 0 && h >= 0; h -= 0.05) { const k = (h - o.y) / d.y, r = roomAt(o.x + d.x * k, o.z + d.z * k); if (r && (!r.out || h < 0.4)) return r; } }; // the room you look into there
  const ways = document.body.classList;
  // the two ends of the way down: what is looked at, from how far, which way, and the lens in pixels
  const hung = () => { const w = innerWidth, h = innerHeight, g = fit(flat, w, h, top.th, top.el); return { at: [g.cx + top.x, 0, g.cz + top.z], d: g.d * top.zoom, yaw: top.th + Math.PI, pitch: -top.el, f: g.f, o: [g.ox, g.oy] }; };
  const stood = () => { const { x, z, yaw, pitch } = me, d = NEAR; return { at: [x - Math.sin(yaw) * Math.cos(pitch) * d, EYE + Math.sin(pitch) * d, z - Math.cos(yaw) * Math.cos(pitch) * d], d, yaw, pitch, f: innerHeight / 2 / Math.tan((innerWidth < innerHeight ? 74 : 60) * Math.PI / 360), o: [0, 0] }; };
  const sail = (dt) => { const T = trip, w = innerWidth, h = innerHeight, c = camera; const end = along(T, dt), t = T.t, q = dive(T.a, T.b, t, HIGH);
    c.position.set(...q.p); c.rotation.set(q.pitch, q.yaw, 0); c.fov = Math.atan(h / 2 / q.f) * 360 / Math.PI; c.aspect = w / h; near(); c.setViewOffset(w, h, ...q.o, w, h); c.updateMatrixWorld();
    const on = c.position.y < HIGH - 0.1; if (on === up) lid(on); shared.uIn.value = 1 - smooth(HIGH - 0.1, HIGH + 2.2, c.position.y); high(1 - smooth(0.3, 0.95, t)); T.k = smooth(0.12, 0.5, t); box.soft.material.uniforms.uK.value = 1 - T.k; dirty = true; if (end) { trip = null; if (T.way > 0) { c.clearViewOffset(); resize(); } T.done(T.way); } };
  const towards = (inside) => { ways.remove('up'); ways.toggle('in', inside); document.querySelector('.more').textContent = inside ? 'View from above' : 'Back to the building'; };
  const fly2 = (a, b, way, s, keep) => new Promise((ok) => { ways.add('flying'); towards(way > 0); trip = { t: way > 0 ? 0 : 1, v: way, way, s: still.matches ? 1e-3 : s, a, b, done: (end) => { ways.remove('flying'); if (end < 0) above.land(true, keep); else { el.focus({ preventScroll: true }); dirty = true; } ok(end < 0 ? 1 : 2); } }; if (still.matches) sail(1); }); // to where it ends: 1 above, 2 inside
  // on the way the town comes up under the flat, or goes: it is drawn first and made as strong as `k`, and the flat goes over it. So the tower behind this page fades into the view from the windows, and there is no moment with nothing
  const pale = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uK: { value: 0 } }, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform float uK; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, uK); }', depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcAlphaFactor }));
  pale.frustumCulled = pale.visible = false; pale.renderOrder = -20; if (OVER) scene.add(pale);
  const both = (k) => { const all = scene.children, was = all.map((o) => o.visible); if (k) { for (const o of all) if (!o.isLight) o.visible = o === dome || o === town; outside = true; renderer.setClearAlpha(1); renderer.render(scene, camera); all.forEach((o, i) => { o.visible = was[i]; }); renderer.setClearAlpha(0); renderer.clearDepth(); }
    dome.visible = outside = false; pale.visible = !!k; pale.material.uniforms.uK.value = k; renderer.autoClear = !k; renderer.render(scene, camera); renderer.autoClear = true; pale.visible = false; };
  if (OVER) { box = tray(THREE, flat); scene.add(box); label = names(flat, $('names'), (r) => { last1 = r; above.ask(1); }); $('in').onclick = () => { last1 = flat.rooms[0]; above.ask(1); };
    const far1 = new THREE.Matrix4(), turnY = new THREE.Matrix4(), out1 = new THREE.Matrix4(), T = new THREE.Matrix4();
    Object.defineProperties(above, Object.getOwnPropertyDescriptors({ /* not Object.assign: that would read the floor once and keep it */ get floor() { return floor; }, get tilt() { return Object.values(top); },
      to: (n) => { if (n !== floor && !SHARED) { lift.value = n; lift.onchange(); } },
      pose: (M, P, slide, turn, k, bay) => { posed = true; if (sharp) { sharp = false; resize(); } ways.add('out'); document.body.style.setProperty('--tint', k); // the camera of the tower, brought into the metres of the flat: the tower is turned by r, the flat is out by `slide` and turned by `turn`
        const { b, X, o } = bay; T.set(-o[1], 0, o[0], middle(flat) + X[0] * o[1] - X[1] * o[0], 0, 1, 0, -level(floor), -o[0], 0, -o[1], -0.3 + X[0] * o[0] + X[1] * o[1], 0, 0, 0, 1);
        turnY.makeTranslation(top.cx, 0, top.cz).multiply(out1.makeRotationY(-turn)).multiply(out1.makeTranslation(-top.cx, 0, -top.cz)); out1.makeTranslation(0, 0, slide); far1.copy(turnY).multiply(out1);
        box.front.visible = true; box.front.matrix.copy(far1).multiply(m4.makeTranslation(0, 0, -0.32)); box.soft.material.uniforms.uK.value = k;
        camera.matrixWorld.fromArray(M).premultiply(T).premultiply(far1).decompose(camera.position, camera.quaternion, camera.scale); camera.scale.setScalar(1); camera.projectionMatrix.fromArray(P); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); camera.updateMatrixWorld(); high(1); draw(); moved = performance.now(); dirty = false; },
      land: (focus = true, keep = false) => { arrived(); if (!keep) Object.assign(top, hangs(id, innerWidth, innerHeight), { zoom: 1, x: 0, z: 0 }); posed = false; box.front.visible = false; ways.add('out', 'up'); hang(); lay(true); dirty = true; if (focus) $('in').focus({ preventScroll: true }); },
      // back to how it came to rest, before the tower takes the camera again
      settle: () => { keys.clear(); ways.remove('up'); const r = hangs(id, innerWidth, innerHeight), a = { ...top }, th = r.th + Math.round((a.th - r.th) / 2 / Math.PI) * 2 * Math.PI, far = Math.hypot(a.th - th, a.el - r.el, a.zoom - 1, a.x / 9, a.z / 9), ms = still.matches || far < 0.01 ? 0 : 180 + 320 * Math.min(1, far); return new Promise((ok) => { const t0 = performance.now(), go = (t) => { const k = ms ? smooth(0, 1, (t - t0) / ms) : 1; for (const [n, v] of [['th', th], ['el', r.el], ['zoom', 1], ['x', 0], ['z', 0]]) top[n] = mix(a[n], v, k); hang(); dirty = true; if (k < 1) requestAnimationFrame(go); else { posed = true; ok(); } }; go(t0); }); },
      enter: (r = last1) => { keys.clear(); light(); const a = hung(); face(r); return fly2(a, stood(), 1, 3, true); }, // turned round on the way, it hangs again as you left it
      turn: (inside) => { if (trip) { trip.way = inside ? 1 : -1; towards(inside); } },
      rise: () => { fly = null; path = []; keys.clear(); down = null; ring.visible = false; $('cut').classList.remove('on'); last1 = roomAt(me.x, me.z) || last1; light(); const b = stood(); Object.assign(top, hangs(id, innerWidth, innerHeight), { zoom: 1, x: 0, z: 0 }); return fly2(hung(), b, -1, 2.6); } }));
    // one finger or the mouse turns it, two come nearer, the wheel too. A tap goes into the room under it
    const can = () => up && !trip && !posed; let far = 0, gap = 0;
    el.addEventListener('pointerdown', (e) => { if (e.button || !can()) return; el.setPointerCapture(e.pointerId); if (!hand.size) far = 0; hand.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; });
    el.addEventListener('pointermove', (e) => { const was = hand.get(e.pointerId); if (!was || !can()) return; const x = e.clientX, y = e.clientY, dx = x - was[0], dy = y - was[1]; far += Math.hypot(dx, dy); hand.set(e.pointerId, [x, y]); if (far <= 6) return; el.classList.add('drag'); quiet();
      if (hand.size === 1) return swing(-dx * 0.0065, dy * 0.004); const [p, q] = [...hand.values()], g = Math.hypot(p[0] - q[0], p[1] - q[1]); if (gap) swing(0, 0, gap / g, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); gap = g; });
    const off = (e) => { if (!hand.delete(e.pointerId)) return; gap = 0; if (hand.size) return; el.classList.remove('drag'); if (far > 6) return can() && lay(true); if (e.type !== 'pointerup' || !can()) return; const r = under(e.clientX, e.clientY); if (r) { last1 = r; above.ask(1); } };
    el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off);
    el.addEventListener('wheel', (e) => { e.preventDefault(); if (can()) swing(0, 0, Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.012 : 0.0022)), e.clientX, e.clientY); }, { passive: false });
    addEventListener('keydown', (e) => { if (!can() || e.metaKey || e.ctrlKey || e.altKey) return; const s = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08], '+': [0, 0, 0.88], '=': [0, 0, 0.88], '-': [0, 0, 1.14] }[e.key]; if (s) { e.preventDefault(); swing(...s); } });
    addEventListener('resize', () => { if (ways.contains('up') && !trip && !posed) above.land(false); }); }

  // ---- come in ----
  // one file of things: shaders and pictures side by side, then the work in pieces. Weave and grain follow by themselves
  const colours = (n, some) => new Set(list.rooms[n].parts.filter(some || (() => true)).map((q) => { const p = own(n, q); return owner.get(material(p, p.lm ? 'lm' : 'vx').map); }).filter(Boolean));
  const fetchIn = async (n, some) => { const shade = dress(n); shade.catch(() => {}); bin(n); await run(() => {}); await Promise.all([bin(n), ...[...colours(n, some)].map(bring)]); const meshes = await build(n); await shade; await warm(meshes); return meshes; };
  let rest; // what is left of a room, and what is seen from the other way in
  const furnish = (n) => rooms[n].coming ||= (async () => {
    const r = rooms[n], walls = [...r.colour].map(bring), meshes = list.rooms[n] ? await fetchIn(n) : []; await Promise.all([...walls, rest ||= (list.rooms[then] ? fetchIn(then) : Promise.resolve([])).then((m) => run(() => put(m)), (e) => { rest = null; throw e; })]); await run(() => { put(meshes); if (low) renderer.shadowMap.needsUpdate = dirty = true; }); if (!low && !(OVER && !entered)) { const t = await run(() => capture(r, true)); wear(r, t); } r.ready = true; grain(r);
  })().catch((e) => { rooms[n].coming = null; throw e; });
  const gently = (e) => e.file().then((i) => new Promise((ok) => soft.push([e, i, ok])), () => {}); // goes to the card while you stand still: a big picture takes a few frames
  const grain = (r) => { for (const e of r.relief) e.asked ||= gently(e); }, soft = []; // one that fails stays flat
  const at = roomAt(me.x, me.z) || flat.rooms[0], [sx, sz] = fly ? fly.to : [me.x, me.z], first = [...look(new Set(), fly ? flat.rooms[0].id : at.id, sx, sz, me.yaw + Math.PI, Math.PI)]; // all round: you may turn before it is there
  // the real town in place of its picture. What changes is in the windows only, so the old frame dissolves over the new one
  const outside1 = async () => { const [[c, streets], fronts] = await Promise.all([Promise.all([get('city/city.json', 'json'), get('city/streets.json', 'json')]), pic(low ? 'assets/pack/s/fronts.webp' : 'city/fronts.webp', false), ...[view, far, land, street, tree].filter(Boolean).map(bring)]);
    const t = await run(() => outlook(renderer, c, { ground: land.t, street: street.t, tree: tree.t, streets }, outU, SUN, low)); await run(() => t.stand(id, floor, flat.openings.find((o) => o.glaze && o.axis === 'z').c)); await Promise.all([t.shade(run), shaders(t.children.map((m) => new THREE.Mesh(stand, m.material))), t.paint(fronts, run)]); await warm(t.children.slice());
    await run(() => { if (!down && !path.length && !still.matches && !up && !trip) { draw(); melt(copy(), 600); }
      town = t; setFloor(); storeys(); scene.add(t); outU.uView.value = view.t; outU.uHalf.value = far ? 1 : 0; ahead.t.dispose(); lod(); dirty = true; }); };
  const dot1 = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  if (OVER) for (const r of flat.rooms) if (list.rooms[r.id]) bin(r.id).catch(() => {}); // all of it is seen at once
  await Promise.all([...base, (low || OVER) && stored(), shaders([dome], true), shaders([{}, { map: dot1 }, { map: dot1, side: THREE.DoubleSide, alphaTest: 0.5 }].map((o) => new THREE.Mesh(stand, new THREE.MeshDepthMaterial({ side: THREE.BackSide, ...o }))), false, true) /* the same shaders as three.js makes for shadows */, ...opening.filter((n) => n === 'first' || list.rooms[n]).map((n) => fetchIn(n, n === 'shell' && ((p) => p.v & (arrive ? 2 : 1))).then(put))]);
  if (OVER) { await Promise.all(flat.rooms.map((r) => furnish(r.id))); renderer.shadowMap.needsUpdate = true; await shaders([...box.children, ...solid.slice(0, 1)], true, false); } else if (low) renderer.shadowMap.needsUpdate = true; else { await soon(skyOnly); for (const [i, n] of first.entries()) await soon(() => wear(rooms[n], capture(rooms[n], !i))); }
  renderer.toneMappingExposure = fly ? LIGHT.expo : wants(); if (OVER) { high(1); lid(false); sharp = false; resize(); } // behind the page it is kept at the size it moves with: changing that costs the first frame
  if (q.has('debug')) window.__w = { me, scene, camera, renderer, kit, rooms, LIGHT, sun, outU, shared, draw, jump, place, cell, xy, landing: (r) => landing(flat, r), face, flood, free, above, get up() { return up; }, get top() { return top; }, get trip() { return trip; }, reach, probes, list, flat, first, gate, solid, mirrors, show, parts: Object.values(list.rooms).reduce((a, r) => a + r.parts.length, 0), done: false, set: () => { dirty = true; } };
  if (fly) glide(0); await soon(draw); await new Promise(requestAnimationFrame);
  // the picture you were turning gives way to the room, from the same place at the same angle
  const from = P.shown && (() => { if (fly) { fly = null; [me.x, me.z] = gate.to; camera.fov = innerWidth < innerHeight ? 74 : 60; camera.updateProjectionMatrix(); } const y = me.yaw; me.yaw += P.turn; me.pitch = P.pitch; down = P.down; renderer.toneMappingExposure = wants(); draw(); return y; })();
  entered = true; performance.mark('in'); P.take(); if (OVER) above.ok(); else el.focus({ preventScroll: true }); if (P.tap) tapped({ clientX: P.tap.x, clientY: P.tap.y });
  (async () => { // the rest: this room, the town, then the other rooms, nearest first
    const next = () => { const seen = [roomAt(me.x, me.z)?.id || flat.rooms[0].id], left = []; for (const n of seen) { if (!rooms[n].ready && !rooms[n].lost) left.push(n); for (const d of doors) for (const [a, b] of [[d.A, d.B], [d.B, d.A]]) if (a === n && !seen.includes(b)) seen.push(b); } for (const r of flat.rooms) if (!seen.includes(r.id) && !rooms[r.id].ready && !rooms[r.id].lost) left.push(r.id); return left; };
    const furnished = async (n, m) => { if (m) bin(m).catch(() => {}); await furnish(n).catch(() => furnish(n)).catch((e) => { rooms[n].lost = true; console.warn(`${n} stays empty:`, e); }); };
    if (OVER) await landed; await furnished(flat.rooms[0].id); await outside1().catch(outside1).catch((e) => console.warn('The town stays a picture:', e)); const sharpen = owing.map(gently); first.forEach((n) => grain(rooms[n]));
    for (let l; (l = next()).length;) await furnished(l[0], list.rooms[l[1]] && l[1]);
    if (!OVER) await probes(); // the first rooms were caught before the others were there
    if (late) { await shaders([dome, ...town?.children || [], ...cache.values()].map((m) => new THREE.Mesh(stand, m.material || m)), false, true); if (bend.size) await run(() => { clearly(true); renderer.compile(new THREE.Group().add(...[...bend.keys()].map((m) => new THREE.Mesh(stand, m))), camera, scene); clearly(); }); glassOn = true; await run(clearly); }
    for (const m of mirrors) await later(() => { const { p, n } = m.userData; camera.position.copy(p).addScaledVector(n, 1); camera.lookAt(p); camera.updateMatrixWorld(); m.visible = true; show(null); renderer.render(scene, camera); m.visible = false; dirty = true; }); // first look in a mirror would stall otherwise
    await Promise.all([...sharpen, ...Object.values(rooms).flatMap((r) => [...r.relief].map((e) => e.asked))]); await probes(); if (!low) await probes(); // once more with every grain and gloss in; the second pass puts reflections inside reflections
    if (px.move !== fullMove) { px.move = fullMove; slow = 0.016; if (!trip) resize(); } // frames were slow because of the loading: that is over, so moving is judged afresh
    if (OVER) await later(() => { if (!up) return; const was = sharp; sharp = false; resize(); lid(true); both(1); lid(false); sharp = was; resize(); draw(); }); // the first picture with the lid, the glass and the town costs 50 ms: it is drawn here, where nothing moves, and not on the way in
    if (window.__w) window.__w.done = true;
  })();
  // work goes on one piece at a time: the next when the card is through with the last, so that a click never finds a queue before it
  const gl = renderer.getContext(); let fence = null; const idle = () => { if (!fence) return true; if (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) return false; gl.deleteSync(fence); fence = null; return true; }, work = (f) => { f(); if (OVER) { fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); } };
  let awake = 0; for (const e of ['pointerover', 'pointerdown', 'focusin']) addEventListener(e, (v) => { if (up || v.target.closest?.('#back')) awake = performance.now() + 400; }); // you are about to press something that starts a glide. A card that slept takes 50 ms for its first picture, so it is woken now and not by the glide
  renderer.setAnimationLoop((t) => {
    const raw = (t - last) / 1000, dt = Math.min(0.05, raw); last = t; step(dt); const still0 = !fly && !out && !trip && !posed && !hush() && idle(), job = still0 && jobs.shift(); if (job) work(job);
    else if (soft.length && still0 && t - moved > 60) { const [e, i, ok] = soft.shift(); work(() => fill(e, i)); ok(); if (!soft.length) dirty = true; }
    if (OVER && t < awake && !trip) dirty = true;
    if (!dirty) { busy = 0; if (!sharp && t - moved > 140 && (!OVER || ways.contains('up') || ways.contains('in'))) { let was = null; if (loss && !still.matches) { draw(); was = copy(); } sharp = true; resize(); dirty = false; draw(); if (was) melt(was, 260); } return; }
    if (posed) { dirty = false; return; } // the tower asks for these frames
    if (sharp && t - moved < 60 && t > awake && !(up && !hand.size && !trip)) { bare(); sharp = false; resize(); } // a second frame in a row means you are moving. From above it may be work that goes on, and nothing moves
    if (++busy > 12 && raw < 0.5 && !job && !sharp) { slow = slow * 0.92 + raw * 0.08; if (slow > 0.0185 && px.move > 4e5 && !trip) { px.move *= 0.8; slow = 0.016; resize(); } } // drop sharpness before smoothness
    dirty = false; moved = t; draw();
  });
}
