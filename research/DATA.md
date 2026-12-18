# PalmPulse 3.0 · 脈波方法比較 / Pulse methods

[繁體中文](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#methods) · [English](https://chishengchen.github.io/PalmPulse/?lang=en#methods)

## 來源與授權 / Source and licence

本頁與隨附的資料檔使用 [PhysioNet BIDMC PPG and Respiration Dataset v1.0.0](https://physionet.org/content/bidmc/1.0.0/) 的衍生資料，原始資料及衍生資料庫適用 [Open Data Commons Attribution License v1.0](https://opendatacommons.org/licenses/by/1-0/)。再利用時請保留來源、改動說明與授權網址。原始 MAT 檔、人口資料和受試者識別碼均未納入。

This work contains information derived from the [BIDMC PPG and Respiration Dataset v1.0.0](https://physionet.org/content/bidmc/1.0.0/) made available by PhysioNet under the [Open Data Commons Attribution License v1.0](https://opendatacommons.org/licenses/by/1-0/). The same licence applies to the derivative database. Retain this notice and the source and licence URIs when redistributing it.

- Marco Pimentel, Alistair Johnson, Peter Charlton and David Clifton. [BIDMC PPG and Respiration Dataset](https://doi.org/10.13026/C2208R), PhysioNet, 2018.
- Pimentel et al. [Towards a Robust Estimation of Respiratory Rate from Pulse Oximeters](https://doi.org/10.1109/TBME.2016.2613124). IEEE Transactions on Biomedical Engineering.
- Pollard et al. [PhysioNet as a global platform for biomedical research](https://doi.org/10.1038/s44360-026-00096-z). Nature Health, 2026.

| 片段 / Clip | 範圍 / Seconds | PPG + RESP | 監護器心率 / HR (BPM) | 呼吸標記均值 / Breaths |
| --- | --- | --- | ---: | ---: |
| BIDMC01 | [0, 60) | 125 Hz | 94 | 23 |
| BIDMC02 | [0, 60) | 125 Hz | 91 | 16 |
| BIDMC03 | [0, 60) | 125 Hz | 76 | 17 |

前三筆各取 7,500 點，每個通道在這一分鐘內獨立線性縮放到 0–4095，再保存最小和最大值供解碼。時間由零開始，以秒為單位。PPG 為相對單位，resp 是阻抗呼吸。JSON 另含兩組零起算的呼吸標記位置。CSV 末行以 # 標記出處。脈率與切跡均由波形自動估計，資料集沒有提供人工切跡標記。

The excerpts use the first three records in their original order. Each channel contains 7,500 samples over the first minute. Linear 12-bit quantization uses independent per-clip extrema. Reconstruction error is at most half a quantization step before CSV rounding. CSV fields are elapsed seconds, relative PPG and impedance respiration. A trailing # line retains attribution. Results JSON for the built-in records includes both breath-annotation sets as zero-based sample indices. No reference landmarks for the dicrotic notch are supplied.

合成對照包括 75 BPM 雙峰波、單峰波、王氏諧波示範、三階按壓負載和固定種子的雜訊。合成負載的 2、4、6 kPa 僅為演算法測試值。請勿據此調整真人量測壓力。

Synthetic controls cover a double peak, a single peak, a pressure Fourier series, three simulated loads and seeded noise. The load values test the grouping logic only. They are not instructions for applying pressure.

## 同段比較 / Paired evaluation

以完整原始 MAT 執行，不使用量化片段。每筆切成八個不重疊的 60 秒窗。每次都從 125 Hz 經抗混疊降至目標頻率，再獨立判定品質。下表每個指標先在紀錄內平均絕對差，再將有配對資料的紀錄等權平均。53 筆紀錄有 46 個不同的受試識別碼，分窗並非獨立受試者。監護器心率每段至少需 45 秒有效讀數。

The benchmark uses the full unquantized MAT file. Each record contributes eight disjoint 60 s windows. Each target rate starts from 125 Hz and uses a Hann-windowed sinc at 90% of target Nyquist before fresh beat detection. Pulse MAE uses the median monitor heart rate from at least 45 finite one-second samples. Shape MAE compares the same windows with the native pipeline, so it measures stability under downsampling. Each metric averages errors within a record and then across contributing records. The 53 records include 46 distinct subject IDs. This is a descriptive engineering benchmark on monitor PPG, without an independent clinical or smartphone test.

| Hz | 採用 / Accepted | HR MAE (BPM) | 上升時間 / Crest MAE (ms) | 半高寬 / Width MAE (ms) | RI MAE (pp) |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 125 | 396/424 | 0.7314 | Reference | Reference | Reference |
| 60 | 396/424 | 0.7209 | 4.9245 | 0.3618 | 0.1078 (44 pairs) |
| 30 | 396/424 | 0.7425 | 8.6475 | 0.7145 | — |
| 15 | 391/424 | 0.7329 | 21.5404 | 3.5065 | — |

125 Hz 僅 45 段可測 RI，10 段可測完整 APG。訊號缺少明確切跡或五個有序極值時不報數值。差異小不代表可跨裝置使用，也無法從指尖推估橈動脈壓力。

At 125 Hz only 45 windows from seven records passed RI gates and 10 from three records passed full APG gates. This sparse coverage sharply limits generalization. The older contact benchmark uses a different estimator, quality rule and aggregation.

| 模型 / Model | 參數 / Parameters | 擬合 / Train RMSE | 保留 / Test RMSE | Test r | 最低誤差 / Lowest of 396 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fourier ×5 | 11 | 0.005984 | 0.014763 | 0.998359 | 341 |
| Gamma ×3 | 9 | 0.012096 | 0.018757 | 0.997778 | 47 |
| Gaussian ×3 | 9 | 0.022701 | 0.027560 | 0.996062 | 6 |
| Gaussian ×2 | 6 | 0.039816 | 0.043110 | 0.991007 | 2 |

每段通過品質控制的心搏依序奇偶分組。各組分別以 101 點的逐點中位數建立模板。擬合僅用奇數組，測試誤差只看偶數組。品質檢查使用整段，兩組共用來源，模型參數量和最佳化方式也不同。比較目標是同一段波形可否重現，不能由此判定模型的生理真實性。

Shared quality selection precedes alternating odd/even splits in each accepted native window. Each template takes the pointwise median of 101 onset-aligned, unit-peak samples. The odd template supplies the fit and the even template supplies the test. Fourier uses DC plus up to five sine/cosine pairs. Each PDA component uses positive amplitude, ordered mode and local width. The Gaussian kernel is exp(−(t−c)²/(2w²)). The gamma kernel is exp((c/w)²(log(t/c)+1−t/c)) for t > 0. Fixed initializations and bounded coordinate descent can give local optima. Parameter counts differ, adjacent beats are dependent and the same recording supplies both splits. Model rankings measure within-record shape reconstruction.

## 方法限制 / Method notes

- **PPG / APG**　時間定位用 0.68–3.15 Hz 導引波，形態以原取樣率平滑後計算。The native-rate trace uses 12 ms Gaussian smoothing, a line between feet and peak normalization. S falls in the first 75% of the cycle. A notch requires a local minimum and later maximum with at least 2.2% rebound. Timing must be reliable with ≥50 Hz for N and D and ≥100 Hz for a–e. Summaries require four and ≥40% of accepted beats. Ratios use the baseline-corrected peaks. SI divides height in metres by median D–S delay in seconds. AGI is (b−c−d−e)/a. These are exploratory thresholds and descriptors. See [pyPPG](https://pubmed.ncbi.nlm.nih.gov/38478997/) and [VascAgeNet](https://pmc.ncbi.nlm.nih.gov/articles/mid/EMS143851/). This implementation has its own detector.
- **諧波 / Harmonics**　王氏 Cₙ 保留實測基線，形狀比值以基頻為分母。Wang Cₙ and WCV reuse the original timestamp fit. A separate onset-aligned DFT uses at most 11 orders and at least three native samples per harmonic cycle. Relative phase uses φₙ−nφ₁. Energy and Shannon entropy use normalized mean squared amplitudes. Squared bicoherence divides |ΣZiZj conj(Zi+j)|² by Σ|ZiZj|² Σ|Zi+j|² across ≥24 beats. A periodic shape alone can produce high values.
- **呼吸 / Breathing**　沒有獨立呼吸訊號時僅比較代理訊號。At least 45 s is required. Amplitude, baseline, interval and optional respiration traces are compared at 4 Hz. A 6–30 breaths/min search is further capped at 40% of the pulse rate. Peaks within 2 breaths/min permit descriptive phase locking over four or more disjoint 10 s windows. [Background on respiratory modulation](https://pubmed.ncbi.nlm.nih.gov/32731213/).
- **特徵 / Embeddings**　小型編碼器僅用合成資料訓練。The contrastive encoder learns two noisy, warped views of synthetic pulses with InfoNCE. Haar scattering uses two modulus stages. Cosine search compares against the bundled templates. K-means uses contrastive features. The small UMAP implementation uses fuzzy nearest neighbours and full-pair optimization with a=b=1. Distances and clusters have no clinical labels. Outliers exceed the local median distance by max(0.05, 4.45 MAD). HHSA uses the central 16 s at most. ICA requires three independent unsaturated channels.
- **脈象 / Traditional pulse hypotheses**　滑澀、弦、洪細與間期的對照未經臨床驗證。手機無法取得按壓負載。The descriptive comparisons do not classify traditional pulse types or infer disease. Applied load must be measured separately. Load bins are 0.5 kPa wide and require five accepted cycles each with ≤0.2 kPa within-beat range. See the [study on pulse-taking pressure](https://pubmed.ncbi.nlm.nih.gov/23384544/).
- **個人紀錄 / History**　只儲存主動選擇的摘要。Local browser history stores up to 100 explicitly saved summaries. Matching uses modality, site, lighting, channel, rounded rate, timing and harmonic order count. Robust z divides deviation from the median by 1.4826 MAD. CSV cannot confirm device identity, so compare imports acquired under the same conditions.

## 重現 / Reproduction

Requires Node.js 20+, Python 3.10+, NumPy and SciPy. Obtain the [original MAT](https://physionet.org/files/bidmc/1.0.0/bidmc_data.mat) separately under its source terms. The builder verifies SHA-256 before using it.

~~~sh
python research/atlas.py ../bidmc_data.mat
OPENBLAS_NUM_THREADS=1 python research/train-contrast.py
node offline/methods.mjs --benchmark
node offline/methods.mjs BIDMC01 --csv > bidmc01.csv
node offline/methods.mjs BIDMC01 > bidmc01.json
node offline/methods.mjs double > double.json
~~~

選用的 [PaPaGei-S](https://github.com/Nokia-Bell-Labs/papagei-foundation-model) 介面只在本機 Python 執行。請自行確認模型和相依套件的使用條款。本軟體沒有附模型權重，亦無此模型的實測結果。

The optional adapter expects a trusted upstream checkout with its dependencies, PyTorch supporting weights-only loading and the official PaPaGei-S checkpoint. It uses complete 10 s windows, 125 Hz resampling and the 512-dimensional embedding head. The application neither downloads weights nor invokes Python. The adapter has not been validated with an actual checkpoint.

~~~sh
PYTHONPATH=/path/to/papagei-foundation-model python research/papagei.py bidmc01.csv /path/to/papagei_s.pt > features.json
~~~
