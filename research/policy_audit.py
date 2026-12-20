"""Run the frozen selector, publishing counts and sums only, never raw signals."""
import json
from pathlib import Path
import subprocess
import sys
from phone_reference import rows

ROOT = Path(__file__).resolve().parents[1]
INFER = """
import {createInterface} from 'node:readline'
import {channelCandidates,chooseChannel} from './dist/channel-features.js'
import {rgbResults} from './dist/rgb-results.js'
for await(const line of createInterface({input:process.stdin})){
  const c=channelCandidates(JSON.parse(line).map(v=>Float64Array.from(v)))
  const a=chooseChannel(c,rgbResults.models.rgbHR)
  console.log(JSON.stringify([a.score,a.candidate,a.reason]))
}"""


def evaluate(path):
    entries=[r for r in rows(path,False) if r['group']%3==0]
    values=subprocess.check_output(['node','--input-type=module','-e',INFER],cwd=ROOT,
                                  input=''.join(json.dumps(r['rgb'])+'\n' for r in entries),text=True)
    stats={}
    for record,(score,pred,reason) in zip(entries,map(json.loads,values.splitlines()),strict=True):
        # Bins retain exact membership at every displayed cutoff.
        bucket={'channels':-2,'conflict':-1}[reason] if reason else max(j for j in range(20) if score>=j/20)
        gid=(record['site'], int(record['moving']),int(record['group']%6!=0),bucket)
        out=stats.setdefault(gid,[0]*11)
        out[0]+=1
        out[1]+=int(abs(record['target']-record['qrs'])>5)
        if pred is None:
            continue
        out[2]+=score
        for j,k in enumerate(['target','qrs']):
            err=abs(pred-record[k])
            out[3+4*j]+=err
            for i,margin in enumerate([3,5,10]):
                out[4+4*j+i]+=int(err<=margin)
    result=[[*names,*[round(x,7) for x in record]] for names,record in sorted(stats.items())]
    assert sum(r[4] for r in result)==1176
    assert sum(r[4] for r in result if r[3]>=14)==95
    assert sum(r[9] for r in result if 12<=r[3]<14)==70
    assert sum(r[13] for r in result if 12<=r[3]<14)==76
    header='// BUT PPG 2.0.0, Nemcova et al., CC BY 4.0. Derived counts. See research/FIELD.md.\n'
    (ROOT/'dist/palm-audit.js').write_text(header+'export const auditBins='+json.dumps(result,separators=(',',':'))+'\n')
    print('Verified',len(entries),'windows from',len({r['group'] for r in entries}),'IDs in',len(result),'bins')


if __name__=='__main__':
    evaluate(Path(sys.argv[1]))
