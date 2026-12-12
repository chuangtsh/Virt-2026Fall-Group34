// Wire protocol between libgpushim.so (inside the app) and gpu-proxy.
// One Unix stream socket; every message is a gs_hdr followed by `len` payload bytes.
#pragma once
#include <stdint.h>

#define GS_SOCK_DEFAULT "/tmp/gpushim.sock"   // app <-> proxy (override: GPUSHIM_SOCK)
#define GS_CTRL_DEFAULT "/tmp/gpushim.ctrl"   // controller <-> proxy (override: GPUSHIM_CTRL)

enum gs_op {
    OP_HELLO = 1,     // req: gs_hello            resp: gs_hello_resp
    OP_REG_FATBIN,    // req: fatbin bytes        resp: u64 module id
    OP_REG_FUNC,      // req: u64 module, name\0  resp: gs_func_resp + nparams*(u32 off,u32 size)
    OP_MALLOC,        // req: u64 size            resp: u64 device ptr
    OP_FREE,          // req: u64 ptr             (no reply)
    OP_H2D,           // req: u64 dst + bytes     (no reply)
    OP_D2H,           // req: u64 src, u64 n      resp: n bytes
    OP_D2D,           // req: u64 dst, src, n     (no reply)
    OP_MEMSET,        // req: u64 dst, u64 n, u32 value (no reply)
    OP_LAUNCH,        // req: gs_launch + arg buffer (no reply)
    OP_SYNC,          // req: -                   resp: -
    OP_MEMINFO,       // req: -                   resp: u64 free, u64 total
    OP_BLAS_CREATE,   // req: u64 handle number   (no reply)
    OP_BLAS_DESTROY,  // req: u64 handle number   (no reply)
    OP_BLAS_SGEMM,    // req: gs_sgemm            (no reply)
};

// Status values in replies. 0 = success; small numbers are cudaError_t codes.
#define GS_PAUSE 0x7fff0001u  // proxy is checkpointing: disconnect, reconnect, resend this request

typedef struct { uint32_t op; uint32_t status; uint64_t len; } gs_hdr;

typedef struct { uint32_t pid; uint32_t resumed; } gs_hello;
typedef struct { uint64_t region_base; uint64_t region_size; } gs_hello_resp;

typedef struct { uint64_t func_id; uint32_t nparams; uint32_t argsize; } gs_func_resp;

typedef struct {
    uint64_t func_id;
    uint32_t grid[3], block[3];
    uint32_t shmem;
    uint32_t argsize;   // followed by argsize bytes laid out as the kernel expects
} gs_launch;

// cublasSgemm with host-side alpha and beta (cuBLAS's default pointer mode).
typedef struct {
    uint64_t handle, A, B, C;
    int32_t transa, transb, m, n, k, lda, ldb, ldc;
    float alpha, beta;
} gs_sgemm;
