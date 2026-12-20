/* Read only resized RGBA frames. Never store source images or contact signals here. */
import {extract} from '../dist/rppg.js'
import {once} from 'node:events'
const size=180*135*4,frame=Buffer.alloc(size)
let filled=0
for await(const chunk of process.stdin){
  for(let i=0;i<chunk.length;){
    const count=Math.min(size-filled,chunk.length-i)
    chunk.copy(frame,filled,i,i+count)
    filled+=count;i+=count
    if(filled!==size)continue
    const f=extract(frame,180,135,0)
    const row=[f.cx,f.cy,f.light,f.cover,f.bg,f.bgLight,...f.weights,...f.zones]
    if(!process.stdout.write(JSON.stringify(row)+'\n'))await once(process.stdout,'drain')
    filled=0
  }
}
if(filled)throw Error('Incomplete RGBA frame')
