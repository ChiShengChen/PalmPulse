"""Frozen representation benchmark. One paired cohort, grouped by BIDMC fix.id."""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path

import numpy as np
from scipy.io import loadmat
from scipy.signal import welch
from threadpoolctl import threadpool_limits

from benchmark import HASH, ROOT
from papagei import Encoder, prepare, SHA, PROTOCOL

REGULARIZATION = .01
RATES = (125, 30)


def records(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != HASH:
        raise ValueError('Expected original bidmc_data.mat from PhysioNet BIDMC 1.0.0')
    data = loadmat(path, simplify_cells=True)['data']
    assert len(data) == 53
    paired = []
    with subprocess.Popen(['node', str(ROOT/'probes.mjs')], text=True,
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE) as proc:
        for rec in data:
            assert rec['ppg']['fs'] == 125
            for j in range(8):
                x = rec['ppg']['v'][7500*j:7500*(j+1)]
                print(json.dumps(x.tolist(), allow_nan=False), file=proc.stdin, flush=True)
                rows = json.loads(proc.stdout.readline())
                hr = rec['ref']['params']['hr']['v'][60*j:60*(j+1)]
                if np.isfinite(hr).sum() < 45 or not all(rows):
                    continue
                labels = rec['ref']['breaths']
                rr = [np.sum((a > j*7500) & (a <= (j+1)*7500)) for a in
                      (np.asarray(labels['ann1']), np.asarray(labels['ann2']))]
                if min(rr) < 1:
                    continue
                rows[0]['signal'] = x
                paired.append((str(rec['fix']['id']), [np.nanmedian(hr), np.mean(rr)], rows))
        proc.stdin.close()
        assert proc.wait() == 0
    return paired


def loo(features, groups, targets):
    """Ridge with train-only centering and scaling to unit mean squared norm."""
    predictions = np.full_like(targets, np.nan, dtype=float)
    for held in np.unique(groups):
        test = groups == held
        train = ~test
        y0 = targets[train].mean(axis=0)
        predictions[test] = y0
        if features is None:
            continue
        x0 = features[train].mean(axis=0)
        x = features[train]-x0
        lam = REGULARIZATION * np.sum(x*x)
        if lam < 1e-12:
            continue
        y = targets[train]-y0
        if x.shape[0] < x.shape[1]:
            coef = x.T @ np.linalg.solve(x@x.T+lam*np.eye(len(x)), y)
        else:
            coef = np.linalg.solve(x.T@x+lam*np.eye(x.shape[1]), x.T@y)
        predictions[test] += (features[test]-x0)@coef
    if not np.isfinite(predictions).all():
        raise ValueError('Non-finite predictions')
    return predictions


def metrics(predictions, groups, targets):
    unique = np.unique(groups)
    draws = np.random.default_rng(3201).integers(len(unique), size=(2000, len(unique)))
    errors = {key: np.array([np.abs((p-targets)[groups == g]).mean(0) for g in unique])
              for key, p in predictions.items()}
    def stats(delta):
        return [round(float(v), 4) for v in (delta.mean(), *np.quantile(delta[draws].mean(1), [.025, .975]))]
    return {name: {key: {'mae': stats(e[:, i]), 'minusWelch': stats(e[:, i]-errors['Welch'][:, i])}
                   for i, key in enumerate(('hr', 'respiration'))} for name, e in errors.items()}


def evaluate(paired, encoder, index):
    groups = np.asarray([item[0] for item in paired])
    targets = np.asarray([item[1] for item in paired], float)
    rows = [item[2][index] for item in paired]
    fs = RATES[index]
    signals = np.array([r['signal'] for r in rows])
    assert signals.shape == (len(rows), 60*fs)
    inputs = np.concatenate([prepare(x, fs) for x in signals])
    embeddings = encoder(inputs).reshape(len(rows), 6, 512).mean(1)
    freq, power = welch(signals, fs=fs, nperseg=fs*20, noverlap=fs*10)
    spectrum = np.sqrt(power[:, (freq >= .1) & (freq <= 5)])
    spectrum /= np.linalg.norm(spectrum, axis=1, keepdims=True)
    methods = {name: np.array([r[name] for r in rows]) for name in ('shape','Haar','InfoNCE')}
    methods.update({'Welch': spectrum, 'PaPaGei-S': embeddings.astype(float)})
    predictions = {'mean': loo(None, groups, targets)}
    for name, features in methods.items():
        predictions[name] = loo(features, groups, targets)
    direct = np.abs(np.array([r['bpm'] for r in rows])-targets[:, 0])
    return dict(hz=fs, direct_hr_mae=round(float(np.mean([direct[groups == g].mean() for g in np.unique(groups)])), 4),
                models=metrics(predictions, groups, targets))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mat', type=Path)
    parser.add_argument('weights', type=Path)
    args = parser.parse_args()
    import torch
    torch.set_num_threads(3)
    encoder = Encoder(args.weights)
    paired = records(args.mat)
    ids = len({row[0] for row in paired})
    print('Paired', len(paired), 'minutes,', ids, 'IDs', flush=True)
    results = dict(source='PhysioNet BIDMC 1.0.0', doi='10.13026/C2208R',
                   license='ODC-By 1.0 https://opendatacommons.org/licenses/by/1-0/',
                   split='leave one fix.id out', weighting='equal ID after within-ID mean',
                   window_seconds=60, bootstrap_seed=3201, model_doi='10.5281/zenodo.13983110',
                   protocol=PROTOCOL, sha256=SHA, total=424,
                   n=len(paired), groups=ids, ridge=REGULARIZATION, bootstrap=2000,
                   units=['BPM', 'breaths/min'], estimates=['mean','2.5%','97.5%'], rates=[])
    with threadpool_limits(limits=1, user_api='blas'):
        for i in range(2):
            result = evaluate(paired, encoder, i)
            print(result, flush=True)
            results['rates'].append(result)
    path = ROOT.parent/'dist'/'probe-results.js'
    path.write_text('// Generated by research/probes.py. https://physionet.org/content/bidmc/1.0.0/ ODC-By 1.0 https://opendatacommons.org/licenses/by/1-0/\nexport const probes='+
                    json.dumps(results, allow_nan=False, separators=(',', ':'))+'\n')


if __name__ == '__main__':
    main()
