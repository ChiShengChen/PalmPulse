// Post hoc engineering check. Arbitrary RGB patches are never skin-tone labels.
import {extract,analyze} from '../dist/rppg.js'
import {compareClip} from '../dist/trial.js'
const palette=[[58,40,32],[100,70,55],[152,106,82],[204,144,110],[236,184,157],[214,182,174]]
const gains={neutral:[1,1,1],cool:[.81,1,1.20],warm:[1.18,1,.83]}
const patch=new Uint8ClampedArray(90*90*4)
const area=Array.from({length:90*90},(_,i)=>Math.hypot(i%90-45,Math.floor(i/90)-45)<33)
function test(rgb,gain,ev){
  const frames=[]
  let seed=1987
  for(let k=0;k<240;k++){
    const t=k/24,h=.009*Math.sin(2*Math.PI*t*74/60)
    const base=rgb.map((p,c)=>p*gain[c]*ev*(1+h*[.25,1,.45][c]))
    for(let i=0;i<area.length;i++){
      for(let c=0;c<3;c++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0
        const v=area[i]?base[c]:[16,21,27][c]
        patch[i*4+c]=v+2*seed/4294967296-1
      }
      patch[i*4+3]=255
    }
    frames.push(extract(patch,90,90,t))
  }
  const r=analyze(frames,10,false)
  const w=compareClip(r)[0]
  return {rgb,ev,v6:w.video_v6,v7:w.v7,reason6:r.code||'ok',reason7:w.status}
}
const report={}
for(const [name,gain] of Object.entries(gains)){
  report[name]=[.5,1,1.5].map(ev=>{
    const rows=palette.map(rgb=>test(rgb,gain,ev))
    const stat=k=>({hits:rows.filter(r=>Number.isFinite(r[k])&&Math.abs(r[k]-74)<=5).length,
      reported:rows.filter(r=>Number.isFinite(r[k])).length})
    return {ev,samples:rows.length,v6:stat('v6'),v7:stat('v7'),rows}
  })
}
console.log(JSON.stringify(report,null,2))
