"""Run after both builds. Set PP_PAPAGEI to also check real inference."""
import json
import math
import os
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import re
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
WEIGHTS = os.getenv('PP_PAPAGEI')


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser, url, lang):
    page = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                            accept_downloads=True)
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda req: requests.append((req.method, req.url)) if req.url.startswith('http') else None)
    page.on('console', lambda m: errors.append(m.text[:180]) if m.type == 'error' else None)
    page.set_default_timeout(10000)
    page.goto(url+'?lang='+lang+'&view=papagei#methods')
    page.wait_for_selector('.net-heat')
    offline = url.startswith('file:')
    if offline:
        assert not requests
    else:
        assert all(method == 'GET' and path.startswith(url) for method, path in requests)
    requests.clear()
    if offline:
        page.context.set_offline(True)

    def click(name):
        page.click('[data-net="'+name+'"]')

    def download(selector):
        with page.expect_download() as d:
            page.click(selector)
        return d.value.path().read_text()

    def language():
        if lang == 'en':
            text = page.inner_text('#methodsPage')
            assert not re.search(r'[\u4e00-\u9fff]', text), [s for s in text.splitlines() if re.search(r'[\u4e00-\u9fff]', s)]
    click('seg2')
    click('phone')
    language()
    for width in (320, 390, 768, 1280):
        page.set_viewport_size({'width': width, 'height': 970})
        assert page.evaluate('document.body.scrollWidth') <= width+1
        if not offline and os.getenv('PP_SHOTS') and width in (390, 1280):
            page.evaluate('window.scrollTo(0,0)')
            page.mouse.move(2, 2)
            page.wait_for_timeout(200)
            page.screenshot(path=str(Path(os.environ['PP_SHOTS'])/f'net-{width}-{lang}.png'), full_page=True)
    click('respiration')
    assert '2.25' in page.inner_text('#mxContent')
    language()
    assert json.loads(download('[data-net="benchmark"]'))['groups'] == 46
    report = json.loads(download('#mxJSON'))['foundation']
    assert report['mode'] == 'bundled' and len(report['embeddings'][0]) == 512
    csv = download('[data-net="csv"]')
    assert len(csv.splitlines()[0].split(',')) == 514 and 'ODC-By' in csv
    page.set_input_files('#mxWeights', {'name': 'bad.pt', 'mimeType': 'application/octet-stream', 'buffer': b'no'})
    assert 'SHA-256' in page.inner_text('.net-warn') and page.is_visible('.net-heat')
    language()
    if WEIGHTS:
        page.set_input_files('#mxWeights', WEIGHTS)
        page.wait_for_selector('[data-net="unload"]', timeout=30000)
        assert not page.is_visible('.net-warn'), (errors, requests, page.inner_text('#mxContent')[:220])
        data = json.loads(download('[data-net="json"]'))
        assert data['mode'] == 'on_device' and data['max_abs_diff'] < 1e-5, data['max_abs_diff']
        language()
        page.select_option('#mxInput', 'double')
        assert not page.is_visible('.net-heat')
        click('run')
        page.wait_for_selector('.net-heat', timeout=30000)
        data2 = json.loads(download('#mxJSON'))['foundation']
        assert data2['source'] == 'double' and data2['max_abs_diff'] is None
        # Reopen a 20 s, 81 BPM simulated fingertip capture through the public JSON importer.
        samples = [[i/30, 142, 82-4*math.sin(2*math.pi*1.35*i/30), 30] for i in range(600)]
        obj = dict(source='fingertip_camera_ppg', status='ok', estimated_bpm=81, channel='G', torch='on',
                   approximate_timing=False, channels=dict(columns=['time_s','red','green','blue'], samples=samples))
        page.set_input_files('#mxFile', {'name':'finger.json', 'mimeType':'application/json',
                                         'buffer':json.dumps(obj).encode()})
        page.wait_for_function('document.querySelector("#mxInput").value === "import"')
        assert not page.is_visible('.net-heat')
        click('run')
        page.wait_for_selector('.net-heat', timeout=30000)
        from_finger = json.loads(download('[data-net="json"]'))
        assert len(from_finger['embeddings']) == 2 and abs(from_finger['input_hz']-30) < .001
        click('unload')
        assert not page.is_visible('.net-heat')
        page.set_input_files('#mxWeights', WEIGHTS)
        page.select_option('#mxInput', 'wang')
        assert page.is_visible('.net-warn') and not page.is_visible('[data-net="run"]')
        assert json.loads(download('#mxJSON'))['foundation'] is None
        language()
        print(lang, url[:6], 'max abs difference', data['max_abs_diff'])
    assert all(not offline and m == 'GET' and re.fullmatch(re.escape(url)+r'(foundation-worker|foundation|encoder-spec)\.js\?v=[a-f0-9]{16}', u) for m, u in requests), requests
    assert not errors, errors
    page.close()


if __name__ == '__main__':
    http = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT/'build/pages')))
    threading.Thread(target=http.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('PP_CHROMIUM'))
        for version in [f'http://127.0.0.1:{http.server_port}/', (ROOT/'build/PalmPulse-Offline.html').as_uri()]:
            for language in ('zh-Hant', 'en'):
                exercise(browser, version, language)
        browser.close()
    http.shutdown()
    print('PaPaGei-S interface, exports, responsive layout and local-only processing passed')
