// The cover of the order book, drawn once into img/leather.webp. Not part of the page. Height field, marched ray by ray: hide with its grain, a turned edge, saddle stitches, two gilt lines pressed in.
const V = `#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`, F = `#version 300 es
precision highp float; out vec4 o; uniform vec2 R; uniform float N;
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } vec2 h2(vec2 p){ float n=h1(p); return vec2(n,h1(p+n+7.1)); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
// cells of the hide: x how far to the crease between two, y the cell's own number
vec2 cell(vec2 p){ vec2 n=floor(p),f=fract(p),mg,mr; float d=8.,id=0.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j),r=g+.15+.7*h2(n+g)-f; float q=dot(r,r); if(q<d){ d=q; mr=r; mg=g; id=h1(n+g+3.); } } d=8.; for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){ vec2 g=mg+vec2(i,j),r=g+.15+.7*h2(n+g)-f; if(dot(mr-r,mr-r)>1e-4) d=min(d,dot(.5*(mr+r),normalize(r-mr))); } return vec2(d,id); }
const float EDGE=-2.1, SEAM=-1.45, GILT=-.72, PITCH=.44;
// along the seam: x along one stitch, y across it
vec2 st(vec2 p){ float x=mod(p.x,PITCH)-PITCH*.5,y=p.y-SEAM; float a=.13; return mat2(cos(a),sin(a),-sin(a),cos(a))*vec2(x,y); }
float line(float y,float at,float w){ return 1.-smoothstep(w*.75,w,abs(y-at)); }
float gilt(vec2 p){ return max(line(p.y,GILT,.045),line(p.y,GILT+.17,.016)); }
float base(vec2 p){ float e=p.y-EDGE; float r=.42, z=e>r?0.:e<0.?-9.:-(r-sqrt(max(0.,r*r-(r-e)*(r-e)))); z+=.07*(fbm(p*.7)-.5); z-=.075*exp(-pow((p.y-SEAM)/.12,2.)); z-=.035*gilt(p); return z; }
float skin(vec2 p){ vec2 w=p+.10*vec2(vn(p*3.),vn(p*3.+9.)); w*=mat2(.96,.28,-.28,.96)*vec2(1.); vec2 a=cell(w*vec2(9.5,11.)),b=cell(w*21.+4.); float keep=1.-.75*gilt(p); float sz=.75+.5*vn(p*1.3); return keep*smoothstep(.0,.3,p.y-EDGE)*(.0088*sz*(1.-exp(-a.x*5.5))*(.8+.4*a.y)+.0016*smoothstep(0.,.3,b.x)+.0010*vn(p*60.)); }
float thread(vec2 p){ vec2 s=st(p); float l=PITCH*.40, k=clamp(1.-pow(abs(s.x)/l,4.),0.,1.), r=.040*sqrt(k); float q=r*r-s.y*s.y; if(q<=0.||abs(s.x)>l) return -9.; float tw=sin((s.x*1.15+s.y*.9)*78.); return -.055+sqrt(q)*1.15+.07*k-.02+.006*tw; }
float hf(vec2 p,out float m){ float a=base(p)+skin(p),t=thread(p); m=t>a?1.:0.; return max(a,t); } float hh(vec2 p){ float m; return hf(p,m); }
vec3 env(vec3 r,float g){ vec2 q=vec2(dot(r,normalize(vec3(.8,.55,0.))),r.z); float w=1.-smoothstep(.0,.55+g*.5,length(q-vec2(.52,.74))); return vec3(1.,.95,.86)*w*1.9+vec3(.10,.13,.19)*(.35+.65*max(r.z,0.)); }
void main(){
  vec2 j=vec2(h1(gl_FragCoord.xy+N*1.7),h1(gl_FragCoord.yx+N*3.1+5.)),uv=(gl_FragCoord.xy+j-.5*R)/R.y; float a=6.2832*fract(N*.618034+h1(gl_FragCoord.xy)),rr=sqrt(fract(N*.754877+h1(gl_FragCoord.yx+2.)))*.062;
  vec3 T=vec3(.15,-.72,0.),E=T+vec3(-2.6,-5.3,4.6),f=normalize(T-E),x=normalize(cross(f,vec3(.10,0,1))),y=cross(x,f); float D=length(T-E); vec3 fp=E+(f+(uv.x*x+uv.y*y)*.50)*D, O=E+(x*cos(a)+y*sin(a))*rr, d=normalize(fp-O);
  float t=(.35-O.z)/d.z,dt; vec3 p; float m=0.,z; bool hit=false; for(int i=0;i<520;i++){ p=O+d*t; z=hf(p.xy,m); dt=p.z-z; if(dt<.0007){ hit=true; break; } if(p.z<-1.3) break; t+=clamp(dt*.24,.0008,.08); }
  vec3 c=vec3(0.); vec3 L=normalize(vec3(-.80,.52,.52));
  if(hit&&p.z<-.40){ float q=vn(vec2(p.x*.6,p.z*95.))*.6+vn(vec2(p.x*2.+5.,p.z*210.))*.4; c=vec3(.20,.165,.115)*(.25+q)*smoothstep(-.42,-.8,p.z)*.22; }
  else if(!hit||p.y<EDGE+.004){ float q=(-1.1-O.z)/d.z; vec2 g=(O+d*q).xy; c=vec3(.012,.0135,.018)*(.7+.6*fbm(g*vec2(2.,30.)))*smoothstep(-6.,-2.4,g.y); }
  else { vec2 e=vec2(.0016,0.); vec3 n=normalize(vec3(hh(p.xy-e)-hh(p.xy+e),hh(p.xy-e.yx)-hh(p.xy+e.yx),2.*e.x));
    float s=1.; { float u=.012; for(int i=0;i<44;i++){ vec3 q=p+L*u; float k=q.z-hh(q.xy); s=min(s,.5+k*16./(.4+u)); u+=max(.012,k*.5); if(s<0.||q.z>.4) break; } s=mix(.22,1.,clamp(s,0.,1.)); }
    float ao=clamp(.45+(hh(p.xy)-(hh(p.xy+vec2(.05,0))+hh(p.xy-vec2(.05,0))+hh(p.xy+vec2(0,.05))+hh(p.xy-vec2(0,.05)))*.25)*30.,.3,1.);
    float g=gilt(p.xy)*(1.-m), worn=smoothstep(.12,.3,vn(p.xy*24.)*.6+vn(p.xy*90.)*.4); g*=worn; float mott=fbm(p.xy*2.3+3.); vec2 w=st(p.xy);
    vec3 alb=mix(vec3(.070,.023,.011),vec3(.145,.050,.021),mott); alb*=mix(.5,1.,ao); alb=mix(alb,alb*.42,exp(-pow((p.y-SEAM)/.16,2.))*.6); if(m>.5) alb=vec3(.56,.41,.22)*(.78+.22*sin((w.x*1.15+w.y*.9)*78.)); alb=mix(alb,vec3(.0),g);
    float ro=m>.5?.62:mix(.30+.16*vn(p.xy*5.),.2,g); vec3 F0=mix(vec3(.045),vec3(.98,.68,.30),g), v=-d,h=normalize(L+v); float nl=max(dot(n,L),0.),nv=max(dot(n,v),.02),nh=max(dot(n,h),0.),A=ro*ro,B=A*A,q=nh*nh*(B-1.)+1.; vec3 Fr=F0+(1.-F0)*pow(1.-max(dot(h,v),0.),5.);
    float G=.25/(mix(nl,1.,A*.5)*mix(nv,1.,A*.5)+.001); c=(alb*.95+Fr*min(B/(3.1416*q*q),14.)*G)*nl*s*vec3(1.,.93,.82)*3.1; vec3 r=reflect(d,n); vec3 Fe=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.); c+=alb*ao*vec3(.10,.125,.17)*(.6+.4*n.z)+env(r,ro)*Fe*ao*(m>.5?.25:1.)*mix(.55,1.,s); c*=mix(1.,.45,smoothstep(1.2,5.,length(p.xy-T.xy)));
  }
  c*=1.12; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);
}`;
export async function leather(W, H, n = 48) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('webgl2', { preserveDrawingBuffer: true }), P = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, V], [g.FRAGMENT_SHADER, F]]) { const x = g.createShader(k); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(x)); g.attachShader(P, x); }
  g.linkProgram(P); g.useProgram(P); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(P, 0, 'p'); g.vertexAttribPointer(g.getAttribLocation(P, 'p'), 2, g.FLOAT, false, 0, 0); g.viewport(0, 0, W, H); g.uniform2f(g.getUniformLocation(P, 'R'), W, H);
  const sum = new Float32Array(W * H * 3), px = new Uint8Array(W * H * 4); g.enable(g.SCISSOR_TEST);
  for (let k = 0; k < n; k++) { g.uniform1f(g.getUniformLocation(P, 'N'), k + 1); for (let y = 0; y < H; y += 200) { g.scissor(0, y, W, 200); g.drawArrays(g.TRIANGLES, 0, 3); g.finish(); } g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, px); for (let i = 0; i < W * H; i++) for (let j = 0; j < 3; j++) sum[i * 3 + j] += px[i * 4 + j]; }
  const d = document.createElement('canvas'); d.width = W; d.height = H; const q = d.getContext('2d'), im = q.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = ((H - 1 - y) * W + x) * 3, b = (y * W + x) * 4; for (let j = 0; j < 3; j++) im.data[b + j] = sum[a + j] / n + Math.random(); im.data[b + 3] = 255; } q.putImageData(im, 0, 0); return d;
}
