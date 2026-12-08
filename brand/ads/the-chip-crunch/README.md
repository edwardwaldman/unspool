# The Chip Crunch

A 27.8 s narrated story skit. The format comes from an owner-supplied reference reel (3.2M likes): a deadpan narrator tells a second-person "you" story, with a hard cut every 1–2 s and one-word captions.

- **Only the format is borrowed.** Script, characters, art, music and SFX are all ours. None of the reference reel's words, characters, art or audio are used, and the reference file is not in the repo.

**`brand/ads/HOOKS.md`:**
- **Entertainment first.** The story is the point.
- **A lived moment in the first 2 s:** someone crunching chips next to you in the library.
- **A flaw:** social anxiety.
- **It escalates every line:** three hours, the chip company, 40 emails, longer than your essay, a lifetime supply.
- **The ending mirrors the opening:** now you're the one crunching, and the kid next to you has social anxiety.

**Rule 0 (owner, 2026-12-08, "PUT IT IN THE STORY"):** the Unspool line is part of the story.
- Once you've won the lifetime supply, you sit in the library crunching and "testing yourself on Unspool. You take a picture of your notes, and turn them into reels and quizzes."
- Meanwhile you snap a page of your history notes at the desk: viewfinder, shutter, "turning your photo into reels…", two reels, then a quiz card. That's the rule 4 snap-a-page beat.
- `unspool.cc` and "take a picture → reels + quizzes" stay on screen for the whole 4.4 s beat.
- The silent end card closes on unspool.cc (rule 5).

**Files:**
- **Final (safe-zone cut):** `brand/social/unspool-ad-the-chip-crunch.mp4`
- **Full frame:** `brand/social/full-frame/unspool-ad-the-chip-crunch.mp4`
- **Specs:** 720x1280, 30 fps, 27.78 s, 5.9 MB, -14.2 LUFS, true peak -2.0 dBFS

## Script (one ElevenLabs take, narrator Teke, deadpan: take v2)

> If someone keeps crunching chips next to you in the library, most people just move. But you have social anxiety. So you sit there for three hours, and decide the real problem is the chip company. So you email them. Then again. Forty emails. Longer than your history essay. They write back with a lifetime supply. So now you sit in the library... crunching. Testing yourself on Unspool. You take a picture of your notes, and turn them into reels and quizzes. All day long. And the kid next to you? Social anxiety.

**Why this order:** the Unspool line comes right after "crunching", not before it. The suggested draft put "testing yourself on Unspool…" between "library" and "crunching", but that buries the mirror reveal ("crunching") behind a 4 s aside. In this order the reveal lands, the Unspool line is what you're doing while you crunch, and "All day long" closes both.

**End card (silent):** `unspool.cc` · turn your notes into reels · your first reel is free

## Shot list (keyed to the take's word times, `web/tl.js`)

| t (s) | shot | line | picture |
|---|---|---|---|
| 0.00 | open | "If someone keeps crunching…" | You (blue hoodie, worried, sweat) at a library desk next to the chip kid (yellow shirt) eating from a CRUNCHO bag |
| 1.19 | bag | "…chips next to you in the library," | Close-up on the chip kid eating, crumbs flying |
| 2.78 | leave | "most people just move." | Wide shot: the two readers at the desk ends get up angry and walk out of frame |
| 3.97 | face | "But you have social anxiety." | Extreme close-up of your frozen, sweating face, slow push-in |
| 5.83 | clock | "So you sit there for three hours," | The wall clock spins 2:00 to 5:00 with a "+N HOURS" tag; cut to wide as empty bags pile up |
| 7.46 | decide | "and decide the real problem is the chip company." | Your face turns determined; cut to the CRUNCHO bag close-up |
| 9.78 | mail | "So you email them. Then again." | The laptop screen as a card ("Dear Cruncho, your chips are too loud…"): Send then Sent ✓, twice |
| 11.35 | forty | "Forty emails." | The Sent counter races to 40 (RE: RE: the crunch) |
| 12.40 | essay | "Longer than your history essay." | "email #40.txt, 2,417 words" next to "history_essay.docx, 312 words" |
| 13.73 | doorstep | "They write back with a lifetime supply." | *DING DONG*: the door opens on two mountains of CRUNCHO LIFETIME SUPPLY boxes; push-in on your shocked face |
| 15.53 | now | "So now you sit in the library… crunching." | Back at the desk, smug, the bag now yours; on "crunching", a close-up of you eating, crumbs flying |
| 17.97 | snap A | "Testing yourself on Unspool." | You at your desk, crunching, history notes in front of you; `unspool.cc` + "take a picture → reels + quizzes" on screen |
| 19.45 | snap B | "You take a picture of your notes," | Phone camera over the notes (viewfinder corners, "Snap a page"), shutter and flash on "picture", then "Turning your photo into reels…" |
| 20.66 | snap C | "and turn them into reels" | The phone plays the reels made from the page (French Revolution, Three Estates) |
| 21.81 | snap D | "and quizzes." | Quiz card: "When was the Bastille stormed?" → 1789 ✓ |
| 22.41 | allday | "All day long." | The clock runs 9 AM to 5 PM while the room darkens; cut to wide, you still eating |
| 23.59 | kid | "And the kid next to you?" | Close-up of the quiet kid (green shirt, glasses), sweating |
| 24.61 | both | "Social anxiety." | Two-shot: you crunching, the kid frozen: the mirror of the opening |
| 26.18 | card | (silent) | End card: unspool.cc, turn your notes into reels, your first reel is free |

**Hard cuts:** decide, clock, allday and now each have one internal hard cut, so no hold runs past about 2 s.

**Captions:**
- One word at a time, bold white with a black outline, centred at y 860 (lower third), synced to the take's word starts.
- Key words are in yellow: crunching, social anxiety, three hours, chip company, forty emails, history essay, lifetime supply, crunching, Unspool, picture, notes, reels, quizzes, long, kid, social anxiety.

**The notes are real facts:**
- The Bastille was stormed on 14 July 1789.
- The three estates were clergy, nobles and everyone else.
- The Declaration of the Rights of Man dates from 1789.
- The Terror ran 1793–94, with Robespierre leading it.

## Voice

**Take v2 (in the ad):** `gen-take.py v2 …`
- One ElevenLabs `eleven_v4` with-timestamps take, voice Teke (`QlCjkPJUp6HlitA0KpSD`).
- 512 characters, 93 words, 31.68 s raw.
- Files: `voice-take-v2.mp3`, `words-take-v2.json`.

**Take v1:** the first cut, before rule 0 (411 characters). It's kept as `voice-take.mp3` / `words-take.json` but is no longer used.

`gen-take.py` refuses to generate any take twice.

**Retiming:** `build-vo.py` shortens 13 pauses inside silences.
- Max 0.18 s per pause, with longer beats kept before "crunching." and "And".
- The whole take is sped to 1.15x.
- No word-level editing. The voice ends at 25.63 s.
- Writes `vo.wav` and `web/tl.js`.

## Music and SFX (`mix.py`, all synthesised in numpy, no outside or trend audio)

- **Music:** a dry C major pizzicato over a plucked walking bass at 100 BPM. It drops out on "And the kid next to you?", leaving only the crunching.
- **Chip crunches:** one on every hand-to-mouth of the page's eating loop (same phase as `eat()`), plus two softer chews. The chip kid crunches through the first half, then you do from "crunching".
  - Crunches are softer under the Unspool beat.
  - None sit under the word "Unspool" itself: with a crunch on it, speech-to-text heard "Unschool".
- **Clock:** ticks that speed into a whirr while the hands spin.
- **Emails:** key taps, a whoosh on "them" and on "again", and a burst on "forty".
- **Small sting:** on "essay".
- **Doorbell:** ding dong, a door whoosh and a hit as it opens.
- **Unspool beat:** a short lift after "Unspool", the camera shutter on "picture", and pops for the reels and the quiz.
- **Hits:** subs on "crunching" and "Social anxiety", and a chime on the card.
- **Ducking and loudness:** the bed ducks under the voice. Gain to -14 LUFS, then a 4x-oversampled limiter.

## Checks (done on the final mp4)

**Frames.** I looked at the final file at these times:
- 0.5 s.
- Every shot and sub-shot: 2.0, 3.4, 4.6, 6.0, 7.2, 8.5, 9.6, 10.4, 11.6, 12.8, 13.6, 14.5, 15.3, 16.4, 17.6, 18.3, 19.1, 19.7, 19.95, 20.3, 21.0, 21.5, 22.2, 22.9, 23.4, 24.0, 25.2, 26.3, 26.8.
- The last frame.

**What I found:**
- Captions, overlay cards, the `unspool.cc` / "take a picture → reels + quizzes" banner (top 118 px) and the end card all sit inside the safe zone.
- The phone in the snap beat sits between the banner and the captions, and its reels and quiz text can be read.

**Fixes made along the way:**
- In "most people just move", the leaving readers were out of frame. They now sit at the desk ends and walk off.
- In the snap beat, the phone first covered the banner. I pulled the camera back so it fits between banner and captions.

**Transcript.** ElevenLabs speech-to-text (`scribe_v1`) on the final audio:

> "If someone keeps crunching chips next to you in the library, most people just move, but you have social anxiety. So you sit there for three hours and decide the real problem is the chip company, so you email them. Then again, 40 emails, longer than your history essay. They write back with a lifetime supply. So now you sit in the library crunching, testing yourself on Unspool. You take a picture of your notes and turn them into reels and quizzes all day long. And the kid next to you? Social anxiety."

- All 93 words match the 93 caption words in order ("40" = "Forty").
- Word starts are within 0.09 s of the caption times (mean 0.03 s).
- It contains "Unspool", "take a picture of your notes" and "reels and quizzes".

**Loudness:** -14.2 LUFS integrated, true peak -2.0 dBFS.

## Build

```bash
brand/ads/tools/.venv/bin/python brand/ads/the-chip-crunch/build-vo.py
```

```bash
brand/ads/tools/.venv/bin/python brand/ads/the-chip-crunch/mix.py
```

```bash
node brand/ads/tools/render-fresh.mjs brand/ads/the-chip-crunch 6 --gl
```

```bash
bash brand/ads/tools/encode.sh brand/ads/the-chip-crunch the-chip-crunch
```

**`ads-entry.json`** is the entry for `social/ads.json`:
- `says_snap_line: true`
- `duration_s` 27.784
- `elevenlabs_characters` 923 (411 + 512)
- It stays `eligible: false` until the owner has watched it.
