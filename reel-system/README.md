# reel-system

Topic in, finished vertical short out: `./make-reel "why you forget most of what you study"` writes
`output/<slug>/final.mp4` (1080x1920, 30 fps, H.264 + AAC) along with every intermediate it was built from.

```
research -> script -> voice -> shots -> render -> mix -> qa
```

| Stage | What it does | Writes | Needs |
|---|---|---|---|
| research | Claude with server-side web search + fetch; every number is verified against a source | `research.md` | Claude |
| script | 3 hook options, the pick and why, then the voice text (rules/hook.md, rules/script.md) | `script.md` | Claude |
| voice | ElevenLabs text-to-speech with timestamps, **one take per run** | `voice.mp3`, `words.json`, `voice-meta.json` | ElevenLabs |
| shots | Shot list keyed to word indices: scenes, overlays, camera moves, the mascot cue track (rules/timing.md, rules/visuals.md, remotion/scenes/README.md) | `shots.json` | Claude |
| render | Remotion: scenes, burned-in captions, footnotes | `render/video.mp4` | Chromium |
| mix | Music bed 20 dB under the voice with sidechain ducking, SFX on major changes, -14 LUFS (rules/sound.md) | `final.mp4` | ffmpeg |
| qa | Stills, timing, audio, file checks and the visual review (rules/qa.md); fix and re-render up to 3 times | `frames/`, `qa-report.md`, `qa.json` | Claude for vision (optional) |

All timing comes from `words.json`: a shot or beat starts at `round(word.start * 30)`, and the video ends 0.2 s after the
last word.

## Setup

1. **Node 22+ and ffmpeg.** You need ffmpeg with `loudnorm`, `sidechaincompress` and `alimiter` (any normal build has them):
   ```bash
   brew install node ffmpeg          # macOS
   sudo apt install nodejs ffmpeg    # Debian/Ubuntu
   ```
2. **Install packages** in this folder:
   ```bash
   cd reel-system && npm install
   ```
3. **Chromium for Remotion.** Remotion downloads its own headless Chromium on the first render. To use one you already
   have instead, set `BROWSER_EXECUTABLE=/path/to/chrome-headless-shell`.
4. **Keys.** Each key is read from the process environment first. If it isn't set there, it comes from
   `reel-system/.env`. Use either option:
   - **Environment variables**, e.g. set in your shell profile or in the cloud environment's settings:
     ```bash
     export ANTHROPIC_API_KEY=...
     export ELEVENLABS_API_KEY=...
     ```
   - **A `.env` file**:
     ```bash
     cp .env.example .env    # then fill in the values; .env is gitignored, never commit it
     ```

   | Key | Used by | Without it |
   |---|---|---|
   | `ANTHROPIC_API_KEY` | research, script, shots, QA vision, `--feedback` rule edits | Write those files by hand (see below); QA leaves the visual review to you |
   | `ELEVENLABS_API_KEY` | voice | Nothing can be voiced |

   For Claude, `ant auth login` (browser sign-in to a Claude Console account) works too, with no key file; or set
   `ANTHROPIC_API_KEY`. If Claude Code warns that its own `/login` is expiring, run `/login` first.
   Optional settings, in the environment or `.env`: `CLAUDE_MODEL` (default `claude-opus-5-5`), `VOICE_ID` (default Teke,
   `QlCjkPJUp6HlitA0KpSD`) and `VOICE_MODEL` (default `eleven_v4`).

## Run

```bash
./make-reel "why you forget most of what you study"        # full run
./make-reel --slug why-you-forget-most-of-what-you-study --from shots   # redo from a stage, keep earlier files
./make-reel --slug <slug> --only render                    # one stage only
./make-reel --slug <slug> --from render --music music/bed.mp3          # pick the music for this run
./make-reel --slug <slug> --style my-style.json            # another style file (default: shots.json "style", else rules/style-default.json)
./make-reel --slug <slug> --from voice --regen-voice       # buy a NEW voice take (paid; never automatic)
./make-reel --help
```

- **Resumable.** A stage whose output file already exists is skipped, unless `--from` or `--only` names it or an
  earlier stage.
- **Voice cost.** Each run buys at most one take. An existing `voice.mp3` is never replaced unless you pass
  `--regen-voice`. The raw response is also kept in `render/tts-response.json`, so a crash after the request never
  means paying twice. A slow take (under 2.55 words/s) is sped up by at most 1.15x, and the word times are scaled to match.
- **Music.** `--music <file>`, else the first file in `music/`, else an original bed generated in code
  (`pipeline/stages/synth.mjs`).
- **Styles.** A video can name its style in shots.json (`"style": "rules/style-desk-sketch.json"`); `--style` wins. A
  style file may begin with `"extends": "style-default.json"` and list only what differs. `style-desk-sketch.json` is
  the real-desk cold open + chalk explain mode look (owner reference #4): quiet captions, colour code, desk and sketch
  settings. `style-anatomy-desk.json` is the painted-anatomy look with a desk brand shot (the phone's notes -> reel ->
  quiz) and build captions that clear during the brand shot's held pause (`captions.holdClear`).
- **Quick stills.** `node pipeline/preview.mjs output/<slug> 1.2 f300 ...` renders single frames (seconds or `fN`) to
  `output/<slug>/render/preview/` without a full render: for drawing and framing subject art.
- **Studio preview.** `npm run studio` opens Remotion Studio on a demo. To preview a reel, edit the input props.

### Reference images (the refs stage)

Every run looks up reference pictures before anything is drawn, so subjects are drawn from real references instead of memory.

```bash
./make-reel --slug <slug> --only refs                                   # refresh the references for a video
./make-reel --slug <slug> --only refs --subject "human heart anterior view" --subject "heart coronal section"
```

- **A lot of references, always** (owner rule): every object, screen and chart type the video shows is a subject;
  usually 4-8 subjects, 5-8 searches each, up to 12 images per subject from both sources. The shots stage refuses to
  run until refs.md is filled in for every subject (`--no-refs` skips the check for a video that draws nothing real).
- **Subjects.** With a Claude key, Claude picks 3-8 things the video will draw (objects, screens, charts) and 5-8 searches each. Without
  one, pass `--subject` (repeatable), or put a line `subjects: heart, lungs` in research.md. `--subject "sticky
  note|post-it note|sticky note yellow"` gives a subject its own searches. Running one subject again refreshes only
  that subject: refs.json and refs.md keep the others.
- **Sources.** Openverse (`api.openverse.org`, Creative Commons and public-domain images from many collections,
  downloaded through its thumbnail endpoint) and Wikimedia Commons (`commons.wikimedia.org` + `upload.wikimedia.org`,
  one request at a time with back-off). Only free licences are searched. A cloud environment must allow these hosts.
- **Rate limits.** Anonymous Openverse allows about 100 searches a minute and 1,000 a day; when it answers 429 with a
  long Retry-After, the run stops asking it and carries on with Commons (and the other way round). Commons downloads
  are paced 2.5 s apart, a 429 is retried once, and after three 429s in a row the run stops downloading from Commons.
  Commons thumbnails are fetched from `upload.wikimedia.org` (its new `thumb.wikimedia.org` host may be blocked). The
  same photo found on both sources is kept once.
- **Output.** `refs/<subject>/01.jpg ...` and `refs/<subject>/sheet.jpg` (local only, gitignored: these are study
  material, not assets), `refs/refs.json` (committed: source page, licence, creator, attribution per image) and
  `refs.md` (committed: drawing notes per subject, written by Claude vision, or a skeleton to fill in by hand).
- **Used by.** The shots stage and the QA vision check read refs.md (and QA looks at the sheets); rules/visuals.md
  says no subject is drawn from memory, and rules/qa.md 2b fails a still whose subject doesn't match the references.
- **Privacy.** Requests carry a generic user agent and only the search words: no names, emails or brand.

### Without a Claude key (writing the files by hand)

Write the Claude stages' files yourself in `output/<slug>/`, then start from the next stage:

1. `research.md`: facts, each with its source. Then `./make-reel --slug <slug> --only refs --subject "..."`, look at the sheets and fill in `refs.md`.
2. `script.md`: the format is in rules/script.md. The `## Voice text` section is read verbatim.
3. `./make-reel --slug <slug> --from voice`. This voices the script and writes `words.json`.
4. `shots.json`: shots and beats keyed to `words.json` indices. The scene types and props are in
   remotion/scenes/README.md; `pipeline/lib/timeline.mjs` (`resolveShots`) fills in frames and checks words.
5. `./make-reel --slug <slug> --from render`.

The test video was made this way.

## QA

QA runs as the last stage of every pipeline run. You can also run it on its own:

```bash
node pipeline/qa.mjs output/<slug>                 # stills + all checks -> qa-report.md
node pipeline/qa.mjs output/<slug> --vision        # also sends the stills to Claude with rules/qa.md
node pipeline/timing-check.mjs output/<slug>       # timing only, before rendering (exit 1 on failure)
```

- **Stills.** QA takes stills at 0.0, 0.5 and 1.0 s, 5 frames after every shot change and beat, 8 frames after every mascot pose change, and on the last frame.
  They go in `frames/`, with contact sheets (`frames/contact-sheet-*.png`) where red lines mark the safe zones
  (top 250 px, bottom 400 px).
- **Timing.** Flags anything more than 2 frames off its word (beats and mascot cues), any static stretch over 3 s, and the hook rules.
- **Layout.** From shots.json and the style file: the mascot never meets the captions, the right-hand Instagram column, the footnote, or any label, callout, part or focal point; index numbers agree across the video.
- **Audio.** Checks that the music sits 18-22 dB under the voice, the ducking, the SFX spacing, and loudness and true peak.
- **File.** Checks size, frame rate, codecs and pixel format.
- **Visual review.** With `--vision` (or a key and no `--no-vision`), Claude reviews the stills. Without one, write
  `output/<slug>/visual-review.md` and re-run QA, and it is folded into the report:
  ```
  - 04_t1.00_1.0s.png: PASS - hook number and caption clear, nothing in the safe zones
  - 15_t9.70_beat-s4.1-mark2.png: FAIL - label cut off at the right edge
  First frame hooks: yes - "61%" already counting with "A day later,"
  ```
- **Fix rounds.** In a full run, a failing QA revises the shot list with Claude and re-renders, up to 3 times (4 renders in all). Every
  round is logged in `qa-report.md`. To label a manual re-render, pass `--round N --fixed "what changed"`.

## Feedback loop

```bash
./make-reel --feedback "captions are too small on the stat shots" --slug <slug>
```

The note is matched to the rules file it belongs to (hook, script, timing, visuals, sound, qa, or the style JSON).
Claude edits that file, a dated entry goes into `rules/changelog.md`, and the reel is re-run from the earliest
affected stage. The exception is a change to the spoken words: then it re-runs the script stage only and stops, because a
new take costs credits. Check `script.md`, then run `--from voice --regen-voice`. Without a Claude key, the command prints which file to edit and the command to re-run, and exits 2.

## Files

```
reel-system/
  make-reel                 entry point (bash wrapper around pipeline/make-reel.mjs)
  .env.example              copy to .env (gitignored)
  rules/                    hook.md script.md timing.md visuals.md sound.md qa.md changelog.md
                            style-default.json  <- read by the renderer (colors, caption box, footnote, motion)
  pipeline/
    make-reel.mjs           stage runner, flags, QA rounds
    stages/                 research script voice shots render mix synth(music + sfx)
    qa.mjs                  QA (standalone too)    timing-check.mjs    feedback.mjs    preview.mjs (single stills)
    lib/                    claude.mjs (Opus 5.5, web search, prompt caching)  env.mjs  timeline.mjs  paths.mjs  proc.mjs
  remotion/
    Root.tsx Reel.tsx       composition: shots, camera moves, transitions
    lib/                    Captions (word-by-word build, key-word selection box), Mascot (Spool), Overlays (pill labels with
                            index tags, spec callouts, verdicts, ring markers, flow arrows, glyphs), view (in-shot camera),
                            Background (parallax), Leader labels, Icon set, anim
    scenes/                 Stat Curve Bars Split Kinetic Syllables Portrait Timeline Phone Exploded + README.md (props/beats,
                            camera moves, overlays, mascot track)
  music/                    optional music files (see music/README.md)
  output/<slug>/            topic.txt research.md script.md voice.mp3 words.json voice-meta.json shots.json
                            final.mp4 frames/ qa-report.md qa.json visual-review.md  (render/ = intermediates, not committed)
```

## Claude API details

- **Model and thinking.** `claude-opus-5-5` with adaptive thinking and effort `high`, using structured JSON output.
- **Fallbacks.** Server-side refusal fallback is on (`fallbacks: "default"`). Drop it in `pipeline/lib/claude.mjs` if
  you don't want it.
- **Research tools.** The research stage uses `web_search_20260318` and `web_fetch_20260318`, and resumes on `pause_turn`.
- **Prompt caching.** The system prompt (all rules, the style and the scenes README) is cached with `cache_control`,
  so later stages and QA rounds read it from the cache.
