#!/bin/bash
# Builds NVIDIA cuda-samples for E9 (bench.py coverage): every .cu and .cpp in a sample's
# folder, compiled by plain nvcc. The source is not changed; the one difference from
# NVIDIA's Makefiles is -cudart shared, because a statically linked CUDA runtime cannot be
# replaced by the shim.
#
# usage: scripts/build-samples.sh SAMPLES_SRC OUT_DIR NAME...
#   SAMPLES_SRC: a checkout of github.com/NVIDIA/cuda-samples (we used tag v12.5)
set -u
NVCC=${NVCC:-/usr/local/cuda/bin/nvcc}
src=$1 out=$2
shift 2
mkdir -p "$out"
for name in "$@"; do
    dir=$(find "$src/Samples" -mindepth 2 -maxdepth 2 -type d -name "$name" | head -1)
    if [ -z "$dir" ]; then
        echo "$name: not found"
        continue
    fi
    if "$NVCC" -O2 -arch=native -cudart shared -I"$src/Common" -I"$dir" "$dir"/*.cu \
        $(ls "$dir"/*.cpp 2>/dev/null) -o "$out/$name" -lpthread > "$out/$name.build.log" 2>&1; then
        echo "$name: built"
    else
        chmod -x "$out/$name" 2>/dev/null
        echo "$name: build failed, see $out/$name.build.log"
    fi
done
