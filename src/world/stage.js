// Owns the renderer, the camera and everything that changes over time.
import * as THREE from 'three'
import { createFountain } from './fountain.js'
import { createLand } from './land.js'
import { cyl, rackX, ROOM, roomAt, TAU, tierAz, tierY } from './layout.js'
import { createPost } from './post.js'
import { createRoom } from './room.js'
import * as SHAPES from './shapes.js'
import { createTower } from './tower.js'

// Layer 0 is seen by the camera and the mirror; layer 1 (the floor, dust) by the camera only.
const NO_MIRROR = 1
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const breathe = () => new Promise((r) => setTimeout(r, 0))

// Light each sculpture throws on the steel around it, and where its label attaches.
const SCULPTURES = [
  { tint: [1.0, 0.74, 0.54], glow: 1.0, anchor: [1.05, 0.95, 0.35], yaw: (t) => Math.sin(t * 0.33) * 0.5, spin: () => 0, sweep: true },
  { tint: [1.0, 0.78, 0.60], glow: 1.0, anchor: [1.70, 0.36, 0.15], yaw: (t) => -0.42 + Math.sin(t * 0.3) * 0.26, spin: () => 0, pitch: 0.05 },
  { tint: [1.0, 0.70, 0.58], glow: 0.95, anchor: [1.63, 0.47, 1.40], yaw: (t) => -0.30 + Math.sin(t * 0.3) * 0.20, spin: () => 0, pitch: 0.16 },
  { tint: [1.0, 0.66, 0.36], glow: 1.1, anchor: [0.72, 1.66, 0.28], yaw: (t) => 0.5 + t * 0.13, spin: () => 0, pitch: 0.42 },
]
const homeOf = (i) => [0, tierY(i), 0]

export async function createStage({ canvas, groups, onProgress, reduced }) {
  const phone = Math.min(innerWidth, innerHeight) < 560 || navigator.maxTouchPoints > 1 && innerWidth < 900
  const quality = phone ? 0.5 : 1
  const size = phone ? 224 : 384

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false })
  renderer.autoClear = false; renderer.info.autoReset = true
  renderer.setClearColor(0x000000, 1)
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  renderer.extensions.get('EXT_color_buffer_float'); renderer.extensions.get('EXT_color_buffer_half_float')

  // ---- Load, with honest progress ------------------------------------------
  let doneBytes = 0
  const files = { fingerprint: 60000 }
  const total = Object.values(files).reduce((a, b) => a + b, 0)
  const step = (v) => onProgress?.(clamp(v))
  const get = async (name) => {
    const res = await fetch(new URL(`../../assets/${name}.bin`, import.meta.url))
    if (!res.ok) throw new Error(`${name}.bin: ${res.status}`)
    const parts = []; const rd = res.body.getReader()
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); doneBytes += value.length; step(0.05 + 0.35 * (doneBytes / total)) }
    return new Uint8Array(await new Blob(parts).arrayBuffer())
  }
  const font = (f) => document.fonts?.load?.(f).catch(() => 0)
  const [print] = await Promise.all([get('fingerprint'), font('500 20px "Geist Mono"'), font('500 80px Geist')])

  const U = {
    uTime: { value: 0 }, uClipY: { value: -99 }, uPower: { value: 0.25 }, uFront: { value: 0 }, uFrontOn: { value: 1 }, uHot: { value: tierY(0) }, uHeat: { value: 0 },
    uReveal: { value: 10 }, uPulse: { value: new THREE.Vector2(0, 0) }, uCore: { value: new THREE.Vector4(0, tierY(0), 0, 0) }, uTint: { value: new THREE.Vector3(...SCULPTURES[0].tint) },
    uMirror: { value: null }, uRes: { value: new THREE.Vector2(1, 1) },
  }
  step(0.44); await breathe()
  const land = createLand({ uniforms: U, quality }); step(0.54); await breathe()
  const tower = createTower({ uniforms: U }); step(0.58); await breathe()
  const room = createRoom({ groups, uniforms: U, quality }); step(0.62); await breathe()
  const shapes = []
  const makers = [() => SHAPES.fingerprint(size, print), () => SHAPES.clapper(size), () => SHAPES.tent(size), () => SHAPES.citadel(size)]
  for (const mk of makers) { shapes.push(mk()); step(0.62 + 0.07 * shapes.length); await breathe() }
  const fountain = createFountain({ renderer, size, uniforms: U, shapes })
  fountain.place(homeOf(0), tierAz(0)); fountain.look.uPx = land.look.uPx
  step(0.95); await breathe()

  const scene = new THREE.Scene()
  scene.add(land.group, tower.mesh, room.group, fountain.points, land.floor, land.dust)
  for (const o of [land.floor, land.dust, room.floor, room.spill, room.city.glow]) o.layers.set(NO_MIRROR)
  const post = createPost(renderer, U.uTime)
  const camera = new THREE.PerspectiveCamera(41, 1, 0.2, 700); camera.layers.enable(NO_MIRROR)
  const mirrorCam = new THREE.PerspectiveCamera(); mirrorCam.matrixAutoUpdate = false; mirrorCam.matrixWorldAutoUpdate = false
  const mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })
  U.uMirror.value = mirror.texture

  // ---- Size ------------------------------------------------------------------
  let W = 1; let H = 1; let scale = 1; let aspect = 1
  const resize = () => {
    const cw = canvas.clientWidth || innerWidth; const ch = canvas.clientHeight || innerHeight
    const cap = phone ? 1.6 : 1.75
    const want = Math.min(devicePixelRatio || 1, cap)
    // Never shade more than about 3.4 megapixels, whatever the screen.
    const dpr = Math.min(want, Math.sqrt(3.4e6 / (cw * ch))) * scale
    W = Math.max(2, Math.round(cw * dpr)); H = Math.max(2, Math.round(ch * dpr)); aspect = cw / ch
    renderer.setPixelRatio(1); renderer.setSize(W, H, false)
    post.resize(W, H, scale > 0.75 && !phone ? 4 : 0)
    mirror.setSize(Math.max(2, W >> 1), Math.max(2, H >> 1))
    U.uRes.value.set(W, H)
  }

  // ---- Camera ----------------------------------------------------------------
  // Views are cylindrical, so moving between them always goes round the tower:
  // [angle, radius, height, look angle, look radius, look height, fov, shift x, shift y, roll]
  // A critically damped spring moves between them.
  const st = { view: 'intro', slot: 0, hold: 0, trip: 0, side: -1, inside: false, out: false, door: 0 } // trip: 0 at the tower, 1 at the racks
  const here = () => camera.position.clone().applyMatrix4(room.look.uInv.value).toArray()
  const tall = () => aspect < 0.8
  // The door slides open ahead of you and shuts behind
  const near2 = () => { const z = here()[2]; return st.view === 'stack' ? !st.inside && st.trip > 0.16 : z < 9 && z > -9 && Math.hypot(...cyl(cur[0], cur[1], 0)) > 20 }
  const via = (c, l, fov, [sx, sy]) => { const p = roomAt(...c); const q = roomAt(...l); return [Math.atan2(p[0], p[2]), Math.hypot(p[0], p[2]), p[1], Math.atan2(q[0], q[2]), Math.hypot(q[0], q[2]), q[1], fov, sx, sy, 0] }
  const VIEWS = {
    intro: () => { const h = st.hold; return tall() ? [0.62 - h * 0.16, 31 - h * 5, 1.5, 0, 0, 15 + h * 3, 62, 0.0, 0.30, -0.05] : [0.62 - h * 0.16, 29 - h * 5, 1.4, 0, 0, 13.2 + h * 3, 56, 0.34, 0, -0.07] },
    work: () => { const i = fountain.current; const y = tierY(i); const a = tierAz(i); return tall() ? [a, 15.2, y + 1.0, a, 0, y - 0.3, 46, 0, 0.10, 0] : [a, 14.4, y + 0.62, a, 0, y - 0.85, 41, -0.20, 0, 0] },
    role: () => { const i = fountain.current; const y = tierY(i); const a = tierAz(i) + 0.22; return [a, 11.2, y + 1.6, a, 0, y - 0.1, 41, tall() ? 0 : 0.2, 0, 0.03] },
    stack: () => {
      // Out along the fiber, square to the door, in, then along the row to one rack
      const x = rackX(ROOM.first + st.slot); const T = tall()
      if (!st.inside) {
        const [hx, hy, hz] = here()
        if (st.trip < 0.40) return via([st.side * 3.4, 4.2, 14], [0, 1.4, 1], 48, T ? [0, 0.12] : [-0.10, 0])
        if (hz > 4 && (Math.abs(hx) > 1 || hy > 2.5)) return via([0, 1.75, 5.2], [0, 1.5, ROOM.face], 50, [0, 0])
        return via([0, 1.7, -0.8], [0, 1.5, ROOM.face], 50, [0, 0])
      }
      return T ? via([x - 0.4, 1.5, 0.5], [x, 1.32, ROOM.face], 52, [0, 0.17]) : via([Math.max(-6.9, x - 1.25), 1.5, -0.15], [x + 0.02, 1.38, ROOM.face], 44, [-0.20, 0])
    },
    // Back out over the street: the server room, the fiber, and the city round them
    about: () => (tall() ? via([-9, 13, 18.5], [0.5, 0, -7], 60, [0, 0.36]) : via([-12, 13, 17.4], [5.4, 1.8, -10], 52, [-0.42, 0])),
  }
  const goalOf = () => {
    // Leave the server room by the door and down the street, not through walls
    if (st.out) { const [x, y, z] = here(); const lined = Math.abs(x) < 1 && y < 2.6; return via([0, 1.75, lined || z > 1.1 ? 15 : 0], [x * 0.6, 1.5, ROOM.face], 48, [0, 0]) }
    return VIEWS[st.view]()
  }
  const near = (a, b) => b + TAU * Math.round((a - b) / TAU) // same direction, by the shorter way round
  const cur = VIEWS.intro(); const vel = cur.map(() => 0)
  const mouse = { x: 0, y: 0, sx: 0, sy: 0, vx: 0, vy: 0, on: 0, seen: false }
  const drag = { on: false, x: 0, yaw: 0, v: 0 }
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z)

  const place = (dt, t) => {
    if (reduced) { st.trip = st.view === 'stack' ? 1 : 0; st.inside = st.trip > 0; st.out = false } else {
      const [hx, hy, hz] = here(); st.inside = Math.abs(hx) < ROOM.half && hy < ROOM.h && hz > -ROOM.back && hz < (st.view !== 'stack' ? 3.4 : st.inside ? 2 : 0.7)
      st.out = st.view !== 'stack' && (st.inside || (st.out && hz < 10.5))
      if (st.view === 'stack' && st.trip === 0) { const d = cur[0] - ROOM.az; st.side = Math.sin(d) >= 0 ? -1 : 1; if (cur[4] < 1) { cur[3] = ROOM.az; vel[3] = 0 } }
      st.trip = clamp(st.trip + (st.view === 'stack' ? dt / 3.0 : -dt / 1.2))
    }
    const goal = goalOf(); goal[0] = near(cur[0], goal[0]); goal[3] = near(goal[0], goal[3])
    if (Math.abs(cur[3] - goal[3]) > Math.PI) cur[3] = near(goal[3], cur[3])
    const w = st.view === 'intro' ? 3 : entered >= 0 && entered < 5 ? 1.15 + entered * 0.27 : st.out ? 3.2 : 2.5
    if (reduced) { goal.forEach((g, i) => { cur[i] = g; vel[i] = 0 }) } else {
      for (let i = 0; i < cur.length; i++) {
        const a = w * w * (goal[i] - cur[i]) - 2 * w * vel[i]
        vel[i] += a * dt; cur[i] += vel[i] * dt
      }
    }
    const k = 1 - Math.exp(-dt * 3)
    mouse.sx += (mouse.x - mouse.sx) * k; mouse.sy += (mouse.y - mouse.sy) * k
    const amp = reduced ? 0 : st.trip > 0.5 ? 0.16 : 0.85
    const bob = reduced ? 0 : 0.07
    const c = cyl(cur[0], cur[1], cur[2]); const l = cyl(cur[3], cur[4], cur[5])
    camera.position.set(c[0], c[1] + Math.sin(t * 0.4) * bob + mouse.sy * amp * 0.5, c[2])
    const look = V3(...l)
    const right = V3().subVectors(look, camera.position).cross(V3(0, 1, 0)).normalize()
    camera.position.addScaledVector(right, mouse.sx * amp + Math.sin(t * 0.23) * bob * 2)
    camera.position.y = Math.max(camera.position.y, 0.5)
    camera.lookAt(look); camera.rotateZ(cur[9])
    camera.fov = cur[6]; camera.aspect = aspect; camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[8] = -cur[7]; camera.projectionMatrix.elements[9] = -cur[8]
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.updateMatrixWorld()
  }
  const FLIP = new THREE.Matrix4().makeScale(1, -1, 1)
  const placeMirror = () => {
    mirrorCam.matrixWorld.multiplyMatrices(FLIP, camera.matrixWorld)
    mirrorCam.matrixWorldInverse.multiplyMatrices(camera.matrixWorldInverse, FLIP)
    mirrorCam.projectionMatrix.copy(camera.projectionMatrix); mirrorCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
  }

  // ---- Light and timeline ----------------------------------------------------
  let entered = -1 // seconds since the gate opened, or -1
  const lv = { hot: tierY(0), heat: 0, core: 0, coreY: tierY(0), slot: 0, cool: 0, on: 0, blur: 0, dim: 0, land: 1 }
  const pulse = { at: -99, k: 0 }
  const ping = (k) => { if (!reduced) { pulse.at = 0; pulse.k = k } }
  const tint = SCULPTURES[0].tint.slice()

  const light = (dt, t) => {
    const e = entered; const i = fountain.current; const v = st.view
    const home = homeOf(i)
    const goal = {
      hot: v === 'stack' || v === 'about' ? tierY(3) : tierY(i), heat: e < 0 ? 0 : v === 'stack' || v === 'about' ? 0.4 : 0.56,
      core: e < 0 ? 0 : v === 'stack' ? 0 : 1, slot: st.trip > 0.55 ? 1 : 0, cool: st.trip > 0.6 ? 1 : 0, on: v === 'stack' ? 1 : 0, blur: v === 'role' ? 1 : 0, dim: v === 'role' ? 0.82 : v === 'about' ? 0.10 : 0, land: v === 'about' ? 0.55 : 1,
    }
    const k = reduced ? 1 : 1 - Math.exp(-dt * 2.4)
    for (const n in goal) lv[n] += (goal[n] - lv[n]) * k
    // The sculpture's light goes out while it travels and comes back as it gathers
    const lit = e < 0 ? 0 : reduced ? 1 : smooth(0.7, 2.1, fountain.since) * smooth(1.6, 3.4, e)
    U.uCore.value.set(home[0], home[1], home[2], lv.core * lit * SCULPTURES[i].glow)
    U.uHot.value = lv.hot; U.uHeat.value = lv.heat * (reduced ? 1 : smooth(1.6, 3.6, e));
    room.look.uSlot.value = ROOM.first + st.slot; room.look.uSlotMix.value = lv.slot; room.city.look.uCity.value = e < 0 ? 0 : reduced ? 1 : smooth(1.4, 4.6, e); st.door += ((near2() ? 1 : 0) - st.door) * (reduced ? 1 : 1 - Math.exp(-dt * (st.out ? 11 : 4.5))); room.look.uDoor.value = st.door
    room.look.uOn.value = 0.22 + 0.78 * lv.on; room.look.uLit.value = e < 0 ? 0 : (0.55 + 0.45 * lv.on) * (reduced ? 1 : smooth(1.2, 3.4, e)); land.look.uCool.value = lv.cool
    // A pulse runs down the fiber ahead of you, and the racks wake in turn as it lands
    st.run = v === 'stack' ? (reduced ? 9 : (st.run ?? 0) + dt) : 0; room.look.uHead.value = st.run ? 2 + st.run * 21 : -20; room.look.uWake.value = v === 'stack' ? smooth(1.4, 3.4, st.run) : 0
    land.look.uLand.value = lv.land; land.look.uRise.value = e < 0 ? 1 : 1 - smooth(0.6, 4.4, e); post.uniforms.uBlur.value = lv.blur; post.uniforms.uDim.value = lv.dim
    for (let q = 0; q < 3; q++) tint[q] += (SCULPTURES[i].tint[q] - tint[q]) * k * 0.5
    U.uTint.value.set(...tint)

    if (e < 0) {
      const idle = 5.6 + Math.sin(t * 0.9) * 0.5
      U.uFront.value += (idle + st.hold * 17 - U.uFront.value) * (1 - Math.exp(-dt * 5)); U.uFrontOn.value = 0.62 + st.hold * 0.3
      U.uPower.value = 0.42 + st.hold * 0.4; U.uReveal.value = 14 + st.hold * 22
    } else {
      U.uFront.value = reduced ? 90 : Math.max(U.uFront.value, 22 + Math.pow(e / 2.7, 1.25) * 40); U.uFrontOn.value = reduced ? 0 : 0.95 * (1 - smooth(2.2, 3.4, e))
      U.uPower.value += (1 - U.uPower.value) * k; U.uReveal.value = reduced ? 400 : Math.max(U.uReveal.value, 30 + Math.pow(e, 1.7) * 26)
    }
    pulse.at += dt
    U.uPulse.value.set(4 + pulse.at * 46, reduced ? 0 : pulse.k * Math.exp(-pulse.at * 0.62))
    fountain.look.uShow.value = e < 0 ? 0 : reduced ? 1 : smooth(0.25, 1.3, e)
  }

  // ---- Sculpture -------------------------------------------------------------
  const pose = (dt, t) => {
    const s = SCULPTURES[fountain.current]
    if (!drag.on) { drag.yaw += drag.v * dt; drag.v *= Math.exp(-dt * 1.6); if (s.yaw(1) !== s.yaw(1.001) && fountain.current !== 3) drag.yaw *= Math.exp(-dt * 0.35) }
    const m = reduced ? 3 : t
    fountain.pose.set(s.yaw(m) + drag.yaw, s.spin(m), tall() ? 0.86 : 1, s.pitch ?? 0)
    const sweep = s.sweep && !reduced && st.view !== 'role' ? 1 : 0
    fountain.look.uSweepOn.value = sweep * smooth(2.2, 3.4, fountain.since)
    fountain.look.uSweep.value = 2.4 - ((t * 0.9) % 6.4)
    { const q = V3(0, 0, 1).applyQuaternion(camera.quaternion); const a = Math.atan2(q.x, q.z); const dir = (x, y, z) => [Math.cos(a) * x + Math.sin(a) * z, y, Math.cos(a) * z - Math.sin(a) * x]; fountain.look.uKeyDir.value.set(...dir(0.50, 0.66, 0.56)); fountain.look.uRimDir.value.set(...dir(-0.62, -0.30, -0.72)) }
    fountain.look.uGlowAll.value = 0.92
    fountain.uniforms.uPull.value = entered < 0 ? 0 : smooth(0.4, 1.3, entered)
    fountain.uniforms.uDrip.value = reduced ? 0 : 0.03
    // Pointer pushes water aside
    const rayable = st.view === 'work'
    mouse.on += ((rayable && mouse.seen ? 1 : 0) - mouse.on) * (1 - Math.exp(-dt * 5))
    const o = fountain.uniforms.uRayO.value.copy(camera.position)
    const d = V3(mouse.x, mouse.y, 0.5).unproject(camera).sub(o).normalize(); fountain.uniforms.uRayD.value.copy(d)
    const right = V3(1, 0, 0).applyQuaternion(camera.quaternion)
    const speed = Math.min(1, Math.hypot(mouse.vx, mouse.vy) * 0.5)
    fountain.uniforms.uPush.value.set(right.x * mouse.vx, mouse.vy, right.z * mouse.vx, mouse.on * (0.12 + speed) * (drag.on ? 0 : 1) * (reduced ? 0 : 1))
    mouse.vx *= Math.exp(-dt * 7); mouse.vy *= Math.exp(-dt * 7)
  }

  // ---- Frame -----------------------------------------------------------------
  let last = 0; let t = 0; let slow = 0; let frames = 0; let running = true; let drop = false; let probe = null
  const dot = new Uint8Array(4); const finish = () => { const gl = renderer.getContext(); renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot) }
  const listeners = []
  const frame = (now) => {
    requestAnimationFrame(frame)
    if (!running) { last = now; return }
    // Resizing wipes the canvas, so it has to happen just before a draw, never after.
    if (drop) { drop = false; scale = Math.max(0.5, scale - 0.18); resize() }
    const raw = Math.min(0.25, (now - last) / 1000 || 0.016); last = now
    const dt = Math.min(raw, 1 / 24); t += dt
    if (entered >= 0) entered += dt
    // Drop resolution if this machine cannot keep up. Browsers also hold pages to 30 frames a
    // second to save power, where a smaller picture would gain nothing, so time real frames first.
    if (probe) {
      finish(); const from = performance.now(); draw(dt); finish(); probe.push(performance.now() - from)
      if (probe.length === 5) { drop = probe.sort((a, b) => a - b)[2] > 20; frames = drop ? 0 : -900; slow = 16; probe = null }
      return
    }
    draw(dt)
    frames++
    if (frames > 40 && raw < 0.2) {
      slow = slow * 0.96 + raw * 1000 * 0.04
      if (slow > 26 && scale > 0.5 && frames > 130) probe = []
    }
  }
  const draw = (dt) => {
    U.uTime.value = t
    place(dt, t); light(dt, t); pose(dt, t)
    const n = dt > 0.02 ? 2 : 1
    for (let i = 0; i < n; i++) fountain.step(dt / n)
    placeMirror()
    const px = H / 2 / Math.tan((camera.fov * Math.PI) / 360); const ratio = Math.max(1, H / (canvas.clientHeight || innerHeight))
    // Nothing outside can be seen from in front of the racks
    const out = !(st.inside && st.view === 'stack'); for (const o of [land.group, land.floor, tower.mesh, fountain.points, room.city.mesh, room.city.glow]) o.visible = out
    U.uClipY.value = 0.001; land.look.uPx.value = px / 2; land.look.uPxr.value = Math.max(0.8, ratio / 2)
    renderer.setRenderTarget(mirror); renderer.clear(); renderer.render(scene, mirrorCam)
    U.uClipY.value = -99; land.look.uPx.value = px; land.look.uPxr.value = ratio
    renderer.setRenderTarget(post.target); renderer.clear(); renderer.render(scene, camera)
    post.render()
    for (const f of listeners) f(t, dt)
  }

  // ---- Input -----------------------------------------------------------------
  const onMove = (e) => {
    const x = (e.clientX / innerWidth) * 2 - 1; const y = 1 - (e.clientY / innerHeight) * 2
    if (mouse.seen) { mouse.vx = clamp(mouse.vx + (x - mouse.x) * 9, -3, 3); mouse.vy = clamp(mouse.vy + (y - mouse.y) * 9, -3, 3) }
    if (drag.on) { const d = e.clientX - drag.x; drag.x = e.clientX; drag.yaw += d * 0.008; drag.v = d * 0.25 }
    mouse.x = x; mouse.y = y; mouse.seen = e.pointerType !== 'touch' || drag.on
  }
  addEventListener('pointermove', onMove, { passive: true })
  addEventListener('pointerup', () => { drag.on = false }, { passive: true })
  addEventListener('pointercancel', () => { drag.on = false }, { passive: true })
  document.documentElement.addEventListener('pointerleave', () => { mouse.seen = false })
  addEventListener('resize', resize)
  resize()

  // Compile everything before the gate opens so entering never stutters.
  draw(0.001)
  await breathe(); step(1)
  requestAnimationFrame((n) => { last = n; frame(n) })

  const tmp = new THREE.Vector3()
  return {
    onFrame: (f) => listeners.push(f),
    pause(v) { running = !v },
    hold(v) { st.hold = v },
    enter() { if (entered < 0) { entered = 0; ping(1); if (st.view === 'intro') st.view = 'work' } },
    get entered() { return entered >= 0 },
    view(name, { slot } = {}) { st.view = name; if (slot != null) st.slot = slot },
    sculpture(i) { if (i !== fountain.current && fountain.count > i) { fountain.show(i, homeOf(i), tierAz(i), true); drag.yaw = drag.v = 0; ping(0.5) } },
    grab(x) { drag.on = true; drag.x = x; drag.v = 0 },
    /** Which of the racks you can open is under this point of the screen, or -1. */
    pick(px, py) {
      if (st.view !== 'stack' || !st.inside) return -1
      const o = V3(...here()); const d = V3((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2, 0.5).unproject(camera).applyMatrix4(room.look.uInv.value).sub(o); const k = (ROOM.face - o.z) / d.z
      const x = o.x + d.x * k; const y = o.y + d.y * k; const j = Math.round(x / ROOM.pitch + (ROOM.racks - 1) / 2)
      const i = j - ROOM.first
      return k > 0 && y > 0 && y < ROOM.rackH + 0.1 && i >= 0 && i < groups.length && Math.abs(x - rackX(j)) < ROOM.w / 2 ? i : -1
    },
    /** Screen position (CSS px) of the current sculpture's label anchor. */
    anchor() {
      const a = SCULPTURES[fountain.current].anchor; const k = tall() ? 0.86 : 1
      const { x: yaw, w: tip } = fountain.pose // the same turn the particles make
      const x = Math.cos(yaw) * a[0] + Math.sin(yaw) * a[2]; const z0 = Math.cos(yaw) * a[2] - Math.sin(yaw) * a[0]
      const y = Math.cos(tip) * a[1] - Math.sin(tip) * z0; const z = Math.sin(tip) * a[1] + Math.cos(tip) * z0
      const f = homeOf(fountain.current); const q = tierAz(fountain.current)
      tmp.set(f[0] + (Math.cos(q) * x + Math.sin(q) * z) * k, f[1] + y * k, f[2] + (Math.cos(q) * z - Math.sin(q) * x) * k).project(camera)
      return [(tmp.x * 0.5 + 0.5) * innerWidth, (0.5 - tmp.y * 0.5) * innerHeight]
    },
    get settled() { return fountain.since > 1.6 && (reduced || entered > 4.4) },
    get stats() { return { ms: slow, scale, W, H, t, view: st.view, entered } },
    // For inspecting a fixed moment: advance n frames without waiting for the display.
    skip(seconds) { for (let i = 0; i < seconds * 60; i++) { t += 1 / 60; if (entered >= 0) entered += 1 / 60; draw(1 / 60) } },
    debug: { U, cur, vel, renderer, camera, fountain, post, lv, land, tower, room, st, VIEWS },
  }
}
