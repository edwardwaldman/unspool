#!/usr/bin/env python3
# Write story.json files from a compact story sheet (several stories, separated by lines of ---), so a batch of shorts can be
# written quickly. The story.json in each short's folder stays the source the pipeline reads (README.md).
#   python3 brand/ads/shorts/new.py brand/ads/shorts/sheets/<batch>.txt
#
# id: rage-prom-queen
# title: Prom Queen
# hook: she stuffed the ballot box... and took MY crown 👑😡
# tags: prom, friendship, school, storytime
# voice: Teke / Will                       (narrator / character voice)
# set: prom | subject: history | snapper: me | tempo: auto
# board: prom = PROM NIGHT | QUEEN: BRIELLE     (a set's board text, | between lines, ~~x~~ struck out)
# key: crown, ballots
# cast: me = Me | skin c | hair #2a1a12 | style long | shirt #8e5bd6 | outfit gown | tagcol #8e5bd6
# n: My best friend just stole my crown.
#   @0 low brielle:smug:hold:crown crowd=clap tag="PROM NIGHT" name=brielle:"BRIELLE" hit
#   @5 cu me:shock zoom
# brielle: You'll get over it.             (a character line: at most one character)
#   @0 cu brielle:smug
# snap: She took a picture of her notes, and Unspool turned them into reels and quizzes.
# poll: WHAT SHOULD | YOU DO? | A: Count the ballots on stage | B: Let her have the night
import json, os, re, shlex, sys
HERE = os.path.dirname(os.path.abspath(__file__))
NUM = re.compile(r"^-?\d+(\.\d+)?$")


def val(v):
    return float(v) if NUM.match(v) else (v.lower() == "true" if v.lower() in ("true", "false") else v)


def look(spec):
    parts = [p.strip() for p in spec.split("|")]; key, name = [x.strip() for x in parts[0].split("=")]; L = {"name": name}
    for p in parts[1:]:
        k, _, v = p.partition(" "); v = v.strip()
        L[k] = True if v == "" else val(v) if k in ("scale",) else v
    return key, L


def shot(line, cast):
    S = {"who": []}
    i = line.find("screen={")
    if i >= 0:                                     # screen={json}: cut out by brace matching (it holds quotes and apostrophes)
        j, d = i + 7, 0
        for j in range(i + 7, len(line)):
            d += {"{": 1, "}": -1}.get(line[j], 0)
            if d == 0: break
        S["screen"] = json.loads(line[i + 7:j + 1]); line = line[:i] + line[j + 1:]
    toks = shlex.split(line)
    for t in toks:
        if t.startswith("@"): S["w"] = int(t[1:])
        elif t in ("hit", "flash", "red", "zoom"): S[t] = True
        elif "=" in t and t.split("=", 1)[0] in ("crowd", "tag", "set", "board", "screen", "name", "off", "cuIdx", "capTop", "pos", "sit", "turn", "tagbg", "tagfg", "tagfs"):
            k, v = t.split("=", 1)
            if k == "board": S["board"] = [x.strip() for x in v.split("|")]
            elif k == "screen": S["screen"] = json.loads(v)
            elif k == "name": who, txt = v.split(":", 1); S.setdefault("names", {})[who] = txt
            elif k == "pos": who, xyz = v.split(":"); S.setdefault("pos", {})[who] = [float(x) for x in xyz.split(",")]
            elif k == "sit": S["sit"] = v.split(",")
            elif k == "turn": who, a = v.split(":"); S.setdefault("turn", {})[who] = float(a)
            else: S[k] = val(v)
        elif ":" in t or t in cast:
            p = t.split(":"); who = p[0]; assert who in cast, f"unknown cast {who} in: {line}"; S["who"].append(who)
            if len(p) > 1 and p[1]: S.setdefault("face", {})[who] = p[1]
            if len(p) > 2 and p[2]: S.setdefault("pose", {})[who] = p[2]
            if len(p) > 3 and p[3]: S.setdefault("prop", {})[who] = ":".join(p[3:])
        else: S["type"] = t
    return S


def parse(block):
    st = {"cast": {}, "lines": [], "tempo": "auto"}; cur = None
    for raw in block.splitlines():
        if not raw.strip() or raw.strip().startswith("#"): continue
        if raw.startswith((" ", "\t")):
            assert cur is not None, raw; cur.setdefault("shots", []).append(shot(raw.strip(), st["cast"])); continue
        k, _, v = raw.partition(":"); k = k.strip(); v = v.strip()
        if k in ("id", "title", "hook", "tags_why"): st[k] = v
        elif k == "tags": st["tags"] = [x.strip() for x in v.split(",")]
        elif k == "key": st["key"] = [x.strip() for x in v.split(",")]
        elif k == "voice": n, _, c = v.partition("/"); st["narrator"] = n.strip(); st["char_voice"] = c.strip() or "Liam"
        elif k == "set":
            ps = [x.strip() for x in v.split("|")]; st["set"] = ps[0]
            for x in ps[1:]: a, _, b = x.partition(":"); a, b = a.strip(), b.strip(); st[a] = float(b) if a == "tempo" and b != "auto" else b
        elif k == "board": s, _, txt = v.partition("="); st.setdefault("boards", {})[s.strip()] = [x.strip() for x in txt.split("|")]
        elif k == "cast": key, L = look(v); st["cast"][key] = L
        elif k == "snap": cur = {"who": "n", "snap": True, "text": v}; st["lines"].append(cur)
        elif k == "poll":
            p = [x.strip() for x in v.split("|")]; st["poll"] = {"q": [p[0], p[1]], "a": p[2].removeprefix("A:").strip(), "b": p[3].removeprefix("B:").strip()}
        elif k == "chose":                         # chose: <action> | <other option> | Q line 1 | Q line 2  (the owner, 2026-12-09: every story opens "You guys chose: <action>.")
            p = [x.strip() for x in v.split("|")]; cap = lambda x: x[0].upper() + x[1:]
            st["prev"] = {"q": [p[2], p[3]] if len(p) > 3 else ["WHAT WOULD", "YOU DO?"], "a": cap(p[0]), "b": cap(p[1]), "pick": "a"}
            st["opener_line"] = f"You guys chose: {p[0].rstrip('.')}."
        elif k == "n" or k in st["cast"]: cur = {"who": k, "text": v}; st["lines"].append(cur)
        else: raise SystemExit(f"unknown key {k!r} in {st.get('id')}")
    if "prev" in st: st["lines"].insert(0, {"who": "n", "opener": True, "text": st["opener_line"]})
    for L in st["lines"]:
        n = len(L["text"].split())
        for s in L.get("shots", []): assert s.get("w", 0) < n, f"{st['id']}: shot @{s.get('w')} past the end of: {L['text']}"
    assert any(L.get("snap") for L in st["lines"]), st["id"]
    return st


def main():
    text = open(sys.argv[1]).read()
    for block in [b for b in re.split(r"^---\s*$", text, flags=re.M) if b.strip()]:
        st = parse(block); D = f"{HERE}/{st['id']}"; os.makedirs(D, exist_ok=True); p = f"{D}/story.json"
        if os.path.exists(f"{D}/words-take-n.json"):        # the take exists: its text must not change
            took = json.load(open(f"{D}/words-take-n.json"))["text"]; now = "\n\n".join(L["text"] for L in st["lines"] if L["who"] == "n")
            assert took == now, f"{st['id']}: the narrator text changed after the take was made"
        json.dump(st, open(p, "w"), indent=1, ensure_ascii=False)
        nc = sum(len(L["text"]) for L in st["lines"] if L["who"] == "n"); cc = sum(len(L["text"]) for L in st["lines"] if L["who"] != "n")
        print(f"{st['id']:28} narrator {nc:3} + character {cc:2} characters, {sum(len(L.get('shots', [])) for L in st['lines'])} shots")


if __name__ == "__main__":
    main()
