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
for f in os.listdir(src):
    p = os.path.join(src, f)
    if os.path.isfile(p) and not re.search(r"\.(py|md|mp3|wav)$|^lines\.json$|^words-take\.json$|^retime\.json$|^tl\.json$", f): shutil.copy(p, os.path.join(B, "web", f))
tracked = subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True).stdout.split("\n")
pref = ["brand/ads/shared/", "brand/fonts/", "brand/logo/", "brand/ads/characters/"]
def find(name):
    hits = [t for t in tracked if os.path.basename(t) == name]
    hits.sort(key=lambda t: next((i for i, p in enumerate(pref) if t.startswith(p)), 9))
    return os.path.join(ROOT, hits[0]) if hits else None
seen = set()
while True:
    added = False
    for f in os.listdir(os.path.join(B, "web")):
        if not re.search(r"\.(html|js|css)$", f): continue
        txt = open(os.path.join(B, "web", f), errors="ignore").read()
        refs = re.findall(r"""(?:src|href)=["']([^"'#?]+)["']|url\(["']?([^"')]+)["']?\)|from\s+["']\./([^"']+)["']|fetch\(["']([^"']+)["']|import\(["']\./([^"']+)["']\)|["']([\w./-]+\.(?:png|jpg|jpeg|svg|ttf|woff2?|glb|vrm|js|webp))["']""", txt)
        for g in refs:
            r = next((x for x in g if x), "")
            r = r.lstrip("./")
            if not r or r.startswith(("http", "data:", "//")) or "/" in r or r in seen or r == "tl.json": continue
            seen.add(r)
            if "${" in r:  # a name built in code (maya-${n}.png): copy every match from the first folder that has one
                rx = re.compile("^" + ".*".join(re.escape(x) for x in re.split(r"\$\{[^}]*\}", r)) + "$")
                hits = sorted((t for t in tracked if rx.match(os.path.basename(t))), key=lambda t: next((i for i, p in enumerate(pref) if t.startswith(p)), 9))
                if not hits: print("  (no match, skipped)", r); continue
                top = os.path.dirname(hits[0])
                for t in hits:
                    if os.path.dirname(t) == top and not os.path.exists(os.path.join(B, "web", os.path.basename(t))):
                        shutil.copy(os.path.join(ROOT, t), os.path.join(B, "web", os.path.basename(t))); added = True
                continue
            if not os.path.exists(os.path.join(B, "web", r)):
                hit = find(r)
                if hit: shutil.copy(hit, os.path.join(B, "web", r)); added = True
                else: print("  (not found, skipped)", r)
    if not added: break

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

# 4. frames and the two mp4s
run("node", os.path.join(TOOLS, "render.mjs"), B, o.workers)
run("bash", os.path.join(TOOLS, "encode.sh"), B, o.name)
dur = json.load(open(os.path.join(B, "web", "tl.json")))["dur"]
print(json.dumps({"ad": os.path.basename(AD), "name": o.name, "dur": dur, "build": B}))
if not o.keep: shutil.rmtree(os.path.join(B, "frames"), ignore_errors=True)
