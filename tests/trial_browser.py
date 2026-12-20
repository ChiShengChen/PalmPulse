"""Browser regression for public evidence filters, the private log and local pairing."""
from functools import partial
from http.server import ThreadingHTTPServer
import json
import math
import os
from pathlib import Path
import threading
import time

from playwright.sync_api import sync_playwright
from studio_browser import Quiet, ROOT, URL, act, read, file, upload, check


def exercise(browser,url,en):
    p=browser.new_page(viewport={'width':390,'height':844})
    errors=[]
    requests=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:200]))
    p.on('request',lambda req:requests.append((req.method,req.url)))
    p.set_default_timeout(20000)
    p.goto(url+'?lang='+('en' if en else 'zh-Hant')+'&view=trial#research',wait_until='commit')
    p.wait_for_selector('.v7-meter')
    if url==URL:
        p.context.set_offline(True)
    p.click('#goPulse')
    p.click('[data-pc="trial7"]')
    p.wait_for_selector('.v7-meter')
    check(p,en,'trials')
    if os.getenv('TRIAL_SHOTS'):
        p.set_viewport_size({'width':1200,'height':1250})
        p.locator('.v7').scroll_into_view_if_needed()
        p.locator('.v7').screenshot(path=str(Path(os.environ['TRIAL_SHOTS'])/('study.en.png' if en else 'study.png')))
    a=json.loads(read(p,'vjson'))
    assert a['summary']['all']['v7']['eligible']==223
    assert a['summary']['all']['v7']['hit']==21 and 'record' not in a
    act(p,'vview:right')
    act(p,'vstate:after')
    p.select_option('#v7Baseline','pooled')
    b=json.loads(read(p,'vjson'))
    assert b['summary']['all']['v7']['eligible']==36 and b['comparator']=='pooled'
    act(p,'vsrc:log')
    check(p,en,'usability')
    act(p,'journal:map')
    act(p,'part:2')
    act(p,'journal:3')
    act(p,'journal:edit')
    p.locator('[data-six="desk:edit"]').first.click()
    act(p,'journal:2')
    act(p,'journal:view')
    act(p,'vview:front')
    act(p,'journal:1')
    act(p,'journal:view')
    act(p,'journal:discard')
    act(p,'journal:map')
    act(p,'journal:0')
    entries=json.loads(read(p,'journal:json'))['attempts']
    assert [r['rating'] for r in entries]==[3,2,1,0]
    assert all(set(r)=={'seconds','day','lang','task','rating'} for r in entries)
    act(p,'journal:clear')
    act(p,'journal:clear')
    assert not p.locator('[data-do="journal:json"]').count()
    act(p,'vsrc:batch')
    check(p,en,'local')
    assert read(p,'vtemplate').startswith('record,subject,device,offset_s,condition,tone')
    if os.getenv('PP_FIXTURES') and en:
        demo=Path(os.environ['PP_FIXTURES'])/'pulse-74-0.mp4'
        wave='time_s,ppg\n'+'\n'.join(f'{i/100},{math.sin(2*math.pi*74*i/6000)}' for i in range(3000))
        files=[{'name':'a.mp4','mimeType':'video/mp4','buffer':demo.read_bytes()},
               file('a.ref.csv',wave),file('manifest.csv','record,subject,device,offset_s,condition,tone\na,P01,A,0,rest,unknown')]
        start=time.monotonic()
        upload(p,'vload',files)
        p.wait_for_selector('#studioPage:not(:has([data-do=cancel])) #psProgress:has-text("1 / 1")',timeout=85000)
        data=json.loads(read(p,'pairJSON'))['runs'][0]
        print('batch',data['status'],len(data.get('trials',[])),round(time.monotonic()-start,1),flush=True)
        if data['status']=='timing':
            assert not p.locator('[data-do="vsrc:batch"]').count()
        else:
            assert data['type']=='ppg' and data['trials']
            act(p,'vsrc:batch')
            check(p,en,'local-results')
            assert 'P01' in read(p,'vcsv') and 'P01' not in read(p,'vjson')
            assert json.loads(read(p,'vjson'))['summary']['all']['v7']['eligible']>0
    assert not errors,errors
    assert all(method=='GET' and (path.startswith(url) or path.startswith('blob:') or path.startswith('data:')) for method,path in requests),[x[0] for x in requests]
    print('Trials, exports, log, filters, privacy, responsive checks passed',en,flush=True)
    p.close()


if __name__=='__main__':
    srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT/'build/pages'))
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('PP_CHROMIUM'))
            exercise(browser,URL,True)
            exercise(browser,f'http://127.0.0.1:{srv.server_port}/',False)
            browser.close()
    finally:
        srv.shutdown()
