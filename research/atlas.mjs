import {createInterface} from 'node:readline'
import {rateStudy,morphology} from '../dist/methods.js'
import {decomposition} from '../dist/compare.js'
for await(const line of createInterface({input:process.stdin})){
  const r={x:Float64Array.from(JSON.parse(line)),fs:125}
  const m=morphology(r)
  const fits=m.reason?[]:decomposition(m.beats).fits.map(({name,fit,error,corr})=>({name,fit,error,corr}))
  console.log(JSON.stringify({rates:rateStudy(r,m),fits}))
}
