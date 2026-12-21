// Run manually after npm run build, before deploying new portfolio entries.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { buildPages, contentIndex } from './content-pages.mjs'

const built = await buildPages()
const index = contentIndex(built)
const pages = new Map(built.pages.map(page => [page.path, page.html]))
const read = path => readFileSync(new URL(`../dist/${path}.html`, import.meta.url), 'utf8')

test('the featured image and name both lead to the project page', () => {
  const { featured } = built.content.profile
  if (!featured) return
  const section = read('index').match(/<section class="featured">([\s\S]*?)<\/section>/)?.[1]
  const destination = index.projects[featured.name]
  assert.ok(pages.has(destination))
  assert.deepEqual([...section.matchAll(/href="([^"]+)"/g)].map(match => match[1]), [destination, destination])
})

test('every project and contribution has an internal reading destination', () => {
  for (const [route, items, destinations, key] of [
    ['projects', built.content.projects, index.projects, 'name'],
    ['open-source', built.content.profile.openSource, index.openSource, 'url'],
  ]) {
    const html = read(route)
    const links = [...html.matchAll(/class="entry-body"><a [^>]*href="([^"]+)"/g)].map(match => match[1])
    assert.deepEqual(links.sort(), items.map(item => destinations[item[key]]).sort())
    assert.equal(html.match(/>Read<\/span>/g)?.length, items.length)
    for (const href of links) {
      const [path, anchor] = href.split('#')
      assert.ok(path.startsWith(`/${route}/`) && pages.has(path), href)
      if (anchor) assert.ok(pages.get(path).includes(`id="${anchor}"`), href)
    }
  }
})
