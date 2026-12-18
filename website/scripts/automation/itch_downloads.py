"""Daily lifetime itch.io downloads for configured games.

Source: itch.io's server-side API, GET /profile/games, which lists games
the account can edit with their dashboard totals. It needs the account's API key,
sent only in the Authorization header. Each configured game is pinned by its
numeric id and its public page URL before a count is accepted.
"""
from datetime import date, datetime, timezone
from email.utils import parsedate_to_datetime
import hashlib
import json
from math import ceil
import os
from pathlib import Path
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from download_badges import badge, check, upsert_download_copy

CONFIG = Path(__file__).with_name('itch-downloads.json')
SOURCE = 'https://api.itch.io/profile/games'
LIMIT = 4_000_000
MAX_RETRY_WAIT = 180
METRIC = 'lifetime itch.io downloads plus verified first-time App Store and Google Play downloads where configured'
NOTE = ('itch.io dashboard download totals: every download of any file on the game page, including the free '
        'demo and repeat downloads, so not unique players or purchases.')


def rate_limit_delay(attempt, headers):
    """Allow a minute for the rate limit to clear, doubling on the second retry."""
    delay = 60 * 2 ** attempt
    value = (headers or {}).get('Retry-After', '').strip()
    if not value:
        return delay
    try:
        if value.isdigit():
            return max(delay, int(value))
        until = parsedate_to_datetime(value)
        return max(delay, ceil((until - datetime.now(timezone.utc)).total_seconds()))
    except (ValueError, TypeError, OverflowError):
        return delay


def read(key):
    check(isinstance(key, str) and key.strip(), 'Missing ITCH_API_KEY')
    # Fixed HTTPS URL; the key travels only in the header and is never logged or stored.
    request = Request(SOURCE, headers={'User-Agent': 'apoorvdarshan-profile-downloads', 'Accept': 'application/json'})
    request.add_unredirected_header('Authorization', 'Bearer ' + key.strip())
    for attempt in range(3):
        delay = 2 ** attempt
        try:
            with urlopen(request, timeout=30) as response:  # nosec B310 # fixed HTTPS URL above
                body = response.read(LIMIT + 1)
            check(len(body) <= LIMIT, 'Oversized itch.io response')
            return body.decode('utf-8')
        except HTTPError as error:
            error.close()
            if error.code not in (429, 500, 502, 503, 504) or attempt == 2:
                raise
            if error.code == 429:
                delay = rate_limit_delay(attempt, error.headers)
                if delay > MAX_RETRY_WAIT:
                    print('itch.io requested a longer wait; deferring to the next refresh.')
                    raise
                print(f'itch.io rate limit (HTTP 429); retrying in {delay}s.', flush=True)
        except (URLError, TimeoutError, ConnectionError):
            if attempt == 2:
                raise
        time.sleep(delay)


def games(text):
    data = json.loads(text)
    check(isinstance(data, dict), 'Unexpected itch.io response')
    check(not data.get('errors'), 'itch.io rejected the request')
    listed = data.get('games')
    # An account with no games answers with an empty object instead of a list.
    check(listed is None or isinstance(listed, (list, dict)), 'Unexpected itch.io games list')
    return [game for game in (listed or []) if isinstance(game, dict)] if isinstance(listed, list) else []


def same_page(url, page):
    return isinstance(url, str) and url.strip().rstrip('/').lower() == page.rstrip('/').lower()


def refresh(item, today, previous, listed):
    """(row, None) for a verified count, or (None, reason) while the game has nothing to show yet."""
    check(type(item.get('game_id')) is int and item['game_id'] > 0, 'Invalid configured itch.io game id')
    matched = [game for game in listed if game.get('id') == item['game_id']]
    check(len(matched) == 1, f'itch.io does not list game {item["game_id"]} once')
    game = matched[0]
    check(same_page(game.get('url'), item['page']), 'itch.io game page does not match the configured page')
    if not game.get('published'):
        check(not previous, f'{item["name"]} is no longer published; retain verified count')
        return None, 'not published yet'
    total = game.get('downloads_count')
    check(type(total) is int and total >= 0, 'itch.io download total is not an exact integer')
    # A lifetime counter never falls; a lower value means a different game or a changed metric.
    check(not previous or total >= previous['downloads'], 'itch.io download total fell; retain verified count')
    if total == 0:
        # Never show a 0 badge: it appears with the first download.
        return None, 'no downloads yet'
    return {'name': item['name'], 'link': item['link'], 'page': item['page'], 'game_id': item['game_id'],
            'downloads': total, 'badge': badge(total), 'checked_on': str(today), 'source': SOURCE}, None


def with_stores(row, item, android, ios):
    """Always rebuild from raw itch.io downloads, even when reusing a saved listing."""
    row = dict(row)
    package = item.get('android_package')
    other = 0
    if package:
        report = (android or {}).get('apps', {}).get(package)
        check(report is not None, f'Missing verified Android snapshot for {item["name"]}')
        other = report.get('first_time')
        check(type(other) is int and other >= 0, 'Invalid Android first-time count')
        row.update(android_package=package, android_first_time=other, android_as_of=report['as_of'])
    app_id = item.get('ios_app_id')
    if app_id:
        report = ios.get('apps', {}).get(app_id)
        if report is None:
            check(ios.get('pending', {}).get(app_id) == item['name'] and 'ios_first_time' not in row,
                  f'Missing verified iOS snapshot for {item["name"]}')
            row.update(ios_app_id=app_id, ios_pending=True)
        else:
            first_time = report.get('first_time')
            check(report['name'] == item['name'] and type(first_time) is int and first_time >= 0,
                  'Invalid iOS first-time count or game')
            date.fromisoformat(report['as_of'])
            row.pop('ios_pending', None)
            row.update(ios_app_id=app_id, ios_first_time=first_time, ios_as_of=report['as_of'])
            other += first_time
    row['display_total'] = row['downloads'] + other
    row['badge'] = badge(row['display_total'])
    return row


def utc_today():
    return datetime.now(timezone.utc).date()


def main():
    today = utc_today()
    config = json.loads(CONFIG.read_text())
    readme_path = Path(os.environ.get('PROFILE_README_PATH', '../README.md'))
    resume_path = Path(os.environ['PROFILE_RESUME_PATH'])
    snapshot_path = readme_path.parent / 'profile-automation/itch-downloads.json'
    saved = json.loads(snapshot_path.read_text()) if snapshot_path.exists() else {'version': 1}
    check(saved.get('version') == 1, 'Unknown itch.io snapshot version')
    force = os.environ.get('ITCH_DOWNLOADS_FORCE') == 'true'
    keys = [str(item['game_id']) for item in config['games']]
    check(len(keys) == len(set(keys)), 'Duplicate configured itch.io game')
    readme, resume = readme_path.read_text(), resume_path.read_text()
    android_path = resume_path.parent / 'android-downloads.json'
    android = json.loads(android_path.read_text()) if android_path.exists() else {}
    ios_path = resume_path.parent / 'ios-downloads.json'
    ios = json.loads(ios_path.read_text()) if ios_path.exists() else {}
    projects, pending, errors = {}, {}, []
    listed = listing_error = None
    for key, item in zip(keys, config['games']):
        fingerprint = hashlib.sha256(json.dumps(item, sort_keys=True).encode()).hexdigest()
        previous = saved.get('games', {}).get(key)
        if (previous and previous.get('checked_on') == str(today) and previous.get('source') == SOURCE
                and previous.get('config_sha256') == fingerprint and not force):
            row = previous
        else:
            # Every game shares the same account listing and retry budget.
            if listed is None and listing_error is None:
                try:
                    listed = games(read(os.environ.get('ITCH_API_KEY', '')))
                except Exception as error:
                    listing_error = f'{type(error).__name__}: {error}'
            failure = listing_error
            if failure is None:
                try:
                    row, reason = refresh(item, today, previous, listed)
                except Exception as error:
                    failure = f'{type(error).__name__}: {error}'
            if failure:
                # Keep the last verified count (and its README tile); the final health check reports this.
                errors.append(f'{key}: {failure}')
                if not previous:
                    continue
                row = previous
            elif not row:
                pending[key] = reason
                continue
            else:
                row['config_sha256'] = fingerprint
        row = with_stores(row, item, android, ios)
        projects[key] = row
        readme, resume = upsert_download_copy(readme, resume, item, row['badge'])
    result = {'version': 1, 'metric': METRIC, 'note': NOTE, 'games': projects}
    if pending:
        result['pending'] = pending
    # Every response and both outputs are validated before any managed file is replaced.
    outputs = {readme_path: readme, resume_path: resume, snapshot_path: json.dumps(result, indent=2) + '\n'}
    for path, content in outputs.items():
        if not path.exists() or path.read_text() != content:
            path.parent.mkdir(parents=True, exist_ok=True)
            temporary = path.with_name(path.name + '.tmp')
            temporary.write_text(content)
            temporary.replace(path)
    lines = [f'## itch.io lifetime downloads, checked {today}', '',
             '| Game | itch.io | Google Play | App Store | Badge | Status |', '| --- | ---: | ---: | ---: | --- | --- |']
    failed = {error.split(':', 1)[0] for error in errors}
    for key, row in projects.items():
        status = f'check failed; kept the count verified {row["checked_on"]}' if key in failed else f'verified {row["checked_on"]}'
        apple = 'pending' if row.get('ios_pending') else row.get('ios_first_time', '-')
        lines.append(f'| {row["name"]} | {row["downloads"]} | {row.get("android_first_time", "-")} | {apple} | {row["badge"]} | {status} |')
    for key in sorted(failed - set(projects)):
        lines.append(f'| {key} | - | - | - | - | check failed; no verified count yet |')
    for key, reason in pending.items():
        lines.append(f'| {key} | - | - | - | - | pending, no badge: {reason} |')
    lines += ['', NOTE, '']
    summary = '\n'.join(lines)
    print(summary)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as output:
            output.write(summary)
    if errors:
        for error in errors:
            print('::warning::' + error)
        raise SystemExit('Some itch.io download checks failed; retained verified values where available.')


if __name__ == '__main__':
    main()
