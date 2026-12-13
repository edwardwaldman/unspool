# Scene types (what shots.json can ask the renderer for)

Every shot has a `type`, `props` and `beats`. A beat is a visual change tied to a word (`word_index`; optional `at` 0-1 lands it that far through a long word, e.g. on its second syllable; optional `after` (seconds) lands it that long after the word ends, for a beat inside a held pause such as the brand shot's hold, timing.md 13); its `action` tells the scene what changes. Beats without an action still count as visual changes only if the scene reacts to them (see "default" notes), so always give an action. Add `"punch": true` to any beat for a punch-in zoom on that word.

Shot-level fields: `camera` (how the shot arrives, see below), `sfx` (on the shot change: `whoosh`, `pop`, `click`), `source` (short footnote tag, e.g. `"Ebbinghaus, 1885"`), `sources` (`[{word_index, source}]`: a long shot that walks through several studies names each one in the footnote from its word on), `key` (true for key lines: the music ducks further), `line` (the spoken line, for humans), `overlays` (annotation layer, below), `focus` ([x, y] of the focal point: QA keeps the mascot off it; `push` zooms on it), `push` (slow push-in over the shot, e.g. `0.03`), `mascot` (`false` hides the mascot during the shot).

Color names: `text`, `muted`, `dim`, `accent` (electric blue), `gold`, `loss` (soft red), `good` (green, only for the "right" check).

## Camera (shot.camera)

- **Cuts** (the shot enters in place of the last one): `punch` (0.9 -> 1 scale), `slide-left`, `slide-right`, `slide-up`, `zoom-out`, `none` (hard cut).
- **Camera moves** (one continuous world): `pan-right`, `pan-left`, `pan-up`, `pan-down` put the shot one screen (1240 px) beside the last one and move the camera there; `dolly-in` puts it deeper (the camera flies through the old shot), `dolly-out` behind (the old shot shrinks away). The move takes 14 frames, starts 6 frames before the shot's word, blurs both shots with distance from the camera (depth of field) and moves the background slower (parallax). The incoming scene's clock starts with the move.
- **Mode switch** `switch` (owner reference #4): a hard cut between two worlds (the real desk and the chalk explain mode). The old shot vanishes on the word, the new one is already there at 1.04 scale settling to 1 over `style.switch.frames` (6), and one chalk-white flash frame (`style.switch.flash`, screen blend) dies over the same frames. No fade, no slide: the change of world is the event. Use it only between a `desk` shot and a `sketch` shot.
- **In-shot camera** (inside one shot): beat actions `cam:<x>,<y>,<z>` move the shot's own view so world point (x, y) sits at the stage centre, scaled z (e.g. `cam:430,980,1.2` pushes into the left half of an object; `cam:540,960,1` is back to normal). It starts 6 frames before its word and takes about 20 frames, eased. Works on `exploded` shots and every overlay: positions are given in the shot's world and go through the view, then pills, callouts and glyphs are clamped in screen space (they keep their size). `props.view` [x, y, z] sets the starting view. To push "through" an object across shots, end one exploded shot on the assembled object and start the next with the same parts and `camera: "none"`: the cut is invisible, then `cam` beats move inside it.

## Top-level fields (shots.json)

- `style`: path of the style file for this video, relative to reel-system (e.g. `"rules/style-desk-sketch.json"`). `--style` on the command line wins. A style file may start with `"extends": "style-default.json"` (relative to itself) and give only what differs.
- `worlds`: `{ "<name>": { ... } }` shared desk worlds (see `desk`), so several shots can show the same desk.

- `hook_payload_index`: word index of the hook's payload word.
- `caption_icons`: `{ "<word index>": "<icon>" }`.
- `caption_keys`: `[word indices]` that get the blue selection box (key nouns, numbers, the hook payload). Without it: numbers, words with an icon, and the hook payload.
- `mascot`: the Spool cue track, `[{ "word_index", "word", "pose", "side"? ("left" | "right"), "hold"? (seconds before relaxing to idle, default 1.8) }]`, or `false` for no mascot in this video. Poses: `idle`, `point` (toward the stage), `point-left`, `point-right`, `point-up`, `count-1` ... `count-5`, `stop`, `thumbs-up`, `facepalm`, `shrug`, `hands-together`, `wave`, `yawn`, `think` (hand to chin), `hold` (right hand raised, holding a prop), `off` (Spool sinks out of frame and stays off until the next cue; for a hook with one thing to read, hook.md "The contest hook"). Optional `prop`: `ram`, `stopwatch`, `papers` or `chip`, drawn in Spool's right hand while that cue lasts (rules/visuals.md "Spool with props").

## Overlays (any shot)

`shot.overlays` is a list drawn over the scene in the shot's own space (it moves with the camera). Beat actions `show:<k>` / `hide:<k>` reveal / remove overlay k; an overlay with no `show` beat is there from the shot start. Positions are canvas px; the renderer clamps every overlay inside the side margins, the safe zones and out of the Instagram column (x > 940 below y 1000).
- `{ "type": "pill", "text", "index"?, "x", "y" (centre), "anchor"? [x, y] (dot + leader line), "color"? }`: dark translucent label pill; `index` shows as a small "02" before the text.
- `{ "type": "spec", "value", "unit"?, "sub"? (start with ">" for a chevron), "x", "y" (top-left), "color"? (gold), "decimals"?, "count"? (false: no count-up), "from"? }`: big number + unit + sub-line.
- `{ "type": "verdict", "kind": "cross" | "check", "x", "y" (centre), "size"? (96) }`: red cross / green check circle.
- `{ "type": "rings", "points": [[x, y], ...], "r"? (30), "color"? }`: white ring markers, popping 3 frames apart.
- `{ "type": "flow", "points": [[x, y], ...], "kind": "poor" | "rich", "dots"?, "speed"? }`: something moving along a path (blood, air, data): the path draws on from its first point (16 frames), then glowing dots stream along it with an arrowhead at the front. `poor` is blue (oxygen-poor blood), `rich` alternates red and gold (oxygen-rich); colours in style `flow`. Keep paths clear of labels.
- `{ "type": "glyph", "name" (icon), "text"?, "x", "y" (centre), "size"? (110), "color"? }`: an icon in a dark disc with a small label under it, for a destination that isn't drawn (the lungs, the body).
- `"fixed": true` on a pill, spec, verdict or glyph keeps its `x`, `y` in screen space (it does not ride the camera, so a zoom cannot push it into the caption band or the bottom zone) while its `anchor` still follows the art through the view; layout QA mirrors this.

Icons (for `icon` props and `caption_icons`): brain, book, clock, calendar, check, cross, bolt, chart, quiz, phone, repeat, person, flask, star, eye, pen, hourglass, sparkle, target, heart, lungs, snow, thermo.

## stat
Big number in a dial ring whose arc fills with the value.
- props: `value`, `from` (0), `decimals` (0), `prefix`, `suffix` ("%"), `color` (gold), `ringColor`, `fraction` (0..1, default value/100 when suffix is %), `label` (small caps under the number), `icon`, `fontSize` (200), `leaders` [{`text`, `sub`, `angle` deg (0 = right, 90 = down)}]
- actions: `count` (start the count-up; default: shot start; the number is dimmed until then), `color:<name>` (re-tint number and ring), `leader:<k>` (draw leader k), `label` (show the label; default: count start + 14 frames)

## curve
Line chart drawn left to right (forgetting curves, growth...).
- props: `points` [{`t`, `y`, `label`, `sub`, `color`}], `ticks` [{`t`, `label`}], `xScale` ("log" | "linear"), `yMax` (100), `yLabel`, `color` (accent), `compare` {`points`, `label`, `color`} (dashed second series), `drawFrames` (28)
- actions: `draw` (start drawing; default: shot start), `mark:<i>` (dot + leader label on point i; label defaults to "y%"), `zone:<i>` (shade from the start to point i in red), `compare` (draw the comparison series + legend; only with real data points), `stamp` (gold stamp badge from props `stamp`, `stampSub`, `stampX`, `stampY`), `trace` (gold sweep along the line)

## bars
2 to 3 vertical bars with count-up values.
- props: `bars` [{`label`, `value`, `color`, `icon`, `sub`}], `max` (100), `unit` ("%"), `decimals`, `title`
- props also: `titleSize`, `titleColor`
- actions: `title` (show the title; default shot start), `bar:<i>` (grow bar i). Bars without their own `bar:` beat are shown from the shot start; with no bar actions at all, bar 0 grows at shot start and bar i on beat i-1. Unrevealed bars show as dashed empty slots. `win:<i>` (glow + check on bar i), `dim:<i>`

## syllables
Grid of flash cards (nonsense syllables or any short tokens).
- props: `items` (12 short strings), `cols` (3), `label` (leader text), `sub`, `timerLabel`
- actions: `learn` (cards flip in, staggered; default shot start), `fade:<pct>` (that % of cards fade red and blur: forgetting), `timer` (stopwatch badge + label), `label`

## portrait
Generic stylised silhouette in an oval frame (shapes only, never a likeness), year badge, leader labels.
- props: `name`, `year`, `yearSuffix` ("s" -> "1880s"), `from` (1800), `beard` (true), `leaders` [{`text`, `sub`}] (up to 3)
- actions: `year` (count the year up into a gold badge), `leader:<k>`, `name`

## timeline
Two calendar rows: the same sessions crammed vs spaced.
- props: `days` (labels), `cram` {`label`, `day`, `sessions`, `color`}, `spaced` {`label`, `days` [indices], `color`}, `winLabel`
- actions: `cram` (default shot start), `space`, `win` (glow the spaced row + winLabel)

## kinetic
Big kinetic type, one line per beat.
- props: `lines` [{`text`, `color`, `size` (120), `icon`}] (keep each line under ~12 characters at size 120)
- actions: `line:<k>` (show line k). Without line actions, line 0 shows at shot start and line k on beat k-1. `strike:<k>` (red strike-through)

## split
Two panels: this vs that (each 380 px wide, clear of the Instagram column).
- props: `left` / `right` {`icon`, `title`, `sub`, `value`, `unit`, `color`, `verdict` ("cross" | "check")}, `vs`
- actions: `left` (default shot start), `right` (default first beat), `verdict` (both verdict circles; the cross side dims), `verdict:left` / `verdict:right` (one side each, on its own judging word)

## exploded
Exploded view: an object made of 2.5D parts (layered shapes with an extruded side, a light edge and a soft contact shadow) that starts assembled and bursts apart, then labels and running index tags pop on. Generic: any object, cell, organ, method or week.
- props: `parts` [{`label`, `index`, `shape` ("slab" | "card" | "block" | "disc" | "orb" | "blob" (soft round chamber) | "tube" (vessel, round ends) | "valve" (ring with `leaflets` 2 or 3 that opens on `open:<i>`) | "heart" (heart silhouette)), `w`, `h`, `depth`, `color` (name or hex), `text`, `textSize`, `textColor`, `textOnBurst` (text only once apart), `at` [x, y] (assembled centre), `to` [x, y] (exploded centre), `rot` (deg, always), `tilt` (extra deg once exploded), `label_at` [x, y] (pill centre; default beside the part), `anchor` (false: no leader from the pill), `awayDir` [dx, dy], `dropTilt`, `z` (draw order), `ghost` (a backdrop that fades while the parts are apart, e.g. a heart silhouette behind the chambers), `beat` ("a" | "v": which half of the pulse squeezes it)}], `startExploded` (false), `stagger` (3), `title`, `pulse` {`bpm`, `amount`, `offset`} (a lub-dub squeeze: "a" parts, then "v" parts; give two shots of the same object the same phase with `offset` = shot start frame + the first shot's preroll), `view` [x, y, z]
- actions: `burst` (default: shot start, so frame 0 of a hook is mid-burst), `assemble`, `labels` (all labels, 4 frames apart), `label:<i>`, `unlabel:<i>` (its pill leaves), `index` (index tags pop onto the labels, 4 frames apart), `focus:<i>` (part i forward and glowing, the rest dim and blur), `unfocus`, `drop:<i>` (part i drops in tipped, then locks), `away:<i>` (part i flies off and fades; its verdict leaves with it), `dim:<i>`, `cross:<i>` / `check:<i>` (verdict circle on part i), `open:<i>` (a valve opens for half a second as the flow passes), `cam:<x>,<y>,<z>` (in-shot camera, see Camera)
- Shot field `preroll` (first shot only, default 8 frames): how far into its animation frame 0 is. For an exploded hook, 2 shows the whole object on frame 0 just as it starts to burst.
- Draw order is the parts order (or `z`): list bottom / back parts first. For a stack seen from above, slabs 78 px apart with h 96 read as stacked.

### Subject art (real subjects drawn as layered illustrations)
A real subject (an organ, a machine, a plant) can be drawn as an original painted illustration instead of generic shapes, and an exploded shot then moves its real parts.
- Art lives in `remotion/lib/<subject>/`: one React component per view (e.g. `HeartExterior.tsx`, `HeartSection.tsx`) that draws named layers (`rightAtrium`, `aorta`, `tricuspidValve`...) with the painting kit in `remotion/lib/art/paint.tsx` (`Body` = shaded muscle/tissue with fibre texture, inner shadow, specular and rim light; `Tube` = tapered shaded vessel with cut-end caps; `Branches`; `smooth`/`ribbon` paths; `ArtDefs` filters and gradients), plus a geometry file `<name>.subject.json`: canvas `size`, each layer's `center`, `bbox` and `anchor` (where a label leader lands), and named `points` (valves, flow waypoints, left/right). Register the component in `remotion/lib/art/registry.ts`. The JSON is the only geometry: the renderer and the pipeline (`pipeline/lib/subjects.mjs`) both read it.
- props: `subject` {`art`: registry name, `x`, `y` (world position of the canvas centre), `scale`}, or a map of named placements (`{"ext": {...}, "sec": {...}}`) for two views of the same object in one shot.
- parts: `{"layer": "<layer name>", "subject": "<placement key>", "move": [dx, dy]}` instead of `shape`/`at`/`to`; the part's `at` is computed from the layer centre, `to` = `at` + `move`. `layer: "whole"` draws every layer in the component's order (a cover). Labels, index tags, focus, `open`, `burst`/`assemble`, `drop`, `away` work as for shape parts; focus brightens and glows the part and darkens/softens the rest. `burstOnly: true` shows a part only while the object is apart (valves seen as "doors" between the chambers).
- State values: a component may read `q` (numbers from 0, e.g. `jaw`, `eyes`, `phx`, `heat`) to draw a moving subject. Beat action `set:<name>:<value>[:<frames>]` eases a value there (default 12 frames); `set:<placement>.<name>:...` sets it only for that placement's parts; start values in `props.params` (`{"jaw": 0.5, "w1.jaw": 0}`). A placement with `"flip": true` is mirrored (two heads facing each other).
- Head subjects (`remotion/lib/head/`): `head-side` (outside view, facing left: skin, hair, ear, eye, x-ray `muscles`; q `jaw`, `eyes`, `brow`, `mus`; pins `pinJaw`, `pinMuscleT`, `pinMuscleM`, `pinEye`) and `head-section` (the same head cut down the middle: airway, skull, spine, brain with a thermal `heat` overlay and a rising `cool` front, palate, tongue, larynx, `jawGhost`, ear inset; q `jaw`, `phx` (throat widening), `tube`, `inset`, `heat`, `cool`, `jawGhost`; pins `pinJaw`, `pinThroat`, `pinTube`, `pinBrain`, `pinBreath`, `pinStretch`). Both share one 760 x 940 canvas and a skinned jaw (pipeline-free geometry in `headGeo.ts`), so `inside` crossfades between them.
- action `inside`: parts with `cover: true` (the outside view) fade out while the cut-open parts underneath scale up into place (prop `insideFrames`, default 18): the camera "goes inside" the object.
- references: any overlay `at` / `anchor` / `points` entry and any part `label_at` may be `"@name"` (a point or layer anchor of the shot's subject), `"@key.name"` (a named placement), with an optional pixel offset `"@lungs+40,-30"`. They resolve when shots.json is read (`resolveShots`, `timing-check`), so flows follow the real chambers and vessels and move with the art.
- Overlays (labels, callouts, verdicts) of a shot fade out over `camera.overlayExit` frames (style, default 8) before a camera move carries the shot away, so no old number rides into the next shot as a blurred ghost.
- Board subject (`remotion/lib/board/`): `pc-board`, an isometric PC motherboard with generic, unbranded parts (`iso.ts` projection shared with the geometry script). Layers `shadow`, `board`, `ram`, `lane` (the PCIe hallway), `soc`, `cpu`, `gpu` (a card with its bracket and four memory chips), `copies`; q `ram`, `cpu`, `gpu`, `vram` (glows), `copy` (paper copies moving RAM -> CPU -> lane -> card memory), `heat` (energy lost on the lane), `merge` (CPU lid and GPU package slide into one package, the rest fades), `shared` (the memory packages light as one pool), `read` (a page over the pool with two read beams), `pulse` (data pulses on the traces). Points `ramTop`, `cpuTop`, `gpuDie`, `vram`..`vram4`, `laneStart`/`laneMid`/`laneEnd`, `socCpu`, `socGpu`, `pool`, `mem1`, `mem2`, `page`. Built example: output/why-one-chip-laptops-are-fast.
- Owner reference pictures are for style and anatomy only: the art is drawn from scratch in code, never traced, cropped or copied, and reference images are never committed (see `rules/visuals.md`, "Subject art").

## phone (and cta)
Phone mockup with one quiz card; `cta` is the same scene used for the end line.
- props: `app`, `cardTitle`, `question`, `options` [], `correct` (index), `url`
- actions: `card` (slide the card in; default shot start + 6 frames), `select:<i>` (tap option i), `url` (show the url under the phone)

## desk (real-world cold open, owner reference #4)
A warm wooden desk at a low macro angle: painted props lying on a plane tilted in 3D (style `desk.tilt`, `desk.perspective`), upright props standing on it, shallow depth of field, lamp light, vignette and grain, so the opening reads as a photograph of a real desk before the video switches to explain mode. All props are original drawings in `remotion/lib/desk/props.tsx`, drawn after the refs stage's contact sheets (refs.md).
- props: `world` (a name in shots.json `worlds`, or an inline `{objects, w, h, cy, lamp}`), `set` (`{<object id>: {...}}` per-shot overrides, e.g. `{"hl": {"lifted": true}}`), `focus` (object id or plane v: where the sharp band sits), `view` [x, y, z] (screen-space camera; `cam:` beats move it).
- world: `w`, `h` (plane size, default 1800 x 2800), `cy` (screen y of the plane centre, 1000), `lamp` [u, v] (plane point under the lamp: the warm pool), `objects`. Plane coordinates: u to the right, v towards the viewer, (0, 0) the plane centre.
- objects (`id`, `kind`, `u`, `v`, `rot`):
  - `book` {`w`, `h`, `text`: {`runL`, `runR`, `heading`, `page` [l, r], `left` [lines], `right` [lines]}, `marked` [{line, from, to}]}: an open textbook, two curved pages, serif text (22 px, 33 px line pitch), running heads, gutter shadow, stacked page edges. Write your own page text; never copy a real book.
  - `highlighter` {`book`, `line` (right-page line), `from`, `to` (x along the line), `frames`, `ang`, `scale`, `len`, `lifted`, `done`}: a chisel-tip highlighter that draws a multiply-blend highlight under that line on `stroke:<id>`.
  - `stamp` {`on` (book id), `x`, `y` (book-local), `rot`, `text`, `sub`, `w`, `h`, `color`, `done`}: an ink stamp that slams onto the page (5 frames, scale 1.5 -> 1, small camera shake) on `stamp:<id>`.
  - `note` {`size`, `scale`, `rot`, `lines` [{`text`, `font`: "serif" | "hand" | "marker", `size`, `y`, `x`, `w`, `weight`, `color`, `ring`}]}: an upright sticky note in a black slotted holder: the claim on a physical prop (paper title + headline number). Lines are there from the start unless a `write:<id>` beat writes them on one by one.
  - `phone` {`w`, `h`, `app`, `subtitle`, `notes` [3 short lines], `reel` {`label`, `caption`}, `quizLabel`, `quiz` {`lines`, `options`, `correct`}, `step`}: a phone lying on the desk with a live app screen showing what Unspool does, in order: home -> `ui:<id>:1` notes card -> `ui:<id>:2` the notes card grows into a playing short reel (progress bar, a mini chalk chart, a caption) -> `ui:<id>:3` quiz card slides up -> `ui:<id>:4` the right answer picked with a gold check. Keep notes lines short (about 22 characters at w 380).
  - `cards` {`w`, `h`, `text`}: ruled index cards (red header line, blue rules, handwriting).
  - `mug` {`r`, `color`} and `lamp` {`scale`}: upright background props (a mug of coffee, an architect's desk lamp with a glowing shade), blurred by their distance from the focus.
- actions: `stroke:<id>` (highlight along its line), `lift:<id>` / `lower:<id>` (the highlighter), `ring:<id>` (a glow ring pops round the highlighter tip or an object), `stamp:<id>`, `focus:<id|v>` (rack focus over 16 frames), `write:<id>`, `circle:<id>:<line>` (red marker ring round a note line), `ui:<id>:<step>`, `cam:x,y,z` (screen-space view: world point (x, y) to the centre at zoom z).
- Depth of field: the plane is drawn twice, blurred (`desk.dof.maxBlur`) and sharp; the sharp copy is masked to a band (`desk.dof.band`) round the focus distance. Upright props blur by their own distance from the focus. Layers are drawn 1200 px larger than the frame on every side so the camera never shows an edge; the far end of the desk fades into `desk.far`.
- The mascot is hidden in desk shots (style `mascot.hideIn: ["desk"]`): a cartoon spool on a photographic desk breaks the illusion. It appears on the switch to sketch mode.

## sketch (chalk explain mode, owner reference #4)
Charcoal background with soft drifting bokeh, white chalk line art drawn stroke by stroke, small hand-lettered UPPERCASE labels (Patrick Hand), two accent colours with one meaning each (style `code`). One growing diagram: each part is drawn in the main area, then shrinks into the header strip when the next one arrives, so the viewer sees the argument build.
- props: `parts` [{`kind`, `x`, `y` (main-area centre), `scale`, `slot` (start in the header), ...kind props}]. Part k is addressed in beats as `<verb>:<k>[:arg]`.
- placement verbs (any part): `draw:<k>` (appear in the main area and start drawing), `header:<k>:<slot>` (shrink into header slot 0-2 over `sketch.header.frames`), `main:<k>` (come back to the main area), `hide:<k>` (fade out). When a part starts drawing (or comes back with `main`) on the same word another part leaves for the header, it waits `sketch.header.clear` frames (4 here) so the two never draw over each other. Header slots and scale are in style `sketch.header`; the main area is `sketch.main` (y 470-1100, above the quiet captions).
- kinds (`remotion/lib/sketch/parts.tsx`):
  - `ratings` {`title`, `rows` [{`label`, `rating`: "high" | "mid" | "low"}]}: rated-bar chart; bars fill to low / moderate / high and take the colour code. Verbs: `pick` (the high rows light up gold, the rest dim), `ring:<k>:<row>` (chalk ring round a row label).
  - `recall` {`bookX`, `headX`}: an open book and a head. Verbs: `close` (the page swings shut, "CLOSE THE BOOK"), `recall` (an arrow to a thought bubble filling with gold lines, "RECALL").
  - `compare` {`bars` [{`label`, `value`, `code`}], `caption`, `max`, `H`, `colW`, `gapX`}: side-by-side columns with matching colour stripes. Verbs: `col:<i>` (frame + label), `bar:<i>` (hatched bar grows, value counts up), `values:<v0,v1>|<caption>` (bars move to new values, caption rewritten), `note:<i>|<text>` (small chalk note with an arrow), `win:<i>` (ring round the winner), `strike:<i>` (soft red cross). Rings and notes leave when the next `values` arrives.
  - `spacing` {`deltaValue`, `days`, `reviews`, `test`}: forgetting curves: cram (one block, the curve falls) vs spaced (blocks across days, the curve resets and decays slower each time), final gap bracketed with "+N%". Verbs: `split`, `gap`, `cram`, `spaced`, `delta`.
  - `grids` {`grids` [{`label`, `value`, `code`}], `caption`, `cell`}: two 10 x 10 count-up grids. Verbs: `fill:<i>` (cells fill one by one while the number counts up), `caption`, `ring:<i>`.
- Ink kit (`remotion/lib/sketch/ink.tsx`): `wob` (seeded wobbly path: the same seed gives the same wobble every frame, so lines never boil), `Stroke` (draw-on with pathLength 1), `Line`, `Box`, `Arrow`, `Label` (hand-lettered, written on left to right), `Hatch` (chalk hatching), and the `sk-chalk` filter (grain + broken edges). New parts take `PartProps` {f, P, ink, style, id, at, all} and register in `PARTS` and `PART_SIZE` (keep `pipeline/lib/layout.mjs` `SKETCH_PART_SIZE` in sync).
- Colour code (style `code`): one meaning per colour for the whole video, e.g. gold = rated high utility, blue-grey = rated low utility, chalk white = moderate or neutral; soft red only for the final cross. Captions in this style are quiet (`captions.mode: "quiet"`): white, no gold numbers, no blue box, so the diagram's colours keep their meaning.

## unspool (the CTA phone on its own)
The house CTA shot for the dark explainer style when the video never visits the desk: an upright phone with the desk scene's live Unspool screen (notes card -> playing reel -> quiz -> answer picked), a blue halo, a slow float. props: `phone` (as the desk phone: `notes`, `reel` {`label`, `caption`, `bars` [{`label`, `value`, `h`, `code`}]}, `quizLabel`, `quiz` {`lines`, `options`, `correct`}), `x` (540), `y` (1000), `scale` (1). Actions `ui:1`..`ui:4`. Built example: output/why-one-chip-laptops-are-fast.

## race (contest hook, owner reference #5)
Two plain, unbranded laptops side by side, each screen showing ONE big live % and a bar, the winner green, the loser red; the winner pops and glows when it reaches 100. props: `laptops` [{`label` (under the laptop, e.g. "16 GB"), `w` (screen width, 380), `x`, `y` (screen centre), `finish` (frames from the start to 100%), `win`}], `start` (frame, 0), `idle` (true: both stay at 0%, for the loop shot so the last frame meets frame 0). Actions: `go` (the race starts on this beat). Set `finish` from sourced numbers (hook.md "The contest hook"); the footnote's "Illustration" label stays.

## studio (realistic animated product studio, owner 2026-12-13)
Pure black (style `rules/style-studio-black.json`, background `mode: "studio"`, a slow continuous push-in via `camera.drift`). Every product is drawn and animated in code from the reference photos in refs.md ("extremely realistic animated, not photos"); only logo vectors come from files (`output/<slug>/assets/`, LICENSES.md). The world sits in one 1080 x 1920 canvas; `props.view` [x, y, z] and `cam:x,y,z` beats move the camera inside it (lib/view.ts); `set:<name>:<value>:<frames>` beats ease named params (`props.params` gives the start values). The lower band fades to black so the footnote reads. Code: `remotion/scenes/Studio.tsx`, `remotion/lib/studio/` (common, laptops, world, school). `props.setup`:
- `race`: two laptops side by side filling ~90% of the width. `laptops` [{`kind` "mac" (silver MacBook Pro 14: brushed aluminium with a moving highlight, notch, grilles, keys with legends) | "pc" (Eclipse-grey gaming laptop: backlit keys with legends, number pad, vented hinge; no sticker), `x`, `y` (bottom centre), `scale` (0.44), `label` ("16 GB", white if `win`, grey otherwise), `finish` (frames to 100%), `win`, `chip`, `chipSub`, `chipLogo` ("apple" | "nvidia", only on that brand's own chip), `value`/`max`/`screenSub`/`barLabel` (bars mode)}]; `mode` "race" (app-like screen UI: title bar, sidebar, document, Exporting card, big %), "bars" (memory bandwidth in GB/s with a bar), "idle" (0%); `badgeY` (glossy chip badge tiles on leader lines, 560; the NVIDIA tile carries the full Commons mark: green eye at the Apple mark's height, white wordmark above the chip name). Actions: `go`, `win`.
- `pc`: a gaming laptop's mainboard, bottom cover off (spinning fans, copper fin stacks, a heat-pipe cooler that lifts off with `lift` 0 -> 1 (default 1 = off), bare processor and graphics dies, four GDDR7 packages, PCIe lanes as copper traces, two SO-DIMMs, M.2 SSD, battery). Parts lit by `cpu`, `gpu`, `ram` (0..1), `lane`, `copy` (papers moving RAM -> CPU -> lanes -> GPU), `vram` opens the graphics chip's locker. World points: cpu (417, 736), gpu (640, 735), ram (875, 900), lanes (528, 838). Whole board at view (540, 900, 1).
- `pkg`: the Apple M-series package drawn in code (two LPDDR packages with etched markings left and right, the SoC under a polished lid with the Apple mark in the middle, passives, solder balls along the lower edge, a light sweep). `intro` (the MacBook push-in that fades into the package, param `inside`), `shared` (teal shared pool), `die` (the die wipes in: gold CPU cores, violet GPU cores, teal memory interfaces; `hiCpu`, `hiGpu`, `hiMem` light each), `thumbs` with `merge` (the laptop board's CPU, GPU and RAM fly in and shrink onto the package), `read`.
- `macro`: a DDR5 SO-DIMM drawn close up (DRAM packages with etched markings, passives, PMIC, label, gold fingers) with depth-of-field bands and a light sweep; `heat` turns the chips red with rising sparks.
- `desk` (processor = the thinker at a classroom desk), `library` (RAM = bookshelves, teal scan), `hallway` (PCIe = a locker-lined corridor at eye level; `copy`, `travel`, `narrow`, `heat`), `table` (one shared library table with two banker's lamps and readers; `read`, `gone`): the school metaphor drawn literally and big.

