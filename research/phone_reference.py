"""Audit the two reference paths in BUT PPG v2 without consulting optical predictions."""
import csv
import hashlib
import json
import sys
import zipfile
from pathlib import Path

import numpy as np
from scipy.signal import butter, find_peaks, sosfiltfilt
from phone import BUT_HASH

# Only the normal-beat and SKIP codes encountered in this release are supported.
def qrs_samples(payload):
    words = np.frombuffer(payload, dtype='<u2').tolist()
    if not words or words.pop() != 0:
        raise ValueError('Missing annotation terminator')
    time, i, events = 0, 0, []
    while i < len(words):
        word = words[i]
        i += 1
        if word == 59 << 10:
            if i+2 >= len(words):
                raise ValueError('Truncated SKIP')
            time += (words[i] << 16) + words[i+1]
            i += 2
            word = words[i]
            i += 1
        if (word >> 10) != 1:
            raise ValueError('Unsupported annotation type')
        time += word & 1023
        if time >= 10000 or (events and time <= events[-1]):
            raise ValueError('Invalid QRS time')
        events.append(time)
    if len(events) < 3:
        raise ValueError('Insufficient QRS events')
    return np.array(events)


BAND = butter(3, [5, 22], btype='bandpass', fs=1000, output='sos')


def ecg_events(samples):
    x = sosfiltfilt(BAND, samples.astype(float))
    energy = np.convolve(np.diff(x)**2, np.ones(80), mode='same')
    peaks, _ = find_peaks(energy, distance=280, height=.20*np.percentile(energy, 97))
    return peaks


def hr(samples):
    return float(60000 / np.median(np.diff(samples))) if len(samples) >= 3 else None


def rows(archive, check_ecg=True):
    if hashlib.sha256(archive.read_bytes()).hexdigest() != BUT_HASH:
        raise ValueError('Expected BUT PPG 2.0.0 ZIP')
    with zipfile.ZipFile(archive) as z:
        root = z.namelist()[0].split('/')[0]+'/'
        def table(name):
            return list(csv.reader(z.read(root+name+'.csv').decode('utf-8-sig').splitlines()))[1:]
        info = {r[0]: r[5:7] for r in table('subject-info')}
        seen = set()
        for code, _, target in table('quality-hr-ann'):
            if code in seen or code not in info:
                raise ValueError('Mismatched recording IDs')
            seen.add(code)
            path = root+code+'/'+code
            def hdr(kind):
                return [r.split() for r in z.read(path+'_'+kind+'.hea').decode().splitlines()]
            header = hdr('PPG')
            if header[0][1:] == ['300', '30', '1']:
                continue
            assert header[0][1:] == ['3', '30', '300']
            assert [h[-1] for h in header[1:]] == ['PPG_R','PPG_G','PPG_B']
            assert all(h[1] == '16' for h in header[1:])
            assert hdr('ECG')[0][1:] == ['1','1000','10000'] and hdr('ECG')[1][1]=='32'
            beats = qrs_samples(z.read(path+'.qrs'))
            site, motion = info[code]
            row = dict(group=int(code[:3]), site='finger' if site=='1' else 'ear', moving=motion!='0',
                       target=float(target), qrs=hr(beats), times=beats.tolist())
            if check_ecg:
                raw = np.frombuffer(z.read(path+'_ECG.dat'), dtype='<i4')
                assert len(raw)==10000
                peaks = ecg_events(raw)
                row.update(auto=hr(peaks), matched=int(np.sum(np.any(
                    np.abs(peaks[:,None]-beats[None,:])<=80,axis=0))), nAuto=len(peaks))
            values = np.frombuffer(z.read(path+'_PPG.dat'), dtype='<i2').reshape(300,3)
            assert (values != -32768).all()
            channels = []
            for k, col in enumerate(values.T):
                scale = float(header[k+1][2].split('(')[0])
                v = col.astype(float)/scale
                if v.std() > 0:
                    v = (v-v.mean())/v.std()
                channels.append(v.round(7).tolist())
            yield dict(row, rgb=channels)
        assert len(seen) == 3888


def summary(records):
    def describe(data):
        delta = np.abs([r['target']-r['qrs'] for r in data])
        scored = [r for r in data if r['auto'] is not None]
        return dict(total=len(data), ids=len({r['group'] for r in data}),
                    over5=int((delta>5).sum()), medianDelta=round(float(np.median(delta)),4),
                    autoN=len(scored), autoWithin5QRS=sum(abs(r['auto']-r['qrs'])<=5 for r in scored),
                    autoWithin5HR=sum(abs(r['auto']-r['target'])<=5 for r in scored),
                    qrsEvents=sum(len(r['times']) for r in data), autoEvents=sum(r['nAuto'] for r in data),
                    qrsNearAuto=sum(r['matched'] for r in data))
    return dict(full=describe(records), train=describe([r for r in records if r['group']%3]),
                held=describe([r for r in records if r['group']%3==0]),
                discrepancy=describe([r for r in records if abs(r['target']-r['qrs'])>5]),
                firstBlock=describe([r for r in records if r['group']<142]),
                lastBlock=describe([r for r in records if r['group']>=142]))


if __name__=='__main__':
    print(json.dumps(summary(list(rows(Path(sys.argv[1])))), indent=2))
