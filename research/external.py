"""Local, frozen-model transfer tests. No network, pickle loading or writes of subject data."""
import argparse
import csv
import json
from pathlib import Path
import numpy as np
from scipy.io import loadmat
from scipy.signal import resample_poly
from phone import features, score, ROOT


def minutes(x,fs,beats,group,context=None):
    # One ten-second block per minute. Repeated blocks are not independent participants.
    x=np.ravel(x)
    beats=np.asarray(beats).ravel()
    if fs!=int(fs) or not 25<=fs<=2000 or not np.isfinite(beats).all() or np.any(np.diff(beats)<=0):
        raise ValueError('Expected regular PPG and ordered reference beat times')
    fs=int(fs)
    for j in range(0,len(x)-fs*10+1,fs*60):
        t=j//fs
        subset=beats[(beats>=t)&(beats<t+10)]
        ctx=None
        if context is not None and len(context)>=t+10:
            labels=context[t:t+10]
            if np.all(labels==labels[0]) and int(labels[0]) in (1,2,3,4):
                ctx=int(labels[0])
        y=x[j:j+fs*10]
        if len(subset)<5 or not np.isfinite(y).all():
            continue
        yield dict(group=group,x=resample_poly(y.astype(float),30,fs).tolist(),
                   target=60/np.median(np.diff(subset)),context=ctx)


def samples(kind,path):
    if kind in ('dalia','wesad'):
        for f in sorted(path.glob('*.npz')):
            with np.load(f,allow_pickle=False) as z:
                yield from minutes(z['ppg'],64,z['beats_s'],f.stem,z['context'])
    elif kind=='capnobase':
        for f in sorted(path.rglob('*_8min.mat')):
            d=loadmat(f,simplify_cells=True)
            yield from minutes(d['signal']['pleth']['y'],300,
                               (np.ravel(d['labels']['ecg']['peaks'])-1)/300,f.stem)
    elif kind=='pulsedb':
        # MATLAB v7.3 Segment_Files, original PulseDB layout.
        import h5py
        for f in sorted(path.rglob('*.mat')):
            with h5py.File(f,'r') as z:
                g=z['Subj_Wins']
                def field(name):
                    ds=g[name]
                    if h5py.check_dtype(ref=ds.dtype) is not None:
                        return [np.ravel(z[ref]) for ref in ds[()].ravel()]
                    a=ds[()]
                    return a.T if a.shape[0]==1250 else a
                for x,peaks in zip(field('PPG_Raw'),field('ECG_RPeaks')):
                    peaks=np.ravel(peaks)
                    yield from minutes(x,125,(peaks[peaks>0]-1)/125,f.stem)
    elif kind in ('pure','ubfc'):
        # Validate the video-derived signal. Reference channels never become inputs.
        # Provide one aligned camera time_s,ppg CSV per original record.
        for f in sorted(path.rglob('camera.csv')):
            data=np.genfromtxt(f,delimiter=',',names=True)
            t,y=data['time_s'],data['ppg']
            if not np.isfinite(t).all() or not np.isfinite(y).all() or np.any(np.diff(t)<=0) or np.max(np.diff(t))>.2:
                raise ValueError('Non-monotone camera timestamps or long gap')
            if kind=='pure':
                packets=json.loads(next(f.parent.glob('*.json')).read_text())['/FullPackage']
                ref=np.array([float(a['Value']['pulseRate']) for a in packets])
                clock=np.array([int(a['Timestamp']) for a in packets],dtype='int64')
                clock=(clock-clock[0])*1e-9
            else:
                _,ref,clock=np.loadtxt(f.parent/'ground_truth.txt')
                clock=clock-clock[0]
            if not np.isfinite(clock).all() or np.any(np.diff(clock)<0) or clock[-1]<9.9:
                raise ValueError('Verify reference clock in seconds')
            for start in range(0,int(t[-1]+.06)-9,10):
                mask=(clock>=start)&(clock<start+10)&(ref>=25)&(ref<=220)
                target=ref[mask]
                if len(target)<5 or np.ptp(clock[mask])<7 or start<t[0] or start+299/30>t[-1]+.00001:
                    continue
                x=np.interp(start+np.arange(300)/30,t,y)
                yield dict(group=f.parent.name.split('-')[0],x=x.tolist(),target=float(np.median(target)))
    elif kind=='csv':
        # Long format for additional sources. Each row is exactly 10 seconds.
        with path.open(encoding='utf-8-sig') as stream:
            for r in csv.DictReader(stream):
                x=np.array([float(s) for s in r['ppg'].split()])
                fs=int(r['hz'])
                if not 25<=float(r['bpm'])<=220 or not r['subject'].strip() or len(x)!=10*fs or not 25<=fs<=2000 or not np.isfinite(x).all():
                    raise ValueError('Expected ten finite seconds of PPG')
                yield dict(group=r['subject'],x=resample_poly(x,30,fs).tolist(),target=float(r['bpm']))


def run(kind,path):
    model=json.loads((ROOT.parent/'dist'/'validation.js').read_text().split('export const validation=')[1].splitlines()[0])['model']
    rows=features(list(samples(kind,path)))
    if not rows:
        raise ValueError('No eligible data for '+kind)
    obj=score(rows,model)
    obj.update(source=kind,reference='auto ECG' if kind=='wesad' else 'supplied reference')
    if kind=='wesad':
        obj['contexts']={str(k):score([r for r in rows if r['context']==k],model) for k in (1,2,3,4)}
    return obj


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('kind',choices=['dalia','wesad','pure','ubfc','pulsedb','capnobase','csv'])
    p.add_argument('path',type=Path)
    args=p.parse_args()
    print(json.dumps(run(args.kind,args.path),allow_nan=False))
