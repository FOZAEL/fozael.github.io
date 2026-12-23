// The system map on each role page: traffic runs along the links, and taking the main
// service down reroutes it through the standby.

const NS = 'http://www.w3.org/2000/svg'
const el = (n, a = {}, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p?.append(e); return e }

export function createMap(host, role, { reduced }) {
  const narrow = host.clientWidth < 520
  // On a phone the map turns on its side so labels stay legible.
  const pos = (s) => (narrow ? [s.y * 1.02, s.x * 0.66] : [s.x, s.y])
  const vb = narrow ? [-245, -330, 490, 660] : [-520, -222, 1040, 444]
  host.innerHTML = ''
  const svg = el('svg', { viewBox: vb.join(' '), role: 'group', 'aria-label': `Simplified system map for ${role.name}` })
  host.append(svg)
  const wires = el('g', { class: 'wires' }, svg); const dots = el('g', { class: 'dots' }, svg); const nodes = el('g', { class: 'nodes' }, svg)
  const by = Object.fromEntries(role.services.map((s) => [s.k, s]))

  // Links run straight, then turn at 45 degrees.
  const route = (a, b) => {
    const [ax, ay] = pos(a); const [bx, by2] = pos(b)
    const [m, n] = narrow ? [by2 - ay, bx - ax] : [bx - ax, by2 - ay]
    const run = Math.max(0, Math.abs(m) - Math.abs(n)) / 2 * Math.sign(m)
    const pts = [[0, 0], [run, 0], [m - run, n], [m, n]]
    return pts.map(([p, q]) => (narrow ? [ax + q, ay + p] : [ax + p, ay + q]))
  }
  const links = role.flow.map(([a, b]) => {
    const p = el('path', { d: 'M' + route(by[a], by[b]).map((v) => v.map((n) => n.toFixed(1)).join(' ')).join('L') }, wires)
    return { a, b, p, len: p.getTotalLength(), next: Math.random() * 1.4, live: true }
  })

  let down = false
  const say = host.parentElement.querySelector('[data-say]')
  const rest = 'Pick a service to see what it does.'
  const refresh = (k) => {
    for (const s of role.services) {
      const g = s.g; g.classList.toggle('on', s.k === k); g.classList.toggle('off', down && s.k === 'primary'); g.classList.toggle('busy', down && s.k === 'standby')
      g.setAttribute('aria-pressed', String(s.k === k))
    }
    for (const l of links) { l.live = !(down && (l.a === 'primary' || l.b === 'primary')); l.p.classList.toggle('dead', !l.live); l.p.classList.toggle('busy', down && (l.a === 'standby' || l.b === 'standby')) }
    say.textContent = down ? `${by.primary.name} is down. Traffic has moved to ${by.standby.name}.` : k ? by[k].desc : rest
  }
  for (const s of role.services) {
    const [x, y] = pos(s)
    const g = s.g = el('g', { class: 'node', transform: `translate(${x} ${y})`, tabindex: 0, role: 'button', 'aria-label': `${s.name}. ${s.desc}` }, nodes)
    el('rect', { x: -58, y: -26, width: 116, height: 66, fill: 'transparent' }, g)
    el('rect', { class: 'sq', x: -9, y: -9, width: 18, height: 18 }, g)
    const up = narrow ? s.x < 0 && s.k !== 'edge' : y < -40
    const t = el('text', { y: up ? -24 : 36, 'text-anchor': 'middle' }, g); t.textContent = s.name
    const pick = () => { if (!down) refresh(s.k) }
    g.addEventListener('pointerenter', pick); g.addEventListener('focus', pick)
    g.addEventListener('click', pick)
  }
  const btn = host.parentElement.querySelector('[data-down]')
  btn.onclick = () => { down = !down; btn.textContent = down ? `Bring ${by.primary.name} back` : `Take ${by.primary.name} down`; btn.setAttribute('aria-pressed', String(down)); refresh(null) }
  btn.textContent = `Take ${by.primary.name} down`
  refresh(null)

  const packets = []
  let last = 0; let raf = 0
  const tick = (now) => {
    raf = requestAnimationFrame(tick)
    const dt = Math.min(0.05, (now - last) / 1000); last = now
    for (const l of links) {
      l.next -= dt * (l.p.classList.contains('busy') ? 2.6 : 1)
      if (l.live && l.next < 0) { l.next = 0.5 + Math.random() * 1.5; packets.push({ l, s: 0, e: el('rect', { width: 6, height: 6, x: -3, y: -3, class: Math.random() < 0.22 ? 'hot' : '' }, dots) }) }
    }
    for (let i = packets.length - 1; i >= 0; i--) {
      const p = packets[i]; p.s += dt * 150
      if (p.s >= p.l.len || !p.l.live) { p.e.remove(); packets.splice(i, 1); continue }
      const q = p.l.p.getPointAtLength(p.s); p.e.setAttribute('transform', `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})`)
    }
  }
  if (!reduced) raf = requestAnimationFrame((n) => { last = n; tick(n) })
  return () => cancelAnimationFrame(raf)
}
