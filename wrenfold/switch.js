// The way between the two collections: one long pull back. The lane with the watch lies at its true size in the roofs of its market, that in the streets of the City, the City in London, London in England, England on the Earth, the Earth to a dot, and past the edges of the window comes the first watch of Space. The other way it is the same run in reverse. home.js and space.js ask for this file once their 3D stands.
// One camera straight above Leadenhall Market, over one ball, drawn in one go (LOOK). How far it has come is L, the logarithm of the zoom: 0 in the room, END in Space. Rooms and Space are pictures of the page as it stands there, dot for dot, so at either end the drawing can give way to the page itself.
// Before it stand the watch and its giant letters, and they do not move: only what is behind them does. On the way one watch turns into the other as between the watches of Space (FINISH in orbit.js): a ring opens from the middle of the dial.
// So each page comes in two pictures, the room and the piece. This page takes both live from its 3D (apart() in watch.js). The other has only its still: its watch is cut out of that with img/cut-..., what the watch hides of the sky is in img/behind-..., and in the room it hides the same spot again, so there the hole is only filled up (tests/stills.mjs makes them with the stills).
// The other page is really that page, its own html and css without the scripts, in a frame that nobody can reach: its opening still is what the camera arrives at, and at the end its menu and words come in over that.
// Then the browser follows the link as always and arrive.js sees where the visitor came from. Where any of this is missing, the link is a link.
const LAST = 4400, SHUTTER = 9, IN = 180, OUT = 420; // ms: the whole way, how long the lens is open for one picture, and how the page gives way to the drawing and the drawing to the other page: both while it stands as good as still, or every edge would be there twice
const RING = 1500, SWAP = (LAST - RING) / 2, TINT = document.body.classList.contains('space') ? [1, 0.82, 0.5] : [0.95, 0.9, 0.8]; // ms: the ring opens in the middle of the way; its light, warm for the Yard and as orbit.js has it for The Far Side
const NEAR = 0.0035, OFF = 3.82, END = 15.2 + OFF; // half a window's height in the room, in km: 3.5 m, the size of the lane, so that the town around it is as large as it is; how much of the zoom is the town; the whole zoom
const space = document.body.classList.contains('space'), there = space ? './' : 'space.html', links = document.querySelectorAll(`a[href="${there}"]`);
const calm = matchMedia('(prefers-reduced-motion: reduce)'), phone = Math.min(innerWidth, innerHeight) < 600, make = (tag, css, to) => { const e = document.createElement(tag); e.style.cssText = css ?? ''; to?.append(e); return e; };
const drawn = async (i, tries = 5) => { try { await i.decode(); } catch (e) { if (tries) { await new Promise(ok => setTimeout(ok, 150)); return drawn(i, tries - 1); } if (!i.naturalWidth) throw e; } }; // decode() also fails when a picture takes another of its sources just then, as in a frame that is new
let coming, ready, asked, over, frame, sheet, gl, at, parted, flying = 0;
export let live;
export const from = w => { live = w; }; // the 3D of this page

// t0 to t3 and tA: the views in img/town.webp, tB to tE: those in img/pull.webp (bake/pull.py), half their width in km: .065, .25, .95, 3.6, 14, then 20, 130, 800 and the ball itself, 6371. SUN: the dusk they are lit by
const LOOK = `#version 300 es
precision highp float; out vec4 o; uniform vec2 uSize, uL, uDot; uniform vec3 uTint, uNext; uniform vec4 uRing; uniform sampler2D tWas, tNext, tRoom, tSpace, t0, t1, t2, t3, tA, tB, tC, tD, tE; const float R=6371., T=.364; const vec3 SUN=vec3(-.7821,-.6111,-.1219);
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float asp;
void lay(inout vec3 c, sampler2D t, vec2 g, float e, float v, float px){ float w=smoothstep(.98,e==20.?.45:.70,length(g)/e)*(e<4.?smoothstep(.30,.80,e/v):smoothstep(.08,.40,e/v)); if(w>0.) c=mix(c,textureLod(t,g/e*vec2(.5,-.5)+.5,max(0.,log2(px*float(textureSize(t,0).x)/(2.*e)))).rgb,w); }
vec3 look(vec2 p, float L){
  float M=L-${OFF}; vec2 a=uDot*smoothstep(10.8,13.7,M); float v=${NEAR}*exp(L), h=v/T, px=2.*v/uSize.y, turn=.9*(1.-smoothstep(-2.,9.5,M)); vec3 c=vec3(0.);
  // the ground, or the ball with its air
  float far=1.-smoothstep(13.6,14.9,M);
  if(far>0.){ vec2 q=(p-a)*T; q=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*q; float n=inversesqrt(1.+dot(q,q)); vec3 d=vec3(q*n,-n); float away=(R+h)*length(d.xy), D=R*R-away*away, day=smoothstep(-.25,.45,dot(normalize(vec3(q,1e-5)),SUN));
    if(D>0.){ vec2 g=d.xy*(h*(2.*R+h)/((R+h)*n+sqrt(D))); c=textureLod(tE,g/R*vec2(.497,-.497)+.5,max(0.,log2(px*float(textureSize(tE,0).x)/(2.*R)))).rgb;
      if(v<16000.) lay(c,tD,g,800.,v,px); if(v<2600.) lay(c,tC,g,130.,v,px);
      if(v<170.){ vec2 n=floor(g*4.), f=g*4.-n-.22-.56*vec2(h2(n+3.),h2(n+5.)); c*=mix(1.,smoothstep(.5,1.,h2(n))*8.*exp(-11.*dot(f,f)),1.-smoothstep(50.,170.,v)); } // the lights around London one by one: from so near the map from space is only haze
      if(v<400.) lay(c,tB,g,20.,v,px); if(v<170.) lay(c,tA,g,14.,v,px); if(v<45.) lay(c,t3,g,3.6,v,px); if(v<12.) lay(c,t2,g,.95,v,px); if(v<3.) lay(c,t1,g,.25,v,px); if(v<.8) { lay(c,t0,g,.065,v,px); c+=vec3(.62,.38,.15)*exp(-dot(g,g)/5e-5)*smoothstep(.2,1.1,L)*(1.-smoothstep(3.,5.,L)); }
      float rim=1.-sqrt(D)/R; c+=vec3(.16,.36,.80)*pow(rim,3.)*(.06+.75*day); }
    else if(h>300.) c=vec3(.22,.48,1.)*exp((R-away)/(R*.012+px))*(.05+.75*day);
    c*=far; c*=mix(.45,1.,smoothstep(.2,1.8,L)); }
  // stars, once the ball is all in the window
  float s=exp(.55*(15.2-M)), k=smoothstep(6.,2.4,s), sky=smoothstep(9.4,11.,M)*(1.-k);
  if(sky>0.) for(int i=0;i<2;i++){ vec2 q=(p-a)*exp(.12*(M-12.))*(9.+6.*float(i)), n=floor(q); float r=h2(n+7.*float(i)); vec2 f=q-n-.2-.6*vec2(h2(n+3.),h2(n+5.)); float w=30./uSize.y*(1.+.6*float(i)); if(r>.62) c+=step(R/(v+R*T)*1.02,length(p-a))*sky*(r-.55)*1.5*exp(-dot(f,f)/(w*w)); }
  // Space comes in from outside the window
  if(k>0.){ vec2 u=((p-a)/s+uDot)/vec2(asp,1.)*.5+.5; c+=textureLod(tSpace,vec2(u.x,1.-u.y),0.).rgb*k; }
  // the room: its edges melt into the roofs around it
  if(L<3.){ float w=.9*smoothstep(-2.,9.5,M)-.9*smoothstep(-2.,9.5,-3.82); vec2 u=mat2(cos(w),-sin(w),sin(w),cos(w))*p*exp(L)/vec2(asp,1.)*.5+.5; float e=clamp(L*1.3,0.,1.), m=e>0.?smoothstep(1.,1.-e,mix(max(abs(u.x-.5),abs(u.y-.5))*2.,length(u-.5)*2.,min(1.,L*1.8))):1.; if(m>0.) c=mix(c,min(vec3(1.),textureLod(tRoom,vec2(u.x,1.-u.y),max(0.,L*1.44)+4.5*smoothstep(.7,1.9,L)).rgb),m*(1.-smoothstep(1.5,2.9,L))); }
  return c; }
// the watch that goes and the one that comes. uRing: middle, how far it has come, how strong. uNext: where the one that comes stands, and its size
vec4 piece(sampler2D t, vec2 p, float lod){ vec2 u=p/vec2(asp,1.)*.5+.5; return all(lessThan(abs(u-.5),vec2(.5)))?textureLod(t,vec2(u.x,1.-u.y),lod):vec4(0.); }
vec3 front(vec3 c, vec2 p){ vec2 q=p-uRing.xy; float r=length(q), e=r-uRing.z*(1.+.012*sin(atan(q.y,q.x)*7.)), hide=smoothstep(-.012,.012,e); vec2 push=q/max(r,1e-3)*.075*exp(-abs(e)*11.);
  vec4 f=mix(piece(tNext,(p-uNext.xy)/uNext.z,max(0.,-log2(uNext.z))),piece(tWas,p-push,0.),hide); return c*(1.-f.a)+f.rgb+uTint*uRing.w*(exp(-abs(e)*70.)+.42*exp(-abs(e)*13.)+.16*exp(-max(-e,0.)*3.4)*step(e,0.)); }
void main(){ asp=uSize.x/uSize.y; vec2 p=(gl_FragCoord.xy*2.-uSize)/uSize.y; float j=h2(gl_FragCoord.xy); vec3 c=vec3(0.); int n=abs(uL.x-uL.y)<.002?1:TAPS; for(int i=0;i<n;i++){ vec3 l=look(p,n>1?mix(uL.x,uL.y,(float(i)+j)/float(n)):uL.x); c+=l*l; } o=vec4(front(sqrt(c/float(n))+(j-.5)/255.*float(n>1),p),1.); }`;

function build() {
  sheet = make('canvas', 'position:absolute;inset:0;width:100%;height:100%;opacity:0', over); gl = sheet.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no WebGL 2');
  const pr = gl.createProgram(), parts = [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ gl_Position=vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0.,1.); }'], [gl.FRAGMENT_SHADER, LOOK.replace('TAPS', phone ? 7 : 12)]].map(([type, text]) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(pr, s); return s; }); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(parts.map(s => gl.getShaderInfoLog(s)).join('') || gl.getProgramInfoLog(pr)); gl.useProgram(pr); at = n => gl.getUniformLocation(pr, n);
  ['tRoom', 'tSpace', 't0', 't1', 't2', 't3', 'tA', 'tB', 'tC', 'tD', 'tE', 'tWas', 'tNext'].forEach((n, i) => gl.uniform1i(at(n), i)); gl.uniform3f(at('uTint'), ...TINT);
}
const kept = []; // one texture for each place
function picture(i, image) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, kept[i] ??= gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, i > 10); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); }
function size() { const w = innerWidth, h = innerHeight, k = Math.min(devicePixelRatio || 1, Math.sqrt((phone ? 9e5 : 2.4e6) / (w * h))); sheet.width = w * k; sheet.height = h * k; gl.viewport(0, 0, sheet.width, sheet.height); gl.uniform2f(at('uSize'), sheet.width, sheet.height); }
function paint(now, was = now) { gl.uniform2f(at('uL'), now, was); gl.drawArrays(gl.TRIANGLES, 0, 3); }
// the ring at t, from 0 to 1: the watch that comes takes the place and the size of the one that goes, then finds its own while the camera comes to rest
const soft = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
function change(t, was, next) {
  const k = (t - SWAP) / RING, on = k > 0 && k < 1, own = soft((t - SWAP - RING) / (LAST - SWAP - RING - 150)), size = was[2] / next[2], s = 1 + (1 - own) * ((size > 0.5 && size < 2 ? size : 1) - 1);
  gl.uniform4f(at('uRing'), was[0], was[1], k <= 0 ? -9 : k >= 1 ? 99 : 0.02 + soft(k) * (Math.hypot(innerWidth / innerHeight, 1) * 1.5 + 0.2), on ? Math.min(1, 5 * (1 - k)) : 0); gl.uniform3f(at('uNext'), ...[0, 1].map(i => was[i] + (next[i] - was[i]) * own - s * next[i]), s);
}
// a picture of the window: what stands in it, each at its own place, as drawImage takes it. Towards the strip it goes into the dark: a mirrored piece there showed its seam
function view(list, top, bottom, clear) {
  const c = make('canvas'), x = c.getContext('2d'), W = innerWidth, H = innerHeight, all = () => { for (const l of list) x.drawImage(...l); }; c.width = sheet.width; c.height = sheet.height; if (!clear) x.fillRect(0, 0, c.width, c.height); x.scale(sheet.width / W, sheet.height / H); all();
  if (!clear) for (const [edge, end] of [[top, 0], [bottom, H]]) if (Math.abs(end - edge) > 1) { const from = edge + (edge - end) * 0.6, g = x.createLinearGradient(0, from, 0, edge); for (let i = 0; i < 9; i++) g.addColorStop(i / 8, `rgba(0,0,0,${soft(i / 8)})`); x.fillStyle = g; x.fillRect(0, Math.min(from, end), W, Math.abs(end - from)); }
  return c;
}
const cut = (i, mask, how) => { const c = make('canvas'), x = c.getContext('2d'); c.width = i.naturalWidth; c.height = i.naturalHeight; x.drawImage(i, 0, 0); x.globalCompositeOperation = how; return [c, x, (dx = 0, dy = 0) => x.drawImage(mask, dx, dy, c.width, c.height)]; };
// the still of the other page in two, with what tests/stills.mjs made for it
async function halves(i) {
  const name = i.currentSrc.match(/still-([\w-]+)\.webp/)[1], load = async what => { const p = new Image(); p.src = `img/${what}-${name}.webp`; await drawn(p); return p; }, [mask, behind, dials] = await Promise.all([load('cut'), space ? null : load('behind'), fetch('img/cuts.json').then(r => r.json())]);
  const [piece,, keep] = cut(i, mask, 'destination-in'); keep(); const [room, x, take] = cut(i, behind ?? mask, behind ? 'source-over' : 'destination-out'); take();
  if (!behind) { // the hole, a little wider, takes the colours around it, from ever smaller copies of the picture
    for (let n = 0; n < 16; n++) take(4 * Math.cos(n * Math.PI / 8), 4 * Math.sin(n * Math.PI / 8)); const less = []; for (let c = room; c.width > 3 && c.height > 3;) { const h = make('canvas'); h.width = c.width >> 1; h.height = c.height >> 1; h.getContext('2d').drawImage(c, 0, 0, h.width, h.height); less.push(c = h); }
    x.globalCompositeOperation = 'destination-over'; for (const c of less) x.drawImage(c, 0, 0, room.width, room.height); }
  parted = { src: i.currentSrc, room, piece, dial: dials[name] };
}
const main = inside => inside.querySelector('.early picture:not(.name) img');
// a dial in parts of a picture, and that picture's place in the window: where the drawing has it
const place = ([u, v, r], x, y, w, h) => [(2 * (x + u * w) - innerWidth) / innerHeight, 1 - 2 * (y + v * h) / innerHeight, 2 * r * h / innerHeight];
// the still of the other page, as its own css has laid it out: the room, the piece, and where its dial is
function still(inside) {
  const list = [...inside.querySelectorAll('.early img')].filter(i => i.offsetWidth).map(i => { const r = i.getBoundingClientRect(), W = i.naturalWidth, H = i.naturalHeight, to = [r.left, r.top, r.width, r.height]; if (inside.defaultView.getComputedStyle(i).objectFit !== 'cover') return [i, 0, 0, W, H, ...to]; const k = Math.max(r.width / W, r.height / H), w = r.width / k, h = r.height / k; return [i, (W - w) / 2, (H - h) / 2, w, h, ...to]; });
  const { top, bottom } = inside.querySelector('.early').getBoundingClientRect(), l = list.find(l => l[0] === main(inside)); if (!l || parted?.src !== l[0].currentSrc) return { room: view(list, top, bottom), piece: make('canvas') }; // the window has another shape by now: the watch goes with its room
  const [i, sx, sy, sw, sh, ...to] = l, [u, v, r] = parted.dial, as = c => [c, ...l.slice(1)];
  return { room: view([as(parted.room)], top, bottom), piece: view(list.map(o => o === l ? as(parted.piece) : o), 0, 0, true), dial: place([(u * i.naturalWidth - sx) / sw, (v * i.naturalHeight - sy) / sh, r * i.naturalHeight / sh], ...to) };
}
// where the Earth is lost to sight: the darkest piece of the sky, not too near an edge
function dark({ room, piece }) {
  const n = 24, s = make('canvas'); s.width = s.height = n; const x = s.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; for (const c of [room, piece]) if (c.width && c.height) x.drawImage(c, 0, 0, n, n); const d = x.getImageData(0, 0, n, n).data; let best = [1e9];
  for (let i = 4; i < n - 4; i++) for (let j = 3; j < n * 0.7; j++) { let sum = 1.5 * Math.hypot(i - n / 2, j - n / 2); for (let a = -3; a < 4; a++) for (let b = -3; b < 4; b++) { const o = 4 * ((j + b) * n + i + a); sum += (d[o] + d[o + 1] + d[o + 2]) / (1 + a * a + b * b); } if (sum < best[0]) best = [sum, i, j]; }
  return [((best[1] + 0.5) / n * 2 - 1) * innerWidth / innerHeight, 1 - (best[2] + 0.5) / n * 2];
}

async function prepare() {
  over = make('div', 'position:fixed;inset:0;z-index:50;overflow:hidden;pointer-events:none;contain:strict'); over.inert = true; over.setAttribute('aria-hidden', 'true');
  const page = new DOMParser().parseFromString(await (await fetch(there)).text(), 'text/html'); page.querySelectorAll('script, link[rel*=preload], #loading, .skip, main > section, footer').forEach(e => e.remove());
  page.querySelectorAll('.early img').forEach(i => { i.loading = 'eager'; }); page.documentElement.className = 'arrived';
  frame = make('iframe', 'position:absolute;left:0;top:0;width:100%;height:100svh;border:0;opacity:0', over); frame.tabIndex = -1; build();
  const loaded = new Promise((ok, no) => { frame.onload = ok; setTimeout(no, 20000); }); frame.srcdoc = '<!doctype html>' + page.documentElement.outerHTML; document.body.append(over);
  const map = new Image(), town = new Image(); map.src = phone ? 'img/pull-small.webp' : 'img/pull.webp'; town.src = phone ? 'img/town-small.webp' : 'img/town.webp'; await Promise.all([loaded, drawn(map), drawn(town)]); const inside = frame.contentDocument; inside.documentElement.style.overflow = 'hidden'; await inside.fonts.ready;
  await Promise.all([...inside.querySelectorAll('.early img')].filter(i => i.offsetWidth).map(i => drawn(i))); await halves(main(inside));
  for (let i = 0; i < 9; i++) { const im = i < 5 ? town : map, n = im.naturalHeight, c = make('canvas'); c.width = c.height = n; c.getContext('2d').drawImage(im, -n * (i < 5 ? i : i - 5), 0); picture(2 + i, c); await new Promise(ok => setTimeout(ok, 30)); }
  size(); for (const i of [0, 1, 11, 12]) picture(i, make('canvas')); change(LAST / 2, [0, 0, 1], [0, 0, 1]); for (const l of [1, 6, 11, END - 1]) paint(l, l + 0.1); // once unseen, so that nothing is left to make on the way
  ready = true;
}

// the pace: a slow start and a soft end, and it takes its time over the streets of the town, over London and where the whole Earth stands in the window. t and the place, both from 0 to 1
const way = [0]; for (let i = 0; i < 200; i++) way.push(way[i] + 1 + 2.4 * Math.exp(-(((i / 200 * END - 11.1 - OFF) / 1.1) ** 2)) + 1.1 * Math.exp(-(((i / 200 * END - 4.6) / 1.6) ** 2)) + 1.3 * Math.exp(-(((i / 200 * END - 8.3) / 0.9) ** 2)));
const reach = k => { k *= way[200]; let i = 0; while (i < 199 && way[i + 1] < k) i++; return (i + (k - way[i]) / (way[i + 1] - way[i])) / 200 * END; }, part = L => { const x = L / END * 200, i = Math.min(199, Math.floor(x)); return (way[i] + (way[i + 1] - way[i]) * (x - i)) / way[200]; };

function go(e) {
  if (flying || calm.matches || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !coming || asked && !ready || ready && gl.isContextLost()) return; e.preventDefault();
  if (!ready) { const a = e.currentTarget; asked = true; Promise.race([coming, new Promise(ok => setTimeout(ok, 1200))]).then(() => ready ? a.click() : location.href = there); return; } // pressed before the other page is here: it gets a moment, then the link is a link
  size(); const r = document.querySelector('#watch').getBoundingClientRect(), here = live && r.top > -2 && r.bottom < innerHeight + 2; // further down the page there is no watch in the window: then the way begins outside
  const to = [r.left, r.top, r.width, r.height], two = here ? live.apart() : live?.now(), mine = here ? { room: view([[two.room, ...to]], r.top, r.bottom), piece: view([[two.piece, ...to]], 0, 0, true), dial: place(two.dial, ...to) } : { room: view([], 0, innerHeight), piece: make('canvas') }, other = still(frame.contentDocument);
  picture(0, (space ? other : mine).room); picture(1, (space ? mine : other).room); picture(11, mine.piece); picture(12, other.piece); gl.uniform2f(at('uDot'), ...dark(space ? mine : other)); const next = other.dial ?? mine.dial ?? [0, 0, 1], was = mine.dial ?? next;
  const [a, b] = space ? [here ? END : END - 4, 0].map(part) : [here ? 0 : 4, END].map(part), pace = t => { t = Math.min(1, Math.max(0, t / LAST)); return reach(a + (b - a) * t ** 3 * (t * (t * 6 - 15) + 10)); }, start = performance.now(), run = flying = Symbol();
  const step = now => {
    if (flying !== run) return; const t = Math.max(0, now - start - IN + 80), gone = t - LAST + 60; change(t, was, next); paint(pace(t), pace(t - SHUTTER)); sheet.style.opacity = gone > 0 ? Math.max(0, 1 - gone / OUT) : Math.min(1, (now - start) / IN); if (now - start > IN) frame.style.opacity = 1;
    if (gone < OUT) requestAnimationFrame(step); else { try { sessionStorage.setItem('flew', Date.now()); } catch { /* then it opens with the loading screen */ } location.href = there; }
  }; step(start);
}
for (const n of ['wheel', 'touchmove']) addEventListener(n, e => { if (flying && e.cancelable) e.preventDefault(); }, { passive: false });
addEventListener('pageshow', e => { if (e.persisted && flying) { flying = 0; sheet.style.opacity = frame.style.opacity = 0; live?.now(true); } }); // the back button may show this very page again, as it was left
links.forEach(a => a.addEventListener('click', go));
const prepared = () => coming ??= prepare().catch(e => { over?.remove(); console.warn('The way over is a plain link.', e); });
if (!calm.matches && !navigator.connection?.saveData && 'inert' in document.documentElement) { setTimeout(() => (window.requestIdleCallback ?? setTimeout)(prepared), 1500); links.forEach(a => a.addEventListener('pointerenter', prepared, { once: true })); }
