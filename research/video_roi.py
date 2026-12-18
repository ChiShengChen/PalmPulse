"""Fixed-ROI green-channel baseline for local PURE or UBFC recordings."""
import argparse
import csv
import json
import math
from pathlib import Path
import re

import cv2
import numpy as np


def value(frame, roi):
    if frame is None:
        raise ValueError('Unreadable frame')
    x, y, width, height = roi
    h, w = frame.shape[:2]
    if min(x, y) < 0 or min(width, height) < 8 or x+width > w or y+height > h:
        raise ValueError('Use an in-frame ROI of at least 8 x 8 pixels')
    green = frame[y:y+height, x:x+width, 1]
    return -float(green.mean())


def rows(kind, path, roi):
    if kind == 'pure':
        ref = json.loads(next(path.glob('*.json')).read_text())
        origin = int(ref['/FullPackage'][0]['Timestamp'])
        frames = sorted((int(re.search(r'(\d+)$', f.stem)[1]), f) for f in path.rglob('*.png'))
        for stamp, frame in frames:
            yield (stamp-origin)/1e9, value(cv2.imread(str(frame)), roi)
    elif kind == 'ubfc':
        capture = cv2.VideoCapture(str(path/'vid.avi'))
        try:
            fps = capture.get(cv2.CAP_PROP_FPS)
            if not capture.isOpened() or not 15 <= fps <= 240:
                raise ValueError('Unsupported video or frame rate')
            i = 0
            while True:
                ok, frame = capture.read()
                if not ok:
                    break
                yield i/fps, value(frame, roi)
                i += 1
        finally:
            capture.release()
    else:
        raise ValueError('Unknown data source')


def convert(kind, path, roi, offset=0):
    if not math.isfinite(offset):
        raise ValueError('Invalid clock offset')
    records = list(rows(kind, path, roi))
    t = np.array([v[0] for v in records])
    if len(t) < 200 or np.any(np.diff(t) <= 0) or np.max(np.diff(t)) > .2:
        raise ValueError('Check duration, dropped frames and timestamps')
    with (path/'camera.csv').open('x', newline='') as out:
        writer = csv.writer(out)
        writer.writerow(['time_s', 'ppg'])
        for stamp, green in records:
            writer.writerow([f'{stamp+offset:.9f}', f'{green:.8f}'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('kind', choices=['pure', 'ubfc'])
    parser.add_argument('folder', type=Path)
    parser.add_argument('--roi', type=int, nargs=4, metavar=('X', 'Y', 'W', 'H'), required=True)
    parser.add_argument('--offset', type=float, default=0, help='Add this many seconds to camera times')
    args = parser.parse_args()
    convert(args.kind, args.folder, args.roi, args.offset)
