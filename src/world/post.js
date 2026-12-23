// HDR target, soft bloom, and the final grade.
import * as THREE from 'three'

const VERT = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`
const DOWN = /* glsl */ `
precision highp float; varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
vec3 s(vec2 o){ vec3 c=texture2D(t,vUv+o*px).rgb; c=min(c,vec3(24.)); float l=max(c.r,max(c.g,c.b)); c*=mix(1.,smoothstep(.35,1.6,l)*.9+.1,first); c/=1.+l*.12*first; return c; }
void main(){ vec3 c=s(vec2(0))*4.+s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1))+(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,2))+s(vec2(0,-2)))*.5; gl_FragColor=vec4(c/10.,1.); }`
const UP = /* glsl */ `
precision highp float; varying vec2 vUv; uniform sampler2D t, u; uniform vec2 px; uniform float k;
void main(){ vec3 c=vec3(0.);
  c+=texture2D(t,vUv+px*vec2(-1,1)).rgb+texture2D(t,vUv+px*vec2(1,1)).rgb+texture2D(t,vUv+px*vec2(-1,-1)).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb;
  c+=2.*(texture2D(t,vUv+px*vec2(0,1)).rgb+texture2D(t,vUv+px*vec2(0,-1)).rgb+texture2D(t,vUv+px*vec2(1,0)).rgb+texture2D(t,vUv+px*vec2(-1,0)).rgb);
  c+=4.*texture2D(t,vUv).rgb; gl_FragColor=vec4(texture2D(u,vUv).rgb+c/16.*k,1.); }`
const FINAL = /* glsl */ `
precision highp float; varying vec2 vUv; uniform sampler2D tScene, tBloom, tSoft, tSofter; uniform float uTime, uBlur, uDim, uAspect, uGrain, uBloom; uniform vec2 uRes;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec2 c=vUv-.5; float r=dot(c*vec2(min(uAspect,1.6)/1.6,1.),c);
  vec2 ca=c*r*.0085;
  vec3 s=vec3(texture2D(tScene,vUv+ca).r,texture2D(tScene,vUv).g,texture2D(tScene,vUv-ca).b);
  vec3 soft=mix(texture2D(tSoft,vUv).rgb*.33,texture2D(tSofter,vUv).rgb*.5,.6);
  s=mix(s,soft,uBlur);
  s+=texture2D(tBloom,vUv).rgb*uBloom*(1.-uBlur*.5);
  s*=1.-uDim; s*=1.-smoothstep(.05,.44,r)*.72;
  s=aces(s*1.12);
  s=pow(s,vec3(1./2.2));
  s=mix(s,s*s*(3.-2.*s),.22);
  float n=h(gl_FragCoord.xy+fract(uTime)*vec2(311.,173.))+h(gl_FragCoord.yx+fract(uTime*1.3)*vec2(97.,251.))-1.;
  s+=n*uGrain*(.4+.6*(1.-dot(s,vec3(.33))));
  gl_FragColor=vec4(s,1.);
}`

export function createPost(renderer, uTime) {
  const hdr = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false }
  const LEVELS = 6
  let scene = null; const down = []; const up = []
  const cam = new THREE.Camera(); const stage = new THREE.Scene()
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; stage.add(quad)
  const m = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false })
  const mDown = m(DOWN, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } })
  const mUp = m(UP, { t: { value: null }, u: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } })
  const mEnd = m(FINAL, { tScene: { value: null }, tBloom: { value: null }, tSoft: { value: null }, tSofter: { value: null }, uTime, uBlur: { value: 0 }, uDim: { value: 0 }, uAspect: { value: 1 }, uGrain: { value: 0.026 }, uBloom: { value: 0.12 }, uRes: { value: new THREE.Vector2() } })
  const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(stage, cam) }

  return {
    uniforms: mEnd.uniforms,
    get target() { return scene },
    resize(w, h, samples) {
      scene?.dispose(); down.splice(0).forEach((t) => t.dispose()); up.splice(0).forEach((t) => t.dispose())
      scene = new THREE.WebGLRenderTarget(w, h, { ...hdr, depthBuffer: true, samples })
      let a = w; let b = h
      for (let i = 0; i < LEVELS; i++) {
        a = Math.max(2, a >> 1); b = Math.max(2, b >> 1)
        down.push(new THREE.WebGLRenderTarget(a, b, hdr)); up.push(new THREE.WebGLRenderTarget(a, b, hdr))
      }
      mEnd.uniforms.uAspect.value = w / h; mEnd.uniforms.uRes.value.set(w, h)
    },
    render() {
      let src = scene
      for (let i = 0; i < LEVELS; i++) {
        mDown.uniforms.t.value = src.texture; mDown.uniforms.px.value.set(1 / src.width, 1 / src.height); mDown.uniforms.first.value = i === 0 ? 1 - mEnd.uniforms.uBlur.value : 0
        pass(mDown, down[i]); src = down[i]
      }
      let acc = down[LEVELS - 1]
      for (let i = LEVELS - 2; i >= 0; i--) {
        mUp.uniforms.t.value = acc.texture; mUp.uniforms.u.value = down[i].texture; mUp.uniforms.px.value.set(1 / acc.width, 1 / acc.height); mUp.uniforms.k.value = 1.05
        pass(mUp, up[i]); acc = up[i]
      }
      mEnd.uniforms.tScene.value = scene.texture; mEnd.uniforms.tBloom.value = up[0].texture
      mEnd.uniforms.tSoft.value = up[3].texture; mEnd.uniforms.tSofter.value = up[4].texture
      pass(mEnd, null)
    },
  }
}
