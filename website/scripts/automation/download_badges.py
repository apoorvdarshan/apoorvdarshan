"""Shared milestone formatting and exact-link README/resume updates."""
import re
from urllib.parse import quote


# A résumé download count is written in words ("{\small 20K+ downloads}", or "... stars $|$ 20K+ downloads}" after a
# star count), in the heading before its description. The old icon form "$\downarrow$ 20K+" is still read, so a stale
# copy is rewritten in words.
DOWNLOAD_COUNT = re.compile(r'\$\\downarrow\$ [^}\s]+(?: users)?|(?<![^\s{])\d[\d.,]*[KkMm]?\+? (?:downloads|users)\b')


# A project shows its downloads from this many, on the README, the site and the résumé.
DOWNLOADS_SHOW_AT = 50


class _ResumeDownloads:
    """Find or replace the download count in a résumé heading, never inside its description."""

    @staticmethod
    def _split(row):
        cut = row.find(r'\textnormal{ --')
        cut = row.find(r'\textnormal{') if cut < 0 else cut
        return (row, '') if cut < 0 else (row[:cut], row[cut:])

    def search(self, row):
        return DOWNLOAD_COUNT.search(self._split(row)[0])

    def subn(self, replacement, row):
        head, tail = self._split(row)
        head, count = DOWNLOAD_COUNT.subn(replacement, head)
        return head + tail, count


RESUME_DOWNLOADS = _ResumeDownloads()


def resume_count(label, unit='downloads'):
    """The words a résumé heading shows for a download count."""
    return f'{label} {unit}'


def check(condition, message):
    if not condition:
        raise ValueError(message)


def badge(count):
    check(type(count) is int and count >= 0, 'Invalid download total')
    if count < 10:
        return str(count)
    if count < 100:
        return f'{count // 10 * 10}+'
    if count < 1000:
        return f'{count // 100 * 100}+'
    if count < 1_000_000:
        return f'{count // 1000}K+'
    return f'{count // 1_000_000}M+'


def project_tile(kind, label):
    """Match the size and alignment of the README's inline star badges."""
    paths = {'Downloads': 'downloads/v1', 'Users': 'users/v1',
             'Visitors': 'visitors/v2', 'Site visits': 'site-visits/v1'}
    url = f'https://apoorvdarshan.com/badges/{paths[kind]}/{quote(label, safe="")}.svg'
    return f'<img alt="{kind}: {label}" src="{url}" height="18" align="absmiddle">'


def enough(label):
    """Whether a download count is high enough to show; smaller ones still count toward the total."""
    return 'K' in label or 'M' in label or int(label.rstrip('+')) >= DOWNLOADS_SHOW_AT


def hide_download_copy(readme, resume, link):
    """Remove one project's README download tile and résumé download count, if it has them."""
    rows = readme.splitlines(keepends=True)
    rows = [re.sub(r' ?<img\b[^>]*alt="Downloads: [^"]*"[^>]*>', '', row) if f'<strong><a href="{link}">' in row else row
            for row in rows]
    lines = resume.splitlines(keepends=True)
    for i, line in enumerate(lines):
        if line.lstrip().startswith(r'\resumeProjectHeading') and '\\href{' + link + '}' in line:
            head, tail = RESUME_DOWNLOADS._split(line)
            count = DOWNLOAD_COUNT.pattern
            head = re.sub(r' \$\|\$ \{\\small (?:' + count + r')\}', '', head)  # In its own small group.
            head = re.sub(r' \$\|\$ (?:' + count + r')', '', head)  # After a star count, in the same group.
            lines[i] = head + tail
    return ''.join(rows), ''.join(lines)


def update_download_copy(readme, resume, entries):
    """Refresh projects that must be in both the README and the résumé."""
    for item in entries:
        listed = [line for line in resume.splitlines() if line.lstrip().startswith(r'\resumeProjectHeading')
                  and '\\href{' + item['link'] + '}' in line]
        check(len(listed) == 1, f'Expected one resume entry for {item["name"]}')
        readme, resume = upsert_download_copy(readme, resume, item, item['badge'])
    return readme, resume


def upsert_download_copy(readme, resume, item, label):
    """Add or refresh one project's README tile, and its resume count when the resume lists it."""
    check(re.fullmatch(r'\d{1,6}[KM]?\+?', label), 'Invalid download label')
    image = project_tile('Downloads', label)
    rows = readme.splitlines(keepends=True)
    matched = [i for i, line in enumerate(rows) if f'<strong><a href="{item["link"]}">' in line]
    check(len(matched) == 1, f'Expected one README entry for {item["name"]}')
    if not enough(label):
        return hide_download_copy(readme, resume, item['link'])
    i = matched[0]
    pattern = r'<img\b[^>]*alt="Downloads: [^"]*"[^>]*>'
    found = len(re.findall(pattern, rows[i]))
    check(found <= 1, f'Duplicate download badge for {item["name"]}')
    if found:
        rows[i] = re.sub(pattern, lambda _: image, rows[i])
    else:
        # The tile goes after the name and any star badge, before the description.
        head, strong, tail = rows[i].partition('</strong>')
        check(strong and ' - ' in tail, f'Missing description boundary for {item["name"]}')
        rows[i] = head + strong + tail.replace(' - ', ' ' + image + ' - ', 1)
    readme = ''.join(rows)
    rows = resume.splitlines(keepends=True)
    matched = [i for i, line in enumerate(rows)
               if line.lstrip().startswith(r'\resumeProjectHeading') and ('\\href{' + item['link'] + '}') in line]
    check(len(matched) <= 1, f'Duplicate resume entry for {item["name"]}')
    if matched:
        i = matched[0]
        rows[i], count = RESUME_DOWNLOADS.subn(lambda _: resume_count(label), rows[i])
        check(count <= 1, f'Duplicate resume count for {item["name"]}')
        if not count:
            check(r' \textnormal{' in rows[i], f'Missing resume description boundary for {item["name"]}')
            # Résumé counts are plain black text (no colour), in their own small group.
            rows[i] = rows[i].replace(r' \textnormal{', r' $|$ {\small ' + resume_count(label) + r'} \textnormal{', 1)
    # A project the resume does not list keeps its README/site tile only.
    return readme, ''.join(rows)
