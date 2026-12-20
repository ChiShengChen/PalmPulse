"""Feed all synchronized BIDMC PPG and ECG channels to the browser code, by minute."""
import sys, json, subprocess, hashlib
from pathlib import Path
from scipy.io import loadmat
import numpy as np
from benchmark import HASH

def evaluate(path):
    if hashlib.sha256(path.read_bytes()).hexdigest()!=HASH:
        raise ValueError('Expected BIDMC PPG and Respiration Dataset 1.0.0 original MAT')
    data=loadmat(path,simplify_cells=True)['data']
    assert len(data)==53
    with subprocess.Popen(['node',str(Path(__file__).with_suffix('.mjs'))],stdin=subprocess.PIPE,
        text=True) as p:
        for idx,row in enumerate(data):
            for segment in range(8):
                packet={'record':idx,'minute':segment}
                for kind in ('ppg','ekg'):
                    assert row[kind]['fs']==125
                    values=row[kind]['v'][7500*segment:7500*(segment+1)]
                    packet[kind]=values.tolist() if np.isfinite(values).all() and len(values)==7500 else None
                print(json.dumps(packet,allow_nan=False),file=p.stdin)
        p.stdin.close()
        if p.wait(): raise RuntimeError('ECG audit failed')

if __name__=='__main__':
    evaluate(Path(sys.argv[1]))
