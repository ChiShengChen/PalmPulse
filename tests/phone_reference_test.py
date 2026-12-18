"""Focused tests for the BUT normal-beat decoder and held-out score table."""
import sys
import unittest
from pathlib import Path

import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'research'))
from phone_reference import qrs_samples, hr, ecg_events
from rgb import evaluate, KEYS


class CheckReferences(unittest.TestCase):
    def test_normal_skip_and_truncation(self):
        pack = lambda *x: np.asarray(x,dtype='<u2').tobytes()
        result = qrs_samples(pack(1024+100,1024+800,59<<10,0,1300,1024,1024+800,0))
        np.testing.assert_array_equal(result,[100,900,2200,3000])
        self.assertAlmostEqual(hr(result),75)
        for bad in [[],[0],[1024,1025],[59<<10,0,0],[1024,1024,1025,0],[1024,1025,1026,2<<10,0]]:
            with self.assertRaises(ValueError):
                qrs_samples(pack(*bad))

    def test_ecg(self):
        x = np.arange(10000)
        wave = sum(np.exp(-.5*((x-p)/10)**2) for p in np.arange(350,10000,800))
        self.assertAlmostEqual(hr(ecg_events(wave)),75,delta=.3)

    def test_conditional(self):
        rows = [dict(group=i//6,target=74.,qrs=77.,
                     pred={k:(75., .72 if k!='R' or i<4 else .30) for k in KEYS}) for i in range(12)]
        result = evaluate(rows)
        self.assertEqual(result['methods']['R'][1]['published']['mae'],1.)
        self.assertEqual(result['methods']['R'][1]['qrs']['mae'],2.)
        self.assertIsNone(result['methods']['R'][1]['qrs']['mae95'])
        self.assertEqual(result['versus']['R']['both'],4)
        self.assertEqual(result['versus']['R']['onlyRGB'],8)
        self.assertAlmostEqual(result['versus']['R']['coveragePP'],66.6667)
        self.assertIsNone(result['methods']['rgbHR'][2]['published']['mae'])
        self.assertEqual(result['methods']['G'][3]['n'],1)


if __name__=='__main__':
    unittest.main()
