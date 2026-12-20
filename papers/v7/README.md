# PalmPulse 7.0 research drafts

Two editable English working manuscripts are included. Neither manuscript has been submitted. The software paper explains the browser and audit workflow. The methods paper examines selective pulse estimates on held-out facial videos. Both draw on the same transfer experiment. They should not be described as independent replications.

- [PalmPulse-Software.pdf](PalmPulse-Software.pdf) and [source](PalmPulse-Software.tex)
- [PalmPulse-Spatial.pdf](PalmPulse-Spatial.pdf) and [source](PalmPulse-Spatial.tex)
- [Public code at the evaluated revision](https://github.com/ChiShengChen/PalmPulse/tree/6f29f7542f5307f1920f020e209a5beb0992ff9f)
- [Analysis lock](https://github.com/ChiShengChen/PalmPulse/tree/f49cb0d4abc7af061692942a4a7592b6d8379a32/research) and [complete reproduction guide](https://github.com/ChiShengChen/PalmPulse/blob/6f29f7542f5307f1920f020e209a5beb0992ff9f/research/VALIDATION7.md)
- [Open the comparison screen](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=trial#research)

## Rebuild

Unzip the project. With a standard TeX Live installation and the bundled figures, run pdflatex twice per manuscript. In a LaTeX editor choose either manuscript as the main file. The shared style and figure paths are relative to this directory.

```bash
pdflatex PalmPulse-Software.tex
pdflatex PalmPulse-Software.tex
pdflatex PalmPulse-Spatial.tex
pdflatex PalmPulse-Spatial.tex
```

To regenerate the two vector figures from `results.json`, install ReportLab and run `python3 figures.py`. The UI screenshot is from an offline demonstration against the same aggregate evidence.

## Data and limits

The study plan was locked locally before examining the held-out results. The subsequent public commit records the plan and its six source digests. The analysis includes 16 held-out participants and 96 recordings, with 223 eligible windows from 14 people. The four development participants are excluded. The candidate failed its prespecified loss check and has no demonstrated yield advantage over pooled RGB. The study used automatically checked contact PPG on MCD-rPPG face videos. The separate thenar trace has no independent reference. Noncontact palm accuracy, subgroup accuracy and longitudinal usability still require new data.

The archive includes aggregate and synthetic results, plus a proposed acquisition and user study protocol. Raw MCD videos, feature caches, private participant rows and the original thenar waveform are excluded. Data credits and terms are given in the manuscripts and the reproduction guide. The software output is intended for research and teaching.

Before submission, finalize authorship, disclosures, the applicable data-use and ethics statements, software licensing, venue format and overlap disclosures between the two drafts. The reports do not assert institutional clearance or an independent preregistration.
