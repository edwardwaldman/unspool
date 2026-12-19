# Timing rules

Picture is cut to the voice, never the other way round. All timing comes from `words.json` (word-level timestamps returned with the voice take). Frame numbers below assume 30 fps: frame = round(seconds x 30).

## Hard rules (checked by `pipeline/timing-check.mjs`)

1. **Every visual change is tied to a spoken word.** In shots.json every shot and every beat inside a shot has a `word_index` into words.json and a `word` field that must equal that word (punctuation ignored). No beat is placed by hand-typed seconds alone.
2. **On the word, +/- 2 frames.** The beat's `frame` must be within 2 frames of `round(words[word_index].start x 30)`. The renderer always computes the frame from the word, so a mismatch means shots.json was edited by hand and is stale: re-run the shots stage or fix the index.
3. **Key nouns and numbers get their visual on the exact frame the word starts.** When the line names a number or a key noun ("61%", "spacing", "1885"), the beat that shows it uses that word's index, not the start of the sentence.
4. **A new visual beat at least every 1.5 seconds.** Measured from one beat to the next across the whole video (shots and in-shot beats both count). Gaps between 1.5 and 3.0 s are warnings and should be fixed when possible.
5. **Never more than 3 seconds on one static frame.** A gap over 3.0 s between beats fails QA. Ambient motion (particles, a slow drift) does not count as a beat.
6. **Leave 0.2 seconds of motion after the last word, then cut.** Video length = last word end + 0.2 s, rounded up to a whole frame. No outro card, no fade to black, no silence tail.
7. **First visual change before 0.5 s** (see `hook.md`): there must be a beat with frame < 15 besides the opening shot.
8. **Mascot pose changes land on their cue word, +/- 2 frames.** Every cue in the shots.json `mascot` track has a `word_index` and `word` like a beat. The renderer starts the move 2 frames before the word so the new pose reads on the word (first overshoot peak within 4 frames after it). A pose change counts as a visual change for the 1.5 s rule, never for the 3 s rule: the stage itself must still change at least every 3 s.
9. **An index tag lands on the part's name.** The beat that shows "02 Testing" uses the index of the word that names the part ("Test", "testing", "two" when the line counts), not the start of the sentence. When a part's turn comes again, its tag reappears on its name too.
10. **Verdicts land on the words that judge.** The red cross lands on the word that condemns the wrong way ("stop", "rereading", "mistake", "wrong"), the green check on the word that approves the right way ("instead", "right", "test"). Never put both on the same word; the cross comes first.
11. **A flow leg starts on the word that names that leg.** "Through the tricuspid valve": the leg from the atrium to the ventricle starts drawing on "tricuspid"; "takes blood from your body": the leg in from the body starts on "body". A valve opens on its own name. In-shot camera moves (`cam:` beats) follow the same centring as camera moves: they start 6 frames before their word.

12. **A chalk stroke draws on its word** (sketch mode). A part starts drawing on the word that introduces it; a bar grows and its number counts up on the number word; a grid starts filling on its number; a ring, cross or note lands on the word that judges ("wins", "feels", "doesn't"). A finished part moves to the header strip on the word that starts the next idea, never in the middle of one. The mode switch lands on the first word of the explanation. A beat may use `"at"` (0-1 through the word) to land on a later syllable of a long word; the timing check uses the same frame.

13. **No silent hold after the CTA** (owner, 2026-12-13: "There's pause after quizzes"; this replaces the earlier "Make the unspooo thing a bit linger"). The brand shot plays its product (notes -> reel -> quiz, an answer tapped) while the CTA sentence is spoken, and the next line follows at a normal sentence gap (about 0.2-0.3 s). Never insert silence after the CTA. Put each phone step on a spoken word (the quiz card on "then", the answer late in "quizzes." with `at`), so the last state is on screen while it is named. If a held pause was inserted earlier, cut exactly the inserted samples out of voice.mp3 (never a new take; cutting only part of it leaves the next word's clipped onset before a digital-silence run, which the mixer mutes), shift words.json after the cut and record the edit in voice-meta.json `edits`. `"after"` (seconds after the word ends) stays available for beats in a deliberate pause elsewhere.

## How to place beats

- One shot per spoken line is a good default; each shot then gets 1 to 3 in-shot beats on the key words of that line.
- Put the shot change on the **first word** of the line, unless the line opens with a filler-ish word ("The", "And", "Then"): then land on the first content word if that's within 0.3 s.
- Numbers: the count-up starts on the number word and finishes within 0.5 s (15 frames) so it's readable while the word is still being heard.
- Comparisons ("61%. Rereaders, 40%."): one beat per side, each on its own number.
- Don't stack two beats closer than 0.25 s (8 frames) apart. The eye can't take in both; merge them.
- Transitions are short: 8 to 12 frames in, eased. The new shot is readable by frame +8.
- **Camera moves are centred on their word**: a pan or dolly runs 14 frames, starting 6 frames before the shot's word and settling 8 frames after, so the new subject is half-way in on the word and fully in by +8 (style `camera.moveLead`, `camera.moveFrames`). The incoming shot's clock starts with the move, so it is already animating as it arrives.
- An exploded view's burst starts on its shot's first frame (with preroll on frame 0); labels pop 4 frames apart; index tags pop 4 frames apart on the count word.
- Mascot cues: about one every 1 to 3 s, never two within 0.25 s (8 frames). Put them on the words a presenter would gesture on: counts, "no"/"stop", the name of a new thing, the win, the mistake.
- Sound effects land on the same frame as their beat (see `sound.md`).

## shots.json fields that carry timing

```
{ "shots": [ { "id": "s1", "word_index": 0, "word": "A", "frame": 0,
               "beats": [ { "word_index": 3, "word": "two-thirds", "frame": 27, "action": "..." } ] } ] }
```

The mascot track sits next to the shots: `"mascot": [ { "word_index": 0, "word": "A", "pose": "point" }, ... ]`.

`frame` is filled in by the shots stage from words.json; it exists so a person can read the timeline, and so the timing check can catch stale files.
