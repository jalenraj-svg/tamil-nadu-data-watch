"""Local interaction regressions. Run after npm run assemble with Playwright and CHROME set."""
import asyncio
import os
from pathlib import Path
import subprocess
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[2]
SITE = 'http://127.0.0.1:8896/'


async def check(browser):
    p = await browser.new_page(viewport={'width': 390, 'height': 844}, reduced_motion='reduce')
    p.set_default_timeout(7000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    await p.route('**/*', lambda r: r.continue_() if r.request.url.startswith(SITE) else r.abort())
    await p.add_init_script("""Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked','SecurityError')}})""")
    articles = p.locator('#records article h3 a')
    await p.goto(SITE + '?view=gos')
    await articles.first.click()
    await p.wait_for_selector('#recordTitle')
    await p.go_back()
    await p.route('**/api/record/**', lambda r: r.fulfill(status=503, json={'error': 'offline'}))
    await articles.nth(1).click()
    await p.wait_for_selector('#detail .empty')
    for language in ['ta', 'en']:
        await p.click('#language')
        assert await p.get_attribute('html', 'lang') == language
        assert await p.locator('#detail h1').count() == 0
        assert not await p.evaluate('currentRecord')
    await p.goto(SITE + '?view=worldbank')
    await p.fill('#worldbankQuery', 'road')
    label = p.locator('label[for=worldbankQuery]')
    original, title = await label.inner_text(), await p.title()
    await p.click('#language')
    assert await label.inner_text() != original and await p.title() != title
    assert await p.input_value('#worldbankQuery') == 'road'
    await p.click('#language')
    assert await label.inner_text() == original and await p.title() == title

    async def archive(route):
        q = parse_qs(urlparse(route.request.url).query)
        if q.get('status') != ['awarded']:
            return await route.continue_()
        assert q['published_from'] == ['2021-01-01'] and q['published_to'] == ['2021-12-31']
        assert q['limit'] == ['10']
        rows = [dict(tender_id=f'2021_HW_{i}_1', title=f'Work {i}', status='awarded',
                     published_at='2021-02-01', closing_at='2021-03-01') for i in range(40)]
        start = int(q['offset'][0])
        await route.fulfill(json={'count': len(rows), 'results': rows[start:start+10]})

    await p.route('**/api/tenders?*', archive)
    await p.goto(SITE + '?view=tenders&status=awarded&year=2021')
    ids = []
    for i in range(4):
        if i:
            await p.click('[data-page="1"]')
        await articles.first.wait_for()
        ids.extend(await articles.evaluate_all('a=>a.map(x=>x.pathname)'))
    assert len(ids) == len(set(ids)) == 40
    await p.goto(SITE + '?view=awards&year=2021')
    await articles.first.wait_for()
    assert await p.input_value('#year') == '2021'
    await p.click('[data-page="1"]')
    await articles.first.wait_for()
    assert 'year=2021' in p.url
    await p.unroute('**/api/tenders?*', archive)

    async def deep_link(route):
        q = parse_qs(urlparse(route.request.url).query)
        if q.get('status') == ['live']:
            return await route.continue_()
        assert q['offset'] == ['1000']
        if 'cursor' not in q:
            return await route.fulfill(json={'count': 200, 'results': [], 'more': True, 'partial': True,
                                             'seeking': True, 'cursor': '200.200.800'})
        assert q['cursor'] == ['200.200.800']
        await route.fulfill(json={'count': 1001, 'results': [
            dict(tender_id='2021_HW_1000_1', title='Work 1000', status='closed', published_at='2021-02-01')]})

    await p.route('**/api/tenders?*', deep_link)
    await p.goto(SITE + '?view=tenders&page=51')
    await p.click('[data-page="0"]')
    await articles.first.wait_for()
    assert 'page=51' in p.url and '1000' in await articles.first.get_attribute('href')
    await p.unroute('**/api/tenders?*', deep_link)
    await p.goto(SITE + '?view=all&year=1995&q=water')
    async with p.expect_request('**/api/deep?*') as response:
        await p.locator('[data-deep]').first.click()
    q = parse_qs(urlparse((await response.value).url).query)
    assert q['from'] == ['1995-01-01'] and q['to'] == ['1995-12-31']
    assert not errors, errors
    await p.close()

    p = await browser.new_page(viewport={'width': 1280, 'height': 900}, reduced_motion='reduce')
    p.set_default_timeout(7000)
    await p.route('**/*', lambda r: r.continue_() if r.request.url.startswith(SITE) else r.abort())
    await p.add_init_script("""Storage.prototype.setItem=()=>{throw new DOMException('Quota')};
        Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.copied=t}}})""")
    await p.goto(SITE + '?view=all')
    await p.wait_for_selector('#records article')
    await p.click('#digest')
    assert '/record/' in await p.evaluate('window.copied')
    await p.click('#language')
    assert await p.get_attribute('html', 'lang') == 'ta'
    async def go(view):
        await p.locator('#nav button[data-view=' + view + ']').first.click()

    # On a cold link, loading the department list must not supersede later navigation.
    home_held, home_release = asyncio.Event(), asyncio.Event()
    async def delay_home(route):
        response = await route.fetch()
        home_held.set()
        await home_release.wait()
        await route.fulfill(response=response)

    await p.route('**/api/home', delay_home)
    await p.goto(SITE + '?view=gos')
    await asyncio.wait_for(home_held.wait(), 7)
    await go('worldbank')
    await p.wait_for_selector('#worldbankQuery')
    home_release.set()
    await p.wait_for_function('homeLoaded')
    await p.unroute('**/api/home', delay_home)
    assert 'view=worldbank' in p.url
    assert await p.evaluate('currentPage') == 'worldbank'
    assert await p.is_visible('#worldbankQuery')

    async def fail(route):
        await route.fulfill(status=503, json={'error': 'offline'})
    await p.route('**/api/records?*', fail)
    await go('gazette')
    await p.wait_for_selector('#records .empty')
    assert await p.is_disabled('#digest')
    await p.unroute('**/api/records?*', fail)

    held, release, done = asyncio.Event(), asyncio.Event(), asyncio.Event()
    async def delay(route):
        if 'group=gazette' not in route.request.url:
            return await route.continue_()
        data = await route.fetch()
        held.set()
        await release.wait()
        await route.fulfill(response=data)
        done.set()

    await p.route('**/api/records?*', delay)
    await go('gazette')
    await asyncio.wait_for(held.wait(), 7)
    await go('gos')
    await p.wait_for_selector('#records article')
    release.set()
    await asyncio.wait_for(done.wait(), 7)
    await p.wait_for_timeout(200)
    await p.click('[data-page="1"]')
    async def links():
        await p.wait_for_selector('#records article')
        return await p.locator('#records article h3 a').evaluate_all('a=>a.map(x=>x.pathname)')
    second = await links()
    await p.reload()
    assert len(second) == 20 and await links() == second


async def main():
    server = subprocess.Popen(['node', '--no-warnings', 'scripts/dev.mjs'], cwd=ROOT,
                              env={**os.environ, 'PORT': '8896'})
    try:
        for _ in range(120):
            if server.poll() is not None:
                raise RuntimeError('Sample site stopped')
            try:
                _, writer = await asyncio.open_connection('127.0.0.1', 8896)
                writer.close()
                break
            except OSError:
                await asyncio.sleep(.25)
        async with async_playwright() as p:
            browser = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'),
                                              args=['--no-sandbox', '--no-proxy-server'])
            await check(browser)
            await browser.close()
    finally:
        server.terminate()
        server.wait()
    print('Mobile, language, search, navigation and digest checks passed')


if __name__ == '__main__':
    asyncio.run(main())
