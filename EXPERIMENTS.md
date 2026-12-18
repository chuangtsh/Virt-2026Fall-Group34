# 實驗手冊：Jetson GPU checkpoint / restore

照順序做：**第 0 階段（保護）一定要先做完**，再修 CRIU，再跑實驗。
每個實驗都寫了目的、指令、輸出檔和通過條件。指令假設專案在兩塊板子的 `~/gpuckpt`。

## 總覽

| 階段 | 內容 | 在哪裡 | 估計時間 |
|---|---|---|---|
| 0 | 備份、凍結系統、安全規則 | jetson-42、jetson-43 | 1 小時 |
| 1 | 修好 CRIU（rseq），完整 checkpoint 跑通 | jetson-42 | 2–3 小時 |
| 2 | E1、E2、E3、E4、E6 | jetson-42 | 2–3 小時（多半是等） |
| 3 | jetson-43 裝同一套環境，跑 E5 遷移 | 兩塊板子 | 半天 |
| 4 | E7：`cuda-checkpoint` + CRIU 對照組（原本計畫用筆電，實際在 yoshi 上跑） | yoshi（RTX 4090 工作站） | 1–2 小時 |
| 5 | 畫圖、填進簡報 | Mac | 1–2 小時 |

**全部完成（2026-12-12）：** 第 0–5 階段都做完了，E1–E11 的結果在下面「進度」。下面各階段的步驟留著當紀錄，也可以照著重做。

| 實驗 | 問題 | 變數 → 量測 | 輸出 |
|---|---|---|---|
| E1 正確性 | 還原是否完全一致？ | checkpoint 時間點 → 每個 loss 值、checksum | `e1_correctness_<模式>.csv` |
| E2 狀態大小 | 成本怎麼隨 GPU 記憶體成長？ | 64 MB–3 GB（4 GB 記憶體不夠）→ dump/restore 時間、snapshot 大小 | `e2_sizes_snap-nvme_full.csv` |
| E3 冷啟動 | 還原比重新開始快嗎？ | 重新開始 vs. 還原 → 到第一個 iteration 的時間 | `e3_coldstart_<模式>.csv` |
| E4 儲存媒體 | 邊緣裝置的 I/O 瓶頸在哪？ | RAM / NVMe（USB 3 不做）、壓縮與否 → 寫入、讀取時間 | `e2_sizes_<資料夾>_full.csv` + 壓縮紀錄 |
| E5 遷移 | 搬到另一塊板子要多久？ | 本機 / 網路（1 GbE、WiFi）→ dump + 傳輸 + restore（USB 不做） | `e5_migration_<方式>.csv` |
| E6 額外開銷 | 攔截每個 CUDA 呼叫的代價？ | shim 開 vs. 關 → 每個 iteration 的時間；E6b：每個呼叫的時間 | `e6_overhead.csv`、`e6b_latency.csv` |
| E7 對照組 | 跟 driver 層 checkpoint 差多少？ | 我們的做法 vs. `cuda-checkpoint` + CRIU（yoshi，RTX 4090） | `e7_baseline.csv` |
| E8 斷電後還原 | snapshot 撐得過斷電嗎？ | 斷電前的 snapshot → 重開機後還原，比對 loss | `e8_resume.csv` |
| E9 別人寫的程式 | 不改程式碼能跑哪些？ | 31 個 NVIDIA cuda-samples → 在 shim 底下跑 | `e9_coverage.csv` |
| E10 真的 YOLO | 真的偵測網路能 checkpoint 嗎？ | darknet YOLOv3 / YOLOv3-tiny（加轉送 cuBLAS）→ 偵測框、每張圖時間、checkpoint/restore | `e10_yolo_<模型>.csv` |
| E11 YOLO fine-tune | 訓練搬到一半，進度留得住嗎？ | darknet 在 coco128 上 fine-tune YOLOv3-tiny，第 150 個 iteration 搬到 jetson-43 → loss、停機時間 | `e11_finetune.csv`、`e11_finetune_curves.csv` |

每個數字取 5 次的中位數。

**USB 不做（2026-12-11 決定）：** 有線 1 GbE 已經量到了，USB 隨身碟要有人到現場手動插拔，多量一種媒體對論點沒有幫助。下面 E4、E5 的 USB 步驟留著當紀錄，不用跑。

`bench.py` 的共通規則：
- CSV 檔名自動帶上模式（`full` / `gpu-only`），E2、E4 還會帶上 snapshot 資料夾名稱。
- 同樣設定重跑會覆蓋舊檔；要保留就加 `--tag 名稱`，檔名後面會多一段 `_名稱`。
- 每次執行會在 CSV 旁邊自動存一份 `env-<子命令>.txt`（kernel、JetPack、功耗模式、CRIU 版本、記憶體）。
- 新的子命令或新的設定，第一次先用 `--reps 1` 和小的大小確認流程。

## 進度（2026-12-12：E1–E11 全部完成）

| 實驗 | 狀態 | 結果檔（`results/jetson-42/`，另註明的除外） |
|---|---|---|
| E1 | 完成：兩塊板子 × 完整 / 只有 GPU，20 次全部一致 | `e1_correctness_*.csv`，jetson-43 的在 `results/jetson-43/` |
| E2 | 完成 64 MB–3 GB；4 GB 跳過（3 GB 時記憶體已用到 6.05 GB） | `e2_sizes_snap-nvme_full.csv`、`e2_sizes_snap-nvme_full_3072.csv` |
| E3 | 完成 | `e3_coldstart_full.csv`、`e3_coldstart_gpu-only.csv` |
| E4 | 完成：RAM、NVMe、zstd（USB 3 不做） | `e2_sizes_snap-ram_full.csv`、`e2_sizes_snap-nvme-e4_full.csv`、`e4_zstd.csv` |
| E5 | 完成：本機、1 GbE、WiFi（WiFi 2048 的 5 次分在兩個檔，合起來取中位數；USB 不做） | `e5_migration_local.csv`、`e5_migration_rsync_gbe.csv`、`e5_migration_rsync_wifi.csv`、`e5_migration_rsync_wifi-2048_partial.csv` + `e5_migration_rsync_wifi-2048b.csv` |
| E6 | 完成（兩塊板子），含 E6b 單一呼叫延遲 | `e6_overhead.csv`、`e6b_latency.csv`，兩塊板子各一份 |
| E7 | 完成（23:42–00:01，yoshi）：我們、cuda-checkpoint 手動、CRIU CUDA plugin × 64–2048 MB × 5 次，75 次全部驗證通過 | `results/yoshi/e7_baseline.csv`、`e7_baseline_plugin.csv`、`e2_sizes_e7-snap_full.csv`、`nvidia-smi-e7*.log` |
| E8 | 完成：斷電前的 snapshot 還原 3 次，3 次都一致 | `e8_resume.csv` |
| E9 | 完成：31 個能正常跑的 samples 裡，1 個能 checkpoint | `e9_coverage.csv`、`build-samples.log` |
| E10 | 完成：YOLOv3-tiny 和 YOLOv3（416×416），原生、shim、跑到一半還原、跑到一半搬到 jetson-43 的偵測框完全一樣 | `e10_yolo_yolov3-tiny-416.csv`、`e10_yolo_yolov3-416.csv`、`e10_yolo_yolov3-416_extra.txt`、`e10_yolo_*_migrate_gbe.csv` |
| E11 | 完成（22:22–23:18）：原生、shim、在第 156 個 iteration 搬到 jetson-43 各 5 次；單板 restore 5 次（23:47–00:06）；重做原生、shim、單板 restore 各 5 次（00:09–01:03） | `e11_finetune.csv`、`e11_finetune_curves.csv`、`run-phase9.log`、`e11_finetune*_local.csv`、`run-phase10.log`、`e11_finetune*_rerun.csv`、`run-phase11.log` |

- 檔名有 `_stale-basis` 的是無效數據：rsync 拿遠端舊的 snapshot 做差量傳輸，傳輸時間偏快。留著當紀錄，不要用。
- 結果已經填進簡報（第 5 階段）：正式報告第 9–11 頁照三個問題整理，每個實驗的圖在備用頁第 20–25 頁。第 7–8 頁是實機 demo 影片（YOLOv3 單板 restore、跨板遷移），第 12 頁說明怎麼用 AI。這是 5 分鐘 demo 影片那份；10 分鐘報告那份（`gpu-ckpt-jetson-talk`）頁碼不變：結果第 11–13 頁，demo 第 8–9 頁，實驗圖第 19–24 頁。
- **E11 重點**（jetson-42 → jetson-43，YOLOv3-tiny 在 coco128 上 fine-tune 300 個 iteration；中位數 [最小–最大]，各 5 次）：

  | | 每個 iteration | 300 個的總時間 | 最後 50 個 iteration 的平均 loss | app 開著的 GPU 裝置檔 |
  |---|---|---|---|---|
  | 原生 | 0.687 s | 209.0 s | 9.90 [9.55–10.44] | `/dev/nvmap`、`/dev/nvgpu/igpu0/ctrl` |
  | shim | 0.702 s（+2.2%） | 214.8 s | 9.68 [9.48–9.81] | 沒有 |
  | 搬到 jetson-43 | 0.702 s | 235.4 s | 10.05 [9.57–10.47] | 沒有（搬之前） |
  | 同一塊板子 restore（12-11 23:47–12-12 00:06，`_local`） | 0.701 s | 218.2 s | 9.83 [8.79–10.34] | 沒有 |

  - **搬遷：** snapshot 1.77 GB（GPU 1.01 GB），dump 3.23 s + 傳輸 16.28 s + restore 1.25 s = 停機 20.76 [20.57–20.88] s。總時間比 shim 多 20.6 s，等於停機時間，搬過去之後速度沒變。
  - **同一塊板子：** dump 3.24 s + restore 1.12 s = 停機 4.36 [4.30–4.47] s。5 次都跑到 300，沒有缺號。
  - **進度留住了：** 15 次的 iteration 編號都是 1–300，沒有重複或缺號。搬遷那一刻 loss 沒有跳動：iteration 155–170 的平均，搬遷和原生都是 12.47。
  - **loss 的比較（照實寫）：**
    - 搬遷 5 次和不中斷 10 次（原生 + shim）比，最後 50 個 iteration 平均高 0.24，排列檢定 p = 0.21。換成 155–300 是 +0.33（p = 0.22），201–300 是 +0.35（p = 0.08）。
    - 都沒有到統計上的差異，差距也只有原生 5 次彼此差距（0.9）的四分之一。但每組只有 5 次，排除不了很小的影響。
    - 搬遷第 5 次的 10.47 比原生最大值 10.44 高一點。darknet 印的指數平均 loss（只看最後幾個 batch）有 2 次搬遷高於原生範圍（11.5、11.4 vs. 原生最高 10.5）。
    - 不中斷的 shim 跟原生之間也差 0.22，同樣是兩組各 5 次的雜訊。darknet 訓練本來就不是確定性的，所以不能像 E1、E10 那樣逐位元比對。
  - **checkpoint 的位置：第 156 個 iteration。** 指令在 log 出現「150:」時送出。從 log 推出來的是 154（`paused_at` 欄），但 darknet 的 stdout 寫到檔案時有緩衝，log 落後幾個 iteration。留下來的兩份 log（搬遷、單板各最後一次）都是第 156 個 iteration 特別久（20.2 s、4.6 s，就是停機時間），所以實際上是在第 156 個 iteration 中間暫停，前 155 個已經做完。
  - **restore / 搬遷 vs. 重開**（中斷在第 156 個 iteration）：
    - 同一塊板子 restore：停機 4.4 s；搬遷：21 s。兩種都什麼都不丟，momentum 也在。
    - 從 darknet 自己的備份重開（每 100 個存一次，只有權重、沒有 momentum）：啟動 3.0 s + 重做 55 個 × 0.687 s ≈ 41 s。
    - 從頭重來：3.0 + 155 × 0.687 ≈ 110 s。
    - 損益兩平：距離上次備份超過 (4.4 − 3.0) ÷ 0.687 ≈ 2 個 iteration，restore 就划算；搬遷要 (20.8 − 3.0) ÷ 0.687 ≈ 26 個（18 s）。啟動時間 3.0 s 是原生總時間減掉 300 個 iteration 的時間（5 次 2.8–3.2 s）。
  - 記憶體：整台最高用到 3.76 GB（單板 restore 那批 4.08 GB）。
  - **201–250 這段的差異（事後才看到，重做後確認是碰巧）：**
    - 事先定好的標準是最後 50 個 iteration，這個沒有差異：單板 restore −0.14（p = 0.55），搬遷 +0.24（p = 0.21）。
    - 每 50 個 iteration 分段看，201–250 這段停過的比較高：單板 restore 5 次裡 4 次高於 10 次不中斷的最大值，平均 +1.17（排列檢定 p = 0.0027）；搬遷 2 次高於最大值，+0.45（p = 0.10）。251–300 就沒有差異了。
    - 但這是事後在 6 段 × 4 種比較（約 24 次）裡找到的，Bonferroni 門檻約 0.002，p = 0.0027 剛好在邊緣。而且還沒停之前（101–154），停過的 10 次就已經比不中斷的低 1.07（p = 0.03），在完全沒有介入的時候，組間差 1 左右也會碰巧出現。
    - 找不到原因：暫停後的 155–200 沒有差異（真的有東西壞掉，應該會馬上看到）；learning rate 在 240、270 照設定下降；圖片數每個 iteration 加 16，沒有跳。
    - **所以重做一次，事先定好只看 201–250：** 12-12 00:09–01:03 在 jetson-42 跑原生、shim、單板 restore 各 5 次（`--tag rerun`，`run-phase11.log`），15 次都完整跑到 300。
    - **結果：沒有重現。** 201–250 單板 restore 比不中斷的 10 次高 0.35，p = 0.41（1219/3003），5 次裡只有 2 次高於不中斷的最大值。第一次的 p = 0.0027 是碰巧：在很多段裡挑出最極端的一段，下一次通常會縮小。
    - 兩批合起來、事先定好的最後 50 個 iteration（不中斷 20 次）：單板 restore 10 次 −0.05（p = 0.79），搬遷 5 次 +0.26（p = 0.18）。這就是簡報上用的數字。兩批合起來的 201–250 仍是 +0.76（p = 0.01），但這是因為含了提出假設的那一批，不能當證據。
    - 重做這批的其他數字：原生每個 iteration 0.686 s、shim 0.700 s（+2.0%），單板 restore 停機 4.45 [4.39–4.47] s（dump 3.28 + restore 1.17），最後 50 個 iteration 的平均 loss：原生 9.80、shim 9.74、restore 10.08。整台最高用到 4.18 GB。
  - **量測腳本的 bug（已修）：** 第一次跑單板 restore 時，前 2 次只記到 294 個 iteration。darknet 每個 iteration 的 loss 印到 stdout（寫到檔案時有緩衝），最後的「Saving weights to …_final.weights」印到 stderr（馬上寫進檔案）。單板模式每 20 ms 讀一次 log，一看到這行就讀，最後幾個 iteration 還在 darknet 的緩衝區。搬遷模式經過 ssh、大約每秒讀一次，那時 darknet 已經結束，所以 5 次都完整。現在改成等 darknet 結束後再讀 log；那一批停掉全部重跑，中斷的 log 留在 `run-phase10-aborted.log`。

- **E5 1 GbE 重點**（jetson-42 → jetson-43，rsync over ssh 約 108 MB/s，中位數 [最小–最大]，5 次全部驗證通過）：

  | 大小 | dump | 傳輸 | restore | 停機時間 |
  |---|---|---|---|---|
  | MLP（19 MB） | 0.25 s | 0.58 s | 0.42 s | 1.27 [1.15–1.31] s |
  | 64 MB | 0.36 s | 0.97 s | 0.43 s | 1.78 [1.68–1.81] s |
  | 512 MB | 1.20 s | 5.01 s | 0.66 s | 6.86 [6.82–6.96] s |
  | 2 GB | 3.68 s | 18.85 s | 1.86 s | 24.38 [24.36–24.49] s |

  - 2 GB 有 77% 的停機時間花在傳輸（WiFi 是 97%）。之前用「dump + 大小 ÷ 110 MB/s + restore」估的 24 s 和實測一樣。
  - 1 GbE 的 5 次很穩（2 GB 只差 0.13 s），WiFi 是 160–289 s。
- **E6b 重點：** 要等回覆的呼叫（sync、小量 D2H、malloc）多 13–26 µs，一次 socket 來回約 16 µs；不用等回覆的（kernel launch、小量 H2D）多 1–4 µs；64 MB 的 copy 慢 2.6–3.6 倍（約 2 GB/s）。兩塊板子差不到 1 µs。
- **E8 重點：** `~/snap-mlp`（17:03 dump，MLP 2048，暫停在第 1200 步）在 18:10 重開機後還原 3 次，每次都從第 1300 步接著跑，到第 5000 步為止跟沒中斷的執行完全一樣；restore 0.17–0.25 s。
- **E9 重點**（`systemWideAtomics` 原生就 segfault，不算）：
  - 1 個（vectorAdd）跑得對，app 也沒開 GPU，可以 checkpoint。
  - 14 個答案對，但 shim 沒有的呼叫（多半是查裝置屬性）掉到真的 libcudart，app 自己開了 GPU，就不能 checkpoint。
  - 13 個在載入時遇到 `__device__` 變數就中止，其中 12 個是 CUDA C++ 標頭（libcu++）自己宣告的隱藏變數，不是程式寫的。
  - 3 個結果錯：device assert、occupancy API、zero-copy。
  - 29 個用到裝置屬性查詢。只要支援「裝置屬性查詢」和「忽略用不到的隱藏變數」，另外 16 個就沒有別的阻礙。
- **E10 重點**（jetson-42，416×416，`batch=1`；原生 / shim 各 5 次，checkpoint 一次後還原 5 次）：

  | | YOLOv3-tiny（200 張） | YOLOv3（100 張） |
  |---|---|---|
  | 每張圖，原生 → shim | 20.0 → 21.5 ms（+7.4%） | 115.6 → 120.0 ms（+3.7%） |
  | 偵測框（15 次全部一樣） | 5,192 個 | 2,406 個 |
  | app 開著的 GPU 裝置檔 | 原生：`/dev/nvmap`、`/dev/nvgpu/igpu0/ctrl`；shim：沒有 | 同左 |
  | GPU 記憶體 / 整個 snapshot | 207 MB / 483 MB | 1,250 MB / 2,009 MB |
  | dump / restore（中位數） | 0.80 s / 0.34 s | 2.96 s / 1.54 s |

  - YOLOv3 的 5 次還原裡有 1 次花了 16.2 s，只記了總時間，原因不明。之後同一個 snapshot 又還原 8 次，都是 1.32–1.40 s（GPU 0.93 s + CRIU 0.41 s），結果也都一樣。13 次的中位數是 1.35 s。
  - 原生 YOLOv3 從啟動到第一次偵測完成要 5.2 s（5 次，推論本身 0.23 s）。還原約 1.35 s 就能接著偵測，所以這裡還原比從頭開始快約 3.5 倍，跟 E3 的小 MLP 相反。
  - darknet 用到 15 個 CUDA / cuBLAS 函式，shim 沒有的只有 cuRAND 的 3 個；它們只在訓練用的 crop / dropout 層會呼叫，推論不會用到。
  - 「還原約 3.5 倍快」比的是到下一張圖偵測完的時間（1.35 s 還原 + 約 0.12 s 一張圖）。只比 restore 本身是 5.2 ÷ 1.35 ≈ 3.8 倍。
- **E10 搬到另一塊板子**（jetson-42 跑到第 48 張左右 dump，rsync 過 1 GbE，在 jetson-43 還原後跑完；各 5 次，中位數 [最小–最大]）：

  | | YOLOv3-tiny（200 張） | YOLOv3（100 張） |
  |---|---|---|
  | snapshot | 478 MB | 2,000 MB |
  | dump / 傳輸 / restore | 0.97 / 4.67 / 0.70 s | 3.45 / 18.33 / 1.77 s |
  | 停機時間 | 6.33 [6.08–6.42] s | 23.66 [23.46–23.77] s |
  | 偵測框 | 5 次都是 5,192 個，跟原生一樣 | 5 次都是 2,406 個，跟原生一樣 |

  - 搬 YOLOv3 要 24 s，比在 jetson-43 重新開始（5.2 s 啟動 + 重做約 50 張 ≈ 11 s）還久。snapshot 裡大多是權重和中間結果，目標板子可以自己重建。所以對偵測器來說，價值在同一塊板子上快速重啟；搬遷適合狀態重建不了的程式（例如訓練），或目標板子沒有模型的時候。
  - **我們的 bug（已修）：** 第一次跑 tiny 時，第 3 次遷移的 dump 失敗（CRIU：`Unable to interrupt task ... No such process`）。原因是 proxy 先回 app「暫停」，之後才關掉 listening socket。app 在這個空檔重新連上，proxy 存完檔離開時這條連線被斷掉，app 印出 `handshake with gpu-proxy failed` 後自己結束，CRIU 就找不到它。現在 `enter_pause()` 先關 listener 再回暫停（`src/proxy.c`），只重編了 `build-blas/gpu-proxy`。修之前搬了 8 次（YOLOv3 5 次、tiny 3 次），只有這 1 次失敗；修之後 tiny 重跑 5 次全部通過。`build/gpu-proxy` 還是舊版（E1–E9 用的），有同樣的 race，只是那些實驗沒遇到。

**E7 完成（2026-12-11 23:42–12-12 00:01，yoshi）：**
- **機器：** `yoshi`（192.168.50.63），RTX 4090 工作站（不是原本計畫的 RTX 3050 筆電）。Ubuntu 22.04，kernel 5.15.0-204，driver 580.196.07，CRIU 4.3.1（跟 Jetson 同一版，從原始碼編在 `/opt/criu`），cuda-checkpoint ffac063，我們的程式用 CUDA 12.4 編。
- **GPU 是共用的：** 另一個專案的 4 個 Python 工作同時在跑。使用者同意後開跑，留 6 GB 給我們；整張卡最高用到 18.1 / 24.5 GB。兩組是接著跑的，負載差不多：我們那組 GPU 使用率中位數 46%（四分位 29–62%），cuda-checkpoint 那組 44%（25–62%），每秒記錄在 `results/yoshi/nvidia-smi-e7.log`。所以兩邊的絕對時間都可能偏慢，但可以互相比。
- **做法：** 同一個 memfill（4 個 buffer），64–2048 MB，各 5 次，50 次全部驗證通過。
  - 我們：`bench.py sizes`（shim + proxy + CRIU，snapshot 寫到 `~/e7-snap`）。
  - driver 層，手動：`bench.py baseline`。`cuda-checkpoint --toggle` 把 GPU 狀態搬到 process 的 host 記憶體，再 `criu dump`；restore 反過來。
  - driver 層，CRIU 的 CUDA plugin（CRIUgpu 的做法，23:56–00:01 補跑）：`bench.py baseline --plugin --criu-libdir ~/criu-src/plugins/cuda`。plugin 用 `make cuda_plugin` 編，CRIU 用 `-L` 從編譯資料夾載入，沒有裝進系統（`/usr/lib/criu` 不存在，所以手動那組沒有載入任何 plugin）。driver 580 提供 CUDA Driver API 13.0，plugin 自動選了 Driver API backend，不經過 `cuda-checkpoint` 執行檔。這組跑的時候 GPU 使用率中位數 34%（20–52%）。
  - 兩邊都沒有清 page cache（yoshi 有 100 GB 可用記憶體，寫入都進 page cache），條件相同。
- **結果**（中位數 [最小–最大]，秒）：

  | GPU 記憶體 | 我們 dump | driver dump | 我們 restore | driver restore | 我們 snapshot | driver image |
  |---|---|---|---|---|---|---|
  | 64 MB | 0.155 | 0.662 | 0.179 | 0.391 | 64 MB | 481 MB |
  | 256 MB | 0.375 | 0.860 | 0.276 | 0.432 | 256 MB | 673 MB |
  | 512 MB | 0.660 | 1.166 | 0.290 | 0.571 | 512 MB | 929 MB |
  | 1 GB | 1.217 | 1.671 | 0.400 | 0.793 | 1024 MB | 1441 MB |
  | 2 GB | 2.314 [2.280–2.385] | 2.948 [2.692–2.991] | 0.608 [0.543–0.655] | 1.215 [1.203–1.342] | 2048 MB | 2466 MB |

  - **CRIU plugin：** 跟手動差不多，25 次全部驗證通過。dump 64 MB 0.72 s、512 MB 1.26 s、2 GB 2.97 [2.86–2.99] s；restore 0.40 / 0.62 / 1.26 [1.22–1.30] s；image 一樣大。2 GB 時跟手動只差 0.02–0.04 s。
  - **拆開看（2 GB）：** 我們 dump = 存 GPU 記憶體 2.26 s + CRIU 0.04 s；restore = 新 proxy 建 context 並寫回 GPU 0.57 s + CRIU 0.03 s。driver：toggle（GPU → host）0.95 s + CRIU dump 1.97 s；CRIU restore 0.81 s + toggle（host → GPU）0.41 s。
  - **為什麼我們不比較慢：** driver 層把 GPU 記憶體先複製進 app 自己的記憶體，CRIU 再整個寫出去，等於複製兩次，而且多存了約 0.4 GB 的 CUDA 內部狀態（image 比 GPU 記憶體多 417 MB）。我們只寫一次 GPU 記憶體，restore 時重新建 context。
  - **小的時候差最多：** 64 MB 時 dump 0.16 vs. 0.66 s，主要是那 0.4 GB 的固定成本。
  - **driver 層換到的東西：** 任何 CUDA 程式都能用（cuDNN、PyTorch），每個 call 也沒有額外成本；我們的做法只支援一部分 API，而且每個 call 有 socket 成本（E6、E9、E10）。在 Jetson 上 driver 層不能用，所以它在那裡不是選項。
- **注意：** 這是 x86 + 獨立 GPU，Jetson 是 CPU、GPU 共用記憶體，絕對數字不能直接拿來跟 E2 比。yoshi 上的 2 GB dump 2.3 s，Jetson 是 3.2 s。

**事件紀錄：**
- **2026-12-11 約 18:00（台灣時間）兩塊板子斷電。** 原因是實驗室總電源，不是實驗造成的。
  - 當時在跑 E5 WiFi 2048 的第 3 次，jetson-42 回報 jetson-43 `No route to host`。前 2 次的數字是完整的，已從 log 存成 `_partial.csv`。
  - 約 18:10 重新開機後檢查：
    - 兩塊都開進 `5.15.148-criu-tegra`，GPU、CRIU 4.3.1、build 都正常。
    - 沒有殘留的 `gpu-proxy`，可用記憶體約 5.7 GB。
    - journal 只存這次開機，查不到斷電前的紀錄。
  - 時鐘回到 1970，已用 Mac 的 UTC 時間 `sudo date -s` 設好。
  - **已補（18:53–19:06）：** WiFi 2048 再跑 3 次（`--tag wifi-2048b`），3 次都驗證通過，GPU 最高 49°C。和 `_partial.csv` 的 2 次合起來共 5 次：停機時間 160–289 s，中位數 193 s（傳輸占 97%，WiFi 速度 7–13 MB/s）。
- **2026-12-11 20:54 jetson-42 記憶體不足（OOM）。** 是我們造成的。
  - 第一次跑 E10 的 YOLOv3 時，直接用 darknet 附的 `cfg/yolov3.cfg`。它預設是訓練設定（一次 4 張、608×608），光建網路就把 7.6 GB 用完。
  - kernel 的 OOM killer 只殺了 darknet（`dmesg`：`Killed process 13824 (darknet)`）。桌面、jtop 和其他程式都還在，當時也沒有別隊的容器在跑。
  - 修正：`bench.py yolo` 改成另外產生推論用的 cfg（`batch=1`、416×416）。之後先單獨跑一次量記憶體：整台多用約 1.2 GB，可用記憶體最低 4.4 GB，才開始正式跑。原本的 log 存成 `run-phase7-oom.log`。
  - **規則：** 新的 workload 第一次上板子，先單獨跑一次，量記憶體峰值。
- **2026-12-11 約 22:05 換電源，兩塊板子重開。** 是我們安排的：先確認沒有實驗在跑、`sync` 後才斷電。重開後兩塊都開進 `5.15.148-criu-tegra`，有線 IP 還在，時鐘回到 1970，已用 Mac 的 UTC 時間設好。
- **2026-12-11 試過 llm.c（GPT-2 124M）當訓練 benchmark，後來不用。** 這個專案不會在 Jetson 上跑語言模型，改用 YOLO fine-tune（E11）。jetson-42 上的 `~/llm.c`（只編了執行檔，資料沒下載完）已經刪掉。

---

## 第 0 階段：保護硬體與環境（每塊板子都做）

**風險在哪：** 這個專案的軟體操作不會實體損壞板子。真正可能把 Jetson 弄壞的只有燒 QSPI bootloader、燒 fuse，這兩件事都不要做。實際上要防的是三件事：開不了機、系統套件被改壞、記憶體不足（OOM）讓程式被砍掉。

### 0.1 備份（約 15 分鐘，先做）

板子每次開機時間都會回到 1970，先在筆電上幫它校時：

```bash
ssh -t vision@jetson-42.local "sudo date -s '$(date -R)'"
```

在板子上：

```bash
mkdir -p ~/backup
sudo tar czf ~/backup/$(hostname)-boot.tgz /boot /lib/modules   # kernel、initrd、開機選單、modules
sudo tar czf ~/backup/$(hostname)-etc.tgz /etc                  # 系統設定（含密碼雜湊，不要外流）
dpkg --get-selections > ~/backup/$(hostname)-dpkg.txt           # 目前裝了哪些套件
apt-mark showmanual   > ~/backup/$(hostname)-manual.txt
```

在筆電上把備份拉回來，不要只放在板子上：

```bash
mkdir -p ~/jetson-backups && scp 'vision@jetson-42.local:~/backup/*' ~/jetson-backups/
```

想要整片系統的備份（選做）：
- 用 NVIDIA 官方的 `Linux_for_Tegra/tools/backup_restore`。需要板子進 recovery mode，加上一台 x86 Ubuntu 20.04/22.04 主機，指令以 NVIDIA 文件為準。
- 或用 `rsync -aAXH` 把根目錄（排除 `/proc /sys /dev /run /tmp /mnt /media`）備份到一顆 ext4 的 USB 硬碟。

### 0.2 實驗期間凍結系統

```bash
# 不讓 apt 更新 NVIDIA 的 kernel / bootloader / driver 套件（更新可能改動開機流程）
sudo apt-mark hold $(dpkg-query -W -f='${Package}\n' 'nvidia-l4t-*')
# 關掉背景自動更新（沒有這些服務的話會出錯，可忽略）
sudo systemctl disable --now unattended-upgrades apt-daily.timer apt-daily-upgrade.timer || true
```

規則：
- 實驗期間**不要** `apt upgrade` / `apt full-upgrade`，不要刷機，不要用 SDK Manager 重灌。
- 要裝東西用 `sudo apt install --no-upgrade <套件>`，並記在下面的「我們改了什麼」。

### 0.3 我們自己的東西放在固定位置

| 東西 | 位置 | 原則 |
|---|---|---|
| 新版 CRIU | `/opt/criu/sbin/criu` | 不覆蓋、也不移除 apt 的 CRIU 3.16 |
| 專案 | `~/gpuckpt` | 兩塊板子同路徑、同一份 build |
| snapshot | `~/snap-nvme*`、`/dev/shm/snap-ram`、`/mnt/snap`（USB）、`~/snap-mig` | 跑完用 0.6 的清理指令刪掉 |
| 實驗紀錄 | `~/gpuckpt/results/<hostname>/` | 每次實驗前存 `env.txt` |

### 0.4 跑實驗時的安全規則

- **記憶體上限。** Orin Nano 的 8 GB 由 CPU 和 GPU 共用，`/dev/shm` 預設只有約一半。
  - RAM disk（`/dev/shm`）的 snapshot 最大 2 GB。
  - 4 GB 只寫到 NVMe。
  - 跑 4 GB 前先 `free -h`，確認可用記憶體 > 6 GB。
- **關掉桌面可以多出記憶體，數據也比較穩**（選做，可還原）：`sudo systemctl isolate multi-user.target`；恢復用 `sudo systemctl isolate graphical.target`。
- **先跑安全模式，再跑完整模式。** 先 `--gpu-only`，再 `dump --leave-running`（app 不會停），最後才跑完整 dump + restore。
- **ssh 斷線不能中斷實驗。** 實驗都在 `tmux` 裡跑。
- **砍程式的寫法。** 用 `pkill -x gpu-proxy`，不要用 `pkill -f`（會砍到自己的 ssh）。
- **溫度。** 開著 `tegrastats` 看溫度，風扇要轉。板子過熱會自己降頻，不會壞，但降頻會讓數據失真，所以溫度一直升就停下來等它降溫。
- **sudo 密碼不要寫在指令或檔案裡。** 用 `read -s SUDO_PASS; export SUDO_PASS`。
- **snapshot 等於 app 的整份記憶體（含環境變數），不要外流。** `gpuckpt` 已經不會把 `SUDO_PASS` 傳給 app 和 proxy（2026-12-11 修正，之前的 snapshot 裡有明文密碼）。app 自己的其他機密還是會被存進去。
- **格式化 USB 前一定先 `lsblk` 確認裝置名稱。** NVMe 是 `nvme0n1`，USB 是 `sdX`。打錯會把系統碟清掉。
- **拔 USB 前先 `sync && sudo umount /mnt/snap`。**

### 0.5 開機安全網（已經有的）

- 原本的 kernel、modules、開機選項都沒動，CRIU kernel 是另一個開機選項。
- 新 kernel 開不了機：接螢幕和鍵盤，開機選單 3 秒內選 `primary`。
- 永久回到原廠 kernel：`sudo cp /boot/extlinux/extlinux.conf.stock /boot/extlinux/extlinux.conf` 後重開。
- 每塊板子第一次開 CRIU kernel 時，旁邊要有螢幕和鍵盤。

### 0.6 清理與還原

每次實驗後：

```bash
pkill -x gpu-proxy; pkill -x memfill; pkill -x mlp_train
rm -rf /tmp/gpuckpt-bench ~/snap-nvme ~/snap-nvme-e4 ~/snap-mlp ~/snap-mig /dev/shm/snap-ram /tmp/snap /tmp/loopimg
rm -f /tmp/gpushim.sock /tmp/gpushim.ctrl /tmp/gpuckpt.state.json
```

專案結束、要把板子還回原狀：
1. 換回原廠開機選項（見 0.5），重開後刪除 `/boot/Image.criu`、`/boot/initrd.criu`、`/lib/modules/5.15.148-criu-tegra`。
2. `sudo rm -rf /opt/criu`，把裝過的編譯用套件移除（對照 `~/backup/*-manual.txt`）。
3. `sudo apt-mark unhold $(dpkg-query -W -f='${Package}\n' 'nvidia-l4t-*')`，再把 0.2 關掉的服務 `enable --now` 回來。
4. 如果有加 `/etc/sudoers.d/criu`（3.3），刪掉。

**我們改了什麼（每改一項就記一行）：**

| 日期 | 板子 | 改動 | 怎麼還原 |
|---|---|---|---|
| 2026-12 | jetson-42 | 安裝 CRIU kernel（第二個開機選項） | 0.5、0.6 |
| 2026-12-11 | 兩塊 | `apt-mark hold` 49 個 `nvidia-l4t-*` 套件 | `sudo apt-mark unhold $(apt-mark showhold)` |
| 2026-12-11 | 兩塊 | 停用 `apt-daily.timer`、`apt-daily-upgrade.timer` | `sudo systemctl enable --now apt-daily.timer apt-daily-upgrade.timer` |
| 2026-12-11 | jetson-42 | 新裝 11 個套件：`libprotobuf-dev libprotobuf-c-dev protobuf-c-compiler protobuf-compiler libcap-dev libnet1-dev libbsd-dev libnftables-dev`，以及自動帶入的 `libmd-dev libprotobuf-lite23 libprotoc23`（0 個升級、0 個移除） | `sudo apt-get remove` 這 11 個 |
| 2026-12-11 | jetson-42 | CRIU 原始碼在 `~/criu-src`（v4.3.1），執行檔裝到 `/opt/criu/sbin/criu` | `rm -rf ~/criu-src; sudo rm -rf /opt/criu` |
| 2026-12-11 | jetson-43 | `~/.ssh/authorized_keys` 加入 jetson-42 的 `id_ed25519.pub`（E5 用） | 刪掉結尾是 `jetson-42` 的那一行 |
| 2026-12-11 | jetson-43 | 新裝 CRIU 執行期函式庫 `libprotobuf-c1 libnet1`（0 個升級） | `sudo apt-get remove libprotobuf-c1 libnet1` |
| 2026-12-11 | jetson-43 | 安裝 CRIU kernel 當第二個開機選項（**沒有**設成預設）：`/boot/Image.criu`、`/boot/initrd.criu`、`/lib/modules/5.15.148-criu-tegra`；`extlinux.conf` 只多了 `LABEL criu` 那 7 行，原檔在 `extlinux.conf.stock` | 0.5、0.6 |
| 2026-12-11 | jetson-43 | CRIU 4.3.1 執行檔裝到 `/opt/criu/sbin/criu`（從 jetson-42 複製） | `sudo rm -rf /opt/criu` |
| 2026-12-11 | jetson-43 | `extlinux.conf` 的 `DEFAULT` 改成 `criu`，遠端重開，開機正常（約 50 秒） | `DEFAULT primary`，或 `cp extlinux.conf.stock extlinux.conf` |
| 2026-12-11 | 兩塊 | sysroot（jetson-42 的 loader + C/C++ 函式庫，8 個檔案）在 `~/gpuckpt/sysroot` | `rm -rf ~/gpuckpt/sysroot` |
| 2026-12-11 | jetson-43 | 專案複製到 `~/gpuckpt`（含 `build/`） | `rm -rf ~/gpuckpt` |
| 2026-12-11 | 兩塊 | 新增 `~/gpuckpt/build/callbench`（E6b），`mlp_train` 等其他執行檔沒動（sha256 前後一樣） | `rm ~/gpuckpt/build/callbench` |
| 2026-12-11 | jetson-42 | NVIDIA cuda-samples v12.5 的 `Common/` 和 32 個 sample 原始碼在 `~/cuda-samples`（36 MB），編好的在 `~/cuda-samples-bin`（E9） | `rm -rf ~/cuda-samples ~/cuda-samples-bin` |
| 2026-12-11 | jetson-42 | darknet 原始碼和編好的執行檔在 `~/darknet`，含 YOLOv3 和 YOLOv3-tiny 權重（共 283 MB）（E10） | `rm -rf ~/darknet` |
| 2026-12-11 | jetson-42 | 新的 shim/proxy 在 `~/gpuckpt/build-blas`；`~/gpuckpt/src`、`Makefile` 已更新。**原本的 `build/` 沒動**（sha256 前後一樣），但在 `~/gpuckpt` 直接 `make` 會重編它，舊 snapshot 就還原不了 | `rm -rf ~/gpuckpt/build-blas` |
| 2026-12-11 | jetson-42 | E10 的 snapshot 和工作資料夾在 `~/snap-e10`（現在約 480 MB，最後一次 tiny 的 snapshot） | `rm -rf ~/snap-e10` |
| 2026-12-11 | 兩塊 | `build-blas/gpu-proxy` 換成修掉暫停 race 的版本（sha256 前 16 碼 `1336e40699c2f25a`，jetson-43 的是從 jetson-42 複製的）；`~/gpuckpt/src/proxy.c` 已更新 | `rm -rf ~/gpuckpt/build-blas` |
| 2026-12-11 | jetson-42 | `~/.ssh/known_hosts` 多一筆 `192.168.11.43`（有線網路，hashed） | `ssh-keygen -R 192.168.11.43` |
| 2026-12-11 | jetson-43 | darknet 和權重在 `~/darknet`（284 MB，從 jetson-42 複製，執行檔 sha256 一樣）（E10） | `rm -rf ~/darknet` |
| 2026-12-11 | jetson-43 | `~/gpuckpt/build-blas`、更新過的 `gpuckpt`、`src/`、`scripts/`、`Makefile`（從 jetson-42 複製）；`build/` 沒動 | `rm -rf ~/gpuckpt/build-blas`；其他檔案從 git 還原 |
| 2026-12-11 | jetson-43 | E10 遷移的工作資料夾和 snapshot 在 `~/snap-e10`（約 480 MB）；E5 的 `~/snap-mig`（2.1 GB，最後一次 2 GB 的 snapshot） | `rm -rf ~/snap-e10 ~/snap-mig` |
| 2026-12-11 | jetson-42 | E11 的資料：`~/darknet/coco128`（Ultralytics 的 coco128，128 張圖 + 標註，約 7 MB）、`~/darknet/yolov3-tiny.conv.15`（31 MB，用 `darknet partial` 從 YOLOv3-tiny 權重取前 15 層） | `rm -rf ~/darknet/coco128 ~/darknet/yolov3-tiny.conv.15` |
| 2026-12-11 | jetson-42 | E11 的工作資料夾和 snapshot 在 `~/snap-e11`（約 2.0 GB） | `rm -rf ~/snap-e11` |
| 2026-12-11 | jetson-43 | E11 的 `~/darknet/coco128`、`~/darknet/yolov3-tiny.conv.15`（從 jetson-42 複製），工作資料夾和 snapshot 在 `~/snap-e11`（約 2.0 GB） | `rm -rf ~/darknet/coco128 ~/darknet/yolov3-tiny.conv.15 ~/snap-e11` |
| 2026-12-11 | yoshi | E7：apt 裝了 CRIU 的編譯套件 `libprotobuf-dev libprotobuf-c-dev protobuf-c-compiler protobuf-compiler python3-protobuf libcap-dev libnl-3-dev libnet1-dev pkg-config libbsd-dev libdrm-dev uuid-dev`（模擬過：13 個新裝、0 個升級、0 個移除；沒裝 `libnftables-dev`，它會升級系統的 `nftables`） | `sudo apt-get remove libprotobuf-dev libprotobuf-c-dev protobuf-c-compiler protobuf-compiler python3-protobuf libcap-dev libnet1-dev libbsd-dev libnet1 libprotobuf-c1 libprotobuf-lite23 libprotoc23 libmd-dev`（就是新裝的 13 個；不要用 `autoremove`，它可能連帶移除 yoshi 上別人的套件。`libnl-3-dev`、`pkg-config`、`libdrm-dev`、`uuid-dev` 原本就有） |
| 2026-12-11 | yoshi | E7：CRIU 4.3.1 只複製執行檔到 `/opt/criu/sbin/criu`（原始碼和編好的 `plugins/cuda/cuda_plugin.so` 在 `~/criu-src`），apt 的 CRIU 沒動 | `sudo rm -rf /opt/criu && rm -rf ~/criu-src` |
| 2026-12-11 | yoshi | E7：`~/cuda-checkpoint`（NVIDIA 的 repo，ffac063）、這個專案在 `~/gpuckpt-e7`（用 CUDA 12.4 編）、snapshot 在 `~/e7-snap` | `rm -rf ~/cuda-checkpoint ~/gpuckpt-e7 ~/e7-snap` |
| | | | |

@@nope@@：修好 CRIU（jetson-42）

**目標：** 完整模式（GPU + CRIU）的 dump/restore 能跑通。

**現況：** 卡在 apt 的 CRIU 3.16 不支援 glibc 2.35 的 rseq，還原後的程式會 segfault。需要 CRIU ≥ 3.17。

1. 裝編譯需要的套件（只加不升級，並記到 0.6 的表）。先用 `-s` 模擬，確認輸出是 `0 upgraded ... 0 to remove`：
   ```bash
   PKGS="libprotobuf-dev libprotobuf-c-dev protobuf-c-compiler protobuf-compiler python3-protobuf \
     libcap-dev libnl-3-dev libnet1-dev pkg-config libbsd-dev libnftables-dev libdrm-dev uuid-dev"
   apt-get install -s --no-upgrade $PKGS | grep -E "upgraded|^Inst|^Remv"
   sudo apt-get install -y --no-upgrade $PKGS
   ```
   **不要裝 `libgnutls28-dev`：** 它會連帶升級 `libgnutls30`、`libp11-kit0` 等系統共用的函式庫。CRIU 只有 page-server 的 TLS 會用到它，沒有它也能編（會顯示 `Building without GnuTLS support`）。
2. 編譯最新的 4.x 版本，**只複製執行檔**到 `/opt/criu`：
   ```bash
   git clone https://github.com/checkpoint-restore/criu.git ~/criu-src && cd ~/criu-src
   git tag -l 'v4.*' | sort -V | tail -1        # 找最新的 v4.x
   git checkout <上一行的 tag>
   make -j6 criu
   sudo install -D -m 755 criu/criu /opt/criu/sbin/criu
   sudo /opt/criu/sbin/criu --version && sudo /opt/criu/sbin/criu check   # 要看到 "Looks good."
   ```
3. 讓 `gpuckpt` 和 `bench.py` 用新的 CRIU（兩者都讀環境變數 `CRIU`，沒設就用 PATH 上的 `criu`）：
   ```bash
   export CRIU=/opt/criu/sbin/criu
   ```
4. 冒煙測試，依序做，前一步沒過不要往下：
   1. **不是 CUDA 的程式。** 不關 rseq，用 shell 迴圈測：
      ```bash
      setsid -f sh -c 'i=0; while true; do i=$((i+1)); echo $i; sleep 0.2; done' > /tmp/loop.log 2>&1 < /dev/null
      PID=$(pgrep -n -f 'while true'); mkdir -p /tmp/loopimg
      sudo $CRIU dump -t $PID -D /tmp/loopimg -o dump.log
      sudo $CRIU restore -D /tmp/loopimg -o restore.log --restore-detached
      tail -f /tmp/loop.log      # 數字要接著往上數；之後 kill 掉
      ```
   2. **CUDA app 加 `--leave-running`。** app 不會停，失敗也不影響：
      ```bash
      ./gpuckpt run --log /tmp/app.log -- ./build/mlp_train --iters 3000 --delay-ms 5
      ./gpuckpt dump /tmp/snap --leave-running
      ```
   3. **完整流程。** `./gpuckpt dump /tmp/snap` → `./gpuckpt restore /tmp/snap` → `tail -f /tmp/app.log`，iteration 要接著跑。
   4. **短版正確性測試：** `python3 scripts/bench.py correctness --reps 2`
5. **失敗時看：** `sudo cat /tmp/snap/criu/restore.log`，以及 `/tmp/snap/criu/dump.log`。

---

## 第 2 階段：單板實驗（jetson-42）

**每次開始前：**

```bash
tmux new -s exp
cd ~/gpuckpt && export PATH=/usr/local/cuda/bin:$PATH && make
read -s SUDO_PASS; export SUDO_PASS; export CRIU=/opt/criu/sbin/criu
mkdir -p results/$(hostname)
{ date; uname -a; cat /etc/nv_tegra_release; sudo nvpmodel -q; $CRIU --version; free -h; df -h ~ /dev/shm; } \
  > results/$(hostname)/env-$(date +%m%d-%H%M).txt
sudo tegrastats --interval 1000 --logfile ~/tegrastats-$(date +%m%d-%H%M).log &   # 溫度與頻率紀錄
```

注意：
- `nvpmodel` 的功耗模式在 jetson-42 和 jetson-43 上要一樣，並記錄下來。
- 兩種模式的 CSV 檔名不同，不會互相覆蓋。

### E1 正確性

**目的：** 中斷、還原後的訓練，每個 loss 值和最後的 checksum 都跟沒中斷的執行一樣。

```bash
python3 scripts/bench.py correctness --reps 5 --gpu-only
python3 scripts/bench.py correctness --reps 5
```

- **輸出：** `e1_correctness_gpu-only.csv`、`e1_correctness_full.csv`。
- **通過條件：** 每一列 `identical=True`；每次中斷的 iteration（`paused_after_iter`）不同。
- **約 10 分鐘。** jetson-43 上之後要再跑一次（第 3 階段）。

### E2 狀態大小（NVMe）

**目的：** checkpoint/restore 時間和 snapshot 大小怎麼隨 GPU 記憶體成長。

```bash
python3 scripts/bench.py sizes --reps 5 --sizes 64,256,512,1024,2048 --dir ~/snap-nvme
# 4 GB：先關桌面、free -h 確認夠，再單獨跑
python3 scripts/bench.py sizes --reps 5 --sizes 4096 --dir ~/snap-nvme --tag 4096
```

- **輸出：** `e2_sizes_snap-nvme_full.csv`、`e2_sizes_snap-nvme_full_4096.csv`。
- **檢查：** 每列 `verify_ok=True`；時間應該大致跟大小成正比。
- **約 20 分鐘。**

### E3 冷啟動 vs. 還原

**目的：** 從頭啟動到第一個 iteration，對比從 snapshot 還原到下一個 iteration。

```bash
python3 scripts/bench.py coldstart --reps 5
```

- **輸出：** `e3_coldstart_full.csv`（`cold_start_s` 對比 `restore_to_next_iter_s`）。
- 加 `--gpu-only` 再跑一次，會寫到 `e3_coldstart_gpu-only.csv`。
- **約 10 分鐘。**

### E4 儲存媒體與壓縮

**目的：** 找出邊緣裝置上 checkpoint 的 I/O 瓶頸。

**準備 USB（會清空那顆 USB！）：**

```bash
lsblk                                   # 確認 USB 是哪個 sdX，絕對不是 nvme0n1
sudo mkfs.ext4 -L SNAP /dev/sdX1
sudo mkdir -p /mnt/snap && sudo mount /dev/sdX1 /mnt/snap && sudo chown vision /mnt/snap
```

**量媒體本身的速度，當參考線（每項 2 GB，跑完刪掉測試檔）：**

```bash
dd if=/dev/zero of=/mnt/snap/t bs=64M count=32 oflag=direct status=progress   # USB 寫入
dd if=/mnt/snap/t of=/dev/null bs=64M iflag=direct status=progress           # USB 讀取
rm /mnt/snap/t     # NVMe 換成 ~/t 再做一次
```

**跑實驗：** `--drop-caches` 會在 dump 和 restore 之間清掉 page cache（需要 sudo）。不加的話，restore 讀的是剛寫進記憶體的快取，不是真的從硬碟讀，讀取時間會失真。

```bash
# CSV 檔名取自資料夾名稱，所以三個資料夾名稱要不同，也不能跟 E2 的 snap-nvme 重複（E2 沒清快取）
python3 scripts/bench.py sizes --reps 5 --sizes 512,2048 --dir /dev/shm/snap-ram  --drop-caches
python3 scripts/bench.py sizes --reps 5 --sizes 512,2048 --dir ~/snap-nvme-e4     --drop-caches
python3 scripts/bench.py sizes --reps 5 --sizes 512,2048 --dir /mnt/snap/snap-usb --drop-caches
```

輸出：`e2_sizes_snap-ram_full.csv`、`e2_sizes_snap-nvme-e4_full.csv`、`e2_sizes_snap-usb_full.csv`。

**壓縮**（`gpu.img` 用 zstd 壓，記錄時間和壓縮比）：

```bash
./gpuckpt run --log /tmp/app.log -- ./build/mlp_train --iters 3000 --delay-ms 5
sleep 5 && ./gpuckpt dump ~/snap-mlp
ls -l ~/snap-mlp/gpu.img
/usr/bin/time -f "%e s" zstd -1 -T0 -q -f ~/snap-mlp/gpu.img -o /tmp/gpu.img.zst && ls -l /tmp/gpu.img.zst
/usr/bin/time -f "%e s" zstd -d -q -f /tmp/gpu.img.zst -o /tmp/gpu.img.out
```

- memfill 的資料是偽亂數，幾乎壓不動，所以壓縮比要用 MLP 的 snapshot 報告。
- 沒有 zstd 的話：`sudo apt install --no-upgrade zstd`。

### E6 額外開銷

**目的：** 正常執行（沒有 checkpoint）時，shim 攔截 CUDA 呼叫的代價。

```bash
python3 scripts/bench.py overhead --reps 5
```

- **輸出：** `e6_overhead.csv`，涵蓋 MLP 寬度 256、1024、2048。
- 第一次執行可能有暖機的離群值（筆電上看過 −22%，兩塊板子的第一次原生執行也各慢了約 15%），報告時用中位數。

### E6b 單一呼叫延遲

**目的：** 直接回應 CRIUgpu「每個 API 呼叫都有額外開銷」的批評：每種呼叫各多花多少。

```bash
make build/callbench          # 只編這一個；不要整個 make，免得重編 mlp_train（build-ID 一變，舊 snapshot 就還原不了）
python3 scripts/bench.py latency --reps 5
```

- **workload：** `workloads/callbench.cu`，只用 shim 支援的呼叫，所以有沒有 shim 都能跑。每種呼叫先跑一次暖機，再計時 N 次（含最後的 sync）。
- **項目：** kernel launch、launch + sync、sync、4 B D2H、4 B H2D、malloc + free、64 MB H2D、64 MB D2H。
- **輸出：** `e6b_latency.csv`，欄位 `case`、`native_us`、`shim_us`、`ratio`。

### E8 斷電後還原

**目的：** 邊緣裝置會斷電。確認存在磁碟上的 snapshot 在重開機後還能還原，而且結果完全一樣。

```bash
python3 scripts/bench.py resume --snap ~/snap-mlp --until 5000 --reps 3
```

- 先用同一個指令（不經過 shim）跑一次沒中斷的參考，跑到 `--until` 那一步就停。
- 再還原 snapshot `--reps` 次，每次跑到同一步就停，比對每個 loss。
- **條件：** snapshot 裡的程式和函式庫沒被重編（CRIU 會檢查 build-ID），原本的 PID 在重開機後是空的。
- **輸出：** `e8_resume.csv`（dump 時間、開機時間、暫停在哪一步、restore 時間、是否一致）。

### E9 別人寫的程式（cuda-samples）

**目的：** 檢查「程式不用改」這個說法：用我們沒寫過的 CUDA 程式來跑。

```bash
# 在 Mac 上：git clone --depth 1 --branch v12.5 https://github.com/NVIDIA/cuda-samples
# 只複製 Common/ 和選中的 32 個 sample 資料夾到板子的 ~/cuda-samples
scripts/build-samples.sh ~/cuda-samples ~/cuda-samples-bin vectorAdd matrixMul ...   # 清單見 results/jetson-42/build-samples.log
python3 scripts/bench.py coverage --samples ~/cuda-samples-bin
```

- **編譯：** 原始碼不改，只加 `-cudart shared`（靜態連結的 CUDA runtime 沒辦法被 shim 取代）。
- **每個 sample 記錄：**
  - 原生的 exit code、shim 底下的 exit code。
  - app 有沒有自己載入 `libcuda`，用 `LD_DEBUG=files` 檢查。有的話代表 app 自己開了 GPU，CRIU 就沒辦法 checkpoint。
  - 程式用到、但 shim 沒有的 `cuda*` 函式，用 `nm -D` 比對。
- **輸出：** `e9_coverage.csv`。

### E10 真的 YOLO（darknet）

**目的：** 回答「YOLO / PyTorch 才是邊緣常用的」這個質疑。用原版的 YOLO 實作（[pjreddie/darknet](https://github.com/pjreddie/darknet)，原始碼不改）跑真的權重和圖片。

**為什麼是 darknet：**
- 關掉 cuDNN 後，它的 GPU 工作只有 shim 已經轉送的 runtime 呼叫，加上 cuBLAS 的 GEMM。
- cuBLAS 內部帶著自己的 CUDA runtime，不經過 shim 攔的 libcudart，所以 shim 要在 cuBLAS 這一層轉送：`cublasCreate`、`cublasDestroy`、`cublasSgemm`。
- handle 是 shim 編的號碼，存在 app 的記憶體裡（CRIU 會一起存）。proxy 第一次看到某個號碼才建立真的 cuBLAS handle，還原後也是。
- proxy 只在第一次用到 cuBLAS 時才 `dlopen`，其他 workload 的啟動時間不受影響。

```bash
make BIN=build-blas build-blas/gpu-proxy build-blas/libgpushim.so   # 新的 shim/proxy 放另一個資料夾，build/ 和舊 snapshot 不受影響
scripts/build-darknet.sh ~/darknet                                  # GPU=1 CUDNN=0 OPENCV=0，-arch=native；下載 yolov3 / yolov3-tiny 權重
export GPUCKPT_BUILD=~/gpuckpt/build-blas CRIU=/opt/criu/sbin/criu
python3 scripts/bench.py yolo --model yolov3-tiny --images 200 --reps 5 --dir ~/snap-e10
python3 scripts/bench.py yolo --model yolov3 --images 100 --reps 5 --dir ~/snap-e10
```

- **workload：** `darknet detector valid`，對 N 張圖（darknet 附的 7 張照片輪流，檔名編號）做偵測。每個框的類別、座標、分數都寫進 `coco_results.json`，前後逐字比對。
- **cfg：** 一定要用推論設定（`batch=1`；`bench.py` 會自動產生）。darknet 附的 cfg 是訓練設定，YOLOv3 會讓板子記憶體不足（見事件紀錄）。
- **每次記錄：**
  - 每張圖的時間。
  - 偵測框是否和第一次原生執行一樣。
  - app 開著或 map 了哪些 `/dev/nv*` 裝置檔：讀 `/proc/<pid>/fd` 和 `/proc/<pid>/maps`，比 E9 的 `LD_DEBUG` 更直接。
- **checkpoint：** 跑到一半（darknet 每 4 張印一次進度）做完整 dump。同一個 snapshot 還原 `--reps` 次；每次還原前，把結果檔放回 dump 當時的內容（CRIU 會檢查開著的檔案沒被改）。
- **輸出：** `e10_yolo_<模型>-<大小>.csv`。

**跑到一半搬到 jetson-43（1 GbE）：**

```bash
export GPUCKPT_BUILD=~/gpuckpt/build-blas CRIU=/opt/criu/sbin/criu
S="--sysroot $HOME/gpuckpt/sysroot"
python3 scripts/bench.py yolo --model yolov3 --images 100 --reps 5 --dir ~/snap-e10 --to vision@192.168.11.43 $S --tag gbe
python3 scripts/bench.py yolo --model yolov3-tiny --images 200 --reps 5 --dir ~/snap-e10 --to vision@192.168.11.43 $S --tag gbe
```

- 先在 jetson-42 原生跑一次當參考。之後每次：在 jetson-42 用 shim 跑到一半 → dump（結果檔一起放進 snapshot）→ rsync 到 jetson-43 → 放回結果檔 → 還原 → 等它跑完 → 比對偵測框。
- jetson-43 要有同樣路徑的 darknet、`build-blas`、sysroot。圖片清單和 cfg 由 `bench.py` 先 rsync 過去。
- **輸出：** `e10_yolo_<模型>_migrate_gbe.csv`。

### E11 YOLO fine-tune（darknet）

**目的：** E10 顯示推論搬過去不划算（目標板子自己重開更快）。訓練不一樣：中斷就丟掉進度。E11 量的是一個真的訓練工作搬到一半，進度留不留得住，以及要付多少停機時間。

**為什麼這樣設計：**
- **不用 PyTorch：** 跟 E10 同一個 darknet 執行檔。darknet 只有 dropout 和 crop 層會用 cuRAND，YOLOv3-tiny 沒有這兩種層，所以 shim 不用改。
- **fine-tune 的做法是 darknet 自己的標準流程：** 從預訓練的 backbone（`yolov3-tiny.conv.15`，前 15 層）開始，偵測頭從頭訓練。
- **資料：** coco128（Ultralytics 整理的 128 張 COCO 圖）。它的標註格式跟 darknet 一樣，`labels/` 就放在 `images/` 旁邊；有 2 張圖沒有標註，跳過。
- **設定：** 每個 iteration 16 張、一次 8 張、416×416、固定大小（`random=0`）、warm-up 50 個 iteration、共 300 個 iteration。單獨試跑過：darknet 約用 1.6 GB，可用記憶體最低 4.4 GB。
- **checkpoint 的時間點：** 第 150 個 iteration 之後。darknet 自己每 100 個 iteration 存一次權重（不含 momentum），150 剛好在兩次之間。

**沒辦法逐位元比對：** darknet 訓練本來就不是確定性的（`srand(time(0))`、64 個執行緒讀圖），兩次原生執行的 loss 也不一樣。所以正確性的標準是兩條：
1. 搬過去的 run 從第 151 個 iteration 接著跑，loss 沒有跳回初始值。
2. 最後 50 個 iteration 的平均 loss 落在不中斷執行的範圍內。

```bash
scripts/build-darknet.sh ~/darknet      # 也會下載 coco128，並用 darknet partial 產生 yolov3-tiny.conv.15
export GPUCKPT_BUILD=~/gpuckpt/build-blas CRIU=/opt/criu/sbin/criu
python3 scripts/bench.py finetune --iters 300 --at 150 --reps 5 --dir ~/snap-e11 --to vision@192.168.11.43 --sysroot ~/gpuckpt/sysroot
```

- 依序跑：原生 5 次、shim 5 次、搬遷 5 次。搬遷的流程跟 E10 一樣：jetson-42 用 shim 跑到第 150 個 → dump → rsync 到 jetson-43 → 還原 → 跑完。
- jetson-43 需要同樣路徑的 darknet、`coco128`、`yolov3-tiny.conv.15`、`build-blas`、sysroot。圖片和 backbone 由 `bench.py` 先 rsync 過去。
- **輸出：**
  - `e11_finetune.csv`：每次一列，含每個 iteration 的時間、最後的 loss、停機時間的拆解。
  - `e11_finetune_curves.csv`：每個 iteration 的 loss，畫曲線用。
- **冒煙測試（2026-12-11 22:20，40 個 iteration、第 20 個搬）：** 原生 0.683 s / iteration，shim 0.705 s（+3%），app 沒開 GPU 裝置檔；搬遷 snapshot 1.76 GB（GPU 1.01 GB），停機 20.6 s，最後的 loss 跟原生同一個範圍。

---

## 第 3 階段：jetson-43 與 E5 遷移

### 3.1 把 jetson-43 裝成跟 jetson-42 一樣

1. jetson-43 先做第 0 階段（備份、凍結）。
2. **kernel：** 從 jetson-42 複製「已經裝好的」kernel，不用重編，也不用複製好幾 GB 的編譯目錄。
   ```bash
   # jetson-42
   mkdir -p /tmp/ck && tar czf /tmp/ck/modules.tgz -C /lib/modules 5.15.148-criu-tegra
   cp /boot/Image.criu /opt/criu/sbin/criu /tmp/ck/ && rsync -a /tmp/ck/ vision@jetson-43.local:/tmp/ck/
   # jetson-43（先不加 --default）
   sudo scripts/install-criu-kernel.sh --from /tmp/ck
   sudo install -D -m 755 /tmp/ck/criu /opt/criu/sbin/criu
   ```
   - **initrd 不能直接複製：** 兩塊板子原廠的 `/boot/initrd` 不一樣，根分割區的 PARTUUID 也不同。腳本會用 jetson-43 自己的 initrd 和 APPEND 重做。
   - **重開機：** 旁邊接螢幕和鍵盤，重開時在開機選單選 `criu`；確認沒問題後，再把 `DEFAULT` 改成 `criu`。之後 `criu check` 要通過，GPU 和網路也要正常。
3. **CRIU 執行期函式庫：** jetson-43 要另外裝 `libprotobuf-c1 libnet1`（先用 `apt-get install -s` 確認 0 個升級）。
4. **專案：** 在 jetson-42 上 `rsync -a ~/gpuckpt/ vision@jetson-43.local:~/gpuckpt/`。**整個 `build/` 一起複製，不要在 jetson-43 重編**，確保兩邊執行檔完全一樣。
5. **比對兩邊的檔案（CRIU 還原時需要一模一樣）：**
   ```bash
   sha256sum ~/gpuckpt/build/* /usr/local/cuda/lib64/libcudart.so.12* | sort > /tmp/sums-$(hostname).txt
   ```
   兩塊板子各跑一次，再 `diff` 兩個檔案，必須完全相同。

   **系統函式庫也要一樣，用 sysroot 處理：**
   - **問題：** 2026-12-11 的實測，jetson-42 的 `libc6` 是 `2.35-0ubuntu3.13`，jetson-43 是 `3.12`（`libstdc++6`、`libgcc-s1` 也差一版）。CRIU 會檢查每個對應檔案的 build-ID，跨板還原時拒絕還原：`File usr/lib/aarch64-linux-gnu/librt.so.1 has bad build-ID`。
   - **做法：** 不升級系統的 libc，改用 sysroot，讓 app 帶著自己的 loader 和 C 函式庫跑。
     ```bash
     # jetson-42：做一次，複製到 jetson-43 的同一路徑
     scripts/make-sysroot.sh ~/gpuckpt/sysroot
     rsync -a ~/gpuckpt/sysroot/ vision@jetson-43.local:gpuckpt/sysroot/
     ssh vision@jetson-43.local 'cd ~/gpuckpt/sysroot && sha256sum -c --quiet SHA256SUMS'
     ```
   - **使用：** E5 的指令都要加 `--sysroot ~/gpuckpt/sysroot`（見 E5）。
6. **jetson-43 單機測試：** 跑 E1 的 `--gpu-only` 和完整模式各 2 次，確認 GPU 位址重新預留在 jetson-43 上也成功。
7. **ssh 免密碼：** jetson-42 → jetson-43（`ssh-copy-id vision@jetson-43.local`）。
8. **（選做）讓 jetson-43 跑 CRIU 時不用輸入密碼，而且只限 CRIU：**
   ```bash
   echo 'vision ALL=(root) NOPASSWD: /opt/criu/sbin/criu' | sudo tee /etc/sudoers.d/criu
   sudo visudo -cf /etc/sudoers.d/criu      # 要顯示 parsed OK
   ```
   這樣就不必把密碼放進 ssh 指令。

### 3.2 網路速度參考線（不用裝新套件）

**有線（2026-12-11 晚上接好）：** 兩塊板子的 `enP8p1s0` 用網路線接在同一個網段，jetson-42 是 `192.168.11.42/24`（原本的 `192.168.13.42` 也還在），jetson-43 是 `192.168.11.43/24`，1000 Mb/s 全雙工。
- **速度：** iperf3 934 Mbit/s；透過 ssh 傳 1 GB 是 108 MB/s（3 次：108.2、108.8、108.0）；ping 平均 0.25 ms。
- **用法：** 遷移時 `--to vision@192.168.11.43`。`*.local` 還是解析到 WiFi 的 IP，不要用。

**WiFi（之前只能用這個）：** 有線介面原本在不同網段（jetson-42 `192.168.13.42`、jetson-43 `192.168.11.43`），彼此 ping 不到，所以走 WiFi（`DIT_ROBOTICS_5G`，5 GHz）。透過 ssh 約 20 MB/s，實際遷移時 7–13 MB/s；ping 平均 24 ms、最高 84 ms。

```bash
dd if=/dev/zero bs=1M count=1024 | ssh vision@192.168.11.43 'cat > /dev/null'   # 透過 ssh 的實際傳輸速度
ssh vision@192.168.11.43 'iperf3 -s -1 -D' && iperf3 -c 192.168.11.43 -t 5          # 網路本身的速度（兩塊都已經有 iperf3）
ping -c 20 192.168.11.43
```

### E5 遷移

**目的：** 移到另一塊板子的停機時間，拆成 dump + 傳輸 + restore。

- **方法：** 本機（不傳輸）、網路（rsync，1 GbE 和 WiFi 都量了，見 3.2）、USB（隨身碟用手搬）。
- **大小：** memfill 64、512、2048 MB，加上 MLP。每個組合 5 次，USB 3 次。
- **計時：** 全部用 jetson-42 的時鐘量。兩塊板子的時鐘不同步，不能拿兩邊的時間戳相減。

**自動化：**

```bash
S="--sysroot $HOME/gpuckpt/sysroot"     # 兩塊板子的 glibc 不同時一定要加（見 3.1）
# 1 GbE（見 3.2）：snapshot 在兩塊板子上用同一個路徑
python3 scripts/bench.py migrate --to vision@192.168.11.43 --via rsync --sizes 64,512,mlp,2048 --reps 5 --dir ~/snap-mig $S --tag gbe
# WiFi
python3 scripts/bench.py migrate --to vision@jetson-43.local --via rsync --sizes 64,512,mlp --reps 5 --dir ~/snap-mig $S --tag wifi
python3 scripts/bench.py migrate --to vision@jetson-43.local --via rsync --sizes 2048 --reps 3 --dir ~/snap-mig $S --tag wifi-2048
# 本機（不傳輸，當作下限）
python3 scripts/bench.py migrate --via local --sizes 64,512,2048,mlp --reps 5 --dir ~/snap-mig $S
# USB：隨身碟在兩塊板子上都掛在 /mnt/snap；程式會提示什麼時候拔、插（要在 tmux 裡互動）
python3 scripts/bench.py migrate --to vision@jetson-43.local --via usb --sizes 64,512,2048,mlp --reps 3 --dir /mnt/snap/mig $S
```

- **輸出：** `e5_migration_rsync_<tag>.csv`（`gbe`、`wifi`）、`e5_migration_local.csv`、`e5_migration_usb.csv`。
- **欄位：** `dump_s`、`transfer_s`、`restore_s`，加總是 `downtime_s`。USB 用手搬的時間另外記在 `carry_s`，不算進 downtime。
- **`mlp` 的檢查：** 跟沒中斷的執行比對每個 loss，也就是檢查搬到另一塊板子後的結果仍然完全一樣。
- **sudo 密碼的傳法：** 經由 ssh 的 stdin 傳給 jetson-43，不會出現在指令列或 process list。
- **需要：** jetson-42 → jetson-43 免密碼 ssh（3.1 第 7 步），jetson-43 已經裝好（3.1）。

**手動做一次（了解流程，也可以當備案）：**

```bash
# jetson-42
./gpuckpt run --log /tmp/app.log -- ./build/memfill --mb 512 --buffers 4 --iters 600 --delay-ms 20
sleep 3
time ./gpuckpt dump ~/snap-mig                                                    # dump
time rsync -a --delete ~/snap-mig/ vision@jetson-43.local:/home/vision/snap-mig/  # 傳輸
time ssh vision@jetson-43.local 'cd ~/gpuckpt && CRIU=/opt/criu/sbin/criu ./gpuckpt restore ~/snap-mig' < /dev/null  # restore
ssh vision@jetson-43.local 'sleep 15; tail -3 /tmp/app.log'                        # 要看到 verify OK
```

**USB 版：**
1. `dump` 直接寫到 jetson-42 的 `/mnt/snap/mig`，然後 `sync && sudo umount /mnt/snap`。
2. 把隨身碟搬到 jetson-43，用碼表記錄搬運時間，報告時另外列。
3. 在 jetson-43 `mount` 後，從 `/mnt/snap/mig` restore。

**常見失敗：**
- **PID 被占用：** CRIU 還原時要用原本的 PID，jetson-43 上不能有同一個 PID 的程式。
- **檔案不一致：** 兩邊的檔案或路徑不同時，回到 3.1 的第 5 步比對 checksum。

**簡報 Goal 頁的 demo（2026-12-12 01:30；Goal 頁現在是備用頁第 16 頁）：** 為了在 Goal 頁放真的 log，另外跑了一次 MLP 搬遷。

```bash
python3 scripts/bench.py migrate --to vision@192.168.11.43 --via rsync --sizes mlp --reps 1 --dir ~/snap-demo $S --tag demo
# 對照組：同一個 sysroot，不經過 shim，跑到底
$(ls ~/gpuckpt/sysroot/ld-linux*) --library-path ~/gpuckpt/sysroot build/mlp_train --iters 1500 --print-every 20 > /tmp/demo-clean.log
```

- **結果：** 在第 240 個 iteration 之後暫停；snapshot 19 MB；停機 1.25 s（dump 0.24、傳輸 0.57、restore 0.44）。
- **比對：** 76 個 loss 和最後的 weights checksum（`-2.531686563409e+02`）都跟對照組完全一樣。
- **檔案：** `results/jetson-42/demo/`（`demo-42.log` 是暫停前的 log，`demo-43.log` 是 jetson-43 上的完整 log，`demo-clean.log` 是對照組）。兩塊板子上的 `~/snap-demo` 已刪除。
- **注意：** log 的 `t=` 欄是各自板子開機後的時間，不能跨板子相減，所以簡報上沒有放。

---

## 第 4 階段：E7 對照組（`cuda-checkpoint` + CRIU）

**目的：** 同一台機器、同一個 workload，比較 driver 層做法（CRIUgpu 用的）和我們的做法。

**實際做法：** 原本計畫用 RTX 3050 筆電，最後在 yoshi（RTX 4090 工作站）上跑，結果和機器細節見上面「E7 完成」。下面的步驟照原本的寫法留著，指令在 yoshi 上一樣能用。

1. **確認環境：**
   - `nvidia-smi`：driver ≥ 550。
   - `criu --version`：≥ 3.17。apt 沒有或太舊的話，照第 1 階段從原始碼編，放在 `/opt/criu`，再 `export CRIU=/opt/criu/sbin/criu`。
   - 不要為了這個實驗換 driver。
2. **取得工具：**
   ```bash
   git clone https://github.com/NVIDIA/cuda-checkpoint ~/cuda-checkpoint
   CKPT=~/cuda-checkpoint/bin/x86_64_Linux/cuda-checkpoint
   ```
3. **跑一次 driver 層 checkpoint**（程式正常啟動，不用 shim）：
   ```bash
   make && mkdir -p /tmp/cc-img
   setsid -f ./build/memfill --mb 512 --buffers 4 --iters 600 --delay-ms 20 > /tmp/cc.log 2>&1 < /dev/null
   PID=$(pgrep -n memfill); sleep 3
   time sudo $CKPT --toggle --pid $PID                                    # GPU 狀態 → host 記憶體
   time sudo criu dump -t $PID -D /tmp/cc-img -o dump.log               # 存整個 process
   time sudo criu restore -D /tmp/cc-img -o restore.log --restore-detached
   time sudo $CKPT --toggle --pid $PID                                    # host 記憶體 → GPU
   sleep 15; tail -3 /tmp/cc.log                                         # 要看到 verify OK
   ```
4. **同一台機器跑我們的做法：**
   ```bash
   python3 scripts/bench.py sizes --reps 5 --sizes 64,256,512,1024,2048 --dir /tmp/snap-ours
   ```
5. **自動跑完整組**（兩種做法都用 64–2048 MB，各 5 次）：
   ```bash
   read -s SUDO_PASS; export SUDO_PASS
   python3 scripts/bench.py baseline --reps 5 --cuda-checkpoint $CKPT
   # 選做：改用 CRIU 4.x 的 CUDA plugin（CRIUgpu 的做法）；plugin 先在 CRIU 原始碼裡 make cuda_plugin
   python3 scripts/bench.py baseline --reps 5 --plugin --criu-libdir ~/criu-src/plugins/cuda --tag plugin
   ```
   - **輸出：** `e7_baseline.csv`，拆成四段：`ckpt_toggle_s`（GPU → host）、`criu_dump_s`、`criu_restore_s`、`restore_toggle_s`（host → GPU）。
   - **我們的做法：** 第 4 步寫到 `e2_sizes_snap-ours_full.csv`。

---

## 第 5 階段：畫圖與填簡報

- 每個實驗一張圖，放在備用頁第 20–25 頁；正式報告第 9–11 頁再把它們照三個問題整理（見下面幾條）。
- 圖直接畫在簡報裡（用 CSV 的數字），匯出的 PDF 才會是向量圖，所以不另外寫畫圖程式。
- 每張圖都標註：板子、功耗模式、次數（中位數，誤差線用最小值到最大值）。
- E5 用堆疊長條圖，分成 dump / 傳輸 / restore；E2 用折線圖。
- **已完成（2026-12-11）：** E1–E6 填進第 12–14 頁，E7 還是「RESULT PENDING」。數字直接寫在 `index.tsx` 的圖表元件裡（`e2`、`StorageChart`、`MigrationChart`、`ColdChart`、`OverheadRow`）。
- E5 的 `2 GB · WiFi` 已經換成 5 次的中位數。
- **2026-12-11 晚上：** E5 圖改成 512 MB 和 2 GB 各三列（本機 / 1 GbE / WiFi），原本 1 GbE 的估計換成實測；MLP 的列拿掉，數字寫在 Finding（1 GbE 1.3 s）。新增第 16 頁（E10），其他「of 4」改成「of 5」。
- E7 已填進第 14 頁（取代原本的預留欄）。
- **2026-12-12 重排成 10 分鐘版本：**
  - **正式報告：** 13 頁，結果照三個問題排：能用嗎（第 9 頁）、代價多少（第 10 頁）、何時值得（第 11 頁）。
  - **Goal 頁：** 改放上面 E5 那次 demo 的真 log。
  - **合併的頁面：** 流程和工程合成一頁，相關研究和批評合成一頁；Status 頁拿掉，內容併進「限制與下一步」。
  - **講稿：** 正式報告的部分 1,187 字，約 9–10 分鐘。
  - **備用頁：** 原本 6 頁結果、實驗總表和工程細節移到 References 後面，標成 Backup，講稿保留，問答時用。
- **2026-12-14 加上實機 demo 影片：**
  - **新增第 8–9 頁：** 「How it runs」之後放兩段錄影（`video/demo-single-small.mp4`、`video/demo-migrate-small.mp4`）：jetson-42 上的 YOLOv3 做 checkpoint 再 restore（dump 2.82 s、restore 1.38 s），以及搬到 jetson-43（1.9 GB，複製 17.5 s，停機 21.7 s）。每塊板子讀自己的鏡頭，只有偵測程式被 checkpoint 和搬移。
  - **加速：** `video/cut-demos.py` 只加速等待的部分（載入、rsync、log 捲動），畫面標「N× speed」，checkpoint 和 restore 保持原速；兩段各約 33 s。換頁時影片從頭播，PDF 匯出顯示靜止畫面。
  - **結果頁移到 11–13 頁，備用頁移到 19–24 頁。**
  - **講稿：** 重寫成影片旁白，demo 頁按影片秒數分段。給語音模型的逐字稿在 `video/narration.md` 和 `video/tts/`；用 150 wpm 試念全長約 8.9 分鐘。
- **2026-12-19 改成 5 分鐘 demo 影片：** 課程規定 demo 影片最長 5 分鐘，評分是報告 50%（清晰度、時間、動機、創意）、實作 50%（完整性、難度、說明、AI 使用）。
  - **正式報告：** 13 頁：Cover、Why、Gap、Architecture、Same address、How it runs、兩段 demo（第 7–8 頁）、三個問題（第 9–11 頁）、**新增「How we used AI」（第 12 頁）**、Takeaway。
  - **移到備用頁：** Goal（第 16 頁）、Related work（第 17 頁）、Limits（第 18 頁），講稿保留；實驗圖在第 20–25 頁。
  - **Demo 重剪：** 不放 darknet 載入；跨板那段的 dump 改成原速（原本 2×）。單板 28.0 s、跨板 28.4 s（原本各約 33 s）。
  - **講稿：** 20 段，用 macOS Samantha 語音 150 wpm 試念（`say -v Samantha -r 150`；預設的 Siri 語音不理會 `-r`）旁白 251 s，全片約 4 分 32 秒。
  - **10 分鐘報告另成一份：** 原本 15 頁的版本原封不動放到 `presentation/slides/gpu-ckpt-jetson-talk/`（匯出 `gpu-ckpt-jetson-talk.pdf`、`.pptx`），講稿在 `video/talk-10min/`，demo 是原本約 33 s 的剪法（`cut-demos.py talk`）。

## 程式狀態

已完成，並在板子上跑過 E1–E6、E8–E11，E7 在 yoshi 上跑（2026-12-11）：

| 改動 | 給哪個實驗 |
|---|---|
| `gpuckpt`、`bench.py`：環境變數 `CRIU` 指定 CRIU 執行檔 | 全部（完整模式） |
| `bench.py`：CSV 檔名帶上模式和資料夾名稱；`--tag` 加後綴 | 全部 |
| `bench.py`：每次執行自動存 `env-<子命令>.txt` | 全部 |
| `bench.py --drop-caches`：dump 和 restore 之間清掉 page cache | E4 |
| `bench.py migrate`：本機 / rsync / USB，計時拆成 dump、傳輸、restore | E5 |
| `bench.py baseline`：`cuda-checkpoint` + CRIU 的四段計時 | E7 |
| `workloads/callbench.cu`、`bench.py latency` | E6b |
| `bench.py resume`：還原既有的 snapshot，比對沒中斷的參考 | E8 |
| `scripts/build-samples.sh`、`bench.py coverage` | E9 |
| shim / proxy 轉送 `cublasCreate`、`cublasDestroy`、`cublasSgemm`（proxy 第一次用到才 `dlopen` cuBLAS） | E10 |
| proxy 先關 listening socket 再叫 app 暫停（修 app 在 checkpoint 時偶爾自己結束的 race） | E10 遷移，其實全部 |
| `gpuckpt`、`bench.py`：環境變數 `GPUCKPT_BUILD` 指定 shim/proxy 的資料夾 | E10 |
| `scripts/build-darknet.sh`、`bench.py yolo`；`--to` 時跑到一半搬到另一塊板子 | E10 |
| `bench.py finetune`；`build-darknet.sh` 也下載 coco128、產生 `yolov3-tiny.conv.15`；`--ckpt-only` 只跑中斷的那組；darknet 結束後才讀 log | E11 |
| `bench.py baseline --plugin --criu-libdir DIR`：從編譯資料夾載入 CRIU 的 CUDA plugin | E7 |

還沒做（選做）：
- 壓縮的計時寫進 CSV（E4，目前用手動指令）。
- E9 指出的兩件事：在 proxy 回答裝置屬性查詢；忽略沒用到的 `__device__` 變數，只有真的被存取時才中止。
