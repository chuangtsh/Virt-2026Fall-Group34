#!/usr/bin/env python3
"""Assemble the 5-minute demo video: slides 1-11 and 13 + narration (video/audio/*.wav) + the two demo cuts.
Page 12 (how we used AI) and its clip 12-ai are left out of the video.

    python3 video/make-talk-video.py            # writes video/build/demo-video.mp4 (+ demo-video.srt)
    python3 video/make-talk-video.py --no-subs  # without subtitles: demo-video-nosubs.mp4

Follows "Making the demo video" in HANDOFF.md and the timeline in video/narration.md:
- pages 1-6, 9-11 and 13: the page image for LEAD + audio + TAIL seconds (the last page holds END_HOLD longer);
- pages 7 and 8: the page image with the demo video over its still (1680x788 at 120,190),
  for the video's length, each clip starting at its cue time and checked against its slot.
Stops if a clip is longer than its slot or the video is longer than LIMIT (4:50).
Subtitles (video/subtitles.json, from make-subtitles.py) are burned in as one line in the band
below the slide content; the deck's footer (title, page number) is painted over there.
Output: 1920x1080, 30 fps, H.264 + AAC. Needs ffmpeg, numpy, soundfile, and either
pdftoppm (poppler-utils) or PyMuPDF to render the PDF.
"""
import json, os, shutil, subprocess, sys
import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PDF = os.path.join(ROOT, "presentation/export/gpu-ckpt-jetson.pdf")
ASSETS = os.path.join(ROOT, "presentation/slides/gpu-ckpt-jetson/assets")
AUDIO = os.path.join(HERE, "audio")
BUILD = os.path.join(HERE, "build")
NAME = "demo-video"
PAGES = 13
LIMIT = 290.0                  # 4:50; the course limit is 5:00

FPS = 30
LEAD, TAIL = 0.25, 0.75        # silence before / after the narration on ordinary pages (about 1 s)
END_HOLD = 1.0                 # extra time on the last page ("Thank you")
GAP = 0.15                     # demo clips must end this long before the next cue
DEMO_BOX = (120, 190, 1680, 788)
SUBS = os.path.join(HERE, "subtitles.json")
FONTS = os.path.join(HERE, "fonts")       # Inter Medium (SIL OFL)
FOOTER = (992, 88, "0xF5F4EF")            # y, height, slide background colour
ASS_HEAD = """[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, \
Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,Inter Medium,40,&H00FFFFFF,&H00FFFFFF,&H26141418,&H00000000,0,0,0,0,100,100,0,0,3,12,0,2,60,60,24,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""


def ts(t, sep="."):
    t = max(0.0, t)
    h, m, s = int(t // 3600), int(t % 3600 // 60), t % 60
    return f"{h}:{m:02d}:{s:05.2f}" if sep == "." else f"{h:02d}:{m:02d}:{int(s):02d},{int(round(s % 1 * 1000)) % 1000:03d}"

# (page, demo video or None, [(clip, cue seconds, longest seconds or None)])
TIMELINE = [
    (1, None, [("01-cover", None, None)]),
    (2, None, [("02-why", None, None)]),
    (3, None, [("03-gap", None, None)]),
    (4, None, [("04-architecture", None, None)]),
    (5, None, [("05-same-address", None, None)]),
    (6, None, [("06-flow", None, None)]),
    (7, "demo-single.mp4", [("07a-demo-restore", 0.0, 6.5), ("07b-demo-restore", 6.5, 6.5),
                            ("07c-demo-restore", 13.0, 8.5), ("07d-demo-restore", 21.5, 6.5)]),
    (8, "demo-migrate.mp4", [("08a-demo-migrate", 0.0, 3.5), ("08b-demo-migrate", 3.5, 4.5),
                             ("08c-demo-migrate", 8.0, 7.2), ("08d-demo-migrate", 15.2, 6.3),
                             ("08e-demo-migrate", 21.5, 6.9)]),
    (9, None, [("09-q1-work", None, None)]),
    (10, None, [("10-q2-cost", None, None)]),
    (11, None, [("11-q3-worth", None, None)]),
    (13, None, [("13-takeaway", None, None)]),
]


def run(cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def probe_duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of",
                          "default=nw=1:nk=1", path], check=True, capture_output=True, text=True)
    return float(out.stdout)


def render_slides(dst):
    os.makedirs(dst, exist_ok=True)
    if all(os.path.exists(f"{dst}/p{i:02d}.png") and os.path.getmtime(f"{dst}/p{i:02d}.png") >
           os.path.getmtime(PDF) for i in range(1, PAGES + 1)):
        return
    if shutil.which("pdftoppm"):
        run(["pdftoppm", "-png", "-f", "1", "-l", str(PAGES), "-scale-to-x", "1920", "-scale-to-y", "1080",
             PDF, f"{dst}/p"])  # writes p-01.png ...
        for i in range(1, PAGES + 1):
            os.replace(f"{dst}/p-{i:02d}.png", f"{dst}/p{i:02d}.png")
        return
    import pymupdf
    doc = pymupdf.open(PDF)
    for i in range(PAGES):
        r = doc[i].rect
        pix = doc[i].get_pixmap(matrix=pymupdf.Matrix(1920 / r.width, 1080 / r.height), alpha=False)
        pix.save(f"{dst}/p{i + 1:02d}.png")


def main():
    slides = os.path.join(BUILD, "slides")
    segs = os.path.join(BUILD, "segments")
    os.makedirs(segs, exist_ok=True)
    render_slides(slides)

    sr = sf.info(os.path.join(AUDIO, "01-cover.wav")).samplerate
    pages, problems = [], []
    for page, demo, clips in TIMELINE:
        audio = {}
        for name, cue, longest in clips:
            w, r = sf.read(os.path.join(AUDIO, name + ".wav"), dtype="float32")
            assert r == sr, f"{name}: {r} Hz, expected {sr}"
            audio[name] = w if w.ndim == 1 else w.mean(axis=1)
            if longest is not None and len(audio[name]) / sr > longest - GAP:
                problems.append(f"{name}: {len(audio[name]) / sr:.2f} s, slot {longest} s")
        if demo:
            frames = round(probe_duration(os.path.join(ASSETS, demo)) * FPS)
            place = [(name, cue) for name, cue, _ in clips]
        else:
            (name, _, _), = clips
            hold = END_HOLD if page == TIMELINE[-1][0] else 0.0
            frames = int(np.ceil((LEAD + len(audio[name]) / sr + TAIL + hold) * FPS))
            place = [(name, LEAD)]
        pages.append((page, demo, frames, place, audio))
    if problems:
        sys.exit("clips longer than their slot:\n  " + "\n  ".join(problems))

    subs = None
    out = os.path.join(BUILD, NAME + ("-nosubs" if "--no-subs" in sys.argv else "") + ".mp4")
    if "--no-subs" not in sys.argv:
        if not os.path.exists(SUBS):
            sys.exit("no video/subtitles.json: run make-subtitles.py first, or pass --no-subs")
        subs = json.load(open(SUBS, encoding="utf8"))

    # one narration track for the whole talk, so AAC is encoded once (no gaps at page cuts)
    total_frames = sum(p[2] for p in pages)
    track = np.zeros(int(np.ceil(total_frames / FPS * sr)) + sr, dtype=np.float32)
    t0 = 0
    print(f"{'page':>4} {'start':>7} {'length':>7}")
    for page, demo, frames, place, audio in pages:
        start = t0 / FPS
        for name, at in place:
            i = int(round((start + at) * sr))
            track[i:i + len(audio[name])] += audio[name]
        print(f"{page:>4} {start:7.1f} {frames / FPS:7.1f}" + (f"  {demo}" if demo else ""))
        t0 += frames
    track = track[:int(round(total_frames / FPS * sr))]

    # subtitles: page-relative cues for burning in, absolute ones for the .srt
    page_cues, srt, t0 = {}, [], 0
    for page, demo, frames, place, audio in pages:
        cues = []
        if subs:
            for name, at in place:
                cues += [[at + a, at + b, text] for a, b, text in subs[name]]
            cues.sort()
            for a, b in zip(cues, cues[1:]):
                a[1] = min(a[1], b[0])
            if cues:
                cues[-1][1] = min(cues[-1][1], frames / FPS)
        page_cues[page] = cues
        srt += [(t0 / FPS + a, t0 / FPS + b, text) for a, b, text in cues]
        t0 += frames
    if subs:
        with open(os.path.join(BUILD, NAME + ".srt"), "w", encoding="utf8") as f:
            for k, (a, b, text) in enumerate(srt, 1):
                f.write(f"{k}\n{ts(a, ',')} --> {ts(b, ',')}\n{text}\n\n")
    peak = float(np.abs(track).max())
    if peak > 0.99:
        track *= 0.99 / peak
    sf.write(os.path.join(BUILD, "narration.wav"), track, sr)
    total = total_frames / FPS
    print(f"total {total // 60:.0f}:{total % 60:04.1f}")
    if total > LIMIT:
        sys.exit(f"video is longer than {LIMIT // 60:.0f}:{LIMIT % 60:02.0f}")

    x264 = ["-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(FPS),
            "-g", str(FPS * 2), "-an"]
    lst = []
    for page, demo, frames, _, _ in pages:
        img = os.path.join(slides, f"p{page:02d}.png")
        seg = os.path.join(segs, f"p{page:02d}.mp4")
        sub = ""
        if subs:
            ass = os.path.join(segs, f"p{page:02d}.ass")
            with open(ass, "w", encoding="utf8") as f:
                f.write(ASS_HEAD + "".join(f"Dialogue: 0,{ts(a)},{ts(b)},Sub,,0,0,0,,{text}\n"
                                           for a, b, text in page_cues[page]))
            y, h, colour = FOOTER
            sub = f",drawbox=x=0:y={y}:w=1920:h={h}:color={colour}:t=fill,ass={ass}:fontsdir={FONTS}"
        if demo:
            x, y, w, h = DEMO_BOX
            run(["ffmpeg", "-y", "-loop", "1", "-framerate", str(FPS), "-i", img,
                 "-i", os.path.join(ASSETS, demo), "-filter_complex",
                 f"[1:v]fps={FPS},scale={w}:{h}:flags=lanczos,setsar=1[d];"
                 f"[0:v][d]overlay={x}:{y}:eof_action=repeat:shortest=0{sub},format=yuv420p[v]",
                 "-map", "[v]", "-frames:v", str(frames), *x264, seg])
        else:
            run(["ffmpeg", "-y", "-loop", "1", "-framerate", str(FPS), "-i", img,
                 "-vf", f"format=rgb24{sub},format=yuv420p",
                 "-frames:v", str(frames), "-tune", "stillimage", *x264, seg])
        lst.append(f"file '{seg}'")
    with open(os.path.join(segs, "list.txt"), "w") as f:
        f.write("\n".join(lst) + "\n")
    run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", os.path.join(segs, "list.txt"),
         "-i", os.path.join(BUILD, "narration.wav"), "-map", "0:v", "-map", "1:a",
         "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
         "-movflags", "+faststart", "-shortest", out])
    print("wrote", out, f"({os.path.getsize(out) / 1e6:.0f} MB)" + (f" and {NAME}.srt" if subs else ""))


if __name__ == "__main__":
    main()
