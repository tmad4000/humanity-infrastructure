"""Build chat reference passages from published copy, without importing form or visitor data."""
import json
from html.parser import HTMLParser
from pathlib import Path

HOME = 'https://humanityinfrastructure.com/'
PATRONS = 'https://patronage.humanityinfrastructure.com/'
VOID = set('area base br col embed hr img input link meta param source track wbr'.split())


class Page(HTMLParser):
    def __init__(self, url, title):
        super().__init__()
        self.url = url
        self.root = {'title': title, 'url': url, 'parts': []}
        self.records = [self.root]
        self.stack = []

    def handle_starttag(self, tag, attrs):
        if tag in VOID:
            return
        attrs = dict(attrs)
        record, muted, heading = self.stack[-1][1:] if self.stack else (self.root, False, False)
        muted = muted or tag in ('head', 'script', 'style', 'form', 'nav', 'footer', 'dialog', 'button', 'svg') or 'hidden' in attrs
        anchor = attrs.get('id')
        if not muted and anchor and tag in ('section', 'article', 'details', 'figure'):
            record = {'title': attrs.get('data-interest-title', ''), 'url': self.url + '#' + anchor, 'parts': []}
            self.records.append(record)
            heading = False
        self.stack.append((tag, record, muted, heading or tag in ('h1', 'h2', 'summary')))

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        if self.stack:
            _, record, muted, heading = self.stack[-1]
            value = ' '.join(data.split())
            if value and not muted:
                record['parts'].append(value)
                if heading and not record['title']:
                    record['title'] = value[:90]


def build_sources():
    sources = []
    pages = [
        ('index.html', HOME, 'Humanity Infrastructure'),
        ('patrons/index.html', PATRONS, 'Patrons of the Commons'),
        ('patrons/beyond.html', PATRONS + 'beyond', 'Beyond software'),
        ('tools/lastbook.html', HOME + 'tools/lastbook', 'Lastbook online and offline'),
    ]
    scoped = [('patrons/concept-localvocal.html', PATRONS + 'concepts/localvocal', 'LocalVocal concept'),
              ('v2.html', HOME + 'v2', 'Editorial edition'), ('v3.html', HOME + 'v3', 'Blueprint edition'),
              ('classic.html', HOME + 'classic', 'Classic edition'), ('versions/v4/index.html', HOME + 'v4', 'Archived v4 edition')]
    for design in sorted(Path('designs').rglob('*.html')):
        scoped.append((str(design), HOME + str(design.parent) + '/', 'Design preview · ' + design.parent.name))
    for file, url, title in pages + scoped:
        page = Page(url, title)
        page.feed(Path(file).read_text())
        for item in page.records:
            text = ' '.join(item['parts'])
            if len(text) > 45:
                sources.append({'title': item['title'] or item['url'].split('#')[-1].replace('-', ' '),
                                'url': item['url'], 'text': text[:4200],
                                **({'scope': url} if (file, url, title) in scoped else {})})
    contributor = Page(HOME + 'contribute', 'How can you contribute?')
    contributor.feed(Path('contribute-worker.js').read_text().split('const FORM_HTML = `', 1)[1].split('</html>', 1)[0])
    sources.append({'title': contributor.root['title'], 'url': contributor.url,
                    'text': ' '.join(contributor.root['parts'])[:1800]})
    for e in json.loads(Path('patrons/catalog.json').read_text())['entries']:
        if e['tier'] == 'featured':
            sources.append({'title': e['name'], 'url': e['link'],
                            'text': ' '.join(filter(None, [e['line'], e.get('note'), e.get('license')]))})
    return sources
