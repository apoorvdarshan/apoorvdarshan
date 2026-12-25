import './styles.css'
import { install } from './client.js'

// `npm run dev` serves an empty #root and renders the page with React in the browser.
// The built site has the page in its HTML already, so this branch, React and the
// profile data are left out of it.
if (import.meta.env.DEV) {
  const { mount } = await import('./dev.jsx')
  mount(document.getElementById('root'))
}
install()
