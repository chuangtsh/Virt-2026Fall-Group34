#!/bin/bash
# Builds darknet, the original YOLO implementation, for E10 (bench.py yolo) and E11 (bench.py
# finetune), and fetches the YOLOv3 weights and E11's training data. GPU on, cuDNN and OpenCV
# off: its GPU work is then the CUDA runtime calls libgpushim already forwards plus cuBLAS GEMM
# (cublasCreate, cublasSgemm). The source is not changed; the make variables only replace the
# Makefile's old GPU architectures and nvcc path.
#
# usage: scripts/build-darknet.sh DARKNET_SRC
#   DARKNET_SRC: a checkout of github.com/pjreddie/darknet; weights and data are saved into it
set -eu
NVCC=${NVCC:-/usr/local/cuda/bin/nvcc}
cd "$1"
if ! make -j"$(nproc)" GPU=1 CUDNN=0 OPENCV=0 NVCC="$NVCC" ARCH="-arch=native" > build.log 2>&1; then
    tail -20 build.log
    exit 1
fi
echo "built $PWD/darknet; libraries it loads:"
readelf -d darknet | grep NEEDED
for w in yolov3-tiny yolov3; do
    [ -s $w.weights ] || curl -fsSL -o $w.weights https://pjreddie.com/media/files/$w.weights
done
ls -l *.weights
# E11: coco128 (Ultralytics' first 128 COCO training pictures; its labels are already in
# darknet's format, in a labels/ folder next to images/) and YOLOv3-tiny's first 15 layers, the
# pretrained backbone darknet's own instructions fine-tune from
if [ ! -d coco128 ]; then
    curl -fsSL -o coco128.zip https://github.com/ultralytics/assets/releases/download/v0.0.0/coco128.zip
    unzip -q coco128.zip && rm coco128.zip
fi
[ -s yolov3-tiny.conv.15 ] || ./darknet partial cfg/yolov3-tiny.cfg yolov3-tiny.weights yolov3-tiny.conv.15 15 > /dev/null 2>&1
ls -ld coco128 yolov3-tiny.conv.15
