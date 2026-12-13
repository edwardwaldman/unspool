# QA report: how-to-study-better

**Result: FAIL** (round 3; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T02:41Z

Failing:
- hook payload word by 1.2 s: "low" at 1.25 s

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 28.47 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest stage gap 1.87 s (from 14.40 s) |
| PASS | new beat every 1.5 s | no gap over 1.5 s (mascot cues included; stage alone: longest 1.87 s) |
| WARN | beats >= 0.25 s apart | 1.27/1.47 s; 19.97/20.17 s |
| PASS | visual change before 0.5 s | at 0.27 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| PASS | first line 8 words or fewer | 5 words: "Highlighting is rated low utility." |
| FAIL | hook payload word by 1.2 s | "low" at 1.25 s |
| PASS | ends 0.2 s after the last word | video 854 frames, last word ends 28.23 s -> expected 854 |
| PASS | length 25-60 s | 28.47 s |
| WARN | sfx no denser than 1 per 1.5 s | 13 sfx requested, 7 closer than 1.5 s (the mixer drops those); ~1 per 2.2 s |
| PASS | layout: mascot poses exist | 12 cue(s); poses: count-2, point, thumbs-up, shrug, point-up, stop |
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
| PASS | music 18-22 dB under voice | voice -25.17 LUFS, music stem -45.17 LUFS -> 20.0 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 1 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 8 sfx: pop@0s, pop@2.667s, pop@4.6s, pop@8.3s, pop@14.4s, whoosh@17.367s, whoosh@21.6s, click@25s |
| PASS | final loudness about -14 LUFS | -15 LUFS integrated, true peak -2.63 dBTP |
| PASS | true peak below -1 dBTP | -2.63 dBTP |

## 4. Stills (46 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: PENDING - no visual review yet (run with --vision, or write visual-review.md)

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 2367, bottom 14081, edge 4637, ig 38293); text checked by eye | - |
| 01_t0.17_shot-s1-desk.png | 0.17 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 2368, bottom 14068, edge 4611, ig 38324); text checked by eye | - |
| 02_t0.43_beat-s1.1-ringhl.png | 0.43 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 2379, bottom 14034, edge 4708, ig 38335); text checked by eye | - |
| 03_t0.50_0.5s.png | 0.50 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 2379, bottom 14032, edge 4754, ig 38329); text checked by eye | - |
| 04_t1.00_1.0s.png | 1.00 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 2423, bottom 14012, edge 4577, ig 34511); text checked by eye | - |
| 05_t1.43_beat-s1.2-stampst1.png | 1.43 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 5118, bottom 56761, edge 6309, ig 33815); text checked by eye | - |
| 06_t1.63_beat-s1.3-lifthl.png | 1.63 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 18555, bottom 78417, edge 275, ig 1819); text checked by eye | - |
| 07_t2.53_beat-s1.6-circlenote4.png | 2.53 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 8786, bottom 61485, edge 193, ig 0); text checked by eye | - |
| 08_t2.83_beat-s1.7-circlenote5.png | 2.83 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 8794, bottom 61480, edge 194, ig 0); text checked by eye | - |
| 09_t3.70_shot-s2-sketch.png | 3.70 s | PASS | - |
| 10_t4.17_mascot-m0-count2.png | 4.17 s | PASS | - |
| 11_t4.77_beat-s2.1-pick0.png | 4.77 s | PASS | - |
| 12_t5.57_beat-s2.2-ring00.png | 5.57 s | PASS | - |
| 13_t6.00_beat-s2.3-ring01.png | 6.00 s | PASS | - |
| 14_t6.77_beat-s2.4-header00.png | 6.77 s | PASS | - |
| 15_t7.00_mascot-m2-point.png | 7.00 s | PASS | - |
| 16_t7.70_beat-s2.6-col10.png | 7.70 s | PASS | - |
| 17_t8.47_beat-s2.7-bar10.png | 8.47 s | PASS | - |
| 18_t9.77_beat-s2.8-col11.png | 9.77 s | PASS | - |
| 19_t10.53_beat-s2.9-bar11.png | 10.53 s | PASS | - |
| 20_t11.80_beat-s2.10-header11.png | 11.80 s | PASS | - |
| 21_t12.40_beat-s2.12-split2.png | 12.40 s | PASS | - |
| 22_t12.97_beat-s2.13-cram2.png | 12.97 s | PASS | - |
| 23_t14.00_beat-s2.14-gap2.png | 14.00 s | PASS | - |
| 24_t14.30_beat-s2.15-spaced2.png | 14.30 s | PASS | - |
| 25_t14.57_beat-s2.16-delta2.png | 14.57 s | PASS | - |
| 26_t15.77_mascot-m7-pointup.png | 15.77 s | PASS | - |
| 27_t16.43_beat-s2.17-header22.png | 16.43 s | PASS | - |
| 28_t16.90_mascot-m8-stop.png | 16.90 s | PASS | - |
| 29_t17.53_beat-s2.19-values175815minuteslater.png | 17.53 s | PASS | - |
| 30_t18.97_mascot-m9-shrug.png | 18.97 s | PASS | - |
| 31_t19.37_beat-s2.20-win11.png | 19.37 s | PASS | - |
| 32_t20.13_beat-s2.21-values156421weeklater.png | 20.13 s | PASS | - |
| 33_t20.33_beat-s2.22-win10.png | 20.33 s | PASS | - |
| 34_t21.03_beat-s2.23-strike11.png | 21.03 s | PASS | - |
| 35_t21.77_shot-s3-desk.png | 21.77 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 36441, bottom 0, edge 0, ig 0); text checked by eye | - |
| 36_t22.33_beat-s3.0-uiphone1.png | 22.33 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 29863, bottom 0, edge 0, ig 0); text checked by eye | - |
| 37_t22.73_beat-s3.1-cam10001900125.png | 22.73 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 21728, bottom 0, edge 0, ig 0); text checked by eye | - |
| 38_t23.20_beat-s3.2-uiphone2.png | 23.20 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 19263, bottom 0, edge 0, ig 195); text checked by eye | - |
| 39_t24.03_beat-s3.3-uiphone3.png | 24.03 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 19328, bottom 0, edge 0, ig 0); text checked by eye | - |
| 40_t25.17_beat-s3.4-uiphone4.png | 25.17 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 19421, bottom 0, edge 0, ig 0); text checked by eye | - |
| 41_t25.73_beat-s3.5-cam10001940134.png | 25.73 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 868, bottom 0, edge 0, ig 0); text checked by eye | - |
| 42_t26.67_beat-s3.6-focushl.png | 26.67 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 19832, bottom 0, edge 4112, ig 18346); text checked by eye | - |
| 43_t27.33_beat-s3.8-lowerhl.png | 27.33 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 2365, bottom 13975, edge 4670, ig 41875); text checked by eye | - |
| 44_t27.63_beat-s3.9-ringhl.png | 27.63 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 2328, bottom 14014, edge 4652, ig 41888); text checked by eye | - |
| 45_t28.43_last.png | 28.43 s | PASS: photographic scene: bright props in the safe zones / edges / IG column (top 2271, bottom 14018, edge 4662, ig 41919); text checked by eye | - |

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | FAIL | pixel check FAIL on a still | - |
| 2 | FAIL | hook payload word by 1.2 s: "low" at 1.25 s | Owner feedback on the draft: shorter cut (26.7 s, one new take), CTA now notes -> reel -> quiz on the phone, caption scrim over the textbook, bigger ratings labels, bigger and brighter header strip with a chalk rule, phone quiz/reel screens follow real app patterns |
| 3 | FAIL | hook payload word by 1.2 s: "low" at 1.25 s | Owner feedback on the remake ('Make the unspooo thing a bit linger'): 1.8 s hold inserted between sentences after 'quizzes.' (no new take), quiz answer tapped inside the hold with a soft click and a slow push-in to read the card (28.47 s); phone notes fade out before the reel fades in |
