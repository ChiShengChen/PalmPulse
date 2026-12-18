"""PalmPulse OpenCV reader. Process local images, videos or folders, one file at a time."""
import argparse
import csv
import json
import math
import os
import sys
from pathlib import Path

# Limit the command-line decoder to local files, including nested FFmpeg inputs.
if __name__ == '__main__':
    os.environ['OPENCV_FFMPEG_CAPTURE_OPTIONS'] = 'protocol_whitelist;file'

import cv2 as cv
import numpy as np
import colour
import signals
import advanced
from language import english, display_result
from report import make_report

IMAGES = {'.png','.jpg','.jpeg','.webp','.bmp','.tiff','.tif'}
VIDEOS = {'.mp4','.m4v','.mov','.avi','.webm','.mkv'}
LIMIT = 360
NOTICE = 'RGB 影像只反映相對色彩與週期訊號。無法量測血氧、血壓、血流量或色素濃度。僅供研究與視覺化。'


def read_photo(path):
    data = np.fromfile(path, dtype=np.uint8)
    img = cv.imdecode(data, cv.IMREAD_UNCHANGED)
    if img is None:
        raise ValueError('無法解碼影像。')
    if img.dtype == np.uint16:
        img = (img/257).round().astype(np.uint8)
    if img.dtype != np.uint8:
        raise ValueError('支援 8 或 16 位元的整數影像。')
    if img.ndim == 2:
        return cv.cvtColor(img, cv.COLOR_GRAY2RGB)
    if img.shape[2] == 4:
        rgb = cv.cvtColor(img, cv.COLOR_BGRA2RGB)
        rgb[img[:, :, 3] < 250] = 0
        return rgb
    # OpenCV applies the JPEG orientation tag in this mode.
    oriented = cv.imdecode(data, cv.IMREAD_COLOR) if path.suffix.lower() in ('.jpg','.jpeg') else img
    return cv.cvtColor(oriented, cv.COLOR_BGR2RGB)


def video_frames(path, info):
    capture = cv.VideoCapture(str(path.resolve()))
    try:
        if not capture.isOpened():
            raise ValueError('影片解碼失敗，請改用 H.264 MP4。')
        fps = float(capture.get(cv.CAP_PROP_FPS))
        fps_ok = math.isfinite(fps) and fps > 0
        expected = capture.get(cv.CAP_PROP_FRAME_COUNT)
        duration = expected/fps if fps_ok and math.isfinite(expected) and expected > 0 else 0
        info.update(source_fps=round(fps, 3) if fps_ok else None, timestamp_fallback=False,
                    truncated=duration>LIMIT+.05)
        last = emitted = -1.0
        start = None
        index = 0
        while True:
            ok, frame = capture.read()
            if not ok:
                break
            pts = float(capture.get(cv.CAP_PROP_POS_MSEC))/1000
            if start is None:
                start = pts if math.isfinite(pts) and pts >= 0 else 0
            t = pts-start
            if info['timestamp_fallback'] or not math.isfinite(t) or t < 0 or t <= last:
                if not fps_ok:
                    raise ValueError('缺少影格時間與取樣率，無法建立時間軸。')
                info['timestamp_fallback'] = True
                t = max(index/fps, last+1/fps) if index else 0.
            last = t
            index += 1
            if t >= LIMIT:
                info['truncated'] = True
                break
            if t-emitted < .025-1e-7:
                continue
            emitted = t
            yield t, cv.cvtColor(frame, cv.COLOR_BGR2RGB)
    finally:
        capture.release()


def trend(samples):
    """Use the first and last fifth of the same recording."""
    span = samples[-1][0]-samples[0][0]
    valid = [(t, c) for t,c in samples if c['delta_ei'] is not None]
    desc = dict(valid=len(valid), total=len(samples), delta_ei_change=None, delta_mi_change=None)
    def skip(reason):
        return dict(desc, note=reason)
    if span < 3:
        return skip('影像期間不足 3 秒，未比較趨勢。')
    if (len(valid) < .8*len(samples) or valid[-1][0] != samples[-1][0]
            or any(y[0]-x[0] > .75 for x,y in zip(valid, valid[1:]))):
        return skip('有效樣本不足或中斷，未比較趨勢。')
    if any(c['status'] == 'lighting' for _,c in valid):
        return skip('兩區亮度差過大，未比較趨勢。請檢查陰影或反光。')
    first = [c for t,c in valid if t <= samples[0][0]+.2*span]
    last = [c for t,c in valid if t >= samples[-1][0]-.2*span]
    if min(len(first), len(last)) < 3:
        return skip('起始或末端樣本不足，未比較趨勢。')
    for key in ['delta_ei','delta_mi']:
        desc[key+'_change'] = round(float(np.median([c[key] for c in last])-
                                          np.median([c[key] for c in first])), 4)
    desc['note'] = (f"末段與起始各 20% 的中位數相比，泛紅差變化 {desc['delta_ei_change']:+.2f}，"
                    f"暗度差變化 {desc['delta_mi_change']:+.2f}。")
    return desc


def experience(pulse, target=None):
    """Whole-record note for the basic, Python-only report. No diagnostic mapping."""
    bpm = pulse.get('bpm') if pulse.get('status')=='ok' else None
    if bpm is None or not math.isfinite(bpm) or bpm<=0:
        bpm = None
    return dict(source='OpenCV', scope='recording', available=bpm is not None, target=target or signals.region(),
                rate=dict(bpm=bpm, referenceBpm=86, thresholdBpm=100,
                          deltaBpm=None if bpm is None else bpm-86,
                          over100=None if bpm is None else bpm>100),
                opticalPpi=dict(medianMs=None, count=0),
                pulseST=dict(references=[300,400,500], unit=None, landmarks=None,
                             status='pending', evaluated=False, manual=None),
                rrNote=dict(comparison='> 10', unit=None, definition=None, status='pending', evaluated=False),
                notice='中醫經驗筆記，僅供數值對照。無法由此推斷疾病風險。')


def analyze_file(path, manual=None, radius=None, mask=True, research=False, track=False, target=None):
    target = target or signals.region()
    movie = path.suffix.lower() in VIDEOS
    if radius is None:
        radius = .035 if movie else .03
    result = dict(source=path.name, mode='video' if movie else 'photo',
                  engine='OpenCV '+cv.__version__, radius_fraction=radius, skin_mask=mask,
                  pulse=None, notice=NOTICE)
    stream = video_frames(path,result) if movie else [(0., read_photo(path))]
    samples, frames = [], []
    points = manual
    tracker = None
    track = track and movie
    best = None
    previous_shape = None
    next_search = 0
    peak = -1
    for t,rgb in stream:
        if previous_shape and previous_shape != rgb.shape:
            raise ValueError('影片解析度中途改變，請先轉為固定大小的影片。')
        previous_shape = rgb.shape
        if movie:
            frames.append(signals.sample(rgb,t,features=research,target=target))
        view = colour.resize(rgb,512 if movie else 1000)
        f = colour.fields(view,mask)
        if points is None and t >= next_search:
            candidate = colour.choose(f[0],radius)
            checked = colour.compare(f,candidate,radius)
            if checked['status'] in ('ok','lighting') or not movie:
                points = candidate
            next_search = t+.25
        # The previous samples must not be assigned to a new pair of ROIs.
        current = points
        if track and points is not None:
            if tracker is None:
                tracker = advanced.PairTracker(view,points,radius)
            else:
                current = tracker.follow(view)
        if current is None:
            c = dict(status='unselected' if points is None else 'lost',a=None,b=None,delta_ei=None,delta_mi=None,light_ratio=None)
            score = 0
        else:
            c = colour.compare(f,current,radius)
            score = (2 if c['status']=='ok' else 1 if c['status']=='lighting' else .1)
            score += .1*min(c['a']['coverage'],c['b']['coverage'])
        if track:
            c["centres"] = current
        samples.append((t,c))
        if score > peak:
            peak = score
            best = (t,view,current)
    if not samples:
        raise ValueError('影片沒有可讀影格。')
    if movie:
        result['pulse'], wave = signals.analyze(frames)
        result['target'] = target
        result['experience'] = experience(result['pulse'], target)
        result['trend'] = trend(samples)
        result['tracking'] = track
        if research:
            result['_features'] = frames
    else:
        wave = None
    t,view,points = best
    f = colour.fields(view,mask)
    if points is None:
        points = colour.choose(f[0],radius)
    c = colour.compare(f,points,radius)
    result.update(roi_mode='manual' if manual else 'auto', points=points,
                  preview_seconds=round(t,4), preview_size=[view.shape[1],view.shape[0]],
                  colour=c, colour_note=colour.explain(c))
    images = colour.maps(view,f,c,points,radius)
    if movie and target['roi']:
        # The pulse box and both colour circles refer to the full image.
        x, y, w, h = signals.pixel_box(target, view.shape[1], view.shape[0])
        cv.rectangle(images[0], (x,y), (x+w-1,y+h-1), (249,194,105), 2)
    return result, samples, wave, images


def write_outputs(folder, result, samples, wave, images, lang='zh-Hant'):
    if '_features' in result:
        result['research'] = advanced.write_study(result.pop('_features'), folder, result['timestamp_fallback'], lang)
    if lang == 'en':
        result = display_result(result)
    track = result.get('tracking', False)
    target = result.get('target')
    keys = ['pulse_site','roi_x','roi_y','roi_width','roi_height'] if target else []
    with (folder/'series.csv').open('w',encoding='utf-8-sig',newline='') as fp:
        writer = csv.writer(fp)
        writer.writerow(['time_s','relative_pos','ei_a','mi_a','ei_b','mi_b','delta_ei','delta_mi',
                         'valid_a','valid_b','log2_luma_ratio','colour_status'] + (['ax','ay','bx','by'] if track else []) + keys)
        for i,(t,c) in enumerate(samples):
            a, b = c['a'] or {}, c['b'] or {}
            values = [t,wave[i] if wave is not None else None,a.get('ei'),a.get('mi'),b.get('ei'),
                      b.get('mi'),c['delta_ei'],c['delta_mi'],a.get('coverage'),b.get('coverage'),
                      c['light_ratio'],c['status']]
            if track:
                values += [v for pt in c['centres'] for v in pt] if c['centres'] else [None]*4
            if target:
                values += [target['site'], *(target['roi'] or [None]*4)]
            writer.writerow([round(float(x),7) if isinstance(x,(float,np.floating)) else x for x in values])
    (folder/'result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2,allow_nan=False)+'\n',encoding='utf-8')
    png = []
    for name,img in zip(['source','erythema','darkness'],images):
        ok, buf = cv.imencode('.png',cv.cvtColor(img,cv.COLOR_RGB2BGR))
        if not ok:
            raise ValueError('無法編碼影像。')
        png.append(buf.tobytes())
        (folder/(name+'.png')).write_bytes(png[-1])
    html = make_report(result,samples,wave,png,en=lang=='en')
    (folder/'report.html').write_text(html,encoding='utf-8')


def main():
    # Read the requested language before argparse formats help or errors.
    language = argparse.ArgumentParser(add_help=False, allow_abbrev=False)
    language.add_argument('--lang', choices=('zh-Hant', 'en'), default='zh-Hant',
                          help='繁體中文 / English')
    lang = language.parse_known_args()[0].lang
    tr = english if lang == 'en' else str
    parser = argparse.ArgumentParser(parents=[language], allow_abbrev=False, description=tr('PalmPulse · 離線照片與影片分析'))
    parser.add_argument('inputs', type=Path, nargs='+',help=tr('照片、影片或資料夾（不含子目錄）'))
    parser.add_argument('-o','--output',type=Path,default=Path('PalmPulse-results'))
    for key in ('a','b'):
        parser.add_argument('--'+key,nargs=2,metavar=('X','Y'),type=float,help=tr('選區中心，座標範圍 0 到 1'))
    parser.add_argument('--radius',type=float,help=tr('半徑相對短邊的比例，0.01 到 0.1'))
    parser.add_argument('--all-pixels',action='store_true',help=tr('關閉近似膚色篩選，保留曝光檢查'))
    parser.add_argument('--site', choices=list(signals.SITES), default='auto', help=tr('影片脈波取樣部位，預設自動選區'))
    parser.add_argument('--pulse-roi', nargs=4, metavar=('X','Y','W','H'), type=float,
                        help=tr('影片脈波方框，左上角與寬高皆為 0 到 1 的比例，獨立於色差 A、B'))
    parser.add_argument('--sync-roi', action='append', nargs=5, metavar=('SITE','X','Y','W','H'),
                        help=tr('重複 2 至 4 次，從同一影格比較多個部位。需 Node.js 20+'))
    parser.add_argument('--research',action='store_true',help=tr('進階影片分析與資料匯出，另需 Node.js 20+'))
    parser.add_argument('--track',action='store_true',help=tr('影片 A、B 區小幅平移追蹤'))
    args = parser.parse_args()
    try:
        target = signals.region(args.site, args.pulse_roi)
        sync = advanced.sync_targets(args.sync_roi) if args.sync_roi else None
        if sync and (args.site != 'auto' or args.pulse_roi or args.a or args.b or args.track
                     or args.radius is not None or args.all_pixels):
            parser.error(tr('--sync-roi 為獨立分析模式，請勿混用單區脈波或色差參數。'))
    except ValueError as e:
        parser.error(tr(str(e)))
    if bool(args.a) != bool(args.b) or any(not 0 <= v <= 1 for v in (args.a or [])+(args.b or [])):
        parser.error(tr('請同時指定 --a x y 和 --b x y，座標從 0 到 1。'))
    if args.radius is not None and not .01 <= args.radius <= .1:
        parser.error(tr('半徑比例須在 0.01 到 0.1。'))
    paths = []
    for p in args.inputs:
        if p.is_dir():
            paths.extend(sorted(x for x in p.iterdir() if x.is_file() and x.suffix.lower() in IMAGES|VIDEOS))
        else:
            paths.append(p)
    if not paths:
        parser.error(tr('沒有支援的照片或影片。'))
    args.output.mkdir(exist_ok=True,parents=True)
    failed = 0
    for p in paths:
        try:
            if not p.is_file() or p.suffix.lower() not in IMAGES|VIDEOS:
                raise ValueError('找不到檔案或格式不支援。')
            dest = args.output/p.stem
            count = 1
            while dest.exists():
                count += 1
                dest = args.output/(p.stem+'-'+str(count))
            if sync:
                if p.suffix.lower() not in VIDEOS:
                    raise ValueError('同步比較只支援影片。')
                meta = {}
                summary = advanced.write_sync(video_frames(p,meta),meta,sync,dest,lang)
                units = ('sites compared', 'frames') if lang == 'en' else ('區同步比較', '格')
                print(f"{p.name}  {summary['sites']} {units[0]}  {summary['n']} {units[1]}\n  {dest/'report.html'}",flush=True)
                continue
            result = analyze_file(p,[args.a,args.b] if args.a else None,args.radius,not args.all_pixels,args.research,args.track,target)
            dest.mkdir()
            write_outputs(dest,*result,lang=lang)
            info = result[0]
            note = tr(info['colour_note'])
            if info['pulse']:
                bpm = info['pulse']['bpm']
                note = (f'{bpm:g} BPM' if bpm else tr(info['pulse']['note']))+'　'+note
            print(f"{p.name}  {note}\n  {dest/'report.html'}",flush=True)
        except (OSError,ValueError,cv.error) as exc:
            failed += 1
            print(f'{p}  {tr(str(exc))}',file=sys.stderr)
    return int(failed > 0)


if __name__ == '__main__':
    raise SystemExit(main())
