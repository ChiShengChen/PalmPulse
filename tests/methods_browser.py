"""Run after node offline/build.mjs with Playwright and local Chromium."""
import json
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = (Path(__file__).resolve().parents[1]/'build/PalmPulse-Offline.html').as_uri()


def exercise(page, lang):
    page.goto("about:blank")
    page.goto(URL+'?lang='+lang+'#methods')
    page.wait_for_selector('#mxHeight')
    assert page.input_value('#mxInput') == 'BIDMC01'
    page.select_option('#mxInput', 'double')
    page.fill('#mxHeight', '170')
    assert 'm/s' in page.inner_text('#mxSI')
    for tab in ('shape', 'fit', 'rates', 'spectrum', 'ai', 'history'):
        page.locator('#mxTabs [data-view="'+tab+'"]').click()
        for width in (320, 390, 768, 1280):
            page.set_viewport_size({'width': width, 'height': 844})
            assert page.evaluate('document.body.scrollWidth') <= width+1
        if lang == 'en':
            assert not re.search(r'[\u4e00-\u9fff]', page.inner_text('#methodsPage'))
        if tab == 'fit':
            page.locator('[data-fit="1"]').click()
            assert '396' in page.inner_text('#mxContent')
        elif tab == 'spectrum':
            page.locator('[data-order="2"]').click()
        elif tab == 'ai':
            page.locator('[data-match="1"]').click()
    assert page.is_disabled('#mxSave')
    page.select_option('#mxInput', 'BIDMC03')
    with page.expect_download() as data:
        page.click('#mxCSV')
    csv = data.value.path().read_bytes()
    assert len(csv.splitlines()) == 7502 and b'ODC-By' in csv
    page.locator('#mxFile').set_input_files({'name':'signal.csv','mimeType':'text/csv','buffer':csv})
    page.click('#mxSave')
    assert page.is_disabled('#mxSave')
    with page.expect_download() as saved:
        page.click('#mxHistory')
    assert len(json.loads(saved.value.path().read_text())) == 1
    page.click('#mxDelete')
    page.click('#mxDelete')
    assert page.is_disabled('#mxHistory')
    page.select_option('#mxInput','BIDMC02')
    with page.expect_download() as output:
        page.click('#mxJSON')
    result = json.loads(output.value.path().read_text())
    assert result['source']=='BIDMC02' and result['accepted']>40
    page.select_option('#mxInput','artifact')
    assert page.is_visible('#mxError') and page.is_disabled('#mxJSON') and page.is_hidden('#mxContent')
    page.click('#goPulse')
    page.click('#goHarmonics')
    page.click('#haMethods')
    assert page.input_value('#mxInput') == 'wang'
    page.click('#language')
    assert ('Pulse methods' in page.inner_text('#mxTitle')) == (lang != 'en')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('PP_CHROMIUM'))
        try:
            page = browser.new_page(is_mobile=True, has_touch=True)
            page.set_default_timeout(6000)
            issues = []
            page.on('pageerror', lambda e: issues.append(str(e)))
            for language in ('zh-Hant', 'en'):
                exercise(page, language)
            assert not issues, issues
            print('Pulse methods · offline locale, layout, navigation, history and exports passed')
        finally:
            browser.close()
