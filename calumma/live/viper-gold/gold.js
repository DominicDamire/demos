// The snake bracelet's gold, as the lizard's bracelet is drawn live (bracelet.js): real rectangular lamps in polished metal, no picture of a room.
// Put GOLD after SHARED (gl.js) and LAMPS (bracelet.js) in a fragment shader and call goldAt() where the living snake calls its skin; finish() stays the last step.
//   uniform vec3 Lc[N],Lx[N],Ly[N],Ln[N],Lw[N]; uniform vec2 Lh[N];   float schlick(float c,float f)   as in gl.js;   #define LAMPN N   if there are not five lamps
//   c=goldAt(P,V,normalize(cross(dFdx(P),dFdy(P))),m,texture(light,uv,-.4).rgb,H,G,shut);   V runs from the eye to P, m is the normal (turned), H the place where P lay when the gold was lit, G the turn from there to here, shut: 1 once the ring is closed and can see its own other side
export const TINT = [1, .53, .125];
export const GOLD = `
#ifndef LAMPN
#define LAMPN 5
#endif
const vec3 AU=vec3(${TINT.map(x => x.toFixed(3))});
// does a look from p along r meet the other side of the ring?  then it sees gold, not a lamp
float ringAt(vec3 p,vec3 r){const float c=-.7431448,s=.6691306;vec3 q=p-vec3(-2.4,.4,-.55);q=vec3(c*q.x+s*q.y,-s*q.x+c*q.y,q.z);r=vec3(c*r.x+s*r.y,-s*r.x+c*r.y,r.z);
 vec2 e=1./vec2(4.45,4.05),u=q.xy*e,v=r.xy*e;float A=max(dot(v,v),1e-5),B=dot(u,v),D=B*B-A*(dot(u,u)-1.);if(D<=0.)return 0.;float t=(-B+sqrt(D))/A;return smoothstep(1.2,2.6,t)*smoothstep(1.05,.55,abs(q.z+r.z*t));}
vec3 goldAt(vec3 P,vec3 V,vec3 geo,vec3 m,vec3 a,vec3 H,mat3 G,float shut){
 m=mix(m,geo*length(m),.34);float len=clamp(length(m),.25,1.),bumpy=(1.-len)/len,dome=pow(a.r,2.2),id=pow(a.g,2.2),ao=a.b,pit=smoothstep(.0,.55,dome);vec3 n=m/len,R=reflect(V,n);float nv=max(-dot(n,V),.02);
 float worn=smoothstep(.36,.66,vn(H*2.3)),rough=.245-.07*worn+.05*id+.20*(1.-pit),al=sqrt(rough*rough*rough*rough+bumpy*.30),soft=.10+al;
 float open=smoothstep(-soft,soft*1.6,dot(R,geo)+.10)*smoothstep(.12,.72,ao),far=shut*ringAt(H,R*G),f=schlick(nv,.94),k=(.70+.30*pit)*(.91+.10*id)*(.88+.14*worn);
 float g1=min(dot(lamps(P,R,2.*al,LAMPN),WT)*open*(1.-far),6.),g2=dot(lamps(P,normalize(n+R*.35),.9,LAMPN),WT)*ao*mix(.55,.42,open)*(1.-open*(1.-far)*.55);
 vec3 warm=mix(AU,AU*AU,.45);return (AU*g1+warm*(g2*1.55+.022+.020*shut))*f*k;}`;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => a.map(x => x / Math.hypot(...a));
/** The eye of rig.json: the stone's axes, and the fine rim with the seat that closes the socket.  rim: {v: place and normal, 6 numbers a point; i: triangles} */
export const eyeOf = (e, n = 96, m = 20) => {
  const z = unit(e.look), y = unit(e.up.map((u, k) => u - z[k] * dot(e.up, z))), x = cross(y, z), v = [], i = [];
  for (const [q, h] of [[a => .935 + .10 * Math.cos(a), a => .475 + .10 * Math.sin(a)], [a => 1.065 + .185 * Math.cos(a) + .055 * Math.sin(a), a => .300 - .165 * Math.cos(a) + .075 * Math.sin(a)]]) { const o = v.length / 6;
    for (let s = 0; s < n; s++) for (let t = 0; t < m; t++) { const u = s / n * 2 * Math.PI, a = t / m * 2 * Math.PI, d = 1e-3, r = q(a), w = h(a), dr = q(a + d) - r, dh = h(a + d) - w, l = Math.hypot(dr, dh), sg = (q(a) - q(a + Math.PI)) * dh - (h(a) - h(a + Math.PI)) * dr > 0 ? 1 : -1, nr = sg * dh / l, nh = -sg * dr / l, c = Math.cos(u), b = Math.sin(u);
      v.push(...[0, 1, 2].map(k => e.c[k] + e.r * (r * (c * x[k] + b * y[k]) + w * z[k])), ...[0, 1, 2].map(k => nr * (c * x[k] + b * y[k]) + nh * z[k])); const A = o + s * m + t, B = o + s * m + (t + 1) % m, C = o + (s + 1) % n * m + t, D = o + (s + 1) % n * m + (t + 1) % m; i.push(A, B, D, A, D, C); } }
  return { x, y, z, rim: { v: new Float32Array(v), i: new Uint32Array(i) } };
};
