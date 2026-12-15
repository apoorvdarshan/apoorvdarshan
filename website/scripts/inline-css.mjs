// Puts the built stylesheet inside dist/index.html, so the first paint needs no
// second request. Runs right after `vite build`: the content pages and the route
// pages are all generated from this file.
import { readFile, writeFile } from 'node:fs/promises'

const htmlUrl = new URL('../dist/index.html', import.meta.url)
const html = await readFile(htmlUrl, 'utf8')
const link = html.match(/<link rel="stylesheet"[^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/)
if (!link) throw new Error('dist/index.html has no stylesheet link to inline.')
const css = await readFile(new URL(`../dist${link[1]}`, import.meta.url), 'utf8')
await writeFile(htmlUrl, html.replace(link[0], () => `<style>${css.trim()}</style>`))
console.log(`Inlined ${link[1]} into dist/index.html (${css.length} bytes).`)
