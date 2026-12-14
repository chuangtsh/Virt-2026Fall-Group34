# Handoff: GPU checkpoint/restore on Jetson (status as of 2026-12-12)

Read this first, then `README.md` for how the code is used and `EXPERIMENTS.md` for every
experiment's commands, numbers and caveats (Traditional Chinese). Plan and background:
https://claude.ai/artifact/27MQaUyWyyNrxHg4oC2L1i (its status section predates the results below).

## The project in one paragraph

Course final (10-minute talk; graded 50% difficulty, 30% completeness, 20% presentation):
checkpoint a running CUDA program on a Jetson and restore it later, on the same or another board.
NVIDIA's own tool (`cuda-checkpoint`, used by the CRIUgpu paper) does not work on Jetson: the
Jetson driver has no checkpoint API. So we virtualize the GPU at the CUDA API level (API remoting).
The app runs with `LD_PRELOAD=libgpushim.so`, which sends every CUDA call over a Unix socket to
`gpu-proxy`. The proxy is the only process that touches the GPU. At checkpoint time the proxy saves
GPU memory and loaded kernels to `gpu.img`, and CRIU saves the app process, which holds no GPU
device files. On restore, the proxy puts every buffer back at the **same GPU address**, using
the CUDA VMM API to reserve one fixed 16 GB address range, so pointers inside the app remain valid.

## Status at a glance

| Part | State |
| --- | --- |
| Shim + proxy + `gpuckpt` controller + workloads + `bench.py` | Done; also forwards cuBLAS create/destroy/SGEMM, enough for darknet |
| Full checkpoint/restore (GPU + CRIU 4.3.1) | Works on both boards |
| CRIU-enabled kernel (`5.15.148-criu-tegra`) | Installed and the default boot entry on both boards |
| Migration jetson-42 → jetson-43 | Works over 1 GbE and WiFi, with `--sysroot` (the boards' glibc differ) |
| Experiments E1–E11 | All done; CSVs and logs in `results/`, write-up in `EXPERIMENTS.md` |
| Talk | 10-minute deck, 15 pages (two of them demo videos) plus backup slides; PDF and PPTX in `presentation/export/`; narration script for the recorded talk in `video/narration.md` |

## Results in one table

Medians of 5 runs unless noted. "Identical" means every printed loss value and the final weight
checksum match a run that was never stopped.

| | Question | Result |
| --- | --- | --- |
| E1 | Is restore exact? | 20 / 20 restored training runs identical (2 boards × full / GPU-only × 5 pause points); 77 / 77 memfill restores verified |
| E2 | How does cost grow? | Linear in GPU memory, ≈ 650 MB/s to save: 2 GB dumps in 3.2 s, restores in 1.5 s; 3 GB peaks at 6 GB of the board's 7.6 GB |
| E3 | Faster than starting over? | Small MLP: start 0.16 s vs. restore 0.26 s, so restore wins after 25 steps |
| E4 | Where is the I/O bottleneck? | RAM disk dumps 2× faster than NVMe; zstd shrinks snapshots only 1.00–1.12× |
| E5 | What does moving cost? | 2 GB: 5 s on one board, 24 s over 1 GbE (77% on the wire), 193 s over WiFi; the MLP (19 MB) moves in 1.3 s |
| E6 | What does interception cost? | +16 µs per call that waits for a reply, +1–4 µs otherwise; +2% per MLP training step |
| E7 | How close to driver support? | On an RTX 4090 (yoshi), 2 GB: ours dumps 2.3 s / restores 0.6 s, cuda-checkpoint + CRIU 2.9 s / 1.2 s; CRIU's CUDA plugin within 0.05 s of the latter |
| E8 | Does a snapshot survive a power cut? | Yes: 3 / 3 restores after the lab's power cut identical to step 5000 |
| E9 | What runs unchanged? | 1 of 31 NVIDIA samples can be checkpointed; device queries and hidden `__device__` variables block 16 more |
| E10 | Real detector? | darknet YOLOv3: the same 2,406 boxes native, restored and moved; +3.7% per image; restore 1.4 s vs. start over 5.2 s; moving 2 GB takes 24 s |
| E11 | Is training progress kept? | YOLOv3-tiny fine-tuning: no jump in loss after a move (p = 0.18) or a restore (p = 0.79); restore 4.4 s, move 21 s, vs. 41 s / 110 s to restart from backup / scratch |

Page 4 of the deck shows a real move recorded for the talk: `results/jetson-42/demo/`. Pages 8–9 play
screen recordings of YOLOv3 being checkpointed and restored on jetson-42, then moved to jetson-43
(originals in `video/`, sped-up cuts made by `video/cut-demos.py`).

## Machines

Both boards are **Jetson Orin Nano Super 8 GB**, not the original Jetson Nano: JetPack 6.2.1,
L4T R36.4.7, Ubuntu 22.04, CUDA 12.6, 6 cores, 1 TB NVMe. The boards are shared with other teams:
simulate apt first, prefer user-space changes, ask before reboots.

| Machine | ssh | State |
| --- | --- | --- |
| jetson-42 | `vision@jetson-42.local` (WiFi), `192.168.11.42` (1 GbE) | CRIU kernel default; CRIU 4.3.1 in `/opt/criu`; project in `~/gpuckpt`, sysroot in `~/gpuckpt/sysroot`; darknet in `~/darknet`; kernel sources in `~/criu-kernel` |
| jetson-43 | `vision@jetson-43.local` (WiFi), `192.168.11.43` (1 GbE) | Same kernel, CRIU, project, sysroot and `~/darknet` (copied from jetson-42, not rebuilt) |
| yoshi | `justinshih@192.168.50.63` | x86 RTX 4090 workstation used for E7; its GPU is shared with another project's jobs, so ask before using it. What we installed there, and how to remove it: change log in `EXPERIMENTS.md` |
| urithiru | laptop | First tests only (RTX 3050, CUDA 12.4): `results/urithiru/` |

The boards share a direct 1 GbE cable (`enP8p1s0`); use the `192.168.11.x` addresses for
transfers, since `*.local` resolves to the much slower WiFi.

Two builds on the boards: `~/gpuckpt/build` (E1–E9) and `~/gpuckpt/build-blas` (cuBLAS
forwarding plus the proxy race fix, E10–E11; select it with `GPUCKPT_BUILD`).

## How CRIU restore was fixed

`criu restore` first crashed with signal 11, even for a plain shell loop. The cause was **rseq**:
glibc 2.35 registers an rseq area in every thread, and apt's CRIU 3.16 cannot restore it. CRIU
4.3.1 built from source, installed in `/opt/criu` next to apt's 3.16, fixed it; point the tools at
it with `CRIU=/opt/criu/sbin/criu`.

## What is left

1. **Talk:** team member names on the cover (page 1). The talk is delivered as a recorded video: the
   narration in `video/tts/` (one clip per page, demo pages split at the video's cue times) is
   voiced with a TTS model; read at 150 words per minute it comes to about 8.9 minutes.
2. **Related work:** the LAAS-SARA paper (hal-05497213) is still unread and not in the deck. Its
   content in the original Gemini chat was guessed, not checked.
3. **Plan document:** its status section is out of date (shared document; update with the team).
4. **Code, if there is time** (from E9 and E6): answer device property queries in the proxy;
   ignore `__device__` variables until they are used; send large copies through shared memory.
5. **Cleanup at the end of the course:** yoshi (undo commands in the `EXPERIMENTS.md` change log);
   on the boards, `~/darknet` (both), `~/cuda-samples` and `~/cuda-samples-bin` (jetson-42) and snapshot folders can go, and the stock kernel is
   one boot-menu choice away (below).

## How the Jetson kernel was built (to reproduce)

The CRIU options are off in the stock Jetson kernel, so a new kernel was built **next to** the stock one.
Nothing was flashed, and the stock kernel is untouched.

1. NVIDIA public sources **R36.4.4** (`public_sources.tbz2`; no R36.4.7 sources exist, 36.4.7 is an
   apt-only update and the user-space driver works with this kernel) extracted to
   `~/criu-kernel/Linux_for_Tegra/source` (kernel, nvidia-oot, nvgpu, hwpm, nvdisplay).
2. `.config` = the running kernel's `/proc/config.gz` plus `CONFIG_CHECKPOINT_RESTORE`, `UNIX_DIAG`,
   `PACKET_DIAG`, `NETLINK_DIAG`, `USERFAULTFD` (`make olddefconfig`).
3. `scripts/build-criu-kernel.sh` on the board builds the kernel and NVIDIA's out-of-tree modules
   with `LOCALVERSION=-criu-tegra` (about 33 minutes on the Orin Nano).
4. `sudo scripts/install-criu-kernel.sh --default` installs:
   - modules to `/lib/modules/5.15.148-criu-tegra`
   - `/boot/Image.criu`
   - `/boot/initrd.criu`: the stock initrd with its 15 modules (NVMe, PCIe, Ethernet, …)
     swapped for the new build. NVMe is a module on this kernel, so it must be there.
   - a `LABEL criu` boot entry made the default; the original is kept as `extlinux.conf.stock`
5. jetson-43 got the installed kernel copied from jetson-42 (`install-criu-kernel.sh --from DIR`,
   which rebuilds the initrd from jetson-43's own); see `EXPERIMENTS.md` 3.1.

**To go back to stock:** pick "primary kernel" in the boot menu (monitor + keyboard, 3-second window),
or set `DEFAULT primary` in `/boot/extlinux/extlinux.conf`.

## Gotchas that cost time

- **Board clock resets to 1970 on every reboot** (no RTC battery, NTP doesn't sync). HTTPS and apt
  then fail with "certificate not yet valid". Fix: `sudo date -s "<current time>"`, e.g. from a
  laptop: `ssh j42 "sudo date -s '$(date -R)'"`.
- **CRIU checks the build-ID of every mapped file.** The boards' glibc differ by one patch release,
  so a move between them fails with "has bad build-ID" unless the app runs on the shared sysroot.
- **rsync's delta transfer** reused the previous snapshot on the target and made repeated runs look
  ten times faster; `bench.py migrate` now empties the target first.
- **darknet buffers stdout** when it goes to a file, so read its log only after it exits.
- **CRIU restores the original PID**, so that PID must be free on the target board.
- `pkill -f gpu-proxy` run through `ssh host "..."` matches the ssh command's own text and kills
  your session. Use `pkill -x gpu-proxy`.
- `ssh host 'long command &'` hangs unless stdin is closed: add `< /dev/null`.
- CRIU needs root, so `gpuckpt dump/restore` call `sudo` and read the password from `SUDO_PASS`.
- Apps must be built with `nvcc -cudart shared` so the shim can replace the CUDA runtime.
- Unsupported (by design): device queries, `__device__`/`__constant__` globals, streams/events,
  cuDNN/PyTorch. A checkpoint takes effect at the app's next CUDA call that waits for a reply.
