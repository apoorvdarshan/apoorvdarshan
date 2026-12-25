// Renders every app route into its page with React, which stays here: visitors get
// finished HTML. Runs last in `npm run build`, after the server bundle is built with
// `vite build --ssr src/entry-server.jsx`.
import { readFile, writeFile } from 'node:fs/promises'
import { NOT_FOUND, render } from '../dist-ssr/entry-server.js'
import { SEO_BY_PATH } from '../src/seo.js'

const EMPTY_ROOT = '<div id="root"></div>'
const routes = Object.keys(SEO_BY_PATH).map((path) => [path, path === '/' ? ['index.html'] : [`${path.slice(1)}/index.html`, `${path.slice(1)}.html`]])
let pages = 0
for (const [path, files] of [...routes, [NOT_FOUND, ['404.html']]]) {
  const html = render(path)
  for (const file of files) {
    const url = new URL(`../dist/${file}`, import.meta.url)
    const page = await readFile(url, 'utf8')
    if (!page.includes(EMPTY_ROOT)) throw new Error(`dist/${file} has no empty #root to fill.`)
    await writeFile(url, page.replace(EMPTY_ROOT, () => `<div id="root">${html}</div>`))
    pages += 1
  }
}
console.log(`Pre-rendered ${routes.length} routes and the 404 page into ${pages} pages.`)
