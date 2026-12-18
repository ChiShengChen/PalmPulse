# PaPaGei-S · 脈波特徵與比較 / Pulse features and benchmark

[開啟中文介面](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=papagei#methods) · [Open in English](https://chishengchen.github.io/PalmPulse/?lang=en&view=papagei#methods) · [Data and attribution](DATA.md) · [Code notice](NOTICE.md)

[4.0 新增 30 Hz 配對實驗 / Additional matched representations](WORKSPACE.md) · A₂/A₁ + CV, HHSA, Neural HHSA, Morlet CWT

## 操作 / Using the model

- 選 BIDMC01–03 可以直接查看預先計算的特徵，每十秒一列。點選時段可看原始波形、與上一時段的餘弦相似度，以及其他內建紀錄中最接近的十秒。這只是小型示範庫，無法由距離推算病名、體質或任何疾病機率。切換到比較表的心率或呼吸會顯示固定的跨受試者結果。
- 自己的訊號請先完成指尖量測或匯入 PPG，再從[原作者的 Zenodo](https://zenodo.org/records/13983110) 取得 `papagei_s.pt` 並選「載入本機權重」。選擇新資料後可再按「執行推論」。可取消工作或卸載權重。單檔版可先存妥檔案後斷網使用。CSV 每列是起訖秒數和 512 個數值。JSON 另含來源、模型雜湊、未使用的尾段秒數和相似度。
- Select BIDMC01–03 to see six precomputed rows per clip. Pick a time range to compare its waveform and cosine similarity with the preceding interval and the nearest interval in a different bundled recording. The small reference bank does not support diagnostic interpretation. The benchmark below it is independent of your selection.
- For your own recording, capture a fingertip signal or import PPG, obtain `papagei_s.pt` from [Zenodo](https://zenodo.org/records/13983110) and choose **Load local weights**. After switching recordings, choose **Run inference**. You can cancel or unload. Store the standalone HTML and weights before going offline. CSV exports the time bounds and 512 features per row. JSON adds provenance, hash, unused seconds and similarities.

## 來源與驗證 / Provenance

| 項目 / Item | 資料 / Value |
| --- | --- |
| 上游 / Reference | [Nokia Bell Labs · PaPaGei](https://github.com/Nokia-Bell-Labs/papagei-foundation-model/tree/0c537dad4d2850e15b724260de820dd68d77f0b0) · ResNet1DMoE, output 0 |
| 權重 / Checkpoint | Arvind Pillai · [10.5281/zenodo.13983110](https://doi.org/10.5281/zenodo.13983110) · 23,339,216 bytes |
| MD5 | `a4cdb32392e2a7b25999128af92813b5` |
| SHA-256 | `79d68671e51bdc951fee853e5a8241099e38148ff26ed888b843849332e0b988` |
| 資料 / Data | Pimentel et al. [BIDMC PPG and Respiration Dataset 1.0.0](https://physionet.org/content/bidmc/1.0.0/), PhysioNet, DOI 10.13026/C2208R, [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/) |

實測時 Zenodo 拒絕直接下載，因此取用[公開副本](https://github.com/heyahmedsherif/bloodpressurepredictor/blob/10ece5bd1d7d4ec768fbcb16d852552a1f2b6055/weights/papagei_s.pt)，先核對 Zenodo 公開的檔案大小與 MD5，再固定 SHA-256。請以作者釋出的版本及適用條款為準。發行包只有架構、位址表、量化後範例的特徵與彙總統計。網頁不會上傳資料或自動抓取權重。

Zenodo rejected direct download during validation. We checked the [public copy](https://github.com/heyahmedsherif/bloodpressurepredictor/blob/10ece5bd1d7d4ec768fbcb16d852552a1f2b6055/weights/papagei_s.pt) against Zenodo's published byte count and MD5 before pinning the SHA-256 above. Obtain the release from the authors and follow the applicable terms. The weights are excluded. The browser verifies the exact file with Web Crypto and reads float tensors at known offsets without interpreting pickle. A worker runs inference. Python checks the same bytes before CPU loading with `weights_only=True`. No recording or model is uploaded.

## 共同前處理 / PalmPulse-125z-v1

網頁與 Node 先通過既有的脈波品質檢查，再將連續、時間可靠的 25–500 Hz 光學脈波或合成測試波送入模型。壓力波、標為近似的時間、遺失區間及平坦訊號會停用推論。指尖使用選定的 RGB 通道，依原有流程反向。相機影片的區域平均綠光為探索性輸入。Python 直接讀取均勻取樣 CSV，檢查時間與有效變化，未套用網頁的逐拍品質篩選。只比較同一輸入與前處理下的網路計算。

The app and Node apply pulse quality gates before inference. They accept 10–120 s of regular optical or synthetic test signals at 25–500 Hz and withhold inference for pressure waves, approximate timing, flagged gaps or flat windows. Fingertip uses the inverted selected channel. Regional video green is exploratory. The Python CSV tool checks uniform timing (maximum relative step error 0.5%) and signal variation independently of the app's beat gates.

1. Keep 125 Hz intact. At other rates, resample the entire record to 125 Hz by normalized reflected-edge Hann-windowed sinc, with cutoff factor `q = 0.96 min(1, 125/fs)` and radius `ceil(8/q)` input samples. Discard the incomplete tail after resampling.
2. For each 1,250-sample window apply forward-backward Chebyshev II bandpass filtering (order 4, 20 dB, 0.5–12 Hz, odd extension 27), followed by a six-point forward-backward moving average (extension 18). Center and scale by the population standard deviation, rejecting values below 1e-8. Convert to float32.
3. Use the projection from the frozen 18-block model with batch normalization in evaluation mode. Retain all 512 coordinates. Auxiliary heads are unused. The heatmap uses square-root scaling relative to the recording's largest absolute coordinate.

以同一批前處理後的張量，作者網路與本版 Python 的 24 個十秒片段逐值最大絕對差為 0。JavaScript 與 Python 在三筆內建波形的 18 個片段、9,216 個座標中最大絕對差為 8.41 × 10⁻⁷ 以下。這是實作一致性測試，無法證明臨床準確度。

With identical prepared tensors, the authors' graph and the Python encoder agreed exactly on 24 ten-second windows from three 125 Hz examples and a 30 Hz synthetic pulse. The maximum JS–Python discrepancy on the 18 example windows was below 8.41 × 10⁻⁷. Parity applies to this shared input protocol. Other upstream preprocessing choices and clinical accuracy are outside that test.

## 跨受試者測試 / Leave-one-ID-out comparison

| 方法 / Predictor | 125 Hz 心率 / BPM | 125 Hz 呼吸 / min | 30 Hz 心率 / BPM | 30 Hz 呼吸 / min |
| --- | ---: | ---: | ---: | ---: |
| 訓練集均值 / Training mean | 9.5886 | 2.3755 | 9.5886 | 2.3755 |
| 單拍形態 / Beat shape | 10.2924 | 2.4118 | 10.3250 | 2.4040 |
| Haar | 9.6878 | 2.4010 | 9.5406 | 2.3986 |
| InfoNCE | 10.0704 | 2.5373 | 10.3041 | 2.5270 |
| Welch | 3.5861 | 2.2474 | 3.5864 | 2.2472 |
| PaPaGei-S | 6.1012 | 2.3830 | 6.0955 | 2.3868 |
| 直接偵測脈峰 / Direct beat detector | 0.7768 | — | 0.7889 | — |

數字皆為平均絕對誤差，越低越好。53 筆八分鐘原始紀錄分成 424 段，保留兩種取樣率都通過品質篩選且有參考值的 396 段。每次保留同一個 `fix.id` 的所有紀錄，用其他 ID 訓練。先算各 ID 內的平均誤差，最後 46 個 ID 等權。3.0 取樣比較的 0.7425 BPM 以紀錄等權，這裡的 0.7889 BPM 以 ID 等權。直接偵測使用合格拍距的中位數，不需訓練。

- **Data.** Split the original 53 monitor recordings into 424 disjoint minutes. Retain the 396 passing both native and antialiased 30 Hz morphology gates with at least 45 finite monitor ECG heart rates and one or more marked breaths per annotator. Targets are median monitor HR and the mean of two manual breath counts per minute. Use the unquantized PPG. The three short quantized examples are a UI subset.
- **Features.** Use the 101-point median beat, 15 Haar summaries, eight synthetic-trained InfoNCE coordinates, 99 square-root Welch power bins (0.1–5 Hz, 20 s Hann windows, 50% overlap, unit norm), or the mean of six 512-D PaPaGei-S vectors. Phase-normalized beats discard duration. Continuous representations can retain rate information.
- **Fit.** Hold out all records for each `fix.id`. Train on the remaining windows with train-only centering, unpenalized intercept and fixed ridge penalty `0.01 × sum(X_centered²)`. Evaluate the train-mean baseline and a separate direct detector using 60,000 divided by median accepted interval in ms. Published summaries weight the 46 ID-level MAEs equally. The 3.0 sampling table weights recordings equally.
- **Uncertainty.** Calculate paired differences against Welch by ID. Draw 2,000 bootstrap samples of the 46 IDs with replacement and report the 2.5th and 97.5th percentiles. Seed 3201. Predictions are fixed for this bootstrap. It omits refitting uncertainty. Downstream grouping cannot establish that pretraining excluded overlapping subjects.

30 Hz 下 PaPaGei-S 減 Welch 的心率誤差為 +2.5091 BPM（95% 區間 +1.6077 至 +3.5116），呼吸誤差為 +0.1396 次／分（−0.0857 至 +0.3680）。本次心率估計以直接偵測最佳，呼吸差異無法確定。監護器訊號降採樣沒有模擬手機曝光、接觸壓力、動作或壓縮。結果只適用於這組輸入、篩選和模型設定。

At 30 Hz the paired PaPaGei-S minus Welch MAE is +2.5091 BPM (95% interval +1.6077 to +3.5116) for heart rate and +0.1396 breaths/min (−0.0857 to +0.3680) for breathing. Direct beats gave the lowest heart rate error. The respiratory difference is inconclusive. Monitor downsampling cannot reproduce phone exposure, contact pressure, motion or compression. These results apply to this cohort, quality filter and predictor design.

## 重現 / Reproduction

前四行只需要 Node.js 20 以上，最後一行另需下載權重。完整重現請使用原始碼倉庫，另外準備作者模型及 PhysioNet 的 `bidmc_data.mat`。

The first four commands need Node.js 20+. The fifth also needs the original checkpoint. Full reproduction requires the source repository and the original PhysioNet MAT file.

~~~sh
node offline/methods.mjs --probes > probes.json
node offline/methods.mjs BIDMC01 > sample.json
node offline/methods.mjs BIDMC01 --csv > bidmc01.csv
node offline/methods.mjs double > synthetic.json
node offline/methods.mjs BIDMC01 --weights papagei_s.pt > recomputed.json
~~~

~~~sh
python -m pip install numpy scipy threadpoolctl torch
python research/papagei.py bidmc01.csv papagei_s.pt > features.json
python research/pack_model.py papagei_s.pt
OPENBLAS_NUM_THREADS=1 python research/probes.py bidmc_data.mat papagei_s.pt
python tests/probes_test.py
PP_PAPAGEI=papagei_s.pt node tests/foundation.mjs
~~~

作者網路的對照測試需將上列版本的 `models/resnet.py` 放入 Python 搜尋路徑並安裝上游相依套件。瀏覽器測試使用 Playwright 和 Chromium。

For parity, put the pinned upstream `models/resnet.py` on the Python path and install its dependencies. Browser checks require Playwright and Chromium. The reference CPU run used torch 2.8.0.

~~~sh
PYTHONPATH=/path/to/papagei-foundation-model/models python tests/papagei_check.py papagei_s.pt
node scripts/pages.mjs
node offline/build.mjs
PP_PAPAGEI=papagei_s.pt python tests/foundation_browser.py
~~~
