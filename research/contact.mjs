import {contactSegment} from '../dist/physio.js'
import {createInterface} from 'node:readline'
for await(const line of createInterface({input:process.stdin})){
  const {x,fs}=JSON.parse(line)
  console.log(JSON.stringify(contactSegment(x,fs)))
}
