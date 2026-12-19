# Visual rules

Canvas: 1080 x 1920, 30 fps. The series look (colors, fonts, sizes, positions) lives in a style file, `rules/style-default.json`. Components read every color and size from the style file; nothing is hard-coded in a scene. To change the look for every future video, change the style file and note it in `changelog.md`.

## Layout and safe zones

- **Top 250 px and bottom 400 px are no-text zones** (Instagram / TikTok / Shorts UI covers them). No captions, labels, numbers or footnotes in y < 250 or y > 1520. Background and particles may extend there.
- **Caption band**: upper third, below the top safe zone. Caption block top at y = 300 (style: `captions.top`), max 2 lines.
- **Stage** (the illustration): y = 520 to 1440, centered. The focal object sits around y = 900 to 1000.
- **Footnote**: bottom-left, just above the bottom safe zone (baseline at about y = 1490): the word "Illustration" plus, when the shot shows a claim, a short source tag ("Ebbinghaus, 1885"). Small and muted; it never competes with the focal point.
- Side margins: 80 px minimum for any text.
- **Right-hand Instagram column**: below y = 1000 the right 140 px (x > 940) carry Instagram's like / comment / share / audio buttons. Nothing we draw sits there: no text, no label, no callout, no mascot (style: `safe.igColumn`). The renderer clamps labels, pills, callouts and verdicts to x <= 924 below y = 1000; scenes must not put their own content there either (the curve's x axis ends at x = 900, split panels end at x = 920).

## One focal point per frame

- Exactly one thing is the biggest, brightest, or moving fastest. Everything else is dimmer (60% opacity or less) or smaller.
- When a new focal point arrives, the old one dims or exits in the same beat.
- No more than 3 labels on screen at once.

## Captions

- 2 to 3 words at a time (group breaks at punctuation, after 3 words, or when the group would exceed ~17 characters), one or two lines in the caption band.
- **The phrase builds word by word** (style `captions.mode: "build"`). A word appears on the frame it is spoken; nothing is shown before it is said. The word being spoken is bright white, Inter 800. Words already spoken drop to a dim grey (`colors.pastWord`) at a lighter weight (Inter 500), so the eye always lands on the newest word. The line never reflows as words change weight: each word keeps the width of its bold form.
- **The selection box is for key words only.** The thin electric-blue outlined box with small square corner handles (a design-tool selection) goes on key nouns, numbers and the hook payload, listed in shots.json `caption_keys` (word indices). It lands on the key word's first frame and stays on it until the group changes; a key word stays white after it is spoken. At most one boxed word per group, and not every group needs one: the box means "this word matters".
- Numbers in captions are tinted warm gold (past numbers stay gold, slightly dimmed).
- Bold sans-serif (Inter), 78 px, high contrast against the dark background, with a soft shadow.
- A small inline icon may precede a key noun (`caption_icons` in shots.json: word index -> icon name). At most one icon per caption group, and only on nouns that matter.
- Captions are generated from words.json, so spelling equals the script. Never type caption text by hand.
- The older look (all words of the group shown, the box follows every word) is `captions.mode: "box"`.
- **Quiet captions** (`captions.mode: "quiet"`, owner reference #4): short chunks (up to 6 words / 36 characters) centred at about 62% height (`captions.quiet.y`, 1190), Inter 600 at 50 px, warm white with a soft dark glow and a soft dark scrim behind the chunk (`captions.quiet.scrim`) so they read over textbook text, a lit desk or a diagram; each word fades in on the frame it is spoken; no blue box, no gold numbers. Choose it in the style file when the video carries a colour code (gold and blue already mean something in the diagram) or when the picture should lead: a quiet line under a rich image. The word-by-word build mode stays the default for the dark explainer style.

## The mascot (Spool)

Spool is the series' presenter: a small cotton-reel character (cream wooden flanges, blue thread windings, big friendly eyes, thin arms with white cartoon gloves, gold shoes, a loose thread tail that sways). It is our own character, drawn in code (`remotion/lib/Mascot.tsx`); never swap in a person, a celebrity likeness or anyone else's mascot. It is the retention anchor: the viewer's eye returns to it between beats, and its pose tells them how to feel about what was just said.

- **Hidden in the real-world desk** (style `mascot.hideIn: ["desk"]`, owner reference #4): a cartoon spool standing on a photographic desk breaks the illusion, so Spool appears with the switch to the chalk explain mode and goes again when the video returns to the desk (no fade on a `switch` cut). In chalk mode it keeps its normal look and poses.
- **On by default** (style `mascot.enabled`). Turn it off for a whole video with `"mascot": false` in shots.json, or for one shot with `"mascot": false` on that shot (it fades out and back in over 6 frames). Turn it off for a shot only when the shot needs the bottom corner (rare: the bottom band is a no-text zone anyway).
- **Placement**: a bottom corner, 250 px wide, feet about 30 px above the bottom edge. It is not text, so it may sit in the bottom 400 px band. Default is the bottom-left corner. It may switch to bottom-right (a cue with `"side": "right"`; it hops across), but on the right it must stay clear of the Instagram column: its reach (hands included) ends left of x = 940. It never covers the captions, a label, a callout, a verdict, a part of an exploded view, the footnote, or the shot's focal point; keep stage content above y = 1520 and out of its corner and this holds by construction. QA checks it.
- **Poses** (shots.json `mascot` track: `[{word_index, pose, side?}]`, one cue per cue word):
  - `idle`: gentle breathing and bob, blinks. Every pose relaxes back to idle about 1.8 s after its cue unless another cue comes first.
  - `point` (toward the stage: up-right from the left corner), `point-left`, `point-right`, `point-up`: when a new focal object arrives, on its name.
  - `count-1` ... `count-5`: holds up that many fingers on a spoken count ("one", "first", "two", "four times"). Two fingers is a peace sign; fine.
  - `stop`: flat stop-hand on "no", "don't", "stop", "zero", "skip", "isn't".
  - `thumbs-up`: on a win, a success, "done", the right way.
  - `facepalm`: on a mistake, the classic error, a self-own ("they felt more confident").
  - `shrug`: on a surprise, "nonsense", an open question, the twist set-up.
  - `hands-together`: on "only", "just", a plea.
  - `wave`: on the brand name or a greeting.
  - `yawn`: eyes shut, a tall open mouth, arms up in a stretch; for a video about yawning (or tiredness), on the word "yawn" (first used in how-do-people-yawn).
- **Pose changes** ease with a small squash on the change, then one overshoot and settle (a spring). Never more than one overshoot. Eyes follow the pointing direction.
- **Density**: about one cue every 1 to 3 seconds. Fewer and the mascot looks dead; more than one every 0.5 s and it fidgets. Not every word deserves a pose: pick the words a presenter would gesture on.

## Labels, index tags and spec callouts

Two label styles, both allowed in one video:

- **Leader-line labels** (the older style, used by `stat`, `curve`, `portrait`): small-caps label with wide tracking at the end of a thin white leader.
- **Pill labels** (new): a small dark translucent rounded pill (`style.pill`), white sentence-case text, Inter 600, 30 px, with a thin white leader line to a dot on the thing it names. Use them for parts, steps and anything you'd point at. Pills pop on with one overshoot (scale 0.8 -> 1).
- **Running index tags**: when the video walks through a list (parts, steps, fixes), each item gets a two-digit index shown as a small superscript before its name ("02 Testing", the 02 small and muted). The index belongs to the item for the whole video: when the item's turn comes again, its tag reappears with the same number. Same item, same number, every time; one list per video. QA checks it.
- **Spec callouts** (`spec` overlay): a big number + a small unit + a tiny sub-line, on a dark translucent card: "254 studies / > average recall, same study time". Use it when the script states a quantity that is the point of the line. The number is gold (house rule for numbers); a numeric callout counts up unless the in-between values would read as wrong facts (a count of studies, a year), then it pops in whole (`"count": false`).
- No more than 3 labels, pills or callouts on screen at once (index tags count with their pill).

## Flow arrows (things that move)

- When the script describes something travelling (blood, air, a signal, money), show it travelling: a `flow` overlay along the real path, revealed on the words that describe that leg, with glowing dots streaming along it and an arrowhead at the front. Earlier legs keep running, so by the end the whole circuit is visible.
- Colour by state only when the state is the point: blue (`flow.poor`) for oxygen-poor blood, red-gold (`flow.rich`) for oxygen-rich. Otherwise use the accent blue.
- Paths stay clear of labels and callouts (route them round, or move the pill) and never cross the caption band.
- Organs and anatomy: either simple 2.5D shapes in the house palette or a painted original illustration (see "Subject art"); never gore, never photos.

## Right / wrong verdicts and ring markers

- **Verdicts**: a filled circle with a white cross (soft red `loss`) on the wrong way and a white check (green `good`) on the right way. They land on the words that judge (`timing.md`), pop with one overshoot and a ring pulse, and the wrong side dims. Green appears nowhere else in the series: it means "right".
- **Ring markers**: thin white rings popping onto every point being referred to ("these six screws", "each of these sessions"), 3 frames apart. Up to about 8 rings; more and it becomes noise.

## Camera: one continuous world

- Shots live in one world; by default the camera **moves** between shots that continue an idea (`pan-left`, `pan-right`, `pan-up`, `pan-down`, `dolly-in`, `dolly-out`) instead of cutting. A pan carries the old shot out of frame as the new one arrives; a dolly flies through the old shot into the next.
- **Depth of field**: whatever the camera is not looking at is soft. During a move, both shots blur with distance from the camera (up to 14 px); the shot at rest is sharp. Inside an exploded view, focusing a part softens the rest (`focus:<i>`).
- **Parallax**: the background grid and particles move slower than the shots (style `camera.parallax`), which is what makes the space read as continuous.
- **In-shot camera**: inside one exploded shot the camera can push in on the part being described and pull back for the total (`cam:<x>,<y>,<z>` beats, z 1.1 to 1.3). This is how a walkthrough moves "through" an object: end the hook on the assembled object, cut invisibly (`camera: "none"`) to the same parts in the next shot, then push from part to part. Labels and callouts keep their size and are clamped in screen space; check each view in the stills. One move per walkthrough beat, never more often than every 1.5 s.
- **The brand shot lingers** (owner, 2026-12-13: "Make the unspooo thing a bit linger"). The Unspool/CTA shot shows the product working, in order, and holds 1.5-2 s past the CTA line (timing.md 13) so a viewer can read the final screen (the quiz card with its answer picked). Quiet captions clear 0.4 s after the last word before a pause longer than 1 s (`captions.quiet.holdClear`), so no line sits over the product while it holds. Never cut away from the product within 0.5 s of the CTA's last word.
- **The brand shot shows the address** (owner 2026-12-13: "it should say unspool.cc on the phone"): the phone header carries "unspool.cc" in lime for the whole CTA, never under a card; each new card is opaque from its first frame so no earlier screen text ghosts through; Spool stays fully in frame (studio style bottom 36).
- **Hard cuts stay available** (`punch`, `slide-*`, `zoom-out`, `none`) and are right when the subject changes completely (a new study, the CTA). Aim for at least a third of shot changes as camera moves, and never more than three cuts in a row.
- Parts animate into place rather than appearing: drop in from above, tip at an angle, then lock (`drop:<i>`); burst apart and come back together (`burst`, `assemble`).
- **Texture**: a fine film grain over the picture (style `grain`, 7% overlay) and soft contact shadows under every object. Warm accents (gold, the mascot's cream flanges) against the cool navy background.

## Default style ("premium dark explainer")

- Background: deep navy to near-black radial gradient, faint drifting particles, soft vignette.
- Illustrations are "magnified diagrams" built from simple shapes: circles, rounded rectangles, lines, arcs. Thin strokes (3 to 6 px), soft glow on the accent element only.
- Leader-line labels: a thin white line from a point on the illustration to a small-caps label with wide tracking ("FORGOTTEN", "1 HOUR"), with a small dot at the anchor. The label stays inside the 80 px side margins and out of the Instagram column (the renderer clamps it), and the line never crosses the label or its sub-line.
- Palette: electric blue (#3B82F6) for structure and selection, warm gold (#F5B942) for energy, numbers and highlights, white for text, muted slate for secondary elements, a soft red (#F87171) only for loss / wrong, green (#4ADE80) only for the "right" check.
- 2.5D objects (exploded views): layered flat shapes with a darker extruded side, a light top edge and a soft contact shadow, or a painted subject illustration (below). No traced art and no photos in frames (photos are references only).

## Real products and real logos (owner, 2026-12-13)

- **Extremely realistic animated, not photos; photos are references only** (owner 2026-12-13: "Good but it should be extremely realistic animated not photos and the Nvidia logo should fit in the element"). Every product, part and place in a frame is drawn in code (layered SVG/CSS in Remotion, or a real 3D render) with physically plausible materials: brushed aluminium with a moving anisotropic highlight, glossy black glass with reflections, solder mask with copper traces and vias, gold contacts, chip lids and packages with etched markings, keycaps with legends; studio light, soft and contact shadows, floor reflections, depth of field. Everything moves: a slow continuous push-in (style `camera.drift`), light sweeps across metal and glass, fans spin, parts lift off, screens update. Photos are studied and recorded in refs.md, never shown in a frame. The only files a video composites are logo vectors (with LICENSES.md).
- **A logo fits its element.** On a chip badge tile the brand mark sits inside the tile's inner box at the same size and alignment as the other tile's mark (the NVIDIA eye mark at the Apple mark's height, the NVIDIA wordmark left-aligned with the chip name), in the brand's own colours from the Commons file (NVIDIA green #76B900 eye, white wordmark on a dark tile), in its own proportions: never squashed, never on a sticker-like patch, never a mark on a product that does not carry it.

- **Every element on screen has a reference image recorded in refs.md (element → image URL, licence); real products are drawn photoreal from those references or composited from freely licensed photos [superseded the same day: drawn and animated only, photos are references only, see above]; real logos only on the real brand's product, from official/Commons vector files, credited, never implying endorsement** (owner 2026-12-13: "Look at how realistic his graphics look compared to ours and look at how he gets real logos and real laptops and makes them look really good so make sure to reference an image for every element you use").
  - "Every element" means each product, part, prop, place and logo: each laptop, the board, a RAM stick, a graphics card, a chip package and its die, a slot, a phone, a locker, a desk, a lamp, a stack of paper, a stopwatch Spool holds. refs.md has one `## <element>` section per element with its image(s) (URL, licence, author) and a "Draw it like this" note; refs/refs.json holds the same as data. When a free image honestly cannot be found, cite reputable web pages for it instead (read only); never leave an element out.
  - (Superseded 2026-12-13 for products: photos are references only.) Any file composited in a render (now: logo vectors) is free-licensed only (CC0, public domain, CC BY, CC BY-SA), never stock previews, watermarked, press-kit or "all rights reserved" images. Cut them out onto black, grade them to the scene, and commit them in `output/<slug>/assets/` (Remotion's public dir for that video) with `assets/LICENSES.md` listing each file's source page, author, licence and what was changed. Credit them in the shot's footnote source ("Photo: <author>, <licence>").
  - Logos: official marks from Wikimedia Commons vector files (public-domain or trademark-only marks), drawn only on that brand's own product or chip (the Apple mark on the Apple chip, the NVIDIA mark on the NVIDIA GPU), credited in refs.md and LICENSES.md. A comparison is labelled with facts (chip name, memory, a cited number), never "sponsored by", never next to the Unspool name, and never as if the brand endorses Unspool. No logo on a generic or unnamed product.
- **Studio look** (style `rules/style-studio-black.json`, scene `studio`): pure black, one soft key light, contact shadows and floor reflections under products, depth-of-field bands on macro shots, saturated accents only (gold processor, violet graphics, teal memory, red loss, green winner). Heroes fill about 90% of the frame width (the race laptops, the board, the package). Product art may run under the IG column; text, labels, callouts and Spool never do. The footnote band (y > 1400) and the top safe zone fade to black. Spool is 340 px in this style, so the footnote sits to its right (left 500, 22 px) and on-screen sources stay short (16 characters or fewer); pills sit above y 1320, clear of Spool's reach.
- **A move every 2-3 s**: a new setup or a real camera move (a push-in, a pan, a fly-through) at least every 2-3 s, and push-ins between levels (laptop → board → package → die) instead of holding one diagram. Metaphors are drawn literally and big at eye level (a desk for the processor, a locker for graphics memory, a library for RAM, a hallway with photocopies carried down it for the bus, one shared table for unified memory), not only as labels on a top-down board.
- **Spool with props**: in studio videos Spool (340 px) changes pose on most lines and can hold a prop drawn in the right hand (`prop`: `ram`, `stopwatch`, `papers`, `chip`) on the line that names it; never over the subject or the footnote.

## The journey: one camera, deep zoom (owner, 2026-12-13: "look how they zoom in on the graphics and the detail")

- **One world, one continuous camera, no cuts** through the whole explainer (studio setup `journey`, remotion/lib/studio/journey.tsx). Everything the explainer shows is built once in one large 3D world (the two laptops, the board inside the gaming laptop, the logic board and package inside the Mac) and a single camera flies through it: laptops → inside one laptop → a part → the part's surface → across to the next part → back out to the laptops at the end. Shots that share the journey use camera `join` (no fade, no settle), so a shot change is only a caption/overlay boundary.
- **Deep zoom levels**: go 3-4 levels deep, each a 3-10x scale-up (laptops ~0.5, board ~1, part ~5-7, surface ~20). The deepest shot shows one package filling the width with its engraved marking readable, its solder balls and the 0402 parts round it. Macro detail is vector and drawn large in its own 3D layer (`HiLeaf`: a 3D layer is rasterised at its own CSS size, so small art goes blocky at 20x).
- **Detail appears as you arrive**: wide shots stay clean; at each level new detail builds in as the camera lands (the deck lifts off, chips extrude, solder balls show, the marking types on).
- **The zoom lands on the word**: each move is eased in-out over 0.6-1.2 s and settles exactly on the caption word that names its part (keys `t` = the word's start). Between landings the camera drifts (1-3 % scale per second plus a slow orbit), never static. Moves never overlap: a move starts at or after the previous landing.
- **The metaphor grows out of the hardware**, in place: the processor die rises into a lit tower (the thinker), the graphics memory rises into lockers, the RAM packages into bookshelves, the PCIe lanes become the hallway at ground level with the copies travelling down it, the package lid becomes the shared table with a glowing ring seen from above. No separate metaphor scenes.
- **Highlighting a part** (owner, 2026-12-13: "look how it highlights a component"), the same rule for every part:
  1. **One colour per part, and the caption box matches it.** In a hardware explainer: processor purple, graphics green, RAM amber, shared memory lime (iso.tsx `HL`). The key word's selection box is drawn in its part's colour (shots.json `caption_colors`: word index -> colour); other key words keep the accent blue.
  2. **The part lights up on its word.** Before the word it stands dark or neutral (grey cells); on the word its cells switch on in its colour from the bottom row up over about 0.4 s, like office lights coming on, with a soft glow spilling onto the board round its base. Parts not being named stay dark; a part named earlier keeps a dim glow and recedes.
  3. **The part comes alive**: thin glowing circuit paths trace across the lit die in its colour.
  4. **The callout points at the part**: a ring dot ON the part in its colour, a thin leader line, and a small label in open (darkened) space with three lines that appear as the voice says them: PART TYPE in spaced capitals, the real model in grey (check it: research.md), the metaphor role in the dimmest text. It fades when the camera leaves. Big number callouts (16 GB, 64 GB/s, 640 pJ) stay; no other tag labels; the footnote only shows a source.
  5. **The camera pushes in while it lights**, so the part grows to fill about 80-90 % of the frame.
  6. **Hand off to the next part**: before the camera moves on, a glowing trace in the next part's colour runs along the board toward it, and the camera follows it.
- **Camera look**: a vignette always; on macro shots (scale > 7) a soft blur toward the frame edges (fake depth of field); specular sweeps across metal and glass; dark background so the hardware glows. The hero part fills about 90 % of the width; Spool stays in the bottom third and keeps a pose per line.
- **Never put geometry behind the eye**: anything that would reach toward the camera past the perspective distance blanks the whole frame in the render browser. The journey draws only what is near the focus (a level-of-detail crop of the big drawings, `reach`) and sets the perspective from what it draws; check every landing in a preview before the full render.

## Detail at every frame (owner reference #8, 2026-12-13: "Use this to practice your detail look at every frame", "Pay attention to every frame and how much detail they add")

Studied frame by frame at 30 fps: the reference has 10-70 separate small true-looking things on screen in every beat (about 25 on average), and none of it is decoration. The general lessons (not its content):

- **Count the details per beat, and plan for 20+.** A detail is anything a viewer could point at: a silkscreen designator (J1, C21, U7, TP2), a via, a solder pad, a chip marking, a screw hole, a seam, a vent slot, a port rim, a grain line, a reflection, a glow, a strand, a tag, a readout. A wide shot may drop to about 10; a macro shot should carry 20-40. Write the target next to each beat in the shot plan and count it again on the stills (visual-review.md).
- **Real anchor first, then x-ray.** Open on the real object in a real setting (a laptop on a wood desk), then dissolve its casing to glass to show the inside, instead of cutting to a diagram. Keep the outside faintly visible while the inside is lit.
- **Surround the hero part with true small parts.** Around any part you name, draw what a real board has there: reference designators in white silkscreen, gold pads, tented vias and a row of stitching vias along the edge, 0402 passives with metal end caps, a mounting hole, test pads, a crystal with its frequency, traces a shade lighter than the solder mask, length-matching serpentines on a differential pair. Never a lone part on a flat colour.
- **Pin and wire tags read "NAME n"**: the name in white, the number dimmer, a short leader, a dot in the part's colour. Tag only the pins being said.
- **Highlight with the material, not an outline.** Gold brightens toward cream-white with a bloom in the part's colour; a lit trace glows along its length; parts not named stay as they are.
- **Glass housings.** A shell (steel, plastic) shown as tinted glass lets the inside and the outside be seen at once; keep its edge highlight and a moving specular sweep.
- **Numbers live in the scene.** A readout sits beside what it measures: big white number, small grey unit, counting up with ease-out (a decimal phase for values like 5.0), a thin bar for comparison when two rates are shown.
- **Show the source as an object** when the fact is "who says so": our own typeset of the document's page, with its keywords highlighted on the word, and a tag saying it is typeset.
- **Tiny honesty tags**: one small grey line per beat, bottom of the stage ("Illustration · not to scale", "X-ray view", "Cutaway", "Data shown as dots", "A maker convention, not a USB rule"). It never competes with the caption.
- **Materials everywhere**: wood grain with flecks, bead-blasted aluminium with a polished chamfer, gold with a specular streak, the FR4 edge of a board, braid dots and copper strands in a cable section, a contact shadow under every object.
- **Camera between subjects**: eased pushes and pulls land on the word; a fast move between two subjects gets a short motion blur; macro shots get the soft edge blur.

## Real 3D for objects (owner, 2026-12-13: "Why are some of our elements 2d while there's are 3d like in real look at the difference there's is 3d while ours is 2d trying to look 3d. Look at every frame and learn from it")

- **Every physical hero object is a real 3D mesh**: connectors, ports, plugs, cables, chips, boards, devices, desks and props. Each one is modelled in three.js with real thickness, bevels and depth, PBR materials, real lights, shadows, ambient occlusion and a perspective camera (remotion/lib/3d, documented in scenes/README.md "3D kit"). Layered SVG/CSS pretending to be 3D (flat cards tilted in CSS, painted gradients standing in for metal, blurred divs standing in for shadows) is no longer used for objects.
- **2D is only for words and diagrams**: captions, callouts, leader lines, part labels, pin tags, readouts, honesty tags, Spool, the CTA, charts and schematic diagrams. Labels point at projected 3D points (`rig.project`), so they stay on the part while the camera moves.
- **What made the reference read as 3D** (30 fps study, lessons only, nothing traced or copied):
  - **Perspective and foreshortening**: a real camera with a field of view of 25-35 degrees. Parallel edges converge, and near parts are bigger than far ones. The camera always orbits slowly (0.3-1.5 degrees per second) and dollies (1-3 % per second), so the parallax proves the depth.
  - **Thickness and bevels on everything**: the sheet-metal shell is 0.3 mm thick with a flared mouth and retention tabs. Plastic has rounded edges, the board shows its FR4 edge, and the aluminium has a polished chamfer.
  - **Materials do the work**: gold with an anisotropic streak, glossy blue plastic with a clearcoat, bead-blasted aluminium, nickel steel, solder mask over copper (the traces raised and lighter through the mask), the FR4 edge, the cable jacket, braid and foil.
  - **Light**: a big soft key, a rim light that separates the object from the black, an environment that metal and glass can reflect (softboxes on black), and a contact shadow under every object.
  - **Depth of field** on every close shot (the focus on the subject, the background soft), and **motion blur** on fast moves (rendered from sub-frames, not a blur filter).
  - **Glass cutaways**: the housing fades to tinted glass with a fresnel edge, so the inside and the outside are seen together.
- **How**: `node pipeline/render3d.mjs output/<slug>` renders the world (`world3d.json`, from make-shots.py) frame by frame into `render/public/3d`, and `--stills t...` gives quick checks. The Studio setup `usb3d` (or another `*3d` world) composites the frames under the 2D layer. Check stills of every beat before the full render; a blown highlight, a black frame or a cropped object is fixed in the scene, not hidden with a gradient.
- **Owner decisions (2026-12-13, "3 yes all good")**:
  1. **Hands**: generic, made-up 3D hands may hold or plug in a cable, plug or stick, as in the reference. They are our own model (lib/3d/parts.js `hand`, a knit sleeve, no jewellery or identifying marks), never a real person and never a photo.
  2. **Full frame height on macro beats**: close-up beats may use the whole 1080 x 1920 frame. The 3D layer is rendered 1920 tall, with the camera keys composed for the top 1500 px. Inside the world's `frame.full` windows the subject moves to the frame's middle and the bottom band fades away. Spool is hidden on those beats (shot `"mascot": false`). Captions keep the top safe zone, and the footnote sits on a soft shade.
  3. **CC BY-SA images as references only**: a CC BY-SA image may be studied as a reference and recorded in refs.md with its licence. It is never shown in a frame and never committed. Files shown or committed stay CC0, CC BY or public domain.
- **Detail stays**: the detail count per beat ("Detail at every frame") applies to the 3D models, so model the real small parts (springs, tabs, vias, 0402 parts, designators, braid wires). Do not paint them on.

## Subject art (real things drawn as layered illustrations)

- A real subject that the video takes apart (an organ, an engine, a flower) is drawn as an **original layered illustration in code**, not as generic blobs or pills: separate named parts (each chamber, vessel, valve) that can move, light up and carry labels, and named anchor points (valves, openings, "left" / "right", flow waypoints) that overlays and flow paths snap to. Recipe and API: `remotion/scenes/README.md`, "Subject art".
- Painted look: deep, saturated base colours with a radial gradient per part, a soft inner shadow at the edges, a specular highlight top-left (light from the top-left), a thin rim light on the outer edge, fine fibrous texture where the material has grain, a soft drop shadow under the whole subject. Anatomically correct orientation and proportions (for anatomy: anterior view, the subject's right on the viewer's left); simplified, never gory.
- When the video goes inside the subject, give it a matching section view (same canvas and anchors) and cross-fade into it with a slight scale (`inside`), so the cut-open object is visibly the same object.
- The subject fills the middle of the frame (roughly y 560 to 1440, inside the side margins, clear of the IG column and Spool's box); labels and callouts sit beside it, not on the busiest parts.
- **Always look it up, a lot** (owner, 2026-12-13: "Make sure to always do a lot of internet reference for reels"). Every thing a video shows is a refs subject: each real object and prop, anything on a screen (an app, a phone UI), and every kind of chart or diagram (a forgetting curve, a bar chart). Usually 4-8 subjects, 5-8 searches each, up to 12 images per subject from both Openverse and Wikimedia Commons. make-reel will not build a shot list until refs.md is filled in for every subject (`--no-refs` only for a video that draws nothing real). Look at every contact sheet and every image, and write in refs.md how the references changed the art. Open-licence image libraries hold few app screenshots: when a screen subject comes back thin, also read UI pattern pages and platform layout guides on the web (read only; never download or copy their images) and cite them by name and address in that subject's refs.md section. Note rate limits and thin subjects in refs.md's search log.
- **Never draw a real subject from memory.** Every video runs the refs stage first (`pipeline/stages/refs.mjs`): it searches free-licensed sources (Openverse, Wikimedia Commons) for up to 12 references per subject from different views, and refs.md holds the drawing notes (orientation, parts and where they sit, proportions, colours, the inside view, common mistakes, a checklist). Look at the contact sheets and follow refs.md before drawing or placing a label. If refs.md is missing or thin, get references before drawing, not after.
- References (found or sent by the owner) are study material: they inform anatomy, shape and style. Drawn art stays original (never trace). Found images stay local (gitignored) and refs/refs.json records each one's source page, licence and creator; the only exception is a free-licensed photo or Commons logo composited into a video under "Real products and real logos", which is copied into `output/<slug>/assets/` with LICENSES.md.
- **Owner reference images inform style and anatomy only.** Never copy, trace, crop or derive from them, never put them in a video, and never commit them to the repo (stock previews are unlicensed). Draw from scratch.

## Motion vocabulary

Use these; nothing else without adding it to this list:

- **Punch-in zoom**: 1.00 -> 1.06 scale over 6 frames on a key word, settle back over 12.
- **Slide-in**: new element enters 60 to 140 px from left/right/below, 10 frames, ease-out.
- **Kinetic type**: words of a phrase pop in one by one on their spoken word (scale 0.85 -> 1, 8 frames).
- **Number count-up**: digits roll from 0 (or a stated start) to the value over 15 frames, ease-out. Never count through values that read as wrong facts: a decade ("1880s") or a year with a suffix appears whole, without counting.
- **Simple icons and shapes**: drawn with SVG, stroke-draw on (dash offset) over 12 to 20 frames.
- **Phone / screen mockup**: rounded device frame with a single card of content; content slides up into it.
- **Line draw**: charts draw left-to-right, eased.
- **Exploded view / burst**: parts fly apart from the assembled object with a 3-frame stagger and one overshoot, tilting slightly; `assemble` reverses it.
- **Pulse**: an organ that beats can squeeze gently (3 to 4% scale, upper parts then lower parts, at a resting rate), never a bounce.
- **Flow**: a path draws on from its start over 16 frames, then dots stream along it.
- **Drop and lock**: a part drops in from above, tipped about 14 degrees, then rights itself and settles.
- **Pop with overshoot**: pills, index tags, callouts, verdicts and rings scale in with one overshoot (cubic-bezier 0.34, 1.56, 0.64, 1).
- **Camera pan / dolly**: 14 frames, eased in-out, centred on the word (see `timing.md`), with depth blur.
- **Mascot pose change**: squash, one overshoot, settle (spring).

Every animation is eased in and out (cubic bezier / spring). Nothing linear except constant ambient drift. No spinning, no bouncing more than one overshoot, no wipes, no star transitions, no whip-pans longer than the 14-frame move.

## Two worlds: the real desk and the chalk explain mode (owner reference #4)

A video can open in a **real-world cold open** and then cut hard to an **explain mode**, and come back to the real world at the end. The style for this look is `rules/style-desk-sketch.json` (it extends the default).
- **The desk** (`desk` scene): a macro shot of a warm wooden desk with the things the topic is about (textbook, highlighter, index cards, phone with a live app screen, mug, lamp), painted from the refs stage's references, never from memory. Low camera angle, shallow depth of field (one sharp band, the rest blurred by distance), a warm lamp pool, vignette and grain, slow macro push-ins and rack focus between props. The claim sits on a physical prop (a sticky note in a holder with the source and the number, a stamp on the page): see `hook.md` pattern 12.
- **The switch**: camera `switch`, a hard cut on the first word of the explanation with one chalk-white flash frame and a tiny settle. No fade or slide: the change of world is the beat.
- **Chalk explain mode** (`sketch` scene): charcoal background (radial, a few large blurred bokeh discs drifting slowly), wobbly white chalk lines drawn stroke by stroke on their words, small hand-lettered UPPERCASE labels (Patrick Hand, 30-40 px), hatching instead of flat fills. Lines are seeded, so a line wobbles the same way on every frame (no boiling).
- **One growing diagram**: the explanation is one diagram that grows. Each new part is drawn in the main area (y 470-1100, above the quiet captions); when the next part arrives, the finished one shrinks into the header strip (y ~300-450, three slots) so the argument stays visible. A part can come back from the header to the main area for the twist (the same chart, new numbers).
- **Colour code means one thing**: pick two accent colours and give each one meaning for the whole video, written in the style file (`code.legend`). Example: gold = rated high utility (testing, spacing, self-testing), blue-grey = rated low utility (highlighting, rereading), chalk white = moderate or neutral, soft red only for the final cross. Every bar, grid cell, label and stamp follows it; never use gold for decoration in such a video. Side-by-side comparisons get matching colour stripes (hatched bars in the code colour) and count-up grids (10 x 10 cells filling one by one while the number counts up).
- The end returns to the desk and the same framing as frame 0 for the loop, with the product shown on the phone in the shot.

## Scene types the renderer provides

`stat`, `curve`, `bars`, `syllables`, `portrait`, `timeline`, `kinetic`, `split`, `phone`, `cta`, `exploded`, `desk`, `sketch`. Any shot can also carry `overlays` (pills, spec callouts, verdicts, ring markers). Their props and what each beat does are documented in `remotion/scenes/README.md`. If a beat needs something none of them can show, add a scene type (and document it) rather than forcing the wrong one.
