from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import tempfile
import unittest

import visitor_counts as vc

NOW = datetime(2026, 12, 15, 12, 0, tzinfo=timezone.utc)
BSMASH = 'https://bsmash.apoorvdarshan.com/api/visitors'
ECLIPSE = 'https://eclipse.apoorvdarshan.com/api/visits'
README = ('# Hi\n\n<a href="x"><img alt="Total stars: 800+" src="https://apoorvdarshan.com/badges/total-stars/v1/800%2B.svg">'
          '</a> <a href="y"><img alt="Total visitors: 0" src="https://apoorvdarshan.com/badges/total-visitors/v1/0.svg">'
          '</a>\n\n## Projects\n<ul>\n'
          '  <li>💰 <strong><a href="https://github.com/apoorvdarshan/billionaire-smash">billionaire-smash</a></strong>'
          ' - Voting</li>\n'
          '  <li>🌘 <strong><a href="https://github.com/apoorvdarshan/eclipse-toggle">eclipse-toggle</a></strong> <img '
          'alt="Stars" src="https://github-star-badge.apoorvdarshan.com/api/stars?repo=apoorvdarshan/eclipse-toggle&amp;v=3">'
          ' - Toggle</li>\n'
          '  <li>🖋 <strong><a href="https://github.com/apoorvdarshan/inkwind">inkwind</a></strong> - Scrolls</li>\n'
          '</ul>\n')
RESUME = (r'\small{\item{\textbf{\textcolor{Maroon}{0} total website visitors} across my websites}}' '\n'
          r'\resumeProjectHeading{\textbf{\href{https://github.com/apoorvdarshan/billionaire-smash}{billionaire-smash}}'
          r' \textnormal{ -- Voting}}{}' '\n'
          r'\resumeProjectHeading{\textbf{\href{https://github.com/apoorvdarshan/inkwind}{inkwind}} $|$ {\small '
          r'$\bigstar$ 3 stars} \textnormal{ -- Scrolls}}{}' '\n')
CONFIG = {'version': 1, 'sites': [
    {'id': 'billionaire-smash', 'name': 'billionaire-smash', 'link': 'https://github.com/apoorvdarshan/billionaire-smash',
     'site': 'https://bsmash.apoorvdarshan.com', 'counter': BSMASH, 'field': 'count'},
    {'id': 'eclipse-toggle', 'name': 'eclipse-toggle', 'link': 'https://github.com/apoorvdarshan/eclipse-toggle',
     'site': 'https://eclipse.apoorvdarshan.com', 'counter': ECLIPSE, 'field': 'visits'},
    {'id': 'inkwind', 'name': 'inkwind', 'link': 'https://github.com/apoorvdarshan/inkwind',
     'site': 'https://inkwind.apoorvdarshan.com', 'counter': 'shared'},
]}


def counters(bsmash=6466, eclipse=58, shared=None, fail=()):
    """A fake network serving the three counters; a URL in fail is down."""
    def request(url):
        if url in fail:
            raise OSError('counter down')
        if url == BSMASH:
            return json.dumps({'count': bsmash}).encode()
        if url == ECLIPSE:
            return json.dumps({'visits': eclipse}).encode()
        if url == vc.SHARED:
            return json.dumps({'sites': {'inkwind': 13} if shared is None else shared}).encode()
        raise AssertionError(url)
    return request


class VisitorCountsTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.readme, self.resume = self.root / 'README.md', self.root / 'resume.tex'
        self.readme.write_text(README)
        self.resume.write_text(RESUME)
        self.snapshot = self.root / 'profile-automation/visitor-counts.json'

    def update(self, request, now=NOW, config=CONFIG):
        return vc.update(self.readme, self.resume, config, now, request)

    def test_counts_add_up_and_only_busy_sites_show_a_tile(self):
        result, problems, missing, stale = self.update(counters())
        self.assertEqual((problems, missing, stale), ([], [], []))
        self.assertEqual((result['total'], result['badge'], result['sites_counted']), (6537, '6K+', 3))
        self.assertEqual([(row['id'], row['visitors'], row['shown']) for row in result['sites']],
                         [('billionaire-smash', 6466, True), ('eclipse-toggle', 58, True), ('inkwind', 13, False)])
        readme = self.readme.read_text()
        self.assertIn('<img alt="Total visitors: 6K+" src="https://apoorvdarshan.com/badges/total-visitors/v1/6K%2B.svg">',
                      readme)
        self.assertIn('billionaire-smash</a></strong> <img alt="Visitors: 6K+" '
                      'src="https://apoorvdarshan.com/badges/visitors/v1/6K%2B.svg"> - Voting', readme)
        self.assertIn('&amp;v=3"> <img alt="Visitors: 50+" src="https://apoorvdarshan.com/badges/visitors/v1/50%2B.svg">'
                      ' - Toggle', readme)
        self.assertIn('inkwind</a></strong> - Scrolls', readme)
        self.assertIn('Total stars: 800+', readme)
        resume = self.resume.read_text()
        self.assertIn(r'\textcolor{Maroon}{6K+} total website visitors', resume)
        self.assertIn(r'{billionaire-smash}} $|$ {\small \textcolor{Maroon}{6K+ visitors}} \textnormal{ -- Voting}', resume)
        self.assertIn(r'{inkwind}} $|$ {\small $\bigstar$ 3 stars} \textnormal{ -- Scrolls}', resume)
        saved = json.loads(self.snapshot.read_text())
        self.assertEqual((saved['total'], saved['show_at'], saved['updated_on']), (6537, 50, '2026-12-15'))
        # The same counts a day later change no copy and keep updated_on.
        copy = (self.readme.read_text(), self.resume.read_text())
        self.update(counters(), NOW + timedelta(days=1))
        self.assertEqual((self.readme.read_text(), self.resume.read_text()), copy)
        self.assertEqual(json.loads(self.snapshot.read_text())['updated_on'], '2026-12-15')

    def test_a_project_below_the_threshold_loses_its_tile_and_resume_count(self):
        self.readme.write_text(README.replace(
            'inkwind</a></strong> - Scrolls', 'inkwind</a></strong> <img alt="Visitors: 50+" '
            'src="https://apoorvdarshan.com/badges/visitors/v1/50%2B.svg"> - Scrolls'))
        self.resume.write_text(RESUME.replace(r'{inkwind}} $|$', r'{inkwind}} $|$ {\small \textcolor{Maroon}{50+ visitors}} $|$'))
        self.update(counters())
        self.assertIn('inkwind</a></strong> - Scrolls', self.readme.read_text())
        self.assertIn(r'{inkwind}} $|$ {\small $\bigstar$ 3 stars} \textnormal', self.resume.read_text())

    def test_failed_fallen_or_invalid_readings_keep_the_last_count(self):
        self.update(counters())
        result, problems, missing, stale = self.update(counters(bsmash=100, eclipse='58', fail={vc.SHARED}),
                                                       NOW + timedelta(days=1))
        self.assertEqual({row['id']: (row['visitors'], row['checked_on']) for row in result['sites']},
                         {'billionaire-smash': (6466, '2026-12-15'), 'eclipse-toggle': (58, '2026-12-15'),
                          'inkwind': (13, '2026-12-15')})
        self.assertEqual(len(problems), 3, problems)
        self.assertEqual((missing, stale), ([], []))
        self.assertIn('Total visitors: 6K+', self.readme.read_text())

    def test_a_counter_never_read_is_missing_and_one_unread_for_a_week_is_stale(self):
        result, problems, missing, stale = self.update(counters(fail={vc.SHARED}))
        self.assertEqual((missing, result['total']), (['inkwind'], 6524))
        result, problems, missing, stale = self.update(counters(fail={ECLIPSE}), NOW + timedelta(days=8))
        self.assertEqual((missing, stale), ([], ['eclipse-toggle']))

    def test_a_missing_readme_entry_or_header_badge_changes_nothing(self):
        for readme in (README.replace('billionaire-smash">', 'billionaire-smash-old">'),
                       README.replace('Total visitors: 0', 'Visitors total: 0')):
            self.readme.write_text(readme)
            with self.assertRaises(ValueError):
                self.update(counters())
            self.assertEqual((self.readme.read_text(), self.resume.read_text()), (readme, RESUME))
            self.assertFalse(self.snapshot.exists())

    def test_only_fixed_counter_hosts_are_contacted(self):
        for url in ('https://evil.example/v1', 'http://visits.apoorvdarshan.com/v1', 'https://visits.apoorvdarshan.com.evil/'):
            with self.assertRaises(ValueError):
                vc.fetch(url)
        for change in ({'counter': 'https://evil.example/api/visitors'}, {'link': 'https://evil.example/x'},
                       {'id': 'Bad Id'}, {'field': ''}):
            bad = json.loads(json.dumps(CONFIG))
            bad['sites'][0].update(change)
            with self.assertRaises(ValueError):
                self.update(counters(), config=bad)
        duplicate = json.loads(json.dumps(CONFIG))
        duplicate['sites'].append(dict(duplicate['sites'][0]))
        with self.assertRaises(ValueError):
            self.update(counters(), config=duplicate)

    def test_the_checked_in_site_list_is_valid(self):
        sites = vc.validate(json.loads(Path(vc.__file__).with_name('visitor-sites.json').read_text()))
        self.assertEqual(len(sites), 12)
        self.assertEqual(sorted(key for key, site in sites.items() if site['counter'] != 'shared'),
                         ['billionaire-smash', 'eclipse-toggle'])


if __name__ == '__main__':
    unittest.main()