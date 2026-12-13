# Sound rules

## Voice

- Clear and slightly fast: target about 2.7 words per second over the whole take.
- One take per run. The voice stage never regenerates a take on its own (every take costs credits). To get a new take, run with `--regen-voice`.
- If the take is slower than 2.55 words/s, the voice stage speeds it up with a pitch-preserving time stretch (at most 1.15x) and scales the word timestamps by the same factor. It never cuts pauses or moves words.
- Default voice: ElevenLabs "Teke - Documentary Narrator" (`QlCjkPJUp6HlitA0KpSD`), model `eleven_v4`, stability 0.5, similarity 0.8, style 0.3. Override with `VOICE_ID` / `VOICE_MODEL` in `.env`.
- Final mix is normalized to about -14 LUFS integrated, true peak below -1.5 dBTP.

## Music

- Music sits **18 to 22 dB under the voice** (target 20 dB), measured as integrated loudness of the music stem after gain vs the voice stem.
- The music **ducks under the voice** with a sidechain compressor keyed by the voice, and ducks a further 4 dB on **key lines** (lines marked `"key": true` in shots.json: the hook, the biggest number, the twist).
- Music starts at full level on frame 0 (no fade-in; the hook can't wait) and ends with a 0.25 s fade on the last frame.
- Source: an original ambient bed generated in code (`pipeline/stages/synth.mjs`) unless a file is given with `--music <file>` or placed in `music/` (first file alphabetically is used). Only use music you have the rights to.
- Calm, low-mid, no vocals, no strong melody competing with the voice in the 1 to 4 kHz range.

## Sound effects

- Short only: whoosh (shot transitions that move), pop (a number or label landing), click (a selection / UI tap on a phone mockup). 0.1 to 0.5 s each.
- **On major visual changes only, not on every beat.** Rule of thumb: on shot changes that move the camera or bring a new focal object, and on the 2 to 3 biggest number reveals. Never more than one effect per 1.5 s, and no more than about one effect per 3 s of video on average.
- Effects sit about 10 to 14 dB under the voice and never land on top of a stressed syllable of a key word; if they would, nudge the effect 2 frames earlier (picture stays on the word).
- **The voice is never cut or masked** (owner 2026-12-13: "the voice gets cutoff from the beep"). No effect in the brand shot (the CTA plays clean, its answer-tap click is gone). While a word plays, every effect's loudest 20 ms sits at least 10 dB under the voice there; the mixer turns down any effect that would not (render/mix.json `peak_vs_voice_db`). Held pauses made by inserting silence must not leave a sliver of the next word before the silence: the mixer mutes such fragments and fades the voice in after each inserted silence (render/mix.json `voice_fixes`); the voice take itself is untouched. The final limiter looks ahead 20 ms and releases over 400 ms (delay compensated) so it never chops a syllable.
- Effects are synthesized in code (original, no samples), so they can be used anywhere.
