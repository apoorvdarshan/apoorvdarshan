// A laser-pointer cursor for mouse users: a glowing red dot with a fading tail
// that follows the pointer, a ring around it over anything clickable and a ripple
// on every click. Only on devices with a fine pointer that can hover, and off for
// people who prefer reduced motion. The app calls this from main.jsx and
// scripts/content-pages.mjs inlines it into the static pages, so it must stay
// self-contained.
export function installLaserCursor() {
  if (!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const CLICKABLE = 'a[href], button, summary, label, select, input, textarea, [role="button"]'
  const TAIL_MS = 280
  const RIPPLE_MS = 550
  const RED = '255, 45, 45'
  const canvas = document.createElement('canvas')
  canvas.className = 'laser-cursor'
  canvas.setAttribute('aria-hidden', 'true')
  const context = canvas.getContext('2d')
  const trail = []
  const ripples = []
  let pointer = null
  let overClickable = false
  let pressed = false
  let size = 4.5
  let frame = 0
  let ratio = 1

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(draw)
  }
  const resize = () => {
    ratio = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(window.innerWidth * ratio)
    canvas.height = Math.round(window.innerHeight * ratio)
    schedule()
  }

  function draw(now) {
    frame = 0
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    context.clearRect(0, 0, window.innerWidth, window.innerHeight)
    while (trail.length && now - trail[0].time > TAIL_MS) trail.shift()
    while (ripples.length && now - ripples[0].time > RIPPLE_MS) ripples.shift()
    context.lineCap = 'butt'
    context.shadowColor = `rgba(${RED}, .9)`
    for (let index = 1; index < trail.length; index += 1) {
      const life = Math.max(0, 1 - (now - trail[index].time) / TAIL_MS)
      context.shadowBlur = 10 * life
      context.strokeStyle = `rgba(${RED}, ${0.65 * life})`
      context.lineWidth = 0.5 + 5 * life
      context.beginPath()
      context.moveTo(trail[index - 1].x, trail[index - 1].y)
      context.lineTo(trail[index].x, trail[index].y)
      context.stroke()
    }
    for (const ripple of ripples) {
      const progress = Math.min(1, (now - ripple.time) / RIPPLE_MS)
      context.shadowBlur = 12 * (1 - progress)
      context.strokeStyle = `rgba(${RED}, ${0.7 * (1 - progress)})`
      context.lineWidth = 0.4 + 2.2 * (1 - progress)
      context.beginPath()
      context.arc(ripple.x, ripple.y, 6 + 30 * (1 - (1 - progress) ** 3), 0, Math.PI * 2)
      context.stroke()
    }
    let moving = trail.length > 1 || ripples.length > 0
    if (pointer) {
      const target = pressed ? 3.5 : overClickable ? 7 : 4.5
      size += (target - size) * 0.35
      if (Math.abs(target - size) > 0.05) moving = true
      context.shadowBlur = 16
      context.fillStyle = `rgb(${RED})`
      context.beginPath()
      context.arc(pointer.x, pointer.y, size, 0, Math.PI * 2)
      context.fill()
      context.shadowBlur = 0
      context.fillStyle = 'rgba(255, 236, 236, .95)'
      context.beginPath()
      context.arc(pointer.x, pointer.y, size * 0.42, 0, Math.PI * 2)
      context.fill()
      if (overClickable) {
        context.strokeStyle = `rgba(${RED}, .45)`
        context.lineWidth = 1.2
        context.beginPath()
        context.arc(pointer.x, pointer.y, size + 7, 0, Math.PI * 2)
        context.stroke()
      }
    }
    if (moving) schedule()
  }

  const aimAt = (element) => {
    overClickable = Boolean(element?.closest?.(CLICKABLE))
  }
  document.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return
    if (!canvas.isConnected) {
      document.body.append(canvas)
      document.documentElement.classList.add('laser-on')
      resize()
    }
    const coalesced = event.getCoalescedEvents?.() ?? []
    for (const point of coalesced.length ? coalesced : [event]) trail.push({ x: point.clientX, y: point.clientY, time: point.timeStamp || performance.now() })
    pointer = { x: event.clientX, y: event.clientY }
    aimAt(event.target)
    schedule()
  }, { passive: true })
  document.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse') return
    pressed = true
    ripples.push({ x: event.clientX, y: event.clientY, time: performance.now() })
    schedule()
  }, { passive: true })
  document.addEventListener('pointerup', () => {
    pressed = false
    schedule()
  }, { passive: true })
  document.addEventListener('mouseout', (event) => {
    if (event.relatedTarget) return
    pointer = null
    trail.length = 0
    schedule()
  })
  window.addEventListener('scroll', () => {
    if (!pointer) return
    aimAt(document.elementFromPoint(pointer.x, pointer.y))
    schedule()
  }, { passive: true })
  window.addEventListener('resize', resize)
}
