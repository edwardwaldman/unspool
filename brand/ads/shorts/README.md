# Rage shorts: the fast pipeline

Short (15–25 s), intense, all-different story reels for Instagram (owner, 2026-12-09: "Post the stories 3 times an hour
make new stories and make sure they are always different for the next 24h make them shorter but more intense if they
weigh down on elevenlabs credits"). Every short is one `story.json`; one command turns it into a checked mp4.

All the rules in `brand/ads/README.md` apply (stories only, as angry as possible; rule 0 inside the story; rule 4 snap-a-page
beat; rule 6 one ElevenLabs take per voice, never rebuilt word by word).

## The opener (the owner, 2026-12-09)

Every story opens with the narrator saying **"You guys chose: <direct action, 2-4 words>."** over a ~2 s PREVIOUSLY poll
card (styled like the end poll, the chosen option ticked, no vote counts; `engine/card.js`). Instagram plans no story whose
ready entry lacks `"opens_you_chose": true`. Only Speak Now is exempt. The card sits over the reel's actual first frame,
clearly visible (the owner, 2026-12-09 21:54 ET: no blur, no near-black; a light dim, brightness .85), with the first shot's
captions and tags hidden under it; ready entries carry `"opener_bg": "first-frame"`. `redo-open.py <id>...` re-renders only
the opener of a finished short in that look (voice and audio unchanged), checks, commits and pushes each one.

- New shorts: a `chose: <action> | <other option> | <question line 1> | <question line 2>` line in the sheet (`new.py`)
  makes the opener the first sentence of the narrator's single take and adds `prev` to story.json; the engine shows the
  card until the story's first line starts. `make.py` refuses to voice a story without it; `check` wants "you guys chose"
  as the first words of the transcript; `--ship` writes `opens_you_chose`, `opens_you_chose_line`, `previously_poll`.
- Shorts voiced before the rule: `opener.py` makes ONE extra take of just the opener line in the same narrator voice
  (the story take is never touched), lays it over the card (rendered over the short's blurred first frame), prepends it
  to the original cut (`frames/` + `mix.wav`), re-runs loudness (-14 LUFS, true peak about -3), overwrites the mp4s, and
  checks with scribe_v1 that the opener comes first and the snap line is still there. `sheets/openers.txt` lists them;
  `run-openers.sh` builds each one that has no opener yet.

```bash
$PY brand/ads/shorts/opener.py rage-<slug> --action "call him out" --other "let it slide" --q "WHAT SHOULD|YOU DO?"
$PY brand/ads/shorts/opener.py rage-<slug> --ship     # updates ready/<id>.json (duration, characters, opens_you_chose), commit, push
```

## Make one

```bash
PY=brand/ads/tools/.venv/bin/python
mkdir brand/ads/shorts/rage-<slug> && $EDITOR brand/ads/shorts/rage-<slug>/story.json   # copy a finished one
$PY brand/ads/shorts/make.py rage-<slug>          # ~4 min: take(s), vo, page, mix, render (4 workers, --gl), encode, scribe check, contact sheet
# look at brand/ads/shorts/rage-<slug>/frames/sheet.jpg (first frame, hits, phone/board shots, the snap beat, the poll)
$PY brand/ads/shorts/make.py rage-<slug> --ship   # ready/<id>.json + git add/commit/push
```

`--from vo|page|mix|render|encode|check|sheet` redoes a build from that stage. A take is never generated twice: if
`voice-take-<who>.mp3` exists it is reused, so fixing shots, captions or the mix never spends credits.

## What each stage does

- **take**: one ElevenLabs take per voice (`eleven_v4` via `/with-timestamps`, header `xi-api-key: placeholder`; the
  proxy adds the key). The narrator take is every narrator line read once as one text (one paragraph a line); a character
  line (at most one character) is a second take. Word times come from the take's own alignment.
- **vo**: pauses inside silence are shortened to 0.16 s, the take is sped up with rubberband (pitch kept; `"tempo": "auto"`
  aims for a ~19 s voice, 1.08–1.15x), cut into its lines in the silence between them and laid out in story order.
  Writes `vo.wav` and `web/tl.js`.
- **page**: `web/` links the shared engine (`engine/index.html`, `engine/engine.js`, three.js, the font) and writes `web/spec.js`.
- **mix**: synthesised only: a dark minor pad and a ticking pulse in a key and tempo picked from the id, a sting on the cold
  open, a modest hit on `"hit"` shots, a swell into `"flash"` shots, a soft swish on other cuts, a ping on phone screens, the
  shutter and a "correct" ding in the snap beat, a heartbeat and an unresolved chord under the poll. The bed ducks under the
  voice and drops away under the word "Unspool". Effects 5 dB lower (owner, 2026-12-09). −14 LUFS, true peak about −3 dBFS.
- **render / encode**: `brand/ads/tools/render-fresh.mjs <dir> 4 --gl` and `brand/ads/tools/encode.sh <dir> <id>` →
  `brand/social/unspool-ad-<id>.mp4` (86% safe frame) and `brand/social/full-frame/unspool-ad-<id>.mp4`.
- **check**: ElevenLabs `scribe_v1` on the final mp4; it must contain Unspool, picture/photo, notes, reels and quiz.
  The transcript is kept in `scribe.json`.
- **sheet**: `frames/sheet.jpg`, the frames to look at before shipping.
- **--ship**: `ready/<id>.json` (the `social/ads.json` entry: the scheduler adds it; never edit `social/ads.json` or
  `social/log.json` here), then commits the short's folder, both mp4s and the ready file, and pushes (fetch + merge on reject).

## story.json

```jsonc
{
  "id": "rage-science-fair", "title": "The Science Fair",
  "hook": "he peeled MY name off MY project... and won first place with it 😡",   // caption hook; the poll is added
  "tags": ["school", "science fair", "chemistry", "storytime"],
  "narrator": "Jessica", "char_voice": "Liam",          // narrators: Teke, Toby, Jessica, Laura; characters: Liam, Will, Bill
  "set": "stage", "subject": "chem", "snapper": "priya", // default set; notes/reels/quiz subject; who snaps the page
  "key": ["tyler", "trophy"],                           // caption words in yellow (cast names are always yellow)
  "boards": {"stage": ["SCIENCE FAIR", "1ST PLACE: TYLER"]},   // the set's board text (~~word~~ = struck out)
  "cast": {"priya": {"name": "Priya", "skin": "f", "hair": "#1a120c", "style": "long", "shirt": "#2f8f6a", "glasses": true, "tagcol": "#2f8f6a"}},
  "lines": [
    {"who": "n", "text": "Tyler just won first place for my project.", "shots": [
      {"w": 0, "type": "low", "who": ["tyler"], "face": {"tyler": "smug"}, "prop": {"tyler": "trophy"}, "pose": {"tyler": "hold"},
       "crowd": "clap", "tag": "SCIENCE FAIR · FINALS", "names": {"tyler": "TYLER"}, "hit": true}]},
    {"who": "tyler", "text": "She's just jealous.", "shots": [{"w": 0, "type": "cu", "who": ["tyler"], "face": {"tyler": "smug"}}]},
    {"who": "n", "snap": true, "text": "But I took a picture of my notes, and Unspool turned them into reels and quizzes."}
  ],
  "poll": {"q": ["WHAT SHOULD", "PRIYA DO?"], "a": "Grab the mic and expose him", "b": "Report it to the principal"}
}
```

- A shot starts on word `w` of its line (the first shot of the story starts at 0).
- **types**: `wide`, `two` (two-shot), `cu` (close-up; `cuIdx` picks who, `zoom` snaps in), `low` (villain low angle),
  `ots` (over the first person's shoulder onto the second), `board` (the set's board; `board` overrides its text), `phone`
  (the first person's phone screen: `screen` = `chat` | `post` | `grade` | `text` | `notif` | `letter` | `bank` | `video`,
  see `drawScreen` in `engine.js`), `snap` (automatic for a line with `"snap": true`: the shared snap-a-page beat).
- **sets**: classroom, hallway, cafeteria, party, prom, dinner, gym, library, stage, office, field, garden, bedroom.
- **faces**: neutral, happy, grin, shock, cry, worried, angry, determined, smug, whisper, kiss, hurt.
- **poses**: stand, point, cheer, cross, hold, holdup, phone, shrug, hands, wave, facepalm, fists, clap, present.
- **props** (right hand): trophy, medal, phone, mic, envelope, cash, cake, keys, ring, `paper:<text>`.
- **crowd**: none, neutral, shock, laugh, happy, angry, stare, clap, whisper (the set's extras react; `stare`/`shock`/`laugh`
  turn their heads to the first person).
- **looks**: `skin` a–h (light to dark) or a colour, `hair`, `style` (short, spiky, curly, white, ponytail, bun, long), `shirt`,
  `pants`, `glasses`, `outfit` (suit, tux, dress, gown, jersey + `num`, hoodie, cardigan, apron, blazer), `acc` (cap, crown,
  headband, headphones, bow), `badge`, `whistle`, `tagcol` (name-tag colour).
- Other shot keys: `pos` ({who: [x, z, rotY]}), `sit`, `turn` (head turn), `tag`, `names`, `hit`, `flash`, `red`, `capTop`.

## Budget

About 180–300 narrator characters a short (the Unspool line is ~80 of them), a character line only when it adds punch.
The batch of 2026-12-09/10 is kept under 15K characters.
