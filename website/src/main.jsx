import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import App from './App.jsx'
import { installLogoLight } from './logoLight.js'
import './styles.css'

const root = document.getElementById('root')
const app = <StrictMode><App /></StrictMode>
// Built pages carry the route pre-rendered (scripts/prerender.mjs), so the app
// hydrates it; the dev server serves an empty root and renders from scratch.
if (root.firstElementChild) hydrateRoot(root, app)
else createRoot(root).render(app)
installLogoLight()
// iOS Safari only applies :active (the rows' pressed state) once a touch listener exists.
document.addEventListener('touchstart', () => {}, { passive: true })
