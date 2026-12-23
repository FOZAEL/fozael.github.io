// The server racks: cabinets with real depth, filled with servers, a switch, storage and a power unit.
// Three carry names and can be opened. The rest keep them company.
// The fine work on the faces (drive bays, ports, vents, screws) is drawn into two textures and lit by its height.
import * as THREE from 'three'
import { K } from './builder.js'
import { rackX, rng, ROOM } from './layout.js'

export const FRAME = 13; export const CORD = 14
const FRONT = [0, 0, 1]
const { face, w: W, rackH: H, d: D } = ROOM
const U = 0.0918; const GAP = 0.006; const FLOOR = 0.135 // one rack unit, the gap between units, and where they start
const WIDE = 1.06; const SIGN = [2.352, 0.19]
const INSET = 0.07 // how far the servers sit back from the frame
/** The fiber climbs the left side of each rack, just clear of the servers, and plugs into the switch. */
export const FIBER = -0.557

// Top to bottom: what is in each rack, and how many units tall. One plan for the named racks, two for the others.
const NET = [['patch', 1], ['brush', 1], ['switch', 1]]; const servers = (n) => Array.from({ length: n }, (_, i) => ['server', 2, i]); const store = (n) => Array(n).fill(['storage', 3])
const PLANS = [[...NET, ...servers(8), ...store(1), ['power', 2]], [...NET, ...servers(5), ...store(3), ['power', 2]], [...NET, ...store(1), ...servers(6), ...store(1), ['brush', 1], ['power', 2]]]
const TALL = 24 * U
const PLACED = PLANS.map((plan) => { let y = FLOOR + TALL; return plan.map(([kind, n, i]) => { y -= n * U; return { kind, i, y: y + GAP / 2, h: n * U - GAP } }) })
export const SWITCH_Y = PLACED[0][2].y + PLACED[0][2].h / 2

// The sheet the faces are drawn on: 600 px to the metre, one column per named rack and one for each plan of the others, the name plate at the top
const PPM = 640; const COL = 740; const NAMED = 3; const SHEET = [COL * (NAMED + 2), 1560]; const TOP = 134; const PLATE = 1.13
/** Which column a rack is drawn from, and which plan it follows. */
const column = (j) => { const i = j - ROOM.first; return i >= 0 && i < NAMED ? [i, 0] : [NAMED + (j % 2), 1 + (j % 2)] }
const row = (u) => TOP + (FLOOR + TALL - u.y - u.h) * PPM

export function buildRacks(b) {
  const uvBox = (x0, y0, w, h) => { const u0 = x0 / SHEET[0]; const u1 = (x0 + w) / SHEET[0]; const v0 = 1 - (y0 + h) / SHEET[1]; const v1 = 1 - y0 / SHEET[1]; return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]] }
  const front = (x, y, z, w, h, uv, j) => b.quad([[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]], FRONT, uv, w / 2, K.RACK, j)
  for (let j = 0; j < ROOM.racks; j++) {
    const x = rackX(j); const rand = rng(40 + j); const [col, plan] = column(j); const units = PLACED[plan]
    const part = (x0, x1, y0, y1, z0, z1, kind = FRAME) => b.box([x + (x0 + x1) / 2, y0, face + (z0 + z1) / 2], FRONT, x1 - x0, y1 - y0, z1 - z0, kind, kind, j)
    // Servers first, since they hide what is behind them
    units.forEach((u) => {
      const z = -INSET + (u.kind === 'server' || u.kind === 'storage' ? rand() * 0.012 : 0)
      part(-WIDE / 2, WIDE / 2, u.y, u.y + u.h, z - 0.5, z - 0.001)
      front(x, u.y, face + z, WIDE, u.h, uvBox(col * COL + 12, row(u), WIDE * PPM, u.h * PPM), j)
      if (u.kind === 'server' || u.kind === 'storage') for (const s of [-1, 1]) {
        const hx = x + s * (WIDE / 2 - 0.022); const y0 = u.y + 0.028; const y1 = u.y + u.h - 0.028; const zf = face + z; const zo = zf + 0.036
        b.beam([hx, y0, zf], [hx, y0, zo + 0.005], 0.011, CORD, j + 30); b.beam([hx, y1, zf], [hx, y1, zo + 0.005], 0.011, CORD, j + 30); b.beam([hx, y0, zo], [hx, y1, zo], 0.011, CORD, j + 30)
      }
    })
    front(x, SIGN[0], face - 0.018, PLATE, SIGN[1], uvBox(col * COL, 0, PLATE * PPM, SIGN[1] * PPM), j)
    // Frame: posts, cap, foot, sides and back
    for (const s of [-1, 1]) { const a = s * (W / 2); const q = s * (W / 2 - 0.052); part(Math.min(a, q), Math.max(a, q), 0.09, H - 0.05, -0.06, 0); const c = s * (W / 2 - 0.03); part(Math.min(a, c), Math.max(a, c), 0.09, H - 0.05, -D, -0.06) }
    part(-W / 2, W / 2, H - 0.05, H, -D, 0); part(-W / 2 + 0.03, W / 2 - 0.03, 0, 0.09, -D + 0.04, -0.06)
    part(-0.53, W / 2 - 0.052, 0.09, 0.128, -0.5, -0.006); part(-W / 2 + 0.052, W / 2 - 0.052, SIGN[0] - 0.010, H - 0.05, -0.5, -0.02); part(-W / 2 + 0.03, W / 2 - 0.03, 0.09, H - 0.05, -D, -D + 0.03)
    // Patch cords, looped from the panel down to the switch
    const [patch, , net] = units
    for (let k = 0; k < 15; k++) {
      const a = Math.floor(rand() * 24); const c = Math.min(23, Math.max(0, a + Math.round((rand() - 0.5) * 9)))
      const xa = x - 0.45 + a * (0.90 / 23); const xc = x - 0.27 + c * (0.72 / 23); const out = 0.045 + rand() * 0.05; const sag = 0.02 + rand() * 0.05
      const P = [[xa, patch.y + 0.045, -INSET], [xa, patch.y + 0.040, -INSET + out * 0.8], [xa + (xc - xa) * 0.2, patch.y - 0.01, -INSET + out], [xa + (xc - xa) * 0.7, net.y + 0.05 - sag * 0.6, -INSET + out], [xc, net.y + 0.030, -INSET + out * 0.6], [xc, net.y + 0.046, -INSET]].map(([px, py, pz]) => [px, py, face + pz])
      const tone = 10 * [0, 0, 1, 2][Math.floor(rand() * 4)]
      for (let q = 1; q < P.length; q++) b.beam(P[q - 1], P[q], 0.009, CORD, j + tone)
    }
    // Power leads, tied down the right side
    for (let k = 0; k < 5; k++) for (let q = 0; q < 9; q++) { const at = (n) => [x + 0.546 + (k % 3) * 0.012 + Math.sin(n * 1.7 + k * 2.1) * 0.003, FLOOR + n * TALL / 9, face - 0.075 + Math.floor(k / 3) * 0.014]; b.beam(at(q), at(q + 1), 0.010, CORD, j) }
  }
}

/** Two sheets. Look: R paint, G lamp, B lamp id. Form: R height, G metal, B lettering. */
export function drawRacks(racks, scale) {
  const make = () => { const c = document.createElement('canvas'); c.width = Math.round(SHEET[0] * scale); c.height = Math.round(SHEET[1] * scale); const g = c.getContext('2d'); g.scale(scale, scale); return g }
  const look = make(); const form = make(); const rand = rng(77); const v = (n) => Math.round(Math.min(1, Math.max(0, n)) * 255)
  const rect = (x, y, w, h, paint, height, metal = 0) => { look.fillStyle = `rgb(${v(paint)},0,0)`; look.fillRect(x, y, w, h); form.fillStyle = `rgb(${v(height)},${v(metal)},0)`; form.fillRect(x, y, w, h) }
  // A panel with softened edges, from one height to another
  const panel = (x, y, w, h, paint, from, to, metal = 0, soft = 3) => { for (let k = 0; k <= soft; k++) rect(x + k, y + k, w - 2 * k, h - 2 * k, paint, from + (to - from) * (k / soft), metal) }
  const screw = (x, y) => { for (const [r, p, h] of [[6, 0.05, 0.30], [4.6, 0.5, 0.55], [1.6, 0.05, 0.25]]) { look.fillStyle = `rgb(${v(p)},0,0)`; form.fillStyle = `rgb(${v(h)},${v(0.8)},0)`; for (const g of [look, form]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() } } }
  // Lamps. Ids: under 100 network, under 200 drives, 200 and up steady. The id is laid down wider than the lamp.
  let n = 0
  const lamp = (x, y, w, h, kind) => {
    const id = kind === 'net' ? 1 + (n = (n * 37 + 11) % 99) : kind === 'disk' ? 100 + (n = (n * 37 + 11) % 99) : 220
    look.fillStyle = `rgb(8,0,${id})`; look.fillRect(x - 3, y - 3, w + 6, h + 6); look.fillStyle = `rgb(8,255,${id})`; look.fillRect(x, y, w, h)
    form.fillStyle = `rgb(${v(0.6)},0,0)`; form.fillRect(x, y, w, h)
  }
  const holes = (x, y, w, h, pitch, size, height) => { let r = 0; for (let yy = y; yy + size <= y + h; yy += pitch * 0.87, r++) for (let xx = x + (r % 2) * pitch / 2; xx + size <= x + w; xx += pitch) rect(xx, yy, size, size, 0.01, height) }
  const text = (s, x, y, size, font, room) => { form.font = `500 ${size}px ${font}`; const w = form.measureText(s).width; const f = Math.min(1, room / w); form.font = `500 ${size * f}px ${font}`; form.textBaseline = 'middle'; form.globalCompositeOperation = 'lighter'; form.fillStyle = 'rgb(0,0,255)'; form.fillText(s, x, y); form.globalCompositeOperation = 'source-over' }
  const ears = (x, y, w, h) => { rect(x, y, w, h, 0.16, 0.40, 0.35); for (const s of [x + 13, x + w - 13]) { screw(s, y + 10); if (h > 60) screw(s, y + h - 10) } }
  const port = (x, y, w, h) => { panel(x, y, w, h, 0.30, 0.60, 0.62, 0.8, 1); rect(x + 2, y + 2, w - 4, h - 4, 0.0, 0.05); rect(x + w * 0.3, y + h - 4, w * 0.4, 2, 0.0, 0.05) }

  const draw = {
    patch(x, y, w, h) {
      ears(x, y, w, h); panel(x + 28, y + 2, w - 56, h - 4, 0.11, 0.35, 0.55)
      for (let k = 0; k < 24; k++) { const px = x + w / 2 - 288 + k * (576 / 23) - 10; port(px, y + 20, 20, 21); rect(px + 3, y + 10, 14, 4, 0.55, 0.56) }
    },
    brush(x, y, w, h) {
      ears(x, y, w, h); panel(x + 28, y + 2, w - 56, h - 4, 0.09, 0.35, 0.55); panel(x + 60, y + 14, w - 120, h - 28, 0.02, 0.55, 0.15)
      for (let k = 0; k < 182; k++) rect(x + 64 + k * 3, y + 16, 1.4, h - 32, 0.03 + rand() * 0.06, 0.2 + rand() * 0.25)
    },
    switch(x, y, w, h) {
      ears(x, y, w, h); panel(x + 28, y + 2, w - 56, h - 4, 0.14, 0.35, 0.58, 0.2)
      for (let k = 0; k < 4; k++) { port(x + 40 + k * 28, y + 14, 25, 18); lamp(x + 47 + k * 28, y + 38, 10, 4, k < 2 ? 'steady' : 'net') }
      for (let k = 0; k < 24; k++) for (let r = 0; r < 2; r++) { const px = x + 158 + k * 18.9 + Math.floor(k / 6) * 9; port(px, y + 8 + r * 19, 18, 17); if (rand() < 0.8) lamp(px + 5, r ? y + h - 7 : y + 4, 8, 3, 'net') }
    },
    server(x, y, w, h, label, i) {
      ears(x, y, w, h); panel(x + 28, y + 2, w - 56, h - 4, 0.13, 0.35, 0.55, 0.2)
      holes(x + 40, y + 7, w - 80, 9, 6, 3.4, 0.2)
      const from = label ? 386 : 74 // drives fill the whole front where there is no name to show
      if (label) { panel(x + 38, y + 22, 338, h - 34, 0.06, 0.55, 0.46, 0.55, 2); text(label, x + 54, y + 24 + (h - 34) / 2, 32, '"Geist Mono", monospace', 290) }
      lamp(x + from - 27, y + 36, 8, 8, 'steady'); lamp(x + from - 27, y + h - 36, 8, 8, 'disk')
      if (i % 4 === 3) { // closed front: a grille, and a row of ports
        panel(x + from, y + 22, w - 38 - from, h - 34, 0.10, 0.55, 0.70, 0.3); holes(x + from + 10, y + 30, w - 116 - from, h - 50, 8, 5.4, 0.12)
        for (let k = 0; k < 2; k++) port(x + w - 92, y + 32 + k * 26, 42, 17); return
      }
      const bays = label ? 8 : 18; const bw = (w - 38 - from) / bays
      for (let k = 0; k < bays; k++) {
        const bx = x + from + k * bw; const top = y + 22; const bh = h - 34
        rect(bx, top, bw, bh, 0.01, 0.10); panel(bx + 2, top + 1, bw - 4, bh - 2, 0.20, 0.45, 0.72, 0.35)
        holes(bx + 7, top + 16, bw - 14, bh - 40, 6, 3.6, 0.25); panel(bx + 6, top + bh - 20, bw - 12, 13, 0.46, 0.72, 0.98, 0.7, 2)
        if (rand() < 0.86) lamp(bx + bw / 2 - 5, top + 6, 10, 4, 'disk')
      }
    },
    storage(x, y, w, h) {
      ears(x, y, w, h); const cw = (w - 60) / 4; const rh = (h - 6) / 3
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        const bx = x + 30 + c * cw; const by = y + 3 + r * rh; rect(bx, by, cw, rh, 0.01, 0.10); panel(bx + 2, by + 2, cw - 4, rh - 4, 0.17, 0.45, 0.74, 0.3)
        holes(bx + 12, by + 12, cw - 62, rh - 24, 7, 4.4, 0.22); panel(bx + cw - 42, by + 8, 14, rh - 16, 0.44, 0.74, 1, 0.7); lamp(bx + cw - 18, by + 12, 6, 6, 'steady'); lamp(bx + cw - 18, by + rh - 18, 6, 6, 'disk')
      }
    },
    power(x, y, w, h) {
      ears(x, y, w, h); panel(x + 28, y + 2, w - 56, h - 4, 0.10, 0.35, 0.60, 0.1, 5)
      for (const s of [x + 48, x + w - 248]) for (let k = 0; k < 9; k++) panel(s, y + 18 + k * 8.6, 200, 4.6, 0.01, 0.5, 0.1, 0, 1)
      panel(x + w / 2 - 84, y + 24, 168, h - 48, 0.02, 0.60, 0.40, 0.9)
      for (let k = 0; k < 10; k++) { if (k < 9) lamp(x + w / 2 - 66 + k * 13.4, y + h / 2 - 12, 8, 24, 'steady'); else rect(x + w / 2 - 66 + k * 13.4, y + h / 2 - 12, 8, 24, 0.12, 0.45) }
    },
  }
  rect(0, 0, ...SHEET, 0.02, 0.3)
  for (let c = 0; c < NAMED + 2; c++) {
    const x = c * COL; const rack = racks[c]; const w = PLATE * PPM; const h = SIGN[1] * PPM
    panel(x, 0, w, h, 0.09, 0.4, 0.5, 0.3)
    if (rack) text(rack.title, x + 34, h / 2 + 4, 84, 'Geist, system-ui, sans-serif', 640); else holes(x + 40, 26, w - 80, h - 52, 11, 7, 0.15)
    for (const u of PLACED[rack ? 0 : c - NAMED + 1]) draw[u.kind](x + 12, row(u), WIDE * PPM, u.h * PPM, rack?.items[u.i], u.i)
  }
  return [look, form].map((g) => { const t = new THREE.CanvasTexture(g.canvas); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t })
}

const f = (n) => (Number.isInteger(n) ? `${n}.` : `${+n.toFixed(5)}`)
/** Needs p, N, V and the light helpers from room.js. */
export const RACK_GLSL = /* glsl */ `
uniform sampler2D uLook, uForm;
const vec2 SHEET=vec2(${f(SHEET[0] / PPM)},${f(SHEET[1] / PPM)}); const float SIGN_V=${f(1 - (SIGN[1] * PPM + 3) / SHEET[1])}, FIBER=${f(FIBER)}, FACE=${f(face)};
float rackAt(float j){ return (j-${f((ROOM.racks - 1) / 2)})*${f(ROOM.pitch)}; }
float isOpen(float j){ return (1.-smoothstep(.4,.6,abs(j-uSlot)))*uSlotMix; }
// Lay the drawn height over the flat face. Returns the new normal; cave is how deep in a hollow the point sits
vec3 relief(vec2 uv, out float cave, out vec4 form){
  vec2 d=max(fwidth(uv)*.7,vec2(.0016)/SHEET); form=texture2D(uForm,uv);
  cave=1.; if(uClipY>-1.) return vec3(0.,0.,1.); // the floor's reflection is too soft to show it
  float x=texture2D(uForm,uv+vec2(d.x,0.)).r-texture2D(uForm,uv-vec2(d.x,0.)).r, y=texture2D(uForm,uv+vec2(0.,d.y)).r-texture2D(uForm,uv-vec2(0.,d.y)).r;
  cave=clamp(1.-(textureLod(uForm,uv,4.).r-form.r)*2.6,.18,1.12);
  return normalize(vec3(-vec2(x,y)*.016/(2.*d*SHEET),1.));
}
// What a rack part gets from the strand climbing beside it, the lamp over the open rack, and the roof lights and floor it mirrors
vec3 rackLight(vec3 p, vec3 n, vec3 V, vec3 alb, float metal, float j){
  float open=isOpen(j), x0=rackAt(j); vec3 warm=vec3(1.,.46,.12), c=vec3(0.);
  vec2 l=vec2(x0+FIBER,FACE-.02)-p.xz; float r=length(l), far=smoothstep(2.62,2.36,p.y), side=max(dot(n.xz,l/r),0.);
  float on=mix(.30,1.,smoothstep(34.,38.,uHead))*mix(.55,1.6,open); c+=warm*alb*side/(r+.07)*far*on*1.1;
  vec3 L=vec3(x0+.7,3.7,FACE+2.6)-p; float d2=dot(L,L); L/=sqrt(d2); float pool=(1.-smoothstep(.62,1.15,abs(p.x-x0)))*open*mix(.16,1.,smoothstep(2.36,2.24,p.y))*mix(.45,1.,smoothstep(.56,.52,abs(p.x-x0)));
  float nl=max(dot(n,L),0.); vec3 h=normalize(L+V); c+=vec3(1.,.90,.78)*pool*(alb*nl*9.5+mix(.10,.55,metal)*pow(max(dot(n,h),0.),48.)*nl*2.4)/(1.+d2*.35);
  vec3 R=reflect(-V,n); float f=mix(.05,.42,metal); f+=(1.-f)*pow(1.-max(dot(n,V),0.),5.)*.6;
  if(R.y>.03){ vec2 q=p.xz+R.xz*(HI-p.y)/R.y; c+=COOL*f*.85*bx(q.y,-3.7,-1.6,.5)*bx(abs(q.x),.4,5.2,.4)*uOn; }
  if(R.y<-.03){ vec2 q=p.xz-R.xz*p.y/R.y; c+=warm*f*mix(.16,.95,open)*exp(-abs(q.x-x0-FIBER)*1.3)*smoothstep(FACE-.1,FACE+.5,q.y)*exp(-max(q.y-FACE,0.)*.45)*uPower; }
  return c;
}
`
