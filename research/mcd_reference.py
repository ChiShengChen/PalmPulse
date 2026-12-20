"""Generate a separate contact reference. Never consult video estimates."""
import argparse
import gzip
import json
from pathlib import Path

import numpy as np
from scipy.signal import butter, detrend, find_peaks, sosfiltfilt


def reference(clock, trace, start):
    use = (clock >= start) & (clock < start+10)
    t, p = clock[use], trace[use]
    if len(t)<100 or t[-1]-t[0]<9.55 or np.diff(t).max()>.3 or np.diff(t).min()<=0:
        return None
    if not np.isfinite(p).all() or np.ptp(p[:,0])<1 or np.quantile(abs(p[:,1]), .95)>.06:
        return None
    x=detrend(np.interp(np.arange(300)/30, t-start, p[:,0]))
    y=sosfiltfilt(butter(3,[.65,3.6],fs=30,btype='bandpass',output='sos'), x)
    if np.std(y)<1e-5:
        return None
    f=np.fft.rfftfreq(4096,1/30)*60
    powers=abs(np.fft.rfft(y*np.hanning(300),4096))**2
    use=(f>=42)&(f<=190)
    bpm=f[use][np.argmax(powers[use])]
    peaks=find_peaks(y, distance=9, prominence=.5*np.std(y))[0]
    if len(peaks)<6 or (peaks[-1]-peaks[0])<210:
        return None
    timing=1800/np.median(np.diff(peaks))
    if abs(bpm-timing)>6 or powers[abs(f-bpm)<=8].sum()<.35*powers[use].sum():
        return None
    return float(bpm)


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('cache',type=Path)
    ap.add_argument('--dev-only',action='store_true')
    args=ap.parse_args()
    refs={}
    for path in sorted(args.cache.glob('S*.json.gz')):
        if args.dev_only and int(path.name[1:3])>4:
            continue
        with gzip.open(path) as f:
            d=json.load(f)
        clock,trace=np.array(d['times']),np.array(d['ppg'])
        refs[d['id']]=[reference(clock,trace,t) for t in (0,10,20)]
    print(json.dumps(refs,allow_nan=False))


if __name__=='__main__':
    main()
