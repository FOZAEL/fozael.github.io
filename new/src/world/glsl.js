// Shared GLSL: noise, the ember air, and heat.

export const NOISE = /* glsl */ `
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
float vn3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
`

// Concrete cast in big smooth panels, for walls seen from outside. q in metres.
export const PANELS = /* glsl */ `
vec3 panels(vec2 q, float id){
  vec2 g=q/vec2(2.4,1.5), f=fract(g), e=(.5-abs(f-.5))*vec2(2.4,1.5); float near=1.-smoothstep(.02,.14,fwidth(q.x)+fwidth(q.y));
  float cloud=vn(q*vec2(.42,.36)+id*1.7)*.62+vn(q*vec2(.95,.80)+id*4.1)*.30, mott=.47, tone=h21(floor(g)+id); if(near>.01) mott=mix(mott,fbm(q*vec2(2.1,1.7)+id*2.3),near);
  float run=vn(vec2(q.x*5.,q.y*.22+id))*vn(vec2(q.x*1.3+3.,id+q.y*.1));
  vec3 a=mix(vec3(.090,.087,.088),vec3(.330,.318,.308),clamp(cloud*.9+mott*.36+(tone-.5)*.17+(near>.01?vn(q*vec2(23.,19.))*.1*near:0.)-.30,0.,1.));
  a*=1.-.42*run;
  a*=1.-near*.50*(1.-smoothstep(.006,.020,min(e.x,e.y)));
  vec2 h=(abs(f-.5)-vec2(.36,.30))*vec2(2.4,1.5); return a*(1.-near*.55*(1.-smoothstep(.016,.028,length(h))));
}
`

export const AIR = /* glsl */ `
uniform float uTime, uClipY;
uniform float uPower;            // 0 asleep, 1 running
uniform float uFront, uFrontOn;  // height the ignition has climbed to
uniform float uHot, uHeat;       // height of the working chamber, and how hard it burns
uniform float uReveal;           // radius the first light has reached
uniform vec2 uPulse;             // radius and strength of the ping running outward
uniform vec4 uCore;              // xyz of the sculpture, w its light
uniform vec3 uTint;
const vec3 HAZE=vec3(.042,.0044,.0016);

vec3 haze(vec3 d){ float low=exp(-max(d.y,0.)*4.6); return HAZE*(.085+1.05*low)*(.30+.70*uPower); }
vec3 fogged(vec3 c, vec3 p, vec3 eye){
  vec3 v=p-eye; float d=length(v); float low=exp(-max(p.y,0.)*.11);
  float f=1.-exp(-max(d-18.,0.)*(.0020+.0088*low));
  return mix(c,haze(v/d),f);
}
// Black-body-ish ramp, bent toward yellow at the top.
vec3 ember(float h){
  vec3 c=mix(vec3(.0),vec3(.62,.030,.008),smoothstep(0.,.25,h));
  c=mix(c,vec3(1.9,.34,.040),smoothstep(.2,.55,h));
  c=mix(c,vec3(3.6,1.45,.20),smoothstep(.5,.85,h));
  return mix(c,vec3(6.2,4.2,1.5),smoothstep(.82,1.15,h));
}
// The ring of light that runs outward when you enter or change role.
float ping(vec2 xz){ float r=length(xz)-uPulse.x; return exp(-r*r*.05)*uPulse.y+exp(-abs(r+4.)*.28)*step(r,0.)*uPulse.y*.35; }
`
