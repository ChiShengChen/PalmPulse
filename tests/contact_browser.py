"""Optional browser integration test with a synthetic camera and mock torch.

Run npm run build:offline, then use Python with Playwright and Chromium.
PP_CHROMIUM can point to an installed Chromium executable.
"""
import json
import os
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = (ROOT / 'build/PalmPulse-Offline.html').as_uri()
MOCK = """
window.sim={mode:'ok',toggles:[],live:0,requests:[],color:'pulse'}
const media=navigator.mediaDevices
media.enumerateDevices=async()=>['back wide','back normal','front'].map((label,i)=>({
  kind:'videoinput',label,deviceId:'camera'+i
}))
media.getUserMedia=async options=>{
  sim.requests.push(options)
  if(sim.mode==='deny')throw new DOMException('Denied','NotAllowedError')
  if(sim.mode==='late')await new Promise(resolve=>{sim.grant=resolve})
  const canvas=document.createElement('canvas')
  canvas.width=320;canvas.height=240
  const ctx=canvas.getContext('2d')
  const start=performance.now()
  function paint(){
    const phase=(performance.now()-start)*2*Math.PI/1000*81/60
    const g=Math.round(86-4*Math.sin(phase)-.7*Math.sin(2*phase))
    ctx.fillStyle=sim.color==='pulse'?'rgb(255,'+g+',22)':'rgb(90,110,150)'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    if(sim.color==='colour'){
      const r=Math.round(204-2*Math.sin(phase))
      for(let i=0;i<2;i++){
        ctx.fillStyle='rgb('+(r+i*13)+','+(g-i*2)+',28)'
        ctx.fillRect(i*160,0,160,240)
      }
    }
  }
  paint()
  const timer=setInterval(paint,1000/30)
  const stream=canvas.captureStream(30),track=stream.getVideoTracks()[0]
  sim.track=track
  sim.live++
  const stop=track.stop.bind(track)
  track.stop=()=>{stop();sim.live--;clearInterval(timer)}
  let torch=false
  track.getCapabilities=()=>({torch:sim.mode!=='noLamp'})
  track.getSettings=()=>({deviceId:options.video.deviceId?.exact||'camera0',torch,facingMode:'environment'})
  track.applyConstraints=async c=>{
    const requested=(c.advanced?.[0]||c).torch
    sim.toggles.push(requested)
    if(sim.mode!=='ignored')torch=requested
  }
  return stream
}
"""

def run(page):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script(MOCK)
    page.goto(URL+'?lang=zh-Hant#finger')
    def until(expr,timeout=4500):
        end=time.monotonic()+timeout/1000
        while not page.evaluate(expr):
            if time.monotonic()>end:
                raise AssertionError((expr,page.inner_text('#fingerPage'),errors))
            page.wait_for_timeout(80)
    def click(name):
        page.locator('#'+name).click()
    def mode(name):
        page.evaluate("v=>sim.mode=v",name)
    def idle():
        page.wait_for_selector('#fingerStart:visible',timeout=5000)
        assert page.evaluate("sim.live===0 && !document.getElementById('fingerFeed').srcObject")
    def live():
        until("sim.live===1 && sim.toggles.at(-1)===true && document.querySelector('#fingerLampState').innerText.includes('補光燈')")
    def snap(label):
        if os.getenv('PP_TEST_IMAGES'):
            page.screenshot(path=Path(os.environ['PP_TEST_IMAGES'])/(label+'.png'),full_page=True)
    assert page.evaluate("sim.requests.length===0")
    for case,expected in [('deny','權限'),('noLamp','無法確認'),('ignored','無法確認')]:
        mode(case)
        click('fingerStart')
        idle()
        assert expected in page.inner_text('#fingerError')
    assert page.evaluate("sim.requests[0].audio===false && sim.requests[0].video.facingMode.exact==='environment'")
    assert page.locator('#fingerDevice option').count()==3
    page.select_option('#fingerDevice','camera1')
    mode('ok')
    click('fingerAmbient')
    until("document.querySelector('#fingerLampState').innerText.includes('環境光')")
    assert page.evaluate("sim.requests.at(-1).video.deviceId.exact==='camera1' && sim.toggles.at(-1)===false")
    click('fingerStop')
    idle()
    mode('late')
    click('fingerStart')
    click('fingerStop')
    page.evaluate('sim.grant()')
    idle()
    mode('ok')
    click('fingerStart')
    live()
    click('goPpg')
    assert page.evaluate('sim.live===0 && sim.toggles.at(-1)===false')
    click('goPulse')
    click('goFinger')
    click('fingerStart')
    live()
    page.evaluate("Object.defineProperty(document, 'hidden', {value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden")
    idle()
    assert page.evaluate("sim.toggles.at(-1)===false")
    click('fingerStart')
    live()
    page.evaluate("sim.track.dispatchEvent(new Event('ended'))")
    idle()
    assert '中斷' in page.inner_text('#fingerError') or '連續影像' in page.inner_text('#fingerError')
    click('fingerStart')
    live()
    until("document.querySelector('#fingerRate').innerText!=='—'",timeout=17000)
    assert abs(int(page.inner_text('#fingerRate'))-81)<=2
    assert page.inner_text('#fingerEI')=='—'
    assert page.is_visible('#fingerColors')
    snap('preview')
    page.evaluate("sim.color='room'")
    until("document.querySelector('#fingerRate').innerText==='—' && document.querySelector('#fingerProgress').value===0",timeout=1300)
    assert page.locator('#fingerExports').is_hidden()
    assert page.locator('#fingerColors').is_hidden()
    click('language')
    assert 'Lens not covered' in page.inner_text('#fingerState')
    page.evaluate("sim.color='pulse'")
    page.wait_for_selector('#fingerExports:visible',timeout=19500)
    assert page.evaluate("sim.live===0 && sim.toggles.at(-1)===false")
    assert abs(int(page.inner_text('#fingerRate'))-81)<=2
    assert page.inner_text('#fingerChannel')=='G'
    assert 'complete' in page.inner_text('#fingerState')
    snap('done')
    for ext in ('CSV','JSON'):
        with page.expect_download() as wait:
            click('finger'+ext)
        data=wait.value.path().read_text()
        if ext=='JSON':
            report=json.loads(data)
            assert report['channel']=='G' and 79<=report['estimated_bpm']<=83
            assert report['torch']=='on' and len(report['ppg'])>=450
            assert report['experience']['available']
            assert report['optical']['samples'][-1]['a']==[None,None]
            assert len(report['channels']['samples'])>170 and 'pixels' not in data
        else:
            assert data.startswith('time_s,ppg') and len(data.splitlines())>=451
    click('fingerReview')
    assert page.input_value('#mxInput')=='finger'
    assert page.locator('.rv-overview').count()==1
    assert 'RGB' in page.inner_text('#mxContent')
    click('fingerReturn')
    click('fingerMethods')
    assert page.input_value('#mxInput')=='finger'
    assert page.is_visible('#mxStats'), (page.inner_text('#mxError'),report['harmonics']['reason'],report['camera_fps'])
    with page.expect_download() as methods:
        click('mxJSON')
    summary=json.loads(methods.value.path().read_text())
    assert summary['source']=='finger' and 77<summary['bpm']<85
    assert summary['advanced']['audit']['review']['model']=='BUT-RGB-HR-v1'
    assert summary['channel']=='G' and not summary['separation']['ica']
    assert summary['metrics']['agi']['value'] is None
    assert summary['harmonics']['rows'][0]['cn'] is not None
    click('fingerReturn')
    click('fingerHarmonics')
    h=report['harmonics']
    assert h['kind']=='optical' and h['channel']=='G' and not h['reason'],h['reason']
    assert 78<h['bpm']<84 and len(h['beats'])>10
    assert page.inner_text('#haSource')=='Fingertip · G'
    assert page.locator('#haRows button:enabled').count()==sum(x['cn_pct'] is not None for x in h['orders'])
    page.locator('#haRows button').nth(1).click()
    assert 'Kidney' in page.inner_text('#haName')
    page.locator('#haBeat').press('Home')
    assert page.inner_text('#haPoint').startswith('#'+str(h['beats'][0]['index'])+' ')
    # Simulate a 2.7 file, with only its original RGB frames and metadata.
    del report['harmonics']
    report['ppg']=[]
    page.locator('#haFile').set_input_files({'name':'old.json','mimeType':'application/json',
                                            'buffer':json.dumps(report).encode()})
    page.wait_for_selector('#haSource:has-text("Fingertip file")')
    with page.expect_download() as saved:
        click('haJSON')
    imported=json.loads(saved.value.path().read_text())
    assert h['orders']==imported['orders'] and h['beats']==imported['beats']
    click('fingerLoad')
    assert page.inner_text('#haSource')=='Fingertip · G'
    click('fingerReturn')
    click('fingerLive')
    assert page.inner_text('#liveE')=='—' and 'clipped' in page.inner_text('#liveFingerNote')
    click('goPigment')
    assert page.is_disabled('#photoCSV') and page.is_visible('#photoFinger')
    assert 'clipped' in page.inner_text('#photoFingerNote')
    click('goLab')
    page.wait_for_selector('#labStats .lab-stat')
    assert 'Fingertip' in page.inner_text('#labSource')
    page.locator('#labTabs button').nth(4).click()
    assert 'clipped' in page.inner_text('#labPanels')
    click('fingerReturn')
    click('fingerCompare')
    assert page.input_value('#pgB')=='finger'
    assert page.locator('#pgAlert').is_hidden()
    click('goPulse')
    click('goFinger')
    click('fingerAgain')
    idle()
    assert page.inner_text('#fingerRate')=='—'
    assert not page.is_visible('#fingerExperience')
    assert not page.is_visible('#fingerColors')
    assert not errors,errors
    print('Camera and torch lifecycle, timed 81 BPM synthetic stream, loss, language, exports and waveform comparison passed')

def check_colour(page, long=False):
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:print(m.text) if m.type=='error' else None)
    page.add_init_script(MOCK)
    page.goto(URL+'?lang=zh-Hant#finger')
    page.set_default_timeout(7000)
    def click(name):
        page.locator('#'+name).click()
    def snap(name):
        if os.getenv('PP_TEST_IMAGES'):
            page.screenshot(path=Path(os.getenv('PP_TEST_IMAGES'))/(name+'.png'),full_page=True)
    def check():
        assert not errors,errors
        assert page.evaluate("sim.live===0 && sim.toggles.length===0")
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    page.evaluate("sim.color='colour'")
    click('fingerLong' if long else 'fingerAmbient')
    deadline=time.monotonic()+15
    while not page.evaluate("document.querySelector('#fingerProgress').value>2 && !document.querySelector('#fingerColors').hidden"):
        if time.monotonic()>deadline:
            raise AssertionError(page.inner_text('#fingerPage'))
        page.wait_for_timeout(100)
    assert page.inner_text('#fingerEI')!='—'
    assert page.is_visible('#fingerColors')
    assert page.evaluate('sim.toggles.length===0')
    page.wait_for_selector('#fingerExports:visible',timeout=94000 if long else 31000)
    check()
    ei,mi=[page.inner_text('#finger'+idx) for idx in ('EI','MI')]
    assert float(ei)>0 and float(mi)>0
    assert page.is_visible('#fingerExperience .ex-work')
    assert page.inner_text('#fingerSpan')==('60 s' if long else '15 s')
    snap('colour-zh')
    page.locator('#fingerReplay summary').click()
    page.locator('#fingerScrub').press('ArrowRight')
    assert float(page.inner_text('#fingerMoment').split()[0])>0
    click('fingerPlay')
    page.wait_for_timeout(400)
    assert float(page.inner_text('#fingerMoment').split()[0])>.2
    click('fingerPlay')
    page.locator('#fingerReplay summary').click()
    page.locator('[data-zone="diff"]').click()
    delta=page.inner_text('#fingerEI')
    assert float(delta)<0 and float(page.inner_text('#fingerMI'))>0
    with page.expect_download() as saved:
        click('fingerColorCSV')
    rows=saved.value.path().read_text().splitlines()
    # The rolling frame window can begin between two ~10 Hz color samples.
    # Require real camera timestamps shared by both exports, not a fabricated t=0.
    with page.expect_download() as saved:
        click('fingerJSON')
    record=json.loads(saved.value.path().read_text())
    times=[float(row.split(',')[1]) for row in rows[1:]]
    assert len(rows)>(360 if long else 85) and all(row.startswith('fingertip,') for row in rows[1:])
    assert 0<=times[0]<.32 and times[-1]>(59 if long else 14), (times[0],times[-1])
    assert times==[round(row['t'],6) for row in record['optical']['samples']]
    assert set(times).issubset({r[0] for r in record['channels']['samples']})
    assert not record['harmonics']['reason'], (record['harmonics']['reason'],record['camera_fps'])
    click('goLive')
    assert page.is_visible('#liveFinger') and page.is_hidden('#livePause')
    assert page.inner_text('#liveE')==ei and page.inner_text('#liveM')==mi
    page.locator('[data-view="diff"]').click()
    assert page.inner_text('#liveE')==delta
    with page.expect_download() as saved:
        click('liveCsv')
    assert rows==saved.value.path().read_text().splitlines()
    snap('colour-live')
    page.locator('#liveRadius').press('ArrowLeft')
    assert page.inner_text('#liveE')==delta
    page.locator('#liveCanvas').press('ArrowLeft')
    assert page.inner_text('#liveE')==delta
    check()
    click('goPigment')
    assert page.is_visible('#photoFinger') and not page.is_disabled('#photoCSV')
    assert float(page.inner_text('#scoreE'))<0 and float(page.inner_text('#scoreM'))>0
    page.locator('#photoMoment').press('Home')
    assert page.inner_text('#photoMomentLabel')=='0.00 s'
    snap('colour-photo')
    check()
    click('goSync')
    assert page.locator('#syncRates strong').count()==4
    assert page.locator('#syncTable tbody tr').count()==6
    assert '指尖' in page.inner_text('#syncSource')
    assert all(abs(float(v)-81)<2 for v in page.locator('#syncRates strong').all_text_contents())
    snap('colour-sync')
    check()
    click('goPpg')
    assert page.input_value('#pgB')=='finger'
    assert page.locator('#pgA option[value^=sync_]').count()==4
    click('goLab')
    page.wait_for_selector('#labStats .lab-stat')
    assert '指尖' in page.inner_text('#labSource') and page.is_hidden('#labSite')
    snap('colour-lab')
    click('language')
    import re
    for i in range(6):
        page.locator('#labTabs button').nth(i).click()
        page.wait_for_timeout(100)
        leftovers=re.findall(r'[\u4e00-\u9fff]+',page.inner_text('#labPage'))
        assert not leftovers,(i,leftovers)
        if i==4: assert 'PCA' in page.inner_text('#labPanels')
        check()
    page.select_option('#labWindow','0')
    page.wait_for_selector('#labView:visible')
    assert 'Fingertip' in page.inner_text('#labSource')
    page.select_option('#labExport','json')
    with page.expect_download() as saved:
        click('labDownload')
    report=json.loads(saved.value.path().read_text())
    assert report['source']=='fingertip' and report['selected']==0 and 'grid' not in report
    assert report['harmonics']['duration_s']<=12.001
    click('labHarmonics')
    assert page.inner_text('#haSource').startswith('Fingertip')
    assert page.locator('#haRows button:enabled').count()>0
    assert int(page.inner_text('#haBeats').split('/')[0])>=(50 if long else 12)
    click('language')
    page.locator('#haRows button').nth(1).click()
    page.wait_for_timeout(250)
    assert page.locator('#haRows [aria-pressed=true]').count()==1
    snap('harmonics')
    click('language')
    click('fingerReturn')
    snap('colour-en')
    click('fingerLive')
    click('liveDemo')
    page.wait_for_selector('#liveFinger',state='hidden')
    assert not page.is_disabled('#liveMask') and page.is_checked('#liveMask')
    click('fingerLoad')
    assert page.inner_text('#liveE')==ei
    click('fingerReturn')
    click('fingerAgain')
    idle=page.is_visible('#fingerStart')
    assert idle and page.is_hidden('#fingerColors') and page.is_hidden('#fingerExperience')
    click('fingerBack')
    click('goHarmonics')
    assert page.inner_text('#haSource')=='Simulated pressure' and page.is_hidden('#fingerLink')
    click('goPpg')
    assert page.locator('#pgB option[value=finger]').count()==0
    assert page.locator('#pgA option[value^=sync_]').count()==0
    click('goLive')
    assert page.is_hidden('#liveFinger') and page.is_hidden('#fingerLink')
    check()
    print('Ambient camera · colour history, maps, all six lab tabs, sync, waveform, exports and reset passed')


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('PP_CHROMIUM'))
        try:
            run(browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True))
            check_colour(browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True),
                         long=bool(os.getenv('PP_LONG_CAPTURE')))
        finally:
            browser.close()
