// Renders every app route into its page, so visitors see the content before the
// React bundle has loaded; main.jsx then hydrates it. Runs last in `npm run build`,
// after the server bundle is built with `vite build --ssr src/entry-server.jsx`.
import { readFile, writeFile } from 'node:fs/promises'
import { render } from '../dist-ssr/entry-server.js'
import { SEO_BY_PATH } from '../src/seo.js'

const EMPTY_ROOT = '<div id="root"></div>'
let pages = 0
for (const path of Object.keys(SEO_BY_PATH)) {
  const html = render(path)
  const files = path === '/' ? ['index.html'] : [`${path.slice(1)}/index.html`, `${path.slice(1)}.html`]
  for (const file of files) {
    const url = new URL(`../dist/${file}`, import.meta.url)
    const page = await readFile(url, 'utf8')
    if (!page.includes(EMPTY_ROOT)) throw new Error(`dist/${file} has no empty #root to fill.`)
    await writeFile(url, page.replace(EMPTY_ROOT, () => `<div id="root">${html}</div>`))
    pages += 1
  }
}
console.log(`Pre-rendered ${Object.keys(SEO_BY_PATH).length} routes into ${pages} pages.`)
