# GPU checkpoint and restore on Jetson (user-space, no driver support needed)

**New here? Start with [HANDOFF.md](HANDOFF.md)** (status, blocker, next steps).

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
| `workloads/` | Test programs: `mlp_train` (neural-net training), `memfill` (fills N MB and verifies it) |
| `scripts/bench.py` | Runs the experiments and writes CSV files to `results/<host>/` |
| `scripts/install-criu-kernel.sh` | Installs the CRIU-enabled kernel next to the stock one on a Jetson |
| `presentation/` | Talk slides ([open-slide](https://open-slide.dev)): deck in `slides/gpu-ckpt-jetson/index.tsx`; `npm install && npm run dev`, export with the Download menu in Chrome |

## Build

```bash
make            # laptop: needs nvcc + g++-13;  Jetson: export PATH=/usr/local/cuda/bin:$PATH first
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

Migration: `dump` on one board, copy the snapshot folder (USB drive or `rsync`), `restore` on
the other. Both boards need the same files at the same paths (same JetPack, same build).

## Limits (by design, for this project)

- Supported: `cudaMalloc/Free`, `cudaMemcpy` (all directions), `cudaMemset`, kernel launches,
  `cudaDeviceSynchronize`, `cudaMemGetInfo`, error queries. Everything runs on the default stream.
- Not supported: `__device__`/`__constant__` variables, streams/events, cuBLAS/cuDNN/PyTorch.
- A checkpoint waits until the app makes its next CUDA call that needs an answer.
