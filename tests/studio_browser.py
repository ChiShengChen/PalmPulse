"""Exercise 7.0 with generated signals only. Set PP_CHROMIUM and optionally PP_FIXTURES."""
import csv
import io
import json
import math
import os
import re
import threading
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from xml.etree import ElementTree
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = (ROOT/'build/PalmPulse-Offline.html').as_uri()
CAPTURE = """
navigator.mediaDevices.getUserMedia=async ()=>{
  const c=document.createElement('canvas')
  c.width=400;c.height=300
  const g=c.getContext('2d')
  const paint=()=>{
    g.fillStyle='#171e25';g.fillRect(0,0,400,300)
    g.fillStyle=window.tooDark?'#000':'rgb(186,'+(128+2*Math.sin(performance.now()*.0077))+',106)'
    g.beginPath();g.arc(200,150,102,0,2*Math.PI);g.fill()
  }
  paint()
  const timer=setInterval(paint,32),stream=c.captureStream(30)
  const track=stream.getVideoTracks()[0],stop=track.stop.bind(track)
  track.stop=()=>{stop();clearInterval(timer);window.stopped=true}
  return stream
}"""
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def file(name, text):
    return {'name':name, 'buffer':text.encode(), 'mimeType':'text/csv'}


def act(p, key):
    p.locator('[data-do="'+key+'"]:visible').first.click()


def read(p, key):
    with p.expect_download() as req:
        act(p, key)
    return req.value.path().read_text('utf-8-sig')


def upload(p, key, data):
    with p.expect_file_chooser() as req:
        act(p,key)
    req.value.set_files(data)


def check(p, en, name):
    body=p.inner_text('#studioPage')
    assert not re.search(r'NaN|undefined|Infinity',body), (name,body[:450])
    if en:
        assert not re.search('[一-鿿]',body), (name,body)
    assert not p.inner_text('#psMsg'), (name, p.inner_text('#psMsg'))
    for w in (320,390,1280):
        p.set_viewport_size({'width':w,'height':860})
        width=p.evaluate('document.documentElement.scrollWidth')
        assert width<=w+1,(name,w,width)
    if os.getenv('PP_SHOTS'):
        p.screenshot(path=str(Path(os.environ['PP_SHOTS'])/('v5-'+name+('-en' if en else '-zh')+'.png')))


def drag(p, id):
    p.locator(id).scroll_into_view_if_needed()
    box=p.locator(id).bounding_box()
    def move(frac):
        p.mouse.move(box['x']+frac*box['width'],box['y']+box['height']/2)
    move(.15)
    p.mouse.down()
    for i in range(2,9):
        move(i/10)
    p.mouse.up()
    lo=float(p.get_attribute(id,'min'))
    assert float(p.input_value(id))>lo+(float(p.get_attribute(id,'max'))-lo)*.73, (id,p.input_value(id))


def run(browser,url,en):
    p=browser.new_page(viewport={'width':390,'height':850})
    errors=[]
    p.on('pageerror',lambda e:errors.append(e.stack[:400]))
    p.on('console',lambda m:print(m.type,m.text[:180]) if m.type=='warning' else None)
    p.set_default_timeout(int(os.getenv('PP_UI_TIMEOUT_MS','7500')))
    p.add_init_script(CAPTURE)
    p.goto(url+'?lang='+('en' if en else 'zh-Hant')+'#explore')
    p.wait_for_selector('#psHand')
    if url==URL:
        p.context.set_offline(True)
    p.click('#psSimple')
    assert not p.is_visible('.modes')
    p.click('#psAdvanced')
    check(p,en,'map')
    act(p,'animate')
    p.wait_for_timeout(120)
    act(p,'animate')
    drag(p,'#psMoment')
    act(p,'part:1')
    act(p,'zone:1')
    p.locator('#psMapPlot').click()
    assert 14<float(p.input_value('#psMoment'))<16
    act(p,'part:2')
    assert not p.locator('[data-do=animate]').count()
    assert not re.search(r'\d+\.\d',p.inner_text('.ps-sectors'))
    act(p,'part:0')
    p.click('#goAnalysis')
    check(p,en,'carpet')
    drag(p,'#psBeat')
    n=int(p.input_value('#psBeat'))
    for which in ('waterfall','shape','river','orbit','matrix'):
        act(p,'chart:'+which)
        check(p,en,which)
        assert int(p.input_value('#psBeat'))==n
        if which=='shape':
            act(p,'projection:umap')
        if which=='waterfall':
            drag(p,'#psYaw')
    act(p,'chart:shape')
    p.locator('#psFigure').click()
    n=int(p.input_value('#psBeat'))
    assert json.loads(read(p,'json'))['beat_index']==n
    svg=ElementTree.fromstring(read(p,'svg'))
    assert 'PalmPulse 7.0' in ''.join(svg.itertext())
    act(p,'models')
    check(p,en,'models')
    assert int(p.input_value('#psBeat'))==n
    act(p,'worst')
    assert 'test' in p.inner_text('#studioPage')
    act(p,'papagei')
    p.wait_for_selector('#mxResult:visible')
    p.click('#psFromMethods')
    act(p,'models')
    assert p.locator('[data-do^="second:"]').count()==6
    p.select_option('#psSignal','BUT-finger-0')
    check(p,en,'ica')
    assert 'Neural ICA' in p.inner_text('#studioPage')
    act(p,'study:validation')
    check(p,en,'validation')
    act(p,'ref:qrs')
    drag(p,'#psCut')
    act(p,'study:pair')
    act(p,'exampleRef')
    assert len(json.loads(read(p,'pairJSON'))['runs'][0]['windows'])==1
    p.select_option('#psSignal','BIDMC01')
    act(p,'exampleRef')
    check(p,en,'pair')
    assert len(list(csv.DictReader(io.StringIO(read(p,'pairCSV')))))==6
    p.fill('#psOptical','30')
    p.fill('#psReference','31')
    act(p,'again')
    data=json.loads(read(p,'pairJSON'))
    assert abs(data['runs'][0]['scale']-31/30)<1e-5
    p.click('#goRecords')
    assert p.is_disabled('[data-do=save]')
    wave='time_s,ppg\n'+'\n'.join(f'{i/100},{math.sin(2*math.pi*i/80)}' for i in range(3000))
    base=file('sample.csv',wave)
    ref=file('sample.ref.csv','time_s,bpm\n'+'\n'.join(f'{i},75' for i in range(30)))
    upload(p,'import',base)
    p.wait_for_selector('[data-do=save]:enabled')
    p.fill('#psDevice','phone_A')
    p.select_option('#psSide','left')
    p.select_option('#psCondition','morning')
    act(p,'save')
    rows=json.loads(read(p,'backup'))
    assert rows[-1]['side']=='left' and rows[-1]['device']=='phone_A'
    for i in range(3):
        upload(p,'import',base)
        p.wait_for_selector('[data-do=save]:enabled')
        act(p,'save')
    act(p,'days:7')
    assert 'RMSE' in p.inner_text('#studioPage')
    check(p,en,'template')
    act(p,'clear')
    act(p,'clear')
    assert p.is_disabled('[data-do=backup]')
    p.click('#goResearch')
    act(p,'study:batch')
    upload(p,'batchFiles',[base,ref,file('broken.csv','time_s,ppg\n0,2')])
    p.wait_for_selector('#studioPage:not(:has([data-do=cancel])) #psProgress:has-text("2 / 2")')
    runs=json.loads(read(p,'pairJSON'))['runs']
    assert runs[0]['status']=='ok' and runs[1]['status']=='format',runs
    check(p,en,'batch')
    act(p,'study:experiment')
    p.fill('#psPlan','Rest,20\nReview,12')
    p.fill('#psLabel','mark <i>0</i>')
    act(p,'timer')
    act(p,'stamp')
    act(p,'timer')
    check(p,en,'protocol')
    assert json.loads(read(p,'events'))['marks'][0]['label']=='mark <i>0</i>'
    assert p.pdf(print_background=True).startswith(b'%PDF')
    p.click('#language')
    assert p.locator('#psPlan').input_value().startswith('Rest')
    if en:
        p.evaluate('window.tooDark=true')
        act(p,'camera')
        p.wait_for_selector('#coach:visible')
        assert not p.is_checked('#coach input')
        p.check('#coach input')
        p.wait_for_timeout(2400)
        assert not p.is_visible('#psMark')
        p.evaluate('window.tooDark=false')
        p.wait_for_selector('#psMark:visible')
        p.click('#psMark')
        p.click('#capture [data-close]')
        p.wait_for_selector('#capture',state='hidden')
        assert p.evaluate('window.stopped')
        p.click('#goResearch')
        marks=json.loads(read(p,'events'))['marks']
        assert marks[-1]['label']=='STOP' and marks[-2]['video_s']>0
        if os.getenv('PP_FIXTURES'):
            path=Path(os.environ['PP_FIXTURES'])/'pulse-74-0.mp4'
            p.click('#psMeasure')
            p.set_input_files('#file',str(path))
            p.wait_for_selector('#clipReview summary:visible',timeout=65000)
            p.click('#goExplore')
            p.wait_for_selector('[data-do=frame]')
            p.click('#psHand')
            act(p,'videoPair')
            assert p.input_value('#psSignal')=='video'
            act(p,'study:batch')
            upload(p,'batchFiles',[str(path)])
            p.wait_for_selector('#studioPage:not(:has([data-do=cancel])) #psProgress:has-text("1 / 1")',timeout=65000)
            clip=json.loads(read(p,'pairJSON'))['runs'][0]
            assert clip['source']=='video' and abs(clip['bpm']-74)<1,clip
    assert not errors,errors
    p.close()
    print('7.0', 'offline' if url==URL else 'Pages','en' if en else 'zh-Hant','passed')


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
