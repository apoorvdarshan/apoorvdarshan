// Renders an app route to HTML at build time; see scripts/prerender.mjs.
import { renderToStaticMarkup } from 'react-dom/server'
import App, { NOT_FOUND } from './App.jsx'

export const render = (path) => renderToStaticMarkup(<App path={path} />)
export { NOT_FOUND }
