"""Total followers across Apoorv's social accounts and his products' accounts, for the README header badge, the site intro and
the résumé.

Public accounts are read here from their public APIs once per UTC day. Accounts that need a signed-in
browser (LinkedIn, Instagram, X, Product Hunt, Medium, Pinterest and Spotify) and DEV, whose follower list
needs an API key, are read once a day on the Mac by the OpenCode automation "Signed-in follower counts".
It stores them in the SIGNED_IN_FOLLOWERS repository variable, which every run merges. An account that
cannot be read keeps its last verified count, so a failed source never drops out of the total.
"""
import hashlib
import json
import os
import re
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlparse
from urllib.request import Request, urlopen

from download_badges import badge, check

HOSTS = {'api.github.com', 'public.api.bsky.app', 'mastodon.social', 'www.googleapis.com', 'api.daily.dev',
         'decapi.me'}
HEADER = re.compile(r'<img alt="Total followers: [^"]*" '
                    r'src="https://apoorvdarshan\.com/badges/total-followers/v1/[^"]*\.svg">')
RESUME = re.compile(r'(\\textcolor\{Maroon\}\{)[^{}$]+(\} total followers)')
STALE_DAYS = 7
NOTE = ("Sum of the latest follower count of every account listed here: Apoorv Darshan's social accounts and "
        'the accounts of his products (Fud AI, Verceltics and Compilm). Someone who follows on two platforms '
        'counts twice. Public accounts are read from their public APIs once a day; the others are read signed in '
        "on Apoorv's Mac once a day. An account that cannot be read keeps its last count.")


def fetch(url, headers=None, body=None):
    """Return the body of one request to a fixed public API host."""
    parsed = urlparse(url)
    check(parsed.scheme == 'https' and parsed.hostname in HOSTS, 'Unexpected follower API URL')
    for attempt in range(3):
        try:
            request = Request(url, data=body, headers={'User-Agent': 'apoorvdarshan-profile-followers',
                                                       'Accept': 'application/json', **(headers or {})})
            with urlopen(request, timeout=30) as response:  # nosec B310 # fixed HTTPS hosts checked above
                return response.read(2_000_000)
        except HTTPError as error:
            error.close()
            if error.code not in (429, 500, 502, 503, 504) or attempt == 2:
                raise
        except (URLError, TimeoutError):
            if attempt == 2:
                raise
        time.sleep(2 ** attempt)


def whole(value, name):
    check(type(value) is int and 0 <= value < 1_000_000_000, f'Invalid follower count for {name}')
    return value


def github(account, request, env):
    headers = {'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28'}
    if env.get('GH_TOKEN'):
        headers['Authorization'] = 'Bearer ' + env['GH_TOKEN']
    data = json.loads(request('https://api.github.com/users/' + quote(account['user'], safe=''), headers))
    check(str(data.get('login', '')).lower() == account['user'].lower(), 'GitHub returned a different user')
    return whole(data.get('followers'), account['id'])


def bluesky(account, request, env):
    data = json.loads(request('https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor='
                              + quote(account['did'], safe='')))
    check(data.get('did') == account['did'], 'Bluesky returned a different account')
    return whole(data.get('followersCount'), account['id'])


def mastodon(account, request, env):
    data = json.loads(request('https://mastodon.social/api/v1/accounts/' + quote(account['account_id'], safe='')))
    check(data.get('id') == account['account_id'] and data.get('acct') == account['acct'],
          'Mastodon returned a different account')
    return whole(data.get('followers_count'), account['id'])


def youtube(account, request, env):
    key = env.get('YOUTUBE_API_KEY')
    check(bool(key), 'YouTube API key unavailable')
    # The key goes in a header, never in the URL.
    data = json.loads(request('https://www.googleapis.com/youtube/v3/channels?part=statistics&id='
                              + quote(account['channel_id'], safe=''), {'x-goog-api-key': key}))
    items = data.get('items') or []
    check(len(items) == 1 and items[0].get('id') == account['channel_id'], 'YouTube returned a different channel')
    statistics = items[0].get('statistics') or {}
    check(statistics.get('hiddenSubscriberCount') is False, 'YouTube hides this subscriber count')
    check(re.fullmatch(r'\d{1,9}', str(statistics.get('subscriberCount', ''))), 'Invalid YouTube subscriber count')
    return int(statistics['subscriberCount'])


def dailydev(account, request, env):
    user = account['user_id']
    check(re.fullmatch(r'[A-Za-z0-9_-]{1,64}', user), 'Invalid daily.dev user id')
    body = json.dumps({'query': '{ userStats(id: "%s") { numFollowers } }' % user}).encode()
    data = json.loads(request('https://api.daily.dev/graphql', {'Content-Type': 'application/json'}, body))
    statistics = (data.get('data') or {}).get('userStats') or {}
    return whole(statistics.get('numFollowers'), account['id'])


def twitch(account, request, env):
    text = request('https://decapi.me/twitch/followcount/' + quote(account['login'], safe=''),
                   {'Accept': 'text/plain'}).decode('utf-8', 'replace').strip()
    check(re.fullmatch(r'\d{1,9}', text), 'decapi.me did not return a follower count')
    return int(text)


READERS = {'github': github, 'bluesky': bluesky, 'mastodon': mastodon, 'youtube': youtube,
           'dailydev': dailydev, 'twitch': twitch}


def utc_stamp(moment):
    return moment.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def signed_in(raw, known, now):
    """The counts the Mac read signed in, from the SIGNED_IN_FOLLOWERS repository variable."""
    check(bool(raw and raw.strip()), 'SIGNED_IN_FOLLOWERS is empty')
    data = json.loads(raw)
    check(isinstance(data, dict) and data.get('version') == 1, 'Unexpected SIGNED_IN_FOLLOWERS data')
    checked_at = datetime.fromisoformat(str(data.get('checked_at', '')).replace('Z', '+00:00'))
    check(checked_at.tzinfo is not None and checked_at <= now + timedelta(hours=1),
          'Invalid SIGNED_IN_FOLLOWERS time')
    counts = data.get('counts')
    check(isinstance(counts, dict), 'SIGNED_IN_FOLLOWERS has no counts')
    ignored = sorted(set(counts) - known)
    return checked_at, {key: whole(value, key) for key, value in counts.items() if key in known}, ignored


def plausible(previous, value):
    """False for a reading that looks like a misread page: a sudden fall below half or a jump past triple."""
    if previous is None:
        return True
    return not ((value < previous / 2 and previous - value > 100) or value > previous * 3 + 1000)


def refresh(config, saved, now, raw_signed_in, env, fetch_public, request=fetch):
    """Merge fresh readings into the saved counts; return the snapshot, problems, missing and stale ids."""
    today = now.date().isoformat()
    accounts = {account['id']: account for account in config['accounts']}
    check(len(accounts) == len(config['accounts']), 'Duplicate follower account id')
    check(all(a['source'] == 'signed-in' or a['source'] in READERS for a in accounts.values()),
          'Unknown follower source')
    rows = {row['id']: dict(row) for row in saved.get('accounts', []) if row.get('id') in accounts}
    problems = []

    def put(key, value, checked_on):
        old = rows.get(key)
        if old and old.get('checked_on', '') > checked_on:
            return  # Never replace a newer reading with an older one.
        if not plausible(old and old['followers'], value):
            problems.append(f'{key}: implausible change from {old["followers"]} to {value}; kept {old["followers"]}')
            return
        rows[key] = {'followers': value, 'checked_on': checked_on}

    if fetch_public:
        for key, account in accounts.items():
            if account['source'] == 'signed-in':
                continue
            try:
                put(key, READERS[account['source']](account, request, env), today)
            except Exception as error:  # Any failure keeps the last verified count.
                problems.append(f'{key}: {type(error).__name__}: {error}')
    signed_in_at = saved.get('signed_in_checked_at')
    known = {key for key, account in accounts.items() if account['source'] == 'signed-in'}
    try:
        checked_at, counts, ignored = signed_in(raw_signed_in, known, now)
    except (ValueError, KeyError, TypeError) as error:
        problems.append(f'SIGNED_IN_FOLLOWERS: {error}')
    else:
        problems += [f'{key}: not a signed-in account in total-followers.json; ignored' for key in ignored]
        for key, value in counts.items():
            put(key, value, checked_at.astimezone(timezone.utc).date().isoformat())
        if counts:
            signed_in_at = max(filter(None, [signed_in_at, utc_stamp(checked_at)]))
    ordered = sorted(
        ({'id': key, 'name': accounts[key]['name'], 'url': accounts[key]['url'],
          'followers': rows[key]['followers'], 'checked_on': rows[key]['checked_on'],
          'read': 'signed in on the Mac' if accounts[key]['source'] == 'signed-in' else 'public API'}
         for key in accounts if key in rows),
        key=lambda row: (-row['followers'], row['name'].lower()))
    missing = [key for key in accounts if key not in rows]
    oldest = (now.date() - timedelta(days=STALE_DAYS)).isoformat()
    stale = [row['id'] for row in ordered if row['checked_on'] < oldest]
    total = sum(row['followers'] for row in ordered)
    unchanged = ({row.get('id'): row.get('followers') for row in saved.get('accounts', [])}
                 == {row['id']: row['followers'] for row in ordered})
    result = {
        'version': 1,
        'metric': "total followers across Apoorv Darshan's social accounts and his products' accounts",
        'total': total,
        'badge': badge(total),
        'accounts_counted': len(ordered),
        # Changes only when a count does.
        'updated_on': (saved.get('updated_on') if unchanged else None) or today,
        'public_checked_on': today if fetch_public else saved.get('public_checked_on'),
        'signed_in_checked_at': signed_in_at,
        'note': NOTE,
        'accounts': ordered,
    }
    return result, problems, missing, stale


def update(readme_path, resume_path, config, env, now, request=fetch):
    """Refresh the audit snapshot, the README header badge and the résumé highlight."""
    fingerprint = hashlib.sha256(json.dumps(config, sort_keys=True).encode()).hexdigest()
    snapshot_path = readme_path.parent / 'profile-automation/total-followers.json'
    saved = json.loads(snapshot_path.read_text()) if snapshot_path.exists() else {}
    fetch_public = not (saved.get('version') == 1 and saved.get('config_sha256') == fingerprint
                        and saved.get('public_checked_on') == now.date().isoformat()
                        and env.get('FOLLOWERS_FORCE') != 'true')
    result, problems, missing, stale = refresh(config, saved, now, env.get('SIGNED_IN_FOLLOWERS', ''), env,
                                               fetch_public, request)
    check(result['accounts_counted'] > 0, 'No follower counts available')
    result['config_sha256'] = fingerprint
    label = result['badge']
    image = (f'<img alt="Total followers: {label}" src="https://apoorvdarshan.com/badges/total-followers/v1/'
             f'{quote(label, safe="")}.svg">')
    readme, found = HEADER.subn(lambda _: image, readme_path.read_text())
    check(found == 1, 'Expected one total followers badge in the README header')
    resume, found = RESUME.subn(lambda match: match[1] + label + match[2], resume_path.read_text())
    check(found == 1, 'Expected one total followers line in the resume')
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
    config = json.loads(Path(__file__).with_name('total-followers.json').read_text())
    readme_path = Path(os.environ.get('PROFILE_README_PATH', '../README.md'))
    resume_path = Path(os.environ.get('PROFILE_RESUME_PATH', '../resume/Apoorv_Darshan_Resume.tex'))
    result, problems, missing, stale = update(readme_path, resume_path, config, os.environ,
                                              datetime.now(timezone.utc))
    lines = [f'## Total followers: {result["total"]:,} ({result["badge"]})', '',
             '| Account | Followers | Last read |', '| --- | ---: | --- |']
    lines += [f'| [{row["name"]}]({row["url"]}) | {row["followers"]:,} | {row["checked_on"]}, {row["read"]} |'
              for row in result['accounts']]
    lines += ['', 'Someone who follows on two platforms counts twice.', '']
    summary = '\n'.join(lines)
    print(summary)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as handle:
            handle.write(summary + '\n')
    for problem in problems:
        print(f'::warning::{problem}')
    if missing or stale:
        print(f'::error::Follower counts never read ({", ".join(missing) or "none"}) or older than {STALE_DAYS} days '
              f'({", ".join(stale) or "none"}). The badge keeps their last counts.')
        raise SystemExit(1)


if __name__ == '__main__':
    main()