// gpu-proxy: the only process that touches the GPU.
//
// It executes CUDA calls forwarded by libgpushim.so (preloaded into the app) and
// owns the app's GPU state, so that state can be saved to and rebuilt from a
// snapshot directory:
//   * GPU memory: one virtual address range is reserved at start-up; every
//     cudaMalloc is placed inside it and backed by physical pages on demand
//     (CUDA VMM API). On restore the same range is reserved at the same address,
//     so pointers held by the app stay valid.
//   * GPU code: the app's fatbinaries and kernel names are kept and reloaded.
//   * cuBLAS handles: not saved; recreated on first use after a restore.
//
// Usage: gpu-proxy [--restore DIR] [--region-gb N]
#define _GNU_SOURCE
#include <cublas_v2.h>  // types only; the library is loaded when an app first uses it
#include <cuda.h>
#include <dlfcn.h>
#include <errno.h>
#include <poll.h>
#include <signal.h>
#include <stdarg.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/un.h>
#include <time.h>
#include <unistd.h>

#include "protocol.h"

// ---------------------------------------------------------------- utilities
static double now_ms(void) {
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return t.tv_sec * 1e3 + t.tv_nsec / 1e6;
}

static void logf_(const char *fmt, ...) {
    va_list ap;
    va_start(ap, fmt);
    fprintf(stderr, "[proxy] ");
    vfprintf(stderr, fmt, ap);
    fprintf(stderr, "\n");
    va_end(ap);
}

#define CK(x)                                                                  \
    do {                                                                       \
        CUresult r_ = (x);                                                     \
        if (r_ != CUDA_SUCCESS) {                                              \
            const char *s_ = NULL;                                             \
            cuGetErrorString(r_, &s_);                                         \
            logf_("FATAL %s -> %s (%d) at line %d", #x, s_ ? s_ : "?", r_,     \
                  __LINE__);                                                   \
            exit(1);                                                           \
        }                                                                      \
    } while (0)

// CUresult -> cudaError_t (only the codes the shim cares about)
static uint32_t to_cuda_err(CUresult r) {
    switch (r) {
    case CUDA_SUCCESS: return 0;
    case CUDA_ERROR_INVALID_VALUE: return 1;        // cudaErrorInvalidValue
    case CUDA_ERROR_OUT_OF_MEMORY: return 2;        // cudaErrorMemoryAllocation
    case CUDA_ERROR_LAUNCH_FAILED: return 719;      // cudaErrorLaunchFailure
    case CUDA_ERROR_ILLEGAL_ADDRESS: return 700;    // cudaErrorIllegalAddress
    default: return 999;                            // cudaErrorUnknown
    }
}

static void *xmalloc(size_t n) {
    void *p = malloc(n ? n : 1);
    if (!p) { logf_("out of host memory (%zu bytes)", n); exit(1); }
    return p;
}

static int read_all(int fd, void *buf, size_t n) {
    char *p = buf;
    while (n) {
        ssize_t r = read(fd, p, n);
        if (r == 0) return -1;
        if (r < 0) { if (errno == EINTR) continue; return -1; }
        p += r; n -= (size_t)r;
    }
    return 0;
}

static int write_all(int fd, const void *buf, size_t n) {
    const char *p = buf;
    while (n) {
        ssize_t r = send(fd, p, n, MSG_NOSIGNAL);
        if (r < 0) { if (errno == EINTR) continue; return -1; }
        p += r; n -= (size_t)r;
    }
    return 0;
}

// ---------------------------------------------------------------- CUDA state
static CUdevice dev;
static CUcontext ctx;

// Virtual GPU memory: [region_base, region_base + region_size)
static CUdeviceptr region_base;
static size_t region_size, gran;
static CUmemAllocationProp mem_prop;
static CUmemAccessDesc mem_access;

typedef struct { CUmemGenericAllocationHandle h; uint32_t ref; } page_t;
static page_t *pages;  // one entry per `gran`-sized page of the region
static size_t npages;

typedef struct { uint64_t off, size; } alloc_t;
static alloc_t *allocs;  // sorted by offset
static size_t nallocs, cap_allocs;
static uint64_t bytes_live;

static void mem_init(CUdeviceptr hint, size_t size) {
    memset(&mem_prop, 0, sizeof mem_prop);
    mem_prop.type = CU_MEM_ALLOCATION_TYPE_PINNED;
    mem_prop.location.type = CU_MEM_LOCATION_TYPE_DEVICE;
    mem_prop.location.id = dev;
    CK(cuMemGetAllocationGranularity(&gran, &mem_prop, CU_MEM_ALLOC_GRANULARITY_MINIMUM));
    region_size = (size + gran - 1) / gran * gran;
    CK(cuMemAddressReserve(&region_base, region_size, gran, hint, 0));
    if (hint && region_base != hint) {
        logf_("could not reserve the GPU address range at 0x%llx (got 0x%llx)",
              (unsigned long long)hint, (unsigned long long)region_base);
        exit(2);
    }
    npages = region_size / gran;
    pages = calloc(npages, sizeof *pages);
    mem_access.location = mem_prop.location;
    mem_access.flags = CU_MEM_ACCESS_FLAGS_PROT_READWRITE;
    logf_("GPU address range 0x%llx, %zu GB, page %zu KB", (unsigned long long)region_base,
          region_size >> 30, gran >> 10);
}

static void unmap_pages(size_t p0, size_t p1) {  // inclusive range, drop one reference each
    for (size_t p = p0; p <= p1; p++) {
        if (--pages[p].ref == 0) {
            CK(cuMemUnmap(region_base + p * gran, gran));
            CK(cuMemRelease(pages[p].h));
        }
    }
}

static CUresult map_pages(size_t p0, size_t p1) {  // inclusive range, add one reference each
    for (size_t p = p0; p <= p1; p++) {
        if (pages[p].ref == 0) {
            CUresult r = cuMemCreate(&pages[p].h, gran, &mem_prop, 0);
            if (r != CUDA_SUCCESS) {
                if (p > p0) unmap_pages(p0, p - 1);
                return r;
            }
            CK(cuMemMap(region_base + p * gran, gran, 0, pages[p].h, 0));
            CK(cuMemSetAccess(region_base + p * gran, gran, &mem_access, 1));
        }
        pages[p].ref++;
    }
    return CUDA_SUCCESS;
}

// Place an allocation at `off` (used both for new allocations and on restore).
static CUresult alloc_at(size_t idx, uint64_t off, uint64_t size) {
    CUresult r = map_pages(off / gran, (off + size - 1) / gran);
    if (r != CUDA_SUCCESS) return r;
    if (nallocs == cap_allocs) {
        cap_allocs = cap_allocs ? cap_allocs * 2 : 64;
        allocs = realloc(allocs, cap_allocs * sizeof *allocs);
    }
    memmove(&allocs[idx + 1], &allocs[idx], (nallocs - idx) * sizeof *allocs);
    allocs[idx] = (alloc_t){off, size};
    nallocs++;
    bytes_live += size;
    return CUDA_SUCCESS;
}

static CUresult gpu_malloc(uint64_t size, uint64_t *out) {
    if (size == 0) size = 1;
    size = (size + 255) & ~255ull;  // 256-byte alignment, like cudaMalloc
    uint64_t off = 0;
    size_t i = 0;
    for (; i < nallocs; i++) {  // first fit
        if (allocs[i].off - off >= size) break;
        off = allocs[i].off + allocs[i].size;
    }
    if (off + size > region_size) return CUDA_ERROR_OUT_OF_MEMORY;
    CUresult r = alloc_at(i, off, size);
    if (r == CUDA_SUCCESS) *out = region_base + off;
    return r;
}

static long find_alloc(uint64_t ptr) {  // exact start address -> index, or -1
    if (ptr < region_base) return -1;
    uint64_t off = ptr - region_base;
    size_t lo = 0, hi = nallocs;
    while (lo < hi) {
        size_t mid = (lo + hi) / 2;
        if (allocs[mid].off < off) lo = mid + 1; else hi = mid;
    }
    return (lo < nallocs && allocs[lo].off == off) ? (long)lo : -1;
}

static CUresult gpu_free(uint64_t ptr) {
    if (ptr == 0) return CUDA_SUCCESS;
    long i = find_alloc(ptr);
    if (i < 0) return CUDA_ERROR_INVALID_VALUE;
    alloc_t a = allocs[i];
    unmap_pages(a.off / gran, (a.off + a.size - 1) / gran);
    memmove(&allocs[i], &allocs[i + 1], (nallocs - i - 1) * sizeof *allocs);
    nallocs--;
    bytes_live -= a.size;
    return CUDA_SUCCESS;
}

// GPU code
typedef struct { void *image; uint64_t size; CUmodule mod; } module_t;
typedef struct {
    uint64_t module;
    char *name;
    CUfunction fn;
    uint32_t nparams, argsize;
    uint32_t *poff, *psize;
} func_t;
static module_t *modules;
static size_t nmodules;
static func_t *funcs;
static size_t nfuncs;

static uint64_t load_module(void *image, uint64_t size) {
    modules = realloc(modules, (nmodules + 1) * sizeof *modules);
    module_t *m = &modules[nmodules];
    m->image = image;
    m->size = size;
    CK(cuModuleLoadData(&m->mod, image));
    return nmodules++;
}

static uint64_t load_func(uint64_t module, const char *name) {
    funcs = realloc(funcs, (nfuncs + 1) * sizeof *funcs);
    func_t *f = &funcs[nfuncs];
    memset(f, 0, sizeof *f);
    f->module = module;
    f->name = strdup(name);
    CK(cuModuleGetFunction(&f->fn, modules[module].mod, name));
    // Ask the driver for the kernel's parameter layout so the shim can pack arguments.
    for (size_t i = 0;; i++) {
        size_t off, sz;
        if (cuFuncGetParamInfo(f->fn, i, &off, &sz) != CUDA_SUCCESS) break;
        f->poff = realloc(f->poff, (i + 1) * sizeof(uint32_t));
        f->psize = realloc(f->psize, (i + 1) * sizeof(uint32_t));
        f->poff[i] = (uint32_t)off;
        f->psize[i] = (uint32_t)sz;
        f->nparams = (uint32_t)(i + 1);
        if (off + sz > f->argsize) f->argsize = (uint32_t)(off + sz);
    }
    return nfuncs++;
}

// cuBLAS. Loaded on first use, so apps without it start exactly as before. The shim
// numbers the handles; the real handle for a number is created the first time it is
// used, which after a restore rebuilds it. A handle holds settings and a scratch
// workspace, nothing the app's results depend on, so it is not part of the snapshot.
static cublasStatus_t (*blas_create)(cublasHandle_t *);
static cublasStatus_t (*blas_destroy)(cublasHandle_t);
static cublasStatus_t (*blas_sgemm)(cublasHandle_t, cublasOperation_t, cublasOperation_t, int, int,
                                    int, const float *, const float *, int, const float *, int,
                                    const float *, float *, int);
static cublasHandle_t *blas;  // indexed by the shim's handle number
static size_t nblas;

static cublasHandle_t blas_handle(uint64_t id) {
    if (!blas_sgemm) {
        double t0 = now_ms();
        void *lib = dlopen("libcublas.so.12", RTLD_NOW);
        if (!lib) { logf_("cannot load cuBLAS: %s", dlerror()); exit(1); }
        *(void **)&blas_create = dlsym(lib, "cublasCreate_v2");
        *(void **)&blas_destroy = dlsym(lib, "cublasDestroy_v2");
        *(void **)&blas_sgemm = dlsym(lib, "cublasSgemm_v2");
        if (!blas_create || !blas_destroy || !blas_sgemm) { logf_("cuBLAS symbols missing"); exit(1); }
        logf_("cuBLAS loaded in %.1f ms", now_ms() - t0);
    }
    if (id >= nblas) {
        size_t n = id + 8;
        blas = realloc(blas, n * sizeof *blas);
        memset(blas + nblas, 0, (n - nblas) * sizeof *blas);
        nblas = n;
    }
    if (!blas[id]) {
        cublasStatus_t s = blas_create(&blas[id]);  // uses the current (primary) context
        if (s != CUBLAS_STATUS_SUCCESS) { logf_("cublasCreate failed (%d)", s); blas[id] = NULL; }
    }
    return blas[id];
}

// ---------------------------------------------------------------- snapshot
#define SNAP_MAGIC 0x475055434b505431ull  // "GPUCKPT1"
#define CHUNK (64u << 20)

static int fwrite_u64(FILE *f, uint64_t v) { return fwrite(&v, 8, 1, f) == 1 ? 0 : -1; }
static uint64_t fread_u64(FILE *f) {
    uint64_t v;
    if (fread(&v, 8, 1, f) != 1) { logf_("snapshot truncated"); exit(3); }
    return v;
}

// Writes DIR/gpu.img. Returns 0 on success and fills timing info.
static int save_snapshot(const char *dir, double *sync_ms, double *save_ms) {
    double t0 = now_ms();
    CK(cuCtxSynchronize());
    double t1 = now_ms();
    mkdir(dir, 0755);
    char path[4096];
    snprintf(path, sizeof path, "%s/gpu.img", dir);
    FILE *f = fopen(path, "wb");
    if (!f) { logf_("cannot write %s: %s", path, strerror(errno)); return -1; }
    fwrite_u64(f, SNAP_MAGIC);
    fwrite_u64(f, region_base);
    fwrite_u64(f, region_size);
    fwrite_u64(f, nmodules);
    for (size_t i = 0; i < nmodules; i++) {
        fwrite_u64(f, modules[i].size);
        fwrite(modules[i].image, 1, modules[i].size, f);
    }
    fwrite_u64(f, nfuncs);
    for (size_t i = 0; i < nfuncs; i++) {
        uint64_t len = strlen(funcs[i].name);
        fwrite_u64(f, funcs[i].module);
        fwrite_u64(f, len);
        fwrite(funcs[i].name, 1, len, f);
    }
    fwrite_u64(f, nallocs);
    char *buf = xmalloc(CHUNK);
    for (size_t i = 0; i < nallocs; i++) {
        fwrite_u64(f, allocs[i].off);
        fwrite_u64(f, allocs[i].size);
        for (uint64_t done = 0; done < allocs[i].size; done += CHUNK) {
            uint64_t n = allocs[i].size - done < CHUNK ? allocs[i].size - done : CHUNK;
            CK(cuMemcpyDtoH(buf, region_base + allocs[i].off + done, n));
            if (fwrite(buf, 1, n, f) != n) { logf_("write failed: %s", strerror(errno)); fclose(f); free(buf); return -1; }
        }
    }
    free(buf);
    fflush(f);
    fsync(fileno(f));
    fclose(f);
    *sync_ms = t1 - t0;
    *save_ms = now_ms() - t1;
    return 0;
}

static void load_snapshot(const char *dir, size_t region_gb_unused) {
    (void)region_gb_unused;
    char path[4096];
    snprintf(path, sizeof path, "%s/gpu.img", dir);
    FILE *f = fopen(path, "rb");
    if (!f) { logf_("cannot open %s: %s", path, strerror(errno)); exit(3); }
    double t0 = now_ms();
    if (fread_u64(f) != SNAP_MAGIC) { logf_("%s is not a GPU snapshot", path); exit(3); }
    uint64_t base = fread_u64(f), size = fread_u64(f);
    mem_init(base, size);  // same address range as before
    uint64_t nm = fread_u64(f);
    for (uint64_t i = 0; i < nm; i++) {
        uint64_t sz = fread_u64(f);
        void *img = xmalloc(sz);
        if (fread(img, 1, sz, f) != sz) { logf_("snapshot truncated"); exit(3); }
        load_module(img, sz);
    }
    uint64_t nf = fread_u64(f);
    for (uint64_t i = 0; i < nf; i++) {
        uint64_t mod = fread_u64(f), len = fread_u64(f);
        char *name = xmalloc(len + 1);
        if (fread(name, 1, len, f) != len) { logf_("snapshot truncated"); exit(3); }
        name[len] = 0;
        load_func(mod, name);
        free(name);
    }
    uint64_t na = fread_u64(f);
    char *buf = xmalloc(CHUNK);
    for (uint64_t i = 0; i < na; i++) {
        uint64_t off = fread_u64(f), sz = fread_u64(f);
        CK(alloc_at(nallocs, off, sz));  // snapshot is sorted, so append keeps order
        for (uint64_t done = 0; done < sz; done += CHUNK) {
            uint64_t n = sz - done < CHUNK ? sz - done : CHUNK;
            if (fread(buf, 1, n, f) != n) { logf_("snapshot truncated"); exit(3); }
            CK(cuMemcpyHtoD(region_base + off + done, buf, n));
        }
    }
    free(buf);
    fclose(f);
    CK(cuCtxSynchronize());
    logf_("restored %zu buffers (%.1f MB), %zu modules, %zu kernels in %.1f ms", nallocs,
          bytes_live / 1048576.0, nmodules, nfuncs, now_ms() - t0);
}

// ---------------------------------------------------------------- server
static const char *sock_path, *ctrl_path;
static int listen_fd = -1, client_fd = -1, ctrl_listen_fd = -1, ctrl_fd = -1;
static uint32_t deferred_err;  // error from a call that had no reply; reported on the next reply

static int pause_pending;      // controller asked for a checkpoint
static char ckpt_dir[4096];
static int ckpt_exit;          // exit after checkpoint (the app will be killed by CRIU)
static int paused;             // app is disconnected and waiting

static int make_listener(const char *path) {
    int fd = socket(AF_UNIX, SOCK_STREAM, 0);
    struct sockaddr_un a = {.sun_family = AF_UNIX};
    snprintf(a.sun_path, sizeof a.sun_path, "%s", path);
    unlink(path);
    if (bind(fd, (struct sockaddr *)&a, sizeof a) < 0 || listen(fd, 4) < 0) {
        logf_("cannot listen on %s: %s", path, strerror(errno));
        exit(1);
    }
    return fd;
}

static int reply(uint32_t op, uint32_t status, const void *payload, uint64_t len) {
    if (status == 0 && deferred_err) { status = deferred_err; deferred_err = 0; }
    gs_hdr h = {op, status, len};
    if (write_all(client_fd, &h, sizeof h) < 0) return -1;
    if (len && write_all(client_fd, payload, len) < 0) return -1;
    return 0;
}

static void ctrl_send(const char *msg) {
    if (ctrl_fd >= 0) {
        write_all(ctrl_fd, msg, strlen(msg));
        close(ctrl_fd);
        ctrl_fd = -1;
    }
}

static void do_checkpoint(void) {
    double sync_ms = 0, save_ms = 0;
    char msg[512];
    if (save_snapshot(ckpt_dir, &sync_ms, &save_ms) == 0) {
        snprintf(msg, sizeof msg,
                 "OK gpu_bytes=%llu buffers=%zu kernels=%zu sync_ms=%.2f save_ms=%.2f\n",
                 (unsigned long long)bytes_live, nallocs, nfuncs, sync_ms, save_ms);
        logf_("checkpoint written to %s: %.1f MB in %.1f ms", ckpt_dir, bytes_live / 1048576.0,
              sync_ms + save_ms);
    } else {
        snprintf(msg, sizeof msg, "ERR snapshot failed\n");
    }
    ctrl_send(msg);
    pause_pending = 0;
    if (ckpt_exit) {
        logf_("exiting after checkpoint");
        unlink(ctrl_path);
        exit(0);
    }
}

// Enter the paused state: app disconnected, nobody may reconnect until RESUME. The listener
// closes before the app is told to pause; otherwise the app could reconnect in between, and
// that connection would break when the proxy exits after the checkpoint, killing the app.
static void enter_pause(uint32_t op) {
    if (listen_fd >= 0) { close(listen_fd); listen_fd = -1; unlink(sock_path); }
    gs_hdr p = {op, GS_PAUSE, 0};
    write_all(client_fd, &p, sizeof p);
    close(client_fd);
    client_fd = -1;
    paused = 1;
    do_checkpoint();
}

static int is_reply_op(uint32_t op) {
    return op == OP_HELLO || op == OP_REG_FATBIN || op == OP_REG_FUNC || op == OP_MALLOC ||
           op == OP_D2H || op == OP_SYNC || op == OP_MEMINFO;
}

static int in_region(uint64_t p, uint64_t n) {
    return p >= region_base && n <= region_size && p - region_base <= region_size - n;
}

static char *req_buf;
static size_t req_cap;

// Handle one request from the app. Returns -1 when the connection should close.
static int handle_client(void) {
    gs_hdr h;
    if (read_all(client_fd, &h, sizeof h) < 0) return -1;
    if (h.len > req_cap) {
        req_cap = h.len;
        req_buf = realloc(req_buf, req_cap);
    }
    if (h.len && read_all(client_fd, req_buf, h.len) < 0) return -1;

    if (pause_pending && is_reply_op(h.op)) {
        // Do not run this call: tell the app to disconnect and resend it after restore.
        enter_pause(h.op);
        return 0;
    }

    uint64_t *u = (uint64_t *)req_buf;
    CUresult r;
    switch (h.op) {
    case OP_HELLO: {
        gs_hello *hello = (gs_hello *)req_buf;
        logf_("app pid %u %s", hello->pid, hello->resumed ? "reconnected after pause" : "connected");
        gs_hello_resp resp = {region_base, region_size};
        return reply(h.op, 0, &resp, sizeof resp);
    }
    case OP_REG_FATBIN: {
        void *img = xmalloc(h.len);
        memcpy(img, req_buf, h.len);
        uint64_t id = load_module(img, h.len);
        return reply(h.op, 0, &id, 8);
    }
    case OP_REG_FUNC: {
        uint64_t id = load_func(u[0], req_buf + 8);
        func_t *f = &funcs[id];
        size_t n = sizeof(gs_func_resp) + f->nparams * 8;
        char *out = xmalloc(n);
        gs_func_resp fr = {id, f->nparams, f->argsize};
        memcpy(out, &fr, sizeof fr);
        for (uint32_t i = 0; i < f->nparams; i++) {
            memcpy(out + sizeof fr + i * 8, &f->poff[i], 4);
            memcpy(out + sizeof fr + i * 8 + 4, &f->psize[i], 4);
        }
        int rc = reply(h.op, 0, out, n);
        free(out);
        return rc;
    }
    case OP_MALLOC: {
        uint64_t ptr = 0;
        r = gpu_malloc(u[0], &ptr);
        return reply(h.op, to_cuda_err(r), &ptr, 8);
    }
    case OP_FREE:
        r = gpu_free(u[0]);
        if (r) deferred_err = to_cuda_err(r);
        return 0;
    case OP_H2D: {
        uint64_t n = h.len - 8;
        if (!in_region(u[0], n)) { deferred_err = 1; return 0; }
        r = cuMemcpyHtoD(u[0], req_buf + 8, n);
        if (r) deferred_err = to_cuda_err(r);
        return 0;
    }
    case OP_D2H: {
        uint64_t src = u[0], n = u[1];
        if (!in_region(src, n)) return reply(h.op, 1, NULL, 0);
        char *out = xmalloc(n);
        r = cuMemcpyDtoH(out, src, n);
        int rc = reply(h.op, to_cuda_err(r), out, r ? 0 : n);
        free(out);
        return rc;
    }
    case OP_D2D:
        if (!in_region(u[0], u[2]) || !in_region(u[1], u[2])) { deferred_err = 1; return 0; }
        r = cuMemcpyDtoD(u[0], u[1], u[2]);
        if (r) deferred_err = to_cuda_err(r);
        return 0;
    case OP_MEMSET: {
        uint32_t val;
        memcpy(&val, req_buf + 16, 4);
        if (!in_region(u[0], u[1])) { deferred_err = 1; return 0; }
        r = cuMemsetD8(u[0], (unsigned char)val, u[1]);
        if (r) deferred_err = to_cuda_err(r);
        return 0;
    }
    case OP_LAUNCH: {
        gs_launch *L = (gs_launch *)req_buf;
        if (L->func_id >= nfuncs) { deferred_err = 98; return 0; }  // cudaErrorInvalidDeviceFunction
        size_t argsize = L->argsize;
        void *extra[] = {CU_LAUNCH_PARAM_BUFFER_POINTER, req_buf + sizeof *L,
                         CU_LAUNCH_PARAM_BUFFER_SIZE, &argsize, CU_LAUNCH_PARAM_END};
        r = cuLaunchKernel(funcs[L->func_id].fn, L->grid[0], L->grid[1], L->grid[2], L->block[0],
                           L->block[1], L->block[2], L->shmem, 0, NULL, argsize ? extra : NULL);
        if (r) deferred_err = to_cuda_err(r);
        return 0;
    }
    case OP_SYNC:
        r = cuCtxSynchronize();
        return reply(h.op, to_cuda_err(r), NULL, 0);
    case OP_MEMINFO: {
        size_t fr, tot;
        r = cuMemGetInfo(&fr, &tot);
        uint64_t out[2] = {fr, tot};
        return reply(h.op, to_cuda_err(r), out, 16);
    }
    case OP_BLAS_CREATE:
        if (!blas_handle(u[0])) deferred_err = 999;
        return 0;
    case OP_BLAS_DESTROY:
        if (u[0] < nblas && blas[u[0]]) {
            blas_destroy(blas[u[0]]);
            blas[u[0]] = NULL;
        }
        return 0;
    case OP_BLAS_SGEMM: {
        // cuBLAS kernels go to the default stream, like the app's own launches, so order is kept.
        gs_sgemm *g = (gs_sgemm *)req_buf;
        if (!in_region(g->A, 1) || !in_region(g->B, 1) || !in_region(g->C, 1)) { deferred_err = 1; return 0; }
        cublasHandle_t hd = blas_handle(g->handle);
        if (!hd) { deferred_err = 999; return 0; }
        cublasStatus_t s = blas_sgemm(hd, g->transa, g->transb, g->m, g->n, g->k, &g->alpha,
                                      (const float *)g->A, g->lda, (const float *)g->B, g->ldb,
                                      &g->beta, (float *)g->C, g->ldc);
        if (s != CUBLAS_STATUS_SUCCESS) {
            logf_("cublasSgemm failed (%d)", s);
            deferred_err = 999;
        }
        return 0;
    }
    default:
        logf_("unknown op %u", h.op);
        return -1;
    }
}

// Controller commands, one line each:
//   CKPT <dir> <exit 0|1>   save GPU state (waits until the app reaches a CUDA call)
//   RESUME                  let the paused app reconnect
//   STATS                   report memory use
static void handle_ctrl(void) {
    char line[4200] = {0};
    ssize_t n = read(ctrl_fd, line, sizeof line - 1);
    if (n <= 0) { close(ctrl_fd); ctrl_fd = -1; return; }
    if (!strncmp(line, "CKPT ", 5)) {
        int ex = 0;
        if (sscanf(line + 5, "%4095s %d", ckpt_dir, &ex) < 1) { ctrl_send("ERR usage\n"); return; }
        ckpt_exit = ex;
        if (client_fd < 0) {  // no app connected (or already paused): save right away
            paused = 1;
            do_checkpoint();
        } else {
            pause_pending = 1;  // reply is sent once the app has been paused
        }
    } else if (!strncmp(line, "RESUME", 6)) {
        if (paused) {
            listen_fd = make_listener(sock_path);
            paused = 0;
        }
        ctrl_send("OK\n");
    } else if (!strncmp(line, "STATS", 5)) {
        char msg[256];
        snprintf(msg, sizeof msg, "OK gpu_bytes=%llu buffers=%zu kernels=%zu connected=%d\n",
                 (unsigned long long)bytes_live, nallocs, nfuncs, client_fd >= 0);
        ctrl_send(msg);
    } else {
        ctrl_send("ERR unknown command\n");
    }
}

int main(int argc, char **argv) {
    const char *restore_dir = NULL;
    size_t region_gb = 16;
    for (int i = 1; i < argc; i++) {
        if (!strcmp(argv[i], "--restore") && i + 1 < argc) restore_dir = argv[++i];
        else if (!strcmp(argv[i], "--region-gb") && i + 1 < argc) region_gb = strtoul(argv[++i], 0, 10);
        else { fprintf(stderr, "usage: %s [--restore DIR] [--region-gb N]\n", argv[0]); return 1; }
    }
    sock_path = getenv("GPUSHIM_SOCK") ? getenv("GPUSHIM_SOCK") : GS_SOCK_DEFAULT;
    ctrl_path = getenv("GPUSHIM_CTRL") ? getenv("GPUSHIM_CTRL") : GS_CTRL_DEFAULT;
    signal(SIGPIPE, SIG_IGN);

    double t0 = now_ms();
    CK(cuInit(0));
    CK(cuDeviceGet(&dev, 0));
    CK(cuDevicePrimaryCtxRetain(&ctx, dev));
    CK(cuCtxSetCurrent(ctx));
    logf_("CUDA ready in %.1f ms", now_ms() - t0);

    if (restore_dir) load_snapshot(restore_dir, region_gb);
    else mem_init(0, region_gb << 30);

    listen_fd = make_listener(sock_path);
    ctrl_listen_fd = make_listener(ctrl_path);
    logf_("listening on %s (control: %s)", sock_path, ctrl_path);

    for (;;) {
        struct pollfd pf[4];
        int n = 0, i_listen = -1, i_client = -1, i_cl = -1, i_c = -1;
        if (listen_fd >= 0 && client_fd < 0) { i_listen = n; pf[n++] = (struct pollfd){listen_fd, POLLIN, 0}; }
        if (client_fd >= 0) { i_client = n; pf[n++] = (struct pollfd){client_fd, POLLIN, 0}; }
        if (ctrl_fd < 0) { i_cl = n; pf[n++] = (struct pollfd){ctrl_listen_fd, POLLIN, 0}; }
        else if (!pause_pending) { i_c = n; pf[n++] = (struct pollfd){ctrl_fd, POLLIN, 0}; }
        if (poll(pf, n, -1) < 0) { if (errno == EINTR) continue; break; }

        if (i_listen >= 0 && pf[i_listen].revents) client_fd = accept(listen_fd, NULL, NULL);
        if (i_client >= 0 && pf[i_client].revents) {
            if (handle_client() < 0) {
                logf_("app disconnected; exiting");
                unlink(sock_path);
                unlink(ctrl_path);
                return 0;
            }
        }
        if (i_cl >= 0 && pf[i_cl].revents) ctrl_fd = accept(ctrl_listen_fd, NULL, NULL);
        else if (i_c >= 0 && pf[i_c].revents) handle_ctrl();
    }
    return 0;
}
