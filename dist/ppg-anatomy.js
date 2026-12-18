// Authored teaching diagram only. Its input is the synthetic double-peaked
// profile. No recording, estimated rate or video timestamps enter this module.
import {landmarks} from './ppg.js'
import {sample} from './rppg.js'
import {context,line,dot} from './ppg-chart.js'

const purple='#c0a4ff',mint='#54e8cc',amber='#ffbf78'
const ecg='ECG · 心電圖',ppg='PPG · 光學脈波'
const pStart=-.26,qStart=-.055,jPoint=.065,tStart=.19,tEnd=.46,foot=.245
// Coordinates are arbitrary fractions of an illustrated cycle, relative to R.
const points=[
  [pStart,0],[-.19,.17],[-.12,0],[qStart,0],[-.028,-.13],[0,1],[.038,-.34],
  [jPoint,0],[tStart,0],[.315,.34],[tEnd,0],[1+pStart,0]
]
export function ecgShape(t){
  const phase=t-Math.floor(t-pStart)
  for(let i=1;i<points.length;i++){
    const [a,y]=points[i-1],[b,v]=points[i]
    if(phase>b)continue
    const u=(phase-a)/(b-a)
    const qrs=a>=qStart&&b<=jPoint
    return y+(v-y)*(qrs?u:u*u*(3-2*u))
  }
  return 0
}
export const letters=[
  {key:'P',at:-.19,name:'P 波',detail:'顯示心房去極化。圖中位在 QRS 波群前方，是較小的圓弧。'},
  {key:'Q',at:-.028,name:'Q 波',detail:'QRS 波群中，R 波之前最先向下的波。某些導程看不到 Q 波。'},
  {key:'R',at:0,name:'R 波',detail:'QRS 波群中第一個向上的波。相鄰兩個 R 峰的時間差稱為 R–R 間期。'},
  {key:'S',at:.038,name:'S 波',detail:'QRS 波群中，R 波之後向下的波。下軌的 S 代表光學脈波的收縮峰，兩者意義不同。'},
  {key:'T',at:.315,name:'T 波',detail:'反映心室再極化，在這張圖上是 ST 段之後的寬弧。'},
  ...landmarks.map(p=>({...p,optical:true,at:foot+p.at/100,
    detail:p.key==='S'?'這一拍的光學主峰。相同字母在心電圖中表示 R 波之後的負向波。':p.detail}))
]
export const intervals=[
  {key:'PR',label:'PR 間期',a:pStart,b:qStart,detail:'從 P 波開始到 QRS 波群開始，涵蓋心房去極化起始到心室開始去極化的時間。'},
  {key:'QRS',label:'QRS 波群',a:qStart,b:jPoint,detail:'從 QRS 開始到結束，反映心室去極化。圖中先向下到 Q，再上升到 R，接著下降到 S。'},
  {key:'ST',label:'ST 段',a:jPoint,b:tStart,detail:'從 QRS 結束的 J 點到 T 波起點。脈波筆記的 S–T 是手動量距，兩者定義不同。'},
  {key:'QT',label:'QT 間期',a:qStart,b:tEnd,detail:'從 QRS 波群開始到 T 波結束，涵蓋心室去極化和再極化。'},
  {key:'R–R',label:'R–R 間期',a:0,b:1,detail:'從這一拍的 R 峰到下一拍的 R 峰。相機取到的是光學脈波，無法直接讀取心電 R 峰。'},
  {key:'PAT',label:'PAT',a:0,b:foot,cross:true,detail:'圖中從 ECG 的 R 峰量到周邊 PPG 的起點 O。這段時間包含射血前期。實測需要同步的心電與光學訊號。'}
]
export function anatomyUI(host,profile){
  const $=id=>host.querySelector('#'+id),c=$('pgDiagram')
  const buttons=new Map()
  let selected=intervals[2]
  function button(parent,item,text,name){
    const b=document.createElement('button')
    b.textContent=text;b.setAttribute('aria-label',name)
    b.setAttribute('aria-controls','pgDefinition')
    b.onclick=()=>{
      choose(item)
      // On a phone keep the trace and its explanation in the same viewport.
      const bottom=$('pgDefinition').getBoundingClientRect().bottom
      if(bottom>window.innerHeight||c.getBoundingClientRect().top<0)
        host.scrollIntoView({block:'start'})
    }
    parent.append(b);buttons.set(item,b)
    return b
  }
  for(const p of letters){
    const b=button($('pgLetters'),p,p.key,p.optical?'PPG '+p.key+' '+p.name:'ECG '+p.name)
    b.style.setProperty('--tone',p.optical?mint:purple)
  }
  for(const i of intervals)button($('pgIntervals'),i,i.label,i.cross?'PAT 脈波到達時間':i.label)
  function choose(item){
    selected=item
    for(const [s,b] of buttons)b.setAttribute('aria-pressed',String(s===selected))
    $('pgTerm').textContent=item.cross?'PAT · 脈波到達時間':item.optical?item.key+' · '+item.name:item.label||item.name
    $('pgFamily').textContent=item.cross?'ECG → PPG':item.optical?ppg:ecg
    $('pgDefinition').textContent=item.detail
    draw()
  }
  function draw(){
    const ctx=context(c)
    if(!ctx)return
    const {g,w,h}=ctx,pad=7,span=w-2*pad,small=w<450
    const half=h/2,period=.612*span,r=pad+span*.215
    const X=t=>r+period*t,base=half*.637,gain=half*.292
    const Y=t=>base-gain*ecgShape(t)
    const optical=t=>h-42-(half-91)*sample(profile,(profile.length-1)*(t-foot-Math.floor(t-foot)))
    const lineOf=p=>p.optical?optical:Y
    // A shared illustrative clock with distinct baselines and arbitrary scales.
    for(let i=0;i<=32;i++){
      const x=pad+span*i/32
      line(g,x,0,x,h,i%4?'#152532':'#20303d')
    }
    for(let i=1;i<20;i++)line(g,pad,h*i/20,w-pad,h*i/20,i%5?'#172734':'#243747')
    line(g,pad,half,w-pad,half,'#364858')
    line(g,pad,base,w-pad,base,'#5d5377',[4,4])
    line(g,pad,h-42,w-pad,h-42,'#3b635f',[4,4])
    if(selected.label){
      const a=X(selected.a),b=X(selected.b),cross=selected.cross
      const top=cross?Y(0):5,bottom=cross?optical(foot):half-5
      const y=cross?half:13
      g.fillStyle=amber+'18';g.fillRect(a,top,b-a,bottom-top)
      for(const x of [a,b])line(g,x,top,x,bottom,amber+'a8',[3,4])
      line(g,a,y,b,y,amber)
      for(const x of [a,b])line(g,x,y-4,x,y+4,amber)
      g.font='600 12px Arial';g.textAlign='center';g.textBaseline='middle'
      const width=g.measureText(selected.key).width+12
      const tx=(a+b)/2
      g.fillStyle='#31291f';g.beginPath();g.roundRect(tx-width/2,y-10,width,20,5);g.fill()
      g.fillStyle=amber;g.fillText(selected.key,tx,y+.5)
    }
    for(const [f,ink] of [[Y,purple],[optical,mint]]){
      g.beginPath()
      for(let x=pad;x<=w-pad;x+=.5)g.lineTo(x,f((x-r)/period))
      g.strokeStyle=ink;g.lineWidth=small?2.15:2.65;g.stroke()
      const zero=f===Y?base:h-42
      g.lineTo(w-pad,zero);g.lineTo(pad,zero);g.closePath()
      const fade=g.createLinearGradient(0,zero-half*.46,0,zero)
      fade.addColorStop(0,ink+'36');fade.addColorStop(1,ink+'02')
      g.fillStyle=fade;g.fill()
    }
    for(const point of letters){
      const active=selected===point,low=point.optical?['O','N'].includes(point.key):['Q','S'].includes(point.key)
      const ink=active?amber:point.optical?mint:purple
      const x=X(point.at),y=lineOf(point)(point.at)
      const dx=point.optical?0:point.key==='S'?14:point.key==='Q'?-14:0
      const bx=x+dx,by=y+(low?25:-27)
      const b=buttons.get(point)
      b.style.left=bx+'px';b.style.top=by+'px'
      line(g,x,y,bx,by,ink+'bc')
      if(active)dot(g,x,y,10,amber+'38')
      dot(g,x,y,3.8,ink,'#101a22',1.5)
    }
    if(selected.label){
      const end=selected.cross?optical:Y
      dot(g,X(selected.a),Y(selected.a),4.6,amber,'#141c27',1.5)
      dot(g,X(selected.b),end(selected.b),4.6,amber,'#141c27',1.5)
    }
  }
  choose(selected)
  new ResizeObserver(draw).observe(c)
  return draw
}
