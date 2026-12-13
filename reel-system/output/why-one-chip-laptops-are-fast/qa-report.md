# QA report: why-one-chip-laptops-are-fast

**Result: PASS (visual review pending)** (round 1; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T03:32Z

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 38.60 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest stage gap 2.43 s (from 7.80 s) |
| WARN | new beat every 1.5 s | 4 gap(s) over 1.5 s: 7.80-10.23 s (2.43 s); 10.23-12.37 s (2.13 s); 13.07-14.67 s (1.60 s); 19.10-21.50 s (2.40 s) |
| PASS | visual change before 0.5 s | at 0.27 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| PASS | first line 8 words or fewer | 8 words: "8 gigs for graphics, in a 32-gig PC." |
| PASS | hook payload word by 1.2 s | "8" at 0.00 s |
| PASS | ends 0.2 s after the last word | video 1158 frames, last word ends 38.39 s -> expected 1158 |
| PASS | length 25-60 s | 38.60 s |
| WARN | sfx no denser than 1 per 1.5 s | 16 sfx requested, 5 closer than 1.5 s (the mixer drops those); ~1 per 2.4 s |
| PASS | layout: mascot poses exist | 17 cue(s); poses: point, point-right, thumbs-up, count-1, count-2, count-3, stop, point-up, facepalm, hands-together, shrug, wave |
| PASS | layout: mascot cues >= 0.25 s apart | ok |
| PASS | layout: mascot clear of captions | caption band and mascot never meet |
| PASS | layout: mascot clear of the right IG column | mascot stays left of x 940 |
| PASS | layout: mascot clear of the footnote | ok |
| PASS | layout: mascot clear of labels, callouts, parts and focal points | no overlay, part, label or focal point under the mascot |
| PASS | layout: labels and callouts placed inside the safe area | no element needed clamping |
| PASS | layout: index numbers consistent | 3 indexed item(s): 01 processor · the thinker, 02 graphics card · its own locker, 03 ram · the main library |

## 3. Audio
| Result | Check | Detail |
|---|---|---|
| PASS | music 18-22 dB under voice | voice -25.55 LUFS, music stem -45.55 LUFS -> 20.0 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 2 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 12 sfx: pop@1.6s, whoosh@3.2s, pop@5.067s, pop@7.8s, pop@12.367s, pop@19.1s, whoosh@23.667s, pop@27.5s, whoosh@29.4s, whoosh@32s, click@35.433s, whoosh@36.933s |
| PASS | final loudness about -14 LUFS | -15.15 LUFS integrated, true peak -2.04 dBTP |
| PASS | true peak below -1 dBTP | -2.04 dBTP |

## 4. Stills (50 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: PENDING - no visual review yet (run with --vision, or write visual-review.md)

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | PASS | - |
| 01_t0.17_shot-s1-exploded.png | 0.17 s | PASS | - |
| 02_t0.43_beat-s1.0-setvram18.png | 0.43 s | PASS | - |
| 03_t0.50_0.5s.png | 0.50 s | PASS | - |
| 04_t1.00_1.0s.png | 1.00 s | PASS | - |
| 05_t1.77_beat-s1.2-show1.png | 1.77 s | PASS | - |
| 06_t2.40_beat-s1.4-assemble.png | 2.40 s | PASS | - |
| 07_t3.37_shot-s2-exploded.png | 3.37 s | PASS | - |
| 08_t4.83_beat-s2.0-setshared110.png | 4.83 s | PASS | - |
| 09_t5.23_beat-s2.1-show1.png | 5.23 s | PASS | - |
| 10_t5.93_beat-s2.2-setread112.png | 5.93 s | PASS | - |
| 11_t6.63_shot-s3-exploded.png | 6.63 s | PASS | - |
| 12_t7.97_beat-s3.0-show0.png | 7.97 s | PASS | - |
| 13_t10.40_beat-s3.4-hide0.png | 10.40 s | PASS | - |
| 14_t12.53_beat-s3.9-setvram18.png | 12.53 s | PASS | - |
| 15_t13.23_beat-s3.10-hide1.png | 13.23 s | PASS | - |
| 16_t14.83_beat-s3.15-setram18.png | 14.83 s | PASS | - |
| 17_t15.73_beat-s3.16-hide2.png | 15.73 s | PASS | - |
| 18_t17.10_beat-s3.20-setcopy110.png | 17.10 s | PASS | - |
| 19_t18.20_beat-s3.21-cam530108014.png | 18.20 s | WARN: bright pixels at the left/right edge (67): possible cut-off | - |
| 20_t18.53_beat-s3.23-show11.png | 18.53 s | PASS | - |
| 21_t19.27_beat-s3.24-show3.png | 19.27 s | PASS | - |
| 22_t21.67_beat-s3.26-setheat110.png | 21.67 s | PASS | - |
| 23_t22.13_beat-s3.27-show4.png | 22.13 s | PASS | - |
| 24_t22.70_mascot-m9-facepalm.png | 22.70 s | PASS | - |
| 25_t23.27_beat-s3.28-hide3.png | 23.27 s | WARN: bright pixels at the left/right edge (74): possible cut-off | - |
| 26_t23.83_beat-s3.32-setmerge130.png | 23.83 s | PASS | - |
| 27_t24.73_beat-s3.35-show5.png | 24.73 s | PASS | - |
| 28_t25.03_beat-s3.36-show6.png | 25.03 s | PASS | - |
| 29_t25.30_beat-s3.37-show7.png | 25.30 s | PASS | - |
| 30_t26.03_beat-s3.38-setshared110.png | 26.03 s | PASS | - |
| 31_t26.40_beat-s3.42-show8.png | 26.40 s | PASS | - |
| 32_t27.13_beat-s3.43-setread112.png | 27.13 s | PASS | - |
| 33_t27.67_beat-s3.45-show9.png | 27.67 s | PASS | - |
| 34_t28.40_beat-s3.46-hide8.png | 28.40 s | PASS | - |
| 35_t29.57_shot-s4-exploded.png | 29.57 s | PASS | - |
| 36_t30.23_beat-s4.0-focus6.png | 30.23 s | PASS | - |
| 37_t30.63_beat-s4.1-setvram18.png | 30.63 s | PASS | - |
| 38_t31.13_beat-s4.3-show1.png | 31.13 s | PASS | - |
| 39_t31.47_beat-s4.4-cam6401130125.png | 31.47 s | PASS | - |
| 40_t32.17_shot-s5-unspool.png | 32.17 s | PASS | - |
| 41_t32.83_beat-s5.0-ui1.png | 32.83 s | PASS | - |
| 42_t33.53_beat-s5.1-ui2.png | 33.53 s | PASS | - |
| 43_t34.50_beat-s5.2-ui3.png | 34.50 s | PASS | - |
| 44_t35.60_beat-s5.3-ui4.png | 35.60 s | PASS | - |
| 45_t36.17_beat-s5.4-ui4.png | 36.17 s | PASS | - |
| 46_t37.10_shot-s6-exploded.png | 37.10 s | PASS | - |
| 47_t37.50_beat-s6.0-setvram110.png | 37.50 s | PASS | - |
| 48_t37.93_beat-s6.2-burst.png | 37.93 s | PASS | - |
| 49_t38.57_last.png | 38.57 s | PASS | - |

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | PASS (visual review pending) | - | - |
