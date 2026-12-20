"""Pulse 6.0, standalone and Pages. No physical devices or uploads."""
import json
import math
import os
import threading
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
from studio_browser import CAPTURE, Quiet, ROOT, URL, act, check, file, upload

def run(browser, url, en):
    p=browser.new_page(viewport={'width':390,'height':860})
    errors=[]
    p.on('pageerror',lambda e:errors.append(e.stack[:320]))
    p.set_default_timeout(8000)
    p.add_init_script(CAPTURE)
    p.goto(url+'?lang='+('en' if en else 'zh-Hant')+'&view=edit#analysis')
    p.wait_for_selector('#pcEditor')
    if url==URL:
        p.context.set_offline(True)
    def btn(key):
        return p.locator('[data-six="'+key+'"]:visible').first
    def press(key):
        btn(key).click()
        assert not errors, errors
    def open_file(key,files):
        with p.expect_file_chooser() as req:
            press(key)
        req.value.set_files(files)
    def download(k):
        with p.expect_download() as req:
            press(k)
        return req.value.path().read_text('utf-8-sig')
    def drag(selector, initial, final, y=.55):
        el=p.locator(selector)
        el.scroll_into_view_if_needed()
        b=el.bounding_box()
        def move(pos):
            p.mouse.move(b['x']+pos*b['width'],b['y']+b['height']*y)
        move(initial);p.mouse.down();move(final);p.mouse.up()
    def shot(selector,tag):
        if os.getenv('PALM6_SHOTS'):
            p.locator(selector).screenshot(path=str(Path(os.environ['PALM6_SHOTS'])/(tag+'.png')))
    check(p,en,'editor')
    assert 'Signal report' in download('report')
    first=json.loads(download('audit'))
    first_x=first['review']['peaks'][1]/first['fs']/6
    drag('#pcEditor',first_x,first_x+.012)
    assert json.loads(download('audit'))['review']['log'][0]['type']=='move'
    press('undo');assert p.is_disabled('[data-six="undo"]')
    press('redo');press('tool:exclude');drag('#pcEditor',.26,.62)
    assert len(json.loads(download('audit'))['review']['log'])==2
    press('resetEdits');press('zoom:12')
    p.locator('#pcPan').press('ArrowRight')
    assert float(p.input_value('#pcPan'))>0
    press('desk:complex');press('demoIbi')
    check(p,en,'dynamic')
    for id_ in ('pcRec','pcDFA','pcMSE'):
        assert p.is_visible('#'+id_)
    press('desk:layout');press('show:slope');press('up:slope');press('favorite')
    press('show:slope');press('restore')
    drag('#pcTrackslope',.25,.8)
    assert p.inner_text('#pcValueraw')
    check(p,en,'custom')
    press('desk:compare');check(p,en,'compare')
    p.select_option('#p6-other','BIDMC03')
    drag('#pcTrackA',.4,.8)
    assert '9.6' in p.inner_text('#pcPointer')
    press('desk:events')
    p.fill('#p6-eventTime','15');p.fill('#pcTag','Test <script>');press('addMarker')
    assert p.is_visible('#pcEvents')
    assert len(json.loads(download('responseJSON'))['trials']['trials'])==1
    assert 'Test <script>' in download('eventsOut') and not p.locator('#pcDesk script').count()
    open_file('eventsFile',file('events.tsv','onset\tduration\ttrial_type\n12\t1\tA\n20\t1\tB'))
    p.wait_for_selector('option[value="B"]',state='attached')
    p.select_option('#p6-eventFilter','B')
    check(p,en,'events')
    p.click('#goResearch')
    press('segment:20')
    check(p,en,'model ribbon')
    act(p,'study:policy')
    check(p,en,'policy')
    assert '185' in p.inner_text('#pcDesk')
    shot('#pcDesk','policy')
    p.select_option('#p6-ref','qrs')
    p.locator('#pcThreshold').press('ArrowRight')
    data=json.loads(download('policyJSON'))
    assert data['policy']['cut']==13 and data['summary']['base']['ok']==88
    act(p,'study:link');press('linkDemo')
    check(p,en,'sync')
    p.select_option('#p6-channel','1')
    drag('#pcEEG',.25,.71)
    assert '8.5' in p.inner_text('#pcLinkedTime')
    raw=download('linkOut')
    assert raw.startswith('time_s,C3,PULSE,ECG') and 'DEMO A' in download('markerOut')
    shot('#pcDesk','sync')
    press('unlink');open_file('brainFile',file('eeg.csv',raw))
    p.wait_for_selector('#pcECG')
    assert p.locator('#p6-channel option').count()==1
    p.select_option('#p6-band','beta')
    assert p.is_visible('#pcBrainMap')
    act(p,'study:experiment');press('preset:breath')
    assert ',4' in p.input_value('#psPlan')
    check(p,en,'breath')
    act(p,'study:batch')
    wave='time_s,ppg\n'+'\n'.join(f'{i/100},{math.sin(2*math.pi*i/80)}' for i in range(3000))
    ref='time_s,bpm\n'+'\n'.join(f'{i},75' for i in range(30))
    upload(p,'batchFiles',[file('a.csv',wave),file('a.ref.csv',ref),file('b.csv',wave),file('b.ref.csv',ref),
           file('manifest.csv','record,subject,device,offset_s\nA,S1,Apple,0\nB,S1,Android,0')])
    p.wait_for_selector('#studioPage:not(:has([data-do=cancel])) #psProgress:has-text("2 / 2")')
    p.select_option('#p6-hold','Apple')
    cohort=json.loads(download('cohortJSON'))
    assert cohort['paired'][0]['n']==1
    assert cohort['split']['other']['files']==0 and cohort['split']['sharedExcluded']==1
    check(p,en,'cohort')
    p.click('#goRecords')
    upload(p,'import',file('session.csv',wave))
    p.wait_for_selector('[data-do=save]:enabled')
    act(p,'save')
    press('control:width')
    assert p.is_visible('#pcControl')
    check(p,en,'control')
    p.click('#goExplore')
    p.wait_for_selector('#pcSurface')
    shot('#pcSpatial','field')
    press('cells:8');drag('#pcTiles',.29,.66)
    assert p.is_visible('#pcWavelets')
    for k in ('phase','flow','amp','surface'):
        press('field:'+k)
    drag('#pcSurface',.2,.6)
    start=p.input_value('#pcScrub')
    press('playField');p.wait_for_timeout(480);press('playField')
    assert p.input_value('#pcScrub')!=start
    p.click('#pcReplay')
    assert 490<float(p.input_value('#pcScrub'))<510
    check(p,en,'surface')
    act(p,'part:2')
    assert not p.is_visible('#pcSurface')
    act(p,'part:0')
    press('retake')
    p.wait_for_selector('#pcSmart')
    assert not p.is_checked('#pcSmart')
    p.check('#pcSmart');p.click('#pcFull')
    assert p.is_visible('#capture.pc-full')
    p.click('#capture [data-close]')
    p.wait_for_selector('#capture',state='hidden')
    p.click('#psMeasure')
    assert p.is_visible('#pcHome')
    for w in (320,390,1280):
        p.set_viewport_size({'width':w,'height':860})
        assert p.evaluate('document.documentElement.scrollWidth')<=w+1
        if w==390:shot('#pcHome','home')
    assert not errors,errors
    p.close()
    print('6.0 · editor, report, events, dynamics, layout, policies, device groups, linked epochs, map, camera passed',en)

if __name__=='__main__':
    srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT/'build/pages'))
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('PP_CHROMIUM'))
            run(browser,URL,True)
            run(browser,f'http://127.0.0.1:{srv.server_port}/',False)
            browser.close()
    finally:
        srv.shutdown()
