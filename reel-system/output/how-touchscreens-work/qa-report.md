# QA report: how-touchscreens-work

**Result: PASS** (round 4; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T20:49Z

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 42.10 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | every element has a reference | 71 element(s) across 17 shot(s) found in refs.md |
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest stage gap 1.73 s (from 37.23 s) |
| WARN | new beat every 1.5 s | 1 gap(s) over 1.5 s: 37.23-38.97 s (1.73 s) |
| WARN | beats >= 0.25 s apart | 10.23/10.47 s; 12.90/13.13 s; 22.97/23.20 s; 32.80/33.03 s |
| PASS | visual change before 0.5 s | at 0.33 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| PASS | first line 8 words or fewer | 7 words: "Why does a finger beat a pen?" |
| PASS | hook payload word by 1.2 s | "finger" at 0.64 s |
| PASS | ends 0.2 s after the last word | video 1263 frames, last word ends 41.88 s -> expected 1263 |
| PASS | length 25-60 s | 42.10 s |
| WARN | sfx no denser than 1 per 1.5 s | 8 sfx requested, 1 closer than 1.5 s (the mixer drops those); ~1 per 5.3 s |
| PASS | layout: mascot poses exist | 17 cue(s); poses: off, point, facepalm, open-palm, count-2, thumbs-up, wave |
| PASS | layout: mascot cues >= 0.25 s apart | ok |
| PASS | layout: mascot clear of captions | caption band and mascot never meet |
| PASS | layout: mascot clear of the right IG column | mascot stays left of x 940 |
| PASS | layout: mascot clear of the footnote | ok |
| PASS | layout: mascot clear of labels, callouts, parts and focal points | no overlay, part, label or focal point under the mascot |
| WARN | layout: labels and callouts placed inside the safe area | s5 overlay 0 (spec) moved 126 px |
| PASS | layout: index numbers consistent | no running index in this video |

## 3. Audio
| Result | Check | Detail |
|---|---|---|
| PASS | music 18-22 dB under voice | voice -24.57 LUFS, music stem -44.57 LUFS -> 20.0 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 3 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 7 sfx: pop@0.633s, whoosh@4.1s, pop@9.767s, pop@11.467s, pop@17.433s, whoosh@29.767s, pop@33.033s |
| WARN | final loudness about -14 LUFS | -15.77 LUFS integrated, true peak -1.65 dBTP |
| PASS | true peak below -1 dBTP | -1.65 dBTP |

## 4. Stills (66 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: visual-review.md

First frame hooks: **yes** - frame 0 is the generic phone with a drawn fingertip on it and the pen beside it, caption 'Why'; the line asks a contest question with one thing to read and withholds the answer.

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | WARN: bright pixels at the left/right edge (223): possible cut-off; bright pixels in the right IG column (2450) | PASS: hook (unchanged from round 1): generic phone lying flat, our own home screen (10:08, plain tiles), drawn fingertip gets a green check, drawn pen a red cross; caption 'Why does a finger beat a pen?' is the one thing to read; Spool off for the hook |
| 01_t0.17_shot-s1-studio.png | 0.17 s | WARN: bright pixels at the left/right edge (94): possible cut-off; bright pixels in the right IG column (3951) | PASS: hook (unchanged from round 1): generic phone lying flat, our own home screen (10:08, plain tiles), drawn fingertip gets a green check, drawn pen a red cross; caption 'Why does a finger beat a pen?' is the one thing to read; Spool off for the hook |
| 02_t0.50_0.5s.png | 0.50 s | WARN: bright pixels in the right IG column (1075) | PASS: hook (unchanged from round 1): generic phone lying flat, our own home screen (10:08, plain tiles), drawn fingertip gets a green check, drawn pen a red cross; caption 'Why does a finger beat a pen?' is the one thing to read; Spool off for the hook |
| 03_t0.80_beat-s1.1-check.png | 0.80 s | PASS | PASS: hook (unchanged from round 1): generic phone lying flat, our own home screen (10:08, plain tiles), drawn fingertip gets a green check, drawn pen a red cross; caption 'Why does a finger beat a pen?' is the one thing to read; Spool off for the hook |
| 04_t1.00_1.0s.png | 1.00 s | PASS | PASS: hook (unchanged from round 1): generic phone lying flat, our own home screen (10:08, plain tiles), drawn fingertip gets a green check, drawn pen a red cross; caption 'Why does a finger beat a pen?' is the one thing to read; Spool off for the hook |
| 05_t1.20_beat-s1.2-land.png | 1.20 s | PASS | PASS: hook (unchanged from round 1): generic phone lying flat, our own home screen (10:08, plain tiles), drawn fingertip gets a green check, drawn pen a red cross; caption 'Why does a finger beat a pen?' is the one thing to read; Spool off for the hook |
| 06_t1.53_beat-s1.3-cross.png | 1.53 s | PASS | PASS: hook (unchanged from round 1): generic phone lying flat, our own home screen (10:08, plain tiles), drawn fingertip gets a green check, drawn pen a red cross; caption 'Why does a finger beat a pen?' is the one thing to read; Spool off for the hook |
| 07_t2.40_shot-s2-studio.png | 2.40 s | PASS | PASS: real-world stakes shot, drawn: night snow, gloved hand holds a generic graphite phone with our own incoming-call screen (invented caller 'Maya', not iOS); the knitted fingertip presses Accept twice and nothing happens, red cross on 'loses'; Spool facepalms |
| 08_t3.13_beat-s2.0-press.png | 3.13 s | PASS | PASS: real-world stakes shot, drawn: night snow, gloved hand holds a generic graphite phone with our own incoming-call screen (invented caller 'Maya', not iOS); the knitted fingertip presses Accept twice and nothing happens, red cross on 'loses'; Spool facepalms |
| 09_t3.63_beat-s2.1-cross.png | 3.63 s | PASS | PASS: real-world stakes shot, drawn: night snow, gloved hand holds a generic graphite phone with our own incoming-call screen (invented caller 'Maya', not iOS); the knitted fingertip presses Accept twice and nothing happens, red cross on 'loses'; Spool facepalms |
| 10_t4.27_shot-s3-studio.png | 4.27 s | PASS | PASS: phone from above: cover glass lifts with a light sweep on 'glass', COVER GLASS callout in the glass colour; display dims under it |
| 11_t4.67_beat-s3.0-lift.png | 4.67 s | PASS | PASS: phone from above: cover glass lifts with a light sweep on 'glass', COVER GLASS callout in the glass colour; display dims under it |
| 12_t5.70_beat-s3.1-land.png | 5.70 s | PASS | PASS: phone from above: cover glass lifts with a light sweep on 'glass', COVER GLASS callout in the glass colour; display dims under it |
| 13_t6.17_beat-s3.2-lit.png | 6.17 s | WARN: stage area looks empty (484 lit pixels) | PASS: phone from above: cover glass lifts with a light sweep on 'glass', COVER GLASS callout in the glass colour; display dims under it |
| 14_t6.67_beat-s3.3-land.png | 6.67 s | PASS | PASS: phone from above: cover glass lifts with a light sweep on 'glass', COVER GLASS callout in the glass colour; display dims under it |
| 15_t7.53_shot-s4-studio.png | 7.53 s | PASS | PASS: sensor grid in dim graphite/silver with a faint sheen (no rainbow), lights on 'grid'; SENSOR GRID then CROSSING callouts; Spool steps out for the macro; on 'charge' thin gold filaments with bloom spring up at the crossings, the only bright accent; TINY CHARGE callout |
| 16_t8.00_beat-s4.0-land.png | 8.00 s | PASS | PASS: sensor grid in dim graphite/silver with a faint sheen (no rainbow), lights on 'grid'; SENSOR GRID then CROSSING callouts; Spool steps out for the macro; on 'charge' thin gold filaments with bloom spring up at the crossings, the only bright accent; TINY CHARGE callout |
| 17_t9.13_beat-s4.1-land.png | 9.13 s | PASS | PASS: sensor grid in dim graphite/silver with a faint sheen (no rainbow), lights on 'grid'; SENSOR GRID then CROSSING callouts; Spool steps out for the macro; on 'charge' thin gold filaments with bloom spring up at the crossings, the only bright accent; TINY CHARGE callout |
| 18_t9.93_beat-s4.2-arcs.png | 9.93 s | PASS | PASS: sensor grid in dim graphite/silver with a faint sheen (no rainbow), lights on 'grid'; SENSOR GRID then CROSSING callouts; Spool steps out for the macro; on 'charge' thin gold filaments with bloom spring up at the crossings, the only bright accent; TINY CHARGE callout |
| 19_t10.40_shot-s5-studio.png | 10.40 s | PASS | PASS: dive through the glass edge into the side-on cross-section (bevelled glass, silver electrode pads, RGB pixel row, backplate); gold filaments arch at every crossing; ELECTRODES callout; large READINGS row 100 x5 with 'Values illustrative'; '~100 / s' spec card, 'Source · Microchip' |
| 20_t10.63_beat-s5.0-read.png | 10.63 s | WARN: bright pixels at the left/right edge (85): possible cut-off | PASS: dive through the glass edge into the side-on cross-section (bevelled glass, silver electrode pads, RGB pixel row, backplate); gold filaments arch at every crossing; ELECTRODES callout; large READINGS row 100 x5 with 'Values illustrative'; '~100 / s' spec card, 'Source · Microchip' |
| 21_t11.63_beat-s5.1-show0.png | 11.63 s | WARN: bright pixels at the left/right edge (217): possible cut-off; bright pixels in the right IG column (1207) | PASS: dive through the glass edge into the side-on cross-section (bevelled glass, silver electrode pads, RGB pixel row, backplate); gold filaments arch at every crossing; ELECTRODES callout; large READINGS row 100 x5 with 'Values illustrative'; '~100 / s' spec card, 'Source · Microchip' |
| 22_t12.30_beat-s5.2-land.png | 12.30 s | WARN: bright pixels at the left/right edge (156): possible cut-off; bright pixels in the right IG column (1207) | PASS: dive through the glass edge into the side-on cross-section (bevelled glass, silver electrode pads, RGB pixel row, backplate); gold filaments arch at every crossing; ELECTRODES callout; large READINGS row 100 x5 with 'Values illustrative'; '~100 / s' spec card, 'Source · Microchip' |
| 23_t13.07_shot-s6-studio.png | 13.07 s | WARN: bright pixels in the right IG column (1411) | PASS: big sculpted fingertip in side view (skin gradient, pad ridges, crease, specular streak, short nail) comes down; FINGERTIP callout; readings still 100 |
| 24_t13.30_beat-s6.0-land.png | 13.30 s | WARN: bright pixels in the right IG column (1371) | PASS: big sculpted fingertip in side view (skin gradient, pad ridges, crease, specular streak, short nail) comes down; FINGERTIP callout; readings still 100 |
| 25_t13.70_beat-s6.1-land.png | 13.70 s | WARN: bright pixels at the left/right edge (63): possible cut-off; bright pixels in the right IG column (1396) | PASS: big sculpted fingertip in side view (skin gradient, pad ridges, crease, specular streak, short nail) comes down; FINGERTIP callout; readings still 100 |
| 26_t14.73_shot-s7-studio.png | 14.73 s | WARN: bright pixels at the left/right edge (141): possible cut-off; bright pixels in the right IG column (1207) | PASS: finger lands: filaments near it bend and stream into its pad, its underside glows gold; on 'dips' the readings row drops in step, 98 81 62 81 98 in red under the finger |
| 27_t15.03_beat-s7.0-land.png | 15.03 s | WARN: bright pixels at the left/right edge (209): possible cut-off; bright pixels in the right IG column (1207) | PASS: finger lands: filaments near it bend and stream into its pad, its underside glows gold; on 'dips' the readings row drops in step, 98 81 62 81 98 in red under the finger |
| 28_t15.83_beat-s7.1-steal.png | 15.83 s | WARN: bright pixels at the left/right edge (97): possible cut-off; bright pixels in the right IG column (1208) | PASS: finger lands: filaments near it bend and stream into its pad, its underside glows gold; on 'dips' the readings row drops in step, 98 81 62 81 98 in red under the finger |
| 29_t17.00_beat-s7.2-land.png | 17.00 s | WARN: bright pixels at the left/right edge (295): possible cut-off; bright pixels in the right IG column (1207) | PASS: finger lands: filaments near it bend and stream into its pad, its underside glows gold; on 'dips' the readings row drops in step, 98 81 62 81 98 in red under the finger |
| 30_t17.60_beat-s7.3-dip.png | 17.60 s | WARN: bright pixels at the left/right edge (303): possible cut-off; bright pixels in the right IG column (819) | PASS: finger lands: filaments near it bend and stream into its pad, its underside glows gold; on 'dips' the readings row drops in step, 98 81 62 81 98 in red under the finger |
| 31_t18.40_shot-s8-studio.png | 18.40 s | WARN: bright pixels in the right IG column (746) | PASS: macro on the touched crossing: filaments pouring into the pad, '<1 pF' spec card, 'Source · TI CapTIvate'; readings legible |
| 32_t18.87_beat-s8.0-show0.png | 18.87 s | PASS | PASS: macro on the touched crossing: filaments pouring into the pad, '<1 pF' spec card, 'Source · TI CapTIvate'; readings legible |
| 33_t20.10_shot-s9-studio.png | 20.10 s | PASS | PASS: pull back: centre marker drops to the lowest reading on 'centre', TOUCH POINT callout, tap ripple in the pixel row on 'tap' |
| 34_t20.67_beat-s9.0-land.png | 20.67 s | WARN: bright pixels at the left/right edge (311): possible cut-off; bright pixels in the right IG column (862) | PASS: pull back: centre marker drops to the lowest reading on 'centre', TOUCH POINT callout, tap ripple in the pixel row on 'tap' |
| 35_t21.40_beat-s9.1-centre.png | 21.40 s | WARN: bright pixels at the left/right edge (297): possible cut-off; bright pixels in the right IG column (862) | PASS: pull back: centre marker drops to the lowest reading on 'centre', TOUCH POINT callout, tap ripple in the pixel row on 'tap' |
| 36_t22.63_beat-s9.2-tap.png | 22.63 s | WARN: bright pixels at the left/right edge (220): possible cut-off; bright pixels in the right IG column (862) | PASS: pull back: centre marker drops to the lowest reading on 'centre', TOUCH POINT callout, tap ripple in the pixel row on 'tap' |
| 37_t23.13_shot-s10-studio.png | 23.13 s | WARN: stage area looks empty (0 lit pixels) | PASS: back out to the top-down grid for 'each crossing is read on its own': two drawn fingers pinch, two separate red dips on the graphite grid; Spool returns for context |
| 38_t23.37_beat-s10.0-land.png | 23.37 s | WARN: stage area looks empty (0 lit pixels) | PASS: back out to the top-down grid for 'each crossing is read on its own': two drawn fingers pinch, two separate red dips on the graphite grid; Spool returns for context |
| 39_t24.03_beat-s10.1-land.png | 24.03 s | PASS | PASS: back out to the top-down grid for 'each crossing is read on its own': two drawn fingers pinch, two separate red dips on the graphite grid; Spool returns for context |
| 40_t24.50_beat-s10.2-land.png | 24.50 s | PASS | PASS: back out to the top-down grid for 'each crossing is read on its own': two drawn fingers pinch, two separate red dips on the graphite grid; Spool returns for context |
| 41_t25.23_beat-s10.3-land.png | 25.23 s | PASS | PASS: back out to the top-down grid for 'each crossing is read on its own': two drawn fingers pinch, two separate red dips on the graphite grid; Spool returns for context |
| 42_t26.03_beat-s10.4-pinch.png | 26.03 s | PASS | PASS: back out to the top-down grid for 'each crossing is read on its own': two drawn fingers pinch, two separate red dips on the graphite grid; Spool returns for context |
| 43_t26.73_shot-s11-studio.png | 26.73 s | WARN: bright pixels in the right IG column (898) | PASS: cross-section again: clear-barrel pen (blue ink tube, brass tip) and a wool fingertip (knit loops, fuzzy fibres) on the glass; filaments ignore both, readings stay 100 on 'Nothing dips'; PLASTIC and WOOL callouts; Spool out |
| 44_t27.47_beat-s11.1-wool.png | 27.47 s | WARN: bright pixels at the left/right edge (97): possible cut-off; bright pixels in the right IG column (1207) | PASS: cross-section again: clear-barrel pen (blue ink tube, brass tip) and a wool fingertip (knit loops, fuzzy fibres) on the glass; filaments ignore both, readings stay 100 on 'Nothing dips'; PLASTIC and WOOL callouts; Spool out |
| 45_t27.77_beat-s11.2-land.png | 27.77 s | WARN: bright pixels at the left/right edge (84): possible cut-off; bright pixels in the right IG column (1207) | PASS: cross-section again: clear-barrel pen (blue ink tube, brass tip) and a wool fingertip (knit loops, fuzzy fibres) on the glass; filaments ignore both, readings stay 100 on 'Nothing dips'; PLASTIC and WOOL callouts; Spool out |
| 46_t28.90_beat-s11.3-flat.png | 28.90 s | WARN: bright pixels in the right IG column (1207) | PASS: cross-section again: clear-barrel pen (blue ink tube, brass tip) and a wool fingertip (knit loops, fuzzy fibres) on the glass; filaments ignore both, readings stay 100 on 'Nothing dips'; PLASTIC and WOOL callouts; Spool out |
| 47_t29.93_shot-s12-studio.png | 29.93 s | PASS | PASS: real-world shot: the same snowy call with touchscreen gloves; the tap answers (green ripple, call timer), Spool thumbs-up |
| 48_t30.50_beat-s12.0-answer.png | 30.50 s | WARN: bright pixels at the left/right edge (81): possible cut-off | PASS: real-world shot: the same snowy call with touchscreen gloves; the tap answers (green ripple, call timer), Spool thumbs-up |
| 49_t31.20_shot-s13-studio.png | 31.20 s | WARN: bright pixels in the right IG column (436) | PASS: glove macro in the cross-section: knit loops, silver conductive thread in the tip lights on 'metal'; CONDUCTIVE THREAD callout; filaments bend into the tip and the readings dip (98 85 67 81 97) |
| 50_t31.53_beat-s13.0-metal.png | 31.53 s | WARN: bright pixels at the left/right edge (116): possible cut-off; bright pixels in the right IG column (551) | PASS: glove macro in the cross-section: knit loops, silver conductive thread in the tip lights on 'metal'; CONDUCTIVE THREAD callout; filaments bend into the tip and the readings dip (98 85 67 81 97) |
| 51_t32.10_beat-s13.1-land.png | 32.10 s | PASS | PASS: glove macro in the cross-section: knit loops, silver conductive thread in the tip lights on 'metal'; CONDUCTIVE THREAD callout; filaments bend into the tip and the readings dip (98 85 67 81 97) |
| 52_t32.97_shot-s14-studio.png | 32.97 s | WARN: bright pixels in the right IG column (1209) | PASS: a large water drop sits on the glass; filaments bend into it, readings dip less than a finger (98 88 76 88 98); WATER DROP callout |
| 53_t33.20_beat-s14.0-drop.png | 33.20 s | WARN: bright pixels in the right IG column (1209) | PASS: a large water drop sits on the glass; filaments bend into it, readings dip less than a finger (98 88 76 88 98); WATER DROP callout |
| 54_t33.60_beat-s14.1-dip.png | 33.60 s | WARN: bright pixels in the right IG column (1209) | PASS: a large water drop sits on the glass; filaments bend into it, readings dip less than a finger (98 88 76 88 98); WATER DROP callout |
| 55_t34.50_shot-s15-studio.png | 34.50 s | PASS | PASS: real-world shot: phone home screen in the rain, a big drop lands on a tile, ring + 'GHOST TAP' pill on 'fake a tap', and the app opens by itself ('Calling Dad...'); Spool facepalms |
| 56_t35.30_beat-s15.0-fake.png | 35.30 s | PASS | PASS: real-world shot: phone home screen in the rain, a big drop lands on a tile, ring + 'GHOST TAP' pill on 'fake a tap', and the app opens by itself ('Calling Dad...'); Spool facepalms |
| 57_t35.60_beat-s15.1-open.png | 35.60 s | PASS | PASS: real-world shot: phone home screen in the rain, a big drop lands on a tile, ring + 'GHOST TAP' pill on 'fake a tap', and the app opens by itself ('Calling Dad...'); Spool facepalms |
| 58_t36.20_shot-s16-unspool.png | 36.20 s | PASS | PASS: CTA (unchanged): viewfinder over our handwritten notes page, shutter flash, then the reel and quiz on the generic Unspool phone UI; Spool points then waves |
| 59_t37.40_beat-s16.1-ui2.png | 37.40 s | PASS | PASS: CTA (unchanged): viewfinder over our handwritten notes page, shutter flash, then the reel and quiz on the generic Unspool phone UI; Spool points then waves |
| 60_t39.13_beat-s16.2-ui3.png | 39.13 s | PASS | PASS: CTA (unchanged): viewfinder over our handwritten notes page, shutter flash, then the reel and quiz on the generic Unspool phone UI; Spool points then waves |
| 61_t39.90_beat-s16.3-ui4.png | 39.90 s | PASS | PASS: CTA (unchanged): viewfinder over our handwritten notes page, shutter flash, then the reel and quiz on the generic Unspool phone UI; Spool points then waves |
| 62_t40.30_shot-s17-studio.png | 40.30 s | PASS | PASS: loop: back to the hook framing (finger on the phone, pen beside it) on 'back to that pen'; last frame matches the first |
| 63_t40.83_beat-s17.0-land.png | 40.83 s | WARN: bright pixels at the left/right edge (276): possible cut-off | PASS: loop: back to the hook framing (finger on the phone, pen beside it) on 'back to that pen'; last frame matches the first |
| 64_t41.40_beat-s17.1-land.png | 41.40 s | WARN: bright pixels at the left/right edge (298): possible cut-off | PASS: loop: back to the hook framing (finger on the phone, pen beside it) on 'back to that pen'; last frame matches the first |
| 65_t42.07_last.png | 42.07 s | WARN: bright pixels at the left/right edge (271): possible cut-off; bright pixels in the right IG column (1758) | PASS: loop: back to the hook framing (finger on the phone, pen beside it) on 'back to that pen'; last frame matches the first |

### Visual review notes

Round 2 answers the owner's side-by-side ("compare why theirs is much better in detail"): the explaining shots are now a side-on cross-section with gold charge filaments and a large readings row, the grid is a calm graphite, the materials are macro-scale (fingertip, clear pen, knit, conductive thread, water drop) and three real-world shots carry the stakes. Script, voice take and timing are unchanged.

Every still in frames/ looked at by hand, plus 3 fps contact sheets (8 columns). Each element compared with its reference in refs.md. No photo appears in any frame: everything is drawn in code. Every frame of final.mp4 scanned for black or blank frames (signalstats YAVG per frame: minimum 21.0 on a 16-235 scale, the darkest being the cross-section entry at 10.3 s, which shows the glass edge and filaments; blackdetect found nothing).

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | PASS (visual review pending) | - | - |
| 2 | PASS | - | - |
| 3 | PASS | - | - |
| 4 | PASS | - | - |
