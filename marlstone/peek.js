// The first thing you can turn: the room all round in one picture (assets/peek/<flat>.webp from the start, <flat>-in.webp from where you land when you fly in, made by assets/tools/firsts.py),
// drawn on a canvas of its own until walk.js has the real room. That takes over at the same angle, with the finger still down. Also the arrival: the last frame of the flight, left by home.js, stands until there is a room to dissolve into.
// A plain script, run while the page is still being read, so that the first drag is answered before three.js has come.
(() => {
  const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), load = $('load'), view = $('view'), can = $('peek'), body = document.body, id = /^(studio|one-bed|two-bed|three-bed|lobby|garden)$/.exec(q.get('flat'))?.[0];
  const span = { studio: [3, 13], 'one-bed': [16, 26], 'two-bed': [29, 38], 'three-bed': [39, 42] }[id], floor = span && Math.max(span[0], Math.min(span[1], parseInt(q.get('floor'), 10) || 24)); // the floor walk.js opens
  const set = /^(studio|one-bed)$/.test(id) && floor % 2 ? id + '-b' : id === 'garden' && q.get('floor') > 20 ? id + '-27' : id; // pageOf in layouts.mjs
  const taken = { studio: 8, 'studio-b': 9, 'one-bed': 18, 'one-bed-b': 19, 'two-bed': 29, 'three-bed': 39 }[set]; // the floor the pictures were taken on: MID in assets/tools/stills.py and firsts.py
  body.classList.toggle('elsewhere', !!taken && taken !== floor); // other linen and wall art on this floor: walk.css blurs the pictures
  const P = window.peek = { turn: 0, pitch: -0.06, down: null, tap: null, shown: false, live: false, arrive: q.has('arrive') && !matchMedia('(prefers-reduced-motion: reduce)').matches };
  // ---- the picture: the front at double size, the other five round it, in a square of three by three. The same order as SIDES in assets/tools/firsts.js ----
  let gl, at; const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const draw = P.draw = () => { if (!P.shown) return; const w = innerWidth, h = innerHeight, k = Math.min(devicePixelRatio, 2.5), W = Math.round(w * k), H = Math.round(h * k), t = Math.tan((w < h ? 37 : 30) * Math.PI / 180); if (can.width !== W || can.height !== H) { can.width = W; can.height = H; } gl.viewport(0, 0, W, H); gl.uniform4f(at, P.turn, P.pitch, t * w / h, t); gl.drawArrays(gl.TRIANGLES, 0, 3); }; // the lens of walk.js: 74 degrees upright, 60 wide
  const picture = async () => {
    const got = fetch(`assets/peek/${set}${P.arrive ? '-in' : ''}.webp`, { priority: 'high' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then((b) => createImageBitmap(b));
    gl = can.getContext('webgl', { alpha: false, antialias: false, depth: false }); if (!gl) return; const p = gl.createProgram();
    gl.attachShader(p, make(gl.VERTEX_SHADER, 'attribute vec2 a; varying vec2 v; void main() { v = a; gl_Position = vec4(a, 0.0, 1.0); }'));
    gl.attachShader(p, make(gl.FRAGMENT_SHADER, `precision highp float; varying vec2 v; uniform sampler2D t; uniform vec4 c;
      void main() { vec3 d = vec3(v * c.zw, -1.0); float s = sin(c.y), k = cos(c.y); d = vec3(d.x, d.y * k - d.z * s, d.y * s + d.z * k); s = sin(c.x); k = cos(c.x); d = vec3(d.x * k + d.z * s, d.y, d.z * k - d.x * s);
        vec3 a = abs(d), f; vec2 u;
        if (a.z >= a.x && a.z >= a.y) { u = vec2(d.z < 0.0 ? d.x : -d.x, d.y) / a.z; f = d.z < 0.0 ? vec3(0.0, 0.0, 2.0) : vec3(2.0, 1.0, 1.0); }
        else if (a.x >= a.y) { u = vec2(d.x > 0.0 ? d.z : -d.z, d.y) / a.x; f = d.x > 0.0 ? vec3(2.0, 0.0, 1.0) : vec3(0.0, 2.0, 1.0); }
        else { u = vec2(d.x, d.y > 0.0 ? d.z : -d.z) / a.y; f = d.y > 0.0 ? vec3(1.0, 2.0, 1.0) : vec3(2.0, 2.0, 1.0); }
        u = clamp(u / 1.008 * vec2(0.5, -0.5) + 0.5, 0.001, 0.999); gl_FragColor = vec4(texture2D(t, (f.xy + u * f.z) / 3.0).rgb, 1.0); }`));
    gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); at = gl.getUniformLocation(p, 'c');
    const img = await got; if (P.live) return; gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); img.close(); if (gl.getError()) return;
    P.shown = true; draw(); can.style.visibility = 'visible'; body.classList.remove('flying'); load.classList.add('peek'); load.classList.remove('shot'); performance.mark('look');
  };
  // ---- the finger, until walk.js takes it over. Before the picture is there the still one slides under it ----
  const hands = {
    pointerdown: (e) => { if (e.button || P.down) return; try { view.setPointerCapture(e.pointerId); } catch { /* already lifted */ } P.down = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 }; },
    pointermove: (e) => { const d = P.down; if (!d || d.id !== e.pointerId) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.far += Math.abs(dx) + Math.abs(dy); d.x = e.clientX; d.y = e.clientY; if (d.far <= 6) return; view.classList.add('drag'); P.tap = null; const k = (innerWidth < innerHeight ? 74 : 60) * Math.PI / 180 / innerHeight * 1.15; P.turn += dx * k; P.pitch = Math.max(-1.2, Math.min(1.1, P.pitch + dy * k)); draw();
      const i = $('still'); if (i && !P.shown && !P.arrive) { const room = Math.max(0, (i.offsetWidth - innerWidth) / 2); i.style.translate = `${Math.max(-room, Math.min(room, P.turn / k))}px`; } },
    pointerup: (e) => { const d = P.down; if (!d || d.id !== e.pointerId) return; P.down = null; view.classList.remove('drag'); if (d.far <= 6 && e.type === 'pointerup') P.tap = { x: e.clientX, y: e.clientY }; }, // a tap on the floor is walked as soon as you can
  }; hands.pointercancel = hands.pointerup;
  for (const k in hands) view.addEventListener(k, hands[k]); addEventListener('resize', draw);
  P.take = () => { P.live = true; for (const k in hands) view.removeEventListener(k, hands[k]); body.classList.add('live'); load.classList.add('off'); if (!P.shown) return can.remove(); can.classList.add('off'); setTimeout(() => { P.shown = false; can.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext(); }, 450); };
  // ---- the page opens ----
  const open = () => {
    if (q.has('above') && parent !== self) return; // over the tower, which has the page until the flat is there
    let shot = null; try { shot = sessionStorage.getItem('arrive'); sessionStorage.removeItem('arrive'); } catch { /* storage off */ } P.arrive &&= /^data:image\/jpeg;base64,[\w+/=]+$/.test(shot || '');
    if (id) { const i = new Image(); i.id = 'still'; i.alt = ''; i.fetchPriority = 'high'; if (P.arrive) i.className = 'shot'; i.src = P.arrive ? shot : `assets/still/${set}${innerWidth < innerHeight ? '-tall' : ''}.webp`; load.prepend(i); }
    load.classList.toggle('shot', P.arrive); body.classList.toggle('flying', P.arrive); if (q.has('arrive')) { q.delete('arrive'); history.replaceState({ tower: 1 }, '', '?' + q); }
    if (id && !P.live) picture().catch((e) => console.warn('No picture to turn:', e)); // the page then waits behind the still one
  };
  if (document.prerendering) { load.classList.add('shot'); body.classList.add('flying'); document.addEventListener('prerenderingchange', open, { once: true }); } else open(); // made ready while the camera still flies: the last frame is not there yet
})();
