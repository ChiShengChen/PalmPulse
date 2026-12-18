# PalmPulse 4.1 · 脈波研究工作台 / Pulse research workspace

[品質複核](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=quality#methods) · [跨資料集](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=bench#methods) · [English workspace](https://chishengchen.github.io/PalmPulse/?lang=en&view=quality#methods) · [Transfer results](https://chishengchen.github.io/PalmPulse/?lang=en&view=bench#methods)

[4.1 手掌影片分段與 RGB 複核 / Video, RGB and reference audit](RGB.md)

## 從量測到報告

1. 完成一次指尖或影片量測後開啟脈波方法比較。也可選內建的 BIDMC、BUT 或合成範例。品質複核頁將原始與濾波波形並列，另顯示獨立的十秒頻譜品質分數。分數偏低請先重新量測。分數不能當作個人準確率。
2. 比較不同平滑條件下的切跡、反射峰和加速度波標記。資料不足時，穩定 RI 或 AGI 會留空。調變與重建頁並列 HHSA、Neural HHSA 和 Morlet 的載波、振幅調變、瞬時頻率與重建誤差。
3. 非線性動力學使用最長連續有效拍距。缺拍就切段。可另載入單欄 `ibi_ms`，或按「合成 512 拍距」試用。外來拍距只用於這張卡和專屬 JSON。PPG 的脈搏間期和 ECG 的 R–R 間期來源不同。
4. 脈象與趨勢頁可手動儲存最近 100 筆量測摘要、情境、諧波和正規化單拍。用固定裝置代碼區分設備，再按 7、30、90 天和睡眠、靜息、咖啡或運動篩選。至少七筆同條件紀錄且 MAD 非零時，標出絕對穩健 z 分數達 3 的特徵。可對照相似波形和逐軸縮放的諧波雷達圖。這些只是個人變化提示。
5. 同步與標註頁可載入另一台裝置的資料。偏移秒數代表 PPG 開始時對方時鐘的讀值。請用共用事件對時。醫師可用匿名代碼，分左右手、寸關尺、按壓輕中重，先獨立標記主要脈象，再合併 JSON 查看一致率與 Cohen κ。相同條件下每位評閱者只接受一筆。標註暫存於分頁，重新整理前請匯出。
6. 整合報告支援列印、另存 PDF 和 JSON。報告僅針對目前主訊號及同步資料，長拍距、個人歷史與評閱紀錄分別匯出。共用裝置請清除歷史。瀏覽器的安裝與離線功能只快取公開程式與內建範例。權重需自行載入。

**限制**　王氏分析須區分脈壓波與光學波。缺少實測直流基線時不計 Cₙ 或 WCV。比較表使用 Aₙ/A₁ 時請保留其分母。浮沉、虛實需要壓力／負載資料。候選特徵、醫師間一致性、心率誤差皆無法驗證疾病或臟腑對應。尚無本專案的同步實機、橈動脈壓力與醫師脈象標註隊列。經驗筆記的 86 只作參考，St 與 RR 閾值仍待原儀器的單位和定義。

照片的色卡校正限同一畫面。將 A 放到 3% 深色與 90% 亮色中性塊後各記一次，再把 A 放回待測皮膚。過曝、過暗或色差過大會拒收，換圖時會清除。不套用於閃光燈透照指尖。校正後仍是相對光學指標，無法得出黑色素或血紅素濃度。

## Using the workspace

1. Open the methods view after a capture, import a waveform or select one of the attributed examples. Review raw and filtered traces together. The separate ten-second quality score was trained on red smartphone signals. Recheck exposure, contact and motion when the score is low.
2. Check morphology across smoothing settings. Compare the HHSA, Neural HHSA and Morlet reconstructions. The signal inspector compares extracted components within the same recording. It uses the measured rate to select a carrier. The independent prediction experiment below never receives a reference rate as an input.
3. Nonlinear analysis uses the longest run of consecutive accepted intervals. A one-column `ibi_ms` file or the 512-interval simulation can be studied separately. These have a dedicated export and cannot replace the primary recording in the report. Optical pulse intervals and electrical R–R intervals are distinct measurements.
4. In history, use consistent device codes. Saving is manual and local to this browser, up to 100 summaries with context, normalized beat and harmonic ratios. Select 7, 30 or 90 days and optionally filter for rest, caffeine, exercise or sleep below six hours. The dashboard flags absolute robust z ≥ 3 with at least seven matching records and nonzero MAD. Each radar axis is scaled by its pairwise maximum. The three closest shapes use Pearson correlation. Changes are descriptive only.
5. For simultaneous reference data, use an acquisition marker to set the reference clock time at the start of the PPG. For independent ratings, agree on opaque record codes, side, site and force level before each rater works separately. Export each JSON before reloading and merge only after scoring. Duplicate entries by the same rater under the same conditions are rejected. Agreement and unweighted pairwise Cohen κ are shown for shared cases. Fewer than two cases or zero expected disagreement suppress κ.
6. Print or save the current report to PDF and export the analysis as JSON. History, independent intervals and labels have their own exports. Clear personal history on shared devices. Installing caches public application assets and examples only. Bring your own unmodified PaPaGei-S weights for new records.

**Interpretation limits**　Optical pulsation and radial pressure have distinct baselines. Aₙ/A₁ is a harmonic shape ratio. Computing Wang-style Cₙ and WCV requires a retained measured baseline. Force-dependent descriptors need measured loads. No paired device cohort, expert pulse labels or clinical endpoint validation is included. Neither agreement nor heart rate errors establish diagnostic or organ associations. The legacy note retains 86 as a reference only. St and RR thresholds still need original instrument definitions.

For optional photo correction, place A on neutral 3% and 90% patches in the same photograph. Record both before moving A back to skin. Per-channel linear RGB medians define an affine mapping to 0.03 and 0.90. Clipped, nonuniform and low-contrast pairs are screened out. A new photo resets the correction. Finger transillumination stays separate. These are relative colour indices with no conversion to concentrations.

## 計算與限制 / Computation and limits

| 項目 / Item | 條件與計算 / Conditions and computation |
| --- | --- |
| 複核 / Review | Local median and MAD despiking preserves the input trace. Landmark positions must persist in the original analysis and 8, 12 and 16 ms smoothing runs within the larger of 30 ms and one frame. Require at least four and 40% of accepted beats. The RI and APG sampling floors are 50 and 100 Hz. |
| 調變 / Modulation | First 60 seconds at most, at up to 30 Hz. Compare a matched IMF under fixed or learned sifting gains, and a Morlet response. Exclude one second per edge for summary metrics. AM CV, FM spread, second-layer envelope frequency, drift, correlation and normalized reconstruction error describe this signal only. Learned gains come from the synthetic experiment in this repository. |
| Poincaré | At least 12 intervals. SD1 and SD2 use the sample deviations of successive differences and sums divided by √2. |
| RQA | At least 32 nonconstant intervals. Two adjacent standardized samples per state. Euclidean threshold 0.35, separations ≥ 2, minimum diagonal run 2. Compute on all pairs and pool only the displayed map to 128 × 128 or smaller. RR here denotes recurrence rate. |
| DFA / Higuchi | At least 64 intervals for DFA α1 (4–16) and Higuchi dimension (k up to 10). DFA α2 (16–64) needs 256 intervals. Four blocks per scale and at least three scales per fitted slope. |
| SampEn / MSE | Nonoverlapping averages at scales 1–5, m = 2, tolerance 0.2 times the original SD. At least 100 coarse samples, ten length-two matches and three extensions. Sparse estimates are withheld. |
| 發散 / Divergence | From 256 intervals, use 3-D states separated by at least ten beats. Fit mean log distance at steps 1–5 for ≥ 100 usable neighbors. A Rosenstein-style descriptive slope cannot establish chaos. |

以上門檻是軟體的保守顯示條件，無法保證短時指標的生理可靠度。 These implementation gates do not establish physiological reliability, particularly for short records.

## 4.0 單通道跨資料集實測 / Single-channel transfer results

十秒窗，均為已擷取的波形。這些結果只測獨立複核器，無法代表網頁相機的整體誤差。每種資料的參考來源、動作和取樣部位不同。門檻 0.70 在檢視保留組後選定，屬探索性結果。拒判率必須和誤差一起閱讀。

These are ten-second waveform tests of the independent review estimator. The browser camera pipeline and its primary readout have not been validated by this experiment. The 0.70 cutoff was selected **after** looking at the held-out results. All threshold comparisons are exploratory.

| 波形 / Source | 有通過者／總人數 / IDs | 能估頻片段 / Scorable | 未篩選 MAE | 通過／總數 / Kept | 通過率 | 通過 MAE，95% 區間 / BPM |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| BUT PPG, held out | 10/12 | 1,168 | 15.87 | 42/1,176 | 3.6% | 4.40 [1.98, 6.70] |
| ↳ 手指靜止 / Finger at rest | 6/6 | 418 | 13.62 | 26/418 | 6.2% | 4.81 [1.32, 7.65] |
| ↳ 手指其他 / Finger challenge | 3/6 | 176 | 17.23 | 5/176 | 2.8% | 3.90 [1.50, 12.50] |
| ↳ 耳部靜止 / Ear at rest | 3/6 | 404 | 15.03 | 9/406 | 2.2% | 4.11 [1.00, 8.00] |
| ↳ 耳部其他 / Ear challenge | 2/6 | 170 | 21.99 | 2/176 | 1.1% | 1.75 [1.00, 2.50] |
| BIDMC | 45/46 | 2,543 | 1.91 | 1,974/2,543 | 77.6% | 0.86 [0.68, 1.08] |
| PPG-DaLiA | 15/15 | 2,164 | 13.72 | 383/2,164 | 17.7% | 1.82 [1.34, 2.26] |
| WESAD | 15/15 | 1,454 | 7.75 | 403/1,454 | 27.7% | 1.38 [1.27, 1.49] |

- **BUT PPG** · [Nemcova et al., PhysioNet 2.0.0](https://doi.org/10.13026/tn53-8153) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We read 3,888 headers and exclude 48 with 300 channels and one sample instead of three channels and 300 samples. Use the 30 Hz red channel and supplied ECG rate. Challenge includes all nonzero motion codes, including added pressure. We retain poor-quality cases. IDs divisible by three form the holdout. The other 26 IDs contribute 2,664 records before filtering. Four embedded snippets are standardized and rounded to seven decimals, the first usable morphology per condition in file order. Their selection makes them demonstrations only.
- **BIDMC** · [Pimentel et al., PhysioNet 1.0.0](https://physionet.org/content/bidmc/1.0.0/) under [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/). Polyphase resample 125 Hz to 30 Hz. Use nonoverlapping windows with at least eight monitor HR values and their median.
- **PPG-DaLiA** · [Reiss, Indlekofer and Schmidt, UCI](https://doi.org/10.24432/C53890), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Use unique provided chest R-peak positions at 700 Hz. Wrist BVP is resampled from 64 to 30 Hz.
- **WESAD** · [Schmidt et al., Introducing WESAD, 2018](https://ubi29.informatik.uni-siegen.de/usi/data_wesad.html). Scientific non-commercial research terms apply. Only aggregate outcomes are published. Automatic 700 Hz chest ECG reference, 5–22 Hz bandpass, derivative energy over 100 ms, minimum separation 300 ms. No expert beat adjudication. Protocol labels are used only to stratify error on stable phases.
- **Wrist protocol** · First ten seconds of each minute, at least five peaks. Target is 60 divided by the median reference interval in seconds. Timing is inherited from the aligned releases. The designs differ between datasets. No raw wrist or chest series are distributed.
- **Scoring** · Logistic regression on seven standardized features measuring spectral concentration, peak ratio, periodicity, half-window drift, amplitude stability, weaker-half concentration and despiking. Outcome is absolute spectral rate error ≤ 5 BPM. All model parameters are fitted on the BUT training subset. The score is uncalibrated for other sources. MAE weights eligible windows equally, conditional on availability. Coverage includes all format-eligible windows. For each group, draw 2,000 bootstrap samples of participant IDs with replacement, seed 20261218. Each selected ID contributes all its windows. Report 2.5 and 97.5 percentiles. Exclude draws with no accepted windows from conditional MAE and withhold intervals with fewer than two contributing IDs. Very small subgroups are unstable.
- **Sensitivity** · BUT at 0.50 retains 155/1,176 with MAE 4.81 BPM. At 0.70, 30 of the 42 accepted windows fall within 5 BPM. At 0.85 none pass and MAE is undefined. See the exported bins, Brier score, raw and selected counts and bootstrap availability.

## 同一批資料比較 / Matched feature comparison

以 [3.1 的相同資料切分與流程](MODEL.md) 比較十種輸入，另以直接偵測脈峰作為參照。對同一人先取平均，再對人等權。與上表的十秒視窗、估計器、平均方式都不同。以下是 396 段各一分鐘、46 個 ID、降採樣至 30 Hz 的結果。

This separate experiment follows the [original subject-held-out protocol](MODEL.md) on 396 paired one-minute BIDMC records, 46 IDs, downsampled to 30 Hz. The four new feature sets use the same ridge pipeline. The script checks the full original Welch metrics before accepting the run. Direct detection gave 0.79 BPM and remains the rate readout.

| 表示方法 / Representation | 心率 MAE / BPM | 呼吸 MAE / breaths per min |
| --- | ---: | ---: |
| Morlet CWT | 3.07 | 2.44 |
| Welch | 3.59 | 2.25 |
| PaPaGei-S | 6.10 | 2.39 |
| Neural HHSA | 7.09 | 2.63 |
| HHSA | 7.16 | 2.56 |
| Haar | 9.54 | 2.40 |
| Training mean | 9.59 | 2.38 |
| A₂/A₁ and its CV | 9.94 | 2.29 |
| InfoNCE | 10.30 | 2.53 |
| Beat shape | 10.33 | 2.40 |

Morlet 相對 Welch 的心率 MAE 差為 −0.52 BPM，配對 95% 區間 [−1.41, 0.14] 涵蓋零。此處無法宣稱勝出。Neural HHSA 使用先前以合成訊號學到的篩分增益。諧波特徵採 A₂/A₁ 及其變異係數，並未檢驗王氏臟腑假說。

Morlet minus Welch is −0.52 BPM with paired 95% interval [−1.41, 0.14]. The interval includes zero. Features are pooled CWT power, HHSA marginals with fixed or synthetic-trained gains, and the second-to-first harmonic ratio plus its CV. These exploratory tests do not establish superiority, diagnose conditions or validate organ mappings.

## 重現與外部資料 / Reproduction and other sources

請在取得資料使用權後於本機執行。原始波形、個人影片、模型權重和評閱資料請留在專案外。前四組有實際資料結果。下方另四組僅以合成格式檔測試轉換與分析，尚無這些資料集的實測數值。

Use authorized copies outside the repository. Run from the repository root or extracted standalone package with Node.js 20+, Python 3.10+, NumPy, SciPy and threadpoolctl. Install h5py for MATLAB v7.3 and OpenCV for the video helpers. The repository additionally contains automated tests. The first command below regenerates the phone model and demos. It checks the original data file hashes.

```sh
python research/phone.py ../but-ppg.zip ../bidmc_data.mat
python research/fields.py ../bidmc_data.mat
mkdir -p ../runs/dalia ../runs/wesad
python research/wrist.py dalia ../PPG_FieldStudy/S1/S1.pkl ../runs/dalia/S1.npz
python research/wrist.py wesad ../WESAD/S2/S2.pkl ../runs/wesad/S2.npz
```

每人執行一次轉換，以不同檔名存入對應資料夾。原始 ASCII 序列化格式只讀數值欄位，不執行 pickle。僅使用官方檔。 Run the wrist conversion for each participant using a distinct output name per ID, then use the full folders. The reader extracts numeric payloads from the original ASCII releases without executing pickle instructions.

```sh
python research/external.py dalia ../runs/dalia > ../runs/dalia.json
python research/external.py wesad ../runs/wesad > ../runs/wesad.json
python research/pack_external.py ../runs dist/external-results.js
node offline/methods.mjs --transfer
node offline/methods.mjs --probes
```

| 額外匯入 / Adapter only | 輸入 / Layout |
| --- | --- |
| [CapnoBase](https://doi.org/10.5683/SP2/NLB8IT) | Original 300 Hz `*_8min.mat`, `signal.pleth.y`, `labels.ecg.peaks` with MATLAB indices |
| [PulseDB](https://github.com/pulselabteam/PulseDB) | MATLAB v7.3 `Subj_Wins` with 1,250-sample `PPG_Raw` segments and corresponding `ECG_RPeaks` at 125 Hz. Use one subject per file. |
| [PURE](https://www.tu-ilmenau.de/en/university/departments/department-of-computer-science-and-automation/profile/institutes-and-groups/institute-of-computer-and-systems-engineering/group-for-neuroinformatics-and-cognitive-robotics/data-sets-code/pulse-rate-detection-dataset-pure) | Sequence folder named subject-sequence, PNG names ending in nanosecond timestamps, JSON `/FullPackage` with `Value.pulseRate` |
| [UBFC-rPPG](https://sites.google.com/view/ybenezeth/ubfcrppg) | One subject folder with `vid.avi` and three-row `ground_truth.txt`, pulse rate in row 2 and time in seconds in row 3 |

Use `python research/external.py KIND DIRECTORY` with `capnobase`, `pulsedb`, `pure` or `ubfc`. Video adapters require one aligned `camera.csv` per recording with `time_s,ppg` relative to the first reference sample. To create one simple green-channel baseline, inspect the frames for a stable skin area and run the command below per sequence. Replace the example rectangle with x, y, width, height in pixels. The script never overwrites an existing CSV. Verify timestamps and motion manually. UBFC uses the nominal video frame rate. The signed offset adds seconds to video times. A fixed region can lose skin during movement. This conversion does not evaluate PalmPulse tracking.

```sh
python research/video_roi.py pure ../PURE/01-01 --roi 202 112 50 25 --offset 0
python research/video_roi.py ubfc ../UBFC/subject1 --roi 210 110 48 24
python research/external.py pure ../PURE
python research/external.py ubfc ../UBFC
```

其他資料可用 `python research/external.py csv windows.csv`，欄名 `subject,hz,bpm,ppg`。每列包含一位匿名受試者的一個十秒窗，最後一欄用空白分隔數值。 Additional sources can use this four-column format with one ten-second window per row and space-separated PPG values in the final field.

## 匯入格式 / Local files

- `time_s,ppg` or `time_s,pressure_mmhg` for the primary source, 10–120 s. Optional pressure column `load_kpa` is measured contact force per area.
- `time_s,bpm`, `r_peak_s` or `time_s,ecg` at 100–1,000 Hz for the independent comparator. Use `time_s,pressure_mmhg` for an aligned radial trace of the same duration. Optical and pressure comparisons require a common start. Automatic ECG peak detection needs manual review.
- `ibi_ms` for 12–2,000 consecutive intervals of 250–2,500 ms each. Export the source and interval results separately.
- 匯出的標註 JSON 可合併。代碼限英數字、底線與短橫線。 Use anonymous, case-sensitive IDs with up to 32 ASCII letters, digits, underscores or hyphens.

```sh
node offline/methods.mjs BUT-finger-0
node offline/methods.mjs signal.csv --reference ecg.csv 0
node offline/methods.mjs --intervals intervals.csv
node offline/methods.mjs --ratings labels.json
```

從原始碼測試 / Testing from source

```sh
node scripts/pages.mjs
node offline/build.mjs
npm test
python tests/external_test.py
python tests/workspace_browser.py
```

Browser tests use Playwright and Chromium. Set `PP_CHROMIUM` to the executable when needed. Browser layout and synthetic camera checks cannot substitute for testing particular phones, physical flash behavior or simultaneous reference recordings.
