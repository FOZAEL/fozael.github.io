// Where everything stands. The tower is the career: one open chamber per job, newest on top.
export const TAU = Math.PI * 2
export const PITCH = 9            // metres from one chamber to the next
export const OPEN = 2.95          // half the clear height of a chamber
export const HALF = 2.9           // half the tower's width above the base
export const PODIUM = 0.35        // top of the podium
export const TOP = 10 + 3 * PITCH + OPEN
export const BASE = [7.8, 9.0]    // half widths of the podium and the step round it

/** Centre height of the chamber for role i (0 is the current job, at the top). */
export const tierY = (i) => 10 + PITCH * (3 - i)
/** Direction each chamber is seen from: a quarter turn further round for every step down. */
export const tierAz = (i) => -i * TAU / 4 + 0.17
export const cyl = (az, r, y) => [Math.sin(az) * r, y, Math.cos(az) * r]
export const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

// The server room stands across the plain, on the far side of the tower from the last chamber,
// with its door facing the tower. It has its own axes: x to the right as you walk in,
// y up, z back toward the tower. The tower's core is at z = ROOM.r.
export const ROOM = { az: tierAz(3) + Math.PI + 0.5, r: 31, half: 7.6, back: 8, h: 4.5, wall: 1.35, door: [1.7, 3.1], eave: 2.9, face: -5, racks: 10, first: 3, w: 1.27, rackH: 2.6, d: 1.05, pitch: 1.31 }
/** The Musalla minarets, out past the server room: direction, distance, height, lean x and z. */
export const MINARETS = [[-0.325, 47, 21, 0.03, 0.02], [-0.435, 53, 22, -0.02, 0.02], [0.44, 46, 17, 0.045, -0.03], [0.515, 52, 21, -0.01, 0.03], [0.62, 47, 19, 0.03, 0]].map(([da, ...rest]) => [tierAz(3) + Math.PI + da, ...rest])
/** Where rack j stands. Ten in a row; the ones you can open start at ROOM.first. */
export const rackX = (j) => (j - (ROOM.racks - 1) / 2) * ROOM.pitch
export const roomAt = (x, y, z) => { const s = Math.sin(ROOM.az); const c = Math.cos(ROOM.az); return [s * (ROOM.r - z) - c * x, y, c * (ROOM.r - z) + s * x] }
