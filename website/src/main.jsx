import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import App from './App.jsx'
import { installLogoLight } from './logoLight.js'
import './styles.css'

const root = document.getElementById('root')
const app = <StrictMode><App /></StrictMode>
// Built pages carry the route pre-rendered (scripts/prerender.mjs), so the app
// hydrates it; the dev server serves an empty root and renders from scratch.
// An unknown address gets the prerendered home page from the server, so the 404
// page renders fresh instead of hydrating markup that doesn't match.
const known = ['/', '/experience', '/education', '/projects', '/open-source'].includes(window.location.pathname.replace(/\/$/, '') || '/')
if (root.firstElementChild && known) hydrateRoot(root, app)
else {
  root.replaceChildren()
  createRoot(root).render(app)
}
installLogoLight()
// Tell the first-visit loader the app is mounted, once its effects (which register
// what they still load) have run.
requestAnimationFrame(() => requestAnimationFrame(() => window.__splashAppReady?.()))
// iOS Safari only applies :active (the rows' pressed state) once a touch listener exists.
document.addEventListener('touchstart', () => {}, { passive: true })
// The paper texture loads after the page has painted, so it never delays first paint.
const addPaper = () => (window.requestIdleCallback || setTimeout)(() => document.documentElement.classList.add('paper'))
if (document.readyState === 'complete') addPaper()
else window.addEventListener('load', addPaper, { once: true })
