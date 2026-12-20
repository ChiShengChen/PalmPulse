"""Build the standalone distribution with synthetic tests and the attributed BIDMC excerpts."""
import json
import math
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
        def examples(source, *args):
            for lang, dest in [('zh-Hant', samples), ('en', samples/'en')]:
                subprocess.run([sys.executable, 'offline/palmpulse.py', str(source),
                                '--lang', lang, '-o', str(dest), *args], cwd=ROOT, check=True)

        examples(samples, '--research', '--a', '.655', '.18', '--b', '.50', '.55', '--radius', '.035')
        for stem,name in SAMPLES.items():
            ref = json.loads((generated/(stem+'.json')).read_text(encoding='utf8'))
            native = json.loads((samples/name/'result.json').read_text(encoding='utf8'))['pulse']
            if native['status'] != ref['status'] or native['bpm'] != ref['bpm']:
                raise ValueError('Check decoder agreement on '+name)
        # Two distinct rates in one clip make it possible to check which site
        # was measured. This is a spatial isolation test, not a human example.
        check = samples/'Synthetic-Regions.mp4'
        subprocess.run(['node','tests/sites.mjs'], cwd=ROOT, env=dict(env, PP_SITE_VIDEO=str(check)), check=True)
        sync = samples/'Synthetic-Sync.mp4'
        subprocess.run(['node','tests/sync.mjs'], cwd=ROOT, env=dict(env, PP_SYNC_VIDEO=str(sync)), check=True)
        examples(sync,
                        '--sync-roi','forehead','0','0','.333333','1',
                        '--sync-roi','wrist','.333333','0','.333333','1',
                        '--sync-roi','finger','.666666','0','.333333','1')
        pairs = json.loads((samples/'Synthetic-Sync'/'sync.json').read_text(encoding='utf8'))['pairs']
        if [p['lagSamples'] for p in pairs] != [2, 3, 1]:
            raise ValueError('Unexpected phase or time delay on synthetic synchronization example')
        for name in [*SAMPLES.values(), 'Synthetic-Sync']:
            root = samples/'en'/name
            if '<html lang="en">' not in (root/'report.html').read_text(encoding='utf8'):
                raise ValueError('Missing English report for '+name)
            series = 'waves.csv' if name == 'Synthetic-Sync' else 'series.csv'
            if (root/series).read_bytes() != (samples/name/series).read_bytes():
                raise ValueError('Locale changed waveform data for '+name)
        # Use the same labelled example as the browser's CSV download.
        ppg = subprocess.check_output(
            ['node', '--input-type=module', '-e',
             "import {exampleCSV} from './dist/ppg.js';process.stdout.write(exampleCSV())"],
            cwd=ROOT)
        (samples / 'Synthetic-PPG.csv').write_bytes(ppg)
        for source in ('BIDMC01', 'BIDMC02', 'BIDMC03', 'double', 'single'):
            csv = subprocess.check_output(['node', 'offline/methods.mjs', source, '--csv'], cwd=ROOT)
            (samples / (source+'.csv')).write_bytes(csv)
        # Synchronized, fully synthetic test vectors. Keep subjects and device codes fictitious.
        linked = samples / 'Linked'
        linked.mkdir()
        subprocess.run(['node','--input-type=module','-e',"""
import {writeFileSync} from 'node:fs'
import {linkDemo,linkedEpoch,linkCSV,annotationCSV} from './dist/palm-link.js'
const epoch=linkedEpoch(linkDemo(),null,1,'alpha',0,0,0)
writeFileSync(process.argv[1],linkCSV(epoch))
writeFileSync(process.argv[2],annotationCSV([{time:5,label:'DEMO A',duration:0.5}]))
""",str(linked/'Simulated-EEG-Pulse-ECG.csv'),str(linked/'events.csv')],cwd=ROOT,check=True)
        # A single artificial 74 BPM pair exercises the full file picker, including the offset schema.
        trial = samples / 'Trial7'
        trial.mkdir()
        (trial / 'A.mp4').write_bytes((samples / 'Synthetic-74BPM.mp4').read_bytes())
        with (trial / 'A.ref.csv').open('w', encoding='ascii') as f:
            f.write('time_s,ppg\n')
            for i in range(1500):
                phase = 2*math.pi*74*i/6000
                f.write(f'{i/100:.2f},{math.sin(phase)+0.1*math.cos(2*phase):.6f}\n')
        (trial / 'manifest.csv').write_text(
            'record,subject,device,offset_s,condition,tone\nA,Demo01,Sim,0,stable,unknown\n',
            encoding='ascii')
        batch = samples / 'DeviceDemo'
        batch.mkdir()
        manifest = ['record,subject,device,offset_s']
        for i, (person, device, bpm) in enumerate([('S1','A',72),('S1','B',72),('S2','A',84),('S3','B',90)]):
            name = f'sim{i+1}'
            manifest.append(f'{name},{person},{device},0')
            def synthetic(t):
                a = 2*math.pi*t*bpm/60
                return math.sin(a)+.13*math.sin(2*a)+.02*math.cos(2*math.pi*t*(i+2.4))
            raw = ''.join(f'{j/100:.2f},{synthetic(j/100):.7f}\n' for j in range(3000))
            (batch/(name+'.csv')).write_text('time_s,ppg_demo\n'+raw)
            (batch/(name+'.ref.csv')).write_text('time_s,bpm\n'+''.join(f'{j},{bpm}\n' for j in range(30)))
        (batch/'manifest.csv').write_text('\n'.join(manifest)+'\n')
        with ZipFile(target, 'w', compression=ZIP_DEFLATED, compresslevel=9) as z:
            z.write(OUT/'PalmPulse-Offline.html','PalmPulse-Offline.html')
            z.write(ROOT/'offline/README.md','README.md')
            z.write(ROOT/'offline/README.en.md','README.en.md')
            for filename in ('palmpulse.py','language.py','colour.py','signals.py','report.py','advanced.py','research.mjs','sync.mjs','harmonics.mjs','methods.mjs','requirements.txt'):
                z.write(ROOT/'offline'/filename,'offline/'+filename)
            z.writestr('dist/package.json','{"type":"module"}')
            for name in ('en','i18n','csv','rppg','sites','sync','research','experience','harmonics','physio','sources','spatial','spectral','gains',
                         'atlas-data','atlas-bench','atlas','compare','contrast','embedding','methods','study',
                         'encoder-spec','encoder-demo','probe-results','foundation','foundation-data','checks','validation','dynamics','signal-audit',
                         'verification','field-results','external-results','channel-features','window-review','rgb-results','reference-clips',
                         'clip-review','studio-math','studio-spatial','studio-protocol','studio-evidence','ecg-audit',
                         'palm-field','palm-math','palm-link','palm-policy','palm-audit','trial','trial-reference','trial-stats','trial-evidence'):
                z.write(ROOT/'dist'/(name+'.js'),'dist/'+name+'.js')
            z.write(ROOT/'dist/palm.webp','dist/palm.webp')
            for file in sorted((ROOT/'research').iterdir()):
                if file.suffix in ('.mjs','.py','.json','.md','.sha256'):
                    z.write(file, 'research/'+file.name)
            for file in sorted(samples.rglob('*')):
                if file.is_file():
                    z.write(file,file.relative_to(stage).as_posix())
    print(target)


if __name__ == '__main__':
    main()
