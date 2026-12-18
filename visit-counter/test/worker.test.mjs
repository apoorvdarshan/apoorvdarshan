import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import worker, { SITES, VisitCounter, WINDOW_MS } from '../src/index.js'

// The Durable Object runs on a real SQLite database, the same engine Cloudflare uses.
function setup() {
  const db = new DatabaseSync(':memory:')
  const sql = {
    exec(query, ...args) {
      const statement = db.prepare(query)
      const rows = /^\s*SELECT/i.test(query) ? statement.all(...args) : (statement.run(...args), [])
      return { toArray: () => rows }
    },
  }
  let counter = new VisitCounter({ storage: { sql }, blockConcurrencyWhile: fn => fn() })
  let calls = 0
  const stub = { fetch: (input, init) => { calls++; return counter.fetch(new Request(input, init)) } }
  const env = { VISITS: { idFromName: name => { assert.equal(name, 'all'); return name }, get: () => stub } }
  return {
    db, env, calls: () => calls,
    // A fresh object on the same storage, as after Cloudflare evicts and restarts it.
    restart: () => { counter = new VisitCounter({ storage: { sql }, blockConcurrencyWhile: fn => fn() }) },
  }
}

const call = (env, path, { method = 'GET', origin, ip = '203.0.113.7', agent = 'Mozilla/5.0 A' } = {}) =>
  worker.fetch(new Request('https://visits.apoorvdarshan.com' + path, { method, headers: {
    ...(origin ? { origin } : {}), 'cf-connecting-ip': ip, 'user-agent': agent,
  } }), env)

const visit = (env, site, options = {}) => call(env, '/v1/' + site, { method: 'POST', origin: SITES[site].origins[0], ...options })

test('profile views continue from Komarev, persist across restarts and never enter website totals', async () => {
  const { env, db, restart } = setup()
  const path = '/github/profile-views'
  const camo = { agent: 'github-camo (proxy)' }
  const read = async () => (await call(env, path, camo)).json()
  const sites = await (await call(env, '/v1')).json()
  assert.equal((await read()).views, 7832)
  const first = await call(env, path + '.svg', camo)
  assert.match(first.headers.get('content-type'), /^image\/svg\+xml/)
  const directives = first.headers.get('cache-control').split(',').map(value => value.trim())
  for (const directive of ['private', 'max-age=0', 's-maxage=0', 'no-store']) {
    assert.ok(directives.includes(directive), `Missing badge cache directive: ${directive}`)
  }
  const svg = await first.text()
  assert.match(svg, /<title>GitHub profile views: 7,833<\/title>/)
  assert.match(svg, />GitHub profile views<\/text>/)
  restart()
  await Promise.all(Array.from({ length: 10 }, () => call(env, path + '.svg', { agent: 'Camo Asset Proxy 1.0' })))
  const result = await read()
  assert.equal(result.imported, 7832)
  assert.equal(result.githubProxyRequests, 11)
  assert.equal(result.views, 7843)
  assert.deepEqual(await (await call(env, '/v1')).json(), sites)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM recent').get().n, 0)
})

test('direct previews, HEAD, data requests and invalid URLs cannot add profile views', async () => {
  const { env } = setup()
  const path = '/github/profile-views'
  const badge = path + '.svg'
  const agent = 'github-camo'
  assert.match(await (await call(env, badge)).text(), /GitHub profile views: 7,832/)
  for (const url of [path, badge]) {
    assert.equal(await (await call(env, url, { method: 'HEAD', agent })).text(), '')
    assert.equal((await call(env, url, { method: 'POST', agent })).status, 405)
    assert.equal((await call(env, url + '?base=9999', { agent })).status, 404)
  }
  assert.equal((await call(env, '/profile', { method: 'POST' })).status, 404)
  assert.equal((await (await call(env, path, { agent })).json()).views, 7832)
})

test('every site starts from the visits it had before the counter', async () => {
  const { env } = setup()
  const all = await call(env, '/v1')
  assert.equal(all.status, 200)
  assert.equal(all.headers.get('access-control-allow-origin'), '*')
  assert.equal(all.headers.get('cache-control'), 'no-store')
  assert.deepEqual((await all.json()).sites, Object.fromEntries(Object.entries(SITES).map(([id, s]) => [id, s.start])))
  const one = await call(env, '/v1/inkwind')
  assert.deepEqual(await one.json(), { site: 'inkwind', visits: SITES.inkwind.start })
})

test('a browser counts once every six hours per site, from that site only', async () => {
  const { env, restart } = setup()
  const start = SITES.inkwind.start
  const first = await visit(env, 'inkwind')
  assert.equal(first.status, 200)
  assert.equal(first.headers.get('access-control-allow-origin'), 'https://inkwind.apoorvdarshan.com')
  assert.equal((await first.json()).visits, start + 1)
  assert.equal((await (await visit(env, 'inkwind')).json()).visits, start + 1, 'same browser again')
  restart()
  assert.equal((await (await visit(env, 'inkwind')).json()).visits, start + 1, 'still throttled after a restart')
  assert.equal((await (await visit(env, 'inkwind', { agent: 'Mozilla/5.0 B' })).json()).visits, start + 2, 'another device')
  assert.equal((await (await visit(env, 'inkwind', { ip: '198.51.100.9' })).json()).visits, start + 3, 'another IP')
  assert.equal((await (await visit(env, 'nornlore')).json()).visits, SITES.nornlore.start + 1, 'each site counts apart')
  const realNow = Date.now
  try {
    Date.now = () => realNow() + WINDOW_MS + 1000
    assert.equal((await (await visit(env, 'inkwind')).json()).visits, start + 4, 'counts again after six hours')
  } finally {
    Date.now = realNow
  }
  assert.equal((await (await call(env, '/v1/inkwind')).json()).visits, start + 4, 'GET never counts')
})

test('automated visits read the current total without writing or reserving a browser slot', async () => {
  const { env, db } = setup()
  const site = 'inkwind'
  const agents = [
    'Mozilla/5.0 Chrome/159.0.0.0 Safari/537.36 (compatible; meta-webindexer/1.1)',
    'Mozilla/5.0 (compatible; Googlebot/2.1)', 'Applebot/0.1', 'OAI-SearchBot/1.0',
    'Bingbot/2.0', 'facebookexternalhit/1.1', 'Mozilla/5.0 HeadlessChrome/159.0',
    'Mozilla/5.0 Chrome-Lighthouse', 'SiteOwnerVisitorCheck/1.0', 'curl/8.0', '',
  ]
  for (const agent of agents) {
    const response = await visit(env, site, { agent })
    assert.equal(response.headers.get('access-control-allow-origin'), SITES[site].origins[0])
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.equal((await response.json()).visits, SITES[site].start, agent)
  }
  assert.equal((await visit(env, site, { agent: 'Googlebot', origin: 'https://example.org' })).status, 403)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM recent').get().n, 0)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM counts').get().n, 0)
})

test('every site counts a new browser once and serves later changes on reload', async () => {
  const { env } = setup()
  const desktop = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/159.0.0.0 Safari/537.36'
  const mobile = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'
  for (const [site, { start, origins }] of Object.entries(SITES)) {
    const read = async () => (await (await call(env, `/v1/${site}`)).json()).visits
    const post = async (agent, origin) => (await (await visit(env, site, { agent, origin })).json()).visits
    assert.equal(await read(), start, site)
    assert.equal(await post('meta-webindexer/1.1', origins[0]), start, site)
    for (const origin of origins) assert.equal(await post(desktop, origin), start + 1, site)
    assert.equal(await post(desktop, origins[0]), start + 1, site)
    assert.equal(await read(), start + 1, site)
    assert.equal(await post(mobile, origins[0]), start + 2, site)
    assert.equal(await post('Applebot/0.1', origins[0]), start + 2, site)
    assert.equal(await read(), start + 2, site)
  }
})

test('POST from any other origin is refused and counts nothing', async () => {
  const { env } = setup()
  for (const origin of [undefined, 'https://evil.example', 'https://nornlore.apoorvdarshan.com', 'null',
    'https://inkwind.apoorvdarshan.com.evil.example', 'http://inkwind.apoorvdarshan.com']) {
    const response = await call(env, '/v1/inkwind', { method: 'POST', origin })
    assert.equal(response.status, 403, String(origin))
    assert.equal(response.headers.get('access-control-allow-origin'), null)
  }
  assert.equal((await (await call(env, '/v1/inkwind')).json()).visits, SITES.inkwind.start)
})

test('preflight allows POST only for the site itself', async () => {
  const { env, calls } = setup()
  const ok = await call(env, '/v1/daxerly', { method: 'OPTIONS', origin: 'https://daxerly.apoorvdarshan.com' })
  assert.equal(ok.status, 204)
  assert.equal(ok.headers.get('access-control-allow-origin'), 'https://daxerly.apoorvdarshan.com')
  assert.match(ok.headers.get('access-control-allow-methods'), /POST/)
  const other = await call(env, '/v1/daxerly', { method: 'OPTIONS', origin: 'https://evil.example' })
  assert.equal(other.headers.get('access-control-allow-methods'), 'GET')
  assert.equal(calls(), 0, 'preflight never reaches the counter')
})

test('unknown sites, hostile paths and other methods never reach the counter', async () => {
  const { env, calls } = setup()
  assert.equal((await call(env, '/v1/not-a-site')).status, 404)
  assert.equal((await call(env, '/v1/not-a-site', { method: 'POST', origin: 'https://evil.example' })).status, 404)
  assert.equal((await call(env, '/v1/inkwind', { method: 'PUT', origin: 'https://inkwind.apoorvdarshan.com' })).status, 405)
  assert.equal((await call(env, '/v1', { method: 'POST', origin: 'https://apoorvdarshan.com' })).status, 405)
  let seed = 7
  for (let i = 0; i < 1000; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0
    const path = ['/v1/../inkwind', '/v1/INKWIND', '/v1/inkwind/', '/v2/inkwind', '/v1/ink%0awind', '/v1/<script>',
      '/v1//inkwind', '/api/v1/inkwind', '/v1/inkwind.', '/v1/' + 'a'.repeat(65)][seed % 10] + seed.toString(36)
    const response = await call(env, path, { method: seed % 2 ? 'POST' : 'GET', origin: 'https://inkwind.apoorvdarshan.com' })
    assert.ok([404, 405].includes(response.status), path)
  }
  assert.equal(calls(), 0)
})

test('the counter stores only salted hashes, never an IP or user agent', async () => {
  const { env, db } = setup()
  await visit(env, 'inkwind', { ip: '192.0.2.44', agent: 'Secret Agent 1.0' })
  const rows = db.prepare('SELECT client FROM recent').all()
  assert.equal(rows.length, 1)
  assert.match(rows[0].client, /^[0-9a-f]{32}$/)
  const everything = JSON.stringify(db.prepare('SELECT * FROM recent').all()) + JSON.stringify(db.prepare('SELECT * FROM counts').all())
  assert.ok(!everything.includes('192.0.2.44') && !everything.includes('Secret Agent'))
  const salt = db.prepare("SELECT value FROM meta WHERE key = 'salt'").all()
  assert.equal(salt.length, 1)
})

test('site settings are valid', () => {
  for (const [id, { start, origins }] of Object.entries(SITES)) {
    assert.match(id, /^[a-z0-9-]{1,64}$/)
    assert.ok(Number.isInteger(start) && start >= 0, id)
    assert.ok(origins.length > 0, id)
    for (const origin of origins) assert.equal(new URL(origin).origin, origin, `${id}: ${origin}`)
  }
})
