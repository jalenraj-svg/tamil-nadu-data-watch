"""Opens the sample site in Chrome at phone and desktop width, in both languages, and fails on serious accessibility
problems, sideways scrolling, script errors or anything the content security policy blocks.
Not part of npm test, because it needs Chrome, Playwright and axe-core:
  pip install playwright && npm install --prefix /tmp/axe axe-core
  AXE=/tmp/axe/node_modules/axe-core/axe.min.js python3 tests/browser/accessibility.py"""
import os, pathlib, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
PORT = os.environ.get('PORT', '8898')
SITE = 'http://localhost:' + PORT
AXE = pathlib.Path(os.environ.get('AXE', '/tmp/axe/node_modules/axe-core/axe.min.js')).read_text()
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
PAGES = ['/', '/?view=all&q=water', '/?view=gos', '/?view=tenders', '/?view=awards', '/?view=gazette', '/?view=documents', '/?view=deadlines',
         '/?view=priority', '/?view=coverage', '/?view=sources', '/?view=corrections', '/record/go-d2-e-101-2026', '/record/tender/2026_AW_1_1']
# Loading ends when no placeholder is left; then the page is checked as a reader sees it.
SETTLED = "() => ![...document.querySelectorAll('main .skeleton')].some(x => x.checkVisibility()) && document.querySelector('main').innerText.trim().length > 40"
RUN = "async () => (await axe.run(document, {resultTypes: ['violations'], runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']})).violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => v.id + ': ' + v.help + ' (' + v.nodes.length + ') ' + v.nodes[0].target.join(' ') + ' ' + (v.nodes[0].any[0]?.message || ''))"
WIDE = """() => { const room = document.documentElement.clientWidth; if (document.documentElement.scrollWidth <= room) return null;
  const e = [...document.querySelectorAll('body *')].filter(x => x.getBoundingClientRect().right > room + 1).pop(); return 'scrolls sideways: ' + (e ? e.tagName + '.' + e.className : 'unknown') }"""


def main():
    server = subprocess.Popen(['node', '--no-warnings', 'scripts/dev.mjs'], cwd=ROOT, env={**os.environ, 'PORT': PORT}, stdout=subprocess.DEVNULL)
    problems = {}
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
            for width, height in ((360, 780), (1280, 900)):
                for lang in ('en', 'ta'):
                    context = browser.new_context(viewport={'width': width, 'height': height}, reduced_motion='reduce')
                    context.add_init_script("localStorage.setItem('tndw-lang','" + lang + "')")
                    page = context.new_page()
                    where = ['']
                    note = lambda text: problems.setdefault(text, []).append(where[0])
                    page.on('pageerror', lambda e: note('script error: ' + str(e)[:200]))
                    page.on('console', lambda m: 'Content Security Policy' in m.text and note('blocked: ' + m.text[:200]))
                    for path in PAGES:
                        where[0] = f'{path} [{width}px, {lang}]'
                        page.goto(SITE + path)
                        try:
                            page.wait_for_function(SETTLED, timeout=15000)
                        except Exception:
                            note('did not finish loading')
                        page.wait_for_timeout(250)
                        wide = page.evaluate(WIDE)
                        if wide:
                            note(wide)
                        if width < 500:  # and once more as on a phone whose letters are wider
                            page.evaluate("document.body.style.letterSpacing = '.07em'")
                            wide = page.evaluate(WIDE)
                            page.evaluate("document.body.style.letterSpacing = ''")
                            if wide:
                                note('with wide letters: ' + wide)
                        page.evaluate(AXE + ';0')
                        for v in page.evaluate(RUN):
                            note(v)
                    context.close()
            browser.close()
    finally:
        server.terminate()
        server.wait()
    if os.environ.get('GITHUB_ACTIONS'):  # shown on the pull request itself
        for text, at in problems.items():
            print('::error::' + text.replace('\n', ' ') + f' ({len(at)} time(s), first on {at[0]})')
    print('\n'.join(f'{text}\n    {len(at)} time(s), first on {at[0]}' for text, at in problems.items()) or f'Accessibility checks passed: {len(PAGES)} pages, two widths, two languages')
    sys.exit(1 if problems else 0)


main()
