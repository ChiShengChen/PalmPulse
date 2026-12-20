# PalmPulse 7.0

[**開啟線上版 ↗**](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant) · [English](README.en.md) · [完整操作指南](docs/guide.md) · [離線使用](#在本機執行) · [研究方法](research/FIELD.md)

PalmPulse 從手掌影片的細微色彩變化估計脈率（rPPG）。點選掌面上的任一區，就能把該區波形和背景亮度放在一起看，找出哪些片段受動作或光線干擾。

手機、電腦都能直接開啟。影片和訊號在你的瀏覽器內處理，試用範例不必開相機。僅供研究與教學。

[![PalmPulse 五區訊號地圖依序顯示穩定脈波、左上區不一致、背景閃爍與恢復穩定](docs/PalmPulse-6-Tour.webp)](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#explore)

## 波形很規律，為什麼沒有 BPM？

[開啟五區訊號地圖](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#explore)，切到「精簡」，依序點選四個 10 秒片段。上圖錄自 6.0 介面，使用 AI 生成的手掌圖和 74 BPM 合成訊號。

| 片段 | 試著這樣看 | 會看到什麼 |
| --- | --- | --- |
| 0–10 秒 | 選 ① 中央 | 五區一致，脈率約 74 BPM。 |
| 10–20 秒 | 選 ② 左上 | 13–16 秒出現局部干擾，另外四區仍一致。 |
| 20–30 秒 | 對照綠色波形和藍色虛線 | 背景也在同頻閃爍，系統暫停顯示各區脈率。 |
| 30–40 秒 | 再選 ① 中央 | 干擾消失，五區恢復一致。 |

切到「進階」可旋轉 16×16 掌面圖，從 A 拖到 B，查看沿線訊號如何隨時間變化。[查看時空圖與小波相干圖](docs/PalmPulse-6-Field.jpg)

## 換成自己的資料

| 想做的事 | 從這裡開始 |
| --- | --- |
| 錄製或匯入影片 | [手掌拍攝](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#pulse)時保持光線穩定，掌緣留一圈背景。也可匯入 [15 秒測試影片](docs/Synthetic-74BPM.mp4?raw=true)，或用[手機指尖模式](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#finger)。 |
| 校閱波形 | 在[峰值校閱](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=edit#analysis)匯入 `time_s,ppg` CSV，移動峰值、排除雜訊並匯出雙語報告。用[雙訊號比較](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=compare#analysis)對照兩次量測。 |
| 對齊多種訊號 | 開啟[腦心連動](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=link#research)，按「模擬三訊號」試看 EEG、PPG 和 ECG。用[事件反應](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=events#analysis)比較事件前後的脈率。 |
| 檢查演算法 | 載入 [BIDMC 配對範例](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=quality&sample=BIDMC01&paired=1#methods)，或在[批次比較](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=batch#research)批次比對自己的參考訊號。 |

更多工具包括[多部位同步](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#sync)、[王唯工諧波分析](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#harmonics)、[PaPaGei-S 特徵](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=papagei#methods)與[即時色差](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#live)。

## 7.0 比較能回答什麼？

[開啟跨相機比較](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=trial#research)，切換拍攝視角、運動前後或對照演算法。每根長條都有同一個分母，包含誤差在 5 BPM 內、誤差超過 5 BPM 和未回報三類。

在 MCD-rPPG **臉部影片**的 16 位保留受試者中，14 人有合格的接觸式 PPG 參考。共 288 個 10 秒窗，其中 223 窗可評估。

| 方法 | 誤差 ≤5 | 誤差 >5 | 未回報 | 回報率 | 回報時 MAE |
| --- | ---: | ---: | ---: | ---: | ---: |
| 6.0 全片把關 | 7 | 2 | 214 | 4.0% | 9.41 BPM |
| 合併 RGB | 23 | 11 | 189 | 15.2% | 7.67 BPM |
| 7.0 空間共識 | 21 | 9 | 193 | 13.5% | 8.16 BPM |

**一般量測沿用 6.0。** 7.0 多命中 14 窗，也多了 7 次超標。如果超標一次的代價為拒判的四倍，平均代價從 0.996 升至 1.027，未通過預先設定的條件。和合併 RGB 的對照相比，尚無證據顯示空間共識提高命中率。

<details>
<summary>展開研究頁截圖</summary>

[![7.0 的跨相機比較、受試者區間和拒判原因](docs/PalmPulse-7-Study.webp)](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=trial#research)

</details>

在「本機批次」選取同次拍攝的 `A.mp4` 和 `A.ref.csv` 即可比較自己的影片。支援 ECG、R 峰、心率或接觸式 PPG。匯出逐窗 CSV 前請檢查匿名代碼。「操作測試」可自願記錄三個任務的完成時間與難易度。[實驗設計、資料授權、重現步驟與限制](research/VALIDATION7.md)

## 公開資料驗證

**非接觸式手掌影片的脈率誤差仍待驗證。** 下列兩組公開資料都來自接觸式量測。每個片段長 10 秒，平均絕對誤差（MAE）只計算有回報脈率的片段。

| 資料與方法 | 參考值 | 回報片段 / 可評估片段 | 回報率 | MAE |
| --- | --- | ---: | ---: | ---: |
| BIDMC 監視器 PPG · 逐拍法 | ECG 自動偵測 | 2,280 / 2,537 | 89.9% | 0.724 BPM |
| BIDMC 監視器 PPG · 頻譜複核 | ECG 自動偵測 | 1,908 / 2,537 | 75.2% | 0.453 BPM |
| BUT PPG 手指與耳部 RGB · 門檻 0.70 | 資料集發布的心率 | 95 / 1,176 | 8.1% | 3.62 BPM |

**選哪些片段會改變比較結果。** 若只看 BIDMC 兩種方法都回報的 1,898 段，逐拍法的 MAE 為 0.396 BPM，頻譜複核為 0.453 BPM。想看調低門檻會多回報多少片段，可開啟 [BUT PPG 門檻試算](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=policy#research)。

[資料來源與重現步驟](research/FIELD.md) · [BIDMC 比較設計](research/STUDIO.md) · [BUT PPG 參考值與誤差](research/RGB.md)

## 在本機執行

安裝 Node.js 20 以上版本和 Python 3，執行以下指令後在瀏覽器開啟 `http://127.0.0.1:8080/`。

```sh
git clone https://github.com/ChiShengChen/PalmPulse.git
cd PalmPulse
npm start
```

- **單檔離線版**　在專案根目錄執行 `npm run build:offline`，直接開啟 `build/PalmPulse-Offline.html`。
- **離線範例**　[對齊 EEG、脈波和 ECG，再比較兩部裝置](docs/guide.md#用離線套件重現-60-範例)。
- **批次分析**　依照 [Python / OpenCV 指南](offline/README.md#opencv-批次版)安裝相依套件，再處理影片或整個資料夾。
- **回歸測試**　安裝支援 libx264 的 FFmpeg 後執行 `npm test`。其他瀏覽器與 Python 測試見[重現測試](docs/guide.md#重現測試)。
