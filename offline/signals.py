"""Offline multi-site rPPG. RGB masks, connected components, multi-region POS and quality checks.

The thresholds mirror dist/rppg.js. No learned parameters, web calls or reference
ranges for a medical population. Times are seconds, frequencies in cycles/min.
"""
import math
import cv2 as cv
import numpy as np


REASONS = {
    'short': '影片不足 10 秒。請固定相機，拍攝 20 至 30 秒。',
    'sparse': '有效取樣率過低或影格缺失。請使用原始影片。',
    'dark': '畫面過暗。請用柔和、穩定的光源照亮取樣部位。',
    'region': '未找到穩定的皮膚區域。請調整取樣範圍，保留部分背景。',
    'reference': '選區幾乎全是膚色，缺少背景可檢查閃爍。請保留一部分受光均勻的純色背景。',
    'motion': '取樣部位或相機移動過多。請固定位置再拍攝。',
    'flat': '連續影格中的色度變化不足，無法估算脈率。',
    'unstable': '各區訊號或前後段的頻率不一致，請檢查移動或照明。',
    'light': '候選頻率與背景光變化重合。請換用不閃爍的光源再拍攝。',
}


def skin(rgb):
    r, g, b = np.moveaxis(rgb.astype(np.float32), -1, 0)
    return ((r > 36) & (g > 22) & (g < 246) & (b > 12) & (r >= 1.019*g)
            & (r > 1.045*b) & (r-g < 120) & (r-b < 159)
            & (b > .29*r) & (b < 1.16*g) & (g > .38*r))


# These are initial framing templates, not detections. Keep in sync with dist/sites.js.
SITES = {
    'auto': ('自動選區', None),
    'palm': ('手掌', [.16, .12, .68, .8]),
    'forehead': ('額頭', [.32, .17, .36, .16]),
    'cheek': ('臉頰', [.27, .46, .17, .2]),
    'finger': ('手指', [.37, .18, .26, .64]),
    'wrist': ('手腕', [.29, .32, .42, .36]),
    'forearm': ('前臂', [.19, .30, .62, .40]),
    'leg': ('小腿', [.30, .16, .40, .68]),
    'custom': ('自由框選', [.25, .25, .5, .5]),
}


def region(site='auto', roi=None):
    if roi is not None and site == 'auto':
        site = 'custom'
    label, preset = SITES[site]
    if roi is None:
        roi = preset
    if roi is not None:
        if len(roi) != 4 or not all(math.isfinite(v) for v in roi):
            raise ValueError('脈波選區需四個有限數值。')
        x, y, w, h = roi
        if x < 0 or y < 0 or w <= 0 or h <= 0 or x+w > 1+1e-9 or y+h > 1+1e-9:
            raise ValueError('請使用 0 到 1 的左上角與寬高，選區須位於畫面內。')
    return dict(site=site, label=label, roi=list(roi) if roi is not None else None)


def pixel_box(target, width, height):
    if not target or not target['roi']:
        return 0, 0, width, height
    x, y, w, h = target['roi']
    l, t = math.floor(width*x+.5), math.floor(height*y+.5)
    return l, t, math.floor(width*(x+w)+.5)-l, math.floor(height*(y+h)+.5)-t


def sample(rgb, t, features=False, target=None):
    if target and target['roi']:
        x, y, w, h = pixel_box(target, rgb.shape[1], rgb.shape[0])
        if min(w, h) < 32:
            raise ValueError('脈波選區寬、高都需至少 32 像素。')
        # Keep non-skin light references from the original scene. Every other
        # feature, including the spatial grid, is computed inside the crop.
        local = sample(rgb[y:y+h, x:x+w], t, features)
        scene = sample(rgb, t)
        local.update(bg=scene['bg'], bgLight=scene['bgLight'], target=target)
        return local
    h, w = rgb.shape[:2]
    def dimension(v):
        return max(10, math.floor(36*v/max(w, h)+.5))
    H, W = dimension(h), dimension(w)
    if (h, w) != (5*H, 5*W):
        rgb = cv.resize(rgb, (5*W, 5*H), interpolation=cv.INTER_AREA)
    valid = skin(rgb)
    count = valid.reshape(H, 5, W, 5).sum((1, 3))
    sums = (rgb*valid[..., None]).reshape(H, 5, W, 5, 3).sum((1, 3))
    n, cc = cv.connectedComponents((count >= 11).astype(np.uint8), connectivity=4)
    y, x = np.indices(count.shape)
    sizes = np.bincount(cc.ravel(), weights=count.ravel(), minlength=n)
    sizes[0] = 0
    def centers(v):
        return np.bincount(cc.ravel(), weights=(count*v).ravel(), minlength=n) / np.maximum(1, sizes)
    xx, yy = centers(x), centers(y)
    score = sizes/(1+4*(((xx+.5)/W-.5)**2+((yy+.5)/H-.55)**2))
    idx = np.argmax(score)
    cx, cy, size = (float(a[idx]) if idx else 0.0 for a in (xx, yy, sizes))
    dx, dy = x-cx, y-cy
    regions = np.where(dx*dx+dy*dy < size/25*.18**2, 0, 1+(dx > 0)+2*(dy > 0))
    regions[(cc != idx) | (count < 22) | (idx == 0)] = -1
    zones = np.full((5, 3), np.nan)
    weights = []
    for z in range(5):
        take = regions == z
        weight = count[take].sum()
        weights.append(int(weight))
        if weight >= 60:
            zones[z] = (sums[take].sum(0)/weight).astype(np.float32)
    centers_rgb = rgb[2::5, 2::5]
    g = centers_rgb[:, :, 1]
    ref = centers_rgb[(count == 0) & (g > 25) & (g < 239)]
    chroma = luminance = np.nan
    if len(ref) > .06*H*W:
        red, green, blue = ref.mean(0)
        if red > 0 and blue > 0:
            chroma = math.log(2*green/(red+blue))
        luminance = math.log((red+green+blue)/3)
    frame = dict(t=t, cover=size/(25*H*W), light=float(rgb[:, :, 1].mean()),
                W=W, H=H, cx=cx, cy=cy, zones=zones, weights=weights, bg=chroma, bgLight=luminance)
    if features:
        active = (cc == idx) & (count >= 16) & (idx != 0)
        chroma_grid = np.full((H,W), np.nan, dtype='<f4')
        green_grid = np.zeros((H,W), dtype='<u2')
        r,g,b = sums[active].astype(float).T
        chroma_grid[active] = np.log(2*g/(r+b))
        green_grid[active] = np.floor(.5+256*g/count[active])
        frame.update(map=chroma_grid,green=green_grid)
    return frame


def rms(x):
    return float(np.sqrt(np.mean(x*x)))


def pos(rgb, fs):
    n = len(rgb)
    length = math.floor(1.6*fs+.5)
    taper = np.hamming(length)
    signal, weights = np.zeros(n), np.zeros(n)
    for j in range(0, n-length+1, max(1, length//9)):
        sl = slice(j, j+length)
        patch = rgb[sl]
        r, g, b = (patch / patch.mean(0)).T
        u, v = g-b, g+b-2*r
        signal[sl] += taper*(u+min(5, rms(u)/(rms(v)+1e-8))*v)
        weights[sl] += taper
    return signal/np.where(weights > 0, weights, 1)


def band(data, fs):
    """Two biquad sections, then reverse and repeat."""
    x = data.copy()
    for _ in range(2):
        for cutoff, high in ((.68, True), (3.15, False)):
            k = math.tan(math.pi*cutoff/fs)
            norm = 1/(1+math.sqrt(2)*k+k*k)
            a0 = (1 if high else k*k)*norm
            a1 = (-2 if high else 2)*a0
            b1, b2 = 2*(k*k-1)*norm, (1-math.sqrt(2)*k+k*k)*norm
            x1 = x2 = x[0]
            y1 = y2 = 0 if high else x[0]
            for i, value in enumerate(x):
                out = a0*(value+x2)+a1*x1-b1*y1-b2*y2
                x2, x1, y2, y1 = x1, value, y1, out
                x[i] = out
        x = x[::-1]
    return x


def quantile(x, p):
    return float(np.sort(x)[math.floor(p*(len(x)-1))])


def robust(x):
    center = quantile(x, .5)
    scale = 1.4826*quantile(abs(x-center), .5)+1e-8
    return np.clip((x-center)/scale, -3.5, 3.5)


def spectrum(data, fs, low=45):
    freq = np.arange(low, 180.1, .5)
    window = data*np.hanning(len(data))
    # Direct evaluation at the same half-BPM frequencies as the browser.
    phase = (2*math.pi/(60*fs))*freq[:, None]*np.arange(len(data))
    power = (np.cos(phase)*window).sum(1)**2 + (np.sin(phase)*window).sum(1)**2
    best = int(power.argmax())
    near = np.abs(freq-freq[best]) <= max(3, 84*fs/len(data))
    return (float(freq[best]), float(power[near].sum()/(power.sum()+1e-20)),
            float(power[best]/(power[~near].max(initial=0)+1e-20)))


def analyze(frames):
    """Return a JSON-ready assessment and the accepted time series, if any."""
    n = len(frames)
    def series(key):
        return np.array([row[key] for row in frames])
    times = series('t')
    span = float(times[-1]-times[0]) if n else 0
    fs = (n-1)/span if span > 0 else 0
    result = dict(status='ok', quality='不足', bpm=None, sample_hz=round(fs, 3),
                  seconds=round(span, 3), frames=n, zones=0)
    def fail(code):
        result.update(status=code, note=REASONS[code])
        return result, None
    if span < 9.55:
        return fail('short')
    if fs < 9 or (np.diff(times) > .6).any() or (np.diff(times) <= 0).any():
        return fail('sparse')
    if series('light').mean() < 15:
        return fail('dark')
    cover = series('cover')
    if frames[0].get('target', {}).get('roi'):
        missing = (cover >= .97) & ~np.isfinite(series('bgLight'))
        if missing.mean() > .12:
            return fail('reference')
        good = (cover >= .15) & ~missing
    else:
        good = (cover >= .059) & (cover < .97)
    if good.mean() < .88:
        return fail('region')
    x, y = series('cx')/frames[0]['W'], series('cy')/frames[0]['H']
    k = np.flatnonzero(good)[0]
    jitter = quantile(np.hypot(np.diff(x), np.diff(y)), .9)
    shift = quantile(np.hypot(x[good]-x[k], y[good]-y[k]), .9)
    if jitter > .023 or shift > .13 or quantile(cover, .9) > 1.45*quantile(cover, .1):
        return fail('motion')
    uniform = np.linspace(times[0], times[-1], n)
    def interp(values):
        use = np.isfinite(values)
        return np.interp(uniform, times[use], values[use])
    # Check raw 8-bit means before POS amplifies tiny compression residue.
    zones = series('zones')
    delta = np.abs(np.diff(zones, axis=0))
    counts = np.isfinite(delta).sum(axis=(1, 2))
    ok = counts > 0
    if not ok.any() or quantile(np.nansum(delta, axis=(1, 2))[ok]/counts[ok], .75) < .002:
        return fail('flat')
    waves = []
    for rgb in zones.transpose(1, 0, 2):
        if np.isfinite(rgb[:, 0]).mean() < .9:
            continue
        data = band(pos(np.stack([interp(c) for c in rgb.T], axis=1), fs), fs)
        if rms(data) >= .000043:
            wave = robust(data)
            waves.append((wave, spectrum(wave, fs)))
    result['zones'] = len(waves)
    if len(waves) < 3:
        return fail('flat')
    signal = robust(sum(w*max(.1, min(.6, s[1])) for w, s in waves))
    bpm, fraction, ratio = spectrum(signal, fs)
    agree = sum(abs(s[0]-bpm) <= 5 and s[1] > .14 for _, s in waves)
    early = spectrum(signal[:math.floor(n*.56+.5)], fs)[0]
    late = spectrum(signal[math.floor(n*.44+.5):], fs)[0]
    if agree < 3 or fraction < .24 or ratio < 1.55 or abs(early-bpm) > 10 or abs(late-bpm) > 10:
        return fail('unstable')
    for key, limit in [('bg', .00035), ('bgLight', .002), ('cx', .065), ('cy', .065), ('cover', .002)]:
        values = series(key)
        if np.isfinite(values).mean() < .9:
            continue
        raw = band(interp(values), fs)
        if rms(raw) < limit:
            continue
        peak, energy, _ = spectrum(robust(raw), fs, 22.5 if key == 'bgLight' else 45)
        if energy > .24 and (abs(peak-bpm) < 3.5 or (key == 'bgLight' and abs(2*peak-bpm) < 3.5)):
            return fail('light' if key.startswith('bg') else 'motion')
    quality = '良好' if agree >= 4 and fraction > .48 and ratio > 2.4 and jitter < .012 else '普通'
    result.update(bpm=bpm, quality=quality, agree=agree, early_bpm=early, late_bpm=late,
                  note=f'前段 {early:g}、後段 {late:g} BPM。{agree} / {len(waves)} 個有效區域支持主頻。')
    return result, np.interp(times, uniform, signal)
