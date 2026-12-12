#!/usr/bin/env python3
"""Runs the measurements from the plan and writes CSV files to results/<host>/.

  bench.py correctness [--gpu-only] [--reps N]      E1: restored run == clean run?
  bench.py sizes [--gpu-only] [--reps N] [--sizes 64,256,...] [--dir BASE] [--drop-caches]
                                                    E2/E4: checkpoint and restore time vs GPU memory
  bench.py coldstart [--gpu-only] [--reps N]        E3: start from scratch vs restore
  bench.py migrate --to USER@HOST [--via rsync|usb|local] [--reps N] [--sizes 64,512,mlp]
                   [--sysroot DIR]                  E5: dump here, move the snapshot, restore there
  bench.py overhead [--reps N]                      E6: shim cost while running normally
  bench.py latency [--reps N]                       E6b: cost of single CUDA calls, shim vs native
  bench.py resume --snap DIR [--until ITER] [--reps N]
                                                    E8: restore a snapshot taken before a power loss
  bench.py coverage [--samples DIR]                 E9: CUDA programs we did not write, under the shim
  bench.py yolo [--darknet DIR] [--model yolov3|yolov3-tiny] [--size 416] [--images N] [--reps N]
                [--to USER@HOST --sysroot DIR]      E10: YOLOv3 (darknet) under the shim, checkpointed halfway
                                                    (with --to: moved to the other board halfway)
  bench.py finetune [--darknet DIR] [--iters 300] [--at 150] [--reps N] [--to USER@HOST --sysroot DIR]
                    [--ckpt-only]
                                                    E11: fine-tune YOLOv3-tiny (darknet) on coco128;
                                                    checkpointed after --at, finished on the other board
  bench.py baseline [--reps N] [--sizes ...] [--cuda-checkpoint PATH] [--plugin --criu-libdir DIR]
                                                    E7: NVIDIA cuda-checkpoint + CRIU, no shim

--gpu-only skips CRIU (the app stays alive; only the GPU side is saved and rebuilt).
--dir BASE puts snapshots under BASE (e.g. /dev/shm for RAM, a USB mount point) for E4.
--drop-caches empties the page cache between dump and restore, so restore reads the disk.
--tag NAME is added to the CSV name, so runs with other settings do not overwrite each other.
--sysroot DIR (migrate) runs the app on the C library in DIR (scripts/make-sysroot.sh), needed
when the boards' glibc differ; the clean reference run uses it too.
CRIU=/path/to/criu picks the CRIU binary (default: criu on PATH); root steps use SUDO_PASS.
Every command also saves env-<command>.txt (kernel, JetPack, power mode, CRIU, memory).
"""
import csv, glob, json, os, re, shlex, shutil, socket, statistics, subprocess, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B = os.environ.get("GPUCKPT_BUILD", os.path.join(ROOT, "build"))  # same override as gpuckpt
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
BASE = os.path.abspath(os.path.expanduser(opt("--dir", "/tmp/gpuckpt-bench")))
MODE = ["--gpu-only"] if GPU_ONLY else []
MODE_NAME = "gpu-only" if GPU_ONLY else "full"
TAG = "_" + opt("--tag", "") if "--tag" in sys.argv else ""
DROP_CACHES = "--drop-caches" in sys.argv
CRIU = os.environ.get("CRIU", "criu")
SYSROOT = os.path.abspath(os.path.expanduser(opt("--sysroot", ""))) if "--sysroot" in sys.argv else None


def sh(args, **kw):
    r = subprocess.run(args, capture_output=True, text=True, **kw)
    if r.returncode != 0:
        raise RuntimeError("%s failed:\n%s%s" % (args, r.stdout, r.stderr))
    return r.stdout


def sudo(args):
    if os.geteuid() == 0:
        return sh(args)
    pw = os.environ.get("SUDO_PASS")
    if pw is None:
        sys.exit("bench.py: %s needs root; set SUDO_PASS" % args[0])
    return sh(["sudo", "-S", "-p", ""] + args, input=pw + "\n")


def ssh(host, command, **kw):
    return sh(["ssh", "-o", "BatchMode=yes", host, command], **kw)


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


def wait_remote_log(host, path, pattern, timeout=600):
    end = time.time() + timeout
    while time.time() < end:
        text = ssh(host, "cat %s 2>/dev/null || true" % shlex.quote(path))
        if re.search(pattern, text):
            return text
        time.sleep(1)
    raise RuntimeError("timed out waiting for %r in %s:%s" % (pattern, host, path))


def wait_exit(pid, timeout=600):
    end = time.time() + timeout
    while os.path.exists("/proc/%d" % pid) and time.time() < end:
        # a restored process is not our child: just poll /proc
        try:
            with open("/proc/%d/stat" % pid) as f:
                if f.read().split()[2] == "Z":
                    return
        except OSError:  # gone between the exists() check and the read
            return
        time.sleep(0.05)


def drop_caches():
    if DROP_CACHES:
        sudo(["sh", "-c", "sync; echo 3 > /proc/sys/vm/drop_caches"])


def spawn_detached(cmd, log):
    """Start cmd in its own session and not as our child, so CRIU can restore it under its old PID."""
    launcher = ("import subprocess, sys; p = subprocess.Popen(sys.argv[2:], stdout=open(sys.argv[1], 'w'), "
                "stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, start_new_session=True); print(p.pid)")
    # CRIU will save this process's memory, environment included: leave the sudo password out
    env = {k: v for k, v in os.environ.items() if k != "SUDO_PASS"}
    return int(sh([sys.executable, "-c", launcher, log] + cmd, env=env))


def run_and_checkpoint(cmd, log, snap, wait_pattern=r"iter +\d+ ", settle=1.0):
    """Start cmd under the shim, checkpoint it, restore it, wait for it to finish."""
    sh([GPUCKPT, "run", "--log", log, "--"] + cmd)
    wait_log(log, wait_pattern)
    time.sleep(settle)
    dump = json.loads(sh([GPUCKPT, "dump", snap] + MODE))
    drop_caches()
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


def write_env(command):
    checks = ["date", "uname -a", "cat /etc/nv_tegra_release", "nvpmodel -q", CRIU + " --version",
              "nvidia-smi --query-gpu=name,driver_version --format=csv,noheader", "free -h",
              "df -h " + shlex.quote(BASE)]
    with open(os.path.join(OUT, "env-%s%s.txt" % (command, TAG)), "w") as f:
        f.write("argv: %s\n\n" % " ".join(sys.argv))
        for c in checks:
            r = subprocess.run(c, shell=True, capture_output=True, text=True)
            f.write("$ %s\n%s%s\n" % (c, r.stdout, r.stderr))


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
    write_csv("e1_correctness_%s%s.csv" % (MODE_NAME, TAG), rows)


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
                   "drop_caches": DROP_CACHES,
                   "snapshot_mb": round(dump["snapshot_bytes"] / 2**20, 1),
                   "gpu_save_s": round(dump["proxy_save_ms"] / 1e3, 4),
                   "dump_total_s": round(dump["total_s"], 4),
                   "criu_dump_s": round(dump.get("criu_dump_s", 0), 4),
                   "gpu_restore_s": round(rest["gpu_restore_s"], 4),
                   "criu_restore_s": round(rest.get("criu_restore_s", 0), 4),
                   "restore_total_s": round(rest["total_s"], 4), "verify_ok": ok}
            rows.append(row)
            print(row)
    write_csv("e2_sizes_%s_%s%s.csv" % (os.path.basename(BASE), MODE_NAME, TAG), rows)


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
        drop_caches()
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
    write_csv("e3_coldstart_%s%s.csv" % (MODE_NAME, TAG), rows)


def migrate():
    # All times are taken on this board's monotonic clock: the boards' wall clocks are not in sync.
    if GPU_ONLY:
        sys.exit("bench.py: migrate moves the app itself, so it needs CRIU; drop --gpu-only")
    via = opt("--via", "rsync")
    to = opt("--to", None)
    if via not in ("rsync", "usb", "local"):
        sys.exit("bench.py: --via must be rsync, usb or local")
    if via != "local" and not to:
        sys.exit("bench.py: migrate --via %s needs --to USER@HOST" % via)
    remote_root = opt("--remote-root", ROOT)
    snap = BASE + "/e5"
    log = "/tmp/bench-e5.log"
    pw = os.environ.get("SUDO_PASS", "")
    # The target reads the sudo password from stdin, so it never shows up in a process list.
    restore_cmd = "cd %s && read -r SUDO_PASS && export SUDO_PASS && CRIU=%s ./gpuckpt restore %s" % (
        shlex.quote(remote_root), shlex.quote(CRIU), shlex.quote(snap))

    ssh_s = 0.0
    if via != "local":
        t = time.monotonic()
        ssh(to, "true")
        ssh_s = time.monotonic() - t
    if via == "rsync":
        ssh(to, "mkdir -p %s" % shlex.quote(BASE))

    mlp = [os.path.join(B, "mlp_train"), "--iters", "1500", "--print-every", "20"]
    tokens = opt("--sizes", "64,512,2048").split(",")
    run_opts = ["--sysroot", SYSROOT] if SYSROOT else []
    # the reference run uses the same C library as the checkpointed one
    loader = [glob.glob(os.path.join(SYSROOT, "ld-linux*"))[0], "--library-path", SYSROOT] if SYSROOT else []
    clean = sh(loader + mlp) if "mlp" in tokens else ""
    rows = []
    for tok in tokens:
        for rep in range(REPS):
            if tok == "mlp":
                cmd, done = mlp + ["--delay-ms", "4"], r"done weights_checksum"
            else:
                cmd = [os.path.join(B, "memfill"), "--mb", tok, "--buffers", "4", "--iters", "400",
                       "--delay-ms", "20"]
                done = r"verify (OK|FAIL)"
            if via == "rsync":
                # with last rep's snapshot still there, rsync would send only the differences
                # (memfill often pauses at the same iteration, so almost nothing): start empty
                ssh(to, "rm -rf %s" % shlex.quote(snap))
            sh([GPUCKPT, "run", "--log", log] + run_opts + ["--"] + cmd)
            wait_log(log, r"iter +\d+ ")
            time.sleep(1.0)

            t0 = time.monotonic()
            dump = json.loads(sh([GPUCKPT, "dump", snap]))
            t1 = time.monotonic()
            carry_s, mnt = 0.0, ""
            if via == "rsync":
                sh(["rsync", "-a", "--delete", snap + "/", "%s:%s/" % (to, snap)])
            elif via == "usb":
                mnt = sh(["findmnt", "-n", "-o", "TARGET", "--target", snap]).strip()
                sh(["sync"])
                sudo(["umount", mnt])
                t_carry = time.monotonic()
                input("Drive unmounted. Plug it into %s, mount it at %s there, then press Enter: " % (to, mnt))
                carry_s = time.monotonic() - t_carry
            t2 = time.monotonic()
            try:
                if via == "local":
                    rest = json.loads(sh([GPUCKPT, "restore", snap]))
                else:
                    rest = json.loads(ssh(to, restore_cmd, input=pw + "\n"))
            except Exception:
                if via != "local":  # a proxy that was started for a failed restore would hold GPU memory
                    ssh(to, "pkill -x gpu-proxy || true")
                raise
            t3 = time.monotonic()

            if via == "local":
                wait_exit(state()["app_pid"])
                text = open(log).read()
            else:
                text = wait_remote_log(to, log, done)
            ok = losses(text) == losses(clean) if tok == "mlp" else "verify OK" in text
            rows.append({"size": tok, "rep": rep, "via": via,
                         "snapshot_mb": round(dump["snapshot_bytes"] / 2**20, 1),
                         "dump_s": round(t1 - t0, 4), "transfer_s": round(t2 - t1 - carry_s, 4),
                         "restore_s": round(t3 - t2, 4), "downtime_s": round(t3 - t0 - carry_s, 4),
                         "carry_s": round(carry_s, 1), "ssh_s": round(ssh_s, 4),
                         "gpu_save_s": round(dump["proxy_save_ms"] / 1e3, 4),
                         "criu_dump_s": round(dump.get("criu_dump_s", 0), 4),
                         "gpu_restore_s": round(rest["gpu_restore_s"], 4),
                         "criu_restore_s": round(rest.get("criu_restore_s", 0), 4),
                         "verify_ok": ok})
            print(rows[-1])
            if via == "usb":
                input("Unmount the drive on %s, plug it back in here, mount it at %s, then press Enter: "
                      % (to, mnt))
    write_csv("e5_migration_%s%s.csv" % (via, TAG), rows)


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
    write_csv("e6_overhead%s.csv" % TAG, rows)


def latency():
    # Per-call cost behind E6: time single calls (workloads/callbench.cu) with and without the shim.
    cmd = [os.path.join(B, "callbench")]
    rows = []
    for rep in range(REPS):
        native = dict(re.findall(r"^(\S+) us=([0-9.]+)", sh(cmd), re.M))
        log = "/tmp/bench-e6b.log"
        sh([GPUCKPT, "run", "--log", log, "--"] + cmd)
        wait_exit(state()["app_pid"])
        wait_log(log, r"\ndone", timeout=30)
        shim = dict(re.findall(r"^(\S+) us=([0-9.]+)", open(log).read(), re.M))
        for case, us in native.items():
            rows.append({"case": case, "rep": rep, "native_us": float(us), "shim_us": float(shim[case]),
                         "ratio": round(float(shim[case]) / float(us), 2)})
            print(rows[-1])
    write_csv("e6b_latency%s.csv" % TAG, rows)


def resume():
    # Restore a snapshot that was taken before the board lost power (or rebooted), and check
    # the training run carries on exactly like one that never stopped.
    snap = os.path.abspath(os.path.expanduser(opt("--snap", "")))
    until = int(opt("--until", "5000"))
    with open(os.path.join(snap, "meta.json")) as f:
        meta = json.load(f)
    with open(os.path.join(snap, "app.log")) as f:
        paused = re.findall(r"iter +(\d+) loss[^\n]*\n\[gpushim\] paused", f.read())
    dumped = time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(os.path.getmtime(os.path.join(snap, "meta.json"))))
    with open("/proc/uptime") as f:
        booted = time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(time.time() - float(f.read().split()[0])))
    # clean reference: the same command without the shim, stopped once it passes `until`
    ref_log = "/tmp/bench-e8-ref.log"
    ref = subprocess.Popen(meta["cmd"], cwd=ROOT, stdout=open(ref_log, "w"), stderr=subprocess.STDOUT)
    wait_log(ref_log, r"iter +%d " % until, timeout=600)
    ref.kill()
    ref.wait()
    clean = [l for l in losses(open(ref_log).read())[0] if int(l.split()[1]) <= until]
    rows = []
    for rep in range(REPS):
        rest = json.loads(sh([GPUCKPT, "restore", snap]))
        wait_log(meta["log"], r"iter +%d " % until, timeout=600)
        os.kill(state()["app_pid"], 9)
        got = [l for l in losses(open(meta["log"]).read())[0] if int(l.split()[1]) <= until]
        after = [l for l in got if paused and int(l.split()[1]) > int(paused[0])]
        rows.append({"rep": rep, "snapshot": os.path.basename(snap), "dumped_at": dumped, "booted_at": booted,
                     "paused_after_iter": paused[0] if paused else "", "until_iter": until,
                     "restore_total_s": round(rest["total_s"], 4), "iters_after_restore": len(after),
                     "identical": got == clean})
        print(rows[-1])
        time.sleep(0.5)
    write_csv("e8_resume%s.csv" % TAG, rows)


def coverage():
    # CUDA programs we did not write (e.g. NVIDIA's cuda-samples, built with -cudart shared):
    # do they run under the shim unchanged, and does the app stay off the GPU? A call the shim
    # lacks falls through to the real libcudart, which loads libcuda and opens the GPU inside the
    # app; the program may still work, but CRIU can no longer checkpoint it.
    d = os.path.abspath(os.path.expanduser(opt("--samples", "~/cuda-samples-bin")))
    provided = set(re.findall(r" T (\w+)$", sh(["nm", "-D", "--defined-only", os.path.join(B, "libgpushim.so")]), re.M))
    trace = "/tmp/bench-e9-ld"
    rows = []
    for name in sorted(os.listdir(d)):
        exe = os.path.join(d, name)
        if os.path.isdir(exe) or not os.access(exe, os.X_OK):
            continue
        imported = set(re.findall(r" U (cuda\w+)", sh(["nm", "-D", "--undefined-only", exe])))
        try:
            native = subprocess.run([exe], cwd=d, capture_output=True, text=True, timeout=300).returncode
        except subprocess.TimeoutExpired:
            native = "timeout"
        for f in glob.glob(trace + ".*"):
            os.unlink(f)
        log = "/tmp/bench-e9.log"
        os.environ.update(LD_DEBUG="files", LD_DEBUG_OUTPUT=trace)  # the loader reports every library loaded
        sh([GPUCKPT, "run", "--log", log, "--", "sh", "-c", 'cd "$1" && "$2"; echo "exit=$?"', "sh", d, exe])
        del os.environ["LD_DEBUG"], os.environ["LD_DEBUG_OUTPUT"]
        st = state()
        wait_exit(st["app_pid"], timeout=300)
        text = open(log).read()
        code = re.findall(r"^exit=(\d+)", text, re.M)
        for pid in (st["app_pid"], st["proxy_pid"]):  # a timed-out app, or a proxy no call ever reached
            try:
                os.kill(pid, 9)
            except ProcessLookupError:
                pass
        opened = [f for f in glob.glob(trace + ".*") if not f.endswith(".%d" % st["proxy_pid"])
                  and "file=libcuda.so" in open(f).read()]
        fatal = re.findall(r"\[gpushim\] fatal: ([^\n]*)", text)
        rows.append({"sample": name, "native_exit": native, "shim_exit": code[0] if code else "timeout",
                     "app_opened_gpu": bool(opened), "calls_missing_in_shim": " ".join(sorted(imported - provided)),
                     "shim_error": fatal[0] if fatal else ""})
        print(rows[-1])
        time.sleep(0.3)
    write_csv("e9_coverage%s.csv" % TAG, rows)


def gpu_files(pid):
    """GPU device files the process has open or mapped. CRIU cannot save a process that has any."""
    found = set()
    for fd in glob.glob("/proc/%d/fd/*" % pid):
        try:
            target = os.readlink(fd)
        except OSError:
            continue
        if target.startswith("/dev/nv"):
            found.add(target)
    try:
        with open("/proc/%d/maps" % pid) as f:
            found.update(line.split()[-1] for line in f if " /dev/nv" in line)
    except OSError:
        pass
    return found


def watch_gpu_files(pid, timeout=1800):
    """Wait for pid to exit; return every GPU device file it had open or mapped meanwhile."""
    seen, end = set(), time.time() + timeout
    while time.time() < end:
        try:
            with open("/proc/%d/stat" % pid) as f:
                if f.read().split()[2] == "Z":
                    break
        except OSError:
            break
        seen |= gpu_files(pid)
        time.sleep(0.2)
    return " ".join(sorted(seen))


def yolo():
    # A real detection network we did not write: YOLOv3 in darknet, built by
    # scripts/build-darknet.sh without cuDNN, so its GPU work is runtime calls plus cuBLAS GEMM.
    # Detect objects in N pictures natively and under the shim: are the boxes identical, and does
    # the app stay off the GPU? Then checkpoint a run halfway, restore it, and compare again.
    # With --to USER@HOST, the halfway run is moved to that board instead (see below).
    dn = os.path.abspath(os.path.expanduser(opt("--darknet", "~/darknet")))
    model = opt("--model", "yolov3")
    n = int(opt("--images", "100"))
    work = os.path.join(BASE, "e10")
    shutil.rmtree(work, ignore_errors=True)
    os.makedirs(os.path.join(work, "res"))
    pics = sorted(glob.glob(os.path.join(dn, "data", "*.jpg")))
    with open(os.path.join(work, "list.txt"), "w") as f:
        for i in range(n):  # numbered names: darknet takes the image id from the file name
            link = os.path.join(work, "img_%06d.jpg" % (i + 1))
            os.symlink(pics[i % len(pics)], link)
            f.write(link + "\n")
    data = os.path.join(work, "e10.data")
    with open(data, "w") as f:
        f.write("classes=80\nvalid=%s/list.txt\nnames=%s/data/coco.names\nresults=%s/res\neval=coco\n"
                % (work, dn, work))
    # darknet's cfg files ship with training settings (yolov3: 4 images at a time at 608 x 608,
    # which ran the 8 GB board out of memory); detect one image at a time, as their comments say
    size = int(opt("--size", "416"))
    with open(os.path.join(dn, "cfg", model + ".cfg")) as f:
        net_cfg = f.read()
    for key, val in (("batch", 1), ("subdivisions", 1), ("width", size), ("height", size)):
        net_cfg = re.sub(r"(?m)^%s=\d+" % key, "%s=%d" % (key, val), net_cfg)
    cfg = os.path.join(work, "%s-%d.cfg" % (model, size))
    with open(cfg, "w") as f:
        f.write(net_cfg)
    cmd = [os.path.join(dn, "darknet"), "detector", "valid", data, cfg, os.path.join(dn, model + ".weights")]
    model = "%s-%d" % (model, size)
    out = os.path.join(work, "res", "coco_results.json")  # every box: image, class, x, y, w, h, score

    imported = set(re.findall(r" U ((?:cuda|cublas|curand|cudnn)\w+)", sh(["nm", "-D", "--undefined-only", cmd[0]])))
    provided = set(re.findall(r" T (\w+)$", sh(["nm", "-D", "--defined-only", os.path.join(B, "libgpushim.so")]), re.M))
    print("darknet imports %d CUDA/cuBLAS functions; missing in the shim: %s"
          % (len(imported), " ".join(sorted(imported - provided)) or "none"))

    def ms_per_image(text):
        t = re.findall(r"Total Detection Time: ([0-9.]+) Seconds", text)
        return round(float(t[0]) / n * 1e3, 2) if t else ""

    rows, reference = [], None
    to = opt("--to", None)
    half = r"(?m)^%d$" % (n // 2 // 4 * 4)  # darknet prints a count every 4 images

    def add(kind, rep, ms, files, **extra):
        nonlocal reference
        with open(out) as f:
            boxes = f.read()
        reference = reference or boxes
        rows.append(dict({"model": model, "images": n, "kind": kind, "rep": rep, "ms_per_image": ms,
                          "boxes": boxes.count("image_id"), "identical_to_native": boxes == reference,
                          "app_gpu_files": files, "gpu_mb": "", "snapshot_mb": "", "dump_s": "",
                          "restore_s": ""}, **extra))
        print(rows[-1])

    for rep in range(1 if to else REPS):  # with --to, one native run is the reference
        log = os.path.join(work, "native.log")
        p = subprocess.Popen(cmd, cwd=work, stdout=open(log, "w"), stderr=subprocess.STDOUT)
        files = watch_gpu_files(p.pid)
        p.wait()
        add("native", rep, ms_per_image(open(log).read()), files)
    if to:
        return yolo_migrate(to, cmd, work, out, model, n, half, reference)
    for rep in range(REPS):
        log = os.path.join(work, "shim.log")
        sh([GPUCKPT, "run", "--log", log, "--"] + cmd, cwd=work)
        files = watch_gpu_files(state()["app_pid"])
        add("shim", rep, ms_per_image(open(log).read()), files)
        time.sleep(0.5)

    # checkpoint halfway, then restore the same snapshot REPS times
    log, snap = os.path.join(work, "ckpt.log"), os.path.join(BASE, "snap-e10")
    sh([GPUCKPT, "run", "--log", log, "--"] + cmd, cwd=work)
    wait_log(log, half, timeout=1800)
    dump = json.loads(sh([GPUCKPT, "dump", snap]))
    shutil.copy(out, os.path.join(snap, "coco_results.json"))  # CRIU checks open files are unchanged
    for rep in range(REPS):
        shutil.copy(os.path.join(snap, "coco_results.json"), out)
        rest = json.loads(sh([GPUCKPT, "restore", snap]))
        files = watch_gpu_files(state()["app_pid"])
        add("restore", rep, "", files, gpu_mb=round(dump["proxy_gpu_bytes"] / 2**20, 1),
            snapshot_mb=round(dump["snapshot_bytes"] / 2**20, 1), dump_s=round(dump["total_s"], 3),
            restore_s=round(rest["total_s"], 3))
        time.sleep(0.5)
    write_csv("e10_yolo_%s%s.csv" % (model, TAG), rows)


def yolo_migrate(to, cmd, work, out, model, n, half, reference):
    # Like E5 with a real detector: run under the shim here until halfway, dump, rsync the snapshot
    # to the other board, restore it there, let it finish there and compare its boxes with the
    # native run's. The other board needs the same files at the same paths (darknet, the shim
    # build, the sysroot when the boards' glibc differ). Times are taken on this board's clock.
    log, snap = os.path.join(work, "ckpt.log"), os.path.join(BASE, "snap-e10")
    run_opts = ["--sysroot", SYSROOT] if SYSROOT else []
    pw = os.environ.get("SUDO_PASS", "")
    # the target reads the sudo password from stdin, so it never shows up in a process list
    restore_cmd = "cd %s && read -r SUDO_PASS && export SUDO_PASS && CRIU=%s GPUCKPT_BUILD=%s ./gpuckpt restore %s" % (
        shlex.quote(opt("--remote-root", ROOT)), shlex.quote(CRIU), shlex.quote(B), shlex.quote(snap))
    put_back = "cp %s %s" % (shlex.quote(os.path.join(snap, "coco_results.json")), shlex.quote(out))
    ssh(to, "mkdir -p %s" % shlex.quote(BASE))
    sh(["rsync", "-a", "--delete", work + "/", "%s:%s/" % (to, work)])  # picture list, cfg, links
    rows = []
    for rep in range(REPS):
        ssh(to, "rm -rf %s" % shlex.quote(snap))  # start empty, so rsync sends the whole snapshot
        sh([GPUCKPT, "run", "--log", log] + run_opts + ["--"] + cmd, cwd=work)
        wait_log(log, half, timeout=1800)
        t0 = time.monotonic()
        dump = json.loads(sh([GPUCKPT, "dump", snap]))
        shutil.copy(out, os.path.join(snap, "coco_results.json"))  # the open results file moves too
        t1 = time.monotonic()
        sh(["rsync", "-a", "--delete", snap + "/", "%s:%s/" % (to, snap)])
        t2 = time.monotonic()
        try:
            rest = json.loads(ssh(to, put_back + " && " + restore_cmd, input=pw + "\n"))
        except Exception:  # a proxy started for a failed restore would hold GPU memory
            ssh(to, "pkill -x gpu-proxy || true")
            raise
        t3 = time.monotonic()
        wait_remote_log(to, log, r"Total Detection Time", timeout=1800)
        boxes = ssh(to, "cat %s" % shlex.quote(out))
        rows.append({"model": model, "images": n, "rep": rep, "to": to,
                     "gpu_mb": round(dump["proxy_gpu_bytes"] / 2**20, 1),
                     "snapshot_mb": round(dump["snapshot_bytes"] / 2**20, 1),
                     "dump_s": round(t1 - t0, 3), "transfer_s": round(t2 - t1, 3), "restore_s": round(t3 - t2, 3),
                     "downtime_s": round(t3 - t0, 3), "gpu_save_s": round(dump["proxy_save_ms"] / 1e3, 3),
                     "criu_dump_s": round(dump["criu_dump_s"], 3), "gpu_restore_s": round(rest["gpu_restore_s"], 3),
                     "criu_restore_s": round(rest["criu_restore_s"], 3), "boxes": boxes.count("image_id"),
                     "identical_to_native": boxes == reference})
        print(rows[-1])
        time.sleep(0.5)
    write_csv("e10_yolo_%s_migrate%s.csv" % (model, TAG), rows)


def finetune():
    # Training, the case where moving keeps work that starting over would lose. darknet fine-tunes
    # YOLOv3-tiny on coco128 from its pretrained backbone (yolov3-tiny.conv.15; the detection head
    # starts from scratch), 16 pictures per iteration at 416 x 416. darknet itself saves the weights
    # every 100 iterations, without the optimizer's momentum.
    # darknet training is not deterministic (srand(time(0)), 64 threads load the pictures), so no
    # two runs match bit for bit: a moved run is judged against the spread of runs never stopped.
    # Runs: --reps native, --reps under the shim, and --reps checkpointed after iteration --at and
    # finished on --to (restored on this board without --to). --ckpt-only skips the runs never
    # stopped, when they are already measured. Run scripts/build-darknet.sh first.
    dn = os.path.abspath(os.path.expanduser(opt("--darknet", "~/darknet")))
    iters, at = int(opt("--iters", "300")), int(opt("--at", "150"))
    to = opt("--to", None)
    work = os.path.join(BASE, "e11")
    shutil.rmtree(work, ignore_errors=True)
    os.makedirs(os.path.join(work, "backup"))
    pics = sorted(glob.glob(os.path.join(dn, "coco128", "images", "train2017", "*.jpg")))
    # darknet stops at a picture without a label file (2 of the 128 have none)
    labels = [p.replace("/images/", "/labels/")[:-4] + ".txt" for p in pics]
    pics = [p for p, l in zip(pics, labels) if os.path.exists(l) and os.path.getsize(l)]
    with open(os.path.join(work, "train.txt"), "w") as f:
        f.write("".join(p + "\n" for p in pics))
    data = os.path.join(work, "e11.data")
    with open(data, "w") as f:
        f.write("classes=80\ntrain=%s/train.txt\nnames=%s/data/coco.names\nbackup=%s/backup\n" % (work, dn, work))
    # The cfg ships with test settings and a schedule for 500k iterations. Train 16 pictures per
    # iteration, 8 at a time (measured alone first: darknet peaks near 1.6 GB), warm up for 50
    # iterations, cut the rate near the end, and keep one input size.
    with open(os.path.join(dn, "cfg", "yolov3-tiny.cfg")) as f:
        net_cfg = f.read()
    for key, val in (("batch", "16"), ("subdivisions", "2"), ("burn_in", "50"), ("max_batches", str(iters)),
                     ("steps", "%d,%d" % (iters * 8 // 10, iters * 9 // 10)), ("random", "0")):
        net_cfg = re.sub(r"(?m)^%s *=.*" % key, "%s=%s" % (key, val), net_cfg)
    cfg = os.path.join(work, "yolov3-tiny-ft.cfg")
    with open(cfg, "w") as f:
        f.write(net_cfg)
    cmd = [os.path.join(dn, "darknet"), "detector", "train", data, cfg, os.path.join(dn, "yolov3-tiny.conv.15")]
    final = r"_final\.weights"  # darknet's last words: "Saving weights to .../<cfg>_final.weights"
    step = re.compile(r"(?m)^\s*(\d+): ([0-9.]+), ([0-9.]+) avg, [0-9.]+ rate, ([0-9.]+) seconds")
    run_opts = ["--sysroot", SYSROOT] if SYSROOT else []
    rows, curves = [], []

    def add(kind, rep, text, wall, files, **extra):
        pts = [(int(i), float(l), float(a), float(s)) for i, l, a, s in step.findall(text)]
        curves.extend({"kind": kind, "rep": rep, "iteration": i, "loss": l, "avg_loss": a} for i, l, a, _ in pts)
        rows.append(dict({"kind": kind, "rep": rep, "iterations": pts[-1][0], "wall_s": wall,
                          "s_per_iter": round(statistics.median(s for *_, s in pts), 3),
                          "final_avg_loss": pts[-1][2],
                          "mean_loss_last50": round(statistics.mean(l for i, l, _, _ in pts if i > iters - 50), 3),
                          "app_gpu_files": files}, **dict({k: "" for k in (
                              "paused_at", "gpu_mb", "snapshot_mb", "dump_s", "transfer_s", "restore_s",
                              "downtime_s", "gpu_save_s", "criu_dump_s", "gpu_restore_s", "criu_restore_s")},
                              **extra)))
        print(rows[-1], flush=True)

    plain = 0 if "--ckpt-only" in sys.argv else REPS
    for rep in range(plain):
        log = os.path.join(work, "native.log")
        t0 = time.monotonic()
        p = subprocess.Popen(cmd, cwd=work, stdout=open(log, "w"), stderr=subprocess.STDOUT)
        files = watch_gpu_files(p.pid)
        p.wait()
        add("native", rep, open(log).read(), round(time.monotonic() - t0, 1), files)
    for rep in range(plain):
        log = os.path.join(work, "shim.log")
        t0 = time.monotonic()
        sh([GPUCKPT, "run", "--log", log] + run_opts + ["--"] + cmd, cwd=work)
        files = watch_gpu_files(state()["app_pid"])
        add("shim", rep, open(log).read(), round(time.monotonic() - t0, 1), files)
        time.sleep(0.5)

    # checkpoint after iteration `at`, then finish on the other board (as in E5, times on this clock)
    log, snap = os.path.join(work, "ckpt.log"), os.path.join(BASE, "snap-e11")
    pw = os.environ.get("SUDO_PASS", "")
    restore = "cd %s && read -r SUDO_PASS && export SUDO_PASS && CRIU=%s GPUCKPT_BUILD=%s ./gpuckpt restore %s" % (
        shlex.quote(opt("--remote-root", ROOT)), shlex.quote(CRIU), shlex.quote(B), shlex.quote(snap))
    gone = "timeout 60 sh -c 'while pgrep -f \"[d]arknet detector train\" > /dev/null; do sleep 0.5; done'"

    def there(command, **kw):  # a shell command on the board the run finishes on
        return ssh(to, command, **kw) if to else sh(["bash", "-c", command], **kw)

    if to:  # the other board needs the pictures, the backbone and the work folder at the same paths
        ssh(to, "mkdir -p %s" % shlex.quote(BASE))
        sh(["rsync", "-a", os.path.join(dn, "coco128"), os.path.join(dn, "yolov3-tiny.conv.15"), "%s:%s/" % (to, dn)])
        sh(["rsync", "-a", "--delete", work + "/", "%s:%s/" % (to, work)])
    for rep in range(REPS):
        if to:
            ssh(to, "rm -rf %s" % shlex.quote(snap))  # start empty, so rsync sends the whole snapshot
        t_start = time.monotonic()
        sh([GPUCKPT, "run", "--log", log] + run_opts + ["--"] + cmd, cwd=work)
        wait_log(log, r"(?m)^\s*%d: " % at, timeout=1800)
        t0 = time.monotonic()
        dump = json.loads(sh([GPUCKPT, "dump", snap]))
        t1 = time.monotonic()
        if to:
            sh(["rsync", "-a", "--delete", snap + "/", "%s:%s/" % (to, snap)])
        t2 = time.monotonic()
        try:
            rest = json.loads(there(restore, input=pw + "\n"))
        except Exception:  # a proxy started for a failed restore would hold GPU memory
            there("pkill -x gpu-proxy || true")
            raise
        t3 = time.monotonic()
        if to:
            wait_remote_log(to, log, final, timeout=1800)
        else:
            wait_log(log, final, timeout=1800)
        wall = round(time.monotonic() - t_start, 1)
        there(gone)  # the restored process keeps its PID; the next restore needs it free
        # Read the log only now: darknet prints each iteration to stdout, buffered when it goes to
        # a file, but the _final.weights line to stderr, so the last iterations reach the file
        # only when darknet exits.
        text = there("cat %s" % shlex.quote(log))
        paused = step.findall(text[:text.find("paused for checkpoint")])
        add("moved" if to else "restored", rep, text, wall, "", paused_at=paused[-1][0],
            gpu_mb=round(dump["proxy_gpu_bytes"] / 2**20, 1), snapshot_mb=round(dump["snapshot_bytes"] / 2**20, 1),
            dump_s=round(t1 - t0, 3), transfer_s=round(t2 - t1, 3), restore_s=round(t3 - t2, 3),
            downtime_s=round(t3 - t0, 3), gpu_save_s=round(dump["proxy_save_ms"] / 1e3, 3),
            criu_dump_s=round(dump["criu_dump_s"], 3), gpu_restore_s=round(rest["gpu_restore_s"], 3),
            criu_restore_s=round(rest["criu_restore_s"], 3))
        time.sleep(0.5)
    write_csv("e11_finetune%s.csv" % TAG, rows)
    write_csv("e11_finetune_curves%s.csv" % TAG, curves)


def baseline():
    # NVIDIA's driver-level route (what CRIUgpu uses): no shim, no proxy. Laptop only; Jetson has no
    # checkpoint API. With --plugin, CRIU's own CUDA plugin calls cuda-checkpoint during dump/restore.
    cc = opt("--cuda-checkpoint", os.environ.get("CUDA_CHECKPOINT", "cuda-checkpoint"))
    plugin = "--plugin" in sys.argv
    # CRIU loads every plugin in its plugin folder (default /usr/lib/criu); --criu-libdir points it
    # at a built plugins/cuda instead of installing cuda_plugin.so system-wide
    libdir = ["-L", os.path.abspath(os.path.expanduser(opt("--criu-libdir", "")))] if "--criu-libdir" in sys.argv else []
    rows = []
    for mb in [int(s) for s in opt("--sizes", "64,256,512,1024,2048").split(",")]:
        for rep in range(REPS):
            log = "/tmp/bench-e7.log"
            img = BASE + "/e7"
            if os.path.exists(img):
                sudo(["rm", "-rf", img])  # CRIU writes its images as root
            os.makedirs(img)
            pid = spawn_detached([os.path.join(B, "memfill"), "--mb", str(mb), "--buffers", "4",
                                  "--iters", "400", "--delay-ms", "20"], log)
            wait_log(log, r"iter +\d+ ")
            time.sleep(1.0)

            t0 = time.monotonic()
            if not plugin:
                sudo([cc, "--toggle", "--pid", str(pid)])  # GPU state -> host memory, GPU released
            t1 = time.monotonic()
            sudo([CRIU, "dump", "-t", str(pid), "-D", img, "-o", "dump.log", "-v4"] + libdir)
            t2 = time.monotonic()
            sudo([CRIU, "restore", "-D", img, "-o", "restore.log", "-v4", "--restore-detached"] + libdir)
            t3 = time.monotonic()
            if not plugin:
                sudo([cc, "--toggle", "--pid", str(pid)])  # host memory -> GPU, CUDA unlocked
            t4 = time.monotonic()

            wait_exit(pid)
            ok = "verify OK" in open(log).read()
            image_bytes = sum(os.path.getsize(os.path.join(img, f)) for f in os.listdir(img))
            rows.append({"mb": mb, "rep": rep, "mode": "plugin" if plugin else "toggle",
                         "ckpt_toggle_s": round(t1 - t0, 4), "criu_dump_s": round(t2 - t1, 4),
                         "criu_restore_s": round(t3 - t2, 4), "restore_toggle_s": round(t4 - t3, 4),
                         "dump_total_s": round(t2 - t0, 4), "restore_total_s": round(t4 - t2, 4),
                         "image_mb": round(image_bytes / 2**20, 1), "verify_ok": ok})
            print(rows[-1])
    write_csv("e7_baseline%s.csv" % TAG, rows)


if __name__ == "__main__":
    cmds = {"correctness": correctness, "sizes": sizes, "coldstart": coldstart, "migrate": migrate,
            "overhead": overhead, "latency": latency, "resume": resume, "coverage": coverage,
            "yolo": yolo, "finetune": finetune, "baseline": baseline}
    if len(sys.argv) < 2 or sys.argv[1] not in cmds:
        sys.exit(__doc__)
    os.makedirs(BASE, exist_ok=True)
    write_env(sys.argv[1])
    cmds[sys.argv[1]]()
