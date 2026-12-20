[繁體中文](README.md) · **English**

# PalmPulse 7.0 offline guide

Open `PalmPulse-Offline.html` to use all five tabs locally. Explore includes a 40 s simulated video example. Analyze and Research share a beat cursor. Import files, pair references in Research or opt in to saving summaries under Records. PaPaGei-S requires separately supplied weights for custom inputs. See the [workflow, benchmarks and limitations](research/STUDIO.md).

## Try Trials 7.0

Choose Trials 7.0 → Local batch and select all three extracted files in `samples/Trial7/`. This 15-second 74 BPM synthetic video and simulated contact PPG provide one complete 10-second window. Choose 7.0 comparison after processing to change controls or export results. Keep the tab visible. Pairing stops when the browser cannot supply actual video timestamps.

Public results cover face videos. The candidate failed the cost check, so regular measurement still uses 6.0. [Study design and palm protocol](research/VALIDATION7.md).

## Try 6.0

- In Explore, rotate the surface and drag from A to B. Guided capture needs browser camera support. Imported files can be processed offline.
- In Analyze, drag individual peaks, exclude a segment, study event responses, compare sessions or save a favorite layout. Export a bilingual signal report.
- In Research → NeuroAtlas, open `samples/Linked/Simulated-EEG-Pulse-ECG.csv` and import `events.csv` in the same folder.
- In Research → Batch, select all nine files in `samples/DeviceDemo` together and inspect participant overlap and device holdouts. Both new examples use synthetic signals.
- [Methods and evidence](research/FIELD.md) covers threshold trials, participant history, alignment and limitations. Noncontact palm accuracy remains unverified.

[4.1 video review, ECG reference and RGB results](research/RGB.md)

In the video player, open segment review to jump to a ten-second window. In the workspace, open a BUT finger record or BIDMC monitor record to try the paired reference without uploading a file. From the extracted folder run

```sh
node offline/methods.mjs BUT-finger-0 --windows sample
node offline/methods.mjs BIDMC01 --paired
node offline/methods.mjs --rgb
```

## Research workspace

Open the self-contained HTML in a browser and select the pulse research workspace. Choose a BUT finger or ear example. Compare coverage and error as you change the three thresholds. The results use extracted waveforms and do not measure the accuracy of a specific phone.

The nonlinear view accepts a column headed `ibi_ms`. In the reference view, pair rate, ECG, R-peak or radial-pressure recordings using a known timing offset. Independent ratings are matched by anonymous record code, side, location, load and modality. Print the report or save as PDF or JSON. Ratings, history and separate intervals have independent exports.

The package includes research tools, aggregate results on four sources and four BUT examples. Personal videos, external model weights and expert labels are excluded. See `research/WORKSPACE.md` inside the ZIP for protocols, credits and reproduction.

```sh
node offline/methods.mjs BUT-finger-0
node offline/methods.mjs --transfer
node offline/methods.mjs signal.csv --reference ecg.csv 0
node offline/methods.mjs --intervals intervals.csv
node offline/methods.mjs --ratings labels.json
```

## Pulse methods

From **Pulse video**, open **Pulse methods**. Review the synthetic double peak, then select BIDMC or a fingertip recording. Choose a fit or a harmonic to inspect it. CSV accepts `time_s,ppg`, `time_s,ppg,resp` and `time_s,pressure_mmhg` with optional third column `load_kpa`. Only manually saved summaries persist in browser history. No camera images are saved there.

The samples folder contains 60 s excerpts of the first three records of [PhysioNet BIDMC 1.0.0](https://physionet.org/content/bidmc/1.0.0/) under [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/). Each ends with a # attribution line. See [data and methods](research/DATA.md) for details.

Choose PaPaGei-S in Pulse methods to inspect three precomputed examples and the grouped comparison. To run your own waveform offline, first obtain [the original papagei_s.pt](https://zenodo.org/records/13983110). Open the HTML offline and select **Load local weights**. Use 10–120 s of regularly timed optical pulses sampled at 25–500 Hz. File size and SHA-256 are checked on device. Each complete ten seconds yields one vector. Weights are separate. See [validation and limitations](research/MODEL.md).

~~~sh
node offline/methods.mjs BIDMC01 > result.json
node offline/methods.mjs samples/double.csv > shape.json
node offline/methods.mjs --benchmark
node offline/methods.mjs --probes > comparison.json
node offline/methods.mjs samples/BIDMC01.csv --weights papagei_s.pt > local.json
~~~

## Getting started

Open **PalmPulse-Offline.html** in a current browser with JavaScript enabled. The file contains the app, both languages, the example image and the analysis worker. It needs no web server or network connection. If a file preview shows only text, download the file and open it in a browser. Some mobile file viewers and browsers restrict camera use. Import a recording when necessary.

Select **English** or **繁中** at the top. The app remembers your choice when browser storage is available. A URL with `?lang=en` or `?lang=zh-Hant` overrides that preference. The language can change during review without reloading a recording. Reports use the active language. Column names, site codes, timestamps and signal values stay consistent.

The examples use synthetic data. The tool is for research and education. It cannot diagnose illness, measure blood pressure, blood flow or oxygen saturation, or estimate pigment concentrations.

## Using the standalone app

1. Open **Pulse video** to import a video or record with the camera. Use **Skin color** to open a photo or compare a paused frame. Use **Live color** to see changes over time.
2. Keep the camera and skin still under soft, steady light. Capture 20–30 seconds, at least 10 seconds, ideally at 30 fps. Leave a plain background visible for flicker checks. Analysis covers up to six minutes.
3. Inspect the quality flags before reading the waveform. Select **Help** for instructions specific to the active page. Save results before replacing the recording or closing the page. Files containing images or signal data deserve the same protection as the originals.

### Fingertip pulse on a phone

Open **Pulse video → Fingertip pulse → Start with flash** and allow camera access. Cover the active rear lens gently with a finger pad, leaving the flash uncovered. Keep still for about 15 seconds after the preview turns red. If you feel heat or discomfort, lift your finger and stop immediately. The separate **Finger** setting under body sites is for contactless video.

In standard mode the camera stops on completion, cancellation, switching views, leaving the page or after 30 seconds. If flash control is unavailable, try **Use ambient light** in bright, steady light. If your browser blocks camera access for local files, try the [HTTPS fingertip page](https://chishengchen.github.io/PalmPulse/?lang=en#finger). This mode runs in the browser. The Python batch tool does not control your camera.

During capture, inspect RGB and the EI and MI traces for A, B or their difference. When finished, replay the 8 × 8 pulse map, mark S–T, or open Skin color, Live color, Signal lab, Multi-site or Waveforms. Moving the Live color regions recalculates the full series. Multi-site compares four parts of one finger. Select **Use fingertip data** to return after changing sources.

At timeout, a complete continuous interval with usable colour data remains available even if the pulse is rejected. Stopping early clears the unfinished recording.

**Ambient light for 60 s** keeps the torch off and stops the camera within 90 seconds. It provides a longer signal for PRV and breathing estimates if timing and signal checks pass. If red clips, another channel may still yield a pulse. Invalid EI and MI stay blank. These are relative optical changes within one recording and cannot measure pigment concentrations.

Low-resolution colour samples stay in page memory. Export the colour CSV, PPG CSV or JSON with RGB means, colour samples and notes before resetting. The PPG CSV holds a relative waveform resampled to 30 Hz. JSON adds the actual mean sampling rate, estimated pulse rate, channel, quality and light status. Light, pressure, motion and camera processing can affect results. This feature has no clinical validation.

### Wang pulse harmonics

After a fingertip capture choose **Wang harmonics**, or open the page from **Pulse video**. Use **Import data** for a fingertip JSON containing frame RGB values (including v2.7) or a raw radial pressure CSV. Supply the header `time_s,pressure_mmhg`, increasing seconds and positive pressures. Limits are 8–120 s, 12–1000 Hz and 8 MB. Filtered PPG CSV lacks the baseline. Save the **fingertip page JSON** for later reanalysis. The harmonics page exports results only.

Select an order to inspect individual beats. Switch between the two theory tables or hide labels. A labeled synthetic pressure example loads if no measurement is available. Camera intensity is an optical baseline. It cannot measure arterial pressure or palpation depth. Meridian labels are for studying the theory and cannot establish organ function or disease.

With Node.js 20+ the same implementation runs in the extracted package. Run the first command for a synthetic example. Substitute your own input filenames in the other commands.

```sh
node offline/harmonics.mjs --demo
node offline/harmonics.mjs fingertip.json > ratios.json
node offline/harmonics.mjs pressure.csv --csv > beats.csv
```

### Waveforms

The upper trace is a synthetic ECG with P, Q, R, S and T. The lower optical trace shows onset O, systolic peak S, dicrotic notch N and diastolic peak D. Select a letter or interval to see its definition. The ECG ST segment runs from the J point to T onset. The illustrated pulse arrival time (PAT) runs from ECG R to PPG O and includes the pre-ejection period. Video supplies no electrical recording.

- Select **Compare waves** for examples of filtering, notch depth, peak width and speed. In the faster pulse example 75 and 120 BPM overlap in **One beat** because only duration differs.
- Choose the latest single-site or synchronized traces in A and B. The camera stops when leaving Multi-site. To compare two contact recordings, load a different CSV into each slot.
- **Import signal** accepts a uniformly sampled file up to 4 MiB, 10–120 seconds, 25–500 Hz. Use `time_s,ppg` or `time_ms,ppg` followed by two comma-separated numbers per row. Time must increase. Use **Invert amplitude** for an inverted input.
- **One beat** needs at least five similar, complete beats. It reports peak location, width at half height and Pearson correlation after normalization. **4 seconds** retains rhythm. Move the start slider to browse. Export CSV saves displayed traces and source metadata. Each recording has its own time origin. Only a shared video supports site-to-site lag analysis.

### Multi-site

1. Import a single video, reuse the Pulse video clip or start a live camera. The initial figure and traces are synthetic.
2. Choose two to four regions. Select a letter to assign a site. Move a box from inside or draw from outside it. Sliders set width and height. Arrow keys fine-tune position. Leave at least 32 pixels per side and avoid overlap.
3. Run the analysis. Use **Overlay** or **Stack**, choose a reference and select a time interval. Panning the plot changes the display only. The live view refreshes every two seconds using the preceding twelve seconds.
4. Positive A → B means B lags A. Compare phase, lag, coherence, PLV and peak correlation. Estimated timestamps or sampling below 23.5 Hz limit the result to frames. Rhythm disagreement, motion, poor coherence and frame gaps can suppress results. A rolling shutter and shared lighting can shift phase. Do not interpret this as pulse transit time.

### Pulse sampling regions

Use Auto region, Palm, Forehead, Cheek, Finger, Wrist, Forearm, Lower leg or Custom box. Presets are starting positions. Check every box visually. They do not identify anatomy or follow large motion. Select **Import and select** or **Edit regions** to move or resize a box. Export the previous result before changing it. The gold pulse box in Live color is independent of circles A and B. Editing it restarts the twelve-second pulse window.

### Pulse notes

Open **Pulse notes** for the full recording or select **Overview** or **Beats and breathing** in Signal lab for an interval. Move the ruler and mark S then T on the same beat by clicking or using the arrow keys and Enter. Reset removes both. Export notes preserves the original sample indices, times, duration and sample spacing.

The note uses 86 BPM as a reference and flags values strictly above 100 BPM only when a rate is available. The original S–T 300 / 400 / 500 and RR > 10 rules lack confirmed landmarks, units or methods. Both remain unevaluated. An optical interval is distinct from ECG R–R. The manual ruler cannot measure an ECG ST segment or infer disease risk. The static OpenCV report shows the numerical comparison. Use the interactive app to place markers.

### Signal lab

The default example spans 75 seconds. Import a recording from this page or reuse **Pulse video**. The camera offers 30-second, 90-second and six-minute limits where supported. Use Auto to select the longest accepted run or select a 12-second window, updated in two-second steps.

Explore the waveform, quality, spatial maps, spectra, source separation, beat statistics and benchmark tables. Optical PRV requires reliable timing, about 24 Hz or higher, 30 seconds and enough accepted intervals. Sample entropy and DFA require 100 consecutive intervals. Frequency-domain LF/HF needs five minutes of valid intervals. Breathing requires at least 45 seconds and two agreeing cues. Low-quality windows retain reasons. Export full JSON, CSV tables or a chart PNG.

### Skin and live color

Place A on a test area and B on similarly lit skin. The maps use B as zero. Blue-gray pixels were excluded. Compare the values of A, B or A − B in real time. Enable tracking for small shifts only. Changing the regions, radius, tracking or filter starts a new record. CSV retains up to ten minutes. Gaps mean missing or rejected samples. Pausing a live camera stops capture.

### Included samples

The ZIP contains `samples/` with four 15-second MP4 files and a contact-format CSV. Open `samples/en/Synthetic-74BPM/report.html` to see an English report or `samples/Synthetic-74BPM/report.html` for Traditional Chinese. The flicker and synchronized examples also have reports in both languages.

| File | Expected behavior |
| --- | --- |
| `Synthetic-74BPM.mp4` | 74 BPM with agreement across five regions |
| `Synthetic-Flicker.mp4` | Full-frame flicker suppresses the rate |
| `Synthetic-Regions.mp4` | Left 72 BPM and right 108 BPM. Different frequencies prevent a lag estimate |
| `Synthetic-Sync.mp4` | Three tracks at 75 BPM. A → B, A → C and B → C lag by 2, 3 and 1 frame at 30 Hz |
| `Synthetic-PPG.csv` | Labeled synthetic PPG for the Waveforms importer |

## OpenCV batch analysis

Run these commands in the `offline` directory with Python 3.10 or later. Sample paths assume the extracted ZIP. In a source checkout, run `python offline/package.py` from the repository root to build that ZIP after installing the dependencies, FFmpeg and Node.js 20+.

~~~sh
python -m pip install -r requirements.txt
python palmpulse.py --lang en --help
python palmpulse.py ../samples/Synthetic-74BPM.mp4 --lang en --a .655 .18 --b .50 .55 --radius .035
python palmpulse.py ../samples --lang en -o PalmPulse-results
~~~

The first analysis reproduces the supplied color regions. The folder command selects regions automatically and scans one directory level. Paths with spaces need quotes. The CLI defaults to `--lang zh-Hant`. Existing output directories are preserved and subsequent runs receive numbered names.

Add `--research` for the same signal engine as the browser. This and synchronized analysis need Node.js 20+. Basic Python analysis works without Node. `--track` follows small common translations of the two color regions. Unreliable matches leave gaps.

~~~sh
python palmpulse.py ../samples --lang en --research --track --a .655 .18 --b .50 .55 --radius .035
~~~

### Synchronized analysis

~~~sh
python palmpulse.py ../samples/Synthetic-Sync.mp4 --lang en -o sync-results --sync-roi forehead 0 0 .333333 1 --sync-roi wrist .333333 0 .333333 1 --sync-roi finger .666666 0 .333333 1
~~~

Use two to four non-overlapping boxes on a single video. Arguments are site, left, top, width and height. Omit single-site and color options. All sites use the same decoded frames.

| File | Contents |
| --- | --- |
| `report.html` | Whole-clip comparison and a short central waveform excerpt without source video |
| `sync.json` | Regions, timing, quality, relative waveforms, pairs and reasons |
| `pairs.csv` | One row per pair. Positive indicates the second site lags |
| `waves.csv` | Resampled traces on a common timeline. Rejected signals are blank |
| `windows.csv` | 12-second comparisons every 4 seconds with a final aligned window. Short clips use the whole recording |

### Reproducing a pulse region

~~~sh
python palmpulse.py ../samples/Synthetic-Regions.mp4 --lang en --pulse-roi 0 0 .5 1 --research -o left
python palmpulse.py ../samples/Synthetic-Regions.mp4 --lang en --pulse-roi .5 0 .5 1 --research -o right
python palmpulse.py my-video.mp4 --lang en --site forehead --pulse-roi .32 .17 .36 .16
~~~

Use `auto`, `palm`, `forehead`, `cheek`, `finger`, `wrist`, `forearm`, `leg` or `custom`. A pulse box uses fractions of the full image, with the origin at top left. Keep the entire box in bounds. The JSON target and CSV site and ROI fields record the selection. Automatic selection leaves box coordinates empty.

### Installing without network access

Download wheels on a connected machine with matching Python, OS and architecture. Copy the wheels folder to the offline workstation and run the second command there.

~~~sh
python -m pip download --only-binary=:all: -r requirements.txt -d wheels
python -m pip install --no-index --find-links wheels -r requirements.txt
~~~

- Photos can be PNG, JPEG, WebP, BMP or TIFF. Video decoding depends on the installed OpenCV build and supports MP4, MOV, M4V, MKV, WebM and AVI. A fallback to nominal frame rate is flagged. Variable-rate material can give inaccurate timing.
- Set both `--a X Y` and `--b X Y` with coordinates from 0 to 1, increasing rightward and downward. These control color only. Radius is a fraction of the short edge in the range 0.01–0.1. Defaults are 0.03 for photos and 0.035 for video. `--all-pixels` disables skin filtering while retaining exposure checks.
- The default destination is `PalmPulse-results/`. Use `-o` to change it. Protect the reports and images.

| File | Contents |
| --- | --- |
| `report.html` | Script-free local report with embedded images. Open or print to PDF |
| `result.json` | Quality, observations, sampling locations, comparisons and timing |
| `series.csv` | Time, POS signal, A and B indices, differences, coverage, lighting and quality codes |
| `source.png`, `erythema.png`, `darkness.png` | Marked source frame and relative maps |
| `analysis.json` and additional CSV files | Optional research output. Full-recording notes are in `experience` and interval notes in `research.experience` |

## Methods and limits

The app uses inspectable numerical rules and local processing. The standalone file blocks network connections. No GPU or language model is needed. The pulse pipeline uses skin filtering, connected regions, translation correction, five-zone POS projection in overlapping 1.6-second windows, 0.68–3.15 Hz filtering and a 45–180 BPM spectral search. It checks regional agreement, temporal stability and background flicker.

Color uses approximately linear RGB. EI = 100 log₁₀(R/G) and MI = −100 log₁₀(R). A positive ΔEI means A appears redder. A positive ΔMI means A has lower red intensity. These image indices depend on lighting, exposure, shadows and white balance. Compare regions within the same frame. Short-term changes cannot establish changes in melanin. Trend summaries compare the first and last 20% of samples and are withheld when data are inadequate.
