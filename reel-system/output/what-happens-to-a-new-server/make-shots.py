#!/usr/bin/env python3
# Writes shots.json for what-happens-to-a-new-server (owner reference #7, "Recreate this": the reference sets the quality
# bar, shot types and pacing only; this plan is our own). One world, one continuous camera (remotion/lib/studio/server.tsx):
# the server and a stopwatch -> the auth log -> pull far out over the IPv4 map and its scan -> across to the
# certificate log -> the web folder and its .env -> up onto the lid (the container) -> down to the ports, the firewall
# and the nat pipe -> the fixes -> back to frame 0. Every move lands on its caption word, a slow drift between landings,
# and the "Highlighting a part" rule (rules/visuals.md): one colour per part (server.tsx HL), the caption box in that
# colour, the part lights on its word, a three-line callout.
# Run: python3 output/what-happens-to-a-new-server/make-shots.py   (from reel-system/). Word indices: words.json.
import json, os, subprocess
D = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(os.path.join(D, "words.json")))
def t(i): return round(W[i]["start"], 3)
def te(i): return round(W[i]["end"], 3)
def b(i, action, **kw): return {"word_index": i, "word": W[i]["word"], "action": action, **kw}

HL = {"watch": "#FFB238", "ssh": "#FF6B6B", "map": "#3FE0C8", "log": "#8FD3FF", "env": "#FF9F43", "docker": "#4C8DFF", "coin": "#F5C542", "wall": "#FF7A3D", "key": "#34D399"}
SV = {"x": 230, "y": 560, "w": 620, "d": 600, "h": 120}
FY = SV["y"] + SV["d"]                 # front face y
def port(i): return [SV["x"] + 300 + i * 62 + 22, FY + 1, 48]
WATCH = [1010, 1240]
LOG = [-620, 980]
WEB = [170, 1330]
HOME = [910, 1330]
HOMECELL = [540, 900]
SVC = [SV["x"] + SV["w"] / 2, SV["y"] + SV["d"] / 2]

def K(at, dur=None, **p):
    k = {"t": round(at, 3), **p}
    if dur: k["dur"] = dur
    return k
HOOK = dict(fx=840, fy=1010, s=0.94, rx=60, rz=-14, drift=0.012, spin=0.35)
keys = [
  K(0, **HOOK),
  K(t(6) + 0.1, 0.95, fx=SVC[0], fy=SVC[1], s=0.03, rx=40, rz=-14, drift=0.004, spin=0.2),        # "strangers" -> "secret": pull out to the globe
  K(t(12), 1.0, fx=WATCH[0] - 30, fy=WATCH[1] - 10, s=2.05, rx=74, rz=-6, drift=0.012, spin=0.25),  # "52": onto the stopwatch
  K(t(16), 1.0, fx=560, fy=820, s=1.32, rx=70, rz=6, drift=0.012, spin=-0.3),                     # "13": the port and the auth log
  K(t(17) + 0.4, 0.7, fx=port(0)[0] + 50, fy=FY - 10, s=2.7, rx=82, rz=4, drift=0.008, spin=-0.15),   # "login": macro on the ports, eye level
  K(t(22), 1.0, fx=540, fy=900, s=0.62, rx=46, rz=-8, drift=0.01, spin=0.3),                       # "IPv4": up and out
  K(t(26), 1.0, fx=540, fy=900, s=0.27, rx=36, rz=-14, drift=0.012, spin=0.4),                     # "billion": the whole map
  K(t(31), 0.8, fx=540, fy=900, s=0.25, rx=30, rz=-20, drift=0.01, spin=0.5),                      # "sweeps"
  K(t(42), 1.1, fx=LOG[0], fy=LOG[1], s=1.5, rx=86, rz=0, drift=0.006, spin=0.1),                # "certificate": the log, face on, frame-filling
  K(t(47), 0.7, fx=LOG[0] + 20, fy=LOG[1], s=1.6, rx=87, rz=-2, drift=0.006, spin=0.1),          # "log."
  K(t(51) + 0.2, 0.6, fx=port(2)[0] + 60, fy=FY - 20, s=2.2, rx=78, rz=10, drift=0.01, spin=0.2),          # "First": macro on port 443, the bot arrives
  K(t(57), 1.0, fx=WEB[0] + 60, fy=WEB[1] - 20, s=1.28, rx=72, rz=-4, drift=0.012, spin=0.2),      # "They": the web folder
  K(t(62), 0.7, fx=WEB[0] + 120, fy=WEB[1] + 60, s=1.3, rx=68, rz=-2, drift=0.01, spin=0.2),       # "file:": the .env opens
  K(t(69), 1.0, fx=SV["x"] + 430, fy=SV["y"] + 200, s=1.6, rx=60, rz=-12, drift=0.012, spin=0.3),  # "Docker": the lid
  K(t(75), 1.0, fx=700, fy=1330, s=0.84, rx=58, rz=6, drift=0.01, spin=0.25),                    # "Docker's": ports, wall, pipe
  K(t(79), 0.8, fx=760, fy=1300, s=0.95, rx=60, rz=10, drift=0.01, spin=0.2),                     # "skip"
  K(t(84), 1.0, fx=port(0)[0] + 70, fy=FY + 20, s=1.9, rx=74, rz=8, drift=0.01, spin=-0.2),         # "SSH": the key into port 22
  K(t(88), 0.9, fx=540, fy=SV["y"] - 40, s=1.2, rx=84, rz=0, drift=0.008, spin=0.12),            # "Deny": the terminal, face on
  K(t(90), 0.6, fx=560, fy=1180, s=0.96, rx=62, rz=-8, drift=0.012, spin=0.2),                     # "default.": down to the solid wall
  K(t(94), 0.6, fx=port(2)[0], fy=FY + 10, s=1.9, rx=80, rz=-6, drift=0.008, spin=0.15),         # "ports": macro, two open, the rest capped
  K(t(97), 0.9, fx=540, fy=1300, s=0.92, rx=70, rz=0, drift=0.01, spin=0.15),                      # "Keep": both folders
  K(t(104) + 0.3, 0.3, **HOOK),                                                                    # (under the CTA) back to frame 0
  K(t(115), 0.1, **HOOK),
]
def E(at, name, to, dur=0.5): return {"t": round(at, 3), "name": name, "to": to, "dur": dur}
R = t(104) + 0.35   # under the CTA: reset the world for the loop
ev = [
  # the globe (hook): pull out on "strangers", arcs fly in, dive back to the stopwatch for "52"
  E(t(3) - 0.05, "camDy", -230, 1.0), E(t(3) + 0.2, "globe", 1, 0.45), E(t(12) - 0.85, "globe", 0, 0.35), E(t(12) - 1.0, "camDy", 0, 1.0),
  # big face-on log, then back to the usual height; the terminal face-on on "Deny"
  E(t(42) - 1.1, "camDy", 330, 1.1), E(t(51) - 0.4, "camDy", 0, 0.6),
  E(t(88) - 0.9, "camDy", 230, 0.9), E(t(90) - 0.6, "camDy", 0, 0.6),
  E(t(14), "term", 1, 0.5), E(t(21), "watch", 0, 0.5), E(t(21), "term", 0, 0.5), E(t(88) - 0.3, "term", 1, 0.5),
  E(t(68), "web", 0, 0.5), E(t(68), "req", 0, 0.5), E(t(97) - 0.2, "web", 1, 0.5), E(t(97) - 0.2, "req", 1, 0.5),
  E(t(83) - 0.2, "wall", 0, 0.4), E(t(97) - 0.2, "wall", 0, 0.4), E(t(83) - 0.2, "pipe", 0, 0.4), E(t(83) - 0.2, "box", 0, 0.4),
  E(t(22), "map", 1, 0.8), E(t(22), "mapLit", 1, 1.6), E(t(31), "scan", 1, t(37) + 0.4 - t(31)),
  E(t(38), "map", 0, 1.2), E(t(38), "log", 1, 0.8), E(t(42) - 0.2, "cert", 1, 0.8), E(t(47), "add", 1, 0.4),
  E(t(48), "read", 1, 0.4), E(t(57), "read", 0, 0.5),
  E(t(57), "web", 1, 0.6), E(t(57), "req", 1, 0.5), E(t(61), "envIn", 1, 0.3), E(t(61), "envHot", 1, 0.3),
  E(t(62), "envOpen", 1, 0.4), E(t(63), "hiP", 1, 0.3), E(t(65), "hiK", 1, 0.3), E(t(67), "envOpen", 0, 0.4),
  E(t(68), "box", 1, 0.5), E(t(69), "boxLift", 1, 0.7), E(t(72), "coins", 1, 0.9),
  E(t(75), "wall", 1, 0.8), E(t(76), "pipe", 1, 0.6), E(t(75), "coins", 0, 0.4), E(t(75), "boxLift", 0, 0.6),
  E(t(84), "key", 1, 0.6),
  E(t(90) - 0.4, "wall", 1, 0.4), E(t(90) - 0.4, "solid", 1, 0.3), E(t(88), "key", 0, 0.4), E(t(91), "solid", 0.05, 0.4),
  E(t(97), "home", 1, 0.5), E(t(99), "moveEnv", 1, 0.6),
]
for n in ["term", "log", "web", "req", "envIn", "envHot", "hiP", "hiK", "wall", "solid", "key", "home", "moveEnv", "add", "cert"]:
    ev.append(E(R, n, 0, 0.05))
ev.append(E(R, "watch", 1, 0.05))
ev.sort(key=lambda e: e["t"])

# port states: 0 off, 1 green, 2 red (attacked), 3 capped (closed), 4 blue (published by Docker)
ports = [{"t": 0, "i": 0, "s": 1}, {"t": 0, "i": 1, "s": 1}, {"t": 0, "i": 2, "s": 1},
         {"t": t(13), "i": 0, "s": 2},
         {"t": t(70), "i": 3, "s": 2}, {"t": t(76), "i": 4, "s": 4},
         {"t": t(85), "i": 0, "s": 1},
         {"t": t(92), "i": 1, "s": 3}, {"t": t(92) + 0.12, "i": 3, "s": 3}, {"t": t(92) + 0.24, "i": 4, "s": 3},
         {"t": R, "i": 0, "s": 1}, {"t": R, "i": 1, "s": 1}, {"t": R, "i": 3, "s": 0}, {"t": R, "i": 4, "s": 0}]

# the auth log: failed logins (time-lapse; documentation IPs only), then the fixes typed in
IPS = ["203.0.113.41", "198.51.100.23", "203.0.113.7", "192.0.2.199", "198.51.100.88", "203.0.113.150", "198.51.100.5", "203.0.113.66"]
USERS = ["root", "admin", "ubuntu", "root", "test", "pi", "root", "postgres", "oracle", "root", "user", "git"]
term = [{"t": t(14) + 0.1, "text": "sshd[812]: Server listening on 0.0.0.0 port 22", "col": "#7F8A99"}]
tt, k = t(14) + 0.35, 0
while tt < t(21):
    term.append({"t": round(tt, 3), "text": f"Failed password for {USERS[k % len(USERS)]} from {IPS[k % len(IPS)]}", "col": "#FF8A8A"})
    tt += 0.19; k += 1
term += [{"t": t(84), "text": "$ ssh-keygen -t ed25519", "col": "#C6F135"},
         {"t": t(87), "text": "Permission denied (publickey)", "col": "#9AA3B0"},
         {"t": t(87) + 0.25, "text": "Permission denied (publickey)", "col": "#9AA3B0"},
         {"t": t(88), "text": "$ sudo ufw default deny incoming", "col": "#C6F135"},
         {"t": t(91), "text": "$ sudo ufw allow 22 && sudo ufw allow 443", "col": "#C6F135"},
         {"t": t(95), "text": "$ nmap 192.0.2.74   22/tcp open  443/tcp open", "col": "#C6F135"}]
term.sort(key=lambda x: x["t"])
env = [{"t": t(58), "text": '203.0.113.9  "GET /.env HTTP/1.1" 200', "col": "#FFB27A"},
       {"t": t(103), "text": '203.0.113.9  "GET /.env HTTP/1.1" 404', "col": "#9FE8C0"}]

# packets (screen-space dots between world points)
def FL(t0, t1, frm, to, **kw): return {"t0": round(t0, 3), "t1": round(t1, 3), "from": frm, "to": to, **kw}
P22 = port(0)
flights = [
  FL(t(13) - 0.75, t(13) - 0.75, [1300, 1900, 80], P22, n=1, dur=0.75, col="#FF4D4D", arc=40, port=0),    # "seconds": the first knock
  FL(t(14) + 0.2, t(21) - 0.2, [1400, 2000, 60], P22, n=16, dur=0.6, col="#FF6B6B", spread=50, arc=30, port=0),
  FL(t(48), t(50), [-1400, 300, 400], [LOG[0], LOG[1], 90], n=6, dur=0.6, col="#FF6B6B", spread=60, r=6),  # bots reading the log
  FL(t(51) + 0.05, t(51) + 0.05, [LOG[0] + 200, LOG[1], 400], [port(2)[0], FY, 50], n=1, dur=0.9, col="#FF4D4D", arc=260, label="bot", port=2),
  FL(t(68), t(70), [1500, 1500, 300], [SV["x"] + 430, SV["y"] + 290, 240], n=3, dur=0.6, col="#FF6B6B", arc=60, spread=40),
  FL(t(77), t(83), [700, 2000, 60], [700, 1300, 60], n=12, dur=0.55, col="#FF6B6B", bounce=True, spread=80),
  FL(t(88), t(96), [600, 2000, 60], [600, 1300, 60], n=14, dur=0.55, col="#FF6B6B", bounce=True, spread=90),
]
marks = [{"t0": t(85), "t1": t(87) - 0.1, "kind": "check", "at": [P22[0] + 40, FY + 30, 170], "size": 88},
         {"t0": t(87), "t1": t(88) - 0.1, "kind": "cross", "at": [SV["x"] + 140, SV["y"] - 40, 220], "size": 88},
         {"t0": t(103), "t1": t(104) - 0.05, "kind": "check", "at": [HOME[0], HOME[1], 300], "size": 84}]
def LB(a, b_, name, model, role, at, tm=None, tr=None, col=None, side=-1, ly=None):
    d = {"t0": round(a, 3), "t1": round(b_, 3), "name": name, "model": model, "role": role, "at": at, "side": side}
    if ly is not None: d["ly"] = ly
    if tm is not None: d["tm"] = round(tm, 3)
    if tr is not None: d["tr"] = round(tr, 3)
    if col: d["col"] = col
    return d
labels = [
  LB(t(17), t(21) - 0.2, "PORT 22 · SSH", "remote login", "the door they knock on", [P22[0], FY, 70], tm=t(17) + 0.3, tr=t(18) + 0.2, col=HL["ssh"], side=1),
  LB(t(23), t(28) - 0.2, "IPv4 SPACE", "2^32 addresses", "your server: one dot", [HOMECELL[0], HOMECELL[1], 0], tm=t(24), tr=t(27), col=HL["map"], side=1),
  LB(t(61), t(67) - 0.3, ".ENV FILE", "app settings", "secrets in plain text", [WEB[0] + 120, WEB[1] + 160, 20], tm=t(62), tr=t(63), col=HL["env"], side=-1, ly=1130),
  LB(t(69), t(74) - 0.2, "DOCKER API · 2375", "no login by default", "runs any container", [SV["x"] + 430, SV["y"] + 290, 260], tm=t(70), tr=t(71), col=HL["docker"], side=-1),
  LB(t(81), t(83) + 0.3, "UFW FIREWALL", "filters INPUT", "Docker routes round it", [380, 1290, 200], tm=t(81) + 0.3, tr=t(82), col=HL["wall"], side=-1),
  LB(t(85), t(87) - 0.1, "SSH KEY", "ed25519 key pair", "no password to guess", [P22[0] + 60, FY + 40, 60], tm=t(85) + 0.2, tr=t(86), col=HL["key"], side=1),
]
readouts = [
  {"t0": t(25), "t1": t(31) - 0.2, "kind": "count", "to": 4294967296, "run": 0.5, "label": "IPv4 ADDRESSES", "sub": "2^32", "x": 110, "y": 1150, "col": "#F5B942"},
  {"t0": t(31), "t1": t(38) - 0.1, "kind": "clock", "to": 44 * 60 + 59, "run": t(37) + 0.4 - t(31), "label": "ONE SCANNER, ONE MACHINE", "sub": "whole IPv4 space, gigabit link", "x": 110, "y": 1150, "col": "#F5B942"},
]
clock = [{"t": 0, "v": 0, "run": True}, {"t": t(12), "v": 52, "dur": 1.0}, {"t": R, "v": 0, "run": True}]
# the globe: our server is a pin (documentation IP, generic region); arcs are illustrative great circles from scattered
# points, a few at first, then a flood (no real origins or counts)
import random
random.seed(52)
garcs, tt = [], t(3) + 0.25
while tt < t(10) + 0.25:
    flood = tt > t(7)
    while True:
        lat = random.uniform(-48, 68); lon = random.uniform(-180, 180)
        if abs(lat - 53.3) + abs(((lon + 6.3 + 180) % 360) - 180) > 30: break
    garcs.append({"t": round(tt, 3), "lat": round(lat, 1), "lon": round(lon, 1), "dur": round(random.uniform(0.75, 1.1), 2)})
    tt += random.uniform(0.018, 0.035) if flood else random.uniform(0.22, 0.34)
GLOBE = {"pin": {"lat": 53.3, "lon": -6.3, "label": "192.0.2.74", "sub": "srv-01 · eu-west"}, "arcs": garcs, "spin": 8, "tilt": 16}
J = {"globe": GLOBE, "keys": keys, "ev": ev, "ports": ports, "term": term, "env": env, "flights": flights, "marks": marks, "labels": labels, "readouts": readouts, "clock": clock}
JP = {"setup": "server", "server": J, "cy": 1000}
evs = {e["name"] for e in ev}

def S(id_, wi, line, camera="join", **kw):
    s = {"id": id_, "type": "studio", "word_index": wi, "camera": camera, "line": line, "props": JP, "beats": []}
    s.update(kw)
    return s
spec = lambda value, unit, sub, **kw: {"type": "spec", "value": value, "unit": unit, "sub": sub, "x": 110, "y": 1180, "count": False, "fixed": True, **kw}
shots = [
  S("s1", 0, "How fast do strangers find a secret server?", camera="punch", key=True, beats=[b(1, "tick"), b(3, "strangers"), b(6, "land")]),
  S("s2", 8, "In one honeypot study, 52 seconds.", source="Sophos, 2019", overlays=[spec("52", "s", "> first attack on a new honeypot (fastest of 10)")],
    beats=[b(10, "land"), b(12, "show:0", sfx="pop"), b(13, "knock")]),
  S("s3", 14, "Then about 13 login tries a minute.", source="Sophos, 2019", overlays=[spec("13", "/ min", "> SSH login tries per server (avg)")],
    beats=[b(14, "term"), b(16, "show:0", sfx="pop"), b(17, "land")]),
  S("s4", 21, "How? IPv4 has only 4.3 billion addresses.", source="RFC 791", sfx="whoosh", key=True, beats=[b(22, "map"), b(25, "count"), b(26, "land")]),
  S("s5", 28, "A free scanner sweeps them all in under 45 minutes.", source="ZMap, 2013", beats=[b(31, "scan", sfx="pop"), b(33, "scan"), b(36, "land")]),
  S("s6", 38, "Got a domain? Its certificate goes in a public log.", source="RFC 6962", sfx="whoosh", beats=[b(40, "log"), b(42, "cert"), b(47, "add")]),
  S("s7", 48, "Bots watch it. First visit: about 6 minutes later.", source="Kondracki 2022", overlays=[spec("~6", "min", "> first visit after the certificate (avg)")],
    beats=[b(48, "read"), b(51, "land"), b(52, "visit"), b(54, "show:0", sfx="pop")]),
  S("s8", 57, "They ask for your .env file: passwords and API keys.", source="SANS ISC, CISA", sfx="whoosh", beats=[b(58, "req"), b(61, "env"), b(62, "open"), b(63, "hi"), b(66, "hi")]),
  S("s9", 67, "An open Docker API? Mostly crypto miners.", source="Unit 42, 2021", overlays=[spec("75%+", "", "> attacks on an open Docker API: crypto mining")],
    beats=[b(68, "box"), b(69, "lift"), b(71, "show:0", sfx="pop"), b(72, "coins")]),
  S("s10", 74, "And Docker's published ports can skip your UFW firewall.", source="Docker docs", sfx="whoosh", key=True,
    beats=[b(75, "wall"), b(76, "pipe"), b(79, "skip"), b(81, "land")]),
  S("s11", 83, "Use SSH keys, not passwords.", source="Ubuntu docs", beats=[b(84, "key"), b(85, "check", sfx="pop"), b(87, "cross")]),
  S("s12", 88, "Deny by default. Open only the ports you need.", source="Ubuntu docs", beats=[b(88, "land"), b(90, "solid"), b(92, "close"), b(96, "nmap")]),
  S("s13", 97, "Keep .env out of your web folder.", beats=[b(97, "home"), b(99, "move"), b(103, "check")]),
]
REFSET = ["Rack server (2U, generic)", "Network ports (RJ45 sockets)"]
REFS = {
  "s1": REFSET + ["Stopwatch"], "s2": REFSET + ["Stopwatch"], "s3": REFSET + ["Terminal window (generic)", "Spool (house mascot)"],
  "s4": REFSET + ["IPv4 address map (Hilbert order)"], "s5": REFSET + ["IPv4 address map (Hilbert order)"],
  "s6": REFSET + ["Certificate Transparency log", "TLS certificate and padlock"], "s7": REFSET + ["Certificate Transparency log", "Terminal window (generic)"],
  "s8": REFSET + ["File folder", "Terminal window (generic)", ".env file"], "s9": REFSET + ["Shipping container", "Gold coin"],
  "s10": REFSET + ["Firewall brick wall", "Shipping container", "Pipe (nat route)"], "s11": REFSET + ["Key", "Terminal window (generic)"],
  "s12": REFSET + ["Firewall brick wall", "Terminal window (generic)"], "s13": REFSET + ["File folder", "Terminal window (generic)", ".env file"],
  "s14": ["Phone (Unspool CTA)", "Notes page (CTA photo)", "Spool (house mascot)"], "s15": REFSET + ["Stopwatch"],
}
cta = {"id": "s14", "type": "unspool", "word_index": 104, "camera": "slide-up", "line": "Snap your notes, and Unspool turns them into reels and quizzes.", "mascot_ok": True,
  "props": {"x": 540, "y": 1010, "scale": 1.2, "phone": {"w": 400, "h": 820, "app": "Unspool", "subtitle": "Computing · Ch. 4", "snap": True, "sketch": "server",
    "notes": ["New server = found", "in minutes. Keys,", "default deny, no .env"],
    "reel": {"label": "REEL · 0:44", "caption": "Who finds a new server?", "art": "server"},
    "quizLabel": "QUIZ · 1 OF 5", "quiz": {"lines": ["Why can a Docker port", "skip UFW?"], "options": ["Docker turns UFW off", "It is routed in the nat table", "Port 8080 is always open"], "correct": 1}}},
  "beats": [b(104, "ui:1"), b(108, "ui:2"), b(113, "ui:3"), {**b(114, "ui:4"), "at": 0.7}]}
shots.append(cta)
shots.append(S("s15", 115, "Still think your server's a secret?", camera="punch", beats=[b(116, "land"), b(118, "land")]))
for s_ in shots: s_["refs"] = REFS[s_["id"]]

def m(i, pose, **kw): return {"word_index": i, "word": W[i]["word"], "pose": pose, **kw}
mascot = [m(0, "off"), m(8, "point"), m(12, "shrug"), m(16, "hold", prop="stopwatch"), m(21, "think"), m(25, "open-palm"), m(31, "point"),
          m(36, "lean"), m(40, "point"), m(42, "point-up"), m(48, "shrug"), m(51, "point"), m(54, "open-palm"), m(57, "think"), m(61, "facepalm"),
          m(65, "stop"), m(69, "point-up"), m(72, "shrug"), m(75, "point"), m(79, "facepalm"), m(83, "point"), m(85, "thumbs-up"), m(87, "stop"),
          m(88, "stop"), m(91, "point"), m(96, "thumbs-up"), m(97, "point"), m(103, "thumbs-up"), m(104, "point"), m(108, "wave"), m(115, "point")]

keys_ = [3, 12, 16, 22, 36, 42, 54, 61, 69, 72, 81, 84, 88, 102, 108]
out = {"fps": 30, "style": "rules/style-studio-black.json", "hook_payload_index": 3, "caption_keys": keys_,
       "caption_colors": {"3": HL["ssh"], "12": HL["watch"], "16": HL["ssh"], "22": HL["map"], "42": HL["log"], "61": HL["env"], "69": HL["docker"], "72": HL["coin"],
                          "81": HL["wall"], "84": HL["key"], "88": HL["wall"], "102": HL["env"]},
       "shots": shots, "mascot": mascot}
json.dump(out, open(os.path.join(D, "shots.json"), "w"), indent=1, ensure_ascii=False)
subprocess.run(["node", "--input-type=module", "-e", """
import fs from 'fs'; import { resolveShots } from '../../pipeline/lib/timeline.mjs';
const f = JSON.parse(fs.readFileSync('shots.json')); const w = JSON.parse(fs.readFileSync('words.json'));
const { shots, problems } = resolveShots(f, w.words || w); problems.forEach(p => console.warn(p));
fs.writeFileSync('shots.json', JSON.stringify(shots, null, 1));"""], cwd=D, check=True)
print("shots:", len(shots), "mascot cues:", len(mascot))
