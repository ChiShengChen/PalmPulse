"""Frozen 4.1 RGB reviewer. Descriptive interval audit on the reused BUT holdout."""
from pathlib import Path
import sys, math, json, subprocess
from phone_reference import rows

root = Path(__file__).resolve().parents[1]

def experiment(archive):
    cohort = [x for x in rows(archive) if x['group'] % 3 == 0]
    exe = """import {createInterface} from 'node:readline'
import {channelCandidates,chooseChannel} from './dist/channel-features.js'
import {rgbResults} from './dist/rgb-results.js'
for await(const line of createInterface({input:process.stdin})){
 const c=channelCandidates(JSON.parse(line).map(a=>Float64Array.from(a)))
 const y=chooseChannel(c,rgbResults.models.rgbHR)
 console.log(JSON.stringify([...c.slice(0,2).map(v=>v?[v.bpm,v.redScore]:null), y.candidate===null?null:[y.candidate,y.score]]))
}"""
    payload=''.join(json.dumps(r['rgb'])+'\n' for r in cohort)
    raw=subprocess.check_output(['node','--input-type=module','-e',exe],cwd=root,input=payload,text=True)
    preds=list(map(json.loads,raw.splitlines()))
    assert len(preds)==len(cohort)==1176
    ids={r['group'] for r in cohort}
    cal={i for i in ids if i%6==0}
    out=dict(version='BUT PPG 2.0.0 · frozen 4.1 · descriptive only', n=len(cohort),
             calibrationIDs=len(cal),testIDs=len(ids-cal),referenceAudit=sum(abs(r['qrs']-r['target'])>5 for r in cohort))
    for label in ('target','qrs'):
        curves={}
        for k,key in enumerate(('R','G','RGB')):
            keep=[(row['group'],row[label],p[k][0],p[k][1]) for row,p in zip(cohort,preds) if p[k]]
            curve=[]
            for step in range(0,96,5):
                err=[abs(b-a) for _,a,b,s in keep if s>=step/100]
                curve.append([step/100,len(err),round(sum(err)/len(err),5) if err else None])
            curves[key]=curve
        accepted=[(i,a,b) for i,a,b,s in keep if s>=.70]
        assert len(accepted)==95 and curves['R'][14][1]==42
        errors=sorted(abs(b-a) for i,a,b in accepted if i in cal)
        test=[abs(b-a) for i,a,b in accepted if i not in cal]
        def check(q):
            rank=math.ceil((len(errors)+1)*q)
            if rank>len(errors):
                return None
            radius=errors[rank-1]
            return dict(nominal=q,radius=round(radius,5),hits=sum(v<=radius for v in test),total=len(test))
        out[label]=dict(curves=curves, pairs=[[round(a,5),b] for i,a,b in accepted],
            calibrationN=len(errors),testN=len(test),intervals=[check(q) for q in (.8,.9,.95)])
    return out

if __name__=='__main__':
    result=experiment(Path(sys.argv[1]))
    print(json.dumps({k:v if not isinstance(v,dict) else v['intervals'] for k,v in result.items()}))
    text='// BUT PPG 2.0.0 derived pairs, CC BY 4.0, Nemcova et al. doi:10.13026/tn53-8153. See research/STUDIO.md\n'
    (root/'dist'/'studio-evidence.js').write_text(text+'export const evidence='+json.dumps(result,separators=(',',':'))+'\n')
