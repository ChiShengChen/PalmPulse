[← English README](../README.en.md) · [繁體中文指南](guide.md) · [Open the app](https://chishengchen.github.io/PalmPulse/?lang=en)

# PalmPulse 7.0 user guide

Choose Trials 7.0 on the home screen or [open Trials](https://chishengchen.github.io/PalmPulse/?lang=en&view=trial#research). Switch comparators and camera views. Gray represents withheld estimates. Local batch offers a manifest template and a window CSV for synchronized videos. In the demo, Usability times three optional tasks covering interference, peak editing and camera filters. Timing is saved only when you rate or log a stopped task. [Methods and limits](../research/VALIDATION7.md).

[Explore](#new-in-60) · [Fingertip](#fingertip-pulse-on-a-phone) · [Harmonics](#wang-pulse-harmonics) · [ECG & PPG](#ecg-and-ppg-guide) · [Multi-site](#synchronized-multi-site-comparison) · [Signal lab](#signal-lab) · [Offline](#offline-use) · [Tests](#tests-and-reproducibility) · [Source](#source-map)

Explore pulse waves in video, compare signals from multiple skin regions and follow relative redness and darkness over time. Use the camera, import a video or photo, or compare a contact PPG CSV with camera rPPG. The browser processes frames on your device. The standalone HTML and Python/OpenCV versions work offline.

**The initial palm, waveform and 74 BPM value are simulated.** The palm illustration was generated with AI. Load a recording to analyze your own data. PalmPulse is a research and teaching tool without clinical validation.

## New in 6.0

[Palm field](https://chishengchen.github.io/PalmPulse/?lang=en#explore) · [Peak editor](https://chishengchen.github.io/PalmPulse/?lang=en&view=edit#analysis) · [Compare](https://chishengchen.github.io/PalmPulse/?lang=en&view=compare#analysis) · [Custom charts](https://chishengchen.github.io/PalmPulse/?lang=en&view=layout#analysis) · [Dynamics](https://chishengchen.github.io/PalmPulse/?lang=en&view=complex#analysis)

[Protocols](https://chishengchen.github.io/PalmPulse/?lang=en&view=experiment#research) · [Event responses](https://chishengchen.github.io/PalmPulse/?lang=en&view=events#analysis) · [Threshold lab](https://chishengchen.github.io/PalmPulse/?lang=en&view=policy#research) · [NeuroAtlas](https://chishengchen.github.io/PalmPulse/?lang=en&view=link#research) · [Device validation](https://chishengchen.github.io/PalmPulse/?lang=en&view=batch#research) · [Personal history](https://chishengchen.github.io/PalmPulse/?lang=en#records)

![16×16 simulated palm field, space-time plot and wavelet coherence](PalmPulse-6-Field.en.jpg)

1. **Measure** with framing feedback. Opt in to an adaptive stop after three stable checks, from 16 seconds up to the selected limit. Retakes stay separate.
2. **Explore** a rotating surface, relative phase and optical motion. Drag from A to B to inspect local waveforms on a shared timeline. Contour tips are geometric estimates.
3. **Analyze** individual peaks, omit noisy spans, compare recordings and save a favorite chart order. Download the current pulse analysis as a bilingual HTML report.
4. **Research** supports event protocols, synchronized EEG and ECG, error costs, device holdouts and participant-level comparisons. The personal chart evaluates prior-only predictions.

[Methods, input formats, denominators and reproduction](../research/FIELD.md). The public contact recordings from BUT PPG and BIDMC cannot establish accuracy on noncontact palm video.

## Follow a region or a single beat

[Region map](https://chishengchen.github.io/PalmPulse/?lang=en#explore) · [Waterfall](https://chishengchen.github.io/PalmPulse/?lang=en&view=waterfall#analysis) · [Models](https://chishengchen.github.io/PalmPulse/?lang=en&sample=BUT-finger-0#research) · [Benchmarks](https://chishengchen.github.io/PalmPulse/?lang=en&view=validation#research) · [Protocol](https://chishengchen.github.io/PalmPulse/?lang=en&view=experiment#research) · [Personal template](https://chishengchen.github.io/PalmPulse/?lang=en#records)

![Simulated regions and synchronized local waveforms](PalmPulse-5-Map.en.jpg)

In Explore, select the upper left region at 10–20 seconds and compare it with 20–30 seconds. The first interval contains a local disturbance. In the second interval, illumination changes throughout the frame. Check the background, phase and the result of omitting one region. The camera preview checks exposure, coverage and motion. Automatic recording requires opt-in.

Analyze and Research share a beat cursor across the carpet, waterfall, PCA / UMAP, harmonics, Hilbert orbit and similarity matrix. Compare Neural HHSA, Neural ICA, an autoencoder and PaPaGei-S. Set up timed stages, mark events, pair batches with references and export SVG, PDF, CSV or JSON. Records compares templates over 7, 30 or 90 days by device, side and condition.

**Scope of validation.** In 424 minutes of BIDMC monitor signals, beat timing retained 2,280 windows and the spectral review retained 1,908. Restricting the comparison to the same 1,898 windows yielded MAE of 0.396 and 0.453 BPM respectively. On the BUT contact phone recordings, the RGB review retained only 95 of 1,176 windows at the 0.70 cutoff. Neither result estimates accuracy for remote palm video. See the [protocol, attribution and reproduction steps](../research/STUDIO.md).

## Inspect ten seconds at a time

[Finger with ECG markers](https://chishengchen.github.io/PalmPulse/?lang=en&view=quality&sample=BUT-finger-0&paired=1#methods) · [Monitor examples](https://chishengchen.github.io/PalmPulse/?lang=en&view=quality&sample=BIDMC01&paired=1#methods) · [RGB results](https://chishengchen.github.io/PalmPulse/?lang=en&view=rgb#methods) · [Reproduce the comparison](../research/RGB.md)

Import a palm video, open the segment review and tap a ten-second window to return to its midpoint. Inspect the five-region POS result, the reason for rejection and the difference from a synchronized reference. A failed recording withholds every local rate. The review runs on your device.

For contact fingertip measurements, inspect the red, green and blue channels alongside the main reading. The RGB check keeps **95 of 1,176** held-out finger and ear windows at 0.70, up from 42 for red. The 40 shared windows show no clear MAE improvement. These results cannot establish palm-video accuracy. Try the seven embedded examples without enabling a camera.

<img src="PalmPulse-RGB.en.png" width="30%" alt="RGB traces with ECG markers"> <img src="PalmPulse-Paired.en.png" width="30%" alt="Paired rate errors"> <img src="PalmPulse-Monitor.en.png" width="30%" alt="One minute of BIDMC PPG">

## Review quality, modulation and changes over time

[**Open the workspace**](https://chishengchen.github.io/PalmPulse/?lang=en&view=quality#methods) · [Transfer results](https://chishengchen.github.io/PalmPulse/?lang=en&view=bench#methods) · [References and ratings](https://chishengchen.github.io/PalmPulse/?lang=en&view=reference#methods) · [Methods, credits and reproduction](../research/WORKSPACE.md)

<img src="PalmPulse-Reconstruction.en.png" width="30%" alt="Neural HHSA reconstruction and instantaneous frequency of a synthetic double peak"> <img src="PalmPulse-Dynamics.en.png" width="30%" alt="Poincaré and recurrence plots for 512 synthetic intervals"> <img src="PalmPulse-Transfer.en.png" width="30%" alt="Coverage and error at the selected cutoff for held-out BUT recordings">

Select a recording, compare raw and filtered signals, and review the stability of pulse landmarks. Try [HHSA and Morlet reconstruction](https://chishengchen.github.io/PalmPulse/?lang=en&view=modulation&sample=double#methods). Open [nonlinear dynamics](https://chishengchen.github.io/PalmPulse/?lang=en&view=dynamics#methods) and choose **512 synthetic intervals** to explore Poincaré plots, recurrence, multiscale entropy, DFA and fractal features. You can also load your own continuous interval series.

- **Mobile and offline** — Select **Install & offline** on the home screen, wait for caching and add the app to the home screen. A standalone HTML build is also available. A separate ten-second quality check supplements fingertip measurement. Neutral-card correction in the photo view measures relative colour contrast only.
- **Personal history** — Save summaries manually, then filter by device and context over 7, 30 or 90 days. Compare similar beats and harmonic radar plots. Print or export the current report as PDF or JSON.
- **Pulse research** — Pair ECG, R peaks, reference rate or radial pressure with an optical trace. Collect independent ratings by wrist, position and load, then merge for agreement and Cohen κ. Phone brightness cannot measure applied pressure. The tool provides no clinical diagnosis or organ assessment.

**Phone data limitations** — We screened 3,888 BUT PPG records and excluded 48 malformed headers. The original red-only check at 0.70 retained **42 of 1,176 held-out windows (3.6%)**, with **4.40 BPM** mean absolute error among accepted windows. This evaluates existing phone waveforms. Accuracy of the full capture path on specific devices remains unknown. We also evaluated BIDMC, PPG-DaLiA and WESAD. CapnoBase, PulseDB, PURE and UBFC have format adapters tested on synthetic fixtures.

## Compare ten-second pulses within a minute

[Open PaPaGei-S](https://chishengchen.github.io/PalmPulse/?lang=en&view=papagei#methods) and select **20–30** on BIDMC01. The plot shows that interval and the closest match from another recording. The feature map highlights the corresponding row. Export all 512 values per interval as CSV or JSON. Cosine similarity measures the direction of two vectors and has no diagnostic interpretation.

Three samples come with precomputed results. For a fingertip capture or imported PPG, obtain `papagei_s.pt` from [the authors on Zenodo](https://zenodo.org/records/13983110) and choose **Load local weights**. Both the website and the offline HTML check the SHA-256 and run the model on your device. Weights are separate. Python is optional.

**Which method estimated monitor heart rate best?** Across 396 paired minutes and 46 participant IDs, direct beat detection achieved **0.79 BPM** mean absolute error on monitor PPG downsampled to 30 Hz. Ridge regression using Welch features reached **3.59 BPM** and PaPaGei-S features reached **6.10 BPM**, with equal weight per ID. Pulse rate still uses direct detection. Compare ten predictors at 30 Hz and six at 125 Hz. Morlet features achieved 3.07 BPM at 30 Hz. The paired interval against Welch includes zero. [Methods, reproduction and limits](../research/MODEL.md)

<img src="PalmPulse-Foundation.en.png" width="870" alt="Ten-second waveform, PaPaGei-S features and subject-held-out errors">

## Compare methods on one pulse recording

In [Pulse methods](https://chishengchen.github.io/PalmPulse/?lang=en#methods), select **Synthetic double peak** to see O, S, N, D and the second derivative a–e. Switch to BIDMC01–03, a fingertip recording or your own file to explore which features survive. Tabs share the selected input. All browser processing works offline.

<img src="PalmPulse-Methods.en.png" width="870" alt="Synthetic double peak, pulse landmarks, accepted beat counts and second derivative">

| Tab | What to compare |
| --- | --- |
| Shape | Onset, systolic peak, notch, diastolic peak, half-width, RI, optional height-based SI, area, APG ratios and variability |
| Pulse fitting | Fit Fourier, two or three Gaussians and three gamma kernels on odd accepted beats. Select a model to overlay its components on held-out even beats |
| Sampling | Compare the native signal with antialiased lower rates and the full BIDMC benchmark |
| Harmonics & breathing | Wang Cₙ and WCV, relative phase, amplitude ratios, energy, entropy, bicoherence and respiratory modulation |
| Embeddings | HHSA gains, two ICA methods on RGB, Haar scattering, contrastive similarity, UMAP and clusters |
| PaPaGei-S | Ten-second features, cosine neighbours, grouped heart and breathing rate predictions and paired intervals |
| Trends & TCM | Explore descriptive hypotheses and measured load levels. Save, export or delete local summaries manually |

**Full benchmark**　Of 424 windows across 53 records, 396 passed the native 125 Hz method checks. Five Fourier orders had the lowest held-out shape error in 341. At 30 Hz, 396 windows passed. Equal-record MAE was 0.7425 BPM against monitor rate and 8.65 ms for crest time against the 125 Hz pipeline. This downsampling test uses monitor PPG. Smartphone accuracy remains unvalidated. The earlier Signal lab benchmark below uses different gates and aggregation.

**Tiny dataset**　The first 60 s of the first three [PhysioNet BIDMC 1.0.0](https://physionet.org/content/bidmc/1.0.0/) records include 12-bit PPG, impedance respiration and reference information. The bundle occupies about 90 KiB and uses [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/). Five synthetic controls are generated locally. See [licensing, definitions and reproduction](../research/DATA.md).

## Language and navigation

Use **English** or **繁中** in the top bar to switch languages without reloading a recording or clearing manual markers. An explicit language link takes priority over the last selection and the browser language. Browser storage is optional. Both languages ship in the offline app. The OpenCV command line uses `--lang en` for English and defaults to Traditional Chinese.

| Open a page | What you can do |
| --- | --- |
| [Pulse methods](https://chishengchen.github.io/PalmPulse/?lang=en#methods) | Compare morphology, four fits, downsampling and embeddings on the same pulse |
| [Pulse video](https://chishengchen.github.io/PalmPulse/?lang=en#pulse) | Choose a site, inspect the overlay and waveform, mark an interval and export a clip |
| [Wang harmonics](https://chishengchen.github.io/PalmPulse/?lang=en#harmonics) | Inspect per-beat amplitude ratios, variation, phase and individual harmonic components |
| [Multi-site](https://chishengchen.github.io/PalmPulse/?lang=en#sync) | Compare up to four synchronized regions and six pairs |
| [Waveforms](https://chishengchen.github.io/PalmPulse/?lang=en#ppg) | Explore ECG and PPG landmarks, compare beat shapes and import CSV |
| [Skin color](https://chishengchen.github.io/PalmPulse/?lang=en#pigment) | Compare two spots on a photo or paused video |
| [Live color](https://chishengchen.github.io/PalmPulse/?lang=en#live) | Monitor two color indices, simultaneous differences and quality flags |
| [Signal lab](https://chishengchen.github.io/PalmPulse/?lang=en#lab) | Explore spatial maps, spectra, beat timing, source separation and validation |

## Fingertip pulse on a phone

Open [Fingertip pulse](https://chishengchen.github.io/PalmPulse/?lang=en#finger) directly or select it under **Pulse video**. You can also switch to this mode from a weak video result.

1. Tap **Start with flash** and allow camera access. Opening the page alone does not activate the camera.
2. Rest a fingertip gently over the active rear lens, leaving the flash uncovered. Look for a red preview. If you can see the room, try another lens. **Lift your finger and stop immediately if you feel heat or discomfort.**
3. In standard mode, keep still. A preliminary rate may appear after eight seconds of stable contact following exposure adjustment. The app checks the most recent 15 seconds and stops on success, cancellation, switching views or a 30-second timeout.
4. Watch EI and MI for A, B or A − B during capture. Each analysis page opens with the completed recording on your first visit. Choose **Use fingertip data** to return to it after loading another source.

<img src="PalmPulse-Fingertip.en.png" width="286" alt="Mobile fingertip placement guide with flash and ambient light controls">

### Using one fingertip recording across views

| View | Available analysis |
| --- | --- |
| Fingertip results | RGB, pulse rate and waveform, 8 × 8 pulsation replay, a local report, reference notes and manual S–T markers |
| Skin color | Scrub through the 64 × 64 samples and move A and B to compare redness and darkness at a given time |
| Live color | Review the EI and MI histories. Moving either region or changing the radius recalculates the entire recording |
| Wang harmonics | Analyze original frame intensities, review individual beats and export coefficients |
| Signal lab | Contact PPG, 12-second windows, beats, derivatives, spatial and time-frequency analysis. RGB separation requires adequate exposure |
| Multi-site | Four quadrants from one lens share the same clock. Six pairs show local optical differences and cannot measure transit time between sites |
| Waveforms | Track B loads your pulse. Compare it with the illustration on A or choose another recording or a quadrant |

For PRV and respiration choose **Ambient light for 60 s**. The torch stays off and the camera stops within 90 s. PRV requires at least 30 s, adequate original frame timing and consecutive accepted intervals. Respiration requires at least 45 s plus agreement between a measured baseline change and another modulation cue. Neither duration reaches the five minutes required for LF/HF.

**If the pulse is weak**, the camera timeout can still retain colour data from a complete, continuous segment with usable samples. Cancelling or leaving early discards the unfinished recording.

**If red clips,** the green channel may still yield a pulse. Unusable EI and MI readings stay blank. Try steady ambient light. A and B default to the left and right sides of the central crop. Colour samples are collected at about 10 Hz without the ordinary skin mask. Exposure and usable-pixel checks remain in force. Compare optical trends within one recording only. These values cannot measure hemoglobin or melanin concentration. See [smartphone chromophore imaging under controlled lighting](https://pubmed.ncbi.nlm.nih.gov/26405818/).

The screenshots below use a synthetic 81 BPM camera stream.

<img src="PalmPulse-Finger-Trends.en.png" width="242" alt="Fingertip redness and darkness trends with region controls"> <img src="PalmPulse-Finger-Review.en.png" width="242" alt="Reviewing the same fingertip colour recording"> <img src="PalmPulse-Finger-Map.en.png" width="242" alt="Fingertip colour map with A and B sampling positions">

If flash control is unavailable, try **Use ambient light** in bright, steady light. Some phones allow lens selection after stopping. If your file viewer or in-app browser blocks camera access, open the HTTPS link in your phone browser.

**Signal checks.** The contact mode averages RGB brightness over four central regions and excludes channels with too many dark or clipped pixels. It resamples frame timestamps to 30 Hz and applies a 0.68–3.15 Hz bandpass. Rates in the 45–180 BPM range are checked for spectral concentration, periodicity and agreement between regions and time windows. Losing contact, abrupt changes in light and frame gaps restart the interval. Pressure, motion, camera processing and flicker may still cause errors. A single usable channel cannot support a cross-channel flicker check. This feature has no clinical validation.

The `time_s,ppg` CSV can be loaded into **Waveforms**. The colour CSV includes A, B, differences, quality flags and coordinates. JSON includes timestamped RGB means, colour indices, pulse notes, pulse rate, sampling rate, channel, light status and quality. Colour samples and pulse data stay in page memory. Nothing is automatically uploaded. Export before restarting or reloading. Resampling cannot improve time resolution. The separate **Finger** option under body sites is for remote video and requires some background in the frame.

Run `node tests/contact.mjs` for 21 synthetic rate and frame-rate combinations, saturation, interference and camera lifecycle checks. Run `node tests/contact-study.mjs` for contact colour, quadrants, signal analysis, timing and clipping checks. After building the offline HTML, run `python tests/contact_browser.py` with Playwright and Chromium for a synthetic 81 BPM camera stream and a mock torch. These tests do not measure accuracy on a person or verify physical phone hardware.

See [Google Fit’s placement instructions](https://support.google.com/fit/answer/10477667?hl=en), [smartphone PPG color channels and regions](https://pmc.ncbi.nlm.nih.gov/articles/PMC5677398/) and the [W3C camera torch specification](https://www.w3.org/TR/image-capture/).

## Wang pulse harmonics

[Open the analysis page](https://chishengchen.github.io/PalmPulse/?lang=en#harmonics). After a fingertip capture select **Wang harmonics**. Use **Import data** for earlier fingertip JSON files. Select a row to inspect individual beats. Move the slider to compare one harmonic with the reconstructed waveform. The screenshot shows a simulated 75 BPM pressure record.

<img src="PalmPulse-Harmonics.en.png" width="870" alt="Amplitude and variation by order with the third harmonic selected, per-beat ratios and reconstruction">

**Interpretation.** [Chang and Wei-Kung Wang (2015)](https://doi.org/10.3109/03091902.2015.1016190) used pressure transducers. The camera baseline depends on light, exposure, finger pressure and camera processing. Optical ratios cannot be compared directly with arterial pressure references or reproduce palpation at different wrist locations and depths. Meridian labels illustrate the theory. They cannot establish organ function, deficiency, excess or disease.

| Input | Method |
| --- | --- |
| Fingertip capture or fingertip JSON from v2.7 onward | Recompute from per-frame RGB means on the accepted channel. Keep the intensity baseline and invert only the fluctuations. Filtered PPG CSV lacks the original baseline |
| Pulse video | Open from the video view. At least three fixed regions must remain usable. The raw green-channel peak must agree with the accepted rPPG rate. Seek-based fallback sampling is excluded |
| Radial pressure CSV | Use `time_s,pressure_mmhg` with increasing seconds and positive pressures retaining the original baseline. Verify calibration independently |

The analysis accepts 8–120 s sampled at 12–1000 Hz. File uploads are limited to 8 MB and stay on device. Peaks on a filtered timing guide delimit complete beats. DC, cosine and sine terms are fitted jointly at **original timestamps**. The C0 field shows the mean of the beat baselines A0. C1 is the fundamental, C2 oscillates twice per beat, and so on.

- Cn is 100 times the mean of the beat ratios An/A0. WCV is 100 times their sample standard deviation divided by their mean.
- Phase uses `cos(2πnt/T − Pn)` referenced to the first peak of the beat. Circular mean and SD handle wrapping across ±180°. Exports include the arithmetic mean as well. Approximate timestamps suppress phase and reconstruction.
- Each harmonic period needs at least three original samples plus a local gap check. At least five accepted beats must cover 60% of the duration and candidate beats. Each order requires five beats and 60% of the accepted beats. For a regular 75 BPM pulse sampled at 30 Hz, the upper limit is C8. Aliasing and noise can still affect results. These gates and the 50% WCV variability notice are engineering choices.
- The default [review table](https://pmc.ncbi.nlm.nih.gov/articles/PMC10927382/) lists pericardium at C0 and heart at C11. The [early table](https://www.mohw.gov.tw/dl-29472-310bb4cc-55ed-40e0-84dc-4e0dca703485.html#page=7) lists heart at C0 and omits C11. Changing or hiding labels leaves the numbers unchanged. See also the [phase convention](https://doi.org/10.55578/joaims.230308.001) and a [study of peripheral optical pulses](https://pubmed.ncbi.nlm.nih.gov/34945735/).

**Reproducibility.** Save fingertip JSON to preserve RGB samples and harmonic results. Signal lab JSON covers the selected window. The harmonics page exports full-recording results only. Run `node offline/harmonics.mjs --demo` or `node offline/harmonics.mjs fingertip.json --csv` offline. Run `node tests/harmonics.mjs` for known amplitudes, timing limits and file round trips.

## English mobile preview

These screenshots show the live app with synthetic data. Select a screenshot to see it at full size.

| Pulse video | Multi-site | Waveforms |
| --- | --- | --- |
| [![Palm video beside a color pulse overlay](PalmPulse-Pulse.en.jpg)](PalmPulse-Pulse.en.jpg) | [![Aligned forehead, wrist and finger waveforms](PalmPulse-Sync.en.jpg)](PalmPulse-Sync.en.jpg) | [![ECG and PPG diagrams with selectable landmarks](PalmPulse-Waveforms.en.jpg)](PalmPulse-Waveforms.en.jpg) |
| **Skin color** | **Live color** | **Signal lab** |
| [![Redness and darkness maps for two points on the palm](PalmPulse-Skin.en.jpg)](PalmPulse-Skin.en.jpg) | [![Two live sampling regions and their relative color changes](PalmPulse-Live.en.jpg)](PalmPulse-Live.en.jpg) | [![Signal quality, valid windows and pulse rate in the signal lab](PalmPulse-Lab.en.jpg)](PalmPulse-Lab.en.jpg) |

## Follow the walkthrough

This recording uses the 2.4 interface. For the current controls, see the [6.0 demo](../README.en.md) or [open the five-region map](https://chishengchen.github.io/PalmPulse/?lang=en#explore).

[![PalmPulse walkthrough with English captions covering import, region selection, playback, manual markers, ECG and PPG diagrams, and CSV export](PalmPulse-Guide.en.webp)](PalmPulse-Guide.en.mp4?raw=true)

[Watch the English-captioned MP4](PalmPulse-Guide.en.mp4?raw=true) · [Download the synthetic test video](Synthetic-74BPM.mp4?raw=true) · [Traditional Chinese video](PalmPulse-V2.4-Guide.mp4?raw=true)

The 58-second recording shows the Traditional Chinese interface with English captions. Open the English app alongside it. In **Pulse video**, choose **Import and select**, load `Synthetic-74BPM.mp4`, choose **Palm**, adjust the green box and select **Analyze**. The 15-second clip returns 74 BPM in this example.

| Time | Action |
| --- | --- |
| 00:00 | Import the clip, choose a site and drag the sampling box |
| 00:10 | Check signal quality, play the overlay and select a peak |
| 00:22 | Mark S and T on a single beat in Pulse notes |
| 00:29 | Compare one beat, then four seconds of rhythm |
| 00:39 | Locate ECG PQRST, the PPG systolic peak and the PAT illustration |
| 00:53 | Export the displayed A/B waveforms and metadata to CSV |

## ECG and PPG guide

Open **Waveforms**. Select any letter or interval to highlight its location. The upper and lower traces are synthetic and independent of uploaded files. Video provides an optical pulse only. Actual timing between electrical and optical signals requires synchronized recordings.

| Signal | Landmarks | How to read them |
| --- | --- | --- |
| ECG | P, Q, R, S, T | P reflects atrial depolarization. QRS reflects ventricular depolarization. T reflects ventricular repolarization. The S wave is a downward deflection after R. The ST segment spans the J point to T onset. |
| Optical PPG | O, S, N, D | Onset, systolic peak, dicrotic notch and diastolic peak. A notch or secondary peak can be difficult to see in real signals. |
| ECG to PPG | PAT | The illustration goes from ECG R to peripheral PPG onset O. This includes the pre-ejection period. |

**Compare waves** accepts four pairs of synthetic examples, the current single-site result, sites from a selected synchronized interval and two contact PPG CSV files.

- A contact CSV needs `time_s,ppg` or `time_ms,ppg` and one time and amplitude per row. Supply 10–120 seconds, evenly spaced at 25–500 Hz, up to 4 MiB. Time must increase. Invert polarity if necessary. The downloadable example uses `ppg_demo` to preserve its synthetic label.
- **One beat** uses troughs between adjacent peaks as boundaries. At least five consistent beats are resampled to 201 points, combined by pointwise median and normalized to 0–1. Compare peak position, width at half height in percentage points and Pearson shape correlation. The landmarks apply only to the illustrated two-peak trace.
- **4 seconds** compares rhythm. The 75 and 120 BPM examples complete five and eight beats, then overlap in normalized one-beat mode. Each recording starts at its own zero. Use Multi-site for lag.
- **Before and after filtering** processes a 75 BPM signal with the actual 0.68–3.15 Hz filter. Peak position changes from 20% to 30% of a beat after filtering and segmentation. This shift cannot measure propagation time.
- Export CSV saves the displayed curves and source information. The 15-second example yields 75 BPM and 17 retained beats. Run `node tests/ppg.mjs` to check the examples, interval endpoints, data validation and exports.

References include the [MSD Manual](https://www.merckmanuals.com/professional/cardiovascular-disorders/cardiovascular-tests-and-procedures/electrocardiography), [PPGFeat](https://doi.org/10.3389/fbioe.2023.1199604), [VascAgeNet](https://doi.org/10.1152/ajpheart.00392.2021), [Park et al.](https://doi.org/10.3389/fphys.2021.808451) and [pyPPG](https://doi.org/10.1088/1361-6579/ad33a2).

## Synchronized multi-site comparison

Use a single clip or camera view containing two to four distinct sites. Choose the count, select A–D to label the sites, and drag or resize each box. Boxes must be separate and at least 32 pixels on each side. **Reuse video** uses the recording from Pulse video. For camera input, the most recent 12 seconds update every two seconds. Stopping retains the last analysis window.

Choose a reference and an analysis interval. Overlay the curves or stack them on a shared timeline. Panning the waveform changes the display only. Positive A → B means B lags A. Coherence measures association at the shared peak and PLV describes phase consistency. Export full JSON, pair statistics or aligned waveforms.

| Pair | Injected lag | OpenCV and Node | Chrome timestamps |
| --- | ---: | ---: | ---: |
| A → B | 2 frames | 66.7 ms | 67.3 ms |
| A → C | 3 frames | 100.0 ms | 100.9 ms |
| B → C | 1 frame | 33.3 ms | 33.6 ms |

These results use a 75 BPM synthetic clip at 30 Hz. Estimated timestamps or sampling below 23.5 Hz limit lag to frames. Gaps, poor signals, frequency differences above 4 BPM or unstable phase may suppress metrics. Lighting, motion and rolling shutters can shift phase. These image-based delays cannot establish pulse transit time, blood pressure or vascular health.

## Recording, regions and playback

Use even, soft lighting and secure the camera and skin. Record 20–30 seconds at 30 fps or higher where possible. Leave plain background in frame to check flicker. The minimum duration is 10 seconds. Only the first six minutes are analyzed.

Choose Auto region, Palm, Forehead, Cheek, Finger, Wrist, Forearm, Lower leg or Custom box. Presets are starting positions for manual placement. Keep eyebrows, facial hair, clothing, straps and glare outside the box. Drag inside it to move, outside it to redraw and use arrows for small adjustments. A fixed region does not follow large motion. Export before changing the region.

The original and the pulse overlay share a time cursor. Orange marks a positive relative change and blue a negative change. Weak or excluded pixels remain uncolored. The opacity slider changes only the view. Click a peak or drag the timeline to seek. Space toggles playback and left/right move one second. Choose a 4-, 8- or 16-second window. Export a PNG, CSV or silent comparison video where browser support allows.

### Pulse notes and manual S–T ruler

Open the full-video card or use **Overview** or **Beats and breathing** in Signal lab to inspect a selected interval. Use the slider, click two points on the same beat or move with arrow keys and press Enter. **Reset** clears the markers. **Export notes** saves the sample indices, timestamps, duration and resolution. At 30 Hz, markers at 0.967 and 1.367 seconds are 12 samples or about 400 ms apart.

86 BPM is a reference from a traditional Chinese medicine note. The app compares an accepted estimate against 86 and separately flags a rate strictly above 100 BPM. It cannot establish resting state. Optical peak intervals use only quality-checked beats. The original device definitions and units for S–T 300 / 400 / 500 and RR > 10 remain unconfirmed. Both rules stay unevaluated. The manual interval has no ECG meaning or clinical risk grade.

## Signal lab

The initial 75-second signal is synthetic. Import a recording or use the current Pulse video clip. Quality runs in 12-second windows every two seconds. Auto selects the longest continuous run of accepted windows. A rejection shows its reason. The spatial display uses a higher-quality window in the selected segment.

| Tab | Contents |
| --- | --- |
| Overview | Waveform, median rate, SQI, trend, uncalibrated interval and accepted fraction |
| Spatial maps | Green AC/DC, chroma amplitude, coherence, phase, PLV, lag, variability, power ratio, brightness and regional matrices |
| Spectra | FFT, Welch, STFT, Morlet wavelets, SST, HHT, two-layer and learned HHSA, IMFs |
| Beats and breathing | Peaks, derivatives, optical PRV, Poincaré, sample entropy, DFA, LF, HF and breathing cues |
| Separation | POS, CHROM, PCA, FastICA, Neural ICA, NMF, NLMS and masked graph reconstruction with a neighbor baseline |
| Validation | Per-window quality, rejection reasons, BIDMC contact PPG and 318 semi-synthetic image cases |

Optical PRV needs at least 30 seconds of adequate timestamps at roughly 24 Hz or higher. Sample entropy and DFA need 100 consecutive intervals. LF/HF needs five minutes. A breathing estimate needs at least 45 seconds and two matching modulation cues. Export JSON, CSV tables or PNG charts. See [methods and validation](../research/README.en.md) for formulas, thresholds and reproducible checks.

**Evidence limits.** The BIDMC contact PPG benchmark accepted 391 of 424 one-minute segments for pulse with a conditional MAE of 0.676 BPM. Breathing estimates covered 209 segments. In normal-light semi-synthetic images, only 70.6% of accepted windows included the reference in the nominal 95% interval. Neither experiment establishes clinical accuracy on real camera recordings.

## Offline use

- Run `npm run build:offline` with Node.js 20+ to create `build/PalmPulse-Offline.html`. Copy the single file to another device. Both languages, icons, images, styles and scripts are embedded. Its content security policy blocks outgoing connections.
- For batch processing, install `offline/requirements.txt` and run `python offline/palmpulse.py path/to/folder --lang en`. Add `--research` or repeated `--sync-roi` arguments for advanced modes with Node.js 20+. The [offline guide](../offline/README.en.md) covers region selection and outputs.
- Run `python offline/package.py` with Python, NumPy, OpenCV, Node.js and FFmpeg to build `build/PalmPulse-Standalone.zip`. It includes the HTML, scripts, both guides, four synthetic videos, a sample PPG CSV and three pairs of bilingual reports.
- Text and JSON observations describe signal agreement, quality or color differences. They are generated by local rules. Browser and CLI exports retain the same machine-readable codes and numerical data across languages.

### Try the 6.0 examples offline

Extract `build/PalmPulse-Standalone.zip` and open the included `PalmPulse-Offline.html`. The two examples use synthetic signals. Paths below start at the extracted folder.

1. **Align an event.** In **Research → NeuroAtlas**, open `samples/Linked/Simulated-EEG-Pulse-ECG.csv`. Select **Events CSV / TSV** and load `events.csv` from the same folder. Find `DEMO A` at 5 seconds and compare the C3 EEG channel, pulse and ECG at that instant.
2. **Compare devices.** In **Research → Batch**, select all nine files in `samples/DeviceDemo`, including `manifest.csv`. Of the four recordings, only S1 appears on both devices. Hold out device A and observe how the comparison excludes S1 from device B, leaving only S3.

## Live color

Start the camera or import a video. No audio or live recording is needed. Put A on the test spot and B on nearby skin under similar light. Select a region and tap, drag the circles or use the arrow keys. Tracking can compensate for small shifts. If tracking fails, differences are omitted.

Use A or B for individual erythema and darkness indices, or A − B for simultaneous differences. Raw, redness and darkness layers affect preview only. Each vertical scale adjusts independently. Range is the maximum minus minimum valid reading over 10, 30 or 60 seconds. The color sampling target is 12 Hz. The top pulse readout uses a separate region and a 12-second window.

Live frames use a maximum long edge of 512 pixels. A difference needs 24 valid pixels per region, at least 60% valid coverage and no overlap. Missing samples and gaps longer than 0.48 s break the curve. The summary compares medians over the first and last 20% of the window. CSV includes up to 10 minutes or 7,201 rows of time, A/B indices, differences, quality, coverage, lighting, coordinates, radius, filter and resolution.

Export before changing the source, regions, tracking, radius or skin filter. These changes start a new record. Pausing a camera or leaving the page stops capture and retains the last values. Restarting begins a new recording period. Reloading clears the data.

## Skin color

Import a photo, take a picture or use a paused video frame. Place A and B on similarly lit skin. Maps are relative to B. Deep red shows higher redness, brown higher darkness and blue-gray excluded pixels. Save the marked views and values as PNG or CSV.

Following the [RGB optical density approach](https://pmc.ncbi.nlm.nih.gov/articles/PMC10535813/), the decoded RGB values are approximately linearized with the inverse sRGB transfer function. R and G range from 0 to 1.

- Erythema proxy `EI = 100 × log10(R / G)`
- Darkness proxy `MI = −100 × log10(R)`

The display subtracts the median in B from the median in A. A positive ΔEI means A appears redder. Positive ΔMI means lower red intensity in A. Neither is a percentage. The skin filter can miss some skin tones. Disabling it retains exposure and transparency checks. The app warns when the absolute log₂ brightness difference exceeds 0.55.

Lighting, exposure, camera processing and shadows affect these values. Compare spots in the same frame. RGB cannot separate or quantify hemoglobin and melanin. Short fluctuations in MI cannot establish a change in pigmentation. See [camera and lighting effects](https://pubmed.ncbi.nlm.nih.gov/18211599/).

## Deployment and privacy

GitHub Pages serves the app over HTTPS. Allow camera access when requested. If an embedded browser blocks the camera, open the link in the device browser or import a file. Frames stay on the device. Exported images and signals may identify someone. Store them securely.

Use `npm start` for development. Pushing changes under `dist/` to `main` triggers the Pages workflow. It runs `node scripts/pages.mjs` to publish `build/pages/` with a shared content version on asset URLs. A static web server can also serve `dist/` directly.

## rPPG pipeline

1. Decode frame timestamps, crop the selected region and resize its long edge to 180 pixels. Sample 5 × 5 pixel tiles. Sparse playback triggers a 15 Hz seek fallback. The displayed sample rate represents the analysis input.
2. Combine RGB thresholds, connected components and centroid compensation. Split the skin area into a center and four quadrants. Rotation and large deformations remain limitations.
3. Resample uniformly, apply POS projection in overlapping 1.6-second windows, filter in both directions, robustly normalize and combine regional signals. See [Wang et al., Algorithmic Principles of Remote-PPG](https://doi.org/10.1109/TBME.2016.2609282).
4. Search a Hann-windowed spectrum over 45–180 BPM. Require agreement across at least three regions and both halves. Check brightness, coverage, motion and background synchrony. The quality label is a heuristic.
5. Inspect background chroma and log brightness separately. The brightness search extends to 22.5–180 cycles/min to catch second harmonics from compression. The overlay filters local `log(2G/(R+B))` and scales it by peak power and local variation. These colors cannot measure actual flow or oxygen saturation.

## Tests and reproducibility

Run the commands below from the repository root. The [6.0 reproduction steps](../research/FIELD.md#reproduction) also cover the standalone and Pages browser tests and the paired public data analyses.

Run `npm test` with Node.js 20+ and FFmpeg. The suite checks language selection, translated strings, dynamic updates, preserved values, standalone bundling and signal processing. To compare the JavaScript and OpenCV paths on the same encoded clips, use a fresh fixture folder.

~~~sh
python -m pip install -r offline/requirements.txt
FIXTURE_DIR=build/fixtures node tests/signals.mjs
PP_SITE_VIDEO=build/regions.mp4 node tests/sites.mjs
PP_SYNC_VIDEO=build/sync.mp4 node tests/sync.mjs
PP_SYNC_VIDEO=build/sync.mp4 PP_FIXTURES=build/fixtures PP_SITE_VIDEO=build/regions.mp4 python tests/test_offline.py
~~~

| Synthetic input | Observed outcome |
| --- | --- |
| A-only green modulation | Redness changes while darkness difference stays zero |
| Occlusion, overlap, invalid times | Invalid differences are blank. Duplicate and reversed times are skipped |
| H.264 at 54, 74 and 108 BPM | Both implementations return 53.5, 74 and 108 BPM |
| Half-strength 74 BPM | 73.5 BPM |
| 144 BPM with one frame in five dropped | 144 BPM |
| Static, noise, darkness, strong motion or shared color interference | Rate withheld |
| Full-frame flicker at 37.5, 40, 42 or 75 cycles/min | Lighting interference detected and overlay suppressed |
| Pulse at 75 BPM with steady light or independent background flicker at 110, 150 or 156 cycles/min | 75 BPM retained |
| 15-second 74 BPM import | 74 BPM, 1.23 Hz |

These checks establish behavior on controlled inputs. Decoders and devices vary. Independent testing on camera hardware, mobile browsers and consented human recordings remains necessary.

## Source map

| Location | Purpose |
| --- | --- |
| `dist/studio*.js` | Navigation, region comparison, signal selection and experiments |
| `dist/palm-*.js`, `dist/palm6.css` | Palm field, guided capture, peak editing, EEG alignment, validation and reports |
| `tests/palm6.mjs`, `tests/palm6_browser.py` | Numerical and browser checks for 6.0 |
| `dist/index.html`, `app.js`, `styles.css`, `icons.js` | Navigation, recording, playback, dialogs and export |
| `dist/i18n.js`, `en.js`, `language.css`, `csv.js` | Reversible locale selection, English strings, layout and CSV quoting |
| `dist/contact*.js`, `contact.css` | Fingertip PPG, torch controller and measurement UI |
| `dist/ppg*.js`, `ppg.css` | ECG and PPG diagrams, representative beats, chart and CSV |
| `dist/experience*.js` | Pulse notes, manual markers and exports |
| `dist/media.js`, `sites.js`, `site-ui.js`, `rppg.js`, `visuals.js` | Decoding, site selection, masking, POS, quality and overlay |
| `dist/sync*.js` | Synchronized sampling, regions, phase, lag and pair reports |
| `dist/pigment*.js`, `live*.js` | Color analysis, tracking, trends and CSV |
| `dist/lab-ui.js`, `charts.js`, `analysis-worker.js`, `research.js` | Signal lab, plots and cross-platform analysis |
| `dist/physio.js`, `spatial.js`, `spectral.js`, `sources.js` | Beat analysis, maps, spectra and separation |
| `dist/interpret.js`, `readout.js` | Local observations and translated text and JSON |
| `offline/` | HTML bundler, Python CLI, language support and packaging |
| `research/` | Benchmarks, paired analysis and HHSA training |
| `tests/` | JavaScript and Python regression suites |
