// Builds the static content pages (projects, open-source write-ups, Omi areas,
// hire, services, about, contact and hubs) and the sitemap.
//
//   node scripts/content-pages.mjs --index   writes src/contentIndex.generated.json
//                                            (run before `vite build`)
//   node scripts/content-pages.mjs           writes the pages and sitemap into dist/
//                                            (run after `vite build`, before
//                                            generate-route-pages.mjs)
//
// The pages are plain HTML that reuse the built stylesheet and the small page script,
// so their content is in the document a crawler downloads.

import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { JOB_TITLE, SEO_BY_PATH, SITE_URL, SOCIAL_IMAGE, SOCIAL_IMAGE_ALT, SOCIAL_PROFILES } from '../src/seo.js'
import {
  ABOUT_PAGE, CATEGORIES, CONTACT, CONTACT_PAGE, CONTENT_UPDATED, HIRE_HUB, HIRE_PAGES, PRIVACY_PAGE,
  SERVICES, SERVICES_PAGE, SITE_PAGES_UPDATED,
} from '../content/site-pages.mjs'

const ROOT = new URL('../', import.meta.url)
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const PERSON_ID = `${SITE_URL}/#person`
const WEBSITE_ID = `${SITE_URL}/#website`

// ---------------------------------------------------------------- helpers

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}

export function slugify(value) {
  return String(value ?? '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

function safeUrl(value) {
  try {
    const url = new URL(String(value))
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : ''
  } catch {
    return ''
  }
}

function strings(value, limit = 12) {
  return (Array.isArray(value) ? value : []).filter((item) => typeof item === 'string' && item.trim()).slice(0, limit).map((item) => item.trim())
}

function isoDate(value) {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(String(value ?? ''))
  return match ? match[1] : ''
}

function longDate(value) {
  const date = isoDate(value)
  if (!date) return ''
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

function clip(text, max) {
  const value = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (value.length <= max) return value
  const cut = value.slice(0, max - 1)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 30)).replace(/[\s,;:.]+$/, '')}…`
}

// Search results cut titles off at about 60 characters, so the name is only added where it fits.
const ownTitle = (title) => (title.length <= 43 ? `${title} — Apoorv Darshan` : title)

// iOS and macOS keep their lower-case first letter at the start of a label.
const sentenceCase = (text) => (/^(iOS|macOS)\b/.test(text) ? text : `${text.charAt(0).toUpperCase()}${text.slice(1)}`)
// "an SEO developer", "an MCP server developer": a spelled-out acronym takes
// its article from the sound of its first letter.
export function article(title) {
  const first = String(title ?? '').trim().split(/\s+/)[0]
  if (/^[A-Z]{2,}$/.test(first)) return /^[AEFHILMNORSX]/.test(first) ? 'an' : 'a'
  return /^[aeiou]/i.test(first) ? 'an' : 'a'
}
export const priceLabel = (service) => `${service.from ? 'from ' : ''}$${Number(service.price).toLocaleString('en-US')}`
const paragraphs = (items) => strings(items).map((text) => `<p>${escapeHtml(text)}</p>`).join('\n')
const list = (items, className = 'bullet-list plain-list') => (items.length ? `<ul class="${className}">\n${items.map((item) => `<li>${item}</li>`).join('\n')}\n</ul>` : '')
const link = (href, text) => `<a href="${escapeHtml(href)}">${escapeHtml(text)}</a>`
const external = (href, text) => `<a href="${escapeHtml(href)}" target="_blank" rel="noreferrer">${escapeHtml(text)}</a>`
const section = (heading, body) => (body ? `<section>\n<h2>${escapeHtml(heading)}</h2>\n${body}\n</section>` : '')

async function readJsonDir(relative) {
  const directory = new URL(relative, ROOT)
  let names = []
  try {
    names = (await readdir(directory)).filter((name) => name.endsWith('.json')).sort()
  } catch {
    return []
  }
  const records = []
  for (const name of names) {
    try {
      records.push({ file: name, data: JSON.parse(await readFile(new URL(name, directory), 'utf8')) })
    } catch (error) {
      console.warn(`content: skipped ${relative}${name}: ${error.message}`)
    }
  }
  return records
}

// ---------------------------------------------------------------- content

const DISPLAY_OVERRIDES = { 'fud-ai': 'Fud AI', Xscore: 'XScore', 'pcm-notes': 'PCM Notes' }

function ownStars(item) {
  const count = String(item.starCount ?? '')
  if (!count) return ''
  if (/^\d+$/.test(count) && Number(count) < 5) return ''
  return count
}

/** Every README project, flattened, with the hub it belongs to. */
function profileProjects(profile) {
  const groups = [
    ['Mobile Apps', profile.apps], ['Featured', profile.featured ? [profile.featured] : []], ['Games', profile.games], ['Chrome Extensions', profile.extensions],
    ...(profile.projectSections ?? []).map((group) => [group.name, group.items]),
  ]
  const projects = []
  for (const [sectionName, items] of groups) {
    const category = CATEGORIES.find((entry) => entry.section === sectionName)
    for (const item of items ?? []) projects.push({ ...item, section: sectionName, category })
  }
  return projects
}

function repoOf(url) {
  const match = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)/i.exec(String(url ?? ''))
  return match ? match[1].toLowerCase() : ''
}

function validProject(data) {
  return data && SLUG.test(data.slug ?? '') && typeof data.name === 'string' && typeof data.title === 'string'
    && typeof data.tagline === 'string' && strings(data.summary).length > 0
}

function validContribution(data) {
  if (!data || !SLUG.test(data.slug ?? '') || typeof data.name !== 'string' || typeof data.title !== 'string') return false
  if (!/^[\w.-]+\/[\w.-]+$/.test(data.repo ?? '')) return false
  if (!Array.isArray(data.prs) || !data.prs.some((pr) => safeUrl(pr?.url))) return false
  return data.kind === 'listing' || (strings(data.problem).length > 0 && strings(data.change).length > 0)
}

function validOmiArea(data) {
  return data && SLUG.test(data.slug ?? '') && typeof data.title === 'string' && strings(data.overview).length > 0 && Array.isArray(data.prs) && data.prs.length > 0
}

function prList(prs) {
  return (Array.isArray(prs) ? prs : [])
    .map((pr) => ({ number: Number(pr?.number) || 0, title: String(pr?.title ?? '').trim(), url: safeUrl(pr?.url), mergedAt: isoDate(pr?.merged_at), what: String(pr?.what ?? '').trim() }))
    .filter((pr) => pr.url && pr.title)
}

export async function loadContent({ includeOpenSource = true } = {}) {
  const profile = JSON.parse(await readFile(new URL('src/profileData.generated.json', ROOT), 'utf8'))
  const projects = profileProjects(profile)
  const byName = new Map(projects.map((project) => [project.name, project]))

  const projectPages = []
  for (const { file, data } of await readJsonDir('content/projects/')) {
    const item = byName.get(data?.name)
    if (!validProject(data) || !item) {
      console.warn(`content: project ${file} skipped (${item ? 'invalid fields' : 'not in the profile README'})`)
      continue
    }
    projectPages.push({ ...data, item, path: `/projects/${data.slug}` })
  }
  // Keep README order: sections first, then position within the section.
  projectPages.sort((a, b) => projects.indexOf(a.item) - projects.indexOf(b.item))

  // Two README entries can share a short name (two different awesome-mac
  // lists), so contributions are matched on the repository in the entry's URL.
  const openSource = (profile.openSource ?? []).map((item, index) => ({ ...item, index, repo: repoOf(item.url) }))
  const openSourceByRepo = new Map(openSource.filter((item) => item.repo).map((item) => [item.repo, item]))
  const contributions = []
  const listings = []
  if (includeOpenSource) {
    for (const { file, data } of await readJsonDir('content/open-source/')) {
      const item = openSourceByRepo.get(String(data?.repo ?? '').toLowerCase())
      if (!validContribution(data) || !item) {
        console.warn(`content: contribution ${file} skipped (${item ? 'invalid fields' : 'not in the profile README'})`)
        continue
      }
      const record = { ...data, item, prs: prList(data.prs) }
      if (data.kind === 'listing') listings.push(record)
      else contributions.push({ ...record, path: `/open-source/${data.slug}` })
    }
    contributions.sort((a, b) => a.item.index - b.item.index)
    listings.sort((a, b) => a.item.index - b.item.index)
  }

  const omiAreas = []
  let omiIndex = null
  if (includeOpenSource && openSourceByRepo.has('basedhardware/omi')) {
    for (const { file, data } of await readJsonDir('content/omi/')) {
      if (file === '_index.json') { omiIndex = data; continue }
      if (!validOmiArea(data)) { console.warn(`content: omi area ${file} skipped`); continue }
      omiAreas.push({ ...data, prs: prList(data.prs), highlights: prList(data.highlights), path: `/open-source/omi/${data.slug}` })
    }
    omiAreas.sort((a, b) => b.prs.length - a.prs.length)
  }

  return { profile, projects, projectPages, contributions, listings, omiAreas, omiIndex, omiItem: openSourceByRepo.get('basedhardware/omi') }
}

// ---------------------------------------------------------------- pages

function crumbs(trail) {
  return `<nav class="crumbs" aria-label="Breadcrumb">${trail.map(([href, text], index) => (index === trail.length - 1 || !href ? `<span aria-current="page">${escapeHtml(text)}</span>` : link(href, text))).join('<span aria-hidden="true"> / </span>')}</nav>`
}

// Match IconImage in App.jsx: only "swap" needs the alternate logo on dark.
function heading(title, lede, icon, kind, alt) {
  const src = kind === 'swap' && alt ? alt : icon
  const image = !icon ? ''
    : kind === 'mask' ? `<span class="heading-icon icon-mask" style="--icon: url(${escapeHtml(icon)})" aria-hidden="true"></span>\n`
      : `<img class="heading-icon" src="${escapeHtml(src)}" alt="" width="56" height="56" decoding="async">\n`
  return `<section class="page-heading content-heading">\n${image}<h1>${escapeHtml(title)}</h1>\n${lede ? `<p>${escapeHtml(lede)}</p>` : ''}\n</section>`
}

// Avatar of a contribution's repository owner, when scripts/fetch-icons.mjs saved one,
// and how to draw it (see heading).
const ICON_SPECS = JSON.parse(readFileSync(new URL('content/icons.json', ROOT), 'utf8'))

function ownerIcon(repo) {
  const owner = String(repo ?? '').split('/')[0].toLowerCase()
  const file = new URL(`public/icons/oss/${owner}.webp`, ROOT)
  if (!owner || !existsSync(file)) return {}
  const spec = ICON_SPECS.oss?.[owner]
  const url = (path) => `/icons/oss/${path}?v=${createHash('sha256').update(readFileSync(new URL(`public/icons/oss/${path}`, ROOT))).digest('hex').slice(0, 8)}`
  const altFile = new URL(`public/icons/oss/${owner}.alt.webp`, ROOT)
  const hasAlt = Boolean(spec?.alt) && existsSync(altFile)
  return {
    src: url(`${owner}.webp`),
    kind: spec?.mono ? 'mask' : hasAlt ? (spec.tone === 'light' ? 'swap-light' : 'swap') : undefined,
    alt: hasAlt ? url(`${owner}.alt.webp`) : undefined,
  }
}

function hireHeading(title, lede) {
  return heading(title, lede).replace('</section>', `<p class="heading-actions">
<a class="action-button action-button-primary action-internal" href="mailto:${escapeHtml(CONTACT.email)}">Email me</a>
<a class="action-button" href="${escapeHtml(CONTACT.booking)}" target="_blank" rel="noreferrer">Book a call</a>
</p></section>`)
}

function contactBlock() {
  return section('Get in touch', `<ul class="bullet-list plain-list">
<li>Email ${link(`mailto:${CONTACT.email}`, CONTACT.email)}</li>
<li>${external(CONTACT.booking, 'Book a call')}</li>
<li>Hire me on ${external(CONTACT.upwork, 'Upwork')} or ${external(CONTACT.contra, 'Contra')}</li>
<li>${link('/services', 'Fixed-price packages')}</li>
<li>${link('/contact', 'More ways to reach me')}</li>
</ul>`)
}

function breadcrumbSchema(trail) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map(([href, name], index) => ({ '@type': 'ListItem', position: index + 1, name, ...(href ? { item: `${SITE_URL}${href === '/' ? '/' : href}` } : {}) })),
  }
}

// The counts under a project page's title, in the same format as the home page rows
// (★ stars · ↓ downloads · site visits).
const METRIC_SVG = {
  star: '<svg class="metric-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.6l2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.3l-5.8 3.1 1.2-6.5L2.6 9.4l6.5-.8z"/></svg>',
  download: '<svg class="metric-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M12 3.5v15M6 13l6 6 6-6"/></svg>',
}

// The counts as two-part badges (label | value), the same markup as the home page rows.
function headingCounts(item, stars) {
  const badge = (kind, icon, label, value, spoken) => `<span class="metric badge badge-${kind}"><span class="badge-label" aria-hidden="true">${icon}${label}</span><span class="badge-value" aria-hidden="true">${escapeHtml(value)}</span><span class="visually-hidden">${escapeHtml(value)} ${spoken}</span></span>`
  const parts = [
    stars && badge('stars', METRIC_SVG.star, 'stars', stars, 'GitHub stars'),
    item.downloads && badge('downloads', METRIC_SVG.download, item.metric === 'users' ? 'users' : 'downloads', item.downloads, item.metric || 'downloads'),
    item.siteVisits && badge('visits', '', 'site visits', item.siteVisits, 'site visits'),
    item.visitors && badge('visits', '', 'visitors', item.visitors, 'visitors'),
  ].filter(Boolean)
  return parts.length ? `<p class="heading-counts">${parts.join(' ')}</p>` : ''
}

function projectLine(page) {
  return `${link(page.path, page.title)} <span class="entry-summary">— ${escapeHtml(page.tagline)}</span>`
}

function packageLine(service) {
  return `${link(`/services#${service.id}`, service.short)} <span class="entry-summary">— ${escapeHtml(priceLabel(service))}, ${escapeHtml(service.delivery)}</span>`
}

function screenshots(page) {
  if (!page.screenshots?.length) return ''
  const images = page.screenshots.map(({ file, caption, width, height }) => {
    const src = `/screenshots/${page.slug}/${file}.webp`
    return `<a href="${escapeHtml(src)}" target="_blank" rel="noreferrer"${height > width * 1.3 ? ' class="portrait"' : ''}>
<img src="${escapeHtml(src)}" alt="" width="${width}" height="${height}" loading="lazy" decoding="async">
${escapeHtml(caption)}<span class="visually-hidden"> (open full image in a new tab)</span></a>`
  })
  return section(page.visualHeading || (page.preprint ? 'Figures' : 'Screenshots'), `<div class="screenshots">${images.join('\n')}</div>`)
}

function buildProjectPages(content, pages) {
  const { projectPages } = content
  const byName = new Map(projectPages.map((page) => [page.name, page]))
  const hireFor = new Map()
  for (const hire of HIRE_PAGES) for (const name of hire.proof) hireFor.set(name, [...(hireFor.get(name) ?? []), hire])

  for (const page of projectPages) {
    const { item } = page
    const trail = [['/', 'Home'], ['/projects', 'Projects'], ...(item.category ? [[`/categories/${item.category.slug}`, item.category.title]] : []), [page.path, page.title]]
    const stars = ownStars(item)
    const facts = [
      item.category && `Category: ${link(`/categories/${item.category.slug}`, item.category.title)}`,
      strings(page.platforms).length && `Platforms: ${escapeHtml(strings(page.platforms).join(', '))}`,
      strings(page.stack).length && `Built with: ${escapeHtml(strings(page.stack).join(', '))}`,
      stars && `GitHub stars: ${escapeHtml(stars)}`,
      item.downloads && `${item.metric === 'users' ? 'Users' : 'Downloads'}: ${escapeHtml(item.downloads)}`,
      item.siteVisits && `Site visits: ${escapeHtml(item.siteVisits)}`,
      item.visitors && `Website visitors: ${escapeHtml(item.visitors)}`,
      item.status && `Status: ${escapeHtml(item.status)}`,
      typeof page.license === 'string' && page.license && page.license !== 'NOASSERTION' && `License: ${escapeHtml(page.license)}`,
    ].filter(Boolean)

    const seen = new Set()
    const links = [...(Array.isArray(page.links) ? page.links : []), { label: 'Project link', url: item.url }]
      .map((entry) => ({ label: String(entry?.label ?? '').trim(), url: safeUrl(entry?.url) }))
      .filter((entry) => entry.label && entry.url && !seen.has(entry.url) && seen.add(entry.url))
    if (links.length > 1 && links.at(-1).label === 'Project link' && links.some((entry) => entry.url.replace(/\/$/, '') === links.at(-1).url.replace(/\/$/, '') && entry !== links.at(-1))) links.pop()

    const related = projectPages.filter((other) => other !== page && other.item.section === item.section).slice(0, 5)
    const hires = hireFor.get(page.name) ?? []

    const html = [
      crumbs(trail),
      heading(page.title, page.tagline, item.logo, item.logoKind, item.logoAlt).replace('</section>', `${headingCounts(item, stars)}\n<p class="heading-actions">${links.map((entry, index) => external(entry.url, entry.label).replace('<a ', `<a class="action-button${index === 0 ? ' action-button-primary' : ''}" `)).join('\n')}</p>\n</section>`),
      screenshots(page),
      `<section class="prose">\n${paragraphs(page.summary)}\n</section>`,
      section(page.preprint ? 'Evidence' : 'What it does', list(strings(page.features).map(escapeHtml))),
      section('Details', list(facts)),
      related.length ? section(`More ${item.category ? item.category.title.toLowerCase() : 'projects'}`, list(related.map(projectLine))) : '',
      hires.length ? section('Need something like this built?', `<p>Apoorv takes contract and long-term work.</p>\n${list(hires.map((hire) => link(`/hire/${hire.slug}`, `Hire Apoorv as ${article(hire.title)} ${hire.title}`)))}`) : '',
      `<section class="back-link"><p class="after-list">${link(trail.at(-2)[0], `← All ${trail.at(-2)[1].toLowerCase()}`)}</p></section>`,
    ].filter(Boolean).join('\n')

    const game = item.section === 'Games'
    const kind = page.preprint ? 'Research' : item.category?.title.replace(/\b(app|game|extension|experiment)s$/i, '$1') ?? 'Project'
    pages.push({
      path: page.path,
      title: page.metaTitle ?? `${page.title} — ${clip(`${kind} by Apoorv Darshan`, 60)}`,
      description: clip(page.tagline, 158),
      html,
      lastmod: isoDate(page.updated) || CONTENT_UPDATED,
      schema: [
        breadcrumbSchema(trail),
        page.preprint ? {
          '@type': 'ScholarlyArticle',
          headline: page.preprint.title,
          creativeWorkStatus: 'Preprint',
          datePublished: page.preprint.published,
          identifier: `https://doi.org/${page.preprint.doi}`,
          url: `${SITE_URL}${page.path}`,
          author: { '@id': PERSON_ID },
          description: page.tagline,
          image: page.screenshots?.map(({ file }) => `${SITE_URL}/screenshots/${page.slug}/${file}.webp`),
        } : {
          '@type': game ? 'VideoGame' : 'SoftwareApplication',
          name: page.title,
          description: page.tagline,
          ...(page.screenshots?.length ? { screenshot: page.screenshots.map(({ file }) => `${SITE_URL}/screenshots/${page.slug}/${file}.webp`) } : {}),
          url: `${SITE_URL}${page.path}`,
          ...(game ? {} : { applicationCategory: item.category?.title ?? 'Software' }),
          ...(strings(page.platforms).length ? { [game ? 'gamePlatform' : 'operatingSystem']: strings(page.platforms).join(', ') } : {}),
          author: { '@id': PERSON_ID },
          ...(links.length ? { sameAs: links.map((entry) => entry.url) } : {}),
        },
      ],
    })
  }

  for (const category of CATEGORIES) {
    const members = projectPages.filter((page) => page.item.category === category)
    if (!members.length) continue
    const others = content.projects.filter((project) => project.category === category && !byName.has(project.name))
    const path = `/categories/${category.slug}`
    const trail = [['/', 'Home'], ['/projects', 'Projects'], [path, category.title]]
    pages.push({
      path,
      title: `${category.title} — Apoorv Darshan`,
      description: clip(category.intro, 158),
      html: [
        crumbs(trail),
        heading(category.title, category.intro),
        `<section>\n${list(members.map(projectLine))}\n</section>`,
        others.length ? section('Also in this category', list(others.map((project) => `${external(project.url, DISPLAY_OVERRIDES[project.name] ?? project.name)} <span class="entry-summary">— ${escapeHtml(project.description)}</span>`))) : '',
        section('Other categories', list(CATEGORIES.filter((entry) => entry !== category && projectPages.some((page) => page.item.category === entry)).map((entry) => link(`/categories/${entry.slug}`, entry.title)), 'bullet-list plain-list inline-list')),
      ].filter(Boolean).join('\n'),
      lastmod: members.map(page => isoDate(page.updated) || CONTENT_UPDATED).sort().at(-1),
      schema: [breadcrumbSchema(trail), { '@type': 'CollectionPage', name: category.title, url: `${SITE_URL}${path}`, about: { '@id': PERSON_ID } }],
    })
  }
}

const KIND_LABEL = { fix: 'Bug fix', feature: 'Feature', tests: 'Tests', docs: 'Documentation', refactor: 'Refactor', credit: 'Release note credit' }

function prLine(pr) {
  return `${external(pr.url, `#${pr.number} ${pr.title}`)}${pr.mergedAt ? ` <span class="item-status">(merged ${escapeHtml(longDate(pr.mergedAt))})</span>` : ''}`
}

function contributionLine(page) {
  return `${link(page.path, page.title)} <span class="entry-summary">— ${escapeHtml(page.repo)}</span>`
}

function buildOpenSourcePages(content, pages) {
  const { contributions, listings, omiAreas, omiIndex } = content

  for (const page of contributions) {
    const trail = [['/', 'Home'], ['/open-source', 'Open source'], [page.path, page.title]]
    const merged = page.prs.map((pr) => pr.mergedAt).filter(Boolean).sort()
    const published = isoDate(page.published) || merged[0]
    const updated = isoDate(page.updated) || isoDate(page.published) || merged.at(-1)
    const sameLanguage = contributions.filter((other) => other !== page && page.language && other.language === page.language).slice(0, 5)
    const related = sameLanguage.length >= 3 ? sameLanguage : contributions.filter((other) => other !== page).slice(0, 5)
    const facts = [
      `Repository: ${external(`https://github.com/${page.repo}`, page.repo)}`,
      KIND_LABEL[page.kind] && `Type: ${KIND_LABEL[page.kind]}`,
      typeof page.language === 'string' && page.language && `Language: ${escapeHtml(page.language)}`,
      merged.length && `Merged: ${escapeHtml(longDate(merged.at(-1)))}`,
    ].filter(Boolean)

    pages.push({
      path: page.path,
      title: ownTitle(clip(page.title, 70)),
      description: clip(`${page.tagline ?? ''} ${strings(page.problem)[0] ?? ''}`, 158),
      html: [
        crumbs(trail),
        heading(page.title, page.tagline, ownerIcon(page.repo).src, ownerIcon(page.repo).kind, ownerIcon(page.repo).alt),
        section('The problem', paragraphs(page.problem)),
        section('What changed', paragraphs(page.change)),
        section(page.kind === 'credit' ? 'Release notes and original fix' : page.prs.length > 1 ? 'Pull requests' : 'Pull request', list(page.prs.map(prLine))),
        strings(page.files, 6).length ? section('Files touched', list(strings(page.files, 6).map((file) => `<code>${escapeHtml(file)}</code>`))) : '',
        section('Details', list(facts)),
        related.length ? section(sameLanguage.length >= 3 ? `More ${page.language} contributions` : 'More contributions', list(related.map(contributionLine))) : '',
      ].filter(Boolean).join('\n'),
      lastmod: updated || CONTENT_UPDATED,
      schema: [
        breadcrumbSchema(trail),
        {
          '@type': 'TechArticle',
          headline: clip(page.title, 110),
          description: page.tagline ?? '',
          url: `${SITE_URL}${page.path}`,
          author: { '@id': PERSON_ID },
          ...(published ? { datePublished: published, dateModified: updated } : {}),
          about: { '@type': 'SoftwareSourceCode', name: page.repo, codeRepository: `https://github.com/${page.repo}` },
          isBasedOn: page.prs.map((pr) => pr.url),
        },
      ],
    })
  }

  if (listings.length) {
    const path = '/open-source/directory-listings'
    const trail = [['/', 'Home'], ['/open-source', 'Open source'], [path, 'Directory listings']]
    pages.push({
      path,
      title: 'Directory listings — Apoorv Darshan',
      description: 'Curated lists and directories that accepted pull requests adding Apoorv Darshan’s apps, including Fud AI, Verceltics, Scowld, TetherShot and Coincide.',
      html: [
        crumbs(trail),
        heading('Directory listings', 'Curated lists that accepted pull requests adding Apoorv’s own projects. These are listings, not code fixes, so they share one page.'),
        ...listings.map((entry) => `<section id="${escapeHtml(entry.slug)}">\n<h2>${escapeHtml(entry.repo)}</h2>\n${entry.tagline ? `<p>${escapeHtml(entry.tagline)}</p>` : ''}\n${list(entry.prs.map(prLine))}\n</section>`),
      ].join('\n'),
      lastmod: listings.flatMap((entry) => entry.prs.map((pr) => pr.mergedAt)).filter(Boolean).sort().at(-1) || CONTENT_UPDATED,
      schema: [breadcrumbSchema(trail)],
    })
  }

  if (omiAreas.length) {
    const hubPath = '/open-source/omi'
    const total = omiAreas.reduce((sum, area) => sum + area.prs.length, 0)
    const hubTrail = [['/', 'Home'], ['/open-source', 'Open source'], [hubPath, 'Omi']]
    const allDates = omiAreas.flatMap((area) => area.prs.map((pr) => pr.mergedAt)).filter(Boolean).sort()
    const span = isoDate(omiIndex?.first_merged) && isoDate(omiIndex?.last_merged) ? ` between ${longDate(omiIndex.first_merged)} and ${longDate(omiIndex.last_merged)}` : ''
    pages.push({
      path: hubPath,
      title: `Omi contributions: ${total} merged pull requests — Apoorv Darshan`,
      description: clip(`Apoorv Darshan’s ${total} merged pull requests in Omi, the open-source AI wearable, grouped by area: ${omiAreas.slice(0, 5).map((area) => area.title.replace(/^Omi\s+/i, '').replace(/\s+contributions$/i, '')).join(', ')}.`, 158),
      html: [
        crumbs(hubTrail),
        heading('Omi contributions', `${total} merged pull requests in Omi, an open-source AI wearable with mobile, desktop and web apps, a backend, SDKs and a CLI.`),
        `<section class="prose">\n<p>Apoorv contributed to ${external('https://github.com/BasedHardware/omi', 'BasedHardware/omi')} as an open-source contributor${escapeHtml(span)}. The pages below group that work by the part of the codebase it touched and describe the larger changes in each.</p>\n</section>`,
        section('By area', list(omiAreas.map((area) => `${link(area.path, area.title)} <span class="item-status">(${area.prs.length} pull requests)</span>${area.tagline ? ` <span class="entry-summary entry-summary-block">${escapeHtml(area.tagline)}</span>` : ''}`))),
      ].join('\n'),
      lastmod: allDates.at(-1) || CONTENT_UPDATED,
      schema: [breadcrumbSchema(hubTrail), { '@type': 'CollectionPage', name: 'Omi contributions', url: `${SITE_URL}${hubPath}`, about: { '@type': 'SoftwareSourceCode', name: 'BasedHardware/omi', codeRepository: 'https://github.com/BasedHardware/omi' } }],
    })

    for (const area of omiAreas) {
      const trail = [...hubTrail, [area.path, area.title]]
      const dates = area.prs.map((pr) => pr.mergedAt).filter(Boolean).sort()
      pages.push({
        path: area.path,
        title: `${clip(area.title, 70)} — Apoorv Darshan`,
        description: clip(`${area.tagline ?? ''} ${strings(area.overview)[0] ?? ''}`, 158),
        html: [
          crumbs(trail),
          heading(area.title, area.tagline),
          `<section class="prose">\n${paragraphs(area.overview)}\n</section>`,
          area.highlights.length ? section('Notable changes', list(area.highlights.map((pr) => `${prLine(pr)}${pr.what ? `<span class="entry-summary entry-summary-block">${escapeHtml(pr.what)}</span>` : ''}`))) : '',
          section(`All ${area.prs.length} pull requests`, list(area.prs.map(prLine), 'bullet-list plain-list compact-list')),
          section('Other areas', list(omiAreas.filter((other) => other !== area).map((other) => link(other.path, other.title)))),
        ].filter(Boolean).join('\n'),
        lastmod: dates.at(-1) || CONTENT_UPDATED,
        schema: [
          breadcrumbSchema(trail),
          {
            '@type': 'TechArticle',
            headline: clip(area.title, 110),
            description: area.tagline ?? '',
            url: `${SITE_URL}${area.path}`,
            author: { '@id': PERSON_ID },
            ...(dates.length ? { datePublished: dates[0], dateModified: dates.at(-1) } : {}),
            about: { '@type': 'SoftwareSourceCode', name: 'BasedHardware/omi', codeRepository: 'https://github.com/BasedHardware/omi' },
          },
        ],
      })
    }
  }
}

function buildSitePages(content, pages) {
  const byName = new Map(content.projectPages.map((page) => [page.name, page]))
  const hireTrail = [['/', 'Home'], ['/hire', 'Hire']]

  const hireLinks = HIRE_PAGES.map((hire) => `${link(`/hire/${hire.slug}`, sentenceCase(hire.title))} <span class="entry-summary">— ${escapeHtml(hire.lede)}</span>`)
  pages.push({
    path: HIRE_HUB.path,
    title: HIRE_HUB.metaTitle,
    description: HIRE_HUB.description,
    html: [
      crumbs(hireTrail),
      hireHeading(HIRE_HUB.title, HIRE_HUB.lede),
      `<section class="prose">\n${paragraphs(HIRE_HUB.paragraphs)}\n</section>`,
      section('What I do', list(hireLinks)),
      section('Fixed-price packages', `<p>Work with a set scope, price and delivery time. ${link('/services', 'See what each package includes')}.</p>\n${list(SERVICES.map(packageLine))}`),
      contactBlock(),
    ].join('\n'),
    lastmod: SITE_PAGES_UPDATED,
    schema: [breadcrumbSchema(hireTrail), { '@type': 'ProfessionalService', name: 'Apoorv Darshan — software development', url: `${SITE_URL}/hire`, provider: { '@id': PERSON_ID }, areaServed: 'Worldwide', email: `mailto:${CONTACT.email}` }],
  })

  for (const hire of HIRE_PAGES) {
    const path = `/hire/${hire.slug}`
    const trail = [...hireTrail, [path, sentenceCase(hire.title)]]
    const proof = hire.proof.map((name) => byName.get(name)).filter(Boolean)
    const packages = strings(hire.packages).map((id) => SERVICES.find((service) => service.id === id)).filter(Boolean)
    pages.push({
      path,
      title: hire.metaTitle,
      description: hire.description,
      html: [
        crumbs(trail),
        hireHeading(`Hire ${article(hire.title)} ${hire.title}`, hire.lede),
        `<section class="prose">\n${paragraphs(hire.paragraphs)}\n</section>`,
        section('What I can do for you', list(strings(hire.services, 10).map(escapeHtml))),
        proof.length ? section('Work you can check', list(proof.map(projectLine))) : '',
        packages.length ? section('Fixed-price packages', list(packages.map(packageLine))) : '',
        contactBlock(),
        section('Other services', list(HIRE_PAGES.filter((other) => other !== hire).map((other) => link(`/hire/${other.slug}`, sentenceCase(other.title))), 'bullet-list plain-list inline-list')),
      ].filter(Boolean).join('\n'),
      lastmod: SITE_PAGES_UPDATED,
      schema: [breadcrumbSchema(trail), { '@type': 'Service', name: hire.title, serviceType: hire.title, description: hire.description, url: `${SITE_URL}${path}`, provider: { '@id': PERSON_ID }, areaServed: 'Worldwide' }],
    })
  }

  const servicesTrail = [['/', 'Home'], ['/hire', 'Hire'], [SERVICES_PAGE.path, 'Services']]
  const serviceSections = SERVICES.map((service) => {
    const more = strings(service.hire).map((slug) => HIRE_PAGES.find((hire) => hire.slug === slug)).filter(Boolean)
    const links = [
      ...service.book.map(([label, url]) => external(url, label)),
      ...more.map((hire) => link(`/hire/${hire.slug}`, `More about my work as ${article(hire.title)} ${hire.title}`)),
    ]
    return `<section id="${escapeHtml(service.id)}">
<h2>${escapeHtml(service.title)}</h2>
<p><strong>${escapeHtml(sentenceCase(priceLabel(service)))}</strong> <span class="item-status">· delivery in ${escapeHtml(service.delivery)}</span></p>
<p>${escapeHtml(service.summary)}</p>
${list(strings(service.includes).map(escapeHtml), 'bullet-list plain-list compact-list')}
<p class="after-list">${links.join(' · ')}</p>
</section>`
  })
  pages.push({
    path: SERVICES_PAGE.path,
    title: SERVICES_PAGE.metaTitle,
    description: SERVICES_PAGE.description,
    html: [
      crumbs(servicesTrail),
      heading(SERVICES_PAGE.title, SERVICES_PAGE.lede),
      `<section class="prose">\n${paragraphs(SERVICES_PAGE.paragraphs)}\n</section>`,
      section('Packages', list(SERVICES.map(packageLine))),
      ...serviceSections,
      contactBlock(),
    ].join('\n'),
    lastmod: SITE_PAGES_UPDATED,
    schema: [
      breadcrumbSchema(servicesTrail),
      {
        '@type': 'OfferCatalog',
        name: 'Fixed-price services by Apoorv Darshan',
        url: `${SITE_URL}${SERVICES_PAGE.path}`,
        itemListElement: SERVICES.map((service) => ({
          '@type': 'Offer',
          name: service.title,
          url: `${SITE_URL}${SERVICES_PAGE.path}#${service.id}`,
          priceCurrency: 'USD',
          ...(service.from ? { priceSpecification: { '@type': 'PriceSpecification', minPrice: service.price, priceCurrency: 'USD' } } : { price: service.price }),
          itemOffered: { '@type': 'Service', name: service.title, description: service.summary, provider: { '@id': PERSON_ID } },
        })),
      },
    ],
  })

  const aboutTrail = [['/', 'Home'], ['/about', 'About']]
  pages.push({
    path: ABOUT_PAGE.path,
    title: ABOUT_PAGE.metaTitle,
    description: ABOUT_PAGE.description,
    html: [
      crumbs(aboutTrail),
      heading(ABOUT_PAGE.title, ABOUT_PAGE.lede),
      `<section class="prose">\n${paragraphs(ABOUT_PAGE.paragraphs)}\n</section>`,
      section('Explore', list([
        link('/projects', 'Projects'), link('/open-source', 'Open-source contributions'), link('/experience', 'Experience'),
        link('/education', 'Education'), link('/recognition', 'Recognition'), link('/uses', 'What Apoorv uses'),
        link('/reading', 'Reading'), link('/hire', 'Hire Apoorv'), link('/services', 'Services and prices'), link('/contact', 'Contact'),
      ], 'bullet-list plain-list inline-list')),
    ].join('\n'),
    lastmod: SITE_PAGES_UPDATED,
    schema: [breadcrumbSchema(aboutTrail), { '@type': 'AboutPage', url: `${SITE_URL}/about`, name: ABOUT_PAGE.title, mainEntity: { '@id': PERSON_ID } }],
  })

  const recognition = strings(content.profile.recognition, 40)
  if (recognition.length) {
    const trail = [['/', 'Home'], ['/about', 'About'], ['/recognition', 'Recognition']]
    pages.push({
      path: '/recognition',
      title: 'Recognition — Apoorv Darshan',
      description: 'Awards, academic honours and other recognition received by Apoorv Darshan, from mathematics olympiads and JEE to university honours lists.',
      html: [
        crumbs(trail),
        heading('Recognition', 'Awards, academic honours and other recognition, as listed on Apoorv’s GitHub profile.'),
        `<section>\n${list(recognition.map(escapeHtml))}\n</section>`,
      ].join('\n'),
      lastmod: CONTENT_UPDATED,
      schema: [breadcrumbSchema(trail)],
    })
  }

  const uses = [['Hardware', content.profile.uses?.hardware], ['Software', content.profile.uses?.software]]
    .map(([name, items]) => [name, (items ?? []).filter((item) => item?.name && safeUrl(item.url))])
    .filter(([, items]) => items.length)
  if (uses.length) {
    const trail = [['/', 'Home'], ['/about', 'About'], ['/uses', 'Uses']]
    pages.push({
      path: '/uses',
      title: 'What Apoorv Darshan uses — hardware and software',
      description: clip(`The hardware and software Apoorv Darshan works with every day: ${uses.flatMap(([, items]) => items.map((item) => item.name)).slice(0, 8).join(', ')} and more.`, 158),
      html: [
        crumbs(trail),
        heading('Uses', 'The hardware and software Apoorv works with every day.'),
        ...uses.map(([name, items]) => section(name, list(items.map((item) => external(safeUrl(item.url), item.name))))),
      ].join('\n'),
      lastmod: CONTENT_UPDATED,
      schema: [breadcrumbSchema(trail)],
    })
  }

  const books = (content.profile.books ?? []).filter((book) => book?.name && safeUrl(book.url))
  if (books.length) {
    const trail = [['/', 'Home'], ['/about', 'About'], ['/reading', 'Reading']]
    pages.push({
      path: '/reading',
      title: 'Reading — Apoorv Darshan',
      description: clip(`Books Apoorv Darshan is reading or has read, newest first: ${books.slice(0, 4).map((book) => book.name).join(', ')}.`, 158),
      html: [
        crumbs(trail),
        heading('Reading', 'Books Apoorv is reading or has read, newest first.'),
        // A bookshelf, the same markup as the home page's Reading section.
        `<section>\n${list(books.map((book) => `${book.cover ? `<img class="book-cover" src="${escapeHtml(book.cover)}" alt="" width="132" height="202" loading="lazy" decoding="async" />` : '<span class="book-cover book-cover-blank" aria-hidden="true"></span>'}<span class="entry-body">${external(safeUrl(book.url), book.name.replace(/(\w)'/g, '$1\u2019'))}${book.status ? `<span class="item-status">${escapeHtml(book.status)}</span>` : ''}${book.description ? `<span class="book-author">${escapeHtml(book.description)}</span>` : ''}</span>`), 'bullet-list book-list')}\n</section>`,
      ].join('\n'),
      lastmod: CONTENT_UPDATED,
      schema: [breadcrumbSchema(trail)],
    })
  }

  const contactTrail = [['/', 'Home'], ['/contact', 'Contact']]
  pages.push({
    path: CONTACT_PAGE.path,
    title: CONTACT_PAGE.metaTitle,
    description: CONTACT_PAGE.description,
    html: [
      crumbs(contactTrail),
      heading(CONTACT_PAGE.title, CONTACT_PAGE.lede),
      `<section class="prose">\n${paragraphs(CONTACT_PAGE.paragraphs)}\n</section>`,
      section('Ways to reach me', list([
        `Email: ${link(`mailto:${CONTACT.email}`, CONTACT.email)}`,
        `Call: ${external(CONTACT.booking, 'book a time on X Calls')}`,
        `GitHub: ${external(CONTACT.github, 'github.com/apoorvdarshan')}`,
        `LinkedIn: ${external(CONTACT.linkedin, 'linkedin.com/in/apoorvdarshan')}`,
        `Upwork: ${external(CONTACT.upwork, 'upwork.com/freelancers/apoorvdarshan')}`,
        `Contra: ${external(CONTACT.contra, 'contra.com/apoorvxi')}`,
      ])),
      section('Looking to hire?', `<p>${link('/hire', 'See what I build and the work behind it')}, or ${link('/services', 'pick a fixed-price package')}.</p>`),
    ].join('\n'),
    lastmod: SITE_PAGES_UPDATED,
    schema: [breadcrumbSchema(contactTrail), { '@type': 'ContactPage', url: `${SITE_URL}/contact`, name: CONTACT_PAGE.title, mainEntity: { '@id': PERSON_ID } }],
  })

  // Escape first, then turn the policy's bare https links into anchors.
  const linkified = (text) => escapeHtml(text).replace(/https:\/\/[^\s)]*[^\s).,]/g, (url) => `<a href="${url}" target="_blank" rel="noreferrer">${url}</a>`)
  const privacyTrail = [['/', 'Home'], ['/privacy', 'Privacy']]
  pages.push({
    path: PRIVACY_PAGE.path,
    title: PRIVACY_PAGE.metaTitle,
    description: PRIVACY_PAGE.description,
    html: [
      crumbs(privacyTrail),
      heading(PRIVACY_PAGE.title, PRIVACY_PAGE.lede),
      ...PRIVACY_PAGE.sections.map(([name, items]) => section(name, `<div class="prose">\n${items.map((text) => `<p>${linkified(text)}</p>`).join('\n')}\n</div>`)),
      section('Contact', `<p>Questions about this policy: ${link(`mailto:${CONTACT.email}`, CONTACT.email)}.</p>\n<p>Last updated ${escapeHtml(PRIVACY_PAGE.updated)}.</p>`),
    ].join('\n'),
    lastmod: PRIVACY_PAGE.updated,
    schema: [breadcrumbSchema(privacyTrail), { '@type': 'WebPage', url: `${SITE_URL}/privacy`, name: PRIVACY_PAGE.metaTitle }],
  })
}

export async function buildPages(options) {
  const content = await loadContent(options)
  const pages = []
  buildSitePages(content, pages)
  buildProjectPages(content, pages)
  buildOpenSourcePages(content, pages)

  const seen = new Set(Object.keys(SEO_BY_PATH))
  const unique = pages.filter((page) => {
    if (seen.has(page.path)) { console.warn(`content: duplicate path ${page.path} dropped`); return false }
    seen.add(page.path)
    return true
  })
  return { content, pages: unique }
}

/**
 * README entry → page path, for the React pages that list projects and
 * contributions. Projects are keyed by name, contributions by their README URL.
 */
export function contentIndex({ content }) {
  const openSource = {}
  for (const page of content.contributions) openSource[page.item.url] = page.path
  for (const entry of content.listings) openSource[entry.item.url] = `/open-source/directory-listings#${entry.slug}`
  if (content.omiAreas.length && content.omiItem) openSource[content.omiItem.url] = '/open-source/omi'
  return {
    listingCopy: Object.fromEntries([...content.projectPages, ...content.contributions]
      .filter(page => page.listing).map(page => [page.item.url, page.listing])),
    projects: Object.fromEntries(content.projectPages.map((page) => [page.name, page.path])),
    projectKeywords: Object.fromEntries(content.projectPages.map(page => [page.name, [page.tagline, ...strings(page.platforms), ...strings(page.stack)].join(' ')])),
    openSource,
  }
}

// ---------------------------------------------------------------- output

function personSchema() {
  return {
    '@type': 'Person',
    '@id': PERSON_ID,
    name: 'Apoorv Darshan',
    givenName: 'Apoorv',
    familyName: 'Darshan',
    url: `${SITE_URL}/`,
    image: `${SITE_URL}/android-chrome-512x512.png?v=m87`,
    jobTitle: JOB_TITLE,
    address: { '@type': 'PostalAddress', addressLocality: 'Delhi', addressCountry: 'IN' },
    sameAs: SOCIAL_PROFILES,
  }
}

export function renderPage(template, page) {
  const canonical = `${SITE_URL}${page.path}`
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      personSchema(),
      { '@type': 'WebSite', '@id': WEBSITE_ID, url: `${SITE_URL}/`, name: 'Apoorv Darshan', inLanguage: 'en', publisher: { '@id': PERSON_ID } },
      { '@type': 'WebPage', '@id': `${canonical}#webpage`, url: canonical, name: page.title, description: page.description, inLanguage: 'en', isPartOf: { '@id': WEBSITE_ID }, about: { '@id': PERSON_ID }, ...(page.lastmod ? { dateModified: page.lastmod } : {}) },
      ...page.schema,
    ],
  }
  const social = [
    '<meta property="og:type" content="article" />',
    '<meta property="og:site_name" content="Apoorv Darshan" />',
    `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(page.description)}" />`,
    `<meta property="og:url" content="${canonical}" />`,
    `<meta property="og:image" content="${SOCIAL_IMAGE}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(SOCIAL_IMAGE_ALT)}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    '<meta name="twitter:site" content="@apoorvdarshan" />',
    `<meta name="twitter:title" content="${escapeHtml(page.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(page.description)}" />`,
    `<meta name="twitter:image" content="${SOCIAL_IMAGE}" />`,
    `<meta name="twitter:image:alt" content="${escapeHtml(SOCIAL_IMAGE_ALT)}" />`,
  ].join('\n    ')

  const body = `<div id="root"><div class="page-wrapper">
<a class="skip-link" href="#content">Skip to content</a>
<header class="header"><div class="container header-container">
<a class="header-name" href="/">Apoorv Darshan</a>
<nav class="header-links" aria-label="Main">
<a class="home-link nav-home" href="/">Home</a>
<a href="/projects"${page.path.startsWith('/projects/') || page.path.startsWith('/categories/') ? ' aria-current="location"' : ''}>Projects</a>
<a href="/open-source"${page.path.startsWith('/open-source/') ? ' aria-current="location"' : ''}>Open source</a>
<a href="/about"${page.path === '/about' ? ' aria-current="page"' : ''}>About</a>
<a class="resume-nav" href="/resume" target="_blank" rel="noreferrer">Resume</a>
</nav>
<a class="home-link home-link-primary" href="/hire">Hire me</a>
</div></header>
<main class="page-main" id="content" tabindex="-1"><article class="container content-page">
${page.html}
</article></main>
<footer class="site-footer"><div class="container">
<a class="footer-name" href="/">Apoorv Darshan</a><a href="/projects">Projects</a><a href="/open-source">Open source</a><a href="/hire">Hire</a><a href="/services">Services</a><a href="/about">About</a><a href="/contact">Contact</a>
<a class="back-top" href="#content">Back to top ↑</a>
</div></footer>
</div></div>`

  const html = template
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(page.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/>/, () => `<meta name="description" content="${escapeHtml(page.description)}" />`)
    .replace('<!-- SEO:canonical -->', () => `<link rel="canonical" href="${canonical}" />`)
    .replace('<!-- SEO:social -->', () => social)
    .replace('<!-- SEO:structured-data -->', () => `<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<', '\\u003c')}</script>`)
    .replace(/\s*<script type="module"[^>]*><\/script>/g, '')
    .replace(/\s*<link rel="modulepreload"[^>]*>/g, '')
    .replace(/<div id="root"><\/div>/, () => body)

  if (!html.includes('<article class="container content-page">')) throw new Error(`Could not place page body for ${page.path}; dist/index.html has changed shape.`)
  return html
}

export function sitemapXml(pages) {
  const existing = [
    ['/', '1.0'], ['/projects', '0.9'], ['/open-source', '0.9'], ['/experience', '0.8'], ['/education', '0.7'],
  ].map(([path, priority]) => `  <url><loc>${SITE_URL}${path === '/' ? '/' : path}</loc><priority>${priority}</priority></url>`)
  const generated = pages.map((page) => `  <url><loc>${SITE_URL}${page.path}</loc>${page.lastmod ? `<lastmod>${page.lastmod}</lastmod>` : ''}</url>`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...existing, ...generated].join('\n')}\n</urlset>\n`
}

async function readPublishSettings() {
  try {
    return JSON.parse(await readFile(new URL('content/publish.json', ROOT), 'utf8'))
  } catch {
    return {}
  }
}

async function main() {
  const settings = await readPublishSettings()
  const built = await buildPages({ includeOpenSource: settings.openSource !== false })

  if (process.argv.includes('--index')) {
    await writeFile(new URL('src/contentIndex.generated.json', ROOT), `${JSON.stringify(contentIndex(built), null, 2)}\n`)
    console.log(`Indexed ${built.pages.length} content pages.`)
    return
  }

  const template = await readFile(new URL('dist/index.html', ROOT), 'utf8')
  for (const page of built.pages) {
    const html = renderPage(template, page)
    const directory = new URL(`dist${page.path}/`, ROOT)
    await mkdir(directory, { recursive: true })
    await Promise.all([
      writeFile(new URL('index.html', directory), html),
      writeFile(new URL(`dist${page.path}.html`, ROOT), html),
    ])
  }
  await writeFile(new URL('dist/sitemap.xml', ROOT), sitemapXml(built.pages))
  console.log(`Generated ${built.pages.length} content pages and the sitemap.`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()
