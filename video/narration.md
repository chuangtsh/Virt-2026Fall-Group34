# 影片旁白逐字稿（5 分鐘版）

課程規定 demo 影片最長 5 分鐘。評分：報告 50%（清晰度、時間、動機、創意），實作 50%（完整性、難度、說明、AI 使用：鼓勵用 AI，但要說明怎麼用）。
影片 = 簡報第 1–13 頁加旁白，第 7、8 頁是實機 demo 影片，第 12 頁說明我們怎麼用 AI。第 14 頁以後是參考文獻和備用頁，不放進影片。
另外那場 10 分鐘報告用另一份投影片（`presentation/slides/gpu-ckpt-jetson-talk/`），講稿在 `video/talk-10min/`。

- **語音模型的輸入：** `tts/` 裡每個 `.txt` 是一段音檔，請各生成一個同名音檔（例如 `tts/02-why.txt` → `audio/02-why.wav`）。
  這些檔案已經寫成「念出來的樣子」：數字寫成英文字、縮寫拆開，語音模型不用自己猜。
- **下面的「全文」** 是正常寫法（有數字），跟簡報 presenter view 裡的 speaker notes 一樣，給人看、對稿用。
- **長度：** 用 macOS 的 Samantha 語音以每分鐘 150 字試念（`say -v Samantha -r 150`），旁白共 251 s；加上兩段 demo 影片和每頁約 1 s 的停頓，全片約 **4 分 32 秒**。
  每分鐘 135 字約 4 分 55 秒，所以語速不要比 140 慢，全片控制在 **4 分 50 秒以內**。
- **Demo 影片：** 只加速等待的部分（rsync 複製、等待、log 捲動），畫面上有「N× speed」標示。checkpoint 和 restore 本身都是原速。
  原始錄影在 `video/demo-*-small.mp4`，剪輯腳本是 `video/cut-demos.py video`，輸出到 `presentation/slides/gpu-ckpt-jetson/assets/`。

## 時間表

一般頁：頁面停留時間 = 音檔長度 + 約 1 秒。Demo 頁：頁面長度 = 影片長度，各段音檔在影片的指定秒數開始播，**而且不能超過「最長」**，否則會蓋到下一句。

| 頁 | 音檔 | 在該頁開始 | 最長 | 試念長度（150 wpm） | 畫面上 |
| --- | --- | --- | --- | --- | --- |
| 1 | `01-cover` | 0:00 | – | 10.5 s | 封面 |
| 2 | `02-why` | 0:00 | – | 20.0 s | Why checkpoint |
| 3 | `03-gap` | 0:00 | – | 14.5 s | 現有工具需要 driver |
| 4 | `04-architecture` | 0:00 | – | 21.8 s | shim / proxy 架構 |
| 5 | `05-same-address` | 0:00 | – | 19.1 s | 相同 GPU 位址 |
| 6 | `06-flow` | 0:00 | – | 19.9 s | checkpoint / restore / migrate 流程，CRIU 在 Jetson 上的工程 |
| 7 | `07a-demo-restore` | 0:00 | 6.5 s | 5.9 s | jetson-42 上 YOLOv3 偵測中 |
| 7 | `07b-demo-restore` | 0:06.5 | 6.5 s | 6.2 s | `gpuckpt dump`（原速 2.8 s），程序消失，鏡頭下方轉紅 |
| 7 | `07c-demo-restore` | 0:13.0 | 8.5 s | 7.6 s | `gpuckpt restore`（原速 1.4 s），log 從 frame 56 接到 60 |
| 7 | `07d-demo-restore` | 0:21.5 | 6.5 s | 3.7 s | 同一個 PID 的總結 |
| 8 | `08a-demo-migrate` | 0:00 | 3.5 s | 2.0 s | jetson-42 偵測中 |
| 8 | `08b-demo-migrate` | 0:03.5 | 4.5 s | 3.2 s | dump（原速） |
| 8 | `08c-demo-migrate` | 0:08.0 | 7.2 s | 6.0 s | rsync 1.9 GB（3× 速） |
| 8 | `08d-demo-migrate` | 0:15.2 | 6.3 s | 5.3 s | jetson-43 restore，換成它自己的鏡頭 |
| 8 | `08e-demo-migrate` | 0:21.5 | 6.9 s | 6.2 s | jetson-43 上同一個 PID，停機 21.7 s |
| 9 | `09-q1-work` | 0:00 | – | 19.4 s | Q1：能不能用 |
| 10 | `10-q2-cost` | 0:00 | – | 21.3 s | Q2：成本 |
| 11 | `11-q3-worth` | 0:00 | – | 17.7 s | Q3：何時值得 |
| 12 | `12-ai` | 0:00 | – | 29.7 s | 我們怎麼用 AI、怎麼檢查 |
| 13 | `13-takeaway` | 0:00 | – | 11.0 s | 結論、Thank you |

第 7 頁影片 28.0 s，第 8 頁 28.4 s（最後一格停住 1.2–1.5 s，讓最後一句講完）。

## 發音對照

`tts/` 已經照右欄寫好。如果你的模型念縮寫念得好，可以換回左欄。

| 原文 | 念法 | 備註 |
| --- | --- | --- |
| CRIU | kree-you | 也可以逐字母念「C R I U」 |
| CRIUgpu | kree-you G P U | 論文名稱 |
| cuda-checkpoint | NVIDIA's CUDA checkpoint tool | |
| LD_PRELOAD | L D preload | |
| API / ID / SSH / RTX | A P I / I D / S S H / R T X | |
| RTX 4090 | R T X forty-ninety | |
| YOLOv3 | Yo-lo version three | 分開念 yo-lo，字幕仍寫 YOLOv3 |
| jetson-42 / jetson-43 | Jetson forty-two / forty-three | |
| 1 GbE | gigabit Ethernet | |
| GB / µs | gigabytes / microseconds | |
| Llama 3.1 | Llama three point one | |

## 全文

**1. Cover**
Hello. In five minutes, we show how we save a running CUDA program on a Jetson and resume it later, even on another board, with no checkpoint support in the driver.

**2. Why checkpoint a GPU program**
Why checkpoint a GPU program? Training Llama 3.1 was interrupted 419 times in 54 days. Edge boards run unattended, on power that can fail; our lab lost power mid-experiment. Work may need to move to another board. And what a board learned on its own cannot be downloaded again.

**3. The gap**
Existing tools need the driver. NVIDIA's cuda-checkpoint, which CRIUgpu builds on, runs on datacenter drivers; the Jetson driver has no checkpoint API, and its stock kernel has CRIU turned off.

**4. Architecture**
Our key idea is API remoting. A small shim, loaded with LD_PRELOAD, replaces the CUDA runtime in the unchanged app and forwards every call to a proxy. Only the proxy opens the GPU. So CRIU can freeze the app like any process, and the proxy saves GPU memory itself, like a hypervisor's device model.

**5. Same address**
The catch: the app keeps raw GPU pointers, and CRIU restores them unchanged, so every buffer must come back at the same address, even on another board. The proxy reserves one fixed 16 GB range with CUDA's virtual memory API, and maps each buffer back at its old offset.

**6. How it runs**
A checkpoint drains GPU work, saves buffers and kernels, and lets CRIU freeze the app; restore is the reverse. Just running CRIU on a Jetson took real work: a rebuilt kernel with five CRIU options and matching GPU modules, and CRIU built from source, because apt's version crashed on every restore.

**7. Demo 1: checkpoint and restore on one board**（影片 28.0 s）
- [0:00] YOLOv3 in darknet, unchanged, detecting objects on jetson-42.
- [0:06.5] Checkpoint: 1.25 GB in 2.8 seconds, and the process is gone.
- [0:13.0] Restore takes 1.4 seconds, and it carries on where it stopped: frame 56, then frame 60.
- [0:21.5] Same process ID. The program never knew it was stopped.

**8. Demo 2: move it to the other board**（影片 28.4 s）
- [0:00] Now we move it to the other board.
- [0:03.5] Checkpoint on jetson-42, as before.
- [0:08.0] The 1.9 GB snapshot crosses gigabit Ethernet in 17.5 seconds.
- [0:15.2] Restore on jetson-43, and it keeps detecting, through its own camera.
- [0:21.5] Same process ID, on another board. Downtime: 21.7 seconds.

**9. Q1: does it work?**
Does it work? Restore is exact: all 20 restored training runs match a run never stopped, down to every loss value, and the detector finds the same 2,406 boxes, restored or moved. The limit is coverage: only 1 of 31 NVIDIA samples can be checkpointed today.

**10. Q2: what does it cost?**
What does it cost? Saving 2 GB takes about 3 seconds; moving them, 24, mostly on the network. Each call that waits pays 16 microseconds: 2 to 4 percent on real work. And on an RTX 4090, we are not slower than the driver route: 2.3 against 2.9 seconds.

**11. Q3: when is it worth it?**
When is it worth it? When state is slow to rebuild. A restored detector is back 3.5 times sooner than a fresh start, but moving it does not pay. Training does: a restore keeps all progress in 4.4 seconds; redoing it from darknet's backup takes 41.

**12. How we used AI**
How did we use AI? Claude Code, a coding agent, wrote the code with us, built the kernel, ran all 11 experiments over SSH, and drafted these slides and this script. We set the rules: other teams share these boards, so nothing was upgraded, and every reboot needed our OK. And we took nothing on trust: a restore passes only if it matches a run never stopped, and when Gemini's first plan guessed a paper and its timings, we left them out.

**13. Takeaway**
A layer between the program and the GPU turns closed driver state into state we own: exact, cheap per call, and worth it whenever state is slow to rebuild. Thank you.
