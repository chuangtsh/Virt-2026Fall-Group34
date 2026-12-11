#!/bin/bash
set -e
SRC=$HOME/criu-kernel/Linux_for_Tegra/source
K=$SRC/kernel/kernel-jammy-src
LV=-criu-tegra
start=$(date +%s)
echo "[build] kernel Image + modules start $(date)"
make -C $K -j6 ARCH=arm64 LOCALVERSION=$LV Image modules
echo "[build] kernel done in $(( $(date +%s) - start ))s; release=$(cat $K/include/config/kernel.release)"
cd $SRC
echo "[build] NVIDIA OOT modules start $(date)"
make -j6 KERNEL_HEADERS=$K version=$LV modules
echo "[build] ALL DONE in $(( $(date +%s) - start ))s $(date)"
