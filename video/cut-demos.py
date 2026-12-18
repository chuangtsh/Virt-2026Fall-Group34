#!/usr/bin/env python3
"""Cut the two demo recordings for the 5-minute video.

Every part that is not real time gets an "N× speed" label, so nobody mistakes it
for the real downtime. Writes the cut videos and a still for the slide (shown in
the PDF export) to the deck's assets folder, and prints where each part lands.

    python3 video/cut-demos.py
"""
import os
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "presentation", "slides", "gpu-ckpt-jetson", "assets")
FONT = "/System/Library/Fonts/SFNSMono.ttf"

# (start s, end s, speed, what is on screen), times in the original recording.
# The last frame is held for HOLD seconds so the narration can finish.
# Cut for the 5-minute video: the detector's start-up is left out, and only the
# waits are sped up. Both checkpoints and both restores play at real speed.
DEMOS = {
    "demo-single": ("demo-single-small.mp4", 27.0, 1.2, [
        (7.0, 13.5, 1, "detector running on jetson-42"),
        (13.5, 18.0, 1, "dump 2.82 s (14.0-16.9), process gone"),
        (18.0, 22.0, 2, "waiting, detector stopped"),
        (22.0, 28.0, 1, "restore 1.38 s (22.4-23.8), frame 56 then 60"),
        (28.0, 35.5, 3, "log keeps going"),
        (35.5, 40.83, 1, "same PID, summary"),
    ]),
    "demo-migrate": ("demo-migrate-small.mp4", 45.0, 1.5, [
        (10.0, 13.5, 1, "detector running on jetson-42"),
        (13.5, 18.0, 1, "dump 2.80 s (14.3-17.1), process gone"),
        (18.0, 39.5, 3, "rsync 1.9 GB over 1 GbE, 17.5 s"),
        (39.5, 43.5, 1, "restore 1.38 s on jetson-43 (40.3-41.4), its own camera"),
        (43.5, 53.0, 4, "log keeps going on jetson-43"),
        (53.0, 58.4, 1, "same PID on jetson-43, summary"),
    ]),
}

LABEL = (f"drawtext=fontfile={FONT}:text='%d× speed':fontsize=40:fontcolor=white:"
         "box=1:boxcolor=black@0.7:boxborderw=14:x=940-tw:y=716")


def cut(name, src, still_at, hold, parts):
    chains, labels = [], []
    for i, (a, b, speed, _) in enumerate(parts):
        f = f"[0:v]trim={a}:{b},setpts=(PTS-STARTPTS)/{speed}"
        if speed != 1:
            f += "," + LABEL % speed
        chains.append(f + f"[p{i}]")
        labels.append(f"[p{i}]")
    graph = ";".join(chains) + ";" + "".join(labels) + f"concat=n={len(parts)}:v=1:a=0,"
    graph += f"tpad=stop_mode=clone:stop_duration={hold},fps=30[v]"
    mp4 = os.path.join(OUT, name + ".mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(HERE, src),
                    "-filter_complex", graph, "-map", "[v]", "-c:v", "libx264", "-preset", "slow",
                    "-crf", "24", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", mp4], check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(still_at), "-i", os.path.join(HERE, src),
                    "-frames:v", "1", "-q:v", "3", os.path.join(OUT, name + ".jpg")], check=True)

    print(f"{name}.mp4")
    t = 0.0
    for a, b, speed, what in parts:
        d = (b - a) / speed
        print(f"  {t:5.1f}-{t + d:5.1f} s  {speed}x  {what}")
        t += d
    print(f"  {t:5.1f}-{t + hold:5.1f} s  last frame held")
    print(f"  total {t + hold:.1f} s")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for name, (src, still_at, hold, parts) in DEMOS.items():
        cut(name, src, still_at, hold, parts)
