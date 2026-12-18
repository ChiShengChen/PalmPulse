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
    snap('preview')
    page.evaluate("sim.color='room'")
    until("document.querySelector('#fingerRate').innerText==='—' && document.querySelector('#fingerProgress').value===0",timeout=1300)
    assert page.locator('#fingerExports').is_hidden()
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
        else:
            assert data.startswith('time_s,ppg') and len(data.splitlines())>=451
    click('fingerCompare')
    assert page.input_value('#pgB')=='finger'
    assert page.locator('#pgAlert').is_hidden()
    click('goPulse')
    click('goFinger')
    click('fingerAgain')
    idle()
    assert page.inner_text('#fingerRate')=='—'
    assert not errors,errors
    print('Camera and torch lifecycle, timed 81 BPM synthetic stream, loss, language, exports and waveform comparison passed')

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('PP_CHROMIUM'))
        try:
            run(browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True))
        finally:
            browser.close()
