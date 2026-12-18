"""Offline PaPaGei-S projection with the released 512-D head. See MODEL.md."""
import argparse
import hashlib
import io
import json
import math
from pathlib import Path

import numpy as np
from scipy.signal import cheby2, filtfilt, sosfiltfilt

SHA = '79d68671e51bdc951fee853e5a8241099e38148ff26ed888b843849332e0b988'
SIZE = 23339216
PROTOCOL = 'PalmPulse-125z-v1'
SOS = cheby2(4, 20, [.5, 12], btype='bandpass', fs=125, output='sos')
BOX = np.ones(6)/6


def read_ppg(path):
    if path.stat().st_size > 12_000_000:
        raise ValueError('CSV exceeds 12 MB')
    with path.open(encoding='utf-8-sig') as stream:
        if stream.readline().strip() not in ('time_s,ppg', 'time_s,ppg,resp'):
            raise ValueError('Expected time_s,ppg CSV from Pulse methods')
        t, x = np.loadtxt(stream, delimiter=',', usecols=(0, 1), unpack=True, ndmin=2)
    if len(x) < 250 or not np.isfinite([t, x]).all() or np.std(x) < 1e-8:
        raise ValueError('Invalid, flat or short record')
    dt = np.diff(t)
    if min(dt) <= 0:
        raise ValueError('Timestamps must increase')
    fs = (len(t)-1)/(t[-1]-t[0])
    if abs(fs-round(fs)) < .0001:
        fs = round(fs)
    if max(abs(dt*fs-1)) > .005:
        raise ValueError('Use uniformly resampled time_s,ppg from Pulse methods')
    validate(x, fs)
    return x, fs


def validate(x, fs):
    if not 25 <= fs <= 500 or not 9.999999 <= len(x)/fs <= 120.1 or not np.isfinite(x).all():
        raise ValueError('Expected 10–120 s at 25–500 Hz')


def resample(x, fs):
    """Shared reflected, windowed sinc kernel for fractional camera rates."""
    x = np.asarray(x, dtype=np.float64)
    validate(x, fs)
    n = int(np.floor(len(x)*125/fs+1e-5))
    if fs == 125:
        return x.copy()
    q = min(1., 125/fs)*.96
    radius = math.ceil(8/q)
    t = np.arange(n)[:, None]*(fs/125)
    indices = np.floor(t).astype(int)+np.arange(-radius, radius+1)
    d = t-indices
    w = np.sinc(q*d)*(1+np.cos(np.pi*d/radius))*(np.abs(d) <= radius)
    indices = np.where(indices < 0, -indices, indices)
    indices = np.where(indices >= len(x), 2*len(x)-indices-2, indices)
    return (x[indices]*w).sum(axis=1)/w.sum(axis=1)


def normalize(windows):
    """Filter and standardize each independent 10 s window."""
    raw = np.asarray(windows, dtype=np.float64)
    if raw.ndim != 2 or raw.shape[1] != 1250 or not np.isfinite(raw).all():
        raise ValueError('Expected finite 10 s windows at 125 Hz')
    filtered = sosfiltfilt(SOS, raw, axis=1, padlen=27)
    filtered = filtfilt(BOX, [1.], filtered, axis=1, padlen=18)
    scale = filtered.std(axis=1, keepdims=True)
    if (scale < 1e-8).any() or not np.isfinite(scale).all():
        raise ValueError('Flat or invalid 10 s window')
    return ((filtered-filtered.mean(axis=1, keepdims=True))/scale).astype('float32')


def prepare(x, fs):
    y = resample(x, fs)
    return normalize(y[:len(y)//1250*1250].reshape(-1, 1250))


def verify(weights):
    if weights.stat().st_size != SIZE:
        raise ValueError('Expected the original papagei_s.pt')
    data = weights.read_bytes()
    if hashlib.sha256(data).hexdigest() != SHA:
        raise ValueError('Unrecognized checkpoint SHA-256')
    return data


class Encoder:
    """Inference-only functional graph matching ResNet1DMoE(...)[0]."""
    def __init__(self, weights):
        data = verify(weights)
        import torch
        state = torch.load(io.BytesIO(data), map_location='cpu', weights_only=True)
        self.params = {k.removeprefix('module.'): v for k, v in state.items()}

    def __call__(self, windows, batch_size=32):
        import torch
        import torch.nn.functional as f
        p = self.params

        def activate(x, prefix):
            return f.relu(f.batch_norm(x, p[prefix+'.running_mean'], p[prefix+'.running_var'],
                                       p[prefix+'.weight'], p[prefix+'.bias'], training=False))

        def conv(x, prefix, stride=1):
            left = int(stride == 1 or x.shape[-1] % 2 == 1)
            return f.conv1d(f.pad(x, (left, 1)), p[prefix+'.conv.weight'],
                            p[prefix+'.conv.bias'], stride=stride)

        result = []
        with torch.inference_mode():
            for block in torch.as_tensor(windows, dtype=torch.float32).split(batch_size):
                x = activate(conv(block[:, None, :], 'first_block_conv'), 'first_block_bn')
                for i in range(18):
                    prefix = f'basicblock_list.{i}.'
                    y = activate(x, prefix+'bn1') if i else x
                    y = conv(y, prefix+'conv1', 1+i%2)
                    y = conv(activate(y, prefix+'bn2'), prefix+'conv2')
                    if i % 2:
                        x = f.max_pool1d(f.pad(x, (0, 1)), 2)
                    gap = (y.shape[1]-x.shape[1])//2
                    if gap:
                        x = f.pad(x, (0, 0, gap, gap))
                    x = y+x
                pooled = activate(x, 'final_bn').mean(-1)
                result.append(f.linear(pooled, p['dense.weight'], p['dense.bias']).numpy())
        embeddings = np.concatenate(result)
        if embeddings.shape != (len(windows), 512) or not np.isfinite(embeddings).all():
            raise ValueError('Invalid network output')
        return embeddings


def extract(x, fs, weights):
    return Encoder(weights)(prepare(x, fs))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('csv', type=Path)
    parser.add_argument('weights', type=Path)
    args = parser.parse_args()
    x, fs = read_ppg(args.csv)
    import torch
    torch.set_num_threads(min(4, torch.get_num_threads()))
    features = extract(x, fs, args.weights)
    print(json.dumps(dict(model='PaPaGei-S', protocol=PROTOCOL, segment_seconds=10, input_hz=fs,
                          weights_sha256=SHA, embeddings=features.tolist()), allow_nan=False))


if __name__ == '__main__':
    main()
