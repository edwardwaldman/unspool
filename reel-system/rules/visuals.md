# Visual rules

Canvas: 1080 x 1920, 30 fps. The series look (colors, fonts, sizes, positions) lives in a style file, `rules/style-default.json`. Components read every color and size from the style file; nothing is hard-coded in a scene. To change the look for every future video, change the style file and note it in `changelog.md`.

## Layout and safe zones

- **Top 250 px and bottom 400 px are no-text zones** (Instagram / TikTok / Shorts UI covers them). No captions, labels, numbers or footnotes in y < 250 or y > 1520. Background and particles may extend there.
- **Caption band**: upper third, below the top safe zone. Caption block top at y = 300 (style: `captions.top`), max 2 lines.
- **Stage** (the illustration): y = 520 to 1440, centered. The focal object sits around y = 900 to 1000.
- **Footnote**: bottom-left, just above the bottom safe zone (baseline at about y = 1490): the word "Illustration" plus, when the shot shows a claim, a short source tag ("Ebbinghaus, 1885"). Small and muted; it never competes with the focal point.
- Side margins: 80 px minimum for any text.

## One focal point per frame

- Exactly one thing is the biggest, brightest, or moving fastest. Everything else is dimmer (60% opacity or less) or smaller.
- When a new focal point arrives, the old one dims or exits in the same beat.
- No more than 3 labels on screen at once.

## Captions

- 2 to 3 words at a time (group breaks at punctuation, after 3 words, or when the group would exceed ~17 characters).
- Bold sans-serif (Inter 800), white, 78 px, high contrast against the dark background, with a soft shadow.
- The **current word** is highlighted: it sits inside a thin electric-blue outlined selection box with small square corner handles, like a design-tool selection. The box moves to each word as it's spoken.
- Numbers in captions are tinted warm gold.
- A small inline icon may precede a key noun (`caption_icons` in shots.json: word index -> icon name). At most one icon per caption group, and only on nouns that matter.
- Captions are generated from words.json, so spelling equals the script. Never type caption text by hand.

## Default style ("premium dark explainer")

- Background: deep navy to near-black radial gradient, faint drifting particles, soft vignette.
- Illustrations are "magnified diagrams" built from simple shapes: circles, rounded rectangles, lines, arcs. Thin strokes (3 to 6 px), soft glow on the accent element only.
- Leader-line labels: a thin white line from a point on the illustration to a small-caps label with wide tracking ("FORGOTTEN", "1 HOUR"), with a small dot at the anchor. The label stays inside the 80 px side margins (the renderer clamps it), and the line never crosses the label or its sub-line.
- Palette: electric blue (#3B82F6) for structure and selection, warm gold (#F5B942) for energy, numbers and highlights, white for text, muted slate for secondary elements, a soft red (#F87171) only for loss / wrong.

## Motion vocabulary

Use these; nothing else without adding it to this list:

- **Punch-in zoom**: 1.00 -> 1.06 scale over 6 frames on a key word, settle back over 12.
- **Slide-in**: new element enters 60 to 140 px from left/right/below, 10 frames, ease-out.
- **Kinetic type**: words of a phrase pop in one by one on their spoken word (scale 0.85 -> 1, 8 frames).
- **Number count-up**: digits roll from 0 (or a stated start) to the value over 15 frames, ease-out. Never count through values that read as wrong facts: a decade ("1880s") or a year with a suffix appears whole, without counting.
- **Simple icons and shapes**: drawn with SVG, stroke-draw on (dash offset) over 12 to 20 frames.
- **Phone / screen mockup**: rounded device frame with a single card of content; content slides up into it.
- **Line draw**: charts draw left-to-right, eased.

Every animation is eased in and out (cubic bezier / spring). Nothing linear except constant ambient drift. No spinning, no bouncing more than one overshoot, no wipes, no star transitions.

## Scene types the renderer provides

`stat`, `curve`, `bars`, `syllables`, `portrait`, `timeline`, `kinetic`, `split`, `phone`, `cta`. Their props and what each beat does are documented in `remotion/scenes/README.md`. If a beat needs something none of them can show, add a scene type (and document it) rather than forcing the wrong one.
