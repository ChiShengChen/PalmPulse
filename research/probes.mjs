import {createInterface} from 'node:readline'
import {morphology,decimate} from '../dist/methods.js'
import {scattering,contrast} from '../dist/embedding.js'

for await(const line of createInterface({input:process.stdin})){
  const x=Float64Array.from(JSON.parse(line))
  const rows=[125,30].map(fs=>{
    const y=decimate(x,125,fs)
    const m=morphology({x:y,fs})
    if(m.reason)return null
    return {fs,bpm:m.bpm,shape:m.mean,Haar:scattering(m.mean),InfoNCE:contrast(m.mean),
      signal:fs===125?null:Array.from(y)}
  })
  console.log(JSON.stringify(rows))
}
