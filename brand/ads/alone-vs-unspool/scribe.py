# ElevenLabs scribe_v1 transcript of the final mp4's audio -> scribe-final.json (speech-to-text; no TTS characters).
# The key is a network secret for api.elevenlabs.io: the proxy swaps the "placeholder" header for it (never put a key here).
import json, os, ssl, subprocess, sys, uuid, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); mp4 = sys.argv[1]
audio = subprocess.run(["ffmpeg", "-v", "error", "-i", mp4, "-vn", "-ac", "1", "-ar", "16000", "-f", "mp3", "-"], capture_output=True, check=True).stdout
b = uuid.uuid4().hex; body = (f"--{b}\r\nContent-Disposition: form-data; name=\"model_id\"\r\n\r\nscribe_v1\r\n--{b}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"a.mp3\"\r\nContent-Type: audio/mpeg\r\n\r\n").encode() + audio + f"\r\n--{b}--\r\n".encode()
req = urllib.request.Request("https://api.elevenlabs.io/v1/speech-to-text", data=body, headers={"xi-api-key": "placeholder", "Content-Type": f"multipart/form-data; boundary={b}"})
with urllib.request.urlopen(req, context=ssl.create_default_context(cafile=os.environ.get("SSL_CERT_FILE")), timeout=180) as r: res = json.loads(r.read())
json.dump(res, open(os.path.join(HERE, "scribe-final.json"), "w"), indent=1); print(res["text"])
