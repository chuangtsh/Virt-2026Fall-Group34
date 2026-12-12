# Builds on the laptop (CUDA 12.4 from Ubuntu, needs g++-13 for nvcc)
# and on the Jetsons (CUDA 12.6 in /usr/local/cuda).
CUDA_HOME ?= $(if $(wildcard /usr/local/cuda/bin/nvcc),/usr/local/cuda,/usr)
NVCC      ?= $(CUDA_HOME)/bin/nvcc
CUDA_INC  := $(CUDA_HOME)/include
# nvcc 12.4 rejects gcc 15; use g++-13 when it is installed.
CCBIN     := $(if $(shell command -v g++-13),-ccbin g++-13,)
LIBCUDA_DIR := $(firstword $(wildcard /usr/lib/aarch64-linux-gnu/nvidia /usr/lib/x86_64-linux-gnu))

CFLAGS  := -O2 -Wall -Wextra -I$(CUDA_INC) -Isrc
NVFLAGS := -O2 -arch=native -cudart shared $(CCBIN)

BIN := build
all: $(BIN)/gpu-proxy $(BIN)/libgpushim.so $(BIN)/mlp_train $(BIN)/memfill $(BIN)/callbench

$(BIN):
	mkdir -p $(BIN)

# cuBLAS is opened with dlopen on first use, so the proxy does not link it.
$(BIN)/gpu-proxy: src/proxy.c src/protocol.h | $(BIN)
	gcc $(CFLAGS) $< -o $@ -L$(LIBCUDA_DIR) -lcuda -ldl

$(BIN)/libgpushim.so: src/shim.c src/protocol.h | $(BIN)
	gcc $(CFLAGS) -fPIC -shared -fvisibility=hidden $< -o $@ -lpthread

# Workloads are built the normal way; nothing in them knows about the shim.
$(BIN)/%: workloads/%.cu | $(BIN)
	$(NVCC) $(NVFLAGS) $< -o $@

clean:
	rm -rf $(BIN)

.PHONY: all clean
