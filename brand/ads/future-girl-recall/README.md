# Why Rereading Your Notes Doesn't Stick (future girl, experiment)

A 23.9 s "learn it fast" explainer on the `hypergamy` / `teen-sleep-clock` template, hosted by a 3D character: a question
first, the testing effect taught in four cards with her behind them, "You just learned that in 15 seconds", then snap a
page → reels (ending on a quiz) and unspool.cc. Output: `brand/social/unspool-ad-future-girl-recall.mp4` (safe zone)
and `brand/social/full-frame/unspool-ad-future-girl-recall.mp4`. Experiment: first ad with this character.

3D character: Futuristic Techwear Anime Girl by FERUL (CGTrader). Royalty Free licence (confirmed by the owner).
**The model is not in this repo and must never be** (no .blend, .glb, .gltf, .fbx, .obj or texture files): it lives
outside the repo, `girl_export.py` turns it into a GLB there, and the build copies that GLB into a scratch `web/`
folder outside the repo. Only our code, our reel stills, the voice and the rendered mp4s are committed.

## Fact and source

Roediger, H. L., III, & Karpicke, J. D. (2006). Test-enhanced learning: Taking memory tests improves long-term
retention. *Psychological Science*, 17(3), 249-255. https://doi.org/10.1111/j.1467-9280.2006.01693.x
(full text read on December 6, 2026: https://learninglab.psych.purdue.edu/downloads/2006/2006_Roediger_Karpicke_PsychSci.pdf)

Experiment 1, as the paper reports it:

- 120 Washington University undergraduates (ages 18-24); two short prose passages from a TOEFL prep book, "The Sun"
  (256 words) and "Sea Otters" (275 words), each scored as 30 idea units.
- Students read a passage for 7 minutes, then either restudied it for 7 minutes or took a 7-minute recall test
  ("write down as much of the material from the passage as they could remember"), with no feedback.
- Final recall test 5 minutes, 2 days or 1 week later. Proportion of idea units recalled:
  5 min: restudy 81%, tested 75%. 2 days: tested 68%, restudy 54%. 1 week: tested 56%, restudy 42%.

What the ad says, and only that: students read short passages, then reread them or wrote down everything they could
remember; five minutes later rereading won (81% vs 75%); one week later testing won, 56% to 42%. "So close your notes
and quiz yourself" is the advice that follows from it. On screen: "120 college students · passages on the Sun and on
sea otters", "% of the passage recalled" (the paper's proportion of idea units), and the citation in small type on
both score cards: "Roediger & Karpicke (2006), Psychological Science 17(3), 249-255".

Unspool facts: it turns a photo of a page into short study reels, and every reel ends with a quiz (as the site says:
"quiz in every reel", "Every one ends with a question"). The snapped page and the reel stills are about the Sun (the
Sun is a star, a ball of hot plasma; fusion in its core turns hydrogen into helium; sunlight takes about 8 minutes to
reach Earth).

## Shots

Times are from `web/tl.json` (each shot cuts in 0.12 s before its line starts). Lines 1-5 (the teaching) end at
14.46 s, so "You just learned that in 15 seconds" is true; the word "fifteen" lands about 15.6 s in.

| # | Shot | Time (s) | Voice line | On screen |
|---|------|----------|------------|-----------|
| 1 | hook | 0.15-2.07 | "Why rereading your notes doesn't stick." | Title "Why rereading / doesn't stick" from frame 0. She stands full-body in her T-pose as a cyan hologram on a projector ring, a scan band sweeps down and she solidifies into her real textures, lowers her arms, and the camera pushes into a close-up of her face (held to the end of the line) |
| 2 | setup | 2.23-6.80 | "Students read short passages, then either reread them, or wrote down everything they could remember." | The camera pulls back as the first card rises with her; she stands behind a holographic card: "THE EXPERIMENT", a passage → "Reread" (page and eye) and "Recall test" (a pencil writing), "120 college students · passages on the Sun and on sea otters" |
| 3 | five | 6.90-8.80 | "Five minutes later, rereading won." | "5 MINUTES LATER, % of the passage recalled": Reread 81% (yellow, "✓ WON"), Tested 75%; citation. She turns three-quarters, head tilted to the card |
| 4 | week | 8.90-12.54 | "But one week later, testing won. Fifty-six percent, to forty-two." | "1 WEEK LATER": the same bars fall from 81/75 to 42/56, the colours swap, Tested 56% "✓ WON"; citation. She nods on "testing won" |
| 5 | so | 12.64-14.46 | "So close your notes, and quiz yourself." | "Close your notes" (a notebook), "Quiz yourself" (a flash card flips from ? to ✓); she raises her right hand |
| 6 | learned | 14.66-16.51 | "You just learned that in fifteen seconds." | "You just learned that in 15 seconds.", her face below, a nod |
| 7 | reels | 16.66-19.85 (shot to 20.63) | "Snap a page, and Unspool turns it into reels that end with a quiz." | The product beat: "Snap any page.", the phone camera rises over a printed "The Sun" page, lime viewfinder corners lock, shutter at +0.9 s, white flash, then `doc-to-reels.js` (badge PHOTO, "The Sun") splits into three reels (`light.jpg`, `fusion.jpg`, `quiz.jpg`); on "quiz" the quiz reel comes forward ("What powers the Sun?", A/B, "Tap to answer the quiz ▸"), is tapped, "Every reel ends with a quiz". She peeks in from the bottom right, looking up at the reels |
| 8 | cta + end | 20.75-23.94 | "Try it free, at unspool dot c c." | Lockup, unspool.cc, "First reel free", she waves goodbye |

## How she is posed and shaded

- The asset is a single 474k-vertex mesh in a T-pose with no armature or shape keys. `girl_export.py` (Blender's Python
  module, bpy 5.x, no Blender app needed) relinks her four maps, turns her to face the camera, drops the floor and
  cameras, scales the maps to 2048 px and exports a full-resolution static GLB (27 MB) outside the repo.
- `girl.js` rigs her in the page: ten bones (root, spine, chest, head, and upper arm / forearm / hand per side) at joints
  measured on the mesh, with skin weights computed from vertex positions: the arms by distance along the arm axis past
  the shoulder and inside a tube around it (so hanging hair and the jacket body stay put), the torso by height, and the
  ponytail rides with the head. All bones rest with identity rotation, so poses are plain angles in her own axes.
  Poses: the T-pose only while the hologram boots, then arms relaxed (72° down, slight elbow bend); a raised right hand on
  "quiz yourself" and a wave on the end card; a nod, head turns and slow breathing throughout. She does not lip-sync:
  the narrator is a voiceover.
- Shading: her own textures (base colour, metallic + roughness, normal) on three.js `MeshStandardMaterial` from the
  GLB, lit by a `RoomEnvironment` reflection map, a white key from the front left, a cyan rim from the back right and a
  lime rim from the back left, ACES tone mapping. The only holographic touch is the opening second: a shader injection
  draws everything below a moving scan line as a cyan fresnel hologram with scanlines, plus a projector ring at her feet.
- Teen audience: she wears a cropped jacket and top. Framing keeps it tasteful: full body only in the first second
  (T-pose hologram); the teaching cards cover her from the shoulders down; every close-up stops above the waist.
  A card's top edge is held below her chin, worked out from the current framing (`cTop` in `index.html`), so no card
  ever covers her face, including while the camera pulls back out of the hook's close-up.

## Voice and music

- Voice: ElevenLabs `eleven_v4`, "Teke — Documentary Narrator" (`QlCjkPJUp6HlitA0KpSD`), one generation of the whole
  script (430 credits), `voice-take.mp3` with its word times in `words-take.json`. `edit.py` cuts it into one clip per
  line and shortens two long pauses; `vo.py` (engine `files`, `files_tempo` 1.2) speeds it up 1.2x without changing
  pitch and spaces the lines (`lines.json`). The year is not spoken (it is in the on-screen citation); the domain is
  written "unspool dot c c" in the script so the voice says it right.
- Music (`mix.py`, all synthesized): a hologram boot sweep with digital chirps and a sub hit as she solidifies, then the
  template's 100 bpm minor explainer pulse under the facts and the 92 bpm major outro. Effects: card pops, pencil
  scribble, counter ticks and "won" chimes, a falling sweep as the bars drop, the notebook shutting and the flash card
  flipping, the phone rising, shutter click and flash, the reels splitting, the quiz tap, the CTA chord. The bed ducks
  under the voice; gentle compression, then two-pass loudnorm to about -14 LUFS (-14.3 measured, peak -0.9 dBFS).

## Files

`index.html` (the page), `girl.js` (rig and poses), `girl_export.py` (model → GLB, outside the repo), `edit.py` +
`voice-take.mp3` + `words-take.json` + `lines.json` (voice), `mix.py` (sound), `still.html` + `light.jpg`, `fusion.jpg`,
`quiz.jpg` (the three reel stills). three.js, `doc-to-reels.js`, fonts and the logo are copied in at build time.

## Build

From the repo root. `S` is a folder **outside the repo** holding the asset (`fg.blend`, the decompressed Blender file,
and `tex/` with `FuturisticGirl_01_basecolor/metallic/normal/roughness.jpg`); `PY` is a Python with Blender's `bpy`
module (5.x).

```bash
D=brand/ads/future-girl-recall; S=/path/outside/the/repo/fg; B=$S/build
$PY $D/girl_export.py $S/fg.blend $S/tex $S/girl.glb 1          # once: the GLB stays in $S
# reel stills (only if still.html changes): open still.html?s=light|fusion|quiz at 540x960 in Playwright, save as <s>.jpg
mkdir -p $B/web/three $B/web/jsm/loaders $B/web/jsm/utils $B/web/jsm/environments
cp node_modules/three/build/three.module.js node_modules/three/build/three.core.js $B/web/three/
cp node_modules/three/examples/jsm/loaders/GLTFLoader.js $B/web/jsm/loaders/
cp node_modules/three/examples/jsm/utils/BufferGeometryUtils.js node_modules/three/examples/jsm/utils/SkeletonUtils.js $B/web/jsm/utils/
cp node_modules/three/examples/jsm/environments/RoomEnvironment.js $B/web/jsm/environments/
cp $D/index.html $D/girl.js $D/light.jpg $D/fusion.jpg $D/quiz.jpg brand/ads/shared/doc-to-reels.js \
  brand/fonts/Unbounded-700.ttf brand/fonts/InstrumentSans-600.ttf brand/logo/lockup-horizontal.svg $S/girl.glb $B/web/
cp $D/lines.json $B/
brand/ads/tools/.venv/bin/python $D/edit.py $B                  # vo/<shot>.wav from the one take
brand/ads/tools/.venv/bin/python brand/ads/tools/vo.py $B       # voice.wav + web/tl.json
brand/ads/tools/.venv/bin/python $D/mix.py $B                   # mix.wav
node brand/ads/tools/render.mjs $B 4 30 --own-browser          # frames/ (WebGL through SwiftShader, a browser per worker)
bash brand/ads/tools/encode.sh $B future-girl-recall
rm -rf $B
```
