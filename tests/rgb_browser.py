"""Local-only end-to-end checks for the review, dual references and report."""
import csv
import json
import os
from pathlib import Path
import re

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = (ROOT/'build/PalmPulse-Offline.html').as_uri()


def exercise(browser, lang, width):
    p = browser.new_page(viewport={'width':width,'height':930}, is_mobile=width<600, has_touch=width<600)
    p.set_default_timeout(6000)
    p.context.set_offline(True)
    calls, errors = [], []
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('request',lambda req:calls.append(req.url) if req.url.startswith('http') else None)
    p.goto(URL+'?lang='+lang+'&view=quality&sample=BUT-finger-0#methods')

    def action(k):
        return '[data-ws="'+k+'"]'

    def check(name, shot=False):
        p.wait_for_timeout(100)
        assert not calls and not errors,(name,errors,calls)
        assert p.evaluate('document.documentElement.scrollWidth-innerWidth') <= 1, name
        if lang=='en':
            lines = [s for s in p.inner_text('#methodsPage').splitlines() if re.search('[一-鿿]',s)]
            assert not lines,(name,lines[:10])
        if shot and os.getenv('PP_SHOTS'):
            p.eval_on_selector('#mxContent','el=>scrollTo({top:el.getBoundingClientRect().top+scrollY-12,behavior:"instant"})')
            p.wait_for_timeout(150)
            p.screenshot(path=str(Path(os.environ['PP_SHOTS'])/f'{name}-{lang}-{width}.png'))

    def download(k):
        with p.expect_download() as down:
            p.click(action(k))
        return down.value.path().read_text('utf-8-sig')

    p.wait_for_selector(action('builtIn'))
    assert p.locator('.rv-channel').count()==3
    check('start')
    p.click(action('builtIn'))
    check('paired',True)
    sample = download('sampleCSV')
    assert sample.startswith('r_peak_s\n')
    pair = json.loads(download('refJSON'))
    assert pair['sample']=='BUT-finger-0' and len(pair['events'])==13
    assert pair['review']['n']==1 and pair['n']==1
    p.click(action('quality'))
    check('rgb',True)
    assert p.locator('.rv-events i').count()==39
    data = list(csv.DictReader(download('windowsCSV').splitlines()))
    assert len(data)==1 and data[0]['channel']=='G' and data[0]['review_bpm']=='73.5'
    p.click('#mxReport')
    check('report')
    audit = json.loads(download('exportReport'))
    assert audit['referenceCheck']==pair and audit['advanced']['audit']['review']['kept']==1
    p.click('[data-view="reference"]')
    p.fill('#wsOffset','2')
    p.press('#wsOffset','Tab')
    assert not p.locator(action('refJSON')).count()
    check('offset')
    p.select_option('#mxInput','BUT-ear-0')
    assert p.input_value('#wsOffset')=='0'
    p.click(action('builtIn'))
    assert json.loads(download('refJSON'))['review']['mae'] is None
    p.click(action('quality'))
    check('withheld')
    p.select_option('#mxInput','BIDMC01')
    assert p.locator('.rv-strip button').count()==6
    p.click(action('segment3'))
    assert p.get_attribute(action('segment3'),'aria-pressed')=='true'
    p.click(action('builtIn'))
    assert json.loads(download('refJSON'))['n']==6
    p.click(action('quality'))
    check('monitor',True)
    p.click(action('rgb'))
    check('evidence',True)
    assert p.locator('.rv-grid article').count()==6
    assert '95 / 1176' in p.inner_text('.rv-active')
    p.click(action('qrs'))
    assert '1.94' in p.inner_text('.rv-active')
    p.select_option('#rvGroup','finger')
    assert '75 / 594' in p.inner_text('.rv-active')
    for group in ('discordant','concordant','ear1','finger0','all'):
        p.select_option('#rvGroup',group)
        check(group)
    for k in ('rgbCut3','rgbCut0','rgbCut2','published','rgbCut1'):
        p.click(action(k))
        check(k)
    assert json.loads(download('rgbExport'))['referenceAudit']['held']['over5']==158
    p.click(action('bench'))
    p.click(action('rgb'))
    p.click('#language')
    p.click('#language')
    check('switched')
    p.goto(URL+'?lang='+lang+'&view=rgb#methods')
    p.wait_for_selector('#rvGroup')
    check('direct')
    p.goto(URL+'?lang='+lang+'&sample=BUT-finger-0&view=quality&paired=1#methods')
    p.wait_for_selector('.rv-events i',state='attached')
    assert p.locator('.rv-events i').count()==39
    check('linked')
    print(lang,width,'RGB segments, paired QRS and monitor, exports, held-out views passed',flush=True)
    p.close()


if __name__=='__main__':
    with sync_playwright() as play:
        b=play.chromium.launch(executable_path=os.getenv('PP_CHROMIUM'))
        for lang,width in [('en',390),('zh-Hant',390),('zh-Hant',320),('en',1280)]:
            exercise(b,lang,width)
        b.close()
