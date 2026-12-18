"""Exercise file://, Pages, explicit opt-in caching and the research tools."""
import base64
import json
import os
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import re
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def calibration(browser, url):
    p = browser.new_page(viewport={'width': 390, 'height': 850}, is_mobile=True, has_touch=True)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.set_default_timeout(6000)
    p.goto(url+'?lang=en#pigment')
    p.wait_for_selector('#picOrig')
    fixture = p.evaluate("""()=>{
        const c=document.createElement('canvas')
        c.width=c.height=300
        const g=c.getContext('2d')
        g.fillStyle='rgb(192,140,115)'
        g.fillRect(0,0,300,300)
        g.fillStyle='rgb(40,40,40)'
        g.fillRect(0,0,90,70)
        g.fillStyle='rgb(228,228,228)'
        g.fillRect(210,0,90,70)
        return c.toDataURL().split(',')[1]
    }""")
    p.set_input_files('#photoInput', {'name': 'card.png', 'mimeType': 'image/png',
                                      'buffer': base64.b64decode(fixture)})
    p.wait_for_selector('#photoReset')
    p.click('#wsCard summary')
    def place(point, x, y):
        p.click('#pick'+point)
        d = p.locator('#picOrig')
        box = d.bounding_box()
        size = min(box['width'], box['height'])
        d.click(position={'x': box['width']/2 + size*(x-.5), 'y': box['height']/2 + size*(y-.5)})
    place('A', .15, .12)
    p.click('#cardDark')
    place('A', .85, .12)
    p.click('#cardWhite')
    assert 'Two-point' in p.inner_text('#cardInfo'), p.inner_text('#cardInfo')
    place('B', .3, .8)
    place('A', .7, .8)
    with p.expect_download() as csv:
        p.click('#photoCSV')
    assert 'dark_linear_r' in csv.value.path().read_text()
    p.click('#photoReset')
    assert 'No correction' in p.inner_text('#cardInfo')
    assert not errors, errors
    p.close()
    print('Neutral card, calibrated CSV and source reset passed', flush=True)


def exercise(browser, url, lang, width):
    offline = url.startswith('file:')
    p = browser.new_page(viewport={'width': width, 'height': 930},
                         is_mobile=width < 600, has_touch=width < 600,
                         accept_downloads=True)
    errors, calls = [], []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('request', lambda req: calls.append(req.url) if req.url.startswith('http') else None)
    p.set_default_timeout(6000)
    p.goto(url+'?lang='+lang+'&view=quality&sample=double#methods')
    p.wait_for_selector('[data-ws="bench"]')
    assert p.input_value('#mxInput') == 'double'
    if offline:
        assert not calls
        p.context.set_offline(True)
    calls.clear()

    def action(k):
        return '[data-ws="'+k+'"]'

    def tab(k):
        p.click('#mxTabs [data-view="'+k+'"]')
        check(k)

    def check(k):
        p.wait_for_timeout(100)
        assert not errors, errors
        overflow = p.evaluate('document.documentElement.scrollWidth - innerWidth')
        assert overflow <= 1, (k, width, overflow)
        if lang == 'en':
            raw = p.inner_text('#methodsPage')
            missing = [v[:110] for v in raw.splitlines() if re.search('[一-鿿]', v)]
            assert not missing, (k, missing[:10])

    def upload(k, txt):
        with p.expect_file_chooser() as chosen:
            p.click(action(k))
        chosen.value.set_files({'name': 'example.csv', 'mimeType': 'text/csv', 'buffer': txt.encode()})
        p.wait_for_timeout(150)
        assert not errors, errors

    def download(k):
        with p.expect_download() as down:
            p.click(action(k))
        return json.loads(down.value.path().read_text('utf-8-sig'))

    def screenshot(k):
        out = os.getenv('PP_SHOTS')
        if out:
            p.eval_on_selector('#mxContent', '(x)=>scrollTo({top:x.getBoundingClientRect().top+scrollY-12,behavior:"instant"})')
            p.wait_for_timeout(400)
            p.screenshot(path=str(Path(out) / (k+'-'+lang+'-'+str(width)+'.png')))

    check('quality')
    screenshot('quality')
    tab('dynamics')
    p.click(action('long'))
    check('long')
    assert download('exportDynamics')['n'] == 512
    assert all(box.bounding_box()['height'] > 210 for box in p.locator('.ws-square').all())
    screenshot('dynamics')
    upload('intervals', 'ibi_ms\n'+'\n'.join(str(840+i%18) for i in range(135)))
    assert download('exportDynamics')['n'] == 135
    tab('modulation')
    p.click(action('mod1'))
    check('reconstruction')
    screenshot('modulation')
    tab('reference')
    upload('referenceFile', 'time_s,bpm\n'+'\n'.join(f'{i},75' for i in range(60)))
    assert download('refJSON')['n'] > 0
    for rater in ['R1', 'R2', 'R1']:
        p.fill('#wrrecord', 'A')
        p.fill('#wrrater', rater)
        p.click(action('labelAdd'))
    assert p.locator('.ws-alert').count() == 1
    assert download('labelSave')['summary']['ratings'] == 2
    check('ratings')
    p.click('#mxReport')
    check('report')
    data = download('exportReport')
    assert data['version'] == 2 and data['advanced'] and data['referenceCheck']['n'] > 0
    if width >= 1000:
        p.emulate_media(media='print')
        assert len(p.pdf(format='A4')) > 20000
        p.emulate_media(media='screen')
    tab('history')
    assert p.is_disabled('#mxSave')
    with p.expect_download() as source:
        p.click('#mxCSV')
    p.set_input_files('#mxFile', {'name': 'signal.csv', 'mimeType': 'text/csv',
                                 'buffer': source.value.path().read_bytes()})
    p.fill('#wcdevice:not(:disabled)', 'P1')
    p.check('#wcrest')
    p.click('#mxSave')
    p.click(action('days90'))
    check('90 days')
    p.select_option('#mxInput', 'double')
    tab('bench')
    if width < 600:
        assert p.locator('.ws-narrow article:visible').count() == 8
    screenshot('bench')
    p.click(action('cut2'))
    check('strict')
    p.click(action('model'))
    p.wait_for_selector('[data-net="phone"]')
    check('network')
    p.click('[data-net="phone"]')
    check('phone')
    assert not errors and not calls, (errors, calls[:2])
    if not offline:
        p.goto(url+'?lang='+lang)
        p.click('#wsInstall')
        p.wait_for_function('navigator.serviceWorker.controller !== null', timeout=15000)
        p.wait_for_function('!document.querySelector("#wsInstall").disabled')
        p.context.set_offline(True)
        p.goto(url+'?lang='+lang+'&view=bench#methods')
        p.wait_for_selector('[data-ws="cut1"]')
        check('cached')
    assert not errors, errors
    p.close()
    print(lang, width, 'single file' if offline else 'PWA', 'passed', flush=True)


if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT/'build/pages')))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        app = pw.chromium.launch(executable_path=os.getenv('PP_CHROMIUM'), args=['--no-sandbox'])
        local = 'http://127.0.0.1:'+str(server.server_port)+'/'
        calibration(app, local)
        exercise(app, local, 'en', 390)
        exercise(app, (ROOT/'build/PalmPulse-Offline.html').as_uri(), 'zh-Hant', 320)
        exercise(app, local, 'zh-Hant', 1280)
        app.close()
    server.shutdown()
