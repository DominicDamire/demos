// The clouds between Earth and Space (switch.js moves the pages, this file draws what lies over and between them).
// They are a real volume: a small 3D noise made here, walked through ray by ray, drawn smaller than the window and laid over it. No file is loaded for them.
// x is how far up it is: 0 at the page of the Earth, 1 at the page of Space. Between the two pages lies the sky; the edges of both pages run out into it, so no edge is ever seen.
const phone = Math.min(innerWidth, innerHeight) < 600;
// The clouds lie in three layers between 0 and 9, the camera rises through them and looks up on the way. Light: the lamps of the town from below, the Moon from above.
// uEdge: where the upper edge of the Earth's page and the lower edge of Space's page stand, in windows from the foot of the window
const DRAW = `#version 300 es
precision highp float; precision highp sampler3D; out vec4 o; uniform vec2 uSize, uEdge; uniform float uX; uniform sampler3D tNoise; const vec3 MOON=vec3(.42,.74,-.52);
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
// three layers with clear air between them, so there is something to fly past: out of one, towards the next
float slab(float y){ float a=smoothstep(-.3,.5,y)*smoothstep(2.5,.9,y), b=smoothstep(3.3,4.1,y)*smoothstep(6.,4.4,y), c=smoothstep(6.5,7.3,y)*smoothstep(9.4,7.3,y); return max(a,max(b,c)); }
float dens(vec3 p, float fine){ vec2 n=texture(tNoise,p*.083).rg; float s=slab(p.y+(n.g-.5)*.8); if(s<=0.) return 0.; float d=n.r*.62+n.g*.55-.48+.20*s-.20*(1.-s); if(d<-.12) return 0.; vec2 m=texture(tNoise,p*.31+.37).rg; d-=fine*(.32*(1.-m.g)+.10*m.r-.13); return clamp(d*5.5,0.,1.)*s; }
void main(){ vec2 u=gl_FragCoord.xy/uSize, p=(gl_FragCoord.xy*2.-uSize)/uSize.y; float s=smoothstep(.0,.96,uX), up=.42*pow(sin(3.14159*clamp(uX,0.,1.)),.8); vec3 ro=vec3(.6,mix(-1.9,12.,s),-5.*s), rd=normalize(vec3(p*.72,-1.)); rd.yz=mat2(cos(up),-sin(up),sin(up),cos(up))*rd.yz;
  float j=h2(gl_FragCoord.xy), T=1., t=.12+j*.16; vec3 c=vec3(0.);
  for(int i=0;i<STEPS;i++){ vec3 q=ro+rd*t; float dt=.13+t*.055; if((q.y>10.3&&rd.y>0.)||(q.y<-1.9&&rd.y<0.)) break; float d=dens(q,1.)*smoothstep(.1,1.5,t); // a little room round the camera, or it sees nothing but grey
    if(d>.003){ float h=clamp(q.y/9.,0.,1.), l=exp(-1.3*dens(q+MOON*.5,0.)-1.1*dens(q+MOON*1.3,0.)), low=exp(-1.6*dens(q-vec3(0.,.6,0.),0.))*smoothstep(3.2,-.6,q.y), a=1.-exp(-d*dt*2.9); vec3 dim=mix(vec3(.20,.22,.29),vec3(.15,.21,.36),smoothstep(0.,.4,h)), lit=mix(vec3(.62,.62,.70),vec3(.90,.95,1.),smoothstep(.0,.45,h)); c+=T*a*(mix(dim,lit,l*(.6+.4*h))+low*vec3(.10,.075,.06))*exp(-t*.04); T*=1.-a; if(T<.02) break; } t+=dt; }
  float on=smoothstep(.0,.10,uX)*smoothstep(1.,.88,uX); c*=on; T=mix(1.,T,on);
  // the sky between the pages: the glow of the town under the clouds, night in the gaps, the blue edge of the air under the page of Space
  float k=smoothstep(-1.,-.1,(u.y-uEdge.x)/(.01+.6*min(1.,uX*5.)))*(1.-smoothstep(.2,1.,(u.y-uEdge.y)/(.02+.63*min(1.,(1.-uX)*4.)))); vec3 sky=mix(vec3(.032,.042,.07),vec3(.02,.035,.08),smoothstep(.1,.35,uX)); sky=mix(sky,vec3(.05,.13,.34),exp(-3.*abs(u.y-uEdge.y))*smoothstep(.3,.7,uX)); sky=mix(sky,vec3(.47,.54,.63),exp(-5.*abs(u.y-uEdge.y))*smoothstep(.7,.9,uX)); // the same pale blue the foot of that page ends in
  o=vec4(c+T*k*sky+(j-.5)/255.*(1.-T),1.-T*(1.-k)); }`;

// the noise, 48 dots each way and without a seam: r soft heaps, g round ones
async function noise() {
  const N = 48, out = new Uint8Array(N ** 3 * 2), f = t => t * t * (3 - 2 * t), rnd = (x, y, z, k) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 53.3) * 43758.5453; return s - Math.floor(s); };
  const grid = (P, k) => Float32Array.from({ length: P ** 3 }, (_, i) => rnd(i % P, Math.floor(i / P) % P, Math.floor(i / P / P), k)), spot = (P, x, y, z) => (x + P) % P + P * ((y + P) % P) + P * P * ((z + P) % P), mix = (a, b, t) => a + (b - a) * t;
  const soft = P => { const g = grid(P, P); return (x, y, z) => { x *= P / N; y *= P / N; z *= P / N; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = f(x - i), v = f(y - j), row = (b, c) => mix(g[spot(P, i, b, c)], g[spot(P, i + 1, b, c)], u); return mix(mix(row(j, k), row(j + 1, k), v), mix(row(j, k + 1), row(j + 1, k + 1), v), f(z - k)); }; };
  const round = P => { const g = [9, 10, 11].map(k => grid(P, P + k)); return (x, y, z) => { x *= P / N; y *= P / N; z *= P / N; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let m = 1; for (let a = i - 1; a < i + 2; a++) for (let b = j - 1; b < j + 2; b++) for (let c = k - 1; c < k + 2; c++) { const o = spot(P, a, b, c), d = (a + g[0][o] - x) ** 2 + (b + g[1][o] - y) ** 2 + (c + g[2][o] - z) ** 2; if (d < m) m = d; } return 1 - Math.sqrt(m); }; };
  const s = [4, 8, 16].map(soft), r = [4, 8, 14].map(round); let i = 0;
  for (let z = 0; z < N; z++) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { out[i++] = 255 * (0.55 * s[0](x, y, z) + 0.3 * s[1](x, y, z) + 0.15 * s[2](x, y, z)); out[i++] = 255 * Math.min(1, 0.62 * r[0](x, y, z) + 0.34 * r[1](x, y, z) + 0.2 * r[2](x, y, z)); }
    await new Promise(ok => setTimeout(ok)); // a layer at a time, so the page stays smooth
  }
  return [N, out];
}
export async function clouds(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no WebGL 2'); const [N, data] = await noise(), pr = gl.createProgram();
  const parts = [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ gl_Position=vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0.,1.); }'], [gl.FRAGMENT_SHADER, DRAW.replace('STEPS', phone ? 36 : 54)]].map(([type, t]) => { const s = gl.createShader(type); gl.shaderSource(s, t); gl.compileShader(s); gl.attachShader(pr, s); return s; }); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(parts.map(s => gl.getShaderInfoLog(s)).join('') || gl.getProgramInfoLog(pr)); gl.useProgram(pr); const at = n => gl.getUniformLocation(pr, n), x = at('uX'), edge = at('uEdge'), size = at('uSize');
  gl.bindTexture(gl.TEXTURE_3D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, N, N, N, 0, gl.RG, gl.UNSIGNED_BYTE, data); for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, f, gl.LINEAR);
  return {
    get lost() { return gl.isContextLost(); },
    fit() { const k = Math.min(1, Math.sqrt((phone ? 1.1e5 : 3.2e5) / (innerWidth * innerHeight))); canvas.width = innerWidth * k; canvas.height = innerHeight * k; gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(size, canvas.width, canvas.height); },
    paint(v, low, high) { gl.uniform1f(x, v); gl.uniform2f(edge, low, high); gl.drawArrays(gl.TRIANGLES, 0, 3); },
  };
}
