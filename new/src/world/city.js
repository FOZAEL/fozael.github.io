// The quarter the server room stands in: concrete blocks like it on a street grid, facing the tower.
// Everything is in the server room's own axes (see layout.js).
import * as THREE from 'three'
import { Builder } from './builder.js'
import { AIR, NOISE, PANELS } from './glsl.js'
import { MINARETS, rng, ROOM } from './layout.js'

const S = { WALL: 20, ROOF: 21, GLOW: 22, POST: 23 }
const FRONT = [0, 0, 1]

function plan() {
  const rand = rng(58); const out = []
  const toRoom = ([az, r]) => { const a = az - ROOM.az; return [-Math.sin(a) * r, ROOM.r - Math.cos(a) * r] }
  const spires = MINARETS.map((m) => toRoom([m[0], m[1]]))
  // Streets run square to the server room's front. Low by the tower, rising toward the hills.
  const rows = [[27, 7, 5, 7], [17.4, 7, 5, 7], [7.3, 5, 4.8, 6.4], [-3.4, 8.4, 5.2, 8.8], [-14.2, 7.2, 6.8, 13], [-23.6, 7, 9, 19], [-32.6, 6.6, 11, 24]]
  for (const [cz, d, low, high] of rows) for (let gx = -5; gx <= 5; gx++) {
    const w = 7 + rand() * 1.5; const deep = d + rand() * 0.9; const lift = rand(); const step = rand()
    if (gx === 0 && cz > -10) continue // the server room, and the street the fiber runs down
    const x = Math.sign(gx) * (Math.abs(gx) * 9.9 + 4.3) * (cz < -10 ? 0.86 : 1); const h = low + lift * lift * (high - low)
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + (i * w) / 2 + i * 0.6, cz + (j * deep) / 2 + j * 0.6])
    const r = corners.map(([a, b]) => Math.hypot(a, ROOM.r - b)); const az = corners.map(([a, b]) => Math.abs(Math.atan2(a, ROOM.r - b)))
    if (Math.min(...r) < 21.8 || Math.max(...r) > 61 || Math.max(...az) > (Math.min(...r) < 34 ? 1.22 : 1.42)) continue
    if (spires.some(([a, b]) => Math.abs(a - x) < w / 2 + 1.5 && Math.abs(b - cz) < deep / 2 + 1.5)) continue
    out.push({ x, z: cz, w, d: deep, h, tier: h > 6.6 && step > 0.4, seed: out.length + 1 })
  }
  return out.sort((a, b) => Math.hypot(a.x, ROOM.r - a.z) - Math.hypot(b.x, ROOM.r - b.z)) // near ones first, so they hide the rest
}

function build(blocks) {
  const b = new Builder(); const pools = []
  const slab = (x, z, w, d, y, h, kind, id) => b.box([x, y, z], FRONT, w, h, d, kind, kind, id)
  const flat = (x, z, w, d, y, id) => b.quad([[x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2]], [0, 1, 0], [[-1, 0], [1, 0], [1, 1], [-1, 1]], w / 2, S.GLOW, id)
  const rand = rng(7)
  for (const { x, z, w, d, h, tier, seed } of blocks) {
    const y1 = tier ? h * 0.62 : h
    slab(x, z, w + 1.6, d + 1.6, 0, 0.14, S.ROOF, seed)
    slab(x, z, w, d, 0.14, y1 - 0.14, S.WALL, seed); slab(x, z, w + 1.1, d + 1.1, y1, 0.5, S.ROOF, seed)
    let top = y1 + 0.5; let tw = w; let td = d; let tx = x; let tz = z
    if (tier) {
      tw = w * (0.55 + rand() * 0.2); td = d * (0.6 + rand() * 0.2); tx = x + (w - tw) * (rand() - 0.5) * 0.8; tz = z + (d - td) * (rand() - 0.5) * 0.8
      slab(tx, tz, tw, td, top, h - y1, S.WALL, seed); slab(tx, tz, tw + 0.8, td + 0.8, top + h - y1, 0.4, S.ROOF, seed); top += h - y1 + 0.4
    }
    // Roof lights, plant, and a mast on the tall ones
    if (rand() < 0.6) for (const k of [-1, 1]) flat(tx, tz + k * td * 0.2, tw * 0.62, 0.9, top + 0.03, 0)
    else slab(tx + tw * 0.2, tz - td * 0.15, 1.8 + rand() * 1.4, 1.6, top, 0.9 + rand() * 0.6, S.ROOF, seed)
    if (h > 11) { b.beam([tx, top, tz], [tx, top + 4.2, tz], 0.09, S.POST); b.box([tx, top + 4.2, tz], FRONT, 0.2, 0.2, 0.2, S.GLOW, S.GLOW, 2) }
    // A lit doorway onto the street
    const dx = x + (rand() - 0.5) * w * 0.5; const fz = z + d / 2 + 0.03
    b.quad([[dx - 0.8, 0.14, fz], [dx + 0.8, 0.14, fz], [dx + 0.8, 2.5, fz], [dx - 0.8, 2.5, fz]], FRONT, [[-1, 0], [1, 0], [1, 1], [-1, 1]], 0.8, S.GLOW, 1)
    pools.push([dx, fz + 1.4, 2.6, 0.55])
  }
  // Low lights down both sides of the street
  for (const s of [-1, 1]) for (const z of [5.4, 9.4, 13.4, 17.4]) {
    b.box([s * 5.2, 0, z], FRONT, 0.2, 0.86, 0.2, S.POST); b.box([s * 5.2, 0.86, z], FRONT, 0.2, 0.12, 0.2, S.GLOW, S.GLOW, 3); b.box([s * 5.2, 0.98, z], FRONT, 0.26, 0.05, 0.26, S.POST)
    pools.push([s * 5.2, z, 2.3, 0.8])
  }
  return { b, pools }
}

const VERT = /* glsl */ `
attribute vec2 aUv; attribute vec3 aInfo; varying vec3 vL, vP, vN; varying vec2 vUv; varying float vHalf; flat varying int vKind; flat varying float vAux;
void main(){ vL=position; vP=(modelMatrix*vec4(position,1.)).xyz; vN=normal; vUv=aUv; vHalf=aInfo.x; vKind=int(aInfo.y+.5); vAux=aInfo.z; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
  if(dot(mat3(modelMatrix)*normal,cameraPosition-vP)<0.) gl_Position=vec4(2.,2.,2.,1.); } // faces turned away

`
const FRAG = /* glsl */ `
precision highp float; precision highp int; varying vec3 vL, vP, vN; varying vec2 vUv; varying float vHalf; flat varying int vKind; flat varying float vAux; uniform float uCity;
${NOISE}${PANELS}${AIR}
const vec3 WARM=vec3(1.,.70,.42), COOL=vec3(.42,.62,1.);
void main(){
  if(vP.y<uClipY) discard;
  vec3 p=vL, N=normalize(vN); float id=vAux; float on=smoothstep(h11(id*1.9)*.65,h11(id*1.9)*.65+.35,uCity);
  if(vKind==${S.GLOW}){
    vec3 c=id<.5?COOL*1.25:id<1.5?WARM*mix(1.9,.7,vUv.y):id<2.5?vec3(5.,.35,.12)*pow(.5+.5*sin(uTime*1.7+p.x),3.):WARM*4.;
    gl_FragColor=vec4(fogged(c*uCity,vP,cameraPosition),1.); return;
  }
  float side=abs(N.y)<.5?1.:0.; float a=vUv.x*vHalf, y=p.y;
  vec3 alb=uClipY<-1.?panels(side>.5?vec2(a+vHalf,y):p.xz,id+N.x*3.):vec3(.17); // plain in the reflection
  vec3 E=vec3(.066,.064,.078)*mix(.6,1.,smoothstep(0.,5.,p.y)), emi=vec3(0.);
  if(vKind==${S.WALL}){
    // Lamps at the foot of the wall
    float cell=floor(a/2.9+.5), c=(a/2.9+.5-cell-.5)*2.9, h=max(y-.14,0.), wd=.34+.36*h;
    float face=dot(N,vec3(3.,0.,5.)); float lamp=step(.38,h21(vec2(cell,id*7.+face)))*step(abs(cell*2.9),vHalf-.6);
    E+=WARM*lamp*exp(-c*c/(wd*wd))/(.13+.50*h+.30*h*h)*2.2*on;
    // Windows: a grid of squares, a ribbon with thin posts, tall slots, or none
    float kind=h11(id*3.7+1.), row=floor((y-.4)/3.1), v=fract((y-.4)/3.1); float ax=fwidth(a)+1e-4, ay=fwidth(y)/3.1+1e-4; float in1=smoothstep(vHalf-.6,vHalf-.7,abs(a));
    vec4 k=kind<.40?vec4(1.9,.56,.34,.70):kind<.68?vec4(1.7,.80,.44,.68):kind<.86?vec4(1.5,.15,.16,.86):vec4(1.,0.,0.,0.); // pitch, half width, foot, head
    float ci=floor(a/k.x+.5), cx=abs(a/k.x+.5-ci-.5)*k.x; float m=(1.-smoothstep(k.y-ax,k.y+ax,cx))*smoothstep(k.z-ay,k.z+ay,v)*(1.-smoothstep(k.w-ay,k.w+ay,v))*in1*step(.0,row)*step(.01,k.y);
    float r1=h21(vec2(ci+face,row*5.+id*3.)); float lit=step(.42,r1); vec3 tone=mix(WARM,COOL,step(.78,h21(vec2(floor(ci/3.),row+id*9.))));
    alb=mix(alb,vec3(.030,.032,.040),m); emi=tone*m*lit*(.30+1.3*fract(r1*7.))*on;
  }
  // The tower lights the sides that face it
  vec3 tw=vec3(0.,15.,${ROOM.r.toFixed(1)})-p; float d2=length(tw); E+=vec3(1.,.40,.19)*(max(dot(N,tw/d2),0.)*.85+.05)*uPower/(1.+d2*d2*.00045);
  if(vKind==${S.POST}) alb=vec3(.03);
  gl_FragColor=vec4(fogged(alb*E+emi,vP,cameraPosition),1.);
}
`
const POOL_FRAG = /* glsl */ `precision highp float; varying vec2 vUv; varying vec3 vP; uniform float uCity; varying float vHalf; ${AIR}
void main(){ float r=dot(vUv,vUv); gl_FragColor=vec4(vec3(1.,.55,.24)*vHalf*pow(max(1.-r,0.),2.2)*.55*uCity,1.); }`

export function createCity({ uniforms }) {
  const blocks = plan(); const { b, pools } = build(blocks)
  const look = { uCity: { value: 0 } }; const u = { ...uniforms, ...look }
  const mesh = new THREE.Mesh(b.geometry(), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: u })); mesh.frustumCulled = false
  const f = new Builder(); for (const [x, z, r, k] of pools) f.quad([[x - r, 0.024, z + r], [x + r, 0.024, z + r], [x + r, 0.024, z - r], [x - r, 0.024, z - r]], [0, 1, 0], [[-1, 1], [1, 1], [1, -1], [-1, -1]], k, 0)
  const glow = new THREE.Mesh(f.geometry(), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: POOL_FRAG, side: THREE.DoubleSide, uniforms: u, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); glow.frustumCulled = false; glow.renderOrder = 2
  return { mesh, glow, look, blocks }
}
