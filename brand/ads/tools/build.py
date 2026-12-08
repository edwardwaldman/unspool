# Build a scripted ad (lines.json + index.html + mix*.py) into its mp4, with the voice from its one ElevenLabs take.
#
#   brand/ads/tools/.venv/bin/python brand/ads/tools/build.py <ad dir> <name> [--out <build dir>] [--workers 4] [--keep]
#
# Steps: copies the page and every file it references (found in the ad folder, brand/ads/shared, brand/fonts,
# brand/logo or anywhere else in the repo by name) into <build dir>/web; cuts the take into one clip per line
# (tools/take.py --cut); lays the voice out (tools/vo.py, engine "files"); runs the ad's own mixer with D pointed at
# the build dir and brings it to -14 LUFS; renders the frames (tools/render.mjs) and encodes brand/social/unspool-ad-<name>.mp4 (tools/encode.sh).
# The take must already exist (tools/take.py <ad dir> --voice ...): this never spends ElevenLabs credits.
import argparse, glob, os, re, shutil, subprocess, sys, json

ap = argparse.ArgumentParser(); ap.add_argument("ad"); ap.add_argument("name")
ap.add_argument("--out"); ap.add_argument("--workers", default="4"); ap.add_argument("--keep", action="store_true")
o = ap.parse_args()
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
TOOLS = os.path.join(ROOT, "brand/ads/tools"); PY = os.path.join(TOOLS, ".venv/bin/python")
AD = os.path.abspath(o.ad); B = os.path.abspath(o.out or os.path.join(os.environ.get("TMPDIR", "/tmp"), "unspool-build", os.path.basename(AD)))
if not os.path.exists(os.path.join(AD, "voice-take.mp3")): raise SystemExit("no voice-take.mp3: make the take first with tools/take.py")
shutil.rmtree(B, ignore_errors=True); os.makedirs(os.path.join(B, "web"))
run = lambda *a, **k: subprocess.run(list(a), check=True, **k)

# 1. the page: the ad folder's own page files (a web/ subfolder if it has one), then whatever they reference
src = os.path.join(AD, "web") if os.path.exists(os.path.join(AD, "web", "index.html")) else AD
W = os.path.join(B, "web")
skip = re.compile(r"\.(py|md|mp3|wav)$|^lines\.json$|^words-take.*\.json$|^retime\.json$|^tl\.json$")
if src != AD:  # a web/ folder holds only the page: take all of it
    shutil.copytree(src, W, dirs_exist_ok=True, ignore=lambda d, fs: [f for f in fs if f == "tl.json"])
else:
    for f in os.listdir(src):
        if os.path.isfile(os.path.join(src, f)) and not skip.search(f): shutil.copy(os.path.join(src, f), os.path.join(W, f))
tracked = [t for t in subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True).stdout.split("\n") if t]
pref = ["brand/ads/shared/", "brand/fonts/", "brand/logo/", "brand/ads/characters/"]
rank = lambda t: next((i for i, p in enumerate(pref) if t.startswith(p)), 9)
def find(rel):  # a path relative to the page -> a file in the repo (or three.js from node_modules, revision 186 like the ads)
    hits = sorted((t for t in tracked if t == rel or t.endswith("/" + rel)), key=rank)
    if hits: return os.path.join(ROOT, hits[0])
    if rel.startswith("three/"):
        b = os.path.basename(rel)
        for c in [os.path.join(ROOT, "node_modules/three/build", b)] + glob.glob(os.path.join(ROOT, "node_modules/three/examples/jsm/**", b), recursive=True):
            if os.path.exists(c): return c
    hits = sorted((t for t in tracked if os.path.basename(t) == os.path.basename(rel)), key=rank)
    return os.path.join(ROOT, hits[0]) if hits else None
REF = re.compile(r"""(?:src|href)=["']([^"'#?]+)["']|url\(["']?([^"')]+)["']?\)|from\s+["'](\.{1,2}/[^"']+)["']|fetch\(["']([^"']+)["']|import\(["'](\.{1,2}/[^"']+)["']\)|["'`]((?:\.{1,2}/)?[\w./-]+\.(?:png|jpg|jpeg|svg|ttf|woff2?|glb|vrm|js|webp))["'`]|`([^`\n]*\$\{[^`\n]*\.(?:png|jpg|jpeg|svg|webp))`""")
seen = set()
while True:
    added = False
    for dp, _, fs in os.walk(W):
        for f in fs:
            if not re.search(r"\.(html|js|css)$", f): continue
            here = os.path.relpath(dp, W)
            vendor = here.split(os.sep)[0] == "three"  # three.js itself: only its own relative imports
            for g in REF.findall(open(os.path.join(dp, f), errors="ignore").read()):
                if vendor and not (g[2] or g[4]): continue
                r = next((x for x in g if x), "")
                if not r or r.startswith(("http", "data:", "//", "blob:")): continue
                rel = os.path.normpath(os.path.join(here, r))
                if rel.startswith("..") or rel in seen or os.path.basename(rel) == "tl.json" or rel.count(os.sep) > 3: continue
                seen.add(rel)
                if "${" in rel:  # a name built in code (maya-${n}.png): copy every match from the first folder that has one
                    rx = re.compile("^" + ".*".join(re.escape(x) for x in re.split(r"\$\{[^}]*\}", os.path.basename(rel))) + "$")
                    hits = sorted((t for t in tracked if rx.match(os.path.basename(t))), key=rank)
                    if not hits: print("  (no match, skipped)", rel); continue
                    top = os.path.dirname(hits[0]); dst = os.path.join(W, os.path.dirname(rel)); os.makedirs(dst, exist_ok=True)
                    for t in hits:
                        if os.path.dirname(t) == top and not os.path.exists(os.path.join(dst, os.path.basename(t))):
                            shutil.copy(os.path.join(ROOT, t), dst); added = True
                    continue
                if os.path.exists(os.path.join(W, rel)): continue
                hit = find(rel)
                if hit:
                    os.makedirs(os.path.dirname(os.path.join(W, rel)), exist_ok=True); shutil.copy(hit, os.path.join(W, rel)); added = True
                else: print("  (not found, skipped)", rel)
    if not added: break

# files the page needs that were never committed can stand in for each other: lines.json "build_aliases" {"missing": "use"}
for k, v in json.load(open(os.path.join(AD, "lines.json"))).get("build_aliases", {}).items():
    if not os.path.exists(os.path.join(W, k)):
        hit = os.path.join(W, v) if os.path.exists(os.path.join(W, v)) else find(v)
        if hit: shutil.copy(hit, os.path.join(W, k)); print("  alias", k, "<-", v)

# 2. voice: one clip per line from the take, then vo.py lays them out (engine "files")
shutil.copy(os.path.join(AD, "lines.json"), B)
run(PY, os.path.join(TOOLS, "take.py"), AD, "--cut", B)
run(PY, os.path.join(TOOLS, "vo.py"), B)

# 3. the ad's own mixer, pointed at the build dir
mixers = sorted(glob.glob(os.path.join(AD, "mix*.py")))
if not mixers: raise SystemExit("no mix*.py in " + AD)
m = open(mixers[0]).read()
m = re.sub(r'^D\s*=\s*(["\']).*?\1\s*$', f'D = "{B}"', m, count=1, flags=re.M)
open(os.path.join(B, "mix.py"), "w").write(m)
run(PY, os.path.join(B, "mix.py"), B, cwd=B)
assert os.path.exists(os.path.join(B, "mix.wav")), "the mixer did not write mix.wav"
# loudness: -14 LUFS like the story ads (the older mixers only peak-normalised, which left them near -21 to -23)
run("ffmpeg", "-v", "error", "-y", "-i", os.path.join(B, "mix.wav"), "-af", "loudnorm=I=-14:TP=-1:LRA=11", "-ar", "44100", os.path.join(B, "mix-ln.wav"))
os.replace(os.path.join(B, "mix-ln.wav"), os.path.join(B, "mix.wav"))

# 3b. rule 0 on screen: lines.json "snap_shot" names the line where the voice says to take a picture of your notes and
# turn it into reels and quizzes; the same words are drawn over the page while it is said (snapline.js wraps renderAt).
# "snap_text" overrides the words, "snap_y" the top of the pill in page pixels (720x1280; default 960, above the
# bottom caption zone once encode.sh zooms the page to 86%).
cfgL = json.load(open(os.path.join(AD, "lines.json")))
if cfgL.get("snap_shot"):
    opts = {"shot": cfgL["snap_shot"], "y": cfgL.get("snap_y", 960),
            "text": cfgL.get("snap_text", "Unspool: take a picture of your notes and turn it into reels and quizzes")}
    shutil.copy(os.path.join(TOOLS, "snapline.js"), os.path.join(W, "snapline.js"))
    open(os.path.join(W, "snapline-opts.js"), "w").write("window.SNAPLINE = " + json.dumps(opts) + ";\n")
    idx = os.path.join(W, "index.html"); h = open(idx).read()
    tag = '<script src="snapline-opts.js"></script><script src="snapline.js"></script>'
    h = re.sub(r"<head[^>]*>", lambda m: m.group(0) + tag, h, count=1) if re.search(r"<head[^>]*>", h) else tag + h
    open(idx, "w").write(h)

# 4. frames and the two mp4s
run("node", os.path.join(TOOLS, "render.mjs"), B, o.workers)
run("bash", os.path.join(TOOLS, "encode.sh"), B, o.name)
dur = json.load(open(os.path.join(B, "web", "tl.json")))["dur"]
print(json.dumps({"ad": os.path.basename(AD), "name": o.name, "dur": dur, "build": B}))
if not o.keep: shutil.rmtree(os.path.join(B, "frames"), ignore_errors=True)
