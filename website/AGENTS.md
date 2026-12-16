# Profile site — AGENTS.md

Guidance for agents working on `apoorvdarshan/apoorvdarshan` (https://apoorvdarshan.com): a Vite React SPA on Cloudflare Workers static assets, with a small Worker for `/resume`.

## Resume public download

- Canonical share URL: `https://apoorvdarshan.com/resume` (serves the PDF; downloads/views as `Apoorv_Darshan_Resume.pdf`).
- Source file in this repo: `public/Apoorv_Darshan_Resume.pdf` (fallback also at `/Apoorv_Darshan_Resume.pdf` after build).
- After every manual resume rebuild: copy the compiled PDF into `public/Apoorv_Darshan_Resume.pdf`, commit, push, and `npm run deploy` so GitHub + site View/Download stay current.
- Keep site header / Resume section links pointing at `/resume`. Do **not** put a Resume badge in Connect (Resume has its own section).

## Other content

- Automatic profile refresh runs every six hours from `apoorvdarshan/apoorvdarshan/.github/workflows/refresh-profile.yml`, using this repo's `scripts/automation/`. It updates verified merges/stars for `apoorvdarshan` only, commits directly, rebuilds the resume, syncs this site, and deploys to Cloudflare. No review PR or AI service. See `scripts/automation/README.md` for operations.
- For manual resume edits, commit the verified source, PDF and `build.json` in the root `resume/` folder together with `public/Apoorv_Darshan_Resume.pdf`. Local Documents links follow `~/apoorvdarshan/resume/`, which the sync job fast-forwards at login and every six hours while the Mac is awake (only when the checkout is clean and on `main`).
- Preserve curated project order, personal-project descriptions, and the resume header. Configured iOS counts update daily from ASC, Android counts from authenticated Google Play reports, and npm counts from the public npm API; configured Chrome Web Store install counts refresh daily from the publisher metrics API. Only OSS entries sort by stars automatically. Multi-PR OSS descriptions refresh from the newest 2–3 distinct merged PR titles within the one-line limit, retaining cumulative counts and linked attribution; mirror generated descriptions into the resume.
- Preserve the Documents resume symlinks to `~/apoorvdarshan/resume/`. Background sync updates that checkout; backups live in `~/.local/share/profile-automation/resume-backups` (linked from Documents). Do not make background Python access the protected Documents folder.

- GitHub profile README syncs into `src/profileData.generated.json` via `scripts/sync-profile-readme.mjs` on build/dev. Cloudflare Workers `prebuild` re-runs that sync so a redeploy picks up the current README.
- `## What I Use` `### Hardware` / `### Software` shields.io logo tiles on GitHub README; sync → `uses.hardware` / `uses.software` (`name`, `badgeUrl`, `url`). **Site renders text links like Connect** (not badge images). Never the resume.
- LinkedIn experience/education are hand-maintained in `src/linkedinExperience.js` and `src/linkedinEducation.js`.

## Download counts (ASC)

- Current snapshot: `~/apoorvdarshan/resume/ios-downloads.json`, linked from `~/Documents/asc_downloads.json`. `scripts/automation/ios_downloads.py` refreshes the six configured iOS apps once per UTC day, then updates the README/resume before site/PDF builds. See the automation README for the reporting key, historical baseline, deduplication and recovery rules.
- For badges/copy use **first-time** downloads, never the all-events `total` (updates inflate all-events totals).
- Site/resume **Fud AI** and **Verceltics** = ASC lifetime first-time downloads + the latest verified Android first-time installs from `resume/android-downloads.json`, refreshed daily from Google Play reports (`android_package` in `ios-downloads.json`). Round badges down; do not use the ASC all-events total.
- GitHub README uses maroon download tiles (`alt="Downloads: N"`); managed iOS and npm badges are served directly by the Cloudflare Worker at `/badges/downloads/v1/<encoded-label>.svg`, without Shields/API calls on image load. Preserve that URL in the updater. The site sync parses the alt text (fallback: trailing `(Nk+ downloads)`) into a `downloads` field and renders plain `↓ {count}` text beside ★ — same `.star-count` look (secondary color), **not** a maroon pill/tile.
- Website projects get green (`0D7C37`) **`Visitors: N`** tiles from the same Worker (`/badges/visitors/v2/<encoded-label>.svg`). App projects, whose README entry has a download tile, get green **`Site visits: N`** tiles instead (`/badges/site-visits/v1/<encoded-label>.svg`), so their website count is never read as app users. Both are written only by `visitor_counts.py`, which picks the kind from the entry (a project that gains or loses a download tile switches), and shown only from **50**; the site renders plain `{count} visitors` or `{count} site visits` text in the same quiet group as ★ and ↓ (one middle dot between counts) and the résumé heading gets `$|$ {\small N visitors}` (or `N site visits`). Never hand-edit them.
- The résumé is black and white: no `\textcolor` or coloured text anywhere. `build-resume.py` refuses a source with colour.
- The résumé is ATS-friendly: one column in reading order, no layout tables, and counts in words, not icons (`{\small 600 stars $|$ 20K+ downloads}`, `{\small 4K+ site visits}`). The updaters still read the old `$\bigstar# Profile site — AGENTS.md

Guidance for agents working on `apoorvdarshan/apoorvdarshan` (https://apoorvdarshan.com): a Vite React SPA on Cloudflare Workers static assets, with a small Worker for `/resume`.

## Resume public download

- Canonical share URL: `https://apoorvdarshan.com/resume` (serves the PDF; downloads/views as `Apoorv_Darshan_Resume.pdf`).
- Source file in this repo: `public/Apoorv_Darshan_Resume.pdf` (fallback also at `/Apoorv_Darshan_Resume.pdf` after build).
- After every manual resume rebuild: copy the compiled PDF into `public/Apoorv_Darshan_Resume.pdf`, commit, push, and `npm run deploy` so GitHub + site View/Download stay current.
- Keep site header / Resume section links pointing at `/resume`. Do **not** put a Resume badge in Connect (Resume has its own section).

## Other content

- Automatic profile refresh runs every six hours from `apoorvdarshan/apoorvdarshan/.github/workflows/refresh-profile.yml`, using this repo's `scripts/automation/`. It updates verified merges/stars for `apoorvdarshan` only, commits directly, rebuilds the resume, syncs this site, and deploys to Cloudflare. No review PR or AI service. See `scripts/automation/README.md` for operations.
- For manual resume edits, commit the verified source, PDF and `build.json` in the root `resume/` folder together with `public/Apoorv_Darshan_Resume.pdf`. Local Documents links follow `~/apoorvdarshan/resume/`, which the sync job fast-forwards at login and every six hours while the Mac is awake (only when the checkout is clean and on `main`).
- Preserve curated project order, personal-project descriptions, and the resume header. Configured iOS counts update daily from ASC, Android counts from authenticated Google Play reports, and npm counts from the public npm API; configured Chrome Web Store install counts refresh daily from the publisher metrics API. Only OSS entries sort by stars automatically. Multi-PR OSS descriptions refresh from the newest 2–3 distinct merged PR titles within the one-line limit, retaining cumulative counts and linked attribution; mirror generated descriptions into the resume.
- Preserve the Documents resume symlinks to `~/apoorvdarshan/resume/`. Background sync updates that checkout; backups live in `~/.local/share/profile-automation/resume-backups` (linked from Documents). Do not make background Python access the protected Documents folder.

- GitHub profile README syncs into `src/profileData.generated.json` via `scripts/sync-profile-readme.mjs` on build/dev. Cloudflare Workers `prebuild` re-runs that sync so a redeploy picks up the current README.
- `## What I Use` `### Hardware` / `### Software` shields.io logo tiles on GitHub README; sync → `uses.hardware` / `uses.software` (`name`, `badgeUrl`, `url`). **Site renders text links like Connect** (not badge images). Never the resume.
- LinkedIn experience/education are hand-maintained in `src/linkedinExperience.js` and `src/linkedinEducation.js`.

## Download counts (ASC)

- Current snapshot: `~/apoorvdarshan/resume/ios-downloads.json`, linked from `~/Documents/asc_downloads.json`. `scripts/automation/ios_downloads.py` refreshes the six configured iOS apps once per UTC day, then updates the README/resume before site/PDF builds. See the automation README for the reporting key, historical baseline, deduplication and recovery rules.
- For badges/copy use **first-time** downloads, never the all-events `total` (updates inflate all-events totals).
- Site/resume **Fud AI** and **Verceltics** = ASC lifetime first-time downloads + the latest verified Android first-time installs from `resume/android-downloads.json`, refreshed daily from Google Play reports (`android_package` in `ios-downloads.json`). Round badges down; do not use the ASC all-events total.
- GitHub README uses maroon download tiles (`alt="Downloads: N"`); managed iOS and npm badges are served directly by the Cloudflare Worker at `/badges/downloads/v1/<encoded-label>.svg`, without Shields/API calls on image load. Preserve that URL in the updater. The site sync parses the alt text (fallback: trailing `(Nk+ downloads)`) into a `downloads` field and renders plain `↓ {count}` text beside ★ — same `.star-count` look (secondary color), **not** a maroon pill/tile.
- Website projects get green (`0D7C37`) **`Visitors: N`** tiles from the same Worker (`/badges/visitors/v2/<encoded-label>.svg`). App projects, whose README entry has a download tile, get green **`Site visits: N`** tiles instead (`/badges/site-visits/v1/<encoded-label>.svg`), so their website count is never read as app users. Both are written only by `visitor_counts.py`, which picks the kind from the entry (a project that gains or loses a download tile switches), and shown only from **50**; the site renders plain `{count} visitors` or `{count} site visits` text in the same quiet group as ★ and ↓ (one middle dot between counts) and the résumé heading gets `$|$ {\small N visitors}` (or `N site visits`). Never hand-edit them.
/`$\downarrow# Profile site — AGENTS.md

Guidance for agents working on `apoorvdarshan/apoorvdarshan` (https://apoorvdarshan.com): a Vite React SPA on Cloudflare Workers static assets, with a small Worker for `/resume`.

## Resume public download

- Canonical share URL: `https://apoorvdarshan.com/resume` (serves the PDF; downloads/views as `Apoorv_Darshan_Resume.pdf`).
- Source file in this repo: `public/Apoorv_Darshan_Resume.pdf` (fallback also at `/Apoorv_Darshan_Resume.pdf` after build).
- After every manual resume rebuild: copy the compiled PDF into `public/Apoorv_Darshan_Resume.pdf`, commit, push, and `npm run deploy` so GitHub + site View/Download stay current.
- Keep site header / Resume section links pointing at `/resume`. Do **not** put a Resume badge in Connect (Resume has its own section).

## Other content

- Automatic profile refresh runs every six hours from `apoorvdarshan/apoorvdarshan/.github/workflows/refresh-profile.yml`, using this repo's `scripts/automation/`. It updates verified merges/stars for `apoorvdarshan` only, commits directly, rebuilds the resume, syncs this site, and deploys to Cloudflare. No review PR or AI service. See `scripts/automation/README.md` for operations.
- For manual resume edits, commit the verified source, PDF and `build.json` in the root `resume/` folder together with `public/Apoorv_Darshan_Resume.pdf`. Local Documents links follow `~/apoorvdarshan/resume/`, which the sync job fast-forwards at login and every six hours while the Mac is awake (only when the checkout is clean and on `main`).
- Preserve curated project order, personal-project descriptions, and the resume header. Configured iOS counts update daily from ASC, Android counts from authenticated Google Play reports, and npm counts from the public npm API; configured Chrome Web Store install counts refresh daily from the publisher metrics API. Only OSS entries sort by stars automatically. Multi-PR OSS descriptions refresh from the newest 2–3 distinct merged PR titles within the one-line limit, retaining cumulative counts and linked attribution; mirror generated descriptions into the resume.
- Preserve the Documents resume symlinks to `~/apoorvdarshan/resume/`. Background sync updates that checkout; backups live in `~/.local/share/profile-automation/resume-backups` (linked from Documents). Do not make background Python access the protected Documents folder.

- GitHub profile README syncs into `src/profileData.generated.json` via `scripts/sync-profile-readme.mjs` on build/dev. Cloudflare Workers `prebuild` re-runs that sync so a redeploy picks up the current README.
- `## What I Use` `### Hardware` / `### Software` shields.io logo tiles on GitHub README; sync → `uses.hardware` / `uses.software` (`name`, `badgeUrl`, `url`). **Site renders text links like Connect** (not badge images). Never the resume.
- LinkedIn experience/education are hand-maintained in `src/linkedinExperience.js` and `src/linkedinEducation.js`.

## Download counts (ASC)

- Current snapshot: `~/apoorvdarshan/resume/ios-downloads.json`, linked from `~/Documents/asc_downloads.json`. `scripts/automation/ios_downloads.py` refreshes the six configured iOS apps once per UTC day, then updates the README/resume before site/PDF builds. See the automation README for the reporting key, historical baseline, deduplication and recovery rules.
- For badges/copy use **first-time** downloads, never the all-events `total` (updates inflate all-events totals).
- Site/resume **Fud AI** and **Verceltics** = ASC lifetime first-time downloads + the latest verified Android first-time installs from `resume/android-downloads.json`, refreshed daily from Google Play reports (`android_package` in `ios-downloads.json`). Round badges down; do not use the ASC all-events total.
- GitHub README uses maroon download tiles (`alt="Downloads: N"`); managed iOS and npm badges are served directly by the Cloudflare Worker at `/badges/downloads/v1/<encoded-label>.svg`, without Shields/API calls on image load. Preserve that URL in the updater. The site sync parses the alt text (fallback: trailing `(Nk+ downloads)`) into a `downloads` field and renders plain `↓ {count}` text beside ★ — same `.star-count` look (secondary color), **not** a maroon pill/tile.
- Website projects get green (`0D7C37`) **`Visitors: N`** tiles from the same Worker (`/badges/visitors/v2/<encoded-label>.svg`). App projects, whose README entry has a download tile, get green **`Site visits: N`** tiles instead (`/badges/site-visits/v1/<encoded-label>.svg`), so their website count is never read as app users. Both are written only by `visitor_counts.py`, which picks the kind from the entry (a project that gains or loses a download tile switches), and shown only from **50**; the site renders plain `{count} visitors` or `{count} site visits` text in the same quiet group as ★ and ↓ (one middle dot between counts) and the résumé heading gets `$|$ {\small N visitors}` (or `N site visits`). Never hand-edit them.
 forms and rewrite them in words. Sections are Education, Experience, Summary, Projects (category groups via `\resumeCategory`), Open Source and Honors & Awards; the contact line shows each link as visible text. It builds with XeTeX (Tectonic) and an OpenType font with f-ligatures off, so `pdftotext` gives plain Unicode.
- The README header totals come from the same Worker and wear their tiles' colors: **Total downloads** maroon (`8B1A1A`, `/badges/total-downloads/v2/`), **Total stars** the star badge's GitHub yellow (`e3b341`, dark `333` count, `/badges/total-stars/v3/`), **Total site visits** green (`0D7C37`, `/badges/total-site-visits/v1/`) and **Total followers** GitHub blue (`1F6FEB`, white text, `/badges/total-followers/v3/`), as no tile matches it. Each updater script writes its current URL and replaces older versions. When a badge's look changes, raise the kind's `version` in `website/src/worker/download-badge.js` and deploy it first (an older Worker answers the new version with 404, so GitHub's image cache never stores the old look under it), then move the script, its tests and the README to the new version. Every badge kind needs a `run_worker_first` entry in `website/wrangler.jsonc`, or the static site answers its URL with HTML; `download-badge.test.mjs` checks this.

- Chrome Web Store extensions use the same maroon **`Downloads: N`** tiles, showing lifetime store installs from the publisher-only Chrome Web Store metrics API (`queryMetrics`, sum of daily `installs`, uninstalls not subtracted, automated installs included). The refresh workflow reads it through the `profile-automation` workload identity pool impersonating `chrome-store-publisher@apoorv-chrome-store-publisher` with the read-only `chromewebstore.readonly` scope. Public user counts are no longer shown (the owner's choice, 2026-12-15).

## itch.io downloads

- `scripts/automation/itch-downloads.json` maps games to their itch.io id and page. `itch_downloads.py` refreshes their lifetime download totals daily from the account's `my-games` API listing with the `ITCH_API_KEY` secret; the audit snapshot is `profile-automation/itch-downloads.json`. See the automation README.
- Last Bus to Bellwick also ships on Google Play: its `android_package` in `itch-downloads.json` adds the verified Play first-time installs from `resume/android-downloads.json` (configured in `android-downloads.json`) to the itch.io total for one badge. The snapshot keeps both parts.

## npm downloads

- `scripts/automation/npm-downloads.json` explicitly maps six projects to npm packages. Their lifetime package downloads refresh daily without a token or 2FA bypass; public audit data lives in `~/apoorvdarshan/apoorvdarshan-automation/npm-downloads.json`. The npm snapshot remains npm-only. The final distribution step adds configured stable release asset events; Homebrew fetches of the same assets are already included. README, website and resume share the same rounded labels. Preserve the ASC/Android and extension counts independently. See `scripts/automation/README.md`.

- Android reporting uses a dedicated read-only service account with GitHub OIDC, covering current/future Play Console apps without per-app keys. Only configured packages are read or saved; explicitly validate lifetime history/metric and map a production app before adding it. Sum Daily User Installs once per overview date; never use the zero-filled legacy Total User Installs column or add device/country dimensions. Preserve old verified counts on failure. See `~/apoorvdarshan/website/scripts/automation/README.md`.

## Description Length

- Keep each complete project entry—name, badges, separator, and description—on one rendered line at normal desktop width (GitHub README profile view and apoorvdarshan.com). Preserve project names and section headings; shorten only the description to fit the remaining space. Remove redundant wording.
- On apoorvdarshan.com, desktop list rows also use CSS ellipsis as a backstop (`white-space: nowrap; overflow: hidden; text-overflow: ellipsis`) — still shorten the source text; do not rely on clipping alone.

- `distribution_counts.py` runs after mobile/npm/PyPI refresh: explicitly mapped release repositories and two Chrome Web Store items (installs from the publisher metrics API). GitHub assets are allowlisted (no checksums, signatures, AABs, drafts or prereleases), paginated and summed once per asset. Combined download events are not unique installs; Fud AI and Verceltics add APK events to their unchanged first-time store subtotals, and store-release adds its GitHub wheel/sdist downloads to its PyPI total. Homebrew casks for TetherShot, Browser Cookie Bridge and Coincide use GitHub assets: never sum those installs again. Coincide counts only Mac DMG/ZIP assets of stable `v…` releases (its `ios-v…` App Store releases have no assets) plus `coincide-mail` on npm. Chrome installs are a separate lifetime metric. Public audit: `profile-automation/distribution-counts.json`. Failed sources keep their previous verified snapshot; missing first snapshots leave existing copy untouched and fail the health check. Newest YouTube Search and Streaming Indian Filter have no store listings or release assets; do not invent counts.

- `total_downloads.py` runs after every download step. It adds the exact count behind each README download tile, reading the per-source snapshots in workflow order so a combined count replaces the subtotal it includes (each project counts once), and checks every tile's label against its count before writing. It refreshes the header **Total downloads** badge (`/badges/total-downloads/v2/<label>.svg`, linked to the audit `profile-automation/total-downloads.json`), the résumé's Highlights line (outside the fixed header) and, through the README, the site intro. The total is download events and store installs, not unique users. A mismatch keeps the previous total and marks the run incomplete.

- `visitor_counts.py` runs after the totals. It reads each website's own visit counter (the shared `visit-counter/` Worker at `https://visits.apoorvdarshan.com/v1`, plus the counters built into eclipse-toggle and billionaire-smash; sites listed in `website/scripts/automation/visitor-sites.json`, every unarchived project website on the profile) and refreshes the project tiles and the README header's green **Total site visits** badge (`/badges/total-site-visits/v1/<label>.svg`, linked to the audit `profile-automation/visitor-counts.json`): every site on the shared counter, those without a profile entry included, plus the two built-in counters. The same run writes that total to the résumé's Highlights line (`N total site visits`), and the site intro reads it from the README beside the other totals, so the README, site and résumé always show the same figure; if any of the three can't be written, none is. Each shared-counter site starts from its visits before the counter (`SITES` in `visit-counter/src/index.js`): Google Search clicks before 2026-09-17 plus the larger of Cloudflare Web Analytics visits and Google Search clicks since then (GitHub Pages sites: Google Search clicks only). healthcare-dashboard and sidebar-menu-panel count toward the total but have no profile entry, so no tile; a closed-source project (Last Bus to Bellwick) is matched by the website its README entry links. A failed or falling reading keeps the last count.

- Chrome install badges use `/badges/downloads/v1/<encoded-label>.svg` like other downloads; never restore Shields URLs.

- Own projects (`apoorvdarshan/*`) show stars only at **5 or more** across README, site and resume. Keep exact counts in the audit snapshot even when hidden. External OSS contribution star display and descending sorting stay unchanged. The updater must preserve this threshold on every refresh.

## Hire and services pages

- `content/site-pages.mjs` holds the hire pages (`HIRE_PAGES`), the fixed-price packages (`SERVICES`, shown at `/services`) and the contact links. Bump `SITE_PAGES_UPDATED` when any of them changes; it is their `lastmod` in the sitemap.
- The packages are also sold on Contra (https://contra.com/apoorvxi/services), in Upwork's Project Catalog and, for the three films, on compilm.com. Keep prices, delivery times and what is included the same everywhere: change one, change all.
- Every claim on a hire page must be backed by a project in the profile README, and `proof` needs at least three projects that have a page. `packages` holds `SERVICES` ids.

## IndexNow

- `scripts/indexnow.mjs` tells IndexNow search engines (Bing and others, not Google) which sitemap URLs are new or have a new `lastmod`. It saves the live sitemap before a deploy (`--snapshot`) and submits the difference after it. `npm run deploy` and both deploying workflows do this; `--all` submits every URL and `--dry-run` only prints. A failure never fails a deploy.
- The key is public by design: `INDEXNOW_KEY` in the script and `public/<key>.txt` must match.
