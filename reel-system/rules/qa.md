# QA checklist (run on every render before showing anyone)

The QA stage (`pipeline/qa.mjs`, also runnable on its own: `node pipeline/qa.mjs output/<slug>`) does the mechanical checks, extracts stills, and asks for a visual review. Nothing is "done" until every **must** item passes. If anything fails: fix it, re-render, and run QA again, up to 3 fix rounds (round 1 is the first render; at most 4 renders). Record every round in qa-report.md.

## 1. Stills (ffmpeg)

Extract to `output/<slug>/frames/`:
- 0.0 s, 0.5 s, 1.0 s
- every visual change (each shot and each in-shot beat), taken 5 frames after the change so the new visual has landed
- the last frame
- plus `contact-sheet.png`, a grid of all stills, for a fast first look

## 2. Look at every still (visual review)

For each still, answer:
- **Safe zones (must)**: is all text (captions, labels, numbers, footnote) between y = 250 and y = 1520? Nothing in the top 250 px or bottom 400 px except background.
- **Readable (must)**: is every word legible at phone size, high contrast, not over a busy area?
- **Spelled right (must)**: does every word match the script? Any odd hyphenation, missing letters, wrong number?
- **Not cut off (must)**: is any text, label or shape clipped by the frame edge or by another element?
- **No overlap (must)**: do captions collide with the illustration or labels? Do two labels overlap?
- **Not blank (must)**: is there a frame that's just background, or an illustration still waiting to appear?
- **One focal point (should)**: is it obvious where to look?
- **First frame hooks (must)**: does the 0.0 s still already show the hook payload (number / claim) and a caption, with something visibly mid-motion?
- **Last frame (should)**: does it look intentional and lead back to the first frame?

Write PASS / FAIL per still with a one-line reason for anything that isn't a clean pass.

## 3. Timing (`pipeline/timing-check.mjs`)

- **Must**: every shot/beat `word` matches `words[word_index]`.
- **Must**: every beat within 2 frames of its word's start.
- **Must**: no gap over 3.0 s without a visual change (from 0, between beats, and to the end).
- **Should**: no gap over 1.5 s.
- **Must**: a change before 0.5 s; first word starts by 0.2 s; hook payload word by 1.2 s; first line 8 words or fewer.
- **Must**: video ends 0.2 s (+/- 1 frame) after the last word.
- **Must**: duration 30 to 60 s.

## 4. Audio

- **Must**: music stem is 18 to 22 dB under the voice stem (integrated loudness).
- **Should**: final mix about -14 LUFS, true peak below -1 dBTP.
- **Should**: sound effects no denser than one per 1.5 s.

## 5. File

- **Must**: final.mp4 is 1080x1920, 30 fps, H.264 (yuv420p) video and AAC audio, plays from the first frame.

## 6. Automated pixel checks (support for the visual review, not a replacement)

- Bright text-like pixels in the top 250 / bottom 400 px bands (should be none).
- Near-uniform frames (blank).
- These flag stills for a closer look; the human or Claude visual review decides.

## Report

qa-report.md lists: the round number, every check with PASS / WARN / FAIL, the visual review verdict per still, what was fixed between rounds, and anything left as a known issue.
