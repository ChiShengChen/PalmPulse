// Semi-synthetic image stress test. Inject real contact-waveform modulation
// in a fixed palm illustration. No video or extracted waveforms are saved.
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {createInterface} from 'node:readline'
import {extract,skin} from '../dist/rppg.js'
import {windowScore} from '../dist/physio.js'
const size=120,N=size**2,tau=2*Math.PI
const img=execFileSync('ffmpeg',['-v','error','-i',fileURLToPath(new URL('../dist/palm.webp',import.meta.url)),'-vf','scale=120:120','-f','rawvideo','-pix_fmt','rgba','-'])
const mask=Uint8Array.from({length:N},(_,i)=>+skin(img[4*i],img[4*i+1],img[4*i+2]))
function trial(input,mode,brightness=1){
  const frames=[],pixels=new Uint8ClampedArray(img)
  let state=414
  for(let i=0;i<input.length;i++){
    const t=i/24,p=.006*input[i],dx=mode==='motion'?Math.round(13*Math.sin(1.45*tau*t)):0
    const light=brightness*(mode==='flicker'?1+.04*Math.sin(tau*1.35*t):1)
    for(let k=0;k<N;k++){
      const x=(k%size)-dx,j=4*(k-dx)
      const a=x>=0&&x<size&&mask[j/4]?p:0
      state=(Math.imul(1664525,state)+1013904223)>>>0
      const d=state/2147483648-1
      pixels[4*k]=(x<0||x>=size?30:img[j])*light*(1+.25*a)+d
      pixels[4*k+1]=(x<0||x>=size?30:img[j+1])*light*(1+a)+d
      pixels[4*k+2]=(x<0||x>=size?30:img[j+2])*light*(1+.45*a)+d
    }
    frames.push(extract(pixels,size,size,t))
  }
  const {bpm,status,interval}=windowScore(frames)
  return {bpm,status,interval}
}
for await(const line of createInterface({input:process.stdin})){
  const x=JSON.parse(line)
  console.log(JSON.stringify({normal:trial(x,'normal'),dim:trial(x,'dim',.6),low:trial(x,'low',.30),
    dark:trial(x,'dark',.09),motion:trial(x,'motion'),flicker:trial(x,'flicker')}))
}
