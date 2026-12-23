// The server room: a small concrete hall out on the plain, ten racks side by side, fed by fiber from the tower.
import * as THREE from 'three'
import { Builder, K } from './builder.js'
import { createCity } from './city.js'
import { AIR, NOISE, PANELS } from './glsl.js'
import { BASE, PODIUM, rackX, rng, ROOM, roomAt, TAU } from './layout.js'

const R = { CONCRETE: 10, SKY: 11, DOOR: 12 }
const FRONT = [0, 0, 1]
const { half, back, h: H, eave, face, wall, door: [DW, DH], r: AWAY } = ROOM

// Openings in the roof, [x0, x1, z0, z1]
const LIGHTS = [[-6.4, -1.0, -7.4, -5.7], [1.0, 6.4, -7.4, -5.7], [-5.0, -0.6, -3.5, -1.9], [0.6, 5.0, -3.5, -1.9]]
// Lamps set in the floor, washing up whatever stands behind them
const LAMPS = [[-6.6, 0.05, -7.62], [-3.6, 0.05, -7.62], [0, 0.05, -7.62], [3.6, 0.05, -7.62], [6.6, 0.05, -7.62], [-7.3, 0.46, -4.1], [-7.3, 0.46, -2.0], [7.3, 0.46, -4.1], [7.3, 0.46, -2.0],
  [-2.5, 0.05, 1.98], [2.5, 0.05, 1.98], [-4.4, 0.05, 1.98], [4.4, 0.05, 1.98], [-6.6, 0.46, 1.98], [6.6, 0.46, 1.98]]
const INDOORS = 9 // the rest wash the front of the building

function build() {
  const b = new Builder()
  const slab = (x0, x1, z0, z1, y0, h, kind = R.CONCRETE) => b.box([(x0 + x1) / 2, y0, (z0 + z1) / 2], FRONT, x1 - x0, h, z1 - z0, kind)
  // Front to back, so what is hidden costs nothing
  // Racks, shoulder to shoulder
  for (let j = 0; j < 10; j++) { slab(rackX(j) - 0.6, rackX(j) + 0.6, face - ROOM.d + 0.05, face - 0.08, 0, 0.06, K.CASE); b.box([rackX(j), 0.05, face - ROOM.d / 2], FRONT, ROOM.w, ROOM.rackH, ROOM.d, K.CASE, K.RACK, j) }
  // Cable tray over them, hung from the slab
  const ty = 3.24; for (const z of [-5.24, -5.78]) b.beam([-half, ty, z], [half, ty, z], 0.035, K.STEEL, 0, 0.09)
  for (let x = -half + 0.2; x < half; x += 0.4) b.beam([x, ty - 0.03, -5.24], [x, ty - 0.03, -5.78], 0.03)
  for (let x = -6; x <= 6; x += 3) for (const z of [-5.24, -5.78]) b.beam([x, ty, z], [x, H, z], 0.022)
  for (let q = 0; q < 6; q++) b.beam([-half, ty + 0.03 + (q % 2) * 0.03, -5.34 - q * 0.068], [half, ty + 0.03 + ((q + 1) % 2) * 0.03, -5.34 - q * 0.068], 0.045, K.CASE)
  for (let j = 0; j < 10; j++) for (const o of [-0.2, -0.1, 0.12]) b.beam([rackX(j) + o, ROOM.rackH + 0.04, -5.5 + o], [rackX(j) + o, ty, -5.5 + o], 0.03, K.CASE)
  for (const [x, y, z] of LAMPS) b.box([x, y - 0.05, z], FRONT, 0.34, 0.05, 0.12, K.CASE, K.CASE)

  // Fiber: one strand per rack. They leave the tower's core together and part in front of the racks.
  const edge = (x, half2) => { let a = 0; let c = AWAY; for (let q = 0; q < 24; q++) { const m = (a + c) / 2; const p = roomAt(x, 0, AWAY - m); if (Math.max(Math.abs(p[0]), Math.abs(p[2])) < half2) a = m; else c = m } return AWAY - a }
  for (let j = 0; j < 10; j++) {
    const o = (j - 4.5) * 0.16; const x = rackX(j); const s = Math.sign(x - o); const zt = -3.72 - 0.15 * Math.min(j, 9 - j); const y = 0.035; const e0 = edge(o, BASE[0]); const e1 = edge(o, BASE[1])
    const pts = [[o, PODIUM + 0.02, AWAY - 0.95], [o, PODIUM + 0.02, e0 - 0.03], [o, PODIUM * 0.5 + 0.02, e0 - 0.03], [o, PODIUM * 0.5 + 0.02, e1 - 0.03], [o, y, e1 - 0.03], [o, y, zt + 0.22], [o + s * 0.22, y, zt], [x - s * 0.22, y, zt], [x, y, zt - 0.22], [x, y, face + 0.02], [x, 0.3, face + 0.02]]
    let run = 0; for (let k = 1; k < pts.length; k++) { b.beam(pts[k - 1], pts[k], 0.034, K.CABLE, j, 0.02, run); run += Math.hypot(...pts[k].map((v, i) => v - pts[k - 1][i])) }
  }

  // Walls, with fins on the back one so the lamps have something to graze
  slab(-half - 0.4, -half, -back - 0.4, wall, 0, H + 0.1); slab(half, half + 0.4, -back - 0.4, wall, 0, H + 0.1); slab(-half, half, -back - 0.4, -back, 0, H + 0.1)
  for (const x of [-5.1, -1.8, 1.8, 5.1]) slab(x - 0.3, x + 0.3, -back, -back + 0.42, 0, H)
  // Roof: a thick slab, left open where the slats are
  const W = half + 0.6; const T = 0.62
  slab(-W, W, -back - 0.6, -7.4, H, T); slab(-W, -6.4, -7.4, -5.7, H, T); slab(-1, 1, -7.4, -5.7, H, T); slab(6.4, W, -7.4, -5.7, H, T)
  slab(-W, W, -5.7, -3.5, H, T); slab(-W, -5, -3.5, -1.9, H, T); slab(-0.6, 0.6, -3.5, -1.9, H, T); slab(5, W, -3.5, -1.9, H, T); slab(-W, W, -1.9, eave, H, T)
  for (const [x0, x1, z0, z1] of LIGHTS) {
    for (let x = Math.ceil((x0 + 0.1) / 0.6) * 0.6; x < x1; x += 0.6) slab(x - 0.04, x + 0.04, z0, z1, H + 0.12, 0.34)
    b.quad([[x0, H + 0.54, z0], [x1, H + 0.54, z0], [x1, H + 0.54, z1], [x0, H + 0.54, z1]], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], 1, R.SKY)
  }
  slab(-half, half, -4.72, -4.36, H - 0.42, 0.42)
  // The front is closed but for a sliding door, tall enough to walk through, with a light over it
  slab(-half - 0.4, -DW, wall, wall + 0.4, 0, H + 0.1); slab(DW, half + 0.4, wall, wall + 0.4, 0, H + 0.1); slab(-DW, DW, wall, wall + 0.4, DH, H + 0.1 - DH)
  for (const s of [-1, 1]) b.box([s * (DW / 2 + 0.03), 0.07, wall - 0.09], FRONT, DW + 0.03, DH, 0.09, R.DOOR, R.DOOR, s)
  b.quad([[-DW, DH + 0.10, wall + 0.42], [DW, DH + 0.10, wall + 0.42], [DW, DH + 0.18, wall + 0.42], [-DW, DH + 0.18, wall + 0.42]], FRONT, [[0, 0], [1, 0], [1, 1], [0, 1]], 1, R.SKY)
  // Planters either side of the door, and stepped ones down both sides indoors
  for (const s of [-1, 1]) slab(Math.min(s * 5.4, s * 7.9), Math.max(s * 5.4, s * 7.9), wall + 0.4, wall + 1.2, 0, 0.42)
  for (const s of [-1, 1]) for (const [o, w, y] of [[0.85, 0.85, 0.42], [1.25, 0.4, 0.2]]) { const x = s * (half - o); slab(Math.min(x, x + s * w), Math.max(x, x + s * w), -4.85, -1.15, 0, y) }
  return b
}

function rackTexture(groups) {
  const W = 512; const HT = 1024
  const c = document.createElement('canvas'); c.width = W * 5; c.height = HT * 2
  const g = c.getContext('2d')
  // R: painted faceplate, G: LED, B: LED id
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height)
  const rand = rng(77); let led = 1
  const lamp = (x, y, w, h) => { led = (led * 73 + 41) % 251; g.fillStyle = `rgb(0,255,${led})`; g.fillRect(x, y, w, h) }
  const grey = (v) => `rgb(${Math.round(v * 255)},0,0)`
  for (let s = 0; s < 10; s++) {
    const ox = (s % 5) * W; const oy = Math.floor(s / 5) * HT; const items = groups[s].items
    const head = 96; const rows = Math.max(17, items.length + 1); const top = 26 + head; const rh = (HT - top - 22) / rows
    g.fillStyle = grey(0.05); g.fillRect(ox, oy, W, HT)
    g.fillStyle = grey(0.20); g.fillRect(ox + 10, oy + 10, 4, HT - 20); g.fillRect(ox + W - 14, oy + 10, 4, HT - 20)
    // Name plate
    g.fillStyle = grey(0.09); g.fillRect(ox + 26, oy + 18, W - 52, head - 8)
    g.font = '500 58px Geist, system-ui, sans-serif'; g.fillStyle = grey(1); g.textBaseline = 'middle'
    { const tw = g.measureText(groups[s].title).width; g.save(); g.translate(ox + 42, oy + 18 + head / 2); g.scale(Math.min(1, (W - 84) / tw), 1); g.fillText(groups[s].title, 0, 0); g.restore() }
    for (let r = 0; r < rows; r++) {
      const y = oy + top + r * rh; const label = items[r]
      g.fillStyle = grey(0.10 + rand() * 0.05); g.fillRect(ox + 26, y + 2, W - 52, rh - 5)
      g.fillStyle = grey(0.24); g.fillRect(ox + 26, y + 2, W - 52, 1.5)
      if (label) {
        g.font = `500 ${Math.min(rh * 0.54, 25)}px "Geist Mono", monospace`; g.fillStyle = grey(0.84); g.textBaseline = 'middle'
        const tw = g.measureText(label).width; g.save(); g.translate(ox + 42, y + rh / 2); g.scale(Math.min(1, (W - 190) / tw), 1); g.fillText(label, 0, 1); g.restore()
        for (let k = 0; k < 4; k++) lamp(ox + W - 116 + k * 19, y + rh * 0.38, 9, rh * 0.24)
        continue
      }
      const kind = rand()
      if (kind < 0.42) { for (let k = 0; k < 20; k++) if (rand() < 0.62) lamp(ox + 44 + k * 21, y + rh * 0.58, 9, 6) } else if (kind < 0.75) {
        g.fillStyle = grey(0.03); for (let k = 0; k < 7; k++) g.fillRect(ox + 42 + k * 52, y + rh * 0.24, 44, rh * 0.5)
        lamp(ox + W - 62, y + rh * 0.4, 14, rh * 0.18)
      } else { g.fillStyle = grey(0.04); for (let k = 0; k < 44; k++) g.fillRect(ox + 42 + k * 10, y + rh * 0.3, 5, rh * 0.36) }
    }
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter
  return t
}

const f1 = (v) => `(${Number.isInteger(v) ? `${v}.` : v})` // a number as GLSL
const LIGHT = /* glsl */ `
uniform mat4 uInv; uniform float uDoor, uLit, uOn, uSlot, uSlotMix; uniform vec3 uLamps[${LAMPS.length}];
const vec3 LAMP=vec3(1.,.765,.52), COOL=vec3(.40,.60,1.);
const vec3 SUN=vec3(.352,.838,.419);
const float HI=${f1(H)}, HX=${f1(half)}, ZB=${f1(-back)};
float bx(float v, float a, float b, float w){ return smoothstep(a-w,a+w,v)*(1.-smoothstep(b-w,b+w,v)); }
// How much of the light above the slats gets to p
float slats(vec3 p){
  float s=(HI+.3-p.y)/SUN.y; if(s<0.) return 0.;
  vec2 q=p.xz+SUN.xz*s; float w=.03+.020*s, ax=abs(q.x);
  float open=bx(q.y,-7.4,-5.7,w)*bx(ax,1.,6.4,w)+bx(q.y,-3.5,-1.9,w)*bx(ax,.6,5.,w); if(open<.001) return 0.;
  float d=(.5-abs(fract(q.x/.6)-.5))*.6; return open*smoothstep(.115-w,.115+w,d);
}
// A lamp in the floor lights a tall, soft-edged tongue of the wall behind it
float lamps(vec3 p, vec3 n){
  float e=0.;
  int first=p.z>1.5?${INDOORS}:0, last=p.z>1.5?${LAMPS.length}:${INDOORS};
  for(int i=first;i<last;i++){
    vec3 v=p-uLamps[i]; float h=v.y; if(h<-.04) continue; float l=length(v.xz); float w=.30+.34*h;
    float side=smoothstep(.0,.05,dot(n,-v));
    e+=exp(-l*l/(w*w))*side/(.11+.50*h+.34*h*h);
  }
  return e;
}
float room(vec3 p){ return step(abs(p.x),HX+.05)*step(ZB-.05,p.z)*step(p.z,1.6)*step(p.y,HI+.61); }
float corners(vec3 p, vec3 n){
  float a=1.;
  if(abs(n.y)<.5) a*=mix(.50,1.,smoothstep(0.,.9,p.y))*mix(.42,1.,smoothstep(0.,1.3,HI-p.y));
  if(abs(n.x)<.5) a*=mix(.40,1.,smoothstep(0.,1.5,HX-abs(p.x)));
  if(abs(n.z)<.5) a*=mix(.35,1.,smoothstep(0.,1.6,p.z-ZB));
  return a;
}
// Light hanging in the air between the eye and p
vec3 air(vec3 eye, vec3 p, float n0){
  vec3 rd=p-eye; vec3 inv=1./(rd+vec3(1e-5)); vec3 a=(vec3(-HX,0.,ZB)-eye)*inv, b=(vec3(HX,HI,1.35)-eye)*inv; vec3 lo=min(a,b), hi=max(a,b);
  float t0=max(max(lo.x,max(lo.y,lo.z)),0.), t1=min(min(hi.x,min(hi.y,hi.z)),1.); if(t1<=t0) return vec3(0.);
  float L=length(rd)*(t1-t0), s=0.;
  for(int i=0;i<STEPS;i++){ vec3 q=eye+rd*mix(t0,t1,(float(i)+n0)/float(STEPS)); s+=slats(q)*(.35+1.3*vn(q.xz*.55+vec2(q.y*.8-uTime*.05,uTime*.04))); }
  return COOL*(s/float(STEPS)*L*.021+L*.0020)*uOn*uLit;
}
float ign(vec2 p){ p+=5.588238*floor(mod(uTime*60.,64.)); return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
`
const VERT = /* glsl */ `
attribute vec2 aUv; attribute vec3 aInfo;
varying vec3 vL, vP, vN; varying vec2 vUv; varying float vHalf; flat varying int vKind; flat varying float vAux; uniform float uDoor;
void main(){ vL=position; if(aInfo.y>11.5&&aInfo.y<12.5) vL.x+=sign(aInfo.z)*uDoor*${(DW + 0.04).toFixed(2)}; vP=(modelMatrix*vec4(vL,1.)).xyz; vN=normal; vUv=aUv; vHalf=aInfo.x; vKind=int(aInfo.y+.5); vAux=aInfo.z; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }
`
// Concrete cast against upright boards. a runs along the wall, y up it. Returns colour, and height in w.
const CONCRETE = /* glsl */ `
float boards(vec2 q, out float board, out float seam){
  float id=floor(q.x/.31); board=h11(id*1.37+3.); float e=(.5-abs(fract(q.x/.31)-.5))*.31;
  seam=1.-smoothstep(.002,.010,e);
  float grain=vn(vec2(q.x*46.,q.y*1.7+id*9.))*.6+vn(vec2(q.x*110.,q.y*4.+id*5.))*.4;
  float rough=fbm(q*vec2(9.,5.)+id*3.);
  return board*.22+grain*.34+rough*.70-seam*.5;
}
vec4 concrete(vec2 q){
  float board,seam; float h=boards(q,board,seam);
  float cloud=fbm(q*vec2(.55,.34)+7.), fine=fbm(q*vec2(16.,7.));
  // Rain and rust have drawn it out into long upright streaks
  float wide=fbm(vec2(q.x*2.3+board*.6,q.y*.13+2.)), thin=vn(vec2(q.x*13.,q.y*.30))*.6+vn(vec2(q.x*31.+4.,q.y*.55))*.4;
  float lift=(.5-abs(fract(q.y/1.5+.02)-.5))*1.5; float joint=1.-smoothstep(.003,.012,lift);
  float t=clamp(cloud*.70+wide*.85+thin*.34+board*.10+fine*.22-.62,0.,1.);
  vec3 c=mix(vec3(.052,.045,.043),vec3(.300,.258,.226),t*t*(3.-2.*t));
  c=mix(c,vec3(.120,.074,.052),smoothstep(.56,.80,fbm(q*vec2(1.3,.28)+31.))*.45);
  c*=1.-.45*smoothstep(.52,.74,thin)*smoothstep(.40,.66,wide);
  c*=1.-.26*seam-.32*joint;
  vec2 g=vec2(q.x/2.48,q.y/1.5+.5); vec2 f=(fract(g)-.5)*vec2(2.48,1.5); c*=1.-.55*(1.-smoothstep(.014,.026,length(f)));  // tie holes
  c*=1.-.30*smoothstep(.86,.94,vn(q*vec2(74.,58.)))*smoothstep(.45,.65,cloud);                                         // air pockets
  return vec4(c,h);
}
`
const FRAG = /* glsl */ `
precision highp float; precision highp int;
varying vec3 vL, vP, vN; varying vec2 vUv; varying float vHalf; flat varying int vKind; flat varying float vAux;
uniform sampler2D uRackTex; uniform float uHead, uWake;
${NOISE}${PANELS}${AIR}${LIGHT}${CONCRETE}
void main(){
  if(vP.y<uClipY) discard;
  vec3 p=vL, eye=(uInv*vec4(cameraPosition,1.)).xyz; vec3 V=normalize(eye-p), N=normalize(vN); if(dot(N,V)<0.) N=-N;
  float in0=room(p); vec3 alb=vec3(.05), emi=vec3(0.); float gloss=.25, bump=0.;

  if(vKind==${K.CABLE}){
    // Light runs out from the tower, and the strand to the open rack carries the most
    float s=vUv.y, on=mix(.30,1.,smoothstep(uHead+1.5,uHead-1.5,s)), mine=1.-smoothstep(.4,.6,abs(vAux-uSlot));
    float u=fract(s*.085-uTime*(.34+.16*h11(vAux+3.))+h11(vAux+9.)); float pk=pow(u,14.);
    vec3 c=vec3(1.5,.52,.085)*.62+vec3(7.,3.9,1.0)*pk; c*=mix(1.,mix(.40,2.1,mine),uSlotMix)*on;
    c+=vec3(9.,5.4,1.7)*exp(-pow((s-uHead)/1.1,2.))*step(s,uHead+3.);
    c*=.12+.88*min(uLit*1.8,1.); gl_FragColor=vec4(fogged(c,vP,cameraPosition),1.); return;
  }
  if(vKind==${R.SKY}){ gl_FragColor=vec4(fogged(COOL*(1.5*uLit)*(.55+.6*vn(p.xz*.7+uTime*.05)),vP,cameraPosition),1.); return; }

  if(vKind==${R.CONCRETE}){
    vec2 q=abs(N.y)>.5?p.xz:vec2(abs(N.x)>.5?p.z:p.x,p.y); vec4 c=concrete(q); alb=c.rgb; float b1,b2;
    float w=fwidth(q.x)+fwidth(q.y); float k=1.-smoothstep(.01,.05,w);
    if(k>.01) bump=(boards(q+vec2(0.,.014),b1,b2)-c.w)*k;
    if(in0<.5){ alb=panels(q+vec2(1.2,0.),0.); bump=0.; }
    alb*=mix(.55,1.,smoothstep(.0,.55,p.y+.35*vn(q*3.)));
    if(N.y>.5&&abs(p.y-.42)<.01&&(p.z>1.6||abs(p.x)>HX-.8&&p.z<-1.2)) alb=vec3(.020,.015,.011)*(.5+fbm(q*9.)); // soil
  } else if(vKind==${K.RACK}){
    vec2 uv=(vec2(mod(vAux,5.),floor(vAux/5.))+vec2(vUv.x,1.-vUv.y))/vec2(5.,2.); vec4 tx=texture2D(uRackTex,vec2(uv.x,1.-uv.y));
    float mine=(1.-smoothstep(.4,.6,abs(vAux-uSlot)))*uSlotMix; float up=smoothstep(vAux*.055,vAux*.055+.30,uWake);
    float id=tx.b*255.; float blink=step(.35,h21(vec2(id*3.1+vAux*17.,floor(uTime*(2.+6.*h11(id+vAux))+h11(id)*9.))));
    vec3 led=mix(vec3(1.,.55,.10),vec3(.62,.80,1.),step(.56,h11(id*1.31+vAux))); led=mix(led,vec3(1.,.80,.10),step(.88,h11(id*2.7+vAux)));
    float plate=step(.895,vUv.y);
    alb=vec3(.034,.033,.036)*(.5+tx.r*1.5); gloss=.5;
    emi=led*tx.g*mix(.25,1.,blink)*mix(mix(.9,.40,uSlotMix),3.0,mine)*mix(.25,1.,up)+vec3(1.,.95,.88)*tx.r*tx.r*mix(mix(.03,.24,plate)*mix(1.,.22,uSlotMix),mix(.95,1.5,plate),mine)*up;
  } else if(vKind==${K.CASE}){ alb=vec3(.030,.030,.034); gloss=.4; float e=(1.-abs(vUv.x))*vHalf; alb+=vec3(.05)*(1.-smoothstep(.0,.02,e)); }
  else if(vKind==${R.DOOR}){ alb=vec3(.050,.046,.046)*(.55+.45*smoothstep(.02,.05,(.5-abs(fract(vUv.x*vHalf/.21)-.5))*.21)); gloss=.5; }
  else alb=vec3(.10,.095,.09);

  // Light
  float warm=lamps(p,N), cold=slats(p)*in0, ao=mix(1.,corners(p,N),in0);
  warm*=clamp(1.+bump*4.2*step(abs(N.y),.5),.35,2.2);
  vec3 E=mix(vec3(1.,.80,.60),LAMP,in0)*warm*2.7;
  E+=COOL*cold*max(dot(N,SUN),0.)*(vKind==10?2.3:.55)*clamp(1.-bump*1.6,.5,1.5);
  E+=(COOL*.150+vec3(.070,.056,.046))*ao*in0*(.7+.3*N.z);
  E+=LAMP*.16*exp(-max(p.z-ZB,0.)*.55)*ao*in0*smoothstep(4.8,2.2,p.y);
  float rx=(uSlot-4.5)*${f1(ROOM.pitch)}; vec3 rk=vec3(rx,1.5,${f1(face + 0.35)})-p; float r2=dot(rk,rk); E+=vec3(1.,.86,.66)*uSlotMix*.55*max(dot(N,rk/sqrt(r2)),0.)/(1.+r2*.8)*in0;
  E*=uLit;
  // Outside, the tower lights it too, and a little of that comes through the door
  vec3 tw=vec3(0.,11.,${f1(AWAY)})-p; float dn=max(dot(N,normalize(tw)),0.); float open=uDoor*.35*smoothstep(-4.5,1.2,p.z)*exp(-p.x*p.x*.18);
  E+=vec3(.052,.046,.052)*(1.-in0)*uPower+vec3(1.,.33,.12)*(dn*.62+.05)*uPower*mix(1.,open,in0);

  vec3 col=alb*E;
  float fr=pow(1.-max(dot(N,V),0.),4.); col+=gloss*fr*(COOL*.10*in0+LAMP*warm*.12);
  if(vKind==${K.RACK}){ vec3 Rv=reflect(-V,N); vec3 hit=p+Rv*max((1.6-p.z)/max(Rv.z,.05),0.); col+=COOL*.018*smoothstep(1.2,4.,hit.y)*(1.-smoothstep(4.,7.,hit.y)); }
  col+=emi*uLit;
  if(uClipY<-1.) col+=air(eye,p,ign(gl_FragCoord.xy)); // not worth it in the reflection
  gl_FragColor=vec4(fogged(col,vP,cameraPosition),1.);
}
`
const FLOOR_FRAG = /* glsl */ `
precision highp float; varying vec3 vL, vP; uniform sampler2D uMirror; uniform vec2 uRes;
${NOISE}${AIR}${LIGHT}
void main(){
  vec3 p=vL, eye=(uInv*vec4(cameraPosition,1.)).xyz; vec3 V=normalize(eye-p); vec2 q=p.xz; float in0=step(abs(p.x),HX);
  float big=fbm(q*.42+3.), fine=fbm(q*5.5), grit=fbm(q*vec2(17.,23.));
  vec2 g=q/vec2(1.9,1.6); vec2 e=(.5-abs(fract(g)-.5))*vec2(1.9,1.6); float w=fwidth(q.x)+fwidth(q.y); float joint=(1.-smoothstep(.006,.016+w,min(e.x,e.y)))*(1.-smoothstep(.05,.2,w));
  float wet=smoothstep(.40,.60,fbm(q*.62+vec2(4.,9.))+.16*(fine-.5));
  vec3 alb=mix(vec3(.030,.025,.023),vec3(.085,.070,.062),big*.6+fine*.6)*(.7+.5*grit)*mix(1.,.45,wet)*(1.-.6*joint);
  in0*=step(p.z,1.4); float cold=slats(p)*in0; float warm=0.; for(int i=0;i<${LAMPS.length};i++){ vec2 d=q-uLamps[i].xz; warm+=exp(-dot(d,d)*1.1)*step(0.,(q.y-1.5)*(uLamps[i].z-1.5)); }
  float rx=(uSlot-4.5)*${f1(ROOM.pitch)}; vec2 rd=q-vec2(rx,${f1(face)}); float glow=exp(-rd.x*rd.x*.9-max(rd.y,0.)*.75)*step(0.,rd.y);
  float ao=mix(.30,1.,smoothstep(0.,1.,q.y-${f1(face)}))*mix(.4,1.,smoothstep(0.,1.4,HX-abs(p.x)));
  vec3 E=COOL*(cold*2.1+.13*ao)+LAMP*warm*.7+vec3(.05,.04,.034)*ao+vec3(1.,.80,.52)*glow*uSlotMix*.75; E*=uLit;
  E+=vec3(1.,.25,.05)*.30*(p.z>1.4?1.:uDoor*smoothstep(-3.5,1.2,p.z)*exp(-p.x*p.x*.25))*uPower;
  vec3 col=alb*E;
  // Wet stone: broken reflections where it is dry, clean ones in the puddles
  vec2 uv=gl_FragCoord.xy/uRes; float rough=mix(1.,.12,wet); vec2 off=vec2((fine-.5)*.010,(grit-.5)*.05+(fine-.5)*.03)*rough;
  float n=ign(gl_FragCoord.xy); vec3 rc=vec3(0.); float tw=0.;
  for(int i=0;i<6;i++){ float k=(float(i)+n)/6.-.5, a=1.-abs(k)*1.3; rc+=min(textureLod(uMirror,uv+off+vec2(k*.006,k*.10)*rough,rough*2.6+.3).rgb,vec3(5.))*a; tw+=a; }
  rc/=tw; float F=mix(.05,1.,pow(1.-max(V.y,0.),4.));
  col+=rc*(F*mix(.42,1.05,wet)+.05)*(1.-joint*.6)*mix(.55,1.25,grit*rough+wet);
  col+=air(eye,p,n);
  gl_FragColor=vec4(fogged(col,vP,cameraPosition),1.);
}
`
const LEAF_VERT = /* glsl */ `
attribute vec3 iPos; attribute vec3 iDir; attribute vec4 iInfo; varying vec2 vQ; varying vec3 vL, vP, vN; varying vec4 vI; uniform float uTime;
void main(){
  vec3 n=normalize(iDir); vec3 a=normalize(cross(n,vec3(.21,.95,.13))), b=cross(n,a); float c=cos(iInfo.w), s=sin(iInfo.w);
  vec3 sway=vec3(sin(uTime*.8+iPos.x*3.+iInfo.w),0.,cos(uTime*.7+iPos.z*3.))*.008;
  vQ=position.xy; vL=iPos+sway+(a*(position.x*c-position.y*s)+b*(position.x*s+position.y*c))*iInfo.x; vN=n; vI=iInfo; vP=(modelMatrix*vec4(vL,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}
`
const LEAF_FRAG = /* glsl */ `
precision highp float; varying vec2 vQ; varying vec3 vL, vP, vN; varying vec4 vI;
${NOISE}${AIR}${LIGHT}
void main(){
  if(vP.y<uClipY) discard;
  float r=length(vQ), a=atan(vQ.y,vQ.x); if(r>.40+.10*cos(a*5.)) discard;
  float in0=1.; vec3 alb=mix(vec3(.040,.064,.022),vec3(.150,.180,.050),vI.y)*(.75+.5*r);
  vec3 E=LAMP*vI.z*3.4*mix(vec3(1.),vec3(.95,1.25,.35),.7)+COOL*(slats(vL)*(.5+.5*abs(dot(vN,SUN)))*2.2+.11);
  vec3 col=alb*E*uLit; vec3 eye=(uInv*vec4(cameraPosition,1.)).xyz; if(uClipY<-1.) col+=air(eye,vL,ign(gl_FragCoord.xy));
  gl_FragColor=vec4(fogged(col,vP,cameraPosition),1.);
}
`
// Light the fiber throws on the ground it crosses
const SPILL_FRAG = /* glsl */ `
precision highp float; varying vec2 vUv; varying vec3 vP; uniform float uHead, uLit; ${NOISE}${AIR}
void main(){
  float s=vUv.y, x=vUv.x; float on=mix(.30,1.,smoothstep(uHead+2.,uHead-2.,s));
  float run=.55+.45*vn(vec2(s*.55-uTime*2.6,2.)); float a=exp(-x*x*1.9)*.10+exp(-pow(x/.75,4.))*.06;
  vec3 c=vec3(1.5,.46,.07)*a*run*on+vec3(5.,2.4,.5)*exp(-pow((s-uHead)/2.2,2.))*exp(-x*x*.9)*.5;
  c*=smoothstep(0.,1.5,s)*exp(-max(distance(vP,cameraPosition)-18.,0.)*.012); gl_FragColor=vec4(c*uPower*min(uLit*1.8,1.),1.);
}
`

function leaves(quality) {
  const quad = new THREE.InstancedBufferGeometry(); const rand = rng(23)
  quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); quad.setIndex([0, 1, 2, 0, 2, 3])
  const pos = []; const dir = []; const info = []
  const put = (x, y, z, size, tone) => {
    let lit = 0; for (const l of LAMPS) { const d = Math.hypot(x - l[0], (y - l[1] - 0.1) * 0.8, z - l[2]); lit += Math.exp(-d * d * 2.6) }
    pos.push(x, y, z); dir.push(rand() - 0.5, 0.35 + rand() * 0.8, rand() - 0.5); info.push(size, tone, lit, rand() * TAU)
  }
  const bushes = []
  for (const s of [-1, 1]) for (let q = 0; q < 15; q++) bushes.push([s * (half - 0.16 - rand() * 0.72), 0.50 + rand() * 0.18, -4.7 + (q / 14) * 3.4 + (rand() - 0.5) * 0.2, 0.24 + rand() * 0.26])
  for (const s of [-1, 1]) for (let q = 0; q < 8; q++) bushes.push([s * (5.65 + (q / 7) * 2.0), 0.50 + rand() * 0.14, wall + 0.8 + (rand() - 0.5) * 0.16, 0.24 + rand() * 0.16])
  const per = Math.round(300 * quality)
  for (const [x, y, z, r] of bushes) for (let k = 0; k < per; k++) {
    const a = rand() * TAU; const u = rand() * 2 - 1; const q = Math.sqrt(1 - u * u); const d = r * (0.55 + 0.5 * Math.sqrt(rand()))
    const out = z > wall; const px = out ? x + Math.cos(a) * q * d : Math.max(-half + 0.03, Math.min(half - 0.03, x + Math.cos(a) * q * d)); put(px, Math.max(0.24, y + u * d * 0.95 + 0.1), out ? Math.max(wall + 0.44, z + Math.sin(a) * q * d) : z + Math.sin(a) * q * d, 0.034 + rand() * 0.042, rand())
  }
  // Creeper let down through the back slats, and along the front edge of the slab
  const vines = Math.round(150 * quality)
  for (let v = 0; v < vines; v++) {
    const side = rand() < 0.62 ? -1 : 1; const x0 = side * (1.6 + Math.pow(rand(), 0.8) * 4.9); const L = (0.35 + rand() * rand() * 1.9) * (0.55 + 0.45 * Math.sin(x0 * 2.1 + 1)); const z0 = rand() < 0.55 ? -5.78 - rand() * 0.25 : -back + 0.10 + rand() * 0.18
    const n = Math.round(8 + L * 34); let x = x0; for (let k = 0; k < n; k++) { x += (rand() - 0.5) * 0.05; put(x + (rand() - 0.5) * 0.13, H + 0.1 - (k / n) * L, z0 + (rand() - 0.5) * 0.12, 0.034 + rand() * 0.040, rand() * 0.6) }
  }
  quad.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(pos), 3)); quad.setAttribute('iDir', new THREE.InstancedBufferAttribute(new Float32Array(dir), 3)); quad.setAttribute('iInfo', new THREE.InstancedBufferAttribute(new Float32Array(info), 4))
  quad.instanceCount = pos.length / 3
  return quad
}

export function createRoom({ groups, uniforms, quality }) {
  const group = new THREE.Group()
  const o = roomAt(0, 0, 0); const x = roomAt(1, 0, 0).map((v, i) => v - o[i]); const z = roomAt(0, 0, 1).map((v, i) => v - o[i])
  group.matrixAutoUpdate = false; group.matrix.makeBasis(new THREE.Vector3(...x), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...z)).setPosition(...o); group.updateMatrixWorld(true)
  const look = {
    uInv: { value: group.matrix.clone().invert() }, uLamps: { value: LAMPS.map((l) => new THREE.Vector3(...l)) }, uLit: { value: 0 }, uOn: { value: 0 }, uSlot: { value: 0 }, uSlotMix: { value: 0 },
    uDoor: { value: 0 }, uHead: { value: 0 }, uWake: { value: 0 }, uRackTex: { value: rackTexture(groups) },
  }
  const u = { ...uniforms, ...look }; const defines = { STEPS: quality < 1 ? 6 : 9 }
  const add = (g, m) => { const o3 = new THREE.Mesh(g, m); o3.frustumCulled = false; group.add(o3); return o3 }
  const b = build()
  add(b.geometry(), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: u, defines }))
  add(leaves(quality), new THREE.ShaderMaterial({ vertexShader: LEAF_VERT, fragmentShader: LEAF_FRAG, side: THREE.DoubleSide, uniforms: u, defines }))
  // Seen by the camera only: the wet floor, and the glow under the fiber
  const flat = (x0, x1, z0, z1, y, uv) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aInfo', new THREE.Float32BufferAttribute(new Float32Array(12), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g }
  const floor = add(flat(-half - 0.6, half + 0.6, -back, eave, 0.012, [0, 0, 0, 0, 0, 0, 0, 0]), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FLOOR_FRAG, side: THREE.DoubleSide, uniforms: u, defines }))
  const spill = add(flat(-2.2, 2.2, -3.4, AWAY - 11.6, 0.022, [-2.2, AWAY + 2.45, 2.2, AWAY + 2.45, 2.2, 10.65, -2.2, 10.65]), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: SPILL_FRAG, side: THREE.DoubleSide, uniforms: u, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); spill.renderOrder = 3
  const city = createCity({ uniforms }); group.add(city.mesh, city.glow)
  return { group, floor, spill, city, look, triangles: b.index.length / 3 }
}
