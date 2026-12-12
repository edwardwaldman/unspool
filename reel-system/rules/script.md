# Script rules

The script is what the voice says, word for word. Captions are generated from the voice's word timestamps, so whatever is written here is exactly what appears on screen.

## Formula (in this order)

1. **Hook**: one line, follows `hook.md`.
2. **Setup**: one line that says what this is about or who found it. No more than one line.
3. **Payoff beats**: 3 to 5 beats. Each beat is one fact the viewer didn't have, ideally with a number or a concrete image. Each beat is 1 to 2 lines.
4. **Twist / best point last**: the most surprising or most useful point goes last, not first-after-the-hook. It reframes what came before.
5. **CTA (optional)**: at most one short line (8 words or fewer). Never "like and subscribe", never a list of features, never more than one product mention.
6. **Loop-back ending**: the last line leads back into the hook so the cut to the start feels like a continuation. Techniques: end on an unfinished phrase that the hook completes ("Skip that, and a day later..." -> "A day later, two-thirds is gone."); end on the question the hook answers; end on the same image as frame 0.

Total length: 30 to 60 seconds of voice. Target 35 to 45 s. At 2.7 words per second that is about 95 to 120 spoken words.

## Spoken style

- Short sentences: 6 to 12 words. Fragments are fine for rhythm ("Rereaders, 40%."), but no line over 12 words.
- One idea per sentence. If a sentence has "and" joining two facts, split it.
- No filler: cut "basically", "actually", "really", "so", "you know", "in fact", "it turns out that".
- Contractions always: it's, don't, you're, isn't.
- Second person where natural ("you forget"), not "people forget".
- Pace: about 2.7 words per second. The voice stage measures the take and speeds it up (pitch kept) if it runs slow.
- Write numbers the way they should appear in captions: digits for anything over ten and for every statistic ("61%", "254", "1885"); words for small counts ("three times").
- No parentheses, no abbreviations the voice can't say, no "e.g.", no slashes.
- Every line must be speakable in one breath.

## Truth and sources

- Every factual claim (numbers, dates, who found what) must come from a source collected in research.md. If research doesn't support it, cut it or soften it to what the source says.
- Never round a number into a different claim: 55.8% may become "more than half", not "60%".
- When a measure is unusual (Ebbinghaus measured relearning savings, not recall), the script may simplify, but the on-screen footnote names the source and the measure.
- Keep a numbered **Sources** list at the bottom of script.md, and tag each line with the source number(s) it relies on, e.g. `[1]`. Lines with no claim (hook payoff restated, CTA, loop line) are tagged `[-]`.

## script.md format

```
# <title>
## Hook options
1. "<hook A>" (pattern) - scores: stop 5, truth 5, speed 4, visual 5, loop 5 = 24
2. ...
3. ...
**Chosen:** 1. <why, in one or two sentences>

## Script
| # | Role | Line | Sources |
|---|------|------|---------|
| 1 | hook | A day later, two-thirds is gone. | [1] |
...

## Voice text
<all lines joined, exactly what is sent to text-to-speech>

## Sources
1. Author (year). Title. Publication. URL
```

The pipeline reads the **Voice text** section verbatim (or, if it's missing, the Line column joined with spaces). Edit that section to change what is spoken.
