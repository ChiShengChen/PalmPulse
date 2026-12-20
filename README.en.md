# PalmPulse 7.0

[**Open PalmPulse ↗**](https://chishengchen.github.io/PalmPulse/?lang=en) · [繁體中文](README.md) · [User guide](docs/guide.en.md) · [Run locally](#run-locally) · [Research methods](research/FIELD.md)

PalmPulse estimates pulse rate from small color changes in palm video (rPPG). Select a region to compare its waveform with background brightness and see when motion or flickering light affects the estimate.

Try the demo on a phone or computer without granting camera access. Your browser processes videos and signals locally. PalmPulse is for research and teaching.

[![Five-region map showing a stable pulse, an upper-left mismatch, background flicker and recovery](docs/PalmPulse-6-Tour.en.webp)](https://chishengchen.github.io/PalmPulse/?lang=en#explore)

## Why does a regular waveform sometimes show no BPM?

[Open the five-region map](https://chishengchen.github.io/PalmPulse/?lang=en#explore), select **Simple**, then step through the four 10-second windows. The recording above shows the 6.0 interface with an AI-generated palm image and a synthetic 74 BPM signal.

| Window | Try this | What to look for |
| --- | --- | --- |
| 0–10 s | Select ① Center | All five regions agree at about 74 BPM. |
| 10–20 s | Select ② Upper left | A local disturbance appears from 13 to 16 s. The other four regions still agree. |
| 20–30 s | Compare the green trace with the dashed blue line | The background flickers at the same frequency. PalmPulse withholds all five rates. |
| 30–40 s | Return to ① Center | The interference clears and all five regions agree again. |

Switch to **Advanced** to rotate the 16×16 palm surface. Drag from A to B to see how the signal changes along that path over time. [Preview the space–time plot and wavelet coherence](docs/PalmPulse-6-Field.en.jpg)

## Work with your own data

| Goal | Where to start |
| --- | --- |
| Record or import video | [Record a palm](https://chishengchen.github.io/PalmPulse/?lang=en#pulse) under steady light with a border of background visible. You can also import the [15-second test clip](docs/Synthetic-74BPM.mp4?raw=true) or try [fingertip mode](https://chishengchen.github.io/PalmPulse/?lang=en#finger) on a phone. |
| Review a waveform | Import a `time_s,ppg` CSV in [Edit peaks](https://chishengchen.github.io/PalmPulse/?lang=en&view=edit#analysis). Move peaks, exclude noisy intervals and export a bilingual report. [Compare two recordings](https://chishengchen.github.io/PalmPulse/?lang=en&view=compare#analysis) side by side. |
| Align signals | Open [NeuroAtlas](https://chishengchen.github.io/PalmPulse/?lang=en&view=link#research) and select **Try simulation** to inspect EEG, PPG and ECG together. Use [Responses](https://chishengchen.github.io/PalmPulse/?lang=en&view=events#analysis) to compare pulse rates before and after an event. |
| Evaluate a method | Load a [paired BIDMC example](https://chishengchen.github.io/PalmPulse/?lang=en&view=quality&sample=BIDMC01&paired=1#methods) or [run a batch comparison](https://chishengchen.github.io/PalmPulse/?lang=en&view=batch#research) against your own reference signals. |

Also available are [multi-site comparison](https://chishengchen.github.io/PalmPulse/?lang=en#sync), [Wang pulse harmonics](https://chishengchen.github.io/PalmPulse/?lang=en#harmonics), [PaPaGei-S features](https://chishengchen.github.io/PalmPulse/?lang=en&view=papagei#methods) and [live color tracking](https://chishengchen.github.io/PalmPulse/?lang=en#live).

## What changes in the 7.0 study?

[Open the camera comparison](https://chishengchen.github.io/PalmPulse/?lang=en&view=trial#research) and change view, exercise state or control. Every bar uses all eligible windows, including missed and withheld estimates.

On **face videos** from MCD-rPPG, 14 of 16 held-out participants supplied 223 usable contact PPG references across 288 ten-second windows.

| Method | Within 5 BPM | Outside 5 BPM | Withheld | Coverage | Reported MAE |
| --- | ---: | ---: | ---: | ---: | ---: |
| 6.0 with clip veto | 7 | 2 | 214 | 4.0% | 9.41 BPM |
| Pooled RGB | 23 | 11 | 189 | 15.2% | 7.67 BPM |
| 7.0 spatial consensus | 21 | 9 | 193 | 13.5% | 8.16 BPM |

**Regular measurement retains 6.0.** The new candidate gained 14 hits and added 7 errors above 5 BPM. With a penalty of four for an error and one for withholding, loss rose from 0.996 to 1.027. The candidate missed the preset decision criterion. We found no evidence of a yield advantage over pooled RGB.

<details>
<summary>See the comparison screen</summary>

[![7.0 camera comparison with cluster interval and withholding reasons](docs/PalmPulse-7-Study.en.webp)](https://chishengchen.github.io/PalmPulse/?lang=en&view=trial#research)

</details>

Use Local batch to pair `A.mp4` with a simultaneous `A.ref.csv` containing ECG, R peaks, rates or contact PPG. Check pseudonyms before sharing the window CSV. Usability offers three voluntary timed tasks. [Read the protocol, licenses, reproducibility steps and limitations](research/VALIDATION7.md).

## Public data validation

**Accuracy on noncontact palm video remains unverified.** Both public datasets below use contact sensors. Each window lasts 10 seconds. Mean absolute error (MAE) includes only windows where the method reported a rate.

| Dataset and method | Reference | Reported / evaluable | Coverage | MAE |
| --- | --- | ---: | ---: | ---: |
| BIDMC monitor PPG · beat timing | Automated ECG peaks | 2,280 / 2,537 | 89.9% | 0.724 BPM |
| BIDMC monitor PPG · spectral review | Automated ECG peaks | 1,908 / 2,537 | 75.2% | 0.453 BPM |
| BUT PPG finger and ear RGB · cutoff 0.70 | Published heart rate | 95 / 1,176 | 8.1% | 3.62 BPM |

**Window selection changes the comparison.** On the 1,898 BIDMC windows where both methods reported a rate, MAE was 0.396 BPM for beat timing and 0.453 BPM for spectral review. [Try the BUT PPG threshold tool](https://chishengchen.github.io/PalmPulse/?lang=en&view=policy#research) to see how many more windows a lower cutoff admits.

[Data sources and reproduction](research/FIELD.md) · [BIDMC comparison](research/STUDIO.md) · [BUT PPG references and errors](research/RGB.md)

## Run locally

With Node.js 20+ and Python 3 installed, run these commands and open `http://127.0.0.1:8080/` in a browser.

```sh
git clone https://github.com/ChiShengChen/PalmPulse.git
cd PalmPulse
npm start
```

- **Offline HTML** — Run `npm run build:offline` from the repository root, then open `build/PalmPulse-Offline.html` directly.
- **Offline examples** — [Align EEG, pulse and ECG, then compare two devices](docs/guide.en.md#try-the-60-examples-offline).
- **Batch processing** — Follow the [Python / OpenCV guide](offline/README.en.md#opencv-batch-analysis) to install dependencies and process a video or folder.
- **Regression tests** — Install FFmpeg with libx264 support and run `npm test`. See [Tests and reproducibility](docs/guide.en.md#tests-and-reproducibility) for the browser and Python checks.
