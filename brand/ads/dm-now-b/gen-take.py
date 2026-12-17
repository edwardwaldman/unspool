# One ElevenLabs take (brand/ads/README.md rule 6) with word times, for dm-now-b.
# Never generates a take twice: if the files exist it stops (each generation spends credits).
#   brand/ads/tools/.venv/bin/python gen-take.py <name> <voice id> <voice name> "<text>"
# Writes voice-take[-name].mp3 and words-take[-name].json next to this file. The key is a network secret for api.elevenlabs.io: the proxy swaps the "placeholder" header for it (never put a key here).
import base64, json, os, ssl, sys, urllib.request
from datetime import datetime, timezone
HERE = os.path.dirname(os.path.abspath(__file__))
name, vid, vname, text = sys.argv[1:5]
stab = float(sys.argv[5]) if len(sys.argv) > 5 else 0.5   # lower = more expressive (audio tags like [shouting] need it)
suf = "" if name == "main" else f"-{name}"
take, wj = os.path.join(HERE, f"voice-take{suf}.mp3"), os.path.join(HERE, f"words-take{suf}.json")
if os.path.exists(take) or os.path.exists(wj): raise SystemExit(f"{take} already exists: not generating it twice")
body = {"text": text, "model_id": "eleven_v4", "voice_settings": {"stability": stab, "similarity_boost": 0.8, "style": 0.3}}
req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{vid}/with-timestamps?output_format=mp3_44100_128", data=json.dumps(body).encode(),
                             headers={"xi-api-key": "placeholder", "Content-Type": "application/json"})
with urllib.request.urlopen(req, context=ssl.create_default_context(cafile=os.environ.get("SSL_CERT_FILE")), timeout=180) as r: res = json.loads(r.read())
open(take, "wb").write(base64.b64decode(res["audio_base64"]))
al = res["alignment"]; words, cur = [], None
for c, s, e in zip(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]):
    if c.isspace():
        if cur: words.append(cur); cur = None
        continue
    if cur is None: cur = {"text": c, "start": s, "end": e, "type": "word"}
    else: cur["text"] += c; cur["end"] = e
if cur: words.append(cur)
tag, kept = False, []   # audio tags ("[shouting angrily]") are acted, not said: drop their words
for w in words:
    if w["text"].startswith("["): tag = True
    if not tag: kept.append(w)
    if w["text"].endswith("]"): tag = False
words = kept
json.dump({"source": "ElevenLabs eleven_v4 alignment (word times returned with the take)", "speaker": name, "voice_id": vid, "voice_name": vname, "model": "eleven_v4",
           "characters": len(text), "made_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "text": text, "words": words}, open(wj, "w"), indent=1)
print(f"take ({name}): {len(text)} characters, {len(words)} words, {words[-1]['end']:.2f}s")
