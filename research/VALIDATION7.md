# PalmPulse 7.0 · Validation and research

[比較頁](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=trial#research) · [English study](https://chishengchen.github.io/PalmPulse/?lang=en&view=trial#research) · [Internal evaluation plan](PLAN7.md) · [Commit history](https://github.com/ChiShengChen/PalmPulse/commits/main/)

**一般量測維持 6.0，7.0 只供研究比較。** MCD-rPPG 是臉部影片。保留的 16 人中，14 人有可用的接觸式 PPG。在 223 個有效窗中，6.0 命中 7 窗，7.0 命中 21 窗，直接合併 RGB 命中 23 窗。7.0 比 6.0 多出 7 個超標結果，沒有通過事先訂下的代價檢查。另有大魚際光學資料一筆，缺少獨立參考，無法推論手掌準確度。

## Decision and denominator

The measurement page keeps its 6.0 estimator. The comparison tab evaluates a research candidate without changing a measurement. We locked six sources and the primary analysis internally after four development participants. The lock was local until release. There was no independent preregistration.

We took every 30th ID in lexical order from the pinned [MCD-rPPG](https://huggingface.co/datasets/kyegorov/mcd_rppg) index. Each selected person has three simultaneous views before exercise and three after exercise. All 120 recordings from 20 people supplied 30 s each. The 24 development recordings are absent from test results. The 96 remaining recordings yielded 288 disjoint 10 s windows. An independent contact-signal check excluded 65 windows. Fourteen participants contributed 1–18 eligible windows each. Two contributed none. Windows from the same person or simultaneous cameras are dependent.

For the released rule a rejected 30 s recording withholds its three estimates. The window-only control removes this veto. The other controls and candidate inspect support and nuisance signals in each 10 s window. The center control uses the center region when available. The pooled control averages RGB across usable regions before POS. The spatial candidate combines normalized region signals using the mean of a pointwise median and a spectrally weighted average. It requires consistent early and late spectra and agreement from multiple regions. The controls share eligibility checks, so center-only still requires sufficient multi-region input. See [the exact gates](../dist/trial.js).

We count a hit for a finite estimate within 5 BPM, inclusive. A bad report has larger absolute error. Yield divides hits by every eligible window, including omissions. MAE, RMSE and signed bias (estimate minus reference) use each method's own reports. All errors are in BPM. The sensitivity loss assigns zero to a hit, one to withholding and four to a bad report. These weights are analytical choices without clinical validation.

| Method | Reports | Hits | Bad | Withheld | Yield | MAE | RMSE | Bias | Loss |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 6.0 clip veto | 9 | 7 | 2 | 214 | 3.14% | 9.41 | 18.35 | −8.32 | 0.996 |
| 6.0 windows | 19 | 10 | 9 | 204 | 4.48% | 14.11 | 22.10 | −11.35 | 1.076 |
| Center | 24 | 10 | 14 | 199 | 4.48% | 16.68 | 23.96 | −11.96 | 1.143 |
| Pooled RGB | 34 | 23 | 11 | 189 | 10.31% | 7.67 | 13.02 | −6.72 | 1.045 |
| 7.0 spatial | 30 | 21 | 9 | 193 | 9.42% | 8.16 | 15.77 | −7.52 | 1.027 |

The paired 95% percentile intervals below resample the contributing participants 2,000 times with replacement, carrying their windows together. Each draw recomputes the window-weighted difference. We use a fixed seed. The primary comparison is the first row. Other contrasts, views and conditions are descriptive, without multiplicity correction.

| Control | Spatial minus control yield, percentage points | 95% interval | Shared reports | Shared MAE, control → spatial |
| --- | ---: | ---: | ---: | ---: |
| 6.0 clip veto | +6.28 | +3.62 to +9.09 | 9 | 9.41 → 9.38 |
| 6.0 windows | +4.93 | +2.81 to +7.35 | 15 | 11.36 → 11.30 |
| Center | +4.93 | +1.35 to +8.85 | 11 | 13.02 → 13.94 |
| Pooled RGB | −0.90 | −3.24 to +1.40 | 21 | 5.04 → 5.34 |

The primary interval clears zero, but loss increased. The candidate therefore failed the joint decision rule. It withheld 193 windows, including 68 for weak spectra, 36 for drift, 33 for motion, 27 for framing, 12 for disagreement, 9 for area, 7 for illumination and 1 for flat signals. Among the nine shared reports there was little difference in MAE. Comparing conditional MAE on different sets can hide this.

**Post hoc checks.** Relative to the released rule, 9 participants gained yield, 5 tied and 0 lost yield. Giving each participant equal weight gives +6.11 percentage points. Leaving one out at a time gives +5.66 to +6.83 points. If a bad report costs c times a withheld report, the loss change is (7c − 21)/223. The break-even cost is three. With pooled RGB as comparator, 2 participants gained yield, 9 tied and 3 lost yield. These checks never change thresholds. See [sensitivity output](sensitivity7-results.json).

## Camera transfer and stress tests

| Slice | Eligible | Spatial reports | Spatial hits | Spatial MAE | Pooled hits |
| --- | ---: | ---: | ---: | ---: | ---: |
| Front | 74 | 10 | 9 | 1.70 | 13 |
| Left | 76 | 14 | 10 | 5.01 | 9 |
| Right | 73 | 6 | 2 | 26.31 | 1 |
| Before | 112 | 17 | 13 | 4.56 | 13 |
| After | 111 | 13 | 8 | 12.88 | 10 |

Camera and angle are inseparable. Rows overlap across the two partitions. The right camera after exercise yielded 0 hits from 3 reports in 36 eligible windows. These full-frame facial videos test transfer. No finger, palm, skin-tone or diagnostic claim follows. We did not fit a face tracker, compare dedicated facial models or estimate demographic effects.

- [Post-extraction stress](stress7-results.json) has 32 synthetic windows per condition at four rates and two sampling frequencies with four deterministic seeds. Both methods hit all 32 clean, dim, local interference and irregular conditions separately. Higher noise gave 27 versus 31 hits. Without a pulse, both withheld all flicker, movement and flat controls. Noise alone triggered 1 versus 4 false reports. This is a specific signal generator.
- [Color extraction stress](color7-results.json) is exploratory. Six arbitrary RGB patches, three exposure factors and three channel balances produced 54 simulated 74 BPM clips. Both methods hit 15/18 neutral, 11/18 cool and 15/18 warm cases, withholding the rest. These are engineering tests of clipping, color selection and exposure. They do not simulate demographic groups.
- [Thenar recording](https://huggingface.co/datasets/capruxel/thenar-rppg-hr-2026) contains a 119.93 s sequence of 1,951 region averages. Sampling varied from 12.76 to 25.02 Hz by 10 s window. Resampled POS agreed within 5 BPM with green and near-infrared estimates in 4/12 windows each and with POS assuming 30 Hz in 2/12. This measures clock sensitivity. The trace lacks independent ground truth.
- [Batch benchmark](batch7.mjs) isolates the estimator after decoding and extraction on the bundled 15 s 74 BPM fixture. Three warmups and 30 alternating pairs in Node 24.24.0 gave a median of 18.19 ms with maps and 5.26 ms without. The compact path avoids 1,866,240 bytes of local map arrays and releases 3,732,480 bytes of input grids. Rate, signal and trial rows matched. The batch path skips unused visualization maps. Playback, decoding, rendering and live-camera latency are outside this timing. Device results will vary.

## Run on local palm data

Open **Trials 7.0 → Local batch**. For each recording select `A.mp4` and `A.ref.csv` from the same session. The optional `manifest.csv` lists the file stem, pseudonym, device and the reference clock in seconds when the video started. The old four-field format still works. For two synchronized events use **Pair** and enter the second time on both clocks. Never tune the offset against estimated BPM.

```csv
record,subject,device,offset_s,condition,tone
A,P01,Phone1,0,rest,unknown
B,P01,Phone2,0.35,dim,unknown
```

Use short alphanumeric group codes with optional hyphens and underscores. Supply a self-reported or pre-annotated group only with permission. Unknown labels are omitted from group tables. Raw records, reference traces and identifiable videos stay out of the public study. Window CSVs can contain pseudonyms and group labels. Protect exports accordingly.

1. Provide `time_s,bpm`, `r_peak_s`, `time_s,ecg` or, for video comparisons, `time_s,ppg` with strictly increasing timestamps. Use an independent contact waveform. The local PPG comparator requires at least 120 samples per 10 s interval, adequate span, no gap over 0.3 s and agreement between peaks and spectrum. This browser implementation differs from the frozen MCD reference script.
2. Keep the tab active. Only complete nonoverlapping 10 s windows enter the comparison. Files with estimated timestamps cannot be synchronized. The Batch list retains failures. The comparison only summarizes paired videos. Record acquisition failures separately in any study.
3. Choose **7.0 comparison** after processing. JSON contains aggregates. The trial CSV contains window-level estimates, references, gates and codes. Missing values are empty. Repeated measures only get an interval with complete subject codes and four or more contributing participants.
4. Under **Usability** start any task with the demo loaded. Only an explicit rating or logged stop saves UTC date, language, duration, task and response. Up to 100 attempts remain in browser storage. Export or clear the log on the same device. Storage and camera availability vary in file mode.

## Reproduce the public analysis

Use the repository root and a new private folder outside it. The scripts were run on Linux with Node 24.24.0, Python 3.12, NumPy 2.3.5, SciPy 1.17.0, OpenCV 5.1.0 with FFmpeg and curl. Network access is needed for the raw studies. The website and built-in summaries need no dataset download. Check applicable licenses before reuse.

```bash
set -e
private="$(mktemp -d)"
sha256sum -c research/v7-lock.sha256
python3 research/mcd_prepare.py "$private/cache" --jobs 3
python3 research/mcd_reference.py "$private/cache" > "$private/ref.json"
node research/mcd.mjs "$private/cache" "$private/ref.json" > "$private/test.json"
node research/audit7.mjs "$private/test.json"
node research/sensitivity7.mjs "$private/test.json" > "$private/sensitivity.json"
diff research/sensitivity7-results.json "$private/sensitivity.json"
node research/stress7.mjs > "$private/stress.json"
diff research/stress7-results.json "$private/stress.json"
node research/color7.mjs > "$private/color.json"
diff research/color7-results.json "$private/color.json"
```

The extractor checks the data revision and index digest. It fetches AVI prefixes with decoding headroom and retries larger transfers if needed. A short prefix can produce decoder warnings. All retained prefixes passed the frame-count check including three extra frames. This check cannot detect every codec artifact. The metadata clock is relative to frame one. We treat the two frame-indexed `ppg_sync` columns as contact amplitude and time discrepancy, respectively. This mapping and the automated pulse reference remain assumptions. No expert ECG labels were used. Reproduction with other decoders may give different estimates. The default audit compares the regenerated aggregate to the shipped file and fails on a mismatch. The explicit `--write` option replaces the aggregate. Keep cache and private rows out of version control.

The thenar check is separate and for noncommercial research. It checks the CSV digest before processing.

```bash
curl -fLsS 'https://huggingface.co/datasets/capruxel/thenar-rppg-hr-2026/resolve/423126637569203fe868aac1e29aaa3ae848deb6/data/sessions/session_0001/RGBNIR_mean_results/roi_timeseries_rgbnir.csv' -o "$private/thenar.csv"
node research/thenar.mjs "$private/thenar.csv"
```

For software tests install Node, FFmpeg with libx264, Python Playwright and a compatible Chromium. Point `PP_CHROMIUM` at the executable if Playwright does not manage it.

```bash
npm run build:offline
node scripts/pages.mjs
export FIXTURE_DIR="$private/fixtures" PP_FIXTURES="$private/fixtures"
npm test
node research/batch7.mjs "$private/fixtures/pulse-74-0.mp4"
python3 tests/trial_browser.py
python3 tests/palm6_browser.py
python3 tests/studio_browser.py
```

### Next prospective study

The following plan has no enrolled participants. Obtain appropriate approvals and consent before acquisition. First pilot synchronization and variance with separate participants. Use a prespecified target interval width to choose the confirmatory cohort size. Reserve entire participants and at least one device model from development. Freeze code, reference detection and exclusion rules before evaluation.

- Acquire paired palm video and independent ECG or contact PPG for at least 30 s per trial, with common start and end markers. Rotate phones between positions. Randomize acquisition order across diffuse and dim lighting, steady and slight-motion conditions and repeat visits. Record exposure, frame times, side, device and optional volunteered grouping. Retain failed attempts and independent reference exclusions.
- Blind reference review to optical estimates. Compare clip veto, window-only, pooled RGB and spatial consensus on the same windows. Report yield, coverage, shared-window errors, loss, nuisance-only false reports and uncertainty by participant. Evaluate camera, lighting and motion separately. Suppress small public subgroups to protect privacy. Never infer identity or skin category from images.
- In a separate usability exercise, repeat the three tasks at first use, day 7 and day 28. Record voluntary completions, stops, elapsed time and difficulty. Track dropouts and assistance separately. The built-in log has no cross-device identity or automatic follow-up. Browser automation only checks the software.

### Sources and credit

- K. Egorov et al., [Gaze into the Heart](https://doi.org/10.1145/3746027.3758255), ACM MM 2025. [MCD-rPPG](https://huggingface.co/datasets/kyegorov/mcd_rppg), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We derived new aggregate tables from a subset and distribute no MCD videos or per-record features.
- goatrix, [Thenar rPPG Heart Rate Dataset 2026](https://huggingface.co/datasets/capruxel/thenar-rppg-hr-2026), [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Timing and agreement summaries computed from one ROI trace. No source samples redistributed.
- W. Wang et al., [Algorithmic Principles of Remote PPG](https://doi.org/10.1109/TBME.2016.2609282), IEEE Transactions on Biomedical Engineering, 2017.
