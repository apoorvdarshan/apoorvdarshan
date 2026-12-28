# Unified-repository automation

Public root: `apoorvdarshan/apoorvdarshan`; run these scripts from `website/`.
The root README, profile-automation snapshots and `resume/` folder are used
locally. The Mac LaunchAgent points to this directory; Documents source/PDF
symlinks resolve to `~/apoorvdarshan/resume/`. The old profile, rekisei and
profile-resume-private repositories are archived and no longer used.

# Automatic profile, contribution, and resume refresh

`Refresh profile and resume` runs at minute 17 every six hours (UTC), and supports manual dispatch. Scheduled Actions can start later than their cron time. It commits directly to `main`; there is no review PR or AI service.

The workflow lives in `apoorvdarshan/apoorvdarshan/.github/workflows/refresh-profile.yml`, where the existing Cloudflare deployment secrets are configured. Its scripts live in this website repository. It:

1. Checks out this unified public repository with its workflow token.
2. Paginates **all** merged PRs for **apoorvdarshan**, keeping only public repositories owned by other accounts. PR authors, merge timestamps, and API totals are verified. It refuses incomplete responses or loss of previously verified PRs.
3. Saves all verified PR titles/links and current star counts to `profile-automation/contributions.json` in the README repository. Contribution rows start with the repository owner's icon and omit trailing linked “by” and “merged by” badges. Authored-commit entries without matching authored PRs remain intact. Historical editorial counts above API counts are preserved and called out in the run summary.
4. Adds new contribution repositories with escaped, shortened PR titles. Repositories with multiple verified merges always get a current description from the newest distinct PR titles, ordered by merge time (PR number breaks ties). Uses three titles if they fit, otherwise two shortened titles; the full cumulative count and titles share a 90-character description budget. Repeated titles are shown once. Existing single-PR descriptions stay until another merge arrives. Existing multi-PR descriptions are refreshed on the first run of this policy, and later runs also pick up title corrections. This is deterministic title selection/shortening, with no AI or significance ranking. Sorts OSS by stars, with repository name as a stable tie-breaker; shows ten entries and folds the rest into Show More. Own projects are ordered by `project_order.py` (below); their star badges are refreshed, and configured iOS, Android, npm and PyPI download badges are refreshed daily as described below.
5. Mirrors generated OSS descriptions into the resume along with links, counts, ordering, and stars. Single-PR descriptions follow the README wording too, keeping the resume's own "(by X)" placement; hand-kept multi-PR summaries with editorial counts are left alone. Preserves the resume header and other sections. Missing OSS entries are added. Project star counts are refreshed in place.
6. Builds changed `resume/` LaTeX with pinned Tectonic 0.17.0. Checks page count, text bounds, required entries, and renders pages before copying the PDF to `public/Apoorv_Darshan_Resume.pdf`. TeX error excerpts and page renders are not uploaded. Unchanged source reuses the validated PDF.
7. Builds the website from the exact local README and verified star snapshot, avoiding cached GitHub README/badge data.
8. Commits only changed managed files in one commit, with **Apoorv Darshan as author and committer** (`90602809+apoorvdarshan@users.noreply.github.com`) and **github-actions[bot] as co-author**, then deploys the built site with Wrangler. A dedicated SSH signing key registered on Apoorv's account gives automated commits the Verified badge, including with vigilant mode enabled. Signing failures produce warnings and fall back to unsigned commits, as requested; no branch rule blocks unsigned pushes. Pushes never force-update branches. Other failures stop the run; subsequent runs retry deployment even when there are no new commits.

The existing `/resume` and `/Apoorv_Darshan_Resume.pdf` URLs continue serving the updated PDF. The `.tex`, PDF, and their build manifest live in `resume/`. The legacy `.github/resume-pdf-parts` files are not used by the site or refresh job.

## Credentials

- `GITHUB_TOKEN`: public GitHub reads and commits to the README repository.
- `PROFILE_SITE_DEPLOY_KEY`: write access only to `apoorvdarshan/apoorvdarshan`.
- `PROFILE_COMMIT_SIGNING_KEY`: dedicated SSH private signing key, registered only for signing on Apoorv's account (not authentication). The corresponding public key is pinned in the README repo's `.github/profile-signing.pub`. The runner writes it with private permissions only for the commit step and removes it afterward, including on failure. To rotate it, register a new signing public key, replace the secret and pinned public key, and confirm GitHub verifies the next automated commit before retiring the old key.
- `ASC_REPORTS_KEY_ID`, `ASC_REPORTS_ISSUER_ID`, `ASC_REPORTS_PRIVATE_KEY`: the dedicated **Profile Download Reporting** ASC team key, with Sales and Reports access. It reads reports for all configured iOS apps and games. Only this reporting key is stored here; existing app publishing, notarization and RevenueCat keys remain separate. The issuer is shared with other team keys.
- Existing `CLOUDFLARE_API_KEY` and `CLOUDFLARE_EMAIL`: site deployment.

Only scheduled/manual runs execute this workflow. Secrets are not exposed to pull-request code. GitHub-hosted runners do the cloud work, so the Mac can be off. GitHub's normal Actions/account limits still apply.

## Mac copies and manual resume edits

`sync-local-resume.py` fast-forwards `~/apoorvdarshan` (only when it is clean and on `main`) and verifies the `resume/` source/PDF hashes. The two `~/Documents/Apoorv_Darshan_Resume.*` files are symlinks into `~/apoorvdarshan/resume/`, so they follow each pull immediately. A user LaunchAgent (`com.apoorvdarshan.profile-resume-sync`) runs at login and every six hours while the Mac is awake (`StartInterval = 21600`). The Mac initiates the GitHub pull; the cloud never connects to the Mac or sends it a command. The PDF is built in the cloud, so this local job only downloads and verifies the files. It creates dated backups before replacing files and refuses to overwrite files changed locally since the last sync. Backups live in `~/.local/share/profile-automation/resume-backups`, also linked from `~/Documents/resume-backups`. This keeps background access out of macOS's protected Documents directory without changing privacy permissions. Editing a Documents source link edits this checkout; the dirty-check then pauses automatic pulls until the edit is committed.

For a manual resume edit, edit `resume/Apoorv_Darshan_Resume.tex`, run `build-resume.py` with `PROFILE_RESUME_PATH` pointing at it, inspect the PDF, and commit the source, PDF and build manifest together with the verified public PDF in `website/public/`, then deploy. Preserve Documents symlinks. The local sync never publishes edits automatically and refuses to pull over a dirty checkout or a branch other than `main`.

## Local verification

```sh
node --test scripts/automation/*.test.mjs
PROFILE_README_PATH=/path/to/README.md PROFILE_RESUME_PATH=/path/to/resume/Apoorv_Darshan_Resume.tex node scripts/automation/update-profile.mjs
PROFILE_RESUME_PATH=/path/to/resume/Apoorv_Darshan_Resume.tex python3 scripts/automation/build-resume.py
PROFILE_README_PATH=/path/to/README.md PROFILE_STARS_PATH=/path/to/profile-automation/contributions.json npm run build
```

All API validation completes before source files are written. There is no automatic deletion of contributions and no automatic discovery of new personal projects. New personal projects are still added to the README and résumé by hand, when requested.

## Minimum counts

Own projects show stars from 5, downloads or installs from 50 (`DOWNLOADS_SHOW_AT` in `download_badges.py`) and site visits from 50 (`SHOW_AT` in `visitor_counts.py`), on the README, the website and the résumé. Lower counts are hidden and appear by themselves once they get there. They still count toward the header totals and the project order.

## Project order

`project_order.py` runs after every count and before the résumé and website builds. In the sections listed under `by_popularity` in `project-order.json`:

1. Up to three active projects from the last 30 days come first, newest first. Age counts from the repository's creation; projects without a repository take their date from `added`.
2. Other active projects follow by score: downloads + site visits + 100 per star. A project passes the one above it only with a score more than 10% higher.
3. Active projects over a year old that score under 2,000 follow, by score, so old demos stay below newer work. Bigger ones keep their place in step 2.
4. Archived repositories come last.

Every project section is listed there. A section moved to `by_hand` would keep the README's order, with only archived repositories moved last. The résumé and website follow the README. If a count or a row can't be read, the last order stays and the next run retries.

## Daily App Store downloads

`ios_downloads.py` checks Apple once per UTC day during the first successful six-hour refresh (normally the 00:17 UTC run / 05:47 IST). Later runs reuse that day's verified totals. Failed checks retry on the next run. Manual dispatch can set `refresh_ios_downloads` to force another check.

The managed apps/links are in `ios-downloads.json`: Fud AI, Verceltics, Scowld, Quit All, PCM Notes, and ABYSM. Games with an `ios_app_id` in `itch-downloads.json` share this Apple reporting step. Adding an app requires an explicit config entry, an existing README/resume download badge, and an Admin-created ONGOING report request. The daily reporting key cannot create requests or publish app releases.

The updater reads **App Downloads Standard**, DAILY instances only, paginates all API lists, verifies every compressed segment's size/checksum, and aggregates all rows/segments within each instance. For an event date repeated across instances, the latest `processingDate` replaces the entire date partition; it never sums overlapping instances or deduplicates legitimate identical rows. Badges use **lifetime first-time downloads**, excluding redownloads, restores and updates. Exact first-time counts, redownloads, and first-time + redownload totals are retained in `resume/`. Apple completes this report after two days. Each app's cutoff is the latest observed report processing date minus two days, capped at UTC today minus two days; a previously verified later cutoff is retained. Delayed reports never promote a partially reported day. Quiet apps may keep an older data-through date until another report arrives. The snapshot and run summary show each app's date.

`resume/ios-download-history.json` stores per-day aggregates, processed-instance IDs, and the complete daily lifetime history verified against the App Store Connect Analytics UI on 2026-10-11 (through 2026-10-09). This survives Apple's 35-day report retention and runner/cache resets. Fresh ONE_TIME_SNAPSHOT requests were made on 2026-10-11 for all six apps; once generated, the job automatically imports the full report history and reconciles the bootstrapped UI history. It validates the snapshot covers the known app history. The checked daily totals are saved as `resume/ios-downloads.json`. Raw reports, signed download URLs and credentials are never committed.

Fud AI adds **the latest verified Android first-time install total** from `resume/android-downloads.json`; `android_package` in the iOS config maps the two platforms. The Android and iOS reporting dates are retained separately. Verceltics adds its Play installs the same way (`com.apoorvdarshan.verceltics`); all other configured badges use iOS alone. Milestones round down (35 → 30+, 188 → 100+, 1,358 → 1K+). Project descriptions and order remain curated; the final distribution step refreshes mapped release downloads and Chrome users.

The exact same labels update the GitHub README and resume source before the existing PDF build/site sync. Both public PDF URLs therefore follow automatically. The Mac's existing six-hour pull brings the history, source and PDF down; Documents resume symlinks follow. `~/Documents/asc_downloads.json` is a symlink to the current `resume/ios-downloads.json` aggregate after its original snapshot was archived; read the current `apps` mapping rather than the legacy array format.

Managed mobile, npm and PyPI README badges use `https://apoorvdarshan.com/badges/downloads/v1/<encoded-label>.svg`. The Cloudflare Worker renders the same maroon tile directly, without calling Shields or Apple when an image loads. Each milestone has its own immutable URL, so count changes bypass older image caches. GitHub still proxies external images through Camo. The website parses the unchanged `Downloads:` alt text and the resume uses text, so neither depends on badge images. Other curated badges remain unchanged.

On an API, schema, checksum, or pagination failure, no download outputs are written. The workflow warns and continues the other profile updates using previous verified download badges. A gap longer than 32 days requires a fresh full historical snapshot so missing report history is never silently treated as zero. Use an Admin key **locally** to POST `/v1/analyticsReportRequests` with `accessType: ONE_TIME_SNAPSHOT` for the affected app; do not grant Admin to the scheduled reporting key. The next successful run imports the generated history and recovers automatically. ONGOING requests stopped for inactivity also require Admin reactivation. Apple may take time to prepare new reports.

Local check (keep credentials in the environment or a private key file):

```sh
ASC_REPORTS_KEY_ID=... ASC_REPORTS_ISSUER_ID=... \
ASC_REPORTS_PRIVATE_KEY_PATH=/private/path/AuthKey.p8 \
PROFILE_README_PATH=/path/to/README.md \
PROFILE_RESUME_PATH=/path/to/resume/Apoorv_Darshan_Resume.tex \
python3 scripts/automation/ios_downloads.py
```

Apple references: [Analytics Reports](https://developer.apple.com/documentation/analytics-reports), [App Downloads](https://developer.apple.com/documentation/analytics-reports/app-download), [Data Completeness and Corrections](https://developer.apple.com/documentation/analytics-reports/data-completeness-corrections).

## Daily npm downloads

`npm_downloads.py` refreshes the explicitly configured packages in `npm-downloads.json` once per UTC day during the six-hour workflow. No npm token, npmrc, publishing permission, or 2FA bypass is used. It reads the public registry metadata and public download-count API. `refresh_npm_downloads` in manual dispatch (or local `NPM_DOWNLOADS_FORCE=true`) forces a fresh check.

The metric is **lifetime npm package downloads**, across all versions from each package's creation date through the latest completed date available for all configured packages. Downloads include repeat installs and automated/CI requests; they are not unique users, GitHub release downloads, or Homebrew installs. This step writes the npm subtotal; the final distribution step adds configured GitHub asset events and publishes a combined badge with the same floor rounding. Fud AI and extension user counts are managed separately.

Each daily refresh verifies the exact package name, maintainer, repository, and pinned creation date. Scoped packages are queried individually. Full history is fetched again in non-overlapping inclusive windows of at most 365 days, below npm's 18-month request limit. Responses must cover the exact requested interval with a nonnegative integer count. This incorporates corrected statistics without incrementally double-counting downloads. Packages created before npm's available history (2015-01-10) require an explicit historical policy before being added.

The public audit snapshot is `profile-automation/npm-downloads.json` in the profile README repository. It records exact totals, dates, milestone labels, configuration fingerprint, and source URLs for every interval. Normal later runs that day reuse that snapshot. Config changes force a refresh. API/identity/schema failures leave the previous npm counts and snapshot intact, show a workflow warning, and retry next run while other updates continue.

The same run updates the existing README and resume labels, rebuilds the PDF, syncs the website, signs commits, and deploys. For OpenCode Extension, `distribution_only` combines downloads of the unified package and the original Image Gen package with their stable GitHub release archives. The original npm record still points to the pre-rename repository URL. Archived Fallback Chains retains its own npm and release counts. Git clones and GitHub-generated source archives are excluded. Badges use the existing Cloudflare SVG route. Both resume URLs and the Mac's six-hour pull follow the same existing process.

Local check: `PROFILE_README_PATH=/path/to/README.md PROFILE_RESUME_PATH=/path/to/resume/Apoorv_Darshan_Resume.tex python3 scripts/automation/npm_downloads.py`.

Source: [npm download-count API](https://github.com/npm/registry/blob/main/docs/download-counts.md).

## Daily PyPI downloads

`pypi_downloads.py` refreshes the projects in `pypi-downloads.json` (store-release, review-desk, job-calendar and marketing-calendar) once per UTC day in the six-hour workflow. It uses only public endpoints: no PyPI token, pepy API key, cookie or 2FA bypass. `refresh_pypi_downloads` in manual dispatch (or local `PYPI_DOWNLOADS_FORCE=true`) forces a fresh check.

The metric is **lifetime PyPI downloads**: every file and version since the first upload, including mirrors, CI and repeat downloads, like the npm metric. It is not unique users.

**Source choice.** Totals come from pepy.tech's documented public badge endpoint, `https://api.pepy.tech/personalized-badge/<project>?period=total&units=none`, which returns the exact all-time total as a plain integer, with no key and no rate limit. pepy's JSON API (`api.pepy.tech/api/v2`) needs an API key, so it is not used. pypistats.org's keyless `/overall` endpoint has the same daily counts (on 2026-10-21, pepy's daily totals for hatchling equalled pypistats' `with_mirrors` rows on each of the five days compared), but it keeps only 180 days of daily data, so its sum would undercount a project older than that. Both read PyPI's BigQuery download logs. pepy imports the previous day's downloads once a day and caches badges for 12 hours, so a total trails PyPI by about one to two days. The badge reports no data-through date, so the snapshot records the check date.

Before a count is accepted, PyPI's JSON API must return the configured project name, a project URL equal to the configured GitHub link, and the configured account as an **Owner**. PyPI's Index API gives the first upload date. The badge SVG must contain the `downloads` label and exactly one plain integer; an abbreviated, ambiguous or reformatted badge is rejected.

The first verified count adds the maroon `/badges/downloads/v1/<encoded-label>.svg` tile to the project's README entry, after any star badge. Later runs replace it. A project the resume does not list keeps only its README and site tile. When the resume lists it, the same label is added or refreshed there. A project's tile has one owner: do not also map it in `distribution-counts.json`.

Until the first upload, PyPI answers 404. The project stays under `pending` in the snapshot with no tile, and the run stays green with a notice. The same applies while pepy has not yet added a new project, or still shows 0 for it, up to 7 days after the first upload; after that, it is a failure. Once a count is verified, a missing project, identity mismatch or unreadable badge keeps the last verified count and tile and fails the step. The workflow warns, publishes other valid updates, and then fails its final health check.

The public audit snapshot is `profile-automation/pypi-downloads.json`, with each verified total, label, first upload date, check date, owner, configuration fingerprint and source URL. Other runs that UTC day reuse it without requests.

Local check: `PROFILE_README_PATH=/path/to/README.md PROFILE_RESUME_PATH=/path/to/resume/Apoorv_Darshan_Resume.tex python3 scripts/automation/pypi_downloads.py`.

Sources: [pepy.tech API and badges](https://pepy.tech/pepy-api), [PyPI JSON API](https://docs.pypi.org/api/json/), [PyPI Index API](https://docs.pypi.org/api/index-api/), [pypistats.org API](https://pypistats.org/api/).

## Daily Android downloads and future apps

`android_downloads.py` checks the account's private Google Play Cloud Storage reports once per UTC day, with `refresh_android_downloads` / `PLAY_DOWNLOADS_FORCE=true` for a forced refresh. Config is `android-downloads.json`; the exact snapshot and report provenance are saved in `resume/android-downloads.json`. Because that snapshot is public, only configured packages are read or saved: other (future, testing or unreleased) packages in the account are ignored and never logged. Nothing creates public project entries, counts a test app toward an iOS badge, or assumes a new package has complete lifetime history.

For public counts, explicitly add the package, verified first report date and metric validation to the Android config, then map `android_package` on its iOS entry. Verify production availability and compare the exported metric with Play Console **New user acquisitions > Cumulative** before publication. Verceltics Android is currently in closed testing and has no published Android count; its existing badge remains iOS-only. A future Android-only public project needs an explicit README/resume mapping as well, without another credential.

For Fud AI, sum **Daily User Installs** across one overview row per date from 2026-04-25. This matches the Console's cumulative new users: **2,579 through 2026-10-07**, verified on 2026-10-11. The legacy `Total User Installs` column is zero in these reports and is never used. Install events (including repeat installs) are recorded separately and never added to the first-time badge. Active devices, updates, and multiple country/device/app-version dimensions are never added. Do not assume an unvalidated new package's exported metric is first-time users merely because its report exists.

Every daily check refetches all monthly overview files, pins object generations, verifies stored size and MD5, decodes gzip/UTF-16 or UTF-8, validates package/month/dates/counts, and replaces the full aggregate. Daily coverage must be continuous from the configured first date through the latest available date. Missing apps, history gaps, backward reporting dates or malformed responses preserve the previous snapshot and cause a warning/retry. Corrected counts can decrease without being inflated by the prior snapshot. Google posts reports with a typical 3–7 day lag; data over eight days old is explicitly warned about. The data-through date is never relabeled as the check date.

`mobile_downloads.py` combines the latest successful platform snapshots after both checks. Fresh Android data can update the badge even if ASC fails, and fresh ASC data can use the previous Android snapshot if Google fails. iOS redownloads are never included. The README, site, resume and both public PDF URLs share the same floor-rounded combined label. An unchanged milestone reuses the existing verified PDF. The Mac retains its existing six-hour pull schedule.

### Read-only authentication

- Existing Cloud project: `fudai-play-publisher-2026` (945540252044).
- Dedicated service account: `profile-reporting@fudai-play-publisher-2026.iam.gserviceaccount.com` (**Profile Download Reporting**).
- Play Console account permission: **View app information and download bulk reports (read-only)**, including future apps; Google also selects its dependent read-only app-quality permission. No publishing, financial or order-management permissions were granted.
- GitHub OIDC provider: `projects/945540252044/locations/global/workloadIdentityPools/profile-automation/providers/github`. Its condition requires repository ID `985987367`, owner ID `90602809`, `refs/heads/main`, and the exact `apoorvdarshan/apoorvdarshan/.github/workflows/refresh-profile.yml@refs/heads/main` workflow ref. The repository principal alone receives `roles/iam.workloadIdentityUser` on the reporting service account.
- Pinned `google-github-actions/auth` creates a short-lived OAuth access token scoped to `https://www.googleapis.com/auth/devstorage.read_only`. No JSON key, refresh token, credentials file or additional Actions secret is stored. The account's existing publishing service account and JSON key remain separate.
- Enabled IAM, IAM Credentials and Security Token Service APIs in this project; the Mac's default gcloud project stays unchanged. No bucket ACL changes or project-wide storage roles are needed: Play Console controls access to its report bucket.

Local checks can pass a short-lived owner or appropriately authorized reporting token as `PLAY_REPORTS_ACCESS_TOKEN` with `PROFILE_RESUME_PATH`; never print it or commit it. The daily cache needs no token, but is tied to the reporting identity: an owner-bootstrapped snapshot cannot suppress a failed cloud-identity retry later the same day. To revoke cloud access, remove the reporting user in Play Console or disable the WIF provider. To extend this to another repository, add a separate narrowly scoped identity policy deliberately; the existing trust does not cover arbitrary repositories.

References: [Google Play monthly reports and service-account access](https://support.google.com/googleplay/android-developer/answer/6135870), [metric definitions](https://support.google.com/googleplay/android-developer/answer/139628), [GitHub Google authentication](https://github.com/google-github-actions/auth).

### Initial reporting-account access status (2026-10-11)

The first snapshot was fetched with the existing owner's authorized gcloud login and matched the Play Console UI. GitHub OIDC successfully authenticated as the dedicated service account, but Google still denied `storage.objects.list` and `storage.objects.get` on the Play-managed report bucket during setup. Its global read-only Play Console permissions were saved and the user is Active. This may be permission propagation; do not claim cloud report fetching has succeeded until a run skips the Google fallback and records the service-account email in `reporting_identity`.

The workflow retries every six hours until a successful daily check. A snapshot fetched by the owner is not considered a successful service-account check. If the error persists after permission propagation, recheck global Play Console access and contact Play support with the developer account, service-account email, bucket and redacted failing request details. Do not grant publishing/financial/admin permissions or store the existing publishing key as a workaround. Temporary owner impersonation grants used to diagnose setup were removed; the permanent service-account IAM policy contains only the narrowly scoped GitHub workload-identity grant.

A follow-up probe confirmed that adding the email identity scope does not resolve the denial. A [matching issue in Google's client repository](https://github.com/googleapis/google-cloud-python/issues/17521) reports access starting after about 24 hours; this is evidence for propagation delay, not a guaranteed Google SLA. Leave the correctly saved permissions in place while scheduled checks retry.

### Failure and recovery behavior

## Daily itch.io downloads

`itch_downloads.py` refreshes the games in `itch-downloads.json` (currently Last Bus to Bellwick) once per UTC day in the six-hour workflow. `refresh_itch_downloads` in manual dispatch rechecks the same day.

Last Bus to Bellwick combines itch.io downloads, Google Play first-time installs and App Store first-time downloads. Its `android_package` and `ios_app_id` point to the separate store snapshots under `resume/`. Only the game step writes its badge, and the profile total includes that combined count once. Reusing an itch.io result still recomputes both store contributions.

Apple's ONGOING and ONE_TIME_SNAPSHOT reports were requested on 2026-12-18. Until launch history arrives, `history_start` is null and the workflow checks that game every run, keeping its iOS contribution pending. It retains the verified itch.io and Google Play counts. The first historical report establishes the start date and merges with ongoing reports by event date. Only completed dates count. Later checks use the daily schedule.

The metric is **lifetime itch.io downloads**: the dashboard total for the game page. It counts every download of any file, including the free demo and repeat downloads, so it is not unique players or purchases.

**Source.** itch.io's server-side API, `GET https://api.itch.io/profile/games`, lists games the account can edit with `downloads_count`. The `ITCH_API_KEY` Actions secret is sent only in the `Authorization: Bearer` header on the initial request. It is never forwarded on redirects or written to the snapshot, logs or summary. One request covers every configured game. A same-day snapshot from a different endpoint is rechecked before the new source is recorded.

Before a count is accepted, the listing must contain the configured numeric `game_id` exactly once, with a page URL equal to the configured `page`, and the game must be published. The total must be an exact non-negative integer and may not be lower than the last verified total. A game with 0 downloads stays under `pending` with no tile.

The first verified count adds the maroon `/badges/downloads/v1/<encoded-label>.svg` tile to the game's README entry and the `↓` count to its resume entry; later runs replace them. Entries are matched by the configured `link` (the game's own website, since the game is closed source).

On HTTP 429, the updater waits 60 seconds before retrying and 120 seconds before the last attempt. A longer `Retry-After` (seconds or HTTP date) takes precedence. If the requested wait exceeds three minutes, the updater leaves the retry to the next scheduled run. All games share these three attempts.

The public audit snapshot is `profile-automation/itch-downloads.json`, with each verified total, label, check date, game id, page and configuration fingerprint. A failed check, including a missing or rejected key, keeps the last verified count and fails the final health step.

Local check: `ITCH_API_KEY=... PROFILE_README_PATH=/path/to/README.md PROFILE_RESUME_PATH=/path/to/resume/Apoorv_Darshan_Resume.tex python3 scripts/automation/itch_downloads.py`.

Source: [itch.io server-side API](https://itch.io/docs/api/serverside).

- Android retries HTTP 429/5xx, timeouts, interrupted response bodies and connection failures up to four total attempts. Backoff starts at 2, 4 and 8 seconds; a valid `Retry-After` can extend the wait, capped at 60 seconds per retry. HTTP 401/403 fails immediately for that run, since retrying a permission problem seconds later is unhelpful.
- A failed fetch or validation never replaces the saved count with zero, marks it fresh, or writes a partial history. The last verified snapshot stays intact; the next six-hour run retries. Once access recovers, the normal fetch replaces the snapshot automatically. A valid reporting response showing no new installs is handled separately from a failed request.
- Android, ASC, npm, PyPI and itch.io fetch failures allow other valid updates, signed commits, the resume build and deployment to proceed with the previous verified counts. **After publishing**, a final health step marks the workflow failed and adds an explicit summary if any download source or Play authentication failed. A fallback run must not appear entirely green. Earlier build/deployment failures remain visible too; retained data does not imply a successful deployment.
- Reporting dates stay attached to the snapshots; old totals are never described as freshly fetched. No switch to public Play Store milestone estimates, new API key, publishing key or owner credential happens automatically.


## Public release downloads, Homebrew and Chrome installs

`distribution_counts.py` runs daily after mobile/npm composition. Configuration is
`distribution-counts.json`; audit snapshots are committed to the README repository
at `profile-automation/distribution-counts.json`. `DISTRIBUTION_FORCE=true` bypasses
the daily cache. The GitHub token is sent only to api.github.com. Chrome installs come from the publisher-only Chrome Web Store API
(`publishers.items.queryMetrics`, metric `installs`, full daily history summed). The
workflow step `cws-auth` gets a short-lived `chromewebstore.readonly` token through the
`profile-automation` workload identity pool; it is passed only as `CWS_ACCESS_TOKEN`.
Installs count every store install request, including automated ones; uninstalls are
not subtracted.

These repositories have stable release assets: Fud AI (APK, computer programs, Mac, Windows and Linux app), Verceltics (APK only),
store-release, Review desk and the two calendars (wheel and sdist only), LithosAI Bar,
DesktopWorm, Browser Cookie Bridge, Hash Harbor, TetherShot, Coincide, Dot Bridge,
MacBook 24x7 Agents, Prepay Bar, Fud Mail, the contribution merger and the two OpenCode plugins. Both releases and assets are paginated. Allowlisted distributables exclude signatures/checksums,
source auto-archives, draft/prerelease assets and publishing-only Android AAB files.
Counts cover assets still available on GitHub; deleted assets cannot be recovered.

For mapped projects, npm or PyPI downloads plus GitHub asset requests form a **download
event total**, not unique users or successful installs. A single npm installation
can fetch a release binary too (for example Hash Harbor); both are file downloads.
Fud AI and Verceltics add APK download events to their independently verified
iOS + Android first-time store subtotals. Projects with `pypi` in the config add
their GitHub wheel/sdist downloads to the pepy PyPI total; until pepy has a new
project's first total, only its GitHub downloads count. Projects with `docker` add
the image's lifetime pull count from Docker Hub's public API, which includes repeat
and automated pulls. The store snapshots in `resume/` keep their original metric.
Chrome installs are a separate lifetime total per extension and only go up.
An extension with `asset_pattern` in the config (Streaming Autopause) adds its GitHub release zip downloads.

TetherShot, Browser Cookie Bridge, Coincide, Dot Bridge, DesktopWorm, Review desk,
MacBook 24x7 Agents and Prepay Bar are in `apoorvdarshan/homebrew-tap`. Homebrew fetches the same GitHub release files, so those fetches are already represented
in GitHub counts. There is no extra Homebrew total to add. Homebrew analytics
are optional reporting over rolling windows, not a complete lifetime counter:
https://docs.brew.sh/Analytics .

Fud AI is in Homebrew itself (`homebrew_core` in the config, since 2026-12-27).
Homebrew builds and serves those files, so GitHub doesn't count them and their
installs are added. Homebrew publishes only the last 30, 90 and 365 days: in the
first year the 365-day figure is the lifetime total, and after that each full 30
days are added to the saved total. People who turned Homebrew's analytics off are
missing, so it is a low count.

Fud AI's Chrome extension (`chrome_store` in the config) adds its lifetime Chrome Web
Store installs to the same total. It counts as 0 until the store has published it. Its
app for Linux (`Fud-AI-linux-*`) is counted with the other GitHub release files.

Crossposter's README mentions brew, but the tap
currently has no corresponding formula; do not treat that command as proof of
an available package or invent its usage.

Sources refresh independently. On failure, retain that source's last verified
snapshot (including its original date), compose against current saved subtotals,
and let other sources publish. A first-time failure leaves that project's badge
alone. The workflow publishes valid changes, then fails its final health check.
This avoids silently green stale-source runs. No source count is clamped upwards.

## Header totals

The README header's four totals are drawn by the site's Worker in the colors of
their tiles: **Total downloads** maroon (`/badges/total-downloads/v2/`), **Total
stars** the star badge's GitHub yellow with a dark count
(`/badges/total-stars/v3/`), **Total site visits** green
(`/badges/total-site-visits/v1/`) and **Total followers** GitHub blue
(`/badges/total-followers/v3/`), since no tile matches it. A new look gets a new
URL version so GitHub's image cache fetches it. That cache keeps the first image
it gets for a URL, so raise the kind's `version` in
`website/src/worker/download-badge.js` and deploy it before a script or the
README links the new version; each script replaces older versions with its
current one. The site intro and the résumé show the first three totals, not the
site visits.

## Total downloads

`total_downloads.py` runs after the release and Chrome step. It reads the verified
snapshots (iOS + Android, npm, PyPI, itch.io, then the release/Chrome combinations)
in the order those steps write README tiles, so a combined count replaces the
subtotal it already includes and every project counts once. Before writing, it
checks that each visible `Downloads:` tile shows the label of its exact count and
that no tile lacks a verified source. It then updates the README header badge
(served by the Worker at `/badges/total-downloads/v2/<label>.svg`), the résumé
Highlights line, and `profile-automation/total-downloads.json` (per-project counts;
`updated_on` changes only when a count does). The site intro reads the badge from
the README. Any mismatch fails the step, keeps the previous total, and marks the
run incomplete.

## Total followers

`total_followers.py` adds the latest follower count of every account in
`total-followers.json` (Apoorv's social accounts and those of Fud AI, Verceltics
and Compilm) into the README header **Total followers** badge, served by the
Worker at `/badges/total-followers/v3/<label>.svg`, and, through the README, the
site intro and the résumé Highlights line. Public accounts (GitHub, Bluesky, Mastodon,
YouTube, daily.dev, and Twitch through decapi.me) are read from public APIs once
per UTC day; YouTube uses the `YOUTUBE_API_KEY` secret, sent only in the
`x-goog-api-key` header.

LinkedIn, Instagram, X, Product Hunt, Medium, Pinterest and Spotify need a
signed-in browser, and DEV needs its API key, so the OpenCode automation
**Signed-in follower counts** reads them on the Mac once a day at 05:20 IST
through the paired Chrome and stores them in the `SIGNED_IN_FOLLOWERS` repository
variable (`{"version": 1, "checked_at": "…Z", "counts": {"<account id>": N}}`),
which every run merges. Its source is in
`~/.local/share/opencode/files/scripts/follower-counts/`.

An account that cannot be read keeps its last count, and a reading below half or
above triple the last count is ignored as a misread page. The audit snapshot is
`profile-automation/total-followers.json`; `updated_on` changes only when a count
does. An account never read, or not read for 7 days, fails the step and marks the
run incomplete while the badge still publishes. Run the workflow with
`refresh_followers` to recheck the public accounts the same day.

## Total stars

`total_stars.py` adds up the stars of every public repository the GitHub account
owns on every refresh run, archived ones included and forks excluded (their stars
belong to the projects they copy). It updates the README header **Total stars**
badge (`/badges/total-stars/v3/<label>.svg`), through the README the site intro,
and the résumé Highlights line. The audit snapshot
`profile-automation/total-stars.json` lists every repository with stars;
`updated_on` changes only when a count does. A failed read, or half the stars
gone together with a tenth of the repositories (an incomplete listing), keeps the
last total and marks the run incomplete.

## Visitor counts

`visitor_counts.py` reads every listed website's own visit counter on each refresh
run (`visitor-sites.json`): the shared counter at `https://visits.apoorvdarshan.com/v1`
(the `visit-counter/` Worker, for sites without a counter of their own) and the
counter built into billionaire-smash (`/api/visitors`). Eclipse joined the shared
counter with 112 visits on 2026-12-21. Every counter includes the visits its site had before it
existed; the shared counter's starting counts (`SITES` in
`visit-counter/src/index.js`) are Google Search clicks before 2026-09-17 plus
the larger of two counts since then: Cloudflare Web Analytics visits (Cloudflare
keeps a 1-in-10 sample up to 2026-12-06 and exact data from 2026-12-07) or
Google Search clicks. Taking the larger never counts a visit twice and keeps
sites whose CSP blocks Cloudflare's script at Google's count. Cloudflare cannot
see GitHub Pages, so those sites start from their Google Search clicks.
Sites count a browser at most once a day, and the shared counter also at most
once every six hours per IP address and browser (kept only as a salted hash).

A project's green **Visitors** tile (`/badges/visitors/v2/<label>.svg`), its
count on the site and its résumé heading count appear once it reaches 50 visitors
and go away below that. An app project (one with downloads, even too few to show)
shows the same count as **Site visits** (`/badges/site-visits/v1/<label>.svg`,
`N site visits` on the site and résumé) so it is never read as app users; the
kind follows the entry, so a project that gains or loses a download tile switches
on the next run. The README header's green **Total site visits** badge
(`/badges/total-site-visits/v1/<label>.svg`) adds up every site on the shared
counter, healthcare-dashboard and sidebar-menu-panel included, plus the
billionaire-smash counter. The same run writes that total to the résumé's Highlights
line, and the site intro reads it from the README beside the downloads,
followers and stars totals, so all three always match (Apoorv asked for it back
on 2026-12-16). The audit snapshot, which lists every counted site
(one without a profile entry links its counter) and the sum, is
`profile-automation/visitor-counts.json`; `updated_on` changes only when a count
does. A counter that cannot be read, or reads lower than before, keeps its last
count; one never read, or not read for 7 days, fails the step and marks the run
incomplete while the tiles still publish. `visitor-sites.json` lists every
unarchived project website on the profile; the shared counter also counts
healthcare-dashboard and sidebar-menu-panel, which have no profile entry and so
no tile. Each entry's `name` and `link` match its README entry; a closed-source
project links its own apoorvdarshan.com website instead of a repository (Last
Bus to Bellwick), or its Rive Realm page (The Moon Is Late, whose count covers
only its own website, not plays on Realm). To count another site, add it to `SITES` (origin and its real
start, worked out first and committed together, never a 0 placeholder) and
`visitor-sites.json`, show the counter on the site, and allow
`https://visits.apoorvdarshan.com` in its CSP `connect-src`.
