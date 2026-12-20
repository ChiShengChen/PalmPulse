"""Extract local, private features from MCD-rPPG (Egorov et al., 2025, CC BY 4.0).
Use a private directory outside this repository. Raw images are transient.
Uses recorded frame times and the frame-indexed ppg_sync waveform.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import csv
from datetime import datetime
import gzip
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tempfile
import threading

import cv2

RELEASE = 'bf59b3cd1414c2a510d83c3125f16bb87d469ebb'
URL = 'https://huggingface.co/datasets/kyegorov/mcd_rppg/resolve/' + RELEASE + '/'
INDEX_SHA = '964d63e0b87e5ddfa9f0fc2bdfe926f29b8d89e2ab61cf49fbbf0994b73ebb06'
ROOT = Path(__file__).resolve().parent
DECODE = threading.Semaphore(2)
cv2.setNumThreads(1)


def fetch(path, dest, size=None):
    args = ['curl', '-fLsS', '--retry', '2', '--retry-delay', '2',
            '--connect-timeout', '20', '--max-time', '160', '--max-filesize', '95000000']
    if size:
        args.extend(['--range', f'0-{size-1}'])
    subprocess.run([*args, URL + path, '-o', str(dest)], check=True)


def read_times(text):
    rows = [line.split(None, 1) for line in text.splitlines() if line.strip()]
    if any(int(s) != j+1 for j, (s, _) in enumerate(rows)):
        raise ValueError('camera frame index')
    zero = datetime.fromisoformat(rows[0][1])
    t = [(datetime.fromisoformat(v)-zero).total_seconds() for _, v in rows]
    end = next(i for i, v in enumerate(t) if v >= 30)
    if any(v <= u for u, v in zip(t[:end], t[1:end+1])):
        raise ValueError('camera clock')
    return t[:end]


def decode(path, count, rows):
    with DECODE, rows.open('wb') as out:
        cap = cv2.VideoCapture(str(path), cv2.CAP_FFMPEG, [cv2.CAP_PROP_N_THREADS, 1])
        try:
            with subprocess.Popen(['node', str(ROOT/'mcd-frames.mjs')], stdin=subprocess.PIPE, stdout=out) as proc:
                for i in range(count):
                    ok, im = cap.read()
                    if not ok:
                        break
                    small = cv2.resize(im, (180,135), interpolation=cv2.INTER_AREA)
                    proc.stdin.write(cv2.cvtColor(small, cv2.COLOR_BGR2RGBA).tobytes())
                proc.stdin.close()
                if proc.wait():
                    raise ValueError('feature extraction')
        finally:
            cap.release()
    return [json.loads(line) for line in rows.read_text().splitlines()]


def prepare(out, job):
    ident, row = job
    dest = out/(ident+'.json.gz')
    if dest.exists():
        return
    try:
        with tempfile.TemporaryDirectory(prefix='mcd7-') as td:
            folder=Path(td)
            for key in ('meta','ppg_sync'):
                fetch(row[key],folder/key)
            t=read_times((folder/'meta').read_text())
            sync=[list(map(float,v.split())) for v in (folder/'ppg_sync').read_text().splitlines() if v.strip()][:len(t)]
            if len(sync)!=len(t) or any(len(x)!=2 for x in sync):
                raise ValueError('partial reference')
            count=len(t)
            # Include decoding headroom after the last retained frame.
            size={'front':20000000,'left':9000000,'right':6500000}[row['view']]
            path=folder/'input.avi'
            for length in [size,3*size,None]:
                fetch(row['video'],path,length)
                rows=decode(path,count+3,folder/'rows')
                if len(rows)>=count+3:
                    break
            if len(rows)<count+3:
                raise ValueError('short video')
            payload={'id':ident,'source':RELEASE,'frames':rows[:count],'times':t,'ppg':sync,
                     'device':row['camera'],'view':row['view'],'state':row['step']}
            tmp=dest.with_suffix('.partial')
            with gzip.open(tmp,'wt',compresslevel=2) as f:
                json.dump(payload,f,allow_nan=False,separators=(',',':'))
            tmp.replace(dest)
            print('OK',ident,count,flush=True)
    except Exception as e:
        print('FAILED',ident,type(e).__name__,str(e)[:140],flush=True)


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('output',type=Path)
    ap.add_argument('--jobs',type=int,default=3)
    ap.add_argument('--dev-only',action='store_true')
    opts=ap.parse_args()
    out=opts.output.resolve()
    if out.is_relative_to(ROOT.parent):
        ap.error('Keep research inputs outside the repository')
    out.mkdir(parents=True,exist_ok=True,mode=0o700)
    with tempfile.TemporaryDirectory() as temp:
        index=Path(temp)/'index'
        fetch('db.csv',index)
        raw=index.read_bytes()
    if hashlib.sha256(raw).hexdigest()!=INDEX_SHA:
        raise ValueError('dataset changed')
    rows=list(csv.DictReader(io.StringIO(raw.decode())))
    ids=sorted({r['patient_id'] for r in rows})[::30]
    assert len(ids)==20
    jobs=[(f'S{i+1:02}_{r["view"]}_{r["step"]}',r) for i,p in enumerate(ids)
          for r in rows if r['patient_id']==p and (not opts.dev_only or i<4)]
    assert len(set(k for k,_ in jobs))==(24 if opts.dev_only else 120)
    with ThreadPoolExecutor(max_workers=min(6,max(1,opts.jobs))) as pool:
        list(pool.map(lambda job:prepare(out,job),jobs))
    missing=[k for k,_ in jobs if not (out/(k+'.json.gz')).is_file()]
    if missing:
        raise SystemExit(f'Missing recordings, rerun to resume: {missing}')


if __name__=='__main__':
    main()
