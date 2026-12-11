#!/usr/bin/env python3
"""Runs the measurements from the plan and writes CSV files to results/<host>/.

  bench.py correctness [--gpu-only] [--reps N]      E1: restored run == clean run?
  bench.py sizes [--gpu-only] [--reps N] [--sizes 64,256,...] [--dir BASE]
                                                    E2/E4: checkpoint and restore time vs GPU memory
  bench.py coldstart [--gpu-only] [--reps N]        E3: start from scratch vs restore
  bench.py overhead [--reps N]                      E6: shim cost while running normally

--gpu-only skips CRIU (the app stays alive; only the GPU side is saved and rebuilt).
--dir BASE puts snapshots under BASE (e.g. /dev/shm for RAM, a USB mount point) for E4.
"""
import csv, json, os, re, socket, statistics, subprocess, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B = os.path.join(ROOT, "build")
GPUCKPT = os.path.join(ROOT, "gpuckpt")
HOST = socket.gethostname()
OUT = os.path.join(ROOT, "results", HOST)
os.makedirs(OUT, exist_ok=True)


def opt(name, default):
    if name in sys.argv:
        return sys.argv[sys.argv.index(name) + 1]
    return default


GPU_ONLY = "--gpu-only" in sys.argv
REPS = int(opt("--reps", "5"))
BASE = opt("--dir", "/tmp/gpuckpt-bench")
MODE = ["--gpu-only"] if GPU_ONLY else []


def sh(args, **kw):
    r = subprocess.run(args, capture_output=True, text=True, **kw)
    if r.returncode != 0:
        raise RuntimeError("%s failed:\n%s%s" % (args, r.stdout, r.stderr))
    return r.stdout


def state():
    with open("/tmp/gpuckpt.state.json") as f:
        return json.load(f)


def wait_log(path, pattern, timeout=120):
    end = time.time() + timeout
    while time.time() < end:
        try:
            if re.search(pattern, open(path).read()):
                return
        except FileNotFoundError:
            pass
        time.sleep(0.02)
    raise RuntimeError("timed out waiting for %r in %s" % (pattern, path))


def wait_exit(pid, timeout=600):
    end = time.time() + timeout
    while os.path.exists("/proc/%d" % pid) and time.time() < end:
        # a restored process is not our child: just poll /proc
        try:
            with open("/proc/%d/stat" % pid) as f:
                if f.read().split()[2] == "Z":
                    return
        except FileNotFoundError:
            return
        time.sleep(0.05)


def run_and_checkpoint(cmd, log, snap, wait_pattern=r"iter +\d+ ", settle=1.0):
    """Start cmd under the shim, checkpoint it, restore it, wait for it to finish."""
    sh([GPUCKPT, "run", "--log", log, "--"] + cmd)
    wait_log(log, wait_pattern)
    time.sleep(settle)
    dump = json.loads(sh([GPUCKPT, "dump", snap] + MODE))
    rest = json.loads(sh([GPUCKPT, "restore", snap] + MODE))
    wait_exit(state()["app_pid"])
    return dump, rest, open(log).read()


def write_csv(name, rows):
    path = os.path.join(OUT, name)
    with open(path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    print("wrote", path)


def losses(text):
    return re.findall(r"iter +\d+ loss [0-9.]+", text), re.findall(r"checksum (\S+)", text)


def correctness():
    mlp = [os.path.join(B, "mlp_train"), "--iters", "800", "--print-every", "20"]
    clean = sh(mlp)
    rows = []
    for rep in range(REPS):
        log = "/tmp/bench-e1.log"
        dump, rest, text = run_and_checkpoint(mlp + ["--delay-ms", "4"], log, BASE + "/e1",
                                              settle=0.3 + 0.4 * rep)
        same = losses(text) == losses(clean)
        paused_at = re.findall(r"iter +(\d+) loss[^\n]*\n\[gpushim\] paused", text)
        rows.append({"rep": rep, "mode": dump["mode"], "paused_after_iter": paused_at[0] if paused_at else "",
                     "identical": same})
        print(rows[-1])
    write_csv("e1_correctness.csv", rows)


def sizes():
    sz = [int(s) for s in opt("--sizes", "64,256,512,1024,2048").split(",")]
    rows = []
    for mb in sz:
        for rep in range(REPS):
            log = "/tmp/bench-e2.log"
            cmd = [os.path.join(B, "memfill"), "--mb", str(mb), "--buffers", "4", "--iters", "60",
                   "--delay-ms", "20"]
            dump, rest, text = run_and_checkpoint(cmd, log, BASE + "/e2", settle=0.3)
            ok = "verify OK" in text
            row = {"mb": mb, "rep": rep, "mode": dump["mode"], "storage": BASE,
                   "snapshot_mb": round(dump["snapshot_bytes"] / 2**20, 1),
                   "gpu_save_s": round(dump["proxy_save_ms"] / 1e3, 4),
                   "dump_total_s": round(dump["total_s"], 4),
                   "criu_dump_s": round(dump.get("criu_dump_s", 0), 4),
                   "gpu_restore_s": round(rest["gpu_restore_s"], 4),
                   "criu_restore_s": round(rest.get("criu_restore_s", 0), 4),
                   "restore_total_s": round(rest["total_s"], 4), "verify_ok": ok}
            rows.append(row)
            print(row)
    write_csv("e2_sizes%s.csv" % ("_" + os.path.basename(BASE.rstrip("/")) if "--dir" in sys.argv else ""), rows)


def coldstart():
    # Time until the app produces its first training step, from scratch vs from a snapshot.
    cmd = [os.path.join(B, "mlp_train"), "--hidden", "2048", "--samples", "65536", "--iters", "100000",
           "--print-every", "1", "--delay-ms", "2"]
    rows = []
    for rep in range(REPS):
        log = "/tmp/bench-e3.log"
        t0 = time.time()
        p = subprocess.Popen(cmd, stdout=open(log, "w"), stderr=subprocess.STDOUT)
        wait_log(log, r"iter +0 ")
        cold = time.time() - t0
        p.kill(); p.wait()
        sh([GPUCKPT, "run", "--log", log, "--"] + cmd)
        wait_log(log, r"iter +50 ")
        dump = json.loads(sh([GPUCKPT, "dump", BASE + "/e3"] + MODE))
        n_before = len(re.findall(r"^iter", open(log).read(), re.M))
        t1 = time.time()
        rest = json.loads(sh([GPUCKPT, "restore", BASE + "/e3"] + MODE))
        while len(re.findall(r"^iter", open(log).read(), re.M)) <= n_before:
            time.sleep(0.002)
        warm = time.time() - t1
        os.kill(state()["app_pid"], 9)
        rows.append({"rep": rep, "mode": dump["mode"], "cold_start_s": round(cold, 4),
                     "restore_to_next_iter_s": round(warm, 4),
                     "snapshot_mb": round(dump["snapshot_bytes"] / 2**20, 1)})
        print(rows[-1])
        time.sleep(0.5)
    write_csv("e3_coldstart.csv", rows)


def overhead():
    rows = []
    for hidden in (256, 1024, 2048):
        cmd = [os.path.join(B, "mlp_train"), "--hidden", str(hidden), "--iters", "500", "--print-every", "100"]
        for rep in range(REPS):
            native = float(re.search(r"total_s=([0-9.]+)", sh(cmd)).group(1))
            log = "/tmp/bench-e6.log"
            sh([GPUCKPT, "run", "--log", log, "--"] + cmd)
            wait_exit(state()["app_pid"])
            wait_log(log, "total_s")
            shim = float(re.search(r"total_s=([0-9.]+)", open(log).read()).group(1))
            rows.append({"hidden": hidden, "rep": rep, "native_s": native, "shim_s": shim,
                         "overhead_pct": round((shim / native - 1) * 100, 1)})
            print(rows[-1])
    write_csv("e6_overhead.csv", rows)


if __name__ == "__main__":
    cmds = {"correctness": correctness, "sizes": sizes, "coldstart": coldstart, "overhead": overhead}
    if len(sys.argv) < 2 or sys.argv[1] not in cmds:
        sys.exit(__doc__)
    os.makedirs(BASE, exist_ok=True)
    cmds[sys.argv[1]]()
