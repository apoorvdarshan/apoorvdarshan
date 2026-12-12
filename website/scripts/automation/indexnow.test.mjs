import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { INDEXNOW_KEY, changedUrls, indexNowPayload, sitemapEntries } from '../indexnow.mjs'

const sitemap = (entries) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map(([path, lastmod]) => `  <url><loc>https://apoorvdarshan.com${path}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`

test('the key file served at the site root holds the key', async () => {
  assert.match(INDEXNOW_KEY, /^[a-f0-9]{32}$/)
  const file = await readFile(new URL(`../../public/${INDEXNOW_KEY}.txt`, import.meta.url), 'utf8')
  assert.equal(file.trim(), INDEXNOW_KEY)
})

test('sitemap entries are read with and without a lastmod', () => {
  const entries = sitemapEntries(sitemap([['/', ''], ['/hire', '2026-12-12']]))
  assert.deepEqual([...entries], [['https://apoorvdarshan.com/', ''], ['https://apoorvdarshan.com/hire', '2026-12-12']])
  assert.equal(sitemapEntries('not xml').size, 0)
})

test('only new and re-dated URLs count as changed', () => {
  const previous = sitemap([['/', ''], ['/hire', '2026-12-07'], ['/about', '2026-12-07'], ['/gone', '2026-12-01']])
  const current = sitemap([['/', ''], ['/hire', '2026-12-12'], ['/about', '2026-12-07'], ['/services', '2026-12-12']])
  assert.deepEqual(changedUrls(previous, current), ['https://apoorvdarshan.com/hire', 'https://apoorvdarshan.com/services'])
  assert.deepEqual(changedUrls(current, current), [])
})

test('the payload names this host and drops foreign or repeated URLs', () => {
  const payload = indexNowPayload(['https://apoorvdarshan.com/hire', 'https://apoorvdarshan.com/hire', 'https://example.com/x', 'https://apoorvdarshan.com.evil.example/x'])
  assert.equal(payload.host, 'apoorvdarshan.com')
  assert.equal(payload.key, INDEXNOW_KEY)
  assert.equal(payload.keyLocation, `https://apoorvdarshan.com/${INDEXNOW_KEY}.txt`)
  assert.deepEqual(payload.urlList, ['https://apoorvdarshan.com/hire'])
})