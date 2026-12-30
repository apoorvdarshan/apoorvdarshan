"""Visitors of Apoorv's websites, for the README tiles and the site visits total, the site and the résumé.

Every refresh run reads each site's own visit counter: the shared counter at visits.apoorvdarshan.com
(visit-counter/ in this repository) for the sites without one of their own, and the counter built into
billionaire-smash. Every counter already includes the visits its site had before it existed.
A project shows its count (README tile, site entry and résumé heading) once it reaches SHOW_AT visitors: as site
visits for an app project (one with downloads, even too few to show), so it is never read as app users, and as visitors
for everything else. The Total site visits figure adds up every site on the shared counter (those without a profile
entry too) and the built-in counter. It is written to the README header badge and the résumé's Highlights
line in the same run, and the site intro reads it from the README, so all three always agree. A counter that cannot be read, or that reads lower than before (a
reset), keeps its last count, so a failure never shows a lower number.
"""
import json
import os
import re
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlparse
from urllib.request import Request, urlopen

from download_badges import badge, check, project_tile

SHOW_AT = 50
STALE_DAYS = 7
SHARED = 'https://visits.apoorvdarshan.com/v1'
HOSTS = {'visits.apoorvdarshan.com', 'bsmash.apoorvdarshan.com'}
ID = re.compile(r'[a-z0-9-]{1,64}')
# A project's README link: its repository, or for a closed-source project its own website on apoorvdarshan.com, quit-all.com
# or its Rive Realm page (The Moon Is Late). Only the website's own visits are counted, never plays on Realm.
LINK = re.compile(r'https://(?:github\.com/apoorvdarshan/[A-Za-z0-9._-]{1,100}|(?:[a-z0-9-]{1,63}\.)?apoorvdarshan\.com/|quit-all\.com'
                  r'|rive\.app/realm/posts/[a-z0-9-]{1,100})')
TILE = re.compile(r' <img alt="(?:Visitors|Site visits): [^"]*" '
                  r'src="https://apoorvdarshan\.com/badges/(?:visitors|site-visits)/v[0-9]+/[^"]*\.svg"[^>]*>')
# Plain black text; the old maroon form is still matched so a stale copy is cleaned up.
RESUME_COUNT = re.compile(r' \$\|\$ \{\\small (?:\\textcolor\{Maroon\}\{[^{}$]+ (?:visitors|site visits)\}|[^{}$]+ (?:visitors|site visits))\}')
# The README header total. Its URL version changes only with the badge's look, so GitHub's image cache refetches it.
HEADER = re.compile(r'<img alt="Total site visits: [^"]*" '
                    r'src="https://apoorvdarshan\.com/badges/total-site-visits/v[0-9]+/[^"]*\.svg">')
# The résumé's Highlights line for the same total.
RESUME_TOTAL = re.compile(r'(\\textbf\{)[^{}$\\]+( total site visits\})')
# An app project's README entry has a download tile, unless it has too few downloads to show one.
DOWNLOADS = re.compile(r'<img alt="Downloads: [^"]*"')
NOTE = ("Sum of the latest visitor count of every site listed here, read from each site's own visit counter: every "
        'site on the shared counter at visits.apoorvdarshan.com, those without a profile entry too, and the counter '
        'built into billionaire-smash. The README header, the site intro and the résumé show it as '
        'total site visits. Each '
        'counter started from the visits its site had before it (Cloudflare Web Analytics and Google Search data) '
        f'and counts a browser at most once a day. A project shows its count once it reaches {SHOW_AT} visitors; a '
        'site without a profile entry is counted but never shown, and its url is its counter. A counter that cannot '
        'be read, or reads lower than before, keeps its last count.')


def fetch(url):
    """Return the body of one request to a fixed visit counter host."""
    parsed = urlparse(url)
    check(parsed.scheme == 'https' and parsed.hostname in HOSTS, 'Unexpected visit counter URL')
    for attempt in range(3):
        try:
            request = Request(url, headers={'User-Agent': 'apoorvdarshan-profile-visitors',
                                            'Accept': 'application/json'})
            with urlopen(request, timeout=30) as response:  # nosec B310 # fixed HTTPS hosts checked above
                return response.read(100_000)
        except HTTPError as error:
            error.close()
            if error.code not in (429, 500, 502, 503, 504) or attempt == 2:
                raise
        except (URLError, TimeoutError):
            if attempt == 2:
                raise
        time.sleep(2 ** attempt)


def whole(value, name):
    check(type(value) is int and 0 <= value < 1_000_000_000, f'Invalid visitor count for {name}')
    return value


def validate(config):
    """The configured sites by id, after checking every field."""
    check(isinstance(config, dict) and config.get('version') == 1 and isinstance(config.get('sites'), list)
          and config['sites'], 'Unexpected visitor-sites.json')
    sites = {}
    for site in config['sites']:
        key = site.get('id', '') if isinstance(site, dict) else ''
        check(ID.fullmatch(key) and key not in sites, f'Invalid or duplicate visitor site id: {key!r}')
        check(isinstance(site.get('name'), str) and site['name'], f'Missing name for {key}')
        check(LINK.fullmatch(site.get('link', '')), f'Invalid README link for {key}')
        check(urlparse(site.get('site', '')).scheme == 'https', f'Invalid site URL for {key}')
        if site.get('counter') != 'shared':
            parsed = urlparse(site.get('counter', ''))
            check(parsed.scheme == 'https' and parsed.hostname in HOSTS and ID.fullmatch(site.get('field', '')),
                  f'Invalid counter for {key}')
        sites[key] = site
    return sites


def read(sites, request):
    """Fresh counts by site id, the shared-counter sites without a profile entry, and a problem for every counter
    that failed.

    The shared counter is always read, since every site on it counts toward the header total. The extra ids are None
    when it could not be read.
    """
    counts, extra, problems = {}, None, []
    try:
        listed = json.loads(request(SHARED)).get('sites')
        check(isinstance(listed, dict), 'The shared counter listed no sites')
    except Exception as error:  # Any failure keeps the last counts.
        problems.append(f'shared counter: {type(error).__name__}: {error}')
    else:
        extra = []
        problems += [f'{key}: not on the shared counter' for key, site in sites.items()
                     if site['counter'] == 'shared' and key not in listed]
        for key, value in listed.items():
            if key in sites and sites[key]['counter'] != 'shared':
                continue  # A site with a counter of its own counts once, from that counter.
            try:
                check(ID.fullmatch(key), f'Invalid site id on the shared counter: {key!r}')
                counts[key] = whole(value, key)
            except ValueError as error:
                problems.append(f'{key}: {error}')
            else:
                if key not in sites:
                    extra.append(key)
    for key, site in sites.items():
        if site['counter'] != 'shared':
            try:
                counts[key] = whole(json.loads(request(site['counter'])).get(site['field']), key)
            except Exception as error:  # Any failure keeps the last count.
                problems.append(f'{key}: {type(error).__name__}: {error}')
    return counts, extra, problems


def merge(sites, saved, counts, problems, today):
    """The latest count of every site: a fresh reading, or the last one when the reading failed or fell."""
    previous = {row.get('id'): row for row in saved.get('sites', []) if isinstance(row, dict)}
    rows = {}
    for key in sites:
        old = previous.get(key) or {}
        last = old.get('visitors') if type(old.get('visitors')) is int else None
        value = counts.get(key)
        if value is not None and last is not None and value < last:
            problems.append(f'{key}: counter fell from {last} to {value}; kept {last}')
            value = None
        elif value is not None and last is not None and value > last * 3 + 1000:
            problems.append(f'{key}: implausible jump from {last} to {value}; kept {last}')
            value = None
        if value is not None:
            rows[key] = {'visitors': value, 'checked_on': today}
        elif last is not None and isinstance(old.get('checked_on'), str):
            rows[key] = {'visitors': last, 'checked_on': old['checked_on']}
    return rows


def set_tile(readme, site, label, app=False):
    """Add, refresh or (label None) remove one project's README visitor tile; return the README and the tile's unit.

    An app project (`app`, or its entry has a download tile) gets a Site visits tile and everything else a Visitors tile, so a
    project that gains or loses a download tile switches kind on the next run.
    """
    rows = readme.splitlines(keepends=True)
    matched = [i for i, line in enumerate(rows) if f'<strong><a href="{site["link"]}">' in line]
    check(len(matched) == 1, f'Expected one README entry for {site["name"]}')
    i = matched[0]
    line, found = TILE.subn('', rows[i])
    check(found <= 1, f'Duplicate visitor tile for {site["name"]}')
    unit = 'site visits' if app or DOWNLOADS.search(line) else 'visitors'
    if label is not None:
        # The tile goes after the name and any star or download badge, before the description.
        head, strong, tail = line.partition('</strong>')
        separator = '<br>' if '<br>' in tail else ' - '
        check(strong and separator in tail, f'Missing description boundary for {site["name"]}')
        image = ' ' + project_tile(unit.capitalize(), label)
        line = head + strong + tail.replace(separator, image + separator, 1)
    rows[i] = line
    return ''.join(rows), unit


def set_resume_count(resume, site, label, unit='visitors'):
    """Add, refresh or (label None) remove the visitor count on the project's résumé heading, if it has one."""
    rows = resume.splitlines(keepends=True)
    matched = [i for i, line in enumerate(rows)
               if line.lstrip().startswith(r'\resumeProjectHeading') and ('\\href{' + site['link'] + '}') in line]
    check(len(matched) <= 1, f'Duplicate resume entry for {site["name"]}')
    if not matched:
        return resume
    i = matched[0]
    line, found = RESUME_COUNT.subn('', rows[i])
    check(found <= 1, f'Duplicate resume visitor count for {site["name"]}')
    if label is not None:
        check(r' \textnormal{' in line, f'Missing resume description boundary for {site["name"]}')
        line = line.replace(r' \textnormal{', r' $|$ {\small ' + label + ' ' + unit + r'} \textnormal{', 1)
    rows[i] = line
    return ''.join(rows)


def update(readme_path, resume_path, config, now, request=fetch):
    """Refresh the audit snapshot, the README tiles and header badge, and the résumé."""
    sites = validate(config)
    snapshot_path = readme_path.parent / 'profile-automation/visitor-counts.json'
    saved = json.loads(snapshot_path.read_text()) if snapshot_path.exists() else {}
    today = now.date().isoformat()
    counts, extra, problems = read(sites, request)
    if extra is None:
        # The shared counter could not be read: its sites without a profile entry keep their last counts too.
        extra = [row['id'] for row in saved.get('sites', [])
                 if isinstance(row, dict) and isinstance(row.get('id'), str) and ID.fullmatch(row['id'])
                 and row['id'] not in sites and row.get('counter') == 'shared counter']
    keys = [*sites, *extra]
    rows = merge(keys, saved, counts, problems, today)
    check(rows, 'No visitor counts available')
    ordered = sorted(
        ({'id': key, 'name': sites[key]['name'], 'url': sites[key]['site'], 'visitors': rows[key]['visitors'],
          'shown': rows[key]['visitors'] >= SHOW_AT, 'checked_on': rows[key]['checked_on'],
          'counter': 'shared counter' if sites[key]['counter'] == 'shared' else "the site's own counter"}
         if key in sites else
         # A shared-counter site without a profile entry counts toward the total but never gets a tile.
         {'id': key, 'name': key, 'url': f'{SHARED}/{key}', 'visitors': rows[key]['visitors'], 'shown': False,
          'checked_on': rows[key]['checked_on'], 'counter': 'shared counter'}
         for key in keys if key in rows),
        key=lambda row: (-row['visitors'], row['name'].lower()))
    total = sum(row['visitors'] for row in ordered)
    missing = [key for key in keys if key not in rows]
    oldest = (now.date() - timedelta(days=STALE_DAYS)).isoformat()
    stale = [row['id'] for row in ordered if row['checked_on'] < oldest]
    unchanged = ({row.get('id'): row.get('visitors') for row in saved.get('sites', []) if isinstance(row, dict)}
                 == {row['id']: row['visitors'] for row in ordered})
    result = {
        'version': 1,
        'metric': "site visits across Apoorv Darshan's websites, from each site's own visit counter",
        'total': total,
        'badge': badge(total),
        'show_at': SHOW_AT,
        'sites_counted': len(ordered),
        # Changes only when a count does.
        'updated_on': (saved.get('updated_on') if unchanged else None) or today,
        'note': NOTE,
        'sites': ordered,
    }
    readme, resume = readme_path.read_text(), resume_path.read_text()
    downloads_path = readme_path.parent / 'profile-automation/total-downloads.json'
    apps = {row['link'] for row in json.loads(downloads_path.read_text())['projects']} if downloads_path.exists() else set()
    image = (f'<img alt="Total site visits: {result["badge"]}" src="https://apoorvdarshan.com/badges/'
             f'total-site-visits/v1/{quote(result["badge"], safe="")}.svg">')
    readme, found = HEADER.subn(lambda _: image, readme)
    check(found == 1, 'Expected one total site visits badge in the README header')
    resume, found = RESUME_TOTAL.subn(lambda match: match[1] + result['badge'] + match[2], resume)
    check(found == 1, 'Expected one total site visits line in the resume')
    for row in ordered:
        if row['id'] not in sites:
            continue  # No profile entry, so no tile.
        label = badge(row['visitors']) if row['shown'] else None
        readme, unit = set_tile(readme, sites[row['id']], label, sites[row['id']]['link'] in apps)
        resume = set_resume_count(resume, sites[row['id']], label, unit)
    # Every check passed; replace each managed file atomically, and only when it changed.
    outputs = {readme_path: readme, resume_path: resume, snapshot_path: json.dumps(result, indent=2) + '\n'}
    for path, content in outputs.items():
        if not path.exists() or path.read_text() != content:
            path.parent.mkdir(parents=True, exist_ok=True)
            temporary = path.with_name(path.name + '.tmp')
            temporary.write_text(content)
            temporary.replace(path)
    return result, problems, missing, stale


def main():
    config = json.loads(Path(__file__).with_name('visitor-sites.json').read_text())
    readme_path = Path(os.environ.get('PROFILE_README_PATH', '../README.md'))
    resume_path = Path(os.environ.get('PROFILE_RESUME_PATH', '../resume/Apoorv_Darshan_Resume.tex'))
    result, problems, missing, stale = update(readme_path, resume_path, config, datetime.now(timezone.utc))
    lines = [f'## Total site visits: {result["total"]:,} ({result["badge"]})', '',
             f'A project shows its count from {SHOW_AT} visitors.', '',
             '| Site | Visitors | Shown | Counter | Last read |', '| --- | ---: | --- | --- | --- |']
    lines += [f'| [{row["name"]}]({row["url"]}) | {row["visitors"]:,} | {"yes" if row["shown"] else "no"} | '
              f'{row["counter"]} | {row["checked_on"]} |' for row in result['sites']]
    summary = '\n'.join(lines) + '\n'
    print(summary)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as handle:
            handle.write(summary + '\n')
    for problem in problems:
        print(f'::warning::{problem}')
    if missing or stale:
        print(f'::error::Visitor counts never read ({", ".join(missing) or "none"}) or older than {STALE_DAYS} days '
              f'({", ".join(stale) or "none"}). The badge keeps their last counts.')
        raise SystemExit(1)


if __name__ == '__main__':
    main()
