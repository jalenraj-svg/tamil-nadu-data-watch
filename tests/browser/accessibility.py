"""Opens the sample site in Chrome at two phone widths and desktop width, in both languages, and fails on serious accessibility
problems, sideways scrolling, script errors or anything the content security policy blocks.
Not part of npm test, because it needs Chrome, Playwright and axe-core:
  pip install playwright && npm install --prefix /tmp/axe axe-core
  Set SHOTS to a folder to keep a picture of every page.
  AXE=/tmp/axe/node_modules/axe-core/axe.min.js python3 tests/browser/accessibility.py"""
import json, os, pathlib, re, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
PORT = os.environ.get('PORT', '8898')
SITE = 'http://localhost:' + PORT
AXE = pathlib.Path(os.environ.get('AXE', '/tmp/axe/node_modules/axe-core/axe.min.js')).read_text()
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
PAGES = ['/', '/?view=all&q=water', '/?view=gos', '/?view=tenders', '/?view=awards', '/?view=gazette', '/?view=documents', '/?view=deadlines',
         '/?view=priority', '/?view=coverage', '/?view=insights', '/?view=numbers', '/?view=wanted', '/?view=rules', '/?view=policies', '/?view=policies&year=2021', '/district', '/district/villupuram', '/?view=sources', '/?view=corrections', '/record/go-d2-e-101-2026', '/record/go-d17-e-102-2026', '/record/tender/2026_AW_1_1']
# The same pages once more with what the sample data lacks: verification labels, a very long official subject and the register of sources.
MARKED = ['/', '/?view=gos', '/?view=tenders', '/?view=priority', '/?view=sources', '/record/go-d2-e-101-2026', '/record/tender/2026_AW_1_1']
STATUSES = ['pending', 'partial', 'conflict', 'unavailable', 'official']
LONG = {'en': 'Municipal Administration and Water Supply Department - Drinking water supply scheme for habitations in Villupuram, Kallakurichi and Cuddalore districts - ' * 3,
        'ta': 'நகராட்சி நிர்வாகம் மற்றும் குடிநீர் வழங்கல் துறை - கூட்டுக் குடிநீர்த் திட்டம் - நிர்வாக அனுமதி வழங்கி ஆணை வெளியிடப்படுகிறது - ' * 3}
SOURCES = [{'id': 'portal', 'name': 'Government of Tamil Nadu portal', 'nameTa': 'தமிழ்நாடு அரசு இணையதளம்', 'url': 'https://www.tn.gov.in/', 'type': 'official', 'licence': 'Public record', 'access': 'Read nightly within its limits', 'status': 'active', 'note': 'Often slow'},
           {'id': 'sample', 'name': 'Sample archive with a long name for testing narrow screens', 'url': 'https://example.org/', 'type': 'third', 'licence': 'CC BY 4.0', 'access': 'https://example.org/a-very-long-address/that-has-no-spaces/anywhere/in/it', 'status': 'planned', 'note': ''}]


def mark(value, lang, count=None):
    """Gives every record in an answer a status in turn, and the first a very long subject."""
    count = count if count is not None else [0]
    if isinstance(value, dict):
        if value.get('title') and (value.get('ref') or value.get('tender_id')):
            value['verification'] = {'status': STATUSES[count[0] % 5], 'checkedAt': '2026-12-20T00:00:00Z', 'fields': ['amount', 'date']}
            if count[0] == 0:
                value['title'] = LONG[lang]
                value.pop('short_name', None)
            count[0] += 1
        if value.get('tender_id') and 'bids' in value:  # the history of a work that was cancelled and invited again
            value['life'] = {'chain': [{'id': '2025_SAMPLE_123456_1', 'level': None, 'same': '', 'published': '2025-11-19', 'estimate': 6300000, 'cancelled': True}, {'id': value['tender_id'], 'level': 's', 'same': 're', 'published': '2025-11-23', 'estimate': 6300000, 'cancelled': False}]}
            value['notices'] = [{'kind': 'cancel', 'type': 'Cancellation of Tender', 'title': LONG['en'][:180], 'at': '2025-11-20T17:47', 'file': 'CANCEL.pdf', 'url': 'https://example.org/doc/1'}]
        for x in list(value.values()):
            mark(x, lang, count)
    elif isinstance(value, list):
        for x in value:
            mark(x, lang, count)
    return value


def add_marks(page, lang):
    def answer(route):
        got = route.fetch()
        try:
            route.fulfill(response=got, json=mark(got.json(), lang))
        except ValueError:
            route.fulfill(response=got)

    def record(route):
        got = route.fetch()
        embedded = lambda m: m[1] + json.dumps(mark(json.loads(m[2]), lang)).replace('<', '\\u003c') + m[3]
        route.fulfill(response=got, body=re.sub(r'(id="recordData">)(.*?)(</script>)', embedded, got.text(), flags=re.S))
    page.route('**/api/**', answer)
    page.route('**/record/**', record)
    page.route('**/api/sources', lambda route: route.fulfill(json=SOURCES))


# Loading ends when no placeholder is left; then the page is checked as a reader sees it.
SETTLED = "() => ![...document.querySelectorAll('main .skeleton')].some(x => x.checkVisibility()) && document.querySelector('main').innerText.trim().length > 40"
RUN = "async () => (await axe.run(document, {resultTypes: ['violations'], runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']})).violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => v.id + ': ' + v.help + ' (' + v.nodes.length + ') ' + v.nodes[0].target.join(' ') + ' ' + (v.nodes[0].any[0]?.message || ''))"
WIDE = """() => { const room = document.documentElement.clientWidth; if (document.documentElement.scrollWidth <= room) return null;
  const e = [...document.querySelectorAll('body *')].filter(x => x.getBoundingClientRect().right > room + 1).pop(); return 'scrolls sideways: ' + (e ? e.tagName + '.' + e.className : 'unknown') }"""


def main():
    server = subprocess.Popen(['node', '--no-warnings', 'scripts/dev.mjs'], cwd=ROOT, env={**os.environ, 'PORT': PORT}, stdout=subprocess.DEVNULL)
    problems = {}
    downloads = 0
    try:
        for _ in range(90):
            if server.poll() is not None:
                sys.exit('The sample site stopped. Is port ' + PORT + ' in use?')
            try:
                urllib.request.build_opener(urllib.request.ProxyHandler({})).open(SITE + '/robots.txt', timeout=2)
                break
            except OSError:
                time.sleep(1)
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--no-proxy-server'])
            for width, height in ((360, 780), (390, 844), (1280, 900)):
                for lang in ('en', 'ta'):
                    context = browser.new_context(viewport={'width': width, 'height': height}, reduced_motion='reduce')
                    context.add_init_script("localStorage.setItem('tndw-lang','" + lang + "')")
                    page = context.new_page()
                    where = ['']
                    marked = False
                    note = lambda text: problems.setdefault(text, []).append(where[0])
                    page.on('pageerror', lambda e: note('script error: ' + str(e)[:200]))
                    page.on('console', lambda m: 'Content Security Policy' in m.text and note('blocked: ' + m.text[:200]))
                    for path in PAGES + ['marks'] + MARKED:
                        if path == 'marks':
                            add_marks(page, lang)
                            marked = True
                            continue
                        where[0] = f'{path} [{width}px, {lang}{", with labels" if marked else ""}]'
                        page.goto(SITE + path)
                        try:
                            page.wait_for_function(SETTLED, timeout=15000)
                        except Exception:
                            note('did not finish loading')
                        page.wait_for_timeout(250)
                        if marked and path == '/?view=sources':
                            if not page.locator('#sourceRegister').is_visible():
                                note('the register of sources is not shown')
                        elif marked and not page.locator('.tag.checked:visible').count():
                            note('no verification label is shown')
                        if marked and width < 500 and path == '/record/go-d2-e-101-2026':  # on a phone the heading is cut, and one tap shows all of it
                            cut = page.locator('#recordTitle').bounding_box()['height']
                            page.click('#wholeTitle')
                            if page.locator('#recordTitle').bounding_box()['height'] <= cut:
                                note('the full subject does not open')
                        shots = os.environ.get('SHOTS')
                        if shots:
                            page.screenshot(path=f'{shots}/{width}-{lang}-{"m" if marked else "p"}-{re.sub("[^a-z0-9]+", "_", path.lower())}.png', full_page=True)
                        wide = page.evaluate(WIDE)
                        if wide:
                            note(wide)
                        if width <= 420 and lang == 'ta' and path.startswith('/record/'):
                            overlap = page.evaluate("""() => [...document.querySelectorAll('.keyfacts > div')].some(row => {
                                const label = row.querySelector(':scope > dt'), value = row.querySelector(':scope > dd');
                                if (!label || !value) return false;
                                const a = label.getBoundingClientRect(), b = value.getBoundingClientRect();
                                return a.width > 0 && b.width > 0 && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
                            })""")
                            if overlap:
                                note('a Tamil fact label overlaps its value')
                        if width < 500:  # and once more as on a phone whose letters are wider
                            page.evaluate("document.body.style.letterSpacing = '.07em'")
                            wide = page.evaluate(WIDE)
                            page.evaluate("document.body.style.letterSpacing = ''")
                            if wide:
                                note('with wide letters: ' + wide)
                        page.evaluate(AXE + ';0')
                        if width < 500 and page.locator('#downloadPng').count() and page.locator('#downloadPng').is_visible():  # the picture is really made and saved, 1080 x 1350
                            try:
                                with page.expect_download(timeout=20000) as got:
                                    page.click('#downloadPng')
                                head = open(got.value.path(), 'rb').read(24)
                                if head[:8] != b'\x89PNG\r\n\x1a\n' or (int.from_bytes(head[16:20], 'big'), int.from_bytes(head[20:24], 'big')) != (1080, 1350):
                                    note('the downloaded picture is not a PNG of 1080 x 1350')
                                downloads += 1
                            except Exception as e:
                                note('Download PNG gives no picture: ' + type(e).__name__)
                        if width < 500 and path == '/' and not marked:  # the side menu: opens, holds the keyboard, closes with Escape and after a choice
                            page.click('#menu')
                            page.wait_for_timeout(300)
                            if not page.locator('#nav button[data-view=districts]').is_visible() or page.evaluate("!document.querySelector('#nav').contains(document.activeElement)"):
                                note('the menu does not open')
                            for v in page.evaluate(RUN):
                                note('with the menu open: ' + v)
                            if os.environ.get('SHOTS'):
                                page.screenshot(path=f"{os.environ['SHOTS']}/{width}-{lang}-menu.png")
                            page.keyboard.press('Escape')
                            page.wait_for_timeout(300)
                            if page.locator('#nav').is_visible() or page.evaluate("document.activeElement.id") != 'menu':
                                note('the menu does not close')
                        for v in page.evaluate(RUN):
                            note(v)
                        if path.startswith('/?view=gos') and not marked:  # the search opens with one tap, the rest of its boxes with a second
                            if page.locator('#filters').is_visible():
                                note('the search boxes are open before they are asked for')
                            page.click('#openFilters')
                            if not page.locator('#query').is_visible() or page.locator('#deptWrap').is_visible():
                                note('the search does not open with its first boxes only')
                            page.click('#more')
                            if not page.locator('#deptWrap').is_visible():
                                note('More filters does not open')
                            for v in page.evaluate(RUN) + ([page.evaluate(WIDE)] if page.evaluate(WIDE) else []):
                                note('with the search open: ' + str(v))
                            if os.environ.get('SHOTS'):
                                page.screenshot(path=f"{os.environ['SHOTS']}/{width}-{lang}-search.png")
                        if path == '/district/villupuram' and not marked:
                            page.select_option('#placeSwitch', 'Chennai')
                            if not page.url.endswith('/district/chennai'):
                                note('the district cannot be changed')
                    context.close()
            browser.close()
    finally:
        server.terminate()
        server.wait()
    if not downloads:
        problems['No record picture was downloaded, so Download PNG was not tested'] = ['the whole run']
    print(f'Pictures downloaded: {downloads}')
    if os.environ.get('GITHUB_ACTIONS'):  # shown on the pull request itself
        for text, at in problems.items():
            print('::error::' + text.replace('\n', ' ') + f' ({len(at)} time(s), first on {at[0]})')
    print('\n'.join(f'{text}\n    {len(at)} time(s), first on {at[0]}' for text, at in problems.items()) or f'Accessibility checks passed: {len(PAGES) + len(MARKED)} pages, three widths, two languages')
    sys.exit(1 if problems else 0)


main()
