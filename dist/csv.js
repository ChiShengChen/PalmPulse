// A translated label may contain ASCII commas even if the original did not.
export function csvField(value){
  const s=String(value??'')
  return /[",\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s
}
