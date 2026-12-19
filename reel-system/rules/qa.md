# QA checklist (run on every render before showing anyone)

The QA stage (`pipeline/qa.mjs`, also runnable on its own: `node pipeline/qa.mjs output/<slug>`) does the mechanical checks, extracts stills, and asks for a visual review. Nothing is "done" until every **must** item passes. If anything fails: fix it, re-render, and run QA again, up to 3 fix rounds (round 1 is the first render; at most 4 renders). Record every round in qa-report.md.

## 1. Stills (ffmpeg)

Extract to `output/<slug>/frames/`:
- 0.0 s, 0.5 s, 1.0 s
- every visual change (each shot and each in-shot beat), taken 5 frames after the change so the new visual has landed
- every mascot pose change, 8 frames after its cue (once the pose has landed), unless another still is within 6 frames
- the last frame
- plus `contact-sheet.png`, a grid of all stills, for a fast first look

## 2. Look at every still (visual review)

For each still, answer:
- **Safe zones (must)**: is all text (captions, labels, numbers, footnote) between y = 250 and y = 1520? Nothing in the top 250 px or bottom 400 px except background and the mascot.
- **Instagram column (must)**: below y = 1000, is the right 140 px (x > 940) empty of text, labels, callouts, verdicts and the mascot?
- **Mascot (must)**: does the mascot cover any caption, label, pill, callout, verdict, part or the focal point? Is it whole (no hand cut off by the frame edge)? Does its pose match the word (fingers = the spoken count, stop-hand on "stop"/"no", facepalm on the mistake)?
- **Index numbers (must)**: does every index tag agree with the same item's number in earlier stills?
- **Readable (must)**: is every word legible at phone size, high contrast, not over a busy area?
- **Spelled right (must)**: does every word match the script? Any odd hyphenation, missing letters, wrong number?
- **Not cut off (must)**: is any text, label or shape clipped by the frame edge or by another element?
- **No overlap (must)**: do captions collide with the illustration or labels? Do two labels overlap?
- **Not blank (must)**: is there a frame that's just background, or an illustration still waiting to appear?
- **One focal point (should)**: is it obvious where to look?
- **First frame hooks (must)**: does the 0.0 s still already show the hook payload (number / claim) and a caption, with something visibly mid-motion?
- **Last frame (should)**: does it look intentional and lead back to the first frame?

Write PASS / FAIL per still with a one-line reason for anything that isn't a clean pass.

## 2b. Subject art against the references
- For every still that shows a real subject: compare it with refs.md and the contact sheets in refs/. Orientation correct (anatomy: the subject's right on the viewer's left), every part in the checklist present and in the right place relative to the others, plausible proportions, labels and flow paths on the right parts. Any mismatch is a FAIL.
- A video whose subject art was drawn with no refs.md is a FAIL: run `./make-reel --only refs --slug <slug>` first.
- **Enough references (must)**: refs/refs.json covers every object, screen and chart type the stills show (not just the main subject), with several images each from more than one source where the sources allowed it (rate limits are noted in refs.md); refs.md says how the references changed the art. A thing on screen with no refs subject is a FAIL (owner, 2026-12-13: "always do a lot of internet reference").

- **Every element referenced (must, owner 2026-12-13)**: every element visible in any still (each product, part, prop, place and logo) has its own `## ` section in refs.md with at least one image URL, its licence and author (or cited web pages when no free image exists). An element on screen with no entry is a FAIL. The timing check also refuses a shot whose `refs` list (shots.json) names an element missing from refs.md.
- **No photos in frames (must, owner 2026-12-13)**: every product, part and place is drawn and animated in code; no photograph appears in any still (`output/<slug>/assets/` holds only logo vectors and LICENSES.md). Something visibly moves in every still (camera drift, light sweep, fan, screen). A photo in a frame is a FAIL.
- **Logos fit (must)**: each brand mark sits inside its element at the same size and alignment as its sibling (badge tiles side by side), brand colours and proportions from the Commons file, no squashing, no sticker patch. Any miss is a FAIL.
- **Photos and logos licensed (must)**: every file under `output/<slug>/assets/` is listed in `assets/LICENSES.md` with source page, author and a free licence (CC0 / PD / CC BY / CC BY-SA) and is credited in that shot's footnote; no stock, watermarked or press image. A real logo appears only on that brand's own product, is labelled factually and never reads as an endorsement of Unspool. Any miss is a FAIL.
- **Realistic (should)**: compare each product still side by side with its reference image: proportions, materials, colour (silver reads silver, not warm), screen inset and bezel, keyboard and ports, printed markings on packages. Write what differs.

## 2c. Real-world desk and chalk explain mode (owner reference #4)
For videos in the desk + sketch style, also check:
- **Desk reads as real (must)**: wood, props and light look like a photograph (shallow depth of field, lamp pool, grain), no hard plane edge or empty band anywhere in frame, the props match refs.md (highlighter chisel tip, ruled index cards, sticky note proportions).
- **Claim on the prop is readable (must)**: the sticky note / stamp text is legible when the camera rests on it, and spells the claim exactly as sourced.
- **Sharp where it matters (must)**: the thing being talked about is in the sharp band (rack focus done before the word); captions and the footnote stay readable over the desk.
- **Switch is hard (must)**: the cut between desk and chalk is one frame plus the short flash; no cross-fade, no ghost of the old world.
- **Chalk lines are stable (must)**: lines do not boil between frames; strokes are drawn on, not popped.
- **Diagram grows (should)**: finished parts sit in the header strip, thumbnails inside the side margins and not overlapping each other.
- **Colour code holds (must)**: every gold thing is in the gold meaning, every blue-grey thing in the blue-grey meaning, in every still; captions do not add colour.
- **Spool**: hidden on the desk, present in chalk mode, never over the diagram.
- **Loop (should)**: the last frame matches the first frame's framing.

## 3. Timing (`pipeline/timing-check.mjs`)

- **Must**: every shot/beat `word` matches `words[word_index]`.
- **Must**: every beat within 2 frames of its word's start.
- **Must**: no gap over 3.0 s without a visual change (from 0, between beats, and to the end).
- **Should**: no gap over 1.5 s.
- **Must**: a change before 0.5 s; first word starts by 0.2 s; hook payload word by 1.2 s; first line 8 words or fewer.
- **Must**: video ends 0.2 s (+/- 1 frame) after the last word.
- **Must**: duration 25 to 60 s (owner 2026-12-13: "make the reel shorter"; aim for 25-35 s).

## 3b. Layout (from shots.json + the style file, in the same check)

- **Must**: every mascot pose exists (see `visuals.md`), every cue lands on its word +/- 2 frames.
- **Must**: the mascot's reach box (body plus hands, on each side it uses) never meets the caption band, the right Instagram column (x > 940 below y = 1000), the footnote, or any overlay, exploded part, pill label or `focus` point of a shot it is on screen for.
- **Must**: index numbers are consistent: one number per item, one item per number, across the whole video.
- **Should**: no label or callout needed the renderer to pull it more than 40 px back inside the safe area (it means the shot list asked for an off-screen position).
- With in-shot camera moves (`cam:` beats), these checks run once per view an element is on screen for (the box is mapped through the view); look at a still from each view as well, since a label is only checked against the views its show / hide beats cover.
- **Should**: mascot cues at least 0.25 s apart.

## 4. Audio

- **Must**: music stem is 18 to 22 dB under the voice stem (integrated loudness).
- **Should**: final mix about -14 LUFS, true peak below -1 dBTP.
- **Should**: sound effects no denser than one per 1.5 s.

## 5. File

- **Must**: final.mp4 is 1080x1920, 30 fps, H.264 (yuv420p) video and AAC audio, plays from the first frame.

## 6. Automated pixel checks (support for the visual review, not a replacement)

- Bright text-like pixels in the top 250 / bottom 400 px bands (should be none; the mascot's box is excluded from the bottom band).
- Bright pixels in the right Instagram column below y = 1000 (should be none).
- Near-uniform frames (blank).
- These flag stills for a closer look; the human or Claude visual review decides.

## Report

qa-report.md lists: the round number, every check with PASS / WARN / FAIL, the visual review verdict per still, what was fixed between rounds, and anything left as a known issue.
