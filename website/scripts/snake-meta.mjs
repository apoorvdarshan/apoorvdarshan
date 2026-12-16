// The snake's content hash and size, shared by the README stamp and the site build.
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'

const DIR = new URL('../public/snake/', import.meta.url)
const FILES = ['github-light', 'github-dark', 'site-light', 'site-dark', 'site-light-static', 'site-dark-static']

export async function snakeVersion() {
  const hash = createHash('sha256')
  for (const name of FILES) hash.update(await readFile(new URL(`${name}.svg`, DIR)))
  return hash.digest('hex').slice(0, 10)
}

export async function snakeMeta() {
  const svg = await readFile(new URL('site-light.svg', DIR), 'utf8')
  const [, , width, height] = svg.match(/viewBox="(-?[\d.]+ -?[\d.]+) ([\d.]+) ([\d.]+)"/)
  return { version: await snakeVersion(), width: Number(width), height: Number(height) }
}