"""Fast grouped ridge, timestamp and participant-bootstrap checks, no checkpoint needed."""
import sys
import tempfile
from pathlib import Path
import unittest
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'research'))
from papagei import prepare, read_ppg
from probes import loo, metrics


class ProbeTest(unittest.TestCase):
    def test_grouping(self):
        rng = np.random.default_rng(2026)
        g = np.repeat(['a', 'b', 'c', 'd'], [6, 2, 4, 5])
        y = rng.normal(size=(len(g), 2))
        for p in (3, 32):
            x = rng.normal(size=(len(g), p))
            a = loo(x, g, y)
            # Even a huge change to every test label in an ID must have no effect.
            test = g == 'a'
            b = loo(x, g, y+test[:, None]*1000)
            np.testing.assert_allclose(a[test], b[test])
            np.testing.assert_allclose(a, loo(x*13+7, g, y), atol=1e-10)
        np.testing.assert_allclose(loo(x*0, g, y), loo(None, g, y))

    def test_weighting(self):
        g = np.array([1, 1, 1, 2])
        y = np.zeros((4, 2))
        m = metrics({'Welch': y, 'test': np.array([[0, 2]]*3+[[6, 4]])}, g, y)
        self.assertEqual(m['test']['hr']['mae'], [3., 0., 6.])
        self.assertEqual(m['test']['respiration']['minusWelch'], [3., 2., 4.])

    def test_input(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)/'signal.csv'
            t = np.arange(609)/29.97
            x = np.sin(7.69*t)+.45*np.cos(13.7*t)
            def save():
                np.savetxt(path, np.c_[t,x], delimiter=',', comments='', header='time_s,ppg')
            save()
            result = prepare(*read_ppg(path))
            self.assertEqual(result.shape, (2, 1250))
            np.testing.assert_allclose(result[:,0], [.16011798,.25843498], atol=1e-6)
            t[5] += .01
            save()
            with self.assertRaises(ValueError):
                read_ppg(path)
            for bad, fs in [(x, 15), (x[:249], 25), (x*0, 30)]:
                with self.assertRaises(ValueError):
                    prepare(bad, fs)


if __name__ == '__main__':
    unittest.main()
