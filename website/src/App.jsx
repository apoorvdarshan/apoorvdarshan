// The site's pages. scripts/prerender.mjs renders them to HTML at build time; none of
// this reaches the browser, so anything interactive belongs in client.js.
// A namespace import lets the bundler leave out the README data the page never reads.
import * as profile from './profileData.generated.json'
import { linkedinExperience } from './linkedinExperience'
import { linkedinEducation } from './linkedinEducation'
import contentIndex from './contentIndex.generated.json'
import { archiveStatus, extraWords, indexGroup } from './archiveSearch'

export const ROUTES = new Set(['/', '/experience', '/education', '/projects', '/open-source'])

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


function displayName(name) {
  if (NAME_OVERRIDES[name]) return NAME_OVERRIDES[name]
  return name
    .split(/[-_]/)
    .map((word) => WORD_FORMS[word.toLowerCase()] || `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join(' ')
}

// The page an unknown address gets (dist/404.html).
export const NOT_FOUND = '#not-found'

// Typographic quotes and dashes for display: "a" → “a”, it's → it’s, " - " → " – ".
function typeset(text) {
  return String(text)
    .replace(/(^|[\s(])"/g, '$1\u201c').replace(/"/g, '\u201d')
    .replace(/(\w)'/g, '$1\u2019').replace(/(^|[\s(])'/g, '$1\u2018').replace(/'/g, '\u2019')
    .replace(/ - /g, ' \u2013 ')
}

function NotFoundPage() {
  return (
    <section className="page-heading not-found">
      <p className="not-found-code" aria-hidden="true">404</p>
      <h1>This page isn’t here</h1>
      <p>The link may be old, or the page may have moved. Everything on the site is reachable from these:</p>
      <p className="after-list not-found-links">
        <a href="/">Home</a>
        <a href="/projects">Projects</a>
        <a href="/open-source">Open source</a>
        <a href="/contact">Contact</a>
      </p>
    </section>
  )
}

function ExternalLink({ href, children, className = '' }) {
  const isWeb = href.startsWith('http')
  return <a className={className} href={href} target={isWeb ? '_blank' : undefined} rel={isWeb ? 'noreferrer' : undefined}>{children}</a>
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

// client.js refreshes both counts from data-stars and data-downloads once the row is near the screen.
function StarBadge({ item }) {
  if (!item.starBadgeUrl) return null
  const own = /^https:\/\/github\.com\/apoorvdarshan\//i.test(item.url || '')
  const live = { 'data-stars': item.starBadgeUrl, 'data-own': own ? '' : undefined }
  // Nothing until a count is known, so a row never shows a bare star or a dash.
  if (!item.starCount || (own && /^\d+$/.test(item.starCount) && Number(item.starCount) < 5)) return <span {...live} />

  return (
    <span className="metric badge badge-stars star-count" {...live}>
      <span className="badge-label" aria-hidden="true"><MetricIcon kind="star" />stars</span>
      <span className="badge-value" aria-hidden="true">{item.starCount}</span>
      <span className="visually-hidden">{item.starCount} GitHub stars</span>
    </span>
  )
}

// Live endpoint tiles (see liveDownloadsUrl in the README sync) refresh in place;
// anything unexpected keeps the README's alt-text count.
function DownloadBadge({ item }) {
  if (!item.downloads) return null
  const unit = item.metric || 'downloads'
  return (
    <span className="metric badge badge-downloads download-count" data-downloads={item.downloadsLiveUrl} data-unit={item.downloadsLiveUrl && unit}>
      <span className="badge-label" aria-hidden="true"><MetricIcon kind="download" />{item.metric === 'users' ? 'users' : 'downloads'}</span>
      <span className="badge-value" aria-hidden="true">{item.downloads}</span>
      <span className="visually-hidden">{item.downloads} {unit}</span>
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
  if (!item.starBadgeUrl && !item.downloads && !item.siteVisits && !item.visitors) return null
  return (
    <span className="entry-metrics">
      <StarBadge item={item} />
      <DownloadBadge item={item} />
      <VisitorBadge item={item} />
    </span>
  )
}

const FOOTER_LINKS = [['/projects', 'Projects'], ['/open-source', 'Open source'], ['/hire', 'Hire'], ['/services', 'Services'], ['/about', 'About'], ['/contact', 'Contact']]

// The same links as the static pages' footer; client.js adds the visitor count once it loads.
function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <a className="footer-name" href="/">Apoorv Darshan</a>
        {FOOTER_LINKS.map(([href, text]) => <a key={href} href={href}>{text}</a>)}
        <a className="back-top" href="#content">Back to top ↑</a>
        <p className="site-visitors site-visitors-pending" aria-hidden="true">0,000 visitors</p>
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
        <li key={`${item.name}-${item.url}`} data-search={extraWords(item)}>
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
// in the site's colours and served from /snake/. Reduced motion uses a still frame. It
// loads as it nears the screen, then fades in whole.
const SNAKE_ALT = 'A snake eating Apoorv Darshan’s GitHub contribution squares'
const SNAKE = profile.snake ?? { version: '', width: 880, height: 176 }
const snakeUrl = (name) => `/snake/${name}.svg${SNAKE.version ? `?v=${SNAKE.version}` : ''}`
function GitHubActivity() {
  return (
    <ExternalLink className="activity-link" href="https://github.com/apoorvdarshan">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcSet={snakeUrl('site-dark-static')} />
        <img className="activity-graph" src={snakeUrl('site-dark')} alt={SNAKE_ALT} width={SNAKE.width} height={SNAKE.height} style={{ aspectRatio: `${SNAKE.width} / ${SNAKE.height}` }} loading="lazy" decoding="async" />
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

// The main call to action links to the same X account as the Connect section.
const X_PROFILE = profile.connect.find(({ name }) => name === 'X')

// Hidden until followHand.js stretches the arm from the black hole to the follow button.
// The arm is drawn over the photo but behind the text, and the hand's wrist sits at 0,0.
function FollowHand() {
  return (
    <>
      <svg className="follow-arm" aria-hidden="true">
        <linearGradient id="arm" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8f2404" stopOpacity="0" /><stop offset=".22" stopColor="#c33f08" /><stop offset="1" stopColor="#ff9d38" />
        </linearGradient>
        <path strokeWidth="24" opacity=".1" pathLength="1" />
        <path strokeWidth="16" opacity=".18" pathLength="1" />
        <path strokeWidth="9" pathLength="1" />
      </svg>
      <span className="follow-hand" aria-hidden="true">
        <svg viewBox="0 0 50 62">
          <linearGradient id="ember" x1=".35" y1="0" x2=".55" y2="1">
            <stop stopColor="#fff1cf" /><stop offset=".45" stopColor="#ffbd63" /><stop offset="1" stopColor="#f0761b" />
          </linearGradient>
          <g fill="none" stroke="#1c0a03" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
            <path fill="url(#ember)" d="M15 7a4.5 4.5 0 0 1 9 0v16a4 4 0 0 1 8 1v1a4 4 0 0 1 7.5 1.5v1.2a3.6 3.6 0 0 1 6.5 2V38c0 10-6 17-15 17h-3c-6 0-9.5-3-13-8.5L5.5 34c-2.2-3.6 1.8-7.6 5.2-5.2L15 32z" />
            <path d="M24 23v7.5M32 25v6.5M39.5 27.5v5" />
            <rect fill="#fff1cf" x="19" y="52" width="23" height="8" rx="4" />
          </g>
        </svg>
      </span>
    </>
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
                  ? <img className="book-cover" src={cover} alt="" width="132" height="202" loading="lazy" decoding="async" />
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

function ExperienceSection() {
  return (
    <section>
      <h2>Experience</h2>
      <ExperienceList limit={4} />
      <p className="after-list"><a href="/experience">View all {linkedinExperience.length} experiences →</a></p>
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

function EducationSection() {
  return (
    <section>
      <h2>Education</h2>
      <EducationList limit={3} />
      <p className="after-list"><a href="/education">View all {linkedinEducation.length} education entries →</a></p>
    </section>
  )
}

// The drawn width of the photo: its frame is 5:4 and the picture inside is square.
const HERO_SIZES = '(max-width: 680px) 222px, (max-width: 780px) 204px, 279px'

function HomePage() {
  const featuredUrl = contentIndex.projects[profile.featured?.name] ?? profile.featured?.url
  return (
    <>
      <section className="intro">
        <h1 className="visually-hidden">Apoorv Darshan</h1>
        <div className="intro-copy">
          <div className="intro-role">Agentic Engineer · Open Source</div>
          <p className="intro-deck">{profile.intro.statement}</p>
          {X_PROFILE && (
            <p className="intro-follow">
              <ExternalLink className="action-button action-button-primary action-internal" href={X_PROFILE.url}>
                Follow me on
                <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d={X_PROFILE.icon.d} /></svg>
                <span className="visually-hidden">X</span>
              </ExternalLink>
            </p>
          )}
          {INTRO_TOTALS.length > 0 && (
            <p className="intro-total">
              {INTRO_TOTALS.map(({ value, label }) => (
                <span key={label}><strong>{value}</strong> {label}</span>
              ))}
            </p>
          )}
          <nav aria-label="More about me" className="intro-links">
            <a href="/experience">Experience</a>
            <a href="/education">Education</a>
            <a href="#books">Reading</a>
            <a href="#connect">Connect</a>
          </nav>
        </div>
        <figure className="observation">
          <picture>
            <source type="image/avif" srcSet="/m87-eht-560.avif 560w, /m87-eht-720.avif 720w" sizes={HERO_SIZES} />
            <img src="/m87-eht.webp" width="1000" height="1009" fetchPriority="high"
              alt="M87* in polarized light. Fine lines trace polarization around the black hole’s shadow." />
          </picture>
          <figcaption>
            <a href="https://www.eso.org/public/images/eso2105a/" target="_blank" rel="noreferrer">
              <strong>M87* in polarized light</strong>
              <span>EHT Collaboration · <time dateTime="2021-03-24" title="Released 24 March 2021">2021</time></span>
            </a>
            <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noreferrer" target="_blank">CC BY 4.0</a>
          </figcaption>
        </figure>
        <FollowHand />
      </section>

      <ExperienceSection />

      <EducationSection />

      {profile.featured && (
        <section className="featured">
          <a className="featured-image" href={featuredUrl}>
            <picture>
              {/\.jpe?g$/i.test(profile.featured.image) && profile.featured.imageSet && <source srcSet={profile.featured.imageSet.replaceAll('.webp', '.avif')} sizes="(max-width: 620px) calc(100vw - 40px), 740px" type="image/avif" />}
              {/\.jpe?g$/i.test(profile.featured.image) && <source srcSet={profile.featured.imageSet || profile.featured.image.replace(/\.jpe?g$/i, '.webp')} sizes="(max-width: 620px) calc(100vw - 40px), 740px" type="image/webp" />}
              <img src={profile.featured.image} alt={profile.featured.imageAlt} width="1500" height="500" loading="lazy" decoding="async" />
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
            <p className="after-list"><a href={`/projects#${sectionSlug(projectSection.name)}`}>View all {projectSection.items.length} →</a></p>
          )}
        </section>
      ))}

      <section>
        <h2>Open source</h2>
        <EntryList items={contributions} limit={8} pages={contentIndex.openSource} pageKey="url" />
        <p className="after-list"><a href="/open-source">View all {profile.openSource.length} contributions →</a></p>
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

// client.js filters the rows as the visitor types.
function ArchivePage({ projects = false }) {
  const groups = projects ? projectGroups : contributionGroups
  const count = groups.reduce((total, group) => total + group.items.length, 0)
  return (
    <>
      <section className="page-heading archive-heading" data-archive={projects ? 'projects' : 'contributions'}>
        <h1>{projects ? 'Projects' : 'Open source'}</h1>
        <div role="search" className="archive-search">
          <input type="search" aria-label={projects ? 'Search projects' : 'Search contributions'}
            placeholder={projects ? 'Search projects, platforms or tools' : 'Search repositories or changes'} />
          <button type="button" hidden>Clear</button>
        </div>
        <p role="status">{archiveStatus(projects, count)}</p>
        {projects && (
          <nav className="category-links" aria-label="Project categories">
            {groups.map(({ name }) => <a key={name} href={`#${sectionSlug(name)}`}>{name}</a>)}
          </nav>
        )}
      </section>
      {groups.map(({ name, items }) => (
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

function App({ path }) {
  let page
  if (path === NOT_FOUND) page = <NotFoundPage />
  else if (path === '/experience') page = <ExperiencePage />
  else if (path === '/education') page = <EducationPage />
  else if (path === '/projects') page = <ArchivePage projects />
  else if (path === '/open-source') page = <ArchivePage />
  else page = <HomePage />

  return (
    <div className="page-wrapper">
      <a className="skip-link" href="#content">Skip to content</a>

      <header className="header">
        <div className="container header-container">
          <a className="header-name" href="/">Apoorv Darshan</a>
          <nav className="header-links" aria-label="Main">
            {path !== '/' && <a className="home-link nav-home" href="/">Home</a>}
            <a href="/projects" aria-current={path === '/projects' ? 'page' : undefined}>Projects</a>
            <a href="/open-source" aria-current={path === '/open-source' ? 'page' : undefined}>Open source</a>
            <a href="/about">About</a>
            <a className="resume-nav" href={RESUME_URL} target="_blank" rel="noreferrer">Resume</a>
          </nav>
          <a className="home-link home-link-primary" href="/hire">Hire me</a>
        </div>
      </header>

      <main className="page-main" id="content" tabIndex={-1}>
        <article className="container page-enter">
          {page}
        </article>
      </main>

      <SiteFooter />
    </div>
  )
}

export default App
