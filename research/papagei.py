"""Optional CPU bridge for a trusted local PaPaGei-S checkout and checkpoint.

Run with the upstream repository on PYTHONPATH and its dependencies installed.
No package, source, weights or signal is fetched by this script.
"""
import argparse
import hashlib
import json
from pathlib import Path
import numpy as np


def read_ppg(path):
    if path.stat().st_size > 12_000_000:
        raise ValueError('CSV exceeds 12 MB')
    with path.open(encoding='utf-8-sig') as stream:
        if stream.readline().strip().split(',')[:2] != ['time_s', 'ppg']:
            raise ValueError('Expected time_s,ppg CSV from Pulse methods')
        t, x = np.loadtxt(stream, delimiter=',', usecols=(0, 1), unpack=True, ndmin=2)
    if len(x) < 120 or not np.isfinite([t, x]).all() or np.std(x) < 1e-8:
        raise ValueError('Invalid, flat or short record')
    dt = np.diff(t)
    fs = int(round(1 / np.median(dt))) if min(dt) > 0 else 0
    if not 12 <= fs <= 500 or max(abs(dt*fs-1)) > .005 or not 10 <= len(x)/fs <= 120.1:
        raise ValueError('Use 10–120 seconds of uniformly sampled data at an integer rate')
    return x, fs


def extract(x, fs, weights):
    import torch
    from models.resnet import ResNet1DMoE
    from preprocessing.ppg import preprocess_one_ppg_signal
    from linearprobing.utils import resample_batch_signal

    model = ResNet1DMoE(in_channels=1, base_filters=32, kernel_size=3, stride=2,
                        groups=1, n_block=18, n_classes=512, n_experts=3)
    state = torch.load(weights, map_location='cpu', weights_only=True)
    state = state.get('state_dict', state)
    model.load_state_dict({k.removeprefix('module.'): v for k, v in state.items()}, strict=True)
    model.eval()
    cleaned, _, _ = preprocess_one_ppg_signal(waveform=x, frequency=fs)
    n = len(cleaned)//(fs*10)
    windows = np.asarray(cleaned)[:n*fs*10].reshape(n, fs*10)
    segments = resample_batch_signal(windows, fs_original=fs, fs_target=125, axis=-1)
    tensor = torch.as_tensor(np.ascontiguousarray(segments), dtype=torch.float32).unsqueeze(1)
    if tensor.shape != (n, 1, 1250) or not torch.isfinite(tensor).all():
        raise ValueError('Unexpected preprocessing output')
    with torch.inference_mode():
        features = model(tensor)[0].cpu().numpy()
    if features.shape != (n, 512) or not np.isfinite(features).all():
        raise ValueError('Unexpected output for PaPaGei-S')
    return features


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('csv', type=Path)
    parser.add_argument('weights', type=Path)
    args = parser.parse_args()
    x, fs = read_ppg(args.csv)
    features = extract(x, fs, args.weights)
    print(json.dumps(dict(model='PaPaGei-S', segment_seconds=10, input_hz=fs,
                          weights_sha256=hashlib.sha256(args.weights.read_bytes()).hexdigest(),
                          embeddings=features.tolist()), allow_nan=False))


if __name__ == '__main__':
    main()
