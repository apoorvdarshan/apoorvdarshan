from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import tempfile
import unittest
from urllib.error import HTTPError

import total_stars as ts

NOW = datetime(2026, 12, 15, 12, 0, tzinfo=timezone.utc)
README = ('# Hi\n\n<a href="x"><img alt="Total downloads: 47K+" '
          'src="https://apoorvdarshan.com/badges/total-downloads/v1/47K%2B.svg"></a> <a href="y">'
          '<img alt="Total stars: 1" src="https://apoorvdarshan.com/badges/total-stars/v1/1.svg"></a>\n')
RESUME = (r'\resumeProjectHeading{\textbf{47K+ total downloads} \textnormal{ -- across my apps}}{}' '\n'
          r'\resumeProjectHeading{\textbf{1 total GitHub stars} \textnormal{ -- across my repositories}}{}' '\n'
          r'\resumeProjectHeading{\textbf{fud-ai} $|$ {\small $\bigstar$ 597 stars}}' '\n')
PREFIX = 'https://api.github.com/users/apoorvdarshan/repos?type=owner&sort=full_name&per_page=100&page='


def repo(number, name, stars, fork=False, archived=False, owner='apoorvdarshan'):
    return {'id': number, 'name': name, 'owner': {'login': owner}, 'stargazers_count': stars, 'fork': fork,
            'archived': archived, 'private': False, 'html_url': 'https://elsewhere.example/' + name}


def filler(start, count):
    return [repo(start + i, f'repo-{start + i}', 0) for i in range(count)]


def api(pages, public_repos=None, error=None):
    """A fake GitHub API serving these repository pages."""
    calls = []

    def request(url, token=None):
        calls.append((url, token))
        if error:
            raise error
        if url == 'https://api.github.com/users/apoorvdarshan':
            count = len({row['id'] for page in pages for row in page}) if public_repos is None else public_repos
            return json.dumps({'login': 'apoorvdarshan', 'public_repos': count}).encode()
        assert url.startswith(PREFIX), url
        page = int(url[len(PREFIX):])
        return json.dumps(pages[page - 1] if page <= len(pages) else []).encode()
    request.calls = calls
    return request


class TotalStarsTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.readme, self.resume = self.root / 'README.md', self.root / 'resume.tex'
        self.readme.write_text(README)
        self.resume.write_text(RESUME)
        self.snapshot = self.root / 'profile-automation/total-stars.json'

    def update(self, request, now=NOW):
        return ts.update(self.readme, self.resume, {'GH_TOKEN': 'secret-token'}, now, request)

    def assert_untouched(self):
        self.assertEqual((self.readme.read_text(), self.resume.read_text()), (README, RESUME))
        self.assertFalse(self.snapshot.exists())

    def test_own_public_repositories_add_up_and_forks_do_not(self):
        pages = [filler(1, 97) + [repo(500, 'fud-ai', 597), repo(501, 'crossposter', 39, archived=True),
                                  repo(502, 'fork-of-something', 5, fork=True)],
                 [repo(600, 'scowld', 42), repo(601, 'quiet', 0)]]
        request = api(pages)
        result, problems = self.update(request)
        self.assertEqual(problems, [])
        self.assertEqual((result['total'], result['badge'], result['repositories_counted']), (678, '600+', 101))
        self.assertEqual(result['repositories'], [
            {'name': 'fud-ai', 'url': 'https://github.com/apoorvdarshan/fud-ai', 'stars': 597},
            {'name': 'scowld', 'url': 'https://github.com/apoorvdarshan/scowld', 'stars': 42},
            {'name': 'crossposter', 'url': 'https://github.com/apoorvdarshan/crossposter', 'stars': 39,
             'archived': True}])
        readme = self.readme.read_text()
        self.assertIn('<img alt="Total stars: 600+" src="https://apoorvdarshan.com/badges/total-stars/v3/600%2B.svg">',
                      readme)
        self.assertNotRegex(readme, r'/badges/total-stars/v[12]/')
        self.assertIn('Total downloads: 47K+', readme)
        resume = self.resume.read_text()
        self.assertIn(r'\textbf{600+ total GitHub stars} \textnormal{ -- across my repositories}', resume)
        self.assertIn(r'{\small $\bigstar$ 597 stars}', resume)
        self.assertIn(r'\textbf{47K+ total downloads}', resume)
        self.assertEqual(json.loads(self.snapshot.read_text())['total'], 678)
        # The token travels separately from the URL, and only the GitHub API is called.
        self.assertTrue(all(token == 'secret-token' and 'secret-token' not in url for url, token in request.calls))
        self.assertEqual(len(request.calls), 3)

    def test_a_repository_that_moves_between_pages_counts_once(self):
        pages = [filler(1, 99) + [repo(7000, 'moving', 10)], [repo(7000, 'moving', 10), repo(8000, 'last', 1)]]
        result, problems = self.update(api(pages))
        self.assertEqual((result['total'], result['repositories_counted']), (11, 101))
        self.assertEqual(problems, [])

    def test_a_repository_of_another_account_changes_nothing(self):
        with self.assertRaises(ValueError):
            self.update(api([[repo(1, 'fud-ai', 597), repo(2, 'theirs', 5000, owner='someone')]]))
        self.assert_untouched()

    def test_an_api_failure_changes_nothing(self):
        for error in [HTTPError(PREFIX, 403, 'rate limited', {}, None), OSError('offline')]:
            with self.assertRaises(OSError):
                self.update(api([], error=error))
            self.assert_untouched()

    def test_an_incomplete_listing_keeps_the_last_total_but_a_real_fall_is_accepted(self):
        full = [repo(1, 'fud-ai', 597), repo(2, 'verceltics', 45)] + filler(10, 18)
        first, _ = self.update(api([full]))
        self.assertEqual((first['total'], first['repositories_counted']), (642, 20))
        before = (self.readme.read_text(), self.resume.read_text(), self.snapshot.read_text())
        with self.assertRaises(ValueError):
            self.update(api([[repo(2, 'verceltics', 45)] + filler(10, 5)]))
        self.assertEqual((self.readme.read_text(), self.resume.read_text(), self.snapshot.read_text()), before)
        # Deleting one big repository is a real fall: few repositories are missing.
        result, _ = self.update(api([full[1:]]))
        self.assertEqual((result['total'], result['badge']), (45, '40+'))

    def test_unchanged_counts_keep_the_update_date(self):
        pages = [[repo(1, 'fud-ai', 597), repo(2, 'zero', 0)]]
        first, _ = self.update(api(pages))
        same, _ = self.update(api(pages), NOW + timedelta(days=3))
        self.assertEqual(same, first)
        changed, _ = self.update(api([[repo(1, 'fud-ai', 598), repo(2, 'zero', 0)]]), NOW + timedelta(days=3))
        self.assertEqual(changed['updated_on'], '2026-12-18')

    def test_a_count_that_disagrees_with_the_profile_is_reported(self):
        result, problems = self.update(api([[repo(1, 'fud-ai', 597)]], public_repos=2))
        self.assertEqual(result['total'], 597)
        self.assertEqual(len(problems), 1)

    def test_update_needs_exactly_one_badge_and_resume_line(self):
        for readme, resume in [('# Hi\n', RESUME), (README, '\\section{Highlights}\n'), (README + README, RESUME)]:
            self.readme.write_text(readme)
            self.resume.write_text(resume)
            with self.assertRaises(ValueError):
                self.update(api([[repo(1, 'fud-ai', 597)]]))
            self.assertEqual((self.readme.read_text(), self.resume.read_text()), (readme, resume))
            self.assertFalse(self.snapshot.exists())

    def test_fetch_only_calls_the_github_api_over_https(self):
        for url in ['https://example.com/users/apoorvdarshan', 'http://api.github.com/users/apoorvdarshan']:
            with self.assertRaises(ValueError):
                ts.fetch(url)

    def test_the_real_readme_and_resume_carry_one_badge_and_one_line(self):
        root = Path(ts.__file__).resolve().parents[3]
        self.assertEqual(len(ts.HEADER.findall((root / 'README.md').read_text())), 1)
        self.assertEqual(len(ts.RESUME.findall((root / 'resume/Apoorv_Darshan_Resume.tex').read_text())), 1)


if __name__ == '__main__':
    unittest.main()