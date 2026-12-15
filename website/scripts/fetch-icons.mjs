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
// The site never fetches these at runtime: scripts/sync-profile-readme.mjs links
// an image only when its file exists, and entries without one show their README
// emoji instead.
import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ROOT = new URL('../', import.meta.url)
const REPO = new URL('../../', import.meta.url)
const OUT = new URL('public/icons/', ROOT)
const SIZES = { projects: [96, 96], oss: [96, 96], orgs: [128, 128], books: [120, 180] }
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

// Makes the plain light ground around a logo transparent: a flood fill from the
// edges through near-white pixels, so white inside the logo itself stays. Pixels
// along the cut are un-blended from white, so no light halo shows on dark pages.
async function clearBackground(buffer) {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height } = info
  const whiteness = (p) => Math.min(data[p * 4], data[p * 4 + 1], data[p * 4 + 2])
  const cleared = new Uint8Array(width * height)
  const stack = []
  for (let x = 0; x < width; x += 1) stack.push(x, (height - 1) * width + x)
  for (let y = 0; y < height; y += 1) stack.push(y * width, y * width + width - 1)
  while (stack.length) {
    const p = stack.pop()
    if (cleared[p] || (data[p * 4 + 3] > 16 && whiteness(p) < 228)) continue
    cleared[p] = 1
    data[p * 4 + 3] = 0
    const x = p % width
    if (x > 0) stack.push(p - 1)
    if (x < width - 1) stack.push(p + 1)
    if (p >= width) stack.push(p - width)
    if (p < width * (height - 1)) stack.push(p + width)
  }
  for (let p = 0; p < width * height; p += 1) {
    const x = p % width
    if (cleared[p] || !((x > 0 && cleared[p - 1]) || (x < width - 1 && cleared[p + 1]) || (p >= width && cleared[p - width]) || (p < width * (height - 1) && cleared[p + width]))) continue
    const alpha = Math.min(1, (255 - whiteness(p)) / 160)
    for (let c = 0; c < 3; c += 1) data[p * 4 + c] = alpha > 0 ? Math.max(0, Math.min(255, Math.round((data[p * 4 + c] - 255 * (1 - alpha)) / alpha))) : 0
    data[p * 4 + 3] = Math.round(data[p * 4 + 3] * alpha)
  }
  return sharp(data, { raw: info }).png().toBuffer()
}

// A one-colour mark: only the shape of the ink is kept, as an alpha mask that the
// site paints in the text colour. ink is 'dark' (dark mark on a light ground) or
// 'light' (light mark on a dark ground).
async function monoMask(buffer, ink) {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let index = 0; index < data.length; index += 4) {
    const lightness = (0.2126 * data[index] + 0.7152 * data[index + 1] + 0.0722 * data[index + 2]) / 255
    const coverage = Math.min(1, Math.max(0, ((ink === 'light' ? lightness : 1 - lightness) - 0.15) / 0.7))
    data[index + 3] = Math.round(data[index + 3] * coverage)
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

async function render(buffer, [width, height], options = {}) {
  let input = options.clean === 'checkerboard' ? await cleanCheckerboard(buffer) : buffer
  let decoded = sharp(input, { animated: false, density: 384 })
  if (options.crop) {
    const [left, top, cropWidth, cropHeight] = options.crop
    decoded = decoded.extract({ left, top, width: cropWidth, height: cropHeight })
  }
  input = await decoded.resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true }).png().toBuffer()
  if (options.clear) input = await clearBackground(input)
  if (options.mono) input = await monoMask(input, options.mono)
  if (options.clear || options.mono) input = await trimTransparent(input)
  const background = options.background === 'edge' ? await edgeColour(input)
    : options.background ? options.background : { r: 0, g: 0, b: 0, alpha: 0 }
  const padding = Math.round(width * (options.padding || 0))
  const inner = sharp(input).resize(width - padding * 2, height - padding * 2, {
    fit: options.fit || 'contain',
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
  if (!force && await exists(file)) return 'kept'
  await writeFile(file, await render(await source(spec.src), SIZES[group], spec))
  return 'written'
}

async function main() {
  const config = JSON.parse(await readFile(new URL('content/icons.json', ROOT), 'utf8'))
  const profile = JSON.parse(await readFile(new URL('src/profileData.generated.json', ROOT), 'utf8'))
  const jobs = []
  for (const group of ['projects', 'orgs', 'books']) {
    for (const [key, spec] of Object.entries(config[group] || {})) jobs.push([group, key, spec])
  }
  const owners = new Map()
  for (const item of profile.openSource || []) {
    const owner = item.url.match(/^https:\/\/github\.com\/([^/]+)\//i)?.[1]
    if (owner) owners.set(owner.toLowerCase(), owner)
  }
  for (const [key, owner] of owners) jobs.push(['oss', key, { src: `avatar:${owner}`, fit: 'cover' }])
  if (only) jobs.splice(0, jobs.length, ...jobs.filter(([group]) => only.includes(group)))

  for (const group of Object.keys(SIZES)) await mkdir(new URL(`${group}/`, OUT), { recursive: true })
  const counts = { written: 0, kept: 0, failed: 0 }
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
  console.log(`icons: ${counts.written} written, ${counts.kept} kept, ${counts.failed} failed.`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()