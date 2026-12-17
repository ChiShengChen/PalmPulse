"""Evaluate locally synchronized videos, never choosing offsets from predictions."""
import argparse
import csv
import json
from collections import defaultdict
from pathlib import Path
import numpy as np


def read_csv(path):
    with path.open(encoding='utf-8-sig',newline='') as f:
        return list(csv.DictReader(f))


def assess(manifest):
    groups = defaultdict(list)
    records, subjects, used = set(), set(), set()
    total = eligible = accepted = 0
    interval_hits = []
    for row in read_csv(manifest):
        subject, key = row['subject'].strip(), row['record'].strip()
        offset = float(row['offset_s'])
        path = (manifest.parent/row['analysis_json']).resolve()
        if not subject or not key or key in records or path in used or not np.isfinite(offset):
            raise ValueError('Missing subject, duplicate recording, or invalid offset.')
        records.add(key)
        subjects.add(subject)
        used.add(path)
        study = json.loads(path.read_text(encoding='utf8'))
        if study.get('format')!='PalmPulse 2' or study.get('source') not in ('video','OpenCV'):
            raise ValueError('Use PalmPulse 2 JSON from a video.')
        reference = read_csv(manifest.parent/row['reference_csv'])
        t = np.array([float(r['time_s']) for r in reference])
        hr = np.array([float(r['bpm'] or 'nan') for r in reference])
        if not len(t) or not np.isfinite(t).all() or (np.diff(t)<=0).any():
            raise ValueError('Reference timestamps must be strictly increasing.')
        for win in study['series']:
            total += 1
            accepted += win['bpm'] is not None
            a,b = win['start']+offset,win['end']+offset
            mask = (t>=a)&(t<b)&np.isfinite(hr)&(hr>0)
            # Require occupied one-second bins. A dense burst is insufficient.
            if b-a<9.55 or np.unique(np.floor(t[mask]-a)).size<.75*(b-a):
                continue
            eligible += 1
            if win['bpm'] is None:
                continue
            target = float(np.median(hr[mask]))
            groups[subject].append(win['bpm']-target)
            if win.get('interval'):
                lo,hi = win['interval']
                interval_hits.append(lo<=target<=hi)
    if not total:
        raise ValueError('No windows to evaluate.')
    valid = sum(map(len,groups.values()))
    output = dict(records=len(records),subjects=len(subjects),windows=total,accepted=accepted,
                  coverage=accepted/total,reference_windows=eligible,paired=valid,
                  paired_coverage=valid/eligible if eligible else None,paired_subjects=len(groups))
    if valid:
        errors = np.concatenate(list(groups.values()))
        macro = np.array([np.abs(g).mean() for g in groups.values()])
        means = np.array([np.mean(g) for g in groups.values()])
        output.update(mae=np.abs(errors).mean(),rmse=np.sqrt(np.mean(errors**2)),bias=errors.mean(),
                      subject_mae=macro.mean(),within_5_bpm=np.mean(np.abs(errors)<=5),
                      model_interval_coverage=np.mean(interval_hits) if interval_hits else None)
        if len(macro)>1:
            boot = np.random.default_rng(42).choice(macro,(2000,len(macro))).mean(1)
            output['subject_mae_95_ci']=np.percentile(boot,[2.5,97.5]).tolist()
            output['subject_limits_of_agreement']=(means.mean()+np.array([-1.96,1.96])*means.std(ddof=1)).tolist()
    return output


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('manifest',type=Path)
    args=parser.parse_args()
    print(json.dumps(assess(args.manifest),allow_nan=False,indent=2))
