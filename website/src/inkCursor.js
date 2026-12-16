// Two small hand-made touches, both off for people who prefer reduced motion.
//
// The ink cursor (mouse only): a pen-point dot in the text colour. Over plain text it
// thins into a caret; over anything clickable it shrinks and a small paper tag trails
// behind it saying what a click does ("read", "repo", "PR", "open", "pdf"…). The dot
// and tag move with transforms in one requestAnimationFrame loop that stops once they
// settle. Touch screens keep their normal behaviour.
//
// The heading strokes: each section heading has a pen stroke under it (styles.css),
// drawn in once as the heading scrolls into view.
//
// The app calls this from main.jsx and scripts/content-pages.mjs inlines it into the
// static pages, so it must stay self-contained.
export function installInk() {
  if (!window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const root = document.documentElement

  // Heading strokes
  if (typeof IntersectionObserver !== 'undefined') {
    root.classList.add('ink-reveal')
    const strokes = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('is-drawn')
        strokes.unobserve(entry.target)
      }
    }, { rootMargin: '0px 0px -10% 0px' })
    let queued = false
    const scan = () => {
      queued = false
      for (const heading of document.querySelectorAll('main h2:not([data-ink])')) {
        heading.dataset.ink = ''
        strokes.observe(heading)
      }
    }
    scan()
    new MutationObserver(() => {
      if (queued) return
      queued = true
      requestAnimationFrame(scan)
    }).observe(document.body, { childList: true, subtree: true })
  }

  // Ink cursor
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
  const CLICKABLE = 'a[href], button, summary, label, select, [role="button"]'
  const TEXT = 'p, li, blockquote, h1, h2, h3, dd, dt, td, th, figcaption'
  const FIELD = 'input, textarea, select, [contenteditable="true"]'

  const layer = document.createElement('div')
  layer.className = 'ink-cursor'
  layer.setAttribute('aria-hidden', 'true')
  layer.innerHTML = '<span class="ink-dot-pos"><span class="ink-dot"></span></span><span class="ink-tag-pos"><span class="ink-tag"></span></span>'
  const dotPos = layer.firstChild
  const tagPos = layer.lastChild
  const tag = tagPos.firstChild

  const pointer = { x: -100, y: -100 }
  const dot = { x: -100, y: -100 }
  const trail = { x: -100, y: -100 }
  let frame = 0
  let shown = false

  function label(element) {
    if (element.matches('.toggle-switch')) return root.dataset.theme === 'dark' ? 'light' : 'dark'
    if (element.matches('summary')) return element.parentElement?.open ? 'close' : 'open'
    if (!element.matches('a[href]')) return ''
    const href = element.getAttribute('href')
    if (element.hasAttribute('download')) return 'save'
    if (href.startsWith('mailto:')) return 'mail'
    if (href.startsWith('#')) return 'jump'
    let url
    try { url = new URL(href, window.location.href) } catch { return 'open' }
    if (url.origin === window.location.origin) {
      if (url.pathname.startsWith('/resume') || url.pathname.endsWith('.pdf')) return 'pdf'
      return /^\/(projects|open-source|hire|categories)\/./.test(url.pathname) ? 'read' : 'go'
    }
    if (url.hostname === 'github.com') return /\/pulls?(\/|$)/.test(url.pathname) ? 'PR' : 'repo'
    if (/(^|\.)apps\.apple\.com$|(^|\.)play\.google\.com$/.test(url.hostname)) return 'app'
    return 'open'
  }

  function aim(target) {
    const element = target?.closest ? target : target?.parentElement
    if (!element) return
    const clickable = element.closest(CLICKABLE)
    let state = 'idle'
    if (element.closest(FIELD)) state = 'field'
    else if (clickable) state = 'link'
    else if (element.closest(TEXT)) state = 'text'
    const text = state === 'link' ? label(clickable) : ''
    if (text && tag.textContent !== text) tag.textContent = text
    layer.dataset.state = state
    layer.classList.toggle('has-tag', Boolean(text))
  }

  function step() {
    frame = 0
    dot.x += (pointer.x - dot.x) * 0.55
    dot.y += (pointer.y - dot.y) * 0.55
    trail.x += (pointer.x - trail.x) * 0.2
    trail.y += (pointer.y - trail.y) * 0.2
    dotPos.style.transform = `translate3d(${dot.x}px, ${dot.y}px, 0)`
    tagPos.style.transform = `translate3d(${trail.x + 14}px, ${trail.y + 16}px, 0)`
    if (Math.abs(pointer.x - trail.x) > 0.2 || Math.abs(pointer.y - trail.y) > 0.2) frame = requestAnimationFrame(step)
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(step)
  }

  document.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return
    pointer.x = event.clientX
    pointer.y = event.clientY
    if (!layer.isConnected) document.body.append(layer)
    if (!shown) {
      shown = true
      dot.x = trail.x = pointer.x
      dot.y = trail.y = pointer.y
      root.classList.add('ink-on')
      layer.classList.add('is-shown')
    }
    aim(event.target)
    schedule()
  }, { passive: true })
  document.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') layer.classList.add('is-pressed')
  }, { passive: true })
  document.addEventListener('pointerup', () => {
    layer.classList.remove('is-pressed')
    // A click can change what the element does next (theme toggle, details).
    requestAnimationFrame(() => aim(document.elementFromPoint(pointer.x, pointer.y)))
  }, { passive: true })
  document.addEventListener('mouseout', (event) => {
    if (event.relatedTarget) return
    shown = false
    layer.classList.remove('is-shown')
  })
  window.addEventListener('scroll', () => {
    if (shown) aim(document.elementFromPoint(pointer.x, pointer.y))
  }, { passive: true })
}