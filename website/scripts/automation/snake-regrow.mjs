// Makes the contribution snake's eaten squares grow back. Platane/snk keeps every
// eaten cell empty until the loop ends, so the graph drains over each loop; this
// rewrites each cell's keyframes to: full until eaten, empty for about 1.5 s, then a
// 0.8 s fade back to its own colour. Cells whose regrow would pass the end of the
// loop keep their original ending (the loop restart refills them). The snake, the
// progress bar and the still frames are left alone.
//
//   node scripts/automation/snake-regrow.mjs <file.svg>...
//
// Safe to run twice: already processed files carry a marker and are skipped. Each
// file is only rewritten when it parsed cleanly, so a failure leaves it as it was.
import { readFile, writeFile } from 'node:fs/promises'

const MARKER = '<!-- snake-regrow -->'
const EMPTY_MS = 1500
const FADE_MS = 800
const CELL = /@keyframes (c[0-9a-z]+)\{([\d.]+)%\{fill:(var\(--c\d\))\}([\d.]+)%,100%\{fill:var\(--ce\)\}\}/g
const round = (value) => Number(value.toFixed(3))

export function regrow(svg) {
  if (svg.includes(MARKER)) return { svg, changed: 0, kept: 0, skipped: true }
  const loop = Number(svg.match(/animation:none (\d+)ms/)?.[1])
  if (!loop) throw new Error('no loop duration found')
  const empty = (EMPTY_MS / loop) * 100
  const fade = (FADE_MS / loop) * 100
  let changed = 0, kept = 0
  const out = svg.replace(CELL, (whole, name, full, colour, gone) => {
    const stillEmpty = Number(gone) + empty
    const back = stillEmpty + fade
    if (back >= 100) { kept++; return whole }
    changed++
    return `@keyframes ${name}{${full}%{fill:${colour}}${gone}%,${round(stillEmpty)}%{fill:var(--ce)}${round(back)}%,100%{fill:${colour}}}`
  })
  if (!changed && !kept) throw new Error('no cell keyframes found')
  return { svg: out.replace(/<\/svg>\s*$/, `${MARKER}</svg>`), changed, kept, skipped: false }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let failed = false
  for (const file of process.argv.slice(2)) {
    try {
      const result = regrow(await readFile(file, 'utf8'))
      if (!result.skipped) await writeFile(file, result.svg)
      console.log(`${file}: ${result.skipped ? 'already processed' : `${result.changed} cells regrow, ${result.kept} kept`}`)
    } catch (error) {
      failed = true
      console.error(`${file}: left unchanged (${error.message})`)
    }
  }
  if (failed) process.exitCode = 1
}