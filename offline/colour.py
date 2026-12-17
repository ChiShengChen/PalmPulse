"""Relative colour indices for a pair of circular, fixed image regions."""
import math
import cv2 as cv
import numpy as np
from signals import skin

_s = np.arange(256)/255
LINEAR = np.where(_s <= .04045, _s/12.92, ((_s+.055)/1.055)**2.4)
LOG = 100*np.log10(np.maximum(LINEAR, 1e-12))
PALETTES = (
    [[255,243,220],[255,206,180],[251,130,119],[227,47,78],[117,9,50]],
    [[255,243,193],[247,198,130],[190,121,73],[112,58,46],[37,19,32]]
)
LUT = np.array([np.stack([np.interp(np.arange(501), np.arange(5)*125, channel)
                           for channel in np.array(stops).T], axis=-1)
                for stops in PALETTES]).round().astype(np.uint8)


def resize(rgb, length):
    h, w = rgb.shape[:2]
    scale = min(1, length/max(w, h))
    size = (int(w*scale+.5), int(h*scale+.5))
    if min(size) < 64:
        raise ValueError('影像太小或長寬比過大，請選擇較清楚的影像。')
    return rgb if scale == 1 else cv.resize(rgb, size, interpolation=cv.INTER_AREA)


def fields(rgb, mask=True):
    r, g, b = np.moveaxis(rgb, -1, 0)
    light = .2126*LINEAR[r]+.7152*LINEAR[g]+.0722*LINEAR[b]
    ok = (rgb.max(axis=2) < 250) & (r >= 12) & (g >= 12) & (light >= .007) & (light <= .92)
    if mask:
        ok &= skin(rgb)
    return ok, LOG[r]-LOG[g], -LOG[r], light


def choose(valid, radius):
    h, w = valid.shape
    points = []
    d = radius*min(w, h)
    for gx, gy in ((.50, .36), (.53, .63)):
        best, current = math.inf, (gx, gy)
        for y in range(1, 20):
            for x in range(1, 20):
                u, v = x/20, y/20
                dist = (u-gx)**2 + (v-gy)**2
                if dist >= best or any(math.hypot((a-u)*w, (b-v)*h) < 2.3*d for a,b in points):
                    continue
                n = 0
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        i = math.floor(u*(w-1) + dx*d*.72+.5)
                        j = math.floor(v*(h-1) + dy*d*.72+.5)
                        if 0 <= i < w and 0 <= j < h and valid[j, i]:
                            n += 1
                if n >= 8:
                    best, current = dist, (u, v)
        points.append(current)
    return points


def area(f, pt, radius):
    valid = f[0]
    h, w = valid.shape
    x, y = pt[0]*(w-1), pt[1]*(h-1)
    r = max(2, radius*min(w, h))
    yy, xx = np.mgrid[math.floor(y-r):math.ceil(y+r)+1, math.floor(x-r):math.ceil(x+r)+1]
    circle = (xx-x)**2+(yy-y)**2 <= r*r
    mask = circle & (xx>=0) & (xx<w) & (yy>=0) & (yy<h)
    xx, yy = xx[mask], yy[mask]
    use = valid[yy, xx]
    count = int(use.sum())
    ratio = count/int(circle.sum())
    enough = count >= 24 and ratio >= .60
    def value(channel):
        return float(np.median(channel[yy[use], xx[use]])) if enough else None
    return dict(coverage=ratio, count=count, ok=enough, ei=value(f[1]), mi=value(f[2]), light=value(f[3]))


def compare(f, points, radius):
    h, w = f[0].shape
    a, b = (area(f, pt, radius) for pt in points)
    overlap = math.hypot((points[0][0]-points[1][0])*w,
                         (points[0][1]-points[1][1])*h) < 2*radius*min(w, h)
    result = dict(a=a, b=b, delta_ei=None, delta_mi=None, light_ratio=None)
    if not (a['ok'] and b['ok']):
        missing = ('a' if not a['ok'] else '') + ('b' if not b['ok'] else '')
        return dict(result, status='invalid_'+missing)
    ratio = math.log2(a['light']/b['light'])
    result['light_ratio'] = ratio
    if overlap:
        return dict(result, status='overlap')
    return dict(result, status='lighting' if abs(ratio) > .55 else 'ok',
                delta_ei=a['ei']-b['ei'], delta_mi=a['mi']-b['mi'])


def explain(c):
    if c['status'].startswith('invalid'):
        return '有效像素不足。請將兩圈移至皮膚，避開高光與陰影。'
    if c['status'] == 'overlap':
        return '兩個選區重疊，未計算差值。請重新選取 A 和 B。'
    if c['status'] == 'lighting':
        return '兩區亮度相差較大，色差可能來自受光不均。請換用相近的受光面。'
    def desc(key, name):
        v = c[key]
        if abs(v) < .05:
            return name+'差小於 0.05'
        sign = '高' if v > 0 else '低'
        return f'{name}{sign} {abs(v):.2f}'
    return '相較於 B，A 的'+desc('delta_ei','泛紅指數')+'，'+desc('delta_mi','暗度指數')+'。'


def maps(rgb, f, comp, points, radius):
    """RGB rendering. Only B sets the zero of the map, even when A is invalid."""
    h, w = rgb.shape[:2]
    images = [rgb.copy()]
    for j, (key, extent) in enumerate([('ei',25), ('mi',35)]):
        gray = 14+rgb.astype(np.float32).mean(2)*.17
        view = (gray[:, :, None]*np.array([.8,1,1.23])).astype(np.uint8)
        if comp['b']['ok']:
            sel = f[0]
            indices = np.clip(np.rint(250+(f[j+1][sel]-comp['b'][key])*250/extent), 0, 500).astype(int)
            view[sel] = LUT[j, indices]
        images.append(view)
    r = max(2, round(min(h,w)*radius))
    line = max(1, round(min(w,h)/300))
    for image in images:
        for (px,py), label, tint in zip(points, 'AB', [(87,241,215),(248,249,255)]):
            x, y = round(px*(w-1)), round(py*(h-1))
            scale = min(1.1, max(.4, min(h,w)/680))
            text = (min(x+r+2, w-round(24*scale)), max(round(25*scale), y-r-1))
            for color, thick in [((7,21,35),line+2), (tint,line)]:
                cv.circle(image,(x,y),r,color,thick,cv.LINE_AA)
                cv.putText(image,label,text,cv.FONT_HERSHEY_SIMPLEX,
                           scale,color,thick,cv.LINE_AA)
    return images
