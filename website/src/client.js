// Everything the pages do in the browser. The pages themselves are finished HTML
// (React renders them at build time and is never sent to visitors); this script is
// inlined into each one by scripts/inline-assets.mjs, so keep it small.
import { archiveStatus, filterGroups, normalize } from './archiveSearch.js'
import { installFollowHand } from './followHand.js'
import { installLogoLight } from './logoLight.js'

const $$ = (selector, root = document) => [...root.querySelectorAll(selector)]

// Runs once the page is really on screen, not while a browser prepares it in advance.
function whenShown(callback) {
  if (document.prerendering) document.addEventListener('prerenderingchange', callback, { once: true })
  else callback()
}

// Live star and download counts refresh the built-in ones, but only after the page has
// loaded and only for the rows near the screen.
const STAR = '<span class="badge-label" aria-hidden="true"><svg class="metric-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.6l2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.3l-5.8 3.1 1.2-6.5L2.6 9.4l6.5-.8z"></path></svg>stars</span><span class="badge-value" aria-hidden="true"></span><span class="visually-hidden"></span>'

function showCount(badge, count, unit) {
  badge.querySelector('.badge-value').textContent = count
  badge.querySelector('.visually-hidden').textContent = `${count} ${unit}`
}

async function refreshCount(badge) {
  const { stars, downloads, unit, own } = badge.dataset
  const url = new URL(stars || downloads)
  if (stars) url.searchParams.set('format', 'json')
  const response = await fetch(url, { priority: 'low' })
  if (!response.ok) return
  const data = await response.json()
  if (downloads) {
    const message = typeof data.message === 'string' ? data.message.trim() : ''
    if (/^\d[\d.,]*[kKmM]?\+?$/.test(message)) showCount(badge, message, unit)
    return
  }
  const count = data.formatted
  if (typeof count !== 'string') return
  // My own projects show stars from 5 up.
  if (!count || (own !== undefined && /^\d+$/.test(count) && Number(count) < 5)) {
    badge.className = ''
    badge.replaceChildren()
    return
  }
  if (!badge.firstChild) {
    badge.className = 'metric badge badge-stars star-count'
    badge.innerHTML = STAR
  }
  showCount(badge, count, 'GitHub stars')
}

function installLiveCounts() {
  const badges = $$('[data-stars], [data-downloads]')
  if (!badges.length || typeof IntersectionObserver === 'undefined') return
  const near = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue
      near.unobserve(target)
      refreshCount(target).catch(() => {}) // keep the built-in count
    }
  }, { rootMargin: '400px 0px' })
  const idle = window.requestIdleCallback || ((callback) => setTimeout(callback, 1))
  const start = () => idle(() => badges.forEach((badge) => near.observe(badge)), { timeout: 1500 })
  if (document.readyState === 'complete') start()
  else window.addEventListener('load', start, { once: true })
}

// This site's own visitor count from the shared counter (visit-counter/ in the repository). It counts this
// browser at most once a day and shows nothing until the count loads, or at all if the request fails.
const VISIT_API = 'https://visits.apoorvdarshan.com/v1/apoorvdarshan'
const VISIT_KEY = 'visit-day'

function installVisitors() {
  const line = document.querySelector('.site-visitors')
  if (!line || window.location.protocol !== 'https:' || /^(localhost|127\.|\[::1\])/.test(window.location.hostname)) return
  const today = new Date().toISOString().slice(0, 10)
  let counted = true // storage blocked: only read, so a browser without storage cannot inflate the count
  try {
    counted = window.localStorage.getItem(VISIT_KEY) === today
  } catch { /* keep the read-only request */ }
  fetch(VISIT_API, { method: counted ? 'GET' : 'POST', headers: { Accept: 'application/json' }, priority: 'low', keepalive: true })
    .then((response) => (response.ok ? response.json() : null))
    .then((data) => {
      if (!data || !Number.isInteger(data.visits) || data.visits <= 0) return
      try {
        window.localStorage.setItem(VISIT_KEY, today)
      } catch { /* ignore */ }
      line.textContent = `${new Intl.NumberFormat('en-US').format(data.visits)} ${data.visits === 1 ? 'visitor' : 'visitors'}`
      line.classList.remove('site-visitors-pending')
      line.removeAttribute('aria-hidden')
    })
    .catch(() => {})
}

// Search on /projects and /open-source: rows that don't match leave the page, so
// spacing and dividers stay right, and come back in their original order.
function installArchiveSearch() {
  const heading = document.querySelector('.archive-heading')
  if (!heading) return
  const projects = heading.dataset.archive === 'projects'
  const field = heading.querySelector('input')
  const clearButton = heading.querySelector('button')
  const status = heading.querySelector('[role="status"]')
  const nav = heading.querySelector('nav')
  const links = nav ? [...nav.children] : []
  const groups = $$('.detail-section').map((section) => ({
    section,
    list: section.querySelector('ul'),
    items: $$('li', section).map((row) => ({
      row,
      searchText: `${row.dataset.search} ${normalize(row.querySelector('.entry-summary')?.lastChild.textContent ?? '')}`,
    })),
  }))
  const update = () => {
    const matches = filterGroups(groups, field.value)
    for (const { list, items } of matches) list.replaceChildren(...items.map(({ row }) => row))
    // The heading itself stays put: moving it would take the focus out of the search box.
    for (const { section } of groups) section.remove()
    heading.after(...matches.map(({ section }) => section))
    status.textContent = archiveStatus(projects, matches.reduce((total, { items }) => total + items.length, 0))
    clearButton.hidden = !field.value
    if (!nav) return
    nav.replaceChildren(...links.filter((link) => matches.some(({ section }) => link.hash === `#${section.id}`)))
    if (matches.length > 1) heading.append(nav)
    else nav.remove()
  }
  const clear = () => {
    field.value = ''
    update()
    field.focus()
  }
  field.addEventListener('input', update)
  field.addEventListener('keydown', (event) => { if (event.key === 'Escape') clear() })
  clearButton.addEventListener('click', clear)
  if (field.value) update() // a reload can restore what was typed
}

const siteLink = (event) => {
  const link = event.target.closest?.('a[href]')
  return link && link.origin === window.location.origin && !link.target && !link.hasAttribute('download') ? link : null
}

function installNavigation() {
  // A link to the page you are on glides to the top instead of loading it again.
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    const link = siteLink(event)
    if (!link || link.hash || link.pathname !== window.location.pathname) return
    event.preventDefault()
    if (window.location.hash) window.history.pushState(null, '', link.pathname)
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
  })

  // A page is fetched into the browser's cache once its link is touched, focused or
  // pointed at for a moment, so the click opens it from there (public/_headers keeps
  // pages fresh for a minute). Chromium can also render it ahead: see index.html.
  if (navigator.connection?.saveData) return
  const fetched = new Set()
  let timer
  const prefetch = (event) => {
    clearTimeout(timer)
    const link = siteLink(event)
    if (!link || link.pathname === window.location.pathname || /\.|^\/resume/.test(link.pathname) || fetched.has(link.pathname)) return
    timer = setTimeout(() => {
      fetched.add(link.pathname)
      fetch(link.pathname, { priority: 'low' }).catch(() => {})
    }, event.type === 'pointerover' ? 80 : 0)
  }
  for (const type of ['pointerover', 'touchstart', 'focusin']) document.addEventListener(type, prefetch, { passive: true })
}

export function install() {
  installArchiveSearch()
  installNavigation()
  installLogoLight()
  whenShown(installVisitors)
  whenShown(installLiveCounts)
  whenShown(installFollowHand)
  // iOS Safari only applies :active (the rows' pressed state) once a touch listener exists.
  document.addEventListener('touchstart', () => {}, { passive: true })
}
