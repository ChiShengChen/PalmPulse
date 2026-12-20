# PalmPulse 6.0 · 掌面分析、訊號校閱與驗證

[掌面地圖](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#explore) · [編輯峰值](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=edit#analysis) · [門檻試算](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=policy#research) · [腦心連動](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=link#research)

## 資料能回答什麼

本次重跑兩個公開、接觸式資料集。BIDMC 檢查從波形到脈率的流程。BUT PPG 檢查手機 RGB 複核的誤差與拒判。兩者均無同步的非接觸手掌影片。掌面追蹤、光流、相干圖與自動停止使用合成訊號與瀏覽器測試，仍需真人影片及同步參考做獨立驗證。預設手掌動畫和腦心示範為模擬。不可由圖中顏色判定灌流、血流方向或疾病。

### BUT PPG 2.0.0

使用 [Nemcova et al., PhysioNet, 2024](https://physionet.org/content/butppg/2.0.0/)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，DOI 10.13026/tn53-8153）。沿用 [4.1](RGB.md) 的固定 RGB 選擇器及相同 12 人共 1,176 個十秒窗，包含手指與耳部。下表命中指絕對誤差 ≤ 5 BPM。這是既有留出組的描述性重分析。不同窗可能屬於同一人。

| 設定 | 回報 | 拒判 | 發布心率範圍內 | QRS 標記重算範圍內 |
| --- | ---: | ---: | ---: | ---: |
| 預設 0.70 | 95 | 1,081 | 71 | 88 |
| 試算 0.60 | 185 | 991 | 141 | 164 |
| 新增的 90 窗 | 90 | — | 70 | 76 |

兩種參考值在 158 窗相差超過 5 BPM。分數再低都不解除 159 次候選衝突與 4 次通道不足的拒判。每窗代價等於（超標次數 × 指定代價 + 未回報次數）除以總窗數。分數圖按十分位寬分箱，顯示通過硬性條件後的候選。只保存分組計數與加總，試算不改變實際估計。重複查看試算結果會影響後續模型選擇，需要新受試者另行檢查。

### BIDMC PPG and Respiration Dataset 1.0.0

重跑 [Pimentel et al., PhysioNet](https://physionet.org/content/bidmc/1.0.0/)（[ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/)，DOI 10.13026/C2208R）。53 筆各 8 分鐘的 125 Hz 訊號，PPG 對自動抓取的 ECG 參考。2,544 個十秒窗中，2,537 個有參考值。逐拍法採用 2,280 窗，MAE 0.724 BPM。頻譜複核採用 1,908 窗，MAE 0.453 BPM。限制在共同的 1,898 窗後分別為 0.396 與 0.453 BPM。詳見[實驗設計與分母](STUDIO.md)。

## 操作方法

1. 在量測頁選「智慧拍攝」。固定相機，讓掌面與一圈背景入鏡。等待品質環穩定。自動開始與穩定即停可分別開關。預設不提前結束。錄影中約從 12 秒起每兩秒檢查最近 12 秒，需 SQI ≥ 65、至少三區一致、脈率與最近通過值的中位數相差不超過 3 BPM，連續三次才提前停止，最快 16 秒。未達標會繼續到所選上限，完成後照常分析。重測產生獨立檔段，保留前段摘要比較。
2. 在「探索」點選十秒區段。掌心由膚色連通區內部距離求得，使用 72 條射線估計輪廓尖點及 ±45° 平面旋轉。手指遮擋、背景同色或轉角過大可能失敗。金色標記屬幾何估計，沒有手部骨架模型。跟隨手掌只改變分區取樣，主要 POS 脈率維持原始流程。
3. 選 8×8 或 16×16，拖曳立體圖或從格 A 拉到 B。色度為 log(2G/(R+B))。原生區塊來自縮圖，每格需足夠的光學與時間支持。細網格會插值。相位至少需要 20 Hz、可信時間、相干 ≥ 0.70、PLV ≥ 0.80。光流以綠光紋理做稀疏區塊匹配。點波形或時空圖可對準影格。平均波形的 BUT-R-v1 分數來自接觸資料上的分類器，只供探索。
4. 「分析 → 校閱峰值」保留原始脈率、形態和模型。修改的是整數樣本峰位置，可移動、新增、刪除、排除區段、復原及重做。250–2500 ms 外及跨越缺口的間期會排除。校閱後脈率取瞬時間期換算值的中位數。複雜度用最長連續段，最多 2,000 筆。輸入 `ibi_ms` 亦可另查長序列。報告只涵蓋所選脈波。
5. 「分析 → 雙訊號」把第二次量測與第一段按相對秒數並列。自訂圖表可排序及儲存偏好。分享前請自行檢查報告和 CSV，數值及代碼可能涉及個人隱私。切換訊號前請匯出要保留的修訂、時間標記與聯合訊號。
6. 「研究 → 實驗流程」提供節律呼吸、姿勢與活動恢復範本。流程秒數、影片相對秒數與電腦時間分開記錄。錄影時按「標記事件」可將該次時間帶入事件反應頁。前 5 秒和後 10 秒各需涵蓋至少 80% 採樣點。每半秒取覆蓋該點的逐拍值，每事件扣除自身基準，再按時間點逐一平均。重疊事件可能相依。
7. 「我的紀錄」用裝置、訊號、取樣條件和側別挑選可比的本機摘要。個人管制圖至多看先前 20 筆，至少 5 筆且 MAD 大於零才畫中位數 ± 3 × 1.4826 × MAD。相同情境有至少三筆時，以 n/(n+5) 為權重混入其歷史中位數。每個時間點只預測一次，使用當時更早的紀錄，顯示至少三次比較後的 MAE。資料較少時無法判斷效果。

## NeuroAtlas and validation workflow

- Research → NeuroAtlas accepts evenly sampled CSV or TSV with `time_s,C3,C4,PULSE,ECG`. Supply EEG in µV. When PULSE is absent, choose the local pulse from the same session first and confirm pairing. An optional `time_s,ecg` file uses the EEG clock. With more than one ECG lead, the first is used. R markers are algorithmic candidates for suitable 100–1000 Hz ECG. Inspect them before analysis.
- The alignment rule is EEG time = pulse time × (1 + ppm / 1,000,000) + offset. A window needs at least eight shared seconds. The selected 8–12 s epoch exports a selected EEG channel, PULSE and optional ECG. Import the signals in [NeuroAtlas Lite](https://chishengchen.github.io/neuroatlas-lite/) as CSV in µV. NeuroAtlas treats PULSE and ECG as auxiliary channels. Export the companion events file in epoch-relative seconds. The reader accepts `onset,duration,end,label` or `onset,duration,trial_type`. No server receives signals.
- The display uses a band-limited EEG RMS envelope at 32 Hz and the optical waveform. Morlet coherence uses ω₀ = 6, Gaussian temporal and neighbouring log-scale smoothing, a low-power mask and edge exclusion. See [Grinsted, Moore & Jevrejeva, 2004](https://doi.org/10.5194/npg-11-561-2004) for background. Shared artifact can raise coherence. There is no significance test or causal interpretation.
- Research → Batch accepts up to 40 stems. Pair `a.csv` or `a.mp4` with `a.ref.csv` using `time_s,bpm`, `r_peak_s` or `time_s,ecg`. Optionally include `manifest.csv` with exactly `record,subject,device,offset_s` and one row per stem such as `a,S01,PhoneA,0.12`. Use pseudonyms. Invalid files remain in the report. Accuracy denominators include evaluable reference windows only.
- A device holdout excludes all its participants from the comparison devices. The fixed methods are never refit. The shared-participant delta is a different comparison based only on subjects present on both devices. Their recordings may differ in time. The participant-level macro MAE gives each measured subject equal weight. A deterministic 1,000-draw percentile interval requires at least four evaluable subjects. Keep participant and device coverage alongside errors. No real multi-device cohort was available for this release.

## Reproduction

Use the original archives linked above. Both scripts check input hashes. Node 20+, Python with NumPy and SciPy, FFmpeg, and Playwright with Chromium support the following checks from the source repository.

```sh
python3 research/policy_audit.py /path/to/but-ppg.zip
python3 research/paired_ecg.py /path/to/bidmc_data.mat
npm test
node offline/build.mjs
node scripts/pages.mjs
python3 tests/studio_browser.py
python3 tests/palm6_browser.py
```

The standalone ZIP adds fully synthetic synchronized signals under `samples/Linked`. For a device comparison select the nine files inside `samples/DeviceDemo` together. These examples exercise software behavior and carry no evidence of clinical accuracy.
