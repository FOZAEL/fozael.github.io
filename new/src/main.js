import { PERSON, ROLES, STACK } from './resume.js'
import { aboutPage, cvPage, rolePage } from './ui/pages.js'
import { createMap } from './ui/map.js'

const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const body = document.body
const ui = { gate: $('#gate'), enter: $('#enter'), text: $('#enter-text'), hint: $('#enter-hint'), count: $('#count'), label: $('#label'), role: $('#role'), about: $('#about'), stack: $('#stack'), cv: $('#cv'), rail: $('#rail') }

const state = { view: 'intro', role: 0, slot: 0 }
let stage = null
let stopMap = null

// ---- Static content ----------------------------------------------------------
ui.cv.innerHTML = cvPage()
ui.about.innerHTML = aboutPage()
$('#index').innerHTML = ROLES.map((r, i) => `<a href="#/work/${r.id}" data-role="${i}">${r.name}</a>`).join('')
$('#place').textContent = PERSON.place
{ // A square, the plan of the tower, is the gate's progress ring
  const square = (r) => `M48 ${48 - r}H${48 + r}V${48 + r}H${48 - r}V${48 - r}Z`
  $('#enter-mark').innerHTML = `<path class="track" d="${square(40)}"/><path class="run" pathLength="100" d="${square(40)}"/><path class="core" d="${square(13)}"/>`
}

// ---- Text changes: a block wipes across, and the words change behind it --------
const wipe = (el, html) => {
  if (el.dataset.now === html) return
  el.dataset.now = html
  if (reduced || !el.innerHTML) { el.innerHTML = html; return }
  el.classList.remove('wipe'); void el.offsetWidth; el.classList.add('wipe')
  clearTimeout(el._t); el._t = setTimeout(() => { el.innerHTML = el.dataset.now }, 230)
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

// ---- Views ---------------------------------------------------------------------
const rail = (n, i) => { if (ui.rail.childElementCount !== n) ui.rail.innerHTML = '<i></i>'.repeat(n); $$('i', ui.rail).forEach((b, k) => b.classList.toggle('on', k === i)) }
const HINTS = { work: ['Scroll or use the arrow keys. Drag to turn.', 'Swipe to change role'], stack: ['Scroll, or click a rack', 'Swipe to walk the racks'], role: ['', ''], about: ['', ''] }
const coarse = matchMedia('(pointer: coarse)').matches

function setRole(i) {
  state.role = i
  const r = ROLES[i]
  wipe($('#label-tags'), `<span>${esc(r.platform)}</span><span>${esc(r.short)}</span>`)
  wipe($('#label-name'), esc(r.name))
  wipe($('#label-role'), esc(r.role))
  $('#label-go').href = `#/work/${r.id}`
  $('#label-go').setAttribute('aria-label', `View role: ${r.role}, ${r.name}`)
  $$('#index a').forEach((a, k) => a.classList.toggle('on', k === i))
  stage?.sculpture(i)
  $('#figure').textContent = r.sculpture
  if (state.view === 'work') rail(ROLES.length, i)
}

function setSlot(i) {
  state.slot = i
  const g = STACK[i]
  wipe($('#rack-tags'), `<span>Rack ${i + 1} of ${STACK.length}</span>`)
  wipe($('#rack-name'), esc(g.title))
  wipe($('#rack-info'), esc(g.info))
  stage?.view(state.view, { slot: i })
  if (state.view === 'stack') rail(STACK.length, i)
}

function show(view) {
  const was = state.view
  state.view = view; body.dataset.view = view
  for (const [k, el] of [['role', ui.role], ['about', ui.about], ['stack', ui.stack]]) el.inert = view !== k
  ui.cv.hidden = view !== 'text'
  ui.label.inert = view !== 'work'
  $('#prev').setAttribute('aria-label', view === 'stack' ? 'Previous rack' : 'Previous role'); $('#next').setAttribute('aria-label', view === 'stack' ? 'Next rack' : 'Next role')
  $$('[data-nav]').forEach((a) => { const on = a.dataset.nav === (view === 'role' ? 'work' : view); a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current') })
  $('#hint').textContent = HINTS[view]?.[coarse ? 1 : 0] ?? ''
  if (view !== 'role') { stopMap?.(); stopMap = null }
  if (view === 'text') { scrollTo(0, 0); return }
  if (view === 'work') { setRole(state.role); rail(ROLES.length, state.role) }
  if (view === 'stack') setSlot(state.slot)
  if (view === 'role' || view === 'about') {
    const el = view === 'role' ? ui.role : ui.about
    if (view === 'role') {
      ui.role.innerHTML = rolePage(state.role)
      stopMap?.(); stopMap = createMap($('.map-art', ui.role), ROLES[state.role], { reduced })
    }
    el.scrollTop = 0; rail(1, 0); slide(el)
    if (was !== 'intro') el.focus({ preventScroll: true })
  }
  if (view === 'role') setRole(state.role)
  stage?.view(view, { slot: state.slot })
  document.title = view === 'role' ? `${ROLES[state.role].name}, ${PERSON.name}` : `${PERSON.name}, ${PERSON.title}`
}

const slide = (el) => { const max = el.scrollHeight - el.clientHeight; const b = $('i', ui.rail); if (b) b.style.setProperty('--p', max > 0 ? el.scrollTop / max : 0) }
for (const el of [ui.role, ui.about]) el.addEventListener('scroll', () => slide(el), { passive: true })

// ---- Routes --------------------------------------------------------------------
function route() {
  const [, a, b] = location.hash.split('/')
  stage?.pause(a === 'text')
  if (a === 'text') return show('text')
  if (!stage) { if (state.view === 'text') { state.view = 'intro'; body.dataset.view = 'intro'; ui.cv.hidden = true; if (failed) return fallback() } return }
  if (!stage.entered) { if (state.view === 'text') { body.dataset.view = state.view = 'intro'; ui.cv.hidden = true } if (!a) return; enter() }
  if (a === 'work' && ROLES.some((r) => r.id === b)) { setRole(ROLES.findIndex((r) => r.id === b)); return show('role') }
  if (a === 'stack') return show('stack')
  if (a === 'about') return show('about')
  show('work')
}
addEventListener('hashchange', route)
const go = (h) => { if (location.hash === h) route(); else location.hash = h }

// One continuous walk: four roles, ten racks, then how to reach me.
function move(d) {
  if (state.view === 'work') {
    const n = state.role + d
    if (n >= ROLES.length) { state.slot = 0; return go('#/stack') }
    if (n >= 0) setRole(n)
  } else if (state.view === 'stack') {
    const n = state.slot + d
    if (n >= STACK.length) return go('#/about')
    if (n < 0) { state.role = ROLES.length - 1; return go('#/') }
    setSlot(n)
  }
}

let acc = 0; let quiet = 0; let lastWheel = 0
addEventListener('wheel', (e) => {
  if (state.view !== 'work' && state.view !== 'stack') return
  const now = performance.now()
  if (now - lastWheel > 180) acc = 0
  lastWheel = now
  if (now < quiet) return
  acc += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX
  if (Math.abs(acc) > 36) { move(Math.sign(acc)); acc = 0; quiet = now + (state.view === 'work' ? 950 : 520) }
}, { passive: true })

let touch = null
addEventListener('touchstart', (e) => { touch = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null }, { passive: true })
addEventListener('touchend', (e) => {
  if (!touch || (state.view !== 'work' && state.view !== 'stack')) return
  const dx = e.changedTouches[0].clientX - touch[0]; const dy = e.changedTouches[0].clientY - touch[1]; touch = null
  if (Math.max(Math.abs(dx), Math.abs(dy)) > 46) move(Math.abs(dx) > Math.abs(dy) ? -Math.sign(dx) : -Math.sign(dy))
}, { passive: true })

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (e.key === 'Escape' && (state.view === 'role' || state.view === 'about' || state.view === 'stack')) return go('#/')
  if (state.view !== 'work' && state.view !== 'stack') return
  if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key)) { e.preventDefault(); move(1) }
  if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); move(-1) }
  if (e.key === 'Enter' && !e.repeat && state.view === 'work' && !e.target.closest?.('a, button')) go(`#/work/${ROLES[state.role].id}`)
})
$('#prev').onclick = () => move(-1)
$('#next').onclick = () => move(1)
// The racks themselves can be picked too
$('#scene').addEventListener('click', (e) => { const j = state.view === 'stack' && stage ? stage.pick(e.clientX, e.clientY) : -1; if (j >= 0) setSlot(j) })
$('#scene').addEventListener('pointermove', (e) => { if (state.view === 'stack') $('#scene').style.cursor = stage?.pick(e.clientX, e.clientY) >= 0 ? 'pointer' : ''; else if ($('#scene').style.cursor) $('#scene').style.cursor = '' }, { passive: true })
$('#scene').addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && state.view === 'work') stage?.grab(e.clientX) })

let toastT
const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200) }
document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-copy]')
  if (c) navigator.clipboard?.writeText(c.dataset.copy).then(() => toast(`Copied ${c.dataset.copy}`), () => toast(c.dataset.copy))
  if (e.target.closest('[data-print]')) print()
})

const clock = new Intl.DateTimeFormat('en-GB', { timeZone: PERSON.zone, hour: '2-digit', minute: '2-digit', second: '2-digit' })
const tickClock = () => { $('#clock').textContent = clock.format(new Date()) }
tickClock(); setInterval(tickClock, 1000)

// ---- Leader line from the sculpture to its label ---------------------------------
const line = $('#leader-line'); const dot = $('#leader-dot')
let lead = 0
function leader() {
  const want = state.view === 'work' && stage.settled ? 1 : 0
  lead += (want - lead) * (want ? 0.07 : 0.25)
  $('#leader').style.opacity = lead < 0.01 ? 0 : 1
  if (lead < 0.01) return
  const [ax, ay] = stage.anchor()
  const b = $('#label-name').getBoundingClientRect()
  const lx = b.left - 18; const ly = b.top + b.height * 0.5
  if (lx < ax + 30) { $('#leader').style.opacity = 0; return }
  const ex = Math.min(ax + Math.abs(ay - ly), lx - 8)
  const d1 = Math.hypot(ex - ax, ly - ay); const d2 = lx - ex; const L = (d1 + d2) * lead
  const pts = [[ax, ay]]
  if (L <= d1) pts.push([ax + (ex - ax) * (L / d1), ay + (ly - ay) * (L / d1)])
  else pts.push([ex, ly], [ex + (L - d1), ly])
  line.setAttribute('points', pts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' '))
  dot.setAttribute('x', ax - 3.5); dot.setAttribute('y', ay - 3.5)
}

// ---- Gate ------------------------------------------------------------------------
let held = 0; let holding = false; let ready = false; let failed = false
function enter() {
  if (!stage || stage.entered) return
  holding = false; held = 1; stage.hold(1); stage.enter()
  ui.gate.classList.add('open'); ui.gate.inert = true
  setTimeout(() => ui.gate.remove(), 1600)
}
const press = (on) => { if (ready && !stage.entered) { holding = on; ui.gate.classList.toggle('held', on) } }
ui.gate.addEventListener('pointerdown', (e) => { if (!e.target.closest('a')) press(true) })
addEventListener('pointerup', () => press(false)); addEventListener('pointercancel', () => press(false)); addEventListener('blur', () => press(false))
ui.gate.addEventListener('contextmenu', (e) => e.preventDefault())
// Assistive tech and reduced motion get a plain click.
ui.enter.addEventListener('click', (e) => { if (ready && (reduced || (e.detail === 0 && !keyHeld))) { enter(); route() } })
let keyHeld = false
addEventListener('keydown', (e) => { if (state.view === 'intro' && ready && (e.code === 'Space' || e.key === 'Enter') && !e.target.closest?.('a')) { keyHeld = true; e.preventDefault(); if (reduced) { enter(); route() } else press(true) } })
addEventListener('keyup', (e) => { if (e.code === 'Space' || e.key === 'Enter') { press(false); setTimeout(() => { keyHeld = false }, 50) } })

function gate(dt) {
  if (stage.entered) return
  held = Math.max(0, Math.min(1, held + (holding ? dt / 1.35 : -dt / 0.7)))
  stage.hold(held * held * (3 - 2 * held)); ui.gate.style.setProperty('--held', held)
  if (held >= 1) { enter(); route() }
}

function fallback() {
  failed = true
  body.dataset.view = state.view = 'text'; body.classList.add('no-3d'); ui.cv.hidden = false; ui.gate.remove()
}

// ---- Start -----------------------------------------------------------------------
if (location.hash.startsWith('#/text')) show('text')
let shown = 0; let goal = 0
const count = () => { if (ready || failed) return; shown += (goal - shown) * 0.16; ui.count.textContent = Math.round(shown * 100); ui.gate.style.setProperty('--load', shown); requestAnimationFrame(count) }
count()

// After an update a browser can hold old and new files side by side, and then they don't fit
// together. If loading fails, fetch every script afresh and start again, once.
const memo = (v) => { try { return v === undefined ? sessionStorage.getItem('retried') : v ? sessionStorage.setItem('retried', v) : sessionStorage.removeItem('retried') } catch { return '1' } }
async function retry() {
  if (memo()) return false
  memo('1')
  const files = performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /\.js($|\?)/.test(n))
  await Promise.allSettled([...new Set(files)].map((f) => fetch(f, { cache: 'reload' })))
  location.reload(); return true
}

let loaded = false
try {
  const { createStage } = await import('./world/stage.js'); loaded = true
  stage = await createStage({ canvas: $('#scene'), groups: STACK, reduced, onProgress: (v) => { goal = v } })
  ready = true; memo('')
  ui.count.textContent = '100'; ui.gate.style.setProperty('--load', 1); ui.gate.classList.add('ready')
  ui.enter.disabled = false
  ui.text.textContent = reduced ? 'Enter' : 'Hold to enter'; ui.hint.textContent = reduced ? '' : coarse ? 'Press and keep holding' : 'or hold space'
  stage.onFrame((t, dt) => { gate(dt); leader() })
  setRole(0); setSlot(0)
  window.__stage = stage
  if (location.hash.startsWith('#/text')) stage.pause(true)
  // If the graphics driver resets, the plain resume is better than a black page.
  $('#scene').addEventListener('webglcontextlost', () => { stage.pause(true); stage = null; fallback() })
  if (location.hash && location.hash !== '#/' && !location.hash.startsWith('#/text')) route()
} catch (err) {
  console.error(err)
  if (loaded || !(await retry())) fallback()
}
