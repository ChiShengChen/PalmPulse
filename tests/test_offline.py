"""Run with python tests/test_offline.py. PP_FIXTURES adds paired MP4/JSON checks."""
import csv
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import cv2 as cv
import numpy as np

SOURCE = Path(__file__).resolve().parents[1] / 'offline'
sys.path.insert(0, str(SOURCE))
import colour
import palmpulse
import signals
import advanced
sys.path.insert(0,str(SOURCE.parent/"research"))
from paired import assess

POINTS = [[.25, .5], [.75, .5]]


def photo():
    rgb = np.empty((160, 240, 3), np.uint8)
    rgb[:, :120] = (197, 125, 105)
    rgb[:, 120:] = (188, 133, 105)
    return rgb


class LocalTests(unittest.TestCase):
    def test_sync_limits(self):
        same = ['wrist', '0', '0', '.5', '1']
        for rows in [[same], [same]*5, [same, ['unknown', '0', '0', '1', '1']]]:
            with self.assertRaises(ValueError):
                advanced.sync_targets(rows)
        with tempfile.TemporaryDirectory() as path:
            with self.assertRaisesRegex(ValueError, '重疊'):
                advanced.write_sync([(0.,photo())], {}, advanced.sync_targets([same,same]), Path(path)/'test')

    @unittest.skipUnless(os.environ.get('PP_SYNC_VIDEO'), 'set PP_SYNC_VIDEO to the synchronized MP4')
    def test_sync_movie(self):
        with tempfile.TemporaryDirectory() as path:
            src = Path(os.environ['PP_SYNC_VIDEO'])
            cmd = [sys.executable, str(SOURCE/'palmpulse.py'), str(src), '-o', path]
            for i, site in enumerate(['forehead', 'wrist', 'finger']):
                cmd += ['--sync-roi', site, str(i/3), '0', str(1/3), '1']
            subprocess.run(cmd, check=True, capture_output=True)
            folder = Path(path)/src.stem
            result = json.loads((folder/'sync.json').read_text())
            self.assertEqual([p['lagSamples'] for p in result['pairs']], [2,3,1])
            self.assertEqual([t['bpm'] for t in result['tracks']], [75]*3)
            self.assertEqual(result['timing'], 'measured')
            self.assertTrue(all(p['coherence'] > .95 for p in result['pairs']))
            self.assertAlmostEqual(result['pairs'][1]['lagMs'], 100, delta=1)
            for filename, count in [('waves',450),('pairs',3),('windows',6)]:
                with (folder/(filename+'.csv')).open(encoding='utf-8-sig') as out:
                    self.assertEqual(len(list(csv.DictReader(out))),count)
            self.assertIn('相對延遲',(folder/'report.html').read_text())
            subprocess.run(cmd + ['--lang', 'en'], check=True, capture_output=True)
            en = Path(path)/(src.stem+'-2')
            self.assertIn('Relative lag', (en/'report.html').read_text())
            self.assertNotRegex((en/'sync.json').read_text(), '[一-鿿]')
            self.assertEqual((en/'waves.csv').read_bytes(), (folder/'waves.csv').read_bytes())

    def test_sites(self):
        for key in signals.SITES:
            target = signals.region(key)
            x, y, w, h = signals.pixel_box(target, 1280, 720)
            self.assertTrue(x>=0 and y>=0 and w>=32 and h>=32 and x+w<=1280 and y+h<=720)
        with self.assertRaises(ValueError):
            signals.region('forehead', [.9, .3, .5, .25])
        with self.assertRaises(ValueError):
            signals.region('custom', [.1, .2, np.nan, 0])
        with self.assertRaises(ValueError):
            signals.sample(photo(), 0, target=signals.region('wrist', [0, 0, .01, .01]))
        box = signals.region('cheek', [.11, .12, .3, .51])
        self.assertEqual(signals.pixel_box(box, 181, 371), (20, 45, 54, 189))
        self.assertEqual(signals.region(roi=[0, 0, .4, .8])['site'], 'custom')
        img = np.full((100, 200, 3), [65, 70, 88], dtype=np.uint8)
        img[:, :100] = [190, 130, 108]
        target = signals.region('forearm', [0, 0, .5, 1])
        f = signals.sample(img, 0, features=True, target=target)
        self.assertEqual(f['cover'], 1)
        self.assertTrue(np.isfinite(f['bgLight']))
        frames = [dict(f, t=i/25) for i in range(300)]
        self.assertEqual(signals.analyze(frames)[0]['status'], 'flat')
        self.assertEqual(signals.analyze([dict(q,bgLight=np.nan) for q in frames])[0]['status'], 'reference')

    @unittest.skipUnless(os.environ.get('PP_SITE_VIDEO'), 'set PP_SITE_VIDEO to the two-patch test MP4')
    def test_site_movie(self):
        for side, bpm in [(0, 72), (1, 108)]:
            target = signals.region('custom', [.5*side, 0, .5, 1])
            args = palmpulse.analyze_file(Path(os.environ['PP_SITE_VIDEO']), research=True, target=target)
            self.assertAlmostEqual(args[0]['pulse']['bpm'], bpm, delta=1)
            with tempfile.TemporaryDirectory() as folder:
                root = Path(folder)
                palmpulse.write_outputs(root, *args)
                result = json.loads((root/'result.json').read_text())
                report = json.loads((root/'analysis.json').read_text())
                self.assertEqual(result['experience']['target'], target)
                self.assertEqual(result['research']['experience']['target'], target)
                self.assertEqual(report['target'], target)
                self.assertAlmostEqual(report['bpm'], bpm, delta=1)
                self.assertIn('自由框選', (root/'report.html').read_text())
                for name in ['series','windows','experience','spatial','sources','beats']:
                    with (root/(name+'.csv')).open(encoding='utf-8-sig') as stream:
                        row = next(csv.DictReader(stream))
                        self.assertEqual(row['pulse_site'], 'custom')
                        self.assertAlmostEqual(float(row['roi_x']), .5*side)

    def test_experience(self):
        for bpm,over in [(86,False),(100,False),(100.5,True),(None,None)]:
            note=palmpulse.experience(dict(bpm=bpm,status='ok'))
            self.assertIs(note['rate']['over100'],over)
            self.assertFalse(note['pulseST']['evaluated'])
            self.assertFalse(note['rrNote']['evaluated'])
        note=palmpulse.experience(dict(bpm=105,status='light'))
        self.assertIsNone(note['rate']['bpm'])

    def test_paired(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            ref=root/'ref.csv'
            ref.write_text('time_s,bpm\n'+''.join(f'{t},74\n' for t in range(8,35)))
            manifest=root/'inputs.csv'
            manifest.write_text('subject,record,analysis_json,reference_csv,offset_s\n' +
                                'A,one,study.json,ref.csv,8\n')
            study=dict(format='PalmPulse 2',source='video',series=[
                dict(start=0,end=12,bpm=73.5,interval=[73,74]),
                dict(start=12,end=24,bpm=None),
                dict(start=24,end=36,bpm=80)])
            (root/'study.json').write_text(json.dumps(study))
            metrics=assess(manifest)
            self.assertEqual(metrics['reference_windows'],2)
            self.assertEqual(metrics['accepted'],2)
            self.assertEqual(metrics['paired'],1)
            self.assertEqual(metrics['mae'],.5)
            self.assertEqual(metrics['model_interval_coverage'],1)
            self.assertNotIn('study.json',json.dumps(metrics))

    def test_tracking(self):
        rgb=np.random.default_rng(13).integers(50,200,size=(120,180,3),dtype=np.uint8)
        tr=advanced.PairTracker(rgb,POINTS,.05)
        points=tr.follow(np.roll(rgb,2,axis=1))
        self.assertAlmostEqual(points[0][0],47/179)
        self.assertIsNone(tr.follow(np.zeros_like(rgb)))

    @unittest.skipUnless(os.environ.get('PP_FIXTURES'), 'Requires the MP4 fixtures')
    def test_research(self):
        clips=Path(os.environ['PP_FIXTURES'])
        with tempfile.TemporaryDirectory() as tmp:
            for name,rate in [('pulse-74-0',74),('global-0-40',None)]:
                folder=Path(tmp)/name
                folder.mkdir()
                res=palmpulse.analyze_file(clips/(name+'.mp4'),[[.655,.18],[.5,.55]],.035,
                                           research=True,track=True)
                palmpulse.write_outputs(folder,*res)
                data=json.loads((folder/'analysis.json').read_text())
                self.assertEqual(data.get('bpm'),rate)
                self.assertEqual(data['experience']['rate']['bpm'],rate)
                self.assertIs(data['experience']['rate']['over100'],False if rate else None)
                self.assertTrue((folder/'experience.csv').is_file())
                self.assertIn('脈波經驗對照',(folder/'report.html').read_text())
                self.assertEqual(data['accepted'],3 if rate else 0)
                self.assertEqual((folder/'spatial.csv').is_file(),bool(rate))
                if rate:
                    self.assertIsNone(data['pulse']['prv'])
                    self.assertGreater(len(data['spatial']['points']),100)
                with (folder/'series.csv').open(encoding='utf-8-sig') as f:
                    self.assertIn('ax',next(csv.DictReader(f)))
                self.assertIn('windows.csv',(folder/'report.html').read_text())

    def test_colour(self):
        f = colour.fields(photo())
        a = colour.compare(f, POINTS, .04)
        b = colour.compare(f, POINTS[::-1], .04)
        self.assertEqual(a['status'], 'ok')
        self.assertGreater(a['delta_ei'], 0)
        self.assertLess(a['delta_mi'], 0)
        self.assertEqual(a['delta_ei'], -b['delta_ei'])
        self.assertEqual(a['delta_mi'], -b['delta_mi'])
        overlap = colour.compare(f, [POINTS[0]]*2, .04)
        self.assertEqual(overlap['status'], 'overlap')
        self.assertIsNone(overlap['delta_ei'])
        for color in (0, 255, 127):
            rgb = np.full((180, 180, 3), color, np.uint8)
            self.assertIsNone(colour.compare(colour.fields(rgb), POINTS, .04)['delta_mi'])
            if color == 127:
                self.assertEqual(colour.compare(colour.fields(rgb,False), POINTS, .04)['delta_mi'], 0)
        rgb = photo()
        rgb[:, :120] //= 2
        self.assertEqual(colour.compare(colour.fields(rgb), POINTS, .04)['status'], 'lighting')

    def test_trend(self):
        rows = [(k/10, dict(delta_ei=k, delta_mi=-k, status='ok')) for k in range(101)]
        self.assertEqual(palmpulse.trend(rows)['delta_ei_change'], 80)
        self.assertEqual(palmpulse.trend(rows)['delta_mi_change'], -80)
        self.assertIsNone(palmpulse.trend(rows[:29])['delta_mi_change'])
        self.assertIsNone(palmpulse.trend(rows[:49]+rows[58:])['delta_mi_change'])
        rows[70][1]['status'] = 'lighting'
        self.assertIsNone(palmpulse.trend(rows)['delta_ei_change'])
        for _, r in rows:
            r['delta_ei'] = r['delta_mi'] = None
        self.assertIsNone(palmpulse.trend(rows)['delta_ei_change'])

    def test_flat_and_short(self):
        rgb = photo()
        rgb[:30] = 0
        raw = signals.sample(rgb, 0)
        frames = [dict(raw, t=i/24, zones=raw['zones']+0.0001*(i%2)) for i in range(300)]
        self.assertEqual(signals.analyze(frames[:90])[0]['status'], 'short')
        info, wave = signals.analyze(frames)
        self.assertEqual(info['status'], 'flat')
        self.assertIsNone(info['bpm'])
        self.assertIsNone(wave)

    def test_cli_and_output(self):
        with tempfile.TemporaryDirectory() as tmp:
            src = Path(tmp)/'input'
            src.mkdir()
            dest = Path(tmp)/'results'
            for name, data in [('手掌&測試', photo()), ('遮擋', np.zeros_like(photo()))]:
                (src/(name+'.png')).write_bytes(cv.imencode('.png',data[:,:,::-1])[1].tobytes())
            cmd = [sys.executable, str(SOURCE/'palmpulse.py'), str(src), '-o', str(dest),
                   '--a', '.25', '.50', '--b', '.75', '.50']
            for _ in range(2):
                subprocess.run(cmd, cwd=tmp, check=True, capture_output=True)
            self.assertEqual(len(list(dest.iterdir())), 4)
            folder = dest/'手掌&測試'
            self.assertEqual({f.name for f in folder.iterdir()},
                             {'report.html','series.csv','result.json','source.png','darkness.png','erythema.png'})
            data = json.loads((folder/'result.json').read_text(encoding='utf8'))
            self.assertIsNone(data['pulse'])
            self.assertEqual(data['colour']['status'],'ok')
            html = (folder/'report.html').read_text(encoding='utf8')
            self.assertNotIn('<script',html)
            self.assertIn('手掌&amp;測試',html)
            subprocess.run(cmd + ['--lang', 'en'], cwd=tmp, check=True, capture_output=True)
            en = dest/'手掌&測試-3'
            report = (en/'report.html').read_text(encoding='utf8')
            self.assertIn('手掌&amp;測試', report)
            self.assertIn('lang="en"', report)
            self.assertNotRegex(report.replace('手掌&amp;測試', ''), '[一-鿿]')
            self.assertEqual((en/'series.csv').read_bytes(), (folder/'series.csv').read_bytes())
            self.assertEqual(json.loads((en/'result.json').read_text())['colour'], data['colour'])
            self.assertEqual(html.count('src="data:image/png;base64,'),3)
            with (dest/'遮擋'/'series.csv').open(encoding='utf-8-sig') as fp:
                row = next(csv.DictReader(fp))
                self.assertEqual(row['delta_ei'], '')
                self.assertEqual(row['colour_status'], 'invalid_ab')

    @unittest.skipUnless(os.environ.get('PP_FIXTURES'), 'Run JS fixtures first for the cross-check')
    def test_js_agreement(self):
        folder = Path(os.environ['PP_FIXTURES'])
        clips = sorted(folder.glob('*.mp4'))
        self.assertGreaterEqual(len(clips),13)
        for path in clips:
            with self.subTest(clip=path.name):
                reference = json.loads(path.with_suffix('.json').read_text(encoding='utf8'))
                info, samples, wave, _ = palmpulse.analyze_file(path, [[.655,.18],[.5,.55]], .035)
                pulse = info['pulse']
                self.assertEqual(pulse['status'], reference['status'])
                self.assertEqual(len(samples), pulse['frames'])
                if reference['bpm'] is None:
                    self.assertIsNone(pulse['bpm'])
                    self.assertIsNone(wave)
                else:
                    self.assertAlmostEqual(pulse['bpm'], reference['bpm'], delta=.5)
                    self.assertEqual(len(wave), len(samples))
                    self.assertTrue(np.isfinite(wave).all())
                print(path.name, 'JS', reference['bpm'], 'OpenCV', pulse['bpm'], pulse['status'], flush=True)


if __name__ == '__main__':
    unittest.main(verbosity=2)
