// The tower: laced legs, four open chambers on square decks, and the radio gear on top.
import * as THREE from 'three'
import { AIR, NOISE } from './glsl.js'
import { add, Builder, CORNERS, K, len, mix, sub, unit } from './builder.js'
import { BASE, cyl, HALF, OPEN, PODIUM, rng, TAU, tierY, TOP } from './layout.js'

const halfAt = (y) => (y < tierY(3) - OPEN ? 5.3 + (HALF - 5.3) * Math.pow(Math.max(0, y) / (tierY(3) - OPEN), 0.78) : HALF)

function build() {
  const b = new Builder(); const rand = rng(41)
  const corner = (k, y, d = 0) => { const h = halfAt(y) + d; return [CORNERS[k][0] * h, y, CORNERS[k][1] * h] }

  // Legs: four chords laced together, so they read as structure up close
  const stops = [PODIUM, 1.8, 3.5, 5.2]; for (let i = 3; i >= 0; i--) stops.push(tierY(i) - OPEN, tierY(i) + OPEN)
  for (let k = 0; k < 4; k++) {
    for (let s = 0; s < stops.length - 1; s++) {
      const [y0, y1] = [stops[s], stops[s + 1]]
      for (const [i, j] of CORNERS) { const o = [i * 0.19, 0, j * 0.19]; b.beam(add(corner(k, y0), o), add(corner(k, y1), o), 0.095) }
      const n = Math.round((y1 - y0) / 0.46)
      for (let q = 0; q < n; q++) {
        const a = corner(k, y0 + ((y1 - y0) * q) / n); const c = corner(k, y0 + ((y1 - y0) * (q + 1)) / n)
        for (let f = 0; f < 4; f++) {
          const p = CORNERS[f]; const r = CORNERS[(f + 1) % 4]; const [m0, m1] = q % 2 ? [p, r] : [r, p]
          b.beam(add(a, [m0[0] * 0.19, 0, m0[1] * 0.19]), add(c, [m1[0] * 0.19, 0, m1[1] * 0.19]), 0.034)
        }
      }
    }
  }
  const face = (k, y, t) => mix(corner(k, y), corner((k + 1) % 4, y), t)
  const brace = (k, y0, y1, cells, w) => {
    for (let c = 0; c < cells; c++) { const [s, e] = [c / cells, (c + 1) / cells]; b.beam(face(k, y0, s), face(k, y1, e), w); b.beam(face(k, y0, e), face(k, y1, s), w) }
    for (let c = 1; c < cells; c++) b.beam(face(k, y0, c / cells), face(k, y1, c / cells), w * 0.8)
  }
  for (let k = 0; k < 4; k++) {
    // Base
    for (const y of [3.5, tierY(3) - OPEN - 0.25]) b.beam(face(k, y, 0), face(k, y, 1), 0.17)
    brace(k, PODIUM, 3.5, 1, 0.13); brace(k, 3.5, tierY(3) - OPEN - 0.25, 2, 0.1)
    // Between chambers
    for (let i = 0; i < 4; i++) {
      const y0 = tierY(i) + OPEN; const y1 = i ? tierY(i - 1) - OPEN : y0
      if (!i) continue
      b.beam(face(k, y0 + 0.12, 0), face(k, y0 + 0.12, 1), 0.16); b.beam(face(k, y1 - 0.24, 0), face(k, y1 - 0.24, 1), 0.16)
      brace(k, y0 + 0.12, y1 - 0.24, 3, 0.075)
    }
    // Handrail round each chamber deck
    for (let i = 0; i < 4; i++) { const y = tierY(i) - OPEN; for (const [h, w] of [[0.5, 0.03], [0.92, 0.045]]) b.beam(add(face(k, y, 0), [0, h, 0]), add(face(k, y, 1), [0, h, 0]), w) ; for (let q = 1; q < 6; q++) b.beam(face(k, y, q / 6), add(face(k, y, q / 6), [0, 0.92, 0]), 0.03) }
  }

  // Decks: floor and ceiling of every chamber
  for (let i = 0; i < 4; i++) { b.square(3.35, 0.95, tierY(i) - OPEN, 0.16, i); b.square(3.35, 0.95, tierY(i) + OPEN + 0.16, 0.16, i) }
  b.square(BASE[0], 0.95, PODIUM, PODIUM, 9); b.square(BASE[1], BASE[0] - 0.2, PODIUM * 0.5, PODIUM * 0.5, 9)

  // Services running up the legs
  for (let q = 0; q < 4; q++) { const o = [-0.42 - q * 0.075, 0, -0.42]; let run = 0; for (let s = 0; s < stops.length - 1; s++) { const p0 = add(corner(0, stops[s]), o); const p1 = add(corner(0, stops[s + 1]), o); b.beam(p0, p1, 0.04, K.CABLE, 20 + q, 0.04, run); run += len(sub(p1, p0)) } }
  { const o = [0.44, 0, 0.44]; for (let s = 0; s < stops.length - 1; s++) for (const x of [0, 0.36]) b.beam(add(corner(2, stops[s]), add(o, [x, 0, 0])), add(corner(2, stops[s + 1]), add(o, [x, 0, 0])), 0.035)
    for (let y = 1; y < TOP; y += 0.38) { const p = add(corner(2, y), o); b.beam(p, add(p, [0.36, 0, 0]), 0.022) } }

  // Radio gear: drums in the service levels, panels and a spire on top
  for (let i = 1; i < 4; i++) for (let q = 0; q < 3; q++) {
    const k = Math.floor(rand() * 4); const y = tierY(i) + OPEN + 0.9 + rand() * 1.5; const a = Math.atan2(CORNERS[k][0], CORNERS[k][1]) + (rand() - 0.5) * 1.1
    b.drum(add(corner(k, y, 0.28), cyl(a, 0.34, 0)), cyl(a, 1, 0), 0.42 + rand() * 0.34, 0.32)
  }
  const head = [[TOP + 0.16, HALF], [TOP + 2.3, 1.95], [TOP + 4.1, 1.15], [TOP + 5.6, 0.5]]
  for (let s = 0; s < 3; s++) for (let k = 0; k < 4; k++) {
    const at = (l, q) => [CORNERS[q % 4][0] * head[l][1], head[l][0], CORNERS[q % 4][1] * head[l][1]]
    b.beam(at(s, k), at(s + 1, k), 0.15); b.beam(at(s, k), at(s + 1, k + 1), 0.07); b.beam(at(s, k + 1), at(s + 1, k), 0.07); b.beam(at(s + 1, k), at(s + 1, k + 1), 0.09)
  }
  for (const [x, z] of CORNERS) b.beam([x * 0.5, TOP + 5.6, z * 0.5], [x * 0.07, TOP + 13, z * 0.07], 0.06)
  for (let y = 0; y < 7; y++) { const h = 0.5 - (y / 7.4) * 0.43; for (let k = 0; k < 4; k++) { const [p, r] = [CORNERS[k], CORNERS[(k + 1) % 4]]; b.beam([p[0] * h, TOP + 5.6 + y, p[1] * h], [r[0] * h, TOP + 6.6 + y, r[1] * h], 0.03) } }
  b.box([0, TOP + 13, 0], [0, 0, 1], 0.2, 0.34, 0.2, K.LAMP, K.LAMP, 0)
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.2; b.box(cyl(a, 2.5, TOP + 1.3), cyl(a, 1, 0), 0.36, 2.1, 0.16, K.CASE); b.beam(cyl(a, 1.4, TOP + 2.1), cyl(a, 2.5, TOP + 2.1), 0.05) }
  for (let q = 0; q < 4; q++) { const a = q * 1.7 + 0.5; b.drum(cyl(a, 1.7, TOP + 3.4 + (q % 2) * 1.1), cyl(a, 1, 0), 0.62, 0.36) }
  for (let i = 0; i < 4; i++) for (const [x, z] of CORNERS) b.box([x * 3.28, tierY(i) - OPEN, z * 3.28], unit([x, 0, z]), 0.07, 0.12, 0.07, K.LAMP, K.LAMP, 1)

  return b
}

const VERT = /* glsl */ `
attribute vec2 aUv; attribute vec3 aInfo;
varying vec3 vP, vN; varying vec2 vUv; varying float vHalf; flat varying int vKind; flat varying float vAux;
void main(){ vP=position; vN=normal; vUv=aUv; vHalf=aInfo.x; vKind=int(aInfo.y+.5); vAux=aInfo.z; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }
`
const FRAG = /* glsl */ `
precision highp float; precision highp int;
varying vec3 vP, vN; varying vec2 vUv; varying float vHalf; flat varying int vKind; flat varying float vAux;
${NOISE}${AIR}
void main(){
  if(vP.y<uClipY) discard;
  vec3 V=normalize(cameraPosition-vP); vec3 N=normalize(vN); if(dot(N,V)<0.) N=-N;
  float grit=vn3(vP*vec3(5.,2.,5.));
  float wake=mix(.36,1.,smoothstep(uFront+3.,uFront-3.,vP.y)); float lit=mix(.07,1.,smoothstep(uFront+1.2,uFront-1.2,vP.y+(vn3(vP*.8)-.5)*3.))*(.25+.75*uPower);
  vec3 alb=vec3(.068,.018,.014)*(.45+.95*grit), emi=vec3(0.); float edge=0., burnable=1., gloss=1.;

  // Light: the core running up the axis, the sculpture, and a low red sky
  vec3 ax=vec3(-vP.x,0.,-vP.z); float ar=length(ax); ax/=max(ar,.01);
  float gap=1.-min(uCore.w,1.)*exp(-pow((vP.y-uCore.y)/2.7,4.));
  vec3 L=vec3(1.,.27,.055)*max(dot(N,ax)*.95+.05,0.)*5.6/(1.+ar*ar*.34)*(.35+.65*gap)*uPower;
  vec3 cd=uCore.xyz-vP; float c2=dot(cd,cd); L+=uTint*(max(dot(N,cd/sqrt(c2)),0.)*.85+.15)*uCore.w*9./(2.+c2*.60);
  L+=vec3(.80,.075,.024)*(.13+.30*max(-N.y,0.)+.35*max(dot(N,normalize(vec3(.6,.1,.7))),0.));
  float fr=pow(1.-abs(dot(N,V)),4.);

  if(vKind==1){
    // One line round the edge, one round the opening
    float s=max(abs(vP.x),abs(vP.z)); float big=step(8.5,vAux); float w=max(fwidth(s),1e-4);
    float d=min(abs(s-mix(1.25,6.1,big)),abs(s-mix(2.52,7.3,big))); float ln=1.-smoothstep(.6,1.6,(d-mix(.008,.02,big))/w);
    float on=big>.5?.45:exp(-pow((vP.y-uHot)/3.6,2.));
    float run=.5+.5*sin(s*5.-uTime*2.4);
    alb*=.24; emi=vec3(1.7,.50,.075)*ln*(.10+on*(.30+.65*run*run))*lit; burnable=.35;
  } else if(vKind==5){
    float s=vUv.y; float h=h11(vAux+3.); float d=fract(s*.16-uTime*(.30+.35*h)*(vAux>=20.?1.4:1.)+h*7.); float p=pow(d,16.);
    alb=vec3(.02); emi=(vec3(.60,.075,.018)*.55+vec3(4.2,1.9,.32)*p)*uPower*lit; burnable=0.;
  } else if(vKind==2){
    float b=vAux<.5?pow(.5+.5*sin(uTime*2.1),6.):.55+.45*sin(uTime*1.3+vP.x*3.+vP.y); emi=vec3(5.,.55,.12)*b*lit; burnable=0.;
  } else {
    float e=(1.-abs(vUv.x))*vHalf, w=fwidth(e); edge=(1.-smoothstep(0.,1.,(e-.004)/max(w*1.1,.007)))*min(1.,vHalf*1.4/max(w,1e-4));
    if(vKind==6){ edge*=.5; alb*=1.1; if(vAux>.5){ alb*=.6; edge*=.3; } }
    if(vAux>.5&&vKind==0) edge*=1.6;
  }

  // Heat: whichever chamber is working burns, and the fire travels when you do
  float band=exp(-pow((vP.y-uHot)/3.5,2.))*uHeat, front=exp(-pow((vP.y-uFront)/1.7,2.))*uFrontOn;
  float heat=max(band,front)*burnable;
  float n=vn3(vP*vec3(.95,.62,.95)+vec3(0.,-uTime*.34,0.))*.62+vn3(vP*2.9+vec3(0.,-uTime*.9,uTime*.2))*.38;
  float burn=smoothstep(1.-heat,1.42-heat,n+.12*edge);

  vec3 col=alb*L*lit+fr*vec3(.60,.050,.016)*lit*gloss*.8;
  col+=vec3(1.30,.105,.022)*edge*wake*(.20+.62*heat)+emi;
  col+=ember(burn*1.05)*step(.001,heat);
  col+=vec3(1.6,.42,.07)*ping(vP.xz)*edge*.6;
  gl_FragColor=vec4(fogged(col,vP,cameraPosition),1.);
}
`

export function createTower({ uniforms }) {
  const b = build()
  const mesh = new THREE.Mesh(b.geometry(), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, uniforms: { ...uniforms } })); mesh.frustumCulled = false
  return { mesh, triangles: b.index.length / 3 }
}
