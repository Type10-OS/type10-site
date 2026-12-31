#!/usr/bin/env python3
"""Checks the website. Needs only Python 3: python3 check.py [--words FILE]

Fails if a link, anchor or file is missing, if a page would load something from another server,
if a picture lacks a description or its size, if a command that writes to a phone appears
outside install.html, if a private detail appears, or if the state of emergency calls is missing. Screenshots may be missing only while their section is hidden.
"""
import hashlib
import re
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent
OWN = 'https://type10.org/'
MAY_ASK = 'https://api.github.com/'                      # the only other server, and only for scripts
NAMES = (MAY_ASK, 'https://github.com/', 'http://www.w3.org/')   # may appear in our own scripts and drawings

# The rule in each page that keeps the browser from asking other servers.
POLICY = "default-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'"
ASKING = POLICY.replace("connect-src 'none'", f'connect-src {MAY_ASK[:-1]}')
POLICIES = {'community.html': ASKING, 'install.html': ASKING,
            '404.html': POLICY.replace("base-uri 'none'", "base-uri 'self'")}

# Commands that unlock, write or erase. They stand only in install.html, as in docs/install.md of the system.
DANGER = (r'\bfastboot\b[^.]{0,60}?(\s-w\b|\b(flash\w*|erase|format|wipe\S*|update|oem|delete\S*|resize\S*|gsi|set_active)\b)'
          r'|\bflashing unlock|\bdd if=')

PRIVATE = {
    'path of a computer': r'/home/\w|/Users/\w|/run/media/|/mnt/\w|[A-Z]:\\Users',
    'e-mail address': r'[\w.+-]+@[\w-]+\.[a-z]{2,}',
    'local address': r'\b(192\.168|10\.\d+|127\.0)\.\d+\.\d+\b',
    'number like an IMEI': r'(?<![\d.])\d{15}(?![\d.])',
    'phone number': r'\+\d{2}[ \d]{8,}',
    'time zone': r'\bUTC[+-]\d|\bGMT[+-]\d|\b(Europe|America|Asia|Africa|Australia)/[A-Z]\w+',
}

VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
faults, notes = [], []

# Parts of a picture file that hold nothing but the picture.
PNG = {b'IHDR', b'PLTE', b'tRNS', b'sRGB', b'gAMA', b'cHRM', b'pHYs', b'IDAT', b'IEND'}
WEBP = {b'VP8X', b'VP8 ', b'VP8L', b'ALPH'}


def picture_parts(data):
    """The names of the parts of a PNG or WebP file, or None for anything else."""
    parts = set()
    if data[:8] == b'\x89PNG\r\n\x1a\n':
        at = 8
        while at < len(data) and b'IEND' not in parts:
            parts.add(data[at + 4:at + 8])
            at += 12 + int.from_bytes(data[at:at + 4], 'big')
    elif data[:4] == b'RIFF' and data[8:12] == b'WEBP':
        at = 12
        while at < len(data):
            parts.add(data[at:at + 4])
            size = int.from_bytes(data[at + 4:at + 8], 'little')
            at += 8 + size + size % 2
    else:
        return None
    if at != len(data):
        parts.add(b'more after the end')
    return parts


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__(convert_charrefs=True)
        self.name, self.ids, self.links, self.loads = path.name, set(), [], []
        self.open, self.tags, self.h1, self.words = [], set(), 0, []
        self.hidden, self.level, self.waiting, self.policy = 0, 1, set(), None
        self.source = path.read_text(encoding='utf-8')
        self.feed(self.source)
        if self.open:
            self.fault(f'not closed: {self.open}')

    def fault(self, text):
        faults.append(f'{self.name}:{self.getpos()[0]}: {text}')

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.tags.add(tag)
        self.h1 += tag == 'h1'
        if tag not in VOID:
            self.open.append(tag)
            if 'hidden' in a and not self.hidden:
                self.hidden = len(self.open)
        if re.fullmatch('h[1-6]', tag):
            if int(tag[1]) > self.level + 1:
                self.fault(f'<{tag}> leaves out a level')
            self.level = int(tag[1])
        if tag == 'style' or 'style' in a or (tag == 'script' and 'src' not in a) or any(k.startswith('on') for k in a):
            self.fault(f'style or script inside the page: <{tag}>')
        if tag == 'meta' and (a.get('http-equiv') or '').lower() == 'content-security-policy':
            self.policy = a.get('content')
        if 'id' in a:
            if a['id'] in self.ids:
                self.fault(f'id used twice: {a["id"]}')
            self.ids.add(a['id'])
        if tag == 'a':
            self.links.append((self.getpos()[0], a.get('href', '')))
        elif tag == 'link':
            self.loads.append((self.getpos()[0], a.get('href', '')))
        for key in ('src', 'poster', 'data', 'action', 'data-home', 'xlink:href') + (('href',) if tag in ('image', 'use') else ()):
            if key in a:
                self.loads.append((self.getpos()[0], a[key]))
                if self.hidden:
                    self.waiting.add(a[key])
        if 'srcset' in a:
            self.fault('srcset is not checked here, use src')
        if tag == 'img':
            if not (a.get('alt') or '').strip():
                self.fault(f'picture without a description: {a.get("src")}')
            if not (a.get('width', '').isdigit() and a.get('height', '').isdigit()):
                self.fault(f'picture without its size: {a.get("src")}')
        for key in ('aria-labelledby', 'aria-describedby'):
            if key in a:
                self.links.append((self.getpos()[0], '#' + a[key]))
        if tag == 'meta' and a.get('property') == 'og:image':
            self.loads.append((self.getpos()[0], a.get('content', '')))

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.open.pop()

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        if not self.open or self.open[-1] != tag:
            self.fault(f'</{tag}> does not fit {self.open[-1:]}')
        if tag in self.open:
            while self.open.pop() != tag:
                pass
        if len(self.open) < self.hidden:
            self.hidden = 0

    def handle_data(self, data):
        self.words.append(data)

    @property
    def text(self):
        return ' '.join(''.join(self.words).split())


def local(base, link):
    """The file and anchor that a link of this site means."""
    parts = urlsplit(link)
    path = unquote(parts.path)
    target = base if not path else (ROOT / path.lstrip('/') if path.startswith('/') else base.parent / path)
    return (target / 'index.html' if target.is_dir() else target).resolve(), parts.fragment


def check_file(where, target, waiting=False):
    if target.is_file() and target.is_relative_to(ROOT):
        return True
    if waiting:
        notes.append(f'missing in a hidden section: {target.name}')
    else:
        faults.append(f'{where}: file is missing: {target.name}')
    return False


def main():
    words = []
    if sys.argv[1:2] == ['--words'] and len(sys.argv) == 3:
        words = [w.strip() for w in Path(sys.argv[2]).read_text(encoding='utf-8').splitlines() if w.strip()]
    elif sys.argv[1:]:
        sys.exit(__doc__)

    pages = {p: Page(p) for p in sorted(ROOT.glob('*.html'))}
    feet, heads, used = {}, {}, set()
    for path, page in pages.items():
        for line, link in page.links:
            where = f'{page.name}:{line}'
            if link.startswith('https://'):
                continue
            if re.match(r'[a-z][a-z0-9+.-]*:|//', link, re.I):
                faults.append(f'{where}: link that is not https: {link}')
            elif not link:
                faults.append(f'{where}: empty link')
            else:
                target, anchor = local(path, link)
                if check_file(where, target) and anchor and target in pages and anchor not in pages[target].ids:
                    faults.append(f'{where}: anchor is missing: {link}')
        for line, link in page.loads:
            where = f'{page.name}:{line}'
            if link.startswith(OWN):
                link = '/' + link[len(OWN):]
            if re.match(r'[a-z][a-z0-9+.-]*:|//', link, re.I):
                faults.append(f'{where}: would load from another server: {link}')
            else:
                target = local(path, link)[0]
                used.add(target)
                check_file(where, target, link in page.waiting)
        if page.h1 != 1 or not {'title', 'main', 'header', 'footer', 'nav'} <= page.tags:
            faults.append(f'{page.name}: needs one h1, a title, main, header, footer and nav')
        if page.policy != POLICIES.get(page.name, POLICY):
            faults.append(f'{page.name}: the rule against other servers (Content-Security-Policy) is not as in check.py')
        if page.name == 'install.html':
            if re.search(r'\bfastboot flash (?!system |line\b)|\b(set_active|flashing lock)', page.text):
                faults.append('install.html: a command that writes something other than the system')
        elif re.search(DANGER, page.text):
            faults.append(f'{page.name}: a command that changes the phone')
        head = re.search(r'<header.*?</header>', page.source, re.S)
        heads.setdefault(head and head.group(0).replace(' aria-current="page"', ''), []).append(page.name)
        foot = re.search(r'<footer.*?</footer>', page.source, re.S)
        feet.setdefault(foot and foot.group(0), []).append(page.name)
    if len(feet) > 1:
        faults.append(f'the footers differ: {list(feet.values())}')
    if len(heads) > 1:
        faults.append(f'the headers differ: {list(heads.values())}')

    # The library is what its list of checksums says, and nothing else lies beside it.
    vendor = ROOT / 'vendor'
    sums = dict(re.findall(r'^([0-9a-f]{64})  (\S+)$', (vendor / 'README.md').read_text(encoding='utf-8'), re.M))
    files = {hashlib.sha256(p.read_bytes()).hexdigest(): p for p in vendor.rglob('*') if p.is_file() and p != vendor / 'README.md'}
    if {h: str(p.relative_to(vendor)) for h, p in files.items()} != sums:
        faults.append('vendor: the files are not those of vendor/README.md')

    # The page that leads to an installation says that emergency calls are not verified.
    install = ROOT / 'install.html'
    if install not in pages or 'Emergency calls are not verified' not in pages[install].text:
        faults.append('install.html: does not say that emergency calls are not verified')

    for path in sorted(p for p in ROOT.rglob('*') if p.is_file() and '.git' not in p.relative_to(ROOT).parts):
        name = str(path.relative_to(ROOT))
        for word in words:
            if word.lower() in name.lower():
                faults.append(f'{name}: private word in the name of the file')
        if path.suffix == '.woff2':
            continue
        if path.suffix in ('.png', '.webp'):
            data = path.read_bytes()
            parts = picture_parts(data)
            if parts is None or parts - PNG - WEBP:
                faults.append(f'{name}: the picture carries metadata or is damaged: {parts and parts - PNG - WEBP}')
            if path.parent.name == 'screens':
                if data[16:24] != (1080).to_bytes(4, 'big') + (1200).to_bytes(4, 'big'):
                    faults.append(f'{name}: not 1080 x 1200')
                if path not in used:
                    faults.append(f'{name}: no page shows it')
            continue
        try:
            text = path.read_text(encoding='utf-8')
        except UnicodeDecodeError:
            faults.append(f'{name}: not text, and not a PNG, WebP or WOFF2 file')
            continue
        own = path.parts[len(ROOT.parts)] != 'vendor'
        if own and path != Path(__file__).resolve():
            if path.suffix != '.html' and re.search(DANGER, text):
                faults.append(f'{name}: a command that changes the phone')
            for what, pattern in PRIVATE.items():
                found = re.search(pattern, text)
                if found:
                    faults.append(f'{name}: {what}: {found.group(0)[:40]}')
        for word in words:
            if re.search(rf'(?<!\w){re.escape(word)}(?!\w)', text, re.I):
                faults.append(f'{name}: private word: {word}')
        if path.suffix in ('.css', '.js', '.svg') and own:
            for url in re.findall(r'(?:https?:)?//[\w.-]+\.[a-z]{2,}[^\s"\'`)<>]*', text):
                if not url.startswith(NAMES):
                    faults.append(f'{name}: address of another server: {url}')
        if path.suffix == '.css':
            for link in re.findall(r'url\(\s*["\']?([^"\')]+)', text):
                if not link.startswith('data:'):
                    check_file(name, local(path, link)[0])
        if path.suffix == '.svg':
            try:
                ET.fromstring(text)
            except ET.ParseError as error:
                faults.append(f'{name}: {error}')

    for note in sorted(set(notes)):
        print('Note:', note)
    for fault in faults:
        print('FAULT:', fault)
    print(f'{len(pages)} pages, {len(faults)} faults')
    return bool(faults)


if __name__ == '__main__':
    sys.exit(main())
