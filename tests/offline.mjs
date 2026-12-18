import {strict as assert} from 'node:assert'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Script} from 'node:vm'
import {extract} from '../dist/rppg.js'
import {pulseNote,photoNote,seriesNote} from '../dist/interpret.js'

const root=mkdtempSync(join(tmpdir(),'palmpulse-test-'))
try{
  function build(){
    const dest=join(root,'PalmPulse-Offline.html')
    execFileSync(process.execPath,['offline/build.mjs',dest])
    return readFileSync(dest,'utf8')
  }
  const html=build()
  assert.equal(html===build(),true,'Bundling must be deterministic')
  const codes=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g))
  assert.equal(codes.length,1)
  const code=codes[0][1]
  new Script(code)
  // Run the actual worker embedded in the standalone build, including all its imports.
  const start=code.indexOf('new Blob(["(()=>{')
  assert.notEqual(start,-1)
  const literal=code.slice(start+10,code.indexOf("],{type:'text/javascript'}",start))
  const worker=JSON.parse(literal)
  let output
  const self={postMessage:data=>{output=data}}
  new Script(worker).runInNewContext({self})
  const px=new Uint8ClampedArray(80*80*4)
  for(let y=10;y<70;y++)for(let x=15;x<65;x++)px.set([190,132,110,255],4*(x+80*y))
  self.onmessage({data:{template:extract(px,80,80,0),pick:-1}})
  assert.equal(output.format,'PalmPulse 2')
  assert.equal(output.accepted,33)
  assert.equal(output.bpm,74)
  assert.equal(output.experience.rate.deltaBpm,-12)
  assert.equal(output.target.site,'palm')
  assert.ok(html.includes('id="pulseSite"')&&html.includes('id="labSite"')&&html.includes('id="pickSite"'))
  assert.ok(html.includes('.site-preview{'))
  for(const id of ['goHarmonics','harmonicsPage','fingerHarmonics','labHarmonics','haRows','haWave','haBeat']){
    assert.equal(html.split('id="'+id+'"').length,2,'Expected one '+id)
  }
  assert.ok(html.includes('modules["harmonics.js"]')&&html.includes('modules["harmonics-ui.js"]'))
  for(const id of ['goFinger','fingerPage','fingerFeed','fingerStart','fingerHelp','fingerTrace','fingerStop','fingerCompare']){
    assert.equal(html.split('id="'+id+'"').length,2,'Expected one '+id)
  }
  assert.ok(html.includes('modules["contact-camera.js"]')&&html.includes('.fg-grid{'))
  for(const id of ['goSync','syncPage','syncPlot','syncBoxes','syncRun','syncSave']){
    assert.ok(html.includes('id="'+id+'"'))
  }
  assert.ok(html.includes('PalmPulse Sync 1'))
  for(const id of ['goPpg','ppgPage','ppgHelp','pgDiagram','pgIntervals','pgLetters','pgDefinition','pgChart','pgA','pgB','pgPoints','pgExamples','ppgImport','ppgSave']){
    assert.equal(html.split('id="'+id+'"').length,2,'Expected one '+id)
  }
  assert.ok(html.includes('10.1088/1361-6579/ad33a2'))
  assert.ok(html.includes('modules["ppg-ui.js"]')&&html.includes('.pg-layout{'))
  assert.equal(output.experience.pulseST.manual,null)
  assert.equal(output.experience.rrNote.evaluated,false)
  for(const id of ['pulseExperience','labExperience'])assert.ok(html.includes('id="'+id+'"'))
  const css=Array.from(html.matchAll(/<style>([\s\S]*?)<\/style>/g),m=>m[1]).join('\n')
  assert.ok(css.includes('.experience canvas{')&&css.includes('.ex-columns{grid-template-columns:minmax(0,1fr)'))
  assert.doesNotMatch(css,/^\s*(?:import|export)\s/m)
  assert.ok(output.pulse.resp.rpm>12&&output.pulse.resp.rpm<14)
  const digest=createHash('sha256').update(code).digest('base64')
  assert.ok(html.includes("script-src 'sha256-"+digest+"'"))
  assert.ok(html.includes("default-src 'none'; connect-src 'none'"))
  assert.ok(html.includes('離線單機版'))
  assert.ok(html.includes('data:image/webp;base64,'))
  assert.ok(!/(?:src|href)="(?!data:)|@import\s|url\(\s*["']?https?:/i.test(html))
  assert.ok(!/\b(fetch|WebSocket|XMLHttpRequest|EventSource|sendBeacon|import)\s*\(/.test(code))
  for(const id of ['pulseNote','photoNote','liveNote'])assert.ok(html.includes('id="'+id+'"'))
}finally{rmSync(root,{recursive:true,force:true})}
assert.equal(pulseNote({demo:true}).flag,'demo')
assert.equal(pulseNote({code:'light',target:{label:'額頭'}}).source,'本機影片 · 額頭')
assert.equal(pulseNote({code:'light',reason:'背景閃爍',bpm:null}).metrics.bpm,null)
const p=pulseNote({bpm:74,quality:'良好',zones:5,stats:{early:73,late:74,agree:4}})
assert.equal(p.metrics.agree,4)
assert.equal(p.metrics.hz,1.2333)
const a={fraction:.9,ei:12,mi:30},b={fraction:.89,ei:10,mi:32}
const photo=extra=>photoNote({a,b,ok:true,ei:2,mi:-2,light:.1,...extra},'本機照片',[[.4,.4],[.6,.6]],.035,true,256,256)
assert.match(photo({}).detail,/泛紅指數高 2.00，暗度指數低 2.00/)
assert.equal(photo({overlap:true}).metrics.delta_ei,null)
assert.equal(photo({ok:false}).flag,'warn')
assert.equal(photo({notice:'影響'}).flag,'attention')
const rows=Array.from({length:101},(_,i)=>({t:i/10,a:[5,2],b:[4,1],diff:[i,-i],state:'ok'}))
const trend=(data,stale=false,view='diff')=>seriesNote(data,view,'本機影片',10,stale)
assert.equal(trend([]).flag,'wait')
assert.equal(trend(rows,true).flag,'wait')
assert.equal(trend(rows.slice(0,29)).flag,'wait')
assert.equal(trend(rows).metrics.ei_change,80)
assert.equal(trend(rows).metrics.mi_change,-80)
assert.equal(trend(rows.filter((_,i)=>i<41||i>49)).flag,'warn')
assert.equal(trend(rows.map((r,i)=>i%3?r:{...r,diff:[null,null]})).flag,'warn')
rows[50].state='lighting'
assert.equal(trend(rows).flag,'attention')
assert.equal(trend(rows).metrics.ei_change,null)
assert.equal(trend(rows,false,'a').metrics.ei_change,0)
rows.at(-1).diff=[null,null]
assert.equal(trend(rows).flag,'warn')
console.log('Standalone build, CSP, pulse, photo and trend readouts passed')
