"""Total GitHub stars on Apoorv's own public repositories, for the README header badge, the site intro and the résumé.

Every refresh run reads each public repository the GitHub account owns, archived ones included, and adds up their
stars. Forks are left out: their stars belong to the projects they copy. A failed or implausible reading keeps the
last verified total, so an API problem never shows a lower number.
"""
import json
import os
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlparse
from urllib.request import Request, urlopen

from download_badges import badge, check

USER = 'apoorvdarshan'
PER_PAGE = 100
MAX_PAGES = 50
HEADER = re.compile(r'<img alt="Total stars: [^"]*" '
                    r'src="https://apoorvdarshan\.com/badges/total-stars/v[0-9]+/[^"]*\.svg">')
RESUME = re.compile(r'(\\textbf\{)[^{}$\\]+( total GitHub stars\})')
NAME = re.compile(r'[A-Za-z0-9._-]{1,100}')
NOTE = ("Sum of the GitHub stars on every public repository Apoorv Darshan owns, archived ones included. Forks are "
        'not counted: their stars belong to the projects they copy. Repositories without stars are counted but not '
        'listed. Refreshed on every profile refresh run; a failed or implausible reading keeps the last total.')


def fetch(url, token=None):
    """Return the body of one GitHub REST API request; the token travels only in the Authorization header."""
    parsed = urlparse(url)
    check(parsed.scheme == 'https' and parsed.hostname == 'api.github.com', 'Unexpected GitHub API URL')
    headers = {'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28',
               'User-Agent': 'apoorvdarshan-profile-stars'}
    if token:
        headers['Authorization'] = 'Bearer ' + token
    for attempt in range(3):
        try:
            with urlopen(Request(url, headers=headers), timeout=30) as response:  # nosec B310 # fixed HTTPS host checked above
                return response.read(20_000_000)
        except HTTPError as error:
            error.close()
            if error.code not in (429, 500, 502, 503, 504) or attempt == 2:
                raise
        except (URLError, TimeoutError):
            if attempt == 2:
                raise
        time.sleep(2 ** attempt)


def public_repositories(request, token):
    """Every public repository the account owns, read page by page."""
    found = {}
    for page in range(1, MAX_PAGES + 1):
        rows = json.loads(request(f'https://api.github.com/users/{quote(USER, safe="")}/repos'
                                  f'?type=owner&sort=full_name&per_page={PER_PAGE}&page={page}', token))
        check(isinstance(rows, list), 'Unexpected GitHub repository list')
        for row in rows:
            check(isinstance(row, dict) and str((row.get('owner') or {}).get('login', '')).lower() == USER.lower(),
                  'GitHub listed a repository of another account')
            check(type(row.get('id')) is int and NAME.fullmatch(str(row.get('name', ''))), 'Invalid repository')
            check(type(row.get('stargazers_count')) is int and 0 <= row['stargazers_count'] < 10_000_000,
                  f'Invalid star count for {row["name"]}')
            check(type(row.get('fork')) is bool, f'Missing fork flag for {row["name"]}')
            if row.get('private') is False:
                found[row['id']] = row  # A repository that moved between pages during the read counts once.
        if len(rows) < PER_PAGE:
            return list(found.values())
    raise ValueError('More repository pages than expected')


def summarize(rows, saved, today):
    """The snapshot for these repositories; updated_on changes only when a count does."""
    own = [row for row in rows if not row['fork']]
    check(own, 'GitHub listed no repositories of the account')
    total = sum(row['stargazers_count'] for row in own)
    previous, previous_count = saved.get('total'), saved.get('repositories_counted')
    # Half the stars gone together with a tenth of the repositories looks like an incomplete listing, not real.
    check(not (previous is not None and previous_count is not None and total < previous / 2
               and previous - total > 100 and len(own) < previous_count * 0.9),
          f'Implausible fall from {previous} to {total} stars over {len(own)} repositories; kept the last total')
    starred = sorted(
        ({'name': row['name'], 'url': f'https://github.com/{USER}/{row["name"]}', 'stars': row['stargazers_count'],
          **({'archived': True} if row.get('archived') is True else {})}
         for row in own if row['stargazers_count'] > 0),
        key=lambda item: (-item['stars'], item['name'].lower()))
    unchanged = (saved.get('total'), saved.get('repositories_counted'), saved.get('repositories')) == (
        total, len(own), starred)
    return {
        'version': 1,
        'metric': "GitHub stars on Apoorv Darshan's own public repositories, forks excluded",
        'total': total,
        'badge': badge(total),
        'repositories_counted': len(own),
        'updated_on': (saved.get('updated_on') if unchanged else None) or today,
        'note': NOTE,
        'repositories': starred,
    }


def update(readme_path, resume_path, env, now, request=fetch):
    """Refresh the audit snapshot, the README header badge and the résumé highlight."""
    snapshot_path = readme_path.parent / 'profile-automation/total-stars.json'
    saved = json.loads(snapshot_path.read_text()) if snapshot_path.exists() else {}
    token = env.get('GH_TOKEN')
    rows = public_repositories(request, token)
    account = json.loads(request('https://api.github.com/users/' + quote(USER, safe=''), token))
    check(str(account.get('login', '')).lower() == USER.lower(), 'GitHub returned a different account')
    problems = []
    if account.get('public_repos') != len(rows):
        problems.append(f'GitHub listed {len(rows)} public repositories but the profile counts '
                        f'{account.get("public_repos")}; a repository may have changed during the read')
    result = summarize(rows, saved, now.date().isoformat())
    label = result['badge']
    image = (f'<img alt="Total stars: {label}" src="https://apoorvdarshan.com/badges/total-stars/v3/'
             f'{quote(label, safe="")}.svg">')
    readme, found = HEADER.subn(lambda _: image, readme_path.read_text())
    check(found == 1, 'Expected one total stars badge in the README header')
    resume, found = RESUME.subn(lambda match: match[1] + label + match[2], resume_path.read_text())
    check(found == 1, 'Expected one total GitHub stars line in the resume')
    # Every check passed; replace each managed file atomically, and only when it changed.
    outputs = {readme_path: readme, resume_path: resume, snapshot_path: json.dumps(result, indent=2) + '\n'}
    for path, content in outputs.items():
        if not path.exists() or path.read_text() != content:
            path.parent.mkdir(parents=True, exist_ok=True)
            temporary = path.with_name(path.name + '.tmp')
            temporary.write_text(content)
            temporary.replace(path)
    return result, problems


def main():
    readme_path = Path(os.environ.get('PROFILE_README_PATH', '../README.md'))
    resume_path = Path(os.environ.get('PROFILE_RESUME_PATH', '../resume/Apoorv_Darshan_Resume.tex'))
    result, problems = update(readme_path, resume_path, os.environ, datetime.now(timezone.utc))
    lines = [f'## Total GitHub stars: {result["total"]:,} ({result["badge"]})', '',
             f'{result["repositories_counted"]} public repositories counted, forks excluded.', '',
             '| Repository | Stars |', '| --- | ---: |']
    lines += [f'| [{row["name"]}]({row["url"]}) | {row["stars"]:,} |' for row in result['repositories']]
    summary = '\n'.join(lines) + '\n'
    print(summary)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as handle:
            handle.write(summary + '\n')
    for problem in problems:
        print(f'::warning::{problem}')


if __name__ == '__main__':
    main()