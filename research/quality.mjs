import {createInterface} from 'node:readline'
import {assess} from '../dist/checks.js'
import {morphology} from '../dist/methods.js'
for await(const line of createInterface({input:process.stdin})){
  const row=JSON.parse(line),x=Float64Array.from(row)
  const a=assess(x)
  const direct=morphology({x,fs:30})
  console.log(JSON.stringify({v:a?.features,hr:a?.bpm,direct:direct.bpm}))
}
