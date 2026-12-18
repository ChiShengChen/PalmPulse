// Labels never enter the feature extractor or inference step.
import {createInterface} from 'node:readline'
import {channelCandidates,chooseChannel} from '../dist/channel-features.js'
import {morphology} from '../dist/methods.js'
let models
for await(const line of createInterface({input:process.stdin})){
  const input=JSON.parse(line)
  if(input.models){models=input.models;console.log('true');continue}
  if(input.rgb){
    const rgb=input.rgb.map(x=>Float64Array.from(x))
    const candidates=channelCandidates(rgb)
    const shape=morphology({x:rgb[0],fs:30})
    console.log(JSON.stringify({candidates,morphology:shape.bpm??null}))
  }else{
    const runs=models.map(model=>chooseChannel(input.candidates,model))
    console.log(JSON.stringify(runs))
  }
}
