// HTML for the role, about and plain-text views, all from resume.js.
import { PERSON, RECORD, ROLES, STACK } from '../resume.js'

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const list = (a, c = '') => `<ul${c ? ` class="${c}"` : ''}>${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`
const short = (u) => u.replace(/^https?:\/\/(www\.)?/, '')

export const rolePage = (i) => {
  const r = ROLES[i]; const n = ROLES[i + 1]
  return `
  <div class="role-side">
    <a class="back" href="#/">Back to the tower</a>
    <h2>${esc(r.headline)}</h2>
    <p class="lede">${esc(r.summary)}</p>
    <dl>
      <dt>Role</dt><dd>${esc(r.role)}</dd>
      <dt>Company</dt><dd>${esc(r.org)}</dd>
      <dt>Where</dt><dd>${esc(r.where)}</dd>
      <dt>When</dt><dd>${esc(r.years)}</dd>
    </dl>
    ${list(r.stack, 'chips')}
  </div>
  <div class="role-main">
    <figure class="map">
      <div class="map-art"></div>
      <figcaption><p data-say></p><button type="button" class="quiet" data-down></button></figcaption>
    </figure>
    <p class="caveat">Simplified map. Names describe the services, not internal systems.</p>
    <section><h3>What I built</h3>${list(r.built, 'rows')}</section>
    <div class="pair">
      <section><h3>How I led</h3><p>${esc(r.led)}</p></section>
      <section><h3>How I worked with people</h3><p>${esc(r.worked)}</p></section>
    </div>
    <a class="onward" href="${n ? `#/work/${n.id}` : '#/stack'}"><span>${n ? 'Next role' : 'Next'}</span><strong>${esc(n ? n.name : 'The stack')}</strong></a>
  </div>`
}

const record = () => RECORD.map((s) => `
  <section><h3>${esc(s.title)}</h3><dl class="record">${s.rows.map((r) => `<div><dt>${esc(r.when)}</dt><dd><strong>${esc(r.what)}</strong>${r.where ? `<span>${esc(r.where)}</span>` : ''}${r.note ? `<span>${esc(r.note)}</span>` : ''}</dd></div>`).join('')}</dl></section>`).join('')

export const aboutPage = () => `
  <div class="about-col">
    <p class="open">${esc(PERSON.open)}</p>
    <h2>${esc(PERSON.headline)}</h2>
    <p class="bio">${esc(PERSON.about)}</p>
    <div class="contact">
      ${[['Email', PERSON.email], ['Phone', PERSON.phone]].map(([k, v]) => `<div><small>${k}</small><button type="button" class="big" data-copy="${esc(v)}">${esc(v)}</button><small>Click to copy</small></div>`).join('')}
    </div>
    <p class="links"><a href="${PERSON.linkedin}" target="_blank" rel="noreferrer">LinkedIn</a><a href="${PERSON.github}" target="_blank" rel="noreferrer">GitHub</a><a href="#/text">Full resume</a></p>
  </div>`

export const cvPage = () => `
  <header>
    <a class="back" href="#/">Open the tower</a>
    <h1>${esc(PERSON.name)}</h1>
    <p>${esc(PERSON.title)}, ${esc(PERSON.place)}, ${esc(PERSON.country)}</p>
    <p class="reach"><a href="mailto:${PERSON.email}">${PERSON.email}</a><a href="tel:${PERSON.phone.replace(/\s/g, '')}">${PERSON.phone}</a><a href="${PERSON.linkedin}">${short(PERSON.linkedin)}</a><a href="${PERSON.github}">${short(PERSON.github)}</a></p>
    <button type="button" data-print>Save as PDF</button>
  </header>
  <section><h2>Experience</h2>${ROLES.map((r) => `
    <article><h3>${esc(r.role)}</h3><p class="at">${esc(r.org)}, ${esc(r.where)}<time>${esc(r.years)}</time></p>${list([...r.built, r.led, r.worked])}<p class="with">${r.stack.map(esc).join(', ')}</p></article>`).join('')}</section>
  <section><h2>Skills</h2><dl class="skills">${STACK.map((g) => `<div><dt>${esc(g.title)}</dt><dd>${g.items.map(esc).join(', ')}</dd></div>`).join('')}</dl></section>
  <section class="cv-record">${record()}</section>
  <p class="caveat">Updated ${esc(PERSON.updated)}.</p>`
