# Build and interfaces

Node.js 24 and Python 3.12 are used in CI.

```sh
npm ci
python3 -m pip install -r scripts/automation/requirements.txt
npm run lint
node --test scripts/automation/*.test.mjs
python3 -m unittest discover -s scripts/automation -p 'test_*.py'
npm audit --audit-level=moderate
npm run build
```

The build produces `dist/`; `npm run dev` serves a local preview. No credentials
are required for tests. CI runs manually. Pushes to main deploy separately. Build reads public profile
metadata; a network failure may require a retry.

## What visitors download

Every page is one finished HTML file. React renders the app routes at build time
(`src/App.jsx`, `scripts/prerender.mjs`) and is never sent to the browser.
`src/client.js` does everything interactive: search, live counts, the visitor
count, page prefetching and touch highlights. `scripts/inline-assets.mjs` puts it
and the stylesheet inside each page and fails the build if the script grows past
16 KB. After a build, `node --test scripts/page-script.test.mjs` checks the pages.

## Content pages

`scripts/content-pages.mjs` builds static pages from `content/`:

- `content/projects/<slug>.json`: one page per project at `/projects/<slug>`.
  A file is used only while its `name` matches a project in the profile README;
  download and star counts on the page come from the README sync.
- `content/open-source/<slug>.json`: one page per merged contribution at
  `/open-source/<slug>`, matched to the README entry by repository. Entries
  with `"kind": "listing"` share `/open-source/directory-listings`.
- `content/omi/*.json`: `/open-source/omi` and one page per area.
- `content/site-pages.mjs`: the hire, about and contact pages, the category
  hubs and the contact details.
- `content/publish.json`: `{"openSource": false}` leaves the open-source and
  Omi pages out of the build.

`npm run content-index` writes `src/contentIndex.generated.json`, which the
app routes use to link a README entry to its page. `npm run build` then writes
the pages and `sitemap.xml` into `dist/`. The pages are plain HTML that reuse
the built stylesheet and page script. Text in the JSON files is
escaped, so it must be plain text. Describe only what the project README or the
pull request shows.

## Interfaces
- `/`, `/experience`, `/education`, `/projects`, `/open-source`: pages rendered by React at build time.
- Unknown addresses: `404.html` with status 404.
- `/projects/<slug>`, `/categories/<slug>`, `/open-source/<slug>`,
  `/open-source/omi/<area>`, `/hire`, `/hire/<service>`, `/about`, `/contact`,
  `/recognition`, `/uses`, `/reading`: static content pages.
- `/sitemap.xml`: generated at build time from the pages above.
- `/resume`, `/Apoorv_Darshan_Resume.pdf`: published PDF (LaTeX source lives in the repository's `resume/`).
- `/badges/downloads/v1/<label>.svg` and `/badges/users/v1/<label>.svg`: GET/HEAD,
  bounded numeric labels (`4`, `40+`, `1K+`), SVG on success, 404 malformed,
  405 unsupported method. No upstream API call per badge request.
- Automation configuration, input/output files, credentials and failure handling:
  [automation operations](scripts/automation/README.md).

The fuzz test exercises 2000 generated hostile badge/LaTeX inputs with assertions.
Manual CI runs Bandit and ESLint. Review all
findings and fix confirmed exploitable vulnerabilities before major releases.
