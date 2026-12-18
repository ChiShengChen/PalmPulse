import {strict as assert} from 'node:assert'
import {experience} from '../dist/experience.js'

// Exercise pointer and keyboard callbacks without browser or canvas dependencies.
const noop=()=>{}
const ctx=new Proxy({createLinearGradient:()=>({addColorStop:noop})},{get:(obj,k)=>obj[k]??noop})
const widget=()=>({classList:{add:noop,toggle:noop},setAttribute:noop,style:{setProperty:noop},
  clientWidth:752,clientHeight:154,getContext:()=>ctx,getBoundingClientRect(){return {left:0,width:this.clientWidth}}})
globalThis.document={createElement:widget,querySelectorAll:()=>[]}
globalThis.ResizeObserver=class {observe(){}}
globalThis.devicePixelRatio=1
const {experienceUI}=await import('../dist/experience-ui.js')
const {demoData}=await import('../dist/visuals.js')
const nodes=new Map()
const get=q=>{
  if(!nodes.has(q))nodes.set(q,widget())
  return nodes.get(q)
}
const host={...widget(),querySelector:get},update=experienceUI(host)
const canvas=get('canvas'),slider=get('input')
const key=key=>canvas.onkeydown({key,preventDefault:noop,stopPropagation:noop})
const point=i=>canvas.onclick({clientX:16+(canvas.clientWidth-32)*i/72})
const r=demoData()
for(const width of [752,304]){
  canvas.clientWidth=width
  const card=experience(r,'recording')
  update(card,r.signal)
  assert.match(get('.ex-source').textContent,/合成示範/)
  assert.match(get('.ex-diff').textContent,/低 12 BPM/)
  point(72)
  assert.match(get('.ex-position').textContent,/末格/)
  point(8);point(6)
  assert.match(get('.ex-position').textContent,/晚於 S/)
  point(20)
  assert.equal(get('.ex-dt').textContent,'約 400 ms')
  assert.equal(card.pulseST.manual.durationMs,400)
  assert.equal(slider.disabled,true)
  get('.ex-clear').onclick()
  assert.equal(card.pulseST.manual,null)
  assert.equal(slider.disabled,false)
  get('.ex-next').onclick()
  key('ArrowRight');key('Enter')
  for(let i=0;i<9;i++)key('ArrowRight')
  key('Enter')
  assert.equal(card.pulseST.manual.sIndex,37)
  assert.equal(card.pulseST.manual.durationMs,300)
  const failed=experience({...r,code:'motion'},'recording')
  update(failed,r.signal)
  assert.equal(get('.ex-work').hidden,true)
  assert.equal(get('.ex-state').textContent,'未判讀')
  assert.equal(get('.ex-dt').textContent,'— ms')
  assert.equal(failed.pulseST.manual,null)
  update(null)
  assert.equal(host.hidden,true)
}
console.log('Experience UI callbacks · pointer, keyboard, navigation, reset and rejection passed')
