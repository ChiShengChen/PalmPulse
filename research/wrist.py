"""Read only the specific numeric payloads of the original ASCII releases. Never unpickle."""
import argparse
import codecs
import gzip
import re
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfiltfilt, find_peaks


def arrays(path, keys):
    need = set(keys)
    pattern = re.compile(rb"S'(BVP|rpeaks|ECG|label)'\n")
    opener = gzip.open if path.suffix == '.gz' else open
    out = {}
    with opener(path, 'rb') as f:
        buf = b''
        while need:
            b = f.read(2**20)
            if not b:
                raise ValueError('Missing aligned arrays '+str(need))
            buf += b
            m = next((m for m in pattern.finditer(buf) if m[1].decode() in need),None)
            if not m:
                buf = buf[-12:]
                continue
            name = m[1].decode()
            buf = buf[m.end():]+f.read(512)
            shape = re.search(rb'\(I1\n\(L([0-9]+)L', buf[:512])
            if not shape:
                raise ValueError('Unsupported layout '+name)
            n = int(shape[1])
            pos = buf.index(b"I00\nS",0,512)+5
            while b'\n' not in buf[pos:]:
                b = f.read(8*2**20)
                if not b or len(buf)>256e6:
                    raise ValueError('Truncated or oversized array')
                buf += b
            data, buf = buf[pos:].split(b'\n',1)
            if data[:1] not in (b'"',b"'") or data[-1:]!=data[:1]:
                raise ValueError('Not a byte string')
            raw = codecs.escape_decode(data[1:-1])[0]
            if len(raw) not in (4*n,8*n) or not n:
                raise ValueError('Invalid '+name+' array size')
            dtype = ('<i' if name=='rpeaks' or name=='label' and 'ECG' in keys else '<f')+str(len(raw)//n)
            out[name] = np.frombuffer(raw,dtype=dtype)
            need.remove(name)
    return out


def extract(src,dest,kind):
    a=arrays(src,['BVP','ECG','label'] if kind=='wesad' else ['BVP','rpeaks'])
    if 'ECG' in a:
        # Automatic ECG comparator, no manual verification.
        ecg=sosfiltfilt(butter(3,[5,22],fs=700,btype='bandpass',output='sos'),a['ECG'])
        envelope=np.convolve(np.diff(ecg)**2,np.ones(70)/70,mode='same')
        peaks=find_peaks(envelope,distance=210,prominence=.18*np.percentile(envelope,97))[0]
        context=a['label'][::700]
    else:
        peaks=np.unique(a['rpeaks'])
        context=np.empty(0)
    assert np.all(np.diff(peaks)>0) and np.isfinite(a['BVP']).all()
    np.savez_compressed(dest,ppg=a['BVP'].astype('f4'),beats_s=peaks/700,context=context)


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('kind',choices=['wesad','dalia'])
    p.add_argument('input',type=Path)
    p.add_argument('output',type=Path)
    a=p.parse_args()
    extract(a.input,a.output,a.kind)
