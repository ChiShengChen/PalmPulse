"""Build the standalone distribution using only generated test data."""
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'build'
SAMPLES = {'pulse-74-0': 'Synthetic-74BPM', 'global-0-40': 'Synthetic-Flicker'}


def main():
    OUT.mkdir(exist_ok=True)
    target = OUT/'PalmPulse-Standalone.zip'
    subprocess.run(['node','offline/build.mjs'], cwd=ROOT, check=True)
    with TemporaryDirectory() as temp:
        stage = Path(temp)
        generated = stage/'generated'
        env = dict(os.environ, FIXTURE_DIR=str(generated))
        env.pop('FIXTURE',None)
        subprocess.run(['node','tests/signals.mjs'], cwd=ROOT, env=env, check=True)
        samples = stage/'samples'
        samples.mkdir()
        for stem,name in SAMPLES.items():
            (generated/(stem+'.mp4')).rename(samples/(name+'.mp4'))
        subprocess.run([sys.executable,'offline/palmpulse.py',str(samples),
                        '--research','--a','.655','.18','--b','.50','.55','--radius','.035','-o',str(samples)],
                       cwd=ROOT,check=True)
        for stem,name in SAMPLES.items():
            ref = json.loads((generated/(stem+'.json')).read_text(encoding='utf8'))
            native = json.loads((samples/name/'result.json').read_text(encoding='utf8'))['pulse']
            if native['status'] != ref['status'] or native['bpm'] != ref['bpm']:
                raise ValueError('Check decoder agreement on '+name)
        # Two distinct rates in one clip make it possible to check which site
        # was measured. This is a spatial isolation test, not a human example.
        check = samples/'Synthetic-Regions.mp4'
        subprocess.run(['node','tests/sites.mjs'], cwd=ROOT, env=dict(env, PP_SITE_VIDEO=str(check)), check=True)
        with ZipFile(target, 'w', compression=ZIP_DEFLATED, compresslevel=9) as z:
            z.write(OUT/'PalmPulse-Offline.html','PalmPulse-Offline.html')
            z.write(ROOT/'offline/README.md','README.md')
            for filename in ('palmpulse.py','colour.py','signals.py','report.py','advanced.py','research.mjs','requirements.txt'):
                z.write(ROOT/'offline'/filename,'offline/'+filename)
            z.writestr('dist/package.json','{"type":"module"}')
            for name in ('rppg','sites','research','experience','physio','sources','spatial','spectral','gains'):
                z.write(ROOT/'dist'/(name+'.js'),'dist/'+name+'.js')
            z.write(ROOT/'dist/palm.webp','dist/palm.webp')
            for file in sorted((ROOT/'research').iterdir()):
                if file.suffix in ('.mjs','.py','.json','.md'):
                    z.write(file, 'research/'+file.name)
            for file in sorted(samples.rglob('*')):
                if file.is_file():
                    z.write(file,file.relative_to(stage).as_posix())
    print(target)


if __name__ == '__main__':
    main()
