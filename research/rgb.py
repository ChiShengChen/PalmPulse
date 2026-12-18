"""BUT PPG 2.0.0. Train by ID, hold each optical prediction fixed across both references."""
import json
import sys
import subprocess
from pathlib import Path
import numpy as np
from scipy.io import loadmat
import hashlib

from benchmark import ROOT, HASH
from phone import fit
from phone_reference import rows, summary

SOURCE = ('Nemcova et al. (2024), BUT PPG v2.0.0, PhysioNet doi:10.13026/tn53-8153, '
          'CC BY 4.0 https://creativecommons.org/licenses/by/4.0/. Derived 10 s RGB channels '
          'standardized and rounded separately, ECG QRS event times in ms. See research/RGB.md.')
BIDMC = ('Pimentel et al., BIDMC PPG and Respiration Dataset v1.0.0, PhysioNet '
         'doi:10.13026/C2208R. ODC-By 1.0 https://opendatacommons.org/licenses/by/1-0/. '
         'First 60 monitor HR values of records 01 to 03.')
CUTS = [.5,.7,.85]
KEYS = ('R','G','B','maxV4','rgbHR','rgbQRS')
SEED = 20261218


def fit_model(train, label):
    return fit([dict(v=c['features'],error=abs(c['bpm']-row[label]))
                for row in train for c in row['candidates'] if c])


def infer(data):
    train = [r for r in data if r['group']%3]
    test = [r for r in data if not r['group']%3]
    assert len(train)==2664 and len(test)==1176
    assert not {r['group'] for r in train} & {r['group'] for r in test}
    with subprocess.Popen(['node',str(ROOT/'rgb.mjs')],text=True,
                          stdin=subprocess.PIPE,stdout=subprocess.PIPE) as proc:
        def send(**kw):
            print(json.dumps(kw,allow_nan=False),file=proc.stdin,flush=True)
            return json.loads(proc.stdout.readline())
        for r in train:
            r.update(send(rgb=r['rgb']))
        models = [fit_model(train,label) for label in ('target','qrs')]
        send(models=models)
        for r in test:
            r.update(send(rgb=r['rgb']))
            ch = r['candidates']
            runs = send(candidates=ch)
            r['pred'] = {}
            for k,c in zip('RGB',ch):
                r['pred'][k]=(c['bpm'],c['redScore']) if c else (None,None)
            r['pred']['maxV4']=max(r['pred'].values(), key=lambda p:p[1] or 0)
            for k,d in zip(KEYS[-2:],runs):
                r['pred'][k]=(d['candidate'],d['score'])
        proc.stdin.close()
        assert proc.wait()==0
    return test,models


def rounded(x):
    return round(float(x),4)


def evaluate(data, keys=KEYS, cuts=CUTS):
    # Identical subject draws in all methods and reference conditions in each stratum.
    ids, index = np.unique([r['group'] for r in data], return_inverse=True)
    n = len(ids)
    rng = np.random.default_rng(SEED)
    draws = rng.integers(n,size=(2000,n))
    mult = np.array([np.bincount(d,minlength=n) for d in draws],float)
    def sums(x):
        return np.bincount(index,weights=x,minlength=n)
    total = mult@sums(np.ones(len(data)))
    def ci(values):
        return np.quantile(values,[.025,.975]).round(4).tolist() if len(values) and n>=2 else None
    def metrics(pred, keep):
        counts = sums(keep)
        valid = counts>0
        boot_n = mult@counts
        has = boot_n>0
        out = dict(n=int(keep.sum()),ids=int(valid.sum()),coverage=rounded(keep.mean()),
                   coverage95=ci(boot_n/total),draws=int(has.sum()))
        for name, label in [('published','target'), ('qrs','qrs')]:
            errors = pred-np.array([r[label] for r in data])
            per_id = sums(np.where(keep,np.abs(errors),0))
            dist = (mult@per_id)[has]/boot_n[has]
            diff = errors[keep]
            out[name] = dict(mae=rounded(np.abs(diff).mean()) if len(diff) else None,
                bias=rounded(diff.mean()) if len(diff) else None,
                macroMAE=rounded((per_id[valid]/counts[valid]).mean()) if len(diff) else None,
                within5=int((np.abs(diff)<=5).sum()),
                mae95=ci(dist) if valid.sum()>=2 else None)
        return out
    result = dict(total=len(data),ids=n,methods={})
    common = np.ones(len(data),bool)
    estimates = {}
    for key in keys:
        pred,score = np.asarray([r['pred'][key] for r in data],float).T
        estimates[key] = pred,score
        valid = np.isfinite(pred)&np.isfinite(score)
        common &= valid
        result['methods'][key] = [dict(cut=c,**metrics(pred, valid&(score>=c))) for c in cuts]
    # Fixed budget, using no reference during ranking. All methods can score every
    # member of this common pool. Ties broken by recording order.
    result['common']=int(common.sum())
    for k,(pred,scores) in estimates.items():
        sorted_idx=np.argsort(-np.where(common,scores,-np.inf),kind='stable')
        sel=np.zeros(len(data),bool)
        sel[sorted_idx[:int(common.sum())//10]]=True
        result['methods'][k].append(dict(cut='top10',**metrics(pred,sel)))
    # Paired resampling preserves dependence of acceptance, coverage and error.
    # Also score both estimators on the intersection without treating it as
    # representative of every window either method accepts.
    doses = {}
    for key in ['R','G','maxV4','rgbHR']:
        pred,score = estimates[key]
        keep = np.isfinite(pred)&(score>=.70)
        counts = sums(keep)
        boot_n = mult@counts
        doses[key] = (pred,keep,counts,boot_n)
    result['versus'] = {}
    for comparator in ['R','G','maxV4']:
        a, valid_a, ca, na = doses['rgbHR']
        b, valid_b, cb, nb = doses[comparator]
        usable = (na>0)&(nb>0)
        joint = valid_a&valid_b
        nj = mult@sums(joint)
        ok = nj>0
        diff = dict(both=int(joint.sum()),onlyRGB=int((valid_a&~valid_b).sum()),
                    onlyBaseline=int((valid_b&~valid_a).sum()),
                    coveragePP=rounded(100*(valid_a.mean()-valid_b.mean())),
                    coveragePP95=ci(100*(na-nb)/total), draws=int(usable.sum()),
                    bothIDs=int((sums(joint)>0).sum()))
        for name,label in [('published','target'),('qrs','qrs')]:
            t = np.array([r[label] for r in data])
            ea, eb = np.abs(a-t), np.abs(b-t)
            da, db = ea[valid_a], eb[valid_b]
            ga = mult@sums(np.where(valid_a,ea,0))
            gb = mult@sums(np.where(valid_b,eb,0))
            ds = (ga[usable]/na[usable])-(gb[usable]/nb[usable])
            shared = mult@sums(np.where(joint,ea-eb,0))
            diff[name] = dict(conditionalDelta=rounded(da.mean()-db.mean()) if len(da) and len(db) else None,
                              conditional95=ci(ds) if min((ca>0).sum(),(cb>0).sum())>=2 else None,
                              sharedDelta=rounded((ea-eb)[joint].mean()) if joint.any() else None,
                              shared95=ci(shared[ok]/nj[ok]) if diff['bothIDs']>=2 else None)
        result['versus'][comparator] = diff
    return result


def monitor(matfile):
    if hashlib.sha256(matfile.read_bytes()).hexdigest()!=HASH:
        raise ValueError('Expected BIDMC v1.0.0 MAT')
    recs = loadmat(matfile,simplify_cells=True)['data'][:3]
    return {'BIDMC%02d'%(i+1):[float(v) if np.isfinite(v) else None
                for v in r['ref']['params']['hr']['v'][:60]] for i,r in enumerate(recs)}


def main():
    data = list(rows(Path(sys.argv[1])))
    test,models = infer(data)
    audit = summary(data)
    cohorts = {'all':test}
    for site in ('finger','ear'):
        cohorts[site]=[r for r in test if r['site']==site]
        for moving in (False,True):
            cohorts[site+str(int(moving))]=[r for r in cohorts[site] if r['moving']==moving]
    cohorts['discordant']=[r for r in test if abs(r['target']-r['qrs'])>5]
    cohorts['concordant']=[r for r in test if abs(r['target']-r['qrs'])<=5]
    result = {k:evaluate(v) for k,v in cohorts.items()}
    old = result['all']['methods']['R'][1]
    assert old['n']==42 and abs(old['published']['mae']-4.40)<.01
    for k,v in result['all']['methods'].items():
        print(k, [(s['cut'],s['n'],s['published']['mae'],s['qrs']['mae']) for s in v])
    clips = {}
    for k in ['finger0','finger1','ear0','ear1']:
        r=next(x for x in cohorts[k] if x['morphology'] is not None)
        clips['BUT-'+k[:-1]+'-'+k[-1]]=dict(g=r['rgb'][1],b=r['rgb'][2],qrsMs=r['times'])
    export = {'source':SOURCE,'seed':SEED,'trainingIDs':26,'trainingWindows':2664,
              'referenceAudit':audit,'groups':result,'models':dict(zip(KEYS[-2:],models))}
    folder = ROOT.parent/'dist'
    def write(name,variables):
        with (folder/name).open('w') as f:
            print('// Generated by research/rgb.py. See research/RGB.md for attribution and limits.',file=f)
            for var,obj in variables.items():
                print('export const '+var+'='+json.dumps(obj,allow_nan=False,separators=(',',':')),file=f)
    write('rgb-results.js',{'rgbResults':export})
    write('reference-clips.js',{'rgbSource':SOURCE,'rgbClips':clips,
                                  'monitorSource':BIDMC,'monitorHR':monitor(Path(sys.argv[2]))})


if __name__=='__main__':
    main()
