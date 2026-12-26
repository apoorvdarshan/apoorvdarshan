import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import total_downloads as t


def tile(label):
    return f'<img alt="Downloads: {label}" src="https://apoorvdarshan.com/badges/downloads/v1/{label}.svg">'


def entry(link, name, label=None):
    badge = f' {tile(label)}' if label else ''
    return f'  <li>📦 <strong><a href="{link}">{name}</a></strong>{badge} - {name} description</li>\n'


HEADER = ('<a href="https://example.com/audit"><img alt="Total downloads: 1K+" '
          'src="https://apoorvdarshan.com/badges/total-downloads/v1/1K%2B.svg"></a>')
RESUME = ('\\section{Highlights}\n    \\resumeProjectHeading{\\textbf{1K+ total downloads} \\textnormal{ -- across my apps}}{}'
          '\n\\resumeProjectHeading{\\textbf{\\href{https://github.com/o/app}{app}} $|$ '
          '{\\small 1K+ downloads} \\textnormal{ -- App}}{}\n')


class TotalDownloadsTest(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        root = self.root = Path(self.folder.name)
        configs, audit = root / 'automation', root / 'profile-automation'
        for folder in (configs, audit, root / 'resume'):
            folder.mkdir()

        def write(path, data):
            path.write_text(json.dumps(data))

        write(configs / 'ios-downloads.json', {'apps': [
            {'id': '1', 'name': 'app', 'link': 'https://github.com/o/app', 'android_package': 'o.app'},
            {'id': '2', 'name': 'ios', 'link': 'https://github.com/o/ios'}]})
        write(configs / 'npm-downloads.json', {'packages': [
            {'name': 'cli', 'package': 'cli', 'link': 'https://github.com/o/cli'},
            {'name': 'tool', 'package': 'tool-npm', 'link': 'https://github.com/o/tool', 'distribution_only': True}]})
        write(configs / 'pypi-downloads.json', {'projects': [
            {'name': 'py', 'project': 'py', 'link': 'https://github.com/o/py'}]})
        write(configs / 'itch-downloads.json', {'games': [
            {'name': 'Game', 'game_id': 7, 'link': 'https://game.example/', 'android_package': 'o.game'}]})
        write(configs / 'distribution-counts.json', {
            'releases': [{'name': 'app', 'repo': 'o/app', 'mobile': True},
                         {'name': 'tool', 'repo': 'o/tool', 'npm': 'tool-npm'},
                         {'name': 'py', 'repo': 'o/py', 'pypi': 'py'},
                         {'name': 'new', 'repo': 'o/new'}],
            'extensions': [{'name': 'ext', 'repo': 'o/ext'}]})
        write(root / 'resume/ios-downloads.json', {'apps': {'1': {'display_total': 1500}, '2': {'display_total': 0}}})
        write(audit / 'npm-downloads.json', {'packages': {'cli': {'downloads': 40}, 'tool-npm': {'downloads': 5}}})
        write(audit / 'pypi-downloads.json', {'projects': {'py': {'downloads': 900}}})
        write(audit / 'itch-downloads.json', {'games': {'7': {'downloads': 3, 'display_total': 4}}})
        write(audit / 'distribution-counts.json', {'sources': {
            'releases:o/app': {'display_total': 1520,
                               'breakdown': {'github_release_downloads': 20, 'store_first_time_downloads': 1500}},
            'releases:o/tool': {'display_total': 105, 'breakdown': {'github_release_downloads': 100, 'npm_downloads': 5}},
            'releases:o/py': {'display_total': 930, 'breakdown': {'github_release_downloads': 30, 'pypi_downloads': 900}},
            'extensions:o/ext': {'display_total': 0, 'breakdown': {'chrome_installs': 0}}}})
        self.readme = root / 'README.md'
        self.resume = root / 'resume/Apoorv_Darshan_Resume.tex'
        self.snapshot = audit / 'total-downloads.json'
        self.write_readme()
        self.resume.write_text(RESUME)

    def write_readme(self, extra='', cli=None, tool='100+'):
        self.readme.write_text(
            "# Hi, I'm Apoorv 👋\n\n📍 **Delhi**\n\n" + HEADER + '\n\n> Tagline\n\n## Mobile Apps\n<ul>\n'
            + entry('https://github.com/o/app', 'app', '1K+') + entry('https://github.com/o/ios', 'ios')
            + entry('https://github.com/o/cli', 'cli', cli) + entry('https://github.com/o/tool', 'tool', tool)
            + entry('https://github.com/o/py', 'py', '900+') + entry('https://game.example/', 'Game')
            + entry('https://github.com/o/ext', 'ext') + entry('https://github.com/o/new', 'new') + extra + '</ul>\n')

    def run_main(self, today='2026-12-15'):
        env = {'PROFILE_README_PATH': str(self.readme), 'PROFILE_RESUME_PATH': str(self.resume)}
        env.pop('GITHUB_STEP_SUMMARY', None)
        with patch.object(t, '__file__', str(self.root / 'automation/total_downloads.py')), \
             patch.dict(os.environ, env), patch.object(t, 'utc_today', return_value=today), \
             patch('builtins.print'):
            t.main()

    def test_combined_counts_replace_their_subtotals_and_every_project_counts_once(self):
        self.run_main()
        result = json.loads(self.snapshot.read_text())
        # app 1520 (store 1500 + releases 20), py 930, tool 105, cli 40, Game 4 (both too small for a tile); zero and unverified add nothing.
        self.assertEqual(result['total'], 2599)
        self.assertEqual(result['badge'], '2K+')
        self.assertEqual(result['projects_counted'], 5)
        self.assertEqual([row['name'] for row in result['projects']], ['app', 'py', 'tool', 'cli', 'Game'])
        self.assertEqual(result['projects'][0]['source'],
                         'GitHub release downloads + App Store + Google Play first-time downloads')
        self.assertEqual(result['projects'][-1]['source'], 'itch.io downloads + Google Play first-time downloads')
        readme = self.readme.read_text()
        self.assertIn('<a href="https://example.com/audit"><img alt="Total downloads: 2K+" '
                      'src="https://apoorvdarshan.com/badges/total-downloads/v2/2K%2B.svg"></a>', readme)
        self.assertNotIn('/badges/total-downloads/v1/', readme)
        self.assertIn(tile('1K+'), readme)  # Project tiles are left to their own steps.
        resume = self.resume.read_text()
        self.assertIn('\\textbf{2K+ total downloads} \\textnormal{ -- across my apps}', resume)
        self.assertIn('{\\small 1K+ downloads}', resume)

    def test_unchanged_counts_keep_the_update_date(self):
        self.run_main('2026-12-15')
        self.run_main('2026-12-16')
        self.assertEqual(json.loads(self.snapshot.read_text())['updated_on'], '2026-12-15')

    def assert_nothing_written(self):
        before = self.readme.read_text(), self.resume.read_text()
        with self.assertRaises(ValueError):
            self.run_main()
        self.assertEqual((self.readme.read_text(), self.resume.read_text()), before)
        self.assertFalse(self.snapshot.exists())

    def test_a_tile_that_disagrees_with_its_count_keeps_the_previous_total(self):
        self.write_readme(tool='200+')
        self.assert_nothing_written()
        self.write_readme(tool=None)  # Enough downloads, but no tile.
        self.assert_nothing_written()
        self.write_readme(cli='40+')  # Too few downloads to show.
        self.assert_nothing_written()

    def test_a_tile_without_a_verified_count_keeps_the_previous_total(self):
        self.write_readme(extra=entry('https://github.com/o/mystery', 'mystery', '10+'))
        self.assert_nothing_written()

    def test_a_missing_header_badge_or_resume_line_keeps_the_previous_total(self):
        self.readme.write_text(self.readme.read_text().replace(HEADER, ''))
        self.assert_nothing_written()
        self.write_readme()
        self.resume.write_text(RESUME.replace(' total downloads', ''))
        self.assert_nothing_written()

    def test_the_real_resume_carries_one_total_downloads_line(self):
        root = Path(t.__file__).resolve().parents[3]
        self.assertEqual(len(t.RESUME.findall((root / 'resume/Apoorv_Darshan_Resume.tex').read_text())), 1)


if __name__ == '__main__':
    unittest.main()