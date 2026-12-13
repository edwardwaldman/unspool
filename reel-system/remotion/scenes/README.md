# Scene types (what shots.json can ask the renderer for)

Every shot has a `type`, `props` and `beats`. A beat is a visual change tied to a word (`word_index`); its `action` tells the scene what changes. Beats without an action still count as visual changes only if the scene reacts to them (see "default" notes), so always give an action. Add `"punch": true` to any beat for a punch-in zoom on that word.

Shot-level fields: `camera` (how the shot arrives, see below), `sfx` (on the shot change: `whoosh`, `pop`, `click`), `source` (short footnote tag, e.g. `"Ebbinghaus, 1885"`), `key` (true for key lines: the music ducks further), `line` (the spoken line, for humans), `overlays` (annotation layer, below), `focus` ([x, y] of the focal point: QA keeps the mascot off it; `push` zooms on it), `push` (slow push-in over the shot, e.g. `0.03`), `mascot` (`false` hides the mascot during the shot).

Color names: `text`, `muted`, `dim`, `accent` (electric blue), `gold`, `loss` (soft red), `good` (green, only for the "right" check).

## Camera (shot.camera)

- **Cuts** (the shot enters in place of the last one): `punch` (0.9 -> 1 scale), `slide-left`, `slide-right`, `slide-up`, `zoom-out`, `none` (hard cut).
- **Camera moves** (one continuous world): `pan-right`, `pan-left`, `pan-up`, `pan-down` put the shot one screen (1240 px) beside the last one and move the camera there; `dolly-in` puts it deeper (the camera flies through the old shot), `dolly-out` behind (the old shot shrinks away). The move takes 14 frames, starts 6 frames before the shot's word, blurs both shots with distance from the camera (depth of field) and moves the background slower (parallax). The incoming scene's clock starts with the move.
- **In-shot camera** (inside one shot): beat actions `cam:<x>,<y>,<z>` move the shot's own view so world point (x, y) sits at the stage centre, scaled z (e.g. `cam:430,980,1.2` pushes into the left half of an object; `cam:540,960,1` is back to normal). It starts 6 frames before its word and takes about 20 frames, eased. Works on `exploded` shots and every overlay: positions are given in the shot's world and go through the view, then pills, callouts and glyphs are clamped in screen space (they keep their size). `props.view` [x, y, z] sets the starting view. To push "through" an object across shots, end one exploded shot on the assembled object and start the next with the same parts and `camera: "none"`: the cut is invisible, then `cam` beats move inside it.

## Top-level fields (shots.json)

- `hook_payload_index`: word index of the hook's payload word.
- `caption_icons`: `{ "<word index>": "<icon>" }`.
- `caption_keys`: `[word indices]` that get the blue selection box (key nouns, numbers, the hook payload). Without it: numbers, words with an icon, and the hook payload.
- `mascot`: the Spool cue track, `[{ "word_index", "word", "pose", "side"? ("left" | "right"), "hold"? (seconds before relaxing to idle, default 1.8) }]`, or `false` for no mascot in this video. Poses: `idle`, `point` (toward the stage), `point-left`, `point-right`, `point-up`, `count-1` ... `count-5`, `stop`, `thumbs-up`, `facepalm`, `shrug`, `hands-together`, `wave`.

## Overlays (any shot)

`shot.overlays` is a list drawn over the scene in the shot's own space (it moves with the camera). Beat actions `show:<k>` / `hide:<k>` reveal / remove overlay k; an overlay with no `show` beat is there from the shot start. Positions are canvas px; the renderer clamps every overlay inside the side margins, the safe zones and out of the Instagram column (x > 940 below y 1000).
- `{ "type": "pill", "text", "index"?, "x", "y" (centre), "anchor"? [x, y] (dot + leader line), "color"? }`: dark translucent label pill; `index` shows as a small "02" before the text.
- `{ "type": "spec", "value", "unit"?, "sub"? (start with ">" for a chevron), "x", "y" (top-left), "color"? (gold), "decimals"?, "count"? (false: no count-up), "from"? }`: big number + unit + sub-line.
- `{ "type": "verdict", "kind": "cross" | "check", "x", "y" (centre), "size"? (96) }`: red cross / green check circle.
- `{ "type": "rings", "points": [[x, y], ...], "r"? (30), "color"? }`: white ring markers, popping 3 frames apart.
- `{ "type": "flow", "points": [[x, y], ...], "kind": "poor" | "rich", "dots"?, "speed"? }`: something moving along a path (blood, air, data): the path draws on from its first point (16 frames), then glowing dots stream along it with an arrowhead at the front. `poor` is blue (oxygen-poor blood), `rich` alternates red and gold (oxygen-rich); colours in style `flow`. Keep paths clear of labels.
- `{ "type": "glyph", "name" (icon), "text"?, "x", "y" (centre), "size"? (110), "color"? }`: an icon in a dark disc with a small label under it, for a destination that isn't drawn (the lungs, the body).

Icons (for `icon` props and `caption_icons`): brain, book, clock, calendar, check, cross, bolt, chart, quiz, phone, repeat, person, flask, star, eye, pen, hourglass, sparkle, target, heart, lungs.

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
- action `inside`: parts with `cover: true` (the outside view) fade out while the cut-open parts underneath scale up into place (prop `insideFrames`, default 18): the camera "goes inside" the object.
- references: any overlay `at` / `anchor` / `points` entry and any part `label_at` may be `"@name"` (a point or layer anchor of the shot's subject), `"@key.name"` (a named placement), with an optional pixel offset `"@lungs+40,-30"`. They resolve when shots.json is read (`resolveShots`, `timing-check`), so flows follow the real chambers and vessels and move with the art.
- Overlays (labels, callouts, verdicts) of a shot fade out over `camera.overlayExit` frames (style, default 8) before a camera move carries the shot away, so no old number rides into the next shot as a blurred ghost.
- Owner reference pictures are for style and anatomy only: the art is drawn from scratch in code, never traced, cropped or copied, and reference images are never committed (see `rules/visuals.md`, "Subject art").

## phone (and cta)
Phone mockup with one quiz card; `cta` is the same scene used for the end line.
- props: `app`, `cardTitle`, `question`, `options` [], `correct` (index), `url`
- actions: `card` (slide the card in; default shot start + 6 frames), `select:<i>` (tap option i), `url` (show the url under the phone)
