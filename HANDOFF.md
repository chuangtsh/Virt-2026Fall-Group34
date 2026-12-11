# Handoff: GPU checkpoint/restore on Jetson (status as of 2026-12-11)

Read this first, then `README.md` for how the code is used. Full plan and background
(architecture diagram, experiments E1–E7, relation to the papers):
https://claude.ai/artifact/27MQaUyWyyNrxHg4oC2L1i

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
| Shim + proxy + `gpuckpt` controller + 2 workloads + `bench.py` | Done, tested on laptop and jetson-42 |
| GPU-only checkpoint/restore (`--gpu-only`: app stays alive, proxy is killed and rebuilt from the snapshot) | **Works**: output identical to an uninterrupted run, on laptop and jetson-42 |
| CRIU-enabled kernel on jetson-42 | **Installed and booted** (`5.15.148-criu-tegra`); `criu check` = "Looks good"; GPU, CUDA, Ethernet OK |
| Full checkpoint/restore (GPU + CRIU) on jetson-42 | **Blocked**: CRIU restore crashes, see "Current blocker" |
| jetson-43 | Stock kernel; CUDA toolkit 12.6 installed; project not yet built there |
| Migration j42 → j43 | Not started (needs the blocker fixed and j43 on the same kernel) |
| Experiments on Jetson (E1–E6), charts, slides | Not started (laptop results only, in `results/urithiru/`) |
| E7 baseline (`cuda-checkpoint` on the laptop's RTX 3050) | Not started |

## Hardware (not what the assignment says)

Both boards are **Jetson Orin Nano Super 8 GB**, not the original Jetson Nano: JetPack 6.2.1,
L4T R36.4.7, Ubuntu 22.04, kernel 5.15.148-tegra, CUDA 12.6, 6 cores, 1 TB NVMe. Mention this in the
talk; it changes the story (unified memory, 2 MB VMM granularity, no `cuCheckpoint*` API).

| Board | ssh | User | State |
| --- | --- | --- | --- |
| jetson-42 | `vision@jetson-42.local` | vision (ask the team for the password) | CRIU kernel is the default boot entry; project in `~/gpuckpt`; kernel sources/build in `~/criu-kernel` |
| jetson-43 | `vision@jetson-43.local` | vision | Stock; CUDA toolkit, build-essential, libssl-dev installed |

The laptop used so far: x86_64, Ubuntu 26.04, RTX 3050 4 GB, CUDA 12.4. Builds there need
`g++-13` (the Makefile picks it up automatically).

## Results so far

All "identical" checks compare every printed loss value and the final weight checksum against a run
that was never interrupted.

| Test | Where | Result |
| --- | --- | --- |
| Shim vs. native, MLP training | laptop | Identical output |
| GPU-only ckpt/restore, MLP (10.6 MB GPU state) | laptop | Identical; save 14 ms, restore 164 ms |
| Same | jetson-42 | Identical; save 40 ms, restore 138 ms |
| GPU-only ckpt/restore, memfill 1 GB (8 buffers) | laptop | All 268,435,456 words verified; save 0.95 s, restore 0.78 s |
| E2 sizes, 64 / 512 MB | laptop | save 0.06 / 0.43 s, restore 0.31 / 0.54 s, verify OK |
| E6 shim overhead, MLP hidden 256–2048 | laptop | 0–0.4% (one −22% first-run warm-up outlier) |
| Same-address re-reservation of the VMM range | laptop + jetson-42 | Same address every time |

CSVs: `results/urithiru/` (laptop). Jetson CSVs will go to `results/<hostname>/`.

## Current blocker: CRIU restore segfaults on jetson-42

`gpuckpt dump` (GPU + CRIU) succeeds, but `criu restore` fails with
`Error (criu/cr-restore.c:1480): <pid> killed by signal 11`. What has been established:

1. It is not our code. A plain `sh -c 'while true; do echo $i; sleep 0.2; done'` loop crashes on restore the same way.
2. The cause is **rseq**. glibc 2.35 (Ubuntu 22.04) registers an rseq area in every thread; CRIU
   gained rseq support only in **3.17**, and apt gives **3.16.1**. Started with
   `GLIBC_TUNABLES=glibc.pthread.rseq=0`, the same shell loop dumps and restores fine and keeps counting.
3. `gpuckpt run` now sets that tunable for the app, **but the CUDA app still failed to restore**,
   and the reason has not been looked at yet. Start at `/tmp/gpuckpt-bench/e1/criu/restore.log` on
   j42 (read with sudo), and check that the tunable really reaches the app:
   `cat /proc/<pid>/environ | tr '\0' '\n' | grep GLIBC`.

**Recommended next step:** build CRIU from source (v3.19 or v4.x, both support rseq and arm64)
on j42 instead of the apt package, then rerun
`SUDO_PASS=... python3 scripts/bench.py correctness --reps 2`. Build deps on Ubuntu 22.04 are roughly
`libprotobuf-dev libprotobuf-c-dev protobuf-c-compiler protobuf-compiler python3-protobuf
libcap-dev libnl-3-dev libnet1-dev pkg-config libbsd-dev libgnutls28-dev libnftables-dev
libdrm-dev uuid-dev asciidoctor`. If that also fails, the fallback for the talk is the GPU-only
mode, which already works. Present CRIU as the next step and show the shell-loop result as evidence.

## Remaining work, in order

1. Fix the CRIU restore (above). Run E1 correctness on j42 in full mode.
2. Set up jetson-43 with the same kernel. No rebuild is needed: copy `~/criu-kernel` from j42, or
   just its `Linux_for_Tegra/source` build outputs, then run `scripts/install-criu-kernel.sh --default`
   with sudo and reboot. Build and install the same CRIU. `rsync` the project, then `make`.
3. Migration demo: `gpuckpt dump` on j42 → copy the snapshot dir (rsync or USB) → `gpuckpt restore`
   on j43. Both boards need the project at the same path (`/home/vision/gpuckpt`) and the same build.
4. Experiments on the Jetson with `scripts/bench.py`:
   - E1 `correctness`
   - E2/E4 `sizes --sizes 64,256,1024,2048 --dir /dev/shm` (and a USB drive dir for E4)
   - E3 `coldstart`
   - E6 `overhead`
   - E5 migration, timed by hand or added to `bench.py`
5. E7 baseline: NVIDIA `cuda-checkpoint` + CRIU on the laptop GPU, for comparison. The binary is in
   github.com/NVIDIA/cuda-checkpoint (`bin/x86_64_Linux/`). Needs root.
6. Charts from the CSVs, slides, plan-doc status update. The LAAS-SARA paper (hal-05497213) still
   needs reading. Its content in the original Gemini chat was guessed, not checked.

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

**To go back to stock:** pick "primary kernel" in the boot menu (monitor + keyboard, 3-second window),
or set `DEFAULT primary` in `/boot/extlinux/extlinux.conf`.

## Gotchas that cost time

- **Board clock resets to 1970 on every reboot** (no RTC battery, NTP doesn't sync). HTTPS and apt
  then fail with "certificate not yet valid". Fix: `sudo date -s "<current time>"`, e.g. from a
  laptop: `ssh j42 "sudo date -s '$(date -R)'"`.
- `pkill -f gpu-proxy` run through `ssh host "..."` matches the ssh command's own text and kills
  your session. Use `pkill -x gpu-proxy`.
- `ssh host 'long command &'` hangs unless stdin is closed: add `< /dev/null`.
- CRIU needs root, so `gpuckpt dump/restore` call `sudo` and read the password from `SUDO_PASS`.
- Apps must be built with `nvcc -cudart shared` so the shim can replace the CUDA runtime.
- Unsupported (by design): `__device__`/`__constant__` globals, streams/events, cuBLAS/cuDNN/PyTorch.
  A checkpoint takes effect at the app's next CUDA call that waits for a reply.
