import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {english} from '../dist/en.js'
import {bindLanguage,resolveLanguage,translate,localize} from '../dist/i18n.js'
import {pulseNote,photoNote,seriesNote} from '../dist/interpret.js'
import {sites} from '../dist/sites.js'
import {experience} from '../dist/experience.js'
import {syncDemo,syncStudy,syncCSV} from '../dist/sync.js'
import {csvField} from '../dist/csv.js'
import {landmarks,examples} from '../dist/ppg.js'

const han=/\p{Script=Han}/u
const en=s=>translate(s,'en')
const index=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8')
const check=s=>assert.doesNotMatch(en(s),han,s)
for(const [,attr,body] of index.matchAll(/(?:aria-label|alt|placeholder|content|title)="([^"]+)"|>([^<>]+)</g)){
  check(attr||body)
}
for(const [key,translation] of Object.entries(english)){
  assert.equal(en(key),translation)
  assert.equal(translate(key,'zh-Hant'),key)
  assert.ok(translation&&!han.test(translation))
}
for(const [name,,tip] of Object.values(sites)){
  check('本機影片 · '+name)
  check(tip+' 匯入後可調整位置。')
}
for(const item of [...landmarks,...examples])for(const v of Object.values(item))if(typeof v==='string')check(v)
assert.equal(resolveLanguage('en','zh-Hant','zh-TW'),'en')
assert.equal(resolveLanguage('zh-Hant','en','en-US'),'zh-Hant')
assert.equal(resolveLanguage(null,'en','zh-TW'),'en')
assert.equal(resolveLanguage('other',null,'en-GB'),'en')
assert.equal(resolveLanguage(null,null,'fr'),'zh-Hant')
assert.equal(en('較參考值 86 低 12 BPM'),'12 BPM below the 86 BPM reference')
assert.equal(en('ECG S 波'),'ECG S wave')
assert.equal(en('PPG S 收縮峰'),'PPG S Systolic peak')
assert.equal(en('A、B 區訊號不足'),'Weak signal in A and B')
assert.equal(en('第 4 列需有時間和振幅兩個數字。'),'Row 4 must contain two numbers for time and amplitude.')
assert.equal(csvField('a "quote", b'),'"a ""quote"", b"')
const pulse=pulseNote({bpm:74,quality:'良好',zones:5,stats:{early:73,late:74,agree:4}})
const h={fraction:.8,ei:1,mi:2}
const photo=photoNote({a:h,b:h,ei:0,mi:-2,light:.2,ok:true},'影格 12 s',[[1],[2]],.03,true,200,200)
const live=seriesNote(Array.from({length:101},(_,i)=>({t:i/10,diff:[i,-i],state:'ok'})),'diff','本機影片',10)
const study=syncStudy(syncDemo(),'simulation',false)
const data={pulse,photo,live,study,card:experience({})}
const raw=JSON.stringify(data)
const sample={nodeType:3,data:'開啟相機'}
const root={nodeType:1,matches:()=>false,childNodes:[sample],attrs:{'aria-label':'匯出'},
  hasAttribute(k){return k in this.attrs},getAttribute(k){return this.attrs[k]},setAttribute(k,v){this.attrs[k]=v}}
let observe
class Observer{constructor(cb){observe=cb}observe(){}disconnect(){}}
const switchTo=bindLanguage({documentElement:root},Observer)
switchTo('en')
assert.equal(root.lang,'en')
assert.equal(sample.data,'Open camera')
assert.equal(root.attrs['aria-label'],'Export')
sample.data='已暫停'
root.attrs['aria-label']='使用說明'
observe([{type:'characterData',target:sample},{type:'attributes',target:root,attributeName:'aria-label'}])
assert.equal(sample.data,'Paused')
assert.equal(root.attrs['aria-label'],'Help')
const added={nodeType:3,data:'手掌示範'}
root.childNodes.push(added)
observe([{type:'childList',addedNodes:[added]}])
assert.equal(added.data,'Palm demo')
const report=JSON.stringify(data,localize)
assert.doesNotMatch(report,han)
assert.equal(JSON.parse(report).pulse.metrics.bpm,74)
assert.equal(JSON.parse(report).card.rrNote.evaluated,false)
assert.equal(JSON.stringify(data),raw)
assert.doesNotMatch(syncCSV(study,'pairs',translate),han)
assert.equal(syncCSV(study,'waves',translate),syncCSV(study,'waves'))
switchTo('zh-Hant')
assert.equal(root.attrs['aria-label'],'使用說明')
assert.equal(sample.data,'已暫停')
assert.equal(added.data,'手掌示範')
assert.equal(JSON.stringify(data,localize),raw)
console.log('Bilingual UI, language selection, dynamic output and exports passed')
