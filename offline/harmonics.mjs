// Stream to stdout so callers can choose where sensitive outputs go.
import {readFileSync,statSync} from 'node:fs'
import {harmonicCSV,harmonicDemo,readHarmonics} from '../dist/harmonics.js'

const [input,format,...extra]=process.argv.slice(2)
if(!input||input==='--help'||(format&&format!=='--csv')||extra.length){
  console.error('Usage: node offline/harmonics.mjs <fingertip.json | pressure.csv | --demo> [--csv]')
  console.error('用法：指定指尖 JSON、壓力 CSV 或 --demo。預設輸出 JSON，加 --csv 匯出逐拍表。')
  process.exitCode=input==='--help'?0:2
}else{
  try{
    if(input!=='--demo'&&statSync(input).size>8000000)throw Error('File exceeds 8 MB / 檔案超過 8 MB')
    const r=input==='--demo'?harmonicDemo():readHarmonics(readFileSync(input,'utf8'))
    const source=r.kind==='synthetic'?'demo':r.kind==='pressure'?'pressure_csv':'fingertip_json'
    if(r.reason){
      console.error('No result / 無可用結果 · '+r.reason)
      process.exitCode=1
    }else{
      console.log(format?harmonicCSV(r,source):JSON.stringify({source,...r},null,2))
    }
  }catch(error){
    console.error(error.message)
    process.exitCode=1
  }
}
