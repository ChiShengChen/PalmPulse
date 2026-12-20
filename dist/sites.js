// Fixed, user-verified regions. Coordinates are fractions of the original image.
// The templates are framing aids, never predicted anatomical landmarks.
export const sites={
  auto:['自動選區',null,'自動尋找主要膚色區。多人或多個部位入鏡時，請改用框選。'],
  palm:['手掌',[.16,.12,.68,.8],'掌心朝向鏡頭，靠桌面固定手腕，避開衣袖。'],
  forehead:['額頭',[.32,.17,.36,.16],'正面靠近鏡頭，框住眉毛與髮際線之間的皮膚。'],
  cheek:['臉頰',[.27,.46,.17,.2],'選任一側臉頰，避開眼睛、嘴唇與鬍鬚，拍攝時保持安靜。'],
  finger:['手指',[.37,.18,.26,.64],'影片拍攝請保留背景。要貼住鏡頭，請選「指尖量測」。'],
  wrist:['手腕',[.29,.32,.42,.36],'手心朝上，手腕平放，避開錶帶與衣袖。'],
  forearm:['前臂',[.19,.30,.62,.40],'手臂平放，選擇光照均勻且不受衣物遮擋的皮膚。'],
  leg:['小腿',[.30,.16,.40,.68],'坐穩並固定小腿，避開衣物、明顯陰影和反光。'],
  custom:['自由框選',[.25,.25,.5,.5],'框住一片穩定的皮膚，畫面內留一些沒有膚色的背景。']
}
export function region(site='auto',roi){
  if(!Object.hasOwn(sites,site))throw Error('無效的取樣部位。')
  const [label,box]=sites[site]
  if(roi===undefined)roi=box
  if(!box&&roi===null)return {site,label,roi:null}
  if(!box||!Array.isArray(roi)||roi.length!==4||!roi.every(Number.isFinite))throw Error('無效的脈波選區。')
  const [x,y,w,h]=roi
  if(x<0||y<0||w<=0||h<=0||x+w>1+1e-9||y+h>1+1e-9)throw Error('選區超出畫面。')
  return {site,label,roi:roi.slice()}
}
export function pixelBox(target,width,height){
  if(!target?.roi)return [0,0,width,height]
  const [x,y,w,h]=target.roi,l=Math.round(width*x),t=Math.round(height*y)
  return [l,t,Math.round(width*(x+w))-l,Math.round(height*(y+h))-t]
}
export function siteFields(target){
  const [x,y,w,h]=target?.roi||[]
  return {pulse_site:target?.site||'auto',roi_x:x,roi_y:y,roi_width:w,roi_height:h}
}
// Keep numeric features for batch estimates without retaining per-pixel grids.
export function batchFrame({mask,map,green,zoneIndex,...stats}){return stats}

export function sceneReference(frame,scene,target){
  // A tight forehead crop may be 100% skin. Retain the full-frame non-skin
  // reference so we can still veto illumination at the candidate frequency.
  frame.bg=scene.bg;frame.bgLight=scene.bgLight
  frame.target=target
  return frame
}
