// A GPU particle simulation. Particles hold a shape inside one chamber of the tower, drip onto its
// deck and climb back, and on a change run through the tower's core to form the next shape.
import * as THREE from 'three'
import { AIR, NOISE } from './glsl.js'
import { OPEN } from './layout.js'

const QUAD = /* glsl */ `out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`

const TURN = /* glsl */ `
uniform vec4 uPoseA, uPoseB; uniform float uAzA, uAzB; // yaw, reel spin, scale, pitch toward the viewer; then the side it is seen from
vec3 turn(vec3 p, vec4 pose, float spins, float az){
  float a=pose.y*spins; float c=cos(a), s=sin(a); p.xy=mat2(c,s,-s,c)*p.xy;
  c=cos(pose.x); s=sin(pose.x); p.xz=mat2(c,-s,s,c)*p.xz;
  c=cos(pose.w); s=sin(pose.w); p.yz=mat2(c,s,-s,c)*p.yz;
  c=cos(az); s=sin(az); p.xz=mat2(c,-s,s,c)*p.xz; return p; }
`

const SIM = /* glsl */ `
precision highp float; precision highp int;
#define OPEN_H ${(OPEN - 0.02).toFixed(2)}
layout(location=0) out vec4 oPos; layout(location=1) out vec4 oVel;
uniform sampler2D tPos, tVel, tA, tB, tNA, tNB;
uniform float uGen, uSince, uDt, uTime, uDrip, uPull; uniform uint uTick; uniform vec3 uFocusA, uFocus, uRayO, uRayD; uniform float uShaft; uniform vec4 uPush; // xyz push, w strength
${NOISE}${TURN}
// The drip compares against odds near 1e-4 per frame, finer than a float hash can
// resolve, so it draws from an integer one. Otherwise fast displays drip more.
float roll(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; return float(v.x>>8u)*5.9604645e-8; }
vec3 swirl(vec3 p){
  float e=.35; float t=uTime*.25;
  vec3 a=vec3(vn3(p+vec3(0,e,t)),vn3(p.yzx+vec3(0,e,t)+9.),vn3(p.zxy+vec3(0,e,t)+21.));
  vec3 b=vec3(vn3(p+vec3(e,0,t)),vn3(p.yzx+vec3(e,0,t)+9.),vn3(p.zxy+vec3(e,0,t)+21.));
  return (a-b)*2.;
}
void main(){
  ivec2 ij=ivec2(gl_FragCoord.xy);
  vec4 P=texelFetch(tPos,ij,0), V=texelFetch(tVel,ij,0);
  float id=h21(vec2(ij)+.5), id2=h21(vec2(ij.yx)*1.7+4.2);
  bool stale=V.w<uGen-.5;
  vec4 T=stale?texelFetch(tA,ij,0):texelFetch(tB,ij,0);
  vec4 pose=stale?uPoseA:uPoseB;
  float spins=(stale?texelFetch(tNA,ij,0):texelFetch(tNB,ij,0)).a;
  vec3 home=stale?uFocusA:uFocus;
  vec3 goal=turn(T.xyz,pose,spins,stale?uAzA:uAzB)*pose.z+home;
  vec3 p=P.xyz, v=V.xyz; float gen=V.w, fall=P.w; float dt=uDt;
  float luck=roll(uvec3(uvec2(ij),uTick)); float deck=uFocus.y-OPEN_H;

  float delay=.05+.60*id*id+.40*(1.-clamp((T.y+2.2)/4.4,0.,1.));
  if(stale&&uSince>delay){ // Let go of the old shape and head for the new one
    gen=uGen; v+=vec3(id-.5,.4*id2,id2-.5)*1.4;
    fall=uShaft>.5&&p.y>uFocus.y+3.?2.:0.; stale=false;
    T=texelFetch(tB,ij,0); goal=turn(T.xyz,uPoseB,texelFetch(tNB,ij,0).a,uAzB)*uPoseB.z+uFocus;
  }
  if(fall>.5){
    v.y-=(fall>1.5?15.:8.5)*dt; v.xz*=1.-1.2*dt; v+=swirl(p*.8)*1.2*dt;
    if(fall>1.5){ // Down the core to a lower chamber
      float r=length(p.xz); if(r>.35+.45*id2) v.xz-=p.xz/r*min(r,2.4)*17.*dt; v.xz*=exp(-dt*2.6);
      if(p.y<uFocus.y+2.3-1.6*id2){ fall=0.; v.y*=.35; }
    } else if(p.y<deck+.02){ // A drip: land on the deck, circle in, climb back
      float a=id*6.2832+uTime, r=.15+.95*sqrt(id2);
      p=vec3(cos(a)*r+uFocus.x,deck+.02,sin(a)*r+uFocus.z); v=vec3(-sin(a)*.9,1.8+2.6*id,cos(a)*.9); fall=0.; gen=uGen;
    }
  } else {
    // From below, climb the core first
    if(uShaft>.5&&!stale&&p.y<uFocus.y-2.7&&length(p.xz)<7.){ float a=id*6.2832+p.y*.9-uTime*2.; goal=vec3(cos(a)*(.18+.5*id2),uFocus.y-1.4,sin(a)*(.18+.5*id2)); }
    vec3 d=goal-p; float L=length(d);
    if(!stale&&L<.12&&luck<uDrip*dt*(.4+1.6*smoothstep(.8,-1.8,T.y))) fall=1.;
    vec3 acc=d*22.*uPull; float m=length(acc); float cap=mix(24.,9.,smoothstep(.6,3.,L))+max(L-3.5,0.)*4.6; acc*=min(1.,cap*(.75+.5*id2)/max(m,1e-4));
    v+=acc*dt; v+=swirl(p*.9+id*.4)*min(L,1.6)*7.*dt;
    v*=exp(-dt*mix(6.5,2.6,smoothstep(.1,1.6,L)));
  }
  if(uPush.w>.001){
    vec3 w=p-uRayO; vec3 off=w-uRayD*dot(w,uRayD); float r=length(off);
    float k=exp(-r*r*5.5)*uPush.w; v+=(normalize(off+1e-4)*9.+uPush.xyz*7.)*k*dt*(.4+id);
  }
  p+=v*dt;
  oPos=vec4(p,fall); oVel=vec4(v,gen);
}
`

const VERT = /* glsl */ `
precision highp int;
uniform sampler2D tPos, tVel, tA, tB, tNA, tNB; uniform int uSize; uniform float uGen, uPx, uBead, uShow, uSweep, uSweepOn;
varying vec3 vC, vN, vP; varying float vGlow, vSpr;
${TURN}
void main(){
  ivec2 ij=ivec2(gl_VertexID%uSize,gl_VertexID/uSize);
  vec4 P=texelFetch(tPos,ij,0), V=texelFetch(tVel,ij,0);
  bool stale=V.w<uGen-.5;
  vec4 T=stale?texelFetch(tA,ij,0):texelFetch(tB,ij,0); vec4 N=stale?texelFetch(tNA,ij,0):texelFetch(tNB,ij,0);
  float k=T.w; vC=vec3(floor(k/65536.),mod(floor(k/256.),256.),mod(k,256.))/255.; vC*=vC;
  vN=turn(N.xyz*2.-1.,stale?uPoseA:uPoseB,N.a,stale?uAzA:uAzB); vP=P.xyz;
  float sp=length(V.xyz); float loose=clamp(sp*.45-.15,0.,1.);
  vC=mix(vC,vec3(1.,.42,.075),loose*.85); vGlow=loose; vSpr=smoothstep(.5,2.5,sp);
  float band=exp(-pow((T.y-uSweep)*9.,2.))*uSweepOn*(stale?0.:1.); vC=mix(vC,vec3(1.,.80,.08)*(.25+vC.b*2.2),band); vGlow+=band*1.2;
  vec4 mv=viewMatrix*vec4(P.xyz,1.); gl_Position=projectionMatrix*mv;
  float r=fract(float(gl_VertexID)*.61803);
  gl_PointSize=max(1.,uPx*uBead*(.65+.7*r)*(1.-.35*vSpr)/-mv.z);
  if(uShow<r*.98+.001) gl_Position=vec4(2.,2.,2.,1.);
}
`
const FRAG = /* glsl */ `
precision highp float; varying vec3 vC, vN, vP; varying float vGlow, vSpr; uniform float uGlowAll; uniform vec3 uKeyDir, uRimDir; ${NOISE}${AIR}
void main(){
  if(vP.y<uClipY) discard;
  vec2 q=gl_PointCoord*2.-1.; float r2=dot(q,q); if(r2>1.) discard;
  vec3 V=normalize(cameraPosition-vP);
  vec3 R=normalize(cross(vec3(0,1,0),V)), U=cross(V,R);
  vec3 bead=normalize(R*q.x-U*q.y+V*sqrt(1.-r2));
  vec3 N=normalize(normalize(vN+1e-4)*1.25+bead);
  if(dot(N,V)<0.) N=reflect(N,V);
  float key=max(dot(N,uKeyDir),0.), rim=max(dot(N,uRimDir),0.), under=.5-.5*N.y;
  vec3 c=vC*(vec3(1.,.92,.82)*key*key*1.55+vec3(.24,.040,.018)*under+.04)+(vC*.7+.12)*vec3(1.5,.30,.045)*rim*rim*1.5;
  c+=vC*vGlow*.75; c+=pow(max(dot(N,normalize(uKeyDir+V)),0.),40.)*.35*(.2+vC);
  c=fogged(c*uGlowAll,vP,cameraPosition);
  gl_FragColor=vec4(c,1.);
}
`

export function createFountain({ renderer, size, uniforms, shapes }) {
  const float = renderer.extensions.has('EXT_color_buffer_float')
  const type = float ? THREE.FloatType : THREE.HalfFloatType
  const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: false }
  const rt = () => new THREE.WebGLRenderTarget(size, size, { ...near, type, format: THREE.RGBAFormat, count: 2 })
  let read = rt(); let write = rt()
  const dataTex = (arr, t) => { const x = new THREE.DataTexture(arr, size, size, THREE.RGBAFormat, t); x.minFilter = x.magFilter = THREE.NearestFilter; x.needsUpdate = true; return x }
  const targets = shapes.map((s) => ({ pos: dataTex(s.pos, THREE.FloatType), nor: dataTex(s.nor, THREE.UnsignedByteType) }))

  const shared = {
    tPos: { value: null }, tVel: { value: null }, tA: { value: targets[0].pos }, tB: { value: targets[0].pos }, tNA: { value: targets[0].nor }, tNB: { value: targets[0].nor },
    uGen: { value: 0 }, uPoseA: { value: new THREE.Vector4(0, 0, 1, 0) }, uPoseB: { value: new THREE.Vector4(0, 0, 1, 0) }, uAzA: { value: 0 }, uAzB: { value: 0 },
  }
  const sim = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: QUAD, fragmentShader: SIM, depthTest: false, depthWrite: false,
    uniforms: { ...shared, uSince: { value: 0 }, uDt: { value: 0 }, uTick: { value: 0 }, uTime: uniforms.uTime, uDrip: { value: 0.02 }, uPull: { value: 1 }, uFocusA: { value: new THREE.Vector3() }, uFocus: { value: new THREE.Vector3() }, uShaft: { value: 1 }, uRayO: { value: new THREE.Vector3() }, uRayD: { value: new THREE.Vector3(0, 0, -1) }, uPush: { value: new THREE.Vector4() } },
  })
  const scene = new THREE.Scene(); const cam = new THREE.Camera()
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sim); quad.frustumCulled = false; scene.add(quad)

  { // Everything starts at the foot of the core, waiting.
    const n = size * size; const p = new Float32Array(n * 4); const v = new Float32Array(n * 4)
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283; const r = Math.sqrt(Math.random()) * 0.9; p.set([Math.cos(a) * r, 0.4 + 0.8 * Math.random(), Math.sin(a) * r, 0], i * 4) }
    const init = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD, depthTest: false, depthWrite: false, uniforms: { a: { value: dataTex(p, THREE.FloatType) }, b: { value: dataTex(v, THREE.FloatType) } }, fragmentShader: `precision highp float; layout(location=0) out vec4 x; layout(location=1) out vec4 y; uniform sampler2D a,b; void main(){ ivec2 i=ivec2(gl_FragCoord.xy); x=texelFetch(a,i,0); y=texelFetch(b,i,0); }` })
    quad.material = init; renderer.setRenderTarget(read); renderer.render(scene, cam); renderer.setRenderTarget(null); quad.material = sim; init.dispose()
  }

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(size * size * 3), 3))
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: { ...uniforms, ...shared, uSize: { value: size }, uBead: { value: 0.030 * Math.sqrt(320 / size) }, uShow: { value: 1 }, uKeyDir: { value: new THREE.Vector3(0.5, 0.7, 0.5) }, uRimDir: { value: new THREE.Vector3(-0.5, -0.3, -0.7) }, uSweep: { value: 0 }, uSweepOn: { value: 0 }, uGlowAll: { value: 1 } },
  })
  const points = new THREE.Points(g, mat); points.frustumCulled = false

  let current = 0; let changedAt = -10; let clock = 0
  return {
    points,
    uniforms: sim.uniforms, look: mat.uniforms, pose: shared.uPoseB.value,
    get current() { return current },
    get count() { return targets.length },
    get since() { return clock - changedAt },
    /** Where shape 0 stands before anything has moved. */
    place(focus, az) { sim.uniforms.uFocus.value.set(...focus); sim.uniforms.uFocusA.value.set(...focus); shared.uAzA.value = shared.uAzB.value = az },
    /** Let go, travel, and gather again as shape i at another place. */
    show(i, focus, az, shaft) {
      if (i === current) return
      sim.uniforms.uFocusA.value.copy(sim.uniforms.uFocus.value); sim.uniforms.uFocus.value.set(...focus); sim.uniforms.uShaft.value = shaft ? 1 : 0
      shared.uAzA.value = shared.uAzB.value; shared.uAzB.value = az
      shared.tA.value = targets[current].pos; shared.tNA.value = targets[current].nor
      shared.uPoseA.value.copy(shared.uPoseB.value)
      shared.tB.value = targets[i].pos; shared.tNB.value = targets[i].nor
      shared.uGen.value += 1; current = i; changedAt = clock
    },
    step(dt) {
      clock += dt; sim.uniforms.uTick.value = (sim.uniforms.uTick.value + 1) >>> 0
      sim.uniforms.uSince.value = clock - changedAt; sim.uniforms.uDt.value = dt
      shared.tPos.value = read.textures[0]; shared.tVel.value = read.textures[1]
      renderer.setRenderTarget(write); renderer.render(scene, cam); renderer.setRenderTarget(null)
      ;[read, write] = [write, read]
      shared.tPos.value = read.textures[0]; shared.tVel.value = read.textures[1]
    },
  }
}
