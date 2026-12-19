# Two a.m. (stressed and mid, then the glow-up)

23.6 s, 1080x1920. Output: `brand/social/unspool-ad-two-am-song.mp4` (the reel's song, synced) and
`brand/social/unspool-ad-two-am.mp4` (24.1 s, original music). Made 2026-12-08 from the owner's request: "first half
stressed studier, then into the unspool: happy student, valedictorian, happy parents, studying for 10 min, A+, happy
friends", realistic, with ElevenLabs. Then the owner said: "make it stressed out mid looking ugly student to the looks
max guy from before as the second". In `social/ads.json` with `eligible: false` until the owner has watched it.

## Short cut (current)

The owner said "Have it only last the duration of the audio, have the unspool thing be shorter but more concise, and
just have it as 'things don't have to be the same' throughout the grey parts" (2026-12-08). The cut that posts is
`brand/social/unspool-ad-two-am-short.mp4`, 14.37 s, built by `SONG=<reel mp4> brand/ads/tools/.venv/bin/python
brand/ads/two-am/build-short.py`:

| Time | Shot | On screen |
|---|---|---|
| 0-6.93 | G1, G2, G3 (grey) | "things don't have to be the same." throughout |
| 6.93-7.89 | G4: the phone flash on the song's drop | "snap your notes." |
| 7.89-8.85 | the picture: snap-a-page's phone frames the page, shutter, photo (about 2x) | - |
| 8.85-10.29 | the scrolling reels: snap-a-page's "Just watch." phone swiping through reels (about 1.9x) | "Unspool turns it into reels + quizzes." |
| 10.29-12.70 | back to the montage: 10 min a day, A+, valedictorian, parents (cuts on the beat) | - |
| 12.70-14.37 | friends | "unspool.cc" |

Approved for posting by the owner on 2026-12-08 ("it's ready for posting"; ads.json `owner_approved_as_is`). No voiceover. The song plays from its first frame to where the reel stops it (after 14.37 s the reel has only
Instagram's outro sound), at -10.6 LUFS.

## No voiceover, long cut

The owner said "No voice over louder music way louder" (2026-12-08). The cut that posts is now
`brand/social/unspool-ad-two-am-music-only.mp4`: same edit and captions, no voiceover, the reel's song alone at full
level (-10.4 LUFS, about 4 dB above our usual -14 and about 10 dB louder than it sat under the voice). The snap line is
on screen only, so `says_snap_line` is false. Build it with `SONG=<reel mp4> NOVO=1`. The narrated song cut below stays as
`unspool-ad-two-am-song.mp4`.

## The format, and the song

The owner's reference reel (not in the repo) cuts from a dull black-and-white first half to a vivid second half on the
drop of its song ("Because I miss you all the time", 124.9 BPM). The owner said: "You're supposed to use trending music
on videos ... just copy the music from the video I sent and sync it" (2026-12-08). So the main file,
`brand/social/unspool-ad-two-am-song.mp4` (23.6 s), uses that song, beat-synced:

- The song starts so that its drop (6.93 s into the reel) lands on "So", the cut to the photo (7.16 s in the ad).
- It then loops at a bar-exact point (reel 14.137 s back to the pickup at 6.449 s, exactly 4 bars), so the drop hits
  again on "valedictorian" (14.4 s) and once more on the end card (22.6 s), then fades.
- It is ducked under the voice and dipped under "Unspool turns them into reels and quizzes"; the final transcript
  still reads "Unspool" clearly.

The song is never committed: `build.py` reads it from the upload with `SONG=<path to the reel mp4>`. It is a
commercial track baked into the file, so a platform may mute it or block the video in some regions, and baked-in
audio does not count toward the trending sound. For the trending boost, post a voice-only cut (`work/song/vo.wav` is the voice)
and pick the song in the app's sound library instead. `brand/social/unspool-ad-two-am.mp4` (24.1 s) is the fallback
with original ElevenLabs music (sad piano, then a bright track from the flash).

## Beats

| Time | Shot | Line (caption) |
|---|---|---|
| 0.0-3.5 | G1 before: desk at 2 a.m., glasses up, rubs his eyes, head in hands (grey) | "you. 2 a.m. 3 chapters behind." |
| 3.5-5.9 | G2 before: papers fly, hand in his hair (grey) | "same page, sixth time." |
| 5.9-7.6 | G3 before: blanks on the test (grey) | "test's tomorrow." |
| 7.6-9.6 | G4: he snaps a photo of his notes; the flash turns the room warm, he smiles. The music switches on the flash (8.3 s) | "so you take a picture of your notes," |
| 9.6-12.3 | snap-a-page insert: the page becomes reels, then the quiz | "and Unspool turns them into reels and quizzes." |
| 12.3-13.6 | G5 after: the looksmax guy on his bed, reels and a kitchen timer | "10 minutes a day." |
| 13.6-14.8 | G6 after: the test comes back with an A+ (the paper shows it; no caption over it) | (A plus) |
| 14.8-16.4 | G8 after: valedictorian speech | "valedictorian." |
| 16.4-18.9 | S9: his mom and dad stand and cheer, mom's hand on her heart | "mom's crying. good tears." |
| 18.9-21.5 | G7 after: friends rush in and hug him | "and you haven't seen 2 a.m. since." |
| 21.5-24.1 | unspool.cc end card (from the snap-a-page ad) | |

Rule 0 (brand/ads/README.md): the switch itself is "you take a picture of your notes and Unspool turns them into
reels and quizzes", on screen as captions. Checked in the final mix with ElevenLabs Scribe: "So, you take a picture of
your notes and Unspool turns them into reels and quizzes." (The first mix read "Unschool" under the music; the music now
dips under "and Unspool turns them" and ducks harder under the voice.)

## How it was made (all ElevenLabs)

- Flow `JdI7n8KXplRLjjgM1Vy9` ("Unspool ad: stressed to valedictorian") holds every node and prompt.
- The guy is the original, fictional character from the highlight ad (its reference still, generation
  `mcsfD0L3upsSyZkq2bJc`, `brand/ads/highlight-the-important-parts/clips/character-ref.jpg`). The "before" look
  (`clips/before-ref.jpg`) is a Nano Banana Pro edit of that still: same face, run down (glasses, breakouts, greasy hair,
  stained hoodie). No real person's photo was used.
- Video: Veo 3.1 Fast, 1080p, 9:16, no audio. G1-G8 are 8 s with a reference image (Veo allows only 8 s with one);
  S9 (the parents) is 4 s, text only. The first wording of S9 was blocked by Google's filter (not charged) and was
  reworded.
- Voice: one ElevenLabs take, narrator Teke (`QlCjkPJUp6HlitA0KpSD`, eleven_v4), `audio/voice-take.mp3` with its word
  times. No speed-up, no word edit; `build.py` only adds a little silence inside six pauses (0.2-0.45 s).
- Music: `audio/music-a.mp3` (eleven_music_v2_5; only its sad piano opening is used, up to the switch) and
  `audio/music-happy.mp3` (eleven_music_v2_5, starts on a full-band downbeat) from the switch to the end.
  `audio/music-b.mp3` was the second take of the first prompt, unused.
- Grade: the before shots are pushed to near black-and-white with a cold tint; the after shots get a small saturation lift.
- Captions: Inter ExtraBold, two centred lines at y 1080-1160, clear of TikTok's side buttons and caption.
- Mixed to about -14 LUFS.
- Cost: about 84,600 ElevenLabs credits in all, measured on the account before and after. That includes about
  40,000 for a first character (a girl in a sage hoodie: her still 1,218 and 8 shots at 4,848) that was already
  rendering when the owner switched to the looksmax guy; that footage is unused. The ad itself used about 44,300:
  8 shots at 4,848, the parents at 2,424, the "before" still 1,827, music 990 (three tracks) and voice 265. The rest
  is transcript checks.

`brand/ads/tools/.venv/bin/python brand/ads/two-am/build.py` rebuilds the mp4 from `clips/` and `audio/` (it needs the
snap-a-page mp4 for the insert and the end card). Add `SONG=<path to the reference reel mp4>` for the song version
(writes `unspool-ad-two-am-song.mp4`; in that mode the 0.45 s pause before "So" is not added). `INPOINTS='{"0": 2.5}'` moves a shot's in-point (by beat number) without
editing the file.

## Before posting

- `ai_generated: true` (realistic AI people and an AI voice; the fallback also has AI music): the autoposter sends every platform's AI label.
- Format `story-series` (standalone story). Topic tags: school, studying, glow up, finals, relatable.
