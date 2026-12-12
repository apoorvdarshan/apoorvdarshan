// Tells IndexNow search engines (Bing, Yandex, Naver, Seznam and others) which
// pages changed in a deploy, so they can recrawl them without waiting. Google
// does not take part in IndexNow; it reads the sitemap.
//
//   node scripts/indexnow.mjs --snapshot   before deploying: save the live sitemap
//   node scripts/indexnow.mjs              after deploying: submit the URLs that are
//                                          new or have a new lastmod since the snapshot
//   node scripts/indexnow.mjs --all        submit every URL in dist/sitemap.xml
//   add --dry-run to print the URLs instead of submitting them
//
// Nothing here may fail a deploy: network and API errors are reported and the
// script still exits 0.

import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { SITE_URL } from '../src/seo.js'

// Public by design: IndexNow proves ownership by finding this key at
// https://apoorvdarshan.com/<key>.txt (public/<key>.txt in this repo).
export const INDEXNOW_KEY = '007b563a4b12388fef96bd80ef71c724'

const ENDPOINT = 'https://api.indexnow.org/indexnow'
const ROOT = new URL('../', import.meta.url)
const SNAPSHOT = new URL('node_modules/.cache/indexnow/live-sitemap.xml', ROOT)

/** Sitemap XML → Map of URL → lastmod ('' when the entry has none). */
export function sitemapEntries(xml) {
  const entries = new Map()
  for (const [, body] of String(xml ?? '').matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = /<loc>([^<]+)<\/loc>/.exec(body)?.[1]?.trim()
    if (loc) entries.set(loc, /<lastmod>([^<]+)<\/lastmod>/.exec(body)?.[1]?.trim() ?? '')
  }
  return entries
}

/** URLs in the current sitemap that the previous one lacks or dates differently. */
export function changedUrls(previousXml, currentXml) {
  const previous = sitemapEntries(previousXml)
  return [...sitemapEntries(currentXml)]
    .filter(([loc, lastmod]) => !previous.has(loc) || previous.get(loc) !== lastmod)
    .map(([loc]) => loc)
}

/** The request body IndexNow expects. URLs on other hosts are dropped. */
export function indexNowPayload(urls) {
  return {
    host: new URL(SITE_URL).host,
    key: INDEXNOW_KEY,
    keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
    urlList: [...new Set(urls)].filter((url) => url === SITE_URL || url.startsWith(`${SITE_URL}/`)),
  }
}

async function snapshot() {
  const response = await fetch(`${SITE_URL}/sitemap.xml`, { headers: { 'cache-control': 'no-cache' } })
  if (!response.ok) throw new Error(`the live sitemap answered HTTP ${response.status}`)
  const xml = await response.text()
  const count = sitemapEntries(xml).size
  if (!count) throw new Error('the live sitemap lists no URLs')
  await mkdir(new URL('./', SNAPSHOT), { recursive: true })
  await writeFile(SNAPSHOT, xml)
  console.log(`IndexNow: saved the live sitemap (${count} URLs).`)
}

async function submit({ all, dryRun }) {
  const current = await readFile(new URL('dist/sitemap.xml', ROOT), 'utf8')
  let urls
  if (all) {
    urls = [...sitemapEntries(current).keys()]
  } else {
    let previous
    try {
      previous = await readFile(SNAPSHOT, 'utf8')
    } catch {
      console.warn('IndexNow: no snapshot of the previous sitemap, so nothing was submitted. Run with --snapshot before deploying.')
      return
    }
    urls = changedUrls(previous, current)
  }

  const body = indexNowPayload(urls)
  if (!body.urlList.length) {
    console.log('IndexNow: no new or re-dated pages.')
  } else if (dryRun) {
    console.log(`IndexNow (dry run): would submit ${body.urlList.length} URLs:\n${body.urlList.join('\n')}`)
    return
  } else {
    const response = await fetch(ENDPOINT, { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify(body) })
    // 200: accepted. 202: accepted, key file not checked yet.
    if (response.status !== 200 && response.status !== 202) throw new Error(`the submission of ${body.urlList.length} URLs answered HTTP ${response.status}`)
    console.log(`IndexNow: submitted ${body.urlList.length} URLs (HTTP ${response.status}).`)
  }
  // A used snapshot must not be compared against a later deploy.
  if (!all) await rm(SNAPSHOT, { force: true })
}

async function main() {
  const args = new Set(process.argv.slice(2))
  if (args.has('--snapshot')) await snapshot()
  else await submit({ all: args.has('--all'), dryRun: args.has('--dry-run') })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await main()
  } catch (error) {
    console.warn(`IndexNow: skipped, ${error.message}.`)
  }
}