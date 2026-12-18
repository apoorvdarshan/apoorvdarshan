import { htmlText, decodeEntities } from './html-text.mjs'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import * as simpleIcons from 'simple-icons'
import { snakeMeta } from './snake-meta.mjs'

const ICONS_BY_SLUG = new Map(Object.values(simpleIcons).filter((icon) => icon?.slug).map((icon) => [icon.slug, icon]))
// Colourful logos whose official one-colour mark reads better on the site.
const ICON_SLUG_OVERRIDES = { 'Google Chrome': 'googlechrome' }

// Official full-colour logos in public/brand, shown on hover over the one-colour mark.
const COLOR_LOGOS = {
  'Google Chrome': 'chrome.svg', Obsidian: 'obsidian.svg',
  Bitwarden: 'bitwarden.svg', 'OBS Studio': 'obs.svg', LinkedIn: 'linkedin.svg',
  Twitch: 'twitch.svg', Pinterest: 'pinterest.svg',
}
// Square app icons and pictures use rounded corners. Standalone marks keep their full bounds.
const APP_ICONS = {
  OpenCode: 'opencode.png', Browse: 'browse-extension.png', Darkline: 'darkline-small.png', CodexBar: 'codexbar.png',
  Hex: 'hex.svg', TrustMRR: 'trustmrr.png', Profile: 'profile.jpg',
  Upwork: 'upwork.png', Contra: 'contra.png', Credly: 'credly.png',
  'Schedule a Meeting': 'cal.png', 'daily.dev': 'daily-dev.png',
}
const BRAND_MARKS = {
  'ViewSonic VX2779-HD-PRO': 'viewsonic-birds.png', Muse: 'muse.svg',
  Raycast: 'raycast-mark.svg', Cloudflare: 'cloudflare-mark.png',
  'Product Hunt': 'producthunt.svg', YouTube: 'youtube.png', Instagram: 'instagram-icon.svg',
  'Support me on Ko-fi': 'ko-fi.png', GitLab: 'gitlab.svg', ORCID: 'orcid.svg',
  'Email 1': 'gmail.svg', 'Email 2': 'gmail.svg', 'Email 3': 'gmail.svg',
  'Hacker News': 'hacker-news.svg', Bluesky: 'bluesky.svg', Mastodon: 'mastodon.svg', Spotify: 'spotify.svg',
}
const THEMED_MARKS = {
  TryCua: 'cua', GitHub: 'github', 'itch.io': 'itch',
}

// Website-only icon for a README badge: a one-colour path (drawn in the text
// colour), a white-glyph SVG used as a mask, or a small image shown in greyscale.
function brandColor(hex) {
  if (!/^[0-9a-f]{6}$/i.test(hex || '')) return {}
  const [r, g, b] = [0, 2, 4].map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255)
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  // Near-black and near-white brand colours vanish on one of the two themes.
  return { color: `#${hex.toUpperCase()}`, ...(luminance < 0.2 && { tone: 'dark' }), ...(luminance > 0.85 && { tone: 'light' }) }
}

function badgeIcon(name, badgeUrl) {
  if (APP_ICONS[name]) return { kind: 'image', src: `/brand/${APP_ICONS[name]}` }
  if (BRAND_MARKS[name]) return { kind: 'logo', src: `/brand/${BRAND_MARKS[name]}` }
  const mark = THEMED_MARKS[name]
  if (mark) return { kind: 'swap', src: `/brand/${mark}-black.svg`, alt: `/brand/${mark}-white.svg` }
  const icon = monoBadgeIcon(name, badgeUrl)
  return icon && COLOR_LOGOS[name] ? { ...icon, colorSrc: `/brand/${COLOR_LOGOS[name]}` } : icon
}

function monoBadgeIcon(name, badgeUrl) {
  let logo = ''
  let badgeHex = ''
  try {
    const url = new URL(badgeUrl)
    logo = url.searchParams.get('logo') || ''
    badgeHex = decodeURIComponent(url.pathname).match(/-([0-9a-fA-F]{6})$/)?.[1] || ''
  } catch {
    return undefined
  }
  const slug = ICON_SLUG_OVERRIDES[name] || (logo.startsWith('data:') ? '' : logo.toLowerCase().replace(/[^a-z0-9]/g, ''))
  if (slug && ICONS_BY_SLUG.has(slug)) return { kind: 'path', d: ICONS_BY_SLUG.get(slug).path, ...brandColor(ICONS_BY_SLUG.get(slug).hex) }
  if (!logo.startsWith('data:')) return undefined
  if (logo.startsWith('data:image/svg+xml;base64,')) {
    const svg = Buffer.from(logo.split(',')[1], 'base64').toString('utf8')
    const fills = [...svg.matchAll(/fill="([^"]+)"/g)].map((match) => match[1].toLowerCase())
    if (fills.length && fills.every((fill) => fill === '#fff' || fill === '#ffffff' || fill === 'white')) return { kind: 'mask', src: logo, ...brandColor(badgeHex) }
  }
  return { kind: 'image', src: logo }
}

// Small images beside list entries, built by scripts/fetch-icons.mjs. An entry links
// one only when its file exists; the site shows the README emoji otherwise. The
// ?v= content hash gives a changed image a new URL, so browsers never keep a stale one.
const ICONS_URL = new URL('../public/icons/', import.meta.url)
const ICON_SPECS = JSON.parse(await readFile(new URL('../content/icons.json', import.meta.url), 'utf8'))

// How the site draws an icon: "mask" paints a one-colour mark in the text colour,
// "invert" shows a dark logo inverted in the dark theme and "invert-light" a light
// logo inverted in the light theme (see content/icons.json).
// mask: a one-colour mark drawn in the text colour. swap / swap-light: the logo's alt
// (a real light or dark version) replaces it in the dark / light theme.
export function iconKind(group, key) {
  const spec = ICON_SPECS[group]?.[key]
  if (spec?.mono) return 'mask'
  if (!spec?.alt) return undefined
  return spec.tone === 'light' ? 'swap-light' : 'swap'
}

export async function iconUrl(group, key) {
  try {
    const bytes = await readFile(new URL(`${group}/${key}.webp`, ICONS_URL))
    return `/icons/${group}/${key}.webp?v=${createHash('sha256').update(bytes).digest('hex').slice(0, 8)}`
  } catch {
    return ''
  }
}

export function iconSlug(value) {
  return String(value).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

async function attachIcons(data) {
  const projects = [
    ...data.apps, ...data.games, ...data.extensions, ...data.projects,
    ...(data.projectSections ?? []).flatMap((group) => group.items),
    ...(data.featured ? [data.featured] : []),
  ]
  for (const item of projects) {
    const repo = item.url?.match(/^https:\/\/github\.com\/apoorvdarshan\/([^/#?]+)/i)?.[1]
    const key = repo ? repo.toLowerCase() : iconSlug(item.name)
    const logo = await iconUrl('projects', key)
    if (logo) item.logo = logo
    if (logo && iconKind('projects', key)) item.logoKind = iconKind('projects', key)
    if (logo && iconKind('projects', key)?.startsWith('swap')) item.logoAlt = await iconUrl('projects', `${key}.alt`)
  }
  for (const item of data.openSource) {
    const owner = item.url?.match(/^https:\/\/github\.com\/([^/]+)\//i)?.[1]
    if (!owner) continue
    const key = owner.toLowerCase()
    // An owner whose avatar is only a colour (skip in content/icons.json) shows the README emoji.
    if (ICON_SPECS.oss?.[key]?.skip) continue
    // New contributors' avatars come straight from GitHub until fetch-icons.mjs saves them.
    const saved = await iconUrl('oss', key)
    item.logo = saved || `https://github.com/${owner}.png?size=96`
    if (saved && iconKind('oss', key)) item.logoKind = iconKind('oss', key)
    if (saved && iconKind('oss', key)?.startsWith('swap')) item.logoAlt = await iconUrl('oss', `${key}.alt`)
  }
  for (const book of data.books) {
    const key = iconSlug(book.name)
    const cover = await iconUrl('books', key)
    if (cover) book.cover = cover
  }
  // Company and school logos, keyed by the logo field in src/linkedin*.js.
  data.orgIcons = {}
  const orgFiles = await readdir(new URL('orgs/', ICONS_URL)).catch(() => [])
  for (const file of orgFiles.filter((name) => name.endsWith('.webp') && !name.endsWith('.alt.webp')).sort()) {
    const key = file.slice(0, -5)
    const kind = iconKind('orgs', key)
    data.orgIcons[key] = { src: await iconUrl('orgs', key), ...(kind && { kind }), ...(kind?.startsWith('swap') && { alt: await iconUrl('orgs', `${key}.alt`) }) }
  }
}

const README_URL = 'https://raw.githubusercontent.com/apoorvdarshan/apoorvdarshan/main/README.md'
const OUTPUT_URL = new URL('../src/profileData.generated.json', import.meta.url)

const decode = (value = '') => decodeEntities(value).replaceAll('•', '')

export const plainText = (value = '') => htmlText(value,
  alt => (alt === 'Stars' || alt.startsWith('Downloads:') || alt.startsWith('Users:') || alt.startsWith('Visitors:') || alt.startsWith('Site visits:')) ? '' : alt)
  .replaceAll('•', '')
  .replace(/\s+/g, ' ')
  .trim()

// A README download tile drawn by a Shields endpoint badge is live. The site reads the
// same count from Shields' JSON form, keeping the alt-text count as its fallback.
export function liveDownloadsUrl(src = '') {
  try {
    const badge = new URL(src)
    const endpoint = badge.searchParams.get('url')
    if (badge.origin !== 'https://img.shields.io' || badge.pathname !== '/endpoint' || !endpoint) return ''
    if (new URL(endpoint).protocol !== 'https:') return ''
    const json = new URL('https://img.shields.io/endpoint.json')
    json.searchParams.set('url', endpoint)
    return json.href
  } catch {
    return ''
  }
}

function section(readme, start, end) {
  const startIndex = readme.indexOf(start)
  const endIndex = end ? readme.indexOf(end, startIndex + start.length) : readme.length
  return startIndex === -1 ? '' : readme.slice(startIndex, endIndex === -1 ? readme.length : endIndex)
}

function htmlEntriesFrom(text) {
  return text.split('\n').flatMap((line) => {
    const match = line.match(/<strong><a href="([^"]+)">([^<]+)<\/a><\/strong>(.*?)(?:<\/li>|<\/div>)/)
    if (!match) return []

    const prefix = line.slice(0, line.indexOf('<strong>'))
    const marker = plainText(prefix).replace(/^•\s*/, '').trim()
    const starBadgeUrl = decode(line.match(/<img alt="Stars" src="([^"]+)"/)?.[1] ?? '')
    const rawTail = plainText(match[3])
    const status = rawTail.match(/^\(([^)]+)\)/)?.[1] ?? ''
    let description = rawTail
      .replace(/^\([^)]+\)\s*/, '')
      .replace(/^\s*-\s*/, '')
      .replace(/\(by\s*\)/g, '')
      .replace(/\s+/g, ' ')
      .trim()
    const downloadsFromBadge = line.match(/<img[^>]*alt="Downloads:\s*([^"]+)"[^>]*>/i)?.[1]?.trim() ?? ''
    const downloadsLive = liveDownloadsUrl(decode(line.match(/<img[^>]*alt="Downloads:[^"]*"[^>]*src="([^"]+)"/i)?.[1] ?? ''))
    const usersFromBadge = line.match(/<img[^>]*alt="Users:\s*([^"]+)"[^>]*>/i)?.[1]?.trim() ?? ''
    const visitors = line.match(/<img[^>]*alt="Visitors:\s*([^"]+)"[^>]*>/i)?.[1]?.trim() ?? ''
    // App projects (with a download tile) count their website as site visits instead of visitors.
    const siteVisits = line.match(/<img[^>]*alt="Site visits:\s*([^"]+)"[^>]*>/i)?.[1]?.trim() ?? ''
    const downloadsMatch = description.match(/\((\d+[KkMm]?\+?)\s+downloads\)\s*$/i)
    const downloads = downloadsFromBadge || usersFromBadge || (downloadsMatch?.[1] ?? '')
    if (downloadsMatch) {
      description = description.slice(0, downloadsMatch.index).replace(/\s+$/, '').trim()
    }

    return [{
      name: plainText(match[2]),
      url: decode(match[1]),
      description,
      status,
      marker,
      starBadgeUrl,
      ...(downloads ? { downloads, metric: usersFromBadge ? 'users' : 'downloads' } : {}),
      ...(downloads && downloadsLive ? { downloadsLiveUrl: downloadsLive } : {}),
      ...(visitors ? { visitors } : {}),
      ...(siteVisits ? { siteVisits } : {}),
    }]
  })
}

function htmlEntries(readme, start, end) {
  return htmlEntriesFrom(section(readme, start, end))
}

function projectSections(readme) {
  const block = section(readme, '## Chrome Extensions', '### Open Source Contributions')
  return [
    ...block.split(/\n(?=## )/).flatMap((part) => {
      const heading = part.match(/^## (.+)$/m)?.[1]
      if (!heading) return []
      const name = plainText(heading).replace(/^[^A-Za-z0-9]+/, '').trim()
      if (name === 'Chrome Extensions') return []
      return [{ name, items: htmlEntriesFrom(part) }]
    }),
  ]
}

function markdownBullets(value) {
  return value.split('\n').flatMap((line) => {
    const match = line.match(/^-\s+(.*)$/)
    return match ? [plainText(match[1]).replaceAll('**', '')] : []
  })
}

function badgeLinks(value) {
  return value.split('\n').flatMap((line) => {
    const match = line.match(/^\[!\[([^\]]+)\]\([^)]*\)\]\(([^)]+)\)/)
    if (!match) return []
    const sourceName = plainText(match[1]).replace(/^[-★\s]+$/, 'X')
    const name = sourceName === 'Twitter' ? 'X' : sourceName
    const icon = badgeIcon(name, decode(line.match(/^\[!\[[^\]]+\]\(([^)]*)\)/)?.[1] ?? ''))
    return [{ name, url: decode(match[2]), ...(icon && { icon }) }]
  })
}

function badgeTiles(value) {
  return value.split('\n').flatMap((line) => {
    const match = line.match(/^\[!\[([^\]]+)\]\(([^)]*)\)\]\(([^)]+)\)/)
    if (!match) return []
    const sourceName = plainText(match[1]).replace(/^[-★\s]+$/, 'X')
    const name = sourceName === 'Twitter' ? 'X' : sourceName
    const badgeUrl = decode(match[2])
    const icon = badgeIcon(name, badgeUrl)
    return [{
      name,
      badgeUrl,
      url: decode(match[3]),
      ...(icon && { icon }),
    }]
  })
}

async function attachStarCounts(data, previousStarCounts = new Map(), verifiedStars) {
  const queue = ['apps', 'games', 'extensions', 'projects', 'openSource']
    .flatMap((key) => data[key])
    .concat(data.featured ? [data.featured] : [])
    .filter((item) => item.starBadgeUrl)

  const workers = Array.from({ length: Math.min(8, queue.length) }, async () => {
    while (queue.length) {
      const item = queue.shift()
      try {
        if (verifiedStars) {
          const repo = new URL(item.starBadgeUrl).searchParams.get('repo')?.toLowerCase()
          const stars = verifiedStars[repo]
          if (!Number.isSafeInteger(stars) || stars < 0) throw new Error(`Missing verified stars for ${repo}`)
          item.starCount = stars >= 10000 ? `${Math.round(stars / 1000)}k` : stars >= 1000 ? `${Number((stars / 1000).toFixed(1))}k` : String(stars)
          continue
        }
        const response = await fetch(item.starBadgeUrl, { headers: { 'User-Agent': 'apoorv-profile-build' } })
        if (!response.ok) throw new Error(`badge returned ${response.status}`)
        const svg = await response.text()
        item.starCount = svg.match(/aria-label="★:\s*([^"]+)"/)?.[1]
          || previousStarCounts.get(item.starBadgeUrl)
          || ''
      } catch (error) {
        if (verifiedStars) throw error
        item.starCount = previousStarCounts.get(item.starBadgeUrl) ?? ''
        console.warn(`Star count unavailable for ${item.name}: ${error.message}`)
      }
    }
  })

  await Promise.all(workers)
}

/** The featured project shown above Mobile Apps, between <!-- featured:start --> and <!-- featured:end -->. */
// WebP copies of the featured banner at the widths in public/featured/ (made once
// with sharp: <name>-800.webp, <name>-1200.webp, <name>.webp at full width), so
// phones download a smaller file. Missing copies are left out.
function featuredImageSet(file) {
  const base = file.replace(/\.[a-z]+$/i, '')
  const copies = [[`${base}-800.webp`, 800], [`${base}-1200.webp`, 1200], [`${base}.webp`, 1500]]
  return copies.filter(([name]) => existsSync(new URL(`../public/featured/${name}`, import.meta.url))).map(([name, width]) => `/featured/${name} ${width}w`).join(', ')
}

function featuredEntry(readme) {
  const block = readme.split('<!-- featured:start -->')[1]?.split('<!-- featured:end -->')[0]
  if (!block) return null
  // The featured description sits below the badges; older profiles used a dash.
  const link = block.match(/<strong><a href="([^"]+)">([^<]+)<\/a><\/strong>\s*(?:<img[^>]*>\s*)*(?:<br>|-)\s*([^<]+)</)
  const image = block.match(/<img src="([^"]+)" alt="([^"]*)"/)
  if (!link) return null
  return {
    name: plainText(link[2]),
    url: link[1],
    description: plainText(link[3]).trim(),
    image: image ? `/featured/${image[1].split('/').pop()}` : '',
    imageSet: image ? featuredImageSet(image[1].split('/').pop()) : '',
    imageAlt: image ? plainText(image[2]) : '',
    starBadgeUrl: decode(block.match(/<img alt="Stars" src="([^"]+)"/)?.[1] ?? ''),
  }
}

export function parseReadme(readme) {
  const beforeApps = readme.split('## Mobile Apps', 1)[0]
  const technologyMatches = [...beforeApps.matchAll(/!\[([^\]]+)\]\(https:\/\/img\.shields\.io\/badge/g)]
  const technologies = technologyMatches.map((match) => match[1])
  const tagline = readme.split('\n').find((line) => line.startsWith('📍')) ?? ''
  const statement = beforeApps.match(/^<p align="center">👋 <strong>(.+?)<\/strong><\/p>$/m)?.[1]
    ?? beforeApps.match(/^> (.+)$/m)?.[1] ?? ''
  const totalDownloads = beforeApps.match(/<img alt="Total downloads: ([^"]+)"/)?.[1] ?? ''
  const totalFollowers = beforeApps.match(/<img alt="Total followers: ([^"]+)"/)?.[1] ?? ''
  const totalStars = beforeApps.match(/<img alt="Total stars: ([^"]+)"/)?.[1] ?? ''
  const totalSiteVisits = beforeApps.match(/<img alt="Total site visits: ([^"]+)"/)?.[1] ?? ''
  const activitySection = section(readme, '## GitHub Activity', '## What I Use')
  const activityImage = activitySection.match(/<img src="([^"]+)"/)?.[1] ?? ''
  const philosophySection = section(readme, '### Philosophy')
  const philosophy = philosophySection.split('\n').find((line) => line.startsWith('> '))?.slice(2) ?? ''
  const randomFactsPart = philosophySection.split('<summary>Random Facts</summary>')[1]?.split('</details>')[0] ?? ''

  return {
    source: {
      label: 'GitHub profile README',
      url: 'https://github.com/apoorvdarshan',
      rawUrl: README_URL,
    },
    intro: {
      title: "Hi, I'm Apoorv 👋",
      location: 'Delhi',
      tagline: plainText(tagline).replaceAll('**', ''),
      statement: plainText(statement),
      totalDownloads: decode(totalDownloads),
      totalFollowers: decode(totalFollowers),
      totalStars: decode(totalStars),
      totalSiteVisits: decode(totalSiteVisits),
    },
    technologies,
    apps: htmlEntries(readme, '## Mobile Apps', '## Games'),
    games: htmlEntries(readme, '## Games', '## Chrome Extensions'),
    featured: featuredEntry(readme),
    extensions: htmlEntries(readme, '## Chrome Extensions', '## AI & Agents'),
    // One parse, so projects and projectSections share item objects and both get star counts and icons.
    ...((sections) => ({ projects: sections.flatMap((section) => section.items), projectSections: sections }))(projectSections(readme)),
    openSource: htmlEntries(readme, '### Open Source Contributions', '## GitHub Activity'),
    activityImage,
    uses: (() => {
      const usesSection = section(readme, '## What I Use', '## Resume')
      return {
        hardware: badgeTiles(section(usesSection, '### Hardware', '### Software')),
        software: badgeTiles(section(usesSection, '### Software')),
      }
    })(),
    books: htmlEntries(readme, '## Reading', '## Resume')
      .map(({ name, url, description, status }) => ({ name, url, description, status })),
    connect: badgeLinks(section(readme, '## Connect', '### Recognition')),
    recognition: markdownBullets(section(readme, '### Recognition', '### Philosophy')),
    philosophy: plainText(philosophy),
    randomFacts: markdownBullets(randomFactsPart),
  }
}

async function main() {
  const readmePath = process.env.PROFILE_README_PATH || fileURLToPath(new URL('../../README.md', import.meta.url))
  const readme = await readFile(readmePath, 'utf8')

  const data = parseReadme(readme)
  let previousStarCounts = new Map()
  try {
    const previous = JSON.parse(await readFile(OUTPUT_URL, 'utf8'))
    previousStarCounts = new Map(
      ['apps', 'games', 'extensions', 'projects', 'openSource']
        .flatMap((key) => previous[key] ?? [])
        .filter((item) => item.starBadgeUrl && item.starCount)
        .map((item) => [item.starBadgeUrl, item.starCount]),
    )
  } catch {
    // The first sync has no committed snapshot to fall back to.
  }
  for (const item of data.connect) {
    if (item.name === 'Resume') item.url = 'https://apoorvdarshan.com/resume'
  }

  const starsPath = process.env.PROFILE_STARS_PATH || new URL('../../profile-automation/contributions.json', import.meta.url)
  const verifiedStars = JSON.parse(await readFile(starsPath, 'utf8')).stars
  if ((!data.apps.length || !data.openSource.length || !data.activityImage)) {
    throw new Error('Incomplete local README; refusing to overwrite profile snapshot')
  }
  await attachStarCounts(data, previousStarCounts, verifiedStars)
  await attachIcons(data)
  // The contribution snake's content hash (for its URLs) and size (for its reserved box).
  data.snake = await snakeMeta()
  await writeFile(fileURLToPath(OUTPUT_URL), `${JSON.stringify(data, null, 2)}\n`)
  console.log(`Synced GitHub README: ${data.apps.length} apps, ${data.games.length} games, ${data.featured ? 'featured ' + data.featured.name + ', ' : ''}${data.extensions.length} extensions, ${data.projects.length} projects, ${data.openSource.length} open-source contributions.`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()
