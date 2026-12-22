import { useEffect, useRef, useState } from 'react'
// A namespace import lets the bundler leave out the README data the page never reads.
import * as profile from './profileData.generated.json'
import { linkedinExperience } from './linkedinExperience'
import { linkedinEducation } from './linkedinEducation'
import contentIndex from './contentIndex.generated.json'
import { filterGroups, indexGroup } from './archiveSearch'
import { SEO_BY_PATH, SOCIAL_IMAGE, canonicalUrl, structuredData } from './seo'

const ROUTES = new Set(['/', '/experience', '/education', '/projects', '/open-source'])

const RESUME_URL = '/resume'
const RESUME_FILENAME = 'Apoorv_Darshan_Resume.pdf'

// The four public totals come from the same snapshot as the README.
const INTRO_TOTALS = [
  { value: profile.intro.totalDownloads, label: 'downloads' },
  { value: profile.intro.totalFollowers, label: 'followers' },
  { value: profile.intro.totalStars, label: 'GitHub stars' },
  { value: profile.intro.totalSiteVisits, label: 'site visits' },
].filter(total => total.value)

const NAME_OVERRIDES = {
  'opencode-fallback-chains': 'OpenCode Fallback Chains',
  'dax-in-rust': 'Dax in Rust',
  'dtu-clone': 'DTU Clone',
  redbull: 'Red Bull',
  'openapi-generator': 'OpenAPI Generator',
  core: '.NET Core',
  'graphql-ruby': 'GraphQL Ruby',
  'python-qrcode': 'python-qrcode',
  'tess-asteroid-dips': 'TESS Asteroid Dips',
  'tess-193p-transit': 'TESS Comet 193P Transit',
  'tess-iris-transit': 'TESS Iris Transit',
  'fud-ai': 'Fud AI',
  'freeCodeCamp': 'freeCodeCamp',
  tensorflow: 'TensorFlow',
  jquery: 'jQuery',
  jupyterlab: 'JupyterLab',
  springboot: 'Spring Boot',
  'spring-boot': 'Spring Boot',
  'opengraph-studio': 'OpenGraph Studio',
  'github-readme-contribution-merger': 'GitHub README Contribution Merger',
  'macbook-24x7-agents': 'MacBook 24×7 Agents',
  'linkedin-connection-sender': 'LinkedIn Connection Sender',
  'axentra-os-affiliate': 'Axentra OS Affiliate',
  'pcm-notes': 'PCM Notes',
  Xscore: 'XScore',
  WeasyPrint: 'WeasyPrint',
  TEAMMATES: 'TEAMMATES',
  CodexBar: 'CodexBar',
}

const WORD_FORMS = {
  ai: 'AI', api: 'API', bmw: 'BMW', cli: 'CLI', css: 'CSS', dob: 'DOB',
  github: 'GitHub', html: 'HTML', ios: 'iOS', macos: 'macOS', mcp: 'MCP',
  os: 'OS', pr: 'PR', readme: 'README', sql: 'SQL', ui: 'UI', url: 'URL',
}


// While the first-visit loader shows, work that fills the page in registers with it,
// so the loader stays until it has settled (see index.html).
function holdSplash(promise) {
  if (typeof window !== 'undefined') window.__splashHold?.(promise)
  return promise
}
const splashShowing = () => typeof document !== 'undefined' && document.documentElement.classList.contains('page-progressing')

// Network work that is not needed for the first paint (live star and download
// counts, the activity graph) starts only when its element nears the viewport.
const visibilityCallbacks = new WeakMap()
let visibilityObserver

function observeVisibility(element, callback) {
  if (typeof IntersectionObserver === 'undefined') {
    callback()
    return () => {}
  }
  visibilityObserver ||= new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      visibilityObserver.unobserve(entry.target)
      visibilityCallbacks.get(entry.target)?.()
      visibilityCallbacks.delete(entry.target)
    }
  }, { rootMargin: '400px 0px' })
  visibilityCallbacks.set(element, callback)
  visibilityObserver.observe(element)
  return () => {
    visibilityObserver.unobserve(element)
    visibilityCallbacks.delete(element)
  }
}

function useNearViewport() {
  const ref = useRef(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    if (near || !ref.current) return undefined
    return observeVisibility(ref.current, () => setNear(true))
  }, [near])
  return [ref, near]
}

function displayName(name) {
  if (NAME_OVERRIDES[name]) return NAME_OVERRIDES[name]
  return name
    .split(/[-_]/)
    .map((word) => WORD_FORMS[word.toLowerCase()] || `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join(' ')
}

// An address the app doesn't know renders the 404 page (NOT_FOUND) instead of home.
const NOT_FOUND = '#not-found'

function currentPath() {
  const path = window.location.pathname.replace(/\/$/, '') || '/'
  return ROUTES.has(path) ? path : NOT_FOUND
}

// Typographic quotes and dashes for display: "a" → “a”, it's → it’s, " - " → " – ".
function typeset(text) {
  return String(text)
    .replace(/(^|[\s(])"/g, '$1\u201c').replace(/"/g, '\u201d')
    .replace(/(\w)'/g, '$1\u2019').replace(/(^|[\s(])'/g, '$1\u2018').replace(/'/g, '\u2019')
    .replace(/ - /g, ' \u2013 ')
}

function NotFoundPage({ navigate }) {
  return (
    <section className="page-heading not-found">
      <p className="not-found-code" aria-hidden="true">404</p>
      <h1>This page isn’t here</h1>
      <p>The link may be old, or the page may have moved. Everything on the site is reachable from these:</p>
      <p className="after-list not-found-links">
        <InternalLink to="/" onNavigate={navigate}>Home</InternalLink>
        <InternalLink to="/projects" onNavigate={navigate}>Projects</InternalLink>
        <InternalLink to="/open-source" onNavigate={navigate}>Open source</InternalLink>
        <a href="/contact">Contact</a>
      </p>
    </section>
  )
}

function ExternalLink({ href, children, className = '' }) {
  const isWeb = href.startsWith('http')
  return <a className={className} href={href} target={isWeb ? '_blank' : undefined} rel={isWeb ? 'noreferrer' : undefined}>{children}</a>
}

function InternalLink({ to, onNavigate, children, className = '', current = false }) {
  const handleClick = (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    onNavigate(to)
  }

  return <a className={className} href={to} onClick={handleClick} aria-current={current ? 'page' : undefined}>{children}</a>
}

function BrandMark({ item }) {
  const icon = item.icon
  if (icon?.kind === 'logo' || icon?.kind === 'swap') {
    return <IconImage {...icon} className="brand-icon brand-icon-color" size="40" />
  }
  if (icon?.kind === 'path') {
    return <svg className="brand-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={icon.d} /></svg>
  }
  if (icon?.kind === 'mask') {
    const mask = `url("${icon.src}") center / contain no-repeat`
    return <span className="brand-icon brand-icon-mask" style={{ mask, WebkitMask: mask }} aria-hidden="true" />
  }
  if (icon?.kind === 'image') return <img className="brand-icon brand-icon-image" src={icon.src} alt="" loading="lazy" />
  return <span className="brand-icon brand-icon-letter" aria-hidden="true">{item.name.charAt(0)}</span>
}

function BrandIcon({ item }) {
  const colorSrc = item.icon?.colorSrc
  return (
    <span className={`brand-icon-box${colorSrc ? ' has-color-logo' : ''}`}>
      <BrandMark item={item} />
      {colorSrc && <img className="brand-icon brand-icon-color" src={colorSrc} alt="" loading="lazy" />}
    </span>
  )
}

function BrandGrid({ items }) {
  return (
    <ul className="brand-grid">
      {items.map((item) => (
        <li key={item.name}>
          <ExternalLink className="brand-tile" href={item.url}>
            <span className="brand-tile-inner" data-tone={item.icon?.tone} style={item.icon?.color ? { '--brand': item.icon.color } : undefined}>
              <BrandIcon item={item} />
              <span className="brand-label">{item.name}</span>
            </span>
          </ExternalLink>
        </li>
      ))}
    </ul>
  )
}

// Drawn icons instead of the ★ and ↓ characters, which the subset web font lacks and
// the fallback font draws too big and on a different baseline.
const METRIC_ICONS = {
  star: <path fill="currentColor" d="M12 2.6l2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.3l-5.8 3.1 1.2-6.5L2.6 9.4l6.5-.8z" />,
  download: <path fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" d="M12 3.5v15M6 13l6 6 6-6" />,
}

function MetricIcon({ kind }) {
  return <svg className="metric-icon" viewBox="0 0 24 24" aria-hidden="true">{METRIC_ICONS[kind]}</svg>
}

function StarBadge({ item }) {
  const [liveCount, setLiveCount] = useState(null)
  const [liveUnavailable, setLiveUnavailable] = useState(false)
  const [ref, near] = useNearViewport()

  useEffect(() => {
    if (!item.starBadgeUrl || !near) return undefined

    const controller = new AbortController()
    const liveCountUrl = new URL(item.starBadgeUrl)
    liveCountUrl.searchParams.set('format', 'json')

    holdSplash(fetch(liveCountUrl, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Star count request failed with ${response.status}`)
        return response.json()
      })
      .then((data) => {
        if (typeof data.formatted !== 'string') throw new Error('Star count response was invalid')
        setLiveCount(data.formatted)
        setLiveUnavailable(false)
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setLiveUnavailable(true)
      }))

    return () => controller.abort()
  }, [item.starBadgeUrl, near])

  if (!item.starBadgeUrl) return null

  const displayCount = liveUnavailable ? item.starCount : (liveCount ?? item.starCount)

  // Nothing until a count is known, so a row never shows a bare star or a dash.
  const ownProject = /^https:\/\/github\.com\/apoorvdarshan\//i.test(item.url || '')
  if (!displayCount || (ownProject && /^\d+$/.test(displayCount) && Number(displayCount) < 5)) return <span ref={ref} />

  return (
    <span ref={ref} className="metric badge badge-stars star-count">
      <span className="badge-label" aria-hidden="true"><MetricIcon kind="star" />stars</span>
      <span className="badge-value" aria-hidden="true">{displayCount}</span>
      <span className="visually-hidden">{displayCount} GitHub stars</span>
    </span>
  )
}


function DownloadBadge({ item }) {
  const [liveCount, setLiveCount] = useState(null)
  const [ref, near] = useNearViewport()

  // Live endpoint tiles (see liveDownloadsUrl in the README sync) refresh in place;
  // anything unexpected keeps the README's alt-text count.
  useEffect(() => {
    if (!item.downloadsLiveUrl || !near) return undefined

    const controller = new AbortController()
    holdSplash(fetch(item.downloadsLiveUrl, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Download count request failed with ${response.status}`)
        return response.json()
      })
      .then((data) => {
        const message = typeof data.message === 'string' ? data.message.trim() : ''
        if (/^\d[\d.,]*[kKmM]?\+?$/.test(message)) setLiveCount(message)
      })
      .catch(() => {}))

    return () => controller.abort()
  }, [item.downloadsLiveUrl, near])

  const downloads = liveCount ?? item.downloads
  if (!downloads) return item.downloadsLiveUrl ? <span ref={ref} /> : null

  return (
    <span ref={ref} className="metric badge badge-downloads download-count">
      <span className="badge-label" aria-hidden="true"><MetricIcon kind="download" />{item.metric === 'users' ? 'users' : 'downloads'}</span>
      <span className="badge-value" aria-hidden="true">{downloads}</span>
      <span className="visually-hidden">{downloads} {item.metric || 'downloads'}</span>
    </span>
  )
}

// A project's website count from its README tile (shown from 50; see visitor_counts.py): site visits for an app
// project, so it is never read as app users, and visitors for everything else.
function VisitorBadge({ item }) {
  const count = item.siteVisits || item.visitors
  if (!count) return null
  const unit = item.siteVisits ? 'site visits' : 'visitors'
  return (
    <span className="metric badge badge-visits visit-count">
      <span className="badge-label" aria-hidden="true">{unit}</span>
      <span className="badge-value" aria-hidden="true">{count}</span>
      <span className="visually-hidden">{count} {unit}</span>
    </span>
  )
}

// Stars, downloads and website visits as small two-part badges after the name (label |
// value), coloured like the README's tiles. Each badge stays on one line.
function EntryMetrics({ item }) {
  if (!item.starBadgeUrl && !item.downloads && !item.downloadsLiveUrl && !item.siteVisits && !item.visitors) return null
  return (
    <span className="entry-metrics">
      <StarBadge item={item} />
      <DownloadBadge item={item} />
      <VisitorBadge item={item} />
    </span>
  )
}

// This site's own visitor count from the shared counter (visit-counter/ in the repository). It counts this
// browser at most once a day and shows nothing until the count loads, or at all if the request fails.
const VISIT_API = 'https://visits.apoorvdarshan.com/v1/apoorvdarshan'
const VISIT_KEY = 'visit-day'

const FOOTER_LINKS = [['/projects', 'Projects'], ['/open-source', 'Open source'], ['/hire', 'Hire'], ['/services', 'Services'], ['/about', 'About'], ['/contact', 'Contact']]

function SiteVisitors() {
  const [visits, setVisits] = useState(null)

  useEffect(() => {
    if (window.location.protocol !== 'https:' || /^(localhost|127\.|\[::1\])/.test(window.location.hostname)) return undefined
    const today = new Date().toISOString().slice(0, 10)
    let counted = true // storage blocked: only read, so a browser without storage cannot inflate the count
    try {
      counted = window.localStorage.getItem(VISIT_KEY) === today
    } catch { /* keep the read-only request */ }
    const controller = new AbortController()
    holdSplash(fetch(VISIT_API, { method: counted ? 'GET' : 'POST', headers: { Accept: 'application/json' }, signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!data || !Number.isInteger(data.visits) || data.visits <= 0) return
        try {
          window.localStorage.setItem(VISIT_KEY, today)
        } catch { /* ignore */ }
        setVisits(data.visits)
      })
      .catch(() => {}))
    return () => controller.abort()
  }, [])

  // The same links as the static pages' footer; the count joins them once it loads.
  return (
    <footer className="site-footer">
      <div className="container">
        <a className="footer-name" href="/">Apoorv Darshan</a>
        {FOOTER_LINKS.map(([href, text]) => <a key={href} href={href}>{text}</a>)}
        <a className="back-top" href="#content">Back to top ↑</a>
        {visits !== null
          ? <p className="site-visitors">{new Intl.NumberFormat('en-US').format(visits)} {visits === 1 ? 'visitor' : 'visitors'}</p>
          : <p className="site-visitors site-visitors-pending" aria-hidden="true">0,000 visitors</p>}
      </div>
    </footer>
  )
}

// An image from scripts/fetch-icons.mjs, always in its own colours and never on a backdrop.
// Only "swap" needs the alternate artwork on a dark background.
function IconImage({ src, kind, alt, className, size }) {
  if (kind === 'mask') return <span className={`${className} icon-mask`} style={{ '--icon': `url("${src}")` }} aria-hidden="true" />
  return <img className={className} src={kind === 'swap' && alt ? alt : src} alt="" width={size} height={size} loading="lazy" decoding="async" />
}

// An initial keeps the row aligned until new artwork is available.
function ItemIcon({ item, className = '' }) {
  if (item.logo) return <IconImage className={`item-icon ${className}`.trim()} src={item.logo} kind={item.logoKind} alt={item.logoAlt} size="24" />
  return <span className="item-icon item-initial" aria-hidden="true">{displayName(item.name).charAt(0)}</span>
}

// What clicking a row opens, shown at the row's end on hover.
function rowHint(item, hasPage) {
  if (hasPage) return 'Read'
  if (/^https:\/\/github\.com\/[^/]+\/[^/]+\/pulls?(\/|\?|$)/.test(item.url || '')) return 'View PR'
  if (/^https:\/\/github\.com\//.test(item.url || '')) return 'View repo'
  return 'Visit'
}

function EntryList({ items, limit, pages = {}, pageKey = 'name' }) {
  const visible = typeof limit === 'number' ? items.slice(0, limit) : items
  return (
    <ul className="bullet-list entry-list icon-list">
      {visible.map((item) => (
        <li key={`${item.name}-${item.url}`}>
          <ItemIcon item={item} />
          <span className="entry-body">
            {pages[item[pageKey]]
              ? <a href={pages[item[pageKey]]}>{displayName(item.name)}</a>
              : <ExternalLink href={item.url}>{displayName(item.name)}</ExternalLink>}
            {item.status && <span className="item-status">({item.status})</span>}
            <EntryMetrics item={item} />
            {item.description && <span className="entry-summary"><span className="entry-dash"> — </span>{item.description}</span>}
          </span>
          <span className="row-hint" aria-hidden="true">{rowHint(item, Boolean(pages[item[pageKey]]))}</span>
        </li>
      ))}
    </ul>
  )
}

// Projects and contributions with a write-up link to it; the arrow keeps the
// repository or pull request one click away. These are plain links: the
// write-ups are static pages, not routes of this app.
function DetailList({ items, pages = {}, pageKey = 'name' }) {
  return (
    <ul className="bullet-list detail-list icon-list">
      {items.map((item) => (
        <li key={`${item.name}-${item.url}`}>
          <ItemIcon item={item} />
          <span className="entry-body">
            {pages[item[pageKey]] ? (
              <>
                <a href={pages[item[pageKey]]}>{displayName(item.name)}</a>
                <ExternalLink className="entry-out" href={item.url}>
                  <span aria-hidden="true">↗</span>
                  <span className="visually-hidden">View {displayName(item.name)} {pageKey === 'url' ? 'contribution on GitHub' : 'project'}</span>
                </ExternalLink>
              </>
            ) : <ExternalLink href={item.url}>{displayName(item.name)}</ExternalLink>}
            {item.status && <span className="item-status">({item.status})</span>}
            <EntryMetrics item={item} />
            {item.description && <span className="entry-summary"><span className="entry-dash"> — </span>{item.description}</span>}
          </span>
          <span className="row-hint" aria-hidden="true">{rowHint(item, Boolean(pages[item[pageKey]]))}</span>
        </li>
      ))}
    </ul>
  )
}

function sectionSlug(name) {
  return name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function withListingCopy(item) {
  const description = contentIndex.listingCopy[item.url]
  return description ? { ...item, description } : item
}

const projectSections = (profile.projectSections ?? []).map(group => ({
  ...group, items: group.items.map(withListingCopy),
}))
const contributions = profile.openSource.map(withListingCopy)

function PageHeading({ title, children }) {
  return (
    <section className="page-heading">
      <h1>{title}</h1>
      <p>{children}</p>
    </section>
  )
}

// The contribution snake (Platane/snk), redrawn every six hours by the profile refresh
// in the site's colours and served from /snake/. Reduced motion uses a still frame. It starts loading only
// after the page's load event, at the first idle moment, so it stays off the critical
// path; the progress bar waits for it until it has decoded, then it fades in whole.
const SNAKE_ALT = 'A snake eating Apoorv Darshan’s GitHub contribution squares'
const SNAKE = profile.snake ?? { version: '', width: 880, height: 176 }
const snakeUrl = (name) => `/snake/${name}.svg${SNAKE.version ? `?v=${SNAKE.version}` : ''}`
function GitHubActivity() {
  const [go, setGo] = useState(false)
  const graph = useRef(null)
  const finished = useRef(null)

  useEffect(() => {
    holdSplash(new Promise((resolve) => { finished.current = resolve }))
    let cancelled = false
    const idle = window.requestIdleCallback || ((callback) => setTimeout(callback, 1))
    const start = () => idle(() => { if (!cancelled) setGo(true) }, { timeout: 1500 })
    if (document.readyState === 'complete') start()
    else window.addEventListener('load', start, { once: true })
    return () => { cancelled = true; window.removeEventListener('load', start); finished.current?.() }
  }, [])

  useEffect(() => {
    if (!go) return
    const image = graph.current
    const finish = () => finished.current?.()
    if (image.decode) image.decode().then(finish, finish)
    else if (image.complete) finish()
    else {
      image.addEventListener('load', finish, { once: true })
      image.addEventListener('error', finish, { once: true })
    }
  }, [go])

  return (
    <ExternalLink className="activity-link" href="https://github.com/apoorvdarshan">
      <picture>
        {go && <source media="(prefers-reduced-motion: reduce)" srcSet={snakeUrl('site-dark-static')} />}
        <img ref={graph} className="activity-graph" src={go ? snakeUrl('site-dark') : undefined} alt={SNAKE_ALT} width={SNAKE.width} height={SNAKE.height} style={{ aspectRatio: `${SNAKE.width} / ${SNAKE.height}` }} fetchPriority="low" decoding="async" />
      </picture>
    </ExternalLink>
  )
}

const CONNECT_GROUPS = []
for (const item of profile.connect) {
  const heading = item.group ?? ''
  if (CONNECT_GROUPS.at(-1)?.heading !== heading) CONNECT_GROUPS.push({ heading, items: [] })
  CONNECT_GROUPS.at(-1).items.push(item)
}

function ReadmeDetails() {
  return (
    <>
      <section>
        <h2>What I use</h2>
        <h3>Hardware</h3>
        <BrandGrid items={profile.uses?.hardware ?? []} />
        <h3>Software</h3>
        <BrandGrid items={profile.uses?.software ?? []} />
      </section>

      {profile.books.length > 0 && (
        <section id="books">
          <h2>Reading</h2>
          <ul className="bullet-list book-list">
            {profile.books.map(({ name, url, description, status, cover }) => (
              <li key={url}>
                {cover
                  ? <img className="book-cover" src={cover} alt="" width="132" height="220" loading="lazy" decoding="async" />
                  : <span className="book-cover book-cover-blank" aria-hidden="true" />}
                <span className="entry-body">
                  <ExternalLink href={url}>{typeset(name)}</ExternalLink>
                  {status && <span className="item-status">{status}</span>}
                  {description && <span className="book-author">{description}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>Resume</h2>
        <ul className="bullet-list resume-links">
          <li><a className="resume-link" href={RESUME_URL} target="_blank" rel="noreferrer"><svg className="resume-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4" /></svg>View</a></li>
          <li><a className="resume-link" href={RESUME_URL} download={RESUME_FILENAME}><svg className="resume-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>Download</a></li>
        </ul>
      </section>

      <section id="connect">
        <h2>Connect</h2>
        <div className="connect-groups">
          {CONNECT_GROUPS.map(({ heading, items }) => (
            <div className="connect-group" key={items[0].url}>
              {heading && <h3>{heading}</h3>}
              <BrandGrid items={items} />
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2>Recognition</h2>
        <ul className="bullet-list">{profile.recognition.map((item) => <li key={item}>{typeset(item)}</li>)}</ul>
      </section>

    </>
  )
}

// Company or school logo; institutions without one get their initial.
function OrgLogo({ logo, name }) {
  const icon = logo && profile.orgIcons?.[logo]
  if (icon?.src) return <IconImage className="org-logo" src={icon.src} kind={icon.kind} alt={icon.alt} size="46" />
  return <span className="org-logo org-logo-letter" aria-hidden="true">{name.charAt(0)}</span>
}

function ExperienceList({ limit }) {
  const visible = typeof limit === 'number' ? linkedinExperience.slice(0, limit) : linkedinExperience
  return (
    <ul className="bullet-list experience-list org-list">
      {visible.map((item) => (
        <li key={`${item.role}-${item.company}-${item.dates}`}>
          <OrgLogo logo={item.logo} name={item.company} />
          <span className="entry-body">
            <span className="org-title"><strong>{item.role}</strong> · {item.company}</span>
            <span className="item-status">{item.dates}</span>
            <span className="entry-summary entry-summary-block">{item.summary}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

function ExperienceSection({ navigate }) {
  return (
    <section>
      <h2>Experience</h2>
      <ExperienceList limit={4} />
      <p className="after-list"><InternalLink to="/experience" onNavigate={navigate}>View all {linkedinExperience.length} experiences →</InternalLink></p>
    </section>
  )
}

function EducationList({ limit }) {
  const visible = typeof limit === 'number' ? linkedinEducation.slice(0, limit) : linkedinEducation
  return (
    <ul className="bullet-list education-list org-list">
      {visible.map((item) => (
        <li key={`${item.institution}-${item.program}-${item.dates}`}>
          <OrgLogo logo={item.logo} name={item.institution} />
          <span className="entry-body">
            <strong className="org-title">{item.institution}</strong>
            <span className="item-status">{item.dates}</span>
            <span className="entry-summary entry-summary-block">{item.program}{item.grade && `; ${item.grade}`}{item.note && `; ${item.note}`}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

function EducationSection({ navigate }) {
  return (
    <section>
      <h2>Education</h2>
      <EducationList limit={3} />
      <p className="after-list"><InternalLink to="/education" onNavigate={navigate}>View all {linkedinEducation.length} education entries →</InternalLink></p>
    </section>
  )
}

// The Compilm banner. It loads eagerly so the first-visit loader can wait for it.
function FeaturedImage({ src, alt }) {
  const ref = useRef(null)
  useEffect(() => {
    const image = ref.current
    if (!image || image.complete || !splashShowing()) return
    holdSplash(new Promise((resolve) => {
      image.addEventListener('load', resolve, { once: true })
      image.addEventListener('error', resolve, { once: true })
    }))
  }, [])
  return <img ref={ref} src={src} alt={alt} width="1500" height="500" loading="eager" fetchPriority="high" decoding="async" />
}

function HomePage({ navigate }) {
  const featuredUrl = contentIndex.projects[profile.featured?.name] ?? profile.featured?.url
  return (
    <>
      <section className="intro">
        <h1 className="visually-hidden">Apoorv Darshan</h1>
        <div className="intro-copy">
          <div className="intro-role">Agentic Engineer · Open Source</div>
          <p className="intro-deck">{profile.intro.statement}</p>
          {INTRO_TOTALS.length > 0 && (
            <p className="intro-total">
              {INTRO_TOTALS.map(({ value, label }) => (
                <span key={label}><strong>{value}</strong> {label}</span>
              ))}
            </p>
          )}
          <nav aria-label="More about me" className="intro-links">
            <InternalLink to="/experience" onNavigate={navigate}>Experience</InternalLink>
            <InternalLink to="/education" onNavigate={navigate}>Education</InternalLink>
            <a href="#books">Reading</a>
            <a href="#connect">Connect</a>
          </nav>
        </div>
        <figure className="observation">
          <img src="/m87-eht.webp" width="1000" height="1009" fetchPriority="high"
            alt="M87* in polarized light. Fine lines trace polarization around the black hole’s shadow." />
          <figcaption>
            <a href="https://www.eso.org/public/images/eso2105a/" target="_blank" rel="noreferrer">
              <strong>M87* in polarized light</strong>
              <span>EHT Collaboration · <time dateTime="2021-03-24" title="Released 24 March 2021">2021</time></span>
            </a>
            <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noreferrer" target="_blank">CC BY 4.0</a>
          </figcaption>
        </figure>
      </section>

      <ExperienceSection navigate={navigate} />

      <EducationSection navigate={navigate} />

      {profile.featured && (
        <section className="featured">
          <a className="featured-image" href={featuredUrl}>
            <picture>
              {/\.jpe?g$/i.test(profile.featured.image) && profile.featured.imageSet && <source srcSet={profile.featured.imageSet.replaceAll('.webp', '.avif')} sizes="(max-width: 620px) calc(100vw - 40px), 740px" type="image/avif" />}
              {/\.jpe?g$/i.test(profile.featured.image) && <source srcSet={profile.featured.imageSet || profile.featured.image.replace(/\.jpe?g$/i, '.webp')} sizes="(max-width: 620px) calc(100vw - 40px), 740px" type="image/webp" />}
              <FeaturedImage src={profile.featured.image} alt={profile.featured.imageAlt} />
            </picture>
          </a>
          <p className="featured-line"><ItemIcon item={profile.featured} className="featured-logo" /><strong><a href={featuredUrl}>{profile.featured.name}</a></strong> <EntryMetrics item={profile.featured} /><span className="entry-summary">{profile.featured.description}</span>
            {featuredUrl !== profile.featured.url && <span className="row-hint" aria-hidden="true">Read</span>}
          </p>
        </section>
      )}

      <section>
        <h2>Mobile Apps</h2>
        <EntryList items={profile.apps} pages={contentIndex.projects} />
      </section>

      <section>
        <h2>Games</h2>
        <EntryList items={profile.games} pages={contentIndex.projects} />
      </section>


      <section>
        <h2>Chrome extensions</h2>
        <EntryList items={profile.extensions} pages={contentIndex.projects} />
      </section>

      {projectSections.map((projectSection) => (
        <section key={projectSection.name}>
          <h2>{projectSection.name}</h2>
          <EntryList items={projectSection.items} limit={3} pages={contentIndex.projects} />
          {projectSection.items.length > 3 && (
            <p className="after-list"><InternalLink to={`/projects#${sectionSlug(projectSection.name)}`} onNavigate={navigate}>View all {projectSection.items.length} →</InternalLink></p>
          )}
        </section>
      ))}

      <section>
        <h2>Open source</h2>
        <EntryList items={contributions} limit={8} pages={contentIndex.openSource} pageKey="url" />
        <p className="after-list"><InternalLink to="/open-source" onNavigate={navigate}>View all {profile.openSource.length} contributions →</InternalLink></p>
      </section>

      <section>
        <h2>GitHub activity</h2>
        <GitHubActivity />
      </section>

      <ReadmeDetails />
    </>
  )
}

const projectGroups = [
  { name: 'Mobile Apps', items: profile.apps },
  { name: 'Games', items: profile.games },
  { name: 'Chrome extensions', items: profile.extensions },
  ...projectSections,
  ...(profile.featured ? [{ name: 'Featured', items: [profile.featured] }] : []),
].map(group => indexGroup(group, displayName, contentIndex.projectKeywords))
const contributionGroups = [indexGroup({ name: '', items: contributions }, displayName)]

function ArchivePage({ projects = false }) {
  const [query, setQuery] = useState('')
  const field = useRef(null)
  const groups = projects ? projectGroups : contributionGroups
  const matches = filterGroups(groups, query)
  const count = matches.reduce((total, group) => total + group.items.length, 0)
  const label = projects ? 'project' : 'contribution'
  const title = projects ? 'Projects' : 'Open source'
  const clear = () => {
    setQuery('')
    field.current.focus()
  }
  return (
    <>
      <section className="page-heading archive-heading">
        <h1>{title}</h1>
        <div role="search" className="archive-search">
          <input type="search" ref={field} aria-label={`Search ${label}s`}
            placeholder={projects ? 'Search projects, platforms or tools' : 'Search repositories or changes'}
            value={query} onChange={event => setQuery(event.target.value)}
            onKeyDown={event => { if (event.key === 'Escape') clear() }} />
          {query && <button type="button" onClick={clear}>Clear</button>}
        </div>
        <p role="status">
          {count ? `${count} ${label}${count === 1 ? '' : 's'}. ` : `No matching ${label}s. Try another search.`}
          {count > 0 && (projects ? 'Use ↗ to open a project directly.' : 'Use ↗ to view the changes on GitHub.')}
        </p>
        {projects && matches.length > 1 && (
          <nav className="category-links" aria-label="Project categories">
            {matches.map(({ name }) => <a key={name} href={`#${sectionSlug(name)}`}>{name}</a>)}
          </nav>
        )}
      </section>
      {matches.map(({ name, items }) => (
        <section className="detail-section" id={name ? sectionSlug(name) : undefined} key={name}>
          {name && <h2>{name}</h2>}
          <DetailList items={items} pages={projects ? contentIndex.projects : contentIndex.openSource} pageKey={projects ? 'name' : 'url'} />
        </section>
      ))}
    </>
  )
}

function ExperiencePage() {
  return (
    <>
      <PageHeading title="Experience">All {linkedinExperience.length} roles from Apoorv’s LinkedIn experience profile.</PageHeading>
      <section className="detail-section">
        <ExperienceList />
      </section>
    </>
  )
}

function EducationPage() {
  return (
    <>
      <PageHeading title="Education">All {linkedinEducation.length} education entries from Apoorv’s LinkedIn profile.</PageHeading>
      <section className="detail-section">
        <EducationList />
      </section>
    </>
  )
}

// initialPath is set when scripts/prerender.mjs renders a route at build time.
function App({ initialPath }) {
  const [path, setPath] = useState(() => initialPath ?? currentPath())

  useEffect(() => {
    const handlePopState = () => setPath(currentPath())
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    let robots = document.head.querySelector('meta[name="robots"]')
    if (path === NOT_FOUND) {
      document.title = 'Page not found — Apoorv Darshan'
      if (!robots) {
        robots = document.createElement('meta')
        robots.name = 'robots'
        document.head.append(robots)
      }
      robots.content = 'noindex'
      return
    }
    robots?.remove()
    const seo = SEO_BY_PATH[path] || SEO_BY_PATH['/']
    const canonical = canonicalUrl(path)
    document.title = seo.title

    const setMeta = (selector, attribute, value) => {
      const element = document.head.querySelector(selector)
      if (element) element.setAttribute(attribute, value)
    }

    setMeta('meta[name="description"]', 'content', seo.description)
    setMeta('meta[property="og:title"]', 'content', seo.title)
    setMeta('meta[property="og:description"]', 'content', seo.description)
    setMeta('meta[property="og:url"]', 'content', canonical)
    setMeta('meta[property="og:image"]', 'content', SOCIAL_IMAGE)
    setMeta('meta[name="twitter:title"]', 'content', seo.title)
    setMeta('meta[name="twitter:description"]', 'content', seo.description)
    setMeta('meta[name="twitter:image"]', 'content', SOCIAL_IMAGE)

    document.querySelector('link[rel="canonical"]')?.setAttribute('href', canonical)
    const schema = document.querySelector('script[type="application/ld+json"]')
    if (schema) schema.textContent = JSON.stringify(structuredData(path))
  }, [path])

  const scrollToHash = () => {
    const id = decodeURIComponent(window.location.hash.slice(1))
    const target = id && document.getElementById(id)
    if (!target) return false
    target.scrollIntoView({ block: 'start' })
    return true
  }

  useEffect(() => {
    scrollToHash()
  }, [path])

  // Move keyboard focus into the new page without overriding scroll restoration.
  const previousPath = useRef(path)
  useEffect(() => {
    if (previousPath.current === path) return
    previousPath.current = path
    if (!window.location.hash) document.getElementById('content')?.focus({ preventScroll: true })
    window.__pageProgress?.()
  }, [path])

  const navigate = (to) => {
    const [toPath, hash] = to.split('#')
    if (to !== path + window.location.hash) {
      window.history.pushState({}, '', to)
      setPath(toPath)
    }
    if (hash) {
      if (toPath === path) scrollToHash()
      return
    }
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
  }

  let page
  if (path === NOT_FOUND) page = <NotFoundPage navigate={navigate} />
  else if (path === '/experience') page = <ExperiencePage />
  else if (path === '/education') page = <EducationPage />
  else if (path === '/projects') page = <ArchivePage projects />
  else if (path === '/open-source') page = <ArchivePage />
  else page = <HomePage navigate={navigate} />

  return (
    <div className="page-wrapper">
      <a className="skip-link" href="#content">Skip to content</a>

      <header className="header">
        <div className="container header-container">
          <InternalLink className="header-name" to="/" onNavigate={navigate}>Apoorv Darshan</InternalLink>
          <nav className="header-links" aria-label="Main">
            {path !== '/' && <InternalLink className="home-link nav-home" to="/" onNavigate={navigate}>Home</InternalLink>}
            <InternalLink to="/projects" onNavigate={navigate} current={path === '/projects'}>Projects</InternalLink>
            <InternalLink to="/open-source" onNavigate={navigate} current={path === '/open-source'}>Open source</InternalLink>
            <a href="/about">About</a>
            <a className="resume-nav" href={RESUME_URL} target="_blank" rel="noreferrer">Resume</a>
          </nav>
          <a className="home-link home-link-primary" href="/hire">Hire me</a>
        </div>
      </header>

      <main className="page-main" id="content" tabIndex={-1}>
        <article className="container page-enter" key={path}>
          {page}
        </article>
      </main>

      <SiteVisitors />
    </div>
  )
}

export default App
