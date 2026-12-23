import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { htmlText, decodeEntities } from '../html-text.mjs'
import { plainText, liveDownloadsUrl, parseReadme } from '../sync-profile-readme.mjs'

test('Connect preserves badge destinations and ships the icons for both themes', async () => {
  const readme = await readFile(new URL('../../../README.md', import.meta.url), 'utf8')
  const section = readme.split('## Connect\n')[1].split('### Recognition')[0]
  const links = [...section.matchAll(/^\[!\[.*?\]\(.*?\)\]\(([^)]+)\)$/gm)].map(match => match[1])
  const { connect } = parseReadme(readme)
  assert.ok(links.length)
  assert.deepEqual(connect.map(item => item.url), links)
  const headings = [...section.matchAll(/^\*\*(.+?)\*\*<br>$/gm)].map(match => match[1])
  assert.ok(headings.length)
  assert.deepEqual([...new Set(connect.map(item => item.group))], headings)
  for (const { name, url, icon } of connect) {
    assert.ok(icon?.src || icon?.d, `Missing icon for ${name}`)
    if (new URL(url).hostname === 'call.x.com') assert.equal(icon.d, connect.find(item => item.name === 'X').icon.d)
    if (icon.kind === 'swap') assert.ok(icon.alt && icon.alt !== icon.src, name)
    for (const src of [icon.src, icon.alt, icon.colorSrc]) {
      if (src?.startsWith('/brand/')) assert.ok((await readFile(new URL(`../../public${src}`, import.meta.url))).length, name)
    }
  }
})

test('Connect keeps ungrouped badges and follows heading changes in order', () => {
  const { connect } = parseReadme(`## Connect
[![Profile](badge)](https://example.com/)
**Work &amp; code**<br>
[![GitHub](badge)](https://example.com/github)
[![GitLab](badge)](https://example.com/gitlab)
**Social**<br>
[![Bluesky](badge)](https://example.com/bluesky)
### Recognition`)
  assert.deepEqual(connect.map(item => item.group), ['', 'Work & code', 'Work & code', 'Social'])
})

test('only Shields endpoint download tiles get a live JSON count URL', () => {
  assert.equal(
    liveDownloadsUrl('https://img.shields.io/endpoint?url=https://example.com/api/stats/badge&style=flat-square&label=%E2%86%93'),
    'https://img.shields.io/endpoint.json?url=https%3A%2F%2Fexample.com%2Fapi%2Fstats%2Fbadge',
  )
  assert.equal(liveDownloadsUrl('https://apoorvdarshan.com/badges/downloads/v1/1K%2B.svg'), '')
  assert.equal(liveDownloadsUrl('https://img.shields.io/github/downloads/o/r/total'), '')
  assert.equal(liveDownloadsUrl('https://img.shields.io/endpoint?url=http://example.com/badge'), '')
  assert.equal(liveDownloadsUrl('https://evil.example/endpoint?url=https://example.com/badge'), '')
  assert.equal(liveDownloadsUrl('not a url'), '')
})

test('entities decode once and malformed markup is parsed as text', () => {
  assert.equal(decodeEntities('&amp;lt;script&amp;gt;'), '&lt;script&gt;')
  assert.equal(htmlText('&amp;lt;script&amp;gt;'), '&lt;script&gt;')
  assert.equal(htmlText('<b>hello</b><script>alert(1)</script> world'), 'hello world')
  assert.equal(htmlText('<img alt="A &amp; B">'), 'A & B')
  assert.equal(plainText('<img alt="Stars"> <b>hello</b>'), 'hello')
  assert.equal(htmlText('&lt;script&gt;'), '<script>')
})

test('books preserve the title, link and reading status and exclude adjacent sections', () => {
  const readme = `
## What I Use
### Hardware
### Software
[![Reader](https://img.shields.io/badge/reader)](https://example.com/reader)
## Reading
<ul>
  <li><strong><a href="https://example.com/kindle?a=1&amp;b=2">A Reader's Book</a></strong> <em>(currently reading)</em> - An Author (Kindle edition)</li>
  <li><strong><a href="https://example.com/done">A Finished Book</a></strong> <em>(Dec 2026)</em> - An Author</li>
</ul>
## Resume
<ul>
  <li><strong><a href="https://example.com/resume">Resume</a></strong></li>
</ul>
`
  const profile = parseReadme(readme)
  assert.deepEqual(profile.uses.software.map(({ name }) => name), ['Reader'])
  assert.deepEqual(profile.books, [{
    name: "A Reader's Book",
    url: 'https://example.com/kindle?a=1&b=2',
    description: 'An Author (Kindle edition)',
    status: 'currently reading',
  }, {
    name: 'A Finished Book',
    url: 'https://example.com/done',
    description: 'An Author',
    status: 'Dec 2026',
  }])
  assert.deepEqual(parseReadme(readme.slice(readme.indexOf('## Resume'))).books, [])
  const stacked = readme.replace(/<ul>[\s\S]*?<\/ul>/, `<p>
    <strong><a href="https://example.com/kindle?a=1&amp;b=2">A Reader's Book</a></strong><br>
    An Author (Kindle edition)<br>
    <img src="reading.svg" alt=""> <em>Currently reading</em><br clear="left">
  </p>
  <p><strong><a href="https://example.com/done">A Finished Book</a></strong><br>An Author<br><em>Finished Dec 2026</em></p>`)
  assert.deepEqual(parseReadme(stacked).books, profile.books)
})
