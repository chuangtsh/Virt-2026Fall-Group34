# 影片旁白逐字稿（10 分鐘版）

10 分鐘報告用。投影片：`presentation/slides/gpu-ckpt-jetson-talk/`，匯出在 `presentation/export/gpu-ckpt-jetson-talk.pdf`（和 `.pptx`）。
5 分鐘 demo 影片是另一份，旁白在 `video/narration.md`。

給語音模型用的逐字稿。簡報 15 頁正式內容，第 8、9 頁是實機 demo 影片。

- **語音模型的輸入：** `tts/` 裡每個 `.txt` 是一段音檔，請各生成一個同名音檔（例如 `tts/02-why.txt` → `audio/02-why.wav`）。
  這些檔案已經寫成「念出來的樣子」：數字寫成英文字、縮寫拆開，語音模型不用自己猜。
- **下面的「全文」** 是正常寫法（有數字），跟簡報 presenter view 裡的 speaker notes 一樣，給人看、對稿用。
- **長度：** 用 macOS 內建語音以每分鐘 150 字試念，全部約 **8.8 分鐘**；每分鐘 135 字約 9.6 分鐘，所以語速不要比 135 慢。
- **Demo 影片已加速：** 只加速等待的部分（darknet 載入、rsync 複製、log 捲動），畫面上有「N× speed」標示。checkpoint 和 restore 本身都是原速。
  原始錄影在 `video/demo-*-small.mp4`，剪輯腳本是 `video/cut-demos.py talk`，輸出到 `presentation/slides/gpu-ckpt-jetson-talk/assets/`。

## 時間表

一般頁：頁面停留時間 = 音檔長度 + 約 1 秒。Demo 頁：頁面長度 = 影片長度，各段音檔在影片的指定秒數開始播，**而且不能超過「最長」**，否則會蓋到下一句。

| 頁 | 音檔 | 在該頁開始 | 最長 | 試念長度（150 wpm） | 畫面上 |
| --- | --- | --- | --- | --- | --- |
| 1 | `01-cover` | 0:00 | – | 13.4 s | 封面 |
| 2 | `02-why` | 0:00 | – | 38.9 s | Why checkpoint |
| 3 | `03-gap` | 0:00 | – | 23.5 s | 現有工具需要 driver |
| 4 | `04-goal` | 0:00 | – | 40.8 s | 目標 + MLP 遷移 log |
| 5 | `05-architecture` | 0:00 | – | 32.4 s | shim / proxy 架構 |
| 6 | `06-same-address` | 0:00 | – | 33.6 s | 相同 GPU 位址 |
| 7 | `07-flow` | 0:00 | – | 35.8 s | checkpoint / restore / migrate 流程 |
| 8 | `08a-demo-restore` | 0:00 | 8.8 s | 7.2 s | darknet 載入，jetson-42 開始偵測 |
| 8 | `08b-demo-restore` | 0:08.8 | 9.8 s | 9.4 s | `gpuckpt dump`，程序消失 |
| 8 | `08c-demo-restore` | 0:18.6 | 7.9 s | 7.6 s | `gpuckpt restore`，log 從 frame 56 接到 60 |
| 8 | `08d-demo-restore` | 0:26.5 | 6.7 s | 3.7 s | 同一個 PID |
| 9 | `09a-demo-migrate` | 0:00 | 4.6 s | 3.0 s | jetson-42 偵測中 |
| 9 | `09b-demo-migrate` | 0:04.6 | 4.0 s | 3.2 s | dump（2× 速） |
| 9 | `09c-demo-migrate` | 0:08.6 | 8.2 s | 7.9 s | rsync 1.9 GB（3× 速） |
| 9 | `09d-demo-migrate` | 0:16.8 | 7.8 s | 6.3 s | jetson-43 restore，換成它自己的鏡頭 |
| 9 | `09e-demo-migrate` | 0:24.6 | 8.3 s | 7.5 s | jetson-43 上同一個 PID，停機 21.7 s |
| 10 | `10-related` | 0:00 | – | 35.7 s | 相關研究 |
| 11 | `11-q1-work` | 0:00 | – | 42.0 s | Q1：能不能用 |
| 12 | `12-q2-cost` | 0:00 | – | 53.5 s | Q2：成本 |
| 13 | `13-q3-worth` | 0:00 | – | 46.4 s | Q3：何時值得 |
| 14 | `14-limits` | 0:00 | – | 36.0 s | 限制與下一步 |
| 15 | `15-takeaway` | 0:00 | – | 16.6 s | 結論 |

第 8 頁影片 33.2 s，第 9 頁 32.9 s（最後一格停住 1.5–2.5 s，讓最後一句講完）。

## 發音對照

`tts/` 已經照右欄寫好。如果你的模型念縮寫念得好，可以換回左欄。

| 原文 | 念法 | 備註 |
| --- | --- | --- |
| CRIU | kree-you | 也可以逐字母念「C R I U」 |
| CRIUgpu | kree-you G P U | 論文名稱 |
| cuda-checkpoint | NVIDIA's CUDA checkpoint tool | |
| LD_PRELOAD | L D preload | |
| API / ID / VM / RTX | A P I / I D / V M / R T X | |
| rCUDA | R CUDA | |
| PhoenixOS | Phoenix O S | |
| A800 / RTX 4090 | A eight hundred / R T X forty-ninety | |
| cuDNN | cue D N N | |
| YOLOv3 | YOLO version three | |
| jetson-42 / jetson-43 | Jetson forty-two / forty-three | |
| 1 GbE | gigabit Ethernet | |
| GB / MB / µs | gigabytes / megabytes / microseconds | |
| Llama 3.1 | Llama three point one | |

## 全文

**1. Cover**
Hello, everyone. In the next ten minutes, we show how we save a running CUDA program on a Jetson and resume it later, on the same board or on another one, even though the Jetson driver has no checkpoint support.

**2. Why checkpoint a GPU program**
Why checkpoint a GPU program at all? In datacenters, failures are routine: training Llama 3.1 was interrupted 419 times in 54 days, mostly by hardware. An edge board has its own reasons. It runs unattended, on power that can fail; our own lab lost power in the middle of our experiments. Work may have to move to another board, for maintenance or for free GPU memory. And a detector is slow to load, so bringing it back warm saves time. Hardest to lose is what the board learned itself, like a model fine-tuned on local data: you cannot download that again.

**3. The gap**
The tools that exist need driver support. NVIDIA's cuda-checkpoint works with desktop and server drivers, but the Jetson driver has no checkpoint functions at all; we checked on both boards. The stock Jetson kernel also has CRIU support turned off. And edge migration work only moves CPU containers. GPU state on the edge is the missing piece.

**4. Goal**
Here is our goal, shown with a real run. A training program runs on jetson-42. We checkpoint it after iteration 240, copy the 19 MB snapshot over Ethernet, and restore it on jetson-43, whose next log line is iteration 260. Downtime: 1.25 seconds. The pass condition is strict: every loss value must equal a run that was never stopped. All 76 do, and so does the final weight checksum. Three constraints: the program is unchanged, we only add LD_PRELOAD; we use no driver support; and the CPU side is plain CRIU.

**5. Architecture**
The key idea is virtualization by API remoting. A small shim replaces the CUDA runtime inside the app, and forwards every call over a Unix socket to a proxy process. Only the proxy opens the GPU. So the app becomes an ordinary process that CRIU can freeze, and the proxy saves GPU memory itself. It is the hypervisor's device model again: the guest sees a virtual device, and the host owns the real one. rCUDA and Cricket used the same split for remote GPUs.

**6. Same address**
One problem makes or breaks this. The app keeps raw GPU pointers in its own memory, and CRIU restores those bytes unchanged. So every buffer must come back at exactly the same address, even on the other board. At start-up, the proxy reserves one fixed 16 GB range with CUDA's virtual memory API, and places every buffer inside it. On restore, a new proxy reserves the same range, and maps each buffer back at its old offset. NVIDIA's cuda-checkpoint does the same, inside the driver.

**7. How it runs**
Checkpoint: the proxy drains queued GPU work, the shim disconnects, the proxy writes buffers and kernels to a file, and CRIU freezes the app. Restore is the reverse, and the app continues at its next CUDA call. Migration is checkpoint, copy, restore. Getting CRIU to run on a Jetson was real work: we rebuilt the kernel with five CRIU options and matching GPU modules, as a second boot entry. And apt's CRIU crashed on every restore, so we built CRIU 4.3.1 from source. Let's see it on a real program.

**8. Demo 1: checkpoint and restore on one board**（影片 33 s）
- [0:00] This is YOLOv3 in darknet, unchanged, detecting objects in a camera feed on jetson-42.
- [0:08.8] Now we checkpoint it: 1.25 GB of GPU memory and the process, saved in 2.8 seconds. The detector is gone.
- [0:18.6] Restore takes 1.4 seconds, and it carries on where it stopped: frame 56, then frame 60.
- [0:26.5] Same process ID. The program never knew it was stopped.

**9. Demo 2: move it to the other board**（影片 33 s）
- [0:00] Now we move the same detector to the other board.
- [0:04.6] Checkpoint on jetson-42, as before.
- [0:08.6] The 1.9 GB snapshot crosses gigabit Ethernet in 17.5 seconds, shown three times faster.
- [0:16.8] Restore on jetson-43, and it keeps detecting, through jetson-43's own camera.
- [0:24.6] Same process ID, on another board. Downtime: 21.7 seconds, mostly the copy.

**10. Related work**
Where does this sit? CRIUgpu builds on NVIDIA's driver-level checkpoint: no cost per call, but it needs datacenter drivers. PhoenixOS intercepts CUDA calls like we do, on A800 servers. Cricket is the closest earlier design. We are the only one aimed at an edge board with no driver API. The CRIUgpu paper's main argument against interception is this quote: it costs something on every call. That is fair. On Jetson there is no other way in, so instead of arguing, we measured it, and ran the driver route next to ours.

**11. Q1: does it work?**
Three questions. First: does it work? Restore is exact. All 20 restored training runs match a run never stopped, every loss and the weight checksum. So do 77 memory images up to 3 GB, 5 runs moved to the other board, and 3 restores after the real power cut. The detector from the demo finds the same 2,406 boxes on 100 images, whether restored or moved. Fine-tuning shows no jump in loss after a move. Where it stops is coverage: of 31 NVIDIA samples, only one can be checkpointed today, because we forward only part of CUDA. Two missing features block 16 more.

**12. Q2: what does it cost?**
Second: what does it cost? Saving grows linearly with GPU memory, about 650 MB per second, so 2 GB dump in about 3 seconds. Moving is dominated by the network: 2 GB take 24 seconds on gigabit Ethernet, 19 of them on the wire; you saw that in the demo. Now, the CRIUgpu critique. A call that waits for the proxy pays one socket round trip, about 16 microseconds; calls that don't wait, 1 to 4. On real work, that is 2 to 4 percent. And against the driver route, NVIDIA's cuda-checkpoint plus CRIU on an RTX 4090, we are not slower: 2.3 against 2.9 seconds to dump, 0.6 against 1.2 to restore, because the driver route copies GPU memory twice.

**13. Q3: when is it worth it?**
Third: when is it worth it? It depends on how hard the state is to rebuild. The detector: a restore brings it back in 1.4 seconds, 3.5 times sooner than starting over. But moving it is not worth it: over 20 seconds, as you saw, while the target could start its own copy in 5. Training is different. Stopped in iteration 156, restarting from darknet's backup redoes 55 iterations, 41 seconds; from scratch, 110. Restoring costs 4.4 seconds, moving 21, and both keep the progress and the optimizer's momentum. So the rule: restore whenever rebuilding is slower than loading back; move only what the target cannot rebuild.

**14. Limits and next steps**
Limits. We forward only part of CUDA, so cuDNN and PyTorch don't run yet. Big copies cross a socket at about 2 GB per second. And both boards need the same software and a free process ID. Next: device queries and header variables, which would unblock 16 more programs. And one idea straight from this course: our migration is stop-and-copy. Since the network dominates, the next step is pre-copy, like VM live migration: send the snapshot while the app still runs, and skip what the target already has.

**15. Takeaway**
To close: a layer between the program and the GPU turns closed driver state into state we own. That is what lets us save it and move it, on a board whose driver cannot. It is exact, cheap per call, and worth it whenever the state is slow to rebuild. Thank you.
