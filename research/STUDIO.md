# PalmPulse 5.0 · 分區、逐拍與同步驗證

[探索](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#explore) · [形態分布](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=shape#analysis) · [模型](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&sample=BUT-finger-0#research) · [公開驗證](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=validation#research) · [批次](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=batch#research)

## 如何讀這些數字

先看有多少片段通過，再看通過片段的誤差。兩種方法採用的時段不同，排名可能逆轉。下列實驗都未取得非接觸式真人手掌影片與同步 ECG。手掌示範與測試影片使用合成訊號，不能用來估計真人手掌的準確度。

### BIDMC · 監視器 PPG 與同步 ECG

53 筆各 8 分鐘，原始取樣率 125 Hz。每筆分成 8 個不重疊的一分鐘片段，用網頁同一套程式抓 ECG 峰、分析 PPG 形態。再按固定的十秒窗核對脈率，共 2,544 窗，有 2,537 窗具可用參考值。28 個一分鐘片段未進入配對，仍保留在統計分母。頻譜複核也在逐分鐘形態檢查後執行。

| 方法 | 通過窗數 | 通過率，以有參考值為分母 | 各自通過 MAE | 共同 1,898 窗 MAE |
| --- | ---: | ---: | ---: | ---: |
| 逐拍間隔 | 2,280 | 89.9% | 0.724 | 0.396 |
| 頻譜複核 | 1,908 | 75.2% | 0.453 | 0.453 |

誤差單位為 BPM。每窗等重，改為每筆有結果的記錄等重時，兩法分別為 0.872（53 筆）、0.509（52 筆）BPM。自動抓峰也可能出錯。此資料集已用於專案開發，結果是描述性比較，沒有獨立外部驗證或顯著性結論。

### BUT PPG · 手指與耳部手機接觸式量測

沿用 [4.1 RGB 複核](RGB.md) 的模型與 12 位受試者的 1,176 個十秒窗。固定 0.70 僅通過 95 窗（8.1%）。對照發布心率的 MAE 為 3.62 BPM，改用 ECG 的 QRS 標記重算為 1.94 BPM。全組有 158 窗的兩種參考相差超過 5 BPM。網頁可調門檻的曲線不會改變下列固定門檻的分析。

| 參考值 | 名目 90% 的半寬 | 另一組實際涵蓋 |
| --- | ---: | ---: |
| 發布心率 | ±11.50 BPM | 41 / 43 |
| 標記重算 | ±6.24 BPM | 43 / 43 |

沿用 ID 可被 3 整除的留出組，將其中可被 6 整除的 ID 分到校準組。6 人的 52 窗估計絕對誤差分位數，使用排序後第 ⌈(n+1)q⌉ 筆。其餘 6 人的 43 窗檢查涵蓋率。同一人有多窗，且曾看過留出結果，因此無法保證新受試者、個人手機或手掌影片的涵蓋率。Bland–Altman 圖顯示兩法平均與估計減參考的差，至少三對才顯示平均差 ± 1.96 倍樣本標準差。

## 操作與限制

- **量測**　相機預覽檢查亮度、過曝、皮膚占比、背景變化、位移和分區穩定度。自動開始預設關閉，勾選後須先穩定約兩秒。構圖通過後仍會檢查影片品質。
- **探索**　分區跟著影像膚色中心移動。中央和四個象限沿用原始取樣遮罩，沒有辨識掌紋、指根或血管。點選畫面或區域鍵可檢視相對 POS 和對數背景亮度。每十秒重跑品質檢查，整段拒判時不顯示局部脈率。進階模式每次移除一區再重算。SQI 是啟發式品質分數。
- **相位**　至少兩區具可信相位時才出現 0.25 倍速動畫。檢查取樣率、時間戳、主頻一致性、面積穩定度、相干度及相位鎖定。色彩依各區相對於合成訊號的相位變化，底圖停在取樣時間。無法由此推算血流方向、血壓或脈波速度。
- **分析**　以選定心搏連動熱圖、可拖曳的瀑布圖、PCA / UMAP、諧波占比、Hilbert 相位軌跡和形狀相關矩陣。按原始每拍取樣數限制諧波階數，最多 H11。這裡以正規化波形的頻率能量計算，與[王氏諧波比值](../README.md)分開。超過兩分鐘的合格原片以游標附近一分鐘重做檢查，片段計時從零起算。配對影片仍使用全片 POS。區域綠色通道逐拍結果有獨立的形態檢查，可能與 POS 有差異或無讀值。
- **研究**　神經 HHSA 與 Morlet、三通道分離及逐色移除均受輸入條件限制。逐色移除只用於接觸式 RGB。逐拍自編碼器以 101 點輸入、4 維隱層、共享權重訓練 60 輪，至少需 18 拍。用前 60% 估計標準化與權重，中間留一拍，再以後段和訓練平均形狀比較重建誤差。這是單次量測內的比較。BIDMC 已內建 PaPaGei-S 特徵，自己的波形可依[本機載入說明](MODEL.md)處理，權重未隨網站發行。
- **我的紀錄**　按儲存才寫入此瀏覽器，最多 100 筆摘要。裝置代碼、訊號類型、取樣條件與側別須相符，基準排除當前量測。至少三筆較早資料才計算中位和 10–90 百分位。重測比較限同側、同情境且相隔不超過 30 分鐘的相鄰紀錄。早晚及運動前後由使用者標記，顯示描述性中位數，沒有因果解釋。裝置代碼請勿填寫個人姓名。

## Pairing and batch workflow

1. Choose the signal in Analyze, or import a video under Measure. Use Research → Pair. For built-in BIDMC select the supplied monitor HR, and for BUT select annotated QRS times. These examples are separate from the full BIDMC ECG evaluation above.
2. For a reference CSV, use `time_s,bpm`, `r_peak_s` or `time_s,ecg` with ascending times. Enter the reference clock at optical zero. Optionally supply a second shared marker on both clocks. The mapping is `t_opt = (t_ref - offset) / scale` with `scale = (ref2 - offset) / opt2`, restricted to 0.95–1.05. Pairing never tunes the lag against the measured rate. Approximate times cannot be paired.
3. Protocol rows take `name,seconds`. The plan clock pauses separately from video recording. Exported events include UTC, elapsed plan time, the recording number and seconds since the browser started recording, where available. Use physical markers for device alignment. The browser clock does not establish hardware synchronization. Export events before leaving the page.
4. Batch accepts up to 40 recordings. Example names are `visit1.mp4` + `visit1.ref.csv` and `visit2.csv` + `visit2.ref.csv`. Waveforms use `time_s,ppg` or `time_ms,ppg` with 10–120 seconds of samples. The same offset and video sampling region apply to the whole batch. Videos are limited to the first six minutes. For different clocks or site boxes, process separately. Use comparable modalities in a batch. Primary video estimates use POS. Waveform estimates use retained beats. Missing references stay unpaired. Inspect excluded files and denominators in the exported CSV and JSON.
5. Use SVG on chart cards or the browser print dialog to save PDF. The app processes files locally. Exports may include filenames, tags and waveform features. Check them before sharing.

## Reproduce

Use Node.js 20 or later. For regeneration, supply the original archives with the checksums in `phone.py` and `benchmark.py`, plus Python with NumPy and SciPy. The output includes summary data and derived BUT rate pairs, without the original recordings or participant identifiers.

```sh
python3 research/calibrate.py /path/to/but-ppg.zip
python3 research/paired_ecg.py /path/to/bidmc_data.mat
node tests/studio.mjs
node offline/build.mjs
node scripts/pages.mjs
python3 tests/studio_browser.py
```

The browser check uses Python Playwright with Chromium. Set `PP_CHROMIUM` for a local Chromium executable. To include the video fixture, set `FIXTURE_DIR` for `node tests/signals.mjs` and point `PP_FIXTURES` to that output directory. The [offline package](../offline/package.py) contains the standalone UI, samples and reproduction scripts. See the repository for the automated tests.

## Sources and reuse

- Nemcova et al., [BUT PPG v2.0.0](https://physionet.org/content/butppg/2.0.0/), [DOI 10.13026/tn53-8153](https://doi.org/10.13026/tn53-8153), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Derived error curves, reference and estimated HR pairs, and split interval statistics.
- This work contains information derived from Pimentel et al., [BIDMC PPG and Respiration Dataset v1.0.0](https://physionet.org/content/bidmc/1.0.0/), [DOI 10.13026/C2208R](https://doi.org/10.13026/C2208R), made available by PhysioNet under [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/). Derived ECG comparisons and aggregate window counts. See [data notices](DATA.md).
