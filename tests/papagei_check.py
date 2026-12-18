"""Optional parity check with the authors' resnet.py on PYTHONPATH."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
import torch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'research'))
from papagei import Encoder, prepare, resample


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('weights', type=Path)
    args = parser.parse_args()
    encoder = Encoder(args.weights)
    from resnet import ResNet1DMoE
    model = ResNet1DMoE(in_channels=1, base_filters=32, kernel_size=3, stride=2,
                        groups=1, n_block=18, n_classes=512, n_experts=3)
    model.load_state_dict(encoder.params, strict=True)
    model.eval()
    torch.set_num_threads(2)
    for name, rate in [('BIDMC01', 125), ('BIDMC02', 125), ('BIDMC03', 125), ('double', 30)]:
        raw = json.loads(subprocess.check_output([
            'node', '--input-type=module', '-e',
            "import {example} from './dist/atlas.js';console.log(JSON.stringify(Array.from(example('"+name+"').x)))"
        ], cwd=ROOT))
        x = np.array(raw)
        if rate == 30:
            x = np.interp(np.arange(1800)/30, np.arange(len(x))/125, x)
        windows = prepare(x, rate)
        with torch.inference_mode():
            reference = model(torch.tensor(windows)[:, None])[0].numpy()
        ours = encoder(windows)
        np.testing.assert_allclose(ours, reference, rtol=1e-5, atol=1e-5)
        print(name, rate, 'Hz', list(ours.shape), 'max abs diff', np.max(np.abs(ours-reference)))
    assert len(resample(np.ones(250), 25)) == 1250


if __name__ == '__main__':
    main()
