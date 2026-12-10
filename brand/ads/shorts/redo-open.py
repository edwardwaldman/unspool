#!/usr/bin/env python3
# Re-render only the opener segment of finished shorts so the PREVIOUSLY card sits over the reel's actual first frame
# (the owner, 2026-12-09 21:54 ET: no blur, no near-black; a light dim at most). Voice, audio and the rest of the cut are unchanged.
#   PY=brand/ads/tools/.venv/bin/python
#   $PY brand/ads/shorts/redo-open.py <id> [<id> ...]     each one: re-render, encode, scribe check, ready json "opener_bg", commit, push
import json, math, os, re, shutil, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make, opener
from make import HERE, ROOT, log

OLD = 'glc.style.filter = "blur(9px) brightness(.4) saturate(.5)"; renderer.render(scene, camera);\n    ov.innerHTML = prevCard('
NEW = 'glc.style.filter = "contrast(1.08) saturate(1.12) brightness(.85)"; renderer.render(scene, camera);\n    ov.innerHTML = prevCard('


FIX = [('if (sh.type === "snap") scene = snapShot(sh, sh.t, 0); else { const st = stage(sh, 0); (CAM[sh.type] || CAM.two)(sh, 0, st); scene = st.s; }\n    glc', 'if (sh.type === "snap") scene = snapShot(sh, sh.t + 0.6, 0.6); else { const st = stage(sh, 0.6); (CAM[sh.type] || CAM.two)(sh, 0.6, st); scene = st.s; }\n    scene.traverse((o) => { if (o.userData.board) o.visible = false; });\n    glc'),
       ('glc.style.filter = "contrast(1.08) saturate(1.12) brightness(.85)"; renderer.render(scene, camera); scene.traverse', 'camera.setViewOffset(720, 1280, 0, -300, 720, 1280); glc.style.filter = "contrast(1.08) saturate(1.12) brightness(.85)"; renderer.render(scene, camera); camera.clearViewOffset(); scene.traverse'),
       ('b.position.set(0, y, z); s.add(b); };', 'b.position.set(0, y, z); b.userData.board = true; s.add(b); };'),
       ('if (sh.type === "snap") scene = snapShot(sh, sh.t, 0); else { const st = stage(sh, 0); (CAM[sh.type] || CAM.two)(sh, 0, st); scene = st.s; }\n    scene.traverse', 'if (sh.type === "snap") scene = snapShot(sh, sh.t + 0.6, 0.6); else { const st = stage(sh, 0.6); (CAM[sh.type] || CAM.two)(sh, 0.6, st); scene = st.s; }\n    scene.traverse')]


def rerender(D, st):
    """the opener is in the story take: patch the short's frozen page, re-render only the frames under the card"""
    W = f"{D}/web"; js = open(f"{W}/engine.js").read()
    if OLD in js: js = js.replace(OLD, NEW)
    for a, b in FIX: js = js.replace(a, b)
    open(f"{W}/engine.js", "w").write(js)
    js = open(f"{W}/engine.js").read(); assert 'brightness(.85)"; renderer.render' in js and "stage(sh, 0.6)" in js and "setViewOffset(720, 1280, 0, -300" in js, "opener branch not patched"
    shutil.copy(f"{HERE}/engine/card.js", f"{W}/card.js")
    TL = json.loads(open(f"{W}/tl.js").read().split("=", 1)[1].strip().rstrip(";"))
    n = math.ceil((TL["lines"][1]["start"] - 0.06) * 30) + 1
    for i in range(n): os.remove(f"{D}/frames/f{i:05d}.jpg")
    subprocess.run(["node", f"{ROOT}/brand/ads/tools/render-fresh.mjs", D, "4", "--gl"], check=True, stdout=subprocess.DEVNULL)
    log(f"render: {n} opener frames again")
    make.encode(D, st["id"]); make.check(D, st["id"])


def current(D):
    js = open(f"{D}/web/engine.js").read(); return "setViewOffset(720, 1280, 0, -300" in js and open(f"{D}/web/card.js").read() == open(f"{HERE}/engine/card.js").read()


def native(D, st):
    rerender(D, st)
    sid = st["id"]; rj = f"{HERE}/ready/{sid}.json"; e = json.load(open(rj))
    e["opener_bg"] = "first-frame"; e["duration_s"] = round(opener.dur(f"{ROOT}/brand/social/unspool-ad-{sid}.mp4"), 2)
    e["opens_you_chose_note"] = e["opens_you_chose_note"].replace("over a PREVIOUSLY poll card", "over a PREVIOUSLY poll card laid over the reel's actual first frame (no blur)")
    json.dump(e, open(rj, "w"), indent=2, ensure_ascii=False); open(rj, "a").write("\n")
    git = lambda *a: subprocess.run(["git", "-C", ROOT, *a], capture_output=True, text=True, check=True)
    git("add", f"brand/ads/shorts/{sid}", f"brand/social/unspool-ad-{sid}.mp4", f"brand/social/full-frame/unspool-ad-{sid}.mp4", rj)
    git("commit", "-m", f"shorts: {sid} opener card over the actual first frame\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_017A975Zh9PJyEPYoeAfk2ik")
    make.push()


def main():
    if sys.argv[1] == "--ship":                         # a fresh build: bring its opener up to date if the engine moved on, then ship it
        for sid in sys.argv[2:]:
            D = f"{HERE}/{sid}"; st = json.load(open(f"{D}/story.json"))
            if not current(D): rerender(D, st)
            make.ship(D, st)
        return
    for sid in sys.argv[1:]:
        D = f"{HERE}/{sid}"; st = json.load(open(f"{D}/story.json"))
        if st.get("prev"): native(D, st)
        else:
            cfg = json.load(open(f"{D}/opener.json")); opener.build(D, st, cfg); opener.ship(D, st, cfg)
        log(f"PUSHED {sid}")


if __name__ == "__main__":
    main()
