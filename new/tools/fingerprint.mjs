// Grows a synthetic fingerprint (nobody's) into new/assets/fingerprint.bin:
//
//   node new/tools/fingerprint.mjs
//
// An orientation field with two loops and two deltas makes a whorl; repeatedly applying an
// oriented Gabor filter to noise then grows ridges along it, minutiae included.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const W = 208; const H = 288; const WAVE = 10.4; const R = 9; const BANK = 72
let seed = 20190322
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

const cores = [[104, 118], [108, 152]]
const deltas = [[14, 226], [198, 222]]
const theta = new Uint8Array(W * H)
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  let a = Math.PI
  for (const [dx, dy] of deltas) a += Math.atan2(y - dy, x - dx)
  for (const [cx, cy] of cores) a -= Math.atan2(y - cy, x - cx)
  a = a / 2 + Math.PI / 2
  theta[y * W + x] = ((Math.round((a / Math.PI) * BANK) % BANK) + BANK) % BANK
}

const K = 2 * R + 1
const bank = Array.from({ length: BANK }, (_, k) => {
  const th = (k / BANK) * Math.PI; const f = new Float32Array(K * K)
  let mean = 0
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
    const across = -Math.sin(th) * i + Math.cos(th) * j
    const v = Math.exp(-(i * i + j * j) / (2 * 3.9 * 3.9)) * Math.cos((2 * Math.PI * across) / WAVE)
    f[(j + R) * K + i + R] = v; mean += v
  }
  mean /= K * K
  let norm = 0
  for (let i = 0; i < f.length; i++) { f[i] -= mean; norm += Math.abs(f[i]) }
  for (let i = 0; i < f.length; i++) f[i] /= norm
  return f
})

let img = new Float32Array(W * H).map(() => (rnd() - 0.5) * 0.3)
for (let it = 0; it < 46; it++) {
  const out = new Float32Array(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const f = bank[theta[y * W + x]]; let s = 0
    for (let j = -R; j <= R; j++) {
      const yy = Math.min(H - 1, Math.max(0, y + j)) * W; const fr = (j + R) * K + R
      for (let i = -R; i <= R; i++) s += img[yy + Math.min(W - 1, Math.max(0, x + i))] * f[fr + i]
    }
    out[y * W + x] = Math.max(-1, Math.min(1, s * 5))
  }
  img = out
}
const buf = Buffer.alloc(4 + W * H)
buf.writeUInt16LE(W, 0); buf.writeUInt16LE(H, 2)
for (let i = 0; i < W * H; i++) buf[4 + i] = Math.round((img[i] * 0.5 + 0.5) * 255)
writeFileSync(fileURLToPath(new URL('../assets/fingerprint.bin', import.meta.url)), buf)

if (process.argv.includes('--show')) for (let y = 0; y < H; y += 6) { let s = ''; for (let x = 0; x < W; x += 3) s += img[y * W + x] > 0 ? '#' : ' '; console.log(s) }
