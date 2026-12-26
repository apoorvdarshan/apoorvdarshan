from datetime import date, timedelta
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

import itch_downloads as itch

TODAY = date(2026, 12, 3)
ITEM = {'name': 'Example Game', 'game_id': 123, 'page': 'https://apoorvdarshan.itch.io/example-game',
        'link': 'https://example-game.apoorvdarshan.com/'}


def listing(downloads=57, published=True, url='https://apoorvdarshan.itch.io/example-game', game_id=123):
    return json.dumps({'games': [{'id': 999, 'url': 'https://apoorvdarshan.itch.io/other', 'published': True,
                                  'downloads_count': 5},
                                 {'id': game_id, 'url': url, 'published': published, 'downloads_count': downloads,
                                  'views_count': 400, 'purchases_count': 2}]})


class Response:
    def __init__(self, body):
        self.body = body

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def read(self, limit):
        return self.body[:limit]


class ItchDownloadsTest(unittest.TestCase):
    def test_exact_total_after_pinning_the_game_id_and_page(self):
        row, reason = itch.refresh(ITEM, TODAY, None, itch.games(listing(57)))
        self.assertIsNone(reason)
        self.assertEqual((row['downloads'], row['badge'], row['checked_on']), (57, '50+', '2026-12-03'))
        self.assertEqual(itch.refresh(ITEM, TODAY, None, itch.games(listing(3)))[0]['badge'], '3')
        self.assertEqual(itch.refresh(ITEM, TODAY, None, itch.games(listing(url=ITEM['page'].upper() + '/')))[0]['downloads'], 57)

    def test_another_game_page_or_a_missing_game_is_rejected(self):
        for text in [listing(url='https://someone.itch.io/example-game'), listing(game_id=124), json.dumps({'games': {}}),
                     listing(downloads='57'), listing(downloads=-1), listing(downloads=True)]:
            with self.subTest(text=text[:60]), self.assertRaises(ValueError):
                itch.refresh(ITEM, TODAY, None, itch.games(text))
        for text in ['[]', json.dumps({'errors': ['invalid key']}), json.dumps({'games': 'x'})]:
            with self.subTest(text=text), self.assertRaises(ValueError):
                itch.games(text)

    def test_no_zero_badge_and_a_lifetime_total_never_falls(self):
        self.assertEqual(itch.refresh(ITEM, TODAY, None, itch.games(listing(0))), (None, 'no downloads yet'))
        self.assertEqual(itch.refresh(ITEM, TODAY, None, itch.games(listing(published=False))), (None, 'not published yet'))
        previous = {'downloads': 57}
        self.assertEqual(itch.refresh(ITEM, TODAY, previous, itch.games(listing(57)))[0]['downloads'], 57)
        for text in [listing(56), listing(published=False)]:
            with self.subTest(text=text[-60:]), self.assertRaises(ValueError):
                itch.refresh(ITEM, TODAY, previous, itch.games(text))

    def test_key_goes_only_in_the_header_and_temporary_errors_retry(self):
        seen = []
        def respond(request, **kwargs):
            seen.append(request)
            if len(seen) == 1:
                raise HTTPError(request.full_url, 503, 'unavailable', {}, None)
            return Response(b'{"games": []}')
        with patch.object(itch, 'urlopen', side_effect=respond), patch.object(itch.time, 'sleep'):
            self.assertEqual(itch.read(' secret-key '), '{"games": []}')
        self.assertEqual(len(seen), 2)
        for request in seen:
            self.assertEqual(request.full_url, 'https://api.itch.io/profile/games')
            self.assertNotIn('secret-key', request.full_url)
            self.assertEqual(request.get_header('Authorization'), 'Bearer secret-key')
            self.assertNotIn('Authorization', request.headers)
        for key in ['', '   ', None]:
            with self.subTest(key=key), self.assertRaises(ValueError):
                itch.read(key)
        def denied(request, **kwargs):
            raise HTTPError(request.full_url, 401, 'unauthorized', {}, None)
        with patch.object(itch, 'urlopen', side_effect=denied), self.assertRaises(HTTPError) as caught:
            itch.read('secret-key')
        self.assertNotIn('secret-key', str(caught.exception))
        with patch.object(itch, 'urlopen', return_value=Response(b'x' * (itch.LIMIT + 1))), self.assertRaises(ValueError):
            itch.read('secret-key')

    def test_configured_games_are_explicit(self):
        config = json.loads(itch.CONFIG.read_text())
        self.assertTrue(config['games'])
        for item in config['games']:
            self.assertEqual(set(item) - {'android_package', 'ios_app_id'}, {'name', 'game_id', 'page', 'link'})
            self.assertIs(type(item['game_id']), int)
            self.assertTrue(item['page'].startswith('https://apoorvdarshan.itch.io/'))

    def test_game_combines_only_first_time_store_downloads_once(self):
        item = {**ITEM, 'android_package': 'com.example.game'}
        row = {'name': 'Example Game', 'downloads': 3}
        android = {'apps': {'com.example.game': {'first_time': 8, 'as_of': '2026-12-02'}}}
        combined = itch.with_stores(row, item, android, {})
        self.assertEqual((combined['display_total'], combined['badge'], combined['android_first_time']), (11, '10+', 8))
        self.assertEqual(itch.with_stores(row, ITEM, {}, {})['badge'], '3')
        with self.assertRaises(ValueError):
            itch.with_stores(row, item, {'apps': {}}, {})
        item['ios_app_id'] = '42'
        pending = itch.with_stores(row, item, android, {'pending': {'42': item['name']}})
        self.assertEqual(pending['display_total'], 11)
        self.assertNotIn('ios_first_time', pending)
        ios = {'apps': {'42': {'name': item['name'], 'first_time': 9, 'redownload': 7, 'as_of': '2026-12-01'}}}
        ready = itch.with_stores(pending, item, android, ios)
        self.assertEqual((ready['display_total'], ready['badge'], ready['ios_first_time']), (20, '20+', 9))
        self.assertNotIn('ios_pending', ready)
        self.assertEqual(itch.with_stores(ready, item, android, ios), ready)
        with self.assertRaises(ValueError):
            itch.with_stores(ready, item, android, {})

    def run_main(self, root, text, today=TODAY, force='false', key='secret-key'):
        env = {'PROFILE_README_PATH': str(root / 'README.md'), 'PROFILE_RESUME_PATH': str(root / 'resume.tex'),
               'ITCH_DOWNLOADS_FORCE': force, 'GITHUB_STEP_SUMMARY': '', 'ITCH_API_KEY': key}
        config = root / 'itch-downloads.json'
        config.write_text(json.dumps({'games': [ITEM]}))
        calls = []
        def api(sent):
            calls.append(sent)
            if isinstance(text, Exception):
                raise text
            return text
        with patch.dict(os.environ, env), patch.object(itch, 'read', api), patch.object(itch, 'CONFIG', config), \
             patch.object(itch, 'utc_today', return_value=today):
            try:
                itch.main()
            finally:
                self.calls = calls

    def test_main_adds_the_tile_and_keeps_counts_on_failure(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            readme, resume = root / 'README.md', root / 'resume.tex'
            readme.write_text(f'<li><strong><a href="{ITEM["link"]}">Example Game</a></strong> <em>(closed source)</em> - Keep description</li>\n')
            resume.write_text(r'\resumeProjectHeading{\textbf{\href{' + ITEM['link'] + r'}{Example Game}} \textnormal{ (closed source) -- x}}{}' + '\n')
            snapshot = root / 'profile-automation/itch-downloads.json'
            before = [readme.read_text(), resume.read_text()]
            # A first check that fails adds nothing and fails the step.
            with self.assertRaises(SystemExit):
                self.run_main(root, listing(url='https://someone.itch.io/example-game'))
            self.assertEqual([readme.read_text(), resume.read_text()], before)
            self.assertEqual(json.loads(snapshot.read_text())['games'], {})
            # No downloads yet: a successful run that changes no copy and records why.
            self.run_main(root, listing(0))
            self.assertEqual([readme.read_text(), resume.read_text()], before)
            self.assertEqual(json.loads(snapshot.read_text())['pending'], {'123': 'no downloads yet'})
            # Too few to show: counted, with no tile.
            self.run_main(root, listing(3), force='true')
            self.assertEqual([readme.read_text(), resume.read_text()], before)
            self.assertEqual(json.loads(snapshot.read_text())['games']['123']['downloads'], 3)
            self.run_main(root, listing(63), force='true')
            self.assertIn('<em>(closed source)</em> <img alt="Downloads: 60+" src="https://apoorvdarshan.com/badges/downloads/v1/60%2B.svg" height="18" align="absmiddle"> - Keep description', readme.read_text())
            self.assertIn(r'{Example Game}} $|$ {\small 60+ downloads} \textnormal{ (closed source) -- x}', resume.read_text())
            saved = json.loads(snapshot.read_text())
            self.assertNotIn('pending', saved)
            self.assertEqual(saved['games']['123']['downloads'], 63)
            self.assertNotIn('secret-key', snapshot.read_text())
            outputs = [p.read_text() for p in (readme, resume, snapshot)]
            # The same UTC day reuses the verified check without any request.
            self.run_main(root, listing(99))
            self.assertEqual(self.calls, [])
            self.assertEqual([p.read_text() for p in (readme, resume, snapshot)], outputs)
            # Forced or next-day failures retain the last verified count and tile, then fail the step.
            for text, today, force in [(listing(2), TODAY, 'true'), (listing(game_id=124), TODAY + timedelta(days=1), 'false'),
                                       (ValueError('Missing ITCH_API_KEY'), TODAY + timedelta(days=1), 'false')]:
                with self.subTest(today=today, force=force), self.assertRaises(SystemExit):
                    self.run_main(root, text, today, force)
                self.assertEqual([p.read_text() for p in (readme, resume, snapshot)], outputs)
            # The next day's verified total moves the tile and the resume count.
            self.run_main(root, listing(128), TODAY + timedelta(days=1))
            self.assertIn('Downloads: 100+" src="https://apoorvdarshan.com/badges/downloads/v1/100%2B.svg" height="18" align="absmiddle">', readme.read_text())
            self.assertEqual(readme.read_text().count('Downloads:'), 1)
            self.assertIn(r'{\small 100+ downloads}', resume.read_text())
            self.assertEqual(self.calls, ['secret-key'])


if __name__ == '__main__':
    unittest.main()
