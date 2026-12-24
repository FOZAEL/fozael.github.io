// The plain and what surrounds it: wireframe ranges, Herat's minarets and citadel, a mirror floor, sky, dust and the core beam.
import * as THREE from 'three'
import { AIR, NOISE } from './glsl.js'
import { cyl, MINARETS, rng, TAU, tierAz, TOP } from './layout.js'

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
const noise = (x, y) => { const i = Math.floor(x); const j = Math.floor(y); let f = x - i; let g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = hash(i, j); const b = hash(i + 1, j); const c = hash(i, j + 1); const d = hash(i + 1, j + 1); return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g }
const ridged = (x, y) => { let s = 0; let a = 0.55; let w = 1; for (let o = 0; o < 5; o++) { let n = 1 - Math.abs(2 * noise(x, y) - 1); n *= n; s += n * a * w; w = Math.min(1, n * 1.6); [x, y] = [1.62 * x + 1.18 * y + 7.1, 1.62 * y - 1.18 * x + 3.7]; a *= 0.5 } return s }

// Two ranges with the valley of the Hari Rud between them
const NORTH = tierAz(3) + Math.PI + 0.1
/** Ground height. full = 1 gives the unbroken skyline of the opening view, 0 the ranges with their passes. */
function height(x, z, full = 0) {
  const r = Math.hypot(x, z); const th = Math.atan2(x, z)
  let range = 0.40 + 0.60 * Math.pow(0.5 + 0.5 * Math.cos(2 * (th - NORTH)), 1.1); if (full) range = 0.62 + 0.38 * range
  const n = ridged(x * 0.0125 + 4.2, z * 0.0125 - 1.3)
  // Passes where a chamber's title sits on screen, so no peak runs through the words
  let q = ((th - tierAz(0) - Math.PI + 0.56) / (TAU / 4)) % 1; q = Math.abs(q - Math.round(q)) * (TAU / 4)
  const pass = full ? 1 : 0.36 + 0.64 * smooth(0.20, 0.52, q)
  const far = smooth(62, 116, r) * (1 - 0.30 * smooth(165, 250, r)) * pass
  return far * range * (4 + 56 * Math.pow(n, 1.6)) + smooth(56, 78, r) * 2.4 * noise(x * 0.08, z * 0.08) - 0.5 * (1 - smooth(55, 63, r))
}

const WIRE_VERT = /* glsl */ `
attribute vec2 aGrid; attribute float aKind; varying vec3 vP; varying vec2 vG; varying float vK; varying float vTop;
attribute float aTop, aRise; uniform float uRise;
void main(){ vP=position+vec3(0.,aRise*uRise,0.); vG=aGrid; vK=aKind; vTop=min(aTop+aRise*uRise/40.,1.); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }
`
const WIRE_FRAG = /* glsl */ `
precision highp float; varying vec3 vP; varying vec2 vG; varying float vK, vTop; uniform float uLand, uPxr; ${NOISE}${AIR}
void main(){
  if(vP.y<max(uClipY,-.02)) discard;
  vec3 N=normalize(cross(dFdx(vP),dFdy(vP))); vec3 V=normalize(cameraPosition-vP); if(dot(N,V)<0.) N=-N;
  vec3 q=vK>.5?vec3(vG.x+vG.y,vG.x-vG.y,vG.y*.25):vec3(vG,vG.x+vG.y);
  vec3 w=max(fwidth(q),1e-5); vec3 d=abs(fract(q-.5)-.5)/w;
  vec3 l=(1.-smoothstep(.15*uPxr,1.10*uPxr,d))*min(vec3(1.),.42/w/uPxr); float line=max(l.x,max(l.y,l.z));
  float r=length(vP.xz); float seen=mix(.46,1.,smoothstep(uReveal+9.,uReveal-9.,r))*(.35+.65*uPower);
  // Lit from the tower, brightest along the crests
  vec3 L=normalize(vec3(-vP.x,26.-vP.y,-vP.z)); float nl=max(dot(N,L),0.);
  float up=vTop; float mist=smoothstep(-1.,13.,vP.y+vK*14.);
  float breathe=.86+.14*sin(vP.y*.5-uTime*.7+r*.05);
  vec3 wire=mix(vec3(.70,.075,.012),vec3(2.1,.74,.15),smoothstep(.05,.95,up*.85+nl*.35))*(.10+.45*nl+1.9*up*up)*mist*breathe;
  if(vK>.5) wire=mix(vec3(.80,.13,.022),vec3(1.9,.74,.15),up)*(.35+.55*up);
  vec3 fill=vec3(.050,.0060,.0030)*(.25+1.1*nl)+vec3(.62,.115,.018)*up*up*(.35+nl);
  float p=ping(vP.xz);
  vec3 c=(fill+wire*line)*seen*uLand+vec3(2.6,.95,.18)*p*(line*.9+.05);
  gl_FragColor=vec4(fogged(c,vP,cameraPosition),1.);
}
`

class Sheet {
  constructor() { this.p = []; this.g = []; this.k = []; this.t = []; this.r = []; this.index = [] }
  /** f(i, j) -> [x, y, z, top, rise] */
  grid(nu, nv, f, kind = 0) {
    const b = this.p.length / 3; const W = nu + 1
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const v = f(i, j); this.p.push(v[0], v[1], v[2]); this.g.push(i, j); this.k.push(kind); this.t.push(v[3] ?? 0); this.r.push(v[4] ?? 0) }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * W + i; this.index.push(a, a + 1, a + W, a + 1, a + W + 1, a + W) }
  }
  geometry() {
    const g = new THREE.BufferGeometry(); const f = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s))
    f('position', this.p, 3); f('aGrid', this.g, 2); f('aKind', this.k, 1); f('aTop', this.t, 1); f('aRise', this.r, 1); g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.index), 1)); return g
  }
}

function ranges(quality) {
  const s = new Sheet(); const NT = Math.round(440 * (0.6 + 0.4 * quality)); const NR = Math.round(NT * 0.245)
  const R0 = 55; const R1 = 255
  s.grid(NT, NR, (i, j) => {
    const th = (i / NT) * TAU; const jx = j === 0 || j === NR ? 0 : (hash(i % NT, j) - 0.5) * 0.35
    const r = R0 * Math.pow(R1 / R0, (j + jx) / NR); const x = Math.sin(th) * r; const z = Math.cos(th) * r; const y = height(x, z)
    return [x, y, z, Math.min(1, Math.max(0, y / 40)), height(x, z, 1) - y]
  })
  return s.geometry()
}

function herat() {
  const s = new Sheet()
  // The Musalla minarets: tall, tapering, and each leaning its own way
  for (const [az, r, h, lx, lz] of MINARETS) {
    const c = cyl(az, r, 0); const N = 18; const M = 96
    s.grid(N, M, (i, j) => {
      const v = j / M; const y = v * h; const a = (i / N) * TAU
      const base = v < 0.10 ? 1.02 : 0.84 - 0.30 * v + (Math.abs(v - 0.66) < 0.009 ? 0.17 : 0)
      return [c[0] + Math.sin(a) * base + lx * y, y, c[2] + Math.cos(a) * base + lz * y, v]
    }, 1)
  }
  // The citadel on its mound, across the plain behind the first chamber
  const cc = cyl(tierAz(0) + Math.PI - 0.34, 32, 0)
  const mound = (x, z) => 3.2 * (1 - smooth(4.4, 8.6, Math.hypot(x, z * 1.25)))
  s.grid(26, 10, (i, j) => { const a = (i / 26) * TAU; const r = 4 + (j / 10) * 5; const x = Math.sin(a) * r; const z = (Math.cos(a) * r) / 1.25; return [cc[0] + x, mound(x, z) - 0.05, cc[2] + z, 0.25] })
  const plan = Array.from({ length: 9 }, (_, k) => { const a = (k / 9) * TAU; return [Math.sin(a) * 4.5, (Math.cos(a) * 4.5) / 1.25, 0.85 + 0.25 * hash(k, 3), 2.6 + 1.6 * hash(k, 9)] })
  plan.forEach(([x, z, r, h], k) => {
    s.grid(10, 7, (i, j) => { const a = (i / 10) * TAU; const q = r * (1.08 - 0.14 * (j / 7)); return [cc[0] + x + Math.sin(a) * q, 2.2 + (j / 7) * (h + 0.8), cc[2] + z + Math.cos(a) * q, 0.35 + 0.5 * (j / 7)] })
    const n = plan[(k + 1) % 9]; s.grid(6, 5, (i, j) => [cc[0] + x + (n[0] - x) * (i / 6), 2.2 + (j / 5) * 2.5, cc[2] + z + (n[1] - z) * (i / 6), 0.3 + 0.4 * (j / 5)])
  })
  return s.geometry()
}

const FLAT_VERT = /* glsl */ `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`
const FLOOR_FRAG = /* glsl */ `
precision highp float; varying vec3 vP; uniform sampler2D uMirror; uniform vec2 uRes; uniform float uPxr; ${NOISE}${AIR}
void main(){
  vec2 p=vP.xz; vec3 V=normalize(cameraPosition-vP); float d=distance(cameraPosition,vP); float r=length(p);
  const float C=2.4; vec2 g=p/C; vec2 w=max(fwidth(g),vec2(1e-5)); vec2 e=abs(fract(g-.5)-.5);
  vec2 l=(1.-smoothstep(vec2(.2),vec2(1.2),e/w/uPxr))*min(vec2(1.),.30/w); float grid=max(l.x,l.y);
  // Reflection, softer the further it falls from the surface
  float wob=(vn(p*.7+uTime*.03)-.5)*.010+(vn(p*3.1)-.5)*.004;
  vec2 uv=gl_FragCoord.xy/uRes+vec2(wob*.6,wob);
  vec3 m=textureLod(uMirror,uv,1.6).rgb*.55+textureLod(uMirror,uv,3.6).rgb*.45;
  float F=mix(.30,.95,pow(1.-max(V.y,0.),3.));
  vec3 c=vec3(.0045,.0008,.0006)+m*F*vec3(.92,.66,.60);
  float near=exp(-r*.030), wake=mix(.12,1.,smoothstep(uReveal+6.,uReveal-6.,r))*(.3+.7*uPower);
  c+=vec3(.42,.050,.012)*grid*(.10+.75*near)*wake;
  // Sparks where the lines cross
  vec2 id=floor(g+.5); float h=h21(id); float sz=max(.045,.9*max(w.x,w.y)*C*uPxr);
  float s=1.-smoothstep(sz*.45,sz,length(g-id)*C); float tw=pow(.5+.5*sin(uTime*(.5+h*1.7)+h*40.),5.);
  c+=mix(vec3(1.4,.30,.05),vec3(2.6,1.7,.8),step(.86,h))*s*(.14+1.3*tw)*wake*min(1.,.045/sz*3.);
  // Traffic on the grid, always toward the tower
  for(int k=0;k<2;k++){
    vec2 q=k==0?p:p.yx; vec2 ww=k==0?w:w.yx; float lane=floor(q.y/C+.5); float off=abs(q.y/C-lane)/max(ww.y,.010/C*2.);
    float hh=h21(vec2(lane,float(k)*17.+3.)); if(hh<.55) continue;
    float a=abs(q.x); float u=fract(a/46.+uTime*(.055+.05*fract(hh*7.))+hh*9.+step(0.,q.x)*.37);
    float head=pow(1.-u,38.); c+=vec3(4.6,2.0,.34)*head*(1.-smoothstep(.4,1.6,off/uPxr))*step(12.,a)*wake*min(1.,.5/ww.y);
  }
  // Warmth pooled at the foot, and the ping
  float st=max(abs(p.x),abs(p.y)); c+=vec3(1.3,.26,.04)*exp(-max(st-9.,0.)*.42)*.16*uPower;
  c+=vec3(3.0,1.05,.17)*ping(p)*(.10+grid*.9);
  gl_FragColor=vec4(fogged(c,vP,cameraPosition),1.);
}
`
const SKY_FRAG = /* glsl */ `
precision highp float; varying vec3 vP; ${NOISE}${AIR}
float stars(vec3 d, float k, float cut, out vec3 tint){ vec3 q=d*k, i=floor(q), f=fract(q)-.5; float h=h31(i); vec3 o=(vec3(h31(i+7.),h31(i+13.),h31(i+29.))-.5)*.6;
  float s=smoothstep(.13,.0,length(f-o))*step(cut,h); float t=h31(i+3.); tint=mix(vec3(1.,.55,.36),vec3(1.,.93,.85),t); return s*(.4+.6*sin(uTime*(.4+t)+h*60.)*.5+.3); }
void main(){
  vec3 d=normalize(vP-cameraPosition); vec3 c=haze(d);
  float cloud=fbm(d.xz/(abs(d.y)+.35)*1.7+vec2(uTime*.004,0.)); c+=vec3(.030,.0030,.0022)*cloud*cloud*smoothstep(-.02,.35,d.y);
  vec3 a,b; float s1=stars(d,62.,.978,a), s2=stars(d,118.,.985,b); float hi=smoothstep(.02,.30,d.y);
  c+=(a*s1*.95+b*s2*.40)*hi*(.5+.5*uPower);
  gl_FragColor=vec4(c,1.);
}
`
const DUST_VERT = /* glsl */ `
attribute vec4 aSeed; uniform float uPx, uCool; varying float vA; varying vec3 vC; ${AIR}
void main(){
  vec3 box=vec3(34.,24.,34.); vec3 drift=vec3(sin(uTime*.05+aSeed.w*30.)*.8,uTime*(.10+.22*aSeed.w),cos(uTime*.06+aSeed.w*50.)*.8);
  vec3 p=mod(aSeed.xyz*box+drift-cameraPosition,box)-box*.5+cameraPosition;
  vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; float z=-mv.z;
  float sz=uPx*(.012+.022*aSeed.w*aSeed.w)/max(z,.1); gl_PointSize=clamp(sz,1.6,18.);
  vA=smoothstep(.6,3.,z)*smoothstep(17.,9.,z)*step(.05,p.y)*min(1.,sz/1.6)*(.4+.6*sin(uTime*(.6+aSeed.w)+aSeed.x*60.)*.5+.3)*uPower;
  vC=mix(vec3(1.5,.34,.07),vec3(1.9,1.25,.75),step(.82,fract(aSeed.w*7.3))); vC=mix(vC,vec3(.62,.74,.95),uCool);
}
`
const DUST_FRAG = /* glsl */ `precision highp float; varying float vA; varying vec3 vC; void main(){ float r=length(gl_PointCoord*2.-1.); gl_FragColor=vec4(vC*vA*smoothstep(1.,.1,r)*.8,1.); }`
const BEAM_VERT = /* glsl */ `
varying vec2 vB; varying vec3 vP; uniform float uWide;
void main(){ vec3 to=cameraPosition-vec3(0.,position.y,0.); vec3 s=normalize(vec3(to.z,0.,-to.x)); vP=vec3(0.,position.y,0.)+s*position.x*uWide; vB=vec2(position.x,position.y); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }
`
const BEAM_FRAG = /* glsl */ `
precision highp float; varying vec2 vB; varying vec3 vP; ${NOISE}${AIR}
void main(){
  if(vP.y<uClipY) discard;
  float x=abs(vB.x); float gap=1.-min(uCore.w,1.)*exp(-pow((vP.y-uCore.y)/2.75,6.));
  float lit=smoothstep(uFront+.5,uFront-2.5,vP.y); float run=vn(vec2(vP.y*.55-uTime*5.,1.))*.5+vn(vec2(vP.y*2.3-uTime*9.,4.))*.35+.35;
  float top=exp(-max(vP.y-${TOP.toFixed(1)},0.)*.016);
  vec3 c=vec3(6.2,3.9,1.35)*exp(-pow(x/.030,2.))+vec3(1.7,.36,.05)*exp(-x*7.5)*.34*(1.-x);
  gl_FragColor=vec4(c*lit*run*gap*top*uPower,1.);
}
`

export function createLand({ uniforms, quality }) {
  const group = new THREE.Group(); const look = { uLand: { value: 1 }, uRise: { value: 1 }, uPxr: { value: 1 }, uPx: { value: 1000 }, uCool: { value: 0 } }
  const wire = new THREE.ShaderMaterial({ vertexShader: WIRE_VERT, fragmentShader: WIRE_FRAG, side: THREE.DoubleSide, uniforms: { ...uniforms, ...look } })
  for (const g of [ranges(quality), herat()]) { const m = new THREE.Mesh(g, wire); m.frustumCulled = false; group.add(m) }

  const sky = new THREE.Mesh(new THREE.SphereGeometry(320, 48, 24), new THREE.ShaderMaterial({ vertexShader: FLAT_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, uniforms: { ...uniforms } }))
  sky.renderOrder = -5; sky.frustumCulled = false; group.add(sky)

  const fg = new THREE.CircleGeometry(300, 96); fg.rotateX(-Math.PI / 2)
  const floor = new THREE.Mesh(fg, new THREE.ShaderMaterial({ vertexShader: FLAT_VERT, fragmentShader: FLOOR_FRAG, uniforms: { ...uniforms, ...look } })); floor.frustumCulled = false

  const n = Math.round(1500 * quality); const r = rng(12); const seed = new Float32Array(n * 4); for (let i = 0; i < seed.length; i++) seed[i] = r()
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); dg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({ vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, uniforms: { ...uniforms, ...look } })); dust.frustumCulled = false; dust.renderOrder = 5

  const bg = new THREE.PlaneGeometry(2, 190, 1, 60); bg.translate(0, 95.4, 0)
  const beam = new THREE.Mesh(bg, new THREE.ShaderMaterial({ vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...uniforms, uWide: { value: 1.5 } } })); beam.frustumCulled = false; beam.renderOrder = 4
  group.add(beam)
  return { group, floor, dust, look }
}
