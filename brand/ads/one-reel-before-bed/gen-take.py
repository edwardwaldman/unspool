# One ElevenLabs take per voice (brand/ads/README.md rule 6) with word times, for One Reel Before Bed.
# Same as the-text-part-4/gen-take.py, but the text is the speaker's lines from script.json, in order, as one text
# (lines separated by a blank line so each line ends on a pause the build can cut in).
# Never generates a take twice: if the files exist it stops (each generation spends credits).
#   brand/ads/tools/.venv/bin/python gen-take.py me      -> voice-take-me.mp3,  words-take-me.json
#   brand/ads/tools/.venv/bin/python gen-take.py mia     -> voice-take-mia.mp3, words-take-mia.json
# The key is a network secret for api.elevenlabs.io (the proxy adds it); it is never printed or stored here.
import base64, json, os, ssl, sys, urllib.request
from datetime import datetime, timezone
HERE = os.path.dirname(os.path.abspath(__file__))
name = sys.argv[1]
S = json.load(open(os.path.join(HERE, "script.json")))
vid, vname = S["voices"][name]["voice_id"], S["voices"][name]["voice_name"]
lines = [t for who, t in S["lines"] if who == name]
text = "\n\n".join(lines)
take, wj = os.path.join(HERE, f"voice-take-{name}.mp3"), os.path.join(HERE, f"words-take-{name}.json")
if os.path.exists(take) or os.path.exists(wj): raise SystemExit(f"{take} already exists: not generating it twice")
body = {"text": text, "model_id": "eleven_v4", "voice_settings": {"stability": 0.5, "similarity_boost": 0.8, "style": 0.3}}
req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{vid}/with-timestamps?output_format=mp3_44100_128", data=json.dumps(body).encode(),
                             headers={"xi-api-key": os.environ.get("ELEVENLABS_API_KEY", "placeholder-the-proxy-adds-the-real-key"), "Content-Type": "application/json"})
with urllib.request.urlopen(req, context=ssl.create_default_context(cafile=os.environ.get("SSL_CERT_FILE")), timeout=300) as r: res = json.loads(r.read())
open(take, "wb").write(base64.b64decode(res["audio_base64"]))
al = res["alignment"]; words, cur = [], None
for c, s, e in zip(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]):
    if c.isspace():
        if cur: words.append(cur); cur = None
        continue
    if cur is None: cur = {"text": c, "start": s, "end": e, "type": "word"}
    else: cur["text"] += c; cur["end"] = e
if cur: words.append(cur)
json.dump({"source": "ElevenLabs eleven_v4 alignment (word times returned with the take)", "speaker": name, "voice_id": vid, "voice_name": vname, "model": "eleven_v4",
           "characters": len(text), "lines": lines, "made_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "text": text, "words": words}, open(wj, "w"), indent=1)
print(f"take ({name}): {len(text)} characters, {len(words)} words, {words[-1]['end']:.2f}s")
