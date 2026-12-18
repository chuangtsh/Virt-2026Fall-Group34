# GPU checkpoint and restore on Jetson (user-space, no driver support needed)

**New here? Start with [HANDOFF.md](HANDOFF.md)** (status, results, what is left).

Checkpoints a running CUDA program and restores it later, on the same board or
another one, without changing the program. Plan and background:
https://claude.ai/artifact/27MQaUyWyyNrxHg4oC2L1i

## How it fits together

```
 app (unchanged)  --LD_PRELOAD-->  libgpushim.so  --Unix socket-->  gpu-proxy  -->  CUDA driver + GPU
                                                                       |
 CRIU freezes the app (it holds no GPU files)       proxy saves GPU memory + kernels to DIR/gpu.img
```

| Path | What it is |
| --- | --- |
| `src/shim.c` | `libgpushim.so`: replaces the CUDA runtime inside the app and forwards every call |
| `src/proxy.c` | `gpu-proxy`: owns the GPU, runs the calls, saves and restores GPU state |
| `src/protocol.h` | Message format between the two |
| `gpuckpt` | Controller: `run`, `dump`, `restore`, `status` |
| `workloads/` | Test programs: `mlp_train` (neural-net training), `memfill` (fills N MB and verifies it), `callbench` (times single CUDA calls) |
| `scripts/bench.py` | Runs the experiments (E1–E11) and writes CSV files to `results/<host>/` |
| `scripts/build-criu-kernel.sh`, `scripts/install-criu-kernel.sh` | Build the CRIU-enabled kernel and install it next to the stock one on a Jetson |
| `scripts/make-sysroot.sh` | Copies the C runtime into one folder, so both boards map the same libc (see Migration) |
| `scripts/build-darknet.sh`, `scripts/build-samples.sh` | Build darknet (YOLO, E10/E11) and NVIDIA's cuda-samples (E9), source unchanged |
| `results/` | CSVs and logs per machine: `jetson-42`, `jetson-43`, `yoshi` (E7), `urithiru` (first laptop tests) |
| `EXPERIMENTS.md` | Runbook and results of every experiment (Traditional Chinese) |
| `video/` | Demo recordings, `cut-demos.py` (cuts them for both decks), narration for the 5-minute demo video (`narration.md`, `tts/`) and the 10-minute talk (`talk-10min/`) |
| `presentation/` | Slides ([open-slide](https://open-slide.dev)): 5-minute demo video in `slides/gpu-ckpt-jetson/`, 10-minute talk in `slides/gpu-ckpt-jetson-talk/`, exports in `export/`; `npm install && npm run dev` |

## Build

```bash
make            # x86: needs nvcc (+ g++-13 for CUDA 12.4);  Jetson: export PATH=/usr/local/cuda/bin:$PATH first
```

Workloads are built the normal way (`nvcc -cudart shared`); nothing in them knows about the shim.

## Use

```bash
./gpuckpt run --log /tmp/app.log -- ./build/mlp_train --iters 3000 --delay-ms 5
tail -f /tmp/app.log                       # watch it train

SUDO_PASS=... ./gpuckpt dump /tmp/snap     # save GPU state + CRIU image; the app is stopped
SUDO_PASS=... ./gpuckpt restore /tmp/snap  # bring it back; it continues from the next step
```

`--gpu-only` on `dump` and `restore` skips CRIU: the app stays alive but paused while
the proxy is shut down and rebuilt from the snapshot. Use it where CRIU is unavailable.

`CRIU=/opt/criu/sbin/criu` picks a CRIU build other than the one on PATH (JetPack 6 ships
CRIU 3.16, which cannot restore glibc 2.35 programs; we use 4.3.1 built from source).
`GPUCKPT_BUILD=DIR` picks the `gpu-proxy` and `libgpushim.so` to use (default: `build/`).

Experiments: see [EXPERIMENTS.md](EXPERIMENTS.md).

## Migration

`dump` on one board, copy the snapshot folder with `rsync`, `restore` on the other. Both boards
need the same files at the same paths (same JetPack, same build, project in the same folder), and
the app's PID must be free on the target.

CRIU refuses to restore when any mapped file has a different build-ID, and our two boards' glibc
differ by one patch release. So make one sysroot (`scripts/make-sysroot.sh ~/gpuckpt/sysroot`),
copy it to both boards, and start the app with `gpuckpt run --sysroot ~/gpuckpt/sysroot -- ...`.

## Limits (by design, for this project)

- Supported: `cudaMalloc/Free`, `cudaMemcpy` (all directions), `cudaMemset`, kernel launches,
  `cudaDeviceSynchronize`, `cudaMemGetInfo`, error queries, and cuBLAS `cublasCreate`,
  `cublasDestroy`, `cublasSgemm` (enough for darknet). Everything runs on the default stream.
- Not supported: device property queries, `__device__`/`__constant__` variables, streams/events,
  cuRAND, cuDNN, PyTorch. 1 of 31 NVIDIA cuda-samples can be checkpointed today (E9).
- A checkpoint waits until the app makes its next CUDA call that needs an answer.
