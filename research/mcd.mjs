import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {analyze} from '../dist/rppg.js'
import {compareClip} from '../dist/trial.js'

const [folder,reference,phase]=process.argv.slice(2)
const ref=JSON.parse(readFileSync(reference))
const rows=[]
for(let i=1;i<=20;i++){
  if(phase==='dev'?i>4:i<=4)continue
  const subject='S'+String(i).padStart(2,'0')
  for(const view of ['front','left','right'])for(const state of ['before','after']){
    const id=[subject,view,state].join('_')
    const d=JSON.parse(gunzipSync(readFileSync(join(folder,id+'.json.gz'))))
    if(d.id!==id||d.source!=='bf59b3cd1414c2a510d83c3125f16bb87d469ebb'||ref[id]?.length!==3)throw Error('Source mismatch '+id)
    const frames=d.frames.map(([cx,cy,light,cover,bg,bgLight,...s],k)=>({
      W:36,H:27,cx,cy,cover,light,bg:bg??NaN,bgLight:bgLight??NaN,time:d.times[k],
      weights:s.slice(0,5),zones:s.slice(5)
    }))
    const original=analyze(frames,30,false)
    const windows=compareClip(original)
    windows.forEach((w,k)=>rows.push({...w,subject,view,state,reference:ref[id][k]}))
  }
}
console.log(JSON.stringify(rows))
