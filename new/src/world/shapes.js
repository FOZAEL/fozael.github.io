// What the fountain forms. Each builder fills N particles with a position (centred on the
// sculpture's middle, about 2 m in radius), a surface normal and a colour.

const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const TAU = Math.PI * 2

function sink(size) {
  const N = size * size
  const pos = new Float32Array(N * 4)
  const nor = new Uint8Array(N * 4)
  let i = 0
  return {
    N, pos, nor,
    get full() { return i >= N },
    get count() { return i },
    // spin: 1 if the point turns with the reel, 0 if it only sways
    put(x, y, z, nx, ny, nz, r, g, b, spin = 0) {
      if (i >= N) return
      const l = Math.hypot(nx, ny, nz) || 1
      pos[i * 4] = x; pos[i * 4 + 1] = y; pos[i * 4 + 2] = z
      const q = (v) => Math.max(0, Math.min(255, Math.round(v * 255)))
      pos[i * 4 + 3] = q(r) * 65536 + q(g) * 256 + q(b)
      nor[i * 4] = Math.round((nx / l) * 127 + 128); nor[i * 4 + 1] = Math.round((ny / l) * 127 + 128); nor[i * 4 + 2] = Math.round((nz / l) * 127 + 128)
      nor[i * 4 + 3] = spin * 255
      i++
    },
    /** Shuffle so neighbours in the texture are not neighbours in space. */
    done(rand) {
      for (let k = i; k < N; k++) { const s = Math.floor(rand() * Math.max(1, i)); for (let c = 0; c < 4; c++) { pos[k * 4 + c] = pos[s * 4 + c]; nor[k * 4 + c] = nor[s * 4 + c] } }
      for (let k = N - 1; k > 0; k--) {
        const s = Math.floor(rand() * (k + 1))
        for (let c = 0; c < 4; c++) { let t = pos[k * 4 + c]; pos[k * 4 + c] = pos[s * 4 + c]; pos[s * 4 + c] = t; t = nor[k * 4 + c]; nor[k * 4 + c] = nor[s * 4 + c]; nor[s * 4 + c] = t }
      }
      return { pos, nor, size }
    },
  }
}

/** EzForensics: a fingerprint, raised on the pad of a thumb. */
export function fingerprint(size, data) {
  const s = sink(size); const rand = rng(1)
  const W = data[0] | (data[1] << 8); const H = data[2] | (data[3] << 8); const px = data.subarray(4)
  const at = (u, v) => { const x = Math.min(W - 2, u * W); const y = Math.min(H - 2, v * H); const i = x | 0; const j = y | 0; const f = x - i; const g = y - j; const p = j * W + i; return ((px[p] * (1 - f) + px[p + 1] * f) * (1 - g) + (px[p + W] * (1 - f) + px[p + W + 1] * f) * g) / 255 }
  const hw = 1.52; const hh = 2.12
  while (!s.full) {
    const u = rand(); const v = rand()
    const nx = u * 2 - 1; const ny = 1 - v * 2
    // Thumb outline: round at the top, straighter below
    const e = Math.pow(Math.abs(nx), 2.3) + Math.pow(Math.abs(ny), ny > 0 ? 2.2 : 3.4)
    if (e > 1 - 0.05 * rand()) continue
    const h = at(u, v)
    if (h < 0.5 && rand() > 0.045) continue
    const ridge = h > 0.5 ? 1 : 0
    const bulge = 0.75 * (1 - nx * nx * 0.95 - ny * ny * 0.55)
    const k = ridge * (0.6 + 0.4 * h)
    const fade = Math.min(1, (1 - e) * 5)
    const shade = 0.35 + 0.65 * fade
    s.put(nx * hw, ny * hh, bulge - 0.35 + ridge * 0.075 * h, nx * 0.75, ny * 0.45, 1, 0.80 * k * shade + 0.05, 0.89 * k * shade + 0.07, 1.0 * k * shade + 0.12)
  }
  return s.done(rand)
}

/** Fill n particles over a box with softened edges. paint(p, n) gives a colour, or nothing to leave a gap. */
function block(s, rand, n, c, h, r, paint, turn = (p) => p) {
  const area = [h[1] * h[2], h[0] * h[2], h[0] * h[1] * 1.7]; const all = area[0] + area[1] + area[2] // more of them on the faces you see
  for (let k = 0, tries = 0; k < n && tries < n * 6 && !s.full; tries++) {
    let q = rand() * all; const ax = q < area[0] ? 0 : q < area[0] + area[1] ? 1 : 2
    const p = [0, 1, 2].map((i) => (rand() * 2 - 1) * h[i]); p[ax] = (rand() < (ax === 2 ? 0.72 : 0.5) ? 1 : -1) * h[ax]
    const inner = p.map((v, i) => Math.max(-(h[i] - r), Math.min(h[i] - r, v))); const d = p.map((v, i) => v - inner[i]); const l = Math.hypot(...d) || 1
    const m = d.map((v) => v / l); const at = inner.map((v, i) => v + m[i] * r); const col = paint(at, m)
    if (!col) continue
    const a = turn(at); const b = turn(m); s.put(a[0] + c[0], a[1] + c[1], a[2] + c[2], ...b, ...col); k++
  }
}
/** Draw on a canvas, then read it back as paint. u and v run 0 to 1 from the top left. */
function art(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); draw(g, w, h)
  const px = g.getImageData(0, 0, w, h).data
  return (u, v) => { const i = (Math.min(h - 1, Math.max(0, Math.floor(v * h))) * w + Math.min(w - 1, Math.max(0, Math.floor(u * w)))) * 4; return [px[i] / 255, px[i + 1] / 255, px[i + 2] / 255] }
}

/** movie.af: a clapperboard with a raised play button. */
export function clapper(size) {
  const s = sink(size); const rand = rng(2); const N = s.N
  const W = 1.78; const D = 0.13; const top = 0.62; const foot = -1.62; const stick = 0.21
  const slate = art(712, 448, (g, w, h) => {
    g.fillStyle = '#63718a'; g.fillRect(0, 0, w, h)
    g.strokeStyle = '#eef4ff'; g.lineWidth = 7; g.strokeRect(24, 24, w - 48, h - 48)
    g.fillStyle = '#eef4ff'; g.fillRect(24, 124, w - 48, 7)
    g.font = '500 74px Geist, system-ui, sans-serif'; g.textBaseline = 'middle'; g.fillText('movie.af', 52, 78)
    g.fillRect(w - 182, 24, 7, 104); g.fillStyle = '#f6cf1d'; g.fillRect(w - 128, 56, 46, 46)
  })
  const mid = (top + foot) / 2; const hh = (top - foot) / 2
  block(s, rand, N * 0.50, [0, mid, 0], [W, hh, D], 0.05, (p, n) => {
    if (n[2] > 0.7) return slate((p[0] / W + 1) / 2, (1 - p[1] / hh) / 2)
    const c = 0.46 + 0.08 * rand(); return [c * 0.88, c, c * 1.20]
  })
  // The two sticks: one fixed along the top of the board, one swung open on the hinge
  const stripes = (lean) => (p, n) => {
    if (Math.abs(n[0]) > 0.7) return [0.80, 0.85, 0.92]
    const t = (p[0] + lean * p[1] * 1.15 + 9) / 0.74; return t % 1 < 0.5 ? [0.94, 0.97, 1] : [0.15, 0.17, 0.23]
  }
  block(s, rand, N * 0.145, [0, top + stick, 0], [W, stick, D + 0.02], 0.04, stripes(1))
  const a = 0.36; const hinge = [-W + 0.16, top + stick * 2 + 0.03]
  const open = ([x, y, z]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z]
  const off = open([W - 0.16, stick, 0])
  block(s, rand, N * 0.145, [hinge[0] + off[0], hinge[1] + off[1], 0], [W, stick, D + 0.02], 0.04, stripes(-1), open)
  // Hinge plate
  block(s, rand, N * 0.03, [-W + 0.20, top + stick * 2 + 0.03, D + 0.05], [0.17, 0.17, 0.05], 0.03, () => [0.98, 0.80, 0.12])
  // The play button
  const T = [[-0.46, 0.60], [-0.46, -0.60], [0.62, 0]]; const cy = mid - 0.30; const z = D + 0.13
  while (!s.full) {
    if (rand() < 0.72) {
      let u = rand(); let v = rand(); if (u + v > 1) { u = 1 - u; v = 1 - v }
      s.put(T[0][0] + (T[1][0] - T[0][0]) * u + (T[2][0] - T[0][0]) * v, cy + T[0][1] + (T[1][1] - T[0][1]) * u + (T[2][1] - T[0][1]) * v, z, 0, 0, 1, 1, 0.82, 0.12)
    } else {
      const k = Math.floor(rand() * 3); const p = T[k]; const q = T[(k + 1) % 3]; const u = rand()
      s.put(p[0] + (q[0] - p[0]) * u, cy + p[1] + (q[1] - p[1]) * u, D + rand() * 0.13, p[1] - q[1], q[0] - p[0], 0.2, 0.90, 0.60, 0.08)
    }
  }
  for (let i = 0; i < N; i++) s.pos[i * 4 + 1] -= 0.16
  return s.done(rand)
}

/** ExpoPrint: a printer, with a colour print coming out of it. */
export function printer(size) {
  const s = sink(size); const rand = rng(3); const N = s.N
  const W = 1.72; const cy = 0.42; const H = 0.50; const D = 0.86
  // Body, with a slot along the front and a small panel beside it
  block(s, rand, N * 0.34, [0, cy, -0.2], [W, H, D], 0.10, (p, n) => {
    if (n[2] > 0.7) {
      if (Math.abs(p[0]) < 1.34 && p[1] > -0.30 && p[1] < -0.12) return [0.07, 0.08, 0.11]
      if (p[0] > 1.02 && p[0] < 1.46 && p[1] > 0.10 && p[1] < 0.30) return p[0] > 1.34 ? [1, 0.82, 0.12] : [0.16, 0.20, 0.28]
      if (Math.abs(p[1] - 0.015) < 0.012) return [0.30, 0.34, 0.42]
    }
    if (n[1] > 0.7 && Math.abs(p[0]) < 1.22 && p[2] > -0.62 && p[2] < -0.44) return [0.10, 0.11, 0.15]
    const c = 0.80 + 0.10 * rand(); return [c * 0.93, c * 0.97, c * 1.04]
  })
  // A band round the foot of it, so the body does not float
  block(s, rand, N * 0.07, [0, cy - H - 0.05, -0.2], [W - 0.12, 0.07, D - 0.08], 0.03, () => { const c = 0.30 + 0.06 * rand(); return [c * 0.9, c, c * 1.25] })
  // Blank paper waiting behind
  const lean = 0.24; const rise = 1.18
  for (let k = 0; k < N * 0.13; k++) {
    const x = (rand() * 2 - 1) * 1.12; const t = rand() * rise; const f = rand() < 0.7 ? 1 : -1; const edge = 1.12 - Math.abs(x) < 0.02 || rise - t < 0.02 ? 1 : 0.86 + 0.06 * rand()
    s.put(x, cy + H + Math.cos(lean) * t - 0.02, -0.72 - Math.sin(lean) * t + f * 0.012, 0, Math.sin(lean) * f, Math.cos(lean) * f, edge * 0.96, edge * 0.98, edge)
  }
  // The print: hills at sunset in process inks, and the ink squares along the bottom
  const picture = art(480, 420, (g, w, h) => {
    g.fillStyle = '#f7f9ff'; g.fillRect(0, 0, w, h)
    g.save(); g.beginPath(); g.rect(26, 22, w - 52, 304); g.clip()
    g.fillStyle = '#16b4ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#7fd6f5'; g.fillRect(0, 150, w, h)
    g.fillStyle = '#ffd60a'; g.beginPath(); g.arc(328, 132, 62, 0, TAU); g.fill()
    const hill = (c, pts) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (const [x, y] of pts) g.lineTo(x, y); g.lineTo(w, h); g.fill() }
    hill('#ec1279', [[0, 236], [120, 112], [214, 214], [262, 172], [372, 262], [480, 196]]); hill('#7a1390', [[0, 300], [92, 224], [212, 300], [330, 238], [480, 312]]); g.restore()
    ;['#16b4ee', '#ec1279', '#ffd60a', '#20222c'].forEach((c, k) => { g.fillStyle = c; g.fillRect(26 + k * 62, 350, 46, 46) })
  })
  // Out of the slot, over, and down
  const L = 2.42; const prof = []; { let y = cy - 0.21; let z = 0.62; for (let k = 0; k <= 200; k++) { const t = k / 200; const th = 0.10 + 1.30 * Math.min(1, t * 3.4) * (1 - 0.16 * t); prof.push([y, z, th]); y -= Math.sin(th) * (L / 200); z += Math.cos(th) * (L / 200) } }
  while (!s.full) {
    const t = rand(); const x = rand() * 2 - 1; const [y, z, th] = prof[Math.floor(t * 200)]; const f = rand() < 0.82 ? 1 : -1
    const c = f > 0 ? picture((x + 1) / 2, (t - 0.12) / 0.88) : [0.80, 0.83, 0.88]
    s.put(x * 1.26, y + Math.cos(th) * f * 0.012, z + Math.sin(th) * f * 0.012, 0, Math.cos(th) * f, Math.sin(th) * f, ...c)
  }
  for (let i = 0; i < N; i++) { s.pos[i * 4 + 1] -= 0.12; s.pos[i * 4 + 2] -= 0.25 }
  return s.done(rand)
}

/** Herat University NOC: the Citadel of Herat, with its towers networked. */
export function citadel(size) {
  const s = sink(size); const rand = rng(4)
  const N = s.N
  const FOOT = -0.95
  // Outer ring, then the higher inner fort: x, z, radius, base, top
  const outer = Array.from({ length: 11 }, (_, k) => {
    const a = (k / 11) * TAU + 0.2; const big = k % 3 === 0
    return [Math.sin(a) * 2.12, Math.cos(a) * 1.42, big ? 0.27 : 0.21, FOOT, big ? 0.10 : -0.06]
  })
  const inner = [[-0.95, 0.30, 0.27, -0.6, 0.78], [-0.20, 0.62, 0.22, -0.6, 0.50], [0.72, 0.28, 0.34, -0.6, 1.42], [0.45, -0.50, 0.23, -0.6, 0.66], [-0.60, -0.48, 0.25, -0.6, 0.92]]
  const towers = [...outer, ...inner]
  const O = outer.length
  const walls = [...outer.map((_, k) => [k, (k + 1) % O, -0.30]), ...inner.map((_, k) => [O + k, O + ((k + 1) % inner.length), 0.20])]
  const KEEP = O + 2
  const brick = (y, tone) => { const c = tone * (0.86 + 0.14 * Math.sin(y * 95)) * (0.82 + rand() * 0.3); return [c, 0.85 * c, 0.66 * c] }
  const parts = []; let sum = 0
  towers.forEach((t, k) => { parts.push([sum += TAU * t[2] * (t[4] - t[3]), 0, k]); parts.push([sum += t[2] * t[2] * 2.6, 1, k]) })
  walls.forEach((w, k) => { const a = towers[w[0]]; const b = towers[w[1]]; parts.push([sum += Math.hypot(a[0] - b[0], a[1] - b[1]) * (w[2] - a[3]) * 1.5, 2, k]) })
  parts.push([sum += 11, 3, 0]); parts.push([sum += 3, 4, 0])
  while (s.count < N * 0.95) {
    const x = rand() * sum; const p = parts.find((q) => x <= q[0])
    if (p[1] === 0) {
      const [tx, tz, r, y0, y1] = towers[p[2]]; const v = rand(); const a = rand() * TAU; const y = y0 + (y1 - y0) * v
      if (y1 - y < 0.10 && Math.sin(a * 8) < -0.1) continue // Battlements
      const rr = r * (1.2 - 0.2 * v) * (y1 - y < 0.16 ? 1.06 : 1)
      let c = brick(y, y1 - y < 0.16 ? 1.0 : 0.84)
      // The Timurid tower keeps a band of blue tile
      if (p[2] === KEEP && v > 0.50 && v < 0.88) { const g = Math.sin(a * 9 + y * 26) * Math.sin(a * 9 - y * 26); c = g > 0.05 ? [0.10, 0.60, 0.78] : g > -0.4 ? [0.08, 0.22, 0.72] : [0.92, 0.84, 0.62] }
      s.put(tx + Math.sin(a) * rr, y, tz + Math.cos(a) * rr, Math.sin(a), 0.1, Math.cos(a), ...c)
    } else if (p[1] === 1) {
      const [tx, tz, r, , y1] = towers[p[2]]; const a = rand() * TAU; const q = Math.sqrt(rand()) * r * 0.92
      s.put(tx + Math.sin(a) * q, y1 - 0.12, tz + Math.cos(a) * q, 0, 1, 0, 0.36, 0.30, 0.22)
    } else if (p[1] === 2) {
      const w = walls[p[2]]; const a = towers[w[0]]; const b = towers[w[1]]; const top = w[2]; const u = rand(); const y0 = a[3]; const y = y0 + (top - y0) * rand(); const L = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (top - y < 0.08 && ((u * L) / 0.13) % 1 < 0.42) continue
      let nx = -(b[1] - a[1]) / L; let nz = (b[0] - a[0]) / L
      if (nx * (a[0] + b[0]) + nz * (a[1] + b[1]) < 0) { nx = -nx; nz = -nz }
      const sd = rand() < 0.7 ? 1 : -1
      s.put(a[0] + (b[0] - a[0]) * u + nx * 0.04 * sd, y, a[1] + (b[1] - a[1]) * u + nz * 0.04 * sd, nx * sd, 0.05, nz * sd, ...brick(y, 0.80))
    } else if (p[1] === 3) { // The mound it stands on, gullied by rain
      const a = rand() * TAU; const v = Math.sqrt(rand()); const gully = 0.022 * Math.sin(a * 17) + 0.016 * Math.sin(a * 39 + 2)
      const q = 1.04 + v * (0.34 + gully); const y = FOOT + 0.10 - v * 0.52 + gully; const n = (0.66 + gully * 5) * (1 - v * 0.30) * (0.8 + 0.4 * rand())
      s.put(Math.sin(a) * 2.12 * q, y, Math.cos(a) * 1.42 * q, Math.sin(a) * 0.7, 0.9, Math.cos(a) * 0.7, n, n * 0.82, n * 0.60)
    } else { // Courtyard floors
      const a = rand() * TAU; const q = Math.sqrt(rand()); const n = 0.34 + 0.12 * rand()
      const up = rand() < 0.35
      s.put(Math.sin(a) * (up ? 0.85 : 2.05) * q, up ? 0.02 : -0.62, Math.cos(a) * (up ? 0.5 : 1.36) * q, 0, 1, 0, n, n * 0.84, n * 0.62)
    }
  }
  // Links between tower heads, and a beacon on each
  const links = [[KEEP, O], [KEEP, O + 1], [KEEP, O + 3], [KEEP, O + 4]]
  outer.forEach((t, k) => { let best = 0; let d = 9; inner.forEach((q, j) => { const e = Math.hypot(t[0] - q[0], t[1] - q[1]); if (e < d) { d = e; best = j } }); links.push([k, O + best]) })
  while (!s.full) {
    if (rand() < 0.26) {
      const t = towers[Math.floor(rand() * towers.length)]; const a = rand() * TAU; const b = Math.acos(rand() * 2 - 1); const n = [Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)]
      s.put(t[0] + n[0] * 0.042, t[4] + 0.14 + n[1] * 0.042, t[1] + n[2] * 0.042, ...n, 1, 0.86, 0.12)
    } else {
      const [i, j] = links[Math.floor(rand() * links.length)]; const a = towers[i]; const b = towers[j]; const u = rand()
      s.put(a[0] + (b[0] - a[0]) * u, a[4] + 0.14 + (b[4] - a[4]) * u + Math.sin(u * Math.PI) * 0.22, a[1] + (b[1] - a[1]) * u, 0, 1, 0, 1, 0.78, 0.10)
    }
  }
  for (let i = 0; i < N; i++) s.pos[i * 4 + 1] += 0.10
  return s.done(rand)
}
