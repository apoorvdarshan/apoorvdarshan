// Renders an app route to HTML at build time; see scripts/prerender.mjs.
import { renderToString } from 'react-dom/server'
import App from './App.jsx'

export function render(path) {
  return renderToString(<App initialPath={path} />)
}
