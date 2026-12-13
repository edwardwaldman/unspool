# QA report: how-to-study-better

**Result: FAIL** (round 1; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T02:09Z

Failing:
- pixel check FAIL on a still

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 36.73 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest stage gap 1.47 s (from 22.90 s) |
| PASS | new beat every 1.5 s | no gap over 1.5 s (mascot cues included; stage alone: longest 1.47 s) |
| PASS | visual change before 0.5 s | at 0.27 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| PASS | first line 8 words or fewer | 5 words: "Highlighting is rated low utility." |
| PASS | hook payload word by 1.2 s | "low" at 1.11 s |
| PASS | ends 0.2 s after the last word | video 1102 frames, last word ends 36.52 s -> expected 1102 |
| PASS | length 30-60 s | 36.73 s |
| WARN | sfx no denser than 1 per 1.5 s | 12 sfx requested, 5 closer than 1.5 s (the mixer drops those); ~1 per 3.1 s |
| PASS | layout: mascot poses exist | 13 cue(s); poses: count-2, point, point-up, thumbs-up, shrug, facepalm, stop |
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
| PASS | music 18-22 dB under voice | voice -25.4 LUFS, music stem -45.4 LUFS -> 20.0 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 1 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 8 sfx: pop@0s, pop@2.7s, whoosh@5.5s, pop@12.967s, pop@19.9s, whoosh@27.167s, whoosh@32.733s, click@34.467s |
| PASS | final loudness about -14 LUFS | -15.23 LUFS integrated, true peak -0.83 dBTP |
| WARN | true peak below -1 dBTP | -0.83 dBTP |

## 4. Stills (51 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: PENDING - no visual review yet (run with --vision, or write visual-review.md)

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | FAIL: bright text-like pixels in safe zone (top 6681, bottom 13516); bright pixels at the left/right edge (4594): possible cut-off; bright pixels in the right IG column (41573) | - |
| 01_t0.17_shot-s1-desk.png | 0.17 s | FAIL: bright text-like pixels in safe zone (top 6667, bottom 13526); bright pixels at the left/right edge (4591): possible cut-off; bright pixels in the right IG column (41608) | - |
| 02_t0.43_beat-s1.1-ringhl.png | 0.43 s | FAIL: bright text-like pixels in safe zone (top 6782, bottom 13550); bright pixels at the left/right edge (4674): possible cut-off; bright pixels in the right IG column (41656) | - |
| 03_t0.50_0.5s.png | 0.50 s | FAIL: bright text-like pixels in safe zone (top 6774, bottom 13533); bright pixels at the left/right edge (4738): possible cut-off; bright pixels in the right IG column (41674) | - |
| 04_t1.00_1.0s.png | 1.00 s | FAIL: bright text-like pixels in safe zone (top 6783, bottom 13458); bright pixels at the left/right edge (4520): possible cut-off; bright pixels in the right IG column (37826) | - |
| 05_t1.27_beat-s1.2-stampst1.png | 1.27 s | FAIL: bright text-like pixels in safe zone (top 11303, bottom 23170); bright pixels at the left/right edge (8761): possible cut-off; bright pixels in the right IG column (40285) | - |
| 06_t1.63_beat-s1.3-lifthl.png | 1.63 s | FAIL: bright text-like pixels in safe zone (top 5519, bottom 3391); bright pixels at the left/right edge (5942): possible cut-off; bright pixels in the right IG column (27001) | - |
| 07_t2.87_beat-s1.5-stampst2.png | 2.87 s | FAIL: bright text-like pixels in safe zone (top 5483, bottom 0); bright pixels at the left/right edge (6254): possible cut-off; bright pixels in the right IG column (26368) | - |
| 08_t3.87_beat-s1.6-focusnote.png | 3.87 s | FAIL: bright text-like pixels in safe zone (top 10200, bottom 63509); bright pixels at the left/right edge (179): possible cut-off | - |
| 09_t4.37_beat-s1.8-circlenote3.png | 4.37 s | FAIL: bright text-like pixels in safe zone (top 1441, bottom 59323); bright pixels at the left/right edge (189): possible cut-off | - |
| 10_t5.67_shot-s2-sketch.png | 5.67 s | PASS | - |
| 11_t6.17_mascot-m0-count2.png | 6.17 s | PASS | - |
| 12_t6.70_beat-s2.1-pick0.png | 6.70 s | PASS | - |
| 13_t7.67_beat-s2.2-ring00.png | 7.67 s | PASS | - |
| 14_t8.30_beat-s2.3-ring01.png | 8.30 s | PASS | - |
| 15_t9.20_beat-s2.4-header00.png | 9.20 s | PASS | - |
| 16_t9.97_beat-s2.6-close1.png | 9.97 s | PASS | - |
| 17_t10.83_beat-s2.7-recall1.png | 10.83 s | PASS | - |
| 18_t11.63_beat-s2.8-header11.png | 11.63 s | PASS | - |
| 19_t12.40_beat-s2.10-col20.png | 12.40 s | PASS | - |
| 20_t13.13_beat-s2.11-bar20.png | 13.13 s | PASS | - |
| 21_t14.37_beat-s2.12-col21.png | 14.37 s | PASS | - |
| 22_t15.17_beat-s2.13-bar21.png | 15.17 s | PASS | - |
| 23_t16.60_beat-s2.14-header22.png | 16.60 s | PASS | - |
| 24_t17.20_beat-s2.16-split3.png | 17.20 s | PASS | - |
| 25_t18.63_beat-s2.17-cram3.png | 18.63 s | PASS | - |
| 26_t19.50_beat-s2.18-gap3.png | 19.50 s | PASS | - |
| 27_t19.80_beat-s2.19-spaced3.png | 19.80 s | PASS | - |
| 28_t20.07_beat-s2.20-delta3.png | 20.07 s | PASS | - |
| 29_t21.17_beat-s2.21-hide0.png | 21.17 s | PASS | - |
| 30_t22.07_beat-s2.26-fill40.png | 22.07 s | PASS | - |
| 31_t23.07_beat-s2.27-caption4.png | 23.07 s | PASS | - |
| 32_t24.53_beat-s2.28-fill41.png | 24.53 s | PASS | - |
| 33_t25.47_beat-s2.29-ring41.png | 25.47 s | PASS | - |
| 34_t26.60_beat-s2.30-header41.png | 26.60 s | PASS | - |
| 35_t27.33_beat-s2.32-values275815minuteslater.png | 27.33 s | PASS | - |
| 36_t28.63_beat-s2.33-win21.png | 28.63 s | PASS | - |
| 37_t29.27_mascot-m10-shrug.png | 29.27 s | PASS | - |
| 38_t29.97_beat-s2.34-note21feelslikeitworks.png | 29.97 s | PASS | - |
| 39_t31.30_beat-s2.35-values256421weeklater.png | 31.30 s | PASS | - |
| 40_t31.57_beat-s2.36-win20.png | 31.57 s | PASS | - |
| 41_t32.20_beat-s2.37-strike21.png | 32.20 s | PASS | - |
| 42_t32.90_shot-s3-desk.png | 32.90 s | FAIL: bright text-like pixels in safe zone (top 33819, bottom 0) | - |
| 43_t33.33_beat-s3.0-uiphone1.png | 33.33 s | FAIL: bright text-like pixels in safe zone (top 27342, bottom 0) | - |
| 44_t33.83_beat-s3.1-cam10001900125.png | 33.83 s | FAIL: bright text-like pixels in safe zone (top 19806, bottom 0) | - |
| 45_t34.27_beat-s3.2-uiphone2.png | 34.27 s | FAIL: bright text-like pixels in safe zone (top 17257, bottom 0) | - |
| 46_t34.63_beat-s3.3-uiphone3.png | 34.63 s | FAIL: bright text-like pixels in safe zone (top 17303, bottom 0) | - |
| 47_t35.03_beat-s3.4-focushl.png | 35.03 s | FAIL: bright text-like pixels in safe zone (top 15650, bottom 0); bright pixels at the left/right edge (4270): possible cut-off; bright pixels in the right IG column (18819) | - |
| 48_t35.67_beat-s3.6-lowerhl.png | 35.67 s | FAIL: bright text-like pixels in safe zone (top 6704, bottom 13540); bright pixels at the left/right edge (4568): possible cut-off; bright pixels in the right IG column (41652) | - |
| 49_t36.10_beat-s3.7-ringhl.png | 36.10 s | FAIL: bright text-like pixels in safe zone (top 6706, bottom 13582); bright pixels at the left/right edge (4566): possible cut-off; bright pixels in the right IG column (41636) | - |
| 50_t36.70_last.png | 36.70 s | FAIL: bright text-like pixels in safe zone (top 6704, bottom 13615); bright pixels at the left/right edge (4580): possible cut-off; bright pixels in the right IG column (41654) | - |

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | FAIL | pixel check FAIL on a still | - |
