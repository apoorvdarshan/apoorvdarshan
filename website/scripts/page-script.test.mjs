// Run manually after npm run build, before deploying: the pages must stay finished HTML
// that needs no framework, and search must still find every entry by every word.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { parse } from 'parse5'
import { buildPages, contentIndex } from './content-pages.mjs'
import { filterGroups, indexGroup, normalize } from '../src/archiveSearch.js'

const DIST = new URL('../dist/', import.meta.url)
const read = file => readFileSync(new URL(file, DIST), 'utf8')
const attribute = (node, name) => node.attrs?.find(entry => entry.name === name)?.value
const find = (node, match, found = []) => {
  if (match(node)) found.push(node)
  for (const child of node.childNodes ?? []) find(child, match, found)
  return found
}
const text = node => node.nodeName === '#text' ? node.value : (node.childNodes ?? []).map(text).join('')
const hasClass = name => node => attribute(node, 'class')?.split(' ').includes(name)

test('every page is one file with a small inline script and no framework', () => {
  const pages = readdirSync(DIST, { recursive: true }).filter(file => file.endsWith('.html'))
  assert.ok(pages.length > 100)
  for (const page of pages) {
    const html = read(page)
    assert.doesNotMatch(html, /<script[^>]* src=|<link rel="stylesheet"/, page)
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    assert.equal(scripts.length, 2, page)
    assert.ok(scripts.reduce((total, [, code]) => total + code.length, 0) < 16_000, page)
    assert.match(html, /<h1/, page)
  }
})

test('unknown addresses get the not-found page', () => {
  const html = read('404.html')
  assert.match(html, /content="noindex"/)
  assert.match(html, /This page isn’t here/)
  assert.match(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'), /"not_found_handling": "404-page"/)
})

test('search in the built pages finds the same entries as the full index', async () => {
  const built = await buildPages()
  const { profile } = built.content
  const { listingCopy, projectKeywords } = contentIndex(built)
  const copy = item => ({ ...item, description: listingCopy[item.url] ?? item.description })
  const same = name => name
  for (const [page, groups] of [
    ['projects', [
      { name: 'Mobile Apps', items: profile.apps }, { name: 'Games', items: profile.games },
      { name: 'Chrome extensions', items: profile.extensions }, ...profile.projectSections,
      ...(profile.featured ? [{ name: 'Featured', items: [profile.featured] }] : []),
    ]],
    ['open-source', [{ name: '', items: profile.openSource }]],
  ]) {
    const full = groups.map(group => indexGroup({ ...group, items: group.items.map(copy) }, same, projectKeywords))
    const rows = find(parse(read(`${page}.html`)), node => attribute(node, 'data-search') !== undefined).map(row => ({
      searchText: `${attribute(row, 'data-search')} ${normalize(text(find(row, hasClass('entry-summary'))[0]?.childNodes.at(-1) ?? {}))}`,
    }))
    const items = full.flatMap(group => group.items)
    assert.equal(rows.length, items.length)
    const words = new Set(items.flatMap(item => item.searchText.split(/\s+/)))
    assert.ok(words.size > 200)
    for (const word of words) {
      const hits = new Set(filterGroups([{ items: rows.map((row, index) => ({ ...row, index })) }], word)[0]?.items.map(row => row.index))
      items.forEach((item, index) => {
        if (item.searchText.includes(word)) assert.ok(hits.has(index), `“${word}” no longer finds ${item.name}`)
      })
    }
  }
})
