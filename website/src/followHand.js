// An arm stretches out of the black hole in the page intro, its finger taps "Follow me
// on X", and the hole pulls it back in. It plays once, when the button is on screen, and
// never with reduced motion.
const LENGTH = 3800
const REACH = 0.42 // shares of LENGTH: the hand arrives, taps, and starts back
const TAP = 0.47
const LEAVE = 0.66
const STEPS = [...Array(25).keys()].map((step) => step / 24)

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2)
const easeIn = (t) => t ** 2.6

// From the wrist, the fingertip is this far left and up in the upright drawing (px).
const TIP_X = 12
const TIP_Y = 60

function play(intro, button, hole) {
  const hand = intro.querySelector('.follow-hand')
  const arm = intro.querySelector('.follow-arm')
  const base = intro.getBoundingClientRect()
  const from = hole.getBoundingClientRect()
  const to = button.getBoundingClientRect()
  const start = { x: from.left + from.width / 2 - base.left, y: from.top + from.height / 2 - base.top }
  const tip = { x: to.right - base.left - 13, y: to.bottom - base.top - 13 }

  // The finger points away from the hole: left on wide screens, up on phones.
  const angle = Math.max(-1.4, Math.min(1.4, -Math.atan2(start.x - tip.x, start.y - tip.y)))
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
  const wrist = { x: tip.x + TIP_X * cos - TIP_Y * sin, y: tip.y + TIP_X * sin + TIP_Y * cos }
  const bend = Math.hypot(start.x - wrist.x, start.y - wrist.y) * 0.3
  const lines = arm.querySelectorAll('path')
  for (const line of lines) line.setAttribute('d', `M${start.x} ${start.y}Q${wrist.x - sin * bend} ${wrist.y + cos * bend} ${wrist.x} ${wrist.y}`)
  const fade = arm.querySelector('linearGradient')
  for (const [name, value] of Object.entries({ x1: start.x, y1: start.y, x2: wrist.x, y2: wrist.y })) fade.setAttribute(name, value)

  // Hand and arm share these steps, so the wrist never leaves the end of the arm.
  const total = lines[0].getTotalLength()
  const steps = [
    ...STEPS.map((t) => [easeInOut(t), t * REACH]),
    ...STEPS.map((t) => [1 - easeIn(t), LEAVE + t * (1 - LEAVE)]),
  ]
  const poses = steps.map(([out, offset]) => {
    const at = lines[0].getPointAtLength(total * out)
    const before = lines[0].getPointAtLength(Math.max(0, total * out - 2))
    const after = lines[0].getPointAtLength(Math.min(total, total * out + 2))
    const turn = Math.atan2(after.x - before.x, before.y - after.y)
    return { offset, place: `translate(${at.x}px, ${at.y}px) rotate(${turn}rad)`, size: 0.25 + 0.65 * out, opacity: Math.min(1, out * 9) }
  })
  const frame = ({ offset, place, size, opacity }, scale = size) => ({ offset, opacity, transform: `${place} scale(${scale})` })
  const there = poses[STEPS.length - 1]
  hand.animate([
    ...poses.slice(0, STEPS.length).map((pose) => frame(pose)),
    frame({ ...there, offset: TAP - 0.02 }, 0.84),
    frame({ ...there, offset: TAP }, 1),
    frame({ ...there, offset: TAP + 0.05 }, 0.9),
    ...poses.slice(STEPS.length).map((pose) => frame(pose)),
  ], LENGTH)
  for (const line of lines) line.animate(steps.map(([out, offset]) => ({ offset, strokeDashoffset: 1 - out })), LENGTH)
  arm.animate({ opacity: [1, 1] }, LENGTH)

  const delay = LENGTH * TAP
  button.animate({ scale: [1, 0.93, 1.05, 1] }, { delay: delay - 30, duration: 560, easing: 'ease-out' })
  button.animate({
    boxShadow: ['0 0 0 0 #ff9a2ee6, 0 0 0 0 #ff9a2e99', '0 0 0 7px #ff9a2e59, 0 0 34px 6px #ff9a2e80', '0 0 0 18px #ff9a2e00, 0 0 44px 10px #ff9a2e00'],
  }, { delay, duration: 1300, easing: 'ease-out' })
  // The black hole stirs as it lets the arm out and again as it swallows it.
  hole.animate({ scale: [1, 1.05, 1] }, { duration: 1000, easing: 'ease-out' })
  hole.animate({ scale: [1, 1.06, 1] }, { delay: LENGTH - 200, duration: 800, easing: 'ease-out' })
}

export function installFollowHand() {
  const button = document.querySelector('.intro-follow a')
  const hole = document.querySelector('.observation img')
  if (!button?.animate || !hole || typeof IntersectionObserver === 'undefined') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  // The observer stays quiet in a background tab, so the hand waits until someone looks.
  new IntersectionObserver(([{ isIntersecting }], observer) => {
    if (!isIntersecting) return
    observer.disconnect()
    hole.decode().catch(() => {}).then(() => setTimeout(() => {
      // Someone already on the button needs no hint.
      if (!button.matches(':hover, :focus-visible')) play(button.closest('.intro'), button, hole)
    }, 900))
  }, { threshold: 1 }).observe(button)
}
