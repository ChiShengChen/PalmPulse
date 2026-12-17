"""Independent contact-PPG check. No subject IDs, signals or labels in the output."""
import argparse
import hashlib
import json
import subprocess
import time
import resource
from pathlib import Path
from collections import defaultdict

import numpy as np
from scipy.io import loadmat
from scipy.signal import resample_poly, butter, sosfiltfilt, find_peaks

HASH = '91865c2fffff70868875545f897542003d376a53262c7c0ead5b6e9109e884db'
ROOT = Path(__file__).resolve().parent


def auto_ecg(ecg):
    # QRS energy reference is automatic. It is not cardiologist adjudication.
    bp = sosfiltfilt(butter(3,[5,22],btype='bandpass',fs=125,output='sos'),ecg)
    z = np.convolve(np.diff(bp,prepend=bp[0])**2,np.ones(10),'same')
    peaks = find_peaks(z, distance=36, height=.19*np.percentile(z,97))[0]
    return peaks/125


def paired(beat, ecg):
    # Estimate one ECG-to-PPG offset on first 12 s only, score 13..59 s.
    # Monitor channels may be offset in either direction. Estimate a circular
    # lag on the calibration slice only. Never discard a failed alignment.
    period=np.median(np.diff(ecg)) if len(ecg)>2 else 1.
    lags=[min(beat,key=lambda y:abs(y-x))-x for x in ecg if 0<x<12 and beat]
    lag=np.array(lags)
    delay=np.angle(np.exp(2j*np.pi*lag/period).mean())*period/(2*np.pi) if len(lags)>=5 else 0.
    target = [x for x in ecg if 13<=x<59]
    found = [x-delay for x in beat if 13<=x-delay<59]
    i=j=tp=0
    while i<len(target) and j<len(found):
        d=target[i]-found[j]
        if abs(d)<=.100:
            tp+=1
            i+=1
            j+=1
        elif d<0:
            i+=1
        else:
            j+=1
    if min(len(target),len(found))<4:
        return tp,len(target),len(found),None
    rmssd=lambda a: np.sqrt(np.mean(np.diff(a,n=2)**2))*1e3
    return tp,len(target),len(found),float(abs(rmssd(target)-rmssd(found)))


def summary(rows, key, ref):
    use=[(r[key]-r[ref],r['id']) for r in rows if r[key] is not None and r[ref] is not None]
    if not use:
        return {'n':0}
    d=np.array([v for v,_ in use])
    subjects=defaultdict(list)
    for v,k in use:
        subjects[k].append(v)
    means=np.array([np.mean(a) for a in subjects.values()])
    macro=np.array([np.mean(np.abs(a)) for a in subjects.values()])
    draws=np.random.default_rng(42).choice(macro,(2000,len(macro))).mean(1)
    return dict(n=len(d),coverage=len(d)/len(rows),subjects=len(subjects),
                mae=np.mean(abs(d)),rmse=np.sqrt(np.mean(d*d)),bias=np.mean(d),
                subject_mae=np.mean(macro),subject_mae_95_ci=np.percentile(draws,[2.5,97.5]).tolist(),
                subject_limits_of_agreement=(means.mean()+np.array([-1.96,1.96])*means.std(ddof=1)).tolist())


def run(data):
    proc=subprocess.Popen(['node',str(ROOT/'contact.mjs')],text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
    rows=[]
    cpu=[]
    started=time.perf_counter()
    for rec in data:
        ppg=resample_poly(rec['ppg']['v'],6,25)
        assert rec['ppg']['fs']==rec['ekg']['fs']==125
        for i in range(8):
            sl=slice(i*60,(i+1)*60)
            x=ppg[sl.start*30:sl.stop*30]
            begin=time.perf_counter()
            print(json.dumps({'x':x.tolist(),'fs':30}),file=proc.stdin,flush=True)
            est=json.loads(proc.stdout.readline())
            cpu.append(1000*(time.perf_counter()-begin))
            ref=rec['ref']
            hr=ref['params']['hr']['v'][sl]
            hr=float(np.nanmedian(hr)) if np.isfinite(hr).sum()>=45 else None
            breaths=[np.sum((a>sl.start*125)&(a<=sl.stop*125)) for a in
                     (ref['breaths']['ann1'],ref['breaths']['ann2'])]
            rr=float(np.mean(breaths))
            qrs=auto_ecg(rec['ekg']['v'][sl.start*125:sl.stop*125])
            tp,nt,nf,err=paired(est['beats'],qrs)
            if not est['prv']:
                err=None
            rows.append(dict(id=rec['fix']['id'],hr=hr,rr=rr,bpm=est['bpm'],resp=est['rpm'],
                             reliability=est['fraction'],tp=tp,nt=nt,nf=nf,rmssd_error=err))
    proc.stdin.close()
    assert proc.wait()==0
    runtime=time.perf_counter()-started
    qrs=[r for r in rows if r['nt'] and r['bpm'] is not None]
    err=[r['rmssd_error'] for r in rows if r['rmssd_error'] is not None]
    curve=[]
    for t in [.24,.35,.45,.55,.65,.75]:
        sub=[abs(r['bpm']-r['hr']) for r in rows if r['bpm'] and r['hr'] and r['reliability']>=t]
        curve.append(dict(threshold=t,n=len(sub),coverage=len(sub)/len(rows),mae=np.mean(sub) if sub else None))
    return dict(dataset='PhysioNet BIDMC PPG and Respiration v1.0.0',sha256=HASH,
        scope='Contact PPG signal path only. Eight disjoint 60 s windows per recording. No video.',
        records=len(data),subjects=len({r['id'] for r in rows}),windows=len(rows),
        bpm=summary(rows,'bpm','hr'),respiration=summary(rows,'resp','rr'),
        auto_ecg_check=dict(n=len(qrs),beat_f1=2*sum(r['tp'] for r in qrs)/sum(r['nt']+r['nf'] for r in qrs),
             beat_f1_with_rejections=2*sum(r['tp'] for r in rows)/sum(r['nt']+r['nf'] for r in rows),
             comparison='Automatic ECG energy peaks and pulse peaks, +/-100 ms after initial delay fit, no manual beat labels',
             raw_interval_rmssd_mae_ms=float(np.mean(err)) if err else None,rmssd_n=len(err)),
        accuracy_coverage=curve,elapsed_s=runtime,ms_median=np.median(cpu),
        child_max_rss_linux_kib=resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('mat',type=Path)
    parser.add_argument('--output',type=Path,default=ROOT/'bidmc-results.json')
    args=parser.parse_args()
    if hashlib.sha256(args.mat.read_bytes()).hexdigest()!=HASH:
        parser.error('Unexpected BIDMC file checksum')
    result=run(loadmat(args.mat,simplify_cells=True)['data'])
    args.output.write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
    print(result['bpm'],result['respiration'],result['auto_ecg_check'])
