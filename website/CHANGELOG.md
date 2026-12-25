# Changelog

## 2026-12-26 — Pages without a framework in the browser

- React now runs only at build time. A page script of about 7 KB replaces the
  385 KB bundle; search, live counts and the visitor count work as before.
- Links fetch their page when pointed at or touched, the opening photo has small
  AVIF copies, and the activity graph loads as it nears the screen.
- Unknown addresses answer with status 404 instead of 200.

## 2026-12-07 — Content pages

- Added static pages for projects, open-source contributions, Omi work, hiring,
  about and contact, with category hubs, breadcrumbs and structured data.
- The sitemap is now generated at build time.

## 2026-10-12 — Security baseline

- Added security reporting and contribution procedures and automated checks.
- Added validation appropriate to this repository and preserved solo-maintainer
  operation without required approving reviews.
- Updated the website toolchain and transitive dependencies to address the npm
  advisories found during the baseline audit; npm audit reports no remaining
  advisories at validation time.

No project-specific CVE fixes are claimed by this baseline.
- Updated PyJWT to 2.15.1, validated reporting API hosts, marked upstream MD5
  checksums as non-security integrity checks, and switched PDF XML parsing to
  defusedxml. Python dependency auditing reports no known vulnerabilities.
