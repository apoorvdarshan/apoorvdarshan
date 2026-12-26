"""Add the exact download count of every project into one header total.

Runs after every per-source download step. Each source keeps its own verified
snapshot and README tile; this step only reads them back, in the order the
workflow writes those tiles, so a combined count from distribution_counts.py
replaces the subtotal it already includes and every project counts once. Each
visible tile is checked against its exact count before any file changes, so a
mismatch keeps the previous total. Projects below DOWNLOADS_SHOW_AT downloads
show no tile but still count toward the total.
"""
import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote

from download_badges import DOWNLOADS_SHOW_AT, badge, check

TILE = re.compile(r'<img\b[^>]*alt="Downloads: ([^"]*)"[^>]*>')
ENTRY = re.compile(r'<strong><a href="([^"]+)">')
HEADER = re.compile(r'<img alt="Total downloads: [^"]*" '
                    r'src="https://apoorvdarshan\.com/badges/total-downloads/v[0-9]+/[^"]*\.svg">')
RESUME = re.compile(r'(\\textbf\{)[^{}$\\]+( total downloads\})')
BREAKDOWN = {
    'github_release_downloads': 'GitHub release downloads',
    'npm_downloads': 'npm downloads',
    'pypi_downloads': 'PyPI downloads',
    'docker_pulls': 'Docker Hub pulls',
    'store_first_time_downloads': 'App Store + Google Play first-time downloads',
    'chrome_installs': 'Chrome Web Store installs',
}
NOTE = ('Sum of the exact download counts of every project, those too small to show a tile '
        f'(below {DOWNLOADS_SHOW_AT}) included, one per project: first-time App Store '
        'and Google Play downloads, Chrome Web Store installs, and npm, PyPI, Docker Hub, GitHub release and itch.io '
        'download events. Repeat, CI and automated downloads are included, so this is not a count of unique '
        'users. The per-source snapshots in this folder have the details.')


def utc_today():
    return datetime.now(timezone.utc).date().isoformat()


def load(path):
    return json.loads(Path(path).read_text())


def exact_counts(audit, resume_dir):
    """Map each README link to its exact count, applying sources in the order the workflow writes tiles."""
    configs = Path(__file__).resolve().parent
    counts = {}

    def put(link, name, row, field, source):
        if row is None:
            return  # Never verified: its step leaves no tile, so it adds nothing.
        number = row[field]
        check(type(number) is int and number >= 0, f'Invalid saved download count for {name}')
        counts[link] = {'name': name, 'link': link, 'downloads': number, 'source': source}

    ios = load(resume_dir / 'ios-downloads.json')['apps']
    for app in load(configs / 'ios-downloads.json')['apps']:
        store = 'App Store + Google Play' if app.get('android_package') else 'App Store'
        put(app['link'], app['name'], ios.get(app['id']), 'display_total', store + ' first-time downloads')
    npm = load(audit / 'npm-downloads.json')['packages']
    for package in load(configs / 'npm-downloads.json')['packages']:
        if not package.get('distribution_only'):
            put(package['link'], package['name'], npm.get(package['package']), 'downloads', 'npm downloads')
    pypi = load(audit / 'pypi-downloads.json')['projects']
    for project in load(configs / 'pypi-downloads.json')['projects']:
        put(project['link'], project['name'], pypi.get(project['project']), 'downloads', 'PyPI downloads')
    itch = load(audit / 'itch-downloads.json')['games']
    for game in load(configs / 'itch-downloads.json')['games']:
        row = itch.get(str(game['game_id']))
        stores = []
        if row and 'ios_first_time' in row:
            stores.append('App Store')
        if game.get('android_package'):
            stores.append('Google Play')
        source = 'itch.io downloads'
        if stores:
            source += ' + ' + ' + '.join(stores) + ' first-time downloads'
        put(game['link'], game['name'], row, 'display_total', source)
    config = load(configs / 'distribution-counts.json')
    sources = load(audit / 'distribution-counts.json')['sources']
    for kind in ('releases', 'extensions'):
        for item in config[kind]:
            row = sources.get(f'{kind}:{item["repo"]}')
            source = row and ' + '.join(BREAKDOWN.get(key, key) for key in row['breakdown'])
            put('https://github.com/' + item['repo'], item['name'], row, 'display_total', source)
    return counts


def check_tiles(readme, counts):
    """Every visible tile must show its exact count's label, and every project with enough downloads must show its tile."""
    tiles = {}
    for line in readme.splitlines():
        labels = TILE.findall(line)
        if not labels:
            continue
        links = ENTRY.findall(line)
        check(len(labels) == 1 and len(links) == 1, 'A README download tile must sit in one linked project entry')
        check(links[0] not in tiles, f'Duplicate README download tile for {links[0]}')
        tiles[links[0]] = labels[0]
    unknown = sorted(set(tiles) - set(counts))
    check(not unknown, 'README download tiles without a verified count: ' + ', '.join(unknown))
    for link, row in counts.items():
        shown = tiles.get(link)
        check(shown == (badge(row['downloads']) if row['downloads'] >= DOWNLOADS_SHOW_AT else None),
              f'README tile for {row["name"]} ({shown}) does not match its verified count {row["downloads"]}')


def main():
    readme_path = Path(os.environ.get('PROFILE_README_PATH', '../README.md'))
    resume_path = Path(os.environ['PROFILE_RESUME_PATH'])
    audit = readme_path.parent / 'profile-automation'
    snapshot_path = audit / 'total-downloads.json'
    readme, resume = readme_path.read_text(), resume_path.read_text()
    counts = exact_counts(audit, resume_path.parent)
    check_tiles(readme, counts)
    projects = sorted((row for row in counts.values() if row['downloads']),
                      key=lambda row: (-row['downloads'], row['name'].lower()))
    total = sum(row['downloads'] for row in projects)
    label = badge(total)
    image = (f'<img alt="Total downloads: {label}" src="https://apoorvdarshan.com/badges/total-downloads/v2/'
             f'{quote(label, safe="")}.svg">')
    readme, found = HEADER.subn(lambda _: image, readme)
    check(found == 1, 'Expected one total downloads badge in the README header')
    resume, found = RESUME.subn(lambda match: match[1] + label + match[2], resume)
    check(found == 1, 'Expected one total downloads line in the resume')
    saved = load(snapshot_path) if snapshot_path.exists() else {}
    unchanged = saved.get('projects') == projects
    result = {
        'version': 1,
        'metric': 'total downloads across every project',
        'total': total,
        'badge': label,
        'projects_counted': len(projects),
        # Changes only when a count does, so six-hourly runs leave the file alone otherwise.
        'updated_on': (saved.get('updated_on') if unchanged else None) or utc_today(),
        'note': NOTE,
        'projects': projects,
    }
    # Every check passed; replace each managed file atomically, and only when it changed.
    outputs = {readme_path: readme, resume_path: resume, snapshot_path: json.dumps(result, indent=2) + '\n'}
    for path, content in outputs.items():
        if not path.exists() or path.read_text() != content:
            path.parent.mkdir(parents=True, exist_ok=True)
            temporary = path.with_name(path.name + '.tmp')
            temporary.write_text(content)
            temporary.replace(path)
    lines = [f'## Total downloads: {total:,} ({label})', '', '| Project | Downloads | Source |', '| --- | ---: | --- |']
    lines += [f'| {row["name"]} | {row["downloads"]:,} | {row["source"]} |' for row in projects]
    lines += ['', 'Store installs and download events, one count per project; not unique users.', '']
    summary = '\n'.join(lines)
    print(summary)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as handle:
            handle.write(summary + '\n')


if __name__ == '__main__':
    main()
