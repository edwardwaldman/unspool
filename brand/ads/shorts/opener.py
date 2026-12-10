#!/usr/bin/env python3
# Retrofit the "You guys chose: <action>." opener (the owner, 2026-12-09) onto a short whose story take already exists.
# The story take is never touched: ONE new ElevenLabs take of just the opener line, in the same narrator voice, is laid
# over a ~2 s PREVIOUSLY poll card (that option ticked, no vote counts), then the existing cut follows unchanged.
#   PY=brand/ads/tools/.venv/bin/python
#   $PY brand/ads/shorts/opener.py <id> --action "call him out" --other "let it slide" [--q "WHAT SHOULD|YOU DO?"] [--pick a|b]
#   $PY brand/ads/shorts/opener.py <id> --ship      update ready/<id>.json, commit, push (after the frames were looked at)
# Builds from <id>/frames + <id>/mix.wav (the original cut), so re-running never stacks two openers.
import json, os, re, shutil, subprocess, sys
from datetime import datetime, timezone
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make
from make import HERE, ROOT, SR, KEY, log

SAFE = "[0:v]split[a][b];[a]scale=90:160,boxblur=6:2,scale=720:1280,eq=brightness=-0.13:saturation=0.85[bg];[b]scale=618:1100[fg];[bg][fg]overlay=51:58,format=yuv420p"


def arg(a, k, d=None): return a[a.index(k) + 1] if k in a else d


def take(D, st, cfg):
    TL = json.loads(open(f"{D}/web/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
    voice = TL["voices"]["n"]["voice_name"]
    wj = f"{D}/words-take-open.json"
    if os.path.exists(wj): assert json.load(open(wj))["text"] == cfg["line"], f"{st['id']}: the opener line changed after its take was made"
    make.gen_take(D, "open", voice, cfg["line"])
    return TL


def voice(D, tempo):
    x = make.load(f"{D}/voice-take-open.mp3"); env = np.convolve(np.abs(x), np.ones(441) / 441, "same")
    on = np.where(env > 10 ** (-40 / 20))[0]; x = x[max(0, on[0] - 400):on[-1] + 2200]; env = env[max(0, on[0] - 400):on[-1] + 2200]
    quiet = env < 10 ** (-33 / 20); keep = np.ones(len(x), bool); i = 0; mx = int(0.16 * SR)        # pauses shortened inside silence, as in make.process
    while i < len(x):
        if quiet[i]:
            j = i
            while j < len(x) and quiet[j]: j += 1
            if j - i > mx and i > 0 and j < len(x): keep[i + mx // 2:j - mx // 2] = False
            i = j
        else: i += 1
    x = x[keep]
    x = make.rubber(x, tempo, "open"); f = int(0.008 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f); return x


def intro_audio(v, L):
    n = int(round(L * 30)) * SR // 30; t = np.arange(n) / SR; rng = np.random.default_rng(7); y = np.zeros(n)
    sw = rng.standard_normal(int(0.42 * SR)); ts = np.arange(len(sw)) / SR                      # a soft rewind swish into the card
    sw = np.convolve(sw, np.ones(9) / 9, "same") * np.sin(np.pi * ts / ts[-1]) ** 2; y[:len(sw)] += sw * 0.10
    pad = (np.sin(2 * np.pi * 55 * t) + 0.6 * np.sin(2 * np.pi * 82.4 * t) + 0.3 * np.sin(2 * np.pi * 110 * t)) * (0.8 + 0.2 * np.sin(2 * np.pi * 4 * t))
    pad *= np.clip(t / 0.25, 0, 1) * np.clip((L - t) / 0.2, 0, 1); y += pad * 0.05
    i = int(0.45 * SR); tk = np.sin(2 * np.pi * 1760 * np.arange(int(0.06 * SR)) / SR) * np.exp(-np.arange(int(0.06 * SR)) / SR * 60); y[i:i + len(tk)] += tk * 0.12   # the tick
    i = int(0.14 * SR); y[i:i + len(v)] += v[:n - i]
    return y


def card_frames(D, cfg, L):
    W = f"{D}/open/web"; os.makedirs(W, exist_ok=True)
    if os.path.isdir(f"{D}/open/frames"): shutil.rmtree(f"{D}/open/frames")
    shutil.copy(f"{HERE}/engine/card.js", f"{W}/card.js"); subprocess.run(["node", f"{HERE}/firstframe.mjs", D, f"{W}/bg.jpg"], check=True)   # the first frame, without its captions and tags
    if not os.path.lexists(f"{W}/Archivo-ExtraBold.ttf"): os.symlink("../../../engine/Archivo-ExtraBold.ttf", f"{W}/Archivo-ExtraBold.ttf")
    P = {"q": cfg["q"], "a": cfg["a"], "b": cfg["b"], "pick": cfg["pick"]}
    open(f"{W}/index.html", "w").write(f"""<!doctype html><html><head><meta charset="utf-8"><style>
@font-face {{ font-family: Arc; src: url(Archivo-ExtraBold.ttf); }}
html, body {{ margin: 0; width: 720px; height: 1280px; overflow: hidden; background: #000; }}
#bg {{ position: absolute; inset: 0; width: 720px; height: 1280px; filter: brightness(.85); }}
#ov {{ position: absolute; inset: 0; font-family: Arc; }}
</style></head><body><img id="bg" src="bg.jpg"><div id="ov"></div><script src="card.js"></script><script>
const P = {json.dumps(P, ensure_ascii=False)}, L = {L};
window.DUR = L; window.renderAt = (t) => {{ document.getElementById("ov").innerHTML = prevCard(t, L, P) +
  '<div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) 55%,rgba(0,0,0,.42) 100%)"></div>'; }};
Promise.all([document.fonts.load("800 40px Arc"), new Promise((r) => (document.getElementById("bg").complete ? r() : (document.getElementById("bg").onload = r)))]).then(() => (window.ready = true));
</script></body></html>
""")
    subprocess.run(["node", f"{ROOT}/brand/ads/tools/render-fresh.mjs", f"{D}/open", "4"], check=True, stdout=subprocess.DEVNULL)
    log(f"card: {len(os.listdir(f'{D}/open/frames'))} frames")


def build(D, st, cfg):
    TL = take(D, st, cfg)
    v = voice(D, TL["voices"]["n"]["tempo"]); L = round(max(1.9, 0.14 + len(v) / SR + 0.22) * 30) / 30
    y = intro_audio(v, L)
    os.makedirs(f"{D}/open", exist_ok=True); sf.write(f"{D}/open/intro.wav", y.astype(np.float32), SR)
    y *= 10 ** ((-14 - make.lufs(f"{D}/open/intro.wav")) / 20)                     # the card at the story's loudness
    story, _ = sf.read(f"{D}/mix.wav"); nf = len(os.listdir(f"{D}/frames"))
    story = np.pad(story, (0, max(0, nf * SR // 30 - len(story))))[:nf * SR // 30]
    sf.write(f"{D}/pre.wav", np.concatenate([y, story]).astype(np.float32), SR)
    g = -14 - make.lufs(f"{D}/pre.wav"); out = f"{D}/mix-open.wav"
    for _ in range(6):
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", f"{D}/pre.wav", "-af", f"volume={g:.2f}dB,aresample=176400,alimiter=limit=0.68:attack=1:release=60:level=disabled,aresample=44100", "-ar", str(SR), out], check=True)
        e = -14 - make.lufs(out)
        if abs(e) < 0.1: break
        g += e
    os.remove(f"{D}/pre.wav"); l, tp = make.lufs(out, True); log(f"mix: opener {L:.2f}s + story, {l:.2f} LUFS, true peak {tp:.2f} dBFS")
    card_frames(D, cfg, L)
    sid = st["id"]; ff = f"{ROOT}/brand/social/full-frame/unspool-ad-{sid}.mp4"; fin = f"{ROOT}/brand/social/unspool-ad-{sid}.mp4"
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-framerate", "30", "-i", f"{D}/open/frames/f%05d.jpg", "-framerate", "30", "-i", f"{D}/frames/f%05d.jpg", "-i", out,
                    "-filter_complex", "[0:v][1:v]concat=n=2:v=1:a=0[v]", "-map", "[v]", "-map", "2:a", "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p",
                    "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", ff], check=True)
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", ff, "-filter_complex", SAFE, "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-c:a", "copy", "-movflags", "+faststart", fin], check=True)
    log(f"encode: {dur(fin):.2f}s {fin}")
    check(D, sid, cfg)


def dur(p): return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p], capture_output=True, text=True).stdout)


def check(D, sid, cfg):
    """scribe_v1 on the final file: the opener must be the first words, and the snap line must still be there"""
    make.check(D, sid)                                                            # the snap line (raises on a fail)
    txt = json.load(open(f"{D}/scribe.json"))["text"]; first = re.sub(r"[^a-z ]", " ", re.sub(r"\[[^\]]*\]|\([^)]*\)", " ", txt.lower())).split()[:3]
    ok = first == ["you", "guys", "chose"]; log(f"check opener: {'PASS' if ok else 'FAIL'}: first words {first}")
    j = json.load(open(f"{D}/scribe.json")); j["opener_first"] = ok; j["opener_line"] = cfg["line"]; json.dump(j, open(f"{D}/scribe.json", "w"), indent=1)
    if not ok: raise SystemExit(f"opener check failed for {sid}")


def ship(D, st, cfg):
    sid = st["id"]; rj = f"{HERE}/ready/{sid}.json"; e = json.load(open(rj)); mp4 = f"brand/social/unspool-ad-{sid}.mp4"
    meta = json.load(open(f"{D}/words-take-open.json")); n = meta["characters"]
    if not e.get("opens_you_chose"):
        e["elevenlabs_characters"] += n
        e["elevenlabs_characters_why"] = e["elevenlabs_characters_why"].replace("; no other takes were made", f", and one take of the {n}-character opener line in the same narrator voice; no other takes were made")
        e["voice_why"] += f"; the opener \"{cfg['line']}\" is one separate take in the same voice ({meta['voice_name']}, voice-take-open.mp3), laid before the story take, which was not regenerated"
    e["duration_s"] = round(dur(f"{ROOT}/{mp4}"), 2)
    e["opens_you_chose"] = True; e["opens_you_chose_line"] = cfg["line"]; e["opener_bg"] = "first-frame"
    e["opens_you_chose_note"] = (f"the narrator's first words, checked in the final transcript (ElevenLabs scribe_v1, {sid}/scribe.json), over a PREVIOUSLY poll card laid over the reel's actual first frame (no blur) "
                                 f"(\"{' '.join(cfg['q'])}\" A: {cfg['a']} · B: {cfg['b']}, {cfg['pick'].upper()} ticked, no vote counts)")
    e["previously_poll"] = f"A: {cfg['a']} · B: {cfg['b']} · chosen: {cfg['pick'].upper()}"
    json.dump(e, open(rj, "w"), indent=2, ensure_ascii=False); open(rj, "a").write("\n")
    git = lambda *a: subprocess.run(["git", "-C", ROOT, *a], capture_output=True, text=True, check=True)
    git("add", f"brand/ads/shorts/{sid}", mp4, f"brand/social/full-frame/unspool-ad-{sid}.mp4", f"brand/ads/shorts/ready/{sid}.json")
    git("commit", "-m", f"shorts: {sid} opens with \"{cfg['line']}\"\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_017A975Zh9PJyEPYoeAfk2ik")
    make.push(); log(f"ship: {sid} {e['duration_s']}s, {e['elevenlabs_characters']} characters, opener committed")


def main():
    a = sys.argv[1:]; sid = a[0]; D = f"{HERE}/{sid}"; st = json.load(open(f"{D}/story.json")); cj = f"{D}/opener.json"
    if "--action" in a:
        act = arg(a, "--action").strip().rstrip("."); q = arg(a, "--q", "WHAT WOULD|YOU DO?").split("|"); pick = arg(a, "--pick", "a").lower()
        cap = lambda s: s[0].upper() + s[1:]
        cfg = {"line": f"You guys chose: {act}.", "q": q, "pick": pick, "a": cap(act) if pick == "a" else cap(arg(a, "--other")), "b": cap(act) if pick == "b" else cap(arg(a, "--other"))}
        if os.path.exists(cj): assert json.load(open(cj))["line"] == cfg["line"] or not os.path.exists(f"{D}/words-take-open.json"), "the opener take exists with another line"
        json.dump(cfg, open(cj, "w"), indent=1, ensure_ascii=False)
    cfg = json.load(open(cj))
    if "--ship" in a: ship(D, st, cfg)
    else: build(D, st, cfg)


if __name__ == "__main__":
    main()
