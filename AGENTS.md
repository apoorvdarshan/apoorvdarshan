# Unified GitHub profile, website, and resume

Canonical public repository: apoorvdarshan/apoorvdarshan. Read the relevant
website/AGENTS.md for content/metrics rules. profile and rekisei are archived.

- README.md is the GitHub profile and canonical public project listing.
- website/ contains the Cloudflare site, public resume PDF, and automation.
- resume/template/ preserves the public sample LaTeX template and license.
- resume/ holds the personal LaTeX, verified PDF, build.json and the exact
  download-history snapshots (merged from the former profile-resume-private
  repo, now archived). Never commit credentials or private outreach logs.
- Documents resume source/PDF symlinks point into ~/apoorvdarshan/resume/.
  Preserve them. The local sync job fast-forwards this checkout only when it is
  clean and on main, then verifies the source/PDF pair against build.json.

When asked to add, update, rename, or remove a profile project, update the README,
website, and applicable personal resume entry as one task unless scope is
explicitly narrower. Keep curated ordering, concise one-line descriptions,
verified links/metrics, and the resume header unchanged. Connect, What I Use,
and Agent Setup edits normally affect only README and website.

From the root: npm ci; npm --prefix website ci; npm run sync-profile; inspect
the generated diff; npm run build; commit/push authorized changes; npm run deploy.
Local README and star snapshots are used by default. The existing domain and
Worker identity remain apoorvdarshan.com / apoorv-profile.

For personal resume changes, edit resume/Apoorv_Darshan_Resume.tex, then from website/ run:
PROFILE_RESUME_PATH="$HOME/apoorvdarshan/resume/Apoorv_Darshan_Resume.tex" python3 scripts/automation/build-resume.py
Use a Python environment with the locked automation requirements installed.
Render and inspect affected PDF pages, then commit resume/ source/PDF/build.json
together with website/public/Apoorv_Darshan_Resume.pdf. Never open a PDF viewer
automatically. Documents links then resolve to the updated pair.

The six-hour refresh workflow lives in .github/workflows/refresh-profile.yml.
It checks out only this public repo, refreshes verified metrics, builds the
PDF/site, pushes managed files (including resume/), and deploys.
Preserve failure reporting, secret isolation, source/PDF hash validation, and
local-edit protection. Follow repository protections.

## README Section Structure

The README has these sections in order:
1. **Header** — name, location, badges (the automated **Total downloads**, **Total followers**, **Total stars** and **Total site visits** badges), tagline
2. **Mobile Apps** — Android/iOS apps (HTML format, same `<li>` patterns as Projects)
3. **Games** — games (HTML format, same `<li>` patterns as Projects)
4. **Chrome Extensions** — browser extensions (HTML format, same `<li>` patterns as Projects)
5. **AI & Agents** — AI/agent tooling, MCP servers, skills, automation (HTML `<ul>` of `<li>`)
6. **Apps & Utilities** — native/desktop apps and utilities (HTML `<ul>` of `<li>`)
7. **Web Apps & Tools** — web apps and tools (HTML `<ul>` of `<li>`)
8. **Creative, 3D & Vision** — Blender/3D, gesture and vision experiments (HTML `<ul>` of `<li>`)
9. **Experiments & Fun** — toy UIs, clones, landing pages, games-lite (HTML `<ul>` of `<li>`)
10. **Open Source Contributions** — merged PRs to other repos (HTML format with star badges)
11. **GitHub Activity** — contribution graph
12. **My Agent Setup** — harnesses, workspace, tools, and rules
13. **What I Use** — Hardware + Software shields.io logo tiles (Connect-style); syncs to site `uses` (GitHub + site only — **not** the resume)
14. **Reading** — books I'm reading or have read (HTML `<ul>` of `<li>`); syncs to site `books` (GitHub + site only — **not** the resume)
15. **Resume** — shields.io View/Download badges + Connect Resume badge → https://apoorvdarshan.com/resume
16. **Connect** — shields.io badge links to social profiles
17. **Recognition** — awards and achievements
18. **Philosophy** — quote + random facts

The five AI/Apps/Web/Creative/Experiments headings are top-level peers to **Mobile Apps**, **Games**, and **Chrome Extensions** — there is no longer a **Projects** heading.

## Section Overflow (Show More)

- **Mobile Apps**, **Games**, **Chrome Extensions**, **AI & Agents**, **Apps & Utilities**, **Web Apps & Tools**, **Creative, 3D & Vision**, **Experiments & Fun**, and **Open Source Contributions** show only the first **10 items**
- Items beyond 10 go inside a `<details><summary>Show More</summary>...</details>` collapsible block
- Inside "Show More", entries use `<div>&bull; ...</div>` format (not markdown or `<li>`)

## Adding New Items — Placement Rules

| Section | Default position |
|---------|-----------------|
| Mobile Apps / Games / Chrome Extensions / AI & Agents / Apps & Utilities / Web Apps & Tools / Creative, 3D & Vision / Experiments & Fun | **Top of the category** unless the user says otherwise. If no category is given, pick the best fit. |
| Open Source | **By star count** (descending). Fetch stars: `gh api repos/OWNER/REPO --jq '.stargazers_count'` |

When a new top item pushes a section past 10 `<li>` entries, move the last `<li>` into the top of its **Show More** block as a `<div>&bull; ...</div>`.

## Reading

- Newest first: add a new book at the top, so the list runs in descending chronological order.
- The book being read carries `<em>(currently reading)</em>` and stays at the top. When it is finished, replace that tag with the finish month and year, e.g. `<em>(Dec 2026)</em>` — the finish date, not the start date.
- Finished books show only their finish date; never a `(read)` tag.
- Format: `<li><strong><a href="URL">Title</a></strong> <em>(status or date)</em> - Author</li>`, linking to a verified page for the book.

## Profile Update Star Audit

- Whenever the user says **update profile** (or asks for any GitHub profile content change), audit every GitHub-hosted entry in **Mobile Apps**, **Games**, **Chrome Extensions**, and the project sections (**AI & Agents**, **Apps & Utilities**, **Web Apps & Tools**, **Creative, 3D & Vision**, **Experiments & Fun**) — not only the item being edited.
- Fetch each repository's current star count with `gh api repos/OWNER/REPO --jq '.stargazers_count'`.
- For own projects, if the count is **5 or greater**, ensure the entry includes this live badge immediately after the linked project name:
  ```html
  <img alt="Stars" src="https://github-star-badge.apoorvdarshan.com/api/stars?repo=OWNER/REPO&amp;v=4">
  ```
- The star badge is GitHub's star yellow (`#e3b341`, dark count text), drawn by `star-badge-worker/`. When its look changes, bump `v=` in every star URL (README and `profile-core.mjs`) so GitHub's image cache fetches the new one.
- For own projects, if the count is **below 5**, do not show a star badge; remove any stale badge already present.
- Closed-source and non-GitHub entries do not receive GitHub star badges.
- Before finishing, verify that every own-project entry with 5+ stars has a badge and every own-project entry below 5 has none.

## Download counts

- The current App Store Connect snapshot is `resume/ios-downloads.json`, also linked from `~/Documents/asc_downloads.json`. The cloud checker updates the six configured iOS apps once per UTC day; see `~/apoorvdarshan/website/scripts/automation/README.md`. Marketing download figures use **first-time** downloads only (not all-events totals that include auto/manual updates).
- **Fud AI** combines automated ASC first-time downloads with daily verified Google Play first-time installs from `resume/android-downloads.json`. Never substitute the all-events total. Exact download history is published in `resume/`; badges round down.
- In this README, show download counts as **maroon/blood-red flat-square tiles** beside the star badges (or right after `</strong>` / status if no stars). Automated iOS and npm badges use the site's Cloudflare Worker directly, e.g. `<img alt="Downloads: 9K+" src="https://apoorvdarshan.com/badges/downloads/v1/9K%2B.svg">` (encode `+` as `%2B`, color `8B1A1A`). Preserve these URLs in automation; other curated download badges may retain Shields URLs.
- Website projects get green (`0D7C37`) **`Visitors: N`** tiles from the same Worker (`/badges/visitors/v2/<encoded-label>.svg`). App projects, whose README entry has a download tile, get green **`Site visits: N`** tiles instead (`/badges/site-visits/v1/<encoded-label>.svg`), so their website count is never read as app users. Both are written only by `visitor_counts.py`, which picks the kind from the entry (a project that gains or loses a download tile switches), and shown only from **50**; the site renders plain `{count} visitors` or `{count} site visits` text in the same quiet group as ★ and ↓ (one middle dot between counts) and the résumé heading gets `$|$ {\small N visitors}` (or `N site visits`). Never hand-edit them.
- The résumé is black and white: no `\textcolor` or coloured text anywhere. `build-resume.py` refuses a source with colour.
- The résumé is ATS-friendly: one column in reading order, no layout tables, and counts in words, not icons (`{\small 600 stars $|$ 20K+ downloads}`, `{\small 4K+ site visits}`). The updaters still read the old `$\bigstar# Unified GitHub profile, website, and resume

Canonical public repository: apoorvdarshan/apoorvdarshan. Read the relevant
website/AGENTS.md for content/metrics rules. profile and rekisei are archived.

- README.md is the GitHub profile and canonical public project listing.
- website/ contains the Cloudflare site, public resume PDF, and automation.
- resume/template/ preserves the public sample LaTeX template and license.
- resume/ holds the personal LaTeX, verified PDF, build.json and the exact
  download-history snapshots (merged from the former profile-resume-private
  repo, now archived). Never commit credentials or private outreach logs.
- Documents resume source/PDF symlinks point into ~/apoorvdarshan/resume/.
  Preserve them. The local sync job fast-forwards this checkout only when it is
  clean and on main, then verifies the source/PDF pair against build.json.

When asked to add, update, rename, or remove a profile project, update the README,
website, and applicable personal resume entry as one task unless scope is
explicitly narrower. Keep curated ordering, concise one-line descriptions,
verified links/metrics, and the resume header unchanged. Connect, What I Use,
and Agent Setup edits normally affect only README and website.

From the root: npm ci; npm --prefix website ci; npm run sync-profile; inspect
the generated diff; npm run build; commit/push authorized changes; npm run deploy.
Local README and star snapshots are used by default. The existing domain and
Worker identity remain apoorvdarshan.com / apoorv-profile.

For personal resume changes, edit resume/Apoorv_Darshan_Resume.tex, then from website/ run:
PROFILE_RESUME_PATH="$HOME/apoorvdarshan/resume/Apoorv_Darshan_Resume.tex" python3 scripts/automation/build-resume.py
Use a Python environment with the locked automation requirements installed.
Render and inspect affected PDF pages, then commit resume/ source/PDF/build.json
together with website/public/Apoorv_Darshan_Resume.pdf. Never open a PDF viewer
automatically. Documents links then resolve to the updated pair.

The six-hour refresh workflow lives in .github/workflows/refresh-profile.yml.
It checks out only this public repo, refreshes verified metrics, builds the
PDF/site, pushes managed files (including resume/), and deploys.
Preserve failure reporting, secret isolation, source/PDF hash validation, and
local-edit protection. Follow repository protections.

## README Section Structure

The README has these sections in order:
1. **Header** — name, location, badges (the automated **Total downloads**, **Total followers**, **Total stars** and **Total site visits** badges), tagline
2. **Mobile Apps** — Android/iOS apps (HTML format, same `<li>` patterns as Projects)
3. **Games** — games (HTML format, same `<li>` patterns as Projects)
4. **Chrome Extensions** — browser extensions (HTML format, same `<li>` patterns as Projects)
5. **AI & Agents** — AI/agent tooling, MCP servers, skills, automation (HTML `<ul>` of `<li>`)
6. **Apps & Utilities** — native/desktop apps and utilities (HTML `<ul>` of `<li>`)
7. **Web Apps & Tools** — web apps and tools (HTML `<ul>` of `<li>`)
8. **Creative, 3D & Vision** — Blender/3D, gesture and vision experiments (HTML `<ul>` of `<li>`)
9. **Experiments & Fun** — toy UIs, clones, landing pages, games-lite (HTML `<ul>` of `<li>`)
10. **Open Source Contributions** — merged PRs to other repos (HTML format with star badges)
11. **GitHub Activity** — contribution graph
12. **My Agent Setup** — harnesses, workspace, tools, and rules
13. **What I Use** — Hardware + Software shields.io logo tiles (Connect-style); syncs to site `uses` (GitHub + site only — **not** the resume)
14. **Reading** — books I'm reading or have read (HTML `<ul>` of `<li>`); syncs to site `books` (GitHub + site only — **not** the resume)
15. **Resume** — shields.io View/Download badges + Connect Resume badge → https://apoorvdarshan.com/resume
16. **Connect** — shields.io badge links to social profiles
17. **Recognition** — awards and achievements
18. **Philosophy** — quote + random facts

The five AI/Apps/Web/Creative/Experiments headings are top-level peers to **Mobile Apps**, **Games**, and **Chrome Extensions** — there is no longer a **Projects** heading.

## Section Overflow (Show More)

- **Mobile Apps**, **Games**, **Chrome Extensions**, **AI & Agents**, **Apps & Utilities**, **Web Apps & Tools**, **Creative, 3D & Vision**, **Experiments & Fun**, and **Open Source Contributions** show only the first **10 items**
- Items beyond 10 go inside a `<details><summary>Show More</summary>...</details>` collapsible block
- Inside "Show More", entries use `<div>&bull; ...</div>` format (not markdown or `<li>`)

## Adding New Items — Placement Rules

| Section | Default position |
|---------|-----------------|
| Mobile Apps / Games / Chrome Extensions / AI & Agents / Apps & Utilities / Web Apps & Tools / Creative, 3D & Vision / Experiments & Fun | **Top of the category** unless the user says otherwise. If no category is given, pick the best fit. |
| Open Source | **By star count** (descending). Fetch stars: `gh api repos/OWNER/REPO --jq '.stargazers_count'` |

When a new top item pushes a section past 10 `<li>` entries, move the last `<li>` into the top of its **Show More** block as a `<div>&bull; ...</div>`.

## Reading

- Newest first: add a new book at the top, so the list runs in descending chronological order.
- The book being read carries `<em>(currently reading)</em>` and stays at the top. When it is finished, replace that tag with the finish month and year, e.g. `<em>(Dec 2026)</em>` — the finish date, not the start date.
- Finished books show only their finish date; never a `(read)` tag.
- Format: `<li><strong><a href="URL">Title</a></strong> <em>(status or date)</em> - Author</li>`, linking to a verified page for the book.

## Profile Update Star Audit

- Whenever the user says **update profile** (or asks for any GitHub profile content change), audit every GitHub-hosted entry in **Mobile Apps**, **Games**, **Chrome Extensions**, and the project sections (**AI & Agents**, **Apps & Utilities**, **Web Apps & Tools**, **Creative, 3D & Vision**, **Experiments & Fun**) — not only the item being edited.
- Fetch each repository's current star count with `gh api repos/OWNER/REPO --jq '.stargazers_count'`.
- For own projects, if the count is **5 or greater**, ensure the entry includes this live badge immediately after the linked project name:
  ```html
  <img alt="Stars" src="https://github-star-badge.apoorvdarshan.com/api/stars?repo=OWNER/REPO&amp;v=4">
  ```
- The star badge is GitHub's star yellow (`#e3b341`, dark count text), drawn by `star-badge-worker/`. When its look changes, bump `v=` in every star URL (README and `profile-core.mjs`) so GitHub's image cache fetches the new one.
- For own projects, if the count is **below 5**, do not show a star badge; remove any stale badge already present.
- Closed-source and non-GitHub entries do not receive GitHub star badges.
- Before finishing, verify that every own-project entry with 5+ stars has a badge and every own-project entry below 5 has none.

## Download counts

- The current App Store Connect snapshot is `resume/ios-downloads.json`, also linked from `~/Documents/asc_downloads.json`. The cloud checker updates the six configured iOS apps once per UTC day; see `~/apoorvdarshan/website/scripts/automation/README.md`. Marketing download figures use **first-time** downloads only (not all-events totals that include auto/manual updates).
- **Fud AI** combines automated ASC first-time downloads with daily verified Google Play first-time installs from `resume/android-downloads.json`. Never substitute the all-events total. Exact download history is published in `resume/`; badges round down.
- In this README, show download counts as **maroon/blood-red flat-square tiles** beside the star badges (or right after `</strong>` / status if no stars). Automated iOS and npm badges use the site's Cloudflare Worker directly, e.g. `<img alt="Downloads: 9K+" src="https://apoorvdarshan.com/badges/downloads/v1/9K%2B.svg">` (encode `+` as `%2B`, color `8B1A1A`). Preserve these URLs in automation; other curated download badges may retain Shields URLs.
- Website projects get green (`0D7C37`) **`Visitors: N`** tiles from the same Worker (`/badges/visitors/v2/<encoded-label>.svg`). App projects, whose README entry has a download tile, get green **`Site visits: N`** tiles instead (`/badges/site-visits/v1/<encoded-label>.svg`), so their website count is never read as app users. Both are written only by `visitor_counts.py`, which picks the kind from the entry (a project that gains or loses a download tile switches), and shown only from **50**; the site renders plain `{count} visitors` or `{count} site visits` text in the same quiet group as ★ and ↓ (one middle dot between counts) and the résumé heading gets `$|$ {\small N visitors}` (or `N site visits`). Never hand-edit them.
/`$\downarrow# Unified GitHub profile, website, and resume

Canonical public repository: apoorvdarshan/apoorvdarshan. Read the relevant
website/AGENTS.md for content/metrics rules. profile and rekisei are archived.

- README.md is the GitHub profile and canonical public project listing.
- website/ contains the Cloudflare site, public resume PDF, and automation.
- resume/template/ preserves the public sample LaTeX template and license.
- resume/ holds the personal LaTeX, verified PDF, build.json and the exact
  download-history snapshots (merged from the former profile-resume-private
  repo, now archived). Never commit credentials or private outreach logs.
- Documents resume source/PDF symlinks point into ~/apoorvdarshan/resume/.
  Preserve them. The local sync job fast-forwards this checkout only when it is
  clean and on main, then verifies the source/PDF pair against build.json.

When asked to add, update, rename, or remove a profile project, update the README,
website, and applicable personal resume entry as one task unless scope is
explicitly narrower. Keep curated ordering, concise one-line descriptions,
verified links/metrics, and the resume header unchanged. Connect, What I Use,
and Agent Setup edits normally affect only README and website.

From the root: npm ci; npm --prefix website ci; npm run sync-profile; inspect
the generated diff; npm run build; commit/push authorized changes; npm run deploy.
Local README and star snapshots are used by default. The existing domain and
Worker identity remain apoorvdarshan.com / apoorv-profile.

For personal resume changes, edit resume/Apoorv_Darshan_Resume.tex, then from website/ run:
PROFILE_RESUME_PATH="$HOME/apoorvdarshan/resume/Apoorv_Darshan_Resume.tex" python3 scripts/automation/build-resume.py
Use a Python environment with the locked automation requirements installed.
Render and inspect affected PDF pages, then commit resume/ source/PDF/build.json
together with website/public/Apoorv_Darshan_Resume.pdf. Never open a PDF viewer
automatically. Documents links then resolve to the updated pair.

The six-hour refresh workflow lives in .github/workflows/refresh-profile.yml.
It checks out only this public repo, refreshes verified metrics, builds the
PDF/site, pushes managed files (including resume/), and deploys.
Preserve failure reporting, secret isolation, source/PDF hash validation, and
local-edit protection. Follow repository protections.

## README Section Structure

The README has these sections in order:
1. **Header** — name, location, badges (the automated **Total downloads**, **Total followers**, **Total stars** and **Total site visits** badges), tagline
2. **Mobile Apps** — Android/iOS apps (HTML format, same `<li>` patterns as Projects)
3. **Games** — games (HTML format, same `<li>` patterns as Projects)
4. **Chrome Extensions** — browser extensions (HTML format, same `<li>` patterns as Projects)
5. **AI & Agents** — AI/agent tooling, MCP servers, skills, automation (HTML `<ul>` of `<li>`)
6. **Apps & Utilities** — native/desktop apps and utilities (HTML `<ul>` of `<li>`)
7. **Web Apps & Tools** — web apps and tools (HTML `<ul>` of `<li>`)
8. **Creative, 3D & Vision** — Blender/3D, gesture and vision experiments (HTML `<ul>` of `<li>`)
9. **Experiments & Fun** — toy UIs, clones, landing pages, games-lite (HTML `<ul>` of `<li>`)
10. **Open Source Contributions** — merged PRs to other repos (HTML format with star badges)
11. **GitHub Activity** — contribution graph
12. **My Agent Setup** — harnesses, workspace, tools, and rules
13. **What I Use** — Hardware + Software shields.io logo tiles (Connect-style); syncs to site `uses` (GitHub + site only — **not** the resume)
14. **Reading** — books I'm reading or have read (HTML `<ul>` of `<li>`); syncs to site `books` (GitHub + site only — **not** the resume)
15. **Resume** — shields.io View/Download badges + Connect Resume badge → https://apoorvdarshan.com/resume
16. **Connect** — shields.io badge links to social profiles
17. **Recognition** — awards and achievements
18. **Philosophy** — quote + random facts

The five AI/Apps/Web/Creative/Experiments headings are top-level peers to **Mobile Apps**, **Games**, and **Chrome Extensions** — there is no longer a **Projects** heading.

## Section Overflow (Show More)

- **Mobile Apps**, **Games**, **Chrome Extensions**, **AI & Agents**, **Apps & Utilities**, **Web Apps & Tools**, **Creative, 3D & Vision**, **Experiments & Fun**, and **Open Source Contributions** show only the first **10 items**
- Items beyond 10 go inside a `<details><summary>Show More</summary>...</details>` collapsible block
- Inside "Show More", entries use `<div>&bull; ...</div>` format (not markdown or `<li>`)

## Adding New Items — Placement Rules

| Section | Default position |
|---------|-----------------|
| Mobile Apps / Games / Chrome Extensions / AI & Agents / Apps & Utilities / Web Apps & Tools / Creative, 3D & Vision / Experiments & Fun | **Top of the category** unless the user says otherwise. If no category is given, pick the best fit. |
| Open Source | **By star count** (descending). Fetch stars: `gh api repos/OWNER/REPO --jq '.stargazers_count'` |

When a new top item pushes a section past 10 `<li>` entries, move the last `<li>` into the top of its **Show More** block as a `<div>&bull; ...</div>`.

## Reading

- Newest first: add a new book at the top, so the list runs in descending chronological order.
- The book being read carries `<em>(currently reading)</em>` and stays at the top. When it is finished, replace that tag with the finish month and year, e.g. `<em>(Dec 2026)</em>` — the finish date, not the start date.
- Finished books show only their finish date; never a `(read)` tag.
- Format: `<li><strong><a href="URL">Title</a></strong> <em>(status or date)</em> - Author</li>`, linking to a verified page for the book.

## Profile Update Star Audit

- Whenever the user says **update profile** (or asks for any GitHub profile content change), audit every GitHub-hosted entry in **Mobile Apps**, **Games**, **Chrome Extensions**, and the project sections (**AI & Agents**, **Apps & Utilities**, **Web Apps & Tools**, **Creative, 3D & Vision**, **Experiments & Fun**) — not only the item being edited.
- Fetch each repository's current star count with `gh api repos/OWNER/REPO --jq '.stargazers_count'`.
- For own projects, if the count is **5 or greater**, ensure the entry includes this live badge immediately after the linked project name:
  ```html
  <img alt="Stars" src="https://github-star-badge.apoorvdarshan.com/api/stars?repo=OWNER/REPO&amp;v=4">
  ```
- The star badge is GitHub's star yellow (`#e3b341`, dark count text), drawn by `star-badge-worker/`. When its look changes, bump `v=` in every star URL (README and `profile-core.mjs`) so GitHub's image cache fetches the new one.
- For own projects, if the count is **below 5**, do not show a star badge; remove any stale badge already present.
- Closed-source and non-GitHub entries do not receive GitHub star badges.
- Before finishing, verify that every own-project entry with 5+ stars has a badge and every own-project entry below 5 has none.

## Download counts

- The current App Store Connect snapshot is `resume/ios-downloads.json`, also linked from `~/Documents/asc_downloads.json`. The cloud checker updates the six configured iOS apps once per UTC day; see `~/apoorvdarshan/website/scripts/automation/README.md`. Marketing download figures use **first-time** downloads only (not all-events totals that include auto/manual updates).
- **Fud AI** combines automated ASC first-time downloads with daily verified Google Play first-time installs from `resume/android-downloads.json`. Never substitute the all-events total. Exact download history is published in `resume/`; badges round down.
- In this README, show download counts as **maroon/blood-red flat-square tiles** beside the star badges (or right after `</strong>` / status if no stars). Automated iOS and npm badges use the site's Cloudflare Worker directly, e.g. `<img alt="Downloads: 9K+" src="https://apoorvdarshan.com/badges/downloads/v1/9K%2B.svg">` (encode `+` as `%2B`, color `8B1A1A`). Preserve these URLs in automation; other curated download badges may retain Shields URLs.
- Website projects get green (`0D7C37`) **`Visitors: N`** tiles from the same Worker (`/badges/visitors/v2/<encoded-label>.svg`). App projects, whose README entry has a download tile, get green **`Site visits: N`** tiles instead (`/badges/site-visits/v1/<encoded-label>.svg`), so their website count is never read as app users. Both are written only by `visitor_counts.py`, which picks the kind from the entry (a project that gains or loses a download tile switches), and shown only from **50**; the site renders plain `{count} visitors` or `{count} site visits` text in the same quiet group as ★ and ↓ (one middle dot between counts) and the résumé heading gets `$|$ {\small N visitors}` (or `N site visits`). Never hand-edit them.
 forms and rewrite them in words. Sections are Education, Experience, Summary, Projects (category groups via `\resumeCategory`), Open Source and Honors & Awards; the contact line shows each link as visible text. It builds with XeTeX (Tectonic) and an OpenType font with f-ligatures off, so `pdftotext` gives plain Unicode.
- The README header totals come from the same Worker and wear their tiles' colors: **Total downloads** maroon (`8B1A1A`, `/badges/total-downloads/v2/`), **Total stars** the star badge's GitHub yellow (`e3b341`, dark `333` count, `/badges/total-stars/v3/`), **Total site visits** green (`0D7C37`, `/badges/total-site-visits/v1/`) and **Total followers** GitHub blue (`1F6FEB`, white text, `/badges/total-followers/v3/`), as no tile matches it. Each updater script writes its current URL and replaces older versions. When a badge's look changes, raise the kind's `version` in `website/src/worker/download-badge.js` and deploy it first (an older Worker answers the new version with 404, so GitHub's image cache never stores the old look under it), then move the script, its tests and the README to the new version. Every badge kind needs a `run_worker_first` entry in `website/wrangler.jsonc`, or the static site answers its URL with HTML; `download-badge.test.mjs` checks this.
- Chrome Web Store extensions use the same maroon **`Downloads: N`** tiles, showing lifetime store installs from the publisher-only Chrome Web Store metrics API (`queryMetrics`, sum of daily `installs`, uninstalls not subtracted, automated installs included). The refresh workflow reads it through the `profile-automation` workload identity pool impersonating `chrome-store-publisher@apoorv-chrome-store-publisher` with the read-only `chromewebstore.readonly` scope. Public user counts are no longer shown (the owner's choice, 2026-12-15).
- Do **not** keep trailing `(Nk+ downloads)` parentheticals in README descriptions once download badges exist — the profile site parses `alt="Downloads: …"` and renders plain `↓` text beside ★ (same look as `.star-count`, not a maroon pill).

- npm counts are lifetime package downloads from publication through the latest completed reporting date, including repeat/CI downloads. Six packages are explicitly mapped in `~/apoorvdarshan/website/scripts/automation/npm-downloads.json`; audit totals and source URLs live in `profile-automation/npm-downloads.json`. No npm key or 2FA bypass is needed. The final distribution step combines npm with configured stable GitHub asset download events; do not add Homebrew again when its cask uses those same assets.

- itch.io game downloads (currently Last Bus to Bellwick) refresh daily from the account's own `my-games` API listing, using the `ITCH_API_KEY` Actions secret in a header. The total covers every file on the page, including the free demo. Games are mapped in `~/apoorvdarshan/website/scripts/automation/itch-downloads.json`; the audit snapshot is `profile-automation/itch-downloads.json`.

- Android reporting uses a dedicated read-only service account with GitHub OIDC, covering current/future Play Console apps without per-app keys. Only configured packages are read or saved; explicitly validate lifetime history/metric and map a production app before adding it. Sum Daily User Installs once per overview date; never use the zero-filled legacy Total User Installs column or add device/country dimensions. Preserve old verified counts on failure. See `~/apoorvdarshan/website/scripts/automation/README.md`.

## Description Length

- Keep each complete project entry—name, badges, separator, and description—on one rendered line at normal desktop width (GitHub README profile view and apoorvdarshan.com). Preserve project names and section headings; shorten only the description to fit the remaining space. Remove redundant wording.
- On apoorvdarshan.com, desktop list rows also use CSS ellipsis as a backstop (`white-space: nowrap; overflow: hidden; text-overflow: ellipsis`) — still shorten the source text; do not rely on clipping alone.


## Formatting Patterns

For projects with a private repository, put `(closed source)` immediately after
the project name in the profile README. Link the name to the project's verified
public website when available. Otherwise, leave the name unlinked. Use the same
label and destination in the mirrored portfolio and applicable résumé entry.

### Project sections (HTML, inside `<ul>`)
**AI & Agents**, **Apps & Utilities**, **Web Apps & Tools**, **Creative, 3D & Vision**, and **Experiments & Fun** are top-level `##` sections (peers to Mobile Apps/Games/Chrome Extensions); first 10 as `<li>`, rest inside `<details>` as `<div>&bull; ...`:
```html
<li>EMOJI <strong><a href="URL">name</a></strong> - description</li>
<li>EMOJI <strong><a href="URL">name</a></strong> <em>(closed source)</em> - description</li>
<li>EMOJI <strong>name</strong> <em>(closed source)</em> - description</li>  <!-- private, no link -->
<li>EMOJI <strong><a href="URL">name</a></strong> <img alt="Stars" src="..."> - description</li>  <!-- with star badge -->
```

### Open Source Contributions (HTML, inside `<ul>`)
Top 10 as `<li>`, rest inside `<details>` as `<div>&bull; ...`:
```html
<li>EMOJI <strong><a href="PR-URL">repo-name</a></strong> <img alt="Stars" src="https://img.shields.io/github/stars/OWNER/REPO?v=2&amp;style=flat-square&amp;label=%E2%98%85&amp;color=e3b341"> - description</li>
```
For multiple PRs to same repo, link to author's PR list and say "N merged PRs: ...".

### Connect Section (shields.io badges)
```
[![Name](https://img.shields.io/badge/-Name-COLOR?style=flat-square&logo=LOGO&logoColor=white)](URL)
```

## Commit Rules

- Always commit and push after every change — do not batch or wait to be asked
- Automatic profile refresh commits credit `github-actions[bot]` as co-author.
- Automatic profile refresh commits use Apoorv Darshan as both author and committer with `90602809+apoorvdarshan@users.noreply.github.com`, signed with the dedicated `PROFILE_COMMIT_SIGNING_KEY` Actions secret. The registered public key is `.github/profile-signing.pub`. Commit only when managed files change. Keep signing optional with visible workflow warnings if unavailable; the user does not want unsigned pushes blocked. Do not enable a required-signatures branch rule.
- Keep commit messages concise (one line)

## Merge checks and automation

- Check merged PRs only for `apoorvdarshan`. Use only this account for contribution discovery and future merge-check automation.
- `.github/workflows/refresh-profile.yml` runs every six hours or manually, commits directly without review PRs, and deploys the website after validation. Implementation lives in `website/scripts/automation/`; verified public data lives in `profile-automation/contributions.json` here.
- Preserve personal-project prose and authored-commit credits. New merged contribution repositories get shortened PR titles; multi-PR repositories refresh their descriptions from the newest 2–3 distinct PR titles (by merge time), shortened to the one-line limit. Keep total merged counts and linked attribution, and mirror generated descriptions into the resume. OSS sorts by current stars. Personal project order remains editorial. The six configured iOS download badges update daily from ASC, Fud AI Android from authenticated Google Play overview reports, and six npm package totals through the public npm API; configured Chrome Web Store user badges refresh daily.
- The same run updates/reorders resume OSS, rebuilds and validates its PDF, and publishes both existing resume URLs. Personal source/PDF/build manifest live in `resume/`; commit manual edits there so the next cloud run preserves them. The Mac sync keeps dated backups and refuses to overwrite local edits.

- `distribution_counts.py` runs after mobile/npm/PyPI refresh: explicitly mapped release repositories and two Chrome Web Store items (installs from the publisher metrics API). GitHub assets are allowlisted (no checksums, signatures, AABs, drafts or prereleases), paginated and summed once per asset. Combined download events are not unique installs; Fud AI and Verceltics add APK events to their unchanged first-time store subtotals, and store-release adds its GitHub wheel/sdist downloads to its PyPI total. Homebrew casks for TetherShot, Browser Cookie Bridge and Coincide use GitHub assets: never sum those installs again. Coincide counts only Mac DMG/ZIP assets of stable `v…` releases (its `ios-v…` App Store releases have no assets) plus `coincide-mail` on npm. Chrome installs are a separate lifetime metric. Public audit: `profile-automation/distribution-counts.json`. Failed sources keep their previous verified snapshot; missing first snapshots leave existing copy untouched and fail the health check. Newest YouTube Search and Streaming Indian Filter have no store listings or release assets; do not invent counts.

- `total_downloads.py` runs after every download step. It adds the exact count behind each README download tile, reading the per-source snapshots in workflow order so a combined count replaces the subtotal it includes (each project counts once), and checks every tile's label against its count before writing. It refreshes the header **Total downloads** badge (`/badges/total-downloads/v2/<label>.svg`, linked to the audit `profile-automation/total-downloads.json`), the résumé's Highlights line (outside the fixed header) and, through the README, the site intro. The total is download events and store installs, not unique users. A mismatch keeps the previous total and marks the run incomplete.

- `visitor_counts.py` runs after the totals. It reads each website's own visit counter (the shared `visit-counter/` Worker at `https://visits.apoorvdarshan.com/v1`, plus the counters built into eclipse-toggle and billionaire-smash; sites listed in `website/scripts/automation/visitor-sites.json`, every unarchived project website on the profile) and refreshes the project tiles and the README header's green **Total site visits** badge (`/badges/total-site-visits/v1/<label>.svg`, linked to the audit `profile-automation/visitor-counts.json`): every site on the shared counter, those without a profile entry included, plus the two built-in counters. The same run writes that total to the résumé's Highlights line (`N total site visits`), and the site intro reads it from the README beside the other totals, so the README, site and résumé always show the same figure; if any of the three can't be written, none is. Each shared-counter site starts from its visits before the counter (`SITES` in `visit-counter/src/index.js`): Google Search clicks before 2026-09-17 plus the larger of Cloudflare Web Analytics visits and Google Search clicks since then (GitHub Pages sites: Google Search clicks only). healthcare-dashboard and sidebar-menu-panel count toward the total but have no profile entry, so no tile; a closed-source project (Last Bus to Bellwick) is matched by the website its README entry links. A failed or falling reading keeps the last count.

- Chrome install badges use `/badges/downloads/v1/<encoded-label>.svg` like other downloads; never restore Shields URLs.

- Own projects (`apoorvdarshan/*`) show stars only at **5 or more** across README, site and resume. Keep exact counts in the audit snapshot even when hidden. External OSS contribution star display and descending sorting stay unchanged. The updater must preserve this threshold on every refresh.
