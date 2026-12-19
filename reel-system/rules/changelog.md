# Rules changelog

Every change to a rules file or the style file goes here, newest first, with the feedback that caused it. The point is that a fix made for one video sticks for every video after it.

Format: `## YYYY-MM-DD - <file(s)>` then what changed and why (quote the feedback).

## 2026-12-13 - visuals.md "Real 3D for objects": three owner decisions (owner, via the coordinator: "3 yes all good")
- (a) Generic, made-up 3D hands may hold or plug the cable and stick (our own model, lib/3d/parts.js `hand`; no real person, no photo). why-usb-3-ports-are-blue: a hand brings the blue plug up to the blue port in the hook and again in the closing question.
- (b) Macro and close-up beats may use the full frame height, with Spool hidden on those beats.
  - The 3D layer is now 1080 x 1920. rig.js `applyPose` takes a view (`base` 1500, principal point `cy`), so the top 1500 px are framed exactly as composed. `frame.full` windows move the subject to the middle, and Layer3D fades the bottom band away inside them.
  - Shots s2, s3, s6, s8 and s10 set `"mascot": false`.
- (c) CC BY-SA images may be used as references only (recorded in refs.md with the licence, never in a frame, never committed). This relaxes the earlier "CC0, CC BY or PD only" for references.

## 2026-12-13 - visuals.md "Real 3D for objects", lib/3d kit, pipeline/render3d.mjs (owner: "Why are some of our elements 2d while there's are 3d like in real look at the difference there's is 3d while ours is 2d trying to look 3d. Look at every frame and learn from it"; "Make it again")
- visuals.md, new section "Real 3D for objects": every physical hero object is a real 3D mesh with PBR materials, real lights, shadows and AO, and a perspective camera. 2D is only for captions, callouts, labels, readouts, tags and diagrams. It lists what made the reference read as 3D (perspective, thickness, materials, key/rim/environment light, contact shadows, depth of field, sub-frame motion blur, glass cutaways), as lessons only.
- New 3D kit, remotion/lib/3d (three.js, rendered headless with SwiftShader):
  - spec.js: USB-A dimensions and contact positions.
  - rig.js: the camera keys and the label projection.
  - materials.js and post.js: PBR materials, the studio environment, lights, sub-frame motion blur, bokeh and tone mapping.
  - parts.js: the USB-A receptacle and plug, a cable with every layer, a PCB with mask, traces, vias, 0402 parts and a QFN, the laptop base with its port panel, a phone, a swatch card, a paper page and a desk.
  - page.html, scenes/usb-ports.js and Layer3D.tsx.
  - Studio setup `usb3d`.
- pipeline/render3d.mjs renders the 3D layer. stages/render.mjs and preview.mjs serve `render/public` (3D frames plus assets) as Remotion's public dir.
- why-usb-3-ports-are-blue remade in real 3D: same script, voice take, words.json timing, facts, captions and CTA.
- Lessons kept:
  - Changing `material.transparent` needs `needsUpdate`, or the fade does nothing.
  - Accumulate motion-blur sub-frames with One/One blending at 1/n; additive blending multiplies by alpha and gives black frames.
  - A camera-mounted point light blows out anything near the lens; use a directional headlight from above the camera.
  - Bloom on a black studio haloes every chamfer highlight; keep it off unless an emissive glow needs it.

## 2026-12-13 - visuals.md "Detail at every frame", studio setup `usb` (owner reference #8: "Use this to practice your detail look at every frame", "Pay attention to every frame and how much detail they add")
- visuals.md: new section "Detail at every frame": count the details per beat and plan 20+ on macro shots; real anchor then x-ray; true small parts round every hero part (designators, vias, pads, passives, test pads, serpentines); pin tags "NAME n"; highlight with the material; glass housings; readouts beside what they measure; the source shown as a typeset object; one tiny honesty tag per beat; materials; motion blur on fast moves. Taken from a 30 fps study of the reference (lessons only, nothing traced or copied).
- New reel why-usb-3-ports-are-blue: remotion/lib/studio/usb.tsx (the `usb` world: laptop side panel on a walnut desk, the blue port face on, the receptacle and I/O board in x-ray, the cable's cross-section, a cutaway, the Pantone swatch and the USB-IF page, the charging ports and a phone). Desk.tsx PhoneScreen: `sketch: "usb"` and `reel.art: "usb"`.
- Lesson kept for the next world: a long upright panel (1400 px of art at K=4) rendered with blank pieces and see-through slits in the render browser, as one layer, as 8 strips and as 28 strips. What worked: narrow strips drawn only near the camera focus (level of detail), in two staggered sets half a strip apart (the second 0.4 px behind), so a slit in one set is filled by the other. Check every landing in a preview.

## 2026-12-13 - studio setup `server`, PartLabels `ly` (owner reference #7: "Recreate this")
- New reel what-happens-to-a-new-server, built on the same one-camera journey as the touchscreen reel (no rules text changed). The reference only set the quality bar, shot types and pacing; script, hook, numbers (published studies only, "researchers found"), art and voice are our own.
  - remotion/lib/studio/server.tsx: the `server` world (see scenes/README.md). Lesson kept for the next world: a big floor plane must be cut to the camera's neighbourhood and counted in the perspective reach, or a deep push-in puts its near edge behind the eye and the whole frame renders black.
  - touch.tsx PartLabels: optional `ly` (screen y of the three-line label, default 500) so a callout can sit below the part when the part fills the upper stage.
  - Desk.tsx PhoneScreen: `sketch: "server"` and `reel.art: "server"`.
  - Owner (via the coordinator): "Add the globe part". server.tsx `Globe`: pull out from the server to a night Earth, the server a pin, illustrative great-circle arcs (a few, then a flood, "ILLUSTRATION" note), dive back in for "52". Same round: the certificate log is shown face on and frame-filling, and the server is seen from more angles (port macro at eye level, the terminal face on, port 443 macro).
  - Lesson: on a deep push-in a single large upright SVG layer (the front panel at K=4) was partly culled by the render browser; draw such art in strips.

## 2026-12-13 - timing.md 13 (owner: "There's pause after quizzes")
- Owner on the one-chip reel: "There's pause after quizzes". This replaces the earlier "let the Unspool shot linger" (rule 13 asked for a 1.5-2 s hold after the CTA).
  - timing.md 13 now reads "No silent hold after the CTA": the product plays out while the CTA sentence is spoken, then the next line follows at a normal sentence gap. To undo an inserted hold, cut exactly the inserted samples, then shift the words and record the edit.
  - why-one-chip-laptops-are-fast: the 1.8 s inserted silence is cut from voice.mp3. The joint matches the original continuous take, so "So," is whole again, and the gap after "quizzes." is about 0.25 s. Words after it are shifted by -1.8 s. The quiz card now arrives on "then" and the answer is tapped late in "quizzes.".

## 2026-12-13 - visuals.md, captions, studio journey (owner: "look how it highlights a component")
- Round 11 (owner, via the coordinator, comparing the reference at 5 fps): one highlight rule for every part.
  - visuals.md, journey section: "Highlighting a part" (colour per part matching the caption box, bottom-up light-up on the word, circuit traces, ring + leader-line callout with three lines on their words, push-in while lighting, hand-off trace to the next part).
  - Captions.tsx / Reel.tsx: optional shots.json `caption_colors` (word index -> colour) for the selection box.
  - iso.tsx: `HL` part colours, `Cells` / `litSide` (bottom-up lit faces), `CircuitTrace`, `HandOff`; the CPU tower, the GPU block, the GDDR lockers and the DRAM packages light in their colours; the M5 die, table readers and ring use the same colours. world.tsx `Die` takes optional `cols`.
  - journey.tsx: callouts with a ring dot, a 1 px leader and a three-line label in the darkened top of the stage; a top fade behind captions and labels.
  - Mascot.tsx: the "lean" pose's pointing hand stays inside Spool's reach box.

## 2026-12-13 - visuals.md, studio journey, camera `join` (owner: "look how they zoom in on the graphics and the detail"; round 9 "look at it again")
- Round 10 (owner, via the coordinator, comparing the reference at 3 fps): one continuous camera through one world, 3-4 zoom levels deep, landing on the words, detail building in on arrival, the metaphor growing out of the hardware, tiny part callouts.
  - visuals.md: new section "The journey: one camera, deep zoom".
  - remotion/lib/studio/journey.tsx (new): the journey world and camera (eased keyframes that land on word times, drift between landings, a "hop" for long flights, level-of-detail crop and an automatic perspective so nothing reaches behind the eye), part callouts, vignette and macro edge blur, logo badges pinned to the laptops.
  - iso.tsx: BoardContent / PkgContent (the board and the package without their own camera), the metaphors as params of the hardware (tower, lockers, shelves, ring), macro detail (MacroChipTop, MacroSurround, HiLeaf for sharp 20x art). three.tsx: the laptop deck lifts off (`deck`) and the lid fades (`lidOp`).
  - Reel.tsx / types / shots schema: camera `join` (the next shot continues the same picture: no fade, no settle, no overlap).
- Round 9 (owner: "look at it again"): 3/4 laptops with thickness, reflections and a dark gunmetal gaming laptop; boards and package at an isometric tilt with raised chips; one pose per line for Spool; no "Illustration" footers, the footnote only names a source (style `footnote.onlyWithSource`, text "Source"); the CTA phone plays a mini reel instead of a blank card.

## 2026-12-13 - sound.md, visuals.md, mixer, phone screen, style-studio-black.json (owner: "the voice gets cutoff from the beep ... it should say unspool.cc on the phone")
- Owner on the CTA quiz frame: "the voice gets cutoff from the beep at this frame also it should say unspool.cc on the phone".
  - Cause: the 1.8 s held pause after "quizzes." was cut 0.07 s into the onset of "So,", so a sliver of that word played right before digital silence (a clipped-off syllable), and the answer-tap click followed it.
  - pipeline/stages/mix.mjs: mixes a cleaned copy of the voice (voice.mp3 untouched): fragments between real silence and an inserted silence are muted, and the voice fades in over 15 ms after each inserted silence; every effect is held >= 10 dB under the voice while a word is audible (logged per effect in render/mix.json); the final limiter now looks ahead 20 ms with a 400 ms release, delay compensated (the old 3 ms / 60 ms one swung the voice up to 9.7 dB inside words, now ~1 dB p95). The CTA's click is dropped.
  - Phone screen (Desk.tsx PhoneScreen, used by the unspool and desk scenes): "unspool.cc" in lime in the header for the whole brand shot (`url: false` hides it); the reel card is gone in the first third of the quiz card's slide and the quiz card is opaque at once, so "REEL · 0:38" and the reel caption no longer ghost through.
  - style-studio-black.json: Spool bottom 36 (was 10) so the feet are never cropped.

## 2026-12-13 - visuals.md, qa.md, style-studio-black.json, scenes README, renderer (owner: "extremely realistic animated not photos")
- Owner on the studio rebuild: "Good but it should be extremely realistic animated not photos and the Nvidia logo should fit in the element".
  - visuals.md: "extremely realistic animated, not photos; photos are references only" and "a logo fits its element"; qa.md 2b: "No photos in frames" and "Logos fit" (must).
  - Renderer: both laptops drawn in code (brushed aluminium with a moving highlight, black glass, keycaps with legends, backlit gaming keyboard, trackpads, floor reflections); the "inside" level is now a gaming LAPTOP mainboard drawn in code (spinning fans, copper fin stacks, a heat-pipe cooler that lifts off, bare processor and graphics dies, four GDDR7 packages, PCIe lanes as copper traces, two SO-DIMMs, M.2 SSD, battery), replacing the desktop photo and its GIGABYTE / GEFORCE branding; the Apple package and the DDR5 SO-DIMM macro drawn in code with etched markings and gold contacts. NVIDIA badge: the full Commons "NVIDIA logo.svg" (green eye mark at the Apple mark's height, white wordmark aligned with the chip name); the GeForce sticker is gone. lib/view.ts: style `camera.drift` (slow continuous push-in). Floor reflections fixed (they were flipped up behind the laptops).
  - style-studio-black.json: Spool 340 px (was 280), footnote moved right of Spool (left 500, 22 px) with short on-screen sources; pills above y 1320.
  - why-one-chip-laptops-are-fast: the four photos removed from assets/ (now references only in refs.md); only the logo SVGs remain.

## 2026-12-13 - visuals.md, qa.md, style-studio-black.json, scenes README, renderer, timing check (owner request: real laptops, real logos, a reference image for every element)
- Owner: "Look at how realistic his graphics look compared to ours and look at how he gets real logos and real laptops and makes them look really good so make sure to reference an image for every element you use", then "Look at every frame and look at why theirs is still so much better" and "their computers had real things, look how detailed this is, and make a new reel".
  - visuals.md "Real products and real logos": the owner rule verbatim (every element has a reference image in refs.md; real products photoreal from references or composited from free-licensed photos; real logos only on the real brand's product, from Commons vector files, credited, never implying endorsement); studio look; a move every 2-3 s with push-ins between levels; metaphors drawn literally; Spool with props. "No photos" relaxed to free-licensed photos in `output/<slug>/assets/` with LICENSES.md.
  - qa.md 2b: "Every element referenced", "Photos and logos licensed", "Photoreal" checks. Timing check: a shot's `refs` list must name `## ` sections that exist in refs.md, else FAIL.
  - Renderer: scene `studio` (setups race / pc / pkg / macro / desk / library / hallway / table; photo laptops with app-like screen UIs mapped by homography, chip badge tiles on leader lines, a photo motherboard with lit parts, the package and die, a DDR5 macro with depth of field, and the school metaphor worlds); style `studio` background (pure black + one key light); `output/<slug>/assets` served as the public dir by render and preview; Spool poses `think`, `hold` and props `ram`, `stopwatch`, `papers`, `chip`.
  - why-one-chip-laptops-are-fast rebuilt in the studio look (14 shots, same voice, words and CTA); photos: MacBook Pro 14 (Oops4321, CC BY-SA 4.0), gaming PC interior (PantheraLeo1359531, CC BY 4.0), Apple M1 Pro package (Henriok, CC0), SK hynix DDR5 module (ITEagle Europe, CC BY-SA 4.0); logos: Apple and NVIDIA marks from Commons (public domain / trademark).

## 2026-12-13 - hook.md, scenes README, renderer (owner request: "Apply what you learned from their hook and send the video again")
- Owner reference #5 (a 63 s explainer on one-chip laptops; techniques only, nothing copied) opened on two laptops racing with a big score each and an underdog question in the first second. Our first cut of why-one-chip-laptops-are-fast opened on a static motherboard diagram with the bare number "8", two spec boxes, rings, a source line and Spool, and asked its question at 3.5 s.
  - hook.md: pattern 13 "Contest of familiar things + underdog question" and "The contest hook" section (open on a contest viewers recognise, question in the first second, one thing to read, withhold the answer, no diagram first, an honest race). Weak-hook list: diagram first / several things to read.
  - New scene `race` (two plain laptops, one live % each, green winner, red loser; `idle` for the loop shot). Spool pose `off` (sinks out of frame until the next cue) for a hook with one thing to read.
  - why-one-chip-laptops-are-fast: new hook line "Why can a 16-gig laptop beat a 32-gig one?" (one new take for that line only; the old first sentence cut between sentences; voice-meta.json `edits`). It is 9 words, one over hook rule 2, and was kept as recorded rather than buying a second take: the timing check reports that FAIL.

## 2026-12-13 - visuals.md, style-anatomy-desk.json, scenes README, renderer (owner request: "how do people yawn", intense graphics + internet references)
- New style `rules/style-anatomy-desk.json`: the painted-anatomy look of how-your-heart-pumps-blood with the desk brand shot of how-to-study-better (phone: notes -> reel -> quiz). Build captions clear 0.4 s into a held pause when the style sets `captions.holdClear` (opt-in, so older videos are unchanged): in round 1 "quizzes." overprinted the phone's header through the CTA hold.
- visuals.md: Spool `yawn` pose. Renderer: subject state values (`set:` beats, `props.params`, `q` in subject layers), mirrored placements (`flip`), `head-side` / `head-section` subjects, `snow` and `thermo` icons; `pipeline/preview.mjs` for quick stills.
- refs stage: Commons searches spaced at least 4 s apart, 960 px thumbnails, downloads 5 s apart with up to 3 retries on 429 (Retry-After clamped 15-60 s), stop after 8 429s in a row; with Openverse's anonymous quota spent and Commons throttled, thin subjects are covered by reading anatomy pages on the web (cited in refs.md).
- Found in round 1: exploded `labels` / `index` stagger by part index, so labels on pin parts listed after many layers arrived 1.5 s late; give such parts their own `label:<i>` beats.

## 2026-12-13 - timing.md, visuals.md, timeline (owner feedback on the 26.7 s remake of how-to-study-better)
- Owner: "Make the unspooo thing a bit linger" (the Unspool part should stay on screen longer).
  - timing.md rule 13 and visuals.md "The brand shot lingers": hold 1.5-2 s after the CTA sentence so the product plays out and can be read; made by inserting silence between sentences in voice.mp3 (no new take), words after the cut shifted, beats placed inside the hold with the new `"after"` field (seconds after the word ends; pipeline/lib/timeline.mjs, remotion/Reel.tsx, timing check).
  - how-to-study-better: 1.8 s inserted after "quizzes." (voice-meta.json `edits`); the quiz answer is tapped 0.45 s into the hold with a soft click and the camera eases in to read the card; total 28.47 s. Quiet captions now clear 0.4 s into any pause over 1 s (`captions.quiet.holdClear`, remotion/lib/Captions.tsx): in round 3 "then quizzes." sat over the quiz card through the whole hold.
- Also from the remake's refs: when an open-licence search comes back thin for a screen subject (app screenshots are rare there), read UI pattern pages and platform layout guides on the web (read only, cited in refs.md) - visuals.md "Always look it up, a lot".

## 2026-12-13 - visuals.md, qa.md, script.md, timing check, refs stage, make-reel (owner feedback on the how-to-study-better draft)
- Owner, after watching the draft: "Make the unspool main point be notes into reels then quizzes also make the reel shorter but this is really good !!! Make sure to always do a lot of internet reference for reels".
  - Standing rule, visuals.md "Always look it up, a lot": every object, screen and chart type a video shows is a refs subject (usually 4-8 subjects, 5-8 searches each, up to 12 images per subject from Openverse and Wikimedia Commons); refs.md says how the references changed the art. qa.md 2b: "Enough references" check. refs stage defaults raised (12 per subject, 5 default searches per named subject, Claude plans 3-8 subjects incl. screens and charts with 5-8 searches). make-reel refuses the shots stage until refs.md is filled in for every subject (`--no-refs` to skip for a video that draws nothing real).
  - Shorter: length rule 30-60 s -> 25-60 s, script target 25-35 s (about 60-85 words; cut setup lines before results). Research and script prompts follow.
  - The Unspool CTA says what the product does, in order: notes -> reels -> quizzes; the desk phone shows the notes card turning into a playing reel, then the quiz (`phone` `ui` steps 1-4, scenes README).
  - Also from the draft: quiet captions get a soft dark scrim (`captions.quiet.scrim`) so they read over textbook text; the rated chart's labels are larger (36 px, title 36, scale 28); the header strip of shrunken diagrams is clearer (fewer parts, opacity 0.95, a chalk rule under it).

## 2026-12-13 - hook.md, visuals.md, timing.md, qa.md, style-desk-sketch.json, scenes README, pipeline (owner reference #4, 2026-12-13)
- Owner: "Make another video like how to study better with graphically intense stuff like this and reference real things you want to use online." From owner reference #4, 2026-12-13 (a 67 s explainer): techniques only; no footage, stills, art, script, scenes or characters were copied, and nothing from it is in the repo.
  - New look, `rules/style-desk-sketch.json` (extends the default): a real-world cold open on a painted desk, a hard mode switch, a chalk explain mode with one growing diagram, a two-colour code, quiet captions. Built example: output/how-to-study-better.
  - hook.md: pattern 12, "real-world cold open + claim on a physical prop", with a beat-by-beat recipe and the built example. Rule 4 explains `at` (a beat on a long first word's later syllable).
  - visuals.md: "Two worlds" section (the desk, the switch, chalk mode, one growing diagram with a header strip, colour code means one thing, count-up grids, side-by-side comparisons); quiet captions as a caption mode a style can choose (chosen here because gold and blue already carry the colour code, and a quiet line suits a rich picture); Spool hidden on the desk (style `mascot.hideIn`), present in chalk mode.
  - timing.md: rule 12, chalk strokes draw on their word, header moves on the word that starts the next idea, the switch on the first word of the explanation, `at` beats.
  - qa.md: section 2c, checks for desk and chalk videos (desk reads as real, claim on the prop readable, focus, hard switch, stable chalk lines, diagram grows, colour code holds, Spool, loop).
  - Renderer: `desk` and `sketch` scenes, camera `switch`, quiet captions, per-word footnote `sources`, style `extends` and shots.json `style`, font preloading (Patrick Hand, Caveat, Source Serif 4). Pipeline: `at` beats in timing, sketch parts in the layout check, shared desk `worlds`.
  - refs stage fixes found while making it: Openverse's daily quota answers 429 with a Retry-After of hours (the source is now dropped for the run instead of waiting); Commons thumbnails moved to thumb.wikimedia.org (blocked here, now fetched from upload.wikimedia.org); upload.wikimedia.org 429s on bursts (downloads paced and retried); `--subject "name|query|query"`; one subject can be refreshed without losing the others; the same photo from both sources is kept once; Commons hits whose title names none of the search words are dropped.

## 2026-12-13 - visuals.md, qa.md, pipeline (owner request 2026-12-13: reference-image agent)
- Owner: "Can you make some sort of agent that looks on the internet for reference images every time you do a video instead of guessing."
  - New refs stage after research (pipeline/stages/refs.mjs): plans the subjects to draw and 3-5 searches each, searches Openverse and Wikimedia Commons (free licences only), keeps the best 4-8 images per subject (local, gitignored), records sources and licences in refs/refs.json, makes a contact sheet per subject, and writes refs.md (drawing notes) with Claude vision.
  - visuals.md: "Never draw a real subject from memory": run refs first, follow refs.md; references are study material only.
  - qa.md: new section 2b: subject art is checked against refs.md and the sheets; the vision QA gets the notes and sheets too. The shots stage reads refs.md.

## 2026-12-13 - visuals.md, style-default.json, scenes README (owner reference #3 (heart picture), 2026-12-13)
- From owner reference #3 (heart picture), 2026-12-13: the heart example drew the heart as "flat blobs/pills"; the owner sent a painted anatomical heart as the target look. Style and anatomy reference only: the picture is an unlicensed stock preview, so nothing was traced or copied and it is not in the repo.
  - visuals.md: new "Subject art" section: real subjects are drawn as original layered illustrations in code with named parts and anchor points (painted look: gradients, inner shadow, specular, rim light, fibre texture, drop shadow; correct orientation), a matching section view for "going inside", the subject fills the middle of the frame, and owner reference images inform style only, never copied or committed. The "stylised anatomy" and "no photoreal, no traced art" lines now allow painted original illustrations.
  - style-default.json: `camera.overlayExit` (8 frames): a shot's labels and callouts finish fading before a camera move starts. The QA of the heart example showed a faint ghost of "5-6 L/min" riding into the mistake shot.
  - scenes README: subject art (`props.subject`, `layer` parts with `move`, `cover` + `inside`, `burstOnly`, `@name` references resolved by `pipeline/lib/subjects.mjs`).
  - Also from that QA: the heart was too small with empty space down to Spool; subject art is now placed to fill y ~600-1420.

## 2026-12-13 - hook.md, visuals.md, timing.md, style-default.json (owner reference #2, 2026-12-12: second example)
- From building the second reference-#2 example, "how your heart pumps blood" (owner reference #2, 2026-12-12: exploded hook, count + order promise, numbered walkthrough, flow arrows, spec callouts, ring markers, camera through the object, classic-mistake twist).
  - hook.md: the exploded hook labels only the parts the count names; extra pieces burst unlabelled or get ring markers on the word that names them ("four doors" -> four rings). When the count is the very first word, the index tags land on the order word. A recognisable object opens with `preroll` 2 and a ghost silhouette so frame 0 still reads as the whole thing. Added the heart hook as a built example.
  - visuals.md: new "Flow arrows" section (moving things shown moving, blue for oxygen-poor, red-gold for oxygen-rich, paths clear of labels, stylised anatomy only); in-shot camera (`cam:` beats) for pushing through an object; pulse and flow in the motion vocabulary.
  - timing.md: rule 11, a flow leg starts on the word that names it, a valve opens on its name, `cam:` beats are centred like camera moves.
  - style-default.json: `flow` (poor / rich colours, width, dot spacing, speed, draw frames).

## 2026-12-12 - hook.md, script.md, visuals.md, timing.md, qa.md, style-default.json (owner reference #2, 2026-12-12)
- From owner reference #2, 2026-12-12 ("Reference off this too": a PC-build explainer). Techniques only; no art, character, scene or script was copied.
  - hook.md: new pattern 11, "exploded view + count promise", with a beat-by-beat recipe and a worked example ("A memory is three steps, in one order."). Rule 1 now says "the first caption word", because captions build word by word.
  - script.md: second formula "N parts, one order" (numbered walkthrough, one beat per part opening on the part's name) with the "classic mistake" twist (wrong way with a red cross, right way with a green check). The first formula is unchanged.
  - visuals.md: right-hand Instagram column (x > 940 below y = 1000) is a no-go zone; captions build word by word with spoken words dim grey and lighter, the selection box only on key words (`caption_keys`); the Spool mascot (placement, poses, cue words, density); pill labels with running index tags (same item, same number all video); spec callouts (big number + unit + sub-line); right/wrong verdict circles (green only for "right") and ring markers; one continuous camera (pans and dollies with depth-of-field blur, parallax background) instead of hard cuts by default; 2.5D exploded views, drop-and-lock, grain.
  - timing.md: mascot pose changes land on their cue word +/- 2 frames (they help the 1.5 s rule, not the 3 s rule); an index tag lands on the part's name; verdicts land on the words that judge; camera moves are centred on their word (start 6 frames before, settle 8 after).
  - qa.md: stills on mascot cues; new must-checks: mascot never covers captions, labels, callouts, parts or the focal point, nothing in the right IG column, index numbers consistent; new section 3b (layout checks from shots.json); pixel check for the IG column.
  - style-default.json: `safe.igColumn`, `colors.good`, `colors.pastWord`, `captions.mode/pastWeight/boxOn`, `pill`, `spec`, `verdict`, `rings`, `mascot`, `camera`, `grain`. Palette (navy, electric blue, gold) and Inter unchanged.

## 2026-12-12 - visuals.md, qa.md
- From the QA of the first test video ("why you forget most of what you study"), rounds 1-3:
  - visuals.md: leader labels must stay inside the side margins, and the leader line must not cross the label. Round 1 had "1 DAY LATER" cut off at the left edge and "THE ONLY SUBJECT" at the right.
  - visuals.md: a decade badge must not count up. Round 2 showed "1872s" while the voice said "1880s".
  - qa.md: "up to 3 rounds" now means up to 3 fix re-renders after the first render (4 renders at most), matching the spec "fix and re-render up to 3 times".

## 2026-12-12 - all files
- Initial rules: hook.md, script.md, timing.md, visuals.md, sound.md, qa.md, style-default.json.
- hook.md: "lands inside 1.2 seconds" is defined as: voice starts by 0.2 s and the first line's payload word starts by 1.2 s (an 8-word line can't be spoken whole in 1.2 s at 2.7 words/s).
