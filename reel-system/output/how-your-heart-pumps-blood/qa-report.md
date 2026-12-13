# QA report: how-your-heart-pumps-blood

**Result: PASS** (round 1; round 1 is the first render, then up to 3 fix rounds) - checked against rules/qa.md on 2026-12-13T00:42Z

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

First frame hooks: **yes** - the four-chamber heart with valves and vessels is on screen at frame 0 with 'Four' and Spool counting four, then bursts into labelled parts by 'rooms'.

| Still | Time | Pixel check | Visual review |
|---|---|---|---|
| 00_t0.00_start.png | 0.00 s | PASS | PASS: frame 0: heart silhouette with four coloured chambers, valves and vessels already on screen, caption 'Four', Spool counting four; reads as a heart at once |
| 01_t0.17_shot-s1-exploded.png | 0.17 s | PASS | PASS: burst starting, parts separating cleanly, no clipping |
| 02_t0.50_0.5s.png | 0.50 s | PASS | PASS: exploded grid forming, parts inside the content box |
| 03_t1.00_1.0s.png | 1.00 s | PASS | PASS: exploded view settled, two clean columns, no overlap |
| 04_t1.53_beat-s1.1-show0.png | 1.53 s | PASS | PASS: chamber/valve/vessel labels on 'rooms', pills readable, none in IG column |
| 05_t2.33_mascot-m1-count1.png | 2.33 s | PASS | PASS: Spool count-1 below content, no overlap with labels |
| 06_t3.13_beat-s1.2-index.png | 3.13 s | PASS | PASS: index tags 01-04 on 'order', attached to the four chambers |
| 07_t3.93_beat-s1.3-assemble.png | 3.93 s | PASS | PASS: assemble on 'That's', labels clear away |
| 08_t4.43_mascot-m3-thumbsup.png | 4.43 s | PASS | PASS: assembled heart, Spool thumbs-up, captions grey-past |
| 09_t5.30_beat-s1.9-show1.png | 5.30 s | PASS | PASS: '100,000 beats / a day, about' spec callout readable, inside safe area |
| 10_t6.83_mascot-m5-thumbsup.png | 6.83 s | PASS | PASS: spec holds, Spool thumbs-up, nothing clipped |
| 11_t7.53_shot-s2-exploded.png | 7.53 s | PASS | PASS: cut to walkthrough, same heart in the same place, camera begins push right |
| 12_t8.50_beat-s2.1-label1.png | 8.50 s | PASS | PASS: camera on right side; 'Right atrium' pill with index, focus on RA, others dimmed (DOF) |
| 13_t9.87_mascot-m7-point.png | 9.87 s | PASS | PASS: Spool points, RA focused, caption key 'atrium' |
| 14_t10.40_beat-s2.3-show0.png | 10.40 s | PASS | PASS: first blue flow leg (body -> RA) drawing on, dots visible on blue chamber |
| 15_t11.43_beat-s2.4-show6.png | 11.43 s | PASS | PASS: tricuspid ring + pill, flow continues RA -> RV |
| 16_t12.80_mascot-m8-count2.png | 12.80 s | PASS | PASS: Spool count-2 on 'room two', RV pill visible |
| 17_t13.60_beat-s2.9-label2.png | 13.60 s | PASS | PASS: 'Right ventricle' pill, flow arrow into RV, readable |
| 18_t14.73_beat-s2.11-cam47082011.png | 14.73 s | PASS | PASS: camera moving up, motion blur short and clean |
| 19_t15.03_beat-s2.15-show8.png | 15.03 s | PASS | PASS: pulmonary valve ring + pill, blue flow up toward lungs |
| 20_t16.40_beat-s2.20-show10.png | 16.40 s | PASS | PASS: lungs glyph with label, blue flow reaches it |
| 21_t17.20_beat-s2.21-cam62096012.png | 17.20 s | PASS | PASS: camera pans left; transition smooth |
| 22_t18.23_beat-s2.25-label3.png | 18.23 s | PASS | PASS: 'Left atrium' pill clear of the rich flow, lungs glyph and blue path still readable |
| 23_t19.23_beat-s2.27-show3.png | 19.23 s | PASS | PASS: red-gold flow from lungs into LA, alternating dots visible |
| 24_t20.23_beat-s2.28-hide10.png | 20.23 s | PASS | PASS: earlier pill hidden, no leftover clutter |
| 25_t20.57_beat-s2.29-show11.png | 20.57 s | PASS | PASS: mitral ring + pill, red-gold flow LA -> LV |
| 26_t21.63_mascot-m12-count4.png | 21.63 s | PASS | PASS: Spool count-4 on 'room four' |
| 27_t22.57_beat-s2.34-label4.png | 22.57 s | PASS | PASS: 'Left ventricle' pill, 130 mmHg spec queued, readable |
| 28_t23.73_beat-s2.40-cam54094010.png | 23.73 s | PASS | PASS: camera pulls back to the whole heart |
| 29_t24.00_beat-s2.42-show14.png | 24.00 s | PASS | PASS: aortic valve ring + pill, red-gold flow out the aorta |
| 30_t25.13_beat-s2.48-show16.png | 25.13 s | PASS | PASS: '5-6 L/min / at rest' spec callout readable, numbers as research.md |
| 31_t26.33_mascot-m14-point.png | 26.33 s | PASS | PASS: whole walkthrough path visible, Spool pointing, nothing clipped |
| 32_t27.53_shot-s3-exploded.png | 27.53 s | PASS | PASS: start of the dolly-out into the mistake shot; the outgoing 5-6 L/min spec shows only as a faint blurred ghost for a few frames of the transition, acceptable |
| 33_t28.10_beat-s3.0-focus1.png | 28.10 s | PASS | PASS: focus on right atrium (viewer's left), heart at 0.9 scale |
| 34_t29.30_beat-s3.1-show0.png | 29.30 s | PASS | PASS: 'Left?' pill on 'diagram's left' over the viewer's left, readable |
| 35_t30.03_mascot-m16-stop.png | 30.03 s | PASS | PASS: Spool stop-hand on the wrong reading |
| 36_t31.03_beat-s3.2-show1.png | 31.03 s | PASS | PASS: red X verdict on the wrong reading, clear |
| 37_t31.80_mascot-m17-point.png | 31.80 s | PASS | PASS: 'Facing you' person glyph, Spool points |
| 38_t32.23_beat-s3.3-show2.png | 32.23 s | PASS | PASS: 'Heart's left' pill on the viewer's right side, correct per convention |
| 39_t33.60_beat-s3.5-hide0.png | 33.60 s | PASS | PASS: X removed, pills stay |
| 40_t34.10_beat-s3.9-show5.png | 34.10 s | PASS | PASS: 'Heart's right' pill on the viewer's left |
| 41_t34.57_beat-s3.10-show4.png | 34.57 s | PASS | PASS: green check on 'right.', both pills placed correctly; Spool thumbs-up |
| 42_t35.33_shot-s4-cta.png | 35.33 s | PASS | PASS: slide-up to the CTA phone, one-line Unspool CTA |
| 43_t35.83_beat-s4.0-url.png | 35.83 s | PASS | PASS: URL line readable, inside safe area |
| 44_t36.17_beat-s4.1-card.png | 36.17 s | PASS | PASS: quiz card 'Which chamber pumps blood to your whole body?' readable |
| 45_t37.30_beat-s4.2-select1.png | 37.30 s | PASS | PASS: 'Left ventricle' selected as correct, matches the script |
| 46_t38.10_shot-s5-exploded.png | 38.10 s | PASS | PASS: loop shot: assembled heart, same framing as the hook |
| 47_t39.30_beat-s5.0-focus4.png | 39.30 s | PASS | PASS: focus on LV on 'four rooms' |
| 48_t40.00_beat-s5.1-unfocus.png | 40.00 s | PASS | PASS: unfocus, valve rings shown on 'four doors' - loops back to frame 0 |
| 49_t40.90_last.png | 40.90 s | PASS | PASS: last frame matches the opening heart, loop is seamless |

### Visual review notes

Reviewed by eye: all 7 contact sheets plus full-size checks of 00, 01, 16, 22, 32, 41.

## 5. Rounds
| Round | Result | Failing | Fixed before this round |
|---|---|---|---|
| 1 | PASS | - | first render |
