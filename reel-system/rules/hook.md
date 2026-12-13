# Hook rules

The hook is the first 1.2 seconds. Most viewers decide in that window whether to keep watching, so the hook is designed before anything else, and every other beat serves it.

## Hard rules (QA fails the render if any is broken)

1. **Frame 0 is already moving and already saying something.** The first frame shows the hook visual mid-motion (a number counting, a line falling, an object sliding, parts bursting apart) plus the first caption word (captions build word by word, see `visuals.md`). Never a black frame, a logo, a title card, a channel intro, "hey guys", "in this video", or a slow fade from black.
2. **The first spoken line is 8 words or fewer.** One sentence. No preamble words ("So,", "Okay,", "Did you know").
3. **The first line lands inside 1.2 seconds.** Voice starts by 0.2 s, and the payload word of the line (the number, the claim, the question word) starts by 1.2 s. Put the payload early in the sentence: "A day later, two-thirds is gone", not "Here's something about memory that will surprise you".
4. **A visual change happens within the first 0.5 seconds.** A second beat (punch-in, number lands, line drops, label snaps on) must start before frame 15 at 30 fps. When the first word is long and the second starts after frame 15, put the second beat on the first word's later syllable with `"at"` (0-1 through the word): "High-**light**-ing" at 0.45 lands on frame 8.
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

## Hook patterns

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
12. **Real-world cold open + claim on a physical prop** (owner reference #4): frame 0 is a macro shot of a real desk (warm wood, shallow depth of field, lamp light) caught mid-action (a highlighter halfway along a line), and the claim is written on a physical thing in the shot: a sticky note in a holder with the paper's title, year and the headline result, or a stamp that slams onto the page on the payload word. The line names something the viewer does ("Highlighting is rated low utility."). Then a hard switch to the chalk explain mode (`visuals.md`) shows why. Best for myth busts about everyday habits.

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

## The real-world cold open, beat by beat

1. Frame 0 (`preroll` 8): the desk, mid-action. The highlighter is already moving along a line of the open textbook; the sticky note with the claim stands in the background, out of focus but readable as a note. Spool is hidden (it would break the photograph).
2. Second syllable of the first word (`at`): a glow ring pops round the highlighter tip (rule 4).
3. Payload word: the claim lands on a physical prop: a stamp ("LOW UTILITY") slams onto the page with a small camera shake and a pop.
4. Next lines: the camera pulls back, a second stamp for the second claim, then a rack focus to the sticky note (paper title, year, the number), and a marker ring round the number on the word that says it.
5. On the first word of the explanation: the hard mode switch (camera `switch`) to the chalk diagram.
6. The end returns to the same desk and the same framing as frame 0 (the highlighter lowered onto the same line), so the loop is seamless.

### Built example: "how to study better" (output/how-to-study-better)
"Highlighting is rated low utility. So is rereading." Frame 0: highlighter mid-stroke across a textbook line, with a sticky note behind it reading "Dunlosky et al. (2013) / 10 techniques / highlighting -> LOW / rereading -> LOW"; a ring round the stroke on "Highlighting" (at 0.45 of the word); a "LOW UTILITY / HIGHLIGHTING" stamp punches in on "low" (1.25 s); on "utility" the highlighter lifts, focus racks to the note and the camera pushes in; the note's "highlighting -> LOW" line is circled on "So", "rereading -> LOW" on "rereading"; switch to chalk on "Only".

13. **Contest of familiar things + underdog question** (owner reference #5, 2026-12-13): frame 0 shows two everyday objects the viewer owns or knows (two plain laptops, two phones, two runners), side by side and already racing: each shows ONE big live number (a progress %, a score) counting up, the winner's in green, the loser's in red. The line is a question asked in the first second with an underdog and a strong verb ("Why can a 16-gig laptop beat a 32-gig one?"), and the hook withholds the answer: no diagram, no parts, no explanation until the cut. See "The contest hook" below.

## The contest hook (owner reference #5, 2026-12-13)

What the reference did better than our first cut of why-one-chip-laptops-are-fast (which opened on a static motherboard diagram, the bare number "8", two spec boxes, rings, a source line and Spool all at once, and only asked its question at 3.5 s):

1. **Open on a contest or a result viewers recognise**, not on a diagram. Two familiar objects racing gives motion and suspense from frame 0. Diagrams come after the cut.
2. **Question in the first second**: plain words, an underdog, a strong verb ("beat", "crush"). The payload word (the surprising number) by 0.6 s.
3. **One thing to read**: one big number per side, green for the winner, red for the loser, readable at a glance. No spec boxes, rings, pills or extra labels in the hook; Spool off (`"pose": "off"`) until the explanation starts; the source line stays (small).
4. **Withhold the answer**: the hook shows who wins, never why. The why is the rest of the video.
5. **No diagram first.** The parts view is the explanation, so it starts on the cut after the question.
6. **The race must be honest**: a real, sourced benchmark, or an illustration computed from sourced numbers and labelled "Illustration" (the footnote does it). State the arithmetic in research.md.

Built example: output/why-one-chip-laptops-are-fast (scene `race`, scenes README). The race is the copy-vs-shared point worked out from research.md: graphics needs 8 GB that sits in main memory; the PC copies it over PCIe 5.0 x16 (64 GB/s at best) then reads it from its own memory (384 GB/s) = 0.146 s; the one-chip laptop reads it in place from its shared pool (153 GB/s) = 0.052 s. 2.8x, so the loser is at 36% when the winner hits 100%.

## What a weak hook looks like (rewrite it)

- Starts with context instead of payload ("Back in the 1800s, a scientist...").
- Contains a hedge ("might", "some people say").
- Needs the second line to make sense.
- Uses a number the sources don't support, or rounds it into something they don't say.
- Visual on frame 0 is a background, a logo, or an empty chart waiting to animate.
- Opens on a diagram of parts nobody recognises, or puts several things to read on screen at once (owner reference #5).
