import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import worker from '../../src/worker/index.js'
import { BADGE_KINDS } from '../../src/worker/download-badge.js'

const origin = 'https://apoorvdarshan.com'
const noAssets = { ASSETS: { fetch() { throw new Error('Badge must not depend on assets or external services') } } }

test('download milestones render as independently served, cacheable SVGs', async () => {
  for (const label of ['0', '9', '10+', '40+', '70+', '100+', '400+', '1K+', '9K+', '10K+', '1M+']) {
    const url = `${origin}/badges/downloads/v1/${encodeURIComponent(label)}.svg`
    const response = await worker.fetch(new Request(url), noAssets)
    assert.equal(response.status, 200)
    assert.match(response.headers.get('Content-Type'), /^image\/svg\+xml/)
    assert.match(response.headers.get('Cache-Control'), /immutable/)
    const svg = await response.text()
    assert.ok(svg.includes(`<title>Downloads: ${label}</title>`))
    assert.ok(svg.includes('fill="#8B1A1A"'))
    const head = await worker.fetch(new Request(url, { method: 'HEAD' }), noAssets)
    assert.equal(head.status, 200)
    assert.equal(await head.text(), '')
    assert.equal(head.headers.get('Content-Type'), response.headers.get('Content-Type'))
  }
})

test('malformed badge paths never return HTML or inject untrusted SVG content', async () => {
  for (const value of ['bad', '%3Cscript%3E', '%E0%A4%A', '1234567890', '-1']) {
    const response = await worker.fetch(new Request(`${origin}/badges/downloads/v1/${value}.svg`), noAssets)
    assert.equal(response.status, 404)
    assert.equal(await response.text(), 'Badge not found')
  }
  const response = await worker.fetch(new Request(`${origin}/badges/downloads/v1/400%2B.svg`, { method: 'POST' }), noAssets)
  assert.equal(response.status, 405)
})

test('badge routing preserves normal assets and the resume PDF response', async () => {
  const seen = []
  const env = { ASSETS: { fetch(request) {
    seen.push(new URL(request.url).pathname)
    return new Response('asset', { headers: { 'Content-Type': 'application/octet-stream' } })
  } } }
  assert.equal(await (await worker.fetch(new Request(`${origin}/`), env)).text(), 'asset')
  for (const path of ['/resume', '/resume/']) {
    const response = await worker.fetch(new Request(`${origin}${path}`), env)
    assert.equal(response.headers.get('Content-Type'), 'application/pdf')
    assert.equal(response.headers.get('Content-Disposition'), 'inline; filename="Apoorv_Darshan_Resume.pdf"')
  }
  const download = await worker.fetch(new Request(`${origin}/resume?download=1`), env)
  assert.equal(download.headers.get('Content-Disposition'), 'attachment; filename="Apoorv_Darshan_Resume.pdf"')
  assert.deepEqual(seen, ['/', ...Array(3).fill('/Apoorv_Darshan_Resume.pdf')])
})


test('the README header total renders its own labelled, cacheable badge', async () => {
  for (const label of ['9', '40K+', '1M+']) {
    const url = `${origin}/badges/total-downloads/v2/${encodeURIComponent(label)}.svg`
    const response = await worker.fetch(new Request(url), noAssets)
    assert.equal(response.status, 200)
    assert.match(response.headers.get('Content-Type'), /^image\/svg\+xml/)
    assert.match(response.headers.get('Cache-Control'), /immutable/)
    const svg = await response.text()
    assert.ok(svg.includes(`<title>Total downloads: ${label}</title>`))
    assert.ok(svg.includes('lengthAdjust="spacingAndGlyphs">total downloads</text>'))
    assert.ok(svg.includes('fill="#8B1A1A"'))
  }
  for (const value of ['bad', '%3Cscript%3E', '1234567890']) {
    const response = await worker.fetch(new Request(`${origin}/badges/total-downloads/v2/${value}.svg`), noAssets)
    assert.equal(response.status, 404)
  }
  // Project tiles keep their arrow-only left side.
  const tile = await (await worker.fetch(new Request(`${origin}/badges/downloads/v1/9K%2B.svg`), noAssets)).text()
  assert.ok(tile.includes('<text x="7.5" y="14">↓</text>'))
})

test('user badges preserve the metric and reject invalid input', async () => {
  for (const label of ['4', '40+', '1K+']) {
    const response = await worker.fetch(new Request(`${origin}/badges/users/v1/${encodeURIComponent(label)}.svg`), noAssets)
    assert.equal(response.status, 200)
    assert.match(await response.text(), new RegExp(`<title>Users: ${label.replace('+', '\\+')}</title>`))
  }
  const response = await worker.fetch(new Request(`${origin}/badges/users/v1/bad.svg`), noAssets)
  assert.equal(response.status, 404)
})

test('the README header follower total renders its own labelled, cacheable badge', async () => {
  for (const label of ['9', '15K+', '1M+']) {
    const response = await worker.fetch(new Request(`${origin}/badges/total-followers/v3/${encodeURIComponent(label)}.svg`), noAssets)
    assert.equal(response.status, 200)
    assert.match(response.headers.get('Cache-Control'), /immutable/)
    const svg = await response.text()
    assert.ok(svg.includes(`<title>Total followers: ${label}</title>`))
    assert.ok(svg.includes('lengthAdjust="spacingAndGlyphs">total followers</text>'))
  }
  for (const value of ['bad', '%3Cscript%3E', '1234567890']) {
    const response = await worker.fetch(new Request(`${origin}/badges/total-followers/v3/${value}.svg`), noAssets)
    assert.equal(response.status, 404)
  }
})

test('the README header star total renders its own labelled, cacheable badge', async () => {
  for (const label of ['0', '800+', '1K+']) {
    const response = await worker.fetch(new Request(`${origin}/badges/total-stars/v3/${encodeURIComponent(label)}.svg`), noAssets)
    assert.equal(response.status, 200)
    assert.match(response.headers.get('Cache-Control'), /immutable/)
    const svg = await response.text()
    assert.ok(svg.includes(`<title>Total stars: ${label}</title>`))
    assert.ok(svg.includes('lengthAdjust="spacingAndGlyphs">total stars</text>'))
  }
  const response = await worker.fetch(new Request(`${origin}/badges/total-stars/v3/%3Cb%3E.svg`), noAssets)
  assert.equal(response.status, 404)
})

test('visitor tiles render green, labelled, cacheable badges at v1 and v2', async () => {
  for (const version of ['v1', 'v2']) {
    for (const label of ['0', '50+', '6K+']) {
      const response = await worker.fetch(new Request(`${origin}/badges/visitors/${version}/${encodeURIComponent(label)}.svg`), noAssets)
      assert.equal(response.status, 200)
      assert.match(response.headers.get('Cache-Control'), /immutable/)
      const svg = await response.text()
      assert.ok(svg.includes(`<title>Visitors: ${label}</title>`))
      assert.ok(svg.includes('lengthAdjust="spacingAndGlyphs">visitors</text>'))
      assert.ok(svg.includes('fill="#0D7C37"'))
      assert.ok(!svg.includes('#8B1A1A'))
    }
  }
  for (const value of ['v2/bad', 'v2/%3Cb%3E', 'v2/1234567890', 'v3/50%2B']) {
    const response = await worker.fetch(new Request(`${origin}/badges/visitors/${value}.svg`), noAssets)
    assert.equal(response.status, 404)
  }
})

test('app projects get green site-visits tiles beside the still-working visitors route', async () => {
  for (const label of ['0', '50+', '4K+']) {
    const response = await worker.fetch(new Request(`${origin}/badges/site-visits/v1/${encodeURIComponent(label)}.svg`), noAssets)
    assert.equal(response.status, 200)
    assert.match(response.headers.get('Content-Type'), /^image\/svg\+xml/)
    assert.match(response.headers.get('Cache-Control'), /immutable/)
    const svg = await response.text()
    assert.ok(svg.includes(`<title>Site visits: ${label}</title>`))
    assert.ok(svg.includes('lengthAdjust="spacingAndGlyphs">site visits</text>'))
    assert.ok(svg.includes('fill="#0D7C37"'))
    assert.ok(!svg.includes('#8B1A1A'))
  }
  const visitors = await worker.fetch(new Request(`${origin}/badges/visitors/v2/50%2B.svg`), noAssets)
  assert.equal(visitors.status, 200)
  assert.ok((await visitors.text()).includes('<title>Visitors: 50+</title>'))
  for (const value of ['v1/bad', 'v1/%3Cb%3E', 'v1/1234567890', 'v3/50%2B']) {
    const response = await worker.fetch(new Request(`${origin}/badges/site-visits/${value}.svg`), noAssets)
    assert.equal(response.status, 404)
  }
})

test('every badge kind reaches the Worker before the static site', () => {
  // Without a run_worker_first entry, Cloudflare serves the single-page app's HTML for the badge URL.
  const config = readFileSync(new URL('../../wrangler.jsonc', import.meta.url), 'utf8')
  const runWorkerFirst = JSON.parse(config.match(/"run_worker_first":\s*(\[[^\]]*\])/)[1])
  assert.ok(['site-visits', 'visitors', 'total-site-visits'].every(kind => BADGE_KINDS.includes(kind)))
  for (const kind of BADGE_KINDS) assert.ok(runWorkerFirst.includes(`/badges/${kind}/*`), kind)
})

test('the README header totals wear their tiles\' colors at their current URL versions', async () => {
  // Maroon like the download tiles, GitHub yellow with a dark count like the star tiles, green like the visitor
  // tiles, and GitHub blue for followers, which have no tile.
  const expected = {
    'total-downloads/v2': ['Total downloads', '#8B1A1A', null],
    'total-followers/v3': ['Total followers', '#1F6FEB', null],
    'total-stars/v3': ['Total stars', '#e3b341', '#333'],
    'total-site-visits/v1': ['Total site visits', '#0D7C37', null],
  }
  for (const [path, [title, color, valueColor]] of Object.entries(expected)) {
    const response = await worker.fetch(new Request(`${origin}/badges/${path}/15K%2B.svg`), noAssets)
    assert.equal(response.status, 200, path)
    assert.match(response.headers.get('Content-Type'), /^image\/svg\+xml/)
    assert.match(response.headers.get('Cache-Control'), /immutable/)
    const svg = await response.text()
    assert.ok(svg.includes(`<title>${title}: 15K+</title>`), path)
    assert.ok(svg.includes('<path fill="#555"') && svg.includes(`<path fill="${color}"`), path)
    assert.ok(svg.includes('<g fill="#fff"'), path)
    const count = svg.match(/<text [^>]*>15K\+<\/text>/)[0]
    if (valueColor) assert.ok(count.includes(` fill="${valueColor}"`), path)
    else assert.ok(!count.includes('fill='), path)
  }
  const visits = await (await worker.fetch(new Request(`${origin}/badges/total-site-visits/v1/15K%2B.svg`), noAssets)).text()
  assert.ok(visits.includes('lengthAdjust="spacingAndGlyphs">total site visits</text>'))
  // The old v1 URLs of the first three totals keep working; bad labels and unknown versions never render.
  for (const kind of ['total-downloads', 'total-followers', 'total-stars']) {
    assert.equal((await worker.fetch(new Request(`${origin}/badges/${kind}/v1/15K%2B.svg`), noAssets)).status, 200, kind)
  }
  for (const value of ['v1/bad', 'v1/%3Cb%3E', 'v1/1234567890', 'v3/15K%2B']) {
    assert.equal((await worker.fetch(new Request(`${origin}/badges/total-site-visits/${value}.svg`), noAssets)).status, 404, value)
  }
})

test('each badge kind answers only the URL versions it has had, so a new version never caches an old look', async () => {
  // Every kind answered v1 and v2 before versions were tracked; the follower and star totals moved to v3 for their
  // new colors, after GitHub's image cache had kept their old maroon look under v2.
  const fetchStatus = async (path) => (await worker.fetch(new Request(`${origin}/badges/${path}/15K%2B.svg`), noAssets)).status
  const newest = { 'total-followers': 3, 'total-stars': 3 }
  for (const kind of BADGE_KINDS) {
    const version = newest[kind] ?? 2
    for (let v = 1; v <= version; v++) assert.equal(await fetchStatus(`${kind}/v${v}`), 200, `${kind}/v${v}`)
    for (const v of [0, version + 1]) assert.equal(await fetchStatus(`${kind}/v${v}`), 404, `${kind}/v${v}`)
  }
  const stars = await (await worker.fetch(new Request(`${origin}/badges/total-stars/v3/800%2B.svg`), noAssets)).text()
  assert.ok(stars.includes('<path fill="#e3b341"') && stars.includes(' fill="#333" textLength='))
  const followers = await (await worker.fetch(new Request(`${origin}/badges/total-followers/v3/15K%2B.svg`), noAssets)).text()
  assert.ok(followers.includes('<path fill="#1F6FEB"'))
})

test('every count badge the README links is one the Worker answers', async () => {
  // A README version above the Worker's newest shows a broken image; raise the Worker's version first.
  const readme = readFileSync(new URL('../../../README.md', import.meta.url), 'utf8')
  const paths = new Set([...readme.matchAll(/https:\/\/apoorvdarshan\.com(\/badges\/[^"\s)]+)/g)].map(match => match[1]))
  assert.ok(paths.size > 10)
  for (const path of paths) {
    // Logo badges such as rex.svg are plain files in public/badges, not counts.
    if (/^\/badges\/[\w-]+\.svg$/.test(path)) {
      assert.match(readFileSync(new URL(`../../public${path}`, import.meta.url), 'utf8'), /<svg/, path)
      continue
    }
    const response = await worker.fetch(new Request(`${origin}${path}`), noAssets)
    assert.equal(response.status, 200, path)
    assert.match(response.headers.get('Content-Type'), /^image\/svg\+xml/, path)
  }
})
