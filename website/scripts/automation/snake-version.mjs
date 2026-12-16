// Stamps the snake URLs in the profile README with a content hash (?v=…), so browsers
// and GitHub's image proxy fetch a new snake as soon as the files change.
//
//   node scripts/automation/snake-version.mjs [README.md]
import { readFile, writeFile } from 'node:fs/promises'
import { snakeVersion } from '../snake-meta.mjs'

const readme = process.argv[2] || process.env.PROFILE_README_PATH || new URL('../../../README.md', import.meta.url)
const version = await snakeVersion()
const before = await readFile(readme, 'utf8')
const after = before.replace(/(https:\/\/apoorvdarshan\.com\/snake\/[a-z-]+\.svg)(\?v=[0-9a-f]+)?/g, `$1?v=${version}`)
if (after !== before) await writeFile(readme, after)
console.log(`snake version ${version}${after === before ? ' (README already current)' : ''}`)