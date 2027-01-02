"""Back, Forward and refresh return to the same place. Run after npm run assemble with Playwright installed (CHROME optional)."""
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
SITE = 'http://127.0.0.1:8897'
LINK = 'article h3 a[data-record], .recordlist a[data-record], li a[data-record], a[data-record]'
# Every kind of page that leads to a record.
STARTS = ['/?view=gos', '/?view=gos&page=3', '/?view=gos&q=school&sector=education', '/?view=gazette&page=2', '/?view=tenders', '/?view=awards', '/?view=documents', '/?view=all&q=road', '/district/salem', '/', '/?view=policies&year=2026']
SETTLED = "() => !restoring && ![...document.querySelectorAll('#main .skeleton')].some(x => x.offsetParent)"
problems = []


def say(where, text):
    problems.append(where + ': ' + text)


def quiet(page):
    page.wait_for_function(SETTLED, timeout=15000)
    page.wait_for_timeout(250)


def top_of(page, key):
    return page.evaluate("([id, n]) => { const a = [...document.querySelectorAll('#main [data-record]')].filter(x => x.dataset.record === id && x.offsetParent)[n]; return a ? Math.round(a.getBoundingClientRect().top) : null }", key)


def far_link(page):
    """Goes well down the page and picks a record link that is in view there."""
    for share in (.7, .5, .35):
        page.evaluate("s => window.scrollTo({top: (document.documentElement.scrollHeight - innerHeight) * s, behavior: 'instant'})", share)
        page.wait_for_timeout(350)
        got = page.evaluate("""() => { const all = [...document.querySelectorAll('#main a[data-record]')].filter(x => x.offsetParent), a = all.find(x => { const b = x.getBoundingClientRect(); return b.top > 120 && b.bottom < innerHeight - 40 });
            if (!a) return null; return [a.dataset.record, all.filter(x => x.dataset.record === a.dataset.record).indexOf(a)] }""")
        if got:
            return got
    return None


def open_record(page, key):
    page.evaluate("([id, n]) => [...document.querySelectorAll('#main a[data-record]')].filter(x => x.dataset.record === id && x.offsetParent)[n].click()", key)
    page.wait_for_selector('#recordTitle', timeout=15000)
    quiet(page)


def same(page, where, url, y, key, top, text):
    quiet(page)
    if page.url != url:
        say(where, 'the address changed: ' + page.url)
    now, at = page.evaluate('Math.round(scrollY)'), top_of(page, key)
    if at is None or abs(at - top) > 3:
        say(where, f'the record was at {top}px and is now at {at}px (page {y} -> {now})')
    if page.evaluate("document.querySelector('#records').innerText") != text and page.evaluate("!document.querySelector('#browse').hidden"):
        say(where, 'the list is not the same')


def main():
    server = subprocess.Popen(['node', '--no-warnings', 'scripts/dev.mjs'], cwd=ROOT, env={**os.environ, 'PORT': '8897'}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    done = 0
    try:
        for _ in range(90):
            try:
                urllib.request.urlopen(SITE + '/', timeout=2).read()
                break
            except OSError:
                time.sleep(1)
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
            for name, size, touch in (('phone', (390, 844), True), ('desktop', (1280, 900), False)):
                context = browser.new_context(viewport={'width': size[0], 'height': size[1]}, has_touch=touch, is_mobile=touch)
                page = context.new_page()
                page.on('pageerror', lambda e: say(name, 'script error: ' + str(e)))
                page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(SITE) else r.abort())
                for start in STARTS:
                    where = name + ' ' + start
                    page.goto(SITE + start)
                    quiet(page)
                    key = far_link(page)
                    if not key:
                        print('no record link far down on', where)
                        continue
                    done += 1
                    url, y, top, text = page.url, page.evaluate('Math.round(scrollY)'), top_of(page, key), page.evaluate("document.querySelector('#records').innerText")
                    open_record(page, key)
                    record = page.url
                    if page.evaluate('scrollY') > 2:
                        say(where, 'a record does not open at its top')
                    page.go_back()
                    same(page, where + ' (browser Back)', url, y, key, top, text)
                    page.go_forward()
                    page.wait_for_selector('#recordTitle', timeout=15000)
                    quiet(page)
                    if page.url != record:
                        say(where, 'Forward does not open the record again')
                    page.click('#detail .back')
                    page.wait_for_function("() => document.querySelector('#detail').hidden")
                    same(page, where + ' (own Back)', url, y, key, top, text)
                    page.reload()
                    same(page, where + ' (refresh)', url, y, key, top, text)
                # From one record to another, then the page's own Back: the list, not the first record.
                page.goto(SITE + '/?view=gos&page=2')
                quiet(page)
                key = far_link(page)
                y, top, text, url = page.evaluate('Math.round(scrollY)'), top_of(page, key), page.evaluate("document.querySelector('#records').innerText"), page.url
                open_record(page, key)
                page.evaluate("detail(shown[0].id, 'go')")
                page.wait_for_timeout(300)
                quiet(page)
                page.click('#detail .back')
                page.wait_for_function("() => document.querySelector('#detail').hidden")
                same(page, name + ' two records deep', url, y, key, top, text)
                # Language chosen on the record stays; the list returns in that language with its filters and page.
                open_record(page, key)
                page.click('#language')
                quiet(page)
                page.go_back()
                quiet(page)
                if page.evaluate('lang') != 'ta' or page.evaluate('page') != 1 or page.evaluate("!/[\\u0b80-\\u0bff]/.test(document.querySelector('#records').innerText)"):
                    say(name, 'the language or the page number is lost')
                page.click('#language')
                # A filter and a next page are steps of their own.
                page.goto(SITE + '/?view=gos&q=school')
                quiet(page)
                more = page.locator('#pagination [data-page="1"]:not([disabled])')
                if more.count():
                    more.click()
                    quiet(page)
                    page.go_back()
                    quiet(page)
                    if page.evaluate('page') != 0 or page.input_value('#query') != 'school':
                        say(name, 'Back from the next page loses the search')
                # The reader's own movement wins over the return to the old place.
                page.goto(SITE + '/?view=gos')
                quiet(page)
                open_record(page, far_link(page))
                page.evaluate("history.back(); addEventListener('popstate', () => setTimeout(() => dispatchEvent(new Event('wheel')), 0), {once: true})")
                page.wait_for_function("() => !restoring && currentPage === 'gos'")
                # A shared link to a record has no list behind it: its Back button opens one.
                page.goto(SITE + '/?view=gos')
                quiet(page)
                link = page.evaluate("shown[0].id")
                fresh = context.new_page()
                fresh.goto(SITE + '/record/' + link)
                fresh.wait_for_selector('#recordTitle')
                fresh.click('#detail .back')
                fresh.wait_for_selector('#records article')
                if 'view=' not in fresh.url:
                    say(name, 'Back on a shared link opens no list')
                fresh.close()
                context.close()
            # Without storage the pages still work.
            page = browser.new_page()
            page.on('pageerror', lambda e: say('no storage', str(e)))
            page.add_init_script("for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, {get() { throw new DOMException('Blocked', 'SecurityError') }})")
            page.goto(SITE + '/?view=gos')
            quiet(page)
            key = far_link(page)
            y, top, text, url = page.evaluate('Math.round(scrollY)'), top_of(page, key), page.evaluate("document.querySelector('#records').innerText"), page.url
            open_record(page, key)
            page.go_back()
            same(page, 'no storage', url, y, key, top, text)
            browser.close()
    finally:
        server.terminate()
        server.wait()
    if done < 14:
        problems.append(f'only {done} pages could be tested')
    for x in problems:
        print(('::error::' if os.environ.get('GITHUB_ACTIONS') else '') + x)
    print('Back, Forward and refresh checks ' + ('failed' if problems else f'passed: {done} pages'))
    sys.exit(1 if problems else 0)


main()
