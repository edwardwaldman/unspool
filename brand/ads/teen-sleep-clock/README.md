# Why Teens Can't Fall Asleep Before 11

A 22 s "learn it fast" explainer built on the `hypergamy` template (our best ad at 2.52x the TikTok average): a question
first, one thing taught fast in five cards, "You just learned that in 15 seconds", then snap a page → reels and
unspool.cc. Output: `brand/social/unspool-ad-teen-sleep-clock.mp4` (safe zone) and
`brand/social/full-frame/unspool-ad-teen-sleep-clock.mp4`.

## Why this topic (checked December 6, 2026)

Animated "learn it fast" explainers are trending among organic Shorts (66 videos from 56 channels in the last 30
days), and this exact topic is trending:

- "The Truth About Lazy Teenagers" (Brain Related, 7.06M views, 2026-11-13)
- "Why You Can't Wake Up for School" (Brain Related, 1.35M)
- "Your Age Reveals Your Perfect Bedtime!" (Mind Secrets, 1.18M)
- "You're Not Lazy, Your Body Clock Is Late" (WiseBlox, 351K)

We use the format only. Script, drawings, voice and music are all our own: nothing is copied from these videos.

## Facts and source

Every fact comes from the American Academy of Pediatrics policy statement "School Start Times for Adolescents",
*Pediatrics* 2014;134(3):642-649, https://publications.aap.org/pediatrics/article/134/3/642/74175/

- Around puberty, sleep shifts later ("phase delay") by up to 2 hours compared with middle childhood.
- One cause: melatonin is released later at night.
- Teens need 8.5-9.5 hours of sleep a night.
- The average teenager has difficulty falling asleep before 11:00 pm.
- The AAP says middle and high schools should start no earlier than 8:30 am.

Nothing else is claimed. The timeline and curves have no times on them; the only numbers on screen are 11:00 PM, 2 hours,
8.5-9.5 hours, about 9 hours, 8:30 AM and 2014. The school card names the source: "American Academy of Pediatrics, 2014".

## Shots

Times are from `web/tl.json` (each shot cuts in 0.12 s before its line starts).

| # | Shot | Time | Voice line | On screen |
|---|------|------|------------|-----------|
| 1 | hook | 0.15-3.10 | "Can't fall asleep before eleven? It's not just your phone." | Maya awake in bed, moon in the window, alarm clock at 11:00 PM, phone face-down on the blanket ("face down ✓" pops on the second sentence) |
| 2 | melatonin | 3.22-6.37 | "Around puberty, your brain releases melatonin later at night." | "melatonin, the sleep hormone": the kids' evening rise draws in, then the teen curve slides later ("LATER") as the voice says it |
| 3 | clock | 6.47-8.62 | "Your body clock shifts up to two hours later." | "body clock": the teen sleep window slides two ticks past the kids' (+1 h, +2 h), "up to 2 hours later" |
| 4 | need | 8.72-10.96 | "But teens still need about nine hours." | "TEENS NEED 8.5-9.5 hours of sleep a night", a battery filling to about 9, "about 9 hours" |
| 5 | school | 11.06-14.15 | "So pediatricians say school shouldn't start before eight thirty." | "SCHOOL STARTS NO EARLIER THAN 8:30 AM", a middle & high school with its clock at 8:30, ringing bell, "Source: American Academy of Pediatrics, 2014" |
| 6 | learned | 14.40-16.57 | "You just learned that in fifteen seconds." | "You just learned that in 15 seconds." (lines 1-5 end at 14.1 s; the word "fifteen" lands about 15.3 s in) |
| 7 | reels | 16.73-19.26 (shot to 20.04) | "Turn any page into reels, with Unspool." | The product beat: "Snap any page.", the phone camera rises over a printed "Teen sleep" handout on a desk, lime viewfinder corners lock on, shutter at +0.95 s, white flash, then `doc-to-reels.js` (badge PHOTO, "Teen sleep") splits into three sleep reels (`melatonin.jpg`, `clock.jpg`, `need.jpg`). Maya with her phone, bottom left |
| 8 | cta + end | 20.16-23.26 | "Try it free, at unspool dot c c." | Lockup, unspool.cc, "First reel free", Maya cheering |

Captions follow the words as in the template (word-by-word brightening under each card).

## Voice and music

- Voice (re-voiced 2026-12-06): ElevenLabs eleven_v4, "Teke — Documentary Narrator" (`QlCjkPJUp6HlitA0KpSD`), one take
  of the whole script (`voice-take.mp3`, 385 characters, word times in `words-take.json`). The first version used the
  local Kokoro voice and the owner said it sounded choppy. `edit.py` cuts the take into one clip per line, always in
  the silence before a line's first word (no word-level edits), and `vo.py` (engine `files`, `files_tempo` 1.12 with
  rubberband) spaces the lines and writes `web/tl.json`, which times the page and the mix. The ad is now about 23.3 s.
- Music (`mix.py`, all synthesized): the template's 100 bpm minor explainer pulse under the facts, then the 92 bpm major
  outro. Effects: the bedside clock ticking in the hook, a whoosh and shimmer as the melatonin curve slides, winding ticks
  for the body clock, one blip per hour as the battery fills, a school bell, the camera's rise, shutter click and flash,
  the doc splitting into reels, the CTA chord. Music ducks under the voice.

## Files

`index.html` (the page), `lines.json` (script), `mix.py` (sound), `still.html` + `melatonin.jpg`, `clock.jpg`,
`need.jpg` (the three reel stills). Maya cut-outs, `doc-to-reels.js`, fonts and the logo are copied in from
`shared/`, `brand/fonts/` and `brand/logo/` at build time. `web/`, `frames/`, `voice.wav` and `mix.wav` are rebuilt.

## Build

From the repo root:

```bash
D=brand/ads/teen-sleep-clock
# reel stills (only if still.html changes): open still.html?s=melatonin|clock|need at 540x960 in Playwright, save as <name>.jpg
mkdir -p $D/web && cp $D/index.html $D/melatonin.jpg $D/clock.jpg $D/need.jpg \
  brand/ads/shared/doc-to-reels.js brand/ads/shared/maya-facepalm.png brand/ads/shared/maya-phone.png brand/ads/shared/maya-cheer.png \
  brand/fonts/Unbounded-700.ttf brand/fonts/InstrumentSans-600.ttf brand/logo/lockup-horizontal.svg $D/web/
brand/ads/tools/.venv/bin/python $D/edit.py $D                 # vo/<line>.wav from the one ElevenLabs take
brand/ads/tools/.venv/bin/python brand/ads/tools/vo.py $D      # voice.wav + web/tl.json
brand/ads/tools/.venv/bin/python $D/mix.py                     # mix.wav
node brand/ads/tools/render.mjs $D 4                           # frames/ (no SVG text on the page, so render.mjs is fine)
bash brand/ads/tools/encode.sh $D teen-sleep-clock
rm -rf $D/frames $D/web $D/vo $D/voice.wav $D/mix.wav
```
