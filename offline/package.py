"""Build the standalone distribution with synthetic tests and the attributed BIDMC excerpts."""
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
                         'clip-review','studio-math','studio-spatial','studio-protocol','studio-evidence','ecg-audit'):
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
