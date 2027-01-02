"""Saved records, searches, watched tenders, previews and reading choices: kept in the browser only. Run after npm run assemble."""
import json
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
SITE = 'http://127.0.0.1:8898'
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
AXE = Path(os.environ['AXE']).read_text() if os.environ.get('AXE') else ''
problems = []


def check(ok, text):
    if not ok:
        problems.append(text)


def quiet(page):
    page.wait_for_function("() => !restoring && ![...document.querySelectorAll('#main .skeleton')].some(x => x.offsetParent)", timeout=20000)


def main():
    server = subprocess.Popen(['node', '--no-warnings', 'scripts/dev.mjs'], cwd=ROOT, env={**os.environ, 'PORT': '8898'}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(90):
            try:
                urllib.request.urlopen(SITE + '/', timeout=2).read()
                break
            except OSError:
                time.sleep(1)
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--no-proxy-server'])
            for name, size in (('phone', (390, 844)), ('desktop', (1280, 900))):
                context = browser.new_context(viewport={'width': size[0], 'height': size[1]}, accept_downloads=True, reduced_motion='reduce')
                page = context.new_page()
                sent = []
                page.on('pageerror', lambda e: problems.append(name + ': script error: ' + str(e)))
                page.on('request', lambda r: sent.append(r.url + ' ' + (r.post_data or '')))
                answer = {'yes': True}
                page.on('dialog', lambda d: d.accept() if answer['yes'] else d.dismiss())
                page.goto(SITE + '/?view=gos&q=water')
                quiet(page)
                check(page.locator('#records mark').count() > 0, name + ': the searched word is not marked')
                check(page.locator('.near .chip').count() >= 3, name + ': no related searches')
                page.click('#saveSearch')
                # Nothing of the page lies over the header or the open menu, also after scrolling.
                page.evaluate("window.scrollTo({top: 700, behavior: 'instant'})")
                page.wait_for_timeout(200)
                over = "sel => { const t = document.querySelector(sel).getBoundingClientRect(), out = []; for (let y = t.top + 4; y < Math.min(t.bottom, innerHeight) - 4; y += 12) for (const x of [t.left + 12, (t.left + t.right) / 2, t.right - 12]) { const e = document.elementFromPoint(x, y); if (e && !e.closest('.top,#toast')) out.push(e.id || e.className || e.tagName) } return [...new Set(out)].join(', ') }"
                check(page.evaluate(over, '.top') == '', name + ': something lies over the header: ' + page.evaluate(over, '.top'))
                if page.locator('#menu').is_visible():
                    page.click('#menu')
                    page.wait_for_timeout(350)
                    check(page.evaluate(over, '#nav') == '', name + ': something lies over the menu: ' + page.evaluate(over, '#nav'))
                    page.keyboard.press('Escape')
                page.evaluate("window.scrollTo({top: 0, behavior: 'instant'})")
                # A preview without leaving the list, then saving from it.
                before = len(sent)
                page.locator('#records [data-preview]').first.click()
                check(page.locator('#preview[open] dl').count() == 1, name + ': the preview does not open')
                check(not [u for u in sent[before:] if '/api/' in u], name + ': a preview asks the site')
                page.locator('#preview [data-keep=saved]').click()
                check(page.locator('#preview [data-keep=saved]').get_attribute('aria-pressed') == 'true', name + ': saving does not show')
                page.keyboard.press('Escape')
                check(page.evaluate("document.activeElement.dataset.preview !== undefined"), name + ': focus does not return from the preview')
                page.click('#compactList')
                check(page.evaluate("document.body.classList.contains('compact')"), name + ': no compact list')
                wide = page.evaluate('document.documentElement.scrollWidth - innerWidth')
                check(wide <= 0, f'{name}: the compact list is {wide}px too wide')
                page.click('#compactList')
                page.locator('#records h3 a').nth(2).click()
                page.wait_for_selector('#recordTitle')
                quiet(page)
                saved_title = page.inner_text('#recordTitle')
                page.locator('.recordtools [data-keep=saved]').click()
                check(page.locator('.crumbs [aria-current]').count() == 1, name + ': no breadcrumb')
                # A tender: watched, and its deadline for the calendar.
                page.goto(SITE + '/?view=tenders')
                quiet(page)
                if page.locator('#records h3 a').count():
                    page.locator('#records h3 a').first.click()
                    page.wait_for_selector('#recordTitle')
                    quiet(page)
                    page.locator('.recordtools [data-keep=watch]').click()
                    if page.locator('#toCalendar').count():
                        with page.expect_download() as got:
                            page.click('#toCalendar')
                        text = Path(got.value.path()).read_text()
                        check('BEGIN:VEVENT' in text and 'DTEND:' in text and max(len(x.encode()) for x in text.split('\r\n')) <= 75, name + ': the calendar file is not right')
                # The page that gathers it all.
                page.evaluate("() => { const x = JSON.parse(localStorage.getItem('tndw-mine')); x.visit = '2026-12-01T00:00:00.000Z'; localStorage.setItem('tndw-mine', JSON.stringify(x)) }")
                page.goto(SITE + '/?view=mine')
                quiet(page)
                check(page.locator('#mineSaved .minelist h3, #mineSaved h3').count() == 2, name + ': the two saved records are not listed')
                page.fill('#mineFind', saved_title.split()[0])
                check(page.locator('#mineSaved h3').count() >= 1, name + ': the search in saved records finds nothing')
                page.fill('#mineFind', 'zzzz')
                check(page.locator('#mineSaved h3').count() == 0, name + ': the search in saved records does not narrow')
                page.fill('#mineFind', '')
                page.select_option('#addDistrict', 'Salem')
                quiet(page)
                check(page.locator('#mineFollow .follow').count() == 1, name + ': a district cannot be followed')
                check(page.locator('#mineNews details, #mineNews > p').count() >= 4, name + ': nothing is said about the time since the last visit')
                for lang in ('ta', 'en'):
                    page.click('#language')
                    quiet(page)
                    wide = page.evaluate('document.documentElement.scrollWidth - innerWidth')
                    check(wide <= 0, f'{name} {lang}: My Data Watch is {wide}px too wide')
                    if lang == 'ta':
                        check(page.evaluate("[...document.querySelectorAll('#mineBody h2, #mineBody button, #mineBody option, #mineBody label')].filter(x => x.textContent.trim() && !/[\\u0b80-\\u0bff]/.test(x.textContent)).map(x => x.textContent).join('|')") == '', name + ': English words on the Tamil page: ' + page.evaluate("[...document.querySelectorAll('#mineBody h2, #mineBody button, #mineBody option, #mineBody label')].filter(x => x.textContent.trim() && !/[\\u0b80-\\u0bff]/.test(x.textContent)).map(x => x.textContent).join('|')")[:300])
                    if AXE:
                        page.evaluate("() => { for (const d of document.querySelectorAll('#mineBody details')) d.open = true }")
                        page.wait_for_timeout(300)
                        page.evaluate(AXE + ';0')
                        for v in page.evaluate("async () => (await axe.run(document, {runOnly: ['wcag2a', 'wcag2aa']})).violations.map(v => v.id + ': ' + v.nodes[0].html.slice(0, 160))"):
                            problems.append(f'{name} {lang}: {v}')
                    if os.environ.get('SHOTS'):
                        page.screenshot(path=f"{os.environ['SHOTS']}/{name}-{lang}-mine.png", full_page=True)
                # Larger letters fit too.
                page.select_option('#textSize', '1.5')
                for path in ('/?view=mine', '/?view=gos', '/?view=insights', '/'):
                    page.goto(SITE + path)
                    quiet(page)
                    wide = page.evaluate('document.documentElement.scrollWidth - innerWidth')
                    check(wide <= 1, f'{name}: {path} with the largest letters is {wide}px too wide')
                page.goto(SITE + '/?view=mine')
                quiet(page)
                file = page.evaluate("JSON.parse(localStorage.getItem('tndw-mine'))")
                check(len(file['saved']) == 2 and len(file['searches']) == 1 and file['districts'] == ['Salem'] and file['prefs']['size'] == 1.5, name + ': something kept is lost')
                check(page.locator('#mineExport, #mineImport, #mineFile, [data-wipe=prefs]').count() == 0, name + ': a removed option is still there')
                check(page.evaluate("[...document.querySelectorAll('#nav button[data-view]')].at(-1).dataset.view") == 'mine', name + ': My Data Watch is not the last entry of the menu')
                page.locator('[data-search]').first.click()
                quiet(page)
                check('q=water' in page.url and page.input_value('#query') == 'water', name + ': a saved search does not open')
                page.goto(SITE + '/?view=mine')
                quiet(page)
                answer['yes'] = False
                page.locator('[data-wipe=all]').click()
                check(page.locator('#mineSaved h3').count() == 2, name + ': cleared without a yes')
                answer['yes'] = True
                page.locator('[data-wipe=all]').click()
                page.wait_for_timeout(200)
                check(page.locator('#mineSaved h3').count() == 0 and page.evaluate("localStorage.getItem('tndw-mine')") is None, name + ': not everything is removed')
                # Code and wrong addresses in the browser's own store: only clean entries are read.
                bad = {'saved': [*file['saved'], {'id': 'x', 'kind': 'go', 't': '<img src=x onerror=window.hit=1>'}, {'id': '"><script>', 't': 'bad'}, 5], 'searches': [{'n': 'evil', 'u': 'javascript:alert(1)'}, {'n': '<b>b</b>', 'u': '/?view=gos&q=a'}, {'n': 'out', 'u': '//evil.example/?view=gos'}], 'prefs': {'size': 99}}
                page.evaluate("x => localStorage.setItem('tndw-mine', x)", json.dumps(bad))
                page.goto(SITE + '/?view=mine')
                quiet(page)
                check(page.locator('#mineSaved h3').count() == 3 and page.locator('[data-search]').count() == 1 and not page.evaluate('window.hit'), name + ': a spoiled store is not cleaned')
                check(not [x for x in sent if x.startswith(SITE) and ('onerror' in x or 'tndw-mine' in x)], name + ': something kept was sent')
                context.close()
            # Without a connection: pages opened before, and a word on how old they are.
            context = browser.new_context(viewport={'width': 390, 'height': 844})
            page = context.new_page()
            page.goto(SITE + '/?sw=1')
            page.evaluate('() => navigator.serviceWorker.ready.then(() => 1)')
            page.wait_for_timeout(500)
            page.goto(SITE + '/?view=gos')
            quiet(page)
            page.wait_for_timeout(500)
            context.set_offline(True)
            page.goto(SITE + '/?view=gos')
            quiet(page)
            check(page.locator('#records article').count() > 0, 'offline: a list seen before does not open')
            check(page.locator('#offline').is_visible() and '202' in page.inner_text('#offline'), 'offline: the age of the copy is not said: ' + page.inner_text('#offline'))
            context.set_offline(False)
            context.close()
            # Without storage: still usable, and it says so.
            page = browser.new_page()
            page.on('pageerror', lambda e: problems.append('no storage: ' + str(e)))
            page.add_init_script("for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, {get() { throw new DOMException('Blocked', 'SecurityError') }})")
            page.goto(SITE + '/?view=mine')
            quiet(page)
            check('does not allow storage' in page.inner_text('#mineBody'), 'no storage: the page does not say so')
            browser.close()
    finally:
        server.terminate()
        server.wait()
    for x in dict.fromkeys(problems):
        print(('::error::' if os.environ.get('GITHUB_ACTIONS') else '') + x)
    print('My Data Watch checks ' + ('failed' if problems else 'passed'))
    sys.exit(1 if problems else 0)


main()
