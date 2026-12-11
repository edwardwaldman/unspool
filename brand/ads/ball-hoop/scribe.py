# ElevenLabs scribe_v1 transcript of an audio/video file (speech-to-text; the proxy swaps the "placeholder" key, none stored here).
#   brand/ads/tools/.venv/bin/python scribe.py <in file> <out json>
import json, os, ssl, sys, uuid, urllib.request
src, out = sys.argv[1:3]; b = uuid.uuid4().hex
body = (f"--{b}\r\nContent-Disposition: form-data; name=\"model_id\"\r\n\r\nscribe_v1\r\n--{b}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{os.path.basename(src)}\"\r\n"
        "Content-Type: application/octet-stream\r\n\r\n").encode() + open(src, "rb").read() + f"\r\n--{b}--\r\n".encode()
req = urllib.request.Request("https://api.elevenlabs.io/v1/speech-to-text", data=body, headers={"xi-api-key": "placeholder", "Content-Type": f"multipart/form-data; boundary={b}"})
with urllib.request.urlopen(req, context=ssl.create_default_context(cafile=os.environ.get("SSL_CERT_FILE")), timeout=180) as r: res = json.loads(r.read())
t = res.get("text", ""); low = t.lower()
res["says_snap_line"] = "unspool" in low and "take a picture of your notes" in low
json.dump(res, open(out, "w"), indent=1); print(t); print("says_snap_line:", res["says_snap_line"])
