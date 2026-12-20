// Controlled post-extraction signals. No human recordings or demographic labels.
import {analyze} from '../dist/rppg.js'
import {compareClip} from '../dist/trial.js'
import {metrics} from '../dist/trial-stats.js'
import {pathToFileURL} from 'node:url'
const styles=['clean','dim','slip','noise','irregular','flicker','movement','flat','noiseOnly']
export function stimulus(kind,bpm,seed,fs=30){
  const frames=[],tau=Math.PI*2
  const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296-.5)
  const nullPulse=['flicker','movement','flat','noiseOnly'].includes(kind)
  for(let i=0;i<fs*10;i++){
    if(kind==='irregular'&&i%4===2)continue
    const time=(i+(kind==='irregular'&&i>0?.3*rnd():0))/fs
    const a=time*tau*bpm/60
    const h=Math.sin(a),motion=kind==='movement',flicker=kind==='flicker'
    const zones=new Float64Array(15),weights=[1800,2100,2100,2100,2100]
    for(let z=0;z<5;z++){
      const ph=a+.10*z
      const target=nullPulse?0:.003*(Math.sin(ph)+.18*Math.sin(2*ph))
      const disturbance=kind==='slip'&&z<2?.016*Math.sin(tau*(bpm<105?139:67)*time/60+z):0
      const sigma=kind==='flat'?0:kind==='noise'||kind==='noiseOnly'?.018:kind==='dim'?.009:.0015
      const d=target+disturbance+(motion||flicker?.006*h:0)
      for(let j=0;j<3;j++)zones[3*z+j]=[182,126,101][j]*(kind==='dim'?.32:1)*
        (1+[.22,1,.38][j]*d+sigma*rnd())
    }
    frames.push({time,W:36,H:27,zones,weights,cover:.4,light:kind==='dim'?39:130,
      cx:18+(motion?.34*h:0),cy:13,bg:0,bgLight:4+(flicker?.012*h:0)})
  }
  return {...compareClip(analyze(frames,10,false))[0],reference:nullPulse?null:bpm}
}
export function stressTest(){
  const output={}
  for(const kind of styles){
    const test=[]
    for(const bpm of [54,74,96,128])for(const fs of [24,30])for(let j=0;j<4;j++){
      test.push(stimulus(kind,bpm,3155+j*271+fs*11+bpm,fs))
    }
    const result=k=>{
      const a=metrics(test,k)
      if(!a.eligible)return {falseReports:test.filter(w=>Number.isFinite(w[k])).length}
      return {accepted:a.accepted,hit:a.hit,mae:a.mae}
    }
    output[kind]={n:test.length,v6:result('video_v6'),v7:result('v7')}
  }
  return output
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(stressTest(),null,2))
