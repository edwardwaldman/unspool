# The Chip Crunch

A 25.5 s narrated story skit. The format comes from an owner-supplied reference reel (3.2M likes): a deadpan narrator tells a second-person "you" story, with a hard cut every 1–2 s and one-word captions. **Only the format is borrowed.** The script, characters, art, music and SFX are all ours. None of the reference reel's words, characters, art or audio are used, and the reference file is not in the repo.

It follows `brand/ads/HOOKS.md`:
- **Entertainment first.** Unspool is never the punchline.
- **A lived moment in the first 2 s:** someone crunching chips next to you in the library.
- **A flaw:** social anxiety.
- **It escalates every line:** three hours, then the chip company, 40 emails, longer than your essay, a lifetime supply.
- **The ending mirrors the opening.** Now you're the one crunching, and the kid next to you has social anxiety.

Unspool only appears on the final 1.6 s end card, which is not spoken. Because no Unspool prop is in the story, rule 4 (show the snap-a-page beat) doesn't apply. Rule 5 holds: it ends on unspool.cc.

- **Final file:** `brand/social/unspool-ad-the-chip-crunch.mp4` (safe-zone cut)
- **Full-frame copy:** `brand/social/full-frame/unspool-ad-the-chip-crunch.mp4`
- **Specs:** 720x1280, 30 fps, 25.48 s, about 5.2 MB, -14.3 LUFS, true peak -1.6 dBFS

## Script (one ElevenLabs take, narrator Teke, deadpan)

> If someone keeps crunching chips next to you in the library, most people just move. But you have social anxiety. So you sit there for three hours, and decide the real problem is the chip company. So you email them. Then again. Forty emails. Longer than your history essay. They write back with a lifetime supply. So now you sit in the library... crunching. All day long. And the kid next to you? Social anxiety.

- **End card (silent):** `unspool.cc` · turn your notes into reels · your first reel is free

## Shot list (keyed to the take's word times, `web/tl.js`)

| t (s) | shot | line | picture |
|---|---|---|---|
| 0.00 | open | "If someone keeps crunching…" | You (blue hoodie, worried, sweat) at a library desk, next to the chip kid (yellow shirt) eating from a CRUNCHO bag |
| 1.32 | bag | "…chips next to you in the library" | Close-up on the chip kid eating, crumbs flying |
| 3.07 | leave | "most people just move." | Wide shot: the two readers at the desk ends get up angry and walk out of frame |
| 4.27 | face | "But you have social anxiety." | Extreme close-up of your frozen, sweating face, slow push-in |
| 6.38 | clock | "So you sit there for three hours," | The wall clock spins 2:00 to 5:00 with a "+N HOURS" tag, then cuts to a wide shot as empty bags pile up |
| 8.03 | decide | "and decide the real problem is the chip company." | Your face turns determined, then cut to the CRUNCHO bag close-up |
| 10.67 | mail | "So you email them. Then again." | The laptop screen as a card ("Dear Cruncho, your chips are too loud…"): Send then Sent ✓, twice |
| 12.46 | forty | "Forty emails." | The Sent counter races to 40 (RE: RE: the crunch) |
| 13.57 | essay | "Longer than your history essay." | Two documents: "email #40.txt, 2,417 words" next to "history_essay.docx, 312 words" |
| 15.05 | doorstep | "They write back with a lifetime supply." | *DING DONG*, the door opens onto two mountains of CRUNCHO LIFETIME SUPPLY boxes, then a push-in on your shocked face |
| 16.95 | now | "So now you sit in the library… crunching." | Back at the desk, smug, the chip bag now yours; on "crunching", a close-up of you eating, crumbs flying |
| 19.61 | allday | "All day long." | The clock runs 9 AM to 5 PM while the room darkens, then a wide shot of you still eating |
| 21.21 | kid | "And the kid next to you?" | Close-up of the quiet kid (green shirt, glasses), sweating |
| 22.27 | both | "Social anxiety." | Two-shot: you crunching, the kid frozen, the mirror of the opening |
| 23.88 | card | (silent) | End card: unspool.cc, turn your notes into reels, your first reel is free |

The decide, clock, allday and now shots each have one internal hard cut, so no hold runs past about 2 s.

**Captions:**
- One word at a time, bold white with a black outline, centred at y 860 (lower third), synced to the take's word starts.
- The key words are yellow: crunching, social anxiety, three hours, chip company, forty emails, history essay, lifetime supply, crunching, long, kid, social anxiety.

## Voice

- **Generation:** `gen-take.py` asks ElevenLabs `eleven_v4` with-timestamps, voice Teke (`QlCjkPJUp6HlitA0KpSD`), for one take: 411 characters, 75 words, 27.68 s raw. It refuses to run twice.
- **Retiming:** `build-vo.py` shortens 9 pauses inside silences (max 0.20 s, with a longer beat kept before "crunching." and "And") and applies 1.10x tempo. There's no word-level editing, and the voice ends at 23.33 s. It writes `vo.wav` and `web/tl.js`.

## Music and SFX (`mix.py`, all synthesised in numpy, no outside or trend audio)

- **Music:** a dry C major pizzicato with a plucked walking bass at 100 BPM. It drops out on "And the kid next to you?" so only the crunching is left.
- **Chip crunches:** a crunch on every hand-to-mouth of the eating loop on the page (the same phase as `eat()`), plus two softer chews. That's the chip kid's crunches through the first half, then yours from "crunching".
- **Clock:** ticks speeding into a whirr while the hands spin, under "three hours" and "all day".
- **Emails:** key taps, an email whoosh on "them" and on "again", and a burst of whooshes and taps on "forty".
- **Door:** a small sting on "essay"; a doorbell "ding dong", a door whoosh and a hit as it opens.
- **Hits:** sub hits on "crunching" and on "Social anxiety", and a chime on the card.
- **Loudness:** the bed ducks under the voice. Gain to -14 LUFS, then a 4x-oversampled limiter.

## Checks (done on the final mp4)

**Frames.**
- I looked at frames at 0.5 s and in every shot: 0.5, 2.0, 3.3, 3.4, 3.7, 3.9, 4.1, 4.2, 4.6, 6.0, 6.8, 8.5, 10.2, 11.4, 12.7, 13.9, 14.3, 14.9, 15.3, 16.6, 17.5, 19.3, 20.1, 21.6, 22.6, 23.6, 24.2, plus the last frame at 25.43.
- Everything sits inside the safe zone: captions, overlay cards and the end card. Nothing is clipped.
- **One fix after the first render:** in the "most people just move" shot, the two leaving readers were out of frame. They now sit at the desk ends and visibly walk off.

**Transcript.**
- ElevenLabs STT (`scribe_v1`) on the final audio returned: "If someone keeps crunching chips next to you in the library, most people just move, but you have social anxiety. So you sit there for three hours and decide the real problem is the chip company. So you email them. Then again, 40 emails, longer than your history essay. They write back with a lifetime supply. So now you sit in the library crunching all day long. And the kid next to you, social anxiety."
- All 75 words match the 75 caption words in order ("40" = "Forty").
- Word starts are within 0.18 s of the caption times (mean 0.035 s).

**Loudness:** -14.3 LUFS integrated, true peak -1.6 dBFS.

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

`gen-take.py` was run once and must not be run again: the take is `voice-take.mp3` and `words-take.json`.

The `ads-entry.json` here is the entry for `social/ads.json`. It has not been added to that file yet.
