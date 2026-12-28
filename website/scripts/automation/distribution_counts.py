"""Daily distribution events and Chrome Web Store installs, with independent cached sources.

npm + release assets count requests, not unique installs. Homebrew casks fetch
these same release assets, so Homebrew is attribution, never an additional sum.
Docker Hub pulls are separate files, so they are added. Formulae in Homebrew itself
are built and served by Homebrew, so their installs are added too.
"""
from datetime import date, datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import time
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlparse

from download_badges import RESUME_DOWNLOADS, badge, check, enough, hide_download_copy, project_tile, resume_count


def fetch(url, github=False, chrome=False):
    parsed = urlparse(url)
    check(parsed.scheme == 'https' and parsed.hostname in ('api.github.com', 'chromewebstore.googleapis.com', 'hub.docker.com', 'formulae.brew.sh'), 'Unexpected distribution API URL')
    headers = {'User-Agent': 'apoorvdarshan-profile-metrics', 'Accept-Language': 'en-US,en;q=0.9'}
    if chrome:
        check(url.startswith('https://chromewebstore.googleapis.com/v2/publishers/'), 'Unexpected authenticated host')
        token = os.environ.get('CWS_ACCESS_TOKEN')
        check(bool(token), 'Chrome Web Store access token unavailable')
        headers['Authorization'] = 'Bearer ' + token
    if github:
        check(url.startswith('https://api.github.com/'), 'Unexpected authenticated host')
        headers['Accept'] = 'application/vnd.github+json'
        if os.environ.get('GH_TOKEN'):
            headers['Authorization'] = 'Bearer ' + os.environ['GH_TOKEN']
    for attempt in range(4):
        try:
            with urlopen(Request(url, headers=headers), timeout=30) as response:  # nosec B310 # fixed HTTPS hosts checked above
                text = response.read().decode('utf-8')
            return json.loads(text) if github or chrome else text
        except HTTPError as error:
            if error.code not in (429, 500, 502, 503, 504) or attempt == 3:
                raise
        except (URLError, TimeoutError, ConnectionError):
            if attempt == 3:
                raise
        time.sleep(2 ** attempt)


def release_count(item, request=fetch):
    assets, seen = [], set()
    for page in range(1, 1001):
        url = f'https://api.github.com/repos/{item["repo"]}/releases?per_page=100&page={page}'
        releases = request(url, github=True)
        check(isinstance(releases, list), 'Invalid release response')
        for release in releases:
            if release['draft'] or release['prerelease']:
                continue
            # GitHub's embedded assets list can be paginated separately.
            for asset_page in range(1, 1001):
                endpoint = f'https://api.github.com/repos/{item["repo"]}/releases/{release["id"]}/assets?per_page=100&page={asset_page}'
                batch = request(endpoint, github=True)
                check(isinstance(batch, list), 'Invalid asset response')
                for asset in batch:
                    if not re.fullmatch(item['asset_pattern'], asset['name']):
                        continue
                    check(asset['id'] not in seen, 'Duplicate release asset')
                    seen.add(asset['id'])
                    count = asset['download_count']
                    check(type(count) is int and count >= 0, 'Invalid asset download count')
                    assets.append({'id': asset['id'], 'name': asset['name'], 'tag': release['tag_name'],
                                   'downloads': count, 'url': asset['browser_download_url']})
                if len(batch) < 100:
                    break
            else:
                raise ValueError('Asset pagination limit exceeded')
        if len(releases) < 100:
            break
    else:
        raise ValueError('Release pagination limit exceeded')
    return {'count': sum(a['downloads'] for a in assets), 'assets': assets,
            'metric': 'downloads of available stable release assets',
            'url': f'https://github.com/{item["repo"]}/releases'}


def docker_pulls(image, request=fetch):
    """Lifetime pulls of a public image, from Docker Hub's keyless API."""
    check(re.fullmatch('[a-z0-9]+/[a-z0-9._-]+', image), 'Invalid Docker image')
    url = f'https://hub.docker.com/v2/repositories/{image}/'
    data = json.loads(request(url))
    check(isinstance(data, dict) and f'{data.get("namespace")}/{data.get("name")}' == image,
          'Docker Hub returned a different image')
    count = data.get('pull_count')
    check(type(count) is int and count >= 0, 'Invalid Docker pull count')
    return {'image': image, 'count': count, 'url': url}


def homebrew_installs(item, previous, today, request=fetch):
    """Installs of a formula in Homebrew itself, from its public opt-out analytics.

    Homebrew only publishes the last 30, 90 and 365 days. In a formula's first year the
    365-day figure is its whole life. After that, each full 30 days are added to the last
    saved total, so no day is counted twice.
    """
    check(re.fullmatch('[a-z0-9][a-z0-9@+_.-]*', item['formula']), 'Invalid formula')
    url = f'https://formulae.brew.sh/api/formula/{item["formula"]}.json'
    data = json.loads(request(url))
    check(data.get('name') == item['formula'] and data.get('tap') == 'homebrew/core', 'Homebrew returned a different formula')

    def window(days):
        rows = data['analytics']['install'][days].values()
        check(all(type(n) is int and n >= 0 for n in rows), 'Invalid Homebrew install count')
        return sum(rows)

    count, counted_to = (previous['count'], previous['counted_to']) if previous else (0, item['since'])
    now = date.fromisoformat(today)
    if (now - date.fromisoformat(item['since'])).days < 365:
        count, counted_to = max(count, window('365d')), today
    else:
        check(previous, 'The first year of Homebrew installs is missing')
        if (now - date.fromisoformat(counted_to)).days >= 30:
            count, counted_to = count + window('30d'), today
    return {'formula': item['formula'], 'count': count, 'counted_to': counted_to,
            'url': f'https://formulae.brew.sh/formula/{item["formula"]}'}


def chrome_installs(item, publisher, today, request=fetch, new=False):
    """Lifetime Chrome Web Store installs: the sum of the store's daily install counts.

    The store counts every install request, including automated ones, and never
    subtracts uninstalls. This is the publisher-only figure, not the public user count.
    An item that isn't public yet has no history: with `new` it counts as 0.
    """
    check(re.fullmatch('[a-p]{32}', item['id']), 'Invalid store ID')
    check(re.fullmatch('[0-9a-f-]{36}', publisher), 'Invalid publisher ID')
    year, month, day = (int(part) for part in today.split('-'))
    base = f'https://chromewebstore.googleapis.com/v2/publishers/{publisher}/items/{item["id"]}:queryMetrics'
    params = {'metrics': 'installs', 'pageSize': 1000, 'timeSpec.lastDate.year': year,
              'timeSpec.lastDate.month': month, 'timeSpec.lastDate.day': day}
    total, dates, token = 0, set(), None
    for _ in range(100):
        query = dict(params, **({'pageToken': token} if token else {}))
        data = request(base + '?' + urlencode(query), chrome=True)
        check(isinstance(data, dict), 'Invalid Chrome metrics response')
        for row in data.get('metricRows', []):
            date = row.get('date', {})
            key = (date.get('year'), date.get('month'), date.get('day'))
            check(all(type(part) is int for part in key) and key not in dates, 'Invalid or duplicate metrics date')
            dates.add(key)
            values = [v for v in row.get('metricValues', []) if v.get('metric') == 'installs']
            check(len(values) <= 1, 'Duplicate installs metric')
            if values:
                number = values[0].get('value', '0')
                check(isinstance(number, str) and number.isdigit(), 'Invalid installs value')
                total += int(number)
        token = data.get('nextPageToken')
        if not token:
            break
    else:
        raise ValueError('Chrome metrics pagination limit exceeded')
    check(dates or new, 'No Chrome install history returned')
    first = min(dates) if dates else None
    return {'count': total, 'metric': 'lifetime Chrome Web Store installs (store install requests, uninstalls not subtracted)',
            'history_start': f'{first[0]:04d}-{first[1]:02d}-{first[2]:02d}' if first else None, 'days': len(dates),
            'url': 'https://chromewebstore.google.com/detail/' + item['slug'] + '/' + item['id']}


def update_copy(readme, resume, item, label, users=False):
    link = 'https://github.com/' + item['repo']
    kind = 'Users' if users else 'Downloads'
    image = project_tile(kind, label)
    rows = readme.splitlines(keepends=True)
    indices = [i for i, row in enumerate(rows) if f'<strong><a href="{link}">' in row]
    check(len(indices) == 1, 'Expected one README project: ' + item['name'])
    if not users and not enough(label):
        return hide_download_copy(readme, resume, link)
    i = indices[0]
    pattern = r'<img\b[^>]*alt="(?:Downloads|Users): [^"]*"[^>]*>'
    if re.search(pattern, rows[i]):
        rows[i], count = re.subn(pattern, lambda _: image, rows[i])
        check(count == 1, 'Duplicate metric badge')
    else:
        check(' - ' in rows[i], 'Missing project description boundary')
        rows[i] = rows[i].replace(' - ', ' ' + image + ' - ', 1)
    readme = ''.join(rows)
    if item.get('resume') is False:
        return readme, resume
    rows = resume.splitlines(keepends=True)
    indices = [i for i, row in enumerate(rows) if row.lstrip().startswith(r'\resumeProjectHeading') and '\\href{' + link + '}' in row]
    check(len(indices) == 1, 'Expected one resume project: ' + item['name'])
    i = indices[0]
    display = resume_count(label, 'users' if users else 'downloads')
    if RESUME_DOWNLOADS.search(rows[i]):
        rows[i], count = RESUME_DOWNLOADS.subn(lambda _: display, rows[i])
        check(count == 1, 'Duplicate resume metric')
    else:
        check(r' \textnormal{' in rows[i], 'Missing resume description boundary')
        rows[i] = rows[i].replace(r' \textnormal{', r' $|$ {\small ' + display + r'} \textnormal{', 1)
    return readme, ''.join(rows)


def npm_total(names, packages):
    if isinstance(names, str):
        names = [names]
    check(len(names) == len(set(names)), 'Duplicate npm package')
    counts = [packages[name]['downloads'] for name in names]
    check(all(type(n) is int and n >= 0 for n in counts), 'Invalid saved npm count')
    return sum(counts)


def main():
    config = json.loads(Path(__file__).with_name('distribution-counts.json').read_text())
    readme_path = Path(os.environ.get('PROFILE_README_PATH', '../README.md'))
    resume_path = Path(os.environ['PROFILE_RESUME_PATH'])
    snapshot_path = readme_path.parent / 'profile-automation/distribution-counts.json'
    saved = json.loads(snapshot_path.read_text()) if snapshot_path.exists() else {'version': 1, 'sources': {}}
    today = datetime.now(timezone.utc).date().isoformat()
    npm = json.loads((snapshot_path.parent / 'npm-downloads.json').read_text())
    ios = json.loads((resume_path.parent / 'ios-downloads.json').read_text())
    mobile_configs = json.loads(Path(__file__).with_name('ios-downloads.json').read_text())['apps']
    readme, resume = readme_path.read_text(), resume_path.read_text()
    pypi = None
    errors = []
    for kind, items in [('releases', config['releases']), ('extensions', config['extensions'])]:
        for item in items:
            key = kind + ':' + item['repo']
            previous = saved['sources'].get(key)
            # Extensions moved from public users to publisher installs; the metric is part of the cache key.
            fingerprinted = item if kind == 'releases' else {**item, 'metric': 'installs'}
            fingerprint = hashlib.sha256(json.dumps(fingerprinted, sort_keys=True).encode()).hexdigest()
            try:
                if (previous and previous.get('checked_on') == today and previous.get('config_sha256') == fingerprint
                        and os.environ.get('DISTRIBUTION_FORCE') != 'true'):
                    result = dict(previous)
                else:
                    if kind == 'releases':
                        result = release_count(item)
                        if item.get('docker'):
                            result['docker'] = docker_pulls(item['docker'])
                        if item.get('homebrew_core'):
                            result['homebrew_core'] = homebrew_installs(item['homebrew_core'], (previous or {}).get('homebrew_core'), today)
                        if item.get('chrome_store'):
                            before = (previous or {}).get('chrome_store')
                            result['chrome_store'] = chrome_installs(item['chrome_store'], config['chrome_publisher'], today,
                                                                     new=not (before and before['count']))
                    else:
                        check(re.fullmatch('[a-z0-9-]+', item['slug']), 'Invalid store slug')
                        result = chrome_installs(item, config['chrome_publisher'], today)
                        if item.get('asset_pattern'):
                            result['github'] = release_count(item)
                    result.update(checked_on=today, config_sha256=fingerprint)
            except Exception as error:
                errors.append(f'{key}: {type(error).__name__}: {error}')
                if not previous or previous.get('config_sha256') != fingerprint:
                    continue
                result = dict(previous)
            total = result['count']
            breakdown = {'github_release_downloads': total} if kind == 'releases' else {'chrome_installs': total}
            if kind == 'extensions' and item.get('asset_pattern'):
                number = result['github']['count']
                total += number
                breakdown['github_release_downloads'] = number
            if item.get('npm'):
                number = npm_total(item['npm'], npm['packages'])
                total += number
                breakdown['npm_downloads'] = number
                result['npm_as_of'] = npm['as_of']
            if item.get('pypi'):
                if pypi is None:
                    pypi = json.loads((snapshot_path.parent / 'pypi-downloads.json').read_text())
                project = pypi['projects'].get(item['pypi'])
                if project is None:
                    # A new project has no PyPI total for its first days; its GitHub downloads count meanwhile.
                    check(item['pypi'] in pypi.get('pending', {}), 'Missing PyPI count: ' + item['pypi'])
                    result.pop('pypi_as_of', None)
                else:
                    number = project['downloads']
                    check(type(number) is int and number >= 0, 'Invalid saved PyPI count')
                    total += number
                    breakdown['pypi_downloads'] = number
                    result['pypi_as_of'] = project['checked_on']
            if item.get('docker'):
                number = result['docker']['count']
                total += number
                breakdown['docker_pulls'] = number
            if item.get('homebrew_core'):
                number = result['homebrew_core']['count']
                total += number
                breakdown['homebrew_installs'] = number
            if item.get('chrome_store'):
                number = result['chrome_store']['count']
                total += number
                breakdown['chrome_installs'] = number
            if item.get('mobile'):
                c = next(c for c in mobile_configs if c['name'] == item['name'])
                row = ios['apps'][c['id']]
                number = row['display_total']
                check(type(number) is int and number >= 0, 'Invalid saved mobile count')
                total += number
                breakdown['store_first_time_downloads'] = number
            if item.get('homebrew'):
                result['homebrew'] = {'package': item['homebrew'], 'counted_via': 'github_release_downloads',
                                      'note': 'Homebrew fetches the same GitHub assets; never add Homebrew installs again.'}
            label = badge(total)
            result.update(display_total=total, badge=label, breakdown=breakdown)
            readme, resume = update_copy(readme, resume, item, label)
            saved['sources'][key] = result
    saved['note'] = 'Download events include repeat, CI and updater requests, not unique users. PyPI totals come from pepy; GitHub wheel/sdist downloads are separate files. npm installers may fetch GitHub assets too. Tap packages are included only via shared GitHub assets; formulae in Homebrew itself add its public install analytics. Deleted releases cannot be reconstructed. Chrome installs are the store lifetime install requests from the publisher metrics API, uninstalls not subtracted.'
    for path, text in [(readme_path, readme), (resume_path, resume), (snapshot_path, json.dumps(saved, indent=2) + '\n')]:
        if not path.exists() or path.read_text() != text:
            path.parent.mkdir(parents=True, exist_ok=True)
            temp = path.with_name(path.name + '.tmp')
            temp.write_text(text)
            temp.replace(path)
    for key, row in saved['sources'].items():
        print(key, row['breakdown'], '=>', row['badge'], 'checked', row['checked_on'])
    if errors:
        for error in errors:
            print('::warning::' + error)
        raise SystemExit('Some distribution sources failed; retained verified values where available.')


if __name__ == '__main__':
    main()
