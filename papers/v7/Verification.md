# Verification for PalmPulse 7.0

Release [6f29f75](https://github.com/ChiShengChen/PalmPulse/commit/6f29f7542f5307f1920f020e209a5beb0992ff9f), static build `a9f98b79e722322b`. [GitHub Pages deployment](https://github.com/ChiShengChen/PalmPulse/actions/runs/50608394312) succeeded. The test commands are in the linked repository. No human usability data were collected.

| Check | Observed result |
| --- | --- |
| Node regression | The 21 chained test scripts exited successfully. |
| Reference and optical analysis | Recomputed contact references and held-out optical windows from cached features matched the first held-out output byte for byte. All six locked source digests matched. |
| Derived outputs | Regenerated stress, exposure and post hoc participant sensitivity summaries matched the release. Regenerated 12 aggregate view and state slices also matched. |
| Browser | Three Playwright suites passed in Chromium, using the offline English file and locally served Traditional Chinese Pages build. Responsive checks used 320, 390 and 1280 pixel widths. Camera tests use a synthetic stream. |
| Offline distribution | Archive integrity check passed. All 200 files were listed. The embedded HTML matched the separate HTML. With networking disabled, the packaged 15 s synthetic pair produced one eligible 10 s interval, 74 BPM in both methods, and a local CSV with the expected demo pseudonym. |
| Performance | See `batch.json` for the final compact-frame comparison, with the two display-only memory components reported separately. The earlier map-only experiment was superseded. |

Early combined browser runs experienced timeouts and renderer crashes under constrained execution. The successful full run used a memory-conserving Chromium 158 setup with software rasterization and GPU acceleration disabled, one raster thread, a 144 MB JavaScript heap limit and the optional `PP_UI_TIMEOUT_MS=30000` action timeout. Assertions on the recording, result and exports were retained. These tests do not characterize physical phones, Safari, frame availability in the background or long-term stability.

The published study concerns facial camera transfer. Reference filtering and automatically derived pulse labels can bias the measured error distribution. Coverage, lost windows and false reports are included alongside conditional errors. The additional synthetic color perturbations measure sensitivity to exposure and channel gains. Real skin-tone effects require consented data and prespecified subgroup analyses.
