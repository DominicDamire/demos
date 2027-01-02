// The clouds between Earth and Space (switch.js moves the pages, this file draws what lies over and between them).
// They are a real volume: a small 3D noise made here, walked through ray by ray, drawn smaller than the window and laid over it. No file is loaded for them.
// x is how far up it is: 0 at the page of the Earth, 1 at the page of Space. One thick layer of cloud, then black space. The clouds never go out: they sink and grow small until they are the blue edge of the Earth at the foot of that page.
const phone = Math.min(innerWidth, innerHeight) < 600;
// The layer lies between 0 and 5. Light: the lamps of the town from below, the Moon from above.
// uEdge: where the upper edge of the Earth's page and the lower edge of Space's page stand, in windows from the foot of the window. uRim: where the edge of the Earth rests in the end
const DRAW = `#version 300 es
precision highp float; precision highp sampler3D; out vec4 o; uniform vec2 uSize, uEdge; uniform float uX, uRim; uniform sampler3D tNoise; const vec3 MOON=vec3(.42,.74,-.52);
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float slab(float y){ return smoothstep(-.3,.7,y)*smoothstep(5.3,3.1,y); }
float dens(vec3 p, float fine, float far){ vec2 n=textureLod(tNoise,p*.083,far).rg; float s=slab(p.y+(n.g-.5)*1.5); if(s<=0.) return 0.; float d=n.r*.62+n.g*.55-.47+.22*s+.5*(textureLod(tNoise,p.zxy*.017,0.).r-.5)-.20*(1.-s); if(d<-.12) return 0.; vec2 m=textureLod(tNoise,p*.31+.37,far+1.9).rg; d-=fine*(.32*(1.-m.g)+.10*m.r-.13); return clamp(d*5.5,0.,1.)*s; }
void main(){ vec2 u=gl_FragCoord.xy/uSize, p=(gl_FragCoord.xy*2.-uSize)/uSize.y; float out_=max(0.,uX-.36), high=-1.9+19.*min(uX,.44)+230.*out_*out_, rest=atan(.72*(1.-2.*uRim)), up=-.30*smoothstep(0.,.12,uX)*smoothstep(.40,.24,uX)-rest*smoothstep(.38,.72,uX);
  p.y+=.045*p.x*p.x*smoothstep(.45,.8,uX); // the Earth is round
  vec3 ro=vec3(.6,high,-5.*uX), rd=normalize(vec3(p*.72,-1.)); rd.yz=mat2(cos(up),-sin(up),sin(up),cos(up))*rd.yz;
  float below=smoothstep(.6,-.6,ro.y), inside=smoothstep(-.5,.8,ro.y)*smoothstep(7.,4.5,ro.y), j=h2(gl_FragCoord.xy), T=1., t=.12+j*.16, near=1., t0=0.; vec3 c=vec3(0.);
  if(ro.y>5.9){ t0=rd.y<-1e-4?(ro.y-5.9)/-rd.y:1e5; t=max(t,t0+j*(.13+.02*t0)); } // from above: straight down to the tops
  if(t0<4e3) for(int i=0;i<STEPS;i++){ vec3 q=ro+rd*t; float dt=.13+(t-t0)*.055+t0*.02; if((q.y>6.&&rd.y>0.)||(q.y<-1.2&&rd.y<0.)) break; float far=max(0.,log2(t*.03)), d=dens(q,1.,far)*smoothstep(.1,1.5,t); // a little room round the camera, or it sees nothing but grey
    if(d>.003){ float h=clamp(q.y/5.,0.,1.), l=exp(-1.3*dens(q+MOON*.5,0.,far)-1.1*dens(q+MOON*1.3,0.,far)), low=exp(-1.6*dens(q-vec3(0.,.6,0.),0.,far))*smoothstep(2.4,-.6,q.y), a=1.-exp(-d*dt*1.7*mix(1.,smoothstep(.0,.4,rd.y),below)), heap=textureLod(tNoise,q*.045+.2,0.).r; vec3 dim=mix(vec3(.20,.22,.29),vec3(.17,.24,.38),smoothstep(0.,.7,h)), lit=mix(vec3(.50,.51,.58),vec3(.92,.96,1.),smoothstep(.1,.9,h)); c+=T*a*(mix(dim,lit,l*(.5+.5*h))+low*vec3(.10,.075,.06))*mix(1.,.5+.55*smoothstep(.3,.7,heap),inside); T*=1.-a; if(T<.02) break; } t+=dt; }
  float above=smoothstep(4.5,8.,ro.y), haze=(1.-exp(-t*.006))*above; c=mix(c,vec3(.40,.50,.63)*(1.-T),haze*.8); float rim=mix(1.,smoothstep(0.,3.2/uSize.y,-rd.y-max(0.,ro.y-5.9)/4e3),above); c*=rim; T=mix(1.,T,rim); // no steps along the far edge
  float rag=mix(1.,smoothstep(.0,.42,rd.y+.55*(textureLod(tNoise,vec3(p*vec2(.16,.3),uX*.5),0.).r-.5)+.25*(textureLod(tNoise,vec3(p*.6,uX),0.).g-.5)),below); c*=rag; T=mix(1.,T,rag); // from below its edge is ragged, not the straight line of a horizon
  float on=smoothstep(.0,.08,uX)*smoothstep(1.,.95,uX); c*=on; T=mix(1.,T,on);
  // between the pages: night under the clouds, black space over them, with the thin blue line of the air and stars
  float k=smoothstep(-1.,-.1,(u.y-uEdge.x)/(.01+.6*min(1.,uX*5.)))*(1.-smoothstep(.2,1.,(u.y-uEdge.y)/(.08+.55*min(1.,(1.-uX)*3.)))); vec3 sky=mix(vec3(.032,.042,.07),vec3(.03,.045,.09),smoothstep(.1,.3,uX));
  vec2 g=p*17.+vec2(0.,uX*40.), w=fract(g)-.5, e=floor(g); float r=h2(e+7.), star=step(.86,r)*smoothstep(.11,.0,length(w-.6*(vec2(h2(e+31.),h2(e+57.))-.5)))*(.25+.75*h2(e+3.));
  vec3 space=vec3(.006,.007,.012)+star*vec3(.85,.9,1.)*smoothstep(.02,.16,rd.y)+vec3(.10,.24,.46)*exp(-max(rd.y,0.)*30.)+vec3(.01,.04,.12)*exp(-max(rd.y,0.)*9.); sky=mix(sky,space,above);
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
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(parts.map(s => gl.getShaderInfoLog(s)).join('') || gl.getProgramInfoLog(pr)); gl.useProgram(pr); const at = n => gl.getUniformLocation(pr, n), x = at('uX'), edge = at('uEdge'), size = at('uSize'), rim = at('uRim');
  gl.bindTexture(gl.TEXTURE_3D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, N, N, N, 0, gl.RG, gl.UNSIGNED_BYTE, data); gl.generateMipmap(gl.TEXTURE_3D); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  return {
    get lost() { return gl.isContextLost(); },
    fit(r) { gl.uniform1f(rim, r); const k = Math.min(1, Math.sqrt((phone ? 1.1e5 : 3.2e5) / (innerWidth * innerHeight))); canvas.width = innerWidth * k; canvas.height = innerHeight * k; gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(size, canvas.width, canvas.height); },
    paint(v, low, high) { gl.uniform1f(x, v); gl.uniform2f(edge, low, high); gl.drawArrays(gl.TRIANGLES, 0, 3); },
  };
}
