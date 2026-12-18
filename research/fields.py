"""30 Hz follow-up using the same 396 windows and same ridge protocol as probes.py."""
import json
import subprocess
import sys
from pathlib import Path
import numpy as np
from scipy.signal import welch
from threadpoolctl import threadpool_limits
from probes import ROOT, records, loo, metrics


def run(path):
    data=records(path)
    assert len(data)==396
    groups=np.asarray([r[0] for r in data])
    y=np.asarray([r[1] for r in data])
    signals=np.array([r[2][1]['signal'] for r in data])
    designs=[]
    with subprocess.Popen(['node',str(ROOT/'representations.mjs')],stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE,text=True) as p:
        for row in signals:
            print(json.dumps(row.tolist(),allow_nan=False),file=p.stdin,flush=True)
            designs.append(json.loads(p.stdout.readline()))
        p.stdin.close()
        assert p.wait()==0
    freq,power=welch(signals,fs=30,nperseg=600,noverlap=300)
    x=np.sqrt(power[:,(freq>=.1)&(freq<=5)])
    x/=np.linalg.norm(x,axis=1,keepdims=True)
    predictions={'Welch':loo(x,groups,y)}
    for key in designs[0]:
        features=np.array([row[key] for row in designs])
        predictions[key]=loo(features,groups,y)
    scores=metrics(predictions,groups,y)
    original=json.loads((ROOT.parent/'dist/probe-results.js').read_text().split('export const probes=')[1])
    assert scores['Welch']==original['rates'][1]['models']['Welch']
    del scores['Welch']
    for k,v in scores.items():
        print(k, v['hr']['mae'],v['respiration']['mae'])
    (ROOT.parent/'dist/field-results.js').write_text('// BIDMC v1.0.0, PhysioNet https://physionet.org/content/bidmc/1.0.0/ ODC-By 1.0 https://opendatacommons.org/licenses/by/1-0/\nexport const fields30='+json.dumps(scores,allow_nan=False)+'\n')


if __name__=='__main__':
    with threadpool_limits(limits=1,user_api='blas'):
        run(Path(sys.argv[1]))
