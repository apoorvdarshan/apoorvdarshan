from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import tempfile
import unittest

import total_followers as tf

NOW = datetime(2026, 12, 15, 6, 30, tzinfo=timezone.utc)
CONFIG = {'version': 1, 'accounts': [
    {'id': 'github:a', 'name': 'GitHub', 'url': 'https://github.com/a', 'source': 'github', 'user': 'a'},
    {'id': 'bluesky:a', 'name': 'Bluesky', 'url': 'https://bsky.app/profile/a', 'source': 'bluesky',
     'did': 'did:plc:a'},
    {'id': 'mastodon:a', 'name': 'Mastodon', 'url': 'https://mastodon.social/@a', 'source': 'mastodon',
     'account_id': '1', 'acct': 'a'},
    {'id': 'youtube:a', 'name': 'YouTube', 'url': 'https://www.youtube.com/@a', 'source': 'youtube',
     'channel_id': 'UCa'},
    {'id': 'dailydev:a', 'name': 'daily.dev', 'url': 'https://daily.dev/a', 'source': 'dailydev', 'user_id': 'abc'},
    {'id': 'twitch:a', 'name': 'Twitch', 'url': 'https://www.twitch.tv/a', 'source': 'twitch', 'login': 'a'},
    {'id': 'linkedin:a', 'name': 'LinkedIn', 'url': 'https://www.linkedin.com/in/a/', 'source': 'signed-in'},
    {'id': 'x:a', 'name': 'X', 'url': 'https://x.com/a', 'source': 'signed-in'},
]}
ENV = {'GH_TOKEN': 'gh-token', 'YOUTUBE_API_KEY': 'yt-key'}
RESUME_TEX = (r'\resumeProjectHeading{\textbf{47K+ total downloads} \textnormal{ -- across my apps}}{}' '\n'
              r'\resumeProjectHeading{\textbf{1K+ total followers} \textnormal{ -- across LinkedIn}}{}' '\n')


def api(overrides=None):
    """A fake request function answering every configured public API."""
    answers = {
        'https://api.github.com/users/a': {'login': 'a', 'followers': 212},
        'https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=did%3Aplc%3Aa':
            {'did': 'did:plc:a', 'followersCount': 3},
        'https://mastodon.social/api/v1/accounts/1': {'id': '1', 'acct': 'a', 'followers_count': 7},
        'https://www.googleapis.com/youtube/v3/channels?part=statistics&id=UCa':
            {'items': [{'id': 'UCa', 'statistics': {'subscriberCount': '18', 'hiddenSubscriberCount': False}}]},
        'https://api.daily.dev/graphql': {'data': {'userStats': {'numFollowers': 0}}},
        'https://decapi.me/twitch/followcount/a': '1',
    }
    answers.update(overrides or {})
    calls = []

    def request(url, headers=None, body=None):
        calls.append((url, headers or {}, body))
        answer = answers[url]
        if isinstance(answer, Exception):
            raise answer
        return (answer if isinstance(answer, str) else json.dumps(answer)).encode()
    request.calls = calls
    return request


def signed(counts, checked_at='2026-12-15T00:00:00Z'):
    return json.dumps({'version': 1, 'checked_at': checked_at, 'counts': counts})


def followers(result):
    return {row['id']: row['followers'] for row in result['accounts']}


class TotalFollowersTest(unittest.TestCase):
    def test_public_and_signed_in_counts_add_up(self):
        request = api()
        result, problems, missing, stale = tf.refresh(
            CONFIG, {}, NOW, signed({'linkedin:a': 14110, 'x:a': 670}), ENV, True, request)
        self.assertEqual((problems, missing, stale), ([], [], []))
        self.assertEqual(result['total'], 14110 + 670 + 212 + 3 + 7 + 18 + 0 + 1)
        self.assertEqual(result['badge'], '15K+')
        self.assertEqual(result['accounts'][0]['id'], 'linkedin:a')
        self.assertEqual(result['signed_in_checked_at'], '2026-12-15T00:00:00Z')
        # Credentials travel in headers only, never in a URL.
        for url, headers, _ in request.calls:
            self.assertNotIn('yt-key', url)
            self.assertNotIn('gh-token', url)
        youtube = [headers for url, headers, _ in request.calls if 'googleapis' in url][0]
        self.assertEqual(youtube['x-goog-api-key'], 'yt-key')

    def test_a_failed_source_keeps_its_last_count(self):
        first, *_ = tf.refresh(CONFIG, {}, NOW, signed({'linkedin:a': 100, 'x:a': 5}), ENV, True, api())
        broken = api({'https://mastodon.social/api/v1/accounts/1': OSError('down'),
                      'https://decapi.me/twitch/followcount/a': 'User not found: a'})
        second, problems, missing, _ = tf.refresh(
            CONFIG, first, NOW + timedelta(days=1), signed({'linkedin:a': 101, 'x:a': 5}, '2026-12-16T00:00:00Z'),
            ENV, True, broken)
        rows = {row['id']: row for row in second['accounts']}
        self.assertEqual((rows['mastodon:a']['followers'], rows['mastodon:a']['checked_on']), (7, '2026-12-15'))
        self.assertEqual(rows['twitch:a']['followers'], 1)
        self.assertEqual(rows['linkedin:a']['followers'], 101)
        self.assertEqual(len(problems), 2)
        self.assertEqual(missing, [])

    def test_identity_checks_reject_another_account(self):
        request = api({'https://api.github.com/users/a': {'login': 'someone-else', 'followers': 9999}})
        result, problems, missing, _ = tf.refresh(CONFIG, {}, NOW, signed({}), ENV, True, request)
        self.assertNotIn('github:a', followers(result))
        self.assertIn('github:a', missing)
        self.assertTrue(any(problem.startswith('github:a') for problem in problems))

    def test_missing_youtube_key_skips_only_youtube(self):
        result, problems, missing, _ = tf.refresh(CONFIG, {}, NOW, signed({}), {'GH_TOKEN': 'x'}, True, api())
        self.assertIn('youtube:a', missing)
        self.assertIn('github:a', followers(result))
        self.assertTrue(any('YouTube API key unavailable' in problem for problem in problems))

    def test_signed_in_data_is_validated(self):
        saved, *_ = tf.refresh(CONFIG, {}, NOW, signed({'linkedin:a': 14110, 'x:a': 670}), ENV, True, api())
        for raw in ['', 'not json', json.dumps({'version': 2}), signed({'linkedin:a': -1}),
                    signed({'linkedin:a': '14110'}), signed({'linkedin:a': 14111}, '2030-01-01T00:00:00Z')]:
            result, problems, *_ = tf.refresh(CONFIG, saved, NOW, raw, ENV, False, api())
            self.assertEqual(result['total'], saved['total'], raw)
            self.assertTrue(problems, raw)
        result, problems, *_ = tf.refresh(CONFIG, saved, NOW, signed({'linkedin:a': 14120, 'tiktok:a': 5}),
                                          ENV, False, api())
        self.assertEqual(result['total'], saved['total'] + 10)
        self.assertEqual(problems, ['tiktok:a: not a signed-in account in total-followers.json; ignored'])

    def test_an_implausible_reading_keeps_the_last_count(self):
        saved, *_ = tf.refresh(CONFIG, {}, NOW, signed({'linkedin:a': 14110, 'x:a': 670}), ENV, True, api())
        result, problems, *_ = tf.refresh(CONFIG, saved, NOW, signed({'linkedin:a': 191, 'x:a': 671}),
                                          ENV, False, api())
        self.assertEqual(followers(result)['linkedin:a'], 14110)
        self.assertEqual(followers(result)['x:a'], 671)
        self.assertEqual(len(problems), 1)

    def test_an_older_reading_never_replaces_a_newer_one(self):
        saved, *_ = tf.refresh(CONFIG, {}, NOW, signed({'linkedin:a': 14110}), ENV, True, api())
        result, *_ = tf.refresh(CONFIG, saved, NOW, signed({'linkedin:a': 14000}, '2026-12-14T00:00:00Z'),
                                ENV, False, api())
        self.assertEqual(followers(result)['linkedin:a'], 14110)
        self.assertEqual(result['signed_in_checked_at'], '2026-12-15T00:00:00Z')

    def test_unchanged_and_stale_snapshots(self):
        counts = signed({'linkedin:a': 14110, 'x:a': 670})
        saved, *_ = tf.refresh(CONFIG, {}, NOW, counts, ENV, True, api())
        same, *_ = tf.refresh(CONFIG, saved, NOW + timedelta(hours=6), counts, ENV, False, api())
        self.assertEqual(same, saved)
        result, _, missing, stale = tf.refresh(CONFIG, saved, NOW + timedelta(days=8), counts, ENV, True, api())
        self.assertEqual((missing, stale), ([], ['linkedin:a', 'x:a']))
        self.assertEqual(result['updated_on'], saved['updated_on'])

    def test_update_rewrites_the_header_badge_resume_line_and_snapshot(self):
        with tempfile.TemporaryDirectory() as folder:
            readme = Path(folder) / 'README.md'
            readme.write_text(
                '# Hi\n\n<a href="x"><img alt="Total downloads: 47K+" '
                'src="https://apoorvdarshan.com/badges/total-downloads/v1/47K%2B.svg"></a> <a href="y">'
                '<img alt="Total followers: 1K+" src="https://apoorvdarshan.com/badges/total-followers/v1/1K%2B.svg">'
                '</a>\n')
            resume = Path(folder) / 'resume.tex'
            resume.write_text(RESUME_TEX)
            env = {**ENV, 'SIGNED_IN_FOLLOWERS': signed({'linkedin:a': 14110, 'x:a': 670})}
            result, *_ = tf.update(readme, resume, CONFIG, env, NOW, api())
            text = readme.read_text()
            self.assertIn('<img alt="Total followers: 15K+" '
                          'src="https://apoorvdarshan.com/badges/total-followers/v3/15K%2B.svg">', text)
            self.assertNotRegex(text, r'/badges/total-followers/v[12]/')
            self.assertIn('Total downloads: 47K+', text)
            tex = resume.read_text()
            self.assertIn(r'\textbf{15K+ total followers} \textnormal{ -- across LinkedIn}', tex)
            self.assertIn(r'\textbf{47K+ total downloads}', tex)
            snapshot = json.loads((Path(folder) / 'profile-automation/total-followers.json').read_text())
            self.assertEqual((snapshot['total'], snapshot['public_checked_on']), (result['total'], '2026-12-15'))
            # Later the same day only the signed-in data is merged; the public APIs are not called again.
            request = api()
            tf.update(readme, resume, CONFIG, env, NOW + timedelta(hours=6), request)
            self.assertEqual(request.calls, [])
            tf.update(readme, resume, CONFIG, {**env, 'FOLLOWERS_FORCE': 'true'}, NOW + timedelta(hours=6), request)
            self.assertTrue(request.calls)

    def test_update_needs_exactly_one_badge_and_resume_line(self):
        env = {**ENV, 'SIGNED_IN_FOLLOWERS': signed({'linkedin:a': 1})}
        badge = '<img alt="Total followers: 1K+" src="https://apoorvdarshan.com/badges/total-followers/v1/1K%2B.svg">\n'
        for readme_text, resume_text in [('# Hi\n', RESUME_TEX), (badge, '\\section{Highlights}\n'),
                                         (badge + badge, RESUME_TEX)]:
            with tempfile.TemporaryDirectory() as folder:
                readme = Path(folder) / 'README.md'
                readme.write_text(readme_text)
                resume = Path(folder) / 'resume.tex'
                resume.write_text(resume_text)
                with self.assertRaises(ValueError):
                    tf.update(readme, resume, CONFIG, env, NOW, api())
                # Nothing is written unless every managed file can be updated.
                self.assertEqual((readme.read_text(), resume.read_text()), (readme_text, resume_text))
                self.assertFalse((Path(folder) / 'profile-automation/total-followers.json').exists())

    def test_the_real_readme_and_resume_carry_one_badge_and_one_line(self):
        root = Path(tf.__file__).resolve().parents[3]
        self.assertEqual(len(tf.HEADER.findall((root / 'README.md').read_text())), 1)
        self.assertEqual(len(tf.RESUME.findall((root / 'resume/Apoorv_Darshan_Resume.tex').read_text())), 1)
    def test_the_real_configuration_is_consistent(self):
        config = json.loads(Path(tf.__file__).with_name('total-followers.json').read_text())
        ids = [account['id'] for account in config['accounts']]
        self.assertEqual(len(ids), len(set(ids)))
        for account in config['accounts']:
            self.assertTrue(account['source'] == 'signed-in' or account['source'] in tf.READERS, account)
            self.assertTrue(account['url'].startswith('https://'), account)


if __name__ == '__main__':
    unittest.main()