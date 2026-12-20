// Non-commercial research only. Source data not distributed.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {uniform,pos,band,robust,spectrum} from '../dist/rppg.js'
const buf=readFileSync(process.argv[2])
if(createHash('sha256').update(buf).digest('hex')!=='57aa1b510ba1f7d4c8dfc257d301a5a25a17890238ce0d444941688619f56bee')throw Error('Thenar data version')
const a=buf.toString().trim().split(/\r?\n/).slice(1).map(line=>{
  const [time,...x]=line.split(',').map(Number)
  return {time,x}
})
if(a.some((f,i)=>i&&f.time<=a[i-1].time||!f.x.every(Number.isFinite)))throw Error('Invalid trace')
const rates=[],agree={green:0,nir:0,naive:0}
for(let start=0;start<120;start+=10){
  const rows=a.filter(v=>v.time>=start&&v.time<start+10)
  const fs=(rows.length-1)/(rows.at(-1).time-rows[0].time)
  rates.push(fs)
  const x=[0,1,2,3].map(i=>uniform(rows,rows.length,f=>f.x[i]))
  const peak=y=>spectrum(robust(band(y,fs)),fs).bpm
  const estimate=peak(pos(x,fs))
  const peaks={green:peak(x[1]),nir:peak(x[3]),naive:spectrum(robust(band(pos([0,1,2].map(i=>Float64Array.from(rows,f=>f.x[i])),30),30)),30).bpm}
  for(const [k,v] of Object.entries(peaks))agree[k]+=Math.abs(estimate-v)<=5
}
console.log(JSON.stringify({source:'capruxel/thenar-rppg-hr-2026',frames:a.length,seconds:a.at(-1).time-a[0].time,
  windows:rates.length,effectiveHz:[Math.min(...rates),Math.max(...rates)],maxGap:Math.max(...a.slice(1).map((f,i)=>f.time-a[i].time)),
  within5OfResampledPOS:agree,reference:null},null,2))
