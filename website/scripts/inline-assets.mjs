// Puts the built stylesheet and script inside dist/index.html, so a page is one file:
// the first paint and every interaction need no second request. Runs right after
// `vite build`: the content pages and the route pages are all generated from this file.
import { readFile, rm, writeFile } from 'node:fs/promises'
import { minifySync } from 'vite'

const DIST = new URL('../dist/', import.meta.url)
const htmlUrl = new URL('index.html', DIST)
let html = await readFile(htmlUrl, 'utf8')

const link = html.match(/\s*<link rel="stylesheet"[^>]*href="\/(assets\/[^"]+\.css)"[^>]*>/)
if (!link) throw new Error('dist/index.html has no stylesheet link to inline.')
const css = (await readFile(new URL(link[1], DIST), 'utf8')).trim()

const module = html.match(/\s*<script type="module"[^>]*src="\/(assets\/[^"]+\.js)"[^>]*><\/script>/)
if (!module) throw new Error('dist/index.html has no script to inline.')
const js = (await readFile(new URL(module[1], DIST), 'utf8')).trim()
// React belongs to the build only; a script this big means it (or the profile data) got in.
if (js.length > 16_000) throw new Error(`The page script is ${js.length} bytes; it must stay small (see src/main.js).`)

// The comments and spacing in index.html are for people reading the source.
const minify = (code) => {
  const { code: small, errors } = minifySync('inline.js', code)
  if (errors.length) throw new Error(`Could not minify an inline script: ${errors[0].message}`)
  return small.trim()
}
html = html
  .replace(module[0], '')
  .replace(link[0], () => `\n    <style>${css}</style>`)
  .replace(/<!--(?! SEO:)[\s\S]*?-->\s*/g, '')
  .replace(/<style>([\s\S]*?)<\/style>/g, (_, code) => `<style>${code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim()}</style>`)
  .replace(/<script>([\s\S]*?)<\/script>/g, (_, code) => `<script>${minify(code)}</script>`)
  .replace(/(<script type="speculationrules">)([\s\S]*?)(<\/script>)/, (_, open, rules, close) => open + JSON.stringify(JSON.parse(rules)) + close)
  .replace('</body>', () => `<script>(()=>{${js.replaceAll('</script', '<\\/script')}})()</script>\n  </body>`)
await writeFile(htmlUrl, html)
await rm(new URL('assets/', DIST), { recursive: true })
console.log(`Inlined ${css.length} bytes of CSS and ${js.length} bytes of JavaScript into dist/index.html.`)
