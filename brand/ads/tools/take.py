# Re-voice a scripted ad with ONE ElevenLabs take per speaker (brand/ads/README.md rule 6), then cut it per line.
#
# The owner (2026-12-06): "make sure to use eleven labs". Kokoro-voiced ads are held from posting until they go
# through this. Each speaker's lines (all of lines.json for a one-voice ad) are read once by ElevenLabs, in order,
# with character timings (the API's /with-timestamps). The take is cut only in the silence before each line's first
# word, and long pauses between two sentences of a line are shortened inside the silence, so every sentence stays
# exactly as it was read. vo.py then lays the lines out with the script's own gaps and speeds them up with rubberband
# (files_tempo, pitch kept). Pages and mixers read the new line times from web/tl.json.
#
#   brand/ads/tools/.venv/bin/python brand/ads/tools/take.py <ad dir> --voice <ElevenLabs voice id> [--voice-name N]
#        [--speaker <lines.json voice>=<ElevenLabs voice id>[:Name] ...] [--model eleven_v4] [--tempo 1.12]
#        [--cut <build dir>] [--max-pause 0.3] [--force]
# A line's speaker is its 5th column in lines.json (a dialogue), else the ad's main voice. Writes, per speaker,
# <ad dir>/voice-take[-<speaker>].mp3 and words-take[-<speaker>].json (kept in the repo), switches lines.json to
# "engine": "files" and, with --cut, writes <build dir>/vo/<shot>.wav. A take that already exists is reused: it is
# never generated twice (each generation spends credits) unless --force is given. The key is a network secret for
# api.elevenlabs.io.
import argparse, base64, json, os, re, ssl, subprocess, sys, urllib.error, urllib.request
from datetime import datetime, timezone
import numpy as np, soundfile as sf

ap = argparse.ArgumentParser()
ap.add_argument("ad"); ap.add_argument("--voice"); ap.add_argument("--voice-name", default="")
ap.add_argument("--speaker", action="append", default=[]); ap.add_argument("--model", default="eleven_v4")
ap.add_argument("--tempo", type=float, default=1.12); ap.add_argument("--cut"); ap.add_argument("--force", action="store_true")
ap.add_argument("--max-pause", type=float, default=0.3)
o = ap.parse_args()
AD = o.ad.rstrip("/"); LJ = os.path.join(AD, "lines.json")
cfg = json.load(open(LJ))
lines = [r for r in cfg["lines"] if r[1]]
assert len({r[0] for r in lines}) == len(lines), "two lines share a shot name: vo.py's files engine needs one clip per shot"
assert o.tempo <= 1.15, "rule 6: speed the take up 1.15x at most"
main = cfg.get("kokoro_voice_was") or cfg.get("voice", "main")
spk = lambda r: r[4] if len(r) > 4 and r[4] and r[4] != main else "main"
speakers = list(dict.fromkeys(spk(r) for r in lines))
suffix = lambda k: "" if k == "main" else f"-{k}"
voices = {"main": (o.voice, o.voice_name)}
for s in o.speaker:
    k, v = s.split("=", 1); vid, _, name = v.partition(":"); voices["main" if k == main else k] = (vid, name)

def say_years(t):  # same as vo.py: "1985" -> "nineteen eighty-five" (rule 2)
    ones = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
    tens = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()
    two = lambda n: ones[n] if n < 20 else tens[n // 10] + ("-" + ones[n % 10] if n % 10 else "")
    def year(m):
        y = int(m.group(0)); a, b = divmod(y, 100)
        if 2000 <= y < 2010: return "two thousand" + (" " + ones[b] if b else "")
        return two(a) + (" hundred" if b == 0 else (" oh " + ones[b] if b < 10 else " " + two(b)))
    return re.sub(r"\b(1[1-9]\d\d|20\d\d)\b", year, t)

def make_take(k, text, take, wj):
    vid, name = voices.get(k, (None, ""))
    if not vid: raise SystemExit(f"no ElevenLabs voice for speaker '{k}': pass --voice (main) or --speaker {k}=<voice id>")
    body = {"text": text, "model_id": o.model, "voice_settings": {"stability": 0.5, "similarity_boost": 0.8, "style": 0.3}}
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{vid}/with-timestamps?output_format=mp3_44100_128",
                                 data=json.dumps(body).encode(), headers={"xi-api-key": os.environ.get("ELEVENLABS_API_KEY", "placeholder-the-proxy-adds-the-real-key"), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, context=ssl.create_default_context(cafile=os.environ.get("SSL_CERT_FILE")), timeout=180) as r: res = json.loads(r.read())
    except urllib.error.HTTPError as e:
        raise SystemExit(f"ElevenLabs refused the take ({e.code}): {e.read()[:300]!r}. No Kokoro fallback (rule 6).")
    open(take, "wb").write(base64.b64decode(res["audio_base64"]))
    al = res["alignment"]; words, cur = [], None
    for c, s, e in zip(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]):
        if c.isspace():
            if cur: words.append(cur); cur = None
            continue
        if cur is None: cur = {"text": c, "start": s, "end": e, "type": "word"}
        else: cur["text"] += c; cur["end"] = e
    if cur: words.append(cur)
    json.dump({"source": "ElevenLabs /with-timestamps", "speaker": k, "voice_id": vid, "voice_name": name, "model": o.model, "characters": len(text),
               "made_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "text": text, "words": words}, open(wj, "w"), indent=1)
    print(f"take ({k}): {len(text)} characters, {len(words)} words, {words[-1]['end']:.2f}s")
    return words, f"{name or vid} ({vid})"

made, SR = [], 44100
if o.cut: os.makedirs(os.path.join(o.cut, "vo"), exist_ok=True)
for k in speakers:
    mine = [r for r in lines if spk(r) == k]
    spoken = [" ".join(say_years(r[1]).split()) for r in mine]  # what each line says, single-spaced
    text = " ".join(spoken)
    take, wj = os.path.join(AD, f"voice-take{suffix(k)}.mp3"), os.path.join(AD, f"words-take{suffix(k)}.json")
    if os.path.exists(take) and os.path.exists(wj) and not o.force:
        words = json.load(open(wj))["words"]; print("reusing the existing take", take)
    else:
        words, who = make_take(k, text, take, wj); made.append(f"{who}" + ("" if k == "main" else f" for the {k} lines"))
    # the alignment is on the text exactly as sent, so the take's words line up 1:1 with the script's words
    counts = [len(s.split()) for s in spoken]
    if len(words) != sum(counts): raise SystemExit(f"the take has {len(words)} words, the script {sum(counts)}: check {wj}")
    if not o.cut: continue
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", take, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, "<f4").copy(); peak = np.abs(a).max()
    first = np.cumsum([0] + counts[:-1])  # index of each line's first word
    for n, r in enumerate(mine):
        s = W0 = words[first[n]]["start"]
        if n: s = max(words[first[n] - 1]["end"] + 0.005, W0 - 0.04)  # in the silence before the line, never in a word
        if n + 1 < len(mine):
            nxt = words[first[n + 1]]["start"]; e = max(words[first[n + 1] - 1]["end"] + 0.005, nxt - 0.04)
        else: e = len(a) / SR
        s0 = max(0, s - (0.04 if n == 0 else 0))
        # long pauses between sentences inside the line are shortened to --max-pause, cutting only inside the silence
        # (after a word that ends a sentence: . ! ? : ;) - never between the words of a sentence (rule 6)
        segs, at = [], s0
        for j in range(first[n], first[n] + counts[n] - 1):
            w, nx = words[j], words[j + 1]
            if re.search(r"[.!?:;]$", w["text"]) and nx["start"] - w["end"] > o.max_pause + 0.08:
                segs.append((at, w["end"] + o.max_pause / 2)); at = nx["start"] - o.max_pause / 2
        segs.append((at, e))
        parts = []
        for i, (p0, p1) in enumerate(segs):
            y = a[int(p0 * SR):int(p1 * SR)].copy(); fd = int(0.01 * SR)
            if i: y[:fd] *= np.linspace(0, 1, fd)
            if i < len(segs) - 1: y[-fd:] *= np.linspace(1, 0, fd)
            parts.append(y)
        x = np.concatenate(parts)
        loud = np.where(np.abs(x) > peak * 0.02)[0]  # trim silence after the line's last word, keep 60 ms of tail
        if len(loud): x = x[:min(len(x), loud[-1] + int(0.06 * SR))]
        f = int(0.004 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
        sf.write(os.path.join(o.cut, "vo", f"{r[0]}.wav"), x.astype(np.float32), SR)
        print(r[0], k, round(len(x) / SR, 2), "|", spoken[n][:60])

if made:
    cfg["kokoro_voice_was"] = main
    cfg["engine"] = "files"; cfg.setdefault("files_tempo", o.tempo)
    cfg["voice"] = f"ElevenLabs {', '.join(made)}, {o.model}, one take per speaker (tools/take.py, {datetime.now(timezone.utc).date()}); was Kokoro"
    cfg.pop("speed", None)
    json.dump(cfg, open(LJ, "w"), indent=1, ensure_ascii=False); open(LJ, "a").write("\n")
