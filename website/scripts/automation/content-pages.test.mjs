import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'
import { article, buildPages, contentIndex, priceLabel, renderPage, sitemapXml, slugify } from '../content-pages.mjs'
import { CONTACT, HIRE_PAGES, SERVICES } from '../../content/site-pages.mjs'
import { filterGroups, indexGroup } from '../../src/archiveSearch.js'
import { SEO_BY_PATH, structuredData } from '../../src/seo.js'

const TEMPLATE = `<!doctype html><html><head>
<meta name="description" content="x" />
<!-- SEO:canonical -->
<!-- SEO:social -->
<!-- SEO:structured-data -->
<title>x</title>
<script type="module" crossorigin src="/assets/index.js"></script>
<link rel="stylesheet" crossorigin href="/assets/index.css">
</head><body><div id="root"></div></body></html>`

const built = await buildPages()

test('every page has a unique, well-formed path and usable metadata', () => {
  const paths = new Set()
  for (const page of built.pages) {
    assert.match(page.path, /^\/[a-z0-9]+(?:[-/][a-z0-9]+)*$/, page.path)
    assert.ok(!paths.has(page.path), `duplicate ${page.path}`)
    paths.add(page.path)
    assert.ok(page.title.length >= 10 && page.title.length <= 110, `${page.path} title length ${page.title.length}`)
    assert.ok(page.description.length >= 50 && page.description.length <= 160, `${page.path} description length ${page.description.length}`)
    assert.ok(page.html.includes('<h1>'), `${page.path} has no heading`)
  }
  assert.ok(built.pages.length >= 20)
})

test('page titles and descriptions are not duplicated', () => {
  for (const key of ['title', 'description']) {
    const seen = new Map()
    for (const page of built.pages) {
      assert.ok(!seen.has(page[key]), `${page.path} repeats the ${key} of ${seen.get(page[key])}`)
      seen.set(page[key], page.path)
    }
  }
})

test('internal links point at pages that exist', () => {
  const known = new Set([...built.pages.map((page) => page.path), '/', '/projects', '/open-source', '/experience', '/education', '/resume'])
  for (const project of built.content.projectPages) {
    for (const shot of project.screenshots ?? []) known.add(`/screenshots/${project.slug}/${shot.file}.webp`)
  }
  for (const page of built.pages) {
    for (const [, href] of page.html.matchAll(/href="(\/[^"#]*)(?:#[^"]*)?"/g)) {
      assert.ok(known.has(href), `${page.path} links to missing ${href}`)
    }
  }
})

test('project screenshot links open local images with the declared dimensions', async () => {
  const galleries = built.content.projectPages.filter(page => page.screenshots?.length)
  for (const slug of ['fud-ai', 'verceltics']) assert.ok(galleries.some(page => page.slug === slug))
  for (const project of galleries) {
    const { html } = built.pages.find(page => page.path === project.path)
    for (const { file, width, height, caption } of project.screenshots) {
      const src = `/screenshots/${project.slug}/${file}.webp`
      assert.ok(caption && html.includes(`href="${src}"`) && html.includes(`src="${src}"`))
      const image = await sharp(new URL(`../../public${src}`, import.meta.url).pathname).metadata()
      assert.deepEqual([image.width, image.height], [width, height], src)
    }
  }
})

test('the TESS Iris listing links to the preprint page and its DOI', () => {
  const path = contentIndex(built).projects['tess-iris-transit']
  assert.equal(path, '/projects/tess-iris-transit')
  const page = built.pages.find(entry => entry.path === path)
  const paper = page.schema.find(entry => entry['@type'] === 'ScholarlyArticle')
  assert.equal(paper.creativeWorkStatus, 'Preprint')
  assert.equal(paper.identifier, 'https://doi.org/10.5281/zenodo.25481443')
  assert.ok(page.html.includes(`href="${paper.identifier}"`))
  assert.ok(page.html.includes('href="https://apoorvdarshan.github.io/tess-iris-transit/"'))
})

test('the hiring introduction offers both contact options before the body', () => {
  for (const page of built.pages.filter(page => /^\/hire(\/|$)/.test(page.path))) {
    const intro = page.html.split('</section>')[0]
    assert.ok(intro.includes(`href="mailto:${CONTACT.email}"`), page.path)
    assert.ok(intro.includes(`href="${CONTACT.booking}"`), page.path)
  }
})

test('archive search combines words across fields and preserves the original order on clear', () => {
  const { projectKeywords } = contentIndex(built)
  const apps = indexGroup({ name: 'Mobile Apps', items: built.content.profile.apps }, name => name, projectKeywords)
  const oss = indexGroup({ name: '', items: built.content.profile.openSource }, name => name)
  const groups = [apps, oss]
  assert.deepEqual(filterGroups(groups, '  FuD AI   kotlin ').flatMap(group => group.items.map(item => item.name)), ['fud-ai'])
  assert.ok(filterGroups(groups, 'mobile SwiftUI')[0].items.some(item => item.name === 'verceltics'))
  const first = oss.items[0]
  assert.ok(filterGroups([oss], first.description)[0].items.includes(first))
  assert.deepEqual(filterGroups(groups, 'no-such-entry-3473'), [])
  assert.equal(filterGroups(groups, '   '), groups)
})

test('hire pages only cite projects that have a page', () => {
  const projects = contentIndex(built).projects
  for (const hire of HIRE_PAGES) {
    const cited = hire.proof.filter((name) => projects[name])
    assert.ok(cited.length >= 3, `${hire.slug} cites ${cited.length} projects with pages`)
  }
})

test('services have a price, a place to book and matching hire pages', () => {
  const ids = new Set()
  const hireSlugs = new Set(HIRE_PAGES.map((hire) => hire.slug))
  for (const service of SERVICES) {
    assert.match(service.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, service.id)
    assert.ok(!ids.has(service.id), `duplicate service ${service.id}`)
    ids.add(service.id)
    assert.ok(Number.isInteger(service.price) && service.price > 0, `${service.id} price`)
    assert.ok(service.delivery && service.summary && service.short && service.title, `${service.id} text`)
    assert.ok(service.includes.length >= 3, `${service.id} lists what is included`)
    assert.ok(service.book.length >= 1 && service.book.every(([label, url]) => label && /^https:\/\//.test(url)), `${service.id} booking links`)
    for (const slug of service.hire) assert.ok(hireSlugs.has(slug), `${service.id} names missing hire page ${slug}`)
  }
  for (const hire of HIRE_PAGES) for (const id of hire.packages ?? []) assert.ok(ids.has(id), `${hire.slug} names missing package ${id}`)
})

test('the services page shows every package with its price', () => {
  const page = built.pages.find((entry) => entry.path === '/services')
  assert.ok(page, 'no /services page')
  for (const service of SERVICES) {
    assert.ok(page.html.includes(`<section id="${service.id}">`), `${service.id} has no section`)
    assert.ok(page.html.includes(priceLabel(service).replace(/^from /, '')), `${service.id} price is not shown`)
  }
  const catalog = page.schema.find((entry) => entry['@type'] === 'OfferCatalog')
  assert.equal(catalog.itemListElement.length, SERVICES.length)
})

test('articles follow the sound of the first word', () => {
  assert.equal(article('SEO developer'), 'an')
  assert.equal(article('MCP server developer'), 'an')
  assert.equal(article('iOS developer'), 'an')
  assert.equal(article('AI app developer'), 'an')
  assert.equal(article('web developer'), 'a')
  assert.equal(article('macOS app developer'), 'a')
  assert.equal(article('SwiftUI developer'), 'a')
})
test('rendered pages carry their own head and no app bundle', () => {
  const page = built.pages[0]
  const html = renderPage(TEMPLATE, page)
  assert.ok(html.includes(`<link rel="canonical" href="https://apoorvdarshan.com${page.path}" />`))
  assert.ok(!html.includes('type="module"'))
  assert.ok(html.includes('application/ld+json'))
  const schema = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(html)[1])
  const person = (data) => data['@graph'].find((item) => item['@type'] === 'Person')
  const profile = person(structuredData('/'))
  assert.equal(SEO_BY_PATH['/'].title, `${profile.name} — ${profile.jobTitle}`)
  assert.equal(person(schema).jobTitle, profile.jobTitle)
})

test('content is escaped', () => {
  const html = renderPage(TEMPLATE, { path: '/x', title: 'A <b> & "c"', description: 'd'.repeat(60), html: '<h1>x</h1>', schema: [] })
  assert.ok(html.includes('<title>A &lt;b&gt; &amp; &quot;c&quot;</title>'))
})

test('the sitemap lists every page once with valid dates', () => {
  const xml = sitemapXml(built.pages)
  const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
  assert.equal(new Set(locations).size, locations.length)
  assert.equal(locations.length, built.pages.length + 5)
  for (const [, date] of xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)) assert.match(date, /^\d{4}-\d{2}-\d{2}$/)
})

test('slugify', () => {
  assert.equal(slugify('Creative, 3D & Vision'), 'creative-3d-and-vision')
})
