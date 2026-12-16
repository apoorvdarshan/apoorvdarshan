const KINDS = {
  downloads: { title: 'Downloads', left: '↓', leftWidth: 15 },
  users: { title: 'Users', left: 'users', leftWidth: 39 },
  // Visitor tiles are green; download and user tiles are maroon. App projects (those with a download tile) count
  // their website as site visits, so the number is never read as app users.
  visitors: { title: 'Visitors', left: 'visitors', leftWidth: 54, leftTextWidth: 44, color: '#0D7C37' },
  'site-visits': { title: 'Site visits', left: 'site visits', leftWidth: 68, leftTextWidth: 58, color: '#0D7C37' },
  // The README header totals name their metric (textLength keeps the words inside the box in any font) and wear the
  // colors of the matching tiles: maroon downloads, the star badge's GitHub yellow with a dark count, green site
  // visits, and GitHub blue for followers, which have no tile. A new look needs a new version in the badge URL, or
  // GitHub's image cache keeps showing the old one.
  'total-downloads': { title: 'Total downloads', left: 'total downloads', leftWidth: 97, leftTextWidth: 87 },
  'total-followers': { title: 'Total followers', left: 'total followers', leftWidth: 97, leftTextWidth: 87, color: '#1F6FEB' },
  'total-stars': { title: 'Total stars', left: 'total stars', leftWidth: 74, leftTextWidth: 64, color: '#e3b341', valueColor: '#333' },
  'total-site-visits': { title: 'Total site visits', left: 'total site visits', leftWidth: 100, leftTextWidth: 90, color: '#0D7C37' },
}
const PREFIXES = Object.keys(KINDS).map(kind => `/badges/${kind}/`)
// Each kind's path must also be in run_worker_first in wrangler.jsonc, or the static site answers it with HTML.
export const BADGE_KINDS = Object.keys(KINDS)
const BADGE_PATH = new RegExp(`^/badges/(${BADGE_KINDS.join('|')})/v[12]/(\\d{1,6}[KM]?\\+?)\\.svg$`)

export function downloadBadge(request, pathname) {
  if (!PREFIXES.some(prefix => pathname.startsWith(prefix))) return null
  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } })
  }

  let match
  try {
    match = decodeURIComponent(pathname).match(BADGE_PATH)
  } catch { /* Malformed paths return 404 instead of the SPA. */ }
  if (!match) return new Response('Badge not found', { status: 404 })

  // Only a bounded numeric milestone reaches the SVG. No upstream requests or credentials.
  const { title: kind, left, leftWidth, leftTextWidth, color = '#8B1A1A', valueColor } = KINDS[match[1]]
  const label = match[2]
  const textWidth = Math.ceil(label.length * 7.2)
  const rightWidth = textWidth + 10
  const width = leftWidth + rightWidth
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20" role="img" aria-label="${kind}: ${label}">
<title>${kind}: ${label}</title>
<path fill="#555" d="M0 0h${leftWidth}v20H0z"/><path fill="${color}" d="M${leftWidth} 0h${rightWidth}v20H${leftWidth}z"/>
<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">
<text x="${leftWidth / 2}" y="14"${leftTextWidth ? ` textLength="${leftTextWidth}" lengthAdjust="spacingAndGlyphs"` : ''}>${left}</text><text x="${leftWidth + rightWidth / 2}" y="14"${valueColor ? ` fill="${valueColor}"` : ''} textLength="${textWidth}" lengthAdjust="spacingAndGlyphs">${label}</text>
</g></svg>`
  return new Response(request.method === 'HEAD' ? null : svg, { headers: {
    'Content-Type': 'image/svg+xml; charset=utf-8',
    // The version and displayed count are in the URL; a new milestone gets a new URL.
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  } })
}
