// Walk-inside page: walk.html?flat=<id>&floor=<3-42>. Room geometry is in flat.js, furniture in furnish.js.
// Bounced light is baked (assets/bake). The sun, its shadows and the reflections are live.
import * as THREE from 'three';
import { GLTFLoader } from './vendor/addons/loaders/GLTFLoader.js';
import { Reflector } from './vendor/addons/objects/Reflector.js';
import { FLATS, HEIGHT, FLOORS, flatOn, nearest } from './layouts.mjs';
import { Kit, TILE } from './flat.js';
import { outlook } from './outside.js';

const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search);
const id = Object.hasOwn(FLATS, q.get('flat') || '') ? q.get('flat') : flatOn(+q.get('floor')) || 'one-bed', flat = FLATS[id];
let floor = nearest(parseInt(q.get('floor'), 10) || 24, flat.floors); // each part of the tower has one kind of flat: the kind in the address wins over the floor
const still = matchMedia('(prefers-reduced-motion: reduce)');
const low = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
const EYE = 1.6, EL = 20 * Math.PI / 180, SUN = new THREE.Vector3(-0.7071 * Math.cos(EL), Math.sin(EL), -0.7071 * Math.cos(EL)); // the bearing of the sun in the photograph, higher so it reaches the floor
const VIEWTURN = 0.534; // turns the panorama so that the city stands in front of the main windows
const LIGHT = { expo: 1, dim: 1.9, sun: 9, out: 1 }; // exposure, how far the eye opens in a room without a window, sun strength, brightness of the view

const arrive = q.has('arrive') && !still.matches; // flown in from the tower: home.js leaves its last frame, which stands alone on the screen, no card, until the room is ready behind it
{ let shot = null; try { shot = sessionStorage.getItem('arrive'); sessionStorage.removeItem('arrive'); } catch { /* storage off */ } if (arrive && /^data:image\/jpeg;base64,[\w+/=]+$/.test(shot || '')) { $('load').style.backgroundImage = `url(${shot})`; $('load').classList.add('shot'); document.body.classList.add('flying'); } }
if (q.has('arrive')) { q.delete('arrive'); history.replaceState(null, '', '?' + q); }

// ---- page furniture ----
const facts = () => { document.title = `${flat.name} on floor ${floor} | Marlstone Rise`; };
const links = () => { $('flat').innerHTML = Object.entries(FLATS).map(([k, f]) => `<a href="?flat=${k}&floor=${k === id ? floor : f.floors[0]}" aria-label="${f.name}, floors ${f.floors[0]} to ${f.floors.at(-1)}"${k === id ? ' aria-current="page"' : ''}>${f.short}</a>`).join(''); };
// the lift runs the whole tower. Inside this part of it only the view changes; past its ends it takes you to the next kind of flat
const lift = $('floor'), storey = (n) => { const k = flatOn(n), f = FLATS[k]; $('count').textContent = n; $('car').style.setProperty('--car', n / 42); lift.setAttribute('aria-valuetext', `Floor ${n}, ${f.name}`); $('fact').textContent = `${f.name}, ${f.size} m²`; document.querySelectorAll('.band').forEach((b) => b.classList.toggle('on', b.dataset.id === k)); document.querySelectorAll('[data-by]').forEach((b) => { b.disabled = !FLOORS[FLOORS.indexOf(n) + +b.dataset.by]; }); };
lift.insertAdjacentHTML('beforebegin', Object.entries(FLATS).map(([k, f]) => `<i class="band" data-id="${k}" style="--lo:${f.floors[0]};--hi:${f.floors.at(-1)}" aria-hidden="true">${f.short}</i>`).join(''));
lift.min = FLOORS[0]; lift.max = FLOORS.at(-1); lift.value = floor; storey(floor); links();
const pickOf = () => { const v = +lift.value, n = nearest(v); return n === floor && v !== floor ? FLOORS[FLOORS.indexOf(floor) + Math.sign(v - floor)] ?? floor : n; }; /* an arrow key steps over the gardens */ lift.oninput = () => storey(pickOf());
const moveTo = (n) => { if (flatOn(n) === id) return true; location.href = `?flat=${flatOn(n)}&floor=${n}`; }; // another kind of flat is another page
addEventListener('pageshow', (e) => { if (e.persisted) { lift.value = floor; storey(floor); } });
$('lt').textContent = `${flat.name}, floor ${floor}`; $('title').textContent = `Walk inside: ${flat.name}`; facts();
const fail = (msg) => { $('load').classList.remove('off', 'shot'); document.body.classList.remove('flying'); $('load').classList.add('fail'); $('ls').textContent = msg; };

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); } catch { fail('This browser cannot show 3D (WebGL is off or missing). Try another browser, or turn on hardware acceleration in its settings.'); }
if (renderer) start().catch((e) => { console.error(e); fail('The flat did not load. Check your connection and reload the page.'); });

async function start() {
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = LIGHT.expo;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const px = { still: low ? 1e6 : 2.5e6, move: low ? 4.5e5 : 1.1e6 }; let sharp = true; // pixels per frame, whatever the window size: sharp when still, lighter while you move
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(64, 1, 0.05, 9000); camera.rotation.order = 'YXZ'; camera.layers.enable(1);

  // ---- load only what this flat uses ----
  const want = new Kit(id).build(), man = new THREE.LoadingManager(), assets = { models: {} }, tex = {};
  man.onProgress = (_, n, all) => { const v = n / all; $('fill').style.transform = `scaleX(${v})`; $('track').setAttribute('aria-valuenow', Math.round(v * 100)); $('ls').textContent = `${n} of ${all} files`; };
  const tl = new THREE.TextureLoader(man), gl = new GLTFLoader(man), aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const file = (url) => new THREE.FileLoader(man).setResponseType('arraybuffer').loadAsync(url);
  const tile = (t, n) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(1 / TILE[n]); t.anisotropy = aniso; return t; };
  // weave and grain (a quarter of the download) come after the room is on screen: one flat pixel stands in for each until then
  const flatPx = (c) => { const e = document.createElement('canvas'); e.width = e.height = 1; const x = e.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return e; };
  const relief = [...new Set([...want.tex, ...want.nr])].flatMap((n) => [['n', '#8080ff'], ['r', '#c0c0c0']].map(([s, c]) => { const t = tex[n + s] = tile(new THREE.Texture(flatPx(c)), n); t.needsUpdate = true; return n + s; }));
  const [view, atlas, bin, city, land, street, tree, fronts, streets] = await Promise.all([
    tl.loadAsync(`assets/t/view${low || renderer.capabilities.maxTextureSize < 8192 ? '-s' : ''}.webp`),
    q.has('export') ? null : tl.loadAsync(`assets/bake/${id}.webp`).catch(() => null), q.has('export') ? null : file(`assets/bake/${id}.bin`).catch(() => null),
    file('city/city.json').then((b) => JSON.parse(new TextDecoder().decode(b))), tl.loadAsync('city/ground.webp'),
    tl.loadAsync(`city/street${low ? '-s' : ''}.webp`), tl.loadAsync('city/tree.webp'), new THREE.ImageLoader(man).loadAsync('city/fronts.webp'), file('city/streets.json').then((b) => JSON.parse(new TextDecoder().decode(b))),
    ...[...want.models].map(async (m) => { assets.models[m] = (await gl.loadAsync(`assets/m/${m}.glb`)).scene; }),
    ...[...want.tex].map(async (n) => { const t = tex[n + 'c'] = tile(await tl.loadAsync(`assets/t/${n}_c.webp`), n); t.colorSpace = THREE.SRGBColorSpace; }),
  ]);
  $('ls').textContent = 'Letting the light in'; await new Promise((r) => setTimeout(r, 30));
  const kit = new Kit(id, assets).build(), parts = kit.parts();
  if (q.has('export')) return (await import('./assets/tools/export.js')).send(id, kit, parts, tex);

  // ---- baked light ----
  const nv = parts.reduce((a, p) => a + (p.kind === 'vx' ? p.g.attributes.position.count : 0), 0);
  let head = bin && new Float32Array(bin, 0, 4); const baked = !!(atlas && head && head[3] === nv);
  if (!baked) { head = [1, 1, 1, nv]; console.warn('No baked light for this flat, using a flat fill.'); }
  if (atlas) { atlas.flipY = false; atlas.generateMipmaps = false; atlas.minFilter = THREE.LinearFilter; }
  const shared = { uMap: { value: atlas }, uV: { value: head[0] }, uLo: { value: Math.log2(head[1]) }, uSpan: { value: Math.log2(head[2] / head[1]) } };

  // ---- outside: one photographed city, so far off that it does not move as you walk ----
  view.colorSpace = THREE.SRGBColorSpace; view.wrapS = THREE.RepeatWrapping; view.anisotropy = 1; view.minFilter = THREE.LinearMipmapLinearFilter;
  const outU = { uView: { value: view }, uGain: { value: LIGHT.out }, uHdr: { value: 0 }, uTurn: { value: VIEWTURN }, uLod: { value: 0 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: outU,
    vertexShader: 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D uView; uniform float uGain, uHdr, uTurn, uLod; varying vec3 vP;
      void main() { vec3 d = normalize(vP - cameraPosition); float e = asin(clamp(d.y, -1.0, 1.0)) * 57.29578;
        vec3 c = textureLod(uView, vec2(atan(d.z, d.x) * 0.15915494 + 0.5 + uTurn, clamp((e + 62.0) / 124.0, 0.002, 0.998)), uLod).rgb;
        float l = dot(c, vec3(0.3, 0.59, 0.11)); gl_FragColor = vec4(c * uGain * (1.0 + uHdr * l * l * 4.0), 1.0);
        #include <colorspace_fragment>
      }` }));
  dome.frustumCulled = false; dome.renderOrder = 4; dome.onBeforeRender = (_, __, c) => { dome.position.setFromMatrixPosition(c.matrixWorld); dome.updateMatrixWorld(); dome.modelViewMatrix.multiplyMatrices(c.matrixWorldInverse, dome.matrixWorld); }; scene.add(dome);
  // the streets below: the real buildings round the plot, seen from this floor and this side of the tower. The photograph stays level behind them
  land.flipY = street.flipY = false; land.anisotropy = street.anisotropy = aniso; street.colorSpace = tree.colorSpace = THREE.SRGBColorSpace; const town = outlook(renderer, city, { ground: land, street, tree, fronts, streets }, outU, SUN, low), setFloor = () => town.stand(id, floor, flat.openings.find((o) => o.glaze && o.axis === 'z').c); setFloor(); scene.add(town);

  // ---- sun ----
  const sun = new THREE.DirectionalLight('#ffd8a6', LIGHT.sun), mid = new THREE.Vector3(flat.w / 2 - (flat.rooms.some((r) => r.out) ? 2 : 0), 1, flat.d / 2), R = Math.hypot(flat.w + (flat.rooms.some((r) => r.out) ? 4.5 : 1), flat.d + 1) / 2 + 0.3;
  sun.position.copy(mid).addScaledVector(SUN, 25); sun.target.position.copy(mid); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 5, far: 45 }); sun.shadow.mapSize.setScalar(low ? 2048 : 4096); sun.shadow.normalBias = 0.012; sun.shadow.bias = -0.0002; sun.shadow.radius = 2.2; scene.add(sun, sun.target);
  if (!baked) scene.add(new THREE.HemisphereLight('#e8eef2', '#b9a98f', 2.2));

  // ---- materials ----
  const rooms = Object.fromEntries(flat.rooms.map((r) => [r.id, { r, mats: [], u: { uP: { value: new THREE.Vector3((r.x0 + r.x1) / 2, 1.35, (r.z0 + r.z1) / 2) }, uA: { value: new THREE.Vector3(r.x0 - (r.out ? 60 : 0.02), r.out ? -80 : -0.02, r.z0 - (r.out ? 60 : 0.02)) }, uB: { value: new THREE.Vector3(r.x1 + (r.out ? 0 : 0.02), r.out ? 200 : HEIGHT + 0.02, r.z1 + (r.out ? 60 : 0.02)) }, uRef: { value: 1 } } }]));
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
  const patch = (m, kind, u, how) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, u);
      if (how === 'cloth') { s.vertexShader = s.vertexShader.replace('#include <shadowmap_vertex>', `worldPosition.xyz += vec3(${SUN.toArray().map((v) => (v * 0.11).toFixed(4))});\n#include <shadowmap_vertex>`); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', CLOTH); }
      if (how === 'pane' || how === 'sheet') s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', how === 'pane' ? PANE : PANE.replace('* 0.9', '* 0.35')).replace('#include <premultiplied_alpha_fragment>', '');
      const V = kind === 'vx';
      s.vertexShader = `varying vec3 vWp; ${V ? 'attribute vec4 bk; varying vec3 vBk; uniform float uV;' : 'attribute vec2 uvb; varying vec2 vUvb;'}\n` + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz; ${V ? 'vBk = bk.rgb * bk.a * bk.a * uV;' : 'vUvb = uvb;'}`);
      s.fragmentShader = `varying vec3 vWp; uniform vec3 uP, uA, uB; uniform float uRef; ${V ? 'varying vec3 vBk;' : 'varying vec2 vUvb; uniform sampler2D uMap; uniform float uLo, uSpan;'}\n` + s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', envPars).replace('#include <lights_fragment_maps>', baked ? `
        vec3 bE = ${V ? 'vBk' : 'exp2(texture2D(uMap, vUvb).rgb * uSpan + uLo)'};
        float bL = dot(bE, vec3(0.3, 0.59, 0.11));
        ${low ? '' : `#if defined(USE_NORMALMAP_TANGENTSPACE)
        bE *= clamp(1.0 + 0.8 * dot(geometryNormal - nonPerturbedNormal, (viewMatrix * vec4(0.0, 0.45, -0.9, 0.0)).xyz), 0.6, 1.5); // light mostly comes from the window side, so the weave catches it
        #endif`}
        irradiance += bE;
        radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * clamp(pow(bL / uRef, 0.75), 0.06, 1.0);` : 'radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness);');
    };
    m.customProgramCacheKey = () => kind + baked + low + how;
  };
  const canvasTex = (draw) => { const c = document.createElement('canvas'); c.width = 384; c.height = 512; draw(c.getContext('2d'), 384, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const fine = {}, finer = (n, k) => (k === 1 ? tex[n] : fine[n + k] ||= Object.assign(tex[n].clone(), { needsUpdate: true, repeat: tex[n].repeat.clone().multiplyScalar(k) }));
  const art = {}, cache = new Map();
  const material = (p) => {
    const key = (p.mat || p.src.uuid) + '|' + p.room + p.kind; if (cache.has(key)) return cache.get(key);
    const d = p.mat && kit.mats[p.mat], T = d?.tex; let m;
    if (d) {
      m = new THREE.MeshStandardMaterial({ color: d.color || '#fff', roughness: d.rough ?? 1, metalness: d.metal || 0, transparent: !!d.transparent, opacity: d.opacity ?? 1, side: d.side || 0 });
      if (d.emissive) { m.emissive.set(d.emissive); m.emissiveIntensity = d.ei; }
      if (T) { m.map = tex[T + 'c']; m.normalMap = tex[T + 'n']; m.roughnessMap = tex[T + 'r']; m.normalScale.setScalar(d.n ?? 1); }
      if (d.nr) { m.normalMap = finer(d.nr + 'n', d.k); m.roughnessMap = finer(d.nr + 'r', d.k); m.normalScale.setScalar(d.n); }
      if (d.draw) m.map = art[p.mat] ||= canvasTex(d.draw);
      if (d.transparent) m.depthWrite = false;
    } else { m = p.src.clone(); if (m.transparent && m.opacity === 1 && m.map) { m.transparent = false; m.alphaTest = 0.5; } }
    m.dithering = true; const room = rooms[p.room]; const how = ['curtain', 'blind'].includes(p.mat) ? 'cloth' : p.mat === 'glass' ? 'pane' : p.mat === 'glassSheet' ? 'sheet' : ''; if (how === 'pane' || how === 'sheet') m.premultipliedAlpha = true; patch(m, p.kind, room.u, how); room.mats.push(m); m.userData.see = !!m.transparent; cache.set(key, m); return m;
  };

  // ---- meshes, in bake order ----
  const shell = []; let at = 0; const bytes = baked && new Uint8Array(bin, 16);
  for (const p of parts) {
    const g = p.M ? new THREE.BufferGeometry() : p.g, n = p.g.attributes.position.count;
    if (p.M) { for (const k in p.g.attributes) g.setAttribute(k, p.g.attributes[k]); g.setIndex(p.g.index); if (!g.attributes.normal) g.computeVertexNormals(); }
    if (p.kind === 'vx') { g.setAttribute('bk', new THREE.BufferAttribute(baked ? bytes.subarray(at, at + 4 * n) : new Uint8Array(4 * n), 4, true)); at += 4 * n; } else { g.setAttribute('uvb', g.attributes.uv1); g.deleteAttribute('uv1'); }
    const m = new THREE.Mesh(g, material(p)); if (p.M) { m.matrix.copy(p.M); } m.matrixAutoUpdate = false; m.matrixWorldNeedsUpdate = true;
    m.castShadow = !m.material.userData.see && !['shade', 'globe', 'glow'].includes(p.mat); m.receiveShadow = true; if (m.material.userData.see) m.renderOrder = 5;
    m.userData.room = p.room; scene.add(m); if (p.kind === 'lm') shell.push(m);
  }
  scene.updateMatrixWorld(true);

  // ---- mirrors: a real reflection while you are near, the room probe otherwise ----
  const mirrors = kit.mirrors.map((d) => {
    const r = new Reflector(d.round ? new THREE.CircleGeometry(d.w / 2, 64) : new THREE.PlaneGeometry(d.w, d.h), { textureWidth: low ? 384 : 1024, textureHeight: low ? 384 : Math.round(1024 * Math.min(1.5, d.h / d.w)), multisample: low ? 0 : 4, clipBias: 0.001, color: 0xf2f5f4 });
    d.M.decompose(r.position, r.quaternion, r.scale); r.updateMatrixWorld(); r.visible = false; r.userData = { tall: Math.min(1.5, d.h / d.w), w: d.w / 2, p: r.position.clone(), n: new THREE.Vector3(0, 0, 1).applyQuaternion(r.quaternion) }; scene.add(r); return r;
  });

  // ---- only what can be seen: follow the line of sight from room to room through the doorways ----
  const solid = scene.children.filter((m) => m.userData.room), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), glazed = new Set(), doors = [];
  const roomAt = (x, z) => flat.rooms.find((r) => x > r.x0 - 0.06 && x < r.x1 + 0.06 && z > r.z0 - 0.06 && z < r.z1 + 0.06), openAir = flat.rooms.some((r) => r.out);
  for (const o of flat.openings) {
    const [a, b] = o.at, side = (v) => (o.axis === 'z' ? roomAt(o.c, v) : roomAt(v, o.c)), A = side(a - 0.1), B = side(b + 0.1), m = (a + b) / 2;
    if (o.glaze) { if (A) glazed.add(A.id); if (B) glazed.add(B.id); } else if (A && B && !o.entry) doors.push({ A: A.id, B: B.id, p: [-1, 1].map((q) => { const e = o.c + q * (o.w / 2 + 0.08); return o.axis === 'z' ? [e, m] : [m, e]; }) });
  }
  const arc = (x, z, [p, q]) => { const a = Math.atan2(p[0] - x, p[1] - z), h = wrap(Math.atan2(q[0] - x, q[1] - z) - a) / 2; return [a + h, Math.abs(h) + 0.01]; };
  const look = (seen, id, x, z, mid, half, from) => {
    seen.add(id);
    for (const d of doors) {
      if (d === from || (d.A !== id && d.B !== id)) continue; const next = d.A === id ? d.B : d.A, [p, q] = d.p;
      if (Math.hypot((p[0] + q[0]) / 2 - x, (p[1] + q[1]) / 2 - z) < 0.75) { look(seen, next, x, z, mid, half, d); continue; } // standing in the doorway
      const [m, h] = arc(x, z, d.p), k = wrap(m - mid), lo = Math.max(-half, k - h), hi = Math.min(half, k + h); if (lo < hi) look(seen, next, x, z, mid + (lo + hi) / 2, (hi - lo) / 2, d);
    }
    return seen;
  };
  const show = (seen) => { for (const m of solid) { const o = rooms[m.userData.room]; m.visible = !seen || !o || !!o.r.out || seen.has(m.userData.room); } outside = dome.visible = !seen || openAir || [...seen].some((r) => glazed.has(r)); };
  // the town is drawn only when a window is in the picture, asked again for every mirror; mirrors leave out the cars and lamps
  let outside = true; const sees = new THREE.Frustum(), m4 = new THREE.Matrix4(), panes = flat.openings.filter((o) => o.glaze).map((o) => { const [a, b] = o.at, [l, r] = [o.c - o.w / 2, o.c + o.w / 2]; return new THREE.Box3(new THREE.Vector3(...(o.axis === 'z' ? [l, 0, a] : [a, 0, l])), new THREE.Vector3(...(o.axis === 'z' ? [r, o.h, b] : [b, o.h, r]))); });
  scene.onBeforeRender = (_, __, c) => { sees.setFromProjectionMatrix(m4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); town.visible = outside && (openAir || c.matrixWorld.elements[14] < 0 || panes.some((b) => sees.intersectsBox(b))); for (const o of town.small) o.visible = c === camera; };
  const sight = () => {
    const at = roomAt(me.x, me.z); if (!at || at.out) { mirrors.forEach((m) => { m.visible = false; }); return show(null); }
    const tan = Math.tan(camera.fov * Math.PI / 360), half = Math.min(Math.PI, Math.atan(tan * camera.aspect) + Math.abs(me.pitch) * 0.9 + 0.05), seen = look(new Set(), at.id, me.x, me.z, me.yaw + Math.PI, half), own = [...seen];
    for (const m of mirrors) {
      const { p, n, w } = m.userData, d = n.dot(v3.subVectors(camera.position, p)), room = roomAt(p.x + n.x * 0.1, p.z + n.z * 0.1); m.visible = d > 0.02 && v3.length() < 4.5 && !!room && own.includes(room.id); if (!m.visible) continue;
      const x = me.x - 2 * d * n.x, z = me.z - 2 * d * n.z; look(seen, room.id, x, z, ...arc(x, z, [[p.x - n.z * w, p.z + n.x * w], [p.x + n.z * w, p.z - n.x * w]]));
    }
    show(seen);
  };

  // ---- reflections: one probe per room, captured from the finished scene ----
  const pm = new THREE.PMREMGenerator(renderer), size = low ? 128 : 256, seat = [];
  const lod = () => { outU.uLod.value = Math.max(0, Math.log2(view.image.width / 6.2832 * 2 * Math.tan(camera.fov * Math.PI / 360) / renderer.domElement.height)); };
  const setEnv = (room, t) => { room.mats.forEach((m) => { m.envMap = t; }); };
  { const s = new THREE.Scene(); s.add(dome); const t = pm.fromScene(s, 0, 0.1, 9000, { size }).texture; scene.add(dome); Object.values(rooms).forEach((r) => setEnv(r, t)); }
  function probes() {
    show(null); outU.uHdr.value = 1; outU.uLod.value = 3; /* reflections need the sky's real range */ renderer.shadowMap.needsUpdate = true; const vis = mirrors.map((m) => m.visible); mirrors.forEach((m) => { m.visible = false; });
    const next = flat.rooms.map((r) => [rooms[r.id], pm.fromScene(scene, 0, 0.05, 9000, { size, position: rooms[r.id].u.uP.value })]);
    seat.splice(0).forEach((t) => t.dispose()); for (const [r, t] of next) { setEnv(r, t.texture); seat.push(t); } mirrors.forEach((m, i) => { m.visible = vis[i]; }); outU.uHdr.value = 0; lod();
  }

  // ---- where you can stand ----
  const pass = flat.openings.filter((o) => !o.entry && !o.glaze).map((o) => { const a = [o.at[0] - 0.26, o.at[1] + 0.26], b = [o.c - o.w / 2 + 0.2, o.c + o.w / 2 - 0.2]; return o.axis === 'z' ? [b[0], a[0], b[1], a[1]] : [a[0], b[0], a[1], b[1]]; });
  const inR = (x, z, [a, b, c, d], e = 0) => x > a - e && x < c + e && z > b - e && z < d + e, rects = flat.rooms.map((r) => [r.x0, r.z0, r.x1, r.z1]);
  const ok = (x, z) => (rects.some((r) => inR(x, z, r, -0.24)) || pass.some((r) => inR(x, z, r))) && !kit.solids.some((s) => inR(x, z, s, 0.17));
  const C = 0.05, ox = Math.min(...rects.map((r) => r[0])), oz = Math.min(...rects.map((r) => r[1])), nx = Math.ceil((Math.max(...rects.map((r) => r[2])) - ox) / C) + 1, nz = Math.ceil((Math.max(...rects.map((r) => r[3])) - oz) / C) + 1;
  const free = new Uint8Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) free[j * nx + i] = +ok(ox + i * C, oz + j * C);
  const cell = (x, z) => { let best = -1, bd = 1e9; const ci = (x - ox) / C, cj = (z - oz) / C; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (reach[j * nx + i]) { const d = (i - ci) ** 2 + (j - cj) ** 2; if (d < bd) { bd = d; best = j * nx + i; } } return best; };
  const flood = (s) => { const from = new Int32Array(nx * nz).fill(-1), Q = [s]; from[s] = s; for (let k = 0; k < Q.length; k++) { const c = Q[k], i = c % nx; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const e = c + a + b * nx; if (i + a < 0 || i + a >= nx || e < 0 || e >= free.length || !free[e] || from[e] >= 0) continue; from[e] = c; Q.push(e); } } return from; };
  let reach = free; { const s = cell(flat.start[0], flat.start[1]); reach = flood(s).map((v) => +(v >= 0)); }
  const xy = (c) => [ox + (c % nx) * C, oz + Math.floor(c / nx) * C];
  const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.04); for (let i = 1; i < n; i++) if (!ok(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false; return true; };
  // ponytail: breadth-first on a 5 cm grid then pulled straight; weighted search if flats get much bigger
  const route = (x, z) => { const s = cell(me.x, me.z), t = cell(x, z), from = flood(s), p = [xy(t)]; if (from[t] < 0) return []; for (let c = t; c !== s; c = from[c]) p.unshift(xy(from[c])); const out = []; let a = [me.x, me.z]; for (let i = 0; i < p.length;) { let k = p.length - 1; while (k > i && !clear(a, p[k])) k--; out.push(a = p[k]); i = k + 1; } return out; };

  // ---- you ----
  const me = { x: 0, z: 0, yaw: 0, pitch: -0.06 }; let path = [], dirty = true, here = null, speed = 0, turnTo = null; const keys = new Set();
  const place = (x, z) => { [me.x, me.z] = xy(cell(x, z)); }; place(flat.start[0], flat.start[1]); me.yaw = flat.start[2];
  // arrival: the pose the tower page ends on (HANDOFF-HOME.md), then through the glass into the main room
  let fly = null; { const m = flat.rooms[0], g = arrive && flat.openings.find((o) => o.glaze && o.axis === 'z' && o.at[0] < 0.01 && o.c > m.x0 && o.c < m.x1); if (g) { const [x, z] = xy(cell(g.c, 1.5)); fly = { t: -0.2, from: [g.c, Math.min(...g.at) - 1.7], to: [x, z] }; me.yaw = Math.PI; } }
  const glide = (dt) => { fly.t = Math.min(1, fly.t + dt / 1.5); const k = Math.max(0, fly.t), e = k * k * (3 - 2 * k) /* stand still for the 0.3 s of the dissolve: the two pictures are the same only from the same place */, [a, b] = [fly.from, fly.to]; me.x = a[0] + (b[0] - a[0]) * e; me.z = a[1] + (b[1] - a[1]) * e; me.pitch = -0.06 * e; const w = innerWidth < innerHeight ? 74 : 60; camera.fov = 64 + (w - 64) * e; camera.updateProjectionMatrix(); dirty = true; if (fly.t === 1) { fly = null; path = []; document.body.classList.remove('flying'); } };
  const landing = (r) => { // its own view, else just inside the door, facing across the room
    if (r.view) return r.view;
    const o = flat.openings.find((v) => !v.entry && !v.glaze && [0, 1].some((i) => (v.axis === 'z' ? v.c > r.x0 && v.c < r.x1 && Math.abs((i ? r.z0 : r.z1) - v.at[i]) < 0.01 : v.c > r.z0 && v.c < r.z1 && Math.abs((i ? r.x0 : r.x1) - v.at[i]) < 0.01)));
    const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2; if (!o) return [cx, cz, 0]; const [x, z] = o.axis === 'z' ? [o.c, o.at[0] > cz ? r.z1 - 0.45 : r.z0 + 0.45] : [o.at[0] > cx ? r.x1 - 0.45 : r.x0 + 0.45, o.c]; return [x, z, cx, cz];
  };
  const jump = (r) => { const go = () => { fly = null; document.body.classList.remove('flying'); const [x, z, cx, cz, tilt] = landing(r); place(x, z); me.yaw = Math.atan2(me.x - cx, me.z - cz); me.pitch = tilt ?? ((r.x1 - r.x0) * (r.z1 - r.z0) < 6 ? -0.26 : -0.08); /* small rooms: look down at what stands in them */ path = []; turnTo = null; dirty = true; $('cut').classList.remove('on'); }; if (still.matches) go(); else { $('cut').classList.add('on'); setTimeout(go, 170); } };

  // ---- corner plan ----
  const svg = (t, a, p) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in a) e.setAttribute(k, a[k]); p?.append(e); return e; };
  const S = svg('svg', { viewBox: `${ox - 0.15} ${oz - 0.15} ${nx * C + 0.3} ${nz * C + 0.3}`, role: 'group', 'aria-label': 'Floor plan. Pick a room to go there.' }, $('plan'));
  for (const r of flat.rooms) { const g = svg('g', { tabindex: 0, role: 'button', 'aria-label': 'Go to ' + r.name, class: r.out ? 'out' : '' }, S); svg('title', {}, g).textContent = r.name; svg('rect', { x: r.x0, y: r.z0, width: r.x1 - r.x0, height: r.z1 - r.z0 }, g); g.onclick = () => jump(r); g.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jump(r); } }; rooms[r.id].g = g; }
  for (const o of flat.openings) if (!o.entry) { const m = (o.at[0] + o.at[1]) / 2, a = o.c - o.w / 2, b = o.c + o.w / 2, e = o.glaze ? (o.at[0] < 0 ? 0 : o.at[0]) : m; svg('line', { ...(o.axis === 'z' ? { x1: a, x2: b, y1: e, y2: e } : { y1: a, y2: b, x1: e, x2: e }), class: o.glaze ? 'pane' : 'gap' }, S); }
  const cone = svg('path', { class: 'cone', d: 'M0 0L-0.95 -1.5A1.8 1.8 0 0 1 0.95 -1.5Z' }, S), dot = svg('circle', { class: 'me', r: 0.24 }, S);

  // ---- input ----
  const el = $('view'), ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), ring = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.155, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false })); ring.visible = false; ring.layers.set(1); scene.add(ring);
  const spot = (e) => { v2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(v2, camera); return ray.intersectObjects(shell, false).find((h) => h.object.material.side === 2 || h.face.normal.dot(ray.ray.direction) < 0)?.point; };
  let down = null; const quiet = () => $('hint').classList.add('off');
  el.addEventListener('pointerdown', (e) => { if (e.button) return; el.setPointerCapture(e.pointerId); down = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 }; });
  el.addEventListener('pointermove', (e) => {
    if (down && e.pointerId === down.id) { const dx = e.clientX - down.x, dy = e.clientY - down.y; down.far += Math.abs(dx) + Math.abs(dy); if (down.far > 6) { el.classList.add('drag'); ring.visible = false; turnTo = null; const k = camera.fov * Math.PI / 180 / innerHeight * 1.15; me.yaw += dx * k; me.pitch = Math.max(-1.2, Math.min(1.1, me.pitch + dy * k)); dirty = true; if (down.far > 60) quiet(); } down.x = e.clientX; down.y = e.clientY; } else if (e.pointerType === 'mouse') { const p = spot(e), on = !!p && p.y < 0.05; if (on || ring.visible) { ring.visible = on; if (on) { const c = xy(cell(p.x, p.z)); ring.position.set(c[0], 0.02, c[1]); } dirty = true; } }
  });
  const up = (e) => { if (!down || e.pointerId !== down.id) return; const tap = down.far <= 6 && e.type === 'pointerup'; down = null; el.classList.remove('drag'); if (!tap) return; const p = !fly && spot(e); if (!p) return; quiet(); const to = route(p.x, p.z); if (!to.length) return; if (still.matches) { [me.x, me.z] = to.at(-1); } else path = to; dirty = true; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', () => { if (ring.visible) { ring.visible = false; dirty = true; } });
  const K = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr' };
  addEventListener('keydown', (e) => { const k = K[e.code]; if (!k || e.metaKey || e.ctrlKey || e.altKey || /SELECT|INPUT/.test(document.activeElement?.tagName)) return; e.preventDefault(); keys.add(k); path = []; turnTo = null; quiet(); dirty = true; }); addEventListener('keyup', (e) => keys.delete(K[e.code])); addEventListener('blur', () => keys.clear());
  document.querySelectorAll('[data-by]').forEach((b) => { b.onclick = () => { const n = FLOORS[FLOORS.indexOf(floor) + +b.dataset.by]; if (n) { lift.value = n; lift.onchange(); } }; });
  lift.onchange = () => { const n = pickOf(); if (!moveTo(n)) return; floor = n; lift.value = floor; storey(floor); links(); history.replaceState(null, '', `?flat=${id}&floor=${floor}`); facts(); setFloor(); probes(); dirty = true; };
  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, Math.sqrt((sharp ? px.still : px.move) / (w * h)))); renderer.setSize(w, h, false); for (const m of mirrors) { const k = low ? 384 : sharp ? 1024 : 512; const t = m.getRenderTarget(); t.samples = low || !sharp ? 0 : 4; t.setSize(k, low ? k : Math.round(k * m.userData.tall)); } camera.aspect = w / h; camera.fov = w < h ? 74 : 60; camera.updateProjectionMatrix(); lod(); dirty = true; }; addEventListener('resize', resize); resize();

  // ---- every frame, but draw only when something changed ----
  // the eye opens up in a room without a window, over about half a second. The view outside is not affected
  const wants = () => { const r = roomAt(me.x, me.z); return LIGHT.expo * (!r || r.out || glazed.has(r.id) ? 1 : LIGHT.dim * (r.dim || 1)); };
  const adapt = (dt) => { const w = wants(), e = renderer.toneMappingExposure; if (Math.abs(w / e - 1) < 0.004) { if (e !== w) { renderer.toneMappingExposure = w; dirty = true; } return; } renderer.toneMappingExposure = still.matches ? w : e * (w / e) ** Math.min(1, dt * 5); dirty = true; };
  const step = (dt) => { adapt(dt);
    if (fly) return glide(dt);
    if (keys.size) {
      const t = (keys.has('tl') ? 1 : 0) - (keys.has('tr') ? 1 : 0), f = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0), s = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); me.yaw += t * dt * 1.7; speed = Math.min(1.9, speed + dt * 7);
      if (f || s) { const l = Math.hypot(f, s), dx = (-Math.sin(me.yaw) * f + Math.cos(me.yaw) * s) / l * speed * dt, dz = (-Math.cos(me.yaw) * f - Math.sin(me.yaw) * s) / l * speed * dt; if (ok(me.x + dx, me.z)) me.x += dx; if (ok(me.x, me.z + dz)) me.z += dz; } dirty = true;
    } else if (path.length) {
      const left = path.reduce((a, p, i) => a + Math.hypot(p[0] - (i ? path[i - 1][0] : me.x), p[1] - (i ? path[i - 1][1] : me.z)), 0); speed = Math.min(2.0, speed + dt * 4, 0.25 + left * 2.4); let go = speed * dt;
      while (path.length && go > 0) { const [x, z] = path[0], d = Math.hypot(x - me.x, z - me.z); if (d <= go) { me.x = x; me.z = z; go -= d; path.shift(); } else { me.x += (x - me.x) / d * go; me.z += (z - me.z) / d * go; go = 0; if (!down && path.length > 1) { const a = Math.atan2(me.x - x, me.z - z), e = Math.atan2(Math.sin(a - me.yaw), Math.cos(a - me.yaw)); me.yaw += e * Math.min(1, dt * 2.2); } } } dirty = true;
    } else speed = 0;
  };
  let last = 0, slow = 0.016, busy = 0, moved = 0;
  const draw = () => {
    camera.position.set(me.x, EYE, me.z); camera.rotation.set(me.pitch, me.yaw, 0); camera.updateMatrixWorld();
    sight();
    renderer.render(scene, camera);
    const r = flat.rooms.find((v) => me.x > v.x0 - 0.06 && me.x < v.x1 + 0.06 && me.z > v.z0 - 0.06 && me.z < v.z1 + 0.06); if (r && r !== here) { here && rooms[here.id].g.classList.remove('on'); here = r; rooms[r.id].g.classList.add('on'); $('room').textContent = r.name; }
    const deg = -me.yaw * 180 / Math.PI; dot.setAttribute('cx', me.x); dot.setAttribute('cy', me.z); cone.setAttribute('transform', `translate(${me.x} ${me.z}) rotate(${deg})`);
  }, v3 = new THREE.Vector3();
  probes(); if (!low && !fly) probes(); // the second pass puts reflections inside reflections: flown in, it waits until you have landed
  if (q.has('debug')) window.__w = { me, scene, camera, renderer, kit, rooms, LIGHT, sun, outU, shared, draw, jump, place, cell, xy, landing, flood, free, reach, probes, parts, flat, set: () => { dirty = true; } };
  await renderer.compileAsync(scene, camera);
  const warm = () => { for (const m of mirrors) { const { p, n } = m.userData; camera.position.copy(p).addScaledVector(n, 1); camera.lookAt(p); camera.updateMatrixWorld(); m.visible = true; show(null); renderer.render(scene, camera); m.visible = false; } }; // first look in a mirror would stall otherwise
  let owed = !!fly; if (!owed) warm();
  const fresh = []; { const il = new THREE.ImageLoader(); for (const k of relief) il.loadAsync(`assets/t/${k.slice(0, -1)}_${k.slice(-1)}.webp`).then((i) => i.decode().then(() => fresh.push([k, i])), () => {}); } // one that fails stays flat
  if (fly) { glide(0); draw(); await new Promise(requestAnimationFrame); } else draw(); $('load').classList.add('off'); el.focus({ preventScroll: true });
  renderer.setAnimationLoop((t) => {
    const raw = (t - last) / 1000, dt = Math.min(0.05, raw); last = t; step(dt); if (owed && !fly && t - moved > 180) { owed = false; if (!low) probes(); warm(); dirty = true; }
    if (fresh.length && !fly && !owed && t - moved > 60) { const [k, i] = fresh.shift(), all = [tex[k], ...Object.entries(fine).filter(([n]) => n.replace(/[\d.]+$/, '') === k).map((e) => e[1])]; tex[k].image = i; for (const x of all) x.dispose(); for (const x of all) { x.needsUpdate = true; renderer.initTexture(x); } /* all let go first: copies share one texture on the card */ if (!fresh.length) dirty = true; }
    if (!dirty) { busy = 0; if (!sharp && t - moved > 180) { sharp = true; resize(); dirty = false; draw(); } return; }
    if (sharp && t - moved < 60) { sharp = false; resize(); } // a second frame in a row means you are moving
    dirty = false; moved = t; draw();
    if (++busy > 12 && raw < 0.5) { slow = slow * 0.92 + raw * 0.08; if (slow > 0.0185 && px.move > 4e5) { px.move *= 0.8; slow = 0.016; resize(); draw(); dirty = false; } } // drop sharpness before smoothness
  });
}
