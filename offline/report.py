"""Create a script-free local report with its own inline images and SVG traces."""
from base64 import b64encode
from html import escape


def format_number(value):
    return f'{value:+.2f}' if value is not None else '—'


def chart(times, values, label, tint, en=False):
    good = [float(v) for v in values if v is not None]
    if len(good) < 2 or times[-1] <= times[0]:
        return ''
    lo, hi = min(good), max(good)
    mid, half = (hi+lo)/2, max((hi-lo)*.55,1)
    marks = []
    for y,val in [(12,mid+half),(56,mid),(100,mid-half)]:
        marks.append(f'<path d="M65 {y}H924" stroke="#2b3948"/><text x="56" y="{y+5}" text-anchor="end">{val:.2f}</text>')
    path, prev = [], None
    for t,v in zip(times,values):
        if v is None:
            prev = None
            continue
        x = 65+859*(t-times[0])/(times[-1]-times[0])
        y = 56-(v-mid)/half*44
        op = 'M' if prev is None or t-prev > .48 else 'L'
        path.append(f'{op}{x:.2f},{y:.2f}')
        prev = t
    return f'''<div class="plot"><div class="line"><b style="color:{tint}">{label}</b>
      <small>{'Min' if en else '最低'} {lo:.2f}　{'Max' if en else '最高'} {hi:.2f}　{'Range' if en else '峰谷差'} {hi-lo:.2f}</small></div>
      <svg viewBox="0 0 940 133" role="img" aria-label="{label}">
      {''.join(marks)}<path fill="none" stroke="{tint}" stroke-width="2" d="{' '.join(path)}"/>
      <text x="65" y="126">{times[0]:.1f} s</text><text x="924" y="126" text-anchor="end">{times[-1]:.1f} s</text></svg></div>'''


CSS = """
*{box-sizing:border-box}body{margin:0;color:#edf4fc;background:#091018;font:16px/1.55 system-ui,"Microsoft JhengHei",sans-serif}
main{max-width:1060px;margin:auto;padding:28px 24px}header,.line,.brand{display:flex;align-items:center;justify-content:space-between;gap:14px}
.brand{gap:10px;font:bold 23px Arial,sans-serif}header{padding-bottom:19px;border-bottom:1px solid #2a394a}
h1,h2,p,figure{margin:0}h1{font-size:26px;margin:24px 0 4px;overflow-wrap:anywhere}h2{font-size:17px;margin-bottom:10px}
small,footer,.sub{color:#aabccd;font-size:14px}.box,.stat,figure{background:#121e2a;border:1px solid #263744;border-radius:16px;overflow:hidden}
.box,.stat{padding:18px 21px}section,.grid{margin:17px 0}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.stat strong{display:block;font:600 35px/1.4 Arial,sans-serif;letter-spacing:-1px}.stat small{display:block}
figure img{width:100%;display:block;object-fit:contain;background:#080e15;max-height:390px}
figcaption{padding:11px 15px;font-weight:600}p+p{margin-top:6px}.plot{border-top:1px solid #283746;padding-top:14px;margin-top:16px}
.plot svg{width:100%;display:block;fill:#9db0be;font:14px Arial,sans-serif}
footer{margin-top:18px;padding:0 3px 15px}em{font-style:normal;color:#56e7ce}.line{flex-wrap:wrap;gap:5px}
@media(max-width:650px){main{padding:16px 12px}h1{font-size:21px}.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.stat,figcaption{padding:11px}.box{padding:14px}
.stat strong{font-size:26px}.grid>:first-child{grid-column:1/-1}.brand{font-size:19px}small,.sub,footer{font-size:12px}figcaption{font-size:14px}}
@media print{body{background:white;color:black}.sub,small,footer{color:#354858}.stat,.box,figure{background:white;break-inside:avoid}.plot{break-inside:avoid}.plot svg{fill:black}main{padding:0}*{print-color-adjust:exact}}
"""


def experience_card(card, en=False):
    if not card:
        return ''
    rate = card['rate']
    if en:
        scope = 'Full-video rate' if card['scope'] == 'recording' else 'Median rate in interval'
        line = 'Signal too weak for comparison.'
        if rate['bpm'] is not None:
            state = 'above' if rate['over100'] else 'at or below'
            line = (f"{scope} {rate['bpm']:g} BPM. Difference from 86 BPM is "
                    f"{rate['deltaBpm']:+g} BPM. The rate is {state} 100 BPM.")
        pp = card['opticalPpi']['medianMs']
        spacing = f'Median optical peak interval {pp:.0f} ms. ' if pp is not None else ''
        return (f'<section class="box"><h2>Pulse notes</h2><p>{line}</p><p>{spacing}'
                'The RR &gt; 10 rule has no confirmed definition or unit. It is not applied to optical intervals.</p>'
                '<p>Pulse S–T reference values 300 / 400 / 500. Landmarks and units are unconfirmed. No grading is applied.</p>'
                '<small>Traditional Chinese medicine notes for observation only. Mark points manually in the standalone app. '
                'This card cannot determine disease risk.</small></section>')
    scope = '全片脈率' if card['scope']=='recording' else '分析區間脈率中位數'
    if rate['bpm'] is None:
        line = '訊號不足，未比較脈率。'
    else:
        state = '超過' if rate['over100'] else '未超過'
        line = (f"{scope} {rate['bpm']:g} BPM，與筆記參考值 86 相差 {rate['deltaBpm']:+g} BPM，"
                f"{state} 100 BPM。")
    pp = card['opticalPpi']['medianMs']
    spacing = f'光學脈峰間距中位數 {pp:.0f} ms。' if pp is not None else ''
    return (f'<section class="box"><h2>脈波經驗對照</h2><p>{line}</p><p>{spacing}'
            '筆記 RR &gt; 10 的單位與算法待確認，未套用於光學間距。</p>'
            '<p>脈波 S–T　300 ／ 400 ／ 500。標點及單位待確認，未自動分級。</p>'
            '<small>中醫經驗筆記，僅供觀察。可用單檔版手動標記兩點。此卡無法判定疾病風險。</small></section>')


def make_report(result, samples, wave, png, en=False):
    def tr(chinese, english):
        return english if en else chinese

    def metric(label, value, subtitle, tint):
        return f'<div class="stat"><small>{label}</small><strong style="color:{tint}">{value}</strong><small>{subtitle}</small></div>'
    p = result['pulse']
    c = result['colour']
    video = p is not None
    if video:
        mode = '影片'
        headline = f"取樣 {p['seconds']:.2f} 秒　{p['frames']} 格　{p['sample_hz']:.1f} Hz"
        if en:
            headline = f"{p['seconds']:.2f} s · {p['frames']} frames · {p['sample_hz']:.1f} Hz"
        if result['truncated']:
            headline += tr('　僅取前 360 秒', ' · First 360 s only')
        if result['timestamp_fallback']:
            headline += tr('　部分時間由標稱幀率推算', ' · Some timestamps use nominal fps')
        first = metric(tr('脈率估計', 'Pulse rate'),f"{p['bpm']:g} BPM" if p['bpm'] else '—',tr('訊號品質　', 'Signal quality · ')+p['quality'],'#58e8cf')
        scope = f"影格 {result['preview_seconds']:.2f} 秒"
        if en:
            scope = f"Frame at {result['preview_seconds']:.2f} s"
        target = result['target']
        limits = ''
        if target['roi']:
            coords = tr('、', ', ').join(f'{v:.1%}' for v in target['roi'])
            limits = f'。原圖金框的左、上、寬、高為 {coords}。色差使用獨立的 A、B 圓圈'
            if en:
                limits = f'. Gold box (left, top, width, height) {coords}. Color uses separate circles A and B'
        detail = f"<p>脈波取樣部位　{escape(target['label'])}{limits}。</p><p>"+p['note']+'</p>'
        if en:
            detail = f"<p>Pulse site · {escape(target['label'])}{limits}.</p><p>{p['note']}</p>"
    else:
        mode = '照片'
        headline = tr('同一張影像內的兩區對照', 'Two regions in one image')
        first = metric(tr('有效像素比例　A / B', 'Valid pixels · A / B'),f"{c['a']['coverage']:.0%} / {c['b']['coverage']:.0%}",tr('選區半徑 ', 'Radius ')+f"{result['radius_fraction']:.1%}",'#58e8cf')
        scope, detail = tr('本機照片', 'Local photo'), ''
    report_title = ('Offline video report' if video else 'Offline photo report') if en else f'離線{mode}報告'
    caption = 'A − B　'+scope
    stats = first + metric(tr('泛紅差　ΔEI', 'Redness ΔEI'),format_number(c['delta_ei']),caption,'#ff879b')
    stats += metric(tr('暗度差　ΔMI', 'Darkness ΔMI'),format_number(c['delta_mi']),caption,'#f7b571')
    pics = ''.join(f'<figure><figcaption>{title}</figcaption><img alt="{title}" src="data:image/png;base64,{b64encode(data).decode()}"></figure>'
                   for title,data in zip([tr('原圖　A / B', 'Original · A / B'),tr('相對泛紅　ΔEI', 'Relative redness ΔEI'),tr('相對暗度　ΔMI', 'Relative darkness ΔMI')],png))
    region = tr('自動選區，請核對位置', 'Automatic regions · check placement') if result['roi_mode']=='auto' else tr('手動指定選區', 'Manual regions')
    curves = ''
    if video:
        trend = result['trend']
        roi = tr('兩區同步平移，追蹤失敗的樣本留空。', 'Both regions move together. Gaps indicate tracking loss.') if result.get('tracking') else tr('兩區固定於影像座標，部位移動會改變取樣內容。', 'The regions are fixed. Movement changes the sampled skin.')
        times = [t for t,_ in samples]
        if wave is not None:
            curves += chart(times,wave,tr('合成脈動波形 · 相對值', 'Combined pulse · relative amplitude'),'#58e8cf',en)
        for key,name,col in [('delta_ei',tr('泛紅差 ΔEI', 'Redness ΔEI'),'#ff879b'),('delta_mi',tr('暗度差 ΔMI', 'Darkness ΔMI'),'#f7b571')]:
            curves += chart(times,[a[key] for _,a in samples],name,col,en)
        curves = f'''<section class="box"><h2>{tr('時間序列', 'Time series')}</h2><p>{trend['note']}</p>
        <small>{tr('色差有效樣本', 'Valid color samples')} {trend['valid']} / {trend['total']}　{roi}</small>{curves}</section>'''
    research = result.get('research')
    if research:
        def unsigned(v):
            return '—' if v is None else f'{v:.1f}'
        links = ['analysis.json']+[name+'.csv' for name in research['tables']]
        detail += tr('<h2>進階訊號分析</h2>', '<h2>Signal lab</h2>')
        detail += f"<p>{tr('有效窗', 'Valid windows')} {research['accepted']} / {research['total']}　{tr('連續片段脈率', 'Segment pulse rate')} {unsigned(research['bpm'])} BPM　{tr('呼吸研究值', 'Breathing estimate')} {unsigned(research['rpm'])} {tr('次／分', 'breaths/min')}</p>"
        if research['prv']:
            v = research['prv']
            detail += f"<p>{tr('光學 PRV', 'Optical PRV')}　RMSSD {v['rmssd']:.1f} ms　SDNN {v['sdnn']:.1f} ms　pNN50 {v['pnn50']:.1f}%</p>"
        elif research['reason']:
            detail += '<p>'+escape(research['reason'])+'</p>'
        detail += tr('<p>同資料夾匯出檔　', '<p>Exported files　')+'　'.join(f'<a style="color:#58e8cf" href="{name}">{name}</a>' for name in links)+'</p>'
    card = experience_card((research or {}).get('experience') or result.get('experience'),en)
    w,h = result['preview_size']
    return f'''<!doctype html><html lang="{tr('zh-Hant', 'en')}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';img-src data:;base-uri 'none';form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>PalmPulse · {tr('本機判讀', 'Local analysis')}</title><style>{CSS}</style></head>
<body><main><header><div class="brand"><svg width="30" height="32" viewBox="0 0 36 36" stroke="#59efd0" stroke-width="3.6" stroke-linecap="round"><path d="M2 16v6 M8 9v17 M14 2v31 M20 11v14 M26 6v22 M32 16v5"/></svg>PalmPulse</div>
<small>{result['engine']}　<em>{report_title}</em></small></header>
<h1>{escape(result['source'])}</h1><div class="sub">{headline}</div>
<div class="grid">{stats}</div><section class="box"><h2><em>{tr('本機判讀', 'Local analysis')}</em></h2>{detail}
<p>{scope}　{result['colour_note']}</p></section>
{card}<div class="line"><b>{tr('取樣位置', 'Sampling regions')}</b><small>{region}　{w} × {h} px</small></div>
<div class="grid">{pics}</div><p class="sub">{tr('以 B 區為基準。紅色越深，泛紅差越高。褐色越深，暗度差越高。藍灰色位置未取得有效對照。', 'B sets the reference. Deeper red indicates more redness and deeper brown indicates greater darkness. Blue-gray marks pixels without a valid comparison.')}</p>
{curves}<footer>{result['notice']}<br>{tr('報告包含本機影像。自動規則未經臨床驗證，請妥善保存。', 'This report contains images from your device. Store it securely. These rules lack clinical validation.')}</footer></main></body></html>'''
