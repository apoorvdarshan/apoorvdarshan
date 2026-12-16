import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
// A namespace import lets the bundler leave out the README data the page never reads.
import * as profile from './profileData.generated.json'
import { linkedinExperience } from './linkedinExperience'
import { linkedinEducation } from './linkedinEducation'
import contentIndex from './contentIndex.generated.json'
// Real preview images per project (README name → files in public/previews), kept apart from the
// README-generated data so the refresh job never touches it. Projects without one get an icon card.
import projectImages from '../content/project-images.json'
import { SEO_BY_PATH, SOCIAL_IMAGE, canonicalUrl, structuredData } from './seo'

const ROUTES = new Set(['/', '/experience', '/education', '/projects', '/open-source'])

const RESUME_URL = '/resume'
const RESUME_FILENAME = 'Apoorv_Darshan_Resume.pdf'

// The README header totals, kept short on one line in the intro.
const INTRO_TOTALS = [
  { key: 'downloads', icon: 'download', value: profile.intro.totalDownloads, label: 'downloads' },
  { key: 'followers', icon: '', value: profile.intro.totalFollowers, label: 'followers' },
  { key: 'stars', icon: 'star', value: profile.intro.totalStars, label: 'GitHub stars' },
  { key: 'site-visits', icon: '', value: profile.intro.totalSiteVisits, label: 'site visits' },
].filter(total => total.value)

const NAME_OVERRIDES = {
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

const ACTIVITY_COLORS = '9b7548,718a69'
let activitySvgPromise

function activityUrl(background) {
  const url = new URL(profile.activityImage)
  url.searchParams.set('colors', ACTIVITY_COLORS)
  url.searchParams.set('bg', background)
  return url.toString()
}

function prepareActivitySvg(svg, theme) {
  const colors = theme === 'dark'
    ? { text: '#e7e0d3', empty: '#302d28', originalText: '#c9d1d9', originalEmpty: '#161b22' }
    : { text: '#2d2823', empty: '#e3dccd', originalText: '#24292f', originalEmpty: '#ebedf0' }

  const camouflaged = svg
    .replace(/<rect width="[^"]+" height="[^"]+" fill="#[0-9a-fA-F]{6}" rx="6" ry="6"\s*\/>/, '')
    .replaceAll(colors.originalText, colors.text)
    .replaceAll(colors.originalEmpty, colors.empty)

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(camouflaged)}`
}

function loadActivitySvgs() {
  if (!activitySvgPromise) {
    activitySvgPromise = Promise.all([
      fetch(activityUrl('light')).then((response) => {
        if (!response.ok) throw new Error(`Activity graph returned ${response.status}`)
        return response.text()
      }),
      fetch(activityUrl('dark')).then((response) => {
        if (!response.ok) throw new Error(`Activity graph returned ${response.status}`)
        return response.text()
      }),
    ]).then(([light, dark]) => ({
      light: prepareActivitySvg(light, 'light'),
      dark: prepareActivitySvg(dark, 'dark'),
    }))
  }

  return activitySvgPromise
}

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

function InternalLink({ to, onNavigate, children, className = '' }) {
  const handleClick = (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    onNavigate(to)
  }

  return <a className={className} href={to} onClick={handleClick}>{children}</a>
}

function BrandMark({ item }) {
  const icon = item.icon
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

    fetch(liveCountUrl, { signal: controller.signal })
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
      })

    return () => controller.abort()
  }, [item.starBadgeUrl, near])

  if (!item.starBadgeUrl) return null

  const displayCount = liveUnavailable ? item.starCount : (liveCount ?? item.starCount)

  // Nothing until a count is known, so a row never shows a bare star or a dash.
  const ownProject = /^https:\/\/github\.com\/apoorvdarshan\//i.test(item.url || '')
  if (!displayCount || (ownProject && /^\d+$/.test(displayCount) && Number(displayCount) < 5)) return <span ref={ref} />

  return (
    <span ref={ref} className="metric star-count">
      <span aria-hidden="true"><MetricIcon kind="star" />{displayCount}</span>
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
    fetch(item.downloadsLiveUrl, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Download count request failed with ${response.status}`)
        return response.json()
      })
      .then((data) => {
        const message = typeof data.message === 'string' ? data.message.trim() : ''
        if (/^\d[\d.,]*[kKmM]?\+?$/.test(message)) setLiveCount(message)
      })
      .catch(() => {})

    return () => controller.abort()
  }, [item.downloadsLiveUrl, near])

  const downloads = liveCount ?? item.downloads
  if (!downloads) return item.downloadsLiveUrl ? <span ref={ref} /> : null

  return (
    <span ref={ref} className="metric download-count">
      <span aria-hidden="true"><MetricIcon kind="download" />{downloads}{item.metric === 'users' ? ' users' : ''}</span>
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
    <span className="metric visit-count">{count} {unit}</span>
  )
}

// Stars, downloads and website visits as one quiet group after the name, separated by
// middle dots (the README shows them as tiles). Each count stays on one line.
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
    fetch(VISIT_API, { method: counted ? 'GET' : 'POST', headers: { Accept: 'application/json' }, signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!data || !Number.isInteger(data.visits) || data.visits <= 0) return
        try {
          window.localStorage.setItem(VISIT_KEY, today)
        } catch { /* ignore */ }
        setVisits(data.visits)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])

  // The same links as the static pages' footer; the count joins them once it loads.
  return (
    <footer className="site-footer">
      <div className="container">
        <a className="footer-name" href="/">Apoorv Darshan</a>
        {FOOTER_LINKS.map(([href, text]) => <a key={href} href={href}>{text}</a>)}
        {visits !== null && <p className="site-visitors">{new Intl.NumberFormat('en-US').format(visits)} {visits === 1 ? 'visitor' : 'visitors'}</p>}
      </div>
    </footer>
  )
}

// An image from scripts/fetch-icons.mjs, always in its own colours and never on a backdrop.
// mask: a one-colour mark drawn in the text colour. swap / swap-light: alt, a real light
// (or dark) version of the logo, replaces it in the dark (or light) theme; the hidden one
// is display: none, so a lazy image is never downloaded.
function IconImage({ src, kind, alt, className, size }) {
  if (kind === 'mask') return <span className={`${className} icon-mask`} style={{ '--icon': `url("${src}")` }} aria-hidden="true" />
  const image = (url, extra = '') => <img className={`${className}${extra}`} src={url} alt="" width={size} height={size} loading="lazy" decoding="async" />
  if (alt && (kind === 'swap' || kind === 'swap-light')) {
    const [base, other] = kind === 'swap' ? [' icon-light-only', ' icon-dark-only'] : [' icon-dark-only', ' icon-light-only']
    return <>{image(src, base)}{image(alt, other)}</>
  }
  return image(src)
}

// App icon, avatar or logo beside an entry; entries without one show their README emoji.
const GITHUB_URL = 'https://github.com/apoorvdarshan'

// Project cards: a real preview (or a paper card with the large icon), the icon, name,
// counts and description. The whole card is the link; an odd-sized group lets its first
// card span both columns so the grid stays even.
function ProjectCards({ items, limit, pages = {}, showSource = false, eager = 0 }) {
  const visible = typeof limit === 'number' ? items.slice(0, limit) : items
  return (
    <ul className="card-grid">
      {visible.map((item, index) => {
        const page = pages[item.name]
        const image = projectImages[item.name]
        const wide = index === 0 && visible.length % 2 === 1
        const sizes = wide ? '(max-width: 600px) calc(100vw - 36px), (max-width: 991px) 52vw, 430px' : '(max-width: 600px) calc(100vw - 36px), (max-width: 991px) 44vw, 360px'
        const name = displayName(item.name)
        return (
          <li key={`${item.name}-${item.url}`} className={`card${wide ? ' card-wide' : ''}${image ? '' : ' card-plain'}`}>
            <div className="card-media">
              {image ? (
                <picture>
                  <source type="image/avif" srcSet={`${image.src}-480.avif 480w, ${image.src}-960.avif 960w`} sizes={sizes} />
                  <img className={`card-image card-image-${image.fit}`} src={`${image.src}-480.webp`} srcSet={`${image.src}-480.webp 480w, ${image.src}-960.webp 960w`} sizes={sizes} alt="" width={image.width} height={image.height} loading={index < eager ? 'eager' : 'lazy'} decoding="async" />
                </picture>
              ) : item.logo ? <ItemIcon item={item} className="card-bigicon" /> : <span className="card-bigemoji" aria-hidden="true">{item.marker || name.charAt(0)}</span>}
            </div>
            <div className="card-body">
              <p className="card-title">
                <ItemIcon item={item} />
                {page ? <a className="card-link" href={page}>{name}</a> : <ExternalLink className="card-link" href={item.url}>{name}</ExternalLink>}
                {showSource && page && <ExternalLink className="entry-out card-source" href={item.url}><span aria-hidden="true">↗</span><span className="visually-hidden"> {name} source</span></ExternalLink>}
                {item.status && <span className="item-status">({item.status})</span>}
              </p>
              <EntryMetrics item={item} />
              {item.description && <p className="card-desc">{item.description}</p>}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function Hero() {
  const kicker = profile.intro.tagline.replace(/[^\p{L}\p{N}\s|&.-]/gu, '').split('|').map((part) => part.trim()).filter(Boolean)
  return (
    <section className="hero">
      {kicker.length > 0 && <p className="hero-kicker">{kicker.join(' · ')}</p>}
      <h1 className="hero-name">Apoorv Darshan</h1>
      <p className="hero-statement">{profile.intro.statement}</p>
      {INTRO_TOTALS.length > 0 && (
        <dl className="hero-stats">
          {INTRO_TOTALS.map(({ key, icon, value, label }) => (
            <div key={key} className="hero-stat">
              <dt>{label}</dt>
              <dd>{icon && <MetricIcon kind={icon} />}{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="hero-actions">
        <a className="action-button action-button-primary action-internal" href="/hire">Hire me</a>
        <a className="action-button" href={RESUME_URL} target="_blank" rel="noreferrer">Résumé</a>
        <a className="action-button" href={GITHUB_URL} target="_blank" rel="noreferrer">GitHub</a>
      </p>
    </section>
  )
}

function ItemIcon({ item, className = '' }) {
  if (item.logo) return <IconImage className={`item-icon ${className}`.trim()} src={item.logo} kind={item.logoKind} alt={item.logoAlt} size="24" />
  return <span className="item-icon item-icon-emoji" aria-hidden="true">{item.marker || displayName(item.name).charAt(0)}</span>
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
              <ExternalLink className="entry-out" href={item.url}><span aria-hidden="true">↗</span><span className="visually-hidden"> {displayName(item.name)} source</span></ExternalLink>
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

function projectSectionGroups() {
  return profile.projectSections ?? []
}

function PageHeading({ title, children }) {
  return (
    <section className="page-heading">
      <h1>{title}</h1>
      <p>{children}</p>
    </section>
  )
}

function GitHubActivity() {
  const [graphs, setGraphs] = useState(null)
  const [ref, near] = useNearViewport()

  useEffect(() => {
    if (!near) return undefined
    let active = true
    loadActivitySvgs()
      .then((result) => { if (active) setGraphs(result) })
      .catch(() => { if (active) setGraphs({ light: activityUrl('light'), dark: activityUrl('dark') }) })
    return () => { active = false }
  }, [near])

  return (
    <div ref={ref}>
    <ExternalLink className="activity-link" href={activityUrl('light')}>
      {graphs ? (
        <>
          <img className="activity-graph activity-graph-light" src={graphs.light} alt="Apoorv Darshan's GitHub contribution graph" />
          <img className="activity-graph activity-graph-dark" src={graphs.dark} alt="Apoorv Darshan's GitHub contribution graph" />
        </>
      ) : <span className="activity-placeholder" aria-label="Loading Apoorv Darshan's GitHub contribution graph" role="img" />}
    </ExternalLink>
    </div>
  )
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
                  ? <img className="book-cover" src={cover} alt="" width="40" height="60" loading="lazy" decoding="async" />
                  : <span className="book-cover book-cover-blank" aria-hidden="true" />}
                <span className="entry-body">
                  <ExternalLink href={url}>{typeset(name)}</ExternalLink>
                  {status && <span className="item-status">({status})</span>}
                  {description && <span className="entry-summary"> — {description}</span>}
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

      <section>
        <h2>Connect</h2>
        <BrandGrid items={profile.connect} />
      </section>

      <section>
        <h2>Recognition</h2>
        <ul className="bullet-list">{profile.recognition.map((item) => <li key={item}>{typeset(item)}</li>)}</ul>
      </section>

      <section>
        <h2>Philosophy</h2>
        <blockquote>{typeset(profile.philosophy)}</blockquote>
      </section>

      <section className="random-facts">
        <details>
          <summary>Random facts</summary>
          <ul className="bullet-list">{profile.randomFacts.map((item) => <li key={item}>{typeset(item)}</li>)}</ul>
        </details>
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
            <strong>{item.role}</strong> · {item.company}
            <span className="item-status">({item.dates})</span>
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
            <strong>{item.institution}</strong>
            <span className="item-status">({item.dates})</span>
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

function HomePage({ navigate }) {
  return (
    <>
      <Hero />

      <ExperienceSection navigate={navigate} />

      <EducationSection navigate={navigate} />

      {profile.featured && (
        <section className="featured">
          <a className="featured-image" href={profile.featured.url}>
            <picture>
              {/\.jpe?g$/i.test(profile.featured.image) && <source srcSet={profile.featured.imageSet || profile.featured.image.replace(/\.jpe?g$/i, '.webp')} sizes="(max-width: 620px) calc(100vw - 40px), 740px" type="image/webp" />}
              <img src={profile.featured.image} alt={profile.featured.imageAlt} width="1500" height="500" loading="lazy" decoding="async" />
            </picture>
          </a>
          <p className="featured-line">{profile.featured.logo ? <ItemIcon item={profile.featured} className="featured-logo" /> : '🎬 '}<strong><a href={profile.featured.url}>{profile.featured.name}</a></strong> <EntryMetrics item={profile.featured} /> — {profile.featured.description}</p>
        </section>
      )}

      <section>
        <h2>Mobile Apps</h2>
        <ProjectCards items={profile.apps} pages={contentIndex.projects} />
      </section>

      <section>
        <h2>Games</h2>
        <ProjectCards items={profile.games} pages={contentIndex.projects} />
      </section>


      <section>
        <h2>Chrome extensions</h2>
        <ProjectCards items={profile.extensions} pages={contentIndex.projects} />
      </section>

      {projectSectionGroups().map((projectSection) => (
        <section key={projectSection.name}>
          <h2>{projectSection.name}</h2>
          <ProjectCards items={projectSection.items} limit={3} pages={contentIndex.projects} />
          {projectSection.items.length > 3 && (
            <p className="after-list"><InternalLink to={`/projects#${sectionSlug(projectSection.name)}`} onNavigate={navigate}>View all {projectSection.items.length} →</InternalLink></p>
          )}
        </section>
      ))}

      <section>
        <h2>Open source</h2>
        <EntryList items={profile.openSource} limit={8} pages={contentIndex.openSource} pageKey="url" />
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

function ProjectsPage() {
  return (
    <>
      <PageHeading title="Projects">Every project listed in Apoorv’s GitHub profile README. A title opens its write-up where there is one; the arrow opens the project itself.</PageHeading>
      {projectSectionGroups().map((projectSection, sectionIndex) => (
        <section className="detail-section" id={sectionSlug(projectSection.name)} key={projectSection.name}>
          <h2>{projectSection.name}</h2>
          <ProjectCards items={projectSection.items} pages={contentIndex.projects} showSource eager={sectionIndex === 0 ? 3 : 0} />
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

function OpenSourcePage() {
  return (
    <>
      <PageHeading title="Open source">All {profile.openSource.length} contributions from Apoorv’s GitHub profile README. A title opens its write-up where there is one; the arrow opens the pull request or contribution history.</PageHeading>
      <section className="detail-section">
        <DetailList items={profile.openSource} pages={contentIndex.openSource} pageKey="url" />
      </section>
    </>
  )
}

// The theme lives on <html data-theme>, set before the first paint by the inline
// script in index.html. Reading it through a store lets the pre-rendered HTML,
// which cannot know the visitor's theme, hydrate without a mismatch.
function subscribeTheme(onChange) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => observer.disconnect()
}
const themeIsDark = () => document.documentElement.dataset.theme === 'dark'

// initialPath is set when scripts/prerender.mjs renders a route at build time.
function App({ initialPath }) {
  const dark = useSyncExternalStore(subscribeTheme, themeIsDark, () => false)
  const [path, setPath] = useState(() => initialPath ?? currentPath())

  const setDark = (next) => {
    const theme = next ? 'dark' : 'light'
    document.documentElement.dataset.theme = theme
    localStorage.setItem('apoorv-theme-v2', theme)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next ? '#22201c' : '#f4efe5')
  }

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

  const navigate = (to) => {
    const [toPath, hash] = to.split('#')
    if (toPath === path && !hash) return
    window.history.pushState({}, '', to)
    setPath(toPath)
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
  else if (path === '/projects') page = <ProjectsPage />
  else if (path === '/open-source') page = <OpenSourcePage />
  else page = <HomePage navigate={navigate} />

  return (
    <div className="page-wrapper">
      <a className="skip-link" href="#content">Skip to content</a>

      <header className="header">
        <div className="container header-container">
          <InternalLink className="header-name" to="/" onNavigate={navigate}>Apoorv Darshan</InternalLink>
          <div className="header-actions">
            {path !== '/' && <InternalLink className="home-link nav-home" to="/" onNavigate={navigate}>Home</InternalLink>}
            <a className="home-link home-link-primary" href="/hire">Hire me</a>
            <a className="home-link" href={RESUME_URL} target="_blank" rel="noreferrer">Resume</a>
            <button className="toggle-switch" type="button" onClick={() => setDark(!dark)} aria-label={`Use ${dark ? 'light' : 'dark'} color mode`} aria-pressed={dark}>
              <span className="toggle-knob"></span>
              <svg className="toggle-glyph toggle-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" /></svg>
              <svg className="toggle-glyph toggle-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1z" /></svg>
            </button>
          </div>
        </div>
      </header>

      <main className="page-main" id="content">
        <article className="container page-enter" key={path}>
          {page}
        </article>
      </main>

      <SiteVisitors />
    </div>
  )
}

export default App
