import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseReadme } from '../sync-profile-readme.mjs'

const readme = (badge) => `# Hi, I'm Apoorv 👋\n\n📍 **Delhi** | 🤖 **Agentic engineering**\n\n${badge}> I build things people actually use.\n\n## Mobile Apps\n<ul>\n</ul>\n`

test('illustrated header and featured project preserve the site copy and totals', () => {
  const { intro, featured } = parseReadme(`# <picture><img alt="Hi" src="day.jpg"></picture>
<p align="center">👋 <strong>I build things.</strong></p>
<img alt="Total downloads: 49K+" src="count.svg">
<!-- featured:start -->
<img src=".github/film.jpg" alt="Film">
<p><strong><a href="https://example.com">Studio</a></strong> <img alt="Stars" src="stars.svg"><br>Short films</p>
<!-- featured:end -->
## Mobile Apps`)
  assert.equal(intro.statement, 'I build things.')
  assert.equal(intro.totalDownloads, '49K+')
  assert.equal(featured.description, 'Short films')
  assert.equal(featured.starBadgeUrl, 'stars.svg')
})

test('the README header total reaches the site intro without joining the tagline or statement', () => {
  const badge = '<a href="https://github.com/apoorvdarshan/apoorvdarshan/blob/main/profile-automation/total-downloads.json"><img alt="Total downloads: 47K+" src="https://apoorvdarshan.com/badges/total-downloads/v1/47K%2B.svg"></a>\n\n'
  const { intro } = parseReadme(readme(badge))
  assert.equal(intro.totalDownloads, '47K+')
  assert.equal(intro.statement, 'I build things people actually use.')
  assert.ok(!intro.tagline.includes('47K'))
  assert.equal(parseReadme(readme('')).intro.totalDownloads, '')
})

test('the README header follower total reaches the site intro beside the download total', () => {
  const badges = '<a href="https://github.com/apoorvdarshan/apoorvdarshan/blob/main/profile-automation/total-downloads.json"><img alt="Total downloads: 47K+" src="https://apoorvdarshan.com/badges/total-downloads/v1/47K%2B.svg"></a> <a href="https://github.com/apoorvdarshan/apoorvdarshan/blob/main/profile-automation/total-followers.json"><img alt="Total followers: 15K+" src="https://apoorvdarshan.com/badges/total-followers/v1/15K%2B.svg"></a>\n\n'
  const { intro } = parseReadme(readme(badges))
  assert.equal(intro.totalDownloads, '47K+')
  assert.equal(intro.totalFollowers, '15K+')
  assert.ok(!intro.tagline.includes('15K'))
  assert.equal(parseReadme(readme('')).intro.totalFollowers, '')
})

test('the README header star total reaches the site intro beside the other totals', () => {
  const badges = '<a href="x"><img alt="Total downloads: 47K+" src="https://apoorvdarshan.com/badges/total-downloads/v1/47K%2B.svg"></a> <a href="y"><img alt="Total followers: 15K+" src="https://apoorvdarshan.com/badges/total-followers/v1/15K%2B.svg"></a> <a href="z"><img alt="Total stars: 800+" src="https://apoorvdarshan.com/badges/total-stars/v1/800%2B.svg"></a>\n\n'
  const { intro } = parseReadme(readme(badges))
  assert.deepEqual([intro.totalDownloads, intro.totalFollowers, intro.totalStars], ['47K+', '15K+', '800+'])
  assert.ok(!intro.tagline.includes('800'))
  assert.equal(parseReadme(readme('')).intro.totalStars, '')
})

test('a project visitor tile reaches the site, and the header visit total reaches the intro', () => {
  // The intro shows Total site visits beside the other README header totals.
  const badges = '<a href="z"><img alt="Total stars: 800+" src="https://apoorvdarshan.com/badges/total-stars/v3/800%2B.svg"></a> <a href="v"><img alt="Total site visits: 15K+" src="https://apoorvdarshan.com/badges/total-site-visits/v1/15K%2B.svg"></a>\n\n'
  const entry = '<ul>\n  <li>💰 <strong><a href="https://github.com/apoorvdarshan/billionaire-smash">billionaire-smash</a></strong> <img alt="Visitors: 6K+" src="https://apoorvdarshan.com/badges/visitors/v2/6K%2B.svg"> - Head-to-head voting</li>\n</ul>'
  const page = parseReadme(readme(badges).replace('<ul>\n</ul>', entry))
  assert.equal(page.intro.totalStars, '800+')
  assert.deepEqual([page.intro.totalVisitors, page.intro.totalSiteVisits], [undefined, '15K+'])
  assert.equal(parseReadme(readme('')).intro.totalSiteVisits, '')
  assert.ok(!page.intro.tagline.includes('6K'))
  assert.deepEqual([page.apps[0].visitors, page.apps[0].description, page.apps[0].downloads], ['6K+', 'Head-to-head voting', undefined])
})

test('an app project\'s site-visits tile reaches the site as site visits, not visitors', () => {
  const entry = '<ul>\n  <li>🥦 <strong><a href="https://github.com/apoorvdarshan/fud-ai">fud-ai</a></strong> <img alt="Downloads: 20K+" src="https://apoorvdarshan.com/badges/downloads/v1/20K%2B.svg"> <img alt="Site visits: 4K+" src="https://apoorvdarshan.com/badges/site-visits/v1/4K%2B.svg"> - Calorie tracker</li>\n</ul>'
  const page = parseReadme(readme('').replace('<ul>\n</ul>', entry))
  assert.deepEqual([page.apps[0].siteVisits, page.apps[0].visitors, page.apps[0].downloads, page.apps[0].description],
    ['4K+', undefined, '20K+', 'Calorie tracker'])
})
