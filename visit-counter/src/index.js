// Visit counter for Apoorv's websites, served at https://visits.apoorvdarshan.com.
//
//   GET  /v1         -> { sites: { <site>: visits, ... } }  every counted site (read by the profile refresh)
//   GET  /v1/<site>  -> { site, visits }                     read only
//   POST /v1/<site>  -> { site, visits }                     counts one visit; only the site's own origin may send it
//   GET  /github/profile-views      -> read-only total and source
//   GET  /github/profile-views.svg  -> profile README badge; counts GitHub image proxy requests
//
// A page sends POST at most once a day per browser (it keeps the day in localStorage) and GET otherwise.
// The counter also counts each browser (IP address plus user agent, stored only as a salted hash for six
// hours) at most once every six hours per site, so clearing storage or calling the API directly cannot
// inflate a count. A site shows start + counted, where start is the visits it had before this counter.

// start: visits before this counter existed, read on 2026-12-15 (up to 11:00 UTC for the first ten sites,
// apoorvdarshan to daxerly, 16:52 UTC for glow-agent and headshot-tracker, added last, and 15:40 UTC for the rest,
// before their counters began): Google Search clicks before 2026-09-17, plus the larger of two counts since then, so
// no visit counts twice and no site falls below Google's clicks: Cloudflare Web Analytics visits (its 1-in-10 sample
// up to 2026-12-06, exact data from 2026-12-07) or Google Search clicks (up to 2026-12-14). The larger count keeps
// sites whose CSP blocks Cloudflare's script, such as fud-ai, at Google's count. Cloudflare cannot see GitHub Pages
// (dob-selector, and bmw onwards), so those have Google Search clicks only. Search Console's data starts on
// 2026-04-01 at the earliest, and it has no property for apoorvdarshan.github.io, so spotify-clone starts at 0; every
// other 0 is a site with no clicks or visits to count. pcm-notes includes its old hostname, iitjee.apoorvdarshan.com.
export const SITES = {
  'apoorvdarshan': { start: 913, origins: ['https://apoorvdarshan.com'] },
  'ringtone-cropper': { start: 126, origins: ['https://ringtone.apoorvdarshan.com'] },
  // Imported from the standalone Eclipse counter on 2026-12-21.
  'eclipse-toggle': { start: 112, origins: ['https://eclipse.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'inkwind': { start: 13, origins: ['https://inkwind.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'github-readme-contribution-merger': { start: 33, origins: ['https://github-contribution-merger.apoorvdarshan.com'] },
  'dob-selector': { start: 3, origins: ['https://dob-selector.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'how-rich-are-you': { start: 1, origins: ['https://how-rich-are-you.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'nornlore': { start: 23, origins: ['https://nornlore.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'opengraph-studio': { start: 40, origins: ['https://opengraph.apoorvdarshan.com'] },
  'uopeople-journey': { start: 20, origins: ['https://uopeople.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'daxerly': { start: 0, origins: ['https://daxerly.apoorvdarshan.com'] },
  'fud-ai': { start: 4208, origins: ['https://www.fud-ai.app', 'https://fud-ai.app'] },
  'verceltics': { start: 1467, origins: ['https://verceltics.com', 'https://www.verceltics.com'] },
  'scowld': { start: 79, origins: ['https://scowld.xyz', 'https://www.scowld.xyz'] },
  'quit-all': { start: 23, origins: ['https://quit-all.com', 'https://www.quit-all.com'] },
  'coincide': { start: 852, origins: ['https://coincide.dev', 'https://www.coincide.dev'] },
  'compilm': { start: 21, origins: ['https://compilm.com'] },
  'pcm-notes': { start: 83, origins: ['https://pcm-notes.apoorvdarshan.com'] },
  'browser-cookie-bridge': { start: 60, origins: ['https://cookiebridge.apoorvdarshan.com'] },
  'tethershot': { start: 215, origins: ['https://tethershot.apoorvdarshan.com'] },
  'abysm': { start: 81, origins: ['https://abysm.apoorvdarshan.com'] },
  'last-bus-to-bellwick': { start: 56, origins: ['https://last-bus-to-bellwick.apoorvdarshan.com'] },
  'glow-agent': { start: 33, origins: ['https://glow.apoorvdarshan.com'] },
  'bmw': { start: 0, origins: ['https://bmw.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'compress-image': { start: 0, origins: ['https://compress-image.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'doodle-beats': { start: 0, origins: ['https://doodle-beats.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'drawtica': { start: 1, origins: ['https://drawtica.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'dtu-clone': { start: 0, origins: ['https://dtu-clone.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'gesture-keyboard': { start: 1, origins: ['https://gesture-keyboard.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'headshot-tracker': { start: 0, origins: ['https://headshot-tracker.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'healthcare-dashboard': { start: 0, origins: ['https://healthcare-dashboard.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'monster-energy': { start: 0, origins: ['https://monster-energy.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'peek-a-pupil': { start: 0, origins: ['https://peek-a-pupil.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'random-cat-facts': { start: 0, origins: ['https://random-cat-facts.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'random-dog-images': { start: 0, origins: ['https://random-dog-images.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'redbull': { start: 0, origins: ['https://redbull.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'resume-codes': { start: 0, origins: ['https://resume-codes.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'sidebar-menu-panel': { start: 0, origins: ['https://sidebar-menu-panel.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'the-moon-is-late': { start: 0, origins: ['https://the-moon-is-late.apoorvdarshan.com'] },
  'simon-says': { start: 0, origins: ['https://simon-says.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'slot-machine-date-picker': { start: 0, origins: ['https://slot-machine-date-picker.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'todo-app': { start: 0, origins: ['https://todo-app.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'toggle-button': { start: 0, origins: ['https://toggle-button.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'zombie-game': { start: 2, origins: ['https://zombie-game.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'zyro': { start: 0, origins: ['https://zyro.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'spotify-clone': { start: 0, origins: ['https://spotify-clone.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'tess-193p-transit': { start: 0, origins: ['https://tess-193p-transit.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'tess-asteroid-dips': { start: 0, origins: ['https://tess-asteroid-dips.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
  'tess-iris-transit': { start: 0, origins: ['https://tess-iris-transit.apoorvdarshan.com', 'https://apoorvdarshan.github.io'] },
}

export const WINDOW_MS = 6 * 60 * 60 * 1000
// Last Komarev reading for apoorvdarshan on 2026-12-18. Store only the subsequent requests.
const PROFILE_START = 7832

/** One SQLite-backed Durable Object holds every site's count, so counts are strongly consistent. */
export class VisitCounter {
  constructor(state) {
    this.sql = state.storage.sql
    state.blockConcurrencyWhile(async () => {
      this.sql.exec('CREATE TABLE IF NOT EXISTS counts (site TEXT PRIMARY KEY, value INTEGER NOT NULL)')
      this.sql.exec('CREATE TABLE IF NOT EXISTS profile_views (id INTEGER PRIMARY KEY, hits INTEGER NOT NULL)')
      this.sql.exec('CREATE TABLE IF NOT EXISTS recent (client TEXT PRIMARY KEY, at INTEGER NOT NULL)')
      this.sql.exec('CREATE INDEX IF NOT EXISTS recent_at ON recent (at)')
      this.sql.exec('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
      // A random salt that never leaves this object, so a stored client hash cannot be traced back to an IP.
      const row = this.sql.exec("SELECT value FROM meta WHERE key = 'salt'").toArray()[0]
      this.salt = row ? row.value : crypto.randomUUID()
      if (!row) this.sql.exec("INSERT INTO meta (key, value) VALUES ('salt', ?)", this.salt)
    })
  }

  counts() {
    const counts = {}
    for (const row of this.sql.exec('SELECT site, value FROM counts').toArray()) counts[row.site] = Number(row.value)
    return counts
  }

  async fetch(request) {
    const { pathname } = new URL(request.url)
    if (pathname === '/profile' && ['GET', 'POST'].includes(request.method)) {
      if (request.method === 'POST') {
        this.sql.exec('INSERT INTO profile_views (id, hits) VALUES (1, 1) ON CONFLICT(id) DO UPDATE SET hits = hits + 1')
      }
      const hits = this.sql.exec('SELECT hits FROM profile_views WHERE id = 1').toArray()[0]?.hits ?? 0
      return Response.json({ hits })
    }
    if (request.method === 'GET' && pathname === '/counts') return Response.json({ counts: this.counts() })
    if (request.method !== 'POST' || pathname !== '/visit') return new Response('Not found', { status: 404 })
    const { site, client } = await request.json()
    if (typeof site !== 'string' || !Object.hasOwn(SITES, site) || typeof client !== 'string') {
      return Response.json({ error: 'bad request' }, { status: 400 })
    }
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${this.salt}\n${site}\n${client}`))
    const key = [...new Uint8Array(digest).slice(0, 16)].map(byte => byte.toString(16).padStart(2, '0')).join('')
    // Synchronous from here on: no other request can run between the check and the write.
    const now = Date.now()
    this.sql.exec('DELETE FROM recent WHERE at <= ?', now - WINDOW_MS)
    const seen = this.sql.exec('SELECT at FROM recent WHERE client = ?', key).toArray().length > 0
    if (!seen) {
      this.sql.exec('INSERT INTO recent (client, at) VALUES (?, ?)', key, now)
      this.sql.exec('INSERT INTO counts (site, value) VALUES (?, 1) ON CONFLICT(site) DO UPDATE SET value = value + 1', site)
    }
    return Response.json({ counted: !seen, counts: this.counts() })
  }
}

const HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
}

// Crawlers can run the site's JavaScript with fresh storage on every page.
// Cloudflare's verified bot flag is only available on some plans.
function automated(request, agent) {
  return request.cf?.botManagement?.verifiedBot === true || !agent.trim()
    || /bot\b|spider|crawl|slurp|meta-(?:webindexer|externalagent|externalfetcher)|facebookexternalhit|googleother|google-inspectiontool|playstore-google|amazon-quick-on-behalf-of/i.test(agent)
    || /headlesschrome|lighthouse|pagespeed|siteownervisitorcheck|^(?:curl|wget|python-requests|go-http-client|node-fetch|undici)\b/i.test(agent)
}

function reply(body, status, extra = {}) {
  return new Response(body === null ? null : JSON.stringify(body), { status, headers: { ...HEADERS, ...extra } })
}

async function profileViews(request, env, badge) {
  if (!['GET', 'HEAD'].includes(request.method)) return reply({ error: 'method not allowed' }, 405, { allow: 'GET, HEAD' })
  // Camo hides individual visitors. Its headers filter out ordinary direct reads,
  // but can be imitated, and cached images may serve several profile views.
  const proxy = /\bcamo\b/i.test(request.headers.get('user-agent') || '') || /\bcamo\b/i.test(request.headers.get('via') || '')
  const count = badge && request.method === 'GET' && proxy
  const counter = env.VISITS.get(env.VISITS.idFromName('all'))
  const response = await counter.fetch('https://counter/profile', { method: count ? 'POST' : 'GET' })
  const { hits } = await response.json()
  if (!Number.isSafeInteger(hits) || hits < 0) return reply({ error: 'counter unavailable' }, 503)
  const views = PROFILE_START + hits
  if (!badge) return reply(request.method === 'HEAD' ? null : {
    views, imported: PROFILE_START, source: 'Komarev, 2026-12-18', githubProxyRequests: hits,
    note: 'Counts profile README image requests reaching this server. Caching and repeat loads affect the total.',
  }, 200)

  const label = views.toLocaleString('en-US')
  const textWidth = Math.ceil(label.length * 7.2)
  const leftWidth = 122
  const width = leftWidth + textWidth + 10
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20" role="img" aria-label="GitHub profile views: ${label}">
<title>GitHub profile views: ${label}</title>
<path fill="#555" d="M0 0h${leftWidth}v20H0z"/><path fill="#8250DF" d="M${leftWidth} 0H${width}v20H${leftWidth}z"/>
<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">
<text x="${leftWidth / 2}" y="14" textLength="${leftWidth - 10}" lengthAdjust="spacingAndGlyphs">GitHub profile views</text><text x="${(width + leftWidth) / 2}" y="14" textLength="${textWidth}" lengthAdjust="spacingAndGlyphs">${label}</text>
</g></svg>`
  return new Response(request.method === 'HEAD' ? null : svg, { headers: {
    ...HEADERS, 'content-type': 'image/svg+xml; charset=utf-8',
    // Fastly can serve a cached Camo image despite no-cache and no-store alone.
    'cache-control': 'private, max-age=0, s-maxage=0, no-cache, no-store, must-revalidate',
  } })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/github/profile-views' || url.pathname === '/github/profile-views.svg') {
      if (url.search) return reply({ error: 'not found' }, 404)
      return profileViews(request, env, url.pathname.endsWith('.svg'))
    }
    if (url.pathname === '/' || url.pathname === '/health') {
      return new Response('Visit counter is running\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } })
    }
    const match = url.pathname.match(/^\/v1(?:\/([a-z0-9-]{1,64}))?$/)
    if (!match) return reply({ error: 'not found' }, 404)
    const site = match[1]
    if (site !== undefined && !Object.hasOwn(SITES, site)) {
      return reply({ error: 'unknown site' }, 404, { 'access-control-allow-origin': '*' })
    }
    const origin = request.headers.get('origin') || ''
    const allowed = site !== undefined && SITES[site].origins.includes(origin)
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: allowed
        ? { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, POST',
            'access-control-allow-headers': 'Accept, Content-Type', 'access-control-max-age': '86400', vary: 'Origin' }
        : { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET', 'access-control-max-age': '86400' } })
    }
    const counter = env.VISITS.get(env.VISITS.idFromName('all'))
    if (request.method === 'GET' || request.method === 'HEAD') {
      const { counts } = await (await counter.fetch('https://counter/counts')).json()
      const body = site === undefined
        ? { sites: Object.fromEntries(Object.entries(SITES).map(([id, { start }]) => [id, start + (counts[id] || 0)])) }
        : { site, visits: SITES[site].start + (counts[site] || 0) }
      return reply(request.method === 'HEAD' ? null : body, 200, { 'access-control-allow-origin': '*' })
    }
    if (request.method === 'POST' && site !== undefined) {
      if (!allowed) return reply({ error: 'forbidden' }, 403)
      const ip = request.headers.get('cf-connecting-ip') || ''
      const agent = request.headers.get('user-agent') || ''
      const response = automated(request, agent)
        ? await counter.fetch('https://counter/counts')
        : await counter.fetch('https://counter/visit', {
            method: 'POST', body: JSON.stringify({ site, client: `${ip}\n${agent.slice(0, 512)}` }),
          })
      const { counts } = await response.json()
      return reply({ site, visits: SITES[site].start + (counts[site] || 0) }, 200,
        { 'access-control-allow-origin': origin, vary: 'Origin' })
    }
    return reply({ error: 'method not allowed' }, 405,
      { allow: site === undefined ? 'GET, HEAD' : 'GET, HEAD, POST, OPTIONS' })
  },
}
