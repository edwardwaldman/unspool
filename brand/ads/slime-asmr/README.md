# Slime ASMR study (AI student, satisfying slime + whisper)

18.7 s, 1080x1920. Output: `brand/social/unspool-ad-slime-asmr.mp4`. Made 2026-12-07 at the owner's request ("Make the
slime one"). The owner approved it the same day ("Approve"). It's in `social/ads.json` as `slime-asmr` and queued on
TikTok, YouTube, Instagram and Facebook: it takes the next slot the planner fills on each one.

Kept calm and non-sexual on purpose: hands, slime and a smiling student at a desk, a soft friendly whisper about
studying. The audience includes high schoolers. Keep it that way in any remake.

## The format

Satisfying-slime ASMR (close-mic squishes, glossy slime stretched and folded) with a whispered voiceover. Only the
general format is borrowed. The person, the shots, the script and the voice are ours. The hook is the sound and the
first frame: her hands sinking into lavender slime, half a second before the first whispered word.

## Beats

| Time | Shot | Line (on-screen caption) |
|---|---|---|
| 0.0-5.0 | A: macro of her hands pressing and stretching lavender slime, then the camera pulls back | "Okay... the chapter you've been avoiding. Don't reread it." |
| 5.0-12.3 | snap-a-page insert: phone over the page, shutter (6.7 s), "Your page → reels", "Narrated, captioned, with a quiz at the end." | "Just snap a picture of the page. Unspool turns it into short reels... with a voice, captions, and a quiz at the end." (the insert's own text, no extra captions) |
| 12.3-15.0 | A again (5.3-8.0 of the clip): she lifts and folds the slime and smiles | "So you can learn it... while you relax." |
| 15.0-18.7 | unspool.cc end card ("First reel free") | "unspool dot c c." |

Scribe on the finished ad: "short reels" at 8.6-8.9 s, while the reels fan out; "captions, and a quiz" at 10.4-11.3 s,
as "Narrated, captioned, with a quiz at the end" comes up; "Unspool.cc" at 15.2 s on the end card.

## How it was made (all ElevenLabs)

- ElevenLabs flow `R8vRkyfy6gOC7uzhoQO0` ("Unspool ad: slime ASMR study") holds every node and prompt.
- The person is an original, fictional character, described only in words: a cheerful 19-year-old college student
  with curly dark-brown hair in a claw clip, round tortoiseshell glasses and an oversized sage-green hoodie, at a desk
  in a cozy dorm at night. There's no reference photo and no real person.
- Video: Veo 3.1, 8 s, 1080p, 9:16, with its own audio (slime sounds only; the negative prompt bans speech, music
  and text). `clips/shotA.mp4` is the only picture used.
  - `clips/shotC.mp4` (her watching her phone) was made for the "learn it while you relax" beat. Veo drew a
    visibly different face in it, so the ad uses the end of shot A there instead. Shot C's slime sounds play under
    the insert.
  - To get the phone beat back, make shot C again from a still of the shot A girl as Veo's start frame: a
    4 s Veo, about 10,000 credits.
- Voice: ElevenLabs "Jessica - Playful, Bright, Warm" (`cgSgspJ2msm6clMCkdW9`), `eleven_v4`, whispering. It's one
  take (`audio/vo.mp3`), cut only in the silences between sentences, with one 0.4 s pause added before "Unspool
  turns it into..." and no speed change.
- Shutter: an ElevenLabs sound effect (`audio/sfx-shutter-v2.mp3`, `eleven_text_to_sound_v2`). Its click is the first
  25 ms, which `build.sh` boosts by 16 dB.
- Mix: voice +11 dB (the whisper take is -27 LUFS), slime bed about 10 LU under it after the first half second, then
  loudnorm. The finished ad is -14 LUFS, -1.2 dBFS peak.
- Checked with ElevenLabs Scribe: the Veo audio has no speech ("[poking]" only), and the finished ad reads back word
  for word as the script.
- Cost: about 39,200 ElevenLabs credits (Veo 2 x 19,392; voice 359; shutter 17; two Scribe checks).

`bash build.sh` rebuilds the mp4 from `clips/` and `audio/` (needs the snap-a-page mp4 for the insert and end card).
Cut points are variables at the top (`O`, `GAP2`, `I_LEN`, `B_IN`).

## Posting (in `social/ads.json`)

- `ai_generated: true`: it shows a realistic AI-generated person, so the autoposter sends YouTube's altered-content
  flag and TikTok's AI label.
- Format `direct-pitch`: the study problem ("the chapter you've been avoiding"), then the pitch, behind an ASMR hook.
  `voice_engine: "elevenlabs"`.
- Topic tags: #asmr #satisfying #slime #studytok #studytips, each checked on TikTok
  (`social/tag-research/tiktok-volume-2026-12-07.json`). #slimeasmr returned 0 posts there, so it isn't used.
- Rules checked:
  1. The hook matches the payoff: a relaxing ASMR video that turns into a relaxed way to study.
  2. A person is on screen.
  3. The product moment is snap a page, then reels.
  4. It ends on unspool.cc.
  5. Every claim can be checked: every reel has a voice, captions and a quiz (`QuizSchema` in `src/lib/schema.ts`).
  6. The voice is one ElevenLabs take.
  7. Captions sit between x 270 and 810 at y 1080-1240, clear of the side buttons and the bottom caption.
