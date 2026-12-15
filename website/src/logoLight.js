// Touch screens have no hover, so there an entry's icon or logo turns to colour while
// the entry passes the middle of the screen, and for a moment after it is tapped.
// The app calls this from main.jsx; scripts/content-pages.mjs inlines it into the
// static write-up pages, so it must stay self-contained.
export function installLogoLight() {
  const SELECTOR = '.icon-list li, .org-list li, .book-list li, .brand-tile, .featured, .content-heading'
  const timers = new WeakMap()
  document.addEventListener('pointerdown', (event) => {
    const entry = event.pointerType !== 'mouse' && event.target.closest?.(SELECTOR)
    if (!entry) return
    clearTimeout(timers.get(entry))
    entry.classList.add('is-lit')
  }, { passive: true })
  const release = (event) => {
    const entry = event.target.closest?.(SELECTOR)
    if (!entry?.classList.contains('is-lit')) return
    clearTimeout(timers.get(entry))
    timers.set(entry, setTimeout(() => entry.classList.remove('is-lit'), 1500))
  }
  document.addEventListener('pointerup', release, { passive: true })
  document.addEventListener('pointercancel', release, { passive: true })

  if (!window.matchMedia?.('(hover: none)').matches || typeof IntersectionObserver === 'undefined') return
  const band = new IntersectionObserver((entries) => {
    for (const entry of entries) entry.target.classList.toggle('is-centred', entry.isIntersecting)
  }, { rootMargin: '-40% 0px -40% 0px' })
  const watched = new Set()
  let queued = false
  const scan = () => {
    queued = false
    for (const element of watched) {
      if (element.isConnected) continue
      band.unobserve(element)
      watched.delete(element)
    }
    for (const element of document.querySelectorAll(SELECTOR)) {
      if (watched.has(element)) continue
      watched.add(element)
      band.observe(element)
    }
  }
  scan()
  new MutationObserver(() => {
    if (queued) return
    queued = true
    requestAnimationFrame(scan)
  }).observe(document.body, { childList: true, subtree: true })
}
