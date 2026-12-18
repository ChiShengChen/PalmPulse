# PalmPulse 4.1 · 手掌影片與 RGB 複核 / Video review and RGB verification

[手指範例與 ECG 標記](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=quality&sample=BUT-finger-0&paired=1#methods) · [比較方法](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=rgb#methods) · [English demo](https://chishengchen.github.io/PalmPulse/?lang=en&view=quality&sample=BUT-finger-0&paired=1#methods) · [English results](https://chishengchen.github.io/PalmPulse/?lang=en&view=rgb#methods)

## 怎麼使用

1. 在影片頁匯入手掌影片。展開分段檢查，點選任一完整的 10 秒片段跳到該段中點。每段重新計算五區 POS。整段未通過時隱藏所有分段脈率。時間戳只能估計時，停用參考訊號配對。
2. 在指尖量測結束後進入品質複核，或用內建 BUT 範例檢查三色波形與各通道候選值。複核和主要脈率分開顯示。單一通道、一般影片的研究波形與監視器資料使用單通道複核。壓力訊號不做 RGB 複核。
3. 工作台有四筆 BUT 的 ECG 峰值標記與三筆 BIDMC 監視器心率可直接載入。使用自己的同步 CSV 時，輸入光學訊號開始時參考裝置的秒數。匯出前先看有效參考段、通過段及兩者交集。沒有配對資料時誤差留空。
4. 在方法比較頁切換部位、動作、兩套參考值和分數門檻。通過率的分母是該組全部片段。固定預算則在所有方法皆可評分的交集內各自選前 10%，入選片段可以不同。

## BUT PPG 留出結果 / Held-out recordings

同一組 12 個受試者 ID、1,176 個 10 秒片段，沿用 0.70 門檻。下表的平均絕對誤差（MAE，BPM）只計各方法通過的片段。比較同一列的兩欄時，光學預測與通過名單都固定。

| Method / 方法 | Kept / 通過 | Published HR MAE | ECG QRS MAE |
| --- | ---: | ---: | ---: |
| 4.0 R | 42 | 4.40 | 2.25 |
| 4.0 score on G | 76 | 3.26 | 1.95 |
| 4.0 score on B | 51 | 4.66 | 2.44 |
| Best of three 4.0 scores | 86 | 3.53 | 2.12 |
| 4.1 RGB, trained on published HR | 95 | 3.62 | 1.94 |
| RGB, trained on QRS (sensitivity) | 193 | 4.46 | 3.38 |

4.1 預設 RGB 複核新增 55 段、失去 2 段。通過率從 3.57% 到 8.08%，增加 4.51 個百分點，依受試者重抽的 95% 區間為 +2.27 至 +7.16。兩者都通過的 40 段，以發布心率為準，MAE 差為 +0.0125 BPM（−0.1163 至 +0.1591）。僅看手指的 594 段，紅光通過 31 段，綠光通過 61 段，RGB 通過 75 段。

主要發現是多保留了可複核的片段，仍有 1,081 段未通過。這組實驗未證實精度提高。資料來自手指和耳部的接觸式光學訊號。手掌非接觸影片只做合成與流程測試，尚缺真實手掌、不同手機和獨立同步參考的前瞻驗證。範例取自同一資料，不能另計為外部驗證。分數不能解讀為個人測量準確率。

## 參考值檢查 / Reference sensitivity

3,840 個可讀片段中有 556 段的發布心率與 ECG 標記重算值相差超過 5 BPM，集中在 8 個 ID。留出組占 158 段。為減少依賴單一欄位，用原始 ECG 另做自動偵測。在上述 556 段中，自動值與標記值相差不超過 5 BPM 的有 556 段，與發布值相差不超過 5 BPM 的有 5 段。這個檢查與標記使用同一份 ECG，無法獨立判定分歧原因、裝置時間同步或參考值真偽。原始標籤與兩套分析都保留。

The default model retains the released HR field as its training target. The second model changes only the training label to 60 divided by median ECG RR in seconds. Neither reference enters optical inference. The offline audit also checks a separate detector on the same 1 kHz ECG with a 5–22 Hz zero-phase Butterworth bandpass, 80 ms summed squared differences, 280 ms peak separation and a threshold of 0.20 times the 97th percentile of that energy. Of 3,840 records, 3,821 agree within 5 BPM with QRS rates and 3,260 with the released HR field. The browser's simple detector for uploaded ECG files is separate from this audit.

## Reproduction and interpretation

The archive contains 3,888 records. The 48 records with a 300-channel, one-sample PPG header remain excluded as in 4.0. Each remaining channel has 300 samples at 30 Hz. Standardize per clip and channel and round to seven decimals. Train on the same 26 IDs (2,664 records) as 4.0. Hold out 12 IDs divisible by three (1,176 records). This is exploratory reuse of the 4.0 holdout. The cutoff 0.70 and conflict rules merit confirmation on fresh data.

The red-only model supplies the R baseline. Apply the same weights to green or blue for the two single-channel controls. A fourth control selects the largest of the three original scores. The RGB models use seven original features, G and B indicators, peer count, maximum and summed Gaussian rate agreement (4 BPM scale), maximum absolute waveform correlation, maximum agreement weighted by peer periodicity with a floor of zero, and half-cycle correlation. Each viable channel is one logistic training example. The target is absolute spectral rate error at most 5 BPM. Use training feature means and standard deviations and an L2 penalty of half the sum of squared weights, excluding the intercept. Require two usable candidates. Suppress a result if another score is within 0.08 of the best and its rate differs by more than 8 BPM.

The 4.1 default accepts 95 of 1,176 records, up from 42, with 40 shared, 55 added and two lost. Using published HR, the conditional MAE difference is −0.7837 BPM (95% interval −1.7577 to +0.0139). Within the 40 shared windows the difference is +0.0125 (−0.1163 to +0.1591). Under QRS the shared difference is −0.0099 (−0.1259 to +0.1078). The gain in coverage is 4.51 percentage points (+2.27 to +7.16). The evidence supports wider coverage here. Accuracy gains remain uncertain, and the green control has lower conditional MAE against the published label. These are contact finger and ear waveforms. No clinical or real palm-video accuracy claim follows.

All intervals use 2,000 paired subject-ID bootstrap resamples with seed 20261218 and 2.5th and 97.5th percentiles. Conditional draws with no accepted observations are omitted. Macro MAE averages only over IDs contributing accepted records. At fixed budget, each method keeps 100 of 1,001 commonly scorable records in the full holdout, breaking ties by input order. The displayed coverage denominator remains 1,176. The per-method subsets can differ. Inspect both the coverage and the shared-record estimates.

### Files, alignment and commands

The video page applies five-region POS per full, non-overlapping 10 seconds. A failed recording vetoes local results. Jump to each midpoint to inspect motion or lighting. The separate workspace review uses RGB for fingertip camera traces and BUT examples, or one channel for a single waveform. Approximate timing and missing samples prevent paired analysis. The review leaves the main estimator unchanged. A camera channel with more than 5% of samples below 5 or at least 251, or standard deviation below 0.025, is excluded. Do not interpret the model score as calibrated confidence on a phone.

For a synchronized CSV use exactly one header, `time_s,bpm`, `r_peak_s` or `time_s,ecg`. Subtract the reference clock at optical start from the reference timestamps. Each complete 10 s window needs at least five reference values spanning 7 s without a gap of 2.5 s or more. Only RR intervals entirely in the window count. Monitor rates use the median BPM. Peak series use 60 divided by median RR in seconds. The workspace primary estimate needs four complete optical intervals covering 4.5 s in total. Signed error is optical minus reference. Coverage in paired reports is the number of usable pairs divided by windows with valid reference. No valid pairs gives a blank or null error.

Use Node 20+ for local analysis. To regenerate the data assets use Python with NumPy and SciPy, plus the original BUT ZIP and BIDMC MAT whose SHA-256 digests are checked before processing. From the project or extracted distribution root run

```sh
node offline/methods.mjs BUT-finger-0 --windows sample
node offline/methods.mjs BIDMC01 --paired
node offline/methods.mjs --rgb
node offline/methods.mjs finger.json --windows reference.csv 0
python3 research/phone_reference.py /path/to/but.zip
python3 research/rgb.py /path/to/but.zip /path/to/bidmc.mat
```

The last command regenerates `dist/rgb-results.js` and `dist/reference-clips.js`. The standalone HTML embeds a snapshot. In the source repository rebuild it with `node offline/build.mjs`. Run `npm test` and `python3 tests/phone_reference_test.py` there. For browser checks set `PP_CHROMIUM` to an installed Chromium build with the needed codecs and run `python3 tests/rgb_browser.py` and `python3 tests/clip_browser.py /path/to/samples`.

### Data attribution

- Nemcova et al. (2024), [BUT PPG 2.0.0](https://physionet.org/content/butppg/2.0.0/), [DOI 10.13026/tn53-8153](https://doi.org/10.13026/tn53-8153), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Four standardized, rounded RGB excerpts and their ECG event times in milliseconds, plus derived statistics. [Original study](https://doi.org/10.1155/2021/3453007) and [WFDB annotation format](https://physionet.org/physiotools/wag/annot-5.htm).
- Pimentel et al. (2017), [BIDMC PPG and Respiration Dataset 1.0.0](https://physionet.org/content/bidmc/1.0.0/), [DOI 10.13026/C2208R](https://doi.org/10.13026/C2208R), [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/). The first 60 monitor HR values of records 01–03 accompany the existing PPG excerpts. [PhysioNet](https://doi.org/10.1038/s44360-026-00096-z).
