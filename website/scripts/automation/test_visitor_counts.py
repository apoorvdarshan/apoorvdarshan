from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import re
import tempfile
import unittest

import visitor_counts as vc

NOW = datetime(2026, 12, 15, 12, 0, tzinfo=timezone.utc)
BSMASH = 'https://bsmash.apoorvdarshan.com/api/visitors'
README = ('# Hi\n\n<a href="x"><img alt="Total stars: 800+" src="https://apoorvdarshan.com/badges/total-stars/v1/800%2B.svg">'
          '</a> <a href="y"><img alt="Total site visits: 1" src="https://apoorvdarshan.com/badges/total-site-visits/v1/1.svg">'
          '</a>\n\n## Projects\n<ul>\n'
          '  <li>💰 <strong><a href="https://github.com/apoorvdarshan/billionaire-smash">billionaire-smash</a></strong>'
          ' - Voting</li>\n'
          '  <li>🌘 <strong><a href="https://github.com/apoorvdarshan/eclipse-toggle">eclipse-toggle</a></strong> <img '
          'alt="Stars" src="https://github-star-badge.apoorvdarshan.com/api/stars?repo=apoorvdarshan/eclipse-toggle&amp;v=4">'
          ' - Toggle</li>\n'
          '  <li>🖋 <strong><a href="https://github.com/apoorvdarshan/inkwind">inkwind</a></strong> - Scrolls</li>\n'
          '</ul>\n')
RESUME = (r'\resumeProjectHeading{\textbf{1 total site visits} \textnormal{ -- across my websites}}{}' '\n'
          r'\resumeProjectHeading{\textbf{\href{https://github.com/apoorvdarshan/billionaire-smash}{billionaire-smash}}'
          r' \textnormal{ -- Voting}}{}' '\n'
          r'\resumeProjectHeading{\textbf{\href{https://github.com/apoorvdarshan/inkwind}{inkwind}} $|$ {\small '
          r'3 stars} \textnormal{ -- Scrolls}}{}' '\n')
CONFIG = {'version': 1, 'sites': [
    {'id': 'billionaire-smash', 'name': 'billionaire-smash', 'link': 'https://github.com/apoorvdarshan/billionaire-smash',
     'site': 'https://bsmash.apoorvdarshan.com', 'counter': BSMASH, 'field': 'count'},
    {'id': 'eclipse-toggle', 'name': 'eclipse-toggle', 'link': 'https://github.com/apoorvdarshan/eclipse-toggle',
     'site': 'https://eclipse.apoorvdarshan.com/', 'counter': 'shared'},
    {'id': 'inkwind', 'name': 'inkwind', 'link': 'https://github.com/apoorvdarshan/inkwind',
     'site': 'https://inkwind.apoorvdarshan.com/', 'counter': 'shared'},
]}


def counters(bsmash=6466, eclipse=58, shared=None, fail=()):
    """A fake network serving both counters; a URL in fail is down."""
    def request(url):
        if url in fail:
            raise OSError('counter down')
        if url == BSMASH:
            return json.dumps({'count': bsmash}).encode()
        if url == vc.SHARED:
            return json.dumps({'sites': {'eclipse-toggle': eclipse, **({'inkwind': 13} if shared is None else shared)}}).encode()
        raise AssertionError(url)
    return request


class VisitorCountsTest(unittest.TestCase):
    def test_featured_tile_stays_above_the_description(self):
        site = CONFIG['sites'][0]
        original = f'<p><strong><a href="{site["link"]}">Film</a></strong><br>Short films - in code</p>'
        added, _ = vc.set_tile(original, site, '100+')
        updated, _ = vc.set_tile(added, site, '200+')
        self.assertIn('alt="Visitors: 200+"', updated)
        self.assertIn('"><br>Short films - in code', updated)
        self.assertEqual(vc.set_tile(updated, site, None)[0], original)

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
        self.assertIn('<a href="y"><img alt="Total site visits: 6K+" '
                      'src="https://apoorvdarshan.com/badges/total-site-visits/v1/6K%2B.svg"></a>', readme)
        self.assertIn('billionaire-smash</a></strong> <img alt="Visitors: 6K+" '
                      'src="https://apoorvdarshan.com/badges/visitors/v2/6K%2B.svg" height="18" align="absmiddle"> - Voting', readme)
        self.assertIn('&amp;v=4"> <img alt="Visitors: 50+" src="https://apoorvdarshan.com/badges/visitors/v2/50%2B.svg" height="18" align="absmiddle">'
                      ' - Toggle', readme)
        self.assertIn('inkwind</a></strong> - Scrolls', readme)
        self.assertIn('Total stars: 800+', readme)
        resume = self.resume.read_text()
        self.assertIn(r'\textbf{6K+ total site visits}', resume)
        self.assertNotIn('total website visitors', resume)
        self.assertIn(r'{billionaire-smash}} $|$ {\small 6K+ visitors} \textnormal{ -- Voting}', resume)
        self.assertIn(r'{inkwind}} $|$ {\small 3 stars} \textnormal{ -- Scrolls}', resume)
        saved = json.loads(self.snapshot.read_text())
        self.assertEqual((saved['total'], saved['show_at'], saved['updated_on']), (6537, 50, '2026-12-15'))
        # The same counts a day later change no copy and keep updated_on.
        copy = (self.readme.read_text(), self.resume.read_text())
        self.update(counters(), NOW + timedelta(days=1))
        self.assertEqual((self.readme.read_text(), self.resume.read_text()), copy)
        self.assertEqual(json.loads(self.snapshot.read_text())['updated_on'], '2026-12-15')

    def test_an_old_v1_visitor_tile_is_replaced_by_the_current_one(self):
        self.readme.write_text(README.replace(
            'billionaire-smash</a></strong>', 'billionaire-smash</a></strong> <img alt="Visitors: 6K+" '
            'src="https://apoorvdarshan.com/badges/visitors/v1/6K%2B.svg">'))
        self.update(counters())
        readme = self.readme.read_text()
        self.assertNotIn('/badges/visitors/v1/', readme)
        self.assertEqual(readme.count('<img alt="Visitors: 6K+" src="https://apoorvdarshan.com/badges/visitors/v2/6K%2B.svg" height="18" align="absmiddle">'), 1)

    def test_a_project_below_the_threshold_loses_its_tile_and_resume_count(self):
        self.readme.write_text(README.replace(
            'inkwind</a></strong> - Scrolls', 'inkwind</a></strong> <img alt="Visitors: 50+" '
            'src="https://apoorvdarshan.com/badges/visitors/v2/50%2B.svg"> - Scrolls'))
        self.resume.write_text(RESUME.replace(r'{inkwind}} $|$', r'{inkwind}} $|$ {\small 50+ visitors} $|$'))
        self.update(counters())
        self.assertIn('inkwind</a></strong> - Scrolls', self.readme.read_text())
        self.assertIn(r'{inkwind}} $|$ {\small 3 stars} \textnormal', self.resume.read_text())

    def test_failed_fallen_or_invalid_readings_keep_the_last_count(self):
        self.update(counters())
        result, problems, missing, stale = self.update(counters(bsmash=100, eclipse='58', shared={}),
                                                       NOW + timedelta(days=1))
        self.assertEqual({row['id']: (row['visitors'], row['checked_on']) for row in result['sites']},
                         {'billionaire-smash': (6466, '2026-12-15'), 'eclipse-toggle': (58, '2026-12-15'),
                          'inkwind': (13, '2026-12-15')})
        self.assertEqual(len(problems), 3, problems)
        self.assertEqual((missing, stale), ([], []))
        self.assertIn(r'{billionaire-smash}} $|$ {\small 6K+ visitors}', self.resume.read_text())

    def test_a_counter_never_read_is_missing_and_one_unread_for_a_week_is_stale(self):
        result, problems, missing, stale = self.update(counters(shared={}))
        self.assertEqual((missing, result['total']), (['inkwind'], 6524))
        result, problems, missing, stale = self.update(counters(eclipse=None), NOW + timedelta(days=8))
        self.assertEqual((missing, stale), ([], ['eclipse-toggle']))

    def test_a_missing_readme_entry_or_duplicate_resume_entry_changes_nothing(self):
        for readme, resume in ((README.replace('billionaire-smash">', 'billionaire-smash-old">'), RESUME),
                               (README, RESUME + RESUME.splitlines(keepends=True)[0])):
            self.readme.write_text(readme)
            self.resume.write_text(resume)
            with self.assertRaises(ValueError):
                self.update(counters())
            self.assertEqual((self.readme.read_text(), self.resume.read_text()), (readme, resume))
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

    def test_a_closed_source_project_linked_to_its_website_gets_its_tile(self):
        config = json.loads(json.dumps(CONFIG))
        config['sites'].append({'id': 'last-bus-to-bellwick', 'name': 'Last Bus to Bellwick',
                                'link': 'https://last-bus-to-bellwick.apoorvdarshan.com/',
                                'site': 'https://last-bus-to-bellwick.apoorvdarshan.com', 'counter': 'shared'})
        self.readme.write_text(README.replace('</ul>', (
            '  <li>🚌 <strong><a href="https://last-bus-to-bellwick.apoorvdarshan.com/">Last Bus to Bellwick</a></strong>'
            ' <em>(closed source)</em> <img alt="Downloads: 4" src="https://apoorvdarshan.com/badges/downloads/v1/4.svg">'
            ' - Night bus horror</li>\n</ul>')))
        self.resume.write_text(RESUME + r'\resumeProjectHeading{\textbf{\href{https://last-bus-to-bellwick.apoorvdarshan.com/}'
                               r'{Last Bus to Bellwick}} $|$ {\small 4 downloads} \textnormal{ (closed '
                               r'source) -- night bus horror}}{}' '\n')
        result, problems, missing, stale = self.update(counters(shared={'inkwind': 13, 'last-bus-to-bellwick': 57}),
                                                       config=config)
        self.assertEqual((problems, missing, stale), ([], [], []))
        self.assertIn('<em>(closed source)</em> <img alt="Downloads: 4" src="https://apoorvdarshan.com/badges/downloads/v1/'
                      '4.svg"> <img alt="Site visits: 50+" src="https://apoorvdarshan.com/badges/site-visits/v1/50%2B.svg" height="18" align="absmiddle"> - '
                      'Night bus horror', self.readme.read_text())
        self.assertIn(r'{\small 4 downloads} $|$ {\small 50+ site visits} \textnormal{ (closed source)',
                      self.resume.read_text())
        # Only Apoorv's own sites can stand in for a repository link.
        self.assertTrue(vc.LINK.fullmatch('https://quit-all.com'))
        self.assertFalse(vc.LINK.fullmatch('https://quit-all.com.evil.example'))
        for link in ('https://evil.example/', 'https://apoorvdarshan.com.evil.example/',
                     'http://last-bus-to-bellwick.apoorvdarshan.com/', 'https://last-bus-to-bellwick.apoorvdarshan.com/x'):
            bad = json.loads(json.dumps(config))
            bad['sites'][-1]['link'] = link
            with self.assertRaises(ValueError):
                self.update(counters(), config=bad)

    def test_an_app_shows_site_visits_and_switches_kind_with_its_download_tile(self):
        self.update(counters())
        download = ' <img alt="Downloads: 1K+" src="https://apoorvdarshan.com/badges/downloads/v1/1K%2B.svg">'
        self.readme.write_text(self.readme.read_text().replace('billionaire-smash</a></strong>',
                                                               'billionaire-smash</a></strong>' + download))
        self.update(counters())
        readme, resume = self.readme.read_text(), self.resume.read_text()
        self.assertIn(download + ' <img alt="Site visits: 6K+" src="https://apoorvdarshan.com/badges/site-visits/v1/6K%2B.svg" height="18" align="absmiddle">'
                      ' - Voting', readme)
        self.assertNotIn('alt="Visitors: 6K+"', readme)
        self.assertIn(r'{billionaire-smash}} $|$ {\small 6K+ site visits} \textnormal{ -- Voting}', resume)
        self.assertNotIn('6K+ visitors', resume)
        # A website without a download tile keeps its Visitors tile.
        self.assertIn('<img alt="Visitors: 50+" src="https://apoorvdarshan.com/badges/visitors/v2/50%2B.svg" height="18" align="absmiddle"> - Toggle', readme)
        # Losing the download tile switches it back.
        self.readme.write_text(readme.replace(download, ''))
        self.update(counters())
        readme, resume = self.readme.read_text(), self.resume.read_text()
        self.assertIn('billionaire-smash</a></strong> <img alt="Visitors: 6K+" '
                      'src="https://apoorvdarshan.com/badges/visitors/v2/6K%2B.svg" height="18" align="absmiddle"> - Voting', readme)
        self.assertNotIn('Site visits', readme)
        self.assertIn(r'{billionaire-smash}} $|$ {\small 6K+ visitors} \textnormal{ -- Voting}', resume)
        self.assertNotIn('site visits}', resume.replace('total site visits}', ''))
        # Too few downloads to show a tile: still an app, so still site visits.
        (self.readme.parent / 'profile-automation/total-downloads.json').write_text(json.dumps(
            {'projects': [{'link': 'https://github.com/apoorvdarshan/billionaire-smash', 'downloads': 28}]}))
        self.update(counters())
        self.assertIn('billionaire-smash</a></strong> <img alt="Site visits: 6K+"', self.readme.read_text())
        self.assertIn(r'{billionaire-smash}} $|$ {\small 6K+ site visits}', self.resume.read_text())

    def test_every_shared_counter_site_counts_toward_the_header_total(self):
        # healthcare-dashboard has no profile entry: it adds to the total, never gets a tile or résumé count, and a
        # site with a counter of its own (billionaire-smash) counts once, from that counter.
        shared = {'inkwind': 13, 'healthcare-dashboard': 1000, 'billionaire-smash': 999}
        result, problems, missing, stale = self.update(counters(shared=shared))
        self.assertEqual((problems, missing, stale), ([], [], []))
        self.assertEqual((result['total'], result['badge'], result['sites_counted']), (7537, '7K+', 4))
        self.assertIn({'id': 'healthcare-dashboard', 'name': 'healthcare-dashboard',
                       'url': 'https://visits.apoorvdarshan.com/v1/healthcare-dashboard', 'visitors': 1000,
                       'shown': False, 'checked_on': '2026-12-15', 'counter': 'shared counter'}, result['sites'])
        readme = self.readme.read_text()
        self.assertIn('<a href="y"><img alt="Total site visits: 7K+" '
                      'src="https://apoorvdarshan.com/badges/total-site-visits/v1/7K%2B.svg"></a>', readme)
        self.assertNotIn('healthcare', readme + self.resume.read_text())
        # A failed shared counter keeps all its sites at their last counts, profile entry or not.
        result, problems, missing, stale = self.update(counters(shared=shared, fail={vc.SHARED}), NOW + timedelta(days=1))
        self.assertEqual((result['total'], missing), (7537, []))
        self.assertEqual(problems, ['shared counter: OSError: counter down'])
        # A site taken off the shared counter leaves the total.
        result, problems, missing, stale = self.update(counters(), NOW + timedelta(days=2))
        self.assertEqual((result['total'], result['sites_counted'], problems, missing), (6537, 3, [], []))
        self.assertIn('alt="Total site visits: 6K+"', self.readme.read_text())
        self.assertIn(r'\textbf{6K+ total site visits}', self.resume.read_text())

    def test_the_header_needs_exactly_one_total_site_visits_badge(self):
        badge = '<img alt="Total site visits: 1" src="https://apoorvdarshan.com/badges/total-site-visits/v1/1.svg">'
        for readme in (README.replace(badge, ''), README.replace(badge, badge + ' ' + badge)):
            self.readme.write_text(readme)
            with self.assertRaises(ValueError):
                self.update(counters())
            self.assertEqual((self.readme.read_text(), self.resume.read_text()), (readme, RESUME))
            self.assertFalse(self.snapshot.exists())

    def test_the_resume_needs_exactly_one_total_site_visits_line(self):
        line = r'\resumeProjectHeading{\textbf{1 total site visits} \textnormal{ -- across my websites}}{}' '\n'
        for resume in (RESUME.replace(line, ''), RESUME.replace(line, line + line)):
            self.resume.write_text(resume)
            with self.assertRaises(ValueError):
                self.update(counters())
            # Nothing is written when the résumé check fails, so the README badge and résumé never disagree.
            self.assertEqual((self.readme.read_text(), self.resume.read_text()), (README, resume))
            self.assertFalse(self.snapshot.exists())

    def test_the_real_readme_and_resume_show_the_same_visit_total(self):
        root = Path(vc.__file__).resolve().parents[3]
        readme = (root / 'README.md').read_text()
        self.assertEqual(len(vc.HEADER.findall(readme)), 1)
        label = re.search(r'<img alt="Total site visits: ([^"]+)"', readme)[1]
        totals = vc.RESUME_TOTAL.findall((root / 'resume/Apoorv_Darshan_Resume.tex').read_text())
        self.assertEqual(len(totals), 1)
        self.assertIn(rf'\textbf{{{label} total site visits}}', (root / 'resume/Apoorv_Darshan_Resume.tex').read_text())

    def test_the_checked_in_site_list_is_valid(self):
        sites = vc.validate(json.loads(Path(vc.__file__).with_name('visitor-sites.json').read_text()))
        self.assertEqual(len(sites), 48)
        self.assertEqual(sites['tess-asteroid-dips']['site'], 'https://tess-asteroid-dips.apoorvdarshan.com/')
        self.assertEqual(sites['tess-193p-transit']['site'], 'https://tess-193p-transit.apoorvdarshan.com/')
        self.assertEqual(sites['tess-iris-transit']['site'], 'https://tess-iris-transit.apoorvdarshan.com/')
        self.assertEqual(sorted(key for key, site in sites.items() if site['counter'] != 'shared'),
                         ['billionaire-smash'])


    def test_a_project_linked_to_rive_realm_gets_its_tile(self):
        sites = vc.validate(json.loads(Path(vc.__file__).with_name('visitor-sites.json').read_text()))
        readme = (Path(vc.__file__).resolve().parents[3] / 'README.md').read_text()
        shown, unit = vc.set_tile(readme, sites['the-moon-is-late'], '50+')
        self.assertEqual(unit, 'visitors')
        row = next(line for line in shown.splitlines() if '>The Moon Is Late</a></strong>' in line)
        self.assertRegex(row, r'<em>\(closed source\)</em> <img alt="Visitors: 50\+"[^>]*> - ')

    def test_a_maroon_resume_count_from_before_is_rewritten_in_plain_black(self):
        site = CONFIG['sites'][0]
        old = RESUME.replace(r'{billionaire-smash}}', r'{billionaire-smash}} $|$ {\small \textcolor{Maroon}{5K+ visitors}}')
        new = vc.set_resume_count(old, site, '6K+')
        self.assertIn(r'{billionaire-smash}} $|$ {\small 6K+ visitors} \textnormal{ -- Voting}', new)
        self.assertNotIn('textcolor', new)


if __name__ == '__main__':
    unittest.main()
