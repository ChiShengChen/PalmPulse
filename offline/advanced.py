"""Local-only serialization of image features and rigid two-patch tracking."""
import base64
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
import cv2 as cv
import numpy as np


def write_study(frames, dest, approximate, lang='zh-Hant'):
    node = shutil.which('node')
    if not node:
        raise ValueError('進階訊號分析需要 Node.js 20 以上版本。')
    with TemporaryDirectory() as tmp:
        path = Path(tmp)/'features.jsonl'
        with path.open('w', encoding='utf8') as out:
            for frame in frames:
                f = frame.copy()
                f['time'] = f.pop('t')
                f['zones'] = np.nan_to_num(f['zones']).ravel().tolist()
                for key in ('bg', 'bgLight'):
                    if not np.isfinite(f[key]):
                        f[key] = None
                for key in ('map', 'green'):
                    f[key] = base64.b64encode(f[key].tobytes()).decode('ascii')
                print(json.dumps(f, allow_nan=False, separators=(',', ':')), file=out)
        p = subprocess.run([node, str(Path(__file__).with_name('research.mjs')), str(path),
                            str(dest), 'estimated' if approximate else 'measured', lang],
                           encoding='utf8', capture_output=True)
        if p.returncode:
            raise ValueError('進階訊號分析失敗。'+p.stderr[-600:])
        return json.loads(p.stdout)


class PairTracker:
    """Keep two initial green patches. Both must support the displacement."""
    def __init__(self, rgb, points, radius):
        h, w = rgb.shape[:2]
        self.dims = np.array([w-1, h-1])
        self.base = np.rint(np.asarray(points)*self.dims).astype(int)
        r = max(5, round(min(h,w)*1.25*radius))
        self.limit = max(4, round(min(h,w)*.036))
        self.shift = np.zeros(2, dtype=int)
        self.patches = []
        for x,y in self.base:
            x0, y0 = max(0,x-r), max(0,y-r)
            self.patches.append((x0, y0, rgb[y0:y+r+1,x0:x+r+1,1].copy()))

    def follow(self, rgb):
        h,w = rgb.shape[:2]
        matches = []
        for x0,y0,patch in self.patches:
            x, y = self.shift+[x0,y0]
            ph,pw = patch.shape
            l = self.limit
            left, top = max(0,x-l), max(0,y-l)
            region = rgb[top:y+ph+l,left:x+pw+l,1]
            if region.shape[0]<ph or region.shape[1]<pw:
                return None
            if patch.std()<2:
                continue
            score = cv.matchTemplate(region,patch,cv.TM_CCOEFF_NORMED)
            _, confidence, _, (u,v) = cv.minMaxLoc(score)
            if confidence<.64:
                return None
            matches.append([u+left-x0,v+top-y0])
        if not matches or np.ptp(np.array(matches),axis=0).max()>3:
            return None
        dx,dy = np.rint(np.mean(matches,axis=0)).astype(int)
        for x0,y0,patch in self.patches:
            x,y = x0+dx,y0+dy
            ph,pw = patch.shape
            if x<0 or y<0 or x+pw>w or y+ph>h:
                return None
            diff = rgb[y:y+ph,x:x+pw,1].astype(float)-patch
            if diff.std()+.25*abs(diff.mean())>15:
                return None
        self.shift[:] = dx,dy
        return ((self.base+self.shift)/self.dims).tolist()

def sync_targets(rows):
    import signals
    if not 2 <= len(rows) <= 4:
        raise ValueError('同步比較需指定 2 至 4 個 --sync-roi。')
    targets = []
    for site, *box in rows:
        if site not in signals.SITES or site == 'auto':
            raise ValueError('請指定取樣部位代號或 custom。')
        targets.append(signals.region(site, [float(v) for v in box]))
    return targets


def write_sync(stream, info, targets, dest, lang='zh-Hant'):
    """One decode, one reference and one timestamp per row. No images leave Python."""
    import signals
    node = shutil.which('node')
    if not node:
        raise ValueError('同步比較需要 Node.js 20 以上版本。')
    with TemporaryDirectory() as tmp:
        path = Path(tmp)/'sync.jsonl'
        previous = None
        with path.open('w', encoding='utf8') as out:
            for t, rgb in stream:
                if previous is None:
                    previous = rgb.shape
                    h, w = previous[:2]
                    rects = []
                    for target in targets:
                        x, y, a, b = signals.pixel_box(target, w, h)
                        if min(a, b) < 32:
                            raise ValueError('同步取樣框寬與高都需至少 32 像素。')
                        if any(x < u+r and u < x+a and y < v+s and v < y+b for u, v, r, s in rects):
                            raise ValueError('同步取樣框不可重疊。')
                        rects.append((x, y, a, b))
                    print(json.dumps(dict(targets=targets, width=w, height=h)), file=out)
                if rgb.shape != previous:
                    raise ValueError('影片解析度中途改變，請先轉為固定大小。')
                scene = signals.sample(rgb, t)
                row = []
                for x, y, a, b in rects:
                    f = signals.sample(rgb[y:y+b, x:x+a], t)
                    f['time'] = f.pop('t')
                    f['zones'] = np.nan_to_num(f['zones']).ravel().tolist()
                    for key in ('bg', 'bgLight'):
                        f[key] = scene[key] if np.isfinite(scene[key]) else None
                    row.append(f)
                print(json.dumps(row, allow_nan=False, separators=(',', ':')), file=out)
        if previous is None:
            raise ValueError('找不到影格。')
        proc = subprocess.run([node, str(Path(__file__).with_name('sync.mjs')), str(path),
                               str(dest), json.dumps(info, allow_nan=False), lang],
                              encoding='utf8', capture_output=True)
        if proc.returncode:
            raise ValueError('同步比較失敗。'+proc.stderr[-500:])
        return json.loads(proc.stdout)
