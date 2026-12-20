[← 返回首頁](../README.md) · [English guide](guide.en.md) · [開啟線上版](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant)

# PalmPulse 7.0 使用指南

在首頁按「驗證 7.0」，或[直接開啟比較頁](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=trial#research)。先選對照演算法，再切換視角。長條中灰色代表未回報。按「本機批次」可下載 manifest.csv 範本，配對自己的影片和同步參考，再匯出逐窗 CSV。按「操作測試」可在示範模式練習找光線干擾、峰值編輯和相機篩選。只有選擇評分或記錄中止才會存下計時結果。[資料與限制](../research/VALIDATION7.md)

[操作入口](#60-操作入口) · [指尖](#手機指尖量測) · [諧波](#王唯工諧波分析) · [ECG 與 PPG](#ppg-波形比較與圖解) · [同步比較](#多部位同步比較) · [訊號分析](#生醫訊號分析) · [離線](#離線單機版) · [測試](#重現測試) · [原始碼](#原始碼)

在手機或桌機的瀏覽器中，從影片中指定的皮膚區域估計脈動主頻，同步比較原始影像、相對色度疊圖與五區合成波形。開啟相機即可即時查看兩處皮膚的泛紅和暗度波形，也可匯入單張照片或影片。單檔版在瀏覽器內運算，另提供 Python + OpenCV 批次版。兩版都在本機分析，不用上傳影像。

**預設畫面為模擬範例。** 下方截圖來自實際執行的 App。手掌示範圖由 AI 生成，74 BPM、色彩分布和波形均為合成資料。開啟相機或匯入檔案後才會分析自己的影像。

## 6.0 操作入口

[掌面與時空圖](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#explore) · [峰值校閱](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=edit#analysis) · [雙訊號](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=compare#analysis) · [自訂圖表](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=layout#analysis) · [複雜度](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=complex#analysis)

[實驗流程](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=experiment#research) · [事件反應](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=events#analysis) · [門檻試算](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=policy#research) · [腦心連動](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=link#research) · [跨裝置驗證](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=batch#research) · [個人紀錄](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#records)

![PalmPulse 6.0 合成掌面上的 16×16 網格、路徑和小波相干](PalmPulse-6-Field.jpg)

1. **拍攝**　選「智慧拍攝」，保持一圈背景。可開啟「穩定即停」，最快 16 秒，未達標會繼續到所選上限。分段重拍保留為獨立量測。
2. **探索**　拖曳 3D 表面改變視角，在右側掌面從 A 拉到 B。同步回放、原圖、平均波形與時空圖共用時間軸。光流表示影像位移，輪廓尖點是幾何估計。
3. **分析**　校閱、補峰、排除雜訊，或把兩次量測並排。自訂波形排列與秒數，可儲存偏好。點「雙語報告」產生含圖表的單檔 HTML。
4. **研究**　測試不同拒判門檻與誤差代價，對照同步 EEG、ECG、PPG，或用 manifest.csv 檢查不同受試者與裝置。個人管制圖以每次量測之前的紀錄回測。

[方法、批次格式、實測分母與重跑步驟](../research/FIELD.md) · 公開驗證使用接觸式 BUT PPG 與 BIDMC。非接觸真人掌面精度尚未確立。

## 從手掌分區追到單一心搏

[五區地圖](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#explore) · [逐拍瀑布圖](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=waterfall#analysis) · [AI 模型](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&sample=BUT-finger-0#research) · [公開驗證](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=validation#research) · [實驗流程](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=experiment#research) · [個人基準](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#records)

![PalmPulse 5.0 模擬手掌分區與局部波形](PalmPulse-5-Map.jpg)

先在「探索」點選 10–20 秒的左上區，再看 20–30 秒。第一段只有局部不一致，第二段則是全畫面亮度干擾。可比較背景、分區波形、相位和移除單區後的估計。用相機實測時，預覽會提示曝光、取樣範圍和位移。穩定後自動錄影預設關閉。

「分析」與「研究」共用選取的心搏，可對照熱圖、瀑布圖、PCA / UMAP、諧波、相位和相似矩陣。研究頁可比對神經 HHSA、神經 ICA、自編碼器與 PaPaGei-S，亦可設計計時流程、標記事件、批次配對參考資料和匯出 SVG、PDF、CSV 或 JSON。「我的紀錄」可按裝置、左右手和情境檢查 7、30、90 天內的波形變化。

**公開資料的驗證範圍**　在 BIDMC 的 424 分鐘監視器訊號中，逐拍法和頻譜複核各自通過 2,280 與 1,908 窗。只比較共同通過的 1,898 窗時，平均絕對誤差分別為 0.396 和 0.453 BPM。BUT 的手機接觸式 RGB 複核在 0.70 門檻僅通過 95 / 1,176 窗。兩組結果都不能推算非接觸手掌影片的準確度。[實驗設定、資料授權和重現步驟](../research/STUDIO.md)

## 逐段找出手掌影片中可用的脈波

[手指波形與 ECG 標記](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=quality&sample=BUT-finger-0&paired=1#methods) · [監視器分段範例](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=quality&sample=BIDMC01&paired=1#methods) · [RGB 實測](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=rgb#methods) · [重現實驗](../research/RGB.md)

匯入手掌影片，展開分段檢查，點選任一完整的 10 秒片段，就會跳回該段中點。可查看五區 POS 脈率、未通過的原因及與同步參考值的差異，並匯出 CSV。若整段影片未通過，所有分段脈率都會隱藏。

接觸式指尖量測另提供紅、綠、藍三色複核。用相同的 0.70 門檻，手指與耳部留出組從原本紅光通過 42 段，增加至 **95／1,176 段**。兩種方法都通過的 40 段，誤差沒有明確改善。這組結果尚不能證明手掌影片的準確度。可先用七筆內建範例，免開相機。

<img src="PalmPulse-RGB.png" width="30%" alt="RGB 波形與心電標記"> <img src="PalmPulse-Paired.png" width="30%" alt="同步配對誤差"> <img src="PalmPulse-Monitor.png" width="30%" alt="BIDMC 一分鐘的六段訊號">

## 從脈波看訊號品質、調變和個人變化

[**開啟研究工作台**](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=quality#methods) · [跨資料集實測](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=bench#methods) · [同步與標註](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=reference#methods) · [操作、授權與重現](../research/WORKSPACE.md)

<img src="PalmPulse-Reconstruction.png" width="30%" alt="合成雙峰波的 Neural HHSA 重建與瞬時頻率"> <img src="PalmPulse-Dynamics.png" width="30%" alt="合成 512 拍距的 Poincaré 與遞迴圖"> <img src="PalmPulse-Transfer.png" width="30%" alt="BUT PPG 保留組的品質門檻、通過率和誤差">

先選訊號，再看原始與濾波波形、穩定切跡和反射峰。試試 [HHSA 與 Morlet 重建](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=modulation&sample=double#methods)。在[非線性動力學](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=dynamics#methods)按「合成 512 拍距」，可看 Poincaré、RQA、多尺度熵、DFA 與分形分析。也可匯入自己的連續拍距。

- **手機與離線**　首頁按「安裝與離線」，等儲存完成再加入主畫面。也可用單檔版。指尖的十秒品質複核獨立於主要脈率讀值。照片支援同畫面雙點中性色卡校正，結果僅供比較相對色差。
- **個人紀錄**　手動儲存後，可按裝置和情境篩選 7、30 或 90 天的紀錄，比較最相似的單拍和諧波雷達圖。整合報告支援列印、PDF 與 JSON。
- **把脈研究**　可匯入同步 ECG、R 峰、參考脈率或橈動脈壓力。多位評閱者可獨立記錄寸關尺與按壓層級，再合併標註計算一致率及 Cohen κ。手機未量得實際按壓負載，無法依此診斷或推定臟腑狀態。

**手機資料的限制**　BUT PPG 手機波形共 3,888 段，排除 48 段格式異常。原版紅光模型在 0.70 門檻下通過 **42／1,176 段（3.6%）**，通過片段平均絕對誤差 **4.40 BPM**。本實驗使用已擷取的波形，沒有測試本 App 在個別手機的完整相機流程。另有 BIDMC、PPG-DaLiA 和 WESAD 實測。CapnoBase、PulseDB、PURE、UBFC 目前提供格式轉換與測試範例。

## 看同一分鐘裡，哪些脈波最相似

[開啟 PaPaGei-S](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant&view=papagei#methods)，選 BIDMC01 的「20–30」秒。左側顯示波形和最接近的另一筆紀錄，熱圖會框出對應的一列。每十秒有 512 個特徵，可下載 CSV 或 JSON。相似度只描述特徵方向，沒有疾病或體質的判讀意義。

三筆內建範例已算好。要分析自己的指尖量測或 PPG 檔案，請從[作者的 Zenodo](https://zenodo.org/records/13983110) 取得 `papagei_s.pt`，按「載入本機權重」。網頁和離線單檔都會先比對 SHA-256，再於裝置上運算。權重另行提供，無須安裝 Python。

**哪種方法估心率最準？** 在 46 個受試者 ID 的 396 段配對資料上，將監護器 PPG 降至 30 Hz 後，逐人等權的平均絕對誤差為直接偵測脈峰 **0.79 BPM**、Welch 頻譜加嶺迴歸 **3.59 BPM**、PaPaGei-S 加嶺迴歸 **6.10 BPM**。因此逐拍脈率沿用直接偵測。下方可切換取樣率與呼吸次數，比較 30 Hz 的十種方法與 125 Hz 的六種方法。30 Hz 下 Morlet 的誤差為 3.07 BPM，與 Welch 的配對差異區間涵蓋零。[完整方法、重現和限制](../research/MODEL.md)

<img src="PalmPulse-Foundation.png" width="870" alt="PaPaGei-S 的十秒波形、特徵熱圖和跨受試者比較">

## 在同一段脈波上比較方法

[開啟脈波方法比較](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#methods) 後，選「合成雙峰波」看完整的 O、S、N、D 與二階導數 a–e。換成 BIDMC01–03 或自己的量測，就能看到哪些特徵仍可辨識。切換分頁會保留同一份輸入，所有分析都能離線執行。

<img src="PalmPulse-Methods.png" width="870" alt="合成雙峰波的形態標記、可用拍數及二階導數">

| 分頁 | 比較內容 |
| --- | --- |
| 脈波形態 | 起點、收縮峰、切跡、舒張峰、半高寬、RI、選填身高的 SI、面積、APG 比值與拍間變化 |
| 波形分解 | 以奇數拍擬合 Fourier、雙高斯、三高斯與三 Gamma 模型。點選模型，對照偶數拍與分量疊圖 |
| 取樣比較 | 對原始訊號抗混疊後降採樣，對照 125、60、30、15 Hz 與完整 BIDMC 統計 |
| 諧波與呼吸 | 王氏 Cₙ、WCV、相對相位、振幅比、能量、熵、雙相干與呼吸調變 |
| 特徵與分群 | HHSA 與學習式 HHSA、RGB 的兩種 ICA、Haar 散射與對比學習近鄰、UMAP 和分群 |
| PaPaGei-S | 逐段特徵、餘弦近鄰、按人留出的心率與呼吸測試、配對信賴區間 |
| 脈象與趨勢 | 傳統詞彙只供研究假說對照。按壓層級需有負載資料。可手動儲存、匯出或刪除本機摘要 |

**完整資料實測**　53 筆紀錄共 424 段，125 Hz 有 396 段符合本頁品質條件，其中 341 段以五階 Fourier 的保留拍誤差最低。降至 30 Hz 時有 396 段可評估，逐紀錄等權的脈率 MAE 為 0.7425 BPM，上升時間相對原取樣率的 MAE 為 8.65 ms。這是監護器接觸式 PPG 的降採樣結果，未驗證手機準確度。下方舊版訊號分析另有獨立流程，納入條件與統計方式不同。

**小型資料集**　取自 [PhysioNet BIDMC 1.0.0](https://physionet.org/content/bidmc/1.0.0/)，依 [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/) 使用。前三筆各擷取 60 秒並量化為 12 位元，包含 PPG、阻抗呼吸與參考資訊，合計約 90 KiB。另有五種合成對照。[資料授權、計算定義與重現步驟](../research/DATA.md)

## 手機指尖量測

[開啟指尖量測](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#finger)，或選「多部位脈波」→「指尖量測」。手掌影片顯示「訊號不足」時，判讀卡也提供同一個入口。

1. 用手機瀏覽器開啟網頁，按「開燈並開始量測」，允許相機權限。相機只在按下按鈕後啟動。
2. 指腹輕貼正在使用的後鏡頭，露出旁邊的閃光燈。預覽應整片偏紅。若看得到周圍，換另一顆鏡頭試試。**若感到熱或不適，立即移開手指並停止。**
3. 一般模式下，放鬆手指，維持不動。曝光調整後，最快 8 秒會出現暫估值。系統檢查最近 15 秒的完整訊號，通過才顯示結果。完成、切換畫面或達 30 秒上限時自動關閉相機。可隨時按停止。
4. 量測時可切換 A、B 或 A − B，觀察 EI、MI 波動。完成後可直接切換分析頁，各頁首次開啟會載入這筆指尖資料。若另選了影片或示範，按「載入指尖資料」即可切回。

<img src="PalmPulse-Fingertip.png" width="286" alt="手機版指尖放置圖、開燈量測及環境光選項">

### 同一筆指尖量測可以看什麼

| 功能 | 使用的資料 |
| --- | --- |
| 指尖結果 | 後鏡頭 RGB、脈率與相對脈波、8 × 8 脈動分布回放、本機判讀、脈波經驗對照與手動 S–T 標記 |
| 紅黑色素 | 拖動時間軸檢查 64 × 64 色彩取樣圖，移動 A、B 比較同一時刻的泛紅差與暗度差 |
| 即時色差 | 回顧同一段 EI、MI 與 A − B 波形。調整選區或半徑後，會用保留的色彩樣本重算整段 |
| 王唯工諧波 | 由原始 RGB 逐拍分析基線、振幅比、變異與相位，支援匯入舊版指尖 JSON 和橈動脈壓力 CSV |
| 訊號分析 | 接觸式 PPG、12 秒分窗、逐搏間距、微分、空間分布、頻譜與時頻分析。多色分離需 RGB 曝光合格 |
| 同步比較 | 同一鏡頭左上、右上、左下、右下四區共用時間戳，可比較六組相對波形，無法測量跨部位傳導時間 |
| 波形圖解 | B 軌自動載入指尖波形。A 軌預設為教學示意，可另選 CSV 或已載入的分區資料 |

**要看逐搏變異與呼吸**，請選「環境光 60 秒」。此選項不開燈，相機最多啟用 90 秒。PRV 需要至少 30 秒、足夠的原始幀率及連續有效間期。呼吸估計需要至少 45 秒，且實測基線與其他調變線索相符。兩個模式都不足以計算需 5 分鐘的 LF/HF。

**脈波不穩時**，如果到達時間上限，仍有達到所選時長的連續取樣和可用色彩，系統會保留色差供檢查。手動取消或中途離開仍會清除未完成的量測。

**紅光過曝時**，相機仍可能從綠色通道取得脈波，此時無效的色素讀值會顯示「—」。可試用穩定環境光。取樣區 A、B 預設在鏡頭中央裁切區的左側、右側。色彩取樣約每秒 10 次，沿用原本的曝光及有效像素檢查，關閉一般膚色篩選。EI 和 MI 只適合觀察同次量測的相對光學變化，無法換算血紅素或黑色素濃度。可參考[手機色素成像與照明研究](https://pubmed.ncbi.nlm.nih.gov/26405818/)。

以下為 81 BPM 合成相機串流的操作截圖，並未使用真人資料。

<img src="PalmPulse-Finger-Trends.png" width="242" alt="指尖即時泛紅與暗度指數曲線和分區選擇"> <img src="PalmPulse-Finger-Review.png" width="242" alt="同一次量測的色差回顧和匯出"> <img src="PalmPulse-Finger-Map.png" width="242" alt="指尖色彩樣本的 A、B 取樣位置與相對色差圖">

若瀏覽器不支援常亮補光燈，可在明亮、穩定的光線下選「改用環境光」。部分手機可在停止後改選鏡頭。嵌入式瀏覽器或本機檔案若限制相機，請用手機瀏覽器直接開啟上方 HTTPS 連結。

**分析與限制**　指尖模式從鏡頭中央四區的 RGB 亮度取樣，自動排除飽和或過暗的通道，以影格時間戳重取樣至 30 Hz，經 0.68–3.15 Hz 帶通濾波後，在 45–180 BPM 內估計脈率。會檢查頻譜集中度、週期性、前後段與分區一致性。移開手指、劇烈亮度變化或影格中斷會重設連續取樣。相機處理、移動、按壓和閃爍仍可能造成誤差，只有單一可用通道時無法跨通道比對閃爍。未經臨床驗證。

PPG CSV 的欄位為 `time_s,ppg`，可在「波形圖解」重新匯入。色差 CSV 包含 A、B、差值、有效比例與取樣位置。JSON 另記錄 RGB 均值時序、色彩取樣數值、脈波筆記、幀率、通道、補光狀態與品質。色彩圖、分區和波形僅暫存於網頁記憶體，不自動上傳。重測或重整前請匯出需要的資料。重取樣不增加時間解析度。影片選單中的「手指」是非接觸式 rPPG，拍攝時仍要保留背景。

`node tests/contact.mjs` 涵蓋 21 組合成脈率與幀率、通道飽和、干擾及相機關閉流程。`node tests/contact-study.mjs` 驗證色差、分區同步、訊號分析、過曝與長時量測門檻。建置單檔網頁後，另可用裝有 Playwright 與 Chromium 的 Python 執行 `python tests/contact_browser.py` 檢查 81 BPM 合成影像串流及模擬補光燈。測試未涵蓋實際手機硬體或真人準確度。

參考 [Google Fit 指尖放置指引](https://support.google.com/fit/answer/10477667?hl=zh-Hant)、[手機 PPG 色彩通道與取樣區研究](https://pmc.ncbi.nlm.nih.gov/articles/PMC5677398/) 和 [W3C 補光燈規格](https://www.w3.org/TR/image-capture/)。

## 王唯工諧波分析

[開啟分析頁](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#harmonics)。完成指尖量測後選「王唯工諧波」。要重算先前的資料，選「匯入資料」並載入指尖量測頁存下的 JSON。點選任一階可以看逐拍振幅比，拖曳滑桿可對照單一諧波與合成波形。下圖是 75 BPM 的合成壓力示範。

<img src="PalmPulse-Harmonics.png" width="870" alt="王唯工諧波分析，左側顯示振幅比與變異，右側顯示第三階的逐拍變化與單拍重建">

**這項功能能分析脈波形狀。** [Chang 與王唯工的研究（2015）](https://doi.org/10.3109/03091902.2015.1016190)使用壓力感測器。手機取樣的基線是相機亮度，受光源、曝光、按壓及影像處理影響。光學比值不能直接套用壓力波參考值，也無法重現寸、關、尺或浮、中、沉的觸診。經絡名稱僅供理解理論，不能用來判定臟腑功能、虛實或疾病。

| 輸入 | 分析方式 |
| --- | --- |
| 指尖量測或 2.7 起的指尖 JSON | 取通過量測檢查的通道，從逐幀 RGB 均值重算。保留正值基線，只反轉亮度波動。濾波後的 PPG CSV 缺少原始基線 |
| 多部位影片 | 從影片頁進入。至少三個固定分區在全片持續可用，綠色通道主頻需與原 rPPG 吻合。使用近似逐格定位的影片不計算 |
| 橈動脈壓力 CSV | 欄名 `time_s,pressure_mmhg`，秒數遞增，須有未去基線的正值壓力。感測器校正由資料提供者確認 |

輸入長度 8–120 秒，取樣率 12–1000 Hz，匯入上限 8 MB。使用濾波脈峰劃分完整拍，在**原始時間戳**上同時擬合直流、餘弦和正弦項。C0 欄顯示各拍基線 A0 的平均。C1 是基頻，每拍一次，C2 每拍兩次，依此類推。

- Cn 的百分比為每拍 An/A0 的平均乘 100。WCV 是這些比值的樣本標準差除以平均值，再乘 100。
- 相位以拍首為零，採 `cos(2πnt/T − Pn)`。畫面採圓形平均與圓形標準差，避免跨過 ±180° 時跳變。匯出另含算術平均。時戳近似時隱藏相位與單拍重建。
- 每個諧波週期至少 3 個真實樣本，另檢查局部最大間隔。至少 5 拍、整段時間和候選拍數各涵蓋六成，各階也要至少 5 拍且涵蓋六成有效拍。以 30 Hz、75 BPM 的規則取樣為例，最高可顯示到 C8。高階仍可能受混疊與雜訊影響。這些門檻與 WCV 達 50% 的提醒是本工具的工程設定。
- 預設依[綜述表一](https://pmc.ncbi.nlm.nih.gov/articles/PMC10927382/)列 C0 心包、C1 肝、C2 腎、C3 脾、C4 肺、C5 胃、C6 膽、C7 膀胱、C8 大腸、C9 三焦、C10 小腸、C11 心。[早期研究](https://www.mohw.gov.tw/dl-29472-310bb4cc-55ed-40e0-84dc-4e0dca703485.html#page=7)列 C0 心，未列 C11。切換或隱藏標籤不影響計算。另見[諧波和相位算法](https://doi.org/10.55578/joaims.230308.001)與[周邊光學脈波研究](https://pubmed.ncbi.nlm.nih.gov/34945735/)。

**匯出與重現**　指尖 JSON 會保留原始通道與諧波結果。訊號分析頁的 JSON 包含所選區間的諧波。諧波頁的 CSV／JSON 僅匯出整段分析結果。可用 `node offline/harmonics.mjs --demo` 或 `node offline/harmonics.mjs fingertip.json --csv` 在離線環境重算。執行 `node tests/harmonics.mjs` 驗證已知諧波、取樣限制與舊檔重算。

## 中英文切換

點右上角 **English** 或 **繁中** 即可切換各分頁、教學圖解、使用說明、品質提示及匯出報告。切換時會保留目前的影片、選區和手動標記。網址指定的語言優先，其次是上次手動選擇的語言，再來是瀏覽器語言。瀏覽器限制本機儲存時，仍可在當次使用中切換。

[英文版手機截圖](guide.en.md#english-mobile-preview) · [英文操作手冊](../offline/README.en.md) · [英文研究方法與驗證](../research/README.en.md) · [英文字幕教學影片](PalmPulse-Guide.en.mp4?raw=true)

OpenCV 批次版預設為繁體中文，加上 `--lang en` 即可產生英文說明與報告。數值、狀態代碼與 CSV 欄位名稱在兩種語言中保持一致。

## 操作示範

這段教學影片使用 2.4 版介面。最新操作可看 [6.0 動態示範](../README.md)或直接[開啟五區地圖](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#explore)。

[![PalmPulse 操作錄影，從匯入合成手掌影片、框選取樣區、回放脈波與手動量距，到 A／B 波形比較、PQRST 圖解與 CSV 匯出](PalmPulse-V2.4-Guide.webp)](PalmPulse-V2.4-Guide.mp4?raw=true)

[下載完整 MP4](PalmPulse-V2.4-Guide.mp4?raw=true)（58 秒，繁中字幕，含章節） · [下載示範用的合成手掌影片](Synthetic-74BPM.mp4?raw=true)（15 秒）

要跟著操作，請開啟[多部位脈波](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#pulse)，按「匯入並框選」載入 `Synthetic-74BPM.mp4`，選「手掌」後調整綠框，再按「開始分析」。本次示範估得 **74 BPM**，只用來驗證合成訊號的分析流程。

| 影片時間 | 操作 |
| --- | --- |
| 00:00 | 匯入影片，拖曳取樣框 |
| 00:10 | 檢查訊號品質，播放疊圖，點波峰查看對應影格 |
| 00:22 | 在「脈波對照」手動標記 S、T 並讀取時間差 |
| 00:29 | 比較單拍形狀，切到連續 4 秒查看節奏 |
| 00:39 | 點選 ECG 的 P、Q、R、S、T，對照 PPG 收縮峰與 PAT 示意 |
| 00:53 | 匯出目前的 A／B 波形與來源資訊為 CSV |

## PPG 波形比較與圖解

開啟[波形圖解](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#ppg)。點選字母可對照兩種訊號，選擇 **PR、QRS、ST、QT、R–R、PAT** 則會標亮對應區間。所有教學標記均使用合成曲線，時間比例供示意。相機、影片和 CSV 不會產生心電圖。

![上軌 PQRST 與下軌 OSND 互動標示，選取心電圖 ST 段](PalmPulse-V2.4-PQRST.jpg)

| 訊號 | 圖上標記 | 如何區分 |
| --- | --- | --- |
| ECG 心電圖 | P、Q、R、S、T | P 代表心房去極化，QRS 反映心室去極化，T 反映心室再極化。S 在 R 波後向下。ST 段由 QRS 結束的 J 點延伸到 T 波起點。 |
| PPG 光學脈波 | O、S、N、D | O 為起點、S 為收縮峰、N 為重搏切跡、D 為舒張峰。實際波形可能缺少清楚的切跡或次峰。 |
| 跨訊號示意 | PAT | 此處由 ECG 的 R 峰量到周邊 PPG 的 O 點，包含射血前期。實測需要時間同步的心電與光學資料。 |

筆記的手動 S–T 量距仍保留在「脈波對照」。原儀器定義待確認，圖解不會替原筆記指定起訖點或風險等級。

### 比較兩條波形

![同樣 75 BPM 的合成脈波經過濾波後，主峰和切跡外觀改變](PalmPulse-V2.4-Compare.jpg)

- 選「比較波形」切到 A／B 疊圖。可比較四組教學範例、單區影片、同步比較所選區間的各部位，以及兩份接觸式 PPG CSV。下載的合成範例由 `ppg_demo` 欄位標示。自備檔案請用 `time_s,ppg` 或 `time_ms,ppg`，規格見[單機版操作說明](../offline/README.md)。
- 「單拍」將通過檢查的各拍分別縮放到 201 點，顯示振幅中位數曲線。點選 O、S、N、D 或拖曳游標比較振幅。標記只會放在教學用的「雙峰示意」。可以比較主峰位置、半高寬和皮爾森相關係數。波形相關度沒有診斷分級。
- 「連續 4 秒」保留各自節奏，橫軸從各自紀錄起算。按「脈率變快」可看見同一種脈形在 4 秒內分別出現 5 拍與 8 拍，換成單拍後形狀重合。兩個模式都能匯出目前曲線與來源資訊。獨立錄製的資料無法推算相對延遲。
- 「濾波前後」將 75 BPM 示意輸入實際 0.68–3.15 Hz 濾波器。從各自波谷起算，單拍主峰位置為 20% 與 30%。這是濾波與重新分拍後的形狀差異。請勿把這個差值解讀成傳遞時間。

<details>
<summary>手機畫面、分拍方法與參考資料</summary>

<img src="PalmPulse-V2.4-Mobile.jpg" width="350" alt="手機版選取 PPG 的 S 點，顯示收縮峰說明">

影片沿用通過品質檢查的相對 POS 波形。CSV 按時間重採樣至均勻網格，以帶通訊號估主頻並尋找候選脈峰，在未帶通的輸入中取相鄰峰間最低點作為分拍邊界。只採用前後間期皆通過既有檢查、長度達 6 個取樣間隔且與預期週期偏差不超過 35% 的候選拍，另排除振幅過小的拍。各拍縮放至 0–1 後取中位數模板，以相關係數至少 0.7、留存至少 60% 且達 5 拍為顯示條件。這些是程式的經驗門檻。圖表插值不會提高時間解析度。

執行 `node tests/ppg.mjs` 可複驗標記與區間端點、濾波、取樣率、輸入錯誤、同步部位、品質拒判和 CSV。合成 CSV 的 15 秒示例在瀏覽器與 Node.js 都讀出 75 BPM 並採用 17 拍。測試不代表真人量測準確度。

讀圖依據包含 [MSD Manual 的 ECG 基礎](https://www.merckmanuals.com/professional/cardiovascular-disorders/cardiovascular-tests-and-procedures/electrocardiography)、[PPGFeat 的 O/S/N/D 定義](https://doi.org/10.3389/fbioe.2023.1199604)、[pyPPG 的光學特徵點](https://doi.org/10.1088/1361-6579/ad33a2)、[VascAgeNet 的 PAT 說明](https://doi.org/10.1152/ajpheart.00392.2021) 及[接觸式與相機 PPG 的差別](https://doi.org/10.3390/s21175910)。

</details>

## 多部位同步比較

![同步比較畫面，三路合成波形與配對表](PalmPulse-V2.3-Sync.jpg)

開啟[同步比較](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#sync)，從同一支影片或同一個鏡頭擷取 **2 到 4 個不重疊的部位**。每個位置分別估計脈率與品質，最多同時比較六組配對。

1. 匯入影片、沿用單區頁的原片或開啟即時相機。拍攝時把要比較的部位放在同一畫面，固定姿勢，保留穩定背景。建議 30 fps 以上、20 至 30 秒。
2. 選擇區數，拖曳 A 至 D 到不同部位，手動指定名稱。標籤僅供記錄。從空白處拖曳可重畫，框太小或重疊時會提示調整。
3. 在共同時間軸疊合或分軌檢視各路波形，切換基準查看延遲方向。箭頭右側較晚時為正。影片可選全片或 12 秒窗。即時相機每約 2 秒更新近 12 秒，停止後可匯出最後一窗。
4. 比較共同主頻、相位差、互相關延遲、平方相干性、鎖相值與相關峰值。匯出目前區間的完整 JSON、配對 CSV 或波形 CSV。批次版可重複指定 `--sync-roi SITE X Y W H`，另有分窗 CSV 與獨立 HTML 報告。詳見[離線操作](../offline/README.md)。

**測試結果**　將 75 BPM 注入同一支 H.264 影片中的三個色塊，分別偏移 0、2、3 格。以下為一組測試，原始片每秒 30 格，皆非真人量測。

| 比較方向 | 注入延遲 | OpenCV 與 Node | Chrome 影格時間戳 |
| --- | ---: | ---: | ---: |
| A → B | 2 格 | 66.7 ms | 67.3 ms |
| A → C | 3 格 | 100.0 ms | 100.9 ms |
| B → C | 1 格 | 33.3 ms | 33.6 ms |

OpenCV 和 Node 使用 450 格，這次 Chrome 取得 444 個不同影格，平均 29.73 Hz。整格延遲均與輸入一致。當時間戳為估算或取樣率不足時不報毫秒值。共同光源、動作或感測器逐行曝光都可能改變結果。相對延遲僅描述影像波形，不能據此推算生理傳遞時間、血壓或疾病。詳見[方法、測試與限制](../research/README.md)。

<details>
<summary>查看合成影片實測與手機版分軌截圖</summary>

![三區測試片在瀏覽器解碼後的樣本數與比較結果](PalmPulse-V2.3-Decoded.jpg)

<img src="PalmPulse-V2.3-Mobile.jpg" width="360" alt="手機寬度的分軌波形">

</details>

## 選擇脈波取樣部位

可選 **手掌、額頭、臉頰、手指、手腕、前臂、小腿**，或直接使用 **自由框選**。預設「自動選區」在整張畫面找主要膚色區塊。若臉和手同時入鏡，請自行框選。部位選單提供初始框與拍攝指引，實際位置由使用者確認。

1. 在「多部位脈波」或「訊號分析」選取樣部位，按「匯入並框選」。也可開啟相機，在錄影前調整畫面上的取樣框。
2. 在框內拖曳移動，從框外拖曳重畫，或用滑桿調整寬高。選框在原片的寬與高各須至少 32 像素。圈選額頭時避開眉毛和髮際，臉頰避開眼口。使用非接觸式手指影片時請靠近鏡頭，保留一些背景。
3. 「多部位脈波」每次分析一個固定範圍。按「調整選區」可用同一支影片改量另一部位。重算會替換原有分析與手動標記，請先匯出。JSON 的 `target` 和波形、研究 CSV 的部位與座標欄可用來重現選區。
4. 在「即時色差」開啟相機或影片後，按「脈波 · 自動選區」調整。更換脈波框後重新累積 12 秒的脈波資料，互相獨立的 A、B 圈繼續用於色差。OpenCV 版可用 `--site forehead --pulse-roi .32 .17 .36 .16` 指定部位與位置，見[離線說明](../offline/README.md)。

<img src="PalmPulse-V2.2-Mobile.jpg" width="270" alt="手機尺寸下在合成手掌上框選手指"> <img src="PalmPulse-V2.2-ROI.jpg" width="480" alt="在有兩個不同脈率的合成片中框選左半部">

![同一支測試片換到右側後，只有右側疊色，脈率為 108 BPM](PalmPulse-V2.2-Result.jpg)

**如何驗證取樣位置**　套件的 `Synthetic-Regions.mp4` 左右各有一個合成色塊。框左側得到 72 BPM，改框右側得到 108 BPM。這個測試檢查程式有沒有取到指定的位置。小選區可能無法穩定估計脈率，各部位尚未完成真人同步驗證。含有臉部的報告與影片請妥善保存。

## 脈波經驗對照與 S–T 時間尺

![手動標記兩個光學波形樣本，顯示相隔 400 毫秒](PalmPulse-V2.1-ST.jpg)

圖中使用 30 Hz 合成波形。手動點選 0.967 秒與 1.367 秒，相隔 12 格，約 400 毫秒。圖中的點位只示範時間尺操作，未對應原儀器的 S、T 定義。

1. 在「多部位脈波」按「脈波對照」查看全片。若要分析特定區間，請到「訊號分析」的「訊號總覽」或「逐搏與呼吸」選取時段。
2. 用滑桿移到一拍脈波，在濾波後的曲線上依序點 S 和右側的 T。也可用左右鍵移動、Enter 標記。時間尺顯示兩個時間戳、相隔毫秒數及每格時間。按「重設」可重選。
3. 用「匯出卡片」儲存 JSON。訊號分析另有「經驗對照 CSV」。全片和分析區間各自保留一對標記。換片或重新計算前請先匯出。

卡片顯示脈率與筆記參考值 86 BPM 的差，僅在大於 100 BPM 時標示超過。訊號不足時不比較。原筆記的 S–T 300／400／500 與 RR > 10 缺少儀器定義與單位，保留待確認。手動量距不會自動分級。光學脈峰間距另列，無法據此判斷心電圖或疾病風險。

<details>
<summary>查看整頁與手機寬度的實際截圖</summary>

![手掌脈動全片示範](PalmPulse-V2.1-Card.jpg)

<img src="PalmPulse-V2.1-Mobile.jpg" width="366" alt="訊號分析頁的脈波經驗對照與手動標記">

</details>

## 生醫訊號分析

![訊號總覽與合成脈動](PalmPulse-V2-Overview.jpg)

開啟[訊號分析](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#lab)。先用 75 秒示範查看各圖，再從同一頁錄影或匯入影片。相機與即時色差頁都能每 2 秒更新最近 12 秒的脈率及品質。完整圖表在影片分析後產生。

| 分頁 | 可查看的結果 |
| --- | --- |
| 訊號總覽 | 脈動波形、窗主頻中位數、SQI、時間趨勢、未校準的模型區間與有效窗比例 |
| 空間分布 | 綠色 AC/DC、色度振幅、相干性、相位、PLV、延遲、振幅變異、主頻能量比、亮度變化和區域矩陣 |
| 頻譜與時頻 | FFT、Welch、STFT、Morlet 小波、SST、HHT、雙層與學習式 HHSA、各層 IMF |
| 逐搏與呼吸 | 脈峰、一二階微分、光學 PRV、Poincaré、樣本熵、DFA、LF 與 HF、呼吸線索一致性 |
| 訊號分離 | POS、CHROM、PCA、FastICA、Neural ICA、NMF、NLMS、自監督圖卷積與鄰區基準 |
| 品質與驗證 | 各分析窗的結果與拒判原因、BIDMC 接觸式 PPG 基準與 318 個半合成影像案例 |

建議以 30 fps 錄製 90 秒，以便檢查逐搏與呼吸。LF、HF 需要至少 5 分鐘有效間期。15 Hz 定位重取樣時會關閉 PRV。各頁可下載 JSON、五類 CSV 或圖表 PNG。分析在本機 Worker 中執行，無法建立 Worker 時切回主執行緒。

**驗證範圍**　BIDMC 接觸式 PPG 的 424 個一分鐘片段中，391 段可估脈率，條件 MAE 為 0.68 BPM。呼吸估計只通過 209 段。一般亮度的半合成測試中，標稱 95% 的模型區間僅涵蓋 70.6% 的參考值。尚未以真人各部位同步錄影驗證，無法據此主張相機準確度。詳見 [方法、實驗與實拍配對工具](../research/README.md)。

![時頻與雙層 HHSA](PalmPulse-V2-Hilbert.jpg)

<details>
<summary>查看空間分布與手機版</summary>

![空間分布](PalmPulse-V2-Maps.jpg)

<img src="PalmPulse-V2-Mobile.jpg" width="340" alt="手機訊號總覽">

</details>

## 離線單機版

![實測單檔版讀取合成影片，五區支持 74 BPM，含本機判讀和匯出](PalmPulse-Offline-Desktop.jpg)

- **單檔網頁**　於本專案根目錄執行 `npm run build:offline`，複製 `build/PalmPulse-Offline.html` 到任一電腦即可開啟。只在建置時需要 Node.js 20 以上。程式、樣式、圖示與示範手掌都在檔內，網路連線由內容安全政策禁止。
- **OpenCV 批次分析**　安裝 `offline/requirements.txt` 後執行 `python offline/palmpulse.py path/to/folder`，即可為每個檔案建立繁中或英文報告、圖、CSV 和 JSON。加上 `--research` 可在裝有 Node.js 20 以上版本的工作站重用網頁分析核心，`--track` 可啟動 A、B 色差圈平移追蹤。詳見 [使用方法與判讀原理](../offline/README.md)。
- **完整套件**　於根目錄執行 `python offline/package.py`，以 Node.js、FFmpeg、NumPy 和 OpenCV 產生 `build/PalmPulse-Standalone.zip`。包含單檔網頁、Python 程式、四段合成影片和三組雙語對照報告。
- **判讀文字**　顯示五區中支持主頻的區數、前後段頻率或拒絕原因。照片顯示兩區相對色差。即時色差的摘要比較時間窗最前與最後各 20% 樣本的中位數，遇到資料不足、明顯中斷或受光差距過大會提示檢查。判讀由固定演算法與中文規則產生，可匯出文字和 JSON。

### 用離線套件重現 6.0 範例

解壓縮 `build/PalmPulse-Standalone.zip`，開啟其中的 `PalmPulse-Offline.html`。以下兩組資料都是合成訊號，檔案路徑從解壓縮後的資料夾算起。

1. **對齊事件**　在「研究 → 腦心連動」載入 `samples/Linked/Simulated-EEG-Pulse-ECG.csv`，再按「事件 CSV / TSV」選擇同資料夾的 `events.csv`。在第 5 秒找到 `DEMO A`，對照同一時間的 C3 腦波、脈波和 ECG。
2. **比較裝置**　在「研究 → 批次比較」一次選取 `samples/DeviceDemo` 內的九個檔案，含 `manifest.csv`。四筆紀錄中，只有 S1 同時使用裝置 A 與 B。留出裝置 A 後，B 的 S1 紀錄也會被排除，只剩 S3 可供比較。

![單檔版匯入合成測試片，顯示 A 區泛紅和暗度隨時間的讀值](PalmPulse-Offline-Trend.jpg)

## 即時色差

![相機模式示範，兩個取樣區、即時泛紅與暗度波形。畫面為模擬訊號](PalmPulse-Live-Desktop.jpg)

在[即時色差](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#live)選「啟動相機」。初始畫面會用合成手掌示範兩條波形。啟動鏡頭或匯入影片後，程式會清空示範資料，直接使用傳入的影格。即時模式不需先錄滿 10 秒，也不會錄影或要求麥克風權限。

1. 固定鏡頭和取樣部位，選擇柔和、穩定的光線。拖曳 A 圈到待測部位，B 圈到受光相似的參考皮膚。也可選 A 或 B 後點畫面，用方向鍵微調。兩區預設固定。勾選「追蹤選區」後可跟隨小幅平移，失去追蹤時色差留空。
2. 選「A 區」或「B 區」查看該區的泛紅指數 EI 和暗度指數 MI。選「A − B」查看同一影格兩區中位數之差 ΔEI、ΔMI。切換原圖、紅斑圖或暗度圖只影響預覽。計算公式與下方照片模式相同。
3. 右側或下方顯示目前讀值與最近 10、30 或 60 秒內的峰谷差，等於有效讀值的最大值減最小值。兩條曲線各有縱軸刻度，切換時間範圍不會清空資料。目標取樣率為每秒 12 次，畫面顯示最近兩秒的實際取樣率。影片依正常播放速度取樣。
4. 先按「匯出 CSV」保存需要的資料，再修改取樣位置、追蹤、半徑、膚色篩選或影像來源。這些變更會重設序列。關閉鏡頭或切換到背景會停止相機並保留最後讀值。重新啟動相機會開新紀錄。重新整理或關閉網頁會清空記憶體。

相機與影片以最長邊 512 像素以內的影格進行分析。任一區少於 24 個有效像素、有效比例低於 60% 或兩區重疊時，兩區差值留空。只有一區失效時，仍可單獨查看另一區。曲線遇到缺值或超過 0.48 秒的間隔會斷開。兩區亮度中位數的比值若超出 ±0.55 級，狀態列會提示陰影干擾。

CSV 保留最近 10 分鐘，最多 7,201 筆。每列含來源、相對秒數、A 與 B 的 EI / MI、兩組差值、品質狀態、有效像素比例、亮度比的二進位對數、正規化選區座標、半徑、膚色篩選及分析解析度。無效值保留空欄。資料只在本機處理。

**讀圖限制**　數值反映影格的 RGB 色彩，取樣部位移動、陰影、自動曝光與白平衡都會改變曲線。請勿把秒級波動當作黑色素或血紅素濃度變化。頁面頂端的脈率來自獨立的五區取樣，與 A、B 圈分開計算。

<img src="PalmPulse-Live-Mobile.jpg" alt="即時色差手機預覽，393 像素寬" width="340">

## 紅黑色素分析

![PalmPulse 照片比較模式，從左到右為原始影像、相對紅斑和相對暗度](PalmPulse-Pigment.jpg)

開啟[紅黑色素](https://chishengchen.github.io/PalmPulse/?lang=zh-Hant#pigment)。可以拍照、匯入皮膚近照，或從已暫停的影片取用目前影格。照片分析只使用這一張圖，與 rPPG 的時間序列估計獨立。上圖示範結果由 AI 生成手掌圖的像素實際計算。

1. 將 A 放在待測位置，B 放在附近受光相似的參考皮膚。可拖曳圓圈或選 A、B 再點圖，鍵盤方向鍵可微調位置。半徑以影像短邊的百分比定義。
2. 同步檢查紅色及褐色分布。B 區中位數定義為零點，深紅代表較高的 ΔEI，深褐代表較高的 ΔMI。藍灰區域未納入。色階在 ±25、±35 截斷，數值和 CSV 保留未截斷的差值。
3. 匯出 PNG 對照圖或 CSV。CSV 包含兩區中心座標、半徑、有效像素比例、指數差、亮度差與提示。座標以影像左上角為原點，分別依寬度和高度正規化。

### 計算方式與適用範圍

參考 [RGB 光密度指數的推導](https://pmc.ncbi.nlm.nih.gov/articles/PMC10535813/)，將瀏覽器解碼後的 RGB 依 sRGB 反轉移函數近似線性化，對每個有效像素計算以下兩項。R、G 以 0 至 1 表示。

- 泛紅代理指標 `EI = 100 × log10(R / G)`
- 暗度代理指標 `MI = −100 × log10(R)`

畫面報告 A 區中位數減 B 區中位數，差值不是百分比。數值的倍率為方便讀圖採用的固定尺度。兩區對照能抵消理想線性條件下共同的通道增益，但不能抵消局部陰影、鏡面反射、相機色調映射或受光角度差異。例如同時將 R、G 減半，EI 不變，MI 卻增加約 30.1。請勿把這種暗度變化解讀為黑色素增加。

預設用 RGB 條件篩選近似膚色，可能漏掉部分膚色或選到背景。可手動取消篩選，仍會排除過曝、過暗及半透明像素。每區至少要有 24 個有效像素且覆蓋率達 60%。兩區重疊時不顯示差值。亮度中位數相差超過 0.55 級時會提示陰影可能干擾比較。這些門檻僅用於影像品管。

本功能只比較同一影像內的色差，未使用校準光源、光譜儀或真人標準資料。無法分離或定量血紅素與黑色素，也不適合跨照片、裝置或人群比較。參閱 [相機及光線的影響](https://pubmed.ncbi.nlm.nih.gov/18211599/) 與 [可見光下兩種色素訊號的重疊](https://doi.org/10.1016/j.jid.2026.03.025)。

執行 `node tests/pigment.mjs` 可檢查同色零差、紅綠比變化、對調符號、陰影干擾、曝光與遮罩排除、選區及色階方向。執行 `npm test` 可一併重跑即時色差與 rPPG 驗證。這些測試無法評估臨床準確度。

## 線上使用與部署

線上版透過 HTTPS 提供服務。使用相機時，請允許瀏覽器存取鏡頭。若通訊軟體內建的瀏覽器無法啟動相機，可改用手機的預設瀏覽器，或直接匯入拍好的影片。音訊不參與分析或匯出。

開發時可在專案根目錄執行 `npm start`。將 `dist/` 的變更推送到 `main` 後，GitHub Actions 會執行 `node scripts/pages.mjs`，為程式、詞庫與樣式網址加入同一個內容版本，再將 `build/pages/` 部署到 GitHub Pages。自行架站時也可直接以 `dist/` 作為靜態網站根目錄。

## 多部位脈波操作

1. 選擇「開啟相機」或「匯入影片」。桌機也可拖入檔案。請讓要量測的皮膚清楚入鏡，保留部分穩定背景，固定取樣部位，保持光線穩定。
2. 建議拍攝 20–30 秒、每秒 30 格。內建相機約 10 秒後可停止，依選擇的 30 秒、90 秒或 6 分鐘上限自動完成。匯入至少 10 秒的影片，最長分析前 6 分鐘。格式支援取決於瀏覽器，建議優先使用 H.264 MP4。
3. 保持頁面開啟。完成後可選擇 4、8 或 16 秒波形視窗、點擊波形、拖曳播放位置、變速或放大影像。疊圖強度只調整顯示透明度。
4. 選擇「匯出」儲存 PNG、CSV，或在瀏覽器支援時匯出無聲 MP4 或 WebM 對照影片。回到範例會釋放已匯入的影片。

### 手機預覽

<img src="PalmPulse-Mobile.jpg" alt="PalmPulse 手機版，393 像素檢視寬度" width="340">

## rPPG 訊號分析

- **取樣**　讀取影片時間戳，先取原片選區，再將長邊調整至 180 像素，採用 5 × 5 像素區塊。若播放時抽幀不足，改按時間定位，每秒取樣 15 次。「取樣率」指分析使用的時間序列速率，原片幀率可能不同。
- **定位**　以 RGB 顏色門檻和連通區域選取可能的皮膚，依重心補償小幅平移。將區域分為中心與四個象限，不依賴雲端辨識。此方法無法識別解剖位置，也無法校正旋轉、表情或大幅動作。
- **波形**　等距重取樣後以 1.6 秒重疊視窗計算 POS 投影，再做雙向帶通濾波、穩健標準化與分區加權。參考 [Wang et al., Algorithmic Principles of Remote-PPG](https://doi.org/10.1109/TBME.2016.2609282)。本專案另行設計了視窗權重、濾波器與品質判定。
- **脈率**　以 Hann 加窗頻譜在 45–180 BPM 間尋找整段的主頻。至少三區及前後兩段須支持該頻率，另檢查畫面亮度、覆蓋比例、晃動和背景同步閃爍。品質標記是啟發式判定，沒有校準成準確率。頻率搜尋的網格間距 0.5 BPM 不代表測量誤差。
- **背景閃爍**　從非膚色區塊分別計算背景色度與對數亮度。為了找出壓縮造成的二次諧波，只有背景亮度的搜尋範圍延伸至每分鐘 22.5–180 次。背景訊號足夠強且集中時，若候選脈率與背景主頻或背景亮度主頻的兩倍相差小於 3.5 BPM，會拒絕估算。單憑背景亮度頻率約為候選脈率的兩倍，則保留候選值。
- **疊圖**　對局部區塊的 `log(2G/(R+B))` 時序帶通濾波，依主頻能量與局部訊號標準差調整顯示。橙色代表正偏移，藍色代表負偏移。變化小或證據不足的區域不著色。高低值只在各自的相對尺度上有意義。

**使用限制**　這是研究與視覺化工具，尚無真人同步感測器對照驗證。光線、膚色、背景、壓縮、自動曝光和動作都可能造成誤判。背景可用區域太小、整體偏暗或壓縮較重時，可能漏掉微弱或低頻的亮度閃爍。無法由本工具量測血氧、絕對血流量、血壓或做醫療判斷。

## 重現測試

在專案根目錄執行以下指令。另見 [6.0 瀏覽器測試與公開資料重現步驟](../research/FIELD.md#reproduction)，其中列出測試單檔版、網頁版和配對訊號的指令。

需 Node.js 20 以上與包含 libx264 的 FFmpeg。測試將已知頻率的顏色變化注入示範圖，在記憶體產生影片，再解碼並使用與 App 相同的分析程式。若需重跑瀏覽器測試，第二行可額外建立一支 15 秒的 H.264 測試片，能在即時色差與多部位脈波兩種模式中匯入。

```sh
npm test
FIXTURE=/tmp/palmpulse-74.mp4 node tests/signals.mjs
```

| 合成測試 | 結果 |
| --- | --- |
| 即時色差，單獨改變 A 區綠色通道 | 泛紅曲線波動，暗度差為零 |
| 遮擋 A 區後恢復、選區重疊 | 差值留白，恢復有效選區後繼續取樣 |
| 相同和倒序時間、超過 10 分鐘的取樣 | 跳過無效時間，僅保留最近 10 分鐘 |
| 瀏覽器匯出 MP4 與合成相機串流的即時 CSV | 分別核對 123 及 109 筆的時間順序、差值及空欄，未見錯誤 |
| H.264 的 54、74、108 BPM | 53.5、74、108 BPM |
| 144 BPM，模擬每五格遺失一格 | 144 BPM |
| 靜態手掌、純雜訊、過暗、同步色光干擾、大幅平移 | 全部拒絕估算 |
| 無脈動，整體亮度以每分鐘 75 次閃爍，振幅 3% | 判定光線干擾，無脈率與脈動疊圖 |
| 無脈動，灰背景，整體亮度以每分鐘 37.5、40、42 次閃爍，振幅 3% | 三段均判定光線干擾，無脈率與脈動疊圖 |
| 手掌 75 BPM，穩定光線或僅背景以每分鐘 110、150、156 次閃爍 | 四段均保留 75 BPM |
| 瀏覽器匯入 15 秒的 74 BPM MP4，按時間重取樣 | 74 BPM，1.23 Hz |
| 瀏覽器匯入 4 秒短片、10.5 秒靜態壓縮影片 | 短片提示重新選取，靜態影片不報脈率 |

測試結果只檢查此組合成輸入與程式流程。實際數值會受解碼器和平台影響。相機硬體、不同手機瀏覽器與真人脈搏估計仍需獨立驗證。

### 單檔版與 OpenCV 交叉測試

單檔版的建置測試會核對腳本 SHA-256、內嵌資源、外部連線限制及各模式的判讀狀態。安裝 Python 依賴後可執行下列指令，分別檢查原生判讀與相同編碼影片的兩種實作。建議使用新的測試目錄。

~~~sh
python -m pip install -r offline/requirements.txt
FIXTURE_DIR=build/fixtures node tests/signals.mjs
PP_SITE_VIDEO=build/regions.mp4 node tests/sites.mjs
PP_SYNC_VIDEO=build/sync.mp4 node tests/sync.mjs
PP_SYNC_VIDEO=build/sync.mp4 PP_FIXTURES=build/fixtures PP_SITE_VIDEO=build/regions.mp4 python tests/test_offline.py
~~~

除雙區與三區影片外，本次另有 13 段 H.264 影片的兩版狀態和脈率估計均一致。測試允許 0.5 BPM 的解碼差異。下表為合成測試，無法推論真人測量準確率。

| 輸入 | 段數 | JavaScript 與 OpenCV 結果 |
| --- | ---: | --- |
| 注入 54、74、108 BPM | 3 | 53.5、74、108 BPM |
| 74 BPM，調變幅度減半 | 1 | 73.5 BPM |
| 75 BPM，穩定或獨立閃爍背景 | 4 | 全部 75 BPM |
| 只含全畫面亮度閃爍 | 4 | 全部拒判，標記光線干擾 |
| 靜態影像經 H.264 壓縮 | 1 | 拒判，標記色度變化不足 |

## 原始碼

| 路徑 | 功能 |
| --- | --- |
| `dist/studio*.js` | 工作區導覽、區域比較、訊號選擇與實驗流程 |
| `dist/palm-*.js`、`dist/palm6.css` | 掌面圖、智慧拍攝、峰值校閱、腦波對齊、驗證與報告 |
| `tests/palm6.mjs`、`tests/palm6_browser.py` | 6.0 數值與瀏覽器測試 |
| `dist/index.html`、`styles.css`、`icons.js` | 繁中與英文介面、響應式排版與圖示 |
| `dist/i18n.js`、`dist/en.js`、`dist/language.css`、`tests/i18n.mjs` | 雙語介面、英文詞庫與切換測試 |
| `dist/contact*.js`、`contact.css` | 指尖 PPG、補光燈、色彩時序、分區訊號、回放與分析頁整合 |
| `dist/app.js` | 錄影、回放、對話框和匯出 |
| `dist/ppg.js`、`tests/ppg.mjs` | 代表波形、形狀指標、CSV 與合成測試 |
| `dist/ppg-anatomy.js`、`dist/ppg-chart.js`、`dist/ppg-ui.js`、`dist/ppg.css` | ECG 與 PPG 互動圖解、比較頁和游標 |
| `dist/experience.js`、`dist/experience-ui.js`、`dist/experience.css` | 脈波筆記、手動 S–T 時間尺與匯出 |
| `dist/media.js` | 影片解碼、抽格、逐格備援和 CSV |
| `dist/sync.js`、`dist/sync-media.js` | 同步取樣、分窗、相位差、互相關、品質檢查與 CSV |
| `dist/sync-editor.js`、`dist/sync-ui.js`、`dist/sync-view.js`、`dist/sync.css` | 同步框選、即時比較與圖表 |
| `tests/sync.mjs`、`offline/sync.mjs` | 三區影片及模擬相機測試、OpenCV 同步報告 |
| `dist/sites.js`、`dist/site-ui.js`、`dist/sites.css` | 部位預設、取樣座標、選框與預覽 |
| `tests/sites.mjs` | 雙頻率選區、研究窗、匯出與背景干擾測試 |
| `dist/rppg.js` | 皮膚遮罩、五區取樣、POS、頻譜與品質檢查 |
| `dist/visuals.js` | 波形、疊圖、示範訊號與匯出畫面 |
| `tests/signals.mjs` | 可重現的合成訊號回歸測試 |
| `dist/pigment.js`、`dist/pigment-view.js`、`dist/pigment.css` | 相對色差、選區、色階、匯出與介面 |
| `tests/pigment.mjs` | 色差公式和影像品管測試 |
| `dist/lab-ui.js`、`dist/charts.js`、`dist/lab.css` | 訊號分頁、圖表與匯出 |
| `dist/research.js`、`dist/analysis-worker.js` | 跨平台訊號分析與背景計算 |
| `dist/physio.js`、`dist/spatial.js`、`dist/spectral.js`、`dist/sources.js` | 時間窗、逐搏、空間、頻譜和分離 |
| `research/` | 參考資料對照、實驗方法、彙總結果與 HHSA 擬合 |
| `dist/live.js`、`dist/live.css` | 即時相機、影片播放、選區與介面 |
| `dist/live-analysis.js`、`dist/live-chart.js` | 影格取樣、品質檢查、歷史紀錄、CSV、時間軸與波形 |
| `tests/live.mjs` | 分區、無效影格、時間窗與匯出測試 |
| `dist/interpret.js`、`dist/readout.js`、`dist/readout.css` | 本機雙語判讀、品質旗標及文字與 JSON 匯出 |
| `offline/build.mjs`、`offline/package.py` | 建置自含式 HTML 及含合成樣本的套件 |
| `offline/palmpulse.py`、`signals.py`、`colour.py`、`report.py` | OpenCV 解碼、脈動、色差及本機報告 |
| `tests/offline.mjs`、`tests/test_offline.py` | 打包檢查、判讀規則與跨版本結果比對 |
