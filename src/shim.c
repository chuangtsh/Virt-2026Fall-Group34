// libgpushim.so: a stand-in for the CUDA runtime, loaded into an unmodified app
// with LD_PRELOAD. Each CUDA call the app makes is sent to gpu-proxy over a Unix
// socket, so the app itself never opens a GPU device file. That is what lets
// CRIU checkpoint the app like any CPU-only process.
//
// When the proxy checkpoints, it answers the next call with GS_PAUSE. The shim
// then closes its connection and keeps retrying to connect; whoever restores the
// app (same proxy after RESUME, or a new proxy started from the snapshot) accepts
// the reconnection, and the interrupted call is sent again.
#define _GNU_SOURCE
#include <cublas_v2.h>
#include <cuda_runtime_api.h>
#include <errno.h>
#include <pthread.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/uio.h>
#include <sys/un.h>
#include <time.h>
#include <unistd.h>

#include "protocol.h"

#define EXPORT __attribute__((visibility("default")))

static int fd = -1;
static pthread_mutex_t mu = PTHREAD_MUTEX_INITIALIZER;
static uint64_t region_base, region_size;  // device pointers live in this range
static cudaError_t last_error = cudaSuccess;

static void die(const char *msg) {
    fprintf(stderr, "[gpushim] fatal: %s\n", msg);
    abort();
}

static double wall_ms(void) {  // wall clock: still meaningful after a restore on another machine
    struct timespec t;
    clock_gettime(CLOCK_REALTIME, &t);
    return t.tv_sec * 1e3 + t.tv_nsec / 1e6;
}

static int read_all(int f, void *buf, size_t n) {
    char *p = buf;
    while (n) {
        ssize_t r = read(f, p, n);
        if (r == 0) return -1;
        if (r < 0) { if (errno == EINTR) continue; return -1; }
        p += r; n -= (size_t)r;
    }
    return 0;
}

static int send_iov(int f, struct iovec *iov, int n) {
    while (n > 0) {
        struct msghdr m = {.msg_iov = iov, .msg_iovlen = (size_t)n};
        ssize_t r = sendmsg(f, &m, MSG_NOSIGNAL);
        if (r < 0) { if (errno == EINTR) continue; return -1; }
        while (n > 0 && (size_t)r >= iov->iov_len) { r -= (ssize_t)iov->iov_len; iov++; n--; }
        if (n > 0) { iov->iov_base = (char *)iov->iov_base + r; iov->iov_len -= (size_t)r; }
    }
    return 0;
}

static int try_connect(void) {
    const char *path = getenv("GPUSHIM_SOCK") ? getenv("GPUSHIM_SOCK") : GS_SOCK_DEFAULT;
    int s = socket(AF_UNIX, SOCK_STREAM | SOCK_CLOEXEC, 0);
    struct sockaddr_un a = {.sun_family = AF_UNIX};
    snprintf(a.sun_path, sizeof a.sun_path, "%s", path);
    if (connect(s, (struct sockaddr *)&a, sizeof a) == 0) return s;
    close(s);
    return -1;
}

// Connect (or reconnect after a pause) and say hello. Caller holds `mu`.
static void connect_proxy(int resumed) {
    double start = wall_ms();
    while ((fd = try_connect()) < 0) {
        if (!resumed && wall_ms() - start > 10000) die("gpu-proxy is not running (no socket)");
        usleep(resumed ? 2000 : 10000);
    }
    gs_hello hello = {(uint32_t)getpid(), (uint32_t)resumed};
    gs_hdr h = {OP_HELLO, 0, sizeof hello};
    struct iovec iov[2] = {{&h, sizeof h}, {&hello, sizeof hello}};
    gs_hello_resp resp;
    if (send_iov(fd, iov, 2) < 0 || read_all(fd, &h, sizeof h) < 0 || h.len != sizeof resp ||
        read_all(fd, &resp, sizeof resp) < 0)
        die("handshake with gpu-proxy failed");
    region_base = resp.region_base;
    region_size = resp.region_size;
    if (resumed)
        fprintf(stderr, "[gpushim] resumed after %.0f ms paused\n", wall_ms() - start);
}

// Send a request. With `resp` != NULL, wait for the reply and copy up to
// `resp_cap` bytes of its payload. Returns the reply status (0 = success).
static uint32_t rpc(uint32_t op, const void *a, size_t alen, const void *b, size_t blen,
                    void *resp, size_t resp_cap) {
    pthread_mutex_lock(&mu);
    if (fd < 0) connect_proxy(0);
    for (;;) {
        gs_hdr h = {op, 0, alen + blen};
        struct iovec iov[3] = {{&h, sizeof h}, {(void *)a, alen}, {(void *)b, blen}};
        if (send_iov(fd, iov, 3) < 0) die("lost connection to gpu-proxy");
        if (!resp) { pthread_mutex_unlock(&mu); return 0; }
        if (read_all(fd, &h, sizeof h) < 0) die("lost connection to gpu-proxy");
        if (h.status == GS_PAUSE) {  // checkpoint in progress: wait to be restored, then resend
            fprintf(stderr, "[gpushim] paused for checkpoint\n");
            close(fd);
            connect_proxy(1);
            continue;
        }
        size_t take = h.len < resp_cap ? h.len : resp_cap;
        if (take && read_all(fd, resp, take) < 0) die("lost connection to gpu-proxy");
        for (size_t rest = h.len - take; rest;) {  // drain anything unexpected
            char junk[4096];
            size_t n = rest < sizeof junk ? rest : sizeof junk;
            if (read_all(fd, junk, n) < 0) die("lost connection to gpu-proxy");
            rest -= n;
        }
        pthread_mutex_unlock(&mu);
        return h.status;
    }
}

static cudaError_t set_err(uint32_t status) {
    cudaError_t e = (cudaError_t)status;
    if (e != cudaSuccess) last_error = e;
    return e;
}

static int is_device_ptr(const void *p) {
    uint64_t v = (uint64_t)(uintptr_t)p;
    if (region_size == 0) {  // not connected yet: ask the proxy once
        pthread_mutex_lock(&mu);
        if (fd < 0) connect_proxy(0);
        pthread_mutex_unlock(&mu);
    }
    return v >= region_base && v < region_base + region_size;
}

// ---------------------------------------------------------------- registration
// nvcc-generated code calls these from static constructors, before main().

typedef struct { uint32_t magic; uint16_t version; uint16_t header_size; uint64_t fat_size; } fatbin_header;
typedef struct { int magic; int version; const unsigned long long *data; void *filename_or_fatbins; } fatbin_wrapper;

typedef struct {
    const void *host_fun;  // address of the host stub nvcc generated for the kernel
    uint64_t id;
    uint32_t nparams, argsize;
    uint32_t *poff, *psize;
} kernel_t;
static kernel_t *kernels;
static size_t nkernels;

EXPORT void **__cudaRegisterFatBinary(void *fat_cubin) {
    fatbin_wrapper *w = fat_cubin;
    const fatbin_header *fh = (const fatbin_header *)w->data;
    if (fh->magic != 0xBA55ED50u) die("unrecognised fatbinary (compile with -rdc=false)");
    uint64_t size = fh->header_size + fh->fat_size;
    uint64_t *handle = malloc(sizeof *handle);
    if (rpc(OP_REG_FATBIN, fh, size, NULL, 0, handle, 8) != 0) die("proxy could not load GPU code");
    return (void **)handle;
}

EXPORT void __cudaRegisterFatBinaryEnd(void **handle) { (void)handle; }
EXPORT void __cudaUnregisterFatBinary(void **handle) { (void)handle; }

EXPORT void __cudaRegisterFunction(void **handle, const char *host_fun, char *device_fun,
                                   const char *device_name, int thread_limit, void *tid,
                                   void *bid, void *bdim, void *gdim, int *wsize) {
    (void)device_name; (void)thread_limit; (void)tid; (void)bid; (void)bdim; (void)gdim; (void)wsize;
    uint64_t module = *(uint64_t *)handle;
    char resp[sizeof(gs_func_resp) + 256 * 8];
    if (rpc(OP_REG_FUNC, &module, 8, device_fun, strlen(device_fun) + 1, resp, sizeof resp) != 0)
        die("proxy could not find a kernel");
    gs_func_resp fr;
    memcpy(&fr, resp, sizeof fr);
    if (fr.nparams > 256) die("kernel has too many parameters");
    kernels = realloc(kernels, (nkernels + 1) * sizeof *kernels);
    kernel_t *k = &kernels[nkernels++];
    k->host_fun = host_fun;
    k->id = fr.func_id;
    k->nparams = fr.nparams;
    k->argsize = fr.argsize;
    k->poff = malloc(fr.nparams * 4 + 4);
    k->psize = malloc(fr.nparams * 4 + 4);
    for (uint32_t i = 0; i < fr.nparams; i++) {
        memcpy(&k->poff[i], resp + sizeof fr + i * 8, 4);
        memcpy(&k->psize[i], resp + sizeof fr + i * 8 + 4, 4);
    }
}

EXPORT void __cudaRegisterVar(void **handle, char *host_var, char *device_address,
                              const char *device_name, int ext, size_t size, int constant,
                              int global) {
    (void)handle; (void)host_var; (void)device_address; (void)ext; (void)size; (void)constant; (void)global;
    fprintf(stderr, "[gpushim] fatal: __device__/__constant__ variable '%s' is not supported\n", device_name);
    abort();
}

// <<<grid, block, shmem, stream>>> launches push a configuration, then the host
// stub pops it and calls cudaLaunchKernel.
typedef struct { dim3 grid, block; size_t shmem; void *stream; } launch_cfg;
static __thread launch_cfg cfg_stack[16];
static __thread int cfg_depth;

EXPORT unsigned __cudaPushCallConfiguration(dim3 grid, dim3 block, size_t shmem, void *stream) {
    if (cfg_depth == 16) die("launch configuration stack overflow");
    cfg_stack[cfg_depth++] = (launch_cfg){grid, block, shmem, stream};
    return 0;
}

EXPORT cudaError_t __cudaPopCallConfiguration(dim3 *grid, dim3 *block, size_t *shmem, void *stream) {
    if (cfg_depth == 0) die("launch configuration stack underflow");
    launch_cfg c = cfg_stack[--cfg_depth];
    *grid = c.grid; *block = c.block; *shmem = c.shmem;
    *(void **)stream = c.stream;
    return cudaSuccess;
}

// ---------------------------------------------------------------- runtime API

EXPORT cudaError_t cudaLaunchKernel(const void *func, dim3 grid, dim3 block, void **args,
                                    size_t shmem, cudaStream_t stream) {
    (void)stream;  // every launch goes to the default stream
    kernel_t *k = NULL;
    for (size_t i = 0; i < nkernels; i++)
        if (kernels[i].host_fun == func) { k = &kernels[i]; break; }
    if (!k) return set_err(cudaErrorInvalidDeviceFunction);
    char buf[sizeof(gs_launch) + 4096];
    if (k->argsize > 4096) die("kernel arguments larger than 4 KB");
    gs_launch *L = (gs_launch *)buf;
    *L = (gs_launch){k->id, {grid.x, grid.y, grid.z}, {block.x, block.y, block.z},
                     (uint32_t)shmem, k->argsize};
    char *argbuf = buf + sizeof *L;
    memset(argbuf, 0, k->argsize);
    for (uint32_t i = 0; i < k->nparams; i++) memcpy(argbuf + k->poff[i], args[i], k->psize[i]);
    rpc(OP_LAUNCH, buf, sizeof *L + k->argsize, NULL, 0, NULL, 0);
    return cudaSuccess;
}

EXPORT cudaError_t cudaMalloc(void **ptr, size_t size) {
    uint64_t sz = size, p = 0;
    cudaError_t e = set_err(rpc(OP_MALLOC, &sz, 8, NULL, 0, &p, 8));
    *ptr = e == cudaSuccess ? (void *)(uintptr_t)p : NULL;
    return e;
}

EXPORT cudaError_t cudaFree(void *ptr) {
    uint64_t p = (uint64_t)(uintptr_t)ptr;
    if (p) rpc(OP_FREE, &p, 8, NULL, 0, NULL, 0);
    return cudaSuccess;
}

EXPORT cudaError_t cudaMemcpy(void *dst, const void *src, size_t n, enum cudaMemcpyKind kind) {
    if (n == 0) return cudaSuccess;
    if (kind == cudaMemcpyDefault) {
        int d = is_device_ptr(dst), s = is_device_ptr(src);
        kind = d ? (s ? cudaMemcpyDeviceToDevice : cudaMemcpyHostToDevice)
                 : (s ? cudaMemcpyDeviceToHost : cudaMemcpyHostToHost);
    }
    switch (kind) {
    case cudaMemcpyHostToHost:
        memmove(dst, src, n);
        return cudaSuccess;
    case cudaMemcpyHostToDevice: {
        uint64_t d = (uint64_t)(uintptr_t)dst;
        rpc(OP_H2D, &d, 8, src, n, NULL, 0);
        return cudaSuccess;
    }
    case cudaMemcpyDeviceToHost: {
        uint64_t req[2] = {(uint64_t)(uintptr_t)src, n};
        return set_err(rpc(OP_D2H, req, 16, NULL, 0, dst, n));
    }
    case cudaMemcpyDeviceToDevice: {
        uint64_t req[3] = {(uint64_t)(uintptr_t)dst, (uint64_t)(uintptr_t)src, n};
        rpc(OP_D2D, req, 24, NULL, 0, NULL, 0);
        return cudaSuccess;
    }
    default:
        return set_err(cudaErrorInvalidMemcpyDirection);
    }
}

EXPORT cudaError_t cudaMemcpyAsync(void *dst, const void *src, size_t n, enum cudaMemcpyKind kind,
                                   cudaStream_t stream) {
    (void)stream;
    return cudaMemcpy(dst, src, n, kind);
}

EXPORT cudaError_t cudaMemset(void *ptr, int value, size_t n) {
    char req[20];
    uint64_t p = (uint64_t)(uintptr_t)ptr, len = n;
    uint32_t v = (uint32_t)value;
    memcpy(req, &p, 8); memcpy(req + 8, &len, 8); memcpy(req + 16, &v, 4);
    rpc(OP_MEMSET, req, 20, NULL, 0, NULL, 0);
    return cudaSuccess;
}

EXPORT cudaError_t cudaDeviceSynchronize(void) {
    char none;  // a reply is wanted, but it carries no payload
    return set_err(rpc(OP_SYNC, NULL, 0, NULL, 0, &none, 0));
}

EXPORT cudaError_t cudaStreamSynchronize(cudaStream_t s) { (void)s; return cudaDeviceSynchronize(); }
EXPORT cudaError_t cudaThreadSynchronize(void) { return cudaDeviceSynchronize(); }

EXPORT cudaError_t cudaMemGetInfo(size_t *free_b, size_t *total_b) {
    uint64_t out[2] = {0, 0};
    cudaError_t e = set_err(rpc(OP_MEMINFO, NULL, 0, NULL, 0, out, 16));
    *free_b = out[0];
    *total_b = out[1];
    return e;
}

EXPORT cudaError_t cudaGetLastError(void) { cudaError_t e = last_error; last_error = cudaSuccess; return e; }
EXPORT cudaError_t cudaPeekAtLastError(void) { return last_error; }
EXPORT cudaError_t cudaGetDeviceCount(int *n) { *n = 1; return cudaSuccess; }
EXPORT cudaError_t cudaGetDevice(int *d) { *d = 0; return cudaSuccess; }
EXPORT cudaError_t cudaSetDevice(int d) { return d == 0 ? cudaSuccess : set_err(cudaErrorInvalidDevice); }
EXPORT cudaError_t cudaDeviceReset(void) { return cudaDeviceSynchronize(); }
EXPORT cudaError_t cudaMallocHost(void **p, size_t n) { *p = malloc(n); return *p ? cudaSuccess : set_err(cudaErrorMemoryAllocation); }
EXPORT cudaError_t cudaHostAlloc(void **p, size_t n, unsigned int flags) { (void)flags; return cudaMallocHost(p, n); }
EXPORT cudaError_t cudaFreeHost(void *p) { free(p); return cudaSuccess; }

EXPORT const char *cudaGetErrorName(cudaError_t e) {
    switch (e) {
    case cudaSuccess: return "cudaSuccess";
    case cudaErrorInvalidValue: return "cudaErrorInvalidValue";
    case cudaErrorMemoryAllocation: return "cudaErrorMemoryAllocation";
    case cudaErrorInvalidDeviceFunction: return "cudaErrorInvalidDeviceFunction";
    case cudaErrorIllegalAddress: return "cudaErrorIllegalAddress";
    case cudaErrorLaunchFailure: return "cudaErrorLaunchFailure";
    default: return "cudaErrorUnknown";
    }
}
EXPORT const char *cudaGetErrorString(cudaError_t e) { return cudaGetErrorName(e); }

// ---------------------------------------------------------------- cuBLAS
// cuBLAS does not go through the runtime API above: it carries its own copy of the CUDA
// runtime, so its calls are forwarded one level up. Only what GEMM-based code such as
// darknet needs. A handle is a number chosen here; it lives in the app's memory, so it
// survives a checkpoint, and the proxy creates the real cuBLAS handle the first time it
// sees the number (again after a restore). Settings such as streams or device-side
// alpha/beta are not supported.

static uint64_t blas_handles;

EXPORT cublasStatus_t cublasCreate_v2(cublasHandle_t *handle) {
    uint64_t id = __atomic_add_fetch(&blas_handles, 1, __ATOMIC_RELAXED);
    rpc(OP_BLAS_CREATE, &id, 8, NULL, 0, NULL, 0);
    *handle = (cublasHandle_t)(uintptr_t)id;
    return CUBLAS_STATUS_SUCCESS;
}

EXPORT cublasStatus_t cublasDestroy_v2(cublasHandle_t handle) {
    uint64_t id = (uint64_t)(uintptr_t)handle;
    rpc(OP_BLAS_DESTROY, &id, 8, NULL, 0, NULL, 0);
    return CUBLAS_STATUS_SUCCESS;
}

// Asynchronous like a kernel launch: errors show up on the next call that waits for a reply.
EXPORT cublasStatus_t cublasSgemm_v2(cublasHandle_t handle, cublasOperation_t transa,
                                     cublasOperation_t transb, int m, int n, int k,
                                     const float *alpha, const float *A, int lda, const float *B,
                                     int ldb, const float *beta, float *C, int ldc) {
    gs_sgemm g = {(uint64_t)(uintptr_t)handle, (uint64_t)(uintptr_t)A, (uint64_t)(uintptr_t)B,
                  (uint64_t)(uintptr_t)C, transa, transb, m, n, k, lda, ldb, ldc, *alpha, *beta};
    rpc(OP_BLAS_SGEMM, &g, sizeof g, NULL, 0, NULL, 0);
    return CUBLAS_STATUS_SUCCESS;
}
