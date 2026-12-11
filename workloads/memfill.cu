// Fills a chosen amount of GPU memory with known values and keeps updating it.
// Used for the checkpoint-size experiments. At the end it copies everything back
// and checks every word, so a restore that lost or corrupted data is caught.
//
// Every element follows x <- a*x + c (mod 2^32) once per iteration, so its
// expected value after any number of iterations is cheap to compute on the CPU.
//
// usage: memfill [--mb M] [--buffers K] [--iters I] [--delay-ms MS]
#include <cuda_runtime.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>

#define CHECK(x)                                                                         \
    do {                                                                                 \
        cudaError_t e_ = (x);                                                            \
        if (e_ != cudaSuccess) {                                                         \
            fprintf(stderr, "CUDA error %s at %s:%d\n", cudaGetErrorString(e_), __FILE__, __LINE__); \
            exit(1);                                                                     \
        }                                                                                \
    } while (0)

#define LCG_A 1664525u
#define LCG_C 1013904223u

__host__ __device__ static uint32_t seed_of(uint32_t buf, uint64_t i) {
    uint64_t z = (i + 1) * 0x9E3779B97F4A7C15ull + buf * 0xBF58476D1CE4E5B9ull;
    z ^= z >> 31;
    return (uint32_t)(z * 0x94D049BB133111EBull >> 32);
}

__global__ void init_buf(uint32_t *p, uint64_t n, uint32_t buf) {
    for (uint64_t i = blockIdx.x * (uint64_t)blockDim.x + threadIdx.x; i < n;
         i += (uint64_t)gridDim.x * blockDim.x)
        p[i] = seed_of(buf, i);
}

__global__ void step(uint32_t *p, uint64_t n) {
    for (uint64_t i = blockIdx.x * (uint64_t)blockDim.x + threadIdx.x; i < n;
         i += (uint64_t)gridDim.x * blockDim.x)
        p[i] = p[i] * LCG_A + LCG_C;
}

static double now_s() {
    struct timespec t;
    clock_gettime(CLOCK_REALTIME, &t);
    return t.tv_sec + t.tv_nsec / 1e9;
}

int main(int argc, char **argv) {
    long mb = 256, nbuf = 4, iters = 200, delay_ms = 0;
    for (int i = 1; i + 1 < argc; i += 2) {
        if (!strcmp(argv[i], "--mb")) mb = atol(argv[i + 1]);
        else if (!strcmp(argv[i], "--buffers")) nbuf = atol(argv[i + 1]);
        else if (!strcmp(argv[i], "--iters")) iters = atol(argv[i + 1]);
        else if (!strcmp(argv[i], "--delay-ms")) delay_ms = atol(argv[i + 1]);
    }
    uint64_t words = ((uint64_t)mb << 20) / 4 / nbuf;
    uint32_t **bufs = (uint32_t **)malloc(nbuf * sizeof *bufs);
    for (long b = 0; b < nbuf; b++) {
        CHECK(cudaMalloc((void **)&bufs[b], words * 4));
        init_buf<<<256, 256>>>(bufs[b], words, (uint32_t)b);
    }
    printf("memfill: %ld MB in %ld buffers, %ld iterations, pid=%d\n", mb, nbuf, iters, (int)getpid());
    fflush(stdout);
    double t0 = now_s();
    for (long it = 0; it < iters; it++) {
        for (long b = 0; b < nbuf; b++) step<<<256, 256>>>(bufs[b], words);
        CHECK(cudaDeviceSynchronize());
        if (it % 10 == 0 || it == iters - 1) {
            printf("iter %6ld t=%.3f\n", it, now_s() - t0);
            fflush(stdout);
        }
        if (delay_ms) usleep(delay_ms * 1000);
    }
    // x_I = A*x_0 + Cc, where (A, Cc) is the LCG step composed `iters` times
    uint32_t A = 1, Cc = 0;
    for (long it = 0; it < iters; it++) { A = A * LCG_A; Cc = Cc * LCG_A + LCG_C; }
    uint32_t *host = (uint32_t *)malloc(words * 4);
    uint64_t bad = 0;
    for (long b = 0; b < nbuf; b++) {
        CHECK(cudaMemcpy(host, bufs[b], words * 4, cudaMemcpyDeviceToHost));
        for (uint64_t i = 0; i < words; i++)
            if (host[i] != A * seed_of((uint32_t)b, i) + Cc) bad++;
    }
    printf("verify %s (%llu bad words of %llu) total_s=%.3f\n", bad ? "FAIL" : "OK",
           (unsigned long long)bad, (unsigned long long)(words * nbuf), now_s() - t0);
    return bad ? 1 : 0;
}
