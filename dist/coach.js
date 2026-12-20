import {alignment} from './palm-capture.js'
import {extract} from './rppg.js'
import {assessScene} from './studio-spatial.js'
import {pixelBox,sceneReference} from './sites.js'
import {locale} from './i18n.js'

const hints={
  dark:['太暗，增加均勻照明','Too dark. Use even light.'],
  bright:['過曝，避開強光或反光','Clipping. Avoid direct light.'],
  small:['放大取樣範圍，讓手掌更靠近鏡頭','Move closer or enlarge the skin patch.'],
  center:['把取樣部位移到框中央','Center the region in the frame.'],
  reference:['保留一圈背景供光線比對','Leave background visible for light checks.'],
  motion:['畫面移動，請固定手機和手腕','Support the phone and wrist.'],
  light:['亮度不穩，換用穩定光源','Light varies. Try steady lighting.'],
  waiting:['正在檢查連續兩秒畫面','Checking for two steady seconds'],
  ready:['構圖穩定','Framing steady']
}
export function cameraCoach(video,target,start,active){
  const root=document.getElementById('coach'),line=root.querySelector('output'),auto=root.querySelector('input')
  const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true})
  c.width=150;c.height=110
  let history=[],last=-1,current=null,timer
  const label=()=>locale()==='en'?1:0
  function sample(rect,t){
    g.drawImage(video,...rect,0,0,150,110)
    const px=g.getImageData(0,0,150,110).data,frame=extract(px,150,110,t)
    let n=0
    for(let i=0;i<px.length;i+=4)if(px[i]>=252||px[i+1]>=252||px[i+2]>=252)n++
    frame.clipped=n/16500
    return frame
  }
  function stop(){
    clearInterval(timer);history=[];root.hidden=true;auto.checked=false;line.textContent=''
  }
  function tick(){
    if(!active()){stop();return}
    if(video.readyState<2||document.hidden||document.getElementById('pickSite').open){history=[];return}
    const t=video.currentTime,box=target()
    if(t===last)return
    if(current!==box||last>t||t-last>.5)history=[]
    current=box;last=t
    const w=video.videoWidth,h=video.videoHeight,frame=sample(pixelBox(box,w,h),t)
    if(box.roi)sceneReference(frame,sample([0,0,w,h],t),box)
    history.push(frame);history=history.filter(x=>t-x.time<2.5)
    const d=assessScene(history),en=label()
    const region=en?['Center','Upper left','Upper right','Lower left','Lower right']:['中央','左上','右上','左下','右下']
    line.textContent=hints[d.reason][en]+' · '+(en?'Skin ':'膚色 ')+Math.round(100*d.cover)+'%'+(d.best==null?'':' · '+(en?'Stable area ':'建議區域 ')+region[d.best])
    alignment(frame,video,box,d)
    root.dataset.ready=String(d.reason==='ready')
    if(d.reason==='ready'&&auto.checked){stop();start()}
  }
  root.hidden=false;line.textContent=hints.waiting[label()]
  timer=setInterval(()=>{try{tick()}catch{stop()}},113)
  return stop
}
