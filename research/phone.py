"""Train the tiny reference model on BUT PPG and evaluate by held-out ID."""
import sys
import csv
import hashlib
import json
import re
import subprocess
import zipfile
from pathlib import Path
import numpy as np
from scipy.optimize import minimize
from scipy.special import expit
from scipy.signal import resample_poly
from scipy.io import loadmat
from benchmark import ROOT, HASH

SOURCE = ('Nemcova et al. 2024, BUT PPG v2.0.0, PhysioNet doi:10.13026/tn53-8153 '
          'https://physionet.org/content/butppg/2.0.0/ CC BY 4.0 https://creativecommons.org/licenses/by/4.0/. '
          'Derived 10 s red channel, normalized, rounded. No demographics.')
BUT_HASH = '9b910fc884f63eca1c5d3a00c5710f838e0053dce94f8a02196bd0adc2ffa33c'


def but(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != BUT_HASH:
        raise ValueError('Expected original PhysioNet BUT PPG 2.0.0 ZIP')
    with zipfile.ZipFile(path) as z:
        root = z.namelist()[0].split('/')[0] + '/'
        def table(name):
            return list(csv.reader(z.read(root+name+'.csv').decode('utf-8-sig').splitlines()))[1:]
        info = {r[0]: r[5:7] for r in table('subject-info')}
        for code, quality, hr in table('quality-hr-ann'):
            name = root+code+'/'+code+'_PPG.'
            header = z.read(name+'hea').decode().splitlines()
            site, motion = info[code]
            # Exclude 48 malformed 300-channel, one-sample records.
            if header[0].split()[1:] != ['3','30','300']:
                continue
            assert header[1].endswith('PPG_R') and header[1].split()[1]=='16'
            gain = float(header[1].split()[2].split('(')[0])
            raw = np.frombuffer(z.read(name+'dat'), dtype='<i2').reshape(300,3)[:,0]
            assert (raw != -32768).all()
            # The fixed DC offset drops out in the 10 s standardisation.
            x = raw.astype(float)/gain
            if np.std(x) > 0:
                x = (x-x.mean())/x.std()
            yield dict(group=code[:3],site='finger' if site=='1' else 'ear',
                       moving=motion!='0',target=float(hr),x=x.round(7).tolist())


def bidmc(path):
    if hashlib.sha256(path.read_bytes()).hexdigest()!=HASH:
        raise ValueError('Expected BIDMC v1.0.0 MAT')
    for r in loadmat(path,simplify_cells=True)['data']:
        for i in range(48):
            y=r['ref']['params']['hr']['v'][i*10:i*10+10]
            if np.isfinite(y).sum()<8:
                continue
            yield dict(group=r['fix']['id'],target=float(np.nanmedian(y)),
                       x=resample_poly(r['ppg']['v'][1250*i:1250*i+1250],6,25).tolist())


def features(rows):
    with subprocess.Popen(['node',str(ROOT/'quality.mjs')],stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE,text=True) as p:
        for r in rows:
            print(json.dumps(r['x'],allow_nan=False),file=p.stdin,flush=True)
            r.update(json.loads(p.stdout.readline()))
            if 'v' in r:
                r['error'] = abs(r['hr']-r['target'])
        p.stdin.close()
        assert p.wait()==0
    return rows


def fit(rows):
    train=[r for r in rows if 'v' in r]
    x=np.array([r['v'] for r in train])
    y=np.array([r['error']<=5 for r in train],float)
    center=x.mean(0)
    scale=np.maximum(1e-6,x.std(0))
    z=np.column_stack([(x-center)/scale,np.ones(len(y))])
    def objective(w):
        h=z@w
        reg=np.r_[w[:-1],0.]
        return np.sum(np.logaddexp(0,h)-y*h)+reg@reg/2,z.T@(expit(h)-y)+reg
    result=minimize(objective,np.zeros(z.shape[1]),jac=True,method='L-BFGS-B')
    assert result.success
    w=result.x
    return dict(center=center.tolist(),scale=scale.tolist(),weights=w[:-1].tolist(),
                bias=float(w[-1]),threshold=.7)


def score(rows,model):
    def prob(r):
        z=(np.asarray(r['v'])-model['center'])/model['scale']
        return expit(z@model['weights']+model['bias'])
    valid=[r for r in rows if 'v' in r]
    accepted=[r for r in valid if prob(r)>=model['threshold']]
    direct=[abs(r['direct']-r['target']) for r in rows if 'direct' in r]
    def stats(x):
        return round(float(np.mean(x)),4) if len(x) else None
    bins=[]
    for lo,hi in ((0,.5),(.5,.7),(.7,.85),(.85,.95),(.95,1.00001)):
        sub=[r for r in valid if lo<=prob(r)<hi]
        bins.append(dict(n=len(sub),expected=stats([prob(r) for r in sub]),
                         observed=stats([r['error']<=5 for r in sub])))
    # Resample whole subjects, including those with no accepted windows.
    # Conditional MAE is undefined for replicates with zero accepted windows.
    groups=sorted(set(r['group'] for r in rows))
    rng=np.random.default_rng(20261218)
    samples=rng.integers(len(groups),size=(2000,len(groups))) if groups else None
    def bounds(x):
        return np.quantile(x,[.025,.975]).round(4).tolist() if len(x) and len(groups)>=2 else None
    def threshold(c):
        sel=[r for r in valid if prob(r)>=c]
        result=dict(cut=c,n=len(sel),mae=stats([s['error'] for s in sel]),
                    acceptedIDs=len(set(r['group'] for r in sel)))
        if samples is None:
            return result
        counts=np.array([[sum(r['group']==g for r in rows),sum(r['group']==g for r in sel),
                          sum(r['error'] for r in sel if r['group']==g)] for g in groups])
        all_n,keep_n,errors=counts[samples].sum(axis=1).T
        ok=keep_n>0
        # With one contributing subject the resampled conditional MAE collapses.
        result.update(coverage95=bounds(keep_n/all_n),usableBootstraps=int(ok.sum()),
                      mae95=bounds(errors[ok]/keep_n[ok]) if result['acceptedIDs']>=2 else None)
        return result
    return dict(total=len(rows),subjects=len(groups),valid=len(valid),
                rawMAE=stats([r['error'] for r in valid]),passed=len(accepted),
                mae=stats([r['error'] for r in accepted]),within=stats([r['error']<=5 for r in accepted]),
                cutoffs=[threshold(c) for c in (.5,.7,.85)],
                brier=stats([(prob(r)-int(r['error']<=5))**2 for r in valid]),
                directN=len(direct),directMAE=stats(direct),bins=bins)


def main():
    rows=features(list(but(Path(sys.argv[1]))))
    assert len(rows)==3840
    test=lambda r:int(r['group'])%3==0
    train=[r for r in rows if not test(r)]
    held=[r for r in rows if test(r)]
    assert not {r['group'] for r in train}&{r['group'] for r in held}
    model=fit(train)
    report=dict(source=SOURCE, excluded=48,training=len(train),trainIDs=len(set(r['group'] for r in train)),
                model=model,held=score(held,model))
    for site in ('finger','ear'):
        for moving in (False,True):
            report[site+str(int(moving))]=score([r for r in held if r['site']==site and r['moving']==moving], model)
    report['BIDMC']=score(features(list(bidmc(Path(sys.argv[2])))),model)
    out=ROOT.parent/'dist'
    for k,v in report.items():
        if isinstance(v,dict) and 'mae' in v:
            print(k,{a:b for a,b in v.items() if a!='bins'},flush=True)
    # First usable held-out recording in file order per condition, independent of reference error.
    clips={}
    for site in ('finger','ear'):
        for moving in (False,True):
            r=next((r for r in held if r['site']==site and r['moving']==moving and 'direct' in r),None)
            if r:
                clips['BUT-'+site+'-'+str(int(moving))]=dict(site=site,motion=moving,x=r['x'],hr=r['target'])
    write=lambda obj:json.dumps(obj,allow_nan=False,separators=(',',':'))
    (out/'validation.js').write_text('// Generated by research/phone.py\n// '+SOURCE+
        '\n// BIDMC v1.0.0 https://physionet.org/content/bidmc/1.0.0/ ODC-By 1.0 https://opendatacommons.org/licenses/by/1-0/\nexport const validation='+
        write(report)+'\nexport const phoneClips='+write(clips)+'\n')


if __name__=='__main__':
    main()
