#!/usr/bin/env python3
"""Cut the two demo recordings for the decks.

Two sets of cuts: "video" for the 5-minute demo video (deck gpu-ckpt-jetson) and
"talk" for the 10-minute talk (deck gpu-ckpt-jetson-talk). Every part that is not
real time gets an "N× speed" label, so nobody mistakes it for the real downtime.
Writes the cut videos and a still for the slide (shown in the PDF export) to the
deck's assets folder, and prints where each part lands. The narration's cue
times are set to these cuts: re-time video/narration.md (or
video/talk-10min/narration.md) after changing one.

    python3 video/cut-demos.py            # both sets
    python3 video/cut-demos.py video      # only the 5-minute video's cuts
"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SLIDES = os.path.join(HERE, "..", "presentation", "slides")
FONT = "/System/Library/Fonts/SFNSMono.ttf"

# (start s, end s, speed, what is on screen), times in the original recording.
# The last frame is held for HOLD seconds so the narration can finish.
CUTS = {
    # 5-minute video: the detector's start-up is left out, and only the waits are
    # sped up. Both checkpoints and both restores play at real speed.
    "video": ("gpu-ckpt-jetson", {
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
    }),
    # 10-minute talk: speeds up the start-up, the copy and the log; about 33 s each.
    "talk": ("gpu-ckpt-jetson-talk", {
        "demo-single": ("demo-single-small.mp4", 27.0, 1.5, [
            (0.0, 5.5, 4, "darknet loads YOLOv3"),
            (5.5, 28.0, 1, "running; dump 2.82 s, process gone, restore 1.38 s, running again"),
            (28.0, 35.5, 3, "log keeps going"),
            (35.5, 40.83, 1, "same PID, summary"),
        ]),
        "demo-migrate": ("demo-migrate-small.mp4", 45.0, 2.5, [
            (0.0, 5.5, 4, "darknet loads YOLOv3"),
            (5.5, 12.0, 2, "detector running on jetson-42"),
            (12.0, 22.0, 2, "dump 2.80 s, process gone, copy starts"),
            (22.0, 39.5, 3, "rsync 1.9 GB over 1 GbE, 17.5 s"),
            (39.5, 47.0, 1, "restore 1.38 s on jetson-43, its own camera"),
            (47.0, 53.0, 3, "log keeps going on jetson-43"),
            (53.0, 58.4, 1, "same PID on jetson-43, summary"),
        ]),
    }),
}

LABEL = (f"drawtext=fontfile={FONT}:text='%d× speed':fontsize=40:fontcolor=white:"
         "box=1:boxcolor=black@0.7:boxborderw=14:x=940-tw:y=716")


def cut(out, name, src, still_at, hold, parts):
    chains, labels = [], []
    for i, (a, b, speed, _) in enumerate(parts):
        f = f"[0:v]trim={a}:{b},setpts=(PTS-STARTPTS)/{speed}"
        if speed != 1:
            f += "," + LABEL % speed
        chains.append(f + f"[p{i}]")
        labels.append(f"[p{i}]")
    graph = ";".join(chains) + ";" + "".join(labels) + f"concat=n={len(parts)}:v=1:a=0,"
    graph += f"tpad=stop_mode=clone:stop_duration={hold},fps=30[v]"
    mp4 = os.path.join(out, name + ".mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(HERE, src),
                    "-filter_complex", graph, "-map", "[v]", "-c:v", "libx264", "-preset", "slow",
                    "-crf", "24", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", mp4], check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(still_at), "-i", os.path.join(HERE, src),
                    "-frames:v", "1", "-q:v", "3", os.path.join(out, name + ".jpg")], check=True)

    print(f"{os.path.relpath(mp4, os.path.join(HERE, '..'))}")
    t = 0.0
    for a, b, speed, what in parts:
        d = (b - a) / speed
        print(f"  {t:5.1f}-{t + d:5.1f} s  {speed}x  {what}")
        t += d
    print(f"  {t:5.1f}-{t + hold:5.1f} s  last frame held")
    print(f"  total {t + hold:.1f} s")


if __name__ == "__main__":
    for key in sys.argv[1:] or list(CUTS):
        deck, demos = CUTS[key]
        out = os.path.join(SLIDES, deck, "assets")
        os.makedirs(out, exist_ok=True)
        for name, (src, still_at, hold, parts) in demos.items():
            cut(out, name, src, still_at, hold, parts)
