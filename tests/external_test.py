"""Construct miniature fixtures. These check formats, not performance on those datasets."""
from pathlib import Path
import sys
import json
import unittest
from tempfile import TemporaryDirectory

import cv2
import h5py
import numpy as np
from scipy.io import savemat

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'research'))
from external import run, samples
from video_roi import convert


def wave(fs):
    return np.sin(np.arange(10*fs)*2*np.pi*1.2/fs)


class ExternalTests(unittest.TestCase):
    def setUp(self):
        self.tmp = TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)

    def validate(self, kind):
        result = run(kind, self.root)
        self.assertEqual(result['total'], 1)
        self.assertLess(result['rawMAE'], 2)

    def test_capnobase(self):
        data = {'signal': {'pleth': {'y': wave(300)}},
                'labels': {'ecg': {'peaks': np.arange(1, 3001, 250)}}}
        savemat(self.root/'one_8min.mat', data)
        self.validate('capnobase')

    def test_pulsedb(self):
        with h5py.File(self.root/'sample.mat', 'w') as f:
            g = f.create_group('Subj_Wins')
            for name, data in [('PPG_Raw', wave(125)), ('ECG_RPeaks', np.round(np.arange(12)*125/1.2)+1)]:
                ref = f.create_dataset(name, data=data)
                ds = g.create_dataset(name, (1, 1), dtype=h5py.ref_dtype)
                ds[0, 0] = ref.ref
        self.validate('pulsedb')

    def test_pure(self):
        clock = 1461234567000000000
        ref = []
        for i, x in enumerate(wave(30)):
            t = clock + round(i*1e9/30)
            img = np.full((12, 12, 3), round(140-20*x), np.uint8)
            cv2.imwrite(str(self.root/f'Image{t}.png'), img)
            ref.append(dict(Timestamp=t, Value={'pulseRate': 72}))
        (self.root/'sequence.json').write_text(json.dumps({'/FullPackage':ref}))
        convert('pure', self.root, [0, 0, 12, 12])
        self.validate('pure')
        with self.assertRaises(FileExistsError):
            convert('pure', self.root, [0, 0, 12, 12])

    def test_ubfc(self):
        w = cv2.VideoWriter(str(self.root/'vid.avi'), cv2.VideoWriter_fourcc(*'MJPG'), 30, (32, 32))
        for x in wave(30):
            w.write(np.full((32, 32, 3), round(140-20*x), np.uint8))
        w.release()
        np.savetxt(self.root/'ground_truth.txt', [wave(30), np.full(300, 72), np.arange(300)/30])
        convert('ubfc', self.root, [5, 5, 16, 16])
        self.validate('ubfc')

    def test_invalid(self):
        with self.assertRaises(ValueError):
            run('wesad', self.root)
        invalid = self.root/'long.csv'
        invalid.write_text('subject,hz,bpm,ppg\na,30,72,1 2 3\n')
        with self.assertRaises(ValueError):
            list(samples('csv', invalid))


if __name__ == '__main__':
    unittest.main()
