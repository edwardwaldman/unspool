# Hook rules

The hook is the first 1.2 seconds. Most viewers decide in that window whether to keep watching, so the hook is designed before anything else, and every other beat serves it.

## Hard rules (QA fails the render if any is broken)

1. **Frame 0 is already moving and already saying something.** The first frame shows the hook visual mid-motion (a number counting, a line falling, an object sliding, parts bursting apart) plus the first caption word (captions build word by word, see `visuals.md`). Never a black frame, a logo, a title card, a channel intro, "hey guys", "in this video", or a slow fade from black.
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
11. **Exploded view + count promise**: the finished thing bursts into its parts on frame 0, and the line promises a count and an order: "It looks hard, but it's only three steps, in one order." The count is the payload word; the order is what makes people stay for the walkthrough. Only for videos built as a numbered walkthrough (`script.md`, "N parts, one order").

## The exploded-view hook, beat by beat

This is the strongest opener we have for any "how does X work / how do you do X" topic, because the whole video is visible in the first second: the viewer sees every part, then is promised the order.

- **Frame 0**: the assembled object is already coming apart. Parts burst out with a 2- to 3-frame stagger and one overshoot (`exploded` scene, `burst` at the shot start). Never open on the object sitting still. With a recognisable whole (a heart, an engine) use shot `preroll` 2 and a `ghost` silhouette part, so frame 0 still shows the whole object just as it splits; with an abstract object, the default preroll 8 (already mid-burst) is fine.
- **On the first content word**: labels pop on one by one (pill labels, 4 frames apart), each on its part. Three to five labels; more than five and the labels become a wall. Label only the parts the count names: if the object has more pieces (a heart's valves and vessels), they burst too but stay unlabelled, or get ring markers on the word that names them ("four doors" -> four rings).
- **On the count word** ("three"): the running index tags pop onto the labels in order (01, 02, 03). The mascot holds up that many fingers on the same word. When the count is the very first word, the labels are not up yet: the tags land on the word that promises the order ("order") instead.
- **On "order"** (or the word that promises the sequence): the key-word box lands on it, and part 01 comes forward while the rest soften (`focus:0`). That is the cut into the walkthrough.
- From then on, each part's index tag reappears on that part when its turn comes, so the viewer always knows where they are in the list.

### Worked example (for a future video, "how a memory is made")

Hook line: "A memory looks like magic, but it's three steps, in one order." (12 words: too long. Rewrite to 8 or fewer.) Rewrite: "A memory is three steps, in one order." (8 words.) Payload: "three" at about 0.6 s.

| Word | Picture | Mascot |
|---|---|---|
| "A" (frame 0) | a glowing brain-shaped stack of three slabs is already bursting apart | idle, looking at the stage |
| "memory" | labels pop on: Encode, Store, Retrieve, each with a leader to its slab | point at the parts |
| "three" | index tags 01 02 03 pop onto the labels | count-3 |
| "order." | key-word box on "order"; slab 01 Encode comes forward, the others blur | thumbs-up |

The hook visual shows the payload (three parts, numbered) and frame 0 is mid-burst, so rules 1, 4 and 6 hold. The facts in the labels still need a source in research.md like any other claim.

### Built example: "how your heart pumps blood" (output/how-your-heart-pumps-blood)

Hook line: "Four rooms, four doors, one exact order." (7 words; payload "rooms" at 0.3 s.)

| Word | Picture | Mascot |
|---|---|---|
| "Four" (frame 0) | a stylised heart (four chambers, four valves, four vessels over a ghost heart silhouette) just starting to burst into a two-column grid | count-4 |
| "rooms," | pills on the four chambers: Right atrium, Right ventricle, Left atrium, Left ventricle | (holds) |
| "doors," | ring markers on the four valves | (holds) |
| "one" | - | count-1 |
| "order." | index tags 01-04 pop on in blood-path order (RA, RV, LA, LV); the box is on "rooms," | point |
| "That's" | the parts lock back into the heart (`assemble`), labels leave | - |

## What a weak hook looks like (rewrite it)

- Starts with context instead of payload ("Back in the 1800s, a scientist...").
- Contains a hedge ("might", "some people say").
- Needs the second line to make sense.
- Uses a number the sources don't support, or rounds it into something they don't say.
- Visual on frame 0 is a background, a logo, or an empty chart waiting to animate.
