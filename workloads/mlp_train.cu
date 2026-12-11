// Trains a 2-layer neural network (MLP) on a synthetic classification dataset.
// Plain CUDA kernels, no libraries, and every reduction runs in a fixed order,
// so two runs produce bit-identical losses. That makes "restore is exact"
// easy to check: compare the loss log of a checkpointed run with a clean run.
//
// usage: mlp_train [--hidden H] [--dim D] [--samples N] [--batch B]
//                  [--iters I] [--lr LR] [--delay-ms MS] [--print-every K]
#include <cuda_runtime.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>

#define CHECK(x)                                                                      \
    do {                                                                              \
        cudaError_t e_ = (x);                                                         \
        if (e_ != cudaSuccess) {                                                      \
            fprintf(stderr, "CUDA error %s at %s:%d\n", cudaGetErrorString(e_), __FILE__, \
                    __LINE__);                                                        \
            exit(1);                                                                  \
        }                                                                             \
    } while (0)

static const int C = 10;  // classes

// C[m,n] = sum_k A(m,k) * B(k,n), with optional transposes; one thread per output.
__global__ void matmul(const float *A, const float *B, float *Cm, int M, int N, int K, int transA,
                       int transB) {
    int m = blockIdx.y * blockDim.y + threadIdx.y, n = blockIdx.x * blockDim.x + threadIdx.x;
    if (m >= M || n >= N) return;
    float s = 0.f;
    for (int k = 0; k < K; k++) {
        float a = transA ? A[k * M + m] : A[m * K + k];
        float b = transB ? B[n * K + k] : B[k * N + n];
        s += a * b;
    }
    Cm[m * N + n] = s;
}

__global__ void add_bias_relu(float *X, const float *b, int M, int N, int relu) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;
    if (i >= M * N) return;
    float v = X[i] + b[i % N];
    X[i] = relu && v < 0.f ? 0.f : v;
}

// Softmax + cross-entropy per row; writes the row's loss and dLoss/dlogits.
__global__ void softmax_xent(const float *logits, const int *labels, float *dlogits, float *loss,
                             int B) {
    int r = blockIdx.x * blockDim.x + threadIdx.x;
    if (r >= B) return;
    const float *z = logits + r * C;
    float mx = z[0];
    for (int j = 1; j < C; j++) mx = fmaxf(mx, z[j]);
    float sum = 0.f;
    for (int j = 0; j < C; j++) sum += expf(z[j] - mx);
    int y = labels[r];
    loss[r] = -(z[y] - mx - logf(sum));
    for (int j = 0; j < C; j++) dlogits[r * C + j] = (expf(z[j] - mx) / sum - (j == y)) / B;
}

__global__ void relu_backward(float *dH, const float *H, int n) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;
    if (i < n && H[i] <= 0.f) dH[i] = 0.f;
}

__global__ void col_sum(const float *X, float *out, int M, int N) {
    int n = blockIdx.x * blockDim.x + threadIdx.x;
    if (n >= N) return;
    float s = 0.f;
    for (int m = 0; m < M; m++) s += X[m * N + n];
    out[n] = s;
}

__global__ void sgd(float *w, const float *g, float lr, int n) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;
    if (i < n) w[i] -= lr * g[i];
}

static void mm(const float *A, const float *B, float *Cm, int M, int N, int K, int tA, int tB) {
    dim3 blk(16, 16), grd((N + 15) / 16, (M + 15) / 16);
    matmul<<<grd, blk>>>(A, B, Cm, M, N, K, tA, tB);
}
static int blocks(int n) { return (n + 255) / 256; }

static uint32_t rng = 12345;
static float frand() {  // deterministic uniform [-1, 1)
    rng = rng * 1664525u + 1013904223u;
    return (rng >> 8) * (2.0f / 16777216.0f) - 1.0f;
}

static double now_s() {
    struct timespec t;
    clock_gettime(CLOCK_REALTIME, &t);
    return t.tv_sec + t.tv_nsec / 1e9;
}

int main(int argc, char **argv) {
    int H = 512, D = 256, N = 8192, B = 256, iters = 3000, delay_ms = 0, print_every = 10;
    float lr = 0.1f;
    for (int i = 1; i + 1 < argc; i += 2) {
        if (!strcmp(argv[i], "--hidden")) H = atoi(argv[i + 1]);
        else if (!strcmp(argv[i], "--dim")) D = atoi(argv[i + 1]);
        else if (!strcmp(argv[i], "--samples")) N = atoi(argv[i + 1]);
        else if (!strcmp(argv[i], "--batch")) B = atoi(argv[i + 1]);
        else if (!strcmp(argv[i], "--iters")) iters = atoi(argv[i + 1]);
        else if (!strcmp(argv[i], "--lr")) lr = (float)atof(argv[i + 1]);
        else if (!strcmp(argv[i], "--delay-ms")) delay_ms = atoi(argv[i + 1]);
        else if (!strcmp(argv[i], "--print-every")) print_every = atoi(argv[i + 1]);
    }
    N = N / B * B;

    // Synthetic data: each class is a Gaussian-ish blob around a random centre.
    float *hX = (float *)malloc((size_t)N * D * 4), *centre = (float *)malloc((size_t)C * D * 4);
    int *hy = (int *)malloc((size_t)N * 4);
    for (int i = 0; i < C * D; i++) centre[i] = frand();
    for (int s = 0; s < N; s++) {
        int c = (int)((s * 7919u) % C);
        hy[s] = c;
        for (int d = 0; d < D; d++) hX[(size_t)s * D + d] = centre[c * D + d] + 1.5f * frand();
    }
    float *hW1 = (float *)malloc((size_t)D * H * 4), *hW2 = (float *)malloc((size_t)H * C * 4);
    for (int i = 0; i < D * H; i++) hW1[i] = frand() * 0.05f;
    for (int i = 0; i < H * C; i++) hW2[i] = frand() * 0.05f;

    float *X, *W1, *b1, *W2, *b2, *Hd, *logits, *dlogits, *loss, *dW1, *db1, *dW2, *db2, *dH;
    int *y;
    CHECK(cudaMalloc((void **)&X, (size_t)N * D * 4));
    CHECK(cudaMalloc((void **)&y, (size_t)N * 4));
    CHECK(cudaMalloc((void **)&W1, (size_t)D * H * 4));
    CHECK(cudaMalloc((void **)&b1, (size_t)H * 4));
    CHECK(cudaMalloc((void **)&W2, (size_t)H * C * 4));
    CHECK(cudaMalloc((void **)&b2, (size_t)C * 4));
    CHECK(cudaMalloc((void **)&Hd, (size_t)B * H * 4));
    CHECK(cudaMalloc((void **)&dH, (size_t)B * H * 4));
    CHECK(cudaMalloc((void **)&logits, (size_t)B * C * 4));
    CHECK(cudaMalloc((void **)&dlogits, (size_t)B * C * 4));
    CHECK(cudaMalloc((void **)&loss, (size_t)B * 4));
    CHECK(cudaMalloc((void **)&dW1, (size_t)D * H * 4));
    CHECK(cudaMalloc((void **)&db1, (size_t)H * 4));
    CHECK(cudaMalloc((void **)&dW2, (size_t)H * C * 4));
    CHECK(cudaMalloc((void **)&db2, (size_t)C * 4));
    CHECK(cudaMemcpy(X, hX, (size_t)N * D * 4, cudaMemcpyHostToDevice));
    CHECK(cudaMemcpy(y, hy, (size_t)N * 4, cudaMemcpyHostToDevice));
    CHECK(cudaMemcpy(W1, hW1, (size_t)D * H * 4, cudaMemcpyHostToDevice));
    CHECK(cudaMemcpy(W2, hW2, (size_t)H * C * 4, cudaMemcpyHostToDevice));
    CHECK(cudaMemset(b1, 0, (size_t)H * 4));
    CHECK(cudaMemset(b2, 0, (size_t)C * 4));

    printf("mlp_train: hidden=%d dim=%d samples=%d batch=%d iters=%d pid=%d\n", H, D, N, B, iters,
           (int)getpid());
    fflush(stdout);
    float *hloss = (float *)malloc((size_t)B * 4);
    double t0 = now_s();
    for (int it = 0; it < iters; it++) {
        const float *Xb = X + (size_t)((it * B) % N) * D;
        const int *yb = y + (it * B) % N;
        // forward
        mm(Xb, W1, Hd, B, H, D, 0, 0);
        add_bias_relu<<<blocks(B * H), 256>>>(Hd, b1, B, H, 1);
        mm(Hd, W2, logits, B, C, H, 0, 0);
        add_bias_relu<<<blocks(B * C), 256>>>(logits, b2, B, C, 0);
        softmax_xent<<<blocks(B), 256>>>(logits, yb, dlogits, loss, B);
        // backward
        mm(Hd, dlogits, dW2, H, C, B, 1, 0);
        col_sum<<<blocks(C), 256>>>(dlogits, db2, B, C);
        mm(dlogits, W2, dH, B, H, C, 0, 1);
        relu_backward<<<blocks(B * H), 256>>>(dH, Hd, B * H);
        mm(Xb, dH, dW1, D, H, B, 1, 0);
        col_sum<<<blocks(H), 256>>>(dH, db1, B, H);
        // update
        sgd<<<blocks(D * H), 256>>>(W1, dW1, lr, D * H);
        sgd<<<blocks(H), 256>>>(b1, db1, lr, H);
        sgd<<<blocks(H * C), 256>>>(W2, dW2, lr, H * C);
        sgd<<<blocks(C), 256>>>(b2, db2, lr, C);

        if (it % print_every == 0 || it == iters - 1) {
            CHECK(cudaMemcpy(hloss, loss, (size_t)B * 4, cudaMemcpyDeviceToHost));
            double l = 0;
            for (int i = 0; i < B; i++) l += hloss[i];
            printf("iter %6d loss %.8f t=%.3f\n", it, l / B, now_s() - t0);
            fflush(stdout);
        }
        if (delay_ms) usleep(delay_ms * 1000);
    }
    CHECK(cudaMemcpy(hW1, W1, (size_t)D * H * 4, cudaMemcpyDeviceToHost));
    double cs = 0;
    for (int i = 0; i < D * H; i++) cs += hW1[i] * (double)((i % 97) + 1);
    printf("done weights_checksum %.12e total_s=%.3f\n", cs, now_s() - t0);
    return 0;
}
