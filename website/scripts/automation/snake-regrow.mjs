// Tidies the contribution snake that Platane/snk draws, in place:
//   - every eaten square grows back: it stays empty for about 1.5 s, then fades back
//     to its own colour over 0.8 s, so the graph never drains (cells whose regrow
//     would pass the end of the loop keep their ending; the loop restart refills them);
//   - the bar of eaten squares under the graph is removed (the u elements, their CSS
//     and keyframes), and the viewBox is cut to the graph and the snake's whole path.
// The snake itself is left alone. Safe to run twice; each file is rewritten only when
// it processed cleanly, so a failure leaves it as it was.
//
//   node scripts/automation/snake-regrow.mjs <file.svg>...
import { readFile, writeFile } from 'node:fs/promises'

const MARKER = '<!-- snake-regrow -->'
const EMPTY_MS = 1500
const FADE_MS = 800
const SNAKE_SIZE = 16
const CELL_SIZE = 12
const round = (value) => Number(value.toFixed(3))

// The cell keyframe names, from the .c.<id>{…animation-name:<id>} rules.
export function cellNames(svg) {
  return [...svg.matchAll(/\.c\.?([a-z0-9]+)\{[^}]*animation-name:\1[;}]/g)].map((match) => match[1])
}

export function regrow(svg) {
  if (svg.includes(MARKER)) return { svg, changed: 0, kept: 0 }
  const loop = Number(svg.match(/animation:none (\d+)ms/)?.[1])
  if (!loop) throw new Error('no loop duration found')
  const empty = (EMPTY_MS / loop) * 100
  const fade = (FADE_MS / loop) * 100
  let changed = 0, kept = 0
  for (const name of cellNames(svg)) {
    const rule = new RegExp(`@keyframes ${name}\\{([\\d.]+)%\\{fill:(var\\(--c\\d\\))\\}([\\d.]+)%,100%\\{fill:var\\(--ce\\)\\}\\}`)
    const match = svg.match(rule)
    if (!match) throw new Error(`cell ${name} has unexpected keyframes`)
    const [whole, full, colour, gone] = match
    const stillEmpty = Number(gone) + empty
    const back = stillEmpty + fade
    if (back >= 100) { kept++; continue }
    changed++
    svg = svg.replace(whole, `@keyframes ${name}{${full}%{fill:${colour}}${gone}%,${round(stillEmpty)}%{fill:var(--ce)}${round(back)}%,100%{fill:${colour}}}`)
  }
  if (!changed && !kept) throw new Error('no cell keyframes found')
  return { svg: svg.replace(/<\/svg>\s*$/, `${MARKER}</svg>`), changed, kept }
}

export function dropBar(svg) {
  return svg
    .replace(/<rect class="u[ "][^>]*\/>/g, '')
    .replace(/@keyframes u[a-z0-9]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '')
    .replace(/(?:\.u[a-z0-9]*)+\{[^{}]*\}/g, '')
}

// Cut the viewBox to the cells and the lowest point the snake reaches, keeping the
// same margin below as snk leaves above.
export function fit(svg) {
  const box = svg.match(/viewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/)
  if (!box) throw new Error('no viewBox')
  const [, x, top, width] = box.map(Number)
  const snakeY = [...svg.matchAll(/translate\(-?[\d.]+px,(-?[\d.]+)px\)/g)].map((match) => Number(match[1]))
  const cellY = [...svg.matchAll(/<rect class="c[ "][^>]*\by="([\d.]+)"/g)].map((match) => Number(match[1]))
  if (!snakeY.length || !cellY.length) throw new Error('no snake path or cells found')
  const margin = Math.min(...snakeY) - top
  const bottom = Math.max(Math.max(...snakeY) + SNAKE_SIZE, Math.max(...cellY) + CELL_SIZE) + margin
  const height = bottom - top
  return svg
    .replace(box[0], `viewBox="${x} ${top} ${width} ${height}"`)
    .replace(/(<svg[^>]*?) height="[\d.]+"/, `$1 height="${height}"`)
}

// Cells that end back at their own colour, for checking a processed file.
export function regrowCount(svg) {
  const names = cellNames(svg)
  const back = names.filter((name) => new RegExp(`@keyframes ${name}\\{([\\d.]+)%\\{fill:(var\\(--c\\d\\))\\}[^@]*,100%\\{fill:\\2\\}\\}`).test(svg))
  return { back: back.length, total: names.length }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let failed = false
  for (const file of process.argv.slice(2)) {
    try {
      const before = await readFile(file, 'utf8')
      const animated = !/animation:none!important/.test(before)
      const result = animated ? regrow(before) : { svg: before, changed: 0, kept: 0 }
      const svg = fit(dropBar(result.svg))
      if (svg !== before) await writeFile(file, svg)
      const count = regrowCount(svg)
      console.log(`${file}: ${animated ? `${count.back} of ${count.total} cells grow back` : 'still frame'}, viewBox ${svg.match(/viewBox="([^"]+)"/)[1]}`)
    } catch (error) {
      failed = true
      console.error(`${file}: left unchanged (${error.message})`)
    }
  }
  if (failed) process.exitCode = 1
}