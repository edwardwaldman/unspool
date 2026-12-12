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

## How to place beats

- One shot per spoken line is a good default; each shot then gets 1 to 3 in-shot beats on the key words of that line.
- Put the shot change on the **first word** of the line, unless the line opens with a filler-ish word ("The", "And", "Then"): then land on the first content word if that's within 0.3 s.
- Numbers: the count-up starts on the number word and finishes within 0.5 s (15 frames) so it's readable while the word is still being heard.
- Comparisons ("61%. Rereaders, 40%."): one beat per side, each on its own number.
- Don't stack two beats closer than 0.25 s (8 frames) apart. The eye can't take in both; merge them.
- Transitions are short: 8 to 12 frames in, eased. The new shot is readable by frame +8.
- Sound effects land on the same frame as their beat (see `sound.md`).

## shots.json fields that carry timing

```
{ "shots": [ { "id": "s1", "word_index": 0, "word": "A", "frame": 0,
               "beats": [ { "word_index": 3, "word": "two-thirds", "frame": 27, "action": "..." } ] } ] }
```

`frame` is filled in by the shots stage from words.json; it exists so a person can read the timeline, and so the timing check can catch stale files.
