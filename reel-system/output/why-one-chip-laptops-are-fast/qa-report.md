# QA report: why-one-chip-laptops-are-fast

**Result: FAIL** (round 9; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T10:26Z

Failing:
- first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?"

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 39.10 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | every element has a reference | 111 element(s) across 14 shot(s) found in refs.md |
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest stage gap 2.73 s (from 6.97 s) |
| PASS | new beat every 1.5 s | no gap over 1.5 s (mascot cues included; stage alone: longest 2.73 s) |
| WARN | beats >= 0.25 s apart | 37.83/38.07 s |
| PASS | visual change before 0.5 s | at 0.27 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| FAIL | first line 8 words or fewer | 9 words: "Why can a 16-gig laptop beat a 32-gig one?" |
| PASS | hook payload word by 1.2 s | "16-gig" at 0.56 s |
| PASS | ends 0.2 s after the last word | video 1173 frames, last word ends 38.88 s -> expected 1173 |
| PASS | length 25-60 s | 39.10 s |
| WARN | sfx no denser than 1 per 1.5 s | 11 sfx requested, 2 closer than 1.5 s (the mixer drops those); ~1 per 3.6 s |
| PASS | layout: mascot poses exist | 29 cue(s); poses: off, open-palm, arms-wide, point, count-1, point-up, think, count-2, count-3, hold, hands-together, stop, facepalm, lean, wave |
| PASS | layout: mascot cues >= 0.25 s apart | ok |
| PASS | layout: mascot clear of captions | caption band and mascot never meet |
| PASS | layout: mascot clear of the right IG column | mascot stays left of x 940 |
| PASS | layout: mascot clear of the footnote | ok |
| PASS | layout: mascot clear of labels, callouts, parts and focal points | no overlay, part, label or focal point under the mascot |
| PASS | layout: labels and callouts placed inside the safe area | no element needed clamping |
| PASS | layout: index numbers consistent | no running index in this video |

## 3. Audio
| Result | Check | Detail |
|---|---|---|
| PASS | music 18-22 dB under voice | voice -25.69 LUFS, music stem -45.64 LUFS -> 19.9 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 2 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 9 sfx: pop@1.733s, pop@5.567s, pop@12.867s, whoosh@18.1s, pop@19.6s, whoosh@23.6s, pop@28.733s, whoosh@32.5s, whoosh@37.433s |
| WARN | final loudness about -14 LUFS | -15.68 LUFS integrated, true peak -2.06 dBTP |
| PASS | true peak below -1 dBTP | -2.06 dBTP |

## 4. Stills (58 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: visual-review.md

First frame hooks: **yes** - frame 0 is the race with '16 GB' vs '32 GB', both chip tiles and the caption 'Why'; the counters start on 'can'.

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | PASS | PASS: studio race, all drawn in code: silver MacBook-style laptop and bright Eclipse-grey gaming laptop fill ~95% of the width, brushed metal with moving light sweep, full keyboards, app-like screen UIs with the big %, chip tiles on leader lines (Apple mark in the Apple M5 tile; NVIDIA green eye + wordmark sized to the RTX 5060 Laptop tile's inner box, same tile style), 16 GB white / 32 GB grey; matches the MacBook / Legion refs |
| 01_t0.17_shot-s1-studio.png | 0.17 s | PASS | PASS: studio race, all drawn in code: silver MacBook-style laptop and bright Eclipse-grey gaming laptop fill ~95% of the width, brushed metal with moving light sweep, full keyboards, app-like screen UIs with the big %, chip tiles on leader lines (Apple mark in the Apple M5 tile; NVIDIA green eye + wordmark sized to the RTX 5060 Laptop tile's inner box, same tile style), 16 GB white / 32 GB grey; matches the MacBook / Legion refs |
| 02_t0.43_beat-s1.0-go.png | 0.43 s | PASS | PASS: studio race, all drawn in code: silver MacBook-style laptop and bright Eclipse-grey gaming laptop fill ~95% of the width, brushed metal with moving light sweep, full keyboards, app-like screen UIs with the big %, chip tiles on leader lines (Apple mark in the Apple M5 tile; NVIDIA green eye + wordmark sized to the RTX 5060 Laptop tile's inner box, same tile style), 16 GB white / 32 GB grey; matches the MacBook / Legion refs |
| 03_t0.50_0.5s.png | 0.50 s | PASS | PASS: studio race, all drawn in code: silver MacBook-style laptop and bright Eclipse-grey gaming laptop fill ~95% of the width, brushed metal with moving light sweep, full keyboards, app-like screen UIs with the big %, chip tiles on leader lines (Apple mark in the Apple M5 tile; NVIDIA green eye + wordmark sized to the RTX 5060 Laptop tile's inner box, same tile style), 16 GB white / 32 GB grey; matches the MacBook / Legion refs |
| 04_t0.73_beat-s1.1-land.png | 0.73 s | PASS | - |
| 05_t1.00_1.0s.png | 1.00 s | PASS | - |
| 06_t1.90_beat-s1.2-win.png | 1.90 s | WARN: bright pixels at the left/right edge (154): possible cut-off | - |
| 07_t2.23_beat-s1.3-land.png | 2.23 s | WARN: bright pixels at the left/right edge (198): possible cut-off | - |
| 08_t3.73_shot-s2-studio.png | 3.73 s | WARN: bright pixels at the left/right edge (133): possible cut-off | - |
| 09_t4.23_beat-s2.0-land.png | 4.23 s | WARN: bright pixels in the right IG column (203) | - |
| 10_t5.03_beat-s2.1-land.png | 5.03 s | PASS | - |
| 11_t5.43_mascot-m2-armswide.png | 5.43 s | PASS | - |
| 12_t5.73_beat-s2.2-show0.png | 5.73 s | PASS | - |
| 13_t6.43_beat-s2.3-land.png | 6.43 s | WARN: bright pixels in the right IG column (3643) | - |
| 14_t7.13_shot-s3-studio.png | 7.13 s | PASS | - |
| 15_t8.57_mascot-m4-count1.png | 8.57 s | PASS | - |
| 16_t9.17_mascot-m5-pointup.png | 9.17 s | PASS | - |
| 17_t9.87_shot-s4-studio.png | 9.87 s | PASS | - |
| 18_t10.17_mascot-m6-think.png | 10.17 s | PASS | - |
| 19_t10.90_shot-s5-studio.png | 10.90 s | PASS | PASS: camera on the laptop graphics chip with its GDDR7 (violet outline, Graphics card pill); on 'locker.' the steel locker opens beside it with the 8 GB spec |
| 20_t11.47_mascot-m8-point.png | 11.47 s | PASS | - |
| 21_t12.80_mascot-m9-pointup.png | 12.80 s | PASS | - |
| 22_t13.03_beat-s5.0-show0.png | 13.03 s | PASS | - |
| 23_t13.73_shot-s6-studio.png | 13.73 s | PASS | - |
| 24_t14.47_mascot-m11-hold.png | 14.47 s | PASS | - |
| 25_t15.43_mascot-m12-openpalm.png | 15.43 s | WARN: bright pixels in the right IG column (197) | - |
| 26_t16.13_shot-s7-studio.png | 16.13 s | WARN: bright pixels in the right IG column (267) | - |
| 27_t17.70_mascot-m14-hold.png | 17.70 s | PASS | - |
| 28_t18.27_shot-s8-studio.png | 18.27 s | PASS | - |
| 29_t18.67_beat-s8.0-land.png | 18.67 s | PASS | - |
| 30_t19.03_beat-s8.1-land.png | 19.03 s | PASS | - |
| 31_t19.77_beat-s8.2-show0.png | 19.77 s | PASS | - |
| 32_t20.50_beat-s8.3-land.png | 20.50 s | PASS | - |
| 33_t21.10_beat-s8.4-land.png | 21.10 s | PASS | - |
| 34_t21.70_shot-s9-studio.png | 21.70 s | WARN: stage area looks empty (0 lit pixels) | - |
| 35_t22.63_beat-s9.0-show0.png | 22.63 s | PASS | - |
| 36_t23.77_shot-s10-studio.png | 23.77 s | PASS | - |
| 37_t24.77_mascot-m19-count3.png | 24.77 s | WARN: bright pixels in the right IG column (203) | - |
| 38_t25.33_mascot-m20-handstogether.png | 25.33 s | WARN: bright pixels in the right IG column (226) | - |
| 39_t26.30_shot-s11-studio.png | 26.30 s | WARN: bright pixels in the right IG column (234) | - |
| 40_t27.73_mascot-m22-point.png | 27.73 s | PASS | - |
| 41_t28.90_beat-s11.0-show0.png | 28.90 s | PASS | - |
| 42_t29.80_shot-s12-studio.png | 29.80 s | PASS | - |
| 43_t30.07_beat-s12.0-land.png | 30.07 s | WARN: bright pixels at the left/right edge (133): possible cut-off | - |
| 44_t30.57_beat-s12.1-land.png | 30.57 s | WARN: bright pixels at the left/right edge (486): possible cut-off | - |
| 45_t30.80_mascot-m25-lean.png | 30.80 s | WARN: bright pixels at the left/right edge (855): possible cut-off | - |
| 46_t31.47_beat-s12.2-land.png | 31.47 s | WARN: bright pixels at the left/right edge (1154): possible cut-off | - |
| 47_t31.97_beat-s12.3-land.png | 31.97 s | WARN: bright pixels at the left/right edge (1247): possible cut-off | - |
| 48_t32.67_shot-s13-unspool.png | 32.67 s | PASS | - |
| 49_t33.50_beat-s13.1-ui2.png | 33.50 s | PASS | - |
| 50_t35.00_beat-s13.2-ui3.png | 35.00 s | PASS | - |
| 51_t36.10_beat-s13.3-ui4.png | 36.10 s | PASS | - |
| 52_t36.67_beat-s13.4-ui4.png | 36.67 s | PASS | - |
| 53_t37.60_shot-s14-studio.png | 37.60 s | WARN: bright pixels at the left/right edge (1156): possible cut-off | - |
| 54_t38.00_beat-s14.0-cam30172058.png | 38.00 s | WARN: bright pixels at the left/right edge (375): possible cut-off | - |
| 55_t38.23_beat-s14.1-cam10170056.png | 38.23 s | PASS | - |
| 56_t38.53_mascot-m28-off.png | 38.53 s | PASS | - |
| 57_t39.07_last.png | 39.07 s | PASS | - |

### Visual review notes

Every still in frames/ looked at by hand (no Claude key), and each product still compared side by side with its reference image in refs.md (MacBook Pro and Legion/MSI gaming-laptop photos, laptop heatsink, centrifugal fan and ThinkPad cooling photos, Apple M1 Pro package, DDR5 module, GDDR6 board, die shots, banker's lamp, stopwatch). No photo appears in any frame: every product is drawn and animated in code; photos are references only.



Known owner decision (not fixed): the hook line is 9 words (timing check FAIL 'first line 8 words or fewer'), kept as recorded.
Pixel-check WARNs are drawn product art (laptops, board, hallway walls, SO-DIMM) reaching the IG column or frame edge during camera moves; no text, label or Spool is there.

Round 8 (owner 2026-12-13: "the voice gets cutoff from the beep at this frame also it should say unspool.cc on the phone"): the held pause after 'quizzes.' had left a sliver of 'So,' before the inserted silence (a clipped syllable) followed by the answer-tap click; the mixer now mutes that sliver and fades in after inserted silences (voice.mp3 untouched), the CTA click is gone, effects sit >= 10 dB under audible words, and the limiter looks ahead 20 ms / releases 400 ms so it no longer chops syllables (voice-vs-mix gain swing p95 3.5 -> 1.5 dB). Phone shows unspool.cc in lime in its header; the quiz card is opaque from its first frame (no 'REEL · 0:38' ghost); Spool bottom 36 so the feet stay in frame.
Round 7 (owner 2026-12-13: "extremely realistic animated not photos and the Nvidia logo should fit in the element"): all four photos removed from the render and assets (laptops, laptop mainboard, M5 package and SO-DIMM macro are drawn SVG with brushed metal, light sweeps, contact shadows, reflections, depth of field, spinning fans, lifting cooler, camera drift); the NVIDIA tile now carries the full NVIDIA mark (green eye + wordmark, Commons SVG) sized to the tile like the Apple mark; 'Inside the PC' is a gaming-laptop interior with no GIGABYTE/GEFORCE branding; the gaming laptop is a bright Eclipse grey; Spool back to 340 px with the footnote moved to x 500.
Round 5 (first studio render) found: the hallway's ceiling light behind 'tops.' in the top safe zone and the last frame cropping the 16 GB laptop. Fixed in round 6.

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | FAIL | first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?" | - |
| 2 | FAIL (visual review by hand) | faster.: 153/384 GB/s specs overlap the RAM top and the board is cropped at the left edge under the catch camera | camera pulls back to 1.15x on '64' so the specs clear the board; phone 1.2x; new beats (cam push on 'processor,', CPU glow on 'thinker.', GPU glow on 'card,', RAM glow on 'RAM,', push on 'library.', dolly on 'tops.'); 4 sfx dropped |
| 3 | PASS | - | catch camera changed to 585,985 at 1.15x so both specs sit clear of the board and nothing is cropped |
| 4 | FAIL | first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?" | new contest hook: two laptops race (16 GB one-chip wins, illustration from research.md 6), new hook line 'Why can a 16-gig laptop beat a 32-gig one?' (one new take for that line; old first sentence cut between sentences), Spool off in the hook, race at 0% as the loop shot, 8 GB spec moved to the locker line |
| 5 | FAIL | first line 8 words or fewer: 9 words (owner decision); pixel check FAIL 31_t21.10: hallway ceiling light in the top safe zone; last frame crops the 16 GB laptop and label | studio rebuild (owner 2026-12-13): photoreal laptops, PC photo, package, die, DDR5 macro, school metaphor worlds, 14 shots, a reference for every element |
| 6 | FAIL | first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?" | studio scene keeps the top safe zone black; loop shot pulls back to the frame-0 framing; footnote band fades to black |
| 7 | FAIL | first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?" | extremely realistic animated rebuild: no photos (drawn laptops, laptop mainboard, package, SO-DIMM macro), NVIDIA full mark on the tile, Spool 340 px, camera drift |
| 8 | FAIL | first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?" | CTA audio: sliver of 'So,' before the inserted pause muted + fade-in, CTA click dropped, effects >= 10 dB under audible words, look-ahead limiter (no chopped syllables); phone shows unspool.cc; quiz card opaque (no REEL ghost); Spool feet in frame |
| 9 | FAIL | first line 8 words or fewer: 9 words: "Why can a 16-gig laptop beat a 32-gig one?" | rounds 10-11: one continuous journey camera, 3-4 zoom levels (laptops→board→part→surface) landing on words, detail builds in, metaphors grow from the hardware; component highlight: colour per part matching the caption box (processor purple, graphics green, RAM amber, shared lime), bottom-up light-up on the word, circuit traces, ring + leader callouts with real models, hand-off traces; lean pose inside Spool's box; no blank frames |
