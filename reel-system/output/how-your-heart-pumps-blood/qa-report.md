# QA report: how-your-heart-pumps-blood

**Result: PASS** (round 2; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T01:20Z

## 1. File
| Result | Check | Detail |
|---|---|---|
| PASS | 1080x1920, 30 fps, H.264 yuv420p + AAC | 1080x1920, 30.000 fps, h264 yuv420p, audio aac 48000 Hz 2ch, 40.93 s |

## 2. Timing and layout (shots.json vs words.json and the style file)
| Result | Check | Detail |
|---|---|---|
| PASS | word match | every shot/beat word equals words[word_index] |
| PASS | beat on its word (+/-2 frames) | max offset 0 frame(s) |
| PASS | no static frame > 3 s | longest stage gap 2.40 s (from 24.97 s) |
| PASS | new beat every 1.5 s | no gap over 1.5 s (mascot cues included; stage alone: longest 2.40 s) |
| PASS | visual change before 0.5 s | at 0.33 s |
| PASS | voice starts by 0.2 s | first word at 0.00 s |
| PASS | first line 8 words or fewer | 7 words: "Four rooms, four doors, one exact order." |
| PASS | hook payload word by 1.2 s | "rooms," at 0.32 s |
| PASS | ends 0.2 s after the last word | video 1228 frames, last word ends 40.72 s -> expected 1228 |
| PASS | length 30-60 s | 40.93 s |
| PASS | sfx no denser than 1 per 1.5 s | 13 sfx requested; ~1 per 3.1 s |
| PASS | layout: mascot poses exist | 22 cue(s); poses: count-4, count-1, point, thumbs-up, point-up, count-2, count-3, facepalm, stop, wave |
| PASS | layout: mascot cues >= 0.25 s apart | ok |
| PASS | layout: mascot clear of captions | caption band and mascot never meet |
| PASS | layout: mascot clear of the right IG column | mascot stays left of x 940 |
| PASS | layout: mascot clear of the footnote | ok |
| PASS | layout: mascot clear of labels, callouts, parts and focal points | no overlay, part, label or focal point under the mascot |
| PASS | layout: labels and callouts placed inside the safe area | no element needed clamping |
| PASS | layout: index numbers consistent | 4 indexed item(s): 01 right atrium, 02 right ventricle, 03 left atrium, 04 left ventricle |

## 3. Audio
| Result | Check | Detail |
|---|---|---|
| PASS | music 18-22 dB under voice | voice -22.59 LUFS, music stem -42.59 LUFS -> 20.0 dB under (source: generated (pipeline/stages/synth.mjs)) |
| PASS | extra duck on key lines | 2 key-line span(s), -4 dB plus sidechain ducking under the voice |
| PASS | sfx placed | 13 sfx: pop@1.367s, whoosh@3.767s, pop@8.333s, pop@13.433s, pop@16.233s, pop@18.067s, pop@22.4s, pop@24.967s, whoosh@27.367s, pop@29.133s, click@34.4s, click@37.133s, pop@39.833s |
| PASS | final loudness about -14 LUFS | -15.16 LUFS integrated, true peak -1.92 dBTP |
| PASS | true peak below -1 dBTP | -1.92 dBTP |

## 4. Stills (50 in frames/, contact sheets with red safe-zone lines in frames/contact-sheet-*.png)

Visual review: visual-review.md

First frame hooks: **yes** - frame 0 is the whole painted heart with the caption 'Four'; it bursts into its four rooms within 0.2 s

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | PASS | PASS: frame 0: whole painted anatomical heart (aortic arch with 3 branches, pulmonary trunk in front, SVC on the viewer's left, pale auricles, coronary vessels down the groove), caption 'Four', Spool waving; reads as a real heart at once |
| 01_t0.17_shot-s1-exploded.png | 0.17 s | PASS | PASS: burst starting: chambers pull apart along the real seams, vessels lifting off, no clipping |
| 02_t0.50_0.5s.png | 0.50 s | PASS | PASS: exploded on 'rooms,': RA, RV, LA, LV apart with the valves as doors between them; first pill arriving |
| 03_t1.00_1.0s.png | 1.00 s | PASS | PASS: all four chamber pills on 'rooms'; Left ventricle pill ends x 923 (full-size check), clear of the IG column; Left atrium pill above y 1000 |
| 04_t1.53_beat-s1.1-show0.png | 1.53 s | PASS | PASS: ring markers pop onto the four valve doors on 'doors', pills readable |
| 05_t2.33_mascot-m1-count1.png | 2.33 s | PASS | PASS: Spool count-1 under the footnote, clear of labels and parts |
| 06_t3.13_beat-s1.2-index.png | 3.13 s | PASS | PASS: index tags 01-04 land on 'order', attached to the four chamber pills |
| 07_t3.93_beat-s1.3-assemble.png | 3.93 s | PASS | PASS: re-assembling on 'That's', labels gone, valves fading out |
| 08_t4.43_mascot-m3-thumbsup.png | 4.43 s | PASS | PASS: assembled heart, Spool thumbs-up; heart fills the middle (y ~585-1410) |
| 09_t5.30_beat-s1.9-show1.png | 5.30 s | PASS | PASS: 100,000 beats spec card on '100,000', below the caption band, clear of the arch branches |
| 10_t6.83_mascot-m5-thumbsup.png | 6.83 s | PASS | PASS: spec card held, heart pulsing, Spool thumbs-up |
| 11_t7.53_shot-s2-exploded.png | 7.53 s | PASS | PASS: 'Room': the outside cross-fades into the coronal section with a slight push (go inside); visibly the same heart in the same place |
| 12_t8.50_beat-s2.2-label1.png | 8.50 s | PASS | PASS: section: four chambers, thick LV wall, septum, valve leaflets; Right atrium pill 01 with leader into the RA, which glows |
| 13_t9.87_mascot-m7-point.png | 9.87 s | PASS | PASS: Spool point; RA pill readable, nothing over the art |
| 14_t10.40_beat-s2.4-show0.png | 10.40 s | PASS | PASS: blue flow down the SVC into the right atrium on 'body.', clear of the pill |
| 15_t11.43_beat-s2.5-show6.png | 11.43 s | PASS | PASS: tricuspid valve opens with a ring, Tricuspid valve pill below-left clear of the flow |
| 16_t12.80_mascot-m8-count2.png | 12.80 s | PASS | PASS: flow through the tricuspid into the RV, Spool count-2 |
| 17_t13.60_beat-s2.10-label2.png | 13.60 s | PASS | PASS: Right ventricle pill 02 below the RV, clear of the Tricuspid valve pill (fixed in test stills before render) |
| 18_t14.73_beat-s2.12-cam60096010.png | 14.73 s | PASS | PASS: camera pushes to the RV outflow; RV pill kept above the footnote |
| 19_t15.03_beat-s2.16-show8.png | 15.03 s | PASS | PASS: pulmonary valve ring and pill on 'pulmonary', blue flow up the pulmonary trunk |
| 20_t16.40_beat-s2.21-show10.png | 16.40 s | PASS | PASS: flow out along the pulmonary artery to the Lungs glyph; glyph and label clear of the arch |
| 21_t17.20_beat-s2.22-cam60097010.png | 17.20 s | PASS | PASS: camera reframes to the left heart, blue circuit kept running |
| 22_t18.23_beat-s2.26-label3.png | 18.23 s | PASS | PASS: Left atrium pill 03 above the LA, LA glows |
| 23_t19.23_beat-s2.28-show3.png | 19.23 s | PASS | PASS: red-gold flow returns from the lungs through the pulmonary veins into the LA |
| 24_t20.23_beat-s2.29-hide10.png | 20.23 s | PASS | PASS: Lungs glyph leaves; red-gold flow in the LA, Left atrium pill readable |
| 25_t20.57_beat-s2.30-show11.png | 20.57 s | PASS | PASS: mitral valve ring and pill on 'mitral', flow through into the LV |
| 26_t21.63_mascot-m12-count4.png | 21.63 s | PASS | PASS: Spool count-4, Mitral valve pill clear of the flow and the LV |
| 27_t22.57_beat-s2.35-label4.png | 22.57 s | PASS | PASS: Left ventricle pill 04 below the LV, above the footnote; 130 mmHg spec card top right under the caption band (y < 1000, so not in the IG column) |
| 28_t23.73_beat-s2.41-cam5901000095.png | 23.73 s | PASS | PASS: camera eases out for the total, whole circuit visible, labels cleared |
| 29_t24.00_beat-s2.43-show14.png | 24.00 s | PASS | PASS: aortic valve ring and pill on 'aortic', red-gold flow up the aorta and out the arch branch |
| 30_t25.13_beat-s2.49-show16.png | 25.13 s | PASS | PASS: 5-6 L/min spec card top right on '5', clear of the arch branches and the caption |
| 31_t26.33_mascot-m14-point.png | 26.33 s | PASS | PASS: Spool point, full circuit running, spec card readable |
| 32_t27.53_shot-s3-exploded.png | 27.53 s | PASS | PASS: mistake shot: clean outside view, no ghost of the 5-6 L/min card or the Aortic valve pill (overlays faded before the camera move) |
| 33_t28.10_beat-s3.0-focus0.png | 28.10 s | PASS | PASS: right atrium glows on 'mistake', the rest dims; Spool facepalm |
| 34_t29.30_beat-s3.1-show0.png | 29.30 s | PASS | PASS: 'Left?' pill pointing at the viewer's-left chamber, leader not crossing the pill |
| 35_t30.03_mascot-m16-stop.png | 30.03 s | PASS | PASS: Spool stop pose; Left? pill and glowing RA readable |
| 36_t31.03_beat-s3.2-show1.png | 31.03 s | PASS | PASS: red cross on 'heart's left.', Left? pill readable |
| 37_t31.80_mascot-m17-point.png | 31.80 s | PASS | PASS: Spool point; cross and pill clear of the heart's SVC |
| 38_t32.23_beat-s3.3-show2.png | 32.23 s | PASS | PASS: 'Facing you' glyph above the heart, clear of the caption and the arch |
| 39_t33.60_beat-s3.5-hide0.png | 33.60 s | PASS | PASS: Left? and cross leave; Heart's left pill popping in onto the LV on the viewer's right |
| 40_t34.10_beat-s3.9-show5.png | 34.10 s | PASS | PASS: Heart's right / Heart's left pills both readable, inside the margins; left pill is above y 1000 so clear of the IG column |
| 41_t34.57_beat-s3.10-show4.png | 34.57 s | PASS | PASS: green check on 'right.', Spool thumbs-up |
| 42_t35.33_shot-s4-cta.png | 35.33 s | PASS | PASS: CTA phone frame enters, caption 'Unspool' |
| 43_t35.83_beat-s4.0-url.png | 35.83 s | PASS | PASS: unspool.cc under the phone |
| 44_t36.17_beat-s4.1-card.png | 36.17 s | PASS | PASS: quiz card in, question and options readable |
| 45_t37.30_beat-s4.2-select1.png | 37.30 s | PASS | PASS: 'Left ventricle' selected with a gold check |
| 46_t38.10_shot-s5-exploded.png | 38.10 s | PASS | PASS: loop shot: the opening heart again, same art, same place |
| 47_t39.30_beat-s5.0-focus3.png | 39.30 s | PASS | PASS: left ventricle glows on its name, the rest dims |
| 48_t40.00_beat-s5.1-unfocus.png | 40.00 s | PASS | PASS: unfocus; rings popping onto the valves |
| 49_t40.90_last.png | 40.90 s | PASS | PASS: last frame: whole heart with four valve rings, caption 'four doors...' loops back to the opening |

### Visual review notes

Reviewed by eye: all 7 contact sheets plus a full-size check of 04 (IG column), and test stills of the inside cross-fade (frames 221-229) and the s2->s3 dolly (frames 805-826). Heart redrawn as painted subject art (owner reference #3).

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | PASS | - | first render |
| 2 | PASS | - | owner reference #3: heart redrawn as painted layered subject art (exterior + coronal section with 4 chambers, septum, 4 valves), walkthrough flows rerouted through the real chambers, heart scaled up to fill the middle, overlays fade before camera moves (no 5-6 L/min ghost) |
