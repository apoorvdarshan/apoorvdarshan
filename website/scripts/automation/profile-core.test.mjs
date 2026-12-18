import test from 'node:test'
import assert from 'node:assert/strict'
import { updateReadme, updateResume, entries, verifiedPRs, texEscape, recentDescription, cleanTitle } from './profile-core.mjs'
import { plainText } from '../sync-profile-readme.mjs'

function readme(rows) {return `# Hello\n## Mobile Apps\n<ul>\n<li>📱 <strong><a href="https://github.com/apoorvdarshan/app">app</a></strong> - my app</li>\n</ul>\n### Open Source Contributions\n\n<ul>\n${rows.map(([repo,desc='my custom fix'])=>`  <li>🔧 <strong><a href="https://github.com/${repo}/pull/1">${repo.split('/')[1]}</a></strong> - ${desc}</li>`).join('\n')}\n</ul>\n\n## GitHub Activity\nPRIVATE-SENTINEL-DO-NOT-EDIT\n`}
function pr(repo,number,extra={}) { return {number,title:'fix(ui): Correct <script> & $value',url:`https://github.com/${repo}/pull/${number}`,mergedAt:'2026-10-10T00:00:00Z',author:{login:'apoorvdarshan'},repository:{nameWithOwner:repo,isPrivate:false,owner:{login:repo.split('/')[0]}},...extra} }
test('filters own/private/other-author/unmerged PRs, deduplicates',()=>{
  const good=pr('org/one',1)
  assert.equal(verifiedPRs([good,good,pr('apoorvdarshan/app',1),pr('org/two',2,{author:{login:'elsewhere'}}),pr('org/two',3,{mergedAt:null}),pr('org/secret',1,{repository:{nameWithOwner:'org/secret',owner:{login:'org'},isPrivate:true}})]).length,1)
})
test('new merges refresh summaries and counts while sorting and overflow stay stable',()=>{
  const repos=Array.from({length:12},(_,i)=>`org/repo${i}`)
  const stars=Object.fromEntries(repos.map((r,i)=>[r,i]));stars['apoorvdarshan/app']=1
  const before=readme(repos.map(r=>[r]))
  const prs=[pr(repos[0],1,{title:'fix: Login bug'}),pr(repos[0],2,{title:'feat: Offline mode'})]
  const first=updateReadme(before,prs,stars)
  assert(first.readme.includes('2 merged PRs: Offline mode; Login bug'))
  assert.equal(entries(first.readme)[0].repo,'org/repo11')
  const oss=first.readme.split('### Open Source Contributions')[1]
  const [visible, more] = oss.split('<details>')
  assert.equal((visible.match(/<div>.*<strong>/g)||[]).length,10)
  assert.equal((more.match(/<div>.*<strong>/g)||[]).length,2)
  assert.doesNotMatch(oss, /<li>|&bull;|🔧/)
  assert.match(oss, /src="https:\/\/github.com\/org.png\?size=96"/)
  assert(oss.includes('<summary>Show 2 more repositories</summary>'))
  assert(first.readme.endsWith('PRIVATE-SENTINEL-DO-NOT-EDIT\n'))
  assert.equal(updateReadme(first.readme,prs,stars,first.state).readme,first.readme)
  const next=updateReadme(first.readme,[...prs,pr(repos[0],3,{title:'feat: Export CSV'})],stars,first.state)
  assert(next.readme.includes('3 merged PRs: Export CSV; Offline mode; Login bug'))
  assert(next.rows.find(r=>r.repo===repos[0]).html.includes('author%3Aapoorvdarshan'))
  assert(next.rows.find(r=>r.repo===repos[1]).html.includes('my custom fix'))
  assert.throws(()=>updateReadme(first.readme,[],stars,first.state),/Previously verified PR missing/)
})
test('title is escaped as text, star badges added and removed',()=>{
  const initial=readme([['org/old']]);const stars={'apoorvdarshan/app':5,'org/old':0,'org/new':10}
  const a=updateReadme(initial,[pr('org/new',1)],stars)
  assert(a.readme.includes('Correct &lt;script&gt; &amp; $value'))
  assert(!a.readme.includes('<script>'))
  assert(a.readme.includes('repo=apoorvdarshan/app'))
  const b=updateReadme(a.readme,[pr('org/new',1)],{...stars,'apoorvdarshan/app':4})
  assert(!b.readme.includes('repo=apoorvdarshan/app'))
  assert.throws(()=>updateReadme(initial,[],{}),/Missing\/invalid stars/)
})
test('manual authored-commit credits and higher editorial counts survive',()=>{
  const a=updateReadme(readme([['org/credit','fix bug (authored commit)'],['org/old','3 merged PRs: hand-written summary']]),[pr('org/old',1)],{'apoorvdarshan/app':0,'org/credit':1,'org/old':2})
  assert(a.readme.includes('(authored commit)'))
  assert(a.readme.includes('3 merged PRs: hand-written summary'))
  assert.equal(a.warnings.length,1)
})
test('resume reorders contributions without moving projects or altering header',()=>{
  const source=String.raw`HEADER-SENTINEL
\section{Apps}
\resumeProjectHeading{\textbf{\href{https://github.com/apoorvdarshan/app}{app}} $|$ {\small $\bigstar$ 1 star $|$ $\downarrow$ 9K+} \textnormal{ -- my app}}{}
\section{Open Source}
\resumeSubHeadingListStart
\resumeProjectHeading{\textbf{\href{https://github.com/org/old/pull/1}{old}} $|$ {\small $\bigstar$ 1 star} \textnormal{ -- resume custom description}}{}
\resumeSubHeadingListEnd
FOOTER-SENTINEL`
  const stars={'apoorvdarshan/app':4,'org/old':1,'org/new':50000}
  const r=updateReadme(readme([['org/old']]),[pr('org/new',1),pr('org/old',1),pr('org/old',2)],stars)
  const tex=updateResume(source,r.rows,stars)
  assert(tex.startsWith('HEADER-SENTINEL'))
  assert(tex.endsWith('FOOTER-SENTINEL'))
  assert(tex.includes('9K+'))
  // The app's old "$\bigstar$ 1 star" drops below the own-project threshold and goes; nothing is left of the icon.
  assert(!/\d stars?/.test(tex.split('\\section{Open Source}')[0]))
  assert(!tex.includes('\\bigstar'))
  assert(tex.split('\\section{Open Source}')[1].includes('1 star'))
  const five = updateResume(tex,r.rows,{...stars,'apoorvdarshan/app':5})
  assert(five.split('\\section{Open Source}')[0].includes('5 stars'))
  assert(tex.includes(String.raw`2 merged PRs: Correct <script> \& \$value`))
  assert(!tex.includes('resume custom description'))
  assert(tex.indexOf('org/new')<tex.indexOf('org/old'))
  for (const line of tex.split('\n').filter(l=>l.includes('\\resumeProjectHeading{'))) {
    const braces = line.replace(/\\[{}]/g, '').match(/[{}]/g)
    assert.equal(braces.filter(c=>c==='{').length, braces.filter(c=>c==='}').length, 'balanced LaTeX groups')
  }
  assert.equal(updateResume(tex,r.rows,stars),tex)
  assert.equal(texEscape('a_%\\input{x}'),String.raw`a\_\%\textbackslash{}input\{x\}`)
  assert.throws(()=>updateResume(source.replace('\\resumeSubHeadingListStart',''),r.rows,stars),/list start missing/)
  assert.throws(()=>updateResume(source,r.rows,{}),/resume stars/)
})
test('resume recognizes escaped repository names and follows their README wording',()=>{
  const source=String.raw`\section{Open Source}
\resumeSubHeadingListStart
\resumeProjectHeading{\textbf{\href{https://github.com/org/curl\_cffi/pull/1}{curl\_cffi}} \textnormal{ -- keep this custom wording}}{}
\resumeSubHeadingListEnd`
  const stars={'apoorvdarshan/app':0,'org/curl_cffi':20000}
  const r=updateReadme(readme([['org/curl_cffi']]),[pr('org/curl_cffi',1)],stars)
  const tex=updateResume(source,r.rows,stars)
  assert(!tex.includes('keep this custom wording'))
  assert(tex.includes(String.raw`\textnormal{ -- my custom fix}}{}`))
  assert(tex.includes('20k stars'))
  assert.equal(updateResume(tex,r.rows,stars),tex)
})
test('single-PR resume lines follow the README wording and keep the resume attribution layout',()=>{
  const by='(by <a href="https://github.com/org"><img alt="Org" src="https://img.shields.io/badge/Org-000"></a>)'
  const rows=[
    ['org/plain','fix: honor # isort: skip when a __future__ import is present'],
    ['org/byline',`fix: new wording ${by}`],
    ['org/merged','add APP_NAME fallback (merged by <a href="https://github.com/someone">@someone</a>, creator of Org)'],
    ['org/multi','3 merged PRs: hand-written summary'],
    ['org/credit','Fix connection count (authored commit)'],
  ]
  const stars={'apoorvdarshan/app':0,'org/plain':10,'org/byline':9,'org/merged':8,'org/multi':7,'org/credit':6}
  const pulls=rows.slice(0,3).map(([repo])=>pr(repo,1)).concat([pr('org/multi',1),pr('org/credit',1)])
  const r=updateReadme(readme(rows),pulls,stars,{author:'apoorvdarshan',pullRequests:pulls.map(p=>({repo:p.repository.nameWithOwner,number:p.number}))})
  const line=(repo,name,middle,desc)=>String.raw`\resumeProjectHeading{\textbf{\href{https://github.com/${repo}/pull/1}{${name}}}${middle} \textnormal{ -- ${desc}}}{}`
  const source=String.raw`\section{Open Source}
\resumeSubHeadingListStart
${line('org/plain','plain',' $|$ {\\small $\\bigstar$ 10 stars}','fix: honor \\# isort: skip with old words')}
${line('org/byline','byline',' \\textnormal{(by Org)} $|$ {\\small $\\bigstar$ 9 stars}','old wording')}
${line('org/merged','merged',' $|$ {\\small $\\bigstar$ 8 stars}','old fallback (merged by @someone, creator of Org)')}
${line('org/multi','multi',' $|$ {\\small $\\bigstar$ 7 stars}','3 merged PRs: resume summary')}
${line('org/credit','credit',' $|$ {\\small $\\bigstar$ 6 stars}','Fix connection count (authored commit)')}
\resumeSubHeadingListEnd`
  const tex=updateResume(source,r.rows,stars)
  assert(tex.includes(String.raw`\textnormal{ -- fix: honor \# isort: skip when a \_\_future\_\_ import is present}}{}`))
  // The resume's own "(by X)" before the stars stays, and README attribution is not duplicated.
  // Old icon stars are rewritten in words; the résumé's own "(by X)" stays before them.
  assert(tex.includes(String.raw`{byline}} \textnormal{(by Org)} $|$ {\small 9 stars} \textnormal{ -- fix: new wording}}{}`))
  assert(!tex.includes('bigstar'))
  assert(tex.includes(String.raw`\textnormal{ -- add APP\_NAME fallback (merged by @someone, creator of Org)}}{}`))
  // Hand-kept multi-PR summaries with editorial counts are not rewritten.
  assert(tex.includes('3 merged PRs: resume summary'))
  assert(tex.includes('Fix connection count (authored commit)'))
  assert(!tex.includes('old wording') && !tex.includes('old words'))
  assert.equal(updateResume(tex,r.rows,stars),tex)
})
test('a renamed or transferred repository keeps its verified history and follows the new name',()=>{
  const stars={'apoorvdarshan/app':0,'old-owner/list':500,'new-owner/list':500,'org/other':3}
  const before=updateReadme(readme([['old-owner/list','Add my app'],['org/other']]),[pr('old-owner/list',1),pr('org/other',1)],stars)
  // GitHub now reports the same merged PR under the repository's new name.
  const pulls=[pr('new-owner/list',1),pr('org/other',1)]
  const renames={'old-owner/list':'new-owner/list'}
  assert.throws(()=>updateReadme(before.readme,pulls,stars,before.state),/Previously verified PR missing: old-owner\/list#1/)
  const moved=updateReadme(before.readme,pulls,stars,before.state,renames)
  assert(moved.readme.includes('<a href="https://github.com/new-owner/list/pull/1">list</a>'))
  assert(moved.readme.includes('repo=new-owner/list'))
  assert(!moved.readme.includes('old-owner'))
  assert(moved.readme.includes('Add my app'))
  assert.deepEqual(moved.state.pullRequests.map(p=>p.repo),['new-owner/list','org/other'])
  assert(moved.changes.includes('Renamed old-owner/list to new-owner/list'))
  assert.equal(updateReadme(moved.readme,pulls,stars,moved.state).readme,moved.readme)
  const source=String.raw`\section{Open Source}
\resumeSubHeadingListStart
\resumeProjectHeading{\textbf{\href{https://github.com/old-owner/list/pull/1}{list}} \textnormal{ -- keep this wording}}{}
\resumeProjectHeading{\textbf{\href{https://github.com/org/other/pull/1}{other}} \textnormal{ -- other wording}}{}
\resumeSubHeadingListEnd`
  assert.throws(()=>updateResume(source,moved.rows,stars),/Resume-only contribution old-owner\/list/)
  const tex=updateResume(source,moved.rows,stars,renames)
  assert(tex.includes(String.raw`\href{https://github.com/new-owner/list/pull/1}{list}`))
  assert(tex.includes('Add my app'))
  assert(!tex.includes('old-owner'))
  assert.equal(updateResume(tex,moved.rows,stars),tex)
  assert.throws(()=>updateReadme(readme([['old-owner/list'],['new-owner/list']]),pulls,stars,null,renames),/Duplicate repository entry after rename/)
})
test('recent summaries use merge time, up to three distinct titles, and the full count',()=>{
  const pulls=[
    pr('org/r',10,{title:'feat: Offline mode',mergedAt:'2026-10-10T03:00:00Z'}),
    pr('org/r',20,{title:'fix: Login bug',mergedAt:'2026-10-10T01:00:00Z'}),
    pr('org/r',30,{title:'docs: Login bug',mergedAt:'2026-10-10T02:00:00Z'}),
    pr('org/r',40,{title:'feat: Export CSV',mergedAt:'2026-10-09T00:00:00Z'}),
    pr('org/r',50,{title:'chore: Older work',mergedAt:'2026-10-08T00:00:00Z'}),
  ]
  assert.equal(recentDescription(pulls),'5 merged PRs: Offline mode; Login bug; Export CSV')
  assert.equal(recentDescription([...pulls].reverse()),recentDescription(pulls))
})
test('long summaries keep the two newest titles inside the one-line budget',()=>{
  const summary=recentDescription([
    pr('org/r',1,{title:'feat: Older feature that should not displace the latest work'}),
    pr('org/r',2,{title:'fix: Restore compatibility for encoded UTF-8 characters in exported filenames'}),
    pr('org/r',3,{title:'feat: Add offline synchronization for encrypted local document collections'}),
  ])
  assert([...summary].length<=90)
  assert(summary.startsWith('3 merged PRs: Add offline'))
  assert(summary.includes('; Restore compatibility'))
  assert(!summary.includes('Older feature'))
  assert.equal(summary.split('; ').length,2)
  const withShort=recentDescription([pr('org/r',1,{title:'feat: '+ '😀'.repeat(100)}),pr('org/r',2,{title:'fix: Login'})])
  assert([...withShort].length<=90)
  assert(withShort.includes('Login; 😀'))
  assert(!withShort.includes('\uFFFD'))
})
test('refresh removes trailing linked credits from both curated and generated descriptions',()=>{
  const attribution=' (by <a href="https://github.com/org"><img alt="Brand" src="brand.svg"></a>)'
  const before=readme([['org/r','old wording'+attribution],['org/s','Keep (by design) (merged by <a href="https://github.com/name">@name</a>)']])
  const stars={'apoorvdarshan/app':0,'org/r':1,'org/s':2}
  const first=updateReadme(before,[pr('org/r',1),pr('org/r',2,{title:'feat: A new feature'})],stars)
  assert(!first.readme.includes(attribution))
  assert(first.readme.includes('Keep (by design)</div>'))
  assert(first.readme.includes('A new feature; Correct &lt;script&gt; &amp; $value'))
  assert(!first.readme.includes('old wording'))
  assert.equal(updateReadme(first.readme,[pr('org/r',1),pr('org/r',2,{title:'feat: A new feature'})],stars,first.state).readme,first.readme)
})
test('title cleanup removes redundant author and code markup without inventing wording',()=>{
  assert.equal(cleanTitle('feat(app): Add `Verceltics` by @apoorvdarshan'),'Add Verceltics')
  assert.equal(cleanTitle('Add project by @someone-else'),'Add project by @someone-else')
  assert.equal(cleanTitle('Add project by @apoorvdarshan-other'),'Add project by @apoorvdarshan-other')
  const stars={'apoorvdarshan/app':0,'org/r':1}
  const prs=[pr('org/r',1),pr('org/r',2,{title:'fix: Handle retries (by design)'})]
  const first=updateReadme(readme([['org/r']]),prs,stars)
  assert.equal(updateReadme(first.readme,prs,stars,first.state).readme,first.readme)
})
test('website descriptions preserve literal code symbols from escaped PR titles',()=>{
  const r=updateReadme(readme([['org/r']]),[pr('org/r',1),pr('org/r',2,{title:'feat: Add List<T> support'})],{'apoorvdarshan/app':0,'org/r':1})
  const row=r.rows.find(r=>r.repo==='org/r')
  assert.equal(plainText(row.html.slice(row.html.indexOf(' - ')+3)), '2 merged PRs: Add List<T> support; Correct <script> & $value')
  assert.equal(plainText('<img alt="Stars" src="x"> hello <a href="x">world</a>'), 'hello world')
})
