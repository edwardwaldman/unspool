# Contact sheets of a trends file's source videos, to check by eye whether each trend is animated or live-action
# (the owner, 2026-12-06: only animated formats become new ads). Per video: the cover plus YouTube's auto frames at
# about 25/50/75% (hq1-3), numbered as `tag-research.mjs classify --looks` expects.
#   python3 -I scripts/social/trend-sheets.py social/trends/<file>.json <out dir>
import json, sys, os, io, urllib.request
from PIL import Image, ImageDraw, ImageFont
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
t = json.load(open(src))
font = ImageFont.truetype(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../brand/fonts/InstrumentSans-600.ttf"), 16)
def get(url):
    try:
        with urllib.request.urlopen(url, timeout=20) as r:
            return Image.open(io.BytesIO(r.read())).convert("RGB")
    except Exception:
        return None
def crop(im):  # Shorts thumbnails are letterboxed 4:3; keep the middle vertical strip
    w, h = im.size; cw = int(h * 9 / 16)
    return im.crop(((w - cw) // 2, 0, (w - cw) // 2 + cw, h)).resize((135, 240))
index = {}
for tr in t["trends"]:
    vids = [s for s in tr.get("sources", []) if "youtube.com/shorts/" in s["url"]]
    if not vids: continue
    rows = []
    for i, s in enumerate(vids):
        vid = s["url"].rsplit("/", 1)[-1]
        ims = [get(f"https://i.ytimg.com/vi/{vid}/{n}.jpg") for n in ("hqdefault", "hq1", "hq2", "hq3")]
        rows.append((i + 1, s, [crop(x) if x else Image.new("RGB", (135, 240), "gray") for x in ims]))
    for part in range(0, len(rows), 6):  # 6 videos per sheet, so the frames stay readable
        chunk = rows[part:part + 6]
        sheet = Image.new("RGB", (4 * 135 + 360, len(chunk) * 244), "white")
        d = ImageDraw.Draw(sheet)
        for r, (i, s, ims) in enumerate(chunk):
            for c, im in enumerate(ims): sheet.paste(im, (c * 135, r * 244))
            txt = f"{tr['key']} #{i}\n{s['views']:,} views\n{s['channel'][:30]}\n{s['title'][:34]}\n{s['title'][34:68]}"
            d.multiline_text((4 * 135 + 8, r * 244 + 8), txt, fill="black", font=font, spacing=4)
            index[f"{tr['key']}#{i}"] = s["url"]
        sheet.save(f"{out}/{tr['key']}-{part // 6 + 1}.jpg", quality=80)
    print(tr["key"], len(rows))
json.dump(index, open(f"{out}/index.json", "w"), indent=1)
