// Turns boxes, beams and decks into one vertex buffer. Used by the tower and the server room.
import * as THREE from 'three'
import { TAU } from './layout.js'

export const K = { STEEL: 0, DECK: 1, LAMP: 2, RACK: 3, CASE: 4, CABLE: 5, DRUM: 6 }
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const len = (a) => Math.hypot(...a)
export const unit = (a) => { const l = len(a) || 1; return a.map((v) => v / l) }
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)

export const CORNERS = [[1, 1], [1, -1], [-1, -1], [-1, 1]]

export class Builder {
  constructor() { this.p = []; this.n = []; this.uv = []; this.info = []; this.index = [] }
  /** Four corners, anticlockwise. uv per corner; info = half width in metres, kind, aux. */
  quad(c, n, uv, half, kind, aux = 0) {
    const b = this.p.length / 3
    for (let i = 0; i < 4; i++) { this.p.push(...c[i]); this.n.push(...n); this.uv.push(...uv[i]); this.info.push(half, kind, aux) }
    this.index.push(b, b + 1, b + 2, b, b + 2, b + 3)
  }
  beam(a, b, w, kind = K.STEEL, aux = 0, h = w, from = 0) {
    const d = unit(sub(b, a)); const L = len(sub(b, a))
    const s = unit(cross(d, Math.abs(d[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0])); const u = cross(s, d)
    const at = (o, i, j) => add(add(o, s, i * w / 2), u, j * h / 2)
    const v0 = from; const v1 = from + L
    for (const [n, i0, j0, i1, j1, half] of [[s, 1, -1, 1, 1, h / 2], [s.map((x) => -x), -1, 1, -1, -1, h / 2], [u, 1, 1, -1, 1, w / 2], [u.map((x) => -x), -1, -1, 1, -1, w / 2]]) {
      this.quad([at(a, i0, j0), at(b, i0, j0), at(b, i1, j1), at(a, i1, j1)], n, [[-1, v0], [-1, v1], [1, v1], [1, v0]], half, kind, aux)
    }
    this.quad([at(a, -1, -1), at(a, 1, -1), at(a, 1, 1), at(a, -1, 1)], d.map((x) => -x), [[-1, 0], [1, 0], [1, 0], [-1, 0]], w / 2, kind, aux)
    this.quad([at(b, -1, -1), at(b, -1, 1), at(b, 1, 1), at(b, 1, -1)], d, [[-1, 0], [-1, 0], [1, 0], [1, 0]], w / 2, kind, aux)
  }
  /** A box standing at c, facing n (horizontal). The front face gets its own kind. */
  box(c, n, w, h, d, kind, front = kind, aux = 0) {
    const r = [n[2], 0, -n[0]]; const at = (x, y, z) => [c[0] + r[0] * x + n[0] * z, c[1] + y, c[2] + r[2] * x + n[2] * z]
    const x = w / 2; const z = d / 2
    this.quad([at(-x, 0, z), at(x, 0, z), at(x, h, z), at(-x, h, z)], n, front === kind ? [[-1, 0], [1, 0], [1, h], [-1, h]] : [[0, 0], [1, 0], [1, 1], [0, 1]], x, front, aux)
    this.quad([at(x, 0, -z), at(-x, 0, -z), at(-x, h, -z), at(x, h, -z)], n.map((v) => -v), [[-1, 0], [1, 0], [1, h], [-1, h]], x, kind, aux)
    this.quad([at(x, 0, z), at(x, 0, -z), at(x, h, -z), at(x, h, z)], r, [[-1, 0], [1, 0], [1, h], [-1, h]], z, kind, aux)
    this.quad([at(-x, 0, -z), at(-x, 0, z), at(-x, h, z), at(-x, h, -z)], r.map((v) => -v), [[-1, 0], [1, 0], [1, h], [-1, h]], z, kind, aux)
    this.quad([at(-x, h, z), at(x, h, z), at(x, h, -z), at(-x, h, -z)], [0, 1, 0], [[-1, 0], [1, 0], [1, d], [-1, d]], x, kind, aux)
    this.quad([at(-x, 0, -z), at(x, 0, -z), at(x, 0, z), at(-x, 0, z)], [0, -1, 0], [[-1, 0], [1, 0], [1, d], [-1, d]], x, kind, aux)
  }
  /** A square deck with a square opening. a and hole are half widths. */
  square(a, hole, y, th, aux) {
    const flat = [[0, 0], [0, 0], [0, 0], [0, 0]]; const rim = [[-1, 0], [-1, 1], [1, 1], [1, 0]]
    const at = (k, q, yy) => [CORNERS[k][0] * q, yy, CORNERS[k][1] * q]
    for (let k = 0; k < 4; k++) {
      const m = (k + 1) % 4; const n = unit(add(at(k, 1, 0), at(m, 1, 0)))
      this.quad([at(k, hole, y), at(k, a, y), at(m, a, y), at(m, hole, y)], [0, 1, 0], flat, 1, K.DECK, aux)
      this.quad([at(k, hole, y - th), at(m, hole, y - th), at(m, a, y - th), at(k, a, y - th)], [0, -1, 0], flat, 1, K.DECK, aux)
      this.quad([at(k, a, y - th), at(m, a, y - th), at(m, a, y), at(k, a, y)], n, rim, th / 2, K.STEEL, 1)
      this.quad([at(m, hole, y - th), at(k, hole, y - th), at(k, hole, y), at(m, hole, y)], n.map((v) => -v), rim, th / 2, K.STEEL, 1)
    }
  }
  drum(c, dir, R, depth) {
    const s = unit(cross(dir, [0, 1, 0])); const u = cross(s, dir); const N = 22
    const at = (k, r, z) => { const a = (k / N) * TAU; return add(add(add(c, s, Math.cos(a) * r), u, Math.sin(a) * r), dir, z) }
    for (let k = 0; k < N; k++) {
      const a = ((k + 0.5) / N) * TAU; const n = add(s.map((v) => v * Math.cos(a)), u, Math.sin(a))
      this.quad([at(k, R, 0), at(k + 1, R, 0), at(k + 1, R, depth), at(k, R, depth)], n, [[-1, 0], [-1, 1], [1, 1], [1, 0]], depth / 2, K.DRUM, 0)
      this.quad([at(k, R, depth), at(k + 1, R, depth), at(k + 1, 0, depth * 1.22), at(k, 0, depth * 1.22)], unit(add(dir, n, 0.25)), [[1, 0], [1, 1], [0, 1], [0, 0]], R, K.DRUM, 1)
      this.quad([at(k + 1, R, 0), at(k, R, 0), at(k, R * 0.3, -depth * 0.7), at(k + 1, R * 0.3, -depth * 0.7)], unit(add(dir.map((v) => -v), n, 0.8)), [[1, 0], [1, 1], [0, 1], [0, 0]], R, K.DRUM, 0)
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry(); const set = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k))
    set('position', this.p, 3); set('normal', this.n, 3); set('aUv', this.uv, 2); set('aInfo', this.info, 3)
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.index), 1)); return g
  }
}
