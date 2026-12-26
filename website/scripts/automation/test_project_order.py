import unittest
from datetime import date

import project_order as po

TODAY = date(2026, 12, 27)


def fact(score=0, archived=False, added=date(2026, 6, 1)):
    return {'score': score, 'archived': archived, 'added': added}


def row(name):
    return f'<div><a href="u/{name}" aria-label="{name}"><img></a>&nbsp; <strong><a href="u/{name}">{name}</a></strong> - x</div>'


class ProjectOrder(unittest.TestCase):
    def rank(self, facts, popular=True):
        return ''.join(po.rank(list(facts), facts, TODAY, popular))

    def test_three_newest_then_score_then_old_then_archived(self):
        facts = {'a': fact(900, archived=True), 'b': fact(1900, added=date(2025, 12, 26)), 'c': fact(5, added=date(2026, 12, 20)),
                 'd': fact(1, added=date(2026, 12, 26)), 'e': fact(400), 'f': fact(1000, archived=True),
                 'g': fact(3, added=date(2026, 12, 22)), 'h': fact(90, added=date(2026, 12, 1)), 'i': fact(60)}
        self.assertEqual(self.rank(facts), 'dgcehibfa')

    def test_new_place_ends_after_thirty_days(self):
        self.assertEqual(self.rank({'a': fact(1, added=date(2026, 11, 28)), 'b': fact(9)}), 'ab')
        self.assertEqual(self.rank({'a': fact(1, added=date(2026, 11, 27)), 'b': fact(9)}), 'ba')

    def test_old_projects_drop_only_when_small(self):
        old = date(2025, 12, 26)
        self.assertEqual(self.rank({'a': fact(1999, added=old), 'b': fact(9)}), 'ba')
        self.assertEqual(self.rank({'a': fact(2000, added=old), 'b': fact(9)}), 'ab')
        self.assertEqual(self.rank({'a': fact(1999, added=date(2025, 12, 27)), 'b': fact(9)}), 'ab')
        self.assertEqual(self.rank({'a': fact(50, added=None), 'b': fact(9)}), 'ba')

    def test_an_archived_project_is_never_new(self):
        self.assertEqual(self.rank({'a': fact(9, archived=True, added=TODAY), 'b': fact(1)}), 'ba')

    def test_close_scores_keep_their_order(self):
        self.assertEqual(self.rank({'a': fact(100), 'b': fact(110), 'c': fact(122)}), 'cab')

    def test_sections_ordered_by_hand_only_move_archived(self):
        self.assertEqual(self.rank({'a': fact(1), 'b': fact(9, archived=True), 'c': fact(5)}, False), 'acb')

    def test_order_updates_readme_and_resume_and_is_stable(self):
        names = [chr(97 + i) for i in range(12)]
        readme = ('top\n## Apps\n' + '\n'.join(map(row, names[:10])) + '\n<details>\n<summary>Show more apps</summary>\n'
                  + '\n'.join(map(row, names[10:])) + '\n</details>\n\n<p align="right">end</p>\n')
        resume = '\n'.join(['start', *(f'  \\resumeProjectHeading{{\\textbf{{\\href{{u/{n}}}{{{n}}}}}}}{{}}' for n in names), 'end'])
        config = {'by_popularity': ['Apps'], 'by_hand': []}
        facts = {f'u/{n}': fact(2 ** i) for i, n in enumerate(names)}
        out = po.order(readme, resume, config, lambda link, name: facts[link], TODAY)
        self.assertTrue(out[0].startswith('top\n## Apps\n' + row('l') + '\n' + row('k')))
        self.assertIn(row('c') + '\n\n<details>\n<summary>Show more apps</summary>\n' + row('b') + '\n' + row('a')
                      + '\n</details>\n\n<p align="right">end</p>', out[0])
        self.assertEqual([line.split('u/')[1][0] for line in out[1].split('\n')[1:-1]], names[::-1])
        self.assertEqual(po.order(out[0], out[1], config, lambda link, name: facts[link], TODAY), (*out[:2], []))

    def test_unexpected_content_stops_before_writing(self):
        with self.assertRaises(ValueError):
            po.section('\n## Apps\n' + row('a') + '\nhello\n\n## Next\n', 'Apps')


if __name__ == '__main__':
    unittest.main()
