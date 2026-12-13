# QA report: how-touchscreens-work

**Result: PASS** (round 1; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T13:35Z

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 42.10 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | every element has a reference | 75 element(s) across 15 shot(s) found in refs.md |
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
| PASS | layout: mascot poses exist | 23 cue(s); poses: off, point, open-palm, lean, hold, point-up, hands-together, count-1, think, thumbs-up, count-2, stop, shrug, facepalm, wave |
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
| PASS | music 18-22 dB under voice | voice -24.57 LUFS, music stem -44.57 LUFS -> 20.0 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 3 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 7 sfx: pop@0.633s, whoosh@4.1s, pop@9.767s, pop@11.467s, pop@17.433s, whoosh@29.767s, pop@33.033s |
| WARN | final loudness about -14 LUFS | -15.78 LUFS integrated, true peak -1.98 dBTP |
| PASS | true peak below -1 dBTP | -1.98 dBTP |

## 4. Stills (66 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: visual-review.md

First frame hooks: **yes** - frame 0 is the generic phone with a drawn fingertip on it and the pen beside it, caption 'Why'; the line asks a contest question with one thing to read and withholds the answer.

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | WARN: bright pixels at the left/right edge (219): possible cut-off; bright pixels in the right IG column (2451) | PASS: hook: generic phone lying flat, our own home screen (10:08, plain tiles), drawn fingertip lands with a green check, drawn pen gets a red cross; caption 'Why does a finger beat a pen?' is the one thing to read; Spool off for the hook; phone corner crossing the frame edge is intended (tilted hero) |
| 01_t0.17_shot-s1-studio.png | 0.17 s | WARN: bright pixels at the left/right edge (80): possible cut-off; bright pixels in the right IG column (3947) | PASS: hook: generic phone lying flat, our own home screen (10:08, plain tiles), drawn fingertip lands with a green check, drawn pen gets a red cross; caption 'Why does a finger beat a pen?' is the one thing to read; Spool off for the hook; phone corner crossing the frame edge is intended (tilted hero) |
| 02_t0.50_0.5s.png | 0.50 s | WARN: bright pixels in the right IG column (1075) | PASS: hook: generic phone lying flat, our own home screen (10:08, plain tiles), drawn fingertip lands with a green check, drawn pen gets a red cross; caption 'Why does a finger beat a pen?' is the one thing to read; Spool off for the hook; phone corner crossing the frame edge is intended (tilted hero) |
| 03_t0.80_beat-s1.1-check.png | 0.80 s | PASS | PASS: hook: generic phone lying flat, our own home screen (10:08, plain tiles), drawn fingertip lands with a green check, drawn pen gets a red cross; caption 'Why does a finger beat a pen?' is the one thing to read; Spool off for the hook; phone corner crossing the frame edge is intended (tilted hero) |
| 04_t1.00_1.0s.png | 1.00 s | PASS | PASS: hook: generic phone lying flat, our own home screen (10:08, plain tiles), drawn fingertip lands with a green check, drawn pen gets a red cross; caption 'Why does a finger beat a pen?' is the one thing to read; Spool off for the hook; phone corner crossing the frame edge is intended (tilted hero) |
| 05_t1.20_beat-s1.2-land.png | 1.20 s | PASS | PASS: hook: generic phone lying flat, our own home screen (10:08, plain tiles), drawn fingertip lands with a green check, drawn pen gets a red cross; caption 'Why does a finger beat a pen?' is the one thing to read; Spool off for the hook; phone corner crossing the frame edge is intended (tilted hero) |
| 06_t1.53_beat-s1.3-cross.png | 1.53 s | PASS | PASS: hook: generic phone lying flat, our own home screen (10:08, plain tiles), drawn fingertip lands with a green check, drawn pen gets a red cross; caption 'Why does a finger beat a pen?' is the one thing to read; Spool off for the hook; phone corner crossing the frame edge is intended (tilted hero) |
| 07_t2.40_shot-s2-studio.png | 2.40 s | PASS | PASS: knitted glove fingertip lands, no tap, red cross; check and crosses sit on the objects; Spool returns |
| 08_t3.13_beat-s2.0-land.png | 3.13 s | PASS | PASS: knitted glove fingertip lands, no tap, red cross; check and crosses sit on the objects; Spool returns |
| 09_t3.63_beat-s2.1-cross.png | 3.63 s | PASS | PASS: knitted glove fingertip lands, no tap, red cross; check and crosses sit on the objects; Spool returns |
| 10_t4.27_shot-s3-studio.png | 4.27 s | PASS | PASS: exploded stack on 'glass': cover glass lifts with a light sweep, COVER GLASS callout (ring, leader, three lines) in the glass colour matching its caption box |
| 11_t4.67_beat-s3.0-lift.png | 4.67 s | PASS | PASS: exploded stack on 'glass': cover glass lifts with a light sweep, COVER GLASS callout (ring, leader, three lines) in the glass colour matching its caption box |
| 12_t5.70_beat-s3.1-land.png | 5.70 s | PASS | PASS: exploded stack on 'glass': cover glass lifts with a light sweep, COVER GLASS callout (ring, leader, three lines) in the glass colour matching its caption box |
| 13_t6.17_beat-s3.2-lit.png | 6.17 s | WARN: stage area looks empty (447 lit pixels) | PASS: push to the sensor grid; on 'grid' the diamond grid lights bottom-up in teal (caption box teal), display dims under it; SENSOR GRID callout; stage is dim but readable while it lights (QA 'empty' warning is the grid still lighting) |
| 14_t6.67_beat-s3.3-land.png | 6.67 s | PASS | PASS: push to the sensor grid; on 'grid' the diamond grid lights bottom-up in teal (caption box teal), display dims under it; SENSOR GRID callout; stage is dim but readable while it lights (QA 'empty' warning is the grid still lighting) |
| 15_t7.53_shot-s4-studio.png | 7.53 s | PASS | PASS: deep zoom to one crossing (macro window crisp, edge blur): crossing dots, CROSSING callout, then amber charge arcs at the crossing on 'charge' (amber box); TINY CHARGE callout below the caption band |
| 16_t8.00_beat-s4.0-land.png | 8.00 s | PASS | PASS: deep zoom to one crossing (macro window crisp, edge blur): crossing dots, CROSSING callout, then amber charge arcs at the crossing on 'charge' (amber box); TINY CHARGE callout below the caption band |
| 17_t8.80_beat-s4.1-land.png | 8.80 s | PASS | PASS: deep zoom to one crossing (macro window crisp, edge blur): crossing dots, CROSSING callout, then amber charge arcs at the crossing on 'charge' (amber box); TINY CHARGE callout below the caption band |
| 18_t9.93_beat-s4.2-arcs.png | 9.93 s | PASS | PASS: deep zoom to one crossing (macro window crisp, edge blur): crossing dots, CROSSING callout, then amber charge arcs at the crossing on 'charge' (amber box); TINY CHARGE callout below the caption band |
| 19_t10.40_shot-s5-studio.png | 10.40 s | PASS | PASS: pull back: arcs at every crossing, readings 100 at nodes, scan band sweeps, '~100 / s' spec card with 'Source · Microchip'; Spool holds the stopwatch |
| 20_t10.63_beat-s5.0-nums.png | 10.63 s | PASS | PASS: pull back: arcs at every crossing, readings 100 at nodes, scan band sweeps, '~100 / s' spec card with 'Source · Microchip'; Spool holds the stopwatch |
| 21_t11.63_beat-s5.1-show0.png | 11.63 s | WARN: bright pixels at the left/right edge (78): possible cut-off; bright pixels in the right IG column (398) | PASS: pull back: arcs at every crossing, readings 100 at nodes, scan band sweeps, '~100 / s' spec card with 'Source · Microchip'; Spool holds the stopwatch |
| 22_t12.30_beat-s5.2-land.png | 12.30 s | WARN: bright pixels at the left/right edge (83): possible cut-off; bright pixels in the right IG column (366) | PASS: pull back: arcs at every crossing, readings 100 at nodes, scan band sweeps, '~100 / s' spec card with 'Source · Microchip'; Spool holds the stopwatch |
| 23_t13.07_shot-s6-studio.png | 13.07 s | PASS | PASS: drawn fingertip comes in (translucent so the arcs show), arcs nearest it bend up and turn skin colour on 'steals', readings dip on 'dips' (violet box), 'Values illustrative' footnote; FINGERTIP callout |
| 24_t13.30_beat-s6.0-land.png | 13.30 s | PASS | PASS: drawn fingertip comes in (translucent so the arcs show), arcs nearest it bend up and turn skin colour on 'steals', readings dip on 'dips' (violet box), 'Values illustrative' footnote; FINGERTIP callout |
| 25_t13.70_beat-s6.1-land.png | 13.70 s | WARN: bright pixels in the right IG column (746) | PASS: drawn fingertip comes in (translucent so the arcs show), arcs nearest it bend up and turn skin colour on 'steals', readings dip on 'dips' (violet box), 'Values illustrative' footnote; FINGERTIP callout |
| 26_t14.73_shot-s7-studio.png | 14.73 s | WARN: bright pixels at the left/right edge (160): possible cut-off; bright pixels in the right IG column (585) | PASS: drawn fingertip comes in (translucent so the arcs show), arcs nearest it bend up and turn skin colour on 'steals', readings dip on 'dips' (violet box), 'Values illustrative' footnote; FINGERTIP callout |
| 27_t15.03_beat-s7.0-land.png | 15.03 s | WARN: bright pixels at the left/right edge (226): possible cut-off; bright pixels in the right IG column (486) | PASS: drawn fingertip comes in (translucent so the arcs show), arcs nearest it bend up and turn skin colour on 'steals', readings dip on 'dips' (violet box), 'Values illustrative' footnote; FINGERTIP callout |
| 28_t15.83_beat-s7.1-steal.png | 15.83 s | PASS | PASS: drawn fingertip comes in (translucent so the arcs show), arcs nearest it bend up and turn skin colour on 'steals', readings dip on 'dips' (violet box), 'Values illustrative' footnote; FINGERTIP callout |
| 29_t17.00_beat-s7.2-land.png | 17.00 s | WARN: bright pixels in the right IG column (824) | PASS: drawn fingertip comes in (translucent so the arcs show), arcs nearest it bend up and turn skin colour on 'steals', readings dip on 'dips' (violet box), 'Values illustrative' footnote; FINGERTIP callout |
| 30_t17.60_beat-s7.3-dip.png | 17.60 s | WARN: bright pixels in the right IG column (748) | PASS: drawn fingertip comes in (translucent so the arcs show), arcs nearest it bend up and turn skin colour on 'steals', readings dip on 'dips' (violet box), 'Values illustrative' footnote; FINGERTIP callout |
| 31_t18.40_shot-s8-studio.png | 18.40 s | PASS | PASS: macro on the dip: '<1 pF' spec, 'Source · TI CapTIvate'; numbers legible |
| 32_t18.87_beat-s8.0-show0.png | 18.87 s | PASS | PASS: macro on the dip: '<1 pF' spec, 'Source · TI CapTIvate'; numbers legible |
| 33_t20.10_shot-s9-studio.png | 20.10 s | WARN: bright pixels in the right IG column (699) | PASS: heat map of the dip, crosshair at its centre on 'centre', tap ripple on 'tap'; TOUCH POINT callout |
| 34_t20.67_beat-s9.0-land.png | 20.67 s | PASS | PASS: heat map of the dip, crosshair at its centre on 'centre', tap ripple on 'tap'; TOUCH POINT callout |
| 35_t21.40_beat-s9.1-centre.png | 21.40 s | PASS | PASS: heat map of the dip, crosshair at its centre on 'centre', tap ripple on 'tap'; TOUCH POINT callout |
| 36_t22.63_beat-s9.2-tap.png | 22.63 s | WARN: bright pixels at the left/right edge (100): possible cut-off | PASS: heat map of the dip, crosshair at its centre on 'centre', tap ripple on 'tap'; TOUCH POINT callout |
| 37_t23.13_shot-s10-studio.png | 23.13 s | PASS | PASS: two drawn fingers (index from above, thumb from below) pinch: two separate dips stay visible |
| 38_t23.37_beat-s10.0-land.png | 23.37 s | PASS | PASS: two drawn fingers (index from above, thumb from below) pinch: two separate dips stay visible |
| 39_t24.03_beat-s10.1-land.png | 24.03 s | PASS | PASS: two drawn fingers (index from above, thumb from below) pinch: two separate dips stay visible |
| 40_t24.50_beat-s10.2-land.png | 24.50 s | PASS | PASS: two drawn fingers (index from above, thumb from below) pinch: two separate dips stay visible |
| 41_t25.23_beat-s10.3-land.png | 25.23 s | PASS | PASS: two drawn fingers (index from above, thumb from below) pinch: two separate dips stay visible |
| 42_t26.03_beat-s10.4-pinch.png | 26.03 s | PASS | PASS: two drawn fingers (index from above, thumb from below) pinch: two separate dips stay visible |
| 43_t26.73_shot-s11-studio.png | 26.73 s | PASS | PASS: pen and wool glove on the glass, nothing dips, red crosses on each on 'Nothing dips' |
| 44_t27.47_beat-s11.0-land.png | 27.47 s | PASS | PASS: pen and wool glove on the glass, nothing dips, red crosses on each on 'Nothing dips' |
| 45_t27.77_beat-s11.1-cross.png | 27.77 s | PASS | PASS: pen and wool glove on the glass, nothing dips, red crosses on each on 'Nothing dips' |
| 46_t28.90_beat-s11.2-cross.png | 28.90 s | PASS | PASS: pen and wool glove on the glass, nothing dips, red crosses on each on 'Nothing dips' |
| 47_t29.93_shot-s12-studio.png | 29.93 s | PASS | PASS: glove macro: knit V stitches, silver conductive thread lights on 'metal thread' (silver box), CONDUCTIVE THREAD callout, readings dip under it; pull out |
| 48_t30.50_beat-s12.0-land.png | 30.50 s | PASS | PASS: glove macro: knit V stitches, silver conductive thread lights on 'metal thread' (silver box), CONDUCTIVE THREAD callout, readings dip under it; pull out |
| 49_t31.20_beat-s12.1-metal.png | 31.20 s | PASS | PASS: glove macro: knit V stitches, silver conductive thread lights on 'metal thread' (silver box), CONDUCTIVE THREAD callout, readings dip under it; pull out |
| 50_t31.53_beat-s12.2-land.png | 31.53 s | WARN: bright pixels at the left/right edge (87): possible cut-off; bright pixels in the right IG column (1597) | PASS: glove macro: knit V stitches, silver conductive thread lights on 'metal thread' (silver box), CONDUCTIVE THREAD callout, readings dip under it; pull out |
| 51_t32.10_beat-s12.3-land.png | 32.10 s | PASS | PASS: glove macro: knit V stitches, silver conductive thread lights on 'metal thread' (silver box), CONDUCTIVE THREAD callout, readings dip under it; pull out |
| 52_t32.97_shot-s13-studio.png | 32.97 s | WARN: bright pixels in the right IG column (1378) | PASS: water drops land (blue box on 'water'/'raindrops'), each makes a false dip and a ghost tap ripple on 'fake a tap'; WATER DROP callout |
| 53_t33.20_beat-s13.0-drop.png | 33.20 s | PASS | PASS: water drops land (blue box on 'water'/'raindrops'), each makes a false dip and a ghost tap ripple on 'fake a tap'; WATER DROP callout |
| 54_t33.60_beat-s13.1-land.png | 33.60 s | PASS | PASS: water drops land (blue box on 'water'/'raindrops'), each makes a false dip and a ghost tap ripple on 'fake a tap'; WATER DROP callout |
| 55_t34.50_beat-s13.2-drops.png | 34.50 s | WARN: bright pixels in the right IG column (166) | PASS: water drops land (blue box on 'water'/'raindrops'), each makes a false dip and a ghost tap ripple on 'fake a tap'; WATER DROP callout |
| 56_t35.30_beat-s13.3-fake.png | 35.30 s | PASS | PASS: water drops land (blue box on 'water'/'raindrops'), each makes a false dip and a ghost tap ripple on 'fake a tap'; WATER DROP callout |
| 57_t35.60_beat-s13.4-land.png | 35.60 s | PASS | PASS: water drops land (blue box on 'water'/'raindrops'), each makes a false dip and a ghost tap ripple on 'fake a tap'; WATER DROP callout |
| 58_t36.20_shot-s14-unspool.png | 36.20 s | PASS | PASS: CTA phone: camera viewfinder over our handwritten notes page, shutter flash (the snap), then the reel playing a mini touch grid, then the quiz 'Why does a wool glove not work on a phone?' with 'Wool doesn't conduct' picked; unspool.cc in lime; no effect sound in the brand shot |
| 59_t37.40_beat-s14.1-ui2.png | 37.40 s | PASS | PASS: CTA phone: camera viewfinder over our handwritten notes page, shutter flash (the snap), then the reel playing a mini touch grid, then the quiz 'Why does a wool glove not work on a phone?' with 'Wool doesn't conduct' picked; unspool.cc in lime; no effect sound in the brand shot |
| 60_t39.13_beat-s14.2-ui3.png | 39.13 s | PASS | PASS: CTA phone: camera viewfinder over our handwritten notes page, shutter flash (the snap), then the reel playing a mini touch grid, then the quiz 'Why does a wool glove not work on a phone?' with 'Wool doesn't conduct' picked; unspool.cc in lime; no effect sound in the brand shot |
| 61_t39.90_beat-s14.3-ui4.png | 39.90 s | PASS | PASS: CTA phone: camera viewfinder over our handwritten notes page, shutter flash (the snap), then the reel playing a mini touch grid, then the quiz 'Why does a wool glove not work on a phone?' with 'Wool doesn't conduct' picked; unspool.cc in lime; no effect sound in the brand shot |
| 62_t40.30_shot-s15-studio.png | 40.30 s | PASS | PASS: loop: back to the hook framing (finger on the phone, pen beside it) on 'back to that pen'; last frame matches the first for the loop |
| 63_t40.83_beat-s15.0-land.png | 40.83 s | WARN: bright pixels at the left/right edge (271): possible cut-off | PASS: loop: back to the hook framing (finger on the phone, pen beside it) on 'back to that pen'; last frame matches the first for the loop |
| 64_t41.40_beat-s15.1-land.png | 41.40 s | WARN: bright pixels at the left/right edge (298): possible cut-off; bright pixels in the right IG column (218) | PASS: loop: back to the hook framing (finger on the phone, pen beside it) on 'back to that pen'; last frame matches the first for the loop |
| 65_t42.07_last.png | 42.07 s | WARN: bright pixels at the left/right edge (258): possible cut-off; bright pixels in the right IG column (1894) | PASS: loop: back to the hook framing (finger on the phone, pen beside it) on 'back to that pen'; last frame matches the first for the loop |

### Visual review notes

Every still in frames/ looked at by hand, plus 3 fps contact sheets (8 columns). Each element compared with its reference in refs.md. No photo appears in any frame: everything is drawn in code. Every frame of final.mp4 scanned for black or blank frames (signalstats YAVG per frame: minimum 30.1 on a 16-235 scale; blackdetect found nothing).

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | PASS | - | - |
| 2 | PASS | - | - |
