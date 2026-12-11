// Times single CUDA calls, to put a number on what forwarding each call to gpu-proxy
// costs. Uses only calls the shim supports, so it runs unchanged with and without it.
//
// Under the shim, launches, host-to-device copies and memsets are sent without waiting
// for a reply; synchronize, device-to-host copies and cudaMalloc wait for one. The cases
// cover both kinds, plus two large copies that show the cost of moving data through the
// socket. Each case runs once untimed, then N calls are timed.
//
// Prints one line per case: "<case> us=<microseconds per call>", then "done".
//
// usage: callbench [--calls N] [--mb M]
#include <cuda_runtime.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#define CHECK(x)                                                                         \
    do {                                                                                 \
        cudaError_t e_ = (x);                                                            \
        if (e_ != cudaSuccess) {                                                         \
            fprintf(stderr, "CUDA error %s at %s:%d\n", cudaGetErrorString(e_), __FILE__, __LINE__); \
            exit(1);                                                                     \
        }                                                                                \
    } while (0)

__global__ void noop(int x) {
    if (x == -1) asm volatile("trap;");  // never true; keeps the kernel from being empty
}

static double now_us() {
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return t.tv_sec * 1e6 + t.tv_nsec / 1e3;
}

static int *dev_word, host_word;
static char *dev_big, *host_big;
static size_t big_bytes;

static void launch(void) { noop<<<1, 32>>>(0); }
static void launch_sync(void) { noop<<<1, 32>>>(0); CHECK(cudaDeviceSynchronize()); }
static void sync_only(void) { CHECK(cudaDeviceSynchronize()); }
static void d2h_4b(void) { CHECK(cudaMemcpy(&host_word, dev_word, 4, cudaMemcpyDeviceToHost)); }
static void h2d_4b(void) { CHECK(cudaMemcpy(dev_word, &host_word, 4, cudaMemcpyHostToDevice)); }
static void malloc_free(void) {
    void *p;
    CHECK(cudaMalloc(&p, 4096));
    CHECK(cudaFree(p));
}
static void h2d_big(void) { CHECK(cudaMemcpy(dev_big, host_big, big_bytes, cudaMemcpyHostToDevice)); }
static void d2h_big(void) { CHECK(cudaMemcpy(host_big, dev_big, big_bytes, cudaMemcpyDeviceToHost)); }

// Time n calls of f, including the final synchronize, so calls that return before the
// GPU work is done are charged for it.
static void run(const char *name, void (*f)(void), int n) {
    f();
    CHECK(cudaDeviceSynchronize());
    double t0 = now_us();
    for (int i = 0; i < n; i++) f();
    CHECK(cudaDeviceSynchronize());
    printf("%s us=%.3f\n", name, (now_us() - t0) / n);
    fflush(stdout);
}

int main(int argc, char **argv) {
    int calls = 2000;
    long mb = 64;
    for (int i = 1; i + 1 < argc; i += 2) {
        if (!strcmp(argv[i], "--calls")) calls = atoi(argv[i + 1]);
        else if (!strcmp(argv[i], "--mb")) mb = atol(argv[i + 1]);
    }
    big_bytes = (size_t)mb << 20;
    CHECK(cudaMalloc((void **)&dev_word, 4));
    CHECK(cudaMalloc((void **)&dev_big, big_bytes));
    host_big = (char *)malloc(big_bytes);
    memset(host_big, 1, big_bytes);
    printf("callbench: %d calls per case, %ld MB copies\n", calls, mb);

    run("launch", launch, calls);
    run("launch_sync", launch_sync, calls);
    run("sync", sync_only, calls);
    run("d2h_4B", d2h_4b, calls);
    run("h2d_4B", h2d_4b, calls);
    run("malloc_free", malloc_free, calls / 4);
    char name[32];
    snprintf(name, sizeof name, "h2d_%ldMB", mb);
    run(name, h2d_big, 10);
    snprintf(name, sizeof name, "d2h_%ldMB", mb);
    run(name, d2h_big, 10);
    printf("done\n");
    return 0;
}
