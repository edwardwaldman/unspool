# Hook rules

The hook is the first 1.2 seconds. Most viewers decide in that window whether to keep watching, so the hook is designed before anything else, and every other beat serves it.

## Hard rules (QA fails the render if any is broken)

1. **Frame 0 is already moving and already saying something.** The first frame shows the hook visual mid-motion (a number counting, a line falling, an object sliding) plus the first caption group. Never a black frame, a logo, a title card, a channel intro, "hey guys", "in this video", or a slow fade from black.
2. **The first spoken line is 8 words or fewer.** One sentence. No preamble words ("So,", "Okay,", "Did you know").
3. **The first line lands inside 1.2 seconds.** Voice starts by 0.2 s, and the payload word of the line (the number, the claim, the question word) starts by 1.2 s. Put the payload early in the sentence: "A day later, two-thirds is gone", not "Here's something about memory that will surprise you".
4. **A visual change happens within the first 0.5 seconds.** A second beat (punch-in, number lands, line drops, label snaps on) must start before frame 15 at 30 fps.
5. **The hook says something surprising**: a number, a bold claim or a question. It must still be true and sourced (see `script.md`).
6. **The hook visual shows the payload, not decoration.** If the line is a number, the number is the biggest thing on screen. If it is a claim, the claim's subject is the focal point.

## How to choose between hook options

Write three hooks using different patterns below. Score each 1 to 5 on:

- **Stop power**: would a scrolling thumb stop? Numbers and "you" statements beat abstractions.
- **Truth**: is it literally supported by a source in research.md? A 5 here is required; anything less is disqualified.
- **Payload speed**: how early does the surprising word arrive?
- **Visualizability**: can it be shown on frame 0 as a single focal image?
- **Loop fit**: can the final line lead back into it so a rewatch feels natural?

Pick the highest total; ties go to the one with the earlier payload word. State the scores and the reason in script.md.

## 10 hook patterns

1. **Shocking stat**: lead with the number. "A day later, two-thirds is gone." / "Your phone has 10x more bacteria than... " (only if sourced).
2. **"You've been doing X wrong"**: "You've been studying the wrong way." / "You're brushing your teeth too soon after coffee."
3. **Before / after**: show both states in one frame. "Same student. Same hours. Twice the score."
4. **Curiosity gap**: name the result, withhold the cause. "One change made students remember 50% more."
5. **Direct question**: "Why does last night's studying vanish by lunch?"
6. **Myth bust**: "Rereading your notes barely works."
7. **Counterintuitive twist first**: "The method that feels worst works best."
8. **Stakes / loss**: "You're wasting half your study time."
9. **Specific scene, POV**: "It's 2 a.m. and you've read page one six times."
10. **Countdown / list promise**: "Three study habits science says to quit." (only when the video really delivers exactly that many)

## What a weak hook looks like (rewrite it)

- Starts with context instead of payload ("Back in the 1800s, a scientist...").
- Contains a hedge ("might", "some people say").
- Needs the second line to make sense.
- Uses a number the sources don't support, or rounds it into something they don't say.
- Visual on frame 0 is a background, a logo, or an empty chart waiting to animate.
