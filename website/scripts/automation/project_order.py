"""Order Apoorv's own projects in the README, and the résumé to match; the website follows the README.

Sections ranked by popularity (project-order.json):
1. Up to three active projects from the last 30 days, newest first.
2. The other active projects by score: downloads + site visits + 100 per star. A project moves up
   only when its score is more than 10% higher, so close ones don't keep swapping places.
3. Active projects over a year old that score under 2,000, by score, so old demos stay below newer work.
4. Archived repositories.

Sections ordered by hand keep their order, except that archived repositories come last there too.
Runs after every count, on the exact numbers behind the badges. The first ten projects of a section
are visible and the rest sit under its "Show more".
"""
import json
import os
import re
from datetime import date, datetime, timezone
from pathlib import Path

from download_badges import check
from total_stars import USER, fetch, public_repositories

VISIBLE = 10
NEW_DAYS = 30
NEW_SHOWN = 3
OLD_DAYS = 365
OLD_KEEPS_PLACE = 2000
STAR_POINTS = 100
LEAD = 1.1
ROW = re.compile(r'<div><a href="[^"]+" aria-label="[^"]+">.*<strong><a href="([^"]+)">([^<]+)</a></strong>.*</div>')
SUMMARY = re.compile(r'<summary>([^<]+)</summary>')


def rank(links, facts, today, popular):
    """The new order of one section."""
    active = [link for link in links if not facts[link]['archived']]
    archived = [link for link in links if facts[link]['archived']]
    if not popular:
        return active + archived

    def age(link):  # A project without a known date counts as old.
        return (today - facts[link]['added']).days if facts[link]['added'] else OLD_DAYS + 1

    new = sorted((link for link in active if age(link) < NEW_DAYS), key=age)[:NEW_SHOWN]
    old = [link for link in active if age(link) > OLD_DAYS and facts[link]['score'] < OLD_KEEPS_PLACE]
    rest = [link for link in active if link not in new and link not in old]
    return new + by_score(rest, facts) + by_score(old, facts) + by_score(archived, facts)


def by_score(links, facts):
    """Sort from the current order, swapping neighbours only on a clear lead."""
    links = list(links)
    swapped = True
    while swapped:
        swapped = False
        for i in range(len(links) - 1):
            if facts[links[i + 1]]['score'] > facts[links[i]]['score'] * LEAD:
                links[i], links[i + 1] = links[i + 1], links[i]
                swapped = True
    return links


def section(readme, name):
    """Where a project section's body starts and ends, its rows by link, and its "Show more" text."""
    heading = f'\n## {name}\n'
    check(readme.count(heading) == 1, f'Expected one {name} section')
    start = readme.index(heading) + len(heading)
    end = re.compile(r'\n(?=## |### |<p )').search(readme, start)
    check(end, f'{name} section has no end')
    rows, more = {}, 'Show more projects'
    for line in readme[start:end.start()].splitlines():
        row, summary = ROW.fullmatch(line), SUMMARY.fullmatch(line)
        if row:
            check(row[1] not in rows, f'{row[2]} is listed twice in {name}')
            rows[row[1]] = line
        elif summary:
            more = summary[1]
        else:
            check(line in ('', '<details>', '</details>'), f'Unexpected line in {name}: {line[:80]}')
    check(rows, f'{name} has no projects')
    return start, end.start(), rows, more


def render(rows, more):
    text = '\n'.join(rows[:VISIBLE]) + '\n'
    if len(rows) > VISIBLE:
        text += f'\n<details>\n<summary>{more}</summary>\n' + '\n'.join(rows[VISIBLE:]) + '\n</details>\n'
    return text


def reorder_resume(resume, links):
    """Put one category's résumé lines in the README's order."""
    lines = resume.split('\n')
    found = {}
    for i, line in enumerate(lines):
        match = re.match(r'\s*\\resumeProjectHeading\{\\textbf\{\\href\{([^}]+)\}', line)
        link = match and re.sub(r'\\([_%#&~])', r'\1', match[1])
        if link in links:
            check(link not in found, f'{link} is in the résumé twice')
            found[link] = i
    places = sorted(found.values())
    check(places and places[-1] - places[0] == len(places) - 1, 'A résumé category is split up')
    ordered = [lines[found[link]] for link in links if link in found]
    lines[places[0]:places[-1] + 1] = ordered
    return '\n'.join(lines)


def order(readme, resume, config, facts_for, today):
    changes = []
    for name in config['by_popularity'] + config['by_hand']:
        start, end, rows, more = section(readme, name)
        facts = {link: facts_for(link, ROW.fullmatch(row)[2]) for link, row in rows.items()}
        links = rank(list(rows), facts, today, name in config['by_popularity'])
        check(sorted(links) == sorted(rows), f'{name} lost a project')
        if links != list(rows):
            changes.append(f'{name}: ' + ', '.join(ROW.fullmatch(rows[link])[2] for link in links))
        readme = readme[:start] + render([rows[link] for link in links], more) + readme[end:]
        resume = reorder_resume(resume, links)
    return readme, resume, changes


def main():
    here = Path(__file__).resolve().parent
    readme_path = Path(os.environ.get('PROFILE_README_PATH', '../README.md'))
    resume_path = Path(os.environ.get('PROFILE_RESUME_PATH', '../resume/Apoorv_Darshan_Resume.tex'))
    audit = readme_path.parent / 'profile-automation'
    config = json.loads((here / 'project-order.json').read_text())
    downloads = {row['link']: row['downloads']
                 for row in json.loads((audit / 'total-downloads.json').read_text())['projects']}
    visits = {row['name'].lower(): row['visitors']
              for row in json.loads((audit / 'visitor-counts.json').read_text())['sites']}
    repos = {f'https://github.com/{USER}/{row["name"]}'.lower(): row
             for row in public_repositories(fetch, os.environ.get('GH_TOKEN'))}

    def facts_for(link, name):
        repo = repos.get(link.lower())
        check(repo or f'github.com/{USER}/' not in link.lower(), f'{name} is not a public repository')
        added = config['added'].get(link) or (repo and repo['created_at'][:10])
        return {'archived': bool(repo and repo['archived']),
                'added': date.fromisoformat(added) if added else None,
                'score': downloads.get(link, 0) + visits.get(name.lower(), 0)
                + STAR_POINTS * (repo['stargazers_count'] if repo else 0)}

    before = readme_path.read_text(), resume_path.read_text()
    readme, resume, changes = order(*before, config, facts_for, datetime.now(timezone.utc).date())
    for path, old, new in ((readme_path, before[0], readme), (resume_path, before[1], resume)):
        if new != old:
            temporary = path.with_name(path.name + '.tmp')
            temporary.write_text(new)
            temporary.replace(path)
    summary = '## Project order\n\n' + ('\n'.join(f'- {change}' for change in changes) or 'No changes.') + '\n'
    print(summary)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as handle:
            handle.write(summary + '\n')


if __name__ == '__main__':
    main()
