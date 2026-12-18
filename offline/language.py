"""English display strings for native OpenCV reports and command-line output."""
import re

MESSAGES = {
    'PalmPulse · 離線照片與影片分析': 'PalmPulse · Offline photo and video analysis',
    '照片、影片或資料夾（不含子目錄）': 'Photos, videos or folders (non-recursive)',
    '選區中心，座標範圍 0 到 1': 'Region center, coordinates from 0 to 1',
    '半徑相對短邊的比例，0.01 到 0.1': 'Radius relative to shorter side, 0.01 to 0.1',
    '關閉近似膚色篩選，保留曝光檢查': 'Disable the skin filter and retain exposure checks',
    '影片脈波取樣部位，預設自動選區': 'Video pulse site (default auto)',
    '影片脈波方框，左上角與寬高皆為 0 到 1 的比例，獨立於色差 A、B': 'Pulse box (left, top, width, height from 0 to 1), independent of A and B',
    '重複 2 至 4 次，從同一影格比較多個部位。需 Node.js 20+': 'Repeat for 2–4 sites in a single frame. Requires Node.js 20+',
    '進階影片分析與資料匯出，另需 Node.js 20+': 'Advanced signal analysis and export. Requires Node.js 20+',
    '影片 A、B 區小幅平移追蹤': 'Track small translations of A and B',
    '--sync-roi 為獨立分析模式，請勿混用單區脈波或色差參數。': 'Use --sync-roi separately from single-site and color options.',
    '請同時指定 --a x y 和 --b x y，座標從 0 到 1。': 'Provide both --a x y and --b x y with coordinates from 0 to 1.',
    '半徑比例須在 0.01 到 0.1。': 'Radius must be between 0.01 and 0.1.',
    '沒有支援的照片或影片。': 'No supported photos or videos.',
    '找不到檔案或格式不支援。': 'Missing file or unsupported format.',
    '同步比較只支援影片。': 'Synchronized comparison requires video.',
    '進階訊號分析需要 Node.js 20 以上版本。': 'Advanced analysis requires Node.js 20 or later.',
    '進階訊號分析失敗。': 'Advanced analysis failed.',
    '同步比較需指定 2 至 4 個 --sync-roi。': 'Specify 2 to 4 --sync-roi options.',
    '請指定取樣部位代號或 custom。': 'Specify a site code or custom.',
    '同步比較需要 Node.js 20 以上版本。': 'Synchronized comparison requires Node.js 20 or later.',
    '同步取樣框寬與高都需至少 32 像素。': 'Both dimensions of each region must be at least 32 pixels.',
    '同步取樣框不可重疊。': 'Sampling regions must not overlap.',
    '影片解析度中途改變，請先轉為固定大小。': 'Resolution changed. Convert to a fixed size first.',
    '找不到影格。': 'No video frames found.',
    '同步比較失敗。': 'Synchronized comparison failed.',
    'RGB 影像只反映相對色彩與週期訊號。無法量測血氧、血壓、血流量或色素濃度。僅供研究與視覺化。':
        'RGB images show relative color and periodic signals. They cannot measure oxygen saturation, blood pressure, blood flow or pigment concentrations. For research and visualization only.',
    '無法解碼影像。': 'Cannot decode image.',
    '支援 8 或 16 位元的整數影像。': 'Use an 8-bit or 16-bit integer image.',
    '影片解碼失敗，請改用 H.264 MP4。': 'Video decoding failed. Try H.264 MP4.',
    '缺少影格時間與取樣率，無法建立時間軸。': 'Missing timestamps and sample rate. Cannot build a timeline.',
    '影像期間不足 3 秒，未比較趨勢。': 'Trend unavailable. The recording covers less than three seconds.',
    '有效樣本不足或中斷，未比較趨勢。': 'Trend unavailable due to sparse or interrupted sampling.',
    '兩區亮度差過大，未比較趨勢。請檢查陰影或反光。': 'Lighting differs too much for a trend. Check for shadows and glare.',
    '起始或末端樣本不足，未比較趨勢。': 'Too few samples at the start or end to compare trends.',
    '中醫經驗筆記，僅供數值對照。無法由此推斷疾病風險。': 'Traditional Chinese medicine notes for numerical comparison only. They cannot establish disease risk.',
    '影片解析度中途改變，請先轉為固定大小的影片。': 'Resolution changed. Convert to a fixed size first.',
    '影片沒有可讀影格。': 'No readable frames.',
    '無法編碼影像。': 'Cannot encode image.',
    '影像太小或長寬比過大，請選擇較清楚的影像。': 'Image too small or narrow. Choose a clearer image.',
    '有效像素不足。請將兩圈移至皮膚，避開高光與陰影。': 'Too few valid pixels. Move both circles onto skin and avoid glare and shadows.',
    '兩個選區重疊，未計算差值。請重新選取 A 和 B。': 'Overlapping regions. Separate A and B to calculate differences.',
    '兩區亮度相差較大，色差可能來自受光不均。請換用相近的受光面。': 'Uneven lighting may explain the difference. Choose similarly lit areas.',
    '影片不足 10 秒。請固定相機，拍攝 20 至 30 秒。': 'Video shorter than 10 seconds. Hold the camera still and record 20–30 seconds.',
    '有效取樣率過低或影格缺失。請使用原始影片。': 'Low effective sample rate or frame gaps. Use the original video.',
    '畫面過暗。請用柔和、穩定的光源照亮取樣部位。': 'Too dark. Use soft, steady light.',
    '未找到穩定的皮膚區域。請調整取樣範圍，保留部分背景。': 'No stable skin region. Adjust the box and keep some background visible.',
    '選區幾乎全是膚色，缺少背景可檢查閃爍。請保留一部分受光均勻的純色背景。': 'Too little background to check flicker. Include a plain, evenly lit background.',
    '取樣部位或相機移動過多。請固定位置再拍攝。': 'Excessive motion. Stabilize the camera and site and record again.',
    '連續影格中的色度變化不足，無法估算脈率。': 'Too little color variation between frames to estimate pulse rate.',
    '各區訊號或前後段的頻率不一致，請檢查移動或照明。': 'Regional or temporal disagreement. Check motion and lighting.',
    '候選頻率與背景光變化重合。請換用不閃爍的光源再拍攝。': 'The candidate matches background flicker. Record again with steady lighting.',
    '脈波選區需四個有限數值。': 'The pulse box needs four finite values.',
    '請使用 0 到 1 的左上角與寬高，選區須位於畫面內。': 'Use left, top, width and height from 0 to 1. Keep the box inside the frame.',
    '脈波選區寬、高都需至少 32 像素。': 'Both dimensions of the pulse box must be at least 32 pixels.',
    '自動選區': 'Auto region', '手掌': 'Palm', '額頭': 'Forehead', '臉頰': 'Cheek', '手指': 'Finger',
    '手腕': 'Wrist', '前臂': 'Forearm', '小腿': 'Lower leg', '自由框選': 'Custom box',
    '良好': 'Good', '普通': 'Fair', '不足': 'Insufficient',
}


def english(text):
    if text in MESSAGES:
        return MESSAGES[text]
    if text.startswith('前段 '):
        return re.sub(r'前段 (.*?)、後段 (.*?) BPM。(.*) 個有效區域支持主頻。',
                      r'First half \1 BPM, second half \2 BPM. \3 valid regions support the peak.', text)
    if text.startswith('末段與起始'):
        return re.sub(r'末段與起始各 20% 的中位數相比，泛紅差變化 (.*?)，暗度差變化 (.*?)。',
                      r'Median change between the first and last 20% of samples. Redness \1, darkness \2.', text)
    if text.startswith('相較於 B，A 的'):
        return ('A compared with B. ' + text[len('相較於 B，A 的'):].replace('泛紅指數', 'Redness').replace('暗度指數', 'darkness')
                .replace('高 ', ' higher by ').replace('低 ', ' lower by ').replace('差小於', ' differs by less than')
                .replace('，', ', ').replace('。', '.'))
    for phrase in ('進階訊號分析失敗。', '同步比較失敗。'):
        if text.startswith(phrase):
            return MESSAGES[phrase] + ' ' + text[len(phrase):]
    return text


def display_result(result):
    """Localize human-readable fields only. Never transform filenames or codes."""
    translated = dict(result)
    for key, value in result.items():
        if isinstance(value, dict):
            translated[key] = display_result(value)
        elif isinstance(value, str) and key in ('note', 'notice', 'colour_note', 'label', 'quality', 'reason'):
            translated[key] = english(value)
    return translated
