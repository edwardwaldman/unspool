# QA report: how-do-people-yawn

**Result: FAIL** (round 1; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T03:16Z

Failing:
- pixel check FAIL on a still

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 33.87 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest stage gap 2.40 s (from 24.17 s) |
| PASS | new beat every 1.5 s | no gap over 1.5 s (mascot cues included; stage alone: longest 2.40 s) |
| WARN | beats >= 0.25 s apart | 2.27/2.30 s; 2.30/2.43 s; 2.93/3.03 s; 3.03/3.13 s; 3.43/3.47 s; 15.77/16.00 s; 19.93/20.10 s; 22.87/23.03 s; 28.53/28.77 s; 32.37/32.57 s |
| PASS | visual change before 0.5 s | at 0.27 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| PASS | first line 8 words or fewer | 7 words: "Most people yawn just watching a yawn." |
| PASS | hook payload word by 1.2 s | "yawn" at 0.63 s |
| PASS | ends 0.2 s after the last word | video 1016 frames, last word ends 33.66 s -> expected 1016 |
| PASS | length 25-60 s | 33.87 s |
| WARN | sfx no denser than 1 per 1.5 s | 14 sfx requested, 5 closer than 1.5 s (the mixer drops those); ~1 per 2.4 s |
| PASS | layout: mascot poses exist | 14 cue(s); poses: point, yawn, count-5, count-1, count-2, count-3, count-4, thumbs-up |
| PASS | layout: mascot cues >= 0.25 s apart | ok |
| PASS | layout: mascot clear of captions | caption band and mascot never meet |
| PASS | layout: mascot clear of the right IG column | mascot stays left of x 940 |
| PASS | layout: mascot clear of the footnote | ok |
| PASS | layout: mascot clear of labels, callouts, parts and focal points | no overlay, part, label or focal point under the mascot |
| WARN | layout: labels and callouts placed inside the safe area | s3 label "Jaw drops" [view 600,1090,1.3] moved 133 px; s3 label "Jaw drops" [view 395,820,1.4] moved 135 px; s3 label "Throat widens" [view 395,820,1.4] moved 344 px; s3 label "Ear tubes click" [view 395,820,1.4] moved 65 px |
| PASS | layout: index numbers consistent | 5 indexed item(s): 01 jaw drops, 02 throat widens, 03 ear tubes click, 04 peak stretch, 05 breath out |

## 3. Audio
| Result | Check | Detail |
|---|---|---|
| PASS | music 18-22 dB under voice | voice -24.83 LUFS, music stem -44.83 LUFS -> 20.0 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 2 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 11 sfx: pop@0.267s, whoosh@2.433s, whoosh@6.1s, pop@8.767s, click@11.3s, whoosh@15.767s, whoosh@18.367s, pop@23.033s, pop@26.567s, whoosh@28.767s, click@30.933s |
| PASS | final loudness about -14 LUFS | -14.91 LUFS integrated, true peak -2.6 dBTP |
| PASS | true peak below -1 dBTP | -2.6 dBTP |

## 4. Stills (56 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: PENDING - no visual review yet (run with --vision, or write visual-review.md)

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | PASS | - |
| 01_t0.17_shot-s1-exploded.png | 0.17 s | PASS | - |
| 02_t0.43_beat-s1.2-show0.png | 0.43 s | PASS | - |
| 03_t0.50_0.5s.png | 0.50 s | PASS | - |
| 04_t0.80_beat-s1.3-show1.png | 0.80 s | PASS | - |
| 05_t1.00_1.0s.png | 1.00 s | PASS | - |
| 06_t1.50_beat-s1.5-setw1jaw124.png | 1.50 s | PASS | - |
| 07_t1.93_beat-s1.7-setw2jaw124.png | 1.93 s | PASS | - |
| 08_t2.43_beat-s1.9-setmainjaw0120.png | 2.43 s | PASS | - |
| 09_t2.47_beat-s1.11-away1.png | 2.47 s | PASS | - |
| 10_t2.60_shot-s2-exploded.png | 2.60 s | PASS | - |
| 11_t3.10_beat-s2.1-label12.png | 3.10 s | PASS | - |
| 12_t3.20_beat-s2.2-label13.png | 3.20 s | PASS | - |
| 13_t3.30_beat-s2.3-label14.png | 3.30 s | PASS | - |
| 14_t3.60_beat-s2.4-label15.png | 3.60 s | PASS | - |
| 15_t3.63_beat-s2.5-label16.png | 3.63 s | PASS | - |
| 16_t4.63_shot-s3-exploded.png | 4.63 s | PASS | - |
| 17_t5.43_beat-s3.2-setjaw134.png | 5.43 s | PASS | - |
| 18_t6.27_beat-s3.4-show0.png | 6.27 s | PASS | - |
| 19_t7.13_beat-s3.5-label12.png | 7.13 s | PASS | - |
| 20_t7.73_beat-s3.7-setphx136.png | 7.73 s | PASS | - |
| 21_t8.93_beat-s3.8-show1.png | 8.93 s | PASS | - |
| 22_t10.03_beat-s3.9-label13.png | 10.03 s | FAIL: bright text-like pixels in safe zone (top 0, bottom 13012); bright pixels at the left/right edge (1713): possible cut-off; bright pixels in the right IG column (10168) | - |
| 23_t10.73_beat-s3.13-setinset112.png | 10.73 s | FAIL: bright text-like pixels in safe zone (top 0, bottom 23027); bright pixels at the left/right edge (1138): possible cut-off; bright pixels in the right IG column (16301) | - |
| 24_t11.47_beat-s3.14-settube18.png | 11.47 s | FAIL: bright text-like pixels in safe zone (top 0, bottom 23214); bright pixels at the left/right edge (1154): possible cut-off; bright pixels in the right IG column (16434) | - |
| 25_t12.33_shot-s4-exploded.png | 12.33 s | PASS | - |
| 26_t13.17_beat-s4.1-setmus114.png | 13.17 s | PASS | - |
| 27_t13.57_beat-s4.3-label3.png | 13.57 s | PASS | - |
| 28_t14.13_beat-s4.4-seteyes110.png | 14.13 s | PASS | - |
| 29_t15.43_beat-s4.6-label4.png | 15.43 s | PASS | - |
| 30_t15.93_beat-s4.10-show0.png | 15.93 s | PASS | - |
| 31_t16.17_beat-s4.11-setjaw030.png | 16.17 s | PASS | - |
| 32_t17.07_beat-s4.14-show1.png | 17.07 s | PASS | - |
| 33_t18.53_shot-s5-exploded.png | 18.53 s | PASS | - |
| 34_t19.17_beat-s5.1-cam560860115.png | 19.17 s | FAIL: bright text-like pixels in safe zone (top 0, bottom 3597) | - |
| 35_t20.10_beat-s5.2-label11.png | 20.10 s | FAIL: bright text-like pixels in safe zone (top 0, bottom 5380) | - |
| 36_t20.27_beat-s5.3-focus5.png | 20.27 s | FAIL: bright text-like pixels in safe zone (top 0, bottom 2874) | - |
| 37_t21.00_beat-s5.4-show0.png | 21.00 s | FAIL: bright text-like pixels in safe zone (top 0, bottom 2852) | - |
| 38_t21.87_beat-s5.5-show1.png | 21.87 s | FAIL: bright text-like pixels in safe zone (top 0, bottom 3147) | - |
| 39_t22.43_beat-s5.7-setheat01536.png | 22.43 s | FAIL: bright text-like pixels in safe zone (top 0, bottom 3182) | - |
| 40_t23.03_shot-s6-bars.png | 23.03 s | PASS | - |
| 41_t23.20_beat-s6.1-show0.png | 23.20 s | PASS | - |
| 42_t24.33_beat-s6.2-title.png | 24.33 s | PASS | - |
| 43_t25.77_mascot-m10-count4.png | 25.77 s | PASS | - |
| 44_t26.73_beat-s6.3-bar1.png | 26.73 s | PASS | - |
| 45_t27.73_shot-s7-desk.png | 27.73 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 46563, bottom 0, edge 398, ig 0); text checked by eye | - |
| 46_t28.20_beat-s7.0-uiphone1.png | 28.20 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 47355, bottom 0, edge 0, ig 0); text checked by eye | - |
| 47_t28.70_beat-s7.1-cam10001740102.png | 28.70 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 51245, bottom 0, edge 0, ig 0); text checked by eye | - |
| 48_t28.93_beat-s7.2-uiphone2.png | 28.93 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 51185, bottom 0, edge 0, ig 0); text checked by eye | - |
| 49_t29.93_beat-s7.3-uiphone3.png | 29.93 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 51069, bottom 0, edge 0, ig 0); text checked by eye | - |
| 50_t31.10_beat-s7.4-uiphone4.png | 31.10 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 51142, bottom 0, edge 0, ig 0); text checked by eye | - |
| 51_t31.63_beat-s7.5-cam1000176011.png | 31.63 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 50755, bottom 0, edge 0, ig 0); text checked by eye | - |
| 52_t32.53_shot-s8-exploded.png | 32.53 s | PASS | - |
| 53_t32.73_beat-s8.0-setmainjaw05530.png | 32.73 s | PASS | - |
| 54_t33.27_beat-s8.2-setmainbrow0512.png | 33.27 s | PASS | - |
| 55_t33.83_last.png | 33.83 s | PASS | - |

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | FAIL | pixel check FAIL on a still | - |
