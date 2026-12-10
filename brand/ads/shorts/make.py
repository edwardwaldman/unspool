#!/usr/bin/env python3
# The rage-shorts pipeline (brand/ads/shorts/README.md): one story.json in, one finished, checked Instagram short out.
#   PY=brand/ads/tools/.venv/bin/python
#   $PY brand/ads/shorts/make.py <id>            take(s) -> vo -> page -> mix -> render -> encode -> scribe check -> contact sheet
#   $PY brand/ads/shorts/make.py <id> --ship     write ready/<id>.json, git add + commit + push (after the frames were looked at)
#   options: --from <stage> (redo from vo|page|mix|render|encode|check|sheet; never redoes a take), --workers N
# Takes are never generated twice: if voice-take-<who>.mp3 exists it is reused (rule 6, and each take spends credits).
import base64, json, os, re, shutil, ssl, subprocess, sys, time, urllib.request
from datetime import datetime, timezone
import numpy as np, soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, "../../..")); SR = 44100
VOICES = {"Teke": "QlCjkPJUp6HlitA0KpSD", "Toby": "9rsicjjKdYCqJToSadMQ", "Jessica": "cgSgspJ2msm6clMCkdW9", "Laura": "FGY2WhTYpPnrIDTdsKH5",
          "Liam": "TX3LPaxmHKxFdv7VOQHJ", "Will": "bIHbv24MWmeRgasZH58o", "Bill": "pqHfZKP75CvOlQylNhV4"}
STAGES = ["take", "vo", "page", "mix", "render", "encode", "check", "sheet"]
CTX = ssl.create_default_context(cafile=os.environ.get("SSL_CERT_FILE") or ("/root/.ccr/ca-bundle.crt" if os.path.exists("/root/.ccr/ca-bundle.crt") else None))
KEY = os.environ.get("ELEVENLABS_API_KEY", "placeholder")          # the proxy injects the real key; never printed


def log(*a): print(f"[{datetime.now().strftime('%H:%M:%S')}]", *a, flush=True)


# ---------------------------------------------------------------- take: one ElevenLabs take per voice, with word times
def gen_take(D, who, voice, text):
    take, wj = f"{D}/voice-take-{who}.mp3", f"{D}/words-take-{who}.json"
    if os.path.exists(take) and os.path.exists(wj):
        log(f"take {who}: exists, reused"); return
    if os.path.exists(take) or os.path.exists(wj): raise SystemExit(f"half a take for {who} in {D}: not generating it twice")
    body = {"text": text, "model_id": "eleven_v4", "voice_settings": {"stability": 0.45, "similarity_boost": 0.8, "style": 0.4}}
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{VOICES[voice]}/with-timestamps?output_format=mp3_44100_128",
                                 data=json.dumps(body).encode(), headers={"xi-api-key": KEY, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, context=CTX, timeout=180) as r: res = json.loads(r.read())
    open(take, "wb").write(base64.b64decode(res["audio_base64"]))
    al = res["alignment"]; words, cur = [], None
    for c, s, e in zip(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]):
        if c.isspace():
            if cur: words.append(cur); cur = None
            continue
        if cur is None: cur = {"text": c, "start": s, "end": e}
        else: cur["text"] += c; cur["end"] = e
    if cur: words.append(cur)
    json.dump({"source": "ElevenLabs eleven_v4 /with-timestamps (one take, word times from its alignment)", "speaker": who, "voice_id": VOICES[voice], "voice_name": voice,
               "model": "eleven_v4", "characters": len(text), "made_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "text": text, "words": words}, open(wj, "w"), indent=1)
    log(f"take {who} ({voice}): {len(text)} characters, {len(words)} words, {words[-1]['end']:.2f}s")


def takes(D, st):
    if not os.path.exists(f"{D}/words-take-n.json"): assert st.get("prev"), f"{st['id']}: no 'chose:' line; every story opens \"You guys chose: <action>.\" (the owner, 2026-12-09)"
    nar = [l["text"] for l in st["lines"] if l["who"] == "n"]
    gen_take(D, "n", st["narrator"], "\n\n".join(nar))
    chars = sorted({l["who"] for l in st["lines"] if l["who"] != "n"})
    assert len(chars) <= 1, "at most one character voice"
    for c in chars: gen_take(D, c, st["char_voice"], "\n\n".join(l["text"] for l in st["lines"] if l["who"] == c))


# ---------------------------------------------------------------- vo: shorten pauses inside silence, speed up (pitch kept), cut into lines, lay out
def load(mp3):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", mp3, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").copy()


def rubber(x, tempo, tag):
    if abs(tempo - 1) < 1e-3: return x
    a, b = f"/tmp/_rs_{tag}_{os.getpid()}_in.wav", f"/tmp/_rs_{tag}_{os.getpid()}_out.wav"
    sf.write(a, x, SR)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a, "-af", f"rubberband=tempo={tempo}:formant=preserved", "-ar", str(SR), "-ac", "1", b], check=True)
    y, _ = sf.read(b); os.remove(a); os.remove(b); return y


def process(D, who, tempo, maxp=0.16, sil=-33):
    a = load(f"{D}/voice-take-{who}.mp3"); meta = json.load(open(f"{D}/words-take-{who}.json")); words = meta["words"]
    lines, k = [], 0
    for para in [p for p in meta["text"].split("\n\n") if p.strip()]:
        n = len(para.split()); lines.append((k, k + n)); k += n
    assert k == len(words), (who, k, len(words))
    hop = SR // 100; fade = int(0.01 * SR)
    rms = np.sqrt(np.array([np.mean(a[i:i + hop] ** 2) for i in range(0, len(a) - hop, hop)]) + 1e-12); silent = 20 * np.log10(rms / rms.max()) < sil
    runs, i = [], 0
    while i < len(silent):
        if silent[i]:
            j = i
            while j < len(silent) and silent[j]: j += 1
            runs.append((i * hop / SR, j * hop / SR)); i = j
        else: i += 1
    cuts = [(s, e) for s, e in runs if e - s > maxp + 0.04 and s > 0.05 and e < len(a) / SR - 0.05]
    parts, removed, t = [], [], 0.0
    for s, e in cuts:
        keep_to, resume = s + maxp / 2, e - maxp / 2
        seg = a[int(t * SR):int(keep_to * SR)].copy(); seg[-fade:] *= np.linspace(1, 0, fade)
        if parts: seg[:fade] *= np.linspace(0, 1, fade)
        parts.append(seg); removed.append((keep_to, resume - keep_to)); t = resume
    seg = a[int(t * SR):].copy()
    if parts: seg[:fade] *= np.linspace(0, 1, fade)
    parts.append(seg); short = np.concatenate(parts)
    if tempo == "auto":                       # aim for a voice of about 19 s; 1.08x to 1.15x
        tempo = float(np.clip(len(short) / SR / 19.0, 1.08, 1.15))
    fast = rubber(short, tempo, who)
    tf = lambda x: (x - sum(d for at, d in removed if at <= x)) / tempo
    ws = [{"text": w["text"], "start": tf(w["start"]), "end": tf(w["end"])} for w in words]
    env = np.sqrt(np.array([np.mean(fast[i:i + hop] ** 2) for i in range(0, len(fast) - hop, hop)]) + 1e-12)
    bounds = [0.0]
    for (a0, a1), (b0, b1) in zip(lines, lines[1:]):
        lo, hi = int(ws[a1 - 1]["end"] * 100), max(int(ws[b0]["start"] * 100), int(ws[a1 - 1]["end"] * 100) + 1)
        bounds.append((lo + int(np.argmin(env[lo:hi]))) / 100)
    bounds.append(len(fast) / SR)
    log(f"vo {who}: take {len(a)/SR:.2f}s, {len(cuts)} pauses shortened, tempo {tempo:.3f}, now {len(fast)/SR:.2f}s")
    return dict(fast=fast, ws=ws, lines=lines, bounds=bounds, meta=meta, tempo=tempo)


def build_vo(D, st):
    fade = int(0.01 * SR)
    TK = {"n": process(D, "n", st.get("tempo", "auto"))}
    for c in {l["who"] for l in st["lines"] if l["who"] != "n"}: TK[c] = process(D, c, st.get("char_tempo", 1.05))
    idx = {w: 0 for w in TK}; out, tl, t = [], [], 0.0
    for i, L in enumerate(st["lines"]):
        T = TK[L["who"]]; li = idx[L["who"]]; idx[L["who"]] += 1
        s, e = T["bounds"][li], T["bounds"][li + 1]; a0, a1 = T["lines"][li]; ws = T["ws"]
        s = max(s, ws[a0]["start"] - 0.05); e = min(e, ws[a1 - 1]["end"] + 0.08)
        seg = T["fast"][int(s * SR):int(e * SR)].copy(); seg[:fade] *= np.linspace(0, 1, fade); seg[-fade:] *= np.linspace(1, 0, fade)
        t += L.get("gap", 0.12 if i == 0 else 0.3 if st["lines"][i - 1].get("opener") else 0.45 if st["lines"][i - 1].get("snap") else (0.22 if L["who"] != st["lines"][i - 1]["who"] else 0.1)); start = t   # a beat after the snap line for "Correct ✓"
        out.append((start, seg))
        tl.append({"i": i, "who": L["who"], "start": round(start, 3), "end": round(start + len(seg) / SR, 3),
                   "words": [{"text": w["text"], "start": round(start + w["start"] - s, 3), "end": round(start + w["end"] - s, 3)} for w in ws[a0:a1]]})
        t = start + len(seg) / SR
    vo = np.zeros(int((t + 0.1) * SR) + 1)
    for start, seg in out: vo[int(start * SR):int(start * SR) + len(seg)] += seg * 0.95
    sf.write(f"{D}/vo.wav", vo.astype(np.float32), SR)
    os.makedirs(f"{D}/web", exist_ok=True)
    meta = {"lines": tl, "voice_end": round(t, 3), "voices": {w: {"voice_id": TK[w]["meta"]["voice_id"], "voice_name": TK[w]["meta"]["voice_name"], "characters": TK[w]["meta"]["characters"], "tempo": round(TK[w]["tempo"], 3)} for w in TK}}
    open(f"{D}/web/tl.js", "w").write("window.TL = " + json.dumps(meta) + ";\n")
    log(f"vo: voice ends {t:.2f}s")


# ---------------------------------------------------------------- page: the shared engine (symlinks) + spec.js
def page(D, st):
    W = f"{D}/web"; os.makedirs(W, exist_ok=True)
    for f in ["index.html", "engine.js", "card.js", "three", "Archivo-ExtraBold.ttf"]:
        p = f"{W}/{f}"
        if os.path.lexists(p): os.remove(p) if not os.path.isdir(p) or os.path.islink(p) else shutil.rmtree(p)
        if f in ("index.html", "engine.js", "card.js"): shutil.copy(f"{HERE}/engine/{f}", p)     # frozen per short: later engine edits never change a finished short
        else: os.symlink(f"../../engine/{f}", p)
    spec = {k: st[k] for k in ["cast", "lines", "poll", "set", "subject", "snapper", "key", "boards", "board", "snap_tag", "extra_seed", "poll_hold", "prev"] if k in st}
    open(f"{W}/spec.js", "w").write("window.SPEC = " + json.dumps(spec, ensure_ascii=False) + ";\n")


# ---------------------------------------------------------------- mix: synthesised bed and stings, modest effects, -14 LUFS
def shot_times(D):
    """the page's own shot list (window.SHOTS), read from the page so the sound sits on the same cuts"""
    js = "import { chromium } from 'playwright';"
    r = subprocess.run(["node", f"{HERE}/shots.mjs", D], capture_output=True, text=True, check=True)
    return json.loads(r.stdout.strip().splitlines()[-1])


def mix(D, st):
    TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
    info = shot_times(D); SH = info["shots"]; DUR = info["dur"]; VEND = TL["voice_end"]
    seed = sum(map(ord, st["id"])); rng = np.random.default_rng(seed)
    N = int(SR * DUR); tt = np.arange(N) / SR; bed = np.zeros(N); sfx = np.zeros(N)
    note = lambda m: 440 * 2 ** ((m - 69) / 12)
    def add(buf, t0, x, g):
        a = int(t0 * SR); x = x[:max(0, N - a)]
        if a >= 0: buf[a:a + len(x)] += x * g
    def tone(f, d, dec=6, h=(1, .5, .25)):
        t = np.arange(int(SR * d)) / SR; env = np.minimum(1, t / 0.005) * np.exp(-t * dec)
        return sum(a * np.sin(2 * np.pi * f * (i + 1) * t) for i, a in enumerate(h)) * env
    def noise(d, dec=6): t = np.arange(int(SR * d)) / SR; return rng.standard_normal(len(t)) * np.exp(-t * dec)
    def lp(x, n): return np.convolve(x, np.ones(n) / n, "same")
    def hp(x, n): return x - lp(x, n)
    def sub(d=1.0, f0=45): t = np.arange(int(SR * d)) / SR; return np.sin(2 * np.pi * (f0 + 60 * np.exp(-t * 16)) * t) * np.exp(-t * 3.2)
    def gate(a, z, ramp=0.15): return np.clip((tt - a) / ramp, 0, 1) * np.clip((z - tt) / ramp, 0, 1)
    def pad(ms, a, z, g, bright=6):
        t = tt[int(a * SR):int(z * SR)] - a; x = np.zeros(len(t))
        for m in ms:
            f = note(m)
            for det in (-0.12, 0.12): x += np.sign(np.sin(2 * np.pi * f * (1 + det / 100) * t)) * 0.3 + np.sin(2 * np.pi * f * (1 + det / 100) * t)
        x = lp(lp(x, bright), bright) * np.minimum(1, t / 0.4) * np.clip((z - a - t) / 0.3, 0, 1)
        bed[int(a * SR):int(a * SR) + len(x)] += x * g
    root = 36 + seed % 8; MINOR = [(0, 3, 7), (-4, 0, 3), (-2, 2, 5), (-5, -1, 2)]      # i - VI - VII - v
    bpm = 104 + seed % 20; beat = 60 / bpm; bar = beat * 4
    # the bed: a dark minor pad, chord a bar, under the whole story; a ticking pulse; a sub pulse that starts after the cold open
    k = 0; t0 = 0.0
    while t0 < VEND:
        ch = MINOR[k % 4]; pad([root + 12 + c for c in ch] + [root + ch[0]], t0, min(VEND + 0.3, t0 + bar + 0.3), 0.05); k += 1; t0 += bar
    b = 0
    while b * beat < VEND:
        tb = b * beat; add(sfx, tb, hp(noise(0.03, 120), 2), 0.05 if b % 2 else 0.08)
        if tb > 1.6: add(bed, tb, sub(0.4, 42), 0.22 if b % 2 == 0 else 0.12)
        b += 1
    # the cold open: a sting at 0
    add(sfx, 0.02, sub(1.4, 34), 0.6); add(sfx, 0.02, lp(noise(0.7, 5), 10), 0.1)
    for m in (root + 12, root + 13, root + 19): add(sfx, 0.02, tone(note(m), 1.6, 2.2, (1, .4, .2)), 0.05)
    snap = None
    for s in SH:
        if s["type"] == "poll": continue
        if s["hit"]:
            add(sfx, s["t"], sub(1.1, 38), 0.5); add(sfx, s["t"], lp(noise(0.5, 7), 10), 0.08)
            for m in (root + 24, root + 25): add(sfx, s["t"], tone(note(m), 0.9, 4, (1, .3)), 0.025)
        elif s["flash"]:
            d = 0.45; t = np.arange(int(d * SR)) / SR; add(sfx, s["t"] - d, lp(rng.standard_normal(len(t)), 5) * (t / d) ** 2.5, 0.06); add(sfx, s["t"], sub(0.6, 40), 0.3)
        else: add(sfx, s["t"], lp(noise(0.12, 30), 4), 0.03)                   # a soft swish on every cut
        if s["screen"] in ("chat", "text", "notif", "post", "bank", "letter", "grade", "video"):
            add(sfx, s["t"] + 0.12, tone(note(88), 0.25, 14, (1, .2)), 0.05); add(sfx, s["t"] + 0.22, tone(note(93), 0.3, 12, (1, .2)), 0.045)
        if s["type"] == "snap": snap = s
    quiet = np.ones(N)
    if snap:
        L = next(l for l in TL["lines"] if l["i"] == snap["li"]); W = L["words"]
        f = lambda rx, d: next((w for w in W if re.match(rx, w["text"].lower())), d)
        pic = f(r"^(pic|photo|snap)", W[min(4, len(W) - 1)])["start"] + 0.12; un = f(r"^unspool", None); qz = f(r"^quiz", W[-1])
        add(sfx, pic, hp(noise(0.05, 90), 2), 0.3); add(sfx, pic + 0.06, hp(noise(0.04, 120), 3), 0.2)
        add(sfx, qz["start"] + 0.5, tone(note(84), 0.5, 6, (1, .3)), 0.06); add(sfx, qz["start"] + 0.58, tone(note(91), 0.6, 6, (1, .3)), 0.06)
        if un: quiet = 1 - 0.75 * gate(un["start"] - 0.3, un["end"] + 0.25, 0.1)
    # the end of the voice: a final low hit, then the poll: a heartbeat and an unresolved chord
    add(sfx, VEND + 0.05, sub(1.6, 32), 0.6); add(sfx, VEND + 0.05, lp(noise(0.6, 5), 12), 0.08)
    pt = next(s["t"] for s in SH if s["type"] == "poll")
    hb = pt + 0.2
    while hb < DUR - 0.4:
        add(sfx, hb, sub(0.35, 40), 0.4); add(sfx, hb + 0.22, sub(0.3, 38), 0.28); hb += 0.85
    pad([root + 12, root + 17, root + 22], pt, DUR, 0.04, 10)
    vw, vsr = sf.read(f"{D}/vo.wav"); vw = vw if vw.ndim == 1 else vw.mean(1); assert vsr == SR
    vo = np.zeros(N); vo[:min(N, len(vw))] = vw[:N]
    envv = lp(np.abs(vo), 2205); duck = 1 - 0.55 * np.clip(envv / (envv.max() * 0.3), 0, 1)
    SFXG, BEDG = 10 ** (-5 / 20), 10 ** (-2 / 20)                       # owner 2026-12-09: effects lower
    m = (np.tanh(bed * 1.4) / np.tanh(1.4) * duck * 0.6 * BEDG) * quiet + sfx * (0.6 + 0.4 * duck) * quiet * SFXG + vo
    m *= np.minimum(1, tt / 0.01) * np.minimum(1, (DUR - tt) / 0.3); m /= np.abs(m).max() / 0.9
    sf.write(f"{D}/pre.wav", m.astype(np.float32), SR)
    g = -14 - lufs(f"{D}/pre.wav")
    for _ in range(6):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{D}/pre.wav", "-af", f"volume={g:.2f}dB,aresample=176400,alimiter=limit=0.68:attack=1:release=60:level=disabled,aresample=44100", "-ar", str(SR), f"{D}/mix.wav"], check=True)
        e = -14 - lufs(f"{D}/mix.wav")
        if abs(e) < 0.1: break
        g += e
    os.remove(f"{D}/pre.wav"); l, tp = lufs(f"{D}/mix.wav", True)
    log(f"mix: {DUR:.2f}s, {l:.2f} LUFS, true peak {tp:.2f} dBFS")


def lufs(path, peak=False):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    i = float(r.rsplit("I:", 1)[1].split("LUFS")[0])
    if not peak: return i
    return i, float(r.rsplit("Peak:", 1)[1].split("dBFS")[0])


# ---------------------------------------------------------------- render, encode
def render(D, workers):
    if os.path.isdir(f"{D}/frames"): shutil.rmtree(f"{D}/frames")
    t = time.time(); subprocess.run(["node", f"{ROOT}/brand/ads/tools/render-fresh.mjs", D, str(workers), "--gl"], check=True, stdout=subprocess.DEVNULL)
    log(f"render: {len(os.listdir(f'{D}/frames'))} frames in {time.time() - t:.0f}s")


def encode(D, sid):
    r = subprocess.run(["bash", f"{ROOT}/brand/ads/tools/encode.sh", D, sid], capture_output=True, text=True, check=True); log("encode:", r.stdout.strip())


# ---------------------------------------------------------------- check: ElevenLabs scribe_v1 on the final file; the Unspool line must be in it
def check(D, sid):
    mp4 = f"{ROOT}/brand/social/unspool-ad-{sid}.mp4"; a = f"/tmp/_rs_{sid}.mp3"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", mp4, "-vn", "-ac", "1", "-b:a", "96k", a], check=True)
    r = subprocess.run(["curl", "-sS", "--retry", "3", "-X", "POST", "https://api.elevenlabs.io/v1/speech-to-text", "-H", f"xi-api-key: {KEY}", "--form-string", "model_id=scribe_v1",
                        "-F", f"file=@{a};type=audio/mpeg"], capture_output=True, text=True, check=True)
    os.remove(a); res = json.loads(r.stdout); txt = res.get("text", "")
    json.dump({"model": "scribe_v1", "checked_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "file": f"brand/social/unspool-ad-{sid}.mp4", "text": txt}, open(f"{D}/scribe.json", "w"), indent=1)
    low = txt.lower(); ok = all(re.search(p, low) for p in [r"unspool", r"(picture|photo)", r"notes", r"reels", r"quiz"])
    if json.load(open(f"{D}/story.json")).get("prev"): ok = ok and re.sub(r"[^a-z ]", " ", re.sub(r"\[[^\]]*\]|\([^)]*\)", " ", low)).split()[:3] == ["you", "guys", "chose"]   # the opener comes first
    log(f"check: {'PASS' if ok else 'FAIL'}: {txt}")
    if not ok: raise SystemExit(f"scribe check failed for {sid}")


# ---------------------------------------------------------------- sheet: frames to look at (first frame, every 3rd shot, the snap beat, the poll)
def sheet(D):
    info = shot_times(D); SH = info["shots"]; ts = [0.0]
    for s in SH[1:]:
        if s["type"] == "snap": ts += [s["t"] + 0.5, (s["t"] + s["end"]) / 2 + 0.6, s["end"] - 0.1]
        elif s["type"] == "poll": ts.append(min(info["dur"] - 0.1, s["t"] + 2.0))
        elif s["type"] in ("phone", "board") or s["hit"]: ts.append(min(s["end"] - 0.05, s["t"] + 0.7))
    ts = sorted(set(round(t, 2) for t in ts))[:12]
    frames = [f"{D}/frames/f{min(int(t * 30), len(os.listdir(f'{D}/frames')) - 1):05d}.jpg" for t in ts]
    cols = 6; rows = (len(frames) + cols - 1) // cols
    inp = sum([["-i", f] for f in frames], []); n = len(frames)
    pads = "".join(f"[{i}:v]scale=200:356[v{i}];" for i in range(n))
    while n < rows * cols: inp += ["-f", "lavfi", "-i", "color=black:s=200x356:d=1"]; pads += f"[{n}:v]null[v{n}];"; n += 1
    lay = "|".join(f"{(i % cols) * 200}_{(i // cols) * 356}" for i in range(n))
    subprocess.run(["ffmpeg", "-v", "error", "-y", *inp, "-filter_complex", pads + "".join(f"[v{i}]" for i in range(n)) + f"xstack=inputs={n}:layout={lay}", "-frames:v", "1", f"{D}/frames/sheet.jpg"], check=True)
    log(f"sheet: {D}/frames/sheet.jpg  times {ts}")


# ---------------------------------------------------------------- ship: the ready entry, commit, push
def ship(D, st):
    sid = st["id"]; TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
    mp4 = f"brand/social/unspool-ad-{sid}.mp4"
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f"{ROOT}/{mp4}"], capture_output=True, text=True).stdout)
    scr = json.load(open(f"{D}/scribe.json"))["text"]
    m = re.search(r"[^.?!]*unspool[^.?!]*[.?!]?", scr, re.I); quote = m.group(0).strip() if m else scr
    v = TL["voices"]; chars = sum(x["characters"] for x in v.values())
    nar = v["n"]; chv = [(k, x) for k, x in v.items() if k != "n"]
    poll = f"A: {st['poll']['a']} · B: {st['poll']['b']}"
    short = f"{st['hook']} {poll}. comment A or B 👇"
    entry = {
        "id": sid, "file": mp4, "family": sid, "title": st["title"], "duration_s": round(dur, 2), "size": "720x1280",
        "caption_short_form": short, "caption_instagram": f"{short} take a picture of your notes, get reels and quizzes at unspool.cc (link in bio)",
        "eligible": True, "format": "story-series",
        "format_why": "rage short (the owner, 2026-12-09: Instagram is stories only, as angry as possible; posts every 20 min, always different, shorter but more intense): a cold open on the most enraging moment, a twist every ~1.5-2 s, Unspool inside the story, an unresolved A/B poll",
        "series": sid, "series_part": 1, "poll": poll,
        "voice": "narrated",
        "voice_why": f"ElevenLabs voiceover in brand/ads/shorts/{sid}: one narrator take ({nar['voice_name']}, eleven_v4, voice-take-n.mp3)" + "".join(f" and one take of {st['cast'][k].get('name', k)}'s line ({x['voice_name']}, voice-take-{k}.mp3)" for k, x in chv) + f"; pauses shortened inside silence, the narrator {nar['tempo']}x with pitch kept, no word-by-word edit",
        "says_snap_line": True,
        "says_snap_line_note": f"checked in the final transcript (ElevenLabs scribe_v1, {sid}/scribe.json): \"{quote}\", said inside the story, with \"unspool.cc\" in a lime chip and \"take a picture → reels + quizzes\" on screen over the snap-a-page beat (viewfinder, shutter flash, reels, a quiz answered right)",
        "topic_tags": st["tags"], "topic_tags_why": st.get("tags_why", "the story's setting and conflict"),
        "elevenlabs_characters": chars,
        "elevenlabs_characters_why": f"one take of the {nar['characters']}-character narrator script" + "".join(f" and one take of the {x['characters']}-character line of {st['cast'][k].get('name', k)}" for k, x in chv) + "; no other takes were made",
        "voice_engine": "elevenlabs", "voice_engine_why": f"voice made with ElevenLabs (voice-take*.mp3 in brand/ads/shorts/{sid})",
        "ai_generated": True,
        "ai_generated_why": "realistic AI voiceover (ElevenLabs) and AI-built 3D animation: Instagram lists a Reel narrated with a realistic AI voiceover as needing the AI label, TikTok requires it for realistic audio (social/research/2026-12-07-next-upload.md). No AI video or image generation.",
    }
    if st.get("prev"):                                  # the owner, 2026-12-09: Instagram plans no story without it
        p = st["prev"]; first = re.sub(r"[^a-z ]", " ", re.sub(r"\[[^\]]*\]|\([^)]*\)", " ", scr.lower())).split()[:3]; assert first == ["you", "guys", "chose"], f"{sid}: the transcript does not open with the opener"
        entry["opens_you_chose"] = True; entry["opens_you_chose_line"] = st["opener_line"]; entry["opener_bg"] = "first-frame"
        entry["opens_you_chose_note"] = (f"the first sentence of the narrator's single take, the first words of the final transcript (ElevenLabs scribe_v1, {sid}/scribe.json), over a PREVIOUSLY poll card "
                                         f"(\"{' '.join(p['q'])}\" A: {p['a']} · B: {p['b']}, A ticked, no vote counts)")
        entry["previously_poll"] = f"A: {p['a']} · B: {p['b']} · chosen: A"
    os.makedirs(f"{HERE}/ready", exist_ok=True); rj = f"{HERE}/ready/{sid}.json"
    json.dump(entry, open(rj, "w"), indent=2, ensure_ascii=False); open(rj, "a").write("\n")
    git = lambda *a, ok=False: subprocess.run(["git", "-C", ROOT, *a], capture_output=True, text=True, check=not ok)
    git("add", f"brand/ads/shorts/{sid}", mp4, f"brand/social/full-frame/unspool-ad-{sid}.mp4", f"brand/ads/shorts/ready/{sid}.json")
    git("commit", "-m", f"shorts: {sid} ready\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_017A975Zh9PJyEPYoeAfk2ik")
    push()
    log(f"ship: {sid} {dur:.2f}s, {chars} characters, committed")


def push():
    git = lambda *a: subprocess.run(["git", "-C", ROOT, *a], capture_output=True, text=True)
    for i in range(4):
        r = git("push", "origin", "HEAD:claude/modest-ptolemy-wumgm8")
        if r.returncode == 0: log("push: ok"); return True
        log("push failed:", r.stderr.strip()[-300:])
        if "rejected" in r.stderr or "fetch first" in r.stderr:
            git("fetch", "origin", "claude/modest-ptolemy-wumgm8"); git("merge", "--no-edit", "FETCH_HEAD")
        time.sleep(2 ** (i + 1))
    return False


def main():
    a = sys.argv[1:]; sid = a[0]; D = f"{HERE}/{sid}"; st = json.load(open(f"{D}/story.json")); assert st["id"] == sid
    workers = int(a[a.index("--workers") + 1]) if "--workers" in a else 4
    if "--ship" in a: return ship(D, st)
    if "--push" in a: return push()
    start = STAGES.index(a[a.index("--from") + 1]) if "--from" in a else 0
    if start == 0 and os.path.exists(f"{D}/web/tl.js") and os.path.exists(f"{ROOT}/brand/social/unspool-ad-{sid}.mp4"): log("already built; use --from <stage>"); return
    for s in STAGES[start:]:
        t = time.time()
        {"take": lambda: takes(D, st), "vo": lambda: build_vo(D, st), "page": lambda: page(D, st), "mix": lambda: mix(D, st), "render": lambda: render(D, workers),
         "encode": lambda: encode(D, sid), "check": lambda: check(D, sid), "sheet": lambda: sheet(D)}[s]()
    log(f"{sid}: built")


if __name__ == "__main__":
    main()
