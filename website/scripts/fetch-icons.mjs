#!/usr/bin/env node
// Builds the small WebP images shown beside list entries on apoorvdarshan.com:
// project icons, organisation logos, book covers (sources in content/icons.json)
// and GitHub avatars for every open-source owner in src/profileData.generated.json.
// Existing files are kept unless --force is passed, so a run only fills gaps.
//
//   node scripts/fetch-icons.mjs            # fetch missing images
//   node scripts/fetch-icons.mjs --force    # refetch everything
//   node scripts/fetch-icons.mjs --force --only=oss,books
//
// README and website share the saved images. A symbol describes an entry with
// no artwork of its own. See public/icons/LUCIDE-LICENSE.txt.
import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = new URL('../', import.meta.url)
const REPO = new URL('../../', import.meta.url)
const OUT = new URL('public/icons/', ROOT)
const SIZES = { projects: [96, 96], oss: [96, 96], orgs: [128, 128], books: [326, 500] }
const force = process.argv.includes('--force')
const only = process.argv.find((arg) => arg.startsWith('--only='))?.slice(7).split(',')

const exists = (url) => access(url).then(() => true, () => false)

export function slugify(value) {
  return String(value).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

async function download(url) {
  const response = await fetch(url, { headers: { 'user-agent': 'icon-fetcher/1.0' }, redirect: 'follow' })
  if (!response.ok) throw new Error(`${response.status} for ${url}`)
  return Buffer.from(await response.arrayBuffer())
}

// Largest PNG image inside an .ico file (BMP-only icons are not supported).
function pngFromIco(buffer) {
  if (buffer.readUInt16LE(0) !== 0 || buffer.readUInt16LE(2) !== 1) return buffer
  const entries = Array.from({ length: buffer.readUInt16LE(4) }, (_, index) => {
    const offset = 6 + index * 16
    return { size: buffer[offset] || 256, length: buffer.readUInt32LE(offset + 8), start: buffer.readUInt32LE(offset + 12) }
  }).sort((a, b) => b.size - a.size)
  for (const entry of entries) {
    const data = buffer.subarray(entry.start, entry.start + entry.length)
    if (data.subarray(1, 4).toString() === 'PNG') return data
  }
  throw new Error('icon has no PNG image')
}

async function source(src) {
  if (src.startsWith('appstore:')) {
    const lookup = JSON.parse((await download(`https://itunes.apple.com/lookup?id=${src.slice(9)}`)).toString())
    const artwork = lookup.results?.[0]?.artworkUrl512
    if (!artwork) throw new Error(`no App Store artwork for ${src}`)
    return download(artwork)
  }
  if (src.startsWith('github:')) {
    const [owner, repo, ...path] = src.slice(7).split('/')
    return download(`https://raw.githubusercontent.com/${owner}/${repo}/HEAD/${path.map(encodeURIComponent).join('/')}`)
  }
  if (src.startsWith('avatar:')) return download(`https://github.com/${encodeURIComponent(src.slice(7))}.png?size=256`)
  if (src.startsWith('repo:')) return readFile(new URL(src.slice(5), REPO))
  const buffer = await download(src)
  return /\.ico(\?|$)/i.test(src) ? pngFromIco(buffer) : buffer
}

// Turns a fake transparency checkerboard (light grey and white squares) white.
async function cleanCheckerboard(buffer) {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let index = 0; index < data.length; index += 4) {
    const [r, g, b] = [data[index], data[index + 1], data[index + 2]]
    if (Math.max(r, g, b) - Math.min(r, g, b) < 12 && Math.min(r, g, b) > 185) data.fill(255, index, index + 3)
  }
  return sharp(data, { raw: info }).png().toBuffer()
}

async function edgeColour(buffer) {
  const { data } = await sharp(buffer).ensureAlpha().extract({ left: 0, top: 0, width: 1, height: 1 }).raw().toBuffer({ resolveWithObject: true })
  return { r: data[0], g: data[1], b: data[2], alpha: 1 }
}

const LIGHT_PAGE = 0.853 // relative luminance of the light theme's page, #f0eee6
const DARK_PAGE = 0.0131 // and of the dark theme's, #1f1e1d

function luminance(r, g, b) {
  const linear = (value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4)
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
}

const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
const lightnessOf = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255

// How the visible part of a logo reads on the two page colours: its share of the
// image, the share of its pixels that are grey (no hue), the share with enough
// contrast on each page, and its average lightness.
function markStats(data) {
  let [total, grey, onLight, onDark, lightness] = [0, 0, 0, 0, 0]
  for (let index = 0; index < data.length; index += 4) {
    if (data[index + 3] < 128) continue
    const [r, g, b] = [data[index], data[index + 1], data[index + 2]]
    const y = luminance(r, g, b)
    total += 1
    if (Math.max(r, g, b) - Math.min(r, g, b) < 38) grey += 1
    if (contrast(y, LIGHT_PAGE) >= 1.8) onLight += 1
    if (contrast(y, DARK_PAGE) >= 1.8) onDark += 1
    lightness += lightnessOf(r, g, b)
  }
  const share = (value) => (total ? value / total : 0)
  return { area: total / (data.length / 4), grey: share(grey), light: share(onLight), dark: share(onDark), lightness: share(lightness) }
}

// Makes the plain ground of a logo transparent, whatever its colour: white, black,
// a brand colour or a soft gradient, also when the ground is a rounded tile inside
// a transparent margin. The ground colour is read from the rim, the first opaque
// pixels met coming in from the edges. A flood fill then takes every pixel close to
// that colour and to the neighbour it came from, so a gradient is followed but the
// edge of the mark stops it. With holes (the default on dark and coloured grounds),
// enclosed patches of the ground colour go too, like the inside of an O; on light
// grounds they usually belong to a drawing (a face, a page) and stay. Pixels along
// the cut are un-blended from the ground nearby, so no fringe shows on either page.
//
// Only a full or rounded tile is cleared, never a circle or a shape on its own (a
// logo that is already see-through has no ground). auto is for logos without an
// explicit clear: the ground must be even, and readsWell tells whether the result
// works on both pages as it is.
async function clearBackground(buffer, { auto = false, holes, inset = false } = {}) {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height } = info
  const count = width * height
  const see = (p) => data[p * 4 + 3] < 128
  const fromGround = (p, [r, g, b]) => Math.hypot(data[p * 4] - r, data[p * 4 + 1] - g, data[p * 4 + 2] - b)
  const step = (p, q) => Math.hypot(data[p * 4] - data[q * 4], data[p * 4 + 1] - data[q * 4 + 1], data[p * 4 + 2] - data[q * 4 + 2])
  const around = (p) => {
    const x = p % width
    const list = []
    if (x > 0) list.push(p - 1)
    if (x < width - 1) list.push(p + 1)
    if (p >= width) list.push(p - width)
    if (p < count - width) list.push(p + width)
    return list
  }

  // The see-through margin joined to the edges, and the rim just inside it.
  const outside = new Uint8Array(count)
  const rim = new Uint8Array(count)
  const stack = []
  for (let x = 0; x < width; x += 1) stack.push(x, count - width + x)
  for (let y = 1; y < height - 1; y += 1) stack.push(y * width, y * width + width - 1)
  while (stack.length) {
    const p = stack.pop()
    if (outside[p] || rim[p]) continue
    if (!see(p)) {
      rim[p] = 1
      continue
    }
    outside[p] = 1
    stack.push(...around(p))
  }

  // A tile fills most of the canvas and its bounding box (a rounded square does,
  // a circle or a free shape does not).
  let [left, top, right, bottom, filled] = [width, height, -1, -1, 0]
  for (let p = 0; p < count; p += 1) {
    if (outside[p]) continue
    const x = p % width
    const y = (p - x) / width
    filled += 1
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y)
  }
  if (!filled) return null
  const [boxWidth, boxHeight] = [right - left + 1, bottom - top + 1]
  const tile = filled / (boxWidth * boxHeight) >= 0.9 && boxWidth >= width * 0.6 && boxHeight >= height * 0.6
  if (!tile) return null

  // The ground colour is read from the rim, or with inset from a ring a little
  // inside it, past a dark edge line, bevel or glow along the tile's border; the
  // flood then also starts from that ring and the border is dropped below.
  const depth = new Int32Array(count).fill(-1)
  const order = []
  for (let p = 0; p < count; p += 1) {
    if (!rim[p]) continue
    depth[p] = 0
    order.push(p)
  }
  for (let index = 0; index < order.length; index += 1) {
    for (const q of around(order[index])) {
      if (outside[q] || depth[q] >= 0) continue
      depth[q] = depth[order[index]] + 1
      order.push(q)
    }
  }
  const side = Math.min(boxWidth, boxHeight)
  const inRing = (p) => inset && depth[p] >= side * 0.05 && depth[p] <= side * 0.08
  let samples = []
  for (let p = 0; p < count; p += 1) if (inRing(p) && data[p * 4 + 3] > 200) samples.push(p)
  if (samples.length < 16) samples = order.filter((p) => rim[p] && data[p * 4 + 3] > 200)
  if (samples.length < 16) return null
  const ground = [0, 1, 2].map((channel) => {
    const values = samples.map((p) => data[p * 4 + channel]).sort((a, b) => a - b)
    return values[values.length >> 1]
  })
  const even = samples.filter((p) => fromGround(p, ground) < 40).length / samples.length
  if (even < (auto ? 0.92 : 0.25)) return null

  // A gradient ground reaches further from its middle colour than an even one.
  const spread = samples.map((p) => fromGround(p, ground)).sort((a, b) => a - b)[Math.floor((samples.length - 1) * 0.95)]
  const reach = Math.min(130, Math.max(48, spread + 28))
  const cleared = new Uint8Array(count)
  const queue = []
  for (let p = 0; p < count; p += 1) if (outside[p]) cleared[p] = 1
  for (let p = 0; p < count; p += 1) {
    if ((rim[p] || inRing(p)) && !see(p) && fromGround(p, ground) < 48) {
      cleared[p] = 1
      queue.push(p)
    }
  }
  // With inset, the decorated border itself goes, whatever touches it.
  if (inset) for (let p = 0; p < count; p += 1) if (depth[p] >= 0 && depth[p] < side * 0.05) cleared[p] = 1
  while (queue.length) {
    const p = queue.pop()
    for (const q of around(p)) {
      if (cleared[q]) continue
      const joins = see(q) || (see(p) ? fromGround(q, ground) < 48 : step(p, q) < 20 && fromGround(q, ground) < reach)
      if (!joins) continue
      cleared[q] = 1
      queue.push(q)
    }
  }

  const lightGround = lightnessOf(...ground) > 0.75 && Math.max(...ground) - Math.min(...ground) < 40
  if (holes ?? !lightGround) {
    const minimum = Math.max(16, count * 0.0006)
    const visited = new Uint8Array(count)
    for (let start = 0; start < count; start += 1) {
      if (cleared[start] || visited[start] || see(start) || fromGround(start, ground) >= 28) continue
      const region = [start]
      visited[start] = 1
      for (let index = 0; index < region.length; index += 1) {
        for (const q of around(region[index])) {
          if (cleared[q] || visited[q] || see(q) || fromGround(q, ground) >= 28) continue
          visited[q] = 1
          region.push(q)
        }
      }
      if (region.length >= minimum) for (const p of region) cleared[p] = 1
    }
  }

  // Drop what is left only along the tile's border (a bevel, a glow or a rim
  // highlight) and stray specks. The border is measured on the solid tile, without
  // the soft shadow some icons have under it.
  let [solidLeft, solidTop, solidRight, solidBottom] = [width, height, -1, -1]
  for (let p = 0; p < count; p += 1) {
    if (data[p * 4 + 3] <= 200) continue
    const x = p % width
    const y = (p - x) / width
    solidLeft = Math.min(solidLeft, x)
    solidRight = Math.max(solidRight, x)
    solidTop = Math.min(solidTop, y)
    solidBottom = Math.max(solidBottom, y)
  }
  const border = Math.max(3, Math.round(Math.min(solidRight - solidLeft, solidBottom - solidTop) * 0.07))
  const grouped = new Uint8Array(count)
  for (let start = 0; start < count; start += 1) {
    if (cleared[start] || grouped[start] || see(start)) continue
    const part = [start]
    grouped[start] = 1
    let alongBorder = true
    for (let index = 0; index < part.length; index += 1) {
      const p = part[index]
      const x = p % width
      const y = (p - x) / width
      if (x - solidLeft >= border && solidRight - x >= border && y - solidTop >= border && solidBottom - y >= border) alongBorder = false
      for (const q of around(p)) {
        if (cleared[q] || grouped[q] || see(q)) continue
        grouped[q] = 1
        part.push(q)
      }
    }
    if (alongBorder || part.length < count * 0.0002) for (const p of part) cleared[p] = 1
  }

  // Un-blend a two-pixel band along the cut: each pixel there is a mix of the mark's
  // colour (read just inside) and the ground's (read just outside).
  const band = new Uint8Array(count)
  const bandPixels = []
  for (let p = 0; p < count; p += 1) {
    if (cleared[p] || !around(p).some((q) => cleared[q])) continue
    band[p] = 1
    bandPixels.push(p)
  }
  for (const p of bandPixels.slice()) {
    for (const q of around(p)) {
      if (cleared[q] || band[q]) continue
      band[q] = 2
      bandPixels.push(q)
    }
  }
  const updates = []
  for (const p of bandPixels) {
    const x = p % width
    const y = (p - x) / width
    const ink = [0, 0, 0, 0]
    const near = [0, 0, 0, 0]
    for (let dy = -3; dy <= 3; dy += 1) {
      for (let dx = -3; dx <= 3; dx += 1) {
        const [qx, qy] = [x + dx, y + dy]
        if (qx < 0 || qy < 0 || qx >= width || qy >= height) continue
        const q = qy * width + qx
        if (data[q * 4 + 3] <= 200) continue
        const into = cleared[q] ? near : band[q] ? null : ink
        if (!into) continue
        for (let c = 0; c < 3; c += 1) into[c] += data[q * 4 + c]
        into[3] += 1
      }
    }
    const local = near[3] ? [near[0] / near[3], near[1] / near[3], near[2] / near[3]] : ground
    const offset = [0, 1, 2].map((c) => data[p * 4 + c] - local[c])
    let alpha = Math.hypot(...offset) / 140
    if (ink[3]) {
      const toInk = [0, 1, 2].map((c) => ink[c] / ink[3] - local[c])
      const length = toInk[0] ** 2 + toInk[1] ** 2 + toInk[2] ** 2
      if (length > 900) alpha = (offset[0] * toInk[0] + offset[1] * toInk[1] + offset[2] * toInk[2]) / length
    }
    updates.push([p, Math.max(0, Math.min(1, alpha)), local, offset])
  }
  for (const [p, alpha, local, offset] of updates) {
    for (let c = 0; c < 3; c += 1) data[p * 4 + c] = alpha > 0.03 ? Math.max(0, Math.min(255, Math.round(local[c] + offset[c] / alpha))) : 0
    data[p * 4 + 3] = Math.round(data[p * 4 + 3] * alpha)
  }
  let removed = 0
  for (let p = 0; p < count; p += 1) {
    if (!cleared[p]) continue
    if (data[p * 4 + 3] > 200) removed += 1
    data[p * 4 + 3] = 0
  }

  const stats = markStats(data)
  const tooLight = stats.light < 0.8
  const tooDark = stats.dark < 0.8
  const readsWell = removed / count >= 0.08 && stats.area >= 0.015 && stats.grey < 0.9 && !tooLight && !tooDark
  const advice = readsWell || removed / count < 0.08 || stats.area < 0.015 ? ''
    : stats.grey >= 0.9 ? `a one-colour mark: add "clear": true, "mono": "${lightnessOf(...ground) < 0.5 ? 'light' : 'dark'}"`
      : tooLight ? 'its light parts vanish on the light page: add "clear": true, "tone": "light"'
        : 'its dark parts vanish on the dark page: add "clear": true, "tone": "dark"'
  return { buffer: await sharp(data, { raw: info }).png().toBuffer(), ground, readsWell, advice, stats }
}

// A one-colour mark: only the shape of the ink is kept, as an alpha mask that the
// site paints in the text colour. ink is 'dark' (dark mark on a light ground) or
// 'light' (light mark on a dark ground). With the ground colour known (the logo was
// cleared), coverage runs from the ground's lightness to the mark's own, so any
// ground left inside the mark drops out.
async function monoMask(buffer, ink, ground) {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let [from, to] = ink === 'light' ? [0.15, 0.85] : [0.85, 0.15]
  if (ground) {
    const values = []
    for (let index = 0; index < data.length; index += 4) if (data[index + 3] >= 128) values.push(lightnessOf(data[index], data[index + 1], data[index + 2]))
    values.sort((a, b) => a - b)
    from = lightnessOf(...ground)
    to = values.length ? values[Math.floor((ink === 'light' ? 0.95 : 0.05) * (values.length - 1))] : 1 - from
    if (Math.abs(to - from) < 0.2) to = ink === 'light' ? 1 : 0
  }
  for (let index = 0; index < data.length; index += 4) {
    const coverage = (lightnessOf(data[index], data[index + 1], data[index + 2]) - from) / (to - from)
    data[index + 3] = Math.round(data[index + 3] * Math.min(1, Math.max(0, coverage)))
    data.fill(0, index, index + 3)
  }
  return sharp(data, { raw: info }).png().toBuffer()
}
// Crops away transparent margins so a logo fills its box.
async function trimTransparent(buffer) {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let [left, top, right, bottom] = [info.width, info.height, -1, -1]
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      if (data[(y * info.width + x) * 4 + 3] <= 10) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  return right < 0 ? buffer : sharp(buffer).extract({ left, top, width: right - left + 1, height: bottom - top + 1 }).png().toBuffer()
}

async function render(buffer, [width, height], options = {}, notes = []) {
  let input = options.clean === 'checkerboard' ? await cleanCheckerboard(buffer) : buffer
  let decoded = sharp(input, { animated: false, density: 384 })
  if (options.crop) {
    const [left, top, cropWidth, cropHeight] = options.crop
    decoded = decoded.extract({ left, top, width: cropWidth, height: cropHeight })
  }
  input = await decoded.resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true }).png().toBuffer()
  // Every logo loses a plain ground unless it says clear: false. Without an explicit
  // clear, the result must read on both page colours as it is; otherwise the logo
  // keeps its ground and the run prints the options that would fix it.
  let ground
  if (options.clear !== false && !options.background) {
    const cleared = await clearBackground(input, { auto: !options.clear, holes: options.holes, inset: options.inset })
    if (cleared && (options.clear || options.mono || cleared.readsWell)) [input, ground] = [cleared.buffer, cleared.ground]
    else if (cleared?.advice) notes.push(cleared.advice)
  }
  if (options.mono) input = await monoMask(input, options.mono, ground)
  if (ground || options.clear || options.mono) input = await trimTransparent(input)
  const background = options.background === 'edge' ? await edgeColour(input)
    : options.background ? options.background : { r: 0, g: 0, b: 0, alpha: 0 }
  const padding = Math.round(width * (options.padding ?? (ground || options.mono ? 0.05 : 0)))
  const inner = sharp(input).resize(width - padding * 2, height - padding * 2, {
    fit: ground ? 'contain' : options.fit || 'contain',
    position: options.position === 'attention' ? sharp.strategy.attention : 'centre',
    background: options.background ? background : { r: 0, g: 0, b: 0, alpha: 0 },
  })
  const image = padding
    ? sharp({ create: { width, height, channels: 4, background } }).composite([{ input: await inner.png().toBuffer() }])
    : options.background ? inner.flatten({ background }) : inner
  return image.webp({ quality: 82, effort: 6, alphaQuality: 90 }).toBuffer()
}

async function build(group, key, spec) {
  const file = new URL(`${group}/${key}.webp`, OUT)
  if (spec.skip) {
    await rm(file, { force: true })
    return 'skipped'
  }
  const refresh = force || !await exists(file)
  if (refresh) {
    const notes = []
    if (spec.symbol) {
      const svg = await download(`https://cdn.jsdelivr.net/npm/lucide-static@1.94.0/icons/${spec.symbol}.svg`)
      const ink = svg.toString().replace('currentColor', spec.stroke)
      await writeFile(file, await render(Buffer.from(ink), SIZES[group], { clear: false }, notes))
    } else {
      await writeFile(file, await render(await source(spec.src), SIZES[group], spec, notes))
    }
    for (const note of notes) console.log(`icons: ${group}/${key} kept its ground: ${note}`)
  }
  // GitHub cannot apply the site's CSS mask. Keep its exact alpha in white for dark mode.
  if (spec.mono && (group === 'projects' || group === 'oss')) {
    const dark = new URL(`${group}/${key}.dark.webp`, OUT)
    if (refresh || !await exists(dark)) {
      await sharp(fileURLToPath(file)).linear([0, 0, 0, 1], [255, 255, 255, 0])
        .webp({ lossless: true }).toFile(fileURLToPath(dark))
    }
  }
  return refresh ? 'written' : 'kept'
}

async function main() {
  const config = JSON.parse(await readFile(new URL('content/icons.json', ROOT), 'utf8'))
  const profile = JSON.parse(await readFile(new URL('src/profileData.generated.json', ROOT), 'utf8'))
  const jobs = []
  for (const group of ['projects', 'orgs', 'books']) {
    for (const [key, spec] of Object.entries(config[group] || {})) jobs.push([group, key, group === 'books' ? { clear: false, fit: 'cover', ...spec } : spec])
  }
  const owners = new Map()
  for (const item of profile.openSource || []) {
    const owner = item.url.match(/^https:\/\/github\.com\/([^/]+)\//i)?.[1]
    if (owner) owners.set(owner.toLowerCase(), owner)
  }
  for (const [key, owner] of owners) jobs.push(['oss', key, { src: `avatar:${owner}`, fit: 'cover', ...config.oss?.[key] }])
  // A logo's alt (a real version for the other theme) is saved beside it as <key>.alt.webp.
  for (const [group, key, spec] of [...jobs]) if (spec.alt && !spec.skip) jobs.push([group, `${key}.alt`, spec.alt])
  if (only) jobs.splice(0, jobs.length, ...jobs.filter(([group]) => only.includes(group)))

  for (const group of Object.keys(SIZES)) await mkdir(new URL(`${group}/`, OUT), { recursive: true })
  const counts = { written: 0, kept: 0, skipped: 0, failed: 0 }
  const queue = [...jobs]
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (queue.length) {
      const [group, key, spec] = queue.shift()
      try {
        counts[await build(group, key, spec)] += 1
      } catch (error) {
        counts.failed += 1
        console.warn(`icons: ${group}/${key}: ${error.message}`)
      }
    }
  }))
  console.log(`icons: ${counts.written} written, ${counts.kept} kept, ${counts.skipped} skipped, ${counts.failed} failed.`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()
