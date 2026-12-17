// Aggregate metrics. No raw physiology or identifiers.
export const results={
  "dataset": "PhysioNet BIDMC PPG and Respiration v1.0.0",
  "sha256": "91865c2fffff70868875545f897542003d376a53262c7c0ead5b6e9109e884db",
  "scope": "Contact PPG signal path only. Eight disjoint 60 s windows per recording. No video.",
  "records": 53,
  "subjects": 46,
  "windows": 424,
  "bpm": {
    "n": 391,
    "coverage": 0.9221698113207547,
    "subjects": 46,
    "mae": 0.6764705882352942,
    "rmse": 2.0384726743299186,
    "bias": -0.08056265984654731,
    "subject_mae": 0.8484106808922729,
    "subject_mae_95_ci": [
      0.47834481754658387,
      1.3916025877830085
    ],
    "subject_limits_of_agreement": [
      -2.0093633335300343,
      1.9514127725202168
    ]
  },
  "respiration": {
    "n": 209,
    "coverage": 0.49292452830188677,
    "subjects": 42,
    "mae": 1.946247009569378,
    "rmse": 4.117091924451356,
    "bias": -0.8226674641148325,
    "subject_mae": 2.4942932255273034,
    "subject_mae_95_ci": [
      1.6262228810264199,
      3.537731694760529
    ],
    "subject_limits_of_agreement": [
      -8.159625239951945,
      7.046168486949566
    ]
  },
  "auto_ecg_check": {
    "n": 391,
    "beat_f1": 0.9250895381715363,
    "beat_f1_with_rejections": 0.8874181765578099,
    "comparison": "Automatic ECG energy peaks and pulse peaks, +/-100 ms after initial delay fit, no manual beat labels",
    "raw_interval_rmssd_mae_ms": 40.91093330473068,
    "rmssd_n": 342
  },
  "accuracy_coverage": [
    {
      "threshold": 0.24,
      "n": 391,
      "coverage": 0.9221698113207547,
      "mae": 0.6764705882352942
    },
    {
      "threshold": 0.35,
      "n": 375,
      "coverage": 0.8844339622641509,
      "mae": 0.552
    },
    {
      "threshold": 0.45,
      "n": 359,
      "coverage": 0.8466981132075472,
      "mae": 0.5292479108635098
    },
    {
      "threshold": 0.55,
      "n": 348,
      "coverage": 0.8207547169811321,
      "mae": 0.40373563218390807
    },
    {
      "threshold": 0.65,
      "n": 329,
      "coverage": 0.7759433962264151,
      "mae": 0.3844984802431611
    },
    {
      "threshold": 0.75,
      "n": 293,
      "coverage": 0.6910377358490566,
      "mae": 0.363481228668942
    }
  ],
  "elapsed_s": 6.09274242399988,
  "ms_median": 7.966436502101715,
  "child_max_rss_linux_kib": 163216
}
export const transfer={
  "scope": "BIDMC first 12 s modulated onto a fixed palm image, 24 Hz, 120 x 120. No measured video.",
  "checksum": "91865c2fffff70868875545f897542003d376a53262c7c0ead5b6e9109e884db",
  "per_condition": 53,
  "conditions": {
    "normal": {
      "n": 51,
      "coverage": 0.9622641509433962,
      "subjects": 45,
      "mae": 0.9117647058823529,
      "rmse": 1.4736243169312118,
      "bias": -0.06862745098039216,
      "subject_mae": 0.925,
      "subject_mae_95_ci": [
        0.5888888888888889,
        1.3111805555555551
      ],
      "subject_limits_of_agreement": [
        -3.052639604707947,
        2.847084049152391
      ],
      "status": {
        "ok": 51,
        "unstable": 2
      },
      "fraction_monitor_in_model_interval": 0.7058823529411765
    },
    "dim": {
      "n": 48,
      "coverage": 0.9056603773584906,
      "subjects": 42,
      "mae": 0.9375,
      "rmse": 1.506928443335427,
      "bias": -0.020833333333333332,
      "subject_mae": 0.9553571428571429,
      "subject_mae_95_ci": [
        0.6309523809523809,
        1.3392857142857142
      ],
      "subject_limits_of_agreement": [
        -3.0852101565407453,
        2.984019680350269
      ],
      "status": {
        "light": 2,
        "ok": 48,
        "unstable": 3
      },
      "fraction_monitor_in_model_interval": 0.7083333333333334
    },
    "low": {
      "n": 51,
      "coverage": 0.9622641509433962,
      "subjects": 45,
      "mae": 0.9117647058823529,
      "rmse": 1.4736243169312118,
      "bias": -0.06862745098039216,
      "subject_mae": 0.925,
      "subject_mae_95_ci": [
        0.5888888888888889,
        1.3111805555555551
      ],
      "subject_limits_of_agreement": [
        -3.052639604707947,
        2.847084049152391
      ],
      "status": {
        "ok": 51,
        "unstable": 2
      },
      "fraction_monitor_in_model_interval": 0.7058823529411765
    },
    "dark": {
      "n": 0,
      "status": {
        "dark": 53
      },
      "fraction_monitor_in_model_interval": null
    },
    "motion": {
      "n": 0,
      "status": {
        "motion": 53
      },
      "fraction_monitor_in_model_interval": null
    },
    "flicker": {
      "n": 42,
      "coverage": 0.7924528301886793,
      "subjects": 38,
      "mae": 0.9761904761904762,
      "rmse": 1.577369721433513,
      "bias": 0.0,
      "subject_mae": 0.982456140350877,
      "subject_mae_95_ci": [
        0.618421052631579,
        1.4298245614035086
      ],
      "subject_limits_of_agreement": [
        -3.1851196206860948,
        3.097400322440481
      ],
      "status": {
        "ok": 42,
        "light": 8,
        "unstable": 3
      },
      "fraction_monitor_in_model_interval": 0.6904761904761905
    }
  }
}
