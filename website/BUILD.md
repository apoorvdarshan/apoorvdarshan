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
are required for tests. CI never deploys pull requests. Build reads public profile
metadata; a network failure may require a retry.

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
React pages use to link a README entry to its page. `npm run build` then writes
the pages and `sitemap.xml` into `dist/`. The pages are plain HTML that reuse
the built stylesheet and do not load the React bundle. Text in the JSON files is
escaped, so it must be plain text. Describe only what the project README or the
pull request shows.

## Interfaces
- `/`: HTML SPA and generated routes, with public profile data.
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
Bandit and ESLint run in CI; CodeQL runs for JavaScript and Python. Review all
findings and fix confirmed exploitable vulnerabilities before major releases.
