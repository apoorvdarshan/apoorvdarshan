import unittest
import json
import os
import tempfile
from pathlib import Path
from unittest.mock import patch
import distribution_counts as d
from distribution_counts import chrome_installs, release_count, update_copy


class DistributionTests(unittest.TestCase):
    def test_npm_package_migration_preserves_history_once(self):
        packages = {'old': {'downloads': 12}, 'new': {'downloads': 3}, 'archived': {'downloads': 8}}
        self.assertEqual(d.npm_total(['new', 'old'], packages), 15)
        self.assertEqual(d.npm_total('archived', packages), 8)
        with self.assertRaises(ValueError):
            d.npm_total(['old', 'old'], packages)
        with self.assertRaises(ValueError):
            d.npm_total(['old', 'new'], {**packages, 'new': {'downloads': -1}})

    def test_chrome_installs_sum_pages_and_validate(self):
        item = {'id': 'a' * 32, 'slug': 'app'}
        publisher = 'f362fbdc-fc09-4a49-a6a1-ce7201ff9c1a'
        row = lambda day, n: {'date': {'year': 2026, 'month': 12, 'day': day},
                              'metricValues': [{'metric': 'installs', 'value': str(n)}]}
        calls = []
        def fetch(url, chrome):
            self.assertTrue(chrome)
            self.assertTrue(url.startswith(f'https://chromewebstore.googleapis.com/v2/publishers/{publisher}/items/{"a" * 32}:queryMetrics?'))
            calls.append(url)
            if 'pageToken' not in url:
                return {'metricRows': [row(2, 4), row(1, 3)], 'nextPageToken': 'next'}
            return {'metricRows': [row(3, 5), {'date': {'year': 2026, 'month': 12, 'day': 4}, 'metricValues': []}]}
        result = chrome_installs(item, publisher, '2026-12-15', fetch)
        self.assertEqual(result['count'], 12)
        self.assertEqual(result['history_start'], '2026-12-01')
        self.assertEqual(len(calls), 2)
        self.assertIn('timeSpec.lastDate.day=15', calls[0])
        for bad in [{'metricRows': [row(1, 1), row(1, 2)]}, {'metricRows': [row(1, -1)]}, {'metricRows': []}, []]:
            with self.assertRaises(ValueError):
                chrome_installs(item, publisher, '2026-12-15', lambda url, chrome: bad)
        with self.assertRaises(ValueError):
            chrome_installs({'id': 'bad', 'slug': 'app'}, publisher, '2026-12-15', fetch)
        self.assertEqual(chrome_installs(item, publisher, '2026-12-15', lambda url, chrome: {}, new=True)['count'], 0)

    def test_chrome_fetch_requires_token_and_fixed_host(self):
        with patch.dict(os.environ, {}, clear=True), self.assertRaises(ValueError):
            d.fetch('https://chromewebstore.googleapis.com/v2/publishers/x/items/y:queryMetrics', chrome=True)
        with self.assertRaises(ValueError):
            d.fetch('https://example.com/v2/publishers/x', chrome=True)

    def test_assets_paginate_filter_and_exclude_prereleases(self):
        item = {'repo': 'owner/app', 'asset_pattern': r'.*\.dmg$'}
        def fetch(url, github):
            if '/assets?' not in url:
                return [{'id': 1, 'draft': False, 'prerelease': False, 'tag_name': 'v1'},
                        {'id': 2, 'draft': False, 'prerelease': True, 'tag_name': 'preview'}]
            return [{'id': 1, 'name': 'app.dmg', 'download_count': 7, 'browser_download_url': 'https://example.com/app'},
                    {'id': 2, 'name': 'app.dmg.sha256', 'download_count': 5}]
        self.assertEqual(release_count(item, fetch)['count'], 7)
        def bad(url, github):
            data = fetch(url, github)
            if '/assets?' in url:
                data[0]['download_count'] = -1
            return data
        with self.assertRaises(ValueError):
            release_count(item, bad)

    def test_insert_replace_idempotent_and_keep_description(self):
        item = {'repo': 'owner/app', 'name': 'app'}
        readme = '<li><strong><a href="https://github.com/owner/app">app</a></strong> - Description</li>\n'
        resume = r'\resumeProjectHeading{\textbf{\href{https://github.com/owner/app}{app}} \textnormal{ -- Description}}{}'
        out = update_copy(readme, resume, item, '40+', True)
        self.assertIn('Users: 40+', out[0])
        self.assertIn('40+ users', out[1])
        self.assertEqual(update_copy(*out, item, '40+', True), out)
        changed = update_copy(*out, item, '3', True)
        self.assertIn('Users: 3', changed[0])
        self.assertNotIn('40+', changed[1])
        self.assertIn('Description', changed[1])
        with self.assertRaises(ValueError):
            update_copy(readme + readme, resume, item, '40+')

    def test_daily_cache_failure_preserves_source_and_recomposes_subtotals(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            audit = root / 'profile-automation'
            audit.mkdir()
            item = {'repo': 'owner/app', 'name': 'app', 'npm': 'app', 'asset_pattern': '.*', 'homebrew': 'owner/tap/app'}
            (root / 'distribution-counts.json').write_text(json.dumps({'releases': [item], 'extensions': []}))
            (root / 'ios-downloads.json').write_text(json.dumps({'apps': []}))
            npm = audit / 'npm-downloads.json'
            npm.write_text(json.dumps({'as_of': '2026-10-10', 'packages': {'app': {'downloads': 100}}}))
            readme, resume = root / 'README.md', root / 'resume.tex'
            readme.write_text('<li><strong><a href="https://github.com/owner/app">app</a></strong> - Description</li>')
            resume.write_text(r'\resumeProjectHeading{\textbf{\href{https://github.com/owner/app}{app}} \textnormal{ -- Description}}{}')
            env = {'PROFILE_README_PATH': str(readme), 'PROFILE_RESUME_PATH': str(resume), 'DISTRIBUTION_FORCE': 'true'}
            with patch.object(d, '__file__', str(root / 'distribution_counts.py')), patch.dict(os.environ, env):
                with patch.object(d, 'release_count', return_value={'count': 25}):
                    d.main()
                data = json.loads((audit / 'distribution-counts.json').read_text())
                self.assertEqual(data['sources']['releases:owner/app']['display_total'], 125)
                with patch.dict(os.environ, {'DISTRIBUTION_FORCE': 'false'}), patch.object(d, 'release_count', side_effect=AssertionError('cache not used')):
                    d.main()
                npm.write_text(json.dumps({'as_of': '2026-10-11', 'packages': {'app': {'downloads': 110}}}))
                with patch.object(d, 'release_count', side_effect=ValueError('upstream unavailable')), self.assertRaises(SystemExit):
                    d.main()
                row = json.loads((audit / 'distribution-counts.json').read_text())['sources']['releases:owner/app']
                self.assertEqual(row['count'], 25)
                self.assertEqual(row['display_total'], 135)
                self.assertEqual(row['checked_on'], data['sources']['releases:owner/app']['checked_on'])
                self.assertEqual(row['homebrew']['counted_via'], 'github_release_downloads')


    def test_homebrew_installs_never_count_a_day_twice(self):
        item = {'formula': 'app', 'since': '2026-01-01'}
        def reply(month, year, tap='homebrew/core'):
            windows = {'30d': {'app': month}, '365d': {'app': year, 'app --HEAD': 1}}
            return lambda url: json.dumps({'name': 'app', 'tap': tap, 'analytics': {'install': windows}})
        first = d.homebrew_installs(item, None, '2026-06-01', reply(5, 40))
        self.assertEqual((first['count'], first['counted_to']), (41, '2026-06-01'))
        year = d.homebrew_installs(item, first, '2026-12-31', reply(5, 99))
        self.assertEqual(year['count'], 100)
        early = d.homebrew_installs(item, year, '2027-01-29', reply(5, 70))
        self.assertEqual((early['count'], early['counted_to']), (100, '2026-12-31'))
        later = d.homebrew_installs(item, early, '2027-01-30', reply(5, 70))
        self.assertEqual((later['count'], later['counted_to']), (105, '2027-01-30'))
        with self.assertRaises(ValueError):
            d.homebrew_installs(item, None, '2027-06-01', reply(5, 70))
        with self.assertRaises(ValueError):
            d.homebrew_installs(item, None, '2026-06-01', reply(5, 40, 'someone/tap'))

    def test_pypi_total_is_added_to_release_downloads(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            audit = root / 'profile-automation'
            audit.mkdir()
            item = {'repo': 'owner/app', 'name': 'app', 'asset_pattern': '.*', 'pypi': 'app'}
            (root / 'distribution-counts.json').write_text(json.dumps({'releases': [item], 'extensions': []}))
            (root / 'ios-downloads.json').write_text(json.dumps({'apps': []}))
            (audit / 'npm-downloads.json').write_text(json.dumps({'as_of': '2026-10-10', 'packages': {}}))
            (audit / 'pypi-downloads.json').write_text(json.dumps({'projects': {'app': {'downloads': 2700, 'checked_on': '2026-10-10'}}}))
            readme, resume = root / 'README.md', root / 'resume.tex'
            readme.write_text('<li><strong><a href="https://github.com/owner/app">app</a></strong> - Description</li>')
            resume.write_text(r'\resumeProjectHeading{\textbf{\href{https://github.com/owner/app}{app}} \textnormal{ -- Description}}{}')
            env = {'PROFILE_README_PATH': str(readme), 'PROFILE_RESUME_PATH': str(resume), 'DISTRIBUTION_FORCE': 'true'}
            with patch.object(d, '__file__', str(root / 'distribution_counts.py')), patch.dict(os.environ, env), \
                 patch.object(d, 'release_count', return_value={'count': 30}):
                d.main()
            row = json.loads((audit / 'distribution-counts.json').read_text())['sources']['releases:owner/app']
            self.assertEqual(row['display_total'], 2730)
            self.assertEqual(row['breakdown'], {'github_release_downloads': 30, 'pypi_downloads': 2700})
            self.assertIn('Downloads: 2K+', readme.read_text())

    def test_docker_pulls_are_added_and_a_new_pypi_project_waits_for_its_total(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            audit = root / 'profile-automation'
            audit.mkdir()
            item = {'repo': 'owner/app', 'name': 'app', 'asset_pattern': '.*', 'pypi': 'app', 'docker': 'owner/app'}
            (root / 'distribution-counts.json').write_text(json.dumps({'releases': [item], 'extensions': []}))
            (root / 'ios-downloads.json').write_text(json.dumps({'apps': []}))
            (audit / 'npm-downloads.json').write_text(json.dumps({'as_of': '2026-10-10', 'packages': {}}))
            pypi = audit / 'pypi-downloads.json'
            pypi.write_text(json.dumps({'projects': {}, 'pending': {'app': 'waiting'}}))
            readme, resume = root / 'README.md', root / 'resume.tex'
            readme.write_text('<li><strong><a href="https://github.com/owner/app">app</a></strong> - Description</li>')
            resume.write_text(r'\resumeProjectHeading{\textbf{\href{https://github.com/owner/app}{app}} \textnormal{ -- Description}}{}')
            env = {'PROFILE_README_PATH': str(readme), 'PROFILE_RESUME_PATH': str(resume), 'DISTRIBUTION_FORCE': 'true'}
            with patch.object(d, '__file__', str(root / 'distribution_counts.py')), patch.dict(os.environ, env), \
                 patch.object(d, 'release_count', side_effect=lambda item: {'count': 3}), \
                 patch.object(d, 'docker_pulls', return_value={'image': 'owner/app', 'count': 60}):
                d.main()
                read = lambda: json.loads((audit / 'distribution-counts.json').read_text())['sources']['releases:owner/app']
                self.assertEqual(read()['breakdown'], {'github_release_downloads': 3, 'docker_pulls': 60})
                self.assertIn('Downloads: 60+', readme.read_text())
                pypi.write_text(json.dumps({'projects': {'app': {'downloads': 60, 'checked_on': '2026-10-11'}}}))
                d.main()
                self.assertEqual(read()['display_total'], 123)
                pypi.write_text(json.dumps({'projects': {}}))
                with self.assertRaises(ValueError):
                    d.main()

    def test_extension_release_downloads_are_added_to_chrome_installs(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            audit = root / 'profile-automation'
            audit.mkdir()
            item = {'repo': 'owner/ext', 'name': 'ext', 'id': 'a' * 32, 'slug': 'ext', 'asset_pattern': '.*'}
            (root / 'distribution-counts.json').write_text(json.dumps({'releases': [], 'extensions': [item], 'chrome_publisher': 'p'}))
            (root / 'ios-downloads.json').write_text(json.dumps({'apps': []}))
            (audit / 'npm-downloads.json').write_text(json.dumps({'as_of': '2026-10-10', 'packages': {}}))
            readme, resume = root / 'README.md', root / 'resume.tex'
            readme.write_text('<li><strong><a href="https://github.com/owner/ext">ext</a></strong> - Description</li>')
            resume.write_text(r'\resumeProjectHeading{\textbf{\href{https://github.com/owner/ext}{ext}} \textnormal{ -- Description}}{}')
            env = {'PROFILE_README_PATH': str(readme), 'PROFILE_RESUME_PATH': str(resume), 'DISTRIBUTION_FORCE': 'true'}
            with patch.object(d, '__file__', str(root / 'distribution_counts.py')), patch.dict(os.environ, env), \
                 patch.object(d, 'chrome_installs', return_value={'count': 97}), \
                 patch.object(d, 'release_count', return_value={'count': 3}):
                d.main()
            row = json.loads((audit / 'distribution-counts.json').read_text())['sources']['extensions:owner/ext']
            self.assertEqual(row['display_total'], 100)
            self.assertEqual(row['breakdown'], {'chrome_installs': 97, 'github_release_downloads': 3})
            self.assertIn('Downloads: 100', readme.read_text())

    def test_docker_pulls_check_the_image_and_count(self):
        answer = {'namespace': 'owner', 'name': 'app', 'pull_count': 12}
        self.assertEqual(d.docker_pulls('owner/app', lambda url: json.dumps(answer))['count'], 12)
        for bad in [{**answer, 'name': 'other'}, {**answer, 'pull_count': -1}, {**answer, 'pull_count': '12'}, []]:
            with self.assertRaises(ValueError):
                d.docker_pulls('owner/app', lambda url: json.dumps(bad))
        with self.assertRaises(ValueError):
            d.docker_pulls('../app', lambda url: json.dumps(answer))

    def test_downloads_show_from_fifty_everywhere(self):
        item = {'name': 'app', 'repo': 'owner/app'}
        readme = '<li>X <strong><a href="https://github.com/owner/app">app</a></strong> - An app</li>\n'
        resume = '    \\resumeProjectHeading{\\textbf{\\href{https://github.com/owner/app}{app}} \\textnormal{ -- An app}}{}\n'
        for label in ('0', '5', '40+'):
            self.assertEqual(update_copy(readme, resume, item, label), (readme, resume))
        shown = update_copy(readme, resume, item, '50+')
        self.assertIn('Downloads: 50+', shown[0])
        self.assertIn(r'{app}} $|$ {\small 50+ downloads} \textnormal{ -- An app}', shown[1])
        self.assertNotIn('downarrow', shown[1])
        for label in ('0', '40+'):  # A count below fifty takes the tile away again, and only that.
            self.assertEqual(update_copy(*shown, item, label), (readme, resume))
        for label in ('100+', '1K+', '2M+'):
            self.assertIn('Downloads: ' + label, update_copy(*shown, item, label)[0])
        starred = resume.replace(r' \textnormal', r' $|$ {\small 12 stars $|$ 7 downloads} $|$ {\small 90+ site visits} \textnormal')
        self.assertIn(r'{app}} $|$ {\small 12 stars} $|$ {\small 90+ site visits} \textnormal{ -- An app}',
                      update_copy(readme, starred, item, '7')[1])

    def test_resume_count_is_words_and_never_touches_the_description(self):
        item = {'name': 'app', 'repo': 'owner/app'}
        readme = '<li>X <strong><a href="https://github.com/owner/app">app</a></strong> - An app</li>\n'
        resume = ('    \\resumeProjectHeading{\\textbf{\\href{https://github.com/owner/app}{app}} $|$ {\\small 12 stars $|$ '
                  '$\\downarrow$ 1K+} \\textnormal{ -- passed 100 downloads in a week}}{}\n')
        _, new_resume = update_copy(readme, resume, item, '2K+')
        self.assertIn(r'{\small 12 stars $|$ 2K+ downloads} \textnormal{ -- passed 100 downloads in a week}', new_resume)
        _, again = update_copy(readme, new_resume, item, '3K+')
        self.assertIn(r'{\small 12 stars $|$ 3K+ downloads} \textnormal{ -- passed 100 downloads in a week}', again)


if __name__ == '__main__':
    unittest.main()
