# Only Reread (only-reread), 13.5 s

**What it is.** A short ad in a common kinetic-text reframe format. The owner sent a reference video and said "Make this an ad
too". We used only its **format**. Everything in this ad is our own: the words, the voice, the 3D shots, the music and the
sound. No footage, words, music, shots or look-alike framing came from the reference, and the reference file is not in the repo.

**The format** (a common kinetic-text reframe format):
1. A dark, moody macro close-up of a small physical moment, with small lowercase captions that set up a wrong idea.
2. A hard cut to black, with one big white word at a time in the centre, each cut on the beat.
3. A hard cut to a bright product shot.

The text turns the physical moment into a lesson, as in "it's not X... it's Y".

Here the moment is studying:
- **Wrong idea:** you blank because you didn't read enough.
- **Reframe:** you only reread, and your brain remembers what it's quizzed on.
- **Payoff:** Unspool turns a photo of your notes into reels and quizzes.

**The claim is true.** It is the retrieval-practice effect, also called the testing effect: testing yourself on material helps
you remember it better than reading it again. Roediger & Karpicke (2006) showed this, and Dunlosky et al. (2013) rate practice
testing high and rereading low. The ad shows no statistics. The only product claim is that you take a picture of your notes and
Unspool turns them into reels and quizzes, which is what the app's camera button does.

## Words

**Voice** (Teke, one take, read exactly; 227 characters, 41 words; `script.txt`):

> When you blank on a test, it's usually not because you didn't read enough. It's because you only reread. Your brain remembers
> what it's quizzed on. So take a picture of your notes, and Unspool turns them into reels and quizzes.

"Usually" keeps the hook true: blanking can have other causes too.

**On screen** (every piece is spoken by the voice at the same moment):
- **Hook captions** (small, lowercase, white): "when you blank on a test," → "it's usually not because" → "you didn't read enough"
- **Big words on black,** one at a time: it's · because · you · only · reread · your · brain · remembers · what · it's ·
  quizzed (lime) · on
- **Payoff:**
  - "unspool.cc" in the lime chip, and "take a picture → reels + quizzes" under it.
  - The phone shows: "Take a picture" → "Turning your photo into reels + quizzes…" → "Reels + quizzes ready ✓".
  - Then the reels: PHOTOSYNTHESIS, then LIGHT REACTIONS.
  - Then "QUIZ · 1 of 5 · Which stage builds the sugar?", answered "Calvin cycle ✓ Correct!".

## Shot list

All times are from `web/tl.js`. Every cut sits on a word.

| t (s) | shot | voice |
|---|---|---|
| 0.00 | **Hook.** A dark desk at night under one lamp, with a macro close-up of your hand (blue hoodie sleeve) squeaking a highlighter across "CO₂ → sugar (G3P)" in your Calvin cycle notes. | (0.36) When you blank on a test, |
| 1.60 | The camera rises over the notebook. Your other hand turns back to the page before: Photosynthesis, highlighted nearly everywhere, with "read 5x!" in red pen (page turn 2.02–2.80). | (1.89) it's usually not because |
| 2.45 | A slow push in on that page. On "enough" its ink fades off, and the page goes blank (3.48–3.83). | (3.04) you didn't read enough. |
| 4.15 | **Hard cut to black.** One big white word per word of the voice, each cut 0.03 s before its word. "reread" holds 0.86 s and "quizzed" is lime. | (4.21) It's because you only reread. Your brain remembers what it's quizzed on. |
| 8.07 | **Hard cut to a bright room.** You sit at your desk, smiling, in the blue hoodie. The phone pops up over the scene with the viewfinder on your Photosynthesis notes. The lime "unspool.cc" chip and "take a picture → reels + quizzes" stay on screen from here to the last frame (5.4 s). | (8.13) So take a picture of your notes, |
| 8.75 | Shutter and flash on "picture", then the upload. | |
| 10.23 | The reels, on "turns". The first one slides up to LIGHT REACTIONS. | (9.77) and Unspool turns them into reels |
| 11.37 | The quiz, on "quizzes". The tap lands at 11.62, and "Calvin cycle ✓ Correct!" shows at 11.72. You grin. | (11.41) and quizzes. |
| 11.96–13.50 | Hold on the correct answer, unspool.cc and the line; an end chime. | (voice ends 11.96) |

**The cast and sets come from our own three.js low-poly kit** (the same as `the-text-part-5`). Only "you" is in it: the blue-hoodie
character, as the hands in the hook and seated at your desk in the payoff (rule 6: a person in every ad). The highlighter hand,
the page-turning hand, the night desk with its lamp, the notebook pages and the bright room are new in `web/index.html`. The phone
screens (viewfinder → shutter → upload → reels → quiz) and the Photosynthesis notes page are the kit's own (rules 0, 4 and 5).

**Facts on the pages** (biology, true, and matching the app's photosynthesis topic):
- Photosynthesis: light, H₂O and CO₂ in; glucose and O₂ out.
- The light reactions happen in the thylakoids and make ATP and NADPH.
- The Calvin cycle runs in the stroma and uses that ATP and NADPH to build sugar (G3P) from CO₂.

**Teen-safe:** one invented character, no real person, no watermark, nothing from another creator.

## Voice

- **ElevenLabs `eleven_v4`, one take, made once by `gen-take.py`.** The script refuses to make a take twice. It sends
  `xi-api-key: placeholder`; the proxy adds the real key, and no key is stored.
  - Voice: "Teke — Documentary Narrator" (`QlCjkPJUp6HlitA0KpSD`), stability 0.5, similarity 0.8, style 0.3, the same settings as
    `the-text-part-5`.
  - The take is `voice-take.mp3`, 13.12 s as read. Its alignment is in `words-take.json`.
- **ElevenLabs characters spent: 227.** No other takes were made. The two scribe_v1 transcripts below are speech-to-text and use
  no TTS characters.
- **`build-vo.py` keeps the take whole** (rule 6):
  - It adds a 0.25 s lead-in of silence and speeds the whole take up 1.12x with rubberband, keeping pitch and formants.
  - The take's pauses between sentences are already short (0.33–0.41 s), so none was cut.
  - No word is moved, dropped or re-joined.
- **Word times** come from ElevenLabs scribe_v1 on the raw take (`words-scribe-take.json`). They match the audio more closely at
  sentence ends than the TTS alignment does. Each final time = 0.25 + take time / 1.12, written to `web/tl.js`.

## Music and sound

`mix.py` makes everything in code. There is no outside audio and no song, and nothing in it is modelled on any track.
- **Hook:**
  - a dark low A drone with breathing filtered air and a faint lamp hum;
  - the felt-tip squeak of the highlighter;
  - a paper whoosh and flap as the page turns back;
  - a reverse swell from "read" into the cut.
- **The cut to black:** the room drops to silence. Each big word gets a deep thump with a short tick, heavier on "It's",
  "reread", "remembers" and "quizzed", over a very low held note.
- **Payoff:**
  - a bright F major pad and a plucked arpeggio, plus a low hit on the cut;
  - the shutter on "picture" and a soft swipe as the reel slides;
  - the quiz tap, a "correct" ding and an end chime.
- **Kept clean:** no effect plays on "Unspool", and the pad dips there.
- **Levels:** the bed ducks under the voice. Loudness is set by measuring, applying gain to −14 LUFS, then a 4x-oversampled limiter
  at −3.3 dBFS.

## Build

```
D=brand/ads/only-reread
brand/ads/tools/.venv/bin/python $D/gen-take.py main QlCjkPJUp6HlitA0KpSD "Teke - Documentary Narrator" "$(cat $D/script.txt)"   # done once; refuses to run again
brand/ads/tools/.venv/bin/python $D/build-vo.py      # vo.wav + web/tl.js
brand/ads/tools/.venv/bin/python $D/mix.py           # mix.wav
node brand/ads/tools/render-fresh.mjs $D 6 --gl      # frames/ (405; empty frames/ first: it skips frames that exist)
bash brand/ads/tools/encode.sh $D only-reread        # brand/social/unspool-ad-only-reread.mp4 (86% safe zone) + full-frame copy
```

## Checks (on the final `brand/social/unspool-ad-only-reread.mp4`)

- **File:** 13.500 s, 720x1280, 30 fps (405 frames), H.264 High + AAC LC (44.1 kHz), 1,971,777 bytes.
- **Loudness:** −14.2 LUFS integrated, true peak −2.7 dBFS, sample peak −3.0 dBFS, LRA 0.8 LU (ffmpeg ebur128 and astats on the
  mp4). Nothing clips.
- **Frames looked at:**
  - on the posted file: 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13 and 13.45 s;
  - on the full-frame copy, around the cuts: 4.12, 4.19, 4.40, 6.30, 7.40, 8.04, 8.10 and 8.78 s.
  - The hook captions are readable and centred. The big words are centred, never wider than 600 px, and each changes on its
    word. Both hard cuts land on "It's" and "So". The phone, the chip and the line are not clipped, and you stay visible under
    the phone.
- **Fixed after looking:**
  - The first macro put the highlighter over the whole frame, then at its edge. It is now framed on the tip, with the highlight
    trailing behind it.
  - The page-turning arm swung up over the camera. The shoulders now sit low and near, so the arms come in from the bottom
    corners.
  - The hook captions were hard to read over the bright page. They now have a thin dark outline and a soft shadow band.
  - "read 5x!" was cut off at the page's right edge. It moved to the bottom left, where the push-in ends.
  - The payoff framed only your head. It is now framed head and shoulders, with a happy face instead of a frown.
- **Transcript of the final audio** (ElevenLabs scribe_v1 on the mp4's audio, `scribe-final.json`): "When you blank on a test,
  it's usually not because you didn't read enough. It's because you only reread. Your brain remembers what it's quizzed on. So,
  take a picture of your notes, and Unspool turns them into reels and quizzes. [jingle]"
  - Every word of the script is there, in order.
  - "picture" is at 8.70 s, "Unspool" at 9.78 s, "reels" at 10.88 s and "quizzes" at 11.42 s.
  - It names Unspool and says "take a picture of your notes" → reels and quizzes as the reframe's answer (rule 0,
    `says_snap_line: true`).
- **AI label:** this ad has a realistic AI voiceover and AI-built 3D animation, so `ai_generated` is true. There is no AI video or
  image generation.
- **Not done here** (by request):
  - Nothing is posted or scheduled.
  - No entry was added to `social/ads.json`; the entry to add is `ads-entry.json`.
  - `social/log.json` is untouched.
