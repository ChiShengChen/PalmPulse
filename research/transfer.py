"""One 12 s interval from each record. Aggregate only, never store signal arrays."""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
import subprocess
import numpy as np
from scipy.io import loadmat
from scipy.signal import resample_poly
from benchmark import ROOT, HASH, summary


def run(data):
    rows = defaultdict(list)
    proc = subprocess.Popen(['node', str(ROOT/'transfer.mjs')], text=True,
                            stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    for rec in data:
        x = resample_poly(rec['ppg']['v'], 24, 125)[0:289]
        norm = np.clip((x-np.mean(x))/max(np.std(x), 1e-8), -3, 3)
        hr = rec['ref']['params']['hr']['v'][:12]
        target = float(np.nanmedian(hr)) if np.isfinite(hr).sum()>=9 else None
        print(json.dumps(norm.tolist(), allow_nan=False), file=proc.stdin, flush=True)
        for mode, measurement in json.loads(proc.stdout.readline()).items():
            rows[mode].append(dict(**measurement, id=rec['fix']['id'], hr=target))
    proc.stdin.close()
    assert proc.wait()==0
    result = dict(scope='BIDMC first 12 s modulated onto a fixed palm image, 24 Hz, 120 x 120. No measured video.',
                  checksum=HASH, per_condition=len(data), conditions={})
    for mode, samples in rows.items():
        stats = summary(samples, 'bpm', 'hr')
        stats['status'] = Counter(s['status'] for s in samples)
        hits = [s['interval'][0] <= s['hr'] <= s['interval'][1] for s in samples
                if s['interval'] and s['hr'] is not None]
        stats['fraction_monitor_in_model_interval'] = np.mean(hits) if hits else None
        result['conditions'][mode] = stats
        print(mode,stats['n'],stats.get('mae'),stats['status'],flush=True)
    return result


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('mat',type=Path)
    p.add_argument('--output',type=Path,default=ROOT/'transfer-results.json')
    args=p.parse_args()
    if hashlib.sha256(args.mat.read_bytes()).hexdigest()!=HASH:
        p.error('Unexpected file checksum')
    scores = run(loadmat(args.mat,simplify_cells=True)['data'])
    args.output.write_text(json.dumps(scores,indent=2,allow_nan=False)+'\n')
