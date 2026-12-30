"""Checks every page of the live site and prints only what is wrong.
It clicks each menu entry in English and Tamil, on a phone and a desktop, opens a record or two and tries the search.
It never submits the corrections form. Exit code 1 when a problem is found."""
import os, re, sys
from playwright.sync_api import sync_playwright

SITE = os.environ.get('SITE', 'https://tamil-nadu-data-watch.tndatawatch.workers.dev')
AXE = os.environ.get('AXE', '/tmp/axe/node_modules/axe-core/axe.min.js')
BAD_TEXT = re.compile(r'\bundefined\b|\bNaN\b|\[object |\bnull\b(?! and void)|Invalid Date|&amp;|&#\d+;|\uFFFD')
found = {}


def note(where, what):
    found.setdefault(what, []).append(where)


CHECKS = """() => {
  const main = document.querySelector('main') || document.body, shown = e => e.offsetParent !== null;
  const section = [...main.querySelectorAll(':scope > section')].find(s => !s.hidden) || main;
  return {
    wide: document.documentElement.scrollWidth - innerWidth,
    text: section.innerText,
    loading: [...section.querySelectorAll('.skeleton')].filter(shown).length,
    images: [...document.images].filter(i => shown(i) && i.complete && !i.naturalWidth).map(i => i.getAttribute('src')),
    empty: [...section.querySelectorAll('h2')].filter(h => shown(h) && !h.closest('summary') && h.parentElement.innerText.trim() === h.innerText.trim()
      && (!h.parentElement.nextElementSibling || !h.parentElement.nextElementSibling.innerText.trim())).map(h => h.innerText),
    links: [...section.querySelectorAll('a')].filter(a => shown(a) && (!a.getAttribute('href') || a.getAttribute('href') === '#')).length,
  };
}"""


def look(page, where, errors, axe):
    try:
        page.wait_for_load_state('networkidle', timeout=20000)
    except Exception:
        note(where, 'still loading after 20 seconds')
    page.wait_for_timeout(600)
    r = page.evaluate(CHECKS)
    if r['wide'] > 1:
        note(where, 'page scrolls sideways by %d px' % r['wide'])
    if r['loading']:
        note(where, 'a section never finished loading')
    if len(r['text'].strip()) < 40:
        note(where, 'page is almost empty')
    for m in set(BAD_TEXT.findall(r['text'])):
        at = r['text'].find(m)
        note(where, 'odd text "%s" near "%s"' % (m, r['text'][max(0, at - 40):at + 30].replace('\n', ' ')))
    for src in r['images']:
        note(where, 'broken picture ' + str(src))
    for h in r['empty']:
        note(where, 'heading with nothing under it: ' + h[:60])
    if r['links']:
        note(where, '%d links that go nowhere' % r['links'])
    if axe:
        page.add_script_tag(content=axe)
        for v in page.evaluate("axe.run(document, {resultTypes: ['violations']}).then(r => r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id + ' (' + v.nodes.length + '): ' + v.nodes[0].target.join(' ')))"):
            note(where, 'accessibility: ' + v[:110])
    for e in errors:
        note(where, e)
    errors.clear()


def visit(browser, lang, size, axe):
    name, width, height = size
    ctx = browser.new_context(viewport={'width': width, 'height': height}, is_mobile=width < 500, has_touch=width < 500, bypass_csp=True)
    ctx.add_init_script("localStorage.setItem('tndw-lang','%s')" % lang)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append('script error: ' + str(e)[:120]))
    page.on('console', lambda m: m.type == 'error' and errors.append('console error: ' + m.text[:120]))
    page.on('response', lambda r: r.status >= 400 and 'no-such-page' not in r.url and errors.append('%d from %s' % (r.status, r.url.replace(SITE, '')[:90])))
    where = lambda x: '%s %s %s' % (x, lang, name)

    def step(label, action):
        try:
            action()
            look(page, where(label), errors, axe)
        except Exception as e:
            note(where(label), 'could not be opened: ' + str(e).split('\n')[0][:120])

    def home():
        page.goto(SITE + '/', timeout=45000)

    step('home', home)
    menu = page.evaluate("() => [...document.querySelectorAll('nav button[data-view]')].map(b => [b.dataset.view, b.dataset.pick || ''])")
    if len(menu) < 10:
        note(where('menu'), 'only %d menu entries found' % len(menu))
    for view, pick in menu:
        def open_entry(view=view, pick=pick):
            home()
            page.wait_for_load_state('domcontentloaded')
            button = page.locator('nav button[data-view="%s"]%s' % (view, '[data-pick="%s"]' % pick if pick else ':not([data-pick])')).first
            if not button.is_visible():
                page.locator('[aria-controls]').filter(has_text=re.compile('Menu|பட்டி|மெனு')).first.click(timeout=4000)
            button.click(timeout=6000)
        step('menu:' + (pick or view), open_entry)

    # One record of each kind, one district, one policy year.
    for label, start, selector in [('record:order', '/?view=gos', '#records .view'), ('record:tender', '/?view=deadlines', '#records .view'),
                                   ('record:gazette', '/?view=gazette', '#records .view')]:
        def open_record(start=start, selector=selector):
            page.goto(SITE + start, timeout=45000)
            page.locator(selector).first.click(timeout=20000)
        step(label, open_record)
    step('district', lambda: page.goto(SITE + '/district/salem', timeout=45000))
    step('policy year', lambda: page.goto(SITE + '/?view=policies&year=2025', timeout=45000))

    def search():
        page.goto(SITE + '/?view=gos&q=school', timeout=45000)
        page.locator('#records .recordrow').first.wait_for(timeout=20000)
    step('search', search)

    def next_page():
        page.locator('[data-page="1"]').click(timeout=8000)
        page.wait_for_timeout(300)
        page.wait_for_function("!document.querySelector('#records .skeleton')", timeout=30000)
    step('search: next page', next_page)

    def deep():
        page.goto(SITE + '/?view=gos&q=drinking+watr+salem', timeout=45000)
        page.locator('[data-deep]').first.click(timeout=20000)
        page.wait_for_function("!document.querySelector('#records .skeleton')", timeout=45000)
    step('deep search', deep)

    r = page.goto(SITE + '/no-such-page', timeout=45000)
    if r.status != 404:
        note(where('wrong address'), 'answers %d, not 404' % r.status)
    ctx.close()


with sync_playwright() as p:
    browser = p.chromium.launch()
    script = open(AXE).read() if os.path.exists(AXE) else ''
    for language in ['en', 'ta']:
        for size in [('phone', 360, 780), ('desktop', 1280, 800)]:
            visit(browser, language, size, script if size[0] == 'phone' else '')
    browser.close()

print('RESULT| %d different problems' % len(found))
for what, places in sorted(found.items(), key=lambda x: -len(x[1]))[:60]:
    print('RESULT| %s  [%d: %s]' % (what, len(places), ', '.join(places[:3])))
sys.exit(1 if found else 0)
