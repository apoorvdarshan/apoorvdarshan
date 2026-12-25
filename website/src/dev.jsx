// Only for `npm run dev`; see main.js.
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import App, { NOT_FOUND, ROUTES } from './App.jsx'

export function mount(root) {
  const path = window.location.pathname.replace(/\/$/, '') || '/'
  flushSync(() => createRoot(root).render(<App path={ROUTES.has(path) ? path : NOT_FOUND} />))
}
