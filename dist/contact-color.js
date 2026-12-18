// Only the accepted continuous segment is kept in memory. The full camera
// frame never leaves the video element. Keep tile means at the camera rate
// and a 64 × 64 colour sample at ~10 Hz for moving the two inspection areas.
import {fields} from './pigment.js'
import {sampleFrame} from './live-analysis.js'

export const cropSize=64
export const tileCount=8
export const fingerPoints=()=>[[.3,.5],[.7,.5]]
export const fingerRadius=.1
export const colorLimit='指尖透光會受燈光、接觸壓力與曝光影響。EI、MI 僅供比較同次量測的相對色變，無法換算色素濃度。'
export const colorWarning='紅光飽和或有效像素不足。可改用環境光重測，脈波仍可獨立分析。'

export function colorReader(){
  let buffer
  return (pixels,t,points=fingerPoints(),radius=fingerRadius)=>{
    // A covered lens is red, outside the ordinary skin mask. Retain the
    // standard exposure, clipping, coverage and overlap checks.
    buffer=fields(pixels,cropSize,cropSize,false,buffer)
    return sampleFrame(buffer,points,radius,t,false)
  }
}

export function captureFeatures(){
  const measure=colorReader()
  let previous=-Infinity
  return (frame,pixels,first)=>{
    const grid=new Float32Array(tileCount*tileCount*3),ok=new Uint8Array(grid.length)
    const side=cropSize/tileCount,n=side*side
    for(let y=0,i=0;y<cropSize;y++)for(let x=0;x<cropSize;x++,i+=4){
      const p=3*(Math.floor(y/side)*tileCount+Math.floor(x/side))
      for(let k=0;k<3;k++){
        const v=pixels[i+k]
        grid[p+k]+=v
        if(v>=5&&v<251)ok[p+k]++
      }
    }
    for(let i=0;i<grid.length;i++)grid[i]=ok[i]>=.6*n?grid[i]/n:NaN
    frame.grid=grid
    if(first||frame.time-previous>=.095){
      previous=frame.time
      frame.color={pixels,row:measure(pixels,frame.time)}
    }
  }
}
export function colorSamples(frames){
  const samples=[]
  for(const {color,time} of frames)if(color)samples.push({pixels:color.pixels,row:{...color.row,t:time-frames[0].time}})
  return samples
}
export function bestColor(samples){
  const score=s=>Number(s.row.a[0]!=null)+Number(s.row.b[0]!=null)
  return samples.reduce((best,s)=>score(s)>=score(best)?s:best)
}
export function colorCanvas(sample){
  const c=document.createElement('canvas')
  c.width=c.height=cropSize
  c.getContext('2d').putImageData(new ImageData(sample.pixels,cropSize,cropSize),0,0)
  return c
}
