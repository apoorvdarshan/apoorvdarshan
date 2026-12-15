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
  assert.deepEqual(seen, ['/', '/Apoorv_Darshan_Resume.pdf', '/Apoorv_Darshan_Resume.pdf'])
})


test('the README header total renders its own labelled, cacheable badge', async () => {
  for (const label of ['9', '40K+', '1M+']) {
    const url = `${origin}/badges/total-downloads/v1/${encodeURIComponent(label)}.svg`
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
    const response = await worker.fetch(new Request(`${origin}/badges/total-downloads/v1/${value}.svg`), noAssets)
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
    const response = await worker.fetch(new Request(`${origin}/badges/total-followers/v1/${encodeURIComponent(label)}.svg`), noAssets)
    assert.equal(response.status, 200)
    assert.match(response.headers.get('Cache-Control'), /immutable/)
    const svg = await response.text()
    assert.ok(svg.includes(`<title>Total followers: ${label}</title>`))
    assert.ok(svg.includes('lengthAdjust="spacingAndGlyphs">total followers</text>'))
  }
  for (const value of ['bad', '%3Cscript%3E', '1234567890']) {
    const response = await worker.fetch(new Request(`${origin}/badges/total-followers/v1/${value}.svg`), noAssets)
    assert.equal(response.status, 404)
  }
})

test('the README header star total renders its own labelled, cacheable badge', async () => {
  for (const label of ['0', '800+', '1K+']) {
    const response = await worker.fetch(new Request(`${origin}/badges/total-stars/v1/${encodeURIComponent(label)}.svg`), noAssets)
    assert.equal(response.status, 200)
    assert.match(response.headers.get('Cache-Control'), /immutable/)
    const svg = await response.text()
    assert.ok(svg.includes(`<title>Total stars: ${label}</title>`))
    assert.ok(svg.includes('lengthAdjust="spacingAndGlyphs">total stars</text>'))
  }
  const response = await worker.fetch(new Request(`${origin}/badges/total-stars/v1/%3Cb%3E.svg`), noAssets)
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
  assert.ok(BADGE_KINDS.includes('site-visits') && BADGE_KINDS.includes('visitors'))
  for (const kind of BADGE_KINDS) assert.ok(runWorkerFirst.includes(`/badges/${kind}/*`), kind)
})
