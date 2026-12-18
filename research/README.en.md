[繁體中文](README.md) · **English**

# PalmPulse 4.1 methods and validation

[4.1 video review, ECG reference and RGB results](RGB.md)

[Workspace methods and reproduction](WORKSPACE.md) covers four waveform sources, three quality thresholds and the matched ten-method comparison at 30 Hz. Check coverage alongside error.

## Reading the evidence

[PaPaGei-S verification and comparison](MODEL.md) in 3.1 uses 396 paired minutes across 46 IDs. It separates numerical parity from prediction error on held-out participants. Smartphone validation remains open.

The [version 3 pulse comparison](DATA.md) uses three attributed, quantized excerpts. The earlier contact benchmark below measures a separate estimator and has different inclusion criteria.

The examples test three different parts of the system. Synthetic video checks whether the software can recover known inputs. Contact PPG tests signal processing without a camera. Semi-synthetic images pass recorded contact waveforms through the image pipeline. **None of these experiments validates pulse accuracy on video of people.** Report rejection rates alongside errors on accepted windows.

### Sites and spatial selection

The [facial study by Kwon et al.](https://pubmed.ncbi.nlm.nih.gov/26737399/) motivates forehead and cheek presets. The [MSPM study](https://openaccess.thecvf.com/content/CVPR2023W/CVPM/papers/Niu_Full-Body_Cardiovascular_Sensing_With_Remote_Photoplethysmography_CVPRW_2023_paper.pdf) examines other body sites and reports variation across sites. Neither tested PalmPulse.

A single fixed box can be moved and analyzed again. Multi-site uses two to four non-overlapping boxes on a single video. The user names the sites. All sites share the same algorithm. Within a box we mask skin-like pixels and compensate for small translations using the centroid. Skin outside the box contributes no pulse signal. Non-skin background supplies an independent lighting reference.

- Both box dimensions must reach 32 pixels. At least 15% of the selected area must pass the skin mask. At 97% coverage or above we need a usable background reference. If more than 12% of frames combine high coverage and missing reference, the clip is rejected.
- Automatic selection uses at least 5.9% coverage and less than 97%. These are engineering thresholds without site-specific calibration.
- A two-region synthetic test recovers 72 and 108 BPM from opposite halves of one frame. The test checks spatial isolation and makes no claim about the accuracy of anatomical presets.

### Synchronized sampling and relative delay

Each decoded frame provides one timestamp and one sample per site. Regions use a common time grid. Separate recordings are unsuitable for this comparison. A reference switch reverses the relevant pair direction. The default comparison covers the recording. The optional 12-second windows advance by four seconds and include an end-aligned window.

The browser prefers video frame presentation times. If playback sampling is sparse, it can seek at 30 Hz and read [WebCodecs VideoFrame](https://www.w3.org/TR/webcodecs/#videoframe-interface) timestamps where supported. Duplicate times are merged before resampling. A 15 Hz seek grid is a fallback. OpenCV uses presentation timestamps and flags any reliance on nominal frame rate. Estimated timing or effective rates below 23.5 Hz restrict lag to frames. A gap of 115 ms or longer suppresses lag. Severe gaps trigger single-site rejection.

A failed site removes only its pairs. Frequency disagreement above 4 BPM suppresses phase and lag. Otherwise the common frequency is the mean of the two estimates. We trim 0.45 seconds from both ends and use at least three valid four-second Hann windows with about 50% overlap.

- With complex coefficients X and Y, the cross-spectrum is `C = X × conj(Y)`. A positive `arg(ΣC)` means the second trace lags. Phase has cycle ambiguity.
- Magnitude-squared coherence is `|ΣC|² / (Σ|X|² × Σ|Y|²)`. PLV is the mean resultant length of unit phase differences. Below 0.65 coherence or 0.70 PLV, only association statistics remain. Overlapping windows are dependent.
- Normalized cross-correlation searches approximately ±¼ cycle. We withhold lag for a peak below 0.55, a boundary maximum, absolute phase of at least 90°, or disagreement with phase exceeding the larger of 1.5 frames and 45 ms. We multiply integer lag by sample spacing. This gives no subframe precision.
- Shared motion, illumination, waveform deformation, exposure and rolling shutters can all affect the values. See [Mironenko et al.](https://openaccess.thecvf.com/content_CVPRW_2020/papers/w19/Mironenko_Remote_Photoplethysmography_Rarely_Considered_Factors_CVPRW_2020_paper.pdf). Without independent calibration these measures cannot establish pulse transit time, blood pressure or vascular disease.

The synthetic three-site example uses 75 BPM at 30 Hz. Browser timing and the original grid give slightly different values.

| Pair | Injected phase | Node / OpenCV phase | Original grid lag | Chrome phase | Chrome lag |
| --- | ---: | ---: | ---: | ---: | ---: |
| A → B | 30° | 33.35° | 66.7 ms | 30.94° | 67.3 ms |
| A → C | 45° | 45.32° | 100.0 ms | 44.52° | 100.9 ms |
| B → C | 15° | 11.93° | 33.3 ms | 13.54° | 33.6 ms |

### Pulse notes

The recording card uses the full-video estimate. A segment card uses the median of accepted window rates. The difference from 86 BPM and the strict >100 BPM flag reproduce a numerical comparison from a note. Rejected recordings have neither. The measurements cannot determine emotional state, thyroid disease, thrombosis, heart attack or arrhythmia.

The original instrument’s S and T landmarks and units are unresolved. `pulseST.references` retains 300, 400 and 500 with `evaluated` set to false. A manual S–T value is the time between two selected samples on the filtered optical trace. Filtering, interpolation, motion and frame loss can change both markers. It is separate from the ECG ST segment. The app reports a median optical peak interval only after PRV quality checks. The camera cannot measure ECG R peaks. The RR > 10 rule is pending.

### Contact signals

The [PhysioNet BIDMC PPG and Respiration Dataset 1.0.0](https://www.physionet.org/content/bidmc/1.0.0/bidmc_csv/) contains 53 eight-minute records and 46 unique `fix.id` values. Polyphase resampling converts 125 Hz contact PPG to 30 Hz. Each recording yields eight disjoint 60-second segments, for 424 total. This path bypasses image selection and environmental quality checks.

| Target | Paired windows | Coverage | MAE | RMSE | Bias | Mean subject MAE and bootstrap 95% interval |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Pulse (BPM) | 391 | 92.2% | 0.676 | 2.038 | −0.081 | 0.848 [0.478, 1.392] |
| Respiration (breaths/min) | 209 | 49.3% | 1.946 | 4.117 | −0.823 | 2.494 [1.626, 3.538] |

- Pulse reference is the median ECG-derived monitor HR with at least 45 finite one-second samples. Breathing reference averages two annotators’ counts from impedance respiration. Errors include only windows with both estimate and reference, contributing 46 and 42 IDs, respectively.
- Bias is estimate minus reference. Bootstrap sampling uses 2,000 draws by ID with seed 42. The JSON limits of agreement use mean differences per subject and ±1.96 sample standard deviations. They cannot characterize single-reading errors.
- Raising the spectral concentration threshold from 0.24 to 0.75 reduces valid windows from 391 to 293 and conditional MAE from 0.676 to 0.363 BPM. Both thresholds were explored on the same data.
- Automatic ECG matching estimates delay over seconds 1–12, then pairs peaks over seconds 13–59 with ±100 ms tolerance. F1 is 0.925 on accepted windows and 0.887 including rejections. Across 342 windows, raw-interval RMSSD MAE is 40.91 ms. The reference peaks lack manual correction. The UI uses a separate PRV rule requiring continuous valid intervals.

Credit the dataset, [Pimentel et al.](https://doi.org/10.1109/TBME.2016.2613124) and PhysioNet when reusing these results.

### Semi-synthetic images

We resample the first 12 seconds of each record to 24 Hz, standardize and clip to ±3 SD. A fixed palm image receives the waveform as color modulation, with a green coefficient of 0.006, red at 0.25 times green and blue at 0.45 times green. We use 120 × 120 eight-bit RGB and fixed pseudorandom noise, then run skin segmentation, POS and window rejection. Six conditions reuse the same 53 waveforms for 318 cases.

| Condition | Valid | Conditional MAE (BPM) | Monitor reference inside model interval |
| --- | ---: | ---: | ---: |
| Normal light | 51 / 53 | 0.912 | 70.6% |
| 60% brightness | 48 / 53 | 0.938 | 70.8% |
| 30% brightness | 51 / 53 | 0.912 | 70.6% |
| 9% brightness | 0 / 53 | — | — |
| Horizontal motion at 1.45 Hz, amplitude 13 px | 0 / 53 | — | — |
| Full-frame flicker at 1.35 Hz, amplitude 4% | 42 / 53 | 0.976 | 69.0% |

The nominal 95% model interval covers only 70.6% of monitor references in accepted normal-light windows. It is uncalibrated. The tests cannot reproduce all camera, skin, motion and lighting effects.

### Reproduction

Use Python 3.10+, NumPy, SciPy, Node.js 20+ and FFmpeg. Obtain the [MAT file](https://physionet.org/files/bidmc/1.0.0/bidmc_data.mat) under the source terms and keep it outside the repository. The scripts read local data and check SHA-256. Run from the project or extracted package root.

~~~sh
python research/benchmark.py ../bidmc_data.mat --output ./contact-check.json
python research/transfer.py ../bidmc_data.mat --output ./image-check.json
node research/train-hhsa.mjs
~~~

See [contact aggregates](bidmc-results.json) and [image aggregates](transfer-results.json). Memory is recorded in Linux KiB and runtime depends on the machine. Training regenerates `dist/gains.js` with a fixed seed. The full repository includes the regression suite via `npm test`.

## Signal processing

| Stage | Method and limits |
| --- | --- |
| Quality | 12-second windows every two seconds plus an end-aligned window. Clips lasting 10–12 seconds use one window. Checks cover light, skin fraction, motion, timestamps, half-to-half consistency, regional support and flicker. |
| Frequency | Auto selects the longest accepted run and summarizes it with the median rate. Each window fits sine and cosine on a uniform 45–180 BPM grid with a uniform prior, Gaussian residual approximation and two effective samples per second. The 2.5% and 97.5% quantiles form the uncalibrated interval. |
| Spatial maps | A higher-SQI window supplies aligned 5 × 5 pixel tiles with at least 80% valid frames. Green AC/DC divides peak amplitude by mean intensity. Chroma uses bandpassed log(2G/(R+B)). Coherence, phase, PLV and lag use the average of the other tiles. Positive lag means the local trace is later. These maps cannot determine flow direction or speed. |
| Time and frequency | Hann windows, ten-second Welch segments, eight-second STFT, Morlet wavelets and phase-increment synchrosqueezing. Zero padding changes grid spacing without improving physical resolution. |
| HHT and HHSA | Reflected endpoints, natural cubic splines and three sifts per IMF. Analytic amplitude undergoes a second decomposition. Envelope IMF energy is distributed bilinearly across modulation and carrier frequencies. Learned gains use synthetic modulation. |
| Separation | POS, CHROM, PCA, FastICA, Neural ICA, two-component NMF and NLMS with motion or background references. Insufficient RGB rank disables ICA. No component has a guaranteed physiological identity. |
| Graph reconstruction | Mask one of five regions and predict it from neighbor means at three time points using six hidden units. Train on the first 65% of the same segment and leave a two-second gap before evaluation. Compare with the neighbor mean. |
| Beat analysis | Local optical peaks with parabolic interpolation and interval rejection. PRV requires 30 seconds, about 24 Hz or more, reliable timestamps, no large gaps, at least 90% interval retention and 25 consecutive valid intervals. It cannot replace ECG HRV. |
| Nonlinear and frequency metrics | Sample entropy and DFA require 100 consecutive intervals. LF and HF require 300 seconds of valid intervals, interpolation at 4 Hz and Welch integration over 0.04–0.15 and 0.15–0.40 Hz. |
| Breathing | At least 45 seconds. Search amplitude, baseline and interval modulation within 0.10–0.50 Hz. Two cues must agree within two breaths/min. Motion and exposure can mimic modulation. |

## Evaluating your own synchronized recordings

Keep authorized recordings on a controlled workstation. Use a synchronized reference and minimize occlusion and local pressure from contact sensors.

1. Export full JSON from Signal lab or generate `analysis.json` using OpenCV with `--research`. Keep one report per video.
2. Supply a strictly increasing reference CSV with `time_s,bpm`, preferably at least once per second. Prepare a manifest with `subject,record,analysis_json,reference_csv,offset_s`. Paths are relative to the manifest. Use the same coded ID for repeated recordings. Set the offset from a synchronization event as reference time minus video time.
3. Run `python research/paired.py /path/to/manifest.csv`. It reports aggregate acceptance, reference availability, pairing rate, conditional MAE, RMSE, bias, model interval coverage and subject-level summaries. Each window needs reference values in at least 75% of its one-second bins. Overlapping windows are dependent.
4. Freeze thresholds and evaluate on held-out participants, devices, lighting, skin tones, body sites and movement. This validation remains outstanding.
