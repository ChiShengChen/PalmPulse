import {createInterface} from 'node:readline'
import {hilbertMaps,wavelets,avg,sd,zscore} from '../dist/spectral.js'
import {model} from '../dist/gains.js'
import {harmonicsPlus} from '../dist/compare.js'
import {morphology} from '../dist/methods.js'
function unit(x){
  const s=Math.sqrt(x.reduce((a,b)=>a+b*b,0))
  return x.map(v=>v/(s||1))
}
// Power marginals with no label, target rate or externally specified carrier.
function marginals(x,gains){
  const {hhsa}=hilbertMaps(x,30,gains)
  const rows=hhsa.slice(8,51)
  const a=rows.map(row=>Math.sqrt(avg(row)))
  const b=rows[0].map((_,i)=>Math.sqrt(avg(rows.map(row=>row[i]))))
  return unit([...a,...b])
}
for await(const line of createInterface({input:process.stdin})){
  const x=Float64Array.from(JSON.parse(line))
  const m=morphology({x,fs:30})
  const h=harmonicsPlus(m,{}).rows
  const y=zscore(m.guide)
  const ratio=h.slice(1,2).flatMap(r=>[r.ratio,r.cv/100])
  if(ratio.length!==2)throw Error('Insufficient harmonic orders')
  const cwt=wavelets(y,30).cwt
  const morlet=unit(cwt.flatMap(row=>[Math.sqrt(avg(row)),Math.sqrt(sd(row))]))
  const result={ratios:ratio,HHSA:marginals(y,[1,1]),neural:marginals(y,model.gains),Morlet:morlet}
  console.log(JSON.stringify(result))
}
