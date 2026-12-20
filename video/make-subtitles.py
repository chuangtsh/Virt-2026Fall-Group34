#!/usr/bin/env python3
"""Time the subtitles: align each narration clip (video/audio/*.wav) to its spoken text (video/tts/*.txt)
and show the written form from narration.md ("全文": digits, CRIU, LD_PRELOAD ...).

    python3 video/make-subtitles.py        # writes video/subtitles.json; then run make-talk-video.py

Both texts have the same punctuation, so phrase i of the written text is phrase i of the spoken
text. Word times come from forced alignment (torchaudio MMS_FA); phrases are joined into one-line
cues that fit the subtitle band. Times in subtitles.json are relative to the start of each clip,
so make-talk-video.py can place them wherever the clip plays. Re-run after changing any clip.
"""
import glob, json, os, re
import numpy as np, soundfile as sf, torch, torchaudio
from PIL import ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, "fonts/Inter-Medium.ttf")
FONT_PX = 33          # Inter at ASS Fontsize 40 in make-talk-video.py renders at 33 px
MAX_W = 1400          # px of text per cue (one line; the band is 1680 px wide)
MAX_W_HARD = 1600     # px, only for joining a too-short cue to its neighbour
MAX_DUR = 6.5         # s per cue
MIN_DUR = 1.5         # s; shorter cues are joined to a neighbour when the line fits
SENTENCE_MIN = 1.8    # end a cue at a sentence end once it has lasted this long

# where the spoken wording differs from the written script, show what is said
WRITTEN_FIX = {
    "03-gap": [("NVIDIA's cuda-checkpoint,", "NVIDIA's cuda-checkpoint tool,")],
}


def written_text():
    md = open(os.path.join(HERE, "narration.md"), encoding="utf8").read()
    body = md[md.index("## 全文"):]
    ids = sorted(os.path.basename(p)[:-4] for p in glob.glob(os.path.join(HERE, "tts/*.txt")))
    secs = re.split(r"\n\*\*(\d+)\. [^\n]*\*\*[^\n]*\n", body)[1:]
    out = {}
    for num, txt in zip(secs[0::2], secs[1::2]):
        mine = [i for i in ids if int(i[:2]) == int(num)]
        if len(mine) == 1:
            out[mine[0]] = " ".join(txt.split())
        else:
            bullets = re.findall(r"^- \[[\d:.]+\] (.+)$", txt.strip(), flags=re.M)
            assert len(bullets) == len(mine), (num, bullets, mine)
            out.update({i: b.strip() for i, b in zip(mine, bullets)})
    for cid, fixes in WRITTEN_FIX.items():
        for a, b in fixes:
            assert a in out[cid], (cid, a)
            out[cid] = out[cid].replace(a, b)
    return out


def phrases(text):
    return [p for p in re.split(r"(?<=[,.;:?!])\s+", text.strip()) if p]


def words_for_alignment(phrase):
    t = re.sub(r"[-–]", " ", phrase.lower())
    t = re.sub(r"[^a-z' ]", " ", t)
    return [w.strip("'") for w in t.split() if w.strip("'")]


def main():
    font = ImageFont.truetype(FONT, FONT_PX)
    width = font.getlength
    dev = "cuda" if torch.cuda.is_available() else "cpu"
    bundle = torchaudio.pipelines.MMS_FA
    model = bundle.get_model(with_star=False).to(dev).eval()
    tokenizer, aligner = bundle.get_tokenizer(), bundle.get_aligner()
    written = written_text()
    result = {}
    for cid in sorted(written):
        if not os.path.exists(os.path.join(HERE, "audio", cid + ".wav")):
            print(f"{cid}: no audio, skipped")      # a page left out of the video (12-ai)
            continue
        spoken = open(os.path.join(HERE, "tts", cid + ".txt"), encoding="utf8").read()
        sp, wp = phrases(spoken), phrases(written[cid])
        assert len(sp) == len(wp), f"{cid}: {len(sp)} spoken vs {len(wp)} written phrases"

        w, sr = sf.read(os.path.join(HERE, "audio", cid + ".wav"), dtype="float32")
        wav = torchaudio.functional.resample(torch.from_numpy(w)[None], sr, bundle.sample_rate)
        with torch.inference_mode():
            emission, _ = model(wav.to(dev))
        sec_per_frame = wav.shape[1] / emission.shape[1] / bundle.sample_rate
        words, owner = [], []
        for i, p in enumerate(sp):
            ws = words_for_alignment(p)
            words += ws; owner += [i] * len(ws)
        spans = aligner(emission[0], tokenizer(words))
        wt = [(s[0].start * sec_per_frame, s[-1].end * sec_per_frame) for s in spans]
        # per phrase: start/end, and its words' times (to split a phrase that is too long)
        ph = []
        for i in range(len(sp)):
            idx = [k for k, o in enumerate(owner) if o == i]
            ph.append(dict(text=wp[i], start=wt[idx[0]][0], end=wt[idx[-1]][1],
                           wtimes=[wt[k] for k in idx], wwords=[words[k] for k in idx]))

        # split phrases that do not fit on one line (time each part by its share of the spoken words)
        units = []
        for p in ph:
            if width(p["text"]) <= MAX_W:
                units.append((p["text"], p["start"], p["end"])); continue
            toks = p["text"].split()
            parts = int(np.ceil(width(p["text"]) / MAX_W))
            cuts = [round(len(toks) * k / parts) for k in range(parts + 1)]
            n = len(p["wtimes"])
            for a, b in zip(cuts, cuts[1:]):
                ia, ib = round(n * a / len(toks)), max(round(n * b / len(toks)) - 1, round(n * a / len(toks)))
                units.append((" ".join(toks[a:b]), p["wtimes"][ia][0], p["wtimes"][min(ib, n - 1)][1]))

        cues, cur = [], []
        for u in units:
            cand = cur + [u]
            text = " ".join(x[0] for x in cand)
            if cur and (width(text) > MAX_W or cand[-1][2] - cand[0][1] > MAX_DUR):
                cues.append(cur); cand = [u]
            cur = cand
            if re.search(r"[.?!]$", u[0]) and cur[-1][2] - cur[0][1] >= SENTENCE_MIN:
                cues.append(cur); cur = []
        if cur:
            cues.append(cur)
        # a cue too short to read joins a neighbour if the joined line still fits the band
        k = 0
        while k < len(cues):
            c = cues[k]
            if c[-1][2] - c[0][1] < MIN_DUR and len(cues) > 1:
                for j in ([k + 1, k - 1] if k + 1 < len(cues) else [k - 1]):
                    if 0 <= j < len(cues):
                        a, b = sorted((j, k))
                        if width(" ".join(x[0] for x in cues[a] + cues[b])) <= MAX_W_HARD:
                            cues[a:b + 1] = [cues[a] + cues[b]]
                            k = a - 1
                            break
            k += 1

        out = []
        for c in cues:
            out.append([max(0.0, c[0][1] - 0.08), c[-1][2] + 0.35, " ".join(x[0] for x in c)])
        for a, b in zip(out, out[1:]):           # no overlaps; close short gaps so lines do not flicker
            if b[0] - a[1] < 0.5:
                a[1] = b[0]
        result[cid] = [[round(s, 3), round(e, 3), t] for s, e, t in out]
        print(f"{cid}: {len(out)} cues, longest {max(width(t) for _, _, t in out):.0f} px")
    json.dump(result, open(os.path.join(HERE, "subtitles.json"), "w"), ensure_ascii=False, indent=1)
    print("wrote", os.path.join(HERE, "subtitles.json"))


if __name__ == "__main__":
    main()
