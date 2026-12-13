# QA report: why-usb-3-ports-are-blue

**Result: PASS (visual review pending)** (round 2; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T22:06Z

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 47.33 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | every element has a reference | 45 element(s) across 14 shot(s) found in refs.md |
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest stage gap 1.37 s (from 12.67 s) |
| PASS | new beat every 1.5 s | no gap over 1.5 s (mascot cues included; stage alone: longest 1.37 s) |
| PASS | visual change before 0.5 s | at 0.30 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| PASS | first line 8 words or fewer | 6 words: "Why are some USB ports blue?" |
| PASS | hook payload word by 1.2 s | "USB" at 0.69 s |
| PASS | ends 0.2 s after the last word | video 1420 frames, last word ends 47.11 s -> expected 1420 |
| PASS | length 25-60 s | 47.33 s |
| WARN | sfx no denser than 1 per 1.5 s | 16 sfx requested, 4 closer than 1.5 s (the mixer drops those); ~1 per 3.0 s |
| PASS | layout: mascot poses exist | 36 cue(s); poses: off, think, point, open-palm, point-up, shrug, thumbs-up, stop, wave |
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
| PASS | music 18-22 dB under voice | voice -24.13 LUFS, music stem -44.13 LUFS -> 20.0 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 3 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 12 sfx: pop@1.6s, whoosh@4.367s, pop@5.9s, pop@12.667s, whoosh@14.767s, pop@16.667s, whoosh@22.8s, pop@25.7s, whoosh@29.167s, whoosh@32.233s, whoosh@37.333s, pop@40.233s |
| PASS | final loudness about -14 LUFS | -15.33 LUFS integrated, true peak -2 dBTP |
| PASS | true peak below -1 dBTP | -2 dBTP |

## 4. Stills (61 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: PENDING - no visual review yet (run with --vision, or write visual-review.md)

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | WARN: bright pixels at the left/right edge (179): possible cut-off | - |
| 01_t0.17_shot-s1-studio.png | 0.17 s | WARN: bright pixels at the left/right edge (180): possible cut-off | - |
| 02_t0.47_beat-s1.0-push.png | 0.47 s | WARN: bright pixels at the left/right edge (187): possible cut-off | - |
| 03_t0.50_0.5s.png | 0.50 s | WARN: bright pixels at the left/right edge (199): possible cut-off | - |
| 04_t0.87_beat-s1.1-land.png | 0.87 s | WARN: bright pixels at the left/right edge (206): possible cut-off; bright pixels in the right IG column (169) | - |
| 05_t1.00_1.0s.png | 1.00 s | WARN: bright pixels at the left/right edge (209): possible cut-off; bright pixels in the right IG column (181) | - |
| 06_t1.77_beat-s1.2-glow.png | 1.77 s | WARN: bright pixels at the left/right edge (202): possible cut-off | - |
| 07_t2.50_shot-s2-studio.png | 2.50 s | PASS | - |
| 08_t3.17_beat-s2.1-pins.png | 3.17 s | PASS | - |
| 09_t3.87_beat-s2.2-land.png | 3.87 s | PASS | - |
| 10_t4.53_shot-s3-studio.png | 4.53 s | WARN: bright pixels in the right IG column (1305) | - |
| 11_t5.53_beat-s3.1-port.png | 5.53 s | WARN: bright pixels in the right IG column (1425) | - |
| 12_t6.07_beat-s3.2-springs.png | 6.07 s | WARN: bright pixels in the right IG column (1482) | - |
| 13_t6.83_beat-s3.3-vbus.png | 6.83 s | WARN: bright pixels in the right IG column (1156) | - |
| 14_t7.47_beat-s3.4-gnd.png | 7.47 s | WARN: bright pixels in the right IG column (1119) | - |
| 15_t8.30_beat-s3.5-data.png | 8.30 s | WARN: bright pixels in the right IG column (873) | - |
| 16_t9.17_shot-s4-studio.png | 9.17 s | PASS | - |
| 17_t9.93_beat-s4.1-turns.png | 9.93 s | PASS | - |
| 18_t10.90_beat-s4.2-land.png | 10.90 s | PASS | - |
| 19_t11.93_shot-s5-studio.png | 11.93 s | PASS | - |
| 20_t12.83_beat-s5.0-count.png | 12.83 s | PASS | - |
| 21_t14.20_beat-s5.1-land.png | 14.20 s | PASS | - |
| 22_t14.93_shot-s6-studio.png | 14.93 s | WARN: bright pixels in the right IG column (305) | - |
| 23_t15.70_beat-s6.1-adds.png | 15.70 s | WARN: bright pixels in the right IG column (332) | - |
| 24_t16.83_beat-s6.2-row.png | 16.83 s | WARN: bright pixels in the right IG column (347) | - |
| 25_t17.60_beat-s6.3-land.png | 17.60 s | PASS | - |
| 26_t18.23_shot-s7-studio.png | 18.23 s | PASS | - |
| 27_t18.60_beat-s7.1-pairs.png | 18.60 s | PASS | - |
| 28_t19.90_beat-s7.2-tx.png | 19.90 s | PASS | - |
| 29_t21.20_beat-s7.3-rx.png | 21.20 s | PASS | - |
| 30_t22.00_beat-s7.4-both.png | 22.00 s | WARN: bright pixels at the left/right edge (89): possible cut-off | - |
| 31_t22.97_shot-s8-studio.png | 22.97 s | PASS | - |
| 32_t23.43_beat-s8.0-pin7.png | 23.43 s | PASS | - |
| 33_t24.27_beat-s8.1-cable.png | 24.27 s | WARN: bright pixels at the left/right edge (87): possible cut-off; bright pixels in the right IG column (2137) | - |
| 34_t25.03_beat-s8.2-foil.png | 25.03 s | WARN: bright pixels at the left/right edge (98): possible cut-off; bright pixels in the right IG column (3000) | - |
| 35_t25.87_shot-s9-studio.png | 25.87 s | WARN: bright pixels in the right IG column (636) | - |
| 36_t26.57_beat-s9.1-gb.png | 26.57 s | WARN: bright pixels in the right IG column (637) | - |
| 37_t27.17_beat-s9.2-second.png | 27.17 s | WARN: bright pixels in the right IG column (588) | - |
| 38_t28.10_beat-s9.3-ten.png | 28.10 s | WARN: bright pixels at the left/right edge (121): possible cut-off; bright pixels in the right IG column (636) | - |
| 39_t29.33_shot-s10-studio.png | 29.33 s | WARN: bright pixels in the right IG column (459) | - |
| 40_t30.23_beat-s10.1-touch.png | 30.23 s | WARN: bright pixels in the right IG column (408) | - |
| 41_t31.60_beat-s10.2-land.png | 31.60 s | WARN: bright pixels in the right IG column (407) | - |
| 42_t32.40_shot-s11-studio.png | 32.40 s | WARN: bright pixels at the left/right edge (312): possible cut-off; bright pixels in the right IG column (1632) | - |
| 43_t33.27_beat-s11.1-swatch.png | 33.27 s | WARN: bright pixels at the left/right edge (204): possible cut-off; bright pixels in the right IG column (2148) | - |
| 44_t34.03_beat-s11.2-c.png | 34.03 s | WARN: bright pixels at the left/right edge (204): possible cut-off; bright pixels in the right IG column (2174) | - |
| 45_t35.10_beat-s11.3-page.png | 35.10 s | WARN: bright pixels at the left/right edge (114): possible cut-off; bright pixels in the right IG column (9891) | - |
| 46_t35.77_beat-s11.4-hi.png | 35.77 s | WARN: bright pixels at the left/right edge (113): possible cut-off; bright pixels in the right IG column (10299) | - |
| 47_t36.77_beat-s11.5-info.png | 36.77 s | WARN: bright pixels at the left/right edge (3999): possible cut-off; bright pixels in the right IG column (1301) | - |
| 48_t37.50_shot-s12-studio.png | 37.50 s | WARN: bright pixels at the left/right edge (250): possible cut-off | - |
| 49_t38.10_beat-s12.1-red.png | 38.10 s | WARN: bright pixels at the left/right edge (241): possible cut-off | - |
| 50_t39.03_beat-s12.2-land.png | 39.03 s | WARN: bright pixels at the left/right edge (247): possible cut-off | - |
| 51_t40.40_beat-s12.3-phone.png | 40.40 s | PASS | - |
| 52_t41.00_beat-s12.4-led.png | 41.00 s | WARN: bright pixels at the left/right edge (128): possible cut-off | - |
| 53_t41.70_shot-s13-unspool.png | 41.70 s | PASS | - |
| 54_t42.70_beat-s13.1-ui2.png | 42.70 s | PASS | - |
| 55_t43.93_beat-s13.2-ui3.png | 43.93 s | PASS | - |
| 56_t45.00_beat-s13.3-ui4.png | 45.00 s | PASS | - |
| 57_t45.33_shot-s14-studio.png | 45.33 s | WARN: bright pixels at the left/right edge (388): possible cut-off; bright pixels in the right IG column (259) | - |
| 58_t45.67_beat-s14.0-land.png | 45.67 s | WARN: bright pixels at the left/right edge (225): possible cut-off; bright pixels in the right IG column (278) | - |
| 59_t46.67_beat-s14.1-land.png | 46.67 s | WARN: bright pixels at the left/right edge (228): possible cut-off; bright pixels in the right IG column (222) | - |
| 60_t47.30_last.png | 47.30 s | WARN: bright pixels at the left/right edge (208): possible cut-off; bright pixels in the right IG column (177) | - |

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | FAIL | visual change before 0.5 s: first change after frame 0 is at 0.70 s | - |
| 2 | PASS (visual review pending) | - | - |
