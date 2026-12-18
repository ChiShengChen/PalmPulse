"""Publish aggregate transfer metrics only. Input is the output of research/external.py."""
import json
from pathlib import Path
import sys

def pack(root, destination):
    keep = ['source','reference','total','subjects','valid','rawMAE','passed','mae','within',
            'cutoffs','brier','bins','directN','directMAE']
    def summary(obj):
        return {k:obj[k] for k in keep if k in obj}
    data = {}
    for name in ('dalia','wesad'):
        raw=json.loads((root/(name+'.json')).read_text())
        if raw.get('source')!=name or raw.get('subjects')!=15:
            raise ValueError('Expected a full transfer run of '+name)
        data[name]=summary(raw)
        if 'contexts' in raw:
            data[name]['contexts']={k:summary(raw['contexts'][k]) for k in ('1','2','3','4')}
    header = ('// PPG-DaLiA, Reiss et al., UCI doi:10.24432/C53890 CC BY 4.0\n'
              '// WESAD, Schmidt et al., 2018. Aggregate research results. See research/WORKSPACE.md\n')
    destination.write_text(header+'export const external='+json.dumps(data,allow_nan=False,separators=(',',':'))+'\n')

if __name__=='__main__':
    pack(Path(sys.argv[1]), Path(sys.argv[2]))
